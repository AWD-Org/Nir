/** Imágenes de las páginas de ejemplo.
 *  - "u:<id>": foto de Unsplash servida desde su CDN.
 *  - "svg:<giro>": logo tipográfico ficticio dibujado aquí (no hay archivo). */
const LOGOS: Record<string, { text: string; bg: string; fg: string; font: string; size: number; ring?: string }> = {
  cantina: { text: "LT", bg: "#141414", fg: "#E8B931", font: "Georgia, serif", size: 92, ring: "#E8B931" },
  taqueria: { text: "ET", bg: "#7A2E1D", fg: "#F6EBDD", font: "Georgia, serif", size: 96 },
  cafeteria: { text: "A", bg: "#1F3D33", fg: "#F7F3EC", font: "Georgia, serif", size: 120 },
  mariscos: { text: "LO", bg: "#0F4C5C", fg: "#FFFFFF", font: "Helvetica, Arial, sans-serif", size: 88 },
};

function logoSvg(giro: string): string {
  const l = LOGOS[giro] ?? { text: giro.slice(0, 1).toUpperCase(), bg: "#222", fg: "#fff", font: "sans-serif", size: 110 };
  const ring = l.ring ? `<rect x="14" y="14" width="212" height="212" fill="none" stroke="${l.ring}" stroke-width="4"/>` : "";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">` +
    `<rect width="240" height="240" fill="${l.bg}"/>${ring}` +
    `<text x="120" y="122" text-anchor="middle" dominant-baseline="central" font-family="${l.font}" font-weight="700" font-size="${l.size}" letter-spacing="2" fill="${l.fg}">${l.text}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function demoImage(id: string, size: "thumb" | "full"): string {
  if (id.startsWith("svg:")) return logoSvg(id.slice(4));
  const w = size === "thumb" ? 480 : 1200;
  return `https://images.unsplash.com/photo-${id.slice(2)}?w=${w}&q=72&auto=format&fit=crop`;
}
