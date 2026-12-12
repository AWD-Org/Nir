// Pedidos desde la mesa: reglas puras (precios, validación, estados). Sin Firebase.
import { applyPromotions, type PromoItem } from "./promotions";
import type { OrderLine, OrderMode, OrderStatus, OrderingConfig, PublicOrdering, PublicPage, Tenant } from "./types";

export const ORDERS = {
  /** Nombre provisional del plan que incluye pedidos. */
  planName: "Nir Sobremesa",
  maxLines: 30,
  maxQty: 20,
  noteMax: 140,
  nameMax: 30,
  /** Cuánto vive la mesa firmada que deja la tarjeta (una comida larga). */
  tableTtlHours: 5,
} as const;

export const DEFAULT_ORDERING: OrderingConfig = { active: false, mode: "tab", approval: false, askName: false, paused: false };

/**
 * Por ahora solo se pide desde una mesa: todo lo de la mesa se junta en su cuenta y se paga al final.
 * "inperson" (versión anterior) funciona igual que "tab". Para llevar y mostrador llegan con pagar al pedir.
 */
export const MODE_LABEL: Record<OrderMode, string> = {
  inperson: "Cuenta por mesa",
  tab: "Cuenta por mesa",
  prepay: "Pagar al pedir",
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Por aprobar",
  new: "Recibido",
  preparing: "En preparación",
  ready: "Listo",
  delivered: "Entregado",
  rejected: "No aceptado",
  cancelled: "Cancelado",
};

/** Siguiente paso en cocina. */
export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = { pending: "new", new: "preparing", preparing: "ready", ready: "delivered" };

export const ordersEnabled = (t: Pick<Tenant, "features">) => !!t.features?.orders;

/** Lo que se publica. Pagar al pedir necesita pagos en línea (fase 2): mientras, no se publica. */
export function publicOrdering(t: Pick<Tenant, "features" | "ordering">, paymentsReady = false): PublicOrdering | null {
  const o = t.ordering;
  if (!ordersEnabled(t) || !o?.active) return null;
  if (o.mode === "prepay" && !paymentsReady) return null;
  return { mode: o.mode, askName: o.askName, paused: o.paused };
}

/** Lo que manda el celular (no trae precios: el servidor los calcula). */
export interface CartLineInput {
  itemId: string;
  variant?: string | null;
  options?: string[];
  qty: number;
  note?: string;
}

export class OrderProblem extends Error {}

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * Arma las líneas del pedido con los precios de la carta publicada y las promociones vigentes en `now`.
 * Rechaza productos que no existen, agotados, variantes u opciones inválidas y cantidades fuera de rango.
 */
export function priceLines(page: Pick<PublicPage, "menu" | "promotions">, input: CartLineInput[], now: Date): OrderLine[] {
  if (!Array.isArray(input) || input.length === 0) throw new OrderProblem("Tu pedido está vacío.");
  if (input.length > ORDERS.maxLines) throw new OrderProblem("Son demasiados productos en un solo pedido.");
  const { categories } = applyPromotions(page.menu.categories, page.promotions, now);
  const items = new Map<string, PromoItem>();
  for (const c of categories) for (const i of c.items) items.set(i.id, i);
  const kinds = new Map((page.promotions ?? []).map((p) => [p.id, p.kind]));

  return input.map((raw) => {
    const item = items.get(String(raw?.itemId ?? ""));
    if (!item) throw new OrderProblem("Uno de los productos ya no está en la carta. Revisa tu pedido.");
    if (!item.available) throw new OrderProblem(`${item.name} se acabó. Quítalo de tu pedido.`);
    const qty = Math.floor(Number(raw.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > ORDERS.maxQty) throw new OrderProblem(`Revisa la cantidad de ${item.name}.`);

    let base = item.priceCents;
    let variant: string | null = null;
    if (item.variants.length) {
      const v = item.variants.find((x) => x.name === raw.variant);
      if (!v) throw new OrderProblem(`Elige el tamaño o presentación de ${item.name}.`);
      variant = v.name;
      base = v.priceCents;
    }

    const picked = Array.isArray(raw.options) ? raw.options.map((o) => String(o)) : [];
    const chosen: string[] = [];
    let extras = 0;
    for (const g of item.options ?? []) {
      const mine = g.choices.filter((c) => picked.includes(`${g.name}: ${c.name}`));
      if (mine.length < g.min) throw new OrderProblem(`Elige ${g.name.toLowerCase()} para ${item.name}.`);
      if (mine.length > g.max) throw new OrderProblem(`En ${item.name} solo puedes elegir ${g.max} en ${g.name.toLowerCase()}.`);
      for (const c of mine) {
        chosen.push(`${g.name}: ${c.name}`);
        extras += c.priceCents;
      }
    }
    if (picked.length !== chosen.length) throw new OrderProblem(`Una opción de ${item.name} ya no existe. Vuelve a elegirla.`);

    const unit = base + extras;
    const promoKind = item.promo ? kinds.get(item.promo.id) : undefined;
    // 2×1: de cada dos, se cobra una (los extras se cobran en todas).
    const lineCents = promoKind === "2x1" ? base * (qty - Math.floor(qty / 2)) + extras * qty : unit * qty;
    return {
      itemId: item.id,
      name: item.name,
      variant,
      options: chosen,
      qty,
      unitCents: unit,
      lineCents,
      note: clean(raw.note, ORDERS.noteMax),
      promo: item.promo?.tag ?? null,
    };
  });
}

export const orderTotal = (lines: Pick<OrderLine, "lineCents">[]) => lines.reduce((a, l) => a + l.lineCents, 0);

export const cleanName = (s: unknown) => clean(s, ORDERS.nameMax);

/** Mismo producto con las mismas elecciones y nota: se suma la cantidad en lugar de otra línea. */
export const lineKey = (l: Pick<CartLineInput, "itemId" | "variant" | "options" | "note">) =>
  JSON.stringify([l.itemId, l.variant ?? null, [...(l.options ?? [])].sort(), (l.note ?? "").trim()]);

/** Estados que el equipo todavía tiene que atender. */
export const ACTIVE: OrderStatus[] = ["pending", "new", "preparing", "ready"];

/** ¿Puede el equipo pasar de un estado a otro? */
export function canMove(from: OrderStatus, to: OrderStatus): boolean {
  if (to === "rejected") return from === "pending" || from === "new";
  if (to === "cancelled") return ACTIVE.includes(from);
  return NEXT_STATUS[from] === to;
}

/** Una línea de la cuenta de la mesa: lo mismo pedido en varias rondas se suma. */
export interface BillLine {
  name: string;
  detail: string;
  qty: number;
  lineCents: number;
}

/** Junta las líneas de todos los pedidos de la mesa (sin rechazados ni cancelados). */
export function groupBill(orders: { status: string; lines: OrderLine[] }[]): { lines: BillLine[]; totalCents: number } {
  const map = new Map<string, BillLine>();
  for (const o of orders) {
    if (o.status === "rejected" || o.status === "cancelled") continue;
    for (const l of o.lines) {
      const detail = [l.variant, ...l.options.map((x) => x.split(": ")[1] ?? x)].filter(Boolean).join(", ");
      const key = JSON.stringify([l.name, detail, l.unitCents, l.promo]);
      const cur = map.get(key);
      if (cur) {
        cur.qty += l.qty;
        cur.lineCents += l.lineCents;
      } else map.set(key, { name: l.name, detail, qty: l.qty, lineCents: l.lineCents });
    }
  }
  const lines = [...map.values()];
  return { lines, totalCents: lines.reduce((a, l) => a + l.lineCents, 0) };
}

/** Propinas sugeridas que se imprimen en la cuenta (no se cobran solas). */
export const TIP_SUGGESTIONS = [10, 15, 20];
export const tipOf = (cents: number, pct: number) => Math.round((cents * pct) / 100 / 100) * 100;

/** Línea que agrega el mesero a mano (algo que no está en la carta o un ajuste). */
export interface CustomLineInput {
  name: string;
  priceCents: number;
  qty: number;
}

export function customLines(input: unknown): OrderLine[] {
  if (!Array.isArray(input)) return [];
  if (input.length > ORDERS.maxLines) throw new OrderProblem("Son demasiadas líneas.");
  return input.map((raw: Partial<CustomLineInput>) => {
    const name = clean(raw?.name, 60);
    const price = Math.round(Number(raw?.priceCents));
    const qty = Math.floor(Number(raw?.qty));
    if (!name) throw new OrderProblem("Escribe qué se agrega.");
    if (!Number.isFinite(price) || price < 0 || price > 10_000_000) throw new OrderProblem(`Revisa el precio de ${name}.`);
    if (!Number.isFinite(qty) || qty < 1 || qty > ORDERS.maxQty) throw new OrderProblem(`Revisa la cantidad de ${name}.`);
    return { itemId: "", name, variant: null, options: [], qty, unitCents: price, lineCents: price * qty, note: "", promo: null };
  });
}
