import { emptyBilling } from "@/lib/domain/billing";
import { DEFAULT_BUTTONS } from "@/lib/domain/constants";
import type { MenuDraft, Tenant } from "@/lib/domain/types";
import { demoPage } from "@/lib/demo";

// Datos de ejemplo para el arnés (solo con NIR_DEV_HARNESS=1).
export function fakeTenant(): Tenant {
  return {
    id: "t_demo", name: "Cantina El Ejemplo", slug: "cantina-el-ejemplo", ownerUid: "u", status: "preview",
    profile: { phone: "55 0000 0000", address: "Negocio de ejemplo", hours: "Mar a dom, 13:00 a 01:00", logoImageId: null, coverImageId: null,
      schedule: { sun: [{ open: "13:00", close: "22:00" }], mon: [], tue: [{ open: "13:00", close: "01:00" }], wed: [{ open: "13:00", close: "01:00" }], thu: [{ open: "13:00", close: "01:00" }], fri: [{ open: "13:00", close: "17:00" }, { open: "19:00", close: "02:00" }], sat: [{ open: "13:00", close: "02:00" }] } },
    features: { club: true, orders: true },
    ordering: { active: true, mode: "tab", approval: true, askName: true, paused: false },
    club: { active: true, goal: 8, reward: "Un mezcal de la casa", welcomeStamp: true },
    promotions: [
      { id: "p1", title: "Happy hour", kind: "percent", value: 20, itemIds: [], categoryIds: ["c2"], startDate: null, endDate: null, days: [], from: "17:00", to: "20:00", enabled: true },
      { id: "p2", title: "", kind: "price", value: 6900, itemIds: ["i2"], categoryIds: [], startDate: null, endDate: null, days: [], from: null, to: null, enabled: true },
      { id: "p3", title: "", kind: "2x1", value: 0, itemIds: ["i6"], categoryIds: [], startDate: null, endDate: null, days: [], from: null, to: null, enabled: true },
    ],
    announcements: [
      { id: "a1", title: "Martes de mezcal al 2×1", body: "Todo el día en copas de espadín.", itemId: "i4", startDate: null, endDate: null, days: [2, 4, 5], from: "18:00", to: "22:00", enabled: true },
      { id: "a2", title: "Hoy cerramos a las 22:00", body: "", itemId: null, startDate: null, endDate: null, days: [], from: null, to: null, enabled: true },
    ],
    links: { googleReviewUrl: "https://g.page/r/ejemplo/review", instagram: "ejemplo", facebook: "", tiktok: "", whatsapp: "5215500000000" },
    wifi: { enabled: true, ssid: "ElEjemplo_Clientes", password: "botana2026" },
    buttons: DEFAULT_BUTTONS.map((b) => ({ ...b, enabled: true })),
    theme: { templateId: "noche", primaryColor: "#14161A", accentColor: "#E8B83A" },
    tables: [], billing: emptyBilling(), activatedAt: null, activatedBy: null, publishedAt: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
}

export function fakeDraft(): MenuDraft {
  const page = demoPage("noche");
  const categories: MenuDraft["categories"] = {};
  const items: MenuDraft["items"] = {};
  page.menu.categories.forEach((c, ci) => {
    categories[c.id] = { name: c.name, order: ci, visible: true };
    c.items.forEach((i, ii) => (items[i.id] = { categoryId: c.id, name: i.name, description: i.description, priceCents: i.priceCents, variants: i.variants, options: i.options, tags: i.tags, imageId: i.id === "i4" ? "img_prueba_cover" : null, available: i.available, order: ii }));
  });
  return { categories, items, itemCount: Object.keys(items).length, updatedAt: "", updatedBy: "" };
}

export const harnessOn = () => process.env.NIR_DEV_HARNESS === "1";
