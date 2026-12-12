import { OrderError, requestBill } from "@/lib/server/orders";
import { handle, json, readJson } from "@/lib/server/club-http";

/** Pedir la cuenta de la mesa. */
export async function POST(req: Request) {
  return handle(req, "orders:bill", 10, async () => {
    const b = await readJson<{ id?: string; k?: string }>(req);
    if (!b?.id || !b.k) throw new OrderError("Faltan datos.");
    await requestBill(b.id, b.k);
    return json({ ok: true });
  });
}
