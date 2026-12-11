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
  /** Texto completo: "Abierto · cierra a las 23:00", "Cerrado · abre mañana a las 13:00". */
  label: string;
  /** Lo que va junto a "Abierto"/"Cerrado", corto: "Hasta las 23:00", "Cierra en 20 min", "Abre mañana 13:00". */
  detail: string;
}

/**
 * Si el negocio está abierto en este momento según su horario. Un turno que cierra
 * después de medianoche ("18:00" a "02:00") cuenta hasta la madrugada del día siguiente.
 */
export function openStatus(s: WeekSchedule, now: Date, tz = TIMEZONE): OpenStatus {
  const { dow, min } = zoned(now, tz);
  const today = s[DAY_KEYS[dow]] ?? [];
  const yesterday = s[DAY_KEYS[(dow + 6) % 7]] ?? [];
  const isOpen = (close: string, left: number): OpenStatus => ({
    open: true,
    label: `Abierto · cierra a ${at(close)}`,
    detail: left <= 60 ? `Cierra en ${left} min` : `Hasta ${at(close)}`,
  });

  // Turno de ayer que sigue abierto pasada la medianoche.
  for (const r of yesterday) {
    if (crosses(r) && min < toMin(r.close)) return isOpen(r.close, toMin(r.close) - min);
  }
  for (const r of today) {
    const o = toMin(r.open);
    const c = toMin(r.close);
    if (crosses(r) ? min >= o : min >= o && min < c) return isOpen(r.close, (crosses(r) ? c + 1440 : c) - min);
  }
  // Siguiente apertura: hoy más tarde o en los próximos 7 días.
  const later = today.map((r) => toMin(r.open)).filter((o) => o > min).sort((a, b) => a - b)[0];
  if (later !== undefined) {
    const t = fromMin(later);
    return { open: false, label: `Cerrado · abre hoy a ${at(t)}`, detail: later - min <= 60 ? `Abre en ${later - min} min` : `Abre hoy ${t}` };
  }
  for (let k = 1; k <= 7; k++) {
    const d = (dow + k) % 7;
    const first = (s[DAY_KEYS[d]] ?? []).map((r) => toMin(r.open)).sort((a, b) => a - b)[0];
    if (first !== undefined) {
      const when = k === 1 ? "mañana" : `el ${DAY_LABELS[DAY_KEYS[d]].toLowerCase()}`;
      return { open: false, label: `Cerrado · abre ${when} a ${at(fromMin(first))}`, detail: `Abre ${when} ${fromMin(first)}` };
    }
  }
  return { open: false, label: "Cerrado", detail: "" };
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
/** Lo que comparten avisos y promociones para decidir cuándo se ven. */
export type ScheduleWindow = Pick<Announcement, "enabled" | "startDate" | "endDate" | "days" | "from" | "to">;

/** Sin fechas, días ni horas: siempre vigente (se puede pintar desde el servidor). */
export const alwaysOn = (a: ScheduleWindow) => a.enabled && !a.startDate && !a.endDate && !a.days.length && !a.from && !a.to;

export function announcementLive(a: ScheduleWindow, now: Date, tz = TIMEZONE): boolean {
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
export function announcementExpired(a: ScheduleWindow, now: Date, tz = TIMEZONE): boolean {
  return !!a.endDate && zoned(now, tz).ymd > a.endDate;
}

/** Resumen de cuándo se ve un aviso, para el panel. */
export function announcementWhen(a: ScheduleWindow): string {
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

/** Un horario como lo piensa el dueño: unos días con la misma hora ("Vie a dom, 19:00 a 01:00"). */
export interface ScheduleRule {
  days: DayKey[];
  open: string;
  close: string;
}

/** Semana → reglas: junta los días que comparten el mismo turno. */
export function toRules(s: WeekSchedule): ScheduleRule[] {
  const byRange = new Map<string, ScheduleRule>();
  for (const d of WEEK_ORDER) {
    for (const r of s[d] ?? []) {
      const k = `${r.open}-${r.close}`;
      const rule = byRange.get(k) ?? { days: [], open: r.open, close: r.close };
      rule.days.push(d);
      byRange.set(k, rule);
    }
  }
  return [...byRange.values()];
}

/** Reglas → semana. Los turnos de cada día quedan ordenados por hora de apertura. */
export function fromRules(rules: ScheduleRule[]): WeekSchedule {
  const s = emptySchedule();
  for (const r of rules) for (const d of r.days) s[d].push({ open: r.open, close: r.close });
  for (const d of DAY_KEYS) s[d].sort((a, b) => toMin(a.open) - toMin(b.open));
  return s;
}

const DAY_TOKENS: [RegExp, DayKey][] = [
  [/^lun/, "mon"],
  [/^mar/, "tue"],
  [/^mie/, "wed"],
  [/^jue/, "thu"],
  [/^vie/, "fri"],
  [/^sab/, "sat"],
  [/^dom/, "sun"],
];

/**
 * Lee un horario escrito a mano del tipo "Viernes a Domingo, 7:00 pm - 1:00 am" o
 * "Mar a dom, 13:00 a 01:00". Solo entiende un grupo de días con un turno; si el texto
 * dice algo más complicado devuelve null (mejor no adivinar).
 */
export function parseHoursText(text: string): ScheduleRule | null {
  const t = text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const times = [...t.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|hrs?\b|h\b)?/g)].filter((m) => m[2] || m[3]);
  if (times.length !== 2) return null;
  const hhmm = (m: RegExpMatchArray): string | null => {
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0);
    const suf = (m[3] ?? "").replace(/[\s.]/g, "");
    if (suf === "pm" && h < 12) h += 12;
    if (suf === "am" && h === 12) h = 0;
    if (h > 23 || min > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  };
  const open = hhmm(times[0]);
  const close = hhmm(times[1]);
  if (!open || !close || open === close) return null;

  const before = t.slice(0, times[0].index);
  let days: DayKey[] = [];
  if (/diario|todos los dias|toda la semana/.test(before)) days = [...WEEK_ORDER];
  else {
    const words = [...before.matchAll(/[a-z]+/g)];
    const found: { key: DayKey; at: number; end: number }[] = [];
    for (const w of words) {
      const hit = DAY_TOKENS.find(([re]) => re.test(w[0]));
      if (hit) found.push({ key: hit[1], at: w.index!, end: w.index! + w[0].length });
    }
    if (!found.length) return null;
    for (let i = 0; i < found.length; i++) {
      const next = found[i + 1];
      if (next && /^\s*(a|al|-|–)\s*$/.test(before.slice(found[i].end, next.at))) {
        // Rango: "vie a dom" (puede dar la vuelta a la semana).
        const a = WEEK_ORDER.indexOf(found[i].key);
        const b = WEEK_ORDER.indexOf(next.key);
        for (let k = a; ; k = (k + 1) % 7) {
          days.push(WEEK_ORDER[k]);
          if (k === b) break;
        }
        i++;
      } else days.push(found[i].key);
    }
  }
  days = WEEK_ORDER.filter((d) => days.includes(d));
  return days.length ? { days, open, close } : null;
}
