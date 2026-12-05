import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/domain/links";

export default function robots(): MetadataRoute.Robots {
  // Solo producción (rama main) se indexa. El ambiente de pruebas (rama dev, Preview en Vercel) no.
  const preview = !!process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production";
  return {
    rules: preview
      ? [{ userAgent: "*", disallow: "/" }]
      : [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/console", "/img/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
