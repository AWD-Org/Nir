import { createOrder, OrderError } from "@/lib/server/orders";
import { handle, json, readJson, tenantIdOk } from "@/lib/server/club-http";

/** El comensal envía su pedido. Los precios los calcula el servidor con la carta publicada. */
export async function POST(req: Request) {
  return handle(req, "orders:create", 10, async () => {
    const body = await readJson<{ t?: string; lines?: unknown; name?: unknown }>(req);
    if (!tenantIdOk(body?.t) || !Array.isArray(body.lines)) throw new OrderError("Faltan datos del pedido.");
    const r = await createOrder(body.t, { lines: body.lines as never, name: typeof body.name === "string" ? body.name : undefined });
    return json(r, 201);
  });
}
