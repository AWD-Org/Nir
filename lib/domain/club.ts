// Clientes frecuentes (tarjeta de la casa): reglas puras, sin Firebase ni cripto.
import { dayKey } from "./dates";
import type { ClubConfig, ClubMember, PublicClub, Tenant } from "./types";

export const CLUB = {
  /** Nombre provisional del plan que incluye la función. */
  planName: "Nir De la Casa",
  minGoal: 5,
  maxGoal: 12,
  defaultGoal: 8,
  rewardMax: 60,
  /** Entre sello y sello: evita dos sellos en la misma visita y funciona aunque cierren pasada la medianoche. */
  cooldownHours: 12,
  /** Vigencia del código QR del comensal (se renueva solo mientras la tarjeta está abierta). */
  tokenTtlSec: 90,
  pinLength: 4,
  pinMaxFails: 5,
  pinLockMinutes: 15,
  /** Intentos fallidos de PIN en todo el negocio en un día: al llegar, el PIN se pausa hasta cambiarlo o hasta mañana
   *  (frena a quien abre muchas cuentas para adivinarlo). */
  pinTenantMaxFails: 40,
  /** El día del negocio cambia a las 6:00 (una cantina que cierra a las 2:00 sigue en el mismo día). */
  dayStartsAtHour: 6,
} as const;

export const DEFAULT_CLUB: ClubConfig = { active: false, goal: CLUB.defaultGoal, reward: "", welcomeStamp: true };

export const clubEnabled = (t: Pick<Tenant, "features">) => !!t.features?.club;

/** Lo que se publica: solo con la función encendida, activa y con premio escrito. */
export function publicClub(t: Pick<Tenant, "features" | "club">): PublicClub | null {
  const c = t.club;
  if (!clubEnabled(t) || !c?.active || !c.reward.trim()) return null;
  return { goal: clampGoal(c.goal), reward: c.reward.trim(), welcomeStamp: c.welcomeStamp };
}

export const clampGoal = (n: number) => Math.min(CLUB.maxGoal, Math.max(CLUB.minGoal, Math.round(n) || CLUB.defaultGoal));

/** "Eli Salomón Martínez" → "Eli M."; sin nombre, la parte del correo antes de la @. */
export function shortName(displayName: string | null | undefined, email?: string | null): string {
  const parts = (displayName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    const local = (email ?? "").split("@")[0]?.replace(/[._\-+0-9]+/g, " ").trim().split(/\s+/)[0] ?? "";
    return local ? local.charAt(0).toUpperCase() + local.slice(1, 20) : "Cliente";
  }
  const first = parts[0].slice(0, 20);
  const last = parts.length > 1 ? ` ${parts[parts.length - 1].charAt(0).toUpperCase()}.` : "";
  return `${first.charAt(0).toUpperCase()}${first.slice(1)}${last}`;
}

/** ¿Puede recibir sello ahora? Si no, cuándo. */
export function stampWait(lastStampAt: string | null | undefined, now = new Date()): { ok: true } | { ok: false; nextAt: Date } {
  if (!lastStampAt) return { ok: true };
  const next = new Date(new Date(lastStampAt).getTime() + CLUB.cooldownHours * 3_600_000);
  return next <= now ? { ok: true } : { ok: false, nextAt: next };
}

/** Suma un sello. Al llegar a la meta se gana el premio y la tarjeta vuelve a cero. */
export function addStamp(m: Pick<ClubMember, "stamps" | "visits" | "rewards">, goal: number, now = new Date()) {
  const g = clampGoal(goal);
  const stamps = m.stamps + 1;
  const earned = stamps >= g;
  return {
    stamps: earned ? 0 : stamps,
    visits: m.visits + 1,
    rewards: m.rewards + (earned ? 1 : 0),
    lastStampAt: now.toISOString(),
    earned,
  };
}

/** Día del negocio (AAAAMMDD) para el PIN: empieza a las 6:00 de la Ciudad de México. */
export function businessDay(now = new Date()): string {
  return dayKey(new Date(now.getTime() - CLUB.dayStartsAtHour * 3_600_000));
}

/** PIN de 4 dígitos a partir de bytes aleatorios o de una firma. */
export function pinFromBytes(bytes: Uint8Array): string {
  const n = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
  return String(n % 10 ** CLUB.pinLength).padStart(CLUB.pinLength, "0");
}

/** Código del QR del comensal: NIR1.<código de tarjeta>.<vence en segundos base36>.<firma>. */
export function parseCardToken(raw: string): { code: string; exp: number; sig: string } | null {
  const m = /^NIR1\.([A-Za-z0-9]{8,32})\.([0-9a-z]{1,10})\.([A-Za-z0-9_-]{16,64})$/.exec(raw.trim());
  if (!m) return null;
  const exp = parseInt(m[2], 36);
  return Number.isFinite(exp) ? { code: m[1], exp, sig: m[3] } : null;
}

export const formatCardToken = (code: string, exp: number, sig: string) => `NIR1.${code}.${exp.toString(36)}.${sig}`;

/** "faltan 3" / "falta 1" */
export function missingLabel(stamps: number, goal: number): string {
  const left = Math.max(0, clampGoal(goal) - stamps);
  return left === 1 ? "Te falta 1" : `Te faltan ${left}`;
}

const LEADING = new Set(["un", "una", "unos", "unas", "el", "la", "los", "las", "tu", "tus", "dos", "tres", "cuatro", "cinco", "seis", "diez", "otro", "otra"]);

/** "Un mezcal de la casa" → "un mezcal de la casa" para ir a media frase (los nombres propios no se tocan). */
export function inSentence(reward: string): string {
  const r = reward.trim();
  const first = r.split(/\s+/)[0] ?? "";
  return LEADING.has(first.toLowerCase()) ? r.charAt(0).toLowerCase() + r.slice(1) : r;
}

/** ¿El PIN del negocio está pausado hoy por demasiados intentos fallidos? */
export function pinPaused(fails: { day: string; n: number } | null | undefined, now = new Date()): boolean {
  return !!fails && fails.day === businessDay(now) && fails.n >= CLUB.pinTenantMaxFails;
}
