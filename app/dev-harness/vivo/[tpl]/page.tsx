import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicView } from "@/components/public/public-view";
import { fakeDraft, fakeTenant, harnessOn } from "@/lib/dev/fakes";
import { buildPublicPage } from "@/lib/domain/publish";
import { demoPage } from "@/lib/demo";
import type { MenuStyle, TemplateId } from "@/lib/domain/types";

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
  // noche-extras-tarjetas: además, con un estilo de carta.
  if (tpl.includes("-extras")) {
    const [name, , style] = tpl.split("-");
    const base = demoPage(name as TemplateId);
    const theme = style ? { ...base.theme, menuStyle: style as MenuStyle } : base.theme;
    return <PublicView page={buildPublicPage({ ...fakeTenant(), theme }, fakeDraft())} />;
  }
  return <PublicView page={demoPage(tpl as TemplateId)} />;
}
