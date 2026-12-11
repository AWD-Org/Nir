import { cookies } from "next/headers";
import { ClubError, DINER_COOKIE, getDiner, joinClub, startDinerSession } from "@/lib/server/club";
import { handle, json, readJson, tenantIdOk } from "@/lib/server/club-http";

/** Entrar como comensal: ID token de Firebase → cookie de sesión del comensal (y unirse a la tarjeta). */
export async function POST(req: Request) {
  return handle(req, "session", 20, async () => {
    const body = await readJson<{ idToken?: string; name?: string; tenantId?: string }>(req);
    if (!body?.idToken) throw new ClubError("Falta el token.");
    const name = typeof body.name === "string" ? body.name.slice(0, 40) : undefined;
    const s = await startDinerSession(body.idToken, name);
    const jar = await cookies();
    jar.set(DINER_COOKIE, s.cookie, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: s.maxAge });
    let joined = false;
    if (tenantIdOk(body.tenantId)) {
      joined = (await joinClub(body.tenantId, { uid: s.uid, email: "", name: s.name }).catch(() => ({ joined: false }))).joined;
    }
    return json({ ok: true, joined });
  });
}

/** Salir: borra la cookie del comensal. */
export async function DELETE(req: Request) {
  return handle(req, "session", 20, async () => {
    const d = await getDiner();
    const jar = await cookies();
    jar.delete(DINER_COOKIE);
    return json({ ok: true, wasSignedIn: !!d });
  });
}
