import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/domain/links";

export default function robots(): MetadataRoute.Robots {
  // Deploys de prueba (rama dev y ramas de PR en Vercel): nadie los indexa.
  const preview = process.env.VERCEL_ENV === "preview" || process.env.VERCEL_ENV === "development";
  return {
    rules: preview
      ? [{ userAgent: "*", disallow: "/" }]
      : [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/console", "/img/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
