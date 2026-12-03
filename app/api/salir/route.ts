import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Cierra la sesión y manda a entrar (por ejemplo, cuando el dueño quitó a un gerente). */
export async function GET(req: Request) {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return NextResponse.redirect(new URL("/entrar?salida=equipo", req.url));
}
