import { describe, expect, it } from "vitest";
import { announcementLive, announcementWhen, emptySchedule, fromRules, openStatus, parseHoursText, toRules, weekSummary, zoned } from "@/lib/domain/schedule";
import { announcementSchema, itemSchema, promotionSchema, scheduleSchema } from "@/lib/domain/schemas";
import { applyPromotions } from "@/lib/domain/promotions";
import { buildPublicPage } from "@/lib/domain/publish";
import { fakeDraft, fakeTenant } from "@/lib/dev/fakes";
import type { Announcement, Promotion, WeekSchedule } from "@/lib/domain/types";

// CDMX es UTC-6 todo el año (sin horario de verano desde 2022).
const cdmx = (local: string) => new Date(`${local}:00-06:00`);

const week: WeekSchedule = {
  ...emptySchedule(),
  tue: [{ open: "13:00", close: "23:00" }],
  fri: [
    { open: "13:00", close: "17:00" },
    { open: "19:00", close: "02:00" },
  ],
  sat: [{ open: "13:00", close: "02:00" }],
};

describe("horario", () => {
  it("usa la hora de la Ciudad de México", () => {
    // 2026-12-08 es martes.
    expect(zoned(new Date("2026-12-09T03:30:00Z"))).toEqual({ dow: 2, min: 21 * 60 + 30, ymd: "2026-12-08" });
  });
  it("abierto y cerrado en un día normal", () => {
    expect(openStatus(week, cdmx("2026-12-08T14:00"))).toEqual({ open: true, label: "Abierto · cierra a las 23:00", detail: "Hasta las 23:00" });
    expect(openStatus(week, cdmx("2026-12-08T22:30")).detail).toBe("Cierra en 30 min");
    expect(openStatus(week, cdmx("2026-12-08T12:15")).detail).toBe("Abre en 45 min");
    expect(openStatus(week, cdmx("2026-12-08T10:00"))).toEqual({ open: false, label: "Cerrado · abre hoy a las 13:00", detail: "Abre hoy 13:00" });
    expect(openStatus(week, cdmx("2026-12-10T12:00")).detail).toBe("Abre mañana 13:00");
    expect(openStatus(week, cdmx("2026-12-08T23:00")).open).toBe(false);
  });
  it("entre turnos y pasada la medianoche", () => {
    expect(openStatus(week, cdmx("2026-12-11T18:00")).label).toBe("Cerrado · abre hoy a las 19:00");
    expect(openStatus(week, cdmx("2026-12-11T23:30")).label).toBe("Abierto · cierra a las 02:00");
    // Sábado 01:30: sigue el turno del viernes.
    expect(openStatus(week, cdmx("2026-12-12T01:30")).label).toBe("Abierto · cierra a las 02:00");
    // Domingo 01:59: sigue el turno del sábado; a las 02:00 ya cerró y abre hasta el martes.
    expect(openStatus(week, cdmx("2026-12-13T01:59")).open).toBe(true);
    expect(openStatus(week, cdmx("2026-12-13T02:00")).label).toBe("Cerrado · abre el martes a las 13:00");
  });
  it("mañana y semana sin días", () => {
    expect(openStatus(week, cdmx("2026-12-10T12:00")).label).toBe("Cerrado · abre mañana a las 13:00");
    expect(openStatus(emptySchedule(), cdmx("2026-12-10T12:00")).label).toBe("Cerrado");
  });
  it("resumen para imprimir agrupa días iguales", () => {
    const s = { ...emptySchedule(), mon: [{ open: "13:00", close: "23:00" }], tue: [{ open: "13:00", close: "23:00" }], wed: [{ open: "13:00", close: "23:00" }] };
    expect(weekSummary(s)).toBe("Lun a mié 13:00 a 23:00 · Jue a dom cerrado");
  });
  it("valida turnos", () => {
    expect(scheduleSchema.safeParse(week).success).toBe(true);
    expect(scheduleSchema.safeParse(null).success).toBe(true);
    expect(scheduleSchema.safeParse({ ...week, mon: [{ open: "13:00", close: "13:00" }] }).success).toBe(false);
    expect(scheduleSchema.safeParse({ ...week, mon: [{ open: "25:00", close: "13:00" }] }).success).toBe(false);
    expect(scheduleSchema.safeParse({ ...week, mon: [{ open: "13:00", close: "18:00" }, { open: "17:00", close: "20:00" }] }).success).toBe(false);
    expect(scheduleSchema.safeParse({ ...week, mon: [{ open: "13:00", close: "14:00" }, { open: "15:00", close: "16:00" }, { open: "17:00", close: "18:00" }] }).success).toBe(false);
  });
});

const ann = (p: Partial<Announcement> = {}): Announcement => ({
  id: "a1",
  title: "2×1",
  body: "",
  itemId: null,
  startDate: null,
  endDate: null,
  days: [],
  from: null,
  to: null,
  enabled: true,
  ...p,
});

describe("avisos", () => {
  it("fechas, días y horas", () => {
    expect(announcementLive(ann(), cdmx("2026-12-08T10:00"))).toBe(true);
    expect(announcementLive(ann({ enabled: false }), cdmx("2026-12-08T10:00"))).toBe(false);
    expect(announcementLive(ann({ startDate: "2026-12-09" }), cdmx("2026-12-08T23:59"))).toBe(false);
    expect(announcementLive(ann({ endDate: "2026-12-08" }), cdmx("2026-12-08T23:59"))).toBe(true);
    expect(announcementLive(ann({ endDate: "2026-12-08" }), cdmx("2026-12-09T00:00"))).toBe(false);
    expect(announcementLive(ann({ days: [2] }), cdmx("2026-12-08T10:00"))).toBe(true);
    expect(announcementLive(ann({ days: [3] }), cdmx("2026-12-08T10:00"))).toBe(false);
    expect(announcementLive(ann({ from: "17:00", to: "19:00" }), cdmx("2026-12-08T18:00"))).toBe(true);
    expect(announcementLive(ann({ from: "17:00", to: "19:00" }), cdmx("2026-12-08T19:00"))).toBe(false);
    // Martes de 22:00 a 02:00: la madrugada del miércoles cuenta como martes.
    expect(announcementLive(ann({ days: [2], from: "22:00", to: "02:00" }), cdmx("2026-12-09T01:00"))).toBe(true);
    expect(announcementLive(ann({ days: [2], from: "22:00", to: "02:00" }), cdmx("2026-12-10T01:00"))).toBe(false);
  });
  it("resumen y validación", () => {
    expect(announcementWhen(ann())).toBe("Siempre");
    expect(announcementWhen(ann({ startDate: "2026-12-01", endDate: "2026-12-24", days: [0, 2], from: "13:00", to: "17:00" }))).toBe("del 1 dic al 24 dic · Mar, Dom · 13:00 a 17:00");
    expect(announcementSchema.safeParse(ann({ from: "13:00" })).success).toBe(false);
    expect(announcementSchema.safeParse(ann({ startDate: "2026-12-10", endDate: "2026-12-01" })).success).toBe(false);
    expect(announcementSchema.safeParse(ann({ title: " " })).success).toBe(false);
    expect(announcementSchema.safeParse(ann({ days: [3, 1, 1] })).data?.days).toEqual([1, 3]);
  });
  it("se publican solo los vigentes y sin enlaces rotos", () => {
    const t = fakeTenant();
    t.announcements = [ann({ id: "x", itemId: "i4" }), ann({ id: "y", endDate: "2020-01-01" }), ann({ id: "z", enabled: false }), ann({ id: "w", itemId: "nope" })];
    const page = buildPublicPage(t, fakeDraft(), cdmx("2026-12-08T10:00"));
    expect(page.announcements?.map((a) => [a.id, a.itemId])).toEqual([
      ["x", "i4"],
      ["w", null],
    ]);
    expect(page.profile.schedule).toBeTruthy();
  });
});

describe("opciones del producto", () => {
  const base = { categoryId: "c", name: "Tacos", description: "", priceCents: 9000, variants: [], tags: [], imageId: null, available: true };
  it("acepta grupos y ajusta el máximo a las opciones que hay", () => {
    const r = itemSchema.safeParse({ ...base, options: [{ name: "Salsa", min: 1, max: 5, choices: [{ name: "Verde", priceCents: 0 }, { name: "Roja", priceCents: 0 }] }] });
    expect(r.success).toBe(true);
    expect(r.data?.options?.[0].max).toBe(2);
  });
  it("rechaza grupos vacíos o de más", () => {
    expect(itemSchema.safeParse({ ...base, options: [{ name: "Salsa", min: 0, max: 1, choices: [] }] }).success).toBe(false);
    const g = { name: "G", min: 0, max: 1, choices: [{ name: "A", priceCents: 0 }] };
    expect(itemSchema.safeParse({ ...base, options: [g, g, g, g] }).success).toBe(false);
    expect(itemSchema.safeParse({ ...base, options: [{ ...g, choices: Array.from({ length: 11 }, (_, i) => ({ name: `o${i}`, priceCents: 0 })) }] }).success).toBe(false);
  });
  it("se publican con el producto", () => {
    const page = buildPublicPage(fakeTenant(), fakeDraft());
    const guac = page.menu.categories.flatMap((c) => c.items).find((i) => i.id === "i1");
    expect(guac?.options?.[0].choices).toHaveLength(3);
    const other = page.menu.categories.flatMap((c) => c.items).find((i) => i.id === "i2");
    expect(other && "options" in other).toBe(false);
  });
});

describe("horario escrito a mano", () => {
  it("entiende los formatos comunes", () => {
    expect(parseHoursText("Viernes a Domingo, 7:00 pm - 1:00 am")).toEqual({ days: ["fri", "sat", "sun"], open: "19:00", close: "01:00" });
    expect(parseHoursText("Mar a dom, 13:00 a 01:00")).toEqual({ days: ["tue", "wed", "thu", "fri", "sat", "sun"], open: "13:00", close: "01:00" });
    expect(parseHoursText("Lunes, miércoles y viernes 9 am a 5 pm")).toEqual({ days: ["mon", "wed", "fri"], open: "09:00", close: "17:00" });
    expect(parseHoursText("Diario 8:00 - 22:00")?.days).toHaveLength(7);
  });
  it("no adivina lo complicado", () => {
    expect(parseHoursText("Lun a vie 9:00 a 17:00, sáb 10:00 a 14:00")).toBeNull();
    expect(parseHoursText("13:00 a 23:00")).toBeNull();
    expect(parseHoursText("Abrimos casi siempre")).toBeNull();
  });
  it("reglas ↔ semana sin perder turnos", () => {
    expect(fromRules(toRules(week))).toEqual(week);
    expect(toRules(week)).toHaveLength(4);
  });
});

describe("promociones", () => {
  const promo = (p: Partial<Promotion>): Promotion => ({ id: "x", title: "", kind: "percent", value: 20, itemIds: [], categoryIds: [], startDate: null, endDate: null, days: [], from: null, to: null, enabled: true, ...p });
  const cats = buildPublicPage(fakeTenant(), fakeDraft()).menu.categories;
  const find = (r: ReturnType<typeof applyPromotions>, id: string) => r.categories.flatMap((c) => c.items).find((i) => i.id === id)!;
  it("descuento, precio especial y 2×1", () => {
    const r = applyPromotions(cats, [promo({ categoryIds: ["c2"] }), promo({ id: "y", kind: "price", value: 6900, itemIds: ["i2"] }), promo({ id: "z", kind: "2x1", value: 0, itemIds: ["i6"] })], cdmx("2026-12-08T18:00"));
    const espadin = find(r, "i4");
    expect(espadin.variants.map((v) => [v.priceCents, v.wasCents])).toEqual([[7200, 9000], [96000, 120000]]);
    expect(find(r, "i2")).toMatchObject({ priceCents: 6900, wasCents: 8500, promo: { tag: "Precio especial" } });
    expect(find(r, "i6").promo?.tag).toBe("2×1");
    expect(find(r, "i6").wasCents).toBeUndefined();
    expect(r.promoted.map((i) => i.id)).toEqual(["i2", "i4", "i5", "i6"]);
  });
  it("respeta el horario y no aplica precio especial a productos con varios precios", () => {
    const hh = promo({ categoryIds: ["c2"], from: "17:00", to: "20:00" });
    expect(applyPromotions(cats, [hh], cdmx("2026-12-08T16:59")).promoted).toHaveLength(0);
    const r = applyPromotions(cats, [hh], cdmx("2026-12-08T17:30"));
    expect(r.promoted).toHaveLength(2);
    expect(r.promoted[0].promo?.until).toBe("Hoy hasta las 20:00");
    expect(applyPromotions(cats, [hh], null).promoted).toHaveLength(0);
    expect(applyPromotions(cats, [promo({ kind: "price", value: 5000, itemIds: ["i4"] })], null).promoted).toHaveLength(0);
  });
  it("valida y publica solo lo vigente", () => {
    expect(promotionSchema.safeParse(promo({})).success).toBe(false);
    expect(promotionSchema.safeParse(promo({ itemIds: ["i1"], value: 95 })).success).toBe(false);
    expect(promotionSchema.safeParse(promo({ itemIds: ["i1"], kind: "2x1", value: 30 })).data?.value).toBe(0);
    const t = fakeTenant();
    t.promotions = [promo({ itemIds: ["i1", "nope"] }), promo({ id: "b", itemIds: ["nope"] }), promo({ id: "c", itemIds: ["i1"], endDate: "2020-01-01" })];
    expect(buildPublicPage(t, fakeDraft(), cdmx("2026-12-08T10:00")).promotions?.map((p) => [p.id, p.itemIds])).toEqual([["x", ["i1"]]]);
  });
});
