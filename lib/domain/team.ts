import type { TenantRole } from "./types";

/** Personas por negocio, contando al dueño (incluidas en el plan). */
export const MAX_TEAM = 3;
/** Días que dura una invitación sin usarse. */
export const INVITE_DAYS = 7;

export type Perm = "menu" | "stats" | "page" | "account" | "team";

/**
 * Qué puede hacer cada papel. El gerente lleva la carta y ve estadísticas; la página (diseño, logo,
 * redes, Wi-Fi) solo si el dueño se lo activa. Cuenta, pagos, tarjetas, dirección y equipo: solo el dueño.
 */
export function can(role: TenantRole, canEditPage: boolean, perm: Perm): boolean {
  if (role === "owner") return true;
  if (perm === "menu" || perm === "stats") return true;
  if (perm === "page") return canEditPage;
  return false;
}

export const ROLE_LABEL: Record<TenantRole, string> = { owner: "Dueño", manager: "Gerente" };

export function normalizeEmail(e: string) {
  return e.trim().toLowerCase();
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
