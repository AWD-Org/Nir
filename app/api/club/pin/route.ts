import { ClubError, getDiner, memberView, redeemWithPin, stampWithPin } from "@/lib/server/club";
import { handle, json, readJson, tenantIdOk } from "@/lib/server/club-http";

/** Sin escáner: el mesero teclea el PIN del día en el celular del comensal. */
export async function POST(req: Request) {
  return handle(req, "pin", 15, async () => {
    const body = await readJson<{ t?: string; pin?: string; couponId?: string }>(req);
    if (!tenantIdOk(body?.t) || typeof body.pin !== "string") throw new ClubError("Faltan datos.");
    const diner = await getDiner();
    if (!diner) throw new ClubError("Entra primero.", 401);
    if (typeof body.couponId === "string" && body.couponId) {
      const r = await redeemWithPin(body.t, diner.uid, body.couponId, body.pin);
      return json({ redeemed: r.title, member: await memberView(body.t, diner.uid) });
    }
    const r = await stampWithPin(body.t, diner.uid, body.pin);
    if (!r.ok) return json({ error: r.error }, 400);
    return json({ stamp: r.result, member: await memberView(body.t, diner.uid) });
  });
}
