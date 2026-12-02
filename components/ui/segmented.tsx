"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useId } from "react";

/** Selector segmentado con enlaces (rango de fechas, filtros). La opción activa se desliza con un resorte. */
export function SegmentedLinks({ items, label }: { items: { href: string; label: string; active: boolean }[]; label: string }) {
  const id = useId();
  return (
    <nav className="flex rounded-[12px] border border-line bg-surface p-1" aria-label={label}>
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          scroll={false}
          aria-current={it.active ? "page" : undefined}
          className={`relative rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors active:scale-95 ${it.active ? "text-white" : "text-ink-2 hover:text-ink"}`}
        >
          {it.active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[8px] bg-ink" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative">{it.label}</span>
        </Link>
      ))}
    </nav>
  );
}
