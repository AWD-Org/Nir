import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { INVITE_DAYS, MAX_TEAM, normalizeEmail } from "@/lib/domain/team";
import { col, fromFs } from "./db";

/** Equipo de un negocio: gerentes e invitaciones vigentes. Solo lo lee el servidor. */

export interface MemberRow {
  uid: string;
  email: string;
  name: string;
  canEditPage: boolean;
  addedAt: string;
}

export interface InviteRow {
  id: string;
  email: string;
  canEditPage: boolean;
  expiresAt: number;
}

export interface InviteDoc {
  tenantId: string;
  tenantName: string;
  email: string;
  canEditPage: boolean;
  createdBy: string;
  createdAt: unknown;
  expiresAt: number;
  usedAt: unknown | null;
  usedBy: string | null;
}

export const newInviteToken = () => randomBytes(24).toString("base64url");
export const inviteId = (token: string) => createHash("sha256").update(token).digest("hex");
export const inviteExpiry = () => Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000;

/** El enlace usa el dominio por el que entró el dueño (producción o pruebas). */
export async function inviteUrl(token: string) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}/invitacion/${token}`;
}

export async function getTeam(tenantId: string): Promise<{ members: MemberRow[]; invites: InviteRow[] }> {
  const [m, i] = await Promise.all([
    col.members().where("tenantId", "==", tenantId).get(),
    col.invites().where("tenantId", "==", tenantId).get(),
  ]);
  const users = await Promise.all(m.docs.map((d) => col.users().doc(d.id).get()));
  const now = Date.now();
  return {
    members: m.docs.map((d, k) => {
      const x = fromFs<{ canEditPage?: boolean; email?: string; addedAt?: string }>(d.data());
      const u = users[k].data() ?? {};
      return {
        uid: d.id,
        email: (u.email as string) || x.email || "",
        name: (u.displayName as string) || "",
        canEditPage: !!x.canEditPage,
        addedAt: x.addedAt ?? "",
      };
    }),
    invites: i.docs
      .map((d) => ({ id: d.id, ...(d.data() as InviteDoc) }))
      .filter((x) => !x.usedAt && x.expiresAt > now)
      .map((x) => ({ id: x.id, email: x.email, canEditPage: x.canEditPage, expiresAt: x.expiresAt })),
  };
}

/** Lugares ocupados (dueño + gerentes + invitaciones vigentes). */
export async function seatsUsed(tenantId: string, exceptInviteId?: string) {
  const t = await getTeam(tenantId);
  return 1 + t.members.length + t.invites.filter((i) => i.id !== exceptInviteId).length;
}

export const seatsLeft = (used: number) => Math.max(0, MAX_TEAM - used);

export const sameEmail = (a: string, b: string) => normalizeEmail(a) === normalizeEmail(b);
