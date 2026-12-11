import { Bars, HBars } from "@/components/admin/charts";
import { CountUp, Stagger, StaggerItem } from "@/components/motion/reveal";
import { SegmentedLinks } from "@/components/ui/segmented";
import { BUTTON_LABELS, SOCIAL_LABELS } from "@/lib/domain/constants";
import { lastDayKeys } from "@/lib/domain/dates";
import { summarize } from "@/lib/domain/stats";
import { promoTag } from "@/lib/domain/promotions";
import type { ButtonKey, SocialKey } from "@/lib/domain/types";
import { getStats } from "@/lib/server/db";
import { requireOwner } from "@/lib/server/session";

export const metadata = { title: "Estadísticas" };

const RANGES = [7, 30, 90] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { tenant } = await requireOwner();
  const r = Number((await searchParams).r);
  const range = (RANGES as readonly number[]).includes(r) ? r : 7;
  const days = lastDayKeys(range);
  const s = summarize(days, await getStats(tenant.id, days[0]));
  const peak = s.byHour.indexOf(Math.max(...s.byHour));

  return (
    <Stagger className="mx-auto max-w-[1180px] space-y-2.5">
      <StaggerItem className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Estadísticas</h1>
          <p className="mt-1 text-[15px] text-ink-2">Solo contamos visitas y toques; nunca datos de tus comensales. Personas: cada celular cuenta una vez al día.</p>
        </div>
        <SegmentedLinks label="Rango" items={RANGES.map((n) => ({ href: `/admin/estadisticas?r=${n}`, label: `${n} días`, active: n === range }))} />
      </StaggerItem>

      <StaggerItem as="section" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Tile label="Visitas" value={<CountUp value={s.total} />} />
        <Tile label="Personas (aprox.)" value={<CountUp value={s.people} />} />
        <Tile label="Por tarjeta (NFC + QR)" value={<CountUp value={s.bySource.nfc + s.bySource.qr} />} />
        <Tile label="Hora más fuerte" value={s.total ? `${String(peak).padStart(2, "0")}:00` : "—"} />
      </StaggerItem>

      <StaggerItem as="section" className="panel p-3.5">
        <h2 className="font-semibold">Avisos y promociones</h2>
        <p className="mt-1 text-[14px] text-ink-2">Vistas: cuántas veces se mostró a alguien. Toques: cuántos lo abrieron para ver el producto.</p>
        <Highlights
          rows={[
            ...[...new Set([...(tenant.announcements ?? []).map((a) => a.id), ...Object.keys(s.ann)])].map((id) => {
              const a = tenant.announcements?.find((x) => x.id === id);
              return { id: `a-${id}`, kind: "Aviso", name: a ? a.title || "Aviso sin título" : "Aviso que ya borraste", gone: !a, ...(s.ann[id] ?? { v: 0, t: 0 }) };
            }),
            ...[...new Set([...(tenant.promotions ?? []).map((p) => p.id), ...Object.keys(s.promo)])].map((id) => {
              const p = tenant.promotions?.find((x) => x.id === id);
              return { id: `p-${id}`, kind: "Promoción", name: p ? (p.title ? `${p.title} · ${promoTag(p)}` : promoTag(p)) : "Promoción que ya borraste", gone: !p, ...(s.promo[id] ?? { v: 0, t: 0 }) };
            }),
          ]}
        />
      </StaggerItem>

      <StaggerItem as="section" className="panel p-3.5">
        <h2 className="mb-3.5 font-semibold">Visitas por día</h2>
        {s.total ? (
          <Bars data={s.byDay.map((d) => ({ label: d.date, value: d.visits }))} label="Día" kind="day" tickEvery={range === 7 ? 1 : range === 30 ? 5 : 15} />
        ) : (
          <Empty />
        )}
      </StaggerItem>

      <StaggerItem as="section" className="panel p-3.5">
        <h2 className="mb-3.5 font-semibold">Visitas por hora</h2>
        {s.total ? (
          <Bars data={s.byHour.map((v, h) => ({ label: `${String(h).padStart(2, "0")}:00`, value: v }))} label="Hora" tickEvery={3} />
        ) : (
          <Empty />
        )}
      </StaggerItem>

      <div className="grid gap-3 md:grid-cols-2">
        <StaggerItem as="section" className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Por mesa</h2>
          <HBars rows={s.byTable.map((t) => ({ label: t.table === "link" ? "Enlace directo" : `Mesa ${t.table}`, value: t.visits }))} />
        </StaggerItem>
        <StaggerItem as="section" className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Cómo llegaron</h2>
          <HBars rows={[
            { label: "Tarjeta NFC", value: s.bySource.nfc },
            { label: "QR de la tarjeta", value: s.bySource.qr },
            { label: "Enlace o redes", value: s.bySource.link },
          ]} />
        </StaggerItem>
        <StaggerItem as="section" className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Clics en botones</h2>
          <HBars rows={(Object.keys(s.clicks) as ButtonKey[]).map((k) => ({ label: BUTTON_LABELS[k], value: s.clicks[k] }))} />
        </StaggerItem>
        <StaggerItem as="section" className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Clics en redes</h2>
          <HBars rows={(Object.keys(s.social) as SocialKey[]).map((k) => ({ label: SOCIAL_LABELS[k], value: s.social[k] }))} />
        </StaggerItem>
      </div>
    </Stagger>
  );
}

function Tile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="panel p-3.5">
      <p className="truncate text-[13px] text-ink-2 sm:text-sm">{label}</p>
      <p className="num mt-1 text-[24px] font-medium leading-none sm:text-[30px]">{value}</p>
    </div>
  );
}

function Highlights({ rows }: { rows: { id: string; kind: string; name: string; gone: boolean; v: number; t: number }[] }) {
  const list = rows.filter((r) => !r.gone || r.v || r.t).sort((a, b) => b.v - a.v || b.t - a.t);
  if (!list.length) return <p className="mt-3 text-[15px] text-ink-2">Aún no tienes avisos ni promociones. Créalos en Página y en Carta; aquí verás cuánta gente los ve y los toca.</p>;
  const pct = (r: { v: number; t: number }) => (r.v ? `${Math.round((r.t / r.v) * 100)}` : "—");
  return (
    <>
      {/* Celular: una fila por aviso, con los números abajo (una tabla no cabe sin desplazarse de lado). */}
      <ul className="mt-3 divide-y divide-line sm:hidden">
        {list.map((r) => (
          <li key={r.id} className="py-3">
            <p className={r.gone ? "text-ink-2" : "font-medium"}>
              {r.name} <span className="text-[13px] font-normal text-ink-3">{r.kind}</span>
            </p>
            <p className="mt-1 text-[14px] text-ink-2">
              <span className="num text-ink">{r.v}</span> vistas · <span className="num text-ink">{r.t}</span> toques{r.v ? ` · ${pct(r)} de cada 100` : ""}
            </p>
          </li>
        ))}
      </ul>
      <table className="mt-3 hidden w-full text-left text-[15px] sm:table">
        <thead className="text-[13px] text-ink-2">
          <tr className="border-b border-line">
            <th className="py-2 pr-3 font-medium">Nombre</th>
            <th className="py-2 pr-3 text-right font-medium">Vistas</th>
            <th className="py-2 pr-3 text-right font-medium">Toques</th>
            <th className="py-2 text-right font-medium">De cada 100</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} className="border-b border-line last:border-0">
              <td className="py-2.5 pr-3">
                <span className={r.gone ? "text-ink-2" : "font-medium"}>{r.name}</span>
                <span className="ml-2 text-[13px] text-ink-3">{r.kind}</span>
              </td>
              <td className="num py-2.5 pr-3 text-right">{r.v}</td>
              <td className="num py-2.5 pr-3 text-right">{r.t}</td>
              <td className="num py-2.5 text-right text-ink-2">{pct(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Empty() {
  return <p className="text-[15px] text-ink-2">Todavía no hay visitas en este rango. Aparecen en cuanto alguien toca una tarjeta o abre tu enlace.</p>;
}
