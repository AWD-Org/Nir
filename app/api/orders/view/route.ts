import { orderView } from "@/lib/server/orders";
import { handle, json } from "@/lib/server/club-http";

export const dynamic = "force-dynamic";

/** Estado de un pedido (con la llave que recibió el celular al enviarlo). */
export async function GET(req: Request) {
  return handle(req, "orders:view", 120, async () => {
    const u = new URL(req.url).searchParams;
    return json(await orderView(u.get("id") ?? "", u.get("k") ?? ""));
  });
}
