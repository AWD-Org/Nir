import { describe, expect, it } from "vitest";
import { canMove, lineKey, orderTotal, priceLines, publicOrdering } from "@/lib/domain/orders";
import type { PublicPage, Promotion } from "@/lib/domain/types";

const now = new Date("2026-12-11T20:00:00Z");
const promo = (p: Partial<Promotion>): Promotion => ({
  id: "p", title: "", kind: "percent", value: 10, itemIds: [], categoryIds: [], startDate: null, endDate: null, days: [], from: null, to: null, enabled: true, ...p,
});
const page = (promotions: Promotion[] = []): Pick<PublicPage, "menu" | "promotions"> => ({
  promotions,
  menu: {
    categories: [
      {
        id: "c",
        name: "Tacos",
        items: [
          {
            id: "pastor", name: "Pastor", description: "", priceCents: 2200, variants: [], tags: [], imageId: null, available: true,
            options: [
              { name: "Salsa", min: 1, max: 1, choices: [{ name: "Verde", priceCents: 0 }, { name: "Roja", priceCents: 0 }] },
              { name: "Extras", min: 0, max: 2, choices: [{ name: "Queso", priceCents: 1000 }, { name: "Piña", priceCents: 500 }] },
            ],
          },
          { id: "agua", name: "Agua", description: "", priceCents: 3000, variants: [{ name: "Medio", priceCents: 3000 }, { name: "Litro", priceCents: 5000 }], tags: [], imageId: null, available: true },
          { id: "gringa", name: "Gringa", description: "", priceCents: 7000, variants: [], tags: [], imageId: null, available: false },
        ],
      },
    ],
  },
});

describe("precios del pedido", () => {
  it("suma variante y extras y no confía en el celular", () => {
    const [l] = priceLines(page(), [{ itemId: "pastor", options: ["Salsa: Verde", "Extras: Queso"], qty: 3 }], now);
    expect(l).toMatchObject({ unitCents: 3200, lineCents: 9600, options: ["Salsa: Verde", "Extras: Queso"] });
    const [a] = priceLines(page(), [{ itemId: "agua", variant: "Litro", qty: 2 }], now);
    expect(a.lineCents).toBe(10000);
  });

  it("valida opciones obligatorias, máximos y opciones inventadas", () => {
    expect(() => priceLines(page(), [{ itemId: "pastor", qty: 1 }], now)).toThrow(/Elige salsa/);
    expect(() => priceLines(page(), [{ itemId: "pastor", options: ["Salsa: Verde", "Salsa: Roja"], qty: 1 }], now)).toThrow(/solo puedes elegir 1/);
    expect(() => priceLines(page(), [{ itemId: "pastor", options: ["Salsa: Verde", "Extras: Oro"], qty: 1 }], now)).toThrow(/ya no existe/);
    expect(() => priceLines(page(), [{ itemId: "agua", qty: 1 }], now)).toThrow(/tamaño/);
  });

  it("rechaza agotados, productos que no existen y cantidades raras", () => {
    expect(() => priceLines(page(), [{ itemId: "gringa", qty: 1 }], now)).toThrow(/se acabó/);
    expect(() => priceLines(page(), [{ itemId: "nada", qty: 1 }], now)).toThrow(/ya no está/);
    expect(() => priceLines(page(), [{ itemId: "agua", variant: "Litro", qty: 0 }], now)).toThrow(/cantidad/);
    expect(() => priceLines(page(), [{ itemId: "agua", variant: "Litro", qty: 99 }], now)).toThrow(/cantidad/);
    expect(() => priceLines(page(), [], now)).toThrow(/vacío/);
  });

  it("aplica descuento y 2×1 (los extras se cobran siempre)", () => {
    const [d] = priceLines(page([promo({ kind: "percent", value: 50, itemIds: ["agua"] })]), [{ itemId: "agua", variant: "Litro", qty: 1 }], now);
    expect(d).toMatchObject({ unitCents: 2500, promo: "−50 %" });
    const [t] = priceLines(page([promo({ kind: "2x1", itemIds: ["pastor"] })]), [{ itemId: "pastor", options: ["Salsa: Roja", "Extras: Piña"], qty: 3 }], now);
    // 3 tacos: se cobran 2 bases (4400) + 3 piñas (1500)
    expect(t.lineCents).toBe(5900);
    expect(orderTotal([t, d])).toBe(5900 + 2500);
  });

  it("la misma elección se agrupa en una línea", () => {
    expect(lineKey({ itemId: "a", options: ["x", "y"], note: " sin cebolla" })).toBe(lineKey({ itemId: "a", options: ["y", "x"], note: "sin cebolla" }));
  });
});

describe("estados y publicación", () => {
  it("solo avanza paso a paso", () => {
    expect(canMove("pending", "new")).toBe(true);
    expect(canMove("new", "ready")).toBe(false);
    expect(canMove("ready", "rejected")).toBe(false);
    expect(canMove("preparing", "cancelled")).toBe(true);
  });
  it("pagar al pedir no se publica sin pagos en línea", () => {
    const base = { features: { orders: true }, ordering: { active: true, mode: "prepay" as const, approval: false, askName: true, paused: false } };
    expect(publicOrdering(base)).toBeNull();
    expect(publicOrdering(base, true)).toMatchObject({ mode: "prepay" });
    expect(publicOrdering({ ...base, features: {} })).toBeNull();
  });
});

describe("cuenta de la mesa", () => {
  it("junta lo mismo de varias rondas y deja fuera lo rechazado", async () => {
    const { groupBill } = await import("@/lib/domain/orders");
    const line = (name: string, qty: number, unit: number, extra: Partial<import("@/lib/domain/types").OrderLine> = {}) => ({ itemId: name, name, variant: null, options: [], qty, unitCents: unit, lineCents: unit * qty, note: "", promo: null, ...extra });
    const b = groupBill([
      { status: "delivered", lines: [line("Cerveza", 2, 4500), line("Alitas", 1, 13600, { options: ["Salsa: BBQ"] })] },
      { status: "new", lines: [line("Cerveza", 1, 4500), line("Alitas", 1, 13600, { options: ["Salsa: Búfalo"] })] },
      { status: "rejected", lines: [line("Cerveza", 5, 4500)] },
    ]);
    expect(b.lines).toEqual([
      { name: "Cerveza", detail: "", qty: 3, lineCents: 13500 },
      { name: "Alitas", detail: "BBQ", qty: 1, lineCents: 13600 },
      { name: "Alitas", detail: "Búfalo", qty: 1, lineCents: 13600 },
    ]);
    expect(b.totalCents).toBe(13500 + 27200);
  });

  it("valida lo que agrega el mesero a mano", async () => {
    const { customLines } = await import("@/lib/domain/orders");
    expect(customLines([{ name: "Descorche", priceCents: 15000, qty: 1 }])[0]).toMatchObject({ name: "Descorche", lineCents: 15000 });
    expect(() => customLines([{ name: "", priceCents: 100, qty: 1 }])).toThrow();
    expect(() => customLines([{ name: "X", priceCents: -1, qty: 1 }])).toThrow();
  });
});
