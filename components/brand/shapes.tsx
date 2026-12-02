"use client";

import { motion, type MotionValue, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

/**
 * Figuras de la marca (docs/sistema-de-diseno › Figuras): la ficha con su mordida, el punto, los anillos
 * del campo, círculos, bloques y barras redondeadas. Siempre decorativas (aria-hidden) y detrás del texto.
 */

const SWEEP = 4.2; // segundos entre una señal y la siguiente

/** Un anillo del campo: fijo, delgado y con profundidad (los de adentro se mueven más con el mouse). */
function Ring({
  i,
  rings,
  r,
  color,
  x,
  y,
  reduce,
}: {
  i: number;
  rings: number;
  r: number;
  color: string;
  x: MotionValue<number>;
  y: MotionValue<number>;
  reduce: boolean;
}) {
  const depth = 1 - i / rings;
  const rx = useTransform(x, (v) => v * depth);
  const ry = useTransform(y, (v) => v * depth);
  const base = Math.max(0.07, 0.3 - i * (0.24 / rings));
  return (
    <motion.g style={{ x: rx, y: ry }}>
      <circle cx={200} cy={200} r={r} fill="none" stroke={color} strokeWidth={1} vectorEffect="non-scaling-stroke" opacity={base} />
      {/* La señal: una luz que recorre los anillos de adentro hacia afuera */}
      {!reduce && (
        <motion.circle
          cx={200}
          cy={200}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={1.6}
          vectorEffect="non-scaling-stroke"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, Math.min(0.8, base + 0.4), 0] }}
          transition={{ duration: 1.1, times: [0, 0.2, 1], ease: "easeOut", delay: 0.6 + i * 0.1, repeat: Infinity, repeatDelay: SWEEP - 1.1 }}
        />
      )}
    </motion.g>
  );
}

/** Arco corto que orbita un anillo. */
function Arc({ r, depth, len, dur, dir, color, x, y, reduce }: { r: number; depth: number; len: number; dur: number; dir: number; color: string; x: MotionValue<number>; y: MotionValue<number>; reduce: boolean }) {
  const ax = useTransform(x, (v) => v * depth);
  const ay = useTransform(y, (v) => v * depth);
  return (
    <motion.g style={{ x: ax, y: ay }}>
      <motion.circle
        cx={200}
        cy={200}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        strokeDasharray={`${len} ${1 - len}`}
        opacity={0.75}
        style={{ originX: "50%", originY: "50%" }}
        animate={reduce ? undefined : { rotate: 360 * dir }}
        transition={{ duration: dur, repeat: Infinity, ease: "linear" }}
      />
    </motion.g>
  );
}

/**
 * El campo: anillos finos alrededor del punto, como el campo de la tarjeta. Cada pocos segundos una señal
 * los recorre de adentro hacia afuera, dos arcos orbitan despacio y, con mouse, los anillos se desplazan
 * con profundidad (los internos más). Solo con `animated` (el titular); con "reducir movimiento" queda quieto.
 */
export function Waves({
  className = "",
  color = "currentColor",
  dot = "var(--color-jitomate)",
  rings = 6,
  follow = true,
  animated = false,
}: {
  className?: string;
  color?: string;
  dot?: string | null;
  rings?: number;
  /** Los anillos se desplazan hacia el puntero (solo con mouse y sin "reducir movimiento"). */
  follow?: boolean;
  /** Solo el titular de la landing anima su campo; en el resto los anillos son una figura quieta. */
  animated?: boolean;
}) {
  // El servidor no sabe si el usuario pidió "reducir movimiento": el primer dibujo es siempre el campo
  // quieto (igual en servidor y navegador) y la animación se enciende al montar, si corresponde.
  const prefersReduced = !!useReducedMotion();
  const [live, setLive] = useState(false);
  useEffect(() => setLive(animated && !prefersReduced), [animated, prefersReduced]);
  const reduce = !live;
  const ref = useRef<SVGSVGElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 50, damping: 20 });
  const y = useSpring(my, { stiffness: 50, damping: 20 });
  const step = rings > 8 ? 22 : 28;
  const radius = (i: number) => 34 + i * step;

  useEffect(() => {
    if (!follow || reduce || !window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      mx.set(((e.clientX - (r.left + r.width / 2)) / window.innerWidth) * 36);
      my.set(((e.clientY - (r.top + r.height / 2)) / window.innerHeight) * 36);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [follow, reduce, mx, my]);

  const arcs = [
    { i: Math.min(2, rings - 1), len: 0.1, dur: 16, dir: 1 },
    { i: Math.min(Math.round(rings * 0.6), rings - 1), len: 0.06, dur: 26, dir: -1 },
  ];

  return (
    <svg ref={ref} viewBox="0 0 400 400" className={`pointer-events-none overflow-visible ${className}`} aria-hidden>
      {Array.from({ length: rings }, (_, i) => (
        <Ring key={i} i={i} rings={rings} r={radius(i)} color={color} x={x} y={y} reduce={reduce} />
      ))}
      {/* Arcos que orbitan: la tarjeta siempre está escuchando */}
      {!reduce && arcs.map((a, k) => (
        <Arc key={k} r={radius(a.i)} depth={1 - a.i / rings} len={a.len} dur={a.dur} dir={a.dir} color={color} x={x} y={y} reduce={reduce} />
      ))}
      {dot && (
        <motion.g style={{ x, y }}>
          {!reduce && (
            <motion.circle
              cx={200}
              cy={200}
              r={18}
              fill={dot}
              initial={{ opacity: 0 }}
              animate={{ scale: [1, 2.2], opacity: [0.35, 0] }}
              transition={{ duration: 1.6, ease: "easeOut", delay: 0.45, repeat: Infinity, repeatDelay: SWEEP - 1.6 }}
            />
          )}
          <circle cx={200} cy={200} r={18} fill={dot} />
        </motion.g>
      )}
    </svg>
  );
}

/** La ficha: la tarjeta NFC con la mordida y el punto. `cut` es el color del fondo que la rodea. */
export function Ficha({
  className = "",
  color = "var(--color-brand)",
  cut = "var(--color-surface)",
  dot = "var(--color-jitomate)",
  children,
}: {
  className?: string;
  color?: string;
  cut?: string;
  dot?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative aspect-[85.6/54] overflow-hidden rounded-[22px] ${className}`} style={{ background: color }} aria-hidden>
      <span className="absolute -right-[14%] -top-[22%] aspect-square w-[46%] rounded-full" style={{ background: cut }} />
      <span className="absolute right-[4%] top-[6%] aspect-square w-[18%] rounded-full" style={{ background: dot }} />
      {children}
    </div>
  );
}

/** Barras redondeadas que crecen al entrar en pantalla (estadísticas, estados vacíos). */
export function Bars({ className = "", color = "currentColor", values = [30, 52, 40, 80, 64, 104, 90] }: { className?: string; color?: string; values?: number[] }) {
  const reduce = useReducedMotion();
  const max = Math.max(...values);
  return (
    <svg viewBox={`0 0 ${values.length * 24} 120`} className={`pointer-events-none ${className}`} aria-hidden>
      {values.map((v, i) => {
        const h = (v / max) * 116;
        return (
          <motion.rect
            key={i}
            x={i * 24 + 4}
            width={14}
            rx={7}
            fill={color}
            initial={{ height: 0, y: 120 }}
            whileInView={{ height: h, y: 120 - h }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: i * 0.06 }}
          />
        );
      })}
    </svg>
  );
}

/** Composición de bloques geométricos que entran escalonados (estados vacíos y pantallas de sistema). */
export function Shapes({ className = "", colors = ["var(--color-brand)", "var(--color-jitomate)", "var(--color-maiz)"] }: { className?: string; colors?: string[] }) {
  const reduce = useReducedMotion();
  const enter = (i: number, r: number) => ({
    initial: { opacity: 0, y: 14, rotate: r * 2 },
    animate: { opacity: 1, y: 0, rotate: r },
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const, delay: 0.1 + i * 0.09 },
    style: { originX: "50%", originY: "50%" },
  });
  return (
    <svg viewBox="0 0 220 160" className={`pointer-events-none overflow-visible ${className}`} aria-hidden>
      <motion.rect x="18" y="40" width="96" height="64" rx="14" fill={colors[0]} {...enter(0, -3)} />
      <motion.circle cx="150" cy="58" r="30" fill={colors[1]} {...enter(1, 0)} />
      <motion.rect x="130" y="100" width="70" height="36" rx="18" fill={colors[2]} {...enter(2, 4)} />
    </svg>
  );
}

/**
 * Desplazamiento ligado al scroll para objetos de marca (fichas, figuras): suben un poco y giran apenas
 * mientras su bloque cruza la pantalla. Sin bucles infinitos. Con "reducir movimiento" queda en su sitio.
 */
export function Drift({ children, className = "", range = 40, rotate = [0, 0] }: { children: React.ReactNode; className?: string; range?: number; rotate?: [number, number] }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 26 });
  // Con "reducir movimiento" se queda en su punto medio. Se decide al montar para que el servidor y el
  // navegador dibujen lo mismo.
  const still = useRef(false);
  useEffect(() => {
    still.current = !!reduce;
  }, [reduce]);
  const mid = (rotate[0] + rotate[1]) / 2;
  const y = useTransform(p, (v) => (still.current ? 0 : range - v * 2 * range));
  const r = useTransform(p, (v) => (still.current ? mid : rotate[0] + (rotate[1] - rotate[0]) * v));
  return (
    <motion.div ref={ref} className={className} style={{ y, rotate: r }}>
      {children}
    </motion.div>
  );
}

/** Inclina un bloque hacia el puntero (hover en tarjetas de la landing). */
export function Tilt({ children, className = "", max = 6 }: { children: React.ReactNode; className?: string; max?: number }) {
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [max, -max]), { stiffness: 150, damping: 18 });
  const ry = useSpring(useTransform(px, [0, 1], [-max, max]), { stiffness: 150, damping: 18 });
  return (
    <motion.div
      className={className}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Elemento que se acerca un poco al puntero (botones de marca). */
export function Magnetic({ children, className = "", strength = 0.15 }: { children: React.ReactNode; className?: string; strength?: number }) {
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 200, damping: 15 });
  const y = useSpring(0, { stiffness: 200, damping: 15 });
  return (
    <motion.div
      className={`inline-flex ${className}`}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}
