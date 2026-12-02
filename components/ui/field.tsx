"use client";

import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useId } from "react";

/**
 * Campos con etiqueta flotante: la etiqueta vive dentro del campo y sube al enfocarlo o al escribir.
 * Ayuda o error debajo (el error reemplaza a la ayuda). Usar siempre estos en lugar de `.field` suelto.
 */

type Extra = {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  /** Texto fijo antes del valor ("$", "nir.amoxtli.tech/"); con prefijo la etiqueta queda arriba. */
  prefix?: React.ReactNode;
  /** Botón o ícono al final (mostrar contraseña, etc.). */
  suffix?: React.ReactNode;
  className?: string;
  /** Clases extra para el control (por ejemplo `num`). */
  inputClassName?: string;
};

const box = (error?: string | null) =>
  `group/f relative flex w-full rounded-[var(--radius-ctl)] border bg-surface transition-[border-color,box-shadow] duration-150 has-[:disabled]:bg-paper focus-within:ring-2 ${
    error ? "border-bad focus-within:border-bad focus-within:ring-bad/15" : "border-line-2 hover:border-ink-3 focus-within:border-ink focus-within:ring-ink/10"
  }`;

const UP = "top-[9px] translate-y-0 text-[12px]";
const labelBase =
  "pointer-events-none absolute left-3 origin-left truncate pr-3 text-ink-2 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] max-w-[calc(100%-1.5rem)]";
const floatOnPeer = `top-1/2 -translate-y-1/2 text-[15px] peer-focus:top-[9px] peer-focus:translate-y-0 peer-focus:text-[12px] peer-focus:text-ink peer-[:not(:placeholder-shown)]:top-[9px] peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[12px]`;

function Below({ id, hint, error }: { id: string; hint?: React.ReactNode; error?: string | null }) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {error ? (
        <motion.p
          key="e"
          id={id}
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="mt-1.5 text-[13px] text-bad"
        >
          {error}
        </motion.p>
      ) : hint ? (
        <motion.div key="h" id={id} initial={false} animate={{ opacity: 1 }} className="mt-1.5 text-[13px] text-ink-2">
          {hint}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export const Field = forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix"> & Extra>(function Field(
  { label, hint, error, prefix, suffix, className = "", inputClassName = "", id, placeholder, type, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const below = `${fid}-help`;
  // Fechas y horas siempre muestran su formato: la etiqueta va arriba.
  const pinned = !!prefix || type === "date" || type === "time";
  return (
    <div className={className}>
      <div className={box(error)}>
        {prefix && <span className="num select-none self-end whitespace-nowrap pb-[9px] pl-3 text-[15px] text-ink-3">{prefix}</span>}
        <input
          ref={ref}
          id={fid}
          type={type}
          placeholder={placeholder ?? " "}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? below : undefined}
          className={`peer h-14 w-full min-w-0 bg-transparent pb-2 pt-6 text-[15px] text-ink outline-none disabled:text-ink-2 ${pinned ? "placeholder:text-ink-3" : "placeholder:text-transparent focus:placeholder:text-ink-3"} ${prefix ? "pl-0.5 pr-3" : "px-3"} ${inputClassName}`}
          {...props}
        />
        <label htmlFor={fid} className={`${labelBase} ${pinned ? UP : floatOnPeer}`}>
          {label}
        </label>
        {suffix && <div className="flex shrink-0 items-center pr-1.5">{suffix}</div>}
      </div>
      <Below id={below} hint={hint} error={error} />
    </div>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & Omit<Extra, "prefix" | "suffix">>(function TextArea(
  { label, hint, error, className = "", inputClassName = "", id, placeholder, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const below = `${fid}-help`;
  return (
    <div className={className}>
      <div className={box(error)}>
        <textarea
          ref={ref}
          id={fid}
          placeholder={placeholder ?? " "}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? below : undefined}
          className={`peer min-h-24 w-full resize-y bg-transparent px-3 pb-2 pt-7 text-[15px] text-ink outline-none placeholder:text-transparent focus:placeholder:text-ink-3 ${inputClassName}`}
          {...props}
        />
        <label
          htmlFor={fid}
          className={`${labelBase} top-[18px] text-[15px] peer-focus:top-[9px] peer-focus:text-[12px] peer-focus:text-ink peer-[:not(:placeholder-shown)]:top-[9px] peer-[:not(:placeholder-shown)]:text-[12px]`}
        >
          {label}
        </label>
      </div>
      <Below id={below} hint={hint} error={error} />
    </div>
  );
});

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & Omit<Extra, "prefix" | "suffix">>(function Select(
  { label, hint, error, className = "", inputClassName = "", id, children, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const below = `${fid}-help`;
  return (
    <div className={className}>
      <div className={box(error)}>
        <select
          ref={ref}
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? below : undefined}
          className={`h-14 w-full appearance-none bg-transparent pb-2 pl-3 pr-9 pt-6 text-[15px] text-ink outline-none ${inputClassName}`}
          {...props}
        >
          {children}
        </select>
        <label htmlFor={fid} className={`${labelBase} ${UP}`}>
          {label}
        </label>
        <svg viewBox="0 0 16 16" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 6l4 4 4-4" />
        </svg>
      </div>
      <Below id={below} hint={hint} error={error} />
    </div>
  );
});
