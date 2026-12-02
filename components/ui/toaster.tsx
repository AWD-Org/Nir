"use client";

import { motion } from "motion/react";
import { Toaster as Sonner } from "sonner";
import { Working } from "@/components/ui/button";

/** Íconos de los avisos: el punto de la marca que se dibuja (éxito), una equis (error) o el trabajo en curso. */
function Mark({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <motion.span
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 18 }}
      className="flex h-6 w-6 items-center justify-center rounded-full"
      style={{ background: color }}
    >
      {children}
    </motion.span>
  );
}

const Check = () => (
  <Mark color="var(--color-ok)">
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <motion.path d="M3.5 8.5l3 3 6-7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.1 }} />
    </svg>
  </Mark>
);
const Cross = () => (
  <Mark color="var(--color-bad)">
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
      <motion.path d="M4.5 4.5l7 7M11.5 4.5l-7 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.1 }} />
    </svg>
  </Mark>
);
const Info = () => (
  <Mark color="var(--color-brand)">
    <span className="h-2 w-2 rounded-full bg-jitomate" />
  </Mark>
);
const Warn = () => (
  <Mark color="var(--color-maiz)">
    <span className="text-[13px] font-bold text-ink">!</span>
  </Mark>
);

/**
 * Avisos de toda la app (sonner). Cada acción del usuario termina en uno: éxito, error o aviso.
 * Abajo al centro en celular, abajo a la derecha en escritorio.
 */
export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      gap={10}
      offset={20}
      icons={{ success: <Check />, error: <Cross />, info: <Info />, warning: <Warn />, loading: <Working className="text-brand" /> }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-[min(92vw,380px)] items-start gap-3 rounded-[14px] border border-line bg-surface px-4 py-3.5 text-[15px] text-ink shadow-[0_18px_40px_-16px_rgba(20,18,16,0.35)]",
          title: "font-semibold leading-snug",
          description: "mt-0.5 text-sm text-ink-2",
          icon: "mt-px shrink-0",
          actionButton: "ml-auto shrink-0 rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-white",
          cancelButton: "ml-auto shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-ink-2",
          closeButton: "text-ink-2",
        },
      }}
    />
  );
}
