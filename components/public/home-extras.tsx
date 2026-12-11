"use client";

import { useEffect, useId, useState } from "react";
import { announcementLive, DAY_KEYS, DAY_LABELS, dayText, openStatus, WEEK_ORDER, zoned } from "@/lib/domain/schedule";
import type { Announcement, WeekSchedule } from "@/lib/domain/types";

/**
 * La página pública se guarda en caché, así que todo lo que depende de la hora se calcula en el
 * navegador después de montar (y cada minuto), nunca en el servidor.
 */
function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** "Abierto · cierra a las 23:00" con el horario de la semana desplegable. */
export function OpenNow({ schedule }: { schedule: WeekSchedule }) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const panel = useId();
  const status = now ? openStatus(schedule, now) : null;
  const today = now ? DAY_KEYS[zoned(now).dow] : null;
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panel}
        className="-mx-1 flex min-h-11 items-center gap-2 px-1 text-left text-[16px]"
      >
        <span
          aria-hidden
          className="h-2 w-2 shrink-0 rounded-full transition-colors"
          style={{ background: status ? (status.open ? "var(--accent)" : "var(--muted)") : "transparent" }}
        />
        {/* Mientras no hay hora, un texto neutro del mismo alto evita que la página brinque. */}
        <span className={status?.open ? "" : "text-[var(--muted)]"}>{status ? status.label : "Horario"}</span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <dl id={panel} className="anim-fade mt-1 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[15px]">
          {WEEK_ORDER.map((d) => (
            <div key={d} className="contents" style={d === today ? { fontWeight: 600 } : { color: "var(--muted)" }}>
              <dt>{DAY_LABELS[d]}</dt>
              <dd className="tabular-nums">{dayText(schedule[d])}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Sin fechas, días ni horas: se puede pintar desde el servidor sin esperar al reloj. */
const always = (a: Announcement) => a.enabled && !a.startDate && !a.endDate && !a.days.length && !a.from && !a.to;

export function Announcements({
  items,
  preview,
  onOpenItem,
}: {
  items: Announcement[];
  /** En la vista previa del panel se ven todos los avisos encendidos, sin importar la hora. */
  preview: boolean;
  onOpenItem: (id: string) => void;
}) {
  const now = useNow();
  const shown = items.filter((a) => (preview ? a.enabled : now ? announcementLive(a, now) : always(a)));
  if (!shown.length) return null;
  return (
    <section aria-label="Avisos" className="mt-6 flex flex-col gap-3">
      {shown.map((a) => (
        <article
          key={a.id}
          className="anim-fade border px-4 py-3.5"
          style={{ background: "var(--surface)", borderColor: "var(--line)", borderRadius: "min(var(--radius), 18px)" }}
        >
          <h2 className="text-[17px] font-semibold leading-snug">{a.title}</h2>
          {a.body && <p className="mt-1 text-[15px] leading-relaxed text-[var(--muted)]">{a.body}</p>}
          {a.itemId && (
            <button
              type="button"
              onClick={() => onOpenItem(a.itemId!)}
              className="-mx-1 mt-1 flex min-h-11 items-center gap-1 px-1 text-[15px] font-semibold"
              style={{ color: "var(--accent)" }}
            >
              Ver en la carta
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
