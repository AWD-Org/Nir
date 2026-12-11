import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { demoImage } from "@/lib/demo-image";
import { DEMOS } from "@/lib/demo-pages";
import { MENU_STYLES, TEMPLATES } from "@/lib/themes";

export const metadata: Metadata = {
  title: { absolute: "Ejemplos · Nir®" },
  description: "Así se ve la página de un negocio con Nir®: cantina, taquería, cafetería y mariscos.",
  robots: { index: false, follow: true },
};

/** Índice de ejemplos para enseñar en una visita de venta. */
export default function Demos() {
  return (
    <main className="min-h-dvh bg-paper px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-[960px]">
        <Logo />
        <h1 className="mt-8 font-display text-[32px] leading-[1.05] sm:text-[44px]">Así se vería tu negocio</h1>
        <p className="mt-2 max-w-[560px] text-[16px] text-ink-2">
          Cuatro negocios de ejemplo, cada uno con otra plantilla y otro estilo de carta. Ábrelos en tu celular como lo haría un comensal.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {DEMOS.map((d) => (
            <li key={d.giro}>
              <Link href={`/demo/${d.giro}`} className="group block overflow-hidden rounded-xl border border-line bg-surface transition-shadow hover:shadow-lg">
                <div className="relative aspect-[16/9] overflow-hidden bg-paper">
                  <img src={demoImage(d.cover, "full")} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                </div>
                <div className="flex items-end justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="text-[13px] text-ink-2">{d.title}</p>
                    <h2 className="truncate text-[20px] font-semibold">{d.name}</h2>
                    <p className="mt-0.5 text-[14px] text-ink-2">
                      Plantilla {TEMPLATES[d.template].name} · Carta {MENU_STYLES.find((m) => m.id === d.style)?.name}
                    </p>
                  </div>
                  <span className="btn-secondary shrink-0">Ver</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-[13px] text-ink-2">Negocios y precios ficticios. Fotos de Unsplash.</p>
      </div>
    </main>
  );
}
