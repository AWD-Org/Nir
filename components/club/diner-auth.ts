"use client";

/** Acceso de comensales: Google (misma pestaña) o enlace al correo, sin contraseña. */
async function fb() {
  const [sdk, { clientDinerAuth }] = await Promise.all([import("firebase/auth"), import("@/lib/firebase/client")]);
  const auth = clientDinerAuth();
  await auth.authStateReady();
  return { ...sdk, auth };
}

const PENDING = "nir:tarjeta";
const EMAIL = "nir:tarjeta-correo";
type Pending = { tenantId: string; slug: string; name?: string; at: number };

function save(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}
function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function drop(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

const MESSAGES: Record<string, string> = {
  "auth/invalid-email": "Revisa el correo.",
  "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.",
  "auth/network-request-failed": "Sin conexión. Revisa tu internet.",
  "auth/operation-not-allowed": "El acceso con enlace al correo aún no está activado. Entra con Google.",
  "auth/invalid-action-code": "Ese enlace ya se usó o venció. Pide uno nuevo.",
  "auth/expired-action-code": "Ese enlace venció. Pide uno nuevo.",
  "auth/unauthorized-domain": "Este dominio aún no está autorizado. Intenta más tarde.",
  "auth/web-storage-unsupported": "Tu navegador bloquea el almacenamiento que se necesita. Sal del modo privado.",
  "auth/redirect-cancelled-by-user": "Saliste de Google antes de terminar.",
  "auth/unauthorized-continue-uri": "Este dominio aún no está autorizado para enlaces al correo.",
};

export function dinerAuthMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (MESSAGES[code]) return MESSAGES[code];
  return e instanceof Error && e.message.startsWith("Nir:") ? e.message.slice(4) : "No pudimos completar el acceso. Intenta de nuevo.";
}

async function startSession(idToken: string, tenantId: string, name?: string) {
  const res = await fetch("/api/club/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken, tenantId, name }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(`Nir:${data.error ?? "No pudimos guardar tu sesión."}`);
}

export async function googleSignIn(p: Omit<Pending, "at">) {
  save(PENDING, { ...p, at: Date.now() } satisfies Pending);
  const { GoogleAuthProvider, signInWithRedirect, browserPopupRedirectResolver, auth } = await fb();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
}

export async function sendEmailLink(email: string, p: Omit<Pending, "at">) {
  const { sendSignInLinkToEmail, auth } = await fb();
  const url = `${location.origin}/tarjeta/entrar?n=${encodeURIComponent(p.slug)}`;
  await sendSignInLinkToEmail(auth, email.trim(), { url, handleCodeInApp: true });
  save(EMAIL, email.trim());
  save(PENDING, { ...p, at: Date.now() } satisfies Pending);
}

/** ¿Hay un acceso a medias (volviendo de Google o con el enlace del correo abierto)? */
export function isReturning(): boolean {
  const p = load<Pending>(PENDING);
  return (!!p && Date.now() - p.at < 60 * 60 * 1000) || /[?&]oobCode=/.test(location.search);
}

/**
 * Al volver de Google o del enlace del correo. "need-email" si el enlace se abrió en otro celular
 * (hay que pedir el correo); null si no había nada pendiente.
 */
export async function finishSignIn(tenantId: string, typedEmail?: string): Promise<"done" | "need-email" | null> {
  const pending = load<Pending>(PENDING);
  const { getRedirectResult, browserPopupRedirectResolver, isSignInWithEmailLink, signInWithEmailLink, auth } = await fb();
  if (isSignInWithEmailLink(auth, location.href)) {
    const email = typedEmail ?? load<string>(EMAIL);
    if (!email) return "need-email";
    const cred = await signInWithEmailLink(auth, email, location.href);
    await startSession(await cred.user.getIdToken(true), tenantId, pending?.name);
    drop(EMAIL);
    drop(PENDING);
    return "done";
  }
  const result = await getRedirectResult(auth, browserPopupRedirectResolver).catch((e) => {
    drop(PENDING);
    throw e;
  });
  if (!result) return null;
  await startSession(await result.user.getIdToken(true), tenantId, pending?.name);
  drop(PENDING);
  return "done";
}

export async function dinerSignOut() {
  await fetch("/api/club/session", { method: "DELETE" }).catch(() => {});
  await fb()
    .then(({ signOut, auth }) => signOut(auth))
    .catch(() => {});
}
