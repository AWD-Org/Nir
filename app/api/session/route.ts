import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase/admin";
import { TERMS_VERSION } from "@/lib/domain/constants";
import type { Role } from "@/lib/domain/types";
import { col, nowTs } from "@/lib/server/db";
import { checkMfa } from "@/lib/server/mfa";
import { SESSION_COOKIE, SESSION_DAYS, getSession } from "@/lib/server/session";

/** La cuenta de AMOXTLI® tiene sesiones más cortas. */
const STAFF_SESSION_HOURS = 12;

/** Crea la cookie de sesión a partir del ID token de Firebase Auth y registra al usuario. */
export async function POST(req: Request) {
  let body: { idToken?: string; acceptTerms?: boolean; displayName?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  if (!body.idToken) return NextResponse.json({ error: "Falta el token" }, { status: 400 });

  try {
    const auth = adminAuth();
    const decoded = await auth.verifyIdToken(body.idToken, true);
    if (Date.now() / 1000 - decoded.iat > 5 * 60) {
      return NextResponse.json({ error: "Vuelve a iniciar sesión." }, { status: 401 });
    }
    const record = await auth.getUser(decoded.uid);
    const claimed = (decoded.role as string | undefined) ?? "owner";
    const email = (record.email ?? "").toLowerCase();
    const viaPassword = decoded.firebase?.sign_in_provider === "password";

    // La cuenta de AMOXTLI® es una sola: la de SUPERADMIN_EMAILS (nir@amoxtli.tech), con correo y
    // contraseña, correo verificado y código de autenticador. Cualquier otra cuenta con rol de equipo
    // (superadmin anterior o el antiguo rol de ventas) vuelve a ser cuenta normal.
    const supers = (process.env.SUPERADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
    const isSuperEmail = !!email && supers.includes(email);
    if (claimed !== "owner" && !(claimed === "superadmin" && isSuperEmail)) {
      await auth.setCustomUserClaims(decoded.uid, { role: "owner" });
      await col.users().doc(decoded.uid).set({ role: "owner" }, { merge: true });
      await auth.revokeRefreshTokens(decoded.uid);
      return NextResponse.json({ error: "Esta cuenta ya no tiene acceso a la consola." }, { status: 403 });
    }
    if (isSuperEmail) {
      if (!viaPassword) {
        return NextResponse.json({ error: "La cuenta de AMOXTLI® entra solo con correo y contraseña." }, { status: 403 });
      }
      if (!record.emailVerified) return NextResponse.json({ verifyEmail: true }, { status: 403 });
      if (claimed !== "superadmin") {
        const hasBusiness = (await col.owners().doc(decoded.uid).get()).exists;
        if (hasBusiness) return NextResponse.json({ error: "Esta cuenta tiene un negocio y no puede ser la de AMOXTLI®." }, { status: 403 });
        await auth.setCustomUserClaims(decoded.uid, { role: "superadmin" });
        await col.users().doc(decoded.uid).set({ email: record.email, role: "superadmin", tenantId: null }, { merge: true });
        return NextResponse.json({ refresh: true });
      }
      // Segundo factor: sin código válido no hay sesión.
      const mfa = await checkMfa(decoded.uid, email, body.code);
      if (mfa.status === "setup") return NextResponse.json({ mfa: "setup", uri: mfa.uri, secret: mfa.secret });
      if (mfa.status === "required") return NextResponse.json({ mfa: "required" });
      if (mfa.status === "invalid") return NextResponse.json({ mfa: "invalid", error: mfa.message }, { status: 401 });
    }
    const role: Role = isSuperEmail ? "superadmin" : "owner";

    const ref = col.users().doc(decoded.uid);
    const snap = await ref.get();
    const now = nowTs();
    const providers = record.providerData.map((p) => p.providerId);
    const displayName = body.displayName?.trim() || record.displayName || "";
    if (!snap.exists) {
      await ref.set({
        email: record.email ?? "",
        displayName,
        providers,
        role,
        tenantId: (decoded.tenantId as string | undefined) ?? null,
        createdAt: now,
        lastLoginAt: now,
        ...(body.acceptTerms ? { termsVersion: TERMS_VERSION, termsAcceptedAt: now } : {}),
      });
    } else {
      const data = snap.data()!;
      await ref.update({
        providers,
        lastLoginAt: now,
        ...(displayName && !data.displayName ? { displayName } : {}),
        ...(body.acceptTerms && !data.termsAcceptedAt ? { termsVersion: TERMS_VERSION, termsAcceptedAt: now } : {}),
      });
    }

    const expiresIn = role === "superadmin" ? STAFF_SESSION_HOURS * 60 * 60 * 1000 : SESSION_DAYS * 24 * 60 * 60 * 1000;
    const cookie = await auth.createSessionCookie(body.idToken, { expiresIn });
    const jar = await cookies();
    jar.set(SESSION_COOKIE, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn / 1000,
    });

    const tenantId = (decoded.tenantId as string | undefined) ?? (snap.exists ? (snap.data()!.tenantId as string | null) : null);
    const next = role === "superadmin" ? "/console" : tenantId ? "/admin" : "/admin/bienvenida";
    return NextResponse.json({ next });
  } catch (e) {
    console.error("session", e);
    return NextResponse.json({ error: "No pudimos iniciar tu sesión. Intenta de nuevo." }, { status: 401 });
  }
}

/** Cierra la sesión y revoca los tokens. */
export async function DELETE() {
  const s = await getSession();
  if (s) await adminAuth().revokeRefreshTokens(s.uid).catch(() => {});
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return NextResponse.json({ ok: true });
}
