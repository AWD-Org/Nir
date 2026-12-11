"use client";

import Link from "next/link";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { Magnetic } from "@/components/brand/shapes";
import { Wordmark } from "@/components/ui/logo";

const LINKS = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#plantillas", label: "Plantillas" },
  { href: "#tarjeta-de-la-casa", label: "Tarjeta de la casa" },
  { href: "/demo", label: "Ejemplos" },
  { href: "#preguntas", label: "Preguntas" },
];

/** Encabezado fijo: se compacta y gana fondo al bajar; el punto del logo late una vez al cargar. */
export function Header({ kitUrl }: { kitUrl: string }) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 24));

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-4">
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className={`mx-auto flex max-w-[1320px] items-center justify-between rounded-full px-4 transition-[background-color,box-shadow,height] duration-300 sm:px-6 ${
          scrolled ? "h-14 bg-surface/90 shadow-[0_8px_30px_-12px_rgba(20,18,16,0.25)] backdrop-blur-md" : "h-16 bg-transparent"
        }`}
      >
        <Link href="/" aria-label="Nir, inicio" className="group text-ink">
          <Wordmark className="h-7 w-auto transition-transform duration-300 group-hover:-rotate-3" />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Secciones">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="relative whitespace-nowrap rounded-full px-4 py-2 text-[15px] text-ink-2 transition-colors hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link href="/entrar" className="whitespace-nowrap rounded-full px-3 py-2 text-[15px] font-medium text-ink-2 transition-colors hover:text-ink sm:px-4">
            Entrar
          </Link>
          <Magnetic>
            <a href={kitUrl} className="btn whitespace-nowrap rounded-full bg-ink px-5 text-white hover:bg-brand">
              Pedir mi kit
            </a>
          </Magnetic>
        </div>
      </motion.div>
    </header>
  );
}
