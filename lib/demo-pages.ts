// Páginas de ejemplo para vender Nir (/demo/<giro>). Negocios ficticios, rotulados como ejemplo,
// con fotos de Unsplash (licencia libre) servidas desde su CDN. No tocan la base de datos.
import { emptyBilling } from "@/lib/domain/billing";
import { DEFAULT_BUTTONS } from "@/lib/domain/constants";
import { buildPublicPage } from "@/lib/domain/publish";
import type { Announcement, MenuDraft, MenuItem, MenuStyle, OptionGroup, Promotion, PublicPage, Tenant, TemplateId, Variant, WeekSchedule } from "@/lib/domain/types";
import { TEMPLATES } from "@/lib/themes";

/** Foto de Unsplash: el id de la foto con prefijo "u:". */
const U = (id: string) => `u:${id}`;
export { demoImage } from "./demo-image";


type ItemSpec = {
  id: string;
  name: string;
  price?: number;
  desc?: string;
  photo?: string;
  variants?: [string, number][];
  options?: OptionGroup[];
  tags?: string[];
  featured?: boolean;
  /** Agotado (se ve en gris). */
  off?: boolean;
};

type Spec = {
  giro: string;
  title: string;
  name: string;
  tagline: string;
  template: TemplateId;
  colors?: { primaryColor: string; accentColor: string };
  style: MenuStyle;
  cover: string;
  address: string;
  schedule: WeekSchedule;
  wifi?: { ssid: string; password: string };
  menu: { id: string; name: string; items: ItemSpec[] }[];
  promotions: PromoSpec[];
  announcements: AnnSpec[];
  /** Tarjeta de la casa de muestra. */
  club: { goal: number; reward: string };
  /** Redes ficticias: en el ejemplo los botones no salen de la página, explican qué harían. */
  social: { instagram: string; facebook: string; tiktok: string; whatsapp: string };
  /** Qué enseñar de este ejemplo (panel lateral en escritorio). */
  highlights: string[];
};

type PromoSpec = { id: string; title: string; kind: Promotion["kind"]; value: number; items?: string[]; categories?: string[]; photo?: string };
type AnnSpec = { id: string; title: string; body: string; itemId?: string; photo?: string };

const all = (open: string, close: string, days: (keyof WeekSchedule)[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]): WeekSchedule => {
  const s: WeekSchedule = { sun: [], mon: [], tue: [], wed: [], thu: [], fri: [], sat: [] };
  for (const d of days) s[d] = [{ open, close }];
  return s;
};

const pesos = (n: number) => Math.round(n * 100);

export const DEMOS: Spec[] = [
  {
    giro: "cantina",
    social: { instagram: "latertulia.ejemplo", facebook: "latertulia.ejemplo", tiktok: "latertulia.ejemplo", whatsapp: "5215500000001" },
    highlights: ["Promociones: 2x1 en margaritas y hora feliz con precio tachado", "Alitas: el cliente ve las salsas para elegir", "Horario en vivo: dice si está abierto y a qué hora cierra", "Tarjeta de la casa: 8 visitas y un mezcal", "Reseñas y redes: toca los botones para ver qué hacen"],
    club: { goal: 8, reward: "un mezcal espadín" },
    title: "Cantina",
    name: "Cantina La Tertulia",
    tagline: "Cantina · Mezcalería",
    template: "noche",
    style: "lista",
    cover: U("1578911489158-334e5cd2a051"),
    address: "Dirección de ejemplo · Col. Centro",
    schedule: all("14:00", "02:00", ["tue", "wed", "thu", "fri", "sat", "sun"]),
    wifi: { ssid: "LaTertulia_Clientes", password: "salud2026" },
    menu: [
      {
        id: "botanas",
        name: "Botanas",
        items: [
          { id: "guac", name: "Guacamole en molcajete", price: 120, desc: "Con totopos recién hechos y chicharrón.", photo: U("1680992071073-cb1696ba8d3e"), tags: ["vegetariano"], featured: true },
          { id: "nachos", name: "Nachos de la casa", price: 135, desc: "Queso, frijol, jalapeño, crema y pico de gallo.", photo: U("1775708856908-aafcf9baa5d0") },
          {
            id: "alitas",
            name: "Alitas",
            price: 160,
            desc: "Diez piezas con apio y aderezo.",
            photo: U("1608039755401-742074f0548d"),
            tags: ["picante"],
            options: [{ name: "Elige tu salsa", min: 1, max: 1, choices: [{ name: "BBQ", priceCents: 0 }, { name: "Búfalo", priceCents: 0 }, { name: "Mango habanero", priceCents: 0 }] }],
          },
          { id: "fundido", name: "Queso fundido con chorizo", price: 130, desc: "Con tortillas de harina." },
          { id: "chicharron", name: "Chicharrón de queso", price: 95 },
        ],
      },
      {
        id: "tacos",
        name: "Tacos",
        items: [{ id: "campechanos", name: "Tacos campechanos", price: 95, desc: "Tres piezas de bistec y longaniza.", photo: U("1683062332605-4e1209d75346") }],
      },
      {
        id: "cervezas",
        name: "Cervezas",
        items: [
          { id: "michelada", name: "Michelada de la casa", price: 75, desc: "Clamato, chamoy, tajín y limón.", photo: U("1706642249432-a0a3546c0537"), featured: true },
          { id: "media", name: "Cerveza", variants: [["Media", 45], ["Caguama", 85]], desc: "Clara u oscura." },
          { id: "cubeta", name: "Cubeta", price: 240, desc: "Seis medias bien frías." },
        ],
      },
      {
        id: "cocteles",
        name: "Coctelería",
        items: [
          { id: "margarita", name: "Margarita", variants: [["Clásica", 110], ["De sabor", 125]], desc: "Limón, tamarindo o mango.", photo: U("1634003311194-152e30e732f7") },
          { id: "paloma", name: "Paloma", price: 95, desc: "Tequila, toronja y sal." },
          { id: "mezcalita", name: "Mezcalita de jamaica", price: 120 },
        ],
      },
      {
        id: "mezcal",
        name: "Mezcal",
        items: [
          { id: "espadin", name: "Espadín", variants: [["Copa", 90], ["Botella", 1200]], desc: "Joven, Oaxaca." },
          { id: "tobala", name: "Tobalá", variants: [["Copa", 160]], desc: "Silvestre, Puebla.", off: true },
          { id: "cuish", name: "Cuishe", variants: [["Copa", 140]], desc: "Mezcal de Oaxaca, notas herbales." },
        ],
      },
    ],
    promotions: [
      { id: "p1", title: "Margaritas de la casa", kind: "2x1", value: 0, items: ["margarita"] },
      { id: "p2", title: "Hora feliz", kind: "percent", value: 15, categories: ["botanas"] },
    ],
    announcements: [
      { id: "a1", title: "Viernes de michelada", body: "La de la casa, con clamato y chamoy. Pídela bien fría.", itemId: "michelada", photo: U("1726514736662-39440f265356") },
      { id: "a2", title: "Música en vivo los sábados", body: "Desde las 21:00. Aparta tu mesa." },
      { id: "a3", title: "Futbol en pantalla grande", body: "Todos los partidos del fin de semana, con cubeta a precio especial." },
    ],
  },
  {
    giro: "taqueria",
    social: { instagram: "eltrompo.ejemplo", facebook: "eltrompo.ejemplo", tiktok: "eltrompo.ejemplo", whatsapp: "5215500000002" },
    highlights: ["Noche de pastor 2x1 y gringa a precio especial", "Extras con costo: queso, aguacate, piña", "Producto agotado: se ve en gris, sin borrarlo", "Tarjeta de la casa: 10 visitas y cinco tacos", "Reseñas y redes: toca los botones para ver qué hacen"],
    club: { goal: 10, reward: "cinco tacos al pastor" },
    title: "Taquería",
    name: "Taquería El Trompo",
    tagline: "Taquería · Pastor y suadero",
    template: "mercado",
    style: "tarjetas",
    cover: U("1596995804697-27d11d43652e"),
    address: "Dirección de ejemplo · Col. Roma",
    schedule: all("18:00", "01:00"),
    wifi: { ssid: "ElTrompo_Clientes", password: "pastor2026" },
    menu: [
      {
        id: "tacos",
        name: "Tacos",
        items: [
          {
            id: "pastor",
            name: "Al pastor",
            price: 22,
            desc: "Del trompo, con piña, cebolla y cilantro.",
            photo: U("1582234372722-50d7ccc30ebd"),
            featured: true,
            options: [{ name: "Extras", min: 0, max: 3, choices: [{ name: "Queso", priceCents: 1000 }, { name: "Aguacate", priceCents: 1500 }, { name: "Piña extra", priceCents: 500 }] }],
          },
          { id: "suadero", name: "Suadero", price: 24, desc: "Jugoso, en tortilla doble.", photo: U("1648437595587-e6a8b0cdf1f9") },
          { id: "campechano", name: "Campechano", price: 26, desc: "Suadero y longaniza.", photo: U("1683062332605-4e1209d75346") },
          { id: "costra", name: "Taco de costra", price: 38, desc: "Queso dorado en la plancha con pastor.", photo: U("1574782091246-c65ed4510300") },
        ],
      },
      {
        id: "especialidades",
        name: "Especialidades",
        items: [
          {
            id: "quesadilla",
            name: "Quesadilla de pastor",
            price: 65,
            desc: "Con queso Oaxaca.",
            photo: U("1618040996337-56904b7850b9"),
            options: [{ name: "Tortilla", min: 1, max: 1, choices: [{ name: "Maíz", priceCents: 0 }, { name: "Harina", priceCents: 0 }] }],
          },
          { id: "gringa", name: "Gringa", price: 70, desc: "Pastor y queso en tortilla de harina." },
          { id: "birria", name: "Birria de res", variants: [["Orden de 3 tacos", 120], ["Consomé", 45]], desc: "Con su consomé para dipear.", photo: U("1695088224651-162033438b3b") },
        ],
      },
      {
        id: "bebidas",
        name: "Bebidas",
        items: [
          { id: "horchata", name: "Agua de horchata", variants: [["Medio litro", 30], ["Litro", 50]] },
          { id: "jamaica", name: "Agua de jamaica", variants: [["Medio litro", 30], ["Litro", 50]], off: true },
          { id: "tamarindo", name: "Agua de tamarindo", variants: [["Medio litro", 30], ["Litro", 50]] },
          { id: "refresco", name: "Refresco de vidrio", price: 30 },
        ],
      },
    ],
    promotions: [
      { id: "p1", title: "Noche de pastor", kind: "2x1", value: 0, items: ["pastor"] },
      { id: "p2", title: "", kind: "price", value: 55, items: ["gringa"], photo: U("1618040996337-56904b7850b9") },
    ],
    announcements: [
      { id: "a1", title: "Salsas de molcajete", body: "Verde, roja y de árbol, hechas todos los días.", photo: U("1713374989663-e5b165462fef") },
      { id: "a2", title: "Taco de costra", body: "El favorito de la casa: queso dorado con pastor.", itemId: "costra" },
      { id: "a3", title: "Para llevar", body: "Pide en la barra y te lo empacamos con todo y salsas." },
    ],
  },
  {
    giro: "cafeteria",
    social: { instagram: "cafeaurora.ejemplo", facebook: "cafeaurora.ejemplo", tiktok: "cafeaurora.ejemplo", whatsapp: "5215500000003" },
    highlights: ["Café de la mañana con 20 % de descuento", "Chilaquiles: salsa a elegir y extras con costo", "Wi-Fi con botón para copiar la contraseña", "Tarjeta de la casa: 8 visitas y un café", "Reseñas y redes: toca los botones para ver qué hacen"],
    club: { goal: 8, reward: "un café de tu elección" },
    title: "Cafetería",
    name: "Café Aurora",
    tagline: "Café de especialidad · Desayunos",
    template: "claro",
    style: "cuadricula",
    cover: U("1542372147193-a7aca54189cd"),
    address: "Dirección de ejemplo · Col. Condesa",
    schedule: { ...all("07:30", "21:00", ["mon", "tue", "wed", "thu", "fri", "sat"]), sun: [{ open: "08:30", close: "15:00" }] },
    wifi: { ssid: "Aurora_Invitados", password: "cafe2026" },
    menu: [
      {
        id: "caliente",
        name: "Café caliente",
        items: [
          { id: "americano", name: "Americano", variants: [["Chico", 45], ["Grande", 55]] },
          {
            id: "capuchino",
            name: "Capuchino",
            variants: [["Chico", 60], ["Grande", 70]],
            photo: U("1761783768352-e7f42bfa9988"),
            featured: true,
            options: [{ name: "Tipo de leche", min: 0, max: 1, choices: [{ name: "Entera", priceCents: 0 }, { name: "Deslactosada", priceCents: 0 }, { name: "Avena", priceCents: 1000 }] }],
          },
          { id: "cortado", name: "Cortado", price: 55, photo: U("1559496417-e7f25cb247f3") },
          { id: "matcha", name: "Latte de matcha", price: 75, photo: U("1515823064-d6e0c04616a7") },
        ],
      },
      {
        id: "frio",
        name: "Café frío",
        items: [
          { id: "coldbrew", name: "Cold brew", price: 65, desc: "Reposado 18 horas.", photo: U("1461023058943-07fcbe16d735") },
          {
            id: "frappe",
            name: "Frappé de caramelo",
            price: 80,
            options: [{ name: "Tipo de leche", min: 0, max: 1, choices: [{ name: "Entera", priceCents: 0 }, { name: "Avena", priceCents: 1000 }] }],
          },
          { id: "tisana", name: "Tisana de frutos rojos", price: 55, tags: ["vegetariano"] },
        ],
      },
      {
        id: "desayunos",
        name: "Desayunos",
        items: [
          {
            id: "chilaquiles",
            name: "Chilaquiles",
            price: 135,
            desc: "Con crema, queso y cebolla.",
            photo: U("1633372363856-f2fe2669a26e"),
            options: [
              { name: "Elige tu salsa", min: 1, max: 1, choices: [{ name: "Verde", priceCents: 0 }, { name: "Roja", priceCents: 0 }] },
              { name: "Extras", min: 0, max: 2, choices: [{ name: "Huevo estrellado", priceCents: 2000 }, { name: "Pollo", priceCents: 3000 }] },
            ],
          },
          { id: "avotoast", name: "Pan de aguacate", price: 120, desc: "Pan de masa madre, aguacate y huevo pochado.", photo: U("1770306925042-05987831cb6e"), tags: ["vegetariano"] },
          { id: "cuernito", name: "Cuernito de jamón y queso", price: 95, photo: U("1626920370508-cf4d8f916448") },
        ],
      },
      {
        id: "pan",
        name: "Panadería",
        items: [
          { id: "croissant", name: "Croissant de mantequilla", price: 45, photo: U("1691480162735-9b91238080f6") },
          { id: "concha", name: "Concha", price: 28, photo: U("1587061547508-142491a949db") },
          { id: "cheesecake", name: "Cheesecake de frutos rojos", price: 85, photo: U("1779282159217-226d9e831c03"), off: true },
        ],
      },
    ],
    promotions: [{ id: "p1", title: "Café de la mañana", kind: "percent", value: 20, items: ["americano", "capuchino"], photo: U("1559496417-e7f25cb247f3") }],
    announcements: [
      { id: "a1", title: "Pan recién horneado", body: "Croissants y conchas desde las 7:30.", itemId: "croissant" },
      { id: "a2", title: "Trabaja aquí", body: "Wi-Fi rápido y enchufes en todas las mesas." },
      { id: "a3", title: "Leche de avena sin costo", body: "Todos los lunes, en cualquier bebida." },
    ],
  },
  {
    giro: "mariscos",
    social: { instagram: "mariscoslaola.ejemplo", facebook: "mariscoslaola.ejemplo", tiktok: "mariscoslaola.ejemplo", whatsapp: "5215500000004" },
    highlights: ["Temporada de aguachile: 15 % en toda la categoría", "Aguachile: el cliente elige qué tan picante", "Avisos con foto que llevan directo al platillo", "Colores propios de la marca sobre la plantilla", "Tarjeta de la casa: 8 visitas y una tostada", "Reseñas y redes: toca los botones para ver qué hacen"],
    club: { goal: 8, reward: "una tostada de atún" },
    title: "Mariscos",
    name: "Mariscos La Ola",
    tagline: "Mariscos · Estilo Sinaloa",
    template: "claro",
    colors: { primaryColor: "#0F4C5C", accentColor: "#B4361A" },
    style: "tarjetas",
    cover: U("1636552550525-185c9efb8a62"),
    address: "Dirección de ejemplo · Col. Del Valle",
    schedule: all("11:00", "19:00"),
    wifi: { ssid: "LaOla_Invitados", password: "aguachile" },
    menu: [
      {
        id: "aguachiles",
        name: "Aguachiles",
        items: [
          {
            id: "verde",
            name: "Aguachile verde",
            price: 210,
            desc: "Camarón, pepino, cebolla morada y chiltepín.",
            photo: U("1595531507616-1f5347ee003b"),
            tags: ["picante"],
            featured: true,
            options: [{ name: "¿Qué tan picante?", min: 1, max: 1, choices: [{ name: "Suave", priceCents: 0 }, { name: "Como en Sinaloa", priceCents: 0 }, { name: "Muy picante", priceCents: 0 }] }],
          },
          { id: "negro", name: "Aguachile negro", price: 230, desc: "Con salsa negra de la casa.", tags: ["picante"] },
        ],
      },
      {
        id: "tostadas",
        name: "Tostadas",
        items: [
          { id: "ceviche", name: "Tostada de ceviche", price: 75, desc: "Pescado, mango y aguacate.", photo: U("1769830644804-0ede2ee32a62") },
          { id: "atun", name: "Tostada de atún", price: 95, desc: "Atún fresco, salsa macha y rábano.", photo: U("1786052599180-aea3127970b6") },
        ],
      },
      {
        id: "platillos",
        name: "Platillos",
        items: [
          { id: "filete", name: "Filete a la talla", price: 260, desc: "Con arroz y ensalada.", photo: U("1665401015549-712c0dc5ef85") },
          { id: "mojo", name: "Camarones al mojo de ajo", price: 240, photo: U("1691201659377-978b28daa417") },
          { id: "tacospescado", name: "Tacos de pescado", price: 150, desc: "Tres piezas, estilo Ensenada.", photo: U("1624300629298-e9de39c13be5") },
        ],
      },
      {
        id: "cocteles",
        name: "Cocteles",
        items: [
          { id: "campechana", name: "Campechana", variants: [["Chica", 160], ["Grande", 220]], desc: "Camarón, pulpo y ostión en su jugo." },
          { id: "camaron", name: "Coctel de camarón", variants: [["Chico", 150], ["Grande", 200]] },
        ],
      },
      {
        id: "bebidas",
        name: "Bebidas",
        items: [
          { id: "michelada", name: "Michelada", price: 80, photo: U("1726514736662-39440f265356") },
          { id: "coco", name: "Agua de coco", price: 55, off: true },
          { id: "clamato", name: "Clamato preparado", price: 70 },
        ],
      },
    ],
    promotions: [{ id: "p1", title: "Temporada de aguachile", kind: "percent", value: 15, categories: ["aguachiles"], photo: U("1636552550525-185c9efb8a62") }],
    announcements: [
      { id: "a1", title: "Charola para compartir", body: "Aguachile, ceviche y tostadas para cuatro.", photo: U("1636552550525-185c9efb8a62") },
      { id: "a2", title: "Tacos de pescado", body: "Capeados al momento, estilo Ensenada.", itemId: "tacospescado" },
      { id: "a3", title: "Pedidos para eventos", body: "Charolas de aguachile y tostadas para tu fiesta." },
    ],
  },
];

export function demoPublicPage(giro: string): PublicPage | null {
  const d = DEMOS.find((x) => x.giro === giro);
  if (!d) return null;
  const now = new Date().toISOString();
  const categories: MenuDraft["categories"] = {};
  const items: Record<string, MenuItem> = {};
  d.menu.forEach((c, ci) => {
    categories[c.id] = { name: c.name, order: ci, visible: true };
    c.items.forEach((i, ii) => {
      const variants: Variant[] = (i.variants ?? []).map(([name, p]) => ({ name, priceCents: pesos(p) }));
      items[i.id] = {
        categoryId: c.id,
        name: i.name,
        description: i.desc ?? "",
        priceCents: variants[0]?.priceCents ?? pesos(i.price ?? 0),
        variants,
        options: i.options,
        tags: i.tags ?? [],
        imageId: i.photo ?? null,
        available: !i.off,
        featured: !!i.featured,
        order: ii,
      };
    });
  });
  const promotions: Promotion[] = d.promotions.map((p) => ({
    id: p.id,
    title: p.title,
    kind: p.kind,
    value: p.kind === "price" ? pesos(p.value) : p.value,
    itemIds: p.items ?? [],
    categoryIds: p.categories ?? [],
    startDate: null,
    endDate: null,
    days: [],
    from: null,
    to: null,
    enabled: true,
    imageId: p.photo ?? null,
  }));
  const announcements: Announcement[] = d.announcements.map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    itemId: a.itemId ?? null,
    imageId: a.photo ?? null,
    startDate: null,
    endDate: null,
    days: [],
    from: null,
    to: null,
    enabled: true,
  }));
  const tenant: Tenant = {
    id: `demo-${d.giro}`,
    name: d.name,
    slug: `demo-${d.giro}`,
    ownerUid: "demo",
    status: "active",
    profile: { phone: "", address: d.address, hours: "", schedule: d.schedule, logoImageId: `svg:${d.giro}`, coverImageId: d.cover },
    // Enlaces de muestra: en la página de ejemplo no se abren (ver DemoView), solo explican el botón.
    links: { googleReviewUrl: "https://g.page/r/ejemplo-nir/review", ...d.social },
    wifi: d.wifi ? { enabled: true, ...d.wifi } : { enabled: false, ssid: "", password: "" },
    buttons: DEFAULT_BUTTONS.map((b) => ({ ...b, enabled: b.key !== "wifi" || !!d.wifi })),
    theme: { templateId: d.template, ...(d.colors ?? TEMPLATES[d.template].defaults), menuStyle: d.style },
    announcements,
    promotions,
    features: { club: true, orders: true },
    club: { active: true, goal: d.club.goal, reward: d.club.reward, welcomeStamp: true },
    // Pedidos de muestra: la cafetería es de mostrador (pide nombre); las demás, cuenta abierta por mesa.
    ordering: { active: true, mode: d.giro === "cafeteria" ? "inperson" : "tab", approval: false, askName: true, paused: false },
    tables: [],
    billing: emptyBilling(),
    activatedAt: now,
    activatedBy: "demo",
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  return buildPublicPage(tenant, { categories, items, itemCount: Object.keys(items).length, updatedAt: now, updatedBy: "demo" });
}
