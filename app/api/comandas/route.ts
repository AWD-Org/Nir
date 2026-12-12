import { getTenant } from "@/lib/server/db";
import { boardTenant, boardView, closeTab, moveOrder, OrderError } from "@/lib/server/orders";
import { handle, json, readJson } from "@/lib/server/club-http";
import type { OrderStatus } from "@/lib/domain/types";

const TARGETS: OrderStatus[] = ["new", "preparing", "ready", "delivered", "rejected", "cancelled"];

/** Pantalla de comandas del negocio: el enlace viaja en la cabecera x-nir-board. */
export async function POST(req: Request) {
  return handle(req, "orders:board", 120, async () => {
    const tenantId = await boardTenant(req.headers.get("x-nir-board"));
    if (!tenantId) throw new OrderError("Esta pantalla ya no está activa. Pide al dueño un enlace nuevo.", 401);
    const body = await readJson<{ action?: string; id?: string; to?: string; table?: number }>(req);
    switch (body?.action) {
      case "list": {
        const t = await getTenant(tenantId);
        const view = await boardView(tenantId);
        return json({ business: t?.name ?? "", mode: t?.ordering?.mode ?? "inperson", approval: !!t?.ordering?.approval, paused: !!t?.ordering?.paused, ...view });
      }
      case "move":
        if (typeof body.id !== "string" || !TARGETS.includes(body.to as OrderStatus)) throw new OrderError("Faltan datos.");
        await moveOrder(tenantId, body.id, body.to as OrderStatus);
        return json({ ok: true });
      case "closeTab":
        if (typeof body.table !== "number") throw new OrderError("Falta la mesa.");
        await closeTab(tenantId, body.table);
        return json({ ok: true });
      default:
        throw new OrderError("Acción desconocida.");
    }
  });
}
