import { OrderError, requestBill, requestTableBill } from "@/lib/server/orders";
import { handle, json, readJson, tenantIdOk } from "@/lib/server/club-http";

/** Pedir la cuenta: desde cualquier celular de la mesa (t) o con un pedido propio (id + k). */
export async function POST(req: Request) {
  return handle(req, "orders:bill", 10, async () => {
    const b = await readJson<{ t?: string; id?: string; k?: string }>(req);
    if (tenantIdOk(b?.t)) await requestTableBill(b.t);
    else if (b?.id && b.k) await requestBill(b.id, b.k);
    else throw new OrderError("Faltan datos.");
    return json({ ok: true });
  });
}
