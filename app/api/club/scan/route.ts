import { ClubError, clubTenant, lookupCard, redeemCoupon, scannerTenant, stampFromScanner } from "@/lib/server/club";
import { handle, json, readJson } from "@/lib/server/club-http";

/** Escáner del negocio: el enlace del escáner viaja en la cabecera x-nir-scanner. */
export async function POST(req: Request) {
  return handle(req, "scan", 60, async () => {
    const tenantId = await scannerTenant(req.headers.get("x-nir-scanner"));
    if (!tenantId) throw new ClubError("Este escáner ya no está activo. Pide al dueño un enlace nuevo.", 401);
    const body = await readJson<{ action?: string; card?: string; couponId?: string }>(req);
    const { tenant, club } = await clubTenant(tenantId);
    switch (body?.action) {
      case "ping":
        return json({ business: tenant.name, goal: club.goal, reward: club.reward });
      case "lookup":
        if (typeof body.card !== "string") throw new ClubError("Falta el código.");
        return json({ card: await lookupCard(tenantId, body.card) });
      case "stamp":
        if (typeof body.card !== "string") throw new ClubError("Falta el código.");
        return json({ stamp: await stampFromScanner(tenantId, body.card) });
      case "redeem":
        if (typeof body.card !== "string" || typeof body.couponId !== "string") throw new ClubError("Faltan datos.");
        {
          // El código sigue vigente, es de este negocio y el premio es de ese cliente.
          const card = await lookupCard(tenantId, body.card);
          if (!card.coupons.some((c) => c.id === body.couponId)) throw new ClubError("Ese premio no es de este cliente o ya se canjeó.", 404);
        }
        return json({ redeemed: (await redeemCoupon(tenantId, body.couponId)).title });
      default:
        throw new ClubError("Acción desconocida.");
    }
  });
}
