"use server";

import { revalidatePath } from "next/cache";
import { DEFAULT_ORDERING, ordersEnabled } from "@/lib/domain/orders";
import { firstIssue, orderingConfigSchema } from "@/lib/domain/schemas";
import { col, nowTs } from "@/lib/server/db";
import { createBoard, revokeBoard } from "@/lib/server/orders";
import { publishTenant } from "@/lib/server/publish";
import { ActionError, ownerForAction, run } from "@/lib/server/session";

async function ordersCtx(perm: "page" | "menu") {
  const ctx = await ownerForAction(perm);
  if (!ordersEnabled(ctx.tenant)) throw new ActionError("Los pedidos desde la mesa no están incluidos en tu plan.");
  return ctx;
}

export async function saveOrdering(input: unknown) {
  return run(async () => {
    const ctx = await ordersCtx("page");
    const p = orderingConfigSchema.safeParse({ ...DEFAULT_ORDERING, ...(input as object) });
    if (!p.success) throw new ActionError(firstIssue(p.error));
    // "Solo pedir" y "cuenta por mesa" ahora son lo mismo: todo pedido de mesa va a su cuenta.
    if (p.data.mode === "inperson") p.data.mode = "tab";
    if (p.data.active && p.data.mode === "prepay") throw new ActionError("Pagar al pedir necesita conectar Mercado Pago (muy pronto).");
    await col.tenants().doc(ctx.tenant.id).update({ ordering: p.data, updatedAt: nowTs() });
    await publishTenant(ctx.tenant.id);
    revalidatePath("/admin/pedidos");
  });
}

/** Pausar o reanudar pedidos (cocina saturada). Lo puede hacer el gerente. */
export async function setOrderingPaused(paused: boolean) {
  return run(async () => {
    const ctx = await ordersCtx("menu");
    if (!ctx.tenant.ordering) throw new ActionError("Primero configura los pedidos.");
    await col.tenants().doc(ctx.tenant.id).update({ "ordering.paused": paused, updatedAt: nowTs() });
    await publishTenant(ctx.tenant.id);
    revalidatePath("/admin/pedidos");
  });
}

export async function newBoardLink() {
  return run(async () => {
    const ctx = await ordersCtx("menu");
    return { token: await createBoard(ctx.tenant.id) };
  });
}

export async function disableBoard() {
  return run(async () => {
    const ctx = await ordersCtx("menu");
    await revokeBoard(ctx.tenant.id);
    revalidatePath("/admin/pedidos");
  });
}
