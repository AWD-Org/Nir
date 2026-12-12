"use client";

import QRCode from "qrcode";
import { Check, Copy, MonitorSmartphone, Pause, Play, ShieldOff } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { disableBoard, newBoardLink, saveOrdering, setOrderingPaused } from "@/app/admin/orders-actions";
import { Working } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useBusy } from "@/lib/client/use-busy";
import { formatPrice } from "@/lib/domain/money";
import { MODE_LABEL, STATUS_LABEL } from "@/lib/domain/orders";
import type { Order, OrderMode, OrderingConfig } from "@/lib/domain/types";

const MODES: { id: OrderMode; body: string; soon?: boolean }[] = [
  { id: "inperson", body: "Piden desde la mesa o el mostrador y pagan como siempre. Ideal para empezar." },
  { id: "tab", body: "Cada mesa abre su cuenta: piden varias rondas y al final piden la cuenta desde el celular." },
  { id: "prepay", body: "Pagan con tarjeta al pedir. Para mostrador, cafés y barras.", soon: true },
];

const time = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

export function OrdersLocked({ plan, business, email }: { plan: string; business: string; email: string }) {
  const mail = `mailto:${email}?subject=${encodeURIComponent(`Quiero ${plan} para ${business}`)}`;
  return (
    <section className="panel anim-rise mx-auto max-w-[900px] p-5 sm:p-7">
      <h1 className="font-display text-[30px] leading-[1.04] sm:text-[38px]">Que pidan desde la mesa</h1>
      <p className="mt-3 max-w-[56ch] text-[16px] text-ink-2">
        Tus clientes eligen en la carta, agregan a su pedido y lo mandan desde su celular. Llega a una pantalla en tu cocina o barra, con sonido y ticket para imprimir.
      </p>
      <ul className="mt-6 space-y-3 text-[15px]">
        {[
          "La mesa se detecta sola con la tarjeta NFC: nadie tiene que decir dónde está sentado.",
          "Los precios y promociones los calcula Nir®: nadie puede cambiarlos desde su celular.",
          "Cuenta abierta por mesa: piden varias rondas y piden la cuenta sin levantar la mano.",
          "Tú decides si cada pedido pasa directo a cocina o primero lo aprueba tu equipo.",
        ].map((t) => (
          <li key={t} className="flex gap-3">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-ok" />
            {t}
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href={mail} className="btn-primary">
          Quiero activarlo
        </a>
        <p className="text-[14px] text-ink-2">Disponible en el plan {plan}.</p>
      </div>
    </section>
  );
}

export function OrdersPanel({
  initial,
  board,
  today,
  canEdit,
  readOnly,
}: {
  initial: OrderingConfig;
  board: { active: boolean; createdAt: string | null };
  today: { totals: { count: number; cents: number }; recent: Order[]; openTabs: number };
  canEdit: boolean;
  readOnly: boolean;
}) {
  const [cfg, setCfg] = useState<OrderingConfig>(initial);
  const [saved, setSaved] = useState<OrderingConfig>(initial);
  const [busy, run] = useBusy();
  const dirty = JSON.stringify({ ...cfg, paused: false }) !== JSON.stringify({ ...saved, paused: false });
  const set = (p: Partial<OrderingConfig>) => setCfg((c) => ({ ...c, ...p }));

  const save = () =>
    run(async () => {
      const r = await saveOrdering({ ...cfg, paused: saved.paused });
      if (!r.ok) return void toast.error(r.error);
      setSaved({ ...cfg, paused: saved.paused });
      toast.success(cfg.active ? "Pedidos activos en tu página" : "Guardado. Tus clientes no pueden pedir desde la carta.");
    });

  const togglePause = () =>
    run(async () => {
      const next = !saved.paused;
      const r = await setOrderingPaused(next);
      if (!r.ok) return void toast.error(r.error);
      setSaved((s) => ({ ...s, paused: next }));
      setCfg((c) => ({ ...c, paused: next }));
      toast.success(next ? "Pedidos en pausa: la carta se ve, pero no se puede pedir" : "Pedidos reanudados");
    });

  return (
    <div className="mx-auto max-w-[1180px] space-y-3">
      <div className="anim-rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Pedidos</h1>
          <p className="mt-1 text-[15px] text-ink-2">Tus clientes piden desde la carta; tú los recibes en la pantalla de comandas.</p>
        </div>
        {saved.active && !readOnly && (
          <button type="button" onClick={togglePause} disabled={busy} className={saved.paused ? "btn-primary" : "btn-secondary"}>
            {saved.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {saved.paused ? "Reanudar pedidos" : "Pausar pedidos"}
          </button>
        )}
      </div>

      {saved.paused && saved.active && (
        <p className="rounded-xl bg-warn-tint px-4 py-3 text-[15px] text-warn" role="status">
          Pedidos en pausa: tu carta se ve, pero nadie puede pedir hasta que los reanudes.
        </p>
      )}

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3" aria-label="Hoy">
        <Tile label="Pedidos hoy" value={today.totals.count} />
        <Tile label="Vendido hoy" value={formatPrice(today.totals.cents)} />
        <Tile label="Cuentas abiertas" value={today.openTabs} className="col-span-2 sm:col-span-1" />
      </section>

      <section className="panel anim-rise p-3.5 sm:p-5" aria-labelledby="ord-config">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ord-config" className="text-lg font-semibold">
              Cómo piden tus clientes
            </h2>
            <p className="mt-1 text-[15px] text-ink-2">{cfg.active ? "Encendido: en tu carta aparece el botón para agregar al pedido." : "Apagado: tu carta solo se puede ver."}</p>
          </div>
          <Switch checked={cfg.active} onCheckedChange={(v) => set({ active: v })} label="Recibir pedidos desde la carta" disabled={!canEdit} />
        </div>

        <fieldset disabled={!canEdit} className="mt-5 min-w-0">
          <legend className="text-[15px] font-medium">Modo</legend>
          <div className="mt-2 grid gap-2 md:grid-cols-3">
            {MODES.map((m) => {
              const on = cfg.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={m.soon}
                  onClick={() => set({ mode: m.id })}
                  className={`flex min-h-[112px] flex-col rounded-xl border-2 p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${on ? "border-brand bg-brand-tint" : "border-line bg-surface hover:border-line-2"}`}
                >
                  <span className="flex items-center justify-between gap-2 text-[16px] font-semibold">
                    {MODE_LABEL[m.id]}
                    {m.soon && <span className="rounded-full bg-paper px-2 py-0.5 text-[12px] font-medium text-ink-2">Muy pronto</span>}
                  </span>
                  <span className="mt-1 text-[14px] text-ink-2">{m.body}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-2">
            <Row title="Aprobar cada pedido" body="Tu equipo lo revisa antes de que pase a cocina. Útil si temes pedidos de broma." checked={cfg.approval} onChange={(v) => set({ approval: v })} />
            <Row title="Pedir nombre si no hay mesa" body="Para mostrador o para llevar: así los llaman cuando su pedido está listo." checked={cfg.askName} onChange={(v) => set({ askName: v })} />
          </div>
        </fieldset>

        {canEdit && (
          <div className="mt-5 flex justify-end border-t border-line pt-3">
            <button type="button" className="btn-primary" disabled={busy || !dirty} onClick={save}>
              {busy && <Working />}
              Guardar
            </button>
          </div>
        )}
      </section>

      <BoardLink initial={board} disabled={readOnly} />

      <section className="panel anim-rise p-3.5 sm:p-5" aria-labelledby="ord-today">
        <h2 id="ord-today" className="text-lg font-semibold">
          Pedidos de hoy
        </h2>
        {today.recent.length === 0 ? (
          <p className="mt-3 rounded-xl bg-paper px-4 py-6 text-center text-[15px] text-ink-2">Aún no hay pedidos hoy. Aparecen aquí y en la pantalla de comandas.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {today.recent.map((o) => (
              <li key={o.id} className="flex items-baseline gap-3 py-2.5 text-[15px]">
                <span className="w-12 shrink-0 font-semibold">#{o.number}</span>
                <span className="min-w-0 flex-1 truncate">
                  {o.table !== null ? `Mesa ${o.table}` : o.label || "Sin mesa"} · {o.lines.map((l) => `${l.qty} ${l.name}`).join(", ")}
                </span>
                <span className="shrink-0 text-ink-2">{STATUS_LABEL[o.status]}</span>
                <span className="hidden w-20 shrink-0 text-right sm:inline">{formatPrice(o.totalCents)}</span>
                <span className="hidden shrink-0 whitespace-nowrap text-right text-ink-3 sm:inline">{time(o.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Row({ title, body, checked, onChange }: { title: string; body: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl bg-paper px-3.5 py-3">
      <div>
        <p className="text-[15px] font-medium">{title}</p>
        <p className="text-[14px] text-ink-2">{body}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} label={title} tone="brand" />
    </div>
  );
}

function Tile({ label, value, className = "" }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={`panel anim-rise p-3.5 ${className}`}>
      <p className="truncate text-[13px] text-ink-2 sm:text-sm">{label}</p>
      <p className="num mt-1 text-[24px] font-medium leading-none sm:text-[30px]">{value}</p>
    </div>
  );
}

function BoardLink({ initial, disabled }: { initial: { active: boolean; createdAt: string | null }; disabled: boolean }) {
  const [active, setActive] = useState(initial.active);
  const [link, setLink] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, run] = useBusy();
  useEffect(() => {
    if (!link) return setQr(null);
    QRCode.toDataURL(link, { width: 480, margin: 1, errorCorrectionLevel: "M" }).then(setQr);
  }, [link]);
  const create = () =>
    run(async () => {
      const r = await newBoardLink();
      if (!r.ok || !r.data) return void toast.error(r.ok ? "No se pudo crear el enlace." : r.error);
      setLink(`${location.origin}/comandas#${r.data.token}`);
      setActive(true);
    });
  const off = () =>
    run(async () => {
      const r = await disableBoard();
      if (!r.ok) return void toast.error(r.error);
      setActive(false);
      setLink(null);
      toast.success("Pantalla de comandas desactivada");
    });
  return (
    <section className="panel anim-rise p-3.5 sm:p-5" aria-labelledby="ord-board">
      <h2 id="ord-board" className="flex items-center gap-2 text-lg font-semibold">
        <MonitorSmartphone className="h-5 w-5" /> Pantalla de comandas
      </h2>
      <p className="mt-1 text-[15px] text-ink-2">Ábrela en una tableta en la cocina o la barra: suena con cada pedido, los avanzas con un toque e imprimes el ticket.</p>
      {link ? (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
          {qr && <img src={qr} alt="Código para abrir la pantalla de comandas" className="h-36 w-36 shrink-0 rounded-lg border border-line bg-white p-1" />}
          <div className="min-w-0 text-[14px]">
            <p className="text-ink-2">Escanéalo con la tableta o mándale el enlace. Queda guardado ahí.</p>
            <p className="mt-2 rounded-lg bg-warn-tint px-3 py-2 text-warn">Quien tenga este enlace ve y mueve los pedidos: no lo compartas fuera de tu equipo.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  } catch {}
                }}
              >
                {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copiado" : "Copiar enlace"}
              </button>
              <a href={link} target="_blank" rel="noopener" className="btn-secondary">
                Abrir aquí
              </a>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-[14px] text-ink-2">{active ? `Activa${initial.createdAt ? ` desde el ${new Date(initial.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}` : ""}.` : "Aún no hay pantalla de comandas."}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={active ? "btn-secondary" : "btn-primary"} onClick={create} disabled={busy || disabled}>
          {busy && <Working />}
          {active ? "Crear enlace nuevo" : "Crear pantalla de comandas"}
        </button>
        {active && (
          <button type="button" className="btn-ghost" onClick={off} disabled={busy || disabled}>
            <ShieldOff className="h-4 w-4" /> Desactivar
          </button>
        )}
      </div>
    </section>
  );
}
