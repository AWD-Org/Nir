import "server-only";

/**
 * Robots y vistas previas de enlaces: abren la página sin ser personas. Se reconocen por su
 * user-agent. WhatsApp va anclado al inicio ("WhatsApp/2.x") para no confundir su navegador integrado.
 */
const BOT =
  /googlebot|google-inspectiontool|adsbot|mediapartners|bingbot|bingpreview|applebot|duckduckbot|yandex|baiduspider|petalbot|ahrefs|semrush|mj12bot|dotbot|gptbot|chatgpt-user|oai-searchbot|claudebot|perplexitybot|bytespider|amazonbot|twitterbot|slackbot|telegrambot|discordbot|linkedinbot|pinterestbot|redditbot|skypeuripreview|crawler|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|embedly|headlesschrome|lighthouse|chrome-lighthouse|curl\/|wget\/|python-requests|axios\/|node-fetch|^whatsapp\//i;

export function isBot(ua: string | null | undefined): boolean {
  if (!ua) return true;
  return BOT.test(ua.trim());
}

/**
 * Límite por minuto contra visitas falsas en bucle. La IP solo se usa en memoria y por un minuto:
 * no se guarda. Es por instancia del servidor (suficiente contra abuso simple).
 */
const WINDOW = 60_000;
const hits = new Map<string, { n: number; until: number }>();

export function overLimit(ip: string | null, key: string, max = 120): boolean {
  if (!ip) return false;
  const now = Date.now();
  const k = `${ip}|${key}`;
  const h = hits.get(k);
  if (!h || h.until < now) {
    hits.set(k, { n: 1, until: now + WINDOW });
    if (hits.size > 5000) for (const [kk, v] of hits) if (v.until < now) hits.delete(kk);
    return false;
  }
  h.n += 1;
  return h.n > max;
}

export function clientIp(h: Headers): string | null {
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-nf-client-connection-ip") ?? null;
}
