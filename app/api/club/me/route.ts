import { clubTenant, getDiner, memberView } from "@/lib/server/club";
import { handle, json, tenantIdOk } from "@/lib/server/club-http";

export const dynamic = "force-dynamic";

/** La tarjeta del comensal en este negocio (se consulta cada pocos segundos mientras está abierta). */
export async function GET(req: Request) {
  return handle(req, "me", 90, async () => {
    const t = new URL(req.url).searchParams.get("t");
    if (!tenantIdOk(t)) return json({ error: "Falta el negocio." }, 400);
    const diner = await getDiner();
    if (!diner) return json({ signedIn: false });
    await clubTenant(t);
    return json({ signedIn: true, name: diner.name, member: await memberView(t, diner.uid) });
  });
}
