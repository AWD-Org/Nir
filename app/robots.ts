import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/domain/links";

export default function robots(): MetadataRoute.Robots {
  // Solo producción (Vercel, rama main) se indexa. Netlify es el ambiente de pruebas (rama dev) y los
  // deploys de prueba de Vercel tampoco: nadie los indexa.
  const preview = process.env.NETLIFY === "true" || (!!process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production");
  return {
    rules: preview
      ? [{ userAgent: "*", disallow: "/" }]
      : [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/console", "/img/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
