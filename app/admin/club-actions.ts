"use server";

import { revalidatePath } from "next/cache";
import { clubEnabled, DEFAULT_CLUB } from "@/lib/domain/club";
import { clubConfigSchema, firstIssue } from "@/lib/domain/schemas";
import { createScanner, dayPin, revokeScanner, rotatePin } from "@/lib/server/club";
import { col, nowTs } from "@/lib/server/db";
import { publishTenant } from "@/lib/server/publish";
import { ActionError, ownerForAction, run } from "@/lib/server/session";

async function clubCtx(perm: "page" | "menu") {
  const ctx = await ownerForAction(perm);
  if (!clubEnabled(ctx.tenant)) throw new ActionError("La tarjeta de la casa no está incluida en tu plan.");
  return ctx;
}

export async function saveClub(input: unknown) {
  return run(async () => {
    const ctx = await clubCtx("page");
    const p = clubConfigSchema.safeParse({ ...DEFAULT_CLUB, ...(input as object) });
    if (!p.success) throw new ActionError(firstIssue(p.error));
    await col.tenants().doc(ctx.tenant.id).update({ club: p.data, updatedAt: nowTs() });
    await publishTenant(ctx.tenant.id);
    revalidatePath("/admin/clientes");
  });
}

/** Enlace para abrir el escáner en el celular o tablet del negocio. Reemplaza al anterior. */
export async function newScannerLink() {
  return run(async () => {
    const ctx = await clubCtx("menu");
    return { token: await createScanner(ctx.tenant.id) };
  });
}

export async function disableScanners() {
  return run(async () => {
    const ctx = await clubCtx("menu");
    await revokeScanner(ctx.tenant.id);
    revalidatePath("/admin/clientes");
  });
}

export async function changePin() {
  return run(async () => {
    const ctx = await clubCtx("menu");
    await rotatePin(ctx.tenant.id);
    return { pin: await dayPin(ctx.tenant.id) };
  });
}
