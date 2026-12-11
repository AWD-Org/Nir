// Precalienta la caché de la CDN de Vercel con todas las fotos publicadas (logo, portada y productos).
// La caché de /img/... es por deploy: sin esto, el primer comensal después de cada deploy espera
// a que cada foto se lea de Firestore (~0.5 s por foto).
// Uso: FIREBASE_SERVICE_ACCOUNT_BASE64=... tsx scripts/warm-images.mts https://amoxtli-nir.vercel.app
import { admin } from "./_admin.mts";

const base = (process.argv[2] ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) {
  console.error("Falta la URL base, por ejemplo https://amoxtli-nir.vercel.app");
  process.exit(1);
}

const { db } = admin();
const pages = await db.collectionGroup("public").get();
const ids = new Set<string>();
for (const doc of pages.docs) {
  if (doc.id !== "page") continue;
  const p = doc.data() as { logoImageId?: string | null; coverImageId?: string | null; menu?: { categories?: { items?: { imageId?: string | null }[] }[] } };
  if (p.logoImageId) ids.add(p.logoImageId);
  if (p.coverImageId) ids.add(p.coverImageId);
  for (const c of p.menu?.categories ?? []) for (const i of c.items ?? []) if (i.imageId) ids.add(i.imageId);
}

const urls = [...ids].flatMap((id) => [`${base}/img/${id}/thumb`, `${base}/img/${id}/full`]);
let ok = 0;
let failed = 0;
const queue = [...urls];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let u = queue.shift(); u; u = queue.shift()) {
      try {
        const r = await fetch(u);
        await r.arrayBuffer();
        if (r.ok) ok++;
        else failed++;
      } catch {
        failed++;
      }
    }
  }),
);
console.log(`${pages.size} páginas, ${ids.size} fotos: ${ok} respuestas listas, ${failed} con error.`);
