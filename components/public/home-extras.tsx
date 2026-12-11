"use client";

import { useEffect, useId, useRef, useState } from "react";
import { announcementLive, DAY_KEYS, DAY_LABELS, dayText, openStatus, WEEK_ORDER, zoned } from "@/lib/domain/schedule";
import { formatPrice } from "@/lib/domain/money";
import type { Announcement, PublicItem, WeekSchedule } from "@/lib/domain/types";

/**
 * La página pública se guarda en caché, así que todo lo que depende de la hora se calcula en el
 * navegador después de montar (y cada minuto), nunca en el servidor.
 */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Estado del momento ("Abierto · Hasta las 02:00") en una pastilla; al tocarla, la semana completa. */
export function OpenNow({ schedule }: { schedule: WeekSchedule }) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const panel = useId();
  const status = now ? openStatus(schedule, now) : null;
  const today = now ? DAY_KEYS[zoned(now).dow] : null;
  const radius = "min(var(--radius), 999px)";
  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panel}
        className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-x-2.5 gap-y-0.5 border px-3.5 py-1.5 text-left text-[15px] leading-tight"
        style={{ borderColor: "var(--line)", borderRadius: radius }}
      >
        {/* Antes de conocer la hora del celular se ve "Horario" con el mismo alto: la página no brinca. */}
        <span
          aria-hidden
          className="h-2 w-2 shrink-0 rounded-full transition-colors"
          style={{
            background: status?.open ? "var(--accent)" : "var(--muted)",
            boxShadow: status?.open ? "0 0 0 3px color-mix(in srgb, var(--accent) 28%, transparent)" : undefined,
          }}
        />
        <span className="font-semibold">{status ? (status.open ? "Abierto" : "Cerrado") : "Horario"}</span>
        {status?.detail && <span className="whitespace-nowrap text-[var(--muted)]">{status.detail}</span>}
        <span className="sr-only">. Ver horario de la semana</span>
        <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 shrink-0 text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <dl
          id={panel}
          className="anim-fade mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border px-4 py-3 text-[15px]"
          style={{ borderColor: "var(--line)", borderRadius: "min(var(--radius), 18px)" }}
        >
          {WEEK_ORDER.map((d) => (
            <div key={d} className="contents" style={d === today ? { fontWeight: 600 } : { color: "var(--muted)" }}>
              <dt>{DAY_LABELS[d]}</dt>
              <dd className="text-right tabular-nums">{dayText(schedule[d])}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Sin fechas, días ni horas: se puede pintar desde el servidor sin esperar al reloj. */
const always = (a: Announcement) => a.enabled && !a.startDate && !a.endDate && !a.days.length && !a.from && !a.to;

/**
 * Avisos del negocio. Con foto (propia o del producto al que llevan): la foto a todo lo ancho y el
 * texto encima. Sin foto: tarjeta teñida con el acento y el título en la tipografía de la marca.
 * Si hay varios, se deslizan de lado con puntos de posición.
 */
export function Announcements({
  items,
  products,
  img,
  displayClass,
  preview,
  onOpenItem,
  onSeen,
  onTap,
}: {
  items: Announcement[];
  products: Record<string, PublicItem>;
  img: (id: string, s: "thumb" | "full") => string;
  displayClass: string;
  /** En la vista previa del panel se ven todos los avisos encendidos, sin importar la hora. */
  preview: boolean;
  onOpenItem: (id: string) => void;
  /** Estadísticas: el aviso se mostró / se tocó (solo en la página real). */
  onSeen?: (id: string) => void;
  onTap?: (id: string) => void;
}) {
  const now = useNow();
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const shown = items.filter((a) => (preview ? a.enabled : now ? announcementLive(a, now) : always(a)));
  // Cada aviso en pantalla cuenta una vista por visita (el contador ignora las repetidas).
  const shownIds = shown.map((a) => a.id).join(",");
  useEffect(() => {
    if (!onSeen) return;
    for (const id of shownIds.split(",").filter(Boolean)) onSeen(id);
  }, [shownIds]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown.length) return null;
  const many = shown.length > 1;
  const radius = "min(var(--radius), 20px)";
  const display = { fontFamily: "var(--display)", fontWeight: displayClass ? 800 : 400 } as const;

  return (
    <section aria-label="Avisos" className="mt-6">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth;
          setAt(Math.round(el.scrollLeft / (w + 12)));
        }}
        className={many ? "-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 [scrollbar-width:none]" : ""}
      >
        {shown.map((a, i) => {
          const item = a.itemId ? products[a.itemId] : undefined;
          const photo = a.imageId ?? item?.imageId ?? null;
          const price = item ? (item.variants.length ? Math.min(...item.variants.map((v) => v.priceCents)) : item.priceCents) : 0;
          const link = item && (
            <span
              className="mt-3 inline-flex max-w-full items-center gap-1.5 self-start px-3.5 py-2 text-[14px] font-semibold"
              style={
                photo
                  ? { background: "rgba(255,255,255,.95)", color: "#111", borderRadius: "999px" }
                  : { background: "var(--accent)", color: "var(--bg)", borderRadius: "min(var(--radius), 999px)" }
              }
            >
              <span className="truncate">{item.name}</span>
              <span className="whitespace-nowrap tabular-nums">· {formatPrice(price)}</span>
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <path d="m9 6 6 6-6 6" />
              </svg>
            </span>
          );
          const content = photo ? (
            <div className="relative h-full min-h-[210px] overflow-hidden" style={{ borderRadius: radius, background: "var(--surface)" }}>
              <img src={img(photo, "full")} alt="" loading={i === 0 ? "eager" : "lazy"} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,.78) 100%)" }} />
              <div className="relative flex h-full min-h-[210px] flex-col justify-end p-4 text-white">
                <h2 className={`line-clamp-2 text-[26px] leading-[1.05] ${displayClass}`} style={display}>
                  {a.title}
                </h2>
                {a.body && <p className="mt-1.5 line-clamp-2 text-[15px] leading-snug text-white/90">{a.body}</p>}
                {link}
              </div>
            </div>
          ) : (
            <div
              className="flex h-full min-h-[150px] flex-col justify-end border p-4"
              style={{
                borderRadius: radius,
                borderColor: "color-mix(in srgb, var(--accent) 45%, transparent)",
                background: "linear-gradient(160deg, color-mix(in srgb, var(--accent) 22%, var(--bg)), color-mix(in srgb, var(--accent) 8%, var(--bg)))",
              }}
            >
              <h2 className={`text-[24px] leading-[1.08] ${displayClass}`} style={display}>
                {a.title}
              </h2>
              {a.body && <p className="mt-1.5 text-[15px] leading-snug" style={{ color: "color-mix(in srgb, var(--text) 80%, transparent)" }}>{a.body}</p>}
              {link}
            </div>
          );
          const cls = `anim-rise block text-left ${many ? "w-[86%] shrink-0 snap-start" : "w-full"}`;
          return item ? (
            <button key={a.id} type="button" onClick={() => {
                onTap?.(a.id);
                onOpenItem(item.id);
              }} className={`${cls} transition-transform active:scale-[0.99]`} style={{ "--i": i + 1 } as React.CSSProperties}>
              {content}
            </button>
          ) : (
            <article key={a.id} className={cls} style={{ "--i": i + 1 } as React.CSSProperties}>
              {content}
            </article>
          );
        })}
      </div>
      {many && (
        <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
          {shown.map((a, i) => (
            <span key={a.id} className="h-1.5 rounded-full transition-all" style={{ width: i === at ? 18 : 6, background: i === at ? "var(--accent)" : "var(--line)" }} />
          ))}
        </div>
      )}
    </section>
  );
}
