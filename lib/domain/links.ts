// Dirección pública para enlaces, QR y tarjetas. Se fija con NEXT_PUBLIC_PUBLIC_URL (el dominio definitivo,
// antes de grabar la primera tarjeta). Mientras no exista, next.config pone en NEXT_PUBLIC_SITE_FALLBACK la
// dirección de producción del hosting (Vercel o Netlify) y, en local, localhost.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_FALLBACK || "http://localhost:3000"
).replace(/\/$/, "");
export const SALES_EMAIL = "nir@amoxtli.tech";

/** "Pedir mi kit" → correo a ventas con asunto y mensaje prellenados (RF01, RF21). */
export function kitMailUrl(business?: string) {
  const subject = business ? `Kit de tarjetas Nir® para ${business}` : "Quiero el kit de tarjetas Nir®";
  const body = [
    "Hola, equipo de Nir®:",
    "",
    business ? `Quiero el kit de tarjetas para ${business}.` : "Quiero el kit de tarjetas para mi negocio.",
    "",
    "Nombre del negocio: " + (business ?? ""),
    "Ciudad y colonia: ",
    "Número de mesas: ",
    "Teléfono de contacto: ",
    "",
    "Gracias.",
  ].join("\n");
  return `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const publicUrl = (slug: string) => `${SITE_URL}/${slug}`;
