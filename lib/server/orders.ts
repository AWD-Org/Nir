import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { cookies } from "next/headers";
import { adminDb } from "@/lib/firebase/admin";
import { businessDay } from "@/lib/domain/club";
import { isPublic } from "@/lib/domain/constants";
import { ACTIVE, canMove, cleanName, ORDERS, orderTotal, OrderProblem, ordersEnabled, priceLines, type CartLineInput } from "@/lib/domain/orders";
import { openStatus } from "@/lib/domain/schedule";
import type { Order, OrderStatus, Tab } from "@/lib/domain/types";
import { col, fromFs, getPage, getTenant, nowTs } from "./db";

export class OrderError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ── Mesa firmada ─────────────────────────────────────────────────────────────
// La tarjeta de la mesa deja una cookie firmada con el negocio y la mesa: así el pedido sabe a qué mesa
// va sin que el comensal pueda escoger otra.

export const TABLE_COOKIE = "nir_mesa";
let devKey: Buffer | null = null;

function tableKey(): Buffer {
  if (process.env.TABLE_SIGNING_KEY) return Buffer.from(process.env.TABLE_SIGNING_KEY);
  if (process.env.MFA_ENCRYPTION_KEY) return createHmac("sha256", process.env.MFA_ENCRYPTION_KEY).update("nir-mesa-v1").digest();
  // Sin llaves (arnés local): una al azar por proceso.
  return (devKey ??= randomBytes(32));
}

const tableSig = (payload: string) => createHmac("sha256", tableKey()).update(payload).digest("base64url").slice(0, 24);

export function tableCookieValue(tenantId: string, table: number, now = new Date()) {
  const exp = Math.floor(now.getTime() / 1000) + ORDERS.tableTtlHours * 3600;
  const payload = `${tenantId}.${table}.${exp}`;
  return { value: `${payload}.${tableSig(payload)}`, maxAge: ORDERS.tableTtlHours * 3600 };
}

/** Mesa de este comensal en este negocio (de la tarjeta que tocó), o null. */
export async function readTable(tenantId: string, now = new Date()): Promise<number | null> {
  const raw = (await cookies()).get(TABLE_COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [t, table, exp, sig] = parts;
  if (t !== tenantId || !/^\d{1,3}$/.test(table) || !/^\d{6,12}$/.test(exp)) return null;
  if (Number(exp) < now.getTime() / 1000) return null;
  return same(sig, tableSig(`${t}.${table}.${exp}`)) ? Number(table) : null;
}

// ── Pedidos ──────────────────────────────────────────────────────────────────

export interface CreateInput {
  lines: CartLineInput[];
  name?: string;
}

const tabRef = (tenantId: string, table: number) => col.tabs().doc(`${tenantId}_${table}`);

export async function createOrder(tenantId: string, input: CreateInput, now = new Date()) {
  const [tenant, page] = await Promise.all([getTenant(tenantId), getPage(tenantId)]);
  const cfg = tenant?.ordering;
  if (!tenant || !page || !isPublic(tenant.status) || !ordersEnabled(tenant) || !cfg?.active || !page.ordering) {
    throw new OrderError("Este negocio no recibe pedidos desde la carta.", 404);
  }
  if (cfg.paused) throw new OrderError("La cocina pausó los pedidos por un momento. Pídele a tu mesero.", 409);
  if (cfg.mode === "prepay") throw new OrderError("Los pagos en línea aún no están disponibles.", 409);
  if (page.profile.schedule && !openStatus(page.profile.schedule, now).open) {
    throw new OrderError("El negocio está cerrado ahora; no se pueden hacer pedidos.", 409);
  }

  const table = await readTable(tenantId, now);
  if (cfg.mode === "tab" && table === null) {
    throw new OrderError("Para pedir a la cuenta de tu mesa, acerca tu celular a la tarjeta de la mesa (o escanea su QR).", 400);
  }
  const label = cleanName(input.name);
  if (table === null && cfg.askName && !label) throw new OrderError("Escribe tu nombre para llamarte cuando esté listo.", 400);

  let lines;
  try {
    lines = priceLines(page, input.lines, now);
  } catch (e) {
    if (e instanceof OrderProblem) throw new OrderError(e.message, 400);
    throw e;
  }
  const total = orderTotal(lines);
  const day = businessDay(now);
  const key = randomBytes(18).toString("base64url");
  const ref = col.orders().doc();
  const status: OrderStatus = cfg.approval ? "pending" : "new";

  const number = await adminDb().runTransaction(async (tx) => {
    const counter = col.orderCounters().doc(`${tenantId}_${day}`);
    const c = await tx.get(counter);
    const tab = cfg.mode === "tab" && table !== null ? await tx.get(tabRef(tenantId, table)) : null;
    const n = ((c.data()?.n as number) ?? 0) + 1;
    tx.set(counter, { tenantId, day, n }, { merge: true });

    let tabId: string | null = null;
    if (tab && table !== null) {
      const t = tab.data();
      // Cuenta cerrada (o primera vez): empieza una nueva sesión de la mesa.
      const fresh = !t || t.status === "closed";
      tabId = fresh ? `${tenantId}_${table}_${now.getTime()}` : (t!.sessionId as string);
      tx.set(
        tab.ref,
        fresh
          ? { tenantId, table, sessionId: tabId, status: "open", totalCents: total, orders: 1, openedAt: nowTs(), closedAt: null, billAt: null }
          : { totalCents: FieldValue.increment(total), orders: FieldValue.increment(1), updatedAt: nowTs() },
        { merge: true },
      );
    }
    tx.set(ref, {
      tenantId,
      number: n,
      day,
      table,
      label,
      lines,
      totalCents: total,
      status,
      mode: cfg.mode,
      tabId,
      paid: false,
      keyHash: sha256(key),
      createdAt: nowTs(),
      updatedAt: nowTs(),
    });
    return n;
  });
  return { id: ref.id, key, number, status };
}

async function orderWithKey(id: string, key: string) {
  if (!/^[A-Za-z0-9]{10,40}$/.test(id) || !key) throw new OrderError("Ese pedido no existe.", 404);
  const snap = await col.orders().doc(id).get();
  if (!snap.exists || !same(sha256(key), String(snap.data()!.keyHash))) throw new OrderError("Ese pedido no existe.", 404);
  return snap;
}

/** Lo que ve el comensal de su pedido (y de la cuenta de su mesa, si aplica). */
export async function orderView(id: string, key: string) {
  const snap = await orderWithKey(id, key);
  const o = fromFs<Order>({ id: snap.id, ...snap.data() });
  let tab: { status: Tab["status"]; totalCents: number; orders: number } | null = null;
  if (o.tabId && o.table !== null) {
    const t = await tabRef(o.tenantId, o.table).get();
    const d = t.data();
    tab = d && d.sessionId === o.tabId ? { status: d.status, totalCents: d.totalCents, orders: d.orders } : { status: "closed", totalCents: 0, orders: 0 };
  }
  return { id: o.id, number: o.number, status: o.status, table: o.table, label: o.label, lines: o.lines, totalCents: o.totalCents, mode: o.mode, paid: o.paid, createdAt: o.createdAt, tab };
}

/** El comensal pide la cuenta de su mesa. */
export async function requestBill(id: string, key: string) {
  const snap = await orderWithKey(id, key);
  const o = snap.data()!;
  if (!o.tabId || o.table === null) throw new OrderError("Este pedido no es de cuenta abierta.", 400);
  const ref = tabRef(o.tenantId, o.table);
  await adminDb().runTransaction(async (tx) => {
    const t = await tx.get(ref);
    if (!t.exists || t.data()!.sessionId !== o.tabId || t.data()!.status === "closed") throw new OrderError("La cuenta de esta mesa ya se cerró.", 409);
    tx.update(ref, { status: "bill", billAt: nowTs() });
  });
}

// ── Pantalla de comandas ────────────────────────────────────────────────────

export async function createBoard(tenantId: string) {
  const token = randomBytes(24).toString("base64url");
  await col.ordersSecrets().doc(tenantId).set({ tenantId, boardHash: sha256(token), boardCreatedAt: nowTs() }, { merge: true });
  return token;
}

export async function revokeBoard(tenantId: string) {
  await col.ordersSecrets().doc(tenantId).set({ boardHash: null, boardCreatedAt: null }, { merge: true });
}

export async function boardInfo(tenantId: string) {
  const d = (await col.ordersSecrets().doc(tenantId).get()).data();
  return { active: !!d?.boardHash, createdAt: d?.boardCreatedAt ? fromFs<string>(d.boardCreatedAt) : null };
}

export async function boardTenant(token: string | null | undefined): Promise<string | null> {
  if (!token || token.length < 20 || token.length > 64) return null;
  const q = await col.ordersSecrets().where("boardHash", "==", sha256(token)).limit(1).get();
  return q.empty ? null : q.docs[0].id;
}

/** Pedidos del día (activos y recientes) y cuentas abiertas, para la cocina o la barra. */
export async function boardView(tenantId: string, now = new Date()) {
  const day = businessDay(now);
  const [orders, tabs] = await Promise.all([
    col.orders().where("tenantId", "==", tenantId).where("day", "==", day).limit(300).get(),
    col.tabs().where("tenantId", "==", tenantId).limit(150).get(),
  ]);
  const list = orders.docs.map((d) => {
    const o = fromFs<Order & { keyHash?: string }>({ id: d.id, ...d.data() });
    delete o.keyHash;
    return o as Order;
  });
  list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const active = list.filter((o) => ACTIVE.includes(o.status));
  const done = list.filter((o) => !ACTIVE.includes(o.status)).slice(-20).reverse();
  const open = tabs.docs
    .map((d) => fromFs<Tab & { sessionId: string; billAt: string | null }>({ id: d.id, ...d.data() }))
    .filter((t) => t.status !== "closed")
    .sort((a, b) => a.table - b.table);
  return { active, done, tabs: open, totals: { count: list.filter((o) => o.status !== "rejected" && o.status !== "cancelled").length, cents: list.filter((o) => o.status !== "rejected" && o.status !== "cancelled").reduce((a, o) => a + o.totalCents, 0) } };
}

export async function moveOrder(tenantId: string, orderId: string, to: OrderStatus) {
  const ref = col.orders().doc(orderId);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const o = snap.data();
    if (!snap.exists || o!.tenantId !== tenantId) throw new OrderError("Ese pedido no existe.", 404);
    if (!canMove(o!.status, to)) throw new OrderError("Ese pedido ya cambió. Actualiza la pantalla.", 409);
    // Un pedido rechazado o cancelado no se cobra: sale de la cuenta de la mesa.
    if ((to === "rejected" || to === "cancelled") && o!.tabId && o!.table !== null) {
      const t = await tx.get(tabRef(tenantId, o!.table));
      if (t.exists && t.data()!.sessionId === o!.tabId) {
        tx.update(t.ref, { totalCents: FieldValue.increment(-o!.totalCents), orders: FieldValue.increment(-1) });
      }
    }
    tx.update(ref, { status: to, updatedAt: nowTs() });
  });
}

/** Cobrada: cierra la cuenta de la mesa y marca sus pedidos como pagados. */
export async function closeTab(tenantId: string, table: number) {
  const ref = tabRef(tenantId, table);
  const sessionId = await adminDb().runTransaction(async (tx) => {
    const t = await tx.get(ref);
    if (!t.exists || t.data()!.tenantId !== tenantId || t.data()!.status === "closed") throw new OrderError("Esa cuenta ya está cerrada.", 409);
    tx.update(ref, { status: "closed", closedAt: nowTs() });
    return t.data()!.sessionId as string;
  });
  const q = await col.orders().where("tabId", "==", sessionId).get();
  const batch = adminDb().batch();
  for (const d of q.docs) batch.update(d.ref, { paid: true });
  if (!q.empty) await batch.commit();
}

/** Resumen para el panel del dueño. */
export async function ordersToday(tenantId: string, now = new Date()) {
  const b = await boardView(tenantId, now);
  return { totals: b.totals, recent: [...b.active].reverse().concat(b.done).slice(0, 20), openTabs: b.tabs.length };
}

export const tsOf = (d: Date) => Timestamp.fromDate(d);
