import { readTable } from "@/lib/server/orders";
import { handle, json, tenantIdOk } from "@/lib/server/club-http";

export const dynamic = "force-dynamic";

/** Mesa de este celular (de la tarjeta que tocó), para mostrarla en el pedido. */
export async function GET(req: Request) {
  return handle(req, "orders:context", 60, async () => {
    const t = new URL(req.url).searchParams.get("t");
    if (!tenantIdOk(t)) return json({ table: null });
    return json({ table: await readTable(t) });
  });
}
