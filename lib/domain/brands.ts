/**
 * Regla de negocio: ningún negocio puede usar como nombre o dirección una marca de AMOXTLI® ni una marca
 * comercial conocida de otra empresa (cadenas de comida, cafeterías, bares, panaderías, bebidas). Evita
 * que un tercero se haga pasar por una marca y que AMOXTLI® reciba reclamos por propiedad intelectual.
 *
 * No es una lista exhaustiva: es el primer filtro. La activación manual de cada cuenta por AMOXTLI®
 * sigue siendo la revisión final. Para agregar una marca, súmala a la lista que corresponda.
 */

/** Marcas propias de AMOXTLI®. */
const OWN = ["amoxtli", "amoxtli tech", "amoxtli web developers", "nir"];

/** Marcas de terceros (México primero). Se escriben sin acentos ni apóstrofos. */
const THIRD_PARTY = [
  // Comida rápida y cadenas
  "mcdonalds", "mc donalds", "burger king", "carls jr", "carls junior", "kfc", "kentucky fried chicken",
  "subway", "dominos pizza", "dominos", "little caesars", "pizza hut", "papa johns", "sbarro", "wendys",
  "jack in the box", "popeyes", "churchs chicken", "wingstop", "wings army", "buffalo wild wings", "hooters",
  "chilis", "applebees", "olive garden", "red lobster", "ihop", "dennys", "vips", "sanborns", "toks",
  "california pizza kitchen", "pf changs", "panda express", "sushi itto", "sushiroll", "benihana",
  "el porton", "la casa de tono", "el farolito", "taco inn", "potzollcalli", "sonora grill", "italiannis",
  "el fogoncito", "garabatos", "el pollo loco", "pollo feliz", "shake shack", "five guys", "dairy queen",
  "baskin robbins", "fridays", "tgi fridays", "hard rock cafe", "senor frogs", "carlos n charlies",
  "beer factory", "cafe de tacuba",
  // Bares
  "mezontle",
  // Cafeterías y panaderías
  "starbucks", "cielito querido", "punta del cielo", "the italian coffee company", "italian coffee",
  "krispy kreme", "dunkin", "dunkin donuts", "tim hortons", "costa coffee", "juan valdez",
  "finca santa veracruz", "panaderia el globo", "pasteleria el globo", "panaderia la esperanza", "bimbo",
  // Helados y postres
  "santa clara", "helados holanda", "nutrisa",
  // Tiendas y bebidas
  "oxxo", "7 eleven", "seven eleven", "coca cola", "pepsi", "heineken", "tecate",
];

/** Minúsculas, sin acentos ni apóstrofos; todo lo que no sea letra o número se vuelve espacio. */
export function normalizeBrand(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’'`´]/g, "")
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const compact = (s: string) => s.replace(/ /g, "");

type Hit = { term: string; own: boolean };

function find(input: string): Hit | null {
  const norm = normalizeBrand(input);
  if (!norm) return null;
  const tokens = norm.split(" ");
  const joined = compact(norm);
  const check = (term: string, own: boolean): Hit | null => {
    const t = normalizeBrand(term);
    const words = t.split(" ");
    // Marcas cortas de una palabra ("nir", "kfc", "toks"): solo como palabra completa, para no bloquear
    // nombres que las contienen por casualidad ("Panir", "Tokio").
    if (words.length === 1 && t.length <= 5) return tokens.includes(t) ? { term, own } : null;
    // El resto también se detecta pegado o con otros separadores ("Mc-Donald's", "burgerking").
    return joined.includes(compact(t)) ? { term, own } : null;
  };
  for (const term of OWN) {
    const hit = check(term, true);
    if (hit) return hit;
  }
  for (const term of THIRD_PARTY) {
    const hit = check(term, false);
    if (hit) return hit;
  }
  return null;
}

/** Mensaje de error si el nombre o la dirección usa una marca protegida; null si está bien. */
export function protectedNameProblem(input: string): string | null {
  const hit = find(input);
  if (!hit) return null;
  return hit.own
    ? "Ese nombre usa una marca de AMOXTLI®. Usa el nombre de tu negocio."
    : "Ese nombre usa la marca de otra empresa. Usa el nombre propio de tu negocio. Si eres dueño de esa marca, escríbenos a nir@amoxtli.tech.";
}
