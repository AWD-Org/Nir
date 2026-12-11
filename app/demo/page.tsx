import type { Metadata } from "next";
import Link from "next/link";
import { DemoPhonePreview } from "@/components/public/demo-view";
import { Logo } from "@/components/ui/logo";
import { DEMOS, demoPublicPage } from "@/lib/demo-pages";
import { SALES_EMAIL } from "@/lib/domain/links";
import { MENU_STYLES, resolveTheme, TEMPLATES } from "@/lib/themes";

export const metadata: Metadata = {
  title: { absolute: "Ejemplos · Nir®" },
  description: "Así se ve la página de un negocio con Nir®: cantina, taquería, cafetería y mariscos.",
  robots: { index: false, follow: true },
};

const FEATURES = ["Carta con fotos", "Promociones", "Avisos", "Horario en vivo", "Wi-Fi", "Reseñas en Google", "Redes sociales", "Tarjeta de la casa"];

/** Índice de ejemplos para enseñar en una visita de venta. */
export default function Demos() {
  const mail = `mailto:${SALES_EMAIL}?subject=${encodeURIComponent("Quiero mi página de Nir®")}`;
  return (
    <main className="min-h-dvh bg-paper px-4 pb-16 pt-8 sm:pt-12">
      <div className="mx-auto max-w-[1180px]">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <a href={mail} className="btn-primary">
            Quiero mi página
          </a>
        </div>
        <h1 className="mt-10 max-w-[16ch] font-display text-[38px] leading-[1.02] sm:text-[60px]">Así se vería tu negocio</h1>
        <p className="mt-4 max-w-[620px] text-[17px] leading-relaxed text-ink-2">
          Cuatro negocios inventados, cada uno con su plantilla y su estilo de carta. Ábrelos y tócalo todo: la carta, las promociones, el Wi-Fi y la tarjeta de la casa funcionan como con un cliente de verdad.
        </p>
        <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-[15px] text-ink">
          {FEATURES.map((f) => (
            <span key={f} className="inline-flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-ok" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
              {f}
            </span>
          ))}
        </p>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {DEMOS.map((d) => {
            const page = demoPublicPage(d.giro)!;
            const theme = resolveTheme(page.theme);
            return (
              <li key={d.giro} className="group relative overflow-hidden rounded-[24px] border border-line bg-surface transition-shadow hover:shadow-xl">
                {/* La miniatura tiene sus propios enlaces: el enlace de la tarjeta va encima, cubriéndola. */}
                <Link href={`/demo/${d.giro}`} className="absolute inset-0 z-10 rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label={`Abrir ${d.name}`} />
                <div>
                  <div className="flex justify-center overflow-hidden pt-8" style={{ background: theme.bg }}>
                    <div className="h-[330px] transition-transform duration-500 group-hover:-translate-y-2">
                      <DemoPhonePreview page={page} width={230} />
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-[14px] text-ink-2">{d.title}</p>
                    <h2 className="text-[21px] font-semibold leading-tight">{d.name}</h2>
                    <p className="mt-1 text-[14px] text-ink-2">
                      Plantilla {TEMPLATES[d.template].name} · Carta {MENU_STYLES.find((m) => m.id === d.style)?.name}
                    </p>
                    <span className="btn-secondary mt-4 w-full justify-center" aria-hidden>
                      Abrir ejemplo
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-10 text-[13px] text-ink-2">Negocios, precios, redes y reseñas de ejemplo: los botones de Google y redes explican qué harían en tu negocio. Fotos de Unsplash.</p>
      </div>
    </main>
  );
}
