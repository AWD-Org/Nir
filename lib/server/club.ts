import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { cookies } from "next/headers";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { addStamp, businessDay, CLUB, formatCardToken, parseCardToken, pinFromBytes, pinPaused, publicClub, shortName, stampWait } from "@/lib/domain/club";
import { dayKey } from "@/lib/domain/dates";
import type { ClubCoupon, ClubMember, PublicClub, Tenant } from "@/lib/domain/types";
import { col, fromFs, getTenant, nowTs } from "./db";

export const DINER_COOKIE = "__nir_c";
/** Máximo que permite Firebase para una cookie de sesión. */
export const DINER_SESSION_DAYS = 14;

export class ClubError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

// ── Comensal ────────────────────────────────────────────────────────────────

export interface Diner {
  uid: string;
  email: string;
  name: string;
}

/** Sesión del comensal (cookie aparte de la del panel: una misma cuenta de Google puede ser ambas). */
export async function getDiner(): Promise<Diner | null> {
  const raw = (await cookies()).get(DINER_COOKIE)?.value;
  if (!raw) return null;
  try {
    const d = await adminAuth().verifySessionCookie(raw, true);
    const doc = await col.diners().doc(d.uid).get();
    if (!doc.exists) return null;
    const data = doc.data()!;
    return { uid: d.uid, email: (data.email as string) ?? "", name: (data.name as string) ?? "Cliente" };
  } catch {
    return null;
  }
}

/** Crea o actualiza el perfil del comensal y devuelve la cookie. */
export async function startDinerSession(idToken: string, wantedName?: string) {
  const auth = adminAuth();
  const decoded = await auth.verifyIdToken(idToken, true);
  if (Date.now() / 1000 - decoded.auth_time > 10 * 60) throw new ClubError("Vuelve a entrar.", 401);
  const record = await auth.getUser(decoded.uid);
  const ref = col.diners().doc(decoded.uid);
  const snap = await ref.get();
  const name = shortName(wantedName?.trim() || record.displayName, record.email);
  const now = nowTs();
  if (!snap.exists) {
    await ref.set({ email: (record.email ?? "").toLowerCase(), name, createdAt: now, lastLoginAt: now });
  } else {
    await ref.update({ lastLoginAt: now, ...(wantedName?.trim() ? { name } : {}) });
  }
  const expiresIn = DINER_SESSION_DAYS * 24 * 60 * 60 * 1000;
  const cookie = await auth.createSessionCookie(idToken, { expiresIn });
  return { cookie, maxAge: expiresIn / 1000, uid: decoded.uid, name: snap.exists && !wantedName?.trim() ? ((snap.data()!.name as string) ?? name) : name };
}

// ── Secretos por negocio ────────────────────────────────────────────────────

interface Secrets {
  key: string;
  scannerHash: string | null;
  pinSalt: number;
  /** Intentos fallidos de PIN del día en todo el negocio. */
  pinFails?: { day: string; n: number } | null;
}

async function secrets(tenantId: string, tx?: Transaction): Promise<Secrets> {
  const ref = col.clubSecrets().doc(tenantId);
  const snap = tx ? await tx.get(ref) : await ref.get();
  if (snap.exists) return snap.data() as Secrets;
  const s: Secrets = { key: randomBytes(32).toString("hex"), scannerHash: null, pinSalt: 0 };
  // create() falla si otro proceso lo creó primero: entonces se lee el suyo.
  try {
    await ref.create({ ...s, tenantId, createdAt: nowTs() });
    return s;
  } catch {
    return (await ref.get()).data() as Secrets;
  }
}

const hmac = (key: string, data: string) => createHmac("sha256", Buffer.from(key, "hex")).update(data).digest();
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

function sameSig(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const sign = (key: string, code: string, exp: number) => hmac(key, `card:${code}:${exp}`).toString("base64url").slice(0, 22);

export async function cardToken(tenantId: string, code: string, now = new Date()) {
  const s = await secrets(tenantId);
  const exp = Math.floor(now.getTime() / 1000) + CLUB.tokenTtlSec;
  return { token: formatCardToken(code, exp, sign(s.key, code, exp)), exp };
}

/** PIN del día para registrar visitas sin escáner. */
export async function dayPin(tenantId: string, now = new Date()) {
  const s = await secrets(tenantId);
  return pinFromBytes(hmac(s.key, `pin:${businessDay(now)}:${s.pinSalt}`));
}

export async function rotatePin(tenantId: string) {
  await secrets(tenantId);
  // PIN nuevo: también se reanuda si estaba pausado por intentos fallidos.
  await col.clubSecrets().doc(tenantId).update({ pinSalt: FieldValue.increment(1), pinFails: null });
}

export async function pinStatus(tenantId: string, now = new Date()) {
  const s = await secrets(tenantId);
  return { paused: pinPaused(s.pinFails, now) };
}

/**
 * Revisa el PIN escrito. Si el negocio ya acumuló demasiados intentos fallidos hoy, el PIN queda pausado
 * (solo sirve el escáner) hasta que el dueño lo cambie o empiece otro día.
 */
async function checkPin(tenantId: string, pin: string, now: Date): Promise<boolean> {
  const s = await secrets(tenantId);
  if (pinPaused(s.pinFails, now)) throw new ClubError("El PIN está pausado por muchos intentos equivocados. Pide que escaneen tu código.", 429);
  const good = pinFromBytes(hmac(s.key, `pin:${businessDay(now)}:${s.pinSalt}`));
  const ok = /^\d{4}$/.test(pin) && sameSig(pin, good);
  if (!ok) {
    const day = businessDay(now);
    const n = s.pinFails?.day === day ? s.pinFails.n + 1 : 1;
    await col.clubSecrets().doc(tenantId).update({ pinFails: { day, n } });
  }
  return ok;
}

/** Enlace del escáner: un token largo que vive solo en el celular del negocio; aquí se guarda su hash. */
export async function createScanner(tenantId: string) {
  await secrets(tenantId);
  const token = randomBytes(24).toString("base64url");
  await col.clubSecrets().doc(tenantId).update({ scannerHash: sha256(token), scannerCreatedAt: nowTs() });
  return token;
}

export async function revokeScanner(tenantId: string) {
  await secrets(tenantId);
  await col.clubSecrets().doc(tenantId).update({ scannerHash: null, scannerCreatedAt: null });
}

export async function scannerInfo(tenantId: string) {
  const snap = await col.clubSecrets().doc(tenantId).get();
  const d = snap.exists ? snap.data()! : null;
  return { active: !!d?.scannerHash, createdAt: d?.scannerCreatedAt ? fromFs<string>(d.scannerCreatedAt) : null };
}

/** Negocio del escáner; null si el enlace ya no sirve. */
export async function scannerTenant(token: string | null | undefined): Promise<string | null> {
  if (!token || token.length < 20 || token.length > 64) return null;
  const q = await col.clubSecrets().where("scannerHash", "==", sha256(token)).limit(1).get();
  return q.empty ? null : q.docs[0].id;
}

// ── Tarjeta ─────────────────────────────────────────────────────────────────

export const memberId = (tenantId: string, uid: string) => `${tenantId}_${uid}`;

/** Negocio con la tarjeta disponible (función encendida, activa, cuenta publicada). */
export async function clubTenant(tenantId: string): Promise<{ tenant: Tenant; club: PublicClub }> {
  const tenant = await getTenant(tenantId);
  const club = tenant ? publicClub(tenant) : null;
  if (!tenant || !club || !["active", "due", "grace", "preview"].includes(tenant.status)) {
    throw new ClubError("Este negocio no tiene tarjeta de la casa.", 404);
  }
  return { tenant, club };
}

async function openCoupons(tenantId: string, uid: string) {
  const q = await col.clubCoupons().where("tenantId", "==", tenantId).where("uid", "==", uid).where("redeemedAt", "==", null).limit(10).get();
  return q.docs.map((d) => fromFs<ClubCoupon>({ id: d.id, ...d.data() })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getMember(tenantId: string, uid: string) {
  const snap = await col.clubMembers().doc(memberId(tenantId, uid)).get();
  return snap.exists ? fromFs<ClubMember>({ id: snap.id, ...snap.data() }) : null;
}

/** Lo que ve el comensal en su tarjeta. */
export async function memberView(tenantId: string, uid: string, now = new Date()) {
  const m = await getMember(tenantId, uid);
  if (!m) return null;
  const [coupons, token] = await Promise.all([openCoupons(tenantId, uid), cardToken(tenantId, m.code, now)]);
  const wait = stampWait(m.lastStampAt, now);
  return {
    stamps: m.stamps,
    visits: m.visits,
    rewards: m.rewards,
    lastStampAt: m.lastStampAt,
    nextStampAt: wait.ok ? null : wait.nextAt.toISOString(),
    coupons: coupons.map((c) => ({ id: c.id, title: c.title, createdAt: c.createdAt })),
    token: token.token,
    tokenExp: token.exp,
  };
}

function bump(tenantId: string, field: "joins" | "stamps" | "rewards" | "redeems", tx: Transaction, now = new Date()) {
  const date = dayKey(now);
  tx.set(col.stats().doc(`${tenantId}_${date}`), { tenantId, date, club: { [field]: FieldValue.increment(1) } }, { merge: true });
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
function newCode() {
  const b = randomBytes(12);
  return Array.from(b, (x) => CODE_CHARS[x % CODE_CHARS.length]).join("");
}

/** Une al comensal a la tarjeta del negocio (con el primer sello de regalo, si aplica). */
export async function joinClub(tenantId: string, diner: Diner, now = new Date()) {
  const { club } = await clubTenant(tenantId);
  const ref = col.clubMembers().doc(memberId(tenantId, diner.uid));
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return { joined: false };
    tx.set(ref, {
      tenantId,
      uid: diner.uid,
      name: diner.name,
      code: newCode(),
      stamps: club.welcomeStamp ? 1 : 0,
      visits: 0,
      rewards: 0,
      redeemed: 0,
      joinedAt: nowTs(),
      lastStampAt: null,
      pinFails: 0,
      pinLockedUntil: null,
    });
    bump(tenantId, "joins", tx, now);
    return { joined: true };
  });
}

export interface StampResult {
  name: string;
  stamps: number;
  goal: number;
  earned: boolean;
  reward: string;
}

/** Registra una visita (escáner o PIN). Un sello cada 12 horas; al completar, crea el premio. */
async function stampRef(tenantId: string, ref: FirebaseFirestore.DocumentReference, club: PublicClub, now: Date, tx: Transaction): Promise<StampResult> {
  const snap = await tx.get(ref);
  if (!snap.exists) throw new ClubError("Esa tarjeta no existe.", 404);
  const m = snap.data() as ClubMember & { lastStampAt: FirebaseFirestore.Timestamp | null };
  const last = m.lastStampAt ? m.lastStampAt.toDate().toISOString() : null;
  const wait = stampWait(last, now);
  if (!wait.ok) {
    const h = wait.nextAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });
    throw new ClubError(`Ya tiene el sello de esta visita. El siguiente se puede a partir de las ${h}.`, 409);
  }
  const next = addStamp(m, club.goal, now);
  tx.update(ref, { stamps: next.stamps, visits: next.visits, rewards: next.rewards, lastStampAt: nowTs(), pinFails: 0 });
  bump(tenantId, "stamps", tx, now);
  if (next.earned) {
    tx.set(col.clubCoupons().doc(), { tenantId, uid: m.uid, kind: "reward", title: club.reward, createdAt: nowTs(), redeemedAt: null });
    bump(tenantId, "rewards", tx, now);
  }
  return { name: m.name, stamps: next.earned ? club.goal : next.stamps, goal: club.goal, earned: next.earned, reward: club.reward };
}

/** Lee el QR del comensal desde el escáner del negocio. */
export async function lookupCard(tenantId: string, raw: string, now = new Date()) {
  const t = parseCardToken(raw);
  if (!t) throw new ClubError("Ese código no es una tarjeta de la casa.", 400);
  const s = await secrets(tenantId);
  if (!sameSig(t.sig, sign(s.key, t.code, t.exp))) throw new ClubError("Esa tarjeta es de otro negocio o el código no es válido.", 400);
  if (t.exp < now.getTime() / 1000) throw new ClubError("El código ya venció. Pide al cliente que abra su tarjeta de nuevo.", 410);
  const q = await col.clubMembers().where("tenantId", "==", tenantId).where("code", "==", t.code).limit(1).get();
  if (q.empty) throw new ClubError("Esa tarjeta ya no existe.", 404);
  const m = fromFs<ClubMember>({ id: q.docs[0].id, ...q.docs[0].data() });
  const { club } = await clubTenant(tenantId);
  const wait = stampWait(m.lastStampAt, now);
  return {
    memberId: m.id,
    name: m.name,
    stamps: m.stamps,
    goal: club.goal,
    visits: m.visits,
    reward: club.reward,
    canStamp: wait.ok,
    nextStampAt: wait.ok ? null : wait.nextAt.toISOString(),
    coupons: (await openCoupons(tenantId, m.uid)).map((c) => ({ id: c.id, title: c.title })),
  };
}

export async function stampFromScanner(tenantId: string, raw: string, now = new Date()) {
  const card = await lookupCard(tenantId, raw, now);
  const { club } = await clubTenant(tenantId);
  return adminDb().runTransaction((tx) => stampRef(tenantId, col.clubMembers().doc(card.memberId), club, now, tx));
}

/** El comensal escribe el PIN del día que le dicta el mesero (o lo teclea el mesero en su celular). */
export async function stampWithPin(tenantId: string, uid: string, pin: string, now = new Date()) {
  const { club } = await clubTenant(tenantId);
  const ref = col.clubMembers().doc(memberId(tenantId, uid));
  // El candado por cliente va primero: con la tarjeta bloqueada ni siquiera se revisa el PIN.
  const pre = await ref.get();
  const lockedPre = pre.exists && pre.data()!.pinLockedUntil ? pre.data()!.pinLockedUntil.toDate() : null;
  if (lockedPre && lockedPre > now) throw new ClubError("Demasiados intentos. Espera unos minutos o pide que escaneen tu código.", 429);
  const ok = await checkPin(tenantId, pin, now);
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ClubError("Primero empieza tu tarjeta.", 404);
    const d = snap.data()!;
    const locked = d.pinLockedUntil ? d.pinLockedUntil.toDate() : null;
    if (locked && locked > now) throw new ClubError("Demasiados intentos. Espera unos minutos o pide que escaneen tu código.", 429);
    if (!ok) {
      const fails = ((d.pinFails as number) ?? 0) + 1;
      tx.update(ref, fails >= CLUB.pinMaxFails ? { pinFails: 0, pinLockedUntil: new Date(now.getTime() + CLUB.pinLockMinutes * 60_000) } : { pinFails: fails });
      return { ok: false as const, error: fails >= CLUB.pinMaxFails ? "Demasiados intentos. Espera 15 minutos." : "Ese PIN no es el de hoy." };
    }
    return { ok: true as const, result: await stampRef(tenantId, ref, club, now, tx) };
  });
}

/** Canjea un premio. Desde el escáner (cualquier comensal del negocio) o con PIN (solo el propio). */
export async function redeemCoupon(tenantId: string, couponId: string, uid?: string, now = new Date()) {
  const ref = col.clubCoupons().doc(couponId);
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const c = snap.data();
    if (!snap.exists || c!.tenantId !== tenantId || (uid && c!.uid !== uid)) throw new ClubError("Ese premio no existe.", 404);
    if (c!.redeemedAt) throw new ClubError("Ese premio ya se canjeó.", 409);
    tx.update(ref, { redeemedAt: nowTs() });
    tx.update(col.clubMembers().doc(memberId(tenantId, c!.uid)), { redeemed: FieldValue.increment(1) });
    bump(tenantId, "redeems", tx, now);
    return { title: c!.title as string };
  });
}

export async function redeemWithPin(tenantId: string, uid: string, couponId: string, pin: string, now = new Date()) {
  const ref = col.clubMembers().doc(memberId(tenantId, uid));
  const snap = await ref.get();
  if (!snap.exists) throw new ClubError("Primero empieza tu tarjeta.", 404);
  const locked = snap.data()!.pinLockedUntil?.toDate?.() as Date | undefined;
  if (locked && locked > now) throw new ClubError("Demasiados intentos. Espera unos minutos o pide que escaneen tu código.", 429);
  if (!(await checkPin(tenantId, pin, now))) {
    const fails = ((snap.data()!.pinFails as number) ?? 0) + 1;
    await ref.update(fails >= CLUB.pinMaxFails ? { pinFails: 0, pinLockedUntil: new Date(now.getTime() + CLUB.pinLockMinutes * 60_000) } : { pinFails: fails });
    throw new ClubError(fails >= CLUB.pinMaxFails ? "Demasiados intentos. Espera 15 minutos." : "Ese PIN no es el de hoy.", 400);
  }
  await ref.update({ pinFails: 0 });
  return redeemCoupon(tenantId, couponId, uid, now);
}

// ── Panel del dueño ─────────────────────────────────────────────────────────

export async function clubOverview(tenantId: string, now = new Date()) {
  const from = dayKey(new Date(now.getTime() - 29 * 86_400_000));
  const [members, statsQ] = await Promise.all([
    col.clubMembers().where("tenantId", "==", tenantId).limit(500).get(),
    // Mismo orden que el índice existente (tenantId, date desc): sin orderBy, Firestore pide otro índice.
    col.stats().where("tenantId", "==", tenantId).where("date", ">=", from).orderBy("date", "desc").get(),
  ]);
  const list = members.docs.map((d) => fromFs<ClubMember>({ id: d.id, ...d.data() }));
  const sum = { joins: 0, stamps: 0, rewards: 0, redeems: 0 };
  for (const d of statsQ.docs) {
    const c = (d.data().club ?? {}) as Partial<typeof sum>;
    for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += c[k] ?? 0;
  }
  const returning = list.filter((m) => m.visits >= 2).length;
  const recent = list
    .sort((a, b) => (b.lastStampAt ?? b.joinedAt).localeCompare(a.lastStampAt ?? a.joinedAt))
    .slice(0, 50)
    .map((m) => ({ id: m.id, name: m.name, stamps: m.stamps, visits: m.visits, rewards: m.rewards, redeemed: m.redeemed, lastAt: m.lastStampAt ?? m.joinedAt }));
  return { total: list.length, capped: list.length >= 500, returning, last30: sum, recent };
}

// ── Borrar cuenta del comensal (derechos ARCO) ──────────────────────────────

export async function deleteDiner(uid: string) {
  const db = adminDb();
  const [members, coupons, user] = await Promise.all([
    col.clubMembers().where("uid", "==", uid).get(),
    col.clubCoupons().where("uid", "==", uid).get(),
    col.users().doc(uid).get(),
  ]);
  const refs = [...members.docs.map((d) => d.ref), ...coupons.docs.map((d) => d.ref), col.diners().doc(uid)];
  for (let i = 0; i < refs.length; i += 400) {
    const b = db.batch();
    for (const r of refs.slice(i, i + 400)) b.delete(r);
    await b.commit();
  }
  // Si esa misma cuenta también es dueña o gerente de un negocio, su acceso al panel se queda.
  if (!user.exists) await adminAuth().deleteUser(uid).catch(() => {});
  else await adminAuth().revokeRefreshTokens(uid).catch(() => {});
}

/** Tarjetas del comensal en todos los negocios (para su página de cuenta). */
export async function dinerCards(uid: string) {
  const q = await col.clubMembers().where("uid", "==", uid).limit(50).get();
  const members = q.docs.map((d) => fromFs<ClubMember>({ id: d.id, ...d.data() }));
  const tenants = await Promise.all(members.map((m) => getTenant(m.tenantId)));
  return members.map((m, i) => ({ tenantName: tenants[i]?.name ?? "Negocio", slug: tenants[i]?.slug ?? null, stamps: m.stamps, goal: tenants[i]?.club?.goal ?? CLUB.defaultGoal, visits: m.visits, rewards: m.rewards }));
}
