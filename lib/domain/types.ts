// Tipos del dominio de Nir. Las fechas se manejan como ISO 8601 (string) fuera de
// Firestore; lib/server/db.ts convierte Timestamps <-> ISO al leer y escribir.

export type Role = "owner" | "superadmin";
/** Papel dentro de un negocio: el dueño (lo creó) o un gerente invitado. */
export type TenantRole = "owner" | "manager";
export type TenantStatus = "preview" | "active" | "due" | "grace" | "suspended" | "cancelled";
export type ButtonKey = "menu" | "reviews" | "social" | "wifi";
export type SocialKey = "instagram" | "facebook" | "tiktok" | "whatsapp";
export type TemplateId = "noche" | "mercado" | "claro";
/** Cómo se acomodan los productos en la carta (independiente de la plantilla de colores). */
export type MenuStyle = "lista" | "clasica" | "cuadricula" | "tarjetas";
export type CardStatus = "produced" | "delivered" | "disabled";
export type PaymentConcept = "setup" | "monthly" | "annual" | "cards";
export type PaymentMethod = "transfer" | "stripe_link";
export type Source = "nfc" | "qr" | "link";

export interface UserDoc {
  email: string;
  displayName: string;
  providers: string[];
  role: Role;
  tenantId: string | null;
  termsVersion?: string;
  termsAcceptedAt?: string;
  createdAt: string;
  lastLoginAt: string;
}

/** Un turno del día en hora local del negocio ("13:00" a "23:00"). Si cierra después de
 *  medianoche, close es menor que open ("18:00" a "02:00"). */
export interface TimeRange {
  open: string;
  close: string;
}

export type DayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

/** Horario por día, hasta dos turnos. Un día sin turnos está cerrado.
 *  (Firestore no guarda arreglos dentro de arreglos, por eso es un objeto por día.) */
export type WeekSchedule = Record<DayKey, TimeRange[]>;

/** Aviso en la página del negocio, con fechas, días y horas opcionales. */
export interface Announcement {
  id: string;
  title: string;
  body: string;
  /** Producto de la carta al que lleva el aviso. */
  itemId: string | null;
  /** Foto propia del aviso (si no hay, se usa la del producto). */
  imageId?: string | null;
  /** YYYY-MM-DD, inclusivas, en hora del negocio. */
  startDate: string | null;
  endDate: string | null;
  /** 0 = domingo … 6 = sábado. Vacío = todos los días. */
  days: number[];
  /** HH:MM; ambas o ninguna. */
  from: string | null;
  to: string | null;
  enabled: boolean;
}

export type PromoKind = "percent" | "2x1" | "price";

/** Promoción de la carta: % de descuento, 2×1 o precio especial, con fechas, días y horas opcionales. */
export interface Promotion {
  id: string;
  /** Nombre opcional: "Happy hour". */
  title: string;
  kind: PromoKind;
  /** percent: 5–90. price: centavos. 2x1: 0. */
  value: number;
  itemIds: string[];
  /** Categorías completas (incluye productos que se agreguen después). */
  categoryIds: string[];
  /** Foto de la promoción: se usa en la carta para los productos que no tienen foto propia. */
  imageId?: string | null;
  startDate: string | null;
  endDate: string | null;
  days: number[];
  from: string | null;
  to: string | null;
  enabled: boolean;
}

export interface TenantProfile {
  phone: string;
  address: string;
  hours: string;
  /** Horario estructurado; si existe, la página calcula "Abierto ahora". */
  schedule?: WeekSchedule | null;
  logoImageId: string | null;
  coverImageId: string | null;
  /** Ancho / alto del logo publicado (los anteriores al ajustador son cuadrados). */
  logoAspect?: number | null;
}

export interface TenantLinks {
  googleReviewUrl: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  whatsapp: string;
}

export interface TenantWifi {
  enabled: boolean;
  ssid: string;
  password: string;
}

export interface ButtonConfig {
  key: ButtonKey;
  enabled: boolean;
}

export interface TenantTheme {
  templateId: TemplateId;
  primaryColor: string;
  accentColor: string;
  /** Opcional: las cuentas creadas antes de los estilos usan "lista". */
  menuStyle?: MenuStyle;
}

export interface TableConfig {
  number: number;
  label: string;
}

export interface TenantBilling {
  cycle: "monthly" | "annual";
  setupPaidAt: string | null;
  cardsDeliveredAt: string | null;
  nextPaymentAt: string | null;
  paidUntil: string | null;
  includedCards: number;
  /** Meses pagados antes de entregar tarjetas; se aplican al registrar la entrega. */
  prepaidMonths: number;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  ownerUid: string;
  status: TenantStatus;
  profile: TenantProfile;
  links: TenantLinks;
  wifi: TenantWifi;
  buttons: ButtonConfig[];
  theme: TenantTheme;
  /** Avisos programados (hasta 3). */
  announcements?: Announcement[];
  /** Promociones de la carta. */
  promotions?: Promotion[];
  /** Funciones de planes mayores; solo AMOXTLI® las enciende desde la consola. */
  features?: TenantFeatures;
  /** Clientes frecuentes (tarjeta de sellos): lo configura el dueño si la función está encendida. */
  club?: ClubConfig;
  /** Pedidos desde la mesa: lo configura el dueño si la función está encendida. */
  ordering?: OrderingConfig;
  tables: TableConfig[];
  billing: TenantBilling;
  activatedAt: string | null;
  activatedBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Variant {
  name: string;
  priceCents: number;
}

/** Una opción de un grupo (salsa, término, extra). priceCents es lo que suma al precio; 0 = sin costo. */
export interface OptionChoice {
  name: string;
  priceCents: number;
}

/** Grupo de opciones del producto: "Elige tu salsa" (obligatorio, 1) o "Extras" (opcional, hasta N). */
export interface OptionGroup {
  name: string;
  /** 0 = opcional; 1 = hay que elegir al menos una. */
  min: number;
  /** Cuántas se pueden elegir como máximo. */
  max: number;
  choices: OptionChoice[];
}

export interface MenuCategory {
  name: string;
  order: number;
  visible: boolean;
}

export interface MenuItem {
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  variants: Variant[];
  /** Extras y grupos de opciones (opcional en cartas anteriores). */
  options?: OptionGroup[];
  tags: string[];
  imageId: string | null;
  available: boolean;
  /** Favorito de la casa (opcional en cartas anteriores). */
  featured?: boolean;
  order: number;
}

export interface MenuDraft {
  categories: Record<string, MenuCategory>;
  items: Record<string, MenuItem>;
  itemCount: number;
  updatedAt: string;
  updatedBy: string;
}

export interface PublicItem {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  variants: Variant[];
  options?: OptionGroup[];
  tags: string[];
  imageId: string | null;
  available: boolean;
  featured?: boolean;
}

export interface PublicCategory {
  id: string;
  name: string;
  items: PublicItem[];
}

export interface PublicPage {
  tenantId: string;
  slug: string;
  status: TenantStatus;
  name: string;
  logoImageId: string | null;
  logoAspect?: number | null;
  coverImageId: string | null;
  theme: TenantTheme;
  buttons: ButtonKey[];
  reviews: { url: string } | null;
  social: Partial<Record<SocialKey, string>>;
  wifi: { ssid: string; password: string } | null;
  profile: { phone: string; address: string; hours: string; schedule?: WeekSchedule | null };
  /** Avisos activos o por venir; cuáles se ven en este momento se decide en el navegador. */
  announcements?: Announcement[];
  /** Promociones vigentes o por venir; cuáles aplican ahora se decide en el navegador. */
  promotions?: Promotion[];
  menu: { categories: PublicCategory[] };
  /** Tarjeta de la casa: solo si la función está encendida y el dueño la activó. */
  club?: PublicClub | null;
  /** Pedidos: solo si la función está encendida y el dueño los activó. */
  ordering?: PublicOrdering | null;
  publishedAt: string;
}

export interface Card {
  id: string;
  tenantId: string;
  slug: string;
  table: number;
  suffix: string;
  url: string;
  status: CardStatus;
  producedAt: string;
  deliveredAt: string | null;
  disabledAt: string | null;
  replacedBy: string | null;
  writtenAt?: string | null;
}

export interface Payment {
  id: string;
  tenantId: string;
  concept: PaymentConcept;
  amountCents: number;
  currency: "MXN";
  method: PaymentMethod;
  reference: string;
  paidAt: string;
  coversFrom: string | null;
  coversUntil: string | null;
  recordedBy: string;
  createdAt: string;
}

export interface DayStats {
  tenantId: string;
  date: string; // AAAAMMDD
  visits: number;
  /** Personas aproximadas: primera visita del día de cada celular (marca anónima en el celular). */
  people?: number;
  byHour: Record<string, number>;
  byTable: Record<string, number>;
  bySource: Partial<Record<Source, number>>;
  clicks: Partial<Record<ButtonKey, number>>;
  social: Partial<Record<SocialKey, number>>;
  /** Avisos y promociones por id: v = vistas, t = toques. */
  ann?: Record<string, { v?: number; t?: number }>;
  promo?: Record<string, { v?: number; t?: number }>;
  /** Tarjeta de la casa. */
  club?: { joins?: number; stamps?: number; rewards?: number; redeems?: number };
}

export interface AuditEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: Role;
  tenantId: string | null;
  action: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  at: string;
}

// ── Clientes frecuentes (plan "Nir De la Casa") ─────────────────────────────

export interface TenantFeatures {
  /** Tarjeta de la casa: sellos por visita y premio. */
  club?: boolean;
  /** Pedir (y pagar) desde la mesa. */
  orders?: boolean;
}

export interface ClubConfig {
  /** El dueño la enciende o la apaga (la función debe estar habilitada por AMOXTLI®). */
  active: boolean;
  /** Sellos para el premio (5–12). */
  goal: number;
  /** Premio en palabras: "Un mezcal de la casa". */
  reward: string;
  /** Al unirse, el comensal ya trae el primer sello. */
  welcomeStamp: boolean;
}

export interface PublicClub {
  goal: number;
  reward: string;
  welcomeStamp: boolean;
}

/** clubMembers/{tenantId}_{uid}: la tarjeta de un comensal en un negocio. */
export interface ClubMember {
  id: string;
  tenantId: string;
  uid: string;
  /** Nombre y la inicial del apellido: lo único que ve el negocio. */
  name: string;
  /** Código aleatorio de la tarjeta (va firmado en el QR; no es el uid). */
  code: string;
  stamps: number;
  visits: number;
  rewards: number;
  redeemed: number;
  joinedAt: string;
  lastStampAt: string | null;
  pinFails?: number;
  pinLockedUntil?: string | null;
}

/** clubCoupons/{id}: premio ganado (o cupón) de un comensal, de un solo uso. */
export interface ClubCoupon {
  id: string;
  tenantId: string;
  uid: string;
  kind: "reward";
  title: string;
  createdAt: string;
  redeemedAt: string | null;
}

// ── Pedidos (plan "Nir Sobremesa") ──────────────────────────────────────────

/**
 * inperson: se pide desde el celular y se paga como siempre.
 * tab: cuenta abierta por mesa; se piden varias rondas y se pide la cuenta al final.
 * prepay: se paga al pedir (mostrador); requiere pagos en línea.
 */
export type OrderMode = "inperson" | "tab" | "prepay";

export interface OrderingConfig {
  active: boolean;
  mode: OrderMode;
  /** El equipo aprueba cada pedido antes de que pase a cocina. */
  approval: boolean;
  /** Sin mesa (mostrador o para llevar), se pide un nombre para llamar al cliente. */
  askName: boolean;
  /** Pausa temporal (cocina saturada): la carta se ve, pero no se puede pedir. */
  paused: boolean;
}

export interface PublicOrdering {
  mode: OrderMode;
  askName: boolean;
  paused: boolean;
}

export interface OrderLine {
  itemId: string;
  name: string;
  variant: string | null;
  options: string[];
  qty: number;
  /** Precio por pieza ya con variante, extras y descuento. */
  unitCents: number;
  /** Total de la línea (con 2×1 si aplica). */
  lineCents: number;
  note: string;
  promo: string | null;
}

export type OrderStatus = "pending" | "new" | "preparing" | "ready" | "delivered" | "rejected" | "cancelled";

export interface Order {
  id: string;
  tenantId: string;
  /** Número del día (#1, #2…), para llamar y para la cocina. */
  number: number;
  day: string;
  table: number | null;
  /** Nombre para llamar (mostrador) o vacío. */
  label: string;
  lines: OrderLine[];
  totalCents: number;
  status: OrderStatus;
  mode: OrderMode;
  tabId: string | null;
  paid: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Tab {
  id: string;
  tenantId: string;
  table: number;
  status: "open" | "bill" | "closed";
  totalCents: number;
  orders: number;
  openedAt: string;
  closedAt: string | null;
}
