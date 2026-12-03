import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { logAudit } from "./audit";
import { newSecret, otpauthUri, seal, unseal, verifyCode } from "./totp";

/**
 * Segundo factor de la cuenta de AMOXTLI® (superadmin). Documento `mfa/{uid}`, solo accesible desde el
 * servidor (las reglas niegan todo acceso desde el navegador).
 */

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

type MfaDoc = {
  secret: string | null; // cifrado
  pending: string | null; // cifrado, mientras se configura
  enabledAt: string | null;
  lastStep: number;
  failures: number;
  lockedUntil: number;
};

const ref = (uid: string) => adminDb().collection("mfa").doc(uid);

async function load(uid: string): Promise<MfaDoc> {
  const snap = await ref(uid).get();
  return { secret: null, pending: null, enabledAt: null, lastStep: -1, failures: 0, lockedUntil: 0, ...(snap.data() as Partial<MfaDoc> | undefined) };
}

/** Descifra; null si se cifró con otra MFA_ENCRYPTION_KEY (la llave cambió o el hosting es otro). */
function tryUnseal(sealed: string | null): string | null {
  if (!sealed) return null;
  try {
    return unseal(sealed);
  } catch {
    return null;
  }
}

export type MfaOutcome =
  | { status: "ok" }
  | { status: "required" }
  | { status: "setup"; uri: string; secret: string }
  | { status: "invalid"; message: string };

/**
 * Sin código: dice qué falta (configurar o escribir el código). Con código: lo verifica, y si es la
 * configuración, la confirma. Cinco errores seguidos bloquean 15 minutos.
 */
export async function checkMfa(uid: string, email: string, code?: string): Promise<MfaOutcome> {
  let d = await load(uid);
  const now = Date.now();
  // Si la llave cambió, lo guardado ya no se puede leer: se configura de nuevo (QR nuevo). Para llegar
  // aquí ya se validó la contraseña y el correo verificado, igual que en la primera configuración.
  if ((d.secret && !tryUnseal(d.secret)) || (d.pending && !tryUnseal(d.pending))) {
    await ref(uid).set({ secret: null, pending: null, enabledAt: null, lastStep: -1 }, { merge: true });
    await logAudit({ uid, email, emailVerified: true, name: "", role: "superadmin", tenantId: null, tenantRole: "owner" }, null, "mfa.reset", { reason: "llave distinta" }, null).catch(() => {});
    d = { ...d, secret: null, pending: null, enabledAt: null, lastStep: -1 };
  }
  if (d.lockedUntil > now) {
    const min = Math.ceil((d.lockedUntil - now) / 60000);
    return { status: "invalid", message: `Demasiados intentos. Espera ${min} min.` };
  }

  // Configuración pendiente (primera vez).
  if (!d.secret) {
    let pending = tryUnseal(d.pending);
    if (!pending) {
      pending = newSecret();
      await ref(uid).set({ ...d, pending: seal(pending) }, { merge: true });
    }
    if (!code) return { status: "setup", uri: otpauthUri(pending, email), secret: pending };
    const step = verifyCode(pending, code);
    if (step === null) return fail(uid, d, "Ese código no coincide. Revisa la hora de tu teléfono e intenta con el código nuevo.");
    await ref(uid).set({ secret: seal(pending), pending: null, enabledAt: new Date().toISOString(), lastStep: step, failures: 0, lockedUntil: 0 }, { merge: true });
    return { status: "ok" };
  }

  if (!code) return { status: "required" };
  const step = verifyCode(tryUnseal(d.secret)!, code, d.lastStep);
  if (step === null) return fail(uid, d, "Código incorrecto o ya usado. Escribe el que muestra tu app ahora.");
  await ref(uid).set({ lastStep: step, failures: 0, lockedUntil: 0 }, { merge: true });
  return { status: "ok" };
}

async function fail(uid: string, d: MfaDoc, message: string): Promise<MfaOutcome> {
  const failures = d.failures + 1;
  const locked = failures >= MAX_FAILURES;
  await ref(uid).set({ failures: locked ? 0 : failures, lockedUntil: locked ? Date.now() + LOCK_MS : 0 }, { merge: true });
  return { status: "invalid", message: locked ? "Demasiados intentos. Espera 15 min." : message };
}
