import { NextResponse } from "next/server";
import { isPublic } from "@/lib/domain/constants";
import type { ButtonKey, SocialKey } from "@/lib/domain/types";
import { getPublicPage, resolveSlug } from "@/lib/server/public-data";
import { recordHit } from "@/lib/server/stats";
import { clientIp, isBot, overLimit } from "@/lib/server/traffic";

const BUTTONS: ButtonKey[] = ["menu", "reviews", "social", "wifi"];
const SOCIALS: SocialKey[] = ["instagram", "facebook", "tiktok", "whatsapp"];

function pick<K extends string>(obj: unknown, keys: K[]): Partial<Record<K, number>> {
  const out: Partial<Record<K, number>> = {};
  if (!obj || typeof obj !== "object") return out;
  for (const k of keys) {
    const v = (obj as Record<string, unknown>)[k];
    if (typeof v === "number" && v > 0) out[k] = Math.min(Math.floor(v), 20);
  }
  return out;
}

/** Avisos y promociones: { id: { v: vistas, t: toques } }, con ids válidos y topes. */
function pickCounts(obj: unknown): Record<string, { v?: number; t?: number }> {
  const out: Record<string, { v?: number; t?: number }> = {};
  if (!obj || typeof obj !== "object") return out;
  for (const [id, c] of Object.entries(obj as Record<string, unknown>).slice(0, 12)) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || !c || typeof c !== "object") continue;
    const r: { v?: number; t?: number } = {};
    for (const k of ["v", "t"] as const) {
      const n = (c as Record<string, unknown>)[k];
      if (typeof n === "number" && n > 0) r[k] = Math.min(Math.floor(n), 20);
    }
    if (r.v || r.t) out[id] = r;
  }
  return out;
}

const only = <T,>(o: Record<string, T>, keep: Set<string>) => Object.fromEntries(Object.entries(o).filter(([k]) => keep.has(k)));

/** Visitas por enlace directo y clics en botones. Solo contadores; ningún dato del comensal. */
export async function POST(req: Request) {
  // Robots y abuso: se responde igual (204) pero no se cuenta.
  if (isBot(req.headers.get("user-agent"))) return new NextResponse(null, { status: 204 });
  let body: unknown;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const b = body as { slug?: unknown; visit?: unknown; person?: unknown; clicks?: unknown; social?: unknown; ann?: unknown; promo?: unknown };
  if (typeof b.slug !== "string" || !/^[a-z0-9-]{3,40}$/.test(b.slug)) return new NextResponse(null, { status: 400 });
  if (overLimit(clientIp(req.headers), b.slug)) return new NextResponse(null, { status: 204 });

  const info = await resolveSlug(b.slug);
  if (!info) return new NextResponse(null, { status: 204 });
  const page = await getPublicPage(info.tenantId);
  if (!page || !isPublic(page.status)) return new NextResponse(null, { status: 204 });

  await recordHit({
    tenantId: info.tenantId,
    visit: b.visit === true ? { source: "link", table: null } : undefined,
    person: b.person === true,
    clicks: pick(b.clicks, BUTTONS),
    social: pick(b.social, SOCIALS),
    // Solo avisos y promociones que existen en la página (nadie inventa contadores).
    ann: only(pickCounts(b.ann), new Set((page.announcements ?? []).map((a) => a.id))),
    promo: only(pickCounts(b.promo), new Set((page.promotions ?? []).map((p) => p.id))),
  });
  return new NextResponse(null, { status: 204 });
}
