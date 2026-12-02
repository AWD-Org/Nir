"use client";

import { motion, type MotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Ficha, Magnetic, Waves } from "@/components/brand/shapes";
import { Wordmark } from "@/components/ui/logo";
import { Phone } from "@/components/ui/phone";

const EASE = [0.22, 1, 0.36, 1] as const;
const MENU = [
  ["Americano", "$38"],
  ["Capuchino", "$52"],
  ["Concha de vainilla", "$24"],
  ["Chilaquiles verdes", "$98"],
  ["Agua de jamaica", "$30"],
  ["Pan de elote", "$45"],
];

/** Lo que se ve en el celular del titular: la carta de un café de ejemplo. */
function MiniMenu({ highlight }: { highlight: boolean }) {
  return (
    <div className="h-full bg-surface px-4 pb-4 pt-11 text-ink">
      <div className="h-24 rounded-2xl bg-[linear-gradient(135deg,#0c3b45,#2b3be8)]" />
      <p className="mt-3 font-display text-[19px] leading-none">Café Lumbre</p>
      <p className="mt-1 text-[11px] text-ink-2">Carta · abierto hasta las 21:00</p>
      <ul className="mt-3 divide-y divide-line">
        {MENU.map(([n, p], i) => (
          <li key={n} className="flex items-center justify-between py-2 text-[12px]">
            <span>{n}</span>
            <span className={`num rounded px-1 transition-colors duration-500 ${i === 1 && highlight ? "bg-maiz" : ""}`}>{p}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Titular: el celular se acerca a la ficha conforme bajas (el gesto que da nombre a Nir) y las ondas
 * del punto siguen al mouse. Todo el texto está visible desde el primer cuadro.
 */
export function Hero({ kitUrl }: { kitUrl: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  // Con "reducir movimiento" el celular y la ficha se quedan quietos (se decide al montar).
  const still = useRef(false);
  useEffect(() => {
    still.current = !!reduce;
  }, [reduce]);
  const k = (v: number) => (still.current ? 0 : Math.min(1, v / 0.45));
  const phoneX = useTransform(p, (v) => -56 * k(v));
  const phoneY = useTransform(p, (v) => 44 * k(v));
  const phoneR = useTransform(p, (v) => 6 - 8 * k(v));
  const cardR = useTransform(p, (v) => -9 + 6 * k(v));
  const near = useTransform(p, (v) => v > 0.22);
  const words = "Acercan el celular. Ven tu carta.".split(" ");

  return (
    <section ref={ref} className="relative mx-3 flex min-h-[calc(100svh-5.5rem)] items-center overflow-hidden rounded-[var(--radius-block)] bg-ink text-white sm:mx-4" aria-labelledby="hero-title">
      {/* En celular las ondas quedan detrás del teléfono, nunca del titular. */}
      {/* Las ondas llenan el bloque pero se desvanecen donde está el texto. */}
      <div className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(180deg,transparent_30%,#000_62%)] lg:[mask-image:linear-gradient(90deg,transparent_34%,#000_62%)]">
        <Waves className="absolute left-[72%] top-[72%] h-[720px] w-[720px] -translate-x-1/2 -translate-y-1/2 text-jitomate lg:left-[78%] lg:top-[34%] lg:h-[1040px] lg:w-[1040px]" rings={12} animated />
      </div>
      <div className="relative mx-auto grid w-full max-w-[1320px] items-center gap-10 px-6 pb-14 pt-14 sm:px-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:px-14 lg:pb-20 lg:pt-20">
        <div>
          <h1 id="hero-title" className="font-display text-[clamp(44px,6.4vw,84px)] leading-[0.95]" aria-label="Acercan el celular. Ven tu carta.">
            {words.map((w, i) => (
              <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.06em] align-bottom">
                <motion.span
                  className="inline-block"
                  initial={{ y: "105%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.8, ease: EASE, delay: 0.1 + i * 0.06 }}
                >
                  {w}&nbsp;
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.5 }}
            className="mt-6 max-w-[34em] text-[18px] leading-relaxed text-white/80"
          >
            Una tarjeta en cada mesa o en tu mostrador. Tus clientes ven la carta, te dejan una reseña y entran al Wi-Fi sin descargar nada. Tú actualizas todo desde tu celular.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.62 }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Magnetic>
              <a href={kitUrl} className="btn min-h-12 rounded-full bg-jitomate px-7 text-[16px] text-ink hover:bg-white">
                Pedir mi kit
              </a>
            </Magnetic>
            <a href="#plantillas" className="btn min-h-12 rounded-full border border-white/35 px-7 text-[16px] text-white hover:border-white">
              Ver cómo se ve
            </a>
          </motion.div>
          <p className="mt-5 text-[13px] text-white/60">Para restaurantes, bares, cafeterías y panaderías.</p>
        </div>

        <div className="relative mx-auto h-[460px] w-full max-w-[440px] sm:h-[540px]">
          <motion.div
            className="absolute bottom-10 left-0 w-[260px] sm:w-[300px]"
            initial={{ opacity: 0, x: -40, rotate: -18 }}
            animate={{ opacity: 1, x: 0, rotate: -9 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.3 }}
            style={{ rotate: cardR }}
          >
            <Ficha color="var(--color-jitomate)" cut="var(--color-ink)" dot="var(--color-surface)" className="shadow-[0_30px_60px_-24px_rgba(0,0,0,0.7)]">
              <span className="absolute bottom-[12%] left-[8%] text-ink">
                <Wordmark className="h-6 w-auto" dot="var(--color-surface)" />
              </span>
              <span className="num absolute bottom-[12%] right-[8%] text-[13px] font-medium text-ink">mesa 07</span>
            </Ficha>
          </motion.div>
          <motion.div
            className="absolute right-0 top-0"
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.45 }}
            style={{ x: phoneX, y: phoneY, rotate: phoneR }}
          >
            <Phone interactive={false} width={230}>
              <NearMenu near={near} />
            </Phone>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/** Resalta el precio que cambió cuando el celular ya está "cerca" de la ficha. */
function NearMenu({ near }: { near: MotionValue<boolean> }) {
  const reduce = useReducedMotion();
  const [on, setOn] = useState(false);
  useMotionValueEvent(near, "change", setOn);
  // Igual en servidor y navegador al cargar; con "reducir movimiento" se resalta al montar.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <MiniMenu highlight={(mounted && !!reduce) || on} />;
}
