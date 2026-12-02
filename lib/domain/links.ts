// Provisional: mientras nir.amoxtli.tech no apunte a Netlify, los enlaces y QR usan la dirección de Netlify,
// que sí abre. Cuando el dominio funcione, se define NEXT_PUBLIC_PUBLIC_URL=https://nir.amoxtli.tech en Netlify.
export const SITE_URL = (process.env.NEXT_PUBLIC_PUBLIC_URL || "https://amoxtli-nir.netlify.app").replace(/\/$/, "");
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
