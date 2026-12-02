import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { base32Encode, codeAt, seal, unseal, verifyCode } = await import("@/lib/server/totp");

// Vectores de RFC 6238 (SHA-1, secreto "12345678901234567890"), recortados a 6 dígitos.
const SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("códigos de autenticador", () => {
  it("coincide con los vectores del estándar", () => {
    expect(codeAt(SECRET, Math.floor(59 / 30))).toBe("287082");
    expect(codeAt(SECRET, Math.floor(1111111109 / 30))).toBe("081804");
    expect(codeAt(SECRET, Math.floor(1234567890 / 30))).toBe("005924");
  });
  it("acepta el código actual y el de ±30 s, nada más", () => {
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30000);
    expect(verifyCode(SECRET, codeAt(SECRET, step), -1, now)).toBe(step);
    expect(verifyCode(SECRET, codeAt(SECRET, step - 1), -1, now)).toBe(step - 1);
    expect(verifyCode(SECRET, codeAt(SECRET, step - 3), -1, now)).toBeNull();
    expect(verifyCode(SECRET, "12345", -1, now)).toBeNull();
  });
  it("no acepta un código ya usado", () => {
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30000);
    expect(verifyCode(SECRET, codeAt(SECRET, step), step, now)).toBeNull();
  });
  it("cifra y descifra el secreto", () => {
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    const sealed = seal(SECRET);
    expect(sealed).not.toContain(SECRET);
    expect(unseal(sealed)).toBe(SECRET);
  });
});
