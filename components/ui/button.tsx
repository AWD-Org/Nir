"use client";

import { motion, useReducedMotion } from "motion/react";
import { forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark";
const CLASS: Record<Variant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  ghost: "btn-ghost",
  danger: "btn-danger",
  dark: "btn-dark",
};

/** Indicador de trabajo: tres puntos que laten (en lugar del giro genérico). */
export function Working({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={`inline-flex items-center gap-[3px] ${className}`} aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="block h-1.5 w-1.5 rounded-full bg-current"
          animate={reduce ? { opacity: [0.4, 1, 0.4] } : { y: [0, -3, 0], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.8, repeat: Infinity, ease: "easeInOut", delay: i * 0.12 }}
        />
      ))}
    </span>
  );
}

/**
 * Botón con estado de carga: mientras `loading`, queda deshabilitado, anuncia aria-busy y muestra
 * el indicador de trabajo conservando su ancho (el texto queda invisible, no desaparece).
 */
export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; icon?: React.ReactNode; size?: "md" | "sm" }
>(function Button({ variant = "primary", loading = false, icon, size = "md", className = "", children, disabled, ...props }, ref) {
  return (
    <button
      ref={ref}
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${CLASS[variant]} ${size === "sm" ? "min-h-9 px-3 text-sm" : ""} ${className}`}
    >
      <span className={`inline-flex items-center gap-2 transition-opacity ${loading ? "opacity-0" : ""}`}>
        {icon}
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Working />
        </span>
      )}
    </button>
  );
});
