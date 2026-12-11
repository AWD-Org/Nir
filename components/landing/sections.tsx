"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Bars, Drift, Ficha, Magnetic, Tilt, Waves } from "@/components/brand/shapes";
import { PublicView } from "@/components/public/public-view";
import { Phone } from "@/components/ui/phone";
import { demoPage } from "@/lib/demo";
import { TEMPLATE_LIST } from "@/lib/themes";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Aparece al entrar en pantalla, con un retraso para escalonar. */
function In({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.85, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Cómo funciona: tres bloques, una figura cada uno ---------- */

const STEPS = [
  {
    title: "Acercan el celular",
    body: "La tarjeta en la mesa o en el mostrador abre tu página. Sin app y sin buscar el QR con la cámara.",
    bg: "bg-brand",
    fg: "text-maiz",
    figure: <Waves className="absolute -right-16 -top-20 h-72 w-72 text-maiz" rings={5} dot="var(--color-maiz)" />,
  },
  {
    title: "Ven todo en un toque",
    body: "Tu carta, el botón para dejarte una reseña en Google, la clave del Wi-Fi y tus redes en una sola página.",
    bg: "bg-petroleo",
    fg: "text-agua",
    figure: (
      <Drift className="absolute -right-6 top-6 w-44" range={18} rotate={[-9, -2]}>
        <Ficha color="var(--color-agua)" cut="var(--color-petroleo)" dot="var(--color-agua)" />
      </Drift>
    ),
  },
  {
    title: "Tú lo cambias al momento",
    body: "Un precio, un agotado o un platillo nuevo desde tu celular, entre servicio y servicio. Se ve en segundos.",
    bg: "bg-jitomate",
    fg: "text-ink",
    figure: <Bars className="absolute right-6 top-6 h-28 w-auto text-ink" />,
  },
];

export function Steps() {
  return (
    <section id="como-funciona" className="mx-3 mt-5 grid scroll-mt-24 gap-5 sm:mx-4 sm:mt-6 sm:gap-6 lg:mt-8 lg:grid-cols-3" aria-label="Cómo funciona">
      {STEPS.map((s, i) => (
        <In key={s.title} delay={i * 0.1}>
          <article className={`group relative flex h-full min-h-[340px] flex-col justify-end overflow-hidden rounded-[var(--radius-block)] p-7 sm:p-9 ${s.bg} ${s.fg}`}>
            {/* La figura se acerca un poco al pasar el mouse */}
            <div className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-2 group-hover:translate-y-2">{s.figure}</div>
            <h2 className="relative font-display text-[30px] leading-[1.02]">{s.title}</h2>
            <p className="relative mt-3 max-w-[30ch] text-[16px] leading-relaxed">{s.body}</p>
          </article>
        </In>
      ))}
    </section>
  );
}

/* ---------- Plantillas: tres teléfonos con negocios de ejemplo ---------- */

export function Templates() {
  return (
    <section id="plantillas" className="relative mx-3 mt-5 scroll-mt-24 overflow-hidden rounded-[var(--radius-block)] bg-maiz text-ink sm:mx-4 sm:mt-6 lg:mt-8" aria-labelledby="tpl-title">
      <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:px-14 lg:py-28">
        <In>
          <h2 id="tpl-title" className="font-display text-[clamp(36px,4.6vw,60px)] leading-[0.98]">Tu página, con tus colores.</h2>
          <p className="mt-5 max-w-[36ch] text-[17px] leading-relaxed">
            Elige una de tres plantillas y ponle tu logo, tu portada y tus colores. Nir® se queda en segundo plano: lo que tus clientes ven es tu negocio.
          </p>
          <p className="mt-4 max-w-[36ch] text-[15px] leading-relaxed opacity-80">Si una combinación de colores no se lee bien, te lo decimos antes de guardarla.</p>
        </In>
        <div tabIndex={0} role="region" aria-label="Plantillas" className="-mx-6 flex snap-x snap-mandatory gap-6 overflow-x-auto focus-visible:outline-offset-[-4px] px-6 pb-4 [scrollbar-width:none] sm:-mx-10 sm:px-10 lg:mx-0 lg:justify-end lg:overflow-visible lg:px-0">
          {TEMPLATE_LIST.map((t, i) => (
            <In key={t.id} delay={i * 0.12} className="shrink-0 snap-center">
              <motion.figure whileHover={{ y: -14, rotate: i === 1 ? 0 : i === 0 ? -1.5 : 1.5 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="m-0">
                <Phone interactive={false} width={220}>
                  <PublicView page={demoPage(t.id)} mode="preview" />
                </Phone>
                <figcaption className="mt-4 text-center text-[15px] font-semibold">{t.name}</figcaption>
              </motion.figure>
            </In>
          ))}
        </div>
        <In className="lg:col-start-1">
          <a href="/demo" className="btn min-h-12 rounded-full bg-ink px-7 text-[16px] text-white hover:bg-brand">
            Ver cuatro negocios de ejemplo
          </a>
        </In>
      </div>
    </section>
  );
}

/* ---------- El panel: filas que cambian solas para mostrar el control ---------- */

function PanelDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!inView || reduce) return;
    const id = setInterval(() => setTick((t) => t + 1), 2400);
    return () => clearInterval(id);
  }, [inView, reduce]);
  const price = tick % 2 ? 89 : 85;
  const tinga = tick % 3 !== 2;

  const rows = [
    { name: "Guacamole con totopos", price: 95, on: true, star: true },
    { name: "Chicharrón de queso", price, on: true, changed: tick > 0 },
    { name: "Tostadas de tinga", price: 110, on: tinga },
  ];
  return (
    <div ref={ref} aria-hidden className="rounded-[20px] bg-surface p-4 text-ink shadow-[0_30px_60px_-24px_rgba(0,0,0,0.5)] sm:p-5">
      <div className="flex items-center justify-between px-1 pb-3">
        <p className="font-display text-[20px] leading-none">Botanas</p>
        <span className="text-[13px] text-ink-2">3 productos</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-[minmax(0,1fr)_88px_44px] items-center gap-3 px-1 py-3">
            <span className={`text-[15px] transition-colors ${r.on ? "" : "text-ink-3 line-through"}`}>
              {r.name}
              {r.star && <span className="ml-1.5 text-jitomate">★</span>}
              <span className="block text-[12px] text-ink-2 no-underline">{r.on ? "Disponible" : "Agotado"}</span>
            </span>
            <span className={`num relative flex h-10 items-center justify-end overflow-hidden rounded-[10px] border px-3 text-[15px] transition-colors duration-500 ${r.changed ? "border-maiz bg-maiz" : "border-line-2"}`}>
              <span className="mr-auto text-ink-2">$</span>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={r.price} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                  {r.price}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className={`relative h-7 w-11 rounded-full transition-colors duration-300 ${r.on ? "bg-brand" : "bg-line"}`}>
              <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow ${r.on ? "right-1" : "left-1"}`} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Panel() {
  return (
    <section className="relative mx-3 mt-5 overflow-hidden rounded-[var(--radius-block)] bg-brand text-white sm:mx-4 sm:mt-6 lg:mt-8" aria-labelledby="panel-title">
      <Waves className="absolute -bottom-56 -left-40 h-[560px] w-[560px] text-maiz" rings={6} dot={null} follow={false} />
      <div className="relative mx-auto grid max-w-[1320px] items-center gap-10 px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-2 lg:px-14 lg:py-28">
        <In>
          <h2 id="panel-title" className="font-display text-[clamp(36px,4.6vw,60px)] leading-[0.98]">Cambias un precio. Se ve en la mesa.</h2>
          <p className="mt-5 max-w-[36ch] text-[17px] leading-relaxed text-white/85">
            Desde tu celular cambias precios, marcas lo que se acabó, subes fotos y ajustas tu horario. Sin llamar a nadie ni reimprimir menús.
          </p>
          <ul className="mt-6 space-y-2 text-[16px] text-white/90">
            <li className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-maiz" />Cargas tu carta completa desde un archivo.</li>
            <li className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-maiz" />Ves cuántas personas te visitan por día, hora y mesa.</li>
            <li className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-maiz" />Publicas avisos y promociones, y ves cuánta gente los toca.</li>
          </ul>
        </In>
        <In delay={0.15}>
          <PanelDemo />
        </In>
      </div>
    </section>
  );
}

/* ---------- Tarjeta de la casa: los sellos se llenan solos al verla ---------- */

function ClubDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  const reduce = useReducedMotion();
  const GOAL = 8;
  // Empieza igual en el servidor y en el navegador; con movimiento reducido se queda fijo a medio camino.
  const [n, setN] = useState(1);
  useEffect(() => {
    if (reduce) return setN(5);
    if (!inView) return;
    // Un sello cada segundo; al completar, un respiro con el premio y vuelve a empezar.
    const id = setInterval(() => setN((x) => (x >= GOAL + 2 ? 1 : x + 1)), 1000);
    return () => clearInterval(id);
  }, [inView, reduce]);
  const done = n >= GOAL;
  return (
    <div ref={ref} aria-hidden className="w-full max-w-[400px] rounded-[24px] bg-surface p-5 text-ink shadow-[0_40px_70px_-30px_rgba(0,0,0,0.55)] sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-[14px] text-ink-2">Café Aurora</p>
        <AnimatePresence>
          {done && (
            <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="rounded-full bg-jitomate px-3 py-1 text-[13px] font-semibold text-ink">
              Premio listo
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-1 font-display text-[26px] leading-none">Tu tarjeta</p>
      <div className="mt-5 grid grid-cols-4 gap-2.5">
        {Array.from({ length: GOAL }, (_, i) => {
          const on = i < Math.min(n, GOAL);
          return (
            <span key={i} className={`flex aspect-square items-center justify-center rounded-full border-2 ${on ? "border-jitomate" : "border-dashed border-line-2"}`}>
              <AnimatePresence>
                {on && (
                  <motion.span
                    initial={{ scale: 2, rotate: -14, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="flex h-[80%] w-[80%] items-center justify-center rounded-full bg-jitomate text-ink"
                  >
                    <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          );
        })}
      </div>
      <p className="mt-4 text-[15px] text-ink-2">{done ? "Ganaste: un café de tu elección" : `${n} de ${GOAL} · te faltan ${GOAL - n} para un café`}</p>
    </div>
  );
}

export function Club({ planName }: { planName: string }) {
  return (
    <section id="tarjeta-de-la-casa" className="relative mx-3 mt-5 scroll-mt-24 overflow-hidden rounded-[var(--radius-block)] bg-ink text-white sm:mx-4 sm:mt-6 lg:mt-8" aria-labelledby="club-title">
      <Waves className="absolute -right-48 -top-48 h-[620px] w-[620px] text-jitomate" rings={7} dot={null} follow={false} />
      <div className="relative mx-auto grid max-w-[1320px] items-center gap-12 px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-2 lg:px-14 lg:py-28">
        <In>
          <h2 id="club-title" className="font-display text-[clamp(36px,4.6vw,60px)] leading-[0.98]">Que vuelvan por su sello.</h2>
          <p className="mt-5 max-w-[38ch] text-[17px] leading-relaxed text-white/80">
            Con la tarjeta de la casa, tus clientes juntan un sello en cada visita y se llevan el premio que tú eliges. Sin apps ni tarjetas de cartón que se pierden: vive en tu página.
          </p>
          <ul className="mt-6 space-y-2 text-[16px] text-white/90">
            <li className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-jitomate" />Tu equipo escanea el código del cliente con cualquier celular del negocio.</li>
            <li className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-jitomate" />Un sello por visita y códigos que vencen en segundos: nadie se sella desde su casa.</li>
            <li className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-jitomate" />Ves cuántos clientes regresan y cuántos premios se canjean.</li>
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href="/demo/cafeteria" className="btn min-h-12 rounded-full bg-jitomate px-7 text-[16px] text-ink hover:bg-white">
              Pruébala en un ejemplo
            </a>
            <p className="text-[14px] text-white/60">Incluida en el plan {planName}.</p>
          </div>
        </In>
        <In delay={0.15} className="flex justify-center lg:justify-end">
          <ClubDemo />
        </In>
      </div>
    </section>
  );
}

/* ---------- La tarjeta ---------- */

export function Card() {
  return (
    <section className="mx-3 mt-5 grid gap-5 sm:mx-4 sm:mt-6 sm:gap-6 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-labelledby="card-title">
      <In className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-[var(--radius-block)] bg-paper p-8">
        <Waves className="absolute inset-0 m-auto h-[520px] w-[520px] text-brand" rings={6} dot={null} />
        <Tilt max={6} className="relative w-[min(340px,80%)]">
          <Ficha className="shadow-[0_40px_70px_-30px_rgba(20,18,16,0.6)]" cut="var(--color-paper)" />
        </Tilt>
      </In>
      <In delay={0.1} className="flex flex-col justify-center rounded-[var(--radius-block)] border border-line bg-surface p-7 sm:p-10">
        <h2 id="card-title" className="font-display text-[clamp(32px,3.6vw,48px)] leading-[1]">Una tarjeta por mesa. Nada que explicar.</h2>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-2">
          La grabamos una sola vez con la dirección de tu negocio y la bloqueamos para que nadie la cambie. Lleva tu número de mesa y un QR por si el celular no tiene NFC.
        </p>
      </In>
    </section>
  );
}

/* ---------- Preguntas frecuentes ---------- */

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="preguntas" className="relative mx-3 mt-5 scroll-mt-24 overflow-hidden rounded-[var(--radius-block)] bg-petroleo text-agua sm:mx-4 sm:mt-6 lg:mt-8" aria-labelledby="faq-title">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:px-14 lg:py-28">
        <In>
          <h2 id="faq-title" className="font-display text-[clamp(36px,4.2vw,56px)] leading-[0.98]">Lo que más nos preguntan.</h2>
        </In>
        <ul className="divide-y divide-agua/25 border-y border-agua/25">
          {items.map((f, i) => {
            const isOpen = open === i;
            return (
              <li key={f.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-6 py-5 text-left text-[18px] font-semibold text-white sm:text-[19px]"
                >
                  {f.q}
                  <motion.span animate={{ rotate: isOpen ? 45 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-agua text-petroleo" aria-hidden>
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
                      <p className="max-w-[60ch] pb-6 text-[16px] leading-relaxed">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Cierre ---------- */

export function Closing({ kitUrl }: { kitUrl: string }) {
  return (
    <section className="relative mx-3 mt-5 overflow-hidden rounded-[var(--radius-block)] bg-jitomate text-ink sm:mx-4 sm:mt-6 lg:mt-8" aria-labelledby="cta-title">
      <div className="absolute -right-10 top-1/2 hidden w-[340px] -translate-y-1/2 md:block lg:right-16">
        <Drift range={30} rotate={[-12, -4]}>
          <Ficha color="var(--color-ink)" cut="var(--color-jitomate)" dot="var(--color-surface)" />
        </Drift>
      </div>
      <div className="relative mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:px-14 lg:py-32">
        <In className="max-w-[640px]">
          <h2 id="cta-title" className="font-display text-[clamp(38px,5vw,68px)] leading-[0.96]">Pide tu kit y lo dejamos listo en tu local.</h2>
          <p className="mt-5 max-w-[44ch] text-[17px] leading-relaxed">
            Vamos a tu negocio, cargamos tu carta y te enseñamos a cambiarla. En 48 horas tus tarjetas están en las mesas.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Magnetic>
              <a href={kitUrl} className="btn min-h-12 rounded-full bg-ink px-7 text-[16px] text-white hover:bg-brand">
                Pedir mi kit por correo
              </a>
            </Magnetic>
            <a href="/registro" className="btn min-h-12 rounded-full border border-ink/40 px-7 text-[16px] hover:border-ink">
              Armar mi carta primero
            </a>
          </div>
        </In>
      </div>
    </section>
  );
}
