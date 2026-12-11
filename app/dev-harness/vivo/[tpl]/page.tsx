import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicView } from "@/components/public/public-view";
import { fakeDraft, fakeTenant, harnessOn } from "@/lib/dev/fakes";
import { buildPublicPage } from "@/lib/domain/publish";
import { demoPage } from "@/lib/demo";
import type { TemplateId } from "@/lib/domain/types";

// Igual que /[slug] pero con datos de ejemplo: sirve para medir lo que descarga un cliente real.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Cantina El Ejemplo" },
  description: "Carta, reseñas, redes y Wi-Fi de Cantina El Ejemplo.",
  robots: { index: true, follow: true },
};

export default async function Vivo({ params }: { params: Promise<{ tpl: string }> }) {
  if (!harnessOn()) notFound();
  const { tpl } = await params;
  // noche-extras: con horario, avisos y opciones (datos del arnés).
  if (tpl.endsWith("-extras")) {
    const base = demoPage(tpl.replace("-extras", "") as TemplateId);
    return <PublicView page={buildPublicPage({ ...fakeTenant(), theme: base.theme }, fakeDraft())} />;
  }
  return <PublicView page={demoPage(tpl as TemplateId)} />;
}
