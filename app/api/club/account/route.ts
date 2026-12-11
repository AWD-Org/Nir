import { cookies } from "next/headers";
import { ClubError, DINER_COOKIE, deleteDiner, getDiner } from "@/lib/server/club";
import { handle, json } from "@/lib/server/club-http";

/** El comensal borra su cuenta y todas sus tarjetas (derecho de cancelación). */
export async function DELETE(req: Request) {
  return handle(req, "account", 5, async () => {
    const diner = await getDiner();
    if (!diner) throw new ClubError("Entra primero.", 401);
    await deleteDiner(diner.uid);
    (await cookies()).delete(DINER_COOKIE);
    return json({ ok: true });
  });
}
