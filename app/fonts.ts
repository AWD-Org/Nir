import localFont from "next/font/local";

/**
 * Fuentes de la marca con next/font: se sirven desde el sitio y traen una fuente de respaldo con las
 * mismas medidas (size-adjust), así el texto no brinca cuando llega la fuente. Sin precarga: 90 kB de
 * Archivo competirían con el primer pintado en redes lentas; el respaldo ya ocupa lo mismo.
 */
// Archivo recortada a lo que usa Nir (pesos 400 a 900, ancho 100 a 125 %, latín y español):
// 51 kB en lugar de 90 kB. Se regenera con scripts/subset-fonts.py.
export const archivo = localFont({
  src: "./fonts-src/archivo-nir.woff2",
  weight: "400 900",
  declarations: [{ prop: "font-stretch", value: "100% 125%" }],
  variable: "--font-archivo",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
});

export const plexMono = localFont({
  src: [
    { path: "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2", weight: "500" },
  ],
  variable: "--font-plex",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});
