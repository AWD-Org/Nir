/** Nombres de negocio parecidos: para avisar a AMOXTLI® antes de activar (posible suplantación). */

const FILLER = new Set(["la", "el", "los", "las", "de", "del", "y", "restaurante", "restaurant", "bar", "cafe", "cafeteria", "cantina", "taqueria", "tacos", "the"]);

/** Sin acentos, sin signos y sin palabras de relleno: "La Penka del Haragán" → "penkaharagan". */
export function nameKey(name: string): string {
  const words = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, " ")
    .split(" ")
    .filter(Boolean);
  const core = words.filter((w) => !FILLER.has(w));
  return (core.length ? core : words).join("");
}

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

export function similarNames(a: string, b: string): boolean {
  const x = nameKey(a);
  const y = nameKey(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (Math.min(x.length, y.length) >= 5 && (x.includes(y) || y.includes(x))) return true;
  return Math.min(x.length, y.length) >= 6 && distance(x, y) <= 2;
}
