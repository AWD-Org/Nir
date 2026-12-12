import "server-only";
import { NextResponse } from "next/server";
import { ClubError } from "./club";
import { OrderError } from "./orders";
import { clientIp, overLimit } from "./traffic";

export const noStore = { "cache-control": "no-store" };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: noStore });

/** Solo peticiones desde nuestra propia página (además de SameSite en la cookie). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

/** Ejecuta un manejador con límite por minuto y errores legibles. */
export async function handle(req: Request, key: string, max: number, fn: () => Promise<Response>): Promise<Response> {
  if (!sameOrigin(req)) return json({ error: "Origen no permitido." }, 403);
  if (overLimit(clientIp(req.headers), key.includes(":") ? key : `club:${key}`, max)) return json({ error: "Demasiadas solicitudes. Espera un minuto." }, 429);
  try {
    return await fn();
  } catch (e) {
    // Errores esperados (tarjeta, pedidos): llevan su mensaje y su código.
    if (e instanceof ClubError || e instanceof OrderError) return json({ error: e.message }, e.status);
    console.error("club", key, e);
    return json({ error: "Algo salió mal. Intenta de nuevo." }, 500);
  }
}

export const tenantIdOk = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(t);
