import { tableBill } from "@/lib/server/orders";
import { handle, json, tenantIdOk } from "@/lib/server/club-http";

export const dynamic = "force-dynamic";

/** Mesa de este celular y la cuenta abierta de esa mesa (con todo lo pedido, de cualquier celular). */
export async function GET(req: Request) {
  return handle(req, "orders:table", 90, async () => {
    const t = new URL(req.url).searchParams.get("t");
    if (!tenantIdOk(t)) return json({ table: null, bill: null });
    return json(await tableBill(t));
  });
}
