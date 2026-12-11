/** Fotos de las páginas de ejemplo: id de Unsplash con prefijo "u:", servidas desde su CDN. */
export function demoImage(id: string, size: "thumb" | "full"): string {
  const w = size === "thumb" ? 480 : 1200;
  return `https://images.unsplash.com/photo-${id.slice(2)}?w=${w}&q=72&auto=format&fit=crop`;
}
