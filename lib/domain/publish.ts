import { publicClub } from "./club";
import { publicOrdering } from "./orders";
import { announcementExpired, hasSchedule } from "./schedule";
import type { ButtonKey, MenuDraft, PublicPage, SocialKey, Tenant } from "./types";

const SOCIALS: SocialKey[] = ["instagram", "facebook", "tiktok", "whatsapp"];

/**
 * Arma el documento público (tenants/{id}/public/page) a partir del negocio y la carta.
 * Solo incluye botones activos que tienen contenido, categorías visibles con productos y
 * el orden ya resuelto, para que la página solo pinte.
 */
export function buildPublicPage(t: Tenant, draft: MenuDraft, now = new Date()): PublicPage {
  const categories = Object.entries(draft.categories)
    .filter(([, c]) => c.visible)
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([id, c]) => ({
      id,
      name: c.name,
      items: Object.entries(draft.items)
        .filter(([, i]) => i.categoryId === id)
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([iid, i]) => ({
          id: iid,
          name: i.name,
          description: i.description,
          priceCents: i.priceCents,
          variants: i.variants,
          ...(i.options?.length ? { options: i.options } : {}),
          tags: i.tags,
          imageId: i.imageId,
          available: i.available,
          featured: !!i.featured,
        })),
    }))
    .filter((c) => c.items.length > 0);

  const social: Partial<Record<SocialKey, string>> = {};
  for (const k of SOCIALS) {
    const v = t.links[k]?.trim();
    if (v) social[k] = v;
  }

  const hasContent: Record<ButtonKey, boolean> = {
    menu: categories.length > 0,
    reviews: !!t.links.googleReviewUrl.trim(),
    social: Object.keys(social).length > 0,
    // wifi.enabled se guarda junto con el botón de Wi-Fi (Botones es el único interruptor).
    wifi: t.wifi.enabled && !!t.wifi.ssid.trim(),
  };

  const buttons = t.buttons.filter((b) => b.enabled && hasContent[b.key]).map((b) => b.key);

  // Avisos: los apagados y vencidos no se publican; si el producto ya no está en la carta, el aviso queda sin enlace.
  const visibleItems = new Set(buttons.includes("menu") ? categories.flatMap((c) => c.items.map((i) => i.id)) : []);
  const announcements = (t.announcements ?? [])
    .filter((a) => a.enabled && !announcementExpired(a, now))
    .map((a) => ({ ...a, itemId: a.itemId && visibleItems.has(a.itemId) ? a.itemId : null }));

  // Promociones: solo encendidas, sin vencer y con al menos un producto o categoría que siga en la carta.
  const visibleCats = new Set(buttons.includes("menu") ? categories.map((c) => c.id) : []);
  const promotions = (t.promotions ?? [])
    .filter((p) => p.enabled && !announcementExpired(p, now))
    .map((p) => ({ ...p, itemIds: p.itemIds.filter((id) => visibleItems.has(id)), categoryIds: p.categoryIds.filter((id) => visibleCats.has(id)) }))
    .filter((p) => p.itemIds.length + p.categoryIds.length > 0);

  return {
    tenantId: t.id,
    slug: t.slug,
    status: t.status,
    name: t.name,
    logoImageId: t.profile.logoImageId,
    logoAspect: t.profile.logoImageId ? (t.profile.logoAspect ?? null) : null,
    coverImageId: t.profile.coverImageId,
    theme: t.theme,
    buttons,
    reviews: buttons.includes("reviews") ? { url: t.links.googleReviewUrl.trim() } : null,
    social: buttons.includes("social") ? social : {},
    wifi: buttons.includes("wifi") ? { ssid: t.wifi.ssid.trim(), password: t.wifi.password } : null,
    profile: {
      phone: t.profile.phone,
      address: t.profile.address,
      hours: t.profile.hours,
      schedule: hasSchedule(t.profile.schedule) ? t.profile.schedule : null,
    },
    announcements,
    promotions,
    menu: { categories: buttons.includes("menu") ? categories : [] },
    club: publicClub(t),
    // Pedir solo tiene sentido con la carta visible.
    ordering: buttons.includes("menu") ? publicOrdering(t) : null,
    publishedAt: now.toISOString(),
  };
}

/** Enlaces de cada red a partir de lo que guarda el dueño (usuario o URL). */
export function socialHref(key: SocialKey, value: string): string {
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "");
  switch (key) {
    case "instagram":
      return `https://instagram.com/${handle}`;
    case "facebook":
      return `https://facebook.com/${handle}`;
    case "tiktok":
      return `https://www.tiktok.com/@${handle}`;
    case "whatsapp":
      return `https://wa.me/${handle.replace(/\D/g, "")}`;
  }
}

/** RF16: el enlace de reseñas debe ser de Google. */
export function isGoogleReviewUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    return (
      h === "g.page" ||
      h === "search.google.com" ||
      h === "maps.app.goo.gl" ||
      h === "goo.gl" ||
      h === "g.co" ||
      /(^|\.)google\.[a-z.]+$/.test(h)
    );
  } catch {
    return false;
  }
}
