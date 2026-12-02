import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Códigos de autenticador (TOTP, RFC 6238): 6 dígitos que cambian cada 30 segundos, compatibles con
 * Google Authenticator, 1Password, Authy y Microsoft Authenticator. Solo para la cuenta de AMOXTLI®.
 *
 * El secreto se guarda cifrado (AES-256-GCM) con MFA_ENCRYPTION_KEY: aunque alguien lea la base de
 * datos, no puede generar códigos.
 */

const PERIOD = 30;
const DIGITS = 6;
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/=+$/, "").replace(/\s/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("base32 inválido");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function newSecret(): string {
  return base32Encode(randomBytes(20));
}

/** Código para un paso de tiempo (paso = segundos Unix / 30). */
export function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const off = h[h.length - 1] & 0xf;
  const n = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(n % 10 ** DIGITS).padStart(DIGITS, "0");
}

export const currentStep = (now = Date.now()) => Math.floor(now / 1000 / PERIOD);

/**
 * Verifica un código con tolerancia de ±1 paso (relojes desfasados). Devuelve el paso usado, o null.
 * `after`: último paso aceptado; un código ya usado no vuelve a servir (evita repeticiones).
 */
export function verifyCode(secret: string, code: string, after = -1, now = Date.now()): number | null {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== DIGITS) return null;
  const step = currentStep(now);
  for (const s of [step - 1, step, step + 1]) {
    if (s <= after) continue;
    const expected = Buffer.from(codeAt(secret, s));
    if (timingSafeEqual(expected, Buffer.from(clean))) return s;
  }
  return null;
}

export function otpauthUri(secret: string, account: string) {
  const label = encodeURIComponent(`Nir Consola:${account}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("AMOXTLI Nir")}&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD}`;
}

/* ---------- Cifrado del secreto ---------- */

function key(): Buffer {
  const raw = process.env.MFA_ENCRYPTION_KEY ?? "";
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("Falta MFA_ENCRYPTION_KEY (32 bytes en base64).");
  return k;
}

export function seal(secret: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function unseal(sealed: string): string {
  const [iv, tag, enc] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}
