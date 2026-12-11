"use client";

import { Field } from "@/components/ui/field";
import { DAY_SHORT, type ScheduleWindow } from "@/lib/domain/schedule";

/** Lunes primero. */
const DAY_PICK = [1, 2, 3, 4, 5, 6, 0];

type When = Omit<ScheduleWindow, "enabled">;

/** Fechas, días y horas opcionales (avisos y promociones). */
export function WhenFields({ value, onChange }: { value: When; onChange: (patch: Partial<When>) => void }) {
  const timed = !!(value.from || value.to);
  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2">
        <Field type="date" label="Desde" value={value.startDate ?? ""} onChange={(e) => onChange({ startDate: e.target.value || null })} />
        <Field type="date" label="Hasta" value={value.endDate ?? ""} onChange={(e) => onChange({ endDate: e.target.value || null })} />
      </div>
      <div>
        <span className="label">Días (ninguno = todos)</span>
        <div className="flex flex-wrap gap-1.5">
          {DAY_PICK.map((dw) => {
            const on = value.days.includes(dw);
            return (
              <button
                key={dw}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ days: on ? value.days.filter((x) => x !== dw) : [...value.days, dw].sort() })}
                className={`min-h-11 min-w-11 rounded-full border px-2 text-sm ${on ? "border-ink bg-ink text-white" : "border-line-2 bg-surface hover:border-ink"}`}
              >
                {DAY_SHORT[dw]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field type="time" label="De" value={value.from ?? ""} onChange={(e) => onChange({ from: e.target.value || null })} />
        <Field type="time" label="A" value={value.to ?? ""} onChange={(e) => onChange({ to: e.target.value || null })} />
      </div>
      {timed && (
        <button type="button" className="min-h-11 text-sm font-medium text-brand-strong hover:underline" onClick={() => onChange({ from: null, to: null })}>
          Quitar horas (todo el día)
        </button>
      )}
    </div>
  );
}
