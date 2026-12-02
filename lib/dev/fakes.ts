import { emptyBilling } from "@/lib/domain/billing";
import { DEFAULT_BUTTONS } from "@/lib/domain/constants";
import type { MenuDraft, Tenant } from "@/lib/domain/types";
import { demoPage } from "@/lib/demo";

// Datos de ejemplo para el arnés (solo con NIR_DEV_HARNESS=1).
export function fakeTenant(): Tenant {
  return {
    id: "t_demo", name: "Cantina El Ejemplo", slug: "cantina-el-ejemplo", ownerUid: "u", status: "preview",
    profile: { phone: "55 0000 0000", address: "Negocio de ejemplo", hours: "Mar a dom, 13:00 a 01:00", logoImageId: null, coverImageId: null },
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
    c.items.forEach((i, ii) => (items[i.id] = { categoryId: c.id, name: i.name, description: i.description, priceCents: i.priceCents, variants: i.variants, tags: i.tags, imageId: null, available: i.available, order: ii }));
  });
  return { categories, items, itemCount: Object.keys(items).length, updatedAt: "", updatedBy: "" };
}

export const harnessOn = () => process.env.NIR_DEV_HARNESS === "1";
