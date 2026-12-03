"use server";

import { revalidatePath } from "next/cache";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { EMAIL_RE, MAX_TEAM, normalizeEmail } from "@/lib/domain/team";
import { logAudit } from "@/lib/server/audit";
import { col, nowTs } from "@/lib/server/db";
import { ActionError, getSession, isStaffRole, ownerForAction, run } from "@/lib/server/session";
import { inviteExpiry, inviteId, inviteUrl, newInviteToken, sameEmail, seatsUsed, type InviteDoc } from "@/lib/server/team";

const supers = () => (process.env.SUPERADMIN_EMAILS ?? "").split(",").map((e) => normalizeEmail(e)).filter(Boolean);
const FULL = `Tu plan incluye hasta ${MAX_TEAM} personas contando al dueño. Quita a alguien o cancela una invitación para invitar a otra persona.`;

/** El dueño invita a un gerente: devuelve el enlace (un solo uso, 7 días, solo para ese correo). */
export async function createInvite(input: { email: string; canEditPage: boolean }) {
  return run(async () => {
    const ctx = await ownerForAction("team");
    const email = normalizeEmail(input.email);
    if (!EMAIL_RE.test(email)) throw new ActionError("Escribe un correo válido.");
    if (sameEmail(email, ctx.session.email)) throw new ActionError("Ese es tu propio correo.");
    if (supers().includes(email)) throw new ActionError("Ese correo no se puede invitar.");

    const t = await col.members().where("tenantId", "==", ctx.tenant.id).get();
    const users = await Promise.all(t.docs.map((d) => col.users().doc(d.id).get()));
    if (users.some((u) => sameEmail((u.data()?.email as string) ?? "", email))) throw new ActionError("Esa persona ya está en tu equipo.");

    // Una invitación vigente al mismo correo se reemplaza (el enlace anterior deja de servir).
    const prev = await col.invites().where("tenantId", "==", ctx.tenant.id).where("email", "==", email).get();
    const prevIds = prev.docs.map((d) => d.id);
    const used = await seatsUsed(ctx.tenant.id);
    const freed = prev.docs.filter((d) => !d.data().usedAt && (d.data().expiresAt as number) > Date.now()).length;
    if (used - freed >= MAX_TEAM) throw new ActionError(FULL);

    const token = newInviteToken();
    const batch = adminDb().batch();
    prevIds.forEach((id) => batch.delete(col.invites().doc(id)));
    const doc: InviteDoc = {
      tenantId: ctx.tenant.id,
      tenantName: ctx.tenant.name,
      email,
      canEditPage: !!input.canEditPage,
      createdBy: ctx.session.uid,
      createdAt: nowTs(),
      expiresAt: inviteExpiry(),
      usedAt: null,
      usedBy: null,
    };
    batch.set(col.invites().doc(inviteId(token)), doc);
    await batch.commit();
    await logAudit(ctx.session, ctx.tenant.id, "team.invite", null, { email, canEditPage: doc.canEditPage });
    revalidatePath("/admin/cuenta");
    return { url: await inviteUrl(token), email };
  });
}

export async function cancelInvite(id: string) {
  return run(async () => {
    const ctx = await ownerForAction("team");
    const ref = col.invites().doc(id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()!.tenantId !== ctx.tenant.id) throw new ActionError("Esa invitación ya no existe.");
    await ref.delete();
    await logAudit(ctx.session, ctx.tenant.id, "team.invite.cancel", { email: snap.data()!.email }, null);
    revalidatePath("/admin/cuenta");
  });
}

export async function setMemberPage(uid: string, canEditPage: boolean) {
  return run(async () => {
    const ctx = await ownerForAction("team");
    const ref = col.members().doc(uid);
    const snap = await ref.get();
    if (!snap.exists || snap.data()!.tenantId !== ctx.tenant.id) throw new ActionError("Esa persona ya no está en tu equipo.");
    await ref.update({ canEditPage: !!canEditPage, updatedAt: nowTs() });
    await logAudit(ctx.session, ctx.tenant.id, "team.permission", { uid, canEditPage: !!snap.data()!.canEditPage }, { uid, canEditPage: !!canEditPage });
    revalidatePath("/admin/cuenta");
  });
}

/** Quita a un gerente: pierde el acceso al momento (se revoca su sesión). */
export async function removeMember(uid: string) {
  return run(async () => {
    const ctx = await ownerForAction("team");
    const ref = col.members().doc(uid);
    const snap = await ref.get();
    if (!snap.exists || snap.data()!.tenantId !== ctx.tenant.id) throw new ActionError("Esa persona ya no está en tu equipo.");
    const batch = adminDb().batch();
    batch.delete(ref);
    batch.set(col.users().doc(uid), { tenantId: null, tenantRole: null }, { merge: true });
    await batch.commit();
    await adminAuth().setCustomUserClaims(uid, { role: "owner" }).catch(() => {});
    await adminAuth().revokeRefreshTokens(uid).catch(() => {});
    await logAudit(ctx.session, ctx.tenant.id, "team.remove", { uid, email: snap.data()!.email ?? "" }, null);
    revalidatePath("/admin/cuenta");
  });
}

/** El invitado acepta: queda como gerente del negocio. */
export async function acceptInvite(token: string) {
  return run(async () => {
    const s = await getSession();
    if (!s) throw new ActionError("Tu sesión terminó. Vuelve a entrar.");
    if (isStaffRole(s.role)) throw new ActionError("La cuenta de AMOXTLI® no puede ser parte de un negocio.");
    const user = await adminAuth().getUser(s.uid);
    if (!user.emailVerified) throw new ActionError("Primero verifica tu correo con el enlace que te mandamos.");

    const id = inviteId(token);
    const db = adminDb();
    const result = await db.runTransaction(async (tx) => {
      const inv = await tx.get(col.invites().doc(id));
      if (!inv.exists) throw new ActionError("Esta invitación ya no existe. Pide al dueño un enlace nuevo.");
      const d = inv.data() as InviteDoc;
      if (d.usedAt) throw new ActionError("Esta invitación ya se usó. Pide al dueño un enlace nuevo.");
      if (d.expiresAt < Date.now()) throw new ActionError("Esta invitación venció. Pide al dueño un enlace nuevo.");
      if (!sameEmail(d.email, user.email ?? "")) throw new ActionError(`Esta invitación es para ${d.email}. Entra con ese correo.`);
      const [owner, member, tenant, team] = await Promise.all([
        tx.get(col.owners().doc(s.uid)),
        tx.get(col.members().doc(s.uid)),
        tx.get(col.tenants().doc(d.tenantId)),
        tx.get(col.members().where("tenantId", "==", d.tenantId)),
      ]);
      if (owner.exists) throw new ActionError("Esta cuenta ya tiene su propio negocio. Usa otro correo para ser gerente.");
      if (member.exists) {
        if (member.data()!.tenantId === d.tenantId) return { tenantId: d.tenantId, already: true };
        throw new ActionError("Esta cuenta ya es gerente de otro negocio.");
      }
      if (!tenant.exists || tenant.data()!.status === "cancelled") throw new ActionError("Ese negocio ya no está activo.");
      if (1 + team.size >= MAX_TEAM) throw new ActionError("El equipo de ese negocio ya está completo.");
      const now = nowTs();
      tx.create(col.members().doc(s.uid), {
        tenantId: d.tenantId,
        canEditPage: !!d.canEditPage,
        email: normalizeEmail(user.email ?? ""),
        invitedBy: d.createdBy,
        addedAt: now,
        updatedAt: now,
      });
      tx.update(inv.ref, { usedAt: now, usedBy: s.uid });
      tx.set(col.users().doc(s.uid), { tenantId: d.tenantId, tenantRole: "manager" }, { merge: true });
      return { tenantId: d.tenantId, already: false };
    });

    await adminAuth().setCustomUserClaims(s.uid, { role: "owner", tenantId: result.tenantId, tenantRole: "manager" });
    if (!result.already) await logAudit(s, result.tenantId, "team.join", null, { email: user.email ?? "" });
    return { tenantId: result.tenantId };
  });
}
