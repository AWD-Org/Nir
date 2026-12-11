"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { CropRect } from "@/lib/media/compress";

/**
 * Ajustador de foto: el dueño arrastra para acomodar y hace zoom (barra, rueda o pellizco).
 * Lo que queda dentro del marco es exactamente lo que se publica.
 */
export function ImageCropper({
  file,
  aspect,
  onCancel,
  onConfirm,
  busy,
  circle,
  allowFit,
}: {
  /** Logo: permite alejar hasta que quepa completo (lo que sobra queda transparente). */
  allowFit?: boolean;
  file: File;
  /** Logo: muestra el círculo con el que se recorta en las plantillas redondas. */
  circle?: boolean;
  /** Ancho / alto del marco: 1 para productos, 16/9 para la portada, "auto" para el logo (su propia forma). */
  aspect: number | "auto";
  onCancel: () => void;
  onConfirm: (crop: CropRect) => void;
  busy?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [box, setBox] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox(el.clientWidth));
    ro.observe(el);
    setBox(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // "auto": el marco toma la forma de la imagen (entre 3:4 y 3:1).
  const ar = aspect === "auto" ? (nat ? Math.min(3, Math.max(0.75, nat.w / nat.h)) : 1) : aspect;
  const fw = box;
  const fh = box / ar;
  // Escala para que la foto cubra el marco con zoom 1.
  const base = nat && fw ? Math.max(fw / nat.w, fh / nat.h) : 1;
  // Con allowFit se puede alejar hasta que la foto quepa completa dentro del marco.
  // Logo: se puede alejar más allá de "cabe completo" (hasta 60 %) para que quepa dentro del círculo con aire.
  const fitZoom = allowFit && nat && fw ? Math.min(1, Math.min(fw / nat.w, fh / nat.h) / base) : 1;
  const minZoom = allowFit ? fitZoom * 0.6 : 1;
  const scale = base * zoom;
  const iw = nat ? nat.w * scale : 0;
  const ih = nat ? nat.h * scale : 0;
  // Si la foto es más chica que el marco en un eje, queda centrada en ese eje.
  const clamp = (p: { x: number; y: number }, w = iw, h = ih) => ({
    x: w <= fw ? (fw - w) / 2 : Math.min(0, Math.max(fw - w, p.x)),
    y: h <= fh ? (fh - h) / 2 : Math.min(0, Math.max(fh - h, p.y)),
  });

  // Al cargar o cambiar el tamaño del marco, centra la foto (el logo empieza completo).
  const reset = () => {
    if (!nat || !fw) return;
    const z0 = fitZoom;
    setZoom(z0);
    setPos(clamp({ x: (fw - nat.w * base * z0) / 2, y: (fh - nat.h * base * z0) / 2 }, nat.w * base * z0, nat.h * base * z0));
  };
  useEffect(reset, [nat, fw]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Cambia el zoom manteniendo fijo el punto (cx, cy) del marco. */
  function zoomTo(next: number, cx = fw / 2, cy = fh / 2) {
    if (!nat) return;
    const z = Math.min(4, Math.max(minZoom, next));
    const s2 = base * z;
    const ratio = s2 / scale;
    const p = { x: cx - (cx - pos.x) * ratio, y: cy - (cy - pos.y) * ratio };
    setZoom(z);
    setPos(clamp(p, nat.w * s2, nat.h * s2));
  }

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const r = frame.current!.getBoundingClientRect();
      zoomTo((pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.dist, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    setPos((p) => clamp({ x: p.x + e.clientX - prev.x, y: p.y + e.clientY - prev.y }));
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 30 : 10;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      setPos((p) => clamp({ x: p.x + moves[e.key][0], y: p.y + moves[e.key][1] }));
    } else if (e.key === "+" || e.key === "=") zoomTo(zoom + 0.2);
    else if (e.key === "-") zoomTo(zoom - 0.2);
  };

  // La rueda del mouse hace zoom sin mover la página (listener no pasivo).
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomTo(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const confirm = () => {
    if (!nat) return;
    onConfirm({ sx: -pos.x / scale, sy: -pos.y / scale, sw: fw / scale, sh: fh / scale });
  };

  return (
    <div className="space-y-3">
      <div
        ref={frame}
        tabIndex={0}
        role="application"
        aria-label="Ajusta la foto: arrastra para moverla, usa + y − para acercar"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        className="relative w-full cursor-grab touch-none select-none overflow-hidden rounded-[var(--radius-ctl)] outline-none focus-visible:ring-2 focus-visible:ring-ink/30 active:cursor-grabbing"
        style={{
          aspectRatio: String(ar),
          maxWidth: ar <= 1.2 ? 360 : 520,
          // Cuadrícula de transparencia: lo que no cubre la foto queda sin fondo.
          background: allowFit ? "repeating-conic-gradient(#e7e7ea 0% 25%, #fff 0% 50%) 50% / 16px 16px" : "var(--color-ink)",
        }}
      >
        {url && (
          <img
            src={url}
            alt=""
            draggable={false}
            onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            className="pointer-events-none absolute left-0 top-0 max-w-none origin-top-left"
            style={{ width: iw || undefined, height: ih || undefined, transform: `translate(${pos.x}px, ${pos.y}px)`, opacity: nat ? 1 : 0 }}
          />
        )}
        {circle && ar < 1.15 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ boxShadow: "0 0 0 999px rgba(0,0,0,.45)", outline: "1.5px solid rgba(255,255,255,.8)" }}
          />
        )}
        {/* Tercios: ayudan a centrar el producto. */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
        </div>
      </div>

      <div className="flex items-center gap-2" style={{ maxWidth: ar <= 1.2 ? 360 : 520 }}>
        <button type="button" className="btn-ghost w-11 shrink-0 px-0" onClick={() => zoomTo(zoom - 0.25)} aria-label="Alejar">
          <Minus className="h-4 w-4" />
        </button>
        <input
          type="range"
          min={minZoom}
          max={4}
          step={0.01}
          value={zoom}
          onChange={(e) => zoomTo(Number(e.target.value))}
          aria-label="Zoom"
          className="h-11 min-w-0 flex-1 accent-[var(--color-ink)]"
        />
        <button type="button" className="btn-ghost w-11 shrink-0 px-0" onClick={() => zoomTo(zoom + 0.25)} aria-label="Acercar">
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          className="btn-ghost w-11 shrink-0 px-0"
          title="Centrar"
          aria-label="Centrar"
          onClick={reset}
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <p className="text-[13px] text-ink-2">
        {circle
          ? "Tu logo conserva su forma. Puedes acercar para recortar orillas o alejar para darle aire; lo que sobra queda transparente."
          : "Arrastra la foto para acomodarla y acerca con la barra. Lo que queda en el cuadro es lo que verá el comensal."}
      </p>
      <div className="flex gap-2">
        <button type="button" className="btn-primary" onClick={confirm} disabled={!nat || busy}>
          {busy ? "Subiendo…" : "Usar esta foto"}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
