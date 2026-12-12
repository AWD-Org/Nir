import { z } from "zod";
import { LIMITS, TAGS } from "./constants";
import { protectedNameProblem } from "./brands";
import { isGoogleReviewUrl } from "./publish";
import { TIME_RE, toMin } from "./schedule";

const str = (max: number) => z.string().trim().max(max);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Usa un color #RRGGBB");

export const profileSchema = z.object({
  name: str(60)
    .min(2, "Escribe el nombre del negocio")
    .superRefine((v, ctx) => {
      const problem = protectedNameProblem(v);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }),
  phone: str(30),
  address: str(160),
  // El texto de horario ya no se edita aquí (lo reemplaza el horario por día).
  hours: str(160).optional(),
});

const handle = str(120).refine((v) => !/\s/.test(v), "Sin espacios");

export const linksSchema = z.object({
  googleReviewUrl: str(300).refine((v) => v === "" || isGoogleReviewUrl(v), {
    message: "Pega el enlace que da Google para pedir reseñas (g.page o google.com).",
  }),
  instagram: handle,
  facebook: handle,
  tiktok: handle,
  whatsapp: str(20).refine((v) => v === "" || /^\+?\d{10,15}$/.test(v.replace(/[\s-]/g, "")), {
    message: "Escribe el número con lada, por ejemplo 52 55 1234 5678.",
  }),
});

export const wifiSchema = z
  .object({ enabled: z.boolean(), ssid: str(32), password: str(63) })
  .refine((w) => !w.enabled || w.ssid.length > 0, { message: "Escribe el nombre de la red", path: ["ssid"] });

export const buttonsSchema = z
  .array(z.object({ key: z.enum(["menu", "reviews", "social", "wifi"]), enabled: z.boolean() }))
  .length(4)
  .refine((b) => new Set(b.map((x) => x.key)).size === 4);

export const themeSchema = z.object({
  templateId: z.enum(["noche", "mercado", "claro"]),
  primaryColor: hex,
  accentColor: hex,
  // Un estilo retirado (por ejemplo "destacada") se guarda como el predeterminado.
  menuStyle: z.enum(["lista", "clasica", "cuadricula", "tarjetas"]).optional().catch(undefined),
});

export const variantSchema = z.object({
  name: str(30).min(1, "Nombre de la variante"),
  priceCents: z.number().int().min(0).max(100_000_000),
});

export const optionGroupSchema = z
  .object({
    name: str(40).min(1, "Escribe el nombre del grupo de opciones"),
    min: z.number().int().min(0).max(1),
    max: z.number().int().min(1).max(LIMITS.optionChoices),
    choices: z
      .array(
        z.object({
          name: str(40).min(1, "Escribe el nombre de cada opción"),
          priceCents: z.number().int().min(0).max(100_000_000),
        }),
      )
      .min(1, "Cada grupo necesita al menos una opción")
      .max(LIMITS.optionChoices),
  })
  .transform((g) => ({ ...g, max: Math.min(g.max, g.choices.length) }));

const tagIds = TAGS.map((t) => t.id) as [string, ...string[]];

export const itemSchema = z.object({
  categoryId: z.string().min(1),
  name: str(80).min(1, "Escribe el nombre del producto"),
  description: str(280),
  priceCents: z.number().int().min(0).max(100_000_000),
  variants: z.array(variantSchema).max(LIMITS.variants),
  options: z.array(optionGroupSchema).max(LIMITS.optionGroups).optional(),
  tags: z.array(z.enum(tagIds)).max(TAGS.length),
  imageId: z.string().nullable(),
  available: z.boolean(),
  featured: z.boolean().optional(),
});

const time = z.string().regex(TIME_RE, "Usa horas como 13:00");
const rangeSchema = z
  .object({ open: time, close: time })
  .refine((r) => r.open !== r.close, { message: "La hora de apertura y la de cierre no pueden ser iguales" });
const dayRanges = z
  .array(rangeSchema)
  .max(2, "Máximo dos turnos por día")
  .refine((rs) => rs.length < 2 || !overlap(rs[0], rs[1]), { message: "Los dos turnos de un día se enciman" });

function overlap(a: { open: string; close: string }, b: { open: string; close: string }): boolean {
  const span = (r: { open: string; close: string }) => {
    const o = toMin(r.open);
    let c = toMin(r.close);
    if (c <= o) c += 1440;
    return [o, c] as const;
  };
  const [ao, ac] = span(a);
  const [bo, bc] = span(b);
  return ao < bc && bo < ac;
}

export const scheduleSchema = z
  .object({ sun: dayRanges, mon: dayRanges, tue: dayRanges, wed: dayRanges, thu: dayRanges, fri: dayRanges, sat: dayRanges })
  .nullable();

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");
export const announcementSchema = z
  .object({
    id: z.string().min(1).max(40),
    title: str(60).min(1, "Escribe el título del aviso"),
    body: str(200),
    itemId: z.string().max(60).nullable(),
    imageId: z.string().regex(/^[A-Za-z0-9_-]{8,40}$/).nullable().optional(),
    startDate: ymd.nullable(),
    endDate: ymd.nullable(),
    days: z.array(z.number().int().min(0).max(6)).max(7),
    from: time.nullable(),
    to: time.nullable(),
    enabled: z.boolean(),
  })
  .refine((a) => !a.startDate || !a.endDate || a.startDate <= a.endDate, { message: "La fecha final es antes de la inicial", path: ["endDate"] })
  .refine((a) => !!a.from === !!a.to, { message: "Pon la hora de inicio y la de fin, o ninguna", path: ["to"] })
  .refine((a) => !a.from || a.from !== a.to, { message: "La hora de inicio y la de fin no pueden ser iguales", path: ["to"] })
  .transform((a) => ({ ...a, days: [...new Set(a.days)].sort() }));

export const promotionSchema = z
  .object({
    id: z.string().min(1).max(40),
    title: str(40),
    kind: z.enum(["percent", "2x1", "price"]),
    value: z.number().int().min(0).max(100_000_000),
    itemIds: z.array(z.string().max(60)).max(LIMITS.items),
    categoryIds: z.array(z.string().max(60)).max(LIMITS.categories),
    imageId: z.string().regex(/^[A-Za-z0-9_-]{8,40}$/).nullable().optional(),
    startDate: ymd.nullable(),
    endDate: ymd.nullable(),
    days: z.array(z.number().int().min(0).max(6)).max(7),
    from: time.nullable(),
    to: time.nullable(),
    enabled: z.boolean(),
  })
  .refine((p) => p.itemIds.length + p.categoryIds.length > 0, { message: "Elige al menos un producto o una categoría para la promoción", path: ["itemIds"] })
  .refine((p) => p.kind !== "percent" || (p.value >= 5 && p.value <= 90), { message: "El descuento va de 5 % a 90 %", path: ["value"] })
  .refine((p) => p.kind !== "price" || p.value > 0, { message: "Escribe el precio especial", path: ["value"] })
  .refine((p) => !p.startDate || !p.endDate || p.startDate <= p.endDate, { message: "La fecha final es antes de la inicial", path: ["endDate"] })
  .refine((p) => !!p.from === !!p.to, { message: "Pon la hora de inicio y la de fin, o ninguna", path: ["to"] })
  .refine((p) => !p.from || p.from !== p.to, { message: "La hora de inicio y la de fin no pueden ser iguales", path: ["to"] })
  .transform((p) => ({ ...p, value: p.kind === "2x1" ? 0 : p.value, days: [...new Set(p.days)].sort() }));

export const promotionsSchema = z.array(promotionSchema).max(LIMITS.promotions, `Máximo ${LIMITS.promotions} promociones`);

export const announcementsSchema = z.array(announcementSchema).max(LIMITS.announcements, `Máximo ${LIMITS.announcements} avisos`);

export const categorySchema = z.object({
  name: str(40).min(1, "Escribe el nombre de la categoría"),
  visible: z.boolean(),
});

export const paymentSchema = z.object({
  concept: z.enum(["setup", "monthly", "annual", "cards"]),
  amountCents: z.number().int().min(0).max(100_000_000),
  method: z.enum(["transfer", "stripe_link"]),
  reference: str(80),
  paidAt: z.string().min(8),
});

export type ItemInput = z.infer<typeof itemSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type LinksInput = z.infer<typeof linksSchema>;

export function firstIssue(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Revisa los datos.";
}

export const clubConfigSchema = z.object({
  active: z.boolean(),
  goal: z.number().int().min(5, "Mínimo 5 sellos").max(12, "Máximo 12 sellos"),
  reward: z.string().trim().max(60, "El premio puede tener hasta 60 letras"),
  welcomeStamp: z.boolean(),
}).refine((c) => !c.active || c.reward.length >= 3, { message: "Escribe cuál es el premio", path: ["reward"] });

export const orderingConfigSchema = z.object({
  active: z.boolean(),
  mode: z.enum(["inperson", "tab", "prepay"]),
  approval: z.boolean(),
  askName: z.boolean(),
  paused: z.boolean(),
});
