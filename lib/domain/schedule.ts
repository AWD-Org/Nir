import { TIMEZONE } from "./constants";
import type { Announcement, DayKey, TimeRange, WeekSchedule } from "./types";

/** Domingo primero, como Date.getDay(). */
export const DAY_KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
export const DAY_LABELS: Record<DayKey, string> = {
  sun: "Domingo",
  mon: "Lunes",
  tue: "Martes",
  wed: "Miércoles",
  thu: "Jueves",
  fri: "Viernes",
  sat: "Sábado",
};
export const DAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
/** Orden en que se muestra la semana (lunes primero). */
export const WEEK_ORDER: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fromMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function emptySchedule(): WeekSchedule {
  return { sun: [], mon: [], tue: [], wed: [], thu: [], fri: [], sat: [] };
}

/** Día de la semana, minutos desde medianoche y fecha YYYY-MM-DD en la zona del negocio. */
export function zoned(now: Date, tz = TIMEZONE): { dow: number; min: number; ymd: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { dow, min: Number(parts.hour) * 60 + Number(parts.minute), ymd: `${parts.year}-${parts.month}-${parts.day}` };
}

const crosses = (r: TimeRange) => toMin(r.close) <= toMin(r.open);

export function hasSchedule(s: WeekSchedule | null | undefined): s is WeekSchedule {
  return !!s && DAY_KEYS.some((d) => (s[d]?.length ?? 0) > 0);
}

export interface OpenStatus {
  open: boolean;
  /** Texto corto: "Abierto · cierra a las 23:00", "Cerrado · abre mañana a las 13:00". */
  label: string;
}

/**
 * Si el negocio está abierto en este momento según su horario. Un turno que cierra
 * después de medianoche ("18:00" a "02:00") cuenta hasta la madrugada del día siguiente.
 */
export function openStatus(s: WeekSchedule, now: Date, tz = TIMEZONE): OpenStatus {
  const { dow, min } = zoned(now, tz);
  const today = s[DAY_KEYS[dow]] ?? [];
  const yesterday = s[DAY_KEYS[(dow + 6) % 7]] ?? [];

  // Turno de ayer que sigue abierto pasada la medianoche.
  for (const r of yesterday) {
    if (crosses(r) && min < toMin(r.close)) return { open: true, label: `Abierto · cierra a ${at(r.close)}` };
  }
  for (const r of today) {
    const o = toMin(r.open);
    const c = toMin(r.close);
    if (crosses(r) ? min >= o : min >= o && min < c) return { open: true, label: `Abierto · cierra a ${at(r.close)}` };
  }
  // Siguiente apertura: hoy más tarde o en los próximos 7 días.
  const later = today.map((r) => toMin(r.open)).filter((o) => o > min).sort((a, b) => a - b)[0];
  if (later !== undefined) return { open: false, label: `Cerrado · abre hoy a ${at(fromMin(later))}` };
  for (let k = 1; k <= 7; k++) {
    const d = (dow + k) % 7;
    const first = (s[DAY_KEYS[d]] ?? []).map((r) => toMin(r.open)).sort((a, b) => a - b)[0];
    if (first !== undefined) {
      const when = k === 1 ? "mañana" : `el ${DAY_LABELS[DAY_KEYS[d]].toLowerCase()}`;
      return { open: false, label: `Cerrado · abre ${when} a ${at(fromMin(first))}` };
    }
  }
  return { open: false, label: "Cerrado" };
}

/** "a la 01:00" / "a las 13:00". */
function at(t: string): string {
  return `${t.startsWith("01:") ? "la" : "las"} ${t}`;
}

/** "13:00 a 23:00 y 18:00 a 02:00" o "Cerrado". */
export function dayText(ranges: TimeRange[] | undefined): string {
  if (!ranges?.length) return "Cerrado";
  return ranges.map((r) => `${r.open} a ${r.close}`).join(" y ");
}

/** El aviso se muestra en este momento (fechas, días y horas en la zona del negocio). */
export function announcementLive(a: Announcement, now: Date, tz = TIMEZONE): boolean {
  if (!a.enabled) return false;
  const { dow, min, ymd } = zoned(now, tz);
  if (a.startDate && ymd < a.startDate) return false;
  if (a.endDate && ymd > a.endDate) return false;
  if (a.from && a.to) {
    const f = toMin(a.from);
    const t = toMin(a.to);
    if (t > f) {
      if (a.days.length && !a.days.includes(dow)) return false;
      return min >= f && min < t;
    }
    // Pasa de medianoche: la parte de madrugada pertenece al día anterior.
    if (min >= f) return !a.days.length || a.days.includes(dow);
    if (min < t) return !a.days.length || a.days.includes((dow + 6) % 7);
    return false;
  }
  return !a.days.length || a.days.includes(dow);
}

/** Un aviso ya vencido (su última fecha pasó) no vale la pena publicarlo. */
export function announcementExpired(a: Announcement, now: Date, tz = TIMEZONE): boolean {
  return !!a.endDate && zoned(now, tz).ymd > a.endDate;
}

/** Resumen de cuándo se ve un aviso, para el panel. */
export function announcementWhen(a: Announcement): string {
  const parts: string[] = [];
  if (a.startDate && a.endDate) parts.push(`del ${short(a.startDate)} al ${short(a.endDate)}`);
  else if (a.startDate) parts.push(`desde el ${short(a.startDate)}`);
  else if (a.endDate) parts.push(`hasta el ${short(a.endDate)}`);
  if (a.days.length && a.days.length < 7) parts.push([...a.days].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)).map((d) => DAY_SHORT[d]).join(", "));
  if (a.from && a.to) parts.push(`${a.from} a ${a.to}`);
  return parts.length ? parts.join(" · ") : "Siempre";
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function short(ymd: string): string {
  return `${Number(ymd.slice(8, 10))} ${MONTHS[Number(ymd.slice(5, 7)) - 1]}`;
}

const SHORT_BY_KEY: Record<DayKey, string> = { sun: "Dom", mon: "Lun", tue: "Mar", wed: "Mié", thu: "Jue", fri: "Vie", sat: "Sáb" };

/** Horario compacto para imprimir: "Lun cerrado · Mar a jue 13:00 a 01:00 · Vie 13:00 a 17:00 y 19:00 a 02:00". */
export function weekSummary(s: WeekSchedule): string {
  const groups: { from: DayKey; to: DayKey; text: string }[] = [];
  for (const d of WEEK_ORDER) {
    const text = s[d]?.length ? dayText(s[d]) : "cerrado";
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.to = d;
    else groups.push({ from: d, to: d, text });
  }
  return groups
    .map((g) => {
      const days = g.from === g.to ? SHORT_BY_KEY[g.from] : `${SHORT_BY_KEY[g.from]} a ${SHORT_BY_KEY[g.to].toLowerCase()}`;
      return `${days} ${g.text}`;
    })
    .join(" · ");
}
