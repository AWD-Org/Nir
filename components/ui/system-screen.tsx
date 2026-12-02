"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Waves } from "@/components/brand/shapes";
import { Wordmark } from "@/components/ui/logo";

/**
 * Pantalla de sistema (no encontrado, error, sin conexión): bloque de marca con las ondas y una salida clara.
 * El código va en grande como figura; el texto dice qué pasó y qué hacer.
 */
export function SystemScreen({
  code,
  title,
  body,
  primary,
  secondary,
}: {
  code: string;
  title: string;
  body: string;
  primary?: { label: string; href?: string; onClick?: () => void };
  secondary?: { label: string; href: string };
}) {
  return (
    <main className="flex min-h-dvh flex-col bg-surface p-3 sm:p-4">
      <header className="px-3 py-3 sm:px-5">
        <Link href="/" aria-label="Nir, inicio" className="inline-block text-ink">
          <Wordmark className="h-7 w-auto" />
        </Link>
      </header>
      <section className="relative flex flex-1 items-center overflow-hidden rounded-[var(--radius-block)] bg-ink px-6 py-14 text-white sm:px-12">
        <Waves className="absolute -right-40 -top-40 h-[620px] w-[620px] text-jitomate sm:-right-24" />
        <div className="relative max-w-xl">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-[88px] leading-none text-jitomate sm:text-[128px]"
          >
            {code}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
            className="mt-4 font-display text-[32px] leading-[1.05] sm:text-[44px]"
          >
            {title}
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-4 max-w-md text-[17px] leading-relaxed text-white/80">
            {body}
          </motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-8 flex flex-wrap gap-3">
            {primary &&
              (primary.href ? (
                <Link href={primary.href} className="btn rounded-full bg-jitomate px-6 text-ink hover:bg-white">
                  {primary.label}
                </Link>
              ) : (
                <button onClick={primary.onClick} className="btn rounded-full bg-jitomate px-6 text-ink hover:bg-white">
                  {primary.label}
                </button>
              ))}
            {secondary && (
              <Link href={secondary.href} className="btn rounded-full border border-white/40 px-6 text-white hover:border-white">
                {secondary.label}
              </Link>
            )}
          </motion.div>
        </div>
      </section>
      <p className="px-3 py-4 text-[13px] text-ink-2 sm:px-5">Nir® es un producto de AMOXTLI®</p>
    </main>
  );
}
