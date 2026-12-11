import { alwaysOn, announcementLive, toMin, zoned } from "./schedule";
import { TIMEZONE } from "./constants";
import type { PublicCategory, PublicItem, Promotion, Variant } from "./types";

/** Lo que la carta necesita para pintar una promoción sobre un producto. */
export interface PromoInfo {
  id: string;
  /** Etiqueta corta: "−20 %", "2×1", "Precio especial". */
  tag: string;
  /** Nombre que puso el dueño ("Happy hour"), si lo hay. */
  title: string;
  /** Cuándo termina, si aplica: "Hoy hasta las 22:00", "Hasta el 24 dic". */
  until: string;
  /** Foto de la promoción (para productos sin foto propia). */
  imageId: string | null;
}

export type PromoVariant = Variant & { wasCents?: number };
export type PromoItem = Omit<PublicItem, "variants"> & {
  variants: PromoVariant[];
  promo?: PromoInfo;
  /** Precio anterior cuando la promoción lo baja. */
  wasCents?: number;
};

export function promoTag(p: Pick<Promotion, "kind" | "value">): string {
  if (p.kind === "percent") return `−${p.value} %`;
  if (p.kind === "2x1") return "2×1";
  return "Precio especial";
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "Hoy hasta las 22:00" o "Hasta el 24 dic" (lo más cercano que aplique). */
export function promoUntil(p: Promotion, now: Date | null, tz = TIMEZONE): string {
  if (now && p.from && p.to) {
    const { min } = zoned(now, tz);
    // Si el horario pasa de medianoche y estamos en la madrugada, "hoy" sigue siendo la misma noche.
    const endsNextDay = toMin(p.to) <= toMin(p.from) && min >= toMin(p.from);
    return `${endsNextDay ? "Hasta" : "Hoy hasta"} ${p.to.startsWith("01:") ? "la" : "las"} ${p.to}`;
  }
  if (p.endDate) return `Hasta el ${Number(p.endDate.slice(8, 10))} ${MONTHS[Number(p.endDate.slice(5, 7)) - 1]}`;
  return "";
}

/** Un precio con descuento se redondea al peso: $87.50 → $88. */
const pct = (cents: number, off: number) => Math.round((cents * (100 - off)) / 100 / 100) * 100;

/** Aplica una promoción a un producto; null si no le aplica (por ejemplo, precio especial con varios precios). */
function applyOne(item: PublicItem, p: Promotion, now: Date | null): PromoItem | null {
  const info: PromoInfo = { id: p.id, tag: promoTag(p), title: p.title.trim(), until: promoUntil(p, now), imageId: p.imageId ?? null };
  if (p.kind === "2x1") return { ...item, promo: info };
  if (p.kind === "percent") {
    if (item.variants.length) {
      return { ...item, promo: info, variants: item.variants.map((v) => ({ ...v, priceCents: pct(v.priceCents, p.value), wasCents: v.priceCents })) };
    }
    return { ...item, promo: info, priceCents: pct(item.priceCents, p.value), wasCents: item.priceCents };
  }
  // Precio especial: solo productos de un precio y solo si de verdad baja.
  if (item.variants.length || p.value >= item.priceCents) return null;
  return { ...item, promo: info, priceCents: p.value, wasCents: item.priceCents };
}

/**
 * Pinta las promociones vigentes sobre la carta. `now` null (antes de conocer la hora del celular)
 * aplica solo las que no tienen fechas, días ni horas, igual que el servidor.
 * preview: en el panel se ven todas las encendidas, sin importar la hora.
 */
export function applyPromotions(
  categories: PublicCategory[],
  promos: Promotion[] | undefined,
  now: Date | null,
  preview = false,
): { categories: (Omit<PublicCategory, "items"> & { items: PromoItem[] })[]; promoted: PromoItem[] } {
  const live = (promos ?? []).filter((p) => (preview ? p.enabled : now ? announcementLive(p, now) : alwaysOn(p)));
  if (!live.length) return { categories, promoted: [] };
  const promoted: PromoItem[] = [];
  const out = categories.map((c) => ({
    ...c,
    items: c.items.map((item) => {
      // Primero las que nombran el producto, luego las de su categoría; gana la primera de la lista.
      const p = live.find((x) => x.itemIds.includes(item.id)) ?? live.find((x) => x.categoryIds.includes(c.id));
      const applied = p ? applyOne(item, p, now) : null;
      if (applied && item.available) promoted.push(applied);
      return applied ?? item;
    }),
  }));
  return { categories: out, promoted };
}
