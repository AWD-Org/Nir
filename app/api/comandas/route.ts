import { getPage, getTenant } from "@/lib/server/db";
import { addToTab, boardAuth, boardView, closeTab, moveOrder, OrderError, tabDetail } from "@/lib/server/orders";
import { handle, json, readJson } from "@/lib/server/club-http";
import type { OrderStatus } from "@/lib/domain/types";

const TARGETS: OrderStatus[] = ["new", "preparing", "ready", "delivered", "rejected", "cancelled"];

/** Pantalla de comandas del negocio: el enlace viaja en la cabecera x-nir-board. */
export async function POST(req: Request) {
  return handle(req, "orders:board", 150, async () => {
    const auth = await boardAuth(req.headers.get("x-nir-board"));
    if (!auth) throw new OrderError("Esta pantalla ya no está activa. Pide al dueño un enlace nuevo.", 401);
    const { tenantId } = auth;
    const body = await readJson<{ action?: string; id?: string; to?: string; table?: number; rev?: number; lines?: unknown; custom?: unknown; toKitchen?: boolean }>(req);
    switch (body?.action) {
      case "list": {
        // Si nada cambió desde la última vez, no se vuelve a leer todo (1 lectura por consulta).
        if (typeof body.rev === "number" && body.rev === auth.rev) return json({ same: true, rev: auth.rev });
        const t = await getTenant(tenantId);
        const view = await boardView(tenantId);
        return json({ rev: auth.rev, business: t?.name ?? "", mode: t?.ordering?.mode ?? "tab", approval: !!t?.ordering?.approval, paused: !!t?.ordering?.paused, ...view });
      }
      case "move":
        if (typeof body.id !== "string" || !TARGETS.includes(body.to as OrderStatus)) throw new OrderError("Faltan datos.");
        await moveOrder(tenantId, body.id, body.to as OrderStatus);
        return json({ ok: true });
      case "closeTab":
        if (typeof body.table !== "number") throw new OrderError("Falta la mesa.");
        await closeTab(tenantId, body.table);
        return json({ ok: true });
      case "tab":
        if (typeof body.table !== "number") throw new OrderError("Falta la mesa.");
        return json({ bill: await tabDetail(tenantId, body.table) });
      case "add":
        if (typeof body.table !== "number") throw new OrderError("Falta la mesa.");
        return json(await addToTab(tenantId, body.table, { lines: body.lines, custom: body.custom, toKitchen: !!body.toKitchen }), 201);
      case "menu": {
        const page = await getPage(tenantId);
        const items = (page?.menu.categories ?? []).flatMap((c) =>
          c.items.map((i) => ({ id: i.id, name: i.name, category: c.name, priceCents: i.priceCents, variants: i.variants, available: i.available, hasOptions: !!i.options?.some((g) => g.min > 0) })),
        );
        return json({ items });
      }
      default:
        throw new OrderError("Acción desconocida.");
    }
  });
}
