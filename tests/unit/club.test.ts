import { describe, expect, it } from "vitest";
import { addStamp, businessDay, clampGoal, formatCardToken, missingLabel, parseCardToken, pinFromBytes, publicClub, shortName, stampWait } from "@/lib/domain/club";
import { clubConfigSchema } from "@/lib/domain/schemas";

describe("tarjeta de la casa", () => {
  it("solo se publica con la función encendida, activa y con premio", () => {
    const club = { active: true, goal: 8, reward: "Un mezcal", welcomeStamp: true };
    expect(publicClub({ features: { club: true }, club })).toEqual({ goal: 8, reward: "Un mezcal", welcomeStamp: true });
    expect(publicClub({ features: { club: false }, club })).toBeNull();
    expect(publicClub({ features: undefined, club })).toBeNull();
    expect(publicClub({ features: { club: true }, club: { ...club, active: false } })).toBeNull();
    expect(publicClub({ features: { club: true }, club: { ...club, reward: "  " } })).toBeNull();
  });

  it("la meta queda entre 5 y 12", () => {
    expect(clampGoal(3)).toBe(5);
    expect(clampGoal(20)).toBe(12);
    expect(clampGoal(Number.NaN)).toBe(8);
  });

  it("nombre corto: nombre y la inicial del apellido", () => {
    expect(shortName("Eli Salomón Martínez")).toBe("Eli M.");
    expect(shortName("ana")).toBe("Ana");
    expect(shortName("", "juan.perez99@gmail.com")).toBe("Juan");
    expect(shortName(null, null)).toBe("Cliente");
  });

  it("un sello cada 12 horas", () => {
    const now = new Date("2026-12-11T20:00:00Z");
    expect(stampWait(null, now).ok).toBe(true);
    expect(stampWait("2026-12-11T10:00:00Z", now).ok).toBe(false);
    expect(stampWait("2026-12-11T08:00:00Z", now).ok).toBe(true);
  });

  it("al llegar a la meta gana el premio y vuelve a cero", () => {
    const a = addStamp({ stamps: 6, visits: 6, rewards: 0 }, 8);
    expect(a).toMatchObject({ stamps: 7, visits: 7, rewards: 0, earned: false });
    const b = addStamp({ stamps: 7, visits: 7, rewards: 0 }, 8);
    expect(b).toMatchObject({ stamps: 0, visits: 8, rewards: 1, earned: true });
  });

  it("el día del negocio empieza a las 6:00 de CDMX", () => {
    // 2:00 del 12 en CDMX (08:00 UTC) sigue siendo el día 11.
    expect(businessDay(new Date("2026-12-12T08:00:00Z"))).toBe("20261211");
    expect(businessDay(new Date("2026-12-12T13:00:00Z"))).toBe("20261212");
  });

  it("PIN de 4 dígitos", () => {
    expect(pinFromBytes(new Uint8Array([0, 0, 0, 7]))).toBe("0007");
    expect(pinFromBytes(new Uint8Array([255, 255, 255, 255]))).toMatch(/^\d{4}$/);
  });

  it("código del QR: ida y vuelta y rechazo de basura", () => {
    const t = formatCardToken("Ab12Cd34Ef56", 1_800_000_000, "abcdefghijklmnop_-12");
    expect(parseCardToken(t)).toEqual({ code: "Ab12Cd34Ef56", exp: 1_800_000_000, sig: "abcdefghijklmnop_-12" });
    expect(parseCardToken("https://evil.example")).toBeNull();
    expect(parseCardToken("NIR1.x.y.z")).toBeNull();
  });

  it("texto de lo que falta", () => {
    expect(missingLabel(7, 8)).toBe("Te falta 1");
    expect(missingLabel(3, 8)).toBe("Te faltan 5");
  });

  it("valida la configuración", () => {
    expect(clubConfigSchema.safeParse({ active: true, goal: 8, reward: "", welcomeStamp: true }).success).toBe(false);
    expect(clubConfigSchema.safeParse({ active: false, goal: 8, reward: "", welcomeStamp: true }).success).toBe(true);
    expect(clubConfigSchema.safeParse({ active: true, goal: 15, reward: "Mezcal", welcomeStamp: true }).success).toBe(false);
  });
});

describe("premio a media frase", () => {
  it("baja la mayúscula de artículos y números, no de nombres propios", async () => {
    const { inSentence } = await import("@/lib/domain/club");
    expect(inSentence("Un mezcal de la casa")).toBe("un mezcal de la casa");
    expect(inSentence("Cinco tacos al pastor")).toBe("cinco tacos al pastor");
    expect(inSentence("Mezcal Montelobos")).toBe("Mezcal Montelobos");
  });
});

describe("PIN pausado por intentos del negocio", () => {
  it("se pausa al llegar al tope del día y se reanuda al día siguiente", async () => {
    const { pinPaused, businessDay, CLUB } = await import("@/lib/domain/club");
    const now = new Date("2026-12-11T20:00:00Z");
    const day = businessDay(now);
    expect(pinPaused(null, now)).toBe(false);
    expect(pinPaused({ day, n: CLUB.pinTenantMaxFails - 1 }, now)).toBe(false);
    expect(pinPaused({ day, n: CLUB.pinTenantMaxFails }, now)).toBe(true);
    expect(pinPaused({ day: "20000101", n: 999 }, now)).toBe(false);
  });
});

describe("estadísticas de avisos y promociones", () => {
  it("suma vistas y toques por id en el rango", async () => {
    const { summarize } = await import("@/lib/domain/stats");
    const base = { tenantId: "t", visits: 0, byHour: {}, byTable: {}, bySource: {}, clicks: {}, social: {} };
    const s = summarize(["20261210", "20261211"], [
      { ...base, date: "20261210", ann: { a1: { v: 5, t: 1 } }, promo: { p1: { v: 3 } } },
      { ...base, date: "20261211", ann: { a1: { v: 2, t: 2 }, a2: { v: 1 } } },
    ]);
    expect(s.ann).toEqual({ a1: { v: 7, t: 3 }, a2: { v: 1, t: 0 } });
    expect(s.promo).toEqual({ p1: { v: 3, t: 0 } });
  });
});
