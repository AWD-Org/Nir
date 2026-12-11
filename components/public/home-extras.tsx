"use client";

import { useEffect, useId, useState } from "react";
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
 * Avisos del negocio: tarjetas teñidas con el color de acento de la plantilla, título con la
 * tipografía de la marca y, si llevan a un producto, su foto, nombre y precio (toda la tarjeta se toca).
 */
export function Announcements({
  items,
  products,
  img,
  displayClass,
  preview,
  onOpenItem,
}: {
  items: Announcement[];
  products: Record<string, PublicItem>;
  img: (id: string, s: "thumb" | "full") => string;
  displayClass: string;
  /** En la vista previa del panel se ven todos los avisos encendidos, sin importar la hora. */
  preview: boolean;
  onOpenItem: (id: string) => void;
}) {
  const now = useNow();
  const shown = items.filter((a) => (preview ? a.enabled : now ? announcementLive(a, now) : always(a)));
  if (!shown.length) return null;
  return (
    <section aria-label="Avisos" className="mt-6 flex flex-col gap-3">
      {shown.map((a, i) => {
        const item = a.itemId ? products[a.itemId] : undefined;
        const box = {
          background: "color-mix(in srgb, var(--accent) 12%, var(--bg))",
          borderColor: "color-mix(in srgb, var(--accent) 45%, transparent)",
          borderRadius: "min(var(--radius), 18px)",
          "--i": i + 1,
        } as React.CSSProperties;
        const body = (
          <>
            <div className="min-w-0 flex-1">
              <h2
                className={`text-[22px] leading-[1.1] ${displayClass}`}
                style={{ fontFamily: "var(--display)", fontWeight: displayClass ? 800 : 400 }}
              >
                {a.title}
              </h2>
              {a.body && <p className="mt-1.5 text-[15px] leading-snug" style={{ color: "color-mix(in srgb, var(--text) 78%, transparent)" }}>{a.body}</p>}
              {item && (
                <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[15px] font-semibold" style={{ color: "color-mix(in srgb, var(--accent) 78%, var(--text))" }}>
                  <span>{item.name}</span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span aria-hidden>·</span>
                    <span className="tabular-nums">{formatPrice(item.variants.length ? Math.min(...item.variants.map((v) => v.priceCents)) : item.priceCents)}</span>
                    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </span>
                </p>
              )}
            </div>
            {item?.imageId && (
              <img src={img(item.imageId, "thumb")} alt="" className="h-[76px] w-[76px] shrink-0 object-cover" style={{ borderRadius: "min(var(--radius), 12px)" }} />
            )}
          </>
        );
        return item ? (
          <button
            key={a.id}
            type="button"
            onClick={() => onOpenItem(item.id)}
            className="anim-rise flex w-full items-center gap-4 border p-4 text-left transition-transform active:scale-[0.99]"
            style={box}
          >
            {body}
          </button>
        ) : (
          <article key={a.id} className="anim-rise flex items-center gap-4 border p-4" style={box}>
            {body}
          </article>
        );
      })}
    </section>
  );
}
