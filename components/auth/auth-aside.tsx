"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Ficha, Waves } from "@/components/brand/shapes";
import { Wordmark } from "@/components/ui/logo";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Mitad de marca del acceso: cobalto, anillos que siguen al mouse y la ficha flotando. Solo escritorio. */
export function AuthAside() {
  const reduce = useReducedMotion();
  return (
    <aside className="hidden p-3 lg:sticky lg:top-0 lg:block lg:h-dvh">
      <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[var(--radius-block)] bg-brand p-10 text-white xl:p-14">
        <Link
          href="/"
          aria-label="Nir, inicio"
          className="group relative w-fit"
        >
          <Wordmark className="h-9 w-auto transition-transform duration-300 group-hover:-rotate-3" />
        </Link>

        {/* La señal sale de la ficha: los anillos están centrados en ella. */}
        <div className="absolute right-[9%] top-[20%] w-[min(38%,260px)]">
          <Waves
            className="absolute left-1/2 top-1/2 h-[820px] w-[820px] -translate-x-1/2 -translate-y-1/2 text-white"
            rings={8}
            dot={null}
          />
          <motion.div
            className="relative"
            initial={reduce ? false : { opacity: 0, y: 30, rotate: 2 }}
            animate={
              reduce
                ? { opacity: 1 }
                : { opacity: 1, y: [0, -10, 0], rotate: [8, 5, 8] }
            }
            transition={
              reduce
                ? { duration: 0 }
                : {
                    opacity: { duration: 0.6 },
                    y: { duration: 6, repeat: Infinity, ease: "easeInOut" },
                    rotate: {
                      duration: 6,
                      repeat: Infinity,
                      ease: "easeInOut",
                    },
                  }
            }
          >
            <Ficha
              color="var(--color-maiz)"
              cut="var(--color-brand)"
              dot="var(--color-jitomate)"
              className="shadow-[0_30px_60px_-24px_rgba(10,14,80,0.6)]"
            />
          </motion.div>
        </div>

        <div className="relative">
          <motion.h2
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}
            className="max-w-[9em] font-display text-[clamp(40px,3.6vw,56px)] leading-[0.98]"
          >
            Tu negocio, a un toque de tus clientes.
          </motion.h2>
          <p className="mt-8 text-[13px] text-white/80">
            Nir es un producto de AMOXTLI®
          </p>
        </div>
      </div>
    </aside>
  );
}
