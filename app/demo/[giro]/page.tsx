import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { DemoView } from "@/components/public/demo-view";
import { DEMOS, demoPublicPage } from "@/lib/demo-pages";
import { SALES_EMAIL } from "@/lib/domain/links";
import { MENU_STYLES, resolveTheme, TEMPLATES } from "@/lib/themes";

// Páginas de ejemplo para vender: estáticas, sin base de datos.
export const dynamicParams = false;
export function generateStaticParams() {
  return DEMOS.map((d) => ({ giro: d.giro }));
}

type Props = { params: Promise<{ giro: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { giro } = await params;
  const d = DEMOS.find((x) => x.giro === giro);
  return {
    title: { absolute: d ? `${d.name} · Ejemplo de Nir®` : "Ejemplo de Nir®" },
    description: "Negocio ficticio para mostrar cómo se ve una página de Nir®.",
    // Negocios inventados: no deben aparecer en buscadores como si existieran.
    robots: { index: false, follow: true },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { giro } = await params;
  const page = demoPublicPage(giro);
  return { themeColor: page ? resolveTheme(page.theme).bg : "#121214" };
}

export default async function DemoPage({ params }: Props) {
  const { giro } = await params;
  const page = demoPublicPage(giro);
  if (!page) notFound();
  const d = DEMOS.find((x) => x.giro === giro)!;
  const info = {
    giro: d.giro,
    name: d.name,
    title: d.title,
    tagline: d.tagline,
    cover: d.cover,
    templateName: TEMPLATES[d.template].name,
    styleName: MENU_STYLES.find((m) => m.id === d.style)?.name ?? "",
    highlights: d.highlights,
    mailto: `mailto:${SALES_EMAIL}?subject=${encodeURIComponent("Quiero mi página de Nir®")}&body=${encodeURIComponent(`Vi el ejemplo de ${d.title.toLowerCase()} y quiero algo así para mi negocio.`)}`,
  };
  return <DemoView page={page} info={info} />;
}
