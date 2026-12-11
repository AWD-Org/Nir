import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoView } from "@/components/public/demo-view";
import { DEMOS, demoPublicPage } from "@/lib/demo-pages";
import { resolveTheme } from "@/lib/themes";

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
  return (
    <>
      {/* Aviso discreto: es un ejemplo, con enlace para pedir el suyo. */}
      <div className="relative z-10 flex items-center justify-center gap-3 bg-[#121214] px-4 py-2 text-[13px] text-white">
        <span>Negocio de ejemplo hecho con Nir®</span>
        <Link href="/demo" className="whitespace-nowrap font-semibold underline underline-offset-4">
          Otros ejemplos
        </Link>
      </div>
      <DemoView page={page} />
    </>
  );
}
