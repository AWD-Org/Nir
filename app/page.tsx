import "@fontsource/big-shoulders-display/800";
import "@fontsource-variable/instrument-sans";
import "@fontsource/young-serif";
import "@fontsource-variable/schibsted-grotesk";
import Link from "next/link";
import { Header } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { Card, Closing, Club, Faq, Panel, Steps, Templates } from "@/components/landing/sections";
import { CLUB } from "@/lib/domain/club";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { MotionProvider } from "@/components/motion/reveal";
import { Wordmark } from "@/components/ui/logo";
import { kitMailUrl, SITE_URL } from "@/lib/domain/links";

const FAQ = [
  { q: "¿Mis clientes tienen que descargar una app?", a: "No. Acercan el celular a la tarjeta o escanean su QR y tu página se abre en el navegador." },
  { q: "¿Funciona con cualquier celular?", a: "El NFC funciona en iPhone XS o posterior y en Android con NFC. Para el resto, cada tarjeta trae un QR de respaldo." },
  { q: "¿Puedo cambiar precios yo mismo?", a: "Sí. Desde tu celular cambias precios, marcas agotados, subes fotos y ajustas tu página. Se actualiza en segundos." },
  { q: "¿Qué pasa si se pierde una tarjeta?", a: "La desactivamos al instante para que deje de funcionar y te hacemos una de reposición." },
  { q: "¿Qué es la tarjeta de la casa?", a: `Una tarjeta de sellos en tu página: tus clientes juntan un sello por visita y se llevan el premio que tú eliges. Tu equipo la sella escaneando su código. Viene en el plan ${CLUB.planName}.` },
  { q: "¿Ustedes filtran las reseñas?", a: "No. El botón de reseña se muestra igual a todos tus comensales, como pide Google." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://amoxtli.tech/#org", name: "AMOXTLI", url: "https://amoxtli.tech", email: "hello@amoxtli.tech" },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "Nir", inLanguage: "es-MX", publisher: { "@id": "https://amoxtli.tech/#org" } },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#app`,
      name: "Nir",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: "Tarjetas NFC por mesa con carta digital, reseñas de Google, redes sociales y Wi-Fi para restaurantes, bares y cafeterías.",
      publisher: { "@id": "https://amoxtli.tech/#org" },
    },
    { "@type": "FAQPage", "@id": `${SITE_URL}/#faq`, mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ],
};

export default function Landing() {
  const kit = kitMailUrl();
  return (
    <MotionProvider>
      <div className="min-h-dvh overflow-x-clip bg-surface pb-3 text-ink sm:pb-4">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <SmoothScroll />
        <Header kitUrl={kit} />
        <main className="mt-2">
          <Hero kitUrl={kit} />
          <Steps />
          {/* Debajo del pliegue: el navegador no las arma (ni pide sus fuentes) hasta acercarse. */}
          <div className="cv-auto">
            <Templates />
          </div>
          <div className="cv-auto">
            <Panel />
          </div>
          <div className="cv-auto">
            <Club planName={CLUB.planName} />
          </div>
          <div className="cv-auto">
            <Card />
          </div>
          <div className="cv-auto">
            <Faq items={FAQ} />
          </div>
          <div className="cv-auto">
            <Closing kitUrl={kit} />
          </div>
        </main>
        <footer className="mx-3 mb-3 mt-5 rounded-[var(--radius-block)] bg-ink px-6 py-12 text-white sm:mx-4 sm:mb-4 sm:mt-6 lg:mt-8 sm:px-10 lg:px-14">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div>
              <Wordmark className="h-9 w-auto" />
              <p className="mt-4 max-w-[32ch] text-[15px] text-white/70">Tarjetas NFC con tu carta, tus reseñas y tu Wi-Fi, para tu mesa o tu mostrador.</p>
            </div>
            <div className="flex flex-col gap-3 text-[14px] text-white/70 md:items-end">
              <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Legal">
                <Link href="/terminos" className="hover:text-white">Términos de servicio</Link>
                <Link href="/privacidad" className="hover:text-white">Aviso de privacidad</Link>
                <a href="mailto:nir@amoxtli.tech" className="hover:text-white">nir@amoxtli.tech</a>
              </nav>
              <p>Nir® es un producto de AMOXTLI®</p>
            </div>
          </div>
        </footer>
      </div>
    </MotionProvider>
  );
}
