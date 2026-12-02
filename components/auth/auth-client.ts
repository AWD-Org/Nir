"use client";

import type { User } from "firebase/auth";

/**
 * El SDK de acceso de Firebase pesa ~100 kB: se carga al usarlo (enviar el formulario, salir, volver de
 * Google), no al abrir entrar ni el panel. `auth` espera a que se restaure la sesión guardada.
 */
async function fb() {
  const [sdk, { clientAuth }] = await Promise.all([import("firebase/auth"), import("@/lib/firebase/client")]);
  const auth = clientAuth();
  await auth.authStateReady();
  return { ...sdk, auth };
}

/** Usuario con sesión en el navegador (carga el SDK). */
export async function currentUser() {
  const { auth } = await fb();
  return auth.currentUser;
}

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Correo o contraseña incorrectos.",
  "auth/wrong-password": "Correo o contraseña incorrectos.",
  "auth/user-not-found": "No hay una cuenta con ese correo.",
  "auth/email-already-in-use": "Ya existe una cuenta con ese correo. Inicia sesión.",
  "auth/weak-password": "Usa una contraseña de al menos 8 caracteres.",
  "auth/invalid-email": "Revisa el correo.",
  "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.",
  "auth/redirect-cancelled-by-user": "Saliste de Google antes de terminar. Intenta de nuevo.",
  "auth/web-storage-unsupported": "Tu navegador bloquea el almacenamiento que necesita Google. Sal del modo privado o entra con tu correo.",
  "auth/unauthorized-domain": "Este dominio aún no está autorizado para entrar con Google. Entra con tu correo.",
  "auth/network-request-failed": "Sin conexión. Revisa tu internet.",
  "auth/account-exists-with-different-credential": "Ese correo ya tiene cuenta. Entra con correo y contraseña.",
};

export function authMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  return MESSAGES[code] ?? (e instanceof Error && e.message.startsWith("Nir:") ? e.message.slice(4) : "No pudimos completar el acceso. Intenta de nuevo.");
}

/** La cuenta de AMOXTLI® pide el código de su app de autenticación (o configurarla la primera vez). */
export class MfaNeeded extends Error {
  constructor(
    public user: User,
    public kind: "setup" | "required",
    public uri?: string,
    public secret?: string,
  ) {
    super("mfa");
  }
}

/** La cuenta de AMOXTLI® debe verificar su correo antes de entrar. `sendError`: por qué no salió el correo. */
export class EmailNotVerified extends Error {
  constructor(
    public user: User,
    public sendError: string | null,
  ) {
    super("verify");
  }
}

/** Manda (o reenvía) el correo de verificación. Devuelve el motivo si Firebase lo rechaza. */
export async function sendVerification(user: User): Promise<string | null> {
  try {
    // Sin dirección de regreso: así no depende de que el dominio esté autorizado en Firebase.
    const { sendEmailVerification } = await fb();
    await sendEmailVerification(user);
    return null;
  } catch (e) {
    const code = (e as { code?: string })?.code ?? "";
    if (code === "auth/too-many-requests") return "Ya te mandamos varios correos. Espera unos minutos antes de pedir otro.";
    return `Firebase no pudo mandar el correo (${code || "error desconocido"}).`;
  }
}

/** Intercambia el ID token por la cookie de sesión del servidor. */
export async function startSession(
  user: User,
  opts: { acceptTerms?: boolean; displayName?: string; force?: boolean; retried?: boolean; code?: string } = {},
): Promise<string> {
  const idToken = await user.getIdToken(opts.force ?? true);
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken, acceptTerms: opts.acceptTerms, displayName: opts.displayName, code: opts.code }),
  });
  const data = (await res.json()) as { next?: string; error?: string; refresh?: boolean; verifyEmail?: boolean; mfa?: "setup" | "required" | "invalid"; uri?: string; secret?: string };
  if (data.verifyEmail) throw new EmailNotVerified(user, await sendVerification(user));
  if (data.mfa === "setup" || data.mfa === "required") throw new MfaNeeded(user, data.mfa, data.uri, data.secret);
  if (!res.ok) throw new Error(`Nir:${data.error ?? "No pudimos iniciar tu sesión."}`);
  if (data.refresh && !opts.retried) return startSession(user, { ...opts, force: true, retried: true });
  return data.next ?? "/admin";
}

export async function loginEmail(email: string, password: string) {
  const { signInWithEmailAndPassword, auth } = await fb();
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return startSession(cred.user);
}

export async function registerEmail(name: string, email: string, password: string) {
  const { createUserWithEmailAndPassword, updateProfile, auth } = await fb();
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
  // El enlace de verificación sale desde el alta; en el panel queda como pendiente hasta confirmarlo.
  void sendVerification(cred.user);
  return startSession(cred.user, { acceptTerms: true, displayName: name });
}

const PENDING = "nir:google";
type Pending = { acceptTerms?: boolean; wanted?: string | null; at?: number };

function readPending(): Pending | null {
  try {
    const raw = sessionStorage.getItem(PENDING);
    return raw ? (JSON.parse(raw) as Pending) : null;
  } catch {
    return null;
  }
}

/** ¿Venimos de vuelta de Google? Sirve para mostrar "terminando de entrar" sin parpadeos. */
export function googlePending(): boolean {
  const p = readPending();
  return !!p && Date.now() - (p.at ?? 0) < 10 * 60 * 1000;
}

/**
 * Google en la misma pestaña (sin ventana emergente): en celular las ventanas emergentes se bloquean o
 * se pierden al cambiar de app. Guardamos la intención y al volver la termina `finishGoogle`.
 */
export async function loginGoogle(acceptTerms: boolean, wanted: string | null) {
  try {
    sessionStorage.setItem(PENDING, JSON.stringify({ acceptTerms, wanted, at: Date.now() } satisfies Pending));
  } catch {
    /* sin almacenamiento: Firebase avisará con auth/web-storage-unsupported */
  }
  const { GoogleAuthProvider, signInWithRedirect, browserPopupRedirectResolver, auth } = await fb();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
}

/** Completa el acceso con Google al regresar. Devuelve null si no había nada pendiente. */
export async function finishGoogle(): Promise<{ next: string; wanted: string | null } | null> {
  const pending = readPending();
  try {
    const { getRedirectResult, browserPopupRedirectResolver, auth } = await fb();
    const result = await getRedirectResult(auth, browserPopupRedirectResolver);
    if (!result) return null;
    const next = await startSession(result.user, { acceptTerms: !!pending?.acceptTerms });
    return { next, wanted: pending?.wanted ?? null };
  } finally {
    try {
      sessionStorage.removeItem(PENDING);
    } catch {}
  }
}

export async function resetPassword(email: string) {
  const { sendPasswordResetEmail, auth } = await fb();
  await sendPasswordResetEmail(auth, email.trim(), { url: `${location.origin}/entrar` });
}

/** Renueva la sesión después de que el servidor cambió los permisos (por ejemplo, al crear el negocio). */
export async function refreshSession() {
  const { auth } = await fb();
  const user = auth.currentUser;
  if (!user) return false;
  await startSession(user, { force: true });
  return true;
}

/**
 * Cierra la sesión del servidor y de Firebase y lleva a /entrar con una navegación completa (limpia
 * todo el estado del panel). Nunca se queda colgada: si algo tarda, igual sale.
 */
export async function logout(go = true) {
  const timeout = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await Promise.race([fetch("/api/session", { method: "DELETE", keepalive: true }).catch(() => {}), timeout(4000)]);
  await Promise.race([fb().then(({ signOut, auth }) => signOut(auth)).catch(() => {}), timeout(1500)]);
  if (go) window.location.replace("/entrar");
}
