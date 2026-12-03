import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { adminAuth } from "@/lib/firebase/admin";
import { isEditable } from "@/lib/domain/constants";
import { can, type Perm } from "@/lib/domain/team";
import type { Role, Tenant, TenantRole } from "@/lib/domain/types";
import { col, getTenant, getUser } from "./db";

export const SESSION_COOKIE = "__session";
export const SESSION_DAYS = 7;

export interface Session {
  uid: string;
  email: string;
  /** Correo verificado (Google lo da por hecho; con contraseña se verifica con el enlace). */
  emailVerified: boolean;
  name: string;
  role: Role;
  tenantId: string | null;
  /** Papel en su negocio: dueño o gerente invitado. */
  tenantRole: TenantRole;
}

/** Solo existe una cuenta de equipo: la de AMOXTLI® (superadmin). */
export const isStaffRole = (r: Role) => r === "superadmin";

/** Sesión verificada en el servidor (cookie de sesión de Firebase, revocable). */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const d = await adminAuth().verifySessionCookie(raw, true);
    // La consola solo es de la cuenta de SUPERADMIN_EMAILS: una sesión vieja de otro correo con rol de
    // equipo no entra (aunque su cookie siga vigente).
    const supers = (process.env.SUPERADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
    const isSuperEmail = !!d.email && supers.includes(d.email.toLowerCase());
    // La cuenta de AMOXTLI® con una sesión de dueño (anterior a la verificación y al código) no sirve:
    // tiene que volver a entrar para pasar por la verificación.
    if (isSuperEmail && d.role !== "superadmin") return null;
    const role: Role = d.role === "superadmin" && isSuperEmail ? "superadmin" : "owner";
    let tenantId = (d.tenantId as string | undefined) ?? null;
    let tenantRole: TenantRole = d.tenantRole === "manager" ? "manager" : "owner";
    if (!tenantId && role === "owner") {
      // La cookie se creó antes de que existiera el negocio (o la invitación): se lee del perfil (1 lectura).
      const u = await getUser(d.uid);
      tenantId = u?.tenantId ?? null;
      if ((u as { tenantRole?: string } | null)?.tenantRole === "manager") tenantRole = "manager";
    }
    return {
      uid: d.uid,
      email: d.email ?? "",
      emailVerified: !!d.email_verified,
      name: (d.name as string | undefined) ?? d.email ?? "",
      role,
      tenantId,
      tenantRole,
    };
  } catch {
    return null;
  }
});

export async function requireSession(next = "/admin"): Promise<Session> {
  const s = await getSession();
  if (!s) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return s;
}

export async function requireStaff(): Promise<Session> {
  const s = await requireSession("/console");
  if (!isStaffRole(s.role)) redirect("/admin");
  return s;
}

export interface OwnerContext {
  session: Session;
  tenant: Tenant;
  /** Cuenta suspendida o cancelada: el admin queda en solo lectura (RN09). */
  readOnly: boolean;
  /** Dueño o gerente, y si el gerente puede editar la página. */
  role: TenantRole;
  canEditPage: boolean;
  can: (perm: Perm) => boolean;
}

/**
 * Papel real en el negocio. El dueño se confirma con el negocio (ownerUid); un gerente, con su
 * documento members/{uid} (si el dueño lo quitó, ya no entra aunque su sesión siga viva).
 */
async function membership(session: Session, tenant: Tenant): Promise<{ role: TenantRole; canEditPage: boolean } | null> {
  if (tenant.ownerUid === session.uid) return { role: "owner", canEditPage: true };
  const m = await col.members().doc(session.uid).get();
  if (!m.exists || m.data()!.tenantId !== tenant.id) return null;
  return { role: "manager", canEditPage: !!m.data()!.canEditPage };
}

function context(session: Session, tenant: Tenant, m: { role: TenantRole; canEditPage: boolean }): OwnerContext {
  return { session, tenant, readOnly: !isEditable(tenant.status), role: m.role, canEditPage: m.canEditPage, can: (p) => can(m.role, m.canEditPage, p) };
}

/**
 * Para páginas del admin: solo el dueño entra a su propio negocio. AMOXTLI® no entra al panel de los
 * negocios (evita cambios por error y malentendidos); administra cuentas desde la consola.
 */
export const requireOwner = cache(async (need?: Perm): Promise<OwnerContext> => {
  const session = await requireSession("/admin");
  if (isStaffRole(session.role)) redirect("/console");
  if (!session.tenantId) redirect("/admin/bienvenida");
  const tenant = await getTenant(session.tenantId);
  if (!tenant) redirect("/admin/bienvenida");
  const m = await membership(session, tenant);
  // Ya no es del equipo (lo quitaron): fuera, a entrar de nuevo.
  if (!m) redirect("/api/salir");
  const ctx = context(session, tenant, m);
  if (need && !ctx.can(need)) redirect("/admin");
  return ctx;
});

/** Para Server Actions: mismo contexto, pero lanza errores en lugar de redirigir. */
export async function ownerForAction(need: Perm = "menu"): Promise<OwnerContext> {
  const session = await getSession();
  if (!session) throw new ActionError("Tu sesión terminó. Vuelve a entrar.");
  if (isStaffRole(session.role)) throw new ActionError("La cuenta de AMOXTLI® no edita negocios.");
  if (!session.tenantId) throw new ActionError("Primero crea tu negocio.");
  const tenant = await getTenant(session.tenantId);
  if (!tenant) throw new ActionError("No encontramos tu negocio.");
  const m = await membership(session, tenant);
  if (!m) throw new ActionError("Ya no tienes acceso a este negocio.");
  const ctx = context(session, tenant, m);
  if (!ctx.can(need)) throw new ActionError(need === "page" ? "El dueño no te dio permiso de editar la página." : "Solo el dueño del negocio puede hacer esto.");
  if (ctx.readOnly) throw new ActionError("Tu cuenta está suspendida. Registra tu pago para volver a editar.");
  return ctx;
}

export async function staffForAction(): Promise<Session> {
  const s = await getSession();
  if (!s || !isStaffRole(s.role)) throw new ActionError("Solo el equipo de AMOXTLI® puede hacer esto.");
  return s;
}

export class ActionError extends Error {}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/** Envuelve una Server Action para devolver errores legibles en lugar de excepciones. */
export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message };
    // redirect() y notFound() de Next se propagan.
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
    console.error(e);
    return { ok: false, error: "Algo salió mal. Intenta de nuevo en un momento." };
  }
}
