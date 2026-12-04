import { Bars, HBars } from "@/components/admin/charts";
import { CountUp, Stagger, StaggerItem } from "@/components/motion/reveal";
import { SegmentedLinks } from "@/components/ui/segmented";
import { BUTTON_LABELS, SOCIAL_LABELS } from "@/lib/domain/constants";
import { lastDayKeys } from "@/lib/domain/dates";
import { summarize } from "@/lib/domain/stats";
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

function Empty() {
  return <p className="text-[15px] text-ink-2">Todavía no hay visitas en este rango. Aparecen en cuanto alguien toca una tarjeta o abre tu enlace.</p>;
}
