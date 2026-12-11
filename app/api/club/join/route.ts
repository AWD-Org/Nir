import { ClubError, getDiner, joinClub, memberView } from "@/lib/server/club";
import { handle, json, readJson, tenantIdOk } from "@/lib/server/club-http";

export async function POST(req: Request) {
  return handle(req, "join", 20, async () => {
    const body = await readJson<{ t?: string }>(req);
    if (!tenantIdOk(body?.t)) throw new ClubError("Falta el negocio.");
    const diner = await getDiner();
    if (!diner) throw new ClubError("Entra primero.", 401);
    const r = await joinClub(body.t, diner);
    return json({ joined: r.joined, member: await memberView(body.t, diner.uid) });
  });
}
