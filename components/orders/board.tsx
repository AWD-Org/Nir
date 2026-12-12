"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/domain/money";
import { NEXT_STATUS, STATUS_LABEL, tipOf, TIP_SUGGESTIONS, type BillLine } from "@/lib/domain/orders";
import type { Order, OrderMode, OrderStatus, Tab } from "@/lib/domain/types";

const KEY = "nir:comandas";
const POLL_MS = 4000;

type BoardData = {
  rev: number;
  business: string;
  mode: OrderMode;
  approval: boolean;
  paused: boolean;
  active: Order[];
  done: Order[];
  tabs: (Tab & { billAt: string | null })[];
  totals: { count: number; cents: number };
};

function readToken(): string | null {
  try {
    const h = location.hash.slice(1);
    if (h.length >= 20) {
      localStorage.setItem(KEY, h);
      history.replaceState(null, "", location.pathname);
      return h;
    }
    return localStorage.getItem(KEY);
  } catch {
    return location.hash.slice(1) || null;
  }
}

const ago = (iso: string, now: number) => {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : `hace ${Math.floor(m / 60)} h ${m % 60} min`;
};

/** Pitido corto (sin archivos): se oye en la cocina cuando entra un pedido. */
function beep(ctx: AudioContext) {
  const t = ctx.currentTime;
  for (const [i, f] of [880, 1320].entries()) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + i * 0.18);
    g.gain.exponentialRampToValueAtTime(0.4, t + i * 0.18 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(t + i * 0.18);
    o.stop(t + i * 0.18 + 0.17);
  }
}

const COLUMNS: { key: string; title: string; statuses: OrderStatus[] }[] = [
  { key: "pending", title: "Por aprobar", statuses: ["pending"] },
  { key: "new", title: "Nuevos", statuses: ["new"] },
  { key: "preparing", title: "En preparación", statuses: ["preparing"] },
  { key: "ready", title: "Listos", statuses: ["ready"] },
];

const ACTION: Partial<Record<OrderStatus, string>> = { pending: "Aprobar", new: "Empezar", preparing: "Listo", ready: "Entregado" };

/** Pantalla de comandas para la tableta de cocina o barra. Se abre con el enlace del panel; sin cuenta. */
export function OrdersBoard() {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<"boot" | "no-link" | "off" | "ok">("boot");
  const [offMsg, setOffMsg] = useState("");
  const [data, setData] = useState<BoardData | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(false);
  const [tabView, setTabView] = useState<"orders" | "tabs" | "done">("orders");
  const [busy, setBusy] = useState<string | null>(null);
  const [printing, setPrinting] = useState<Order | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const call = useCallback(
    async (body: Record<string, unknown>) => {
      const r = await fetch("/api/comandas", { method: "POST", headers: { "content-type": "application/json", "x-nir-board": token ?? "" }, body: JSON.stringify(body) }).catch(() => null);
      const d = r ? await r.json().catch(() => ({})) : { error: "Sin conexión." };
      return { ok: !!r?.ok, status: r?.status ?? 0, data: d };
    },
    [token],
  );

  const rev = useRef<number | null>(null);
  const billsSeen = useRef<Set<number>>(new Set());
  const load = useCallback(
    async (force = false) => {
      const r = await call({ action: "list", rev: force ? undefined : (rev.current ?? undefined) });
      if (r.status === 401) {
        setOffMsg(r.data.error);
        return setState("off");
      }
      if (!r.ok || r.data.same) return;
      const d = r.data as BoardData;
      rev.current = d.rev;
      // Sonido solo por lo que no estaba (no al abrir la pantalla): pedidos nuevos y mesas que piden la cuenta.
      const ids = new Set(d.active.map((o) => o.id));
      const bills = new Set(d.tabs.filter((t) => t.status === "bill").map((t) => t.table));
      if (seen.current) {
        const fresh = d.active.some((o) => !seen.current!.has(o.id) && (o.status === "new" || o.status === "pending"));
        const newBill = [...bills].some((t) => !billsSeen.current.has(t));
        if ((fresh || newBill) && audio.current) beep(audio.current);
      }
      seen.current = ids;
      billsSeen.current = bills;
      setData(d);
      setState("ok");
    },
    [call],
  );

  useEffect(() => {
    const t = readToken();
    if (!t) return setState("no-link");
    setToken(t);
  }, []);

  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (!token) return;
    void loadRef.current();
    const id = window.setInterval(() => void loadRef.current(), POLL_MS);
    const clock = window.setInterval(() => setNow(Date.now()), 30000);
    return () => {
      window.clearInterval(id);
      window.clearInterval(clock);
    };
  }, [token]);

  // Que la tableta no se apague con la pantalla de comandas abierta.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    const get = () => nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    void get();
    const onVis = () => document.visibilityState === "visible" && void get();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release().catch(() => {});
    };
  }, []);

  const enableSound = () => {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume();
      beep(audio.current);
      setSound(true);
    } catch {}
  };

  const move = async (o: Order, to: OrderStatus) => {
    setBusy(o.id);
    const r = await call({ action: "move", id: o.id, to });
    setBusy(null);
    if (!r.ok) alertLater(r.data.error);
    void load(true);
  };
  const closeTab = async (table: number) => {
    setBusy(`t${table}`);
    const r = await call({ action: "closeTab", table });
    setBusy(null);
    if (!r.ok) alertLater(r.data.error);
    setBillOf(null);
    void load(true);
  };
  const [billOf, setBillOf] = useState<number | null>(null);
  const [adding, setAdding] = useState<{ table: number | null } | null>(null);
  const [printBill, setPrintBill] = useState<Bill | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const alertLater = (m?: string) => {
    setToast(m ?? "No se pudo.");
    window.setTimeout(() => setToast(null), 3500);
  };

  const print = (o: Order) => {
    setPrintBill(null);
    setPrinting(o);
    window.setTimeout(() => window.print(), 50);
  };
  const printTheBill = (b: Bill) => {
    setPrinting(null);
    setPrintBill(b);
    window.setTimeout(() => window.print(), 50);
  };

  if (state !== "ok" || !data) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#0e0e10] px-6 text-center text-white">
        {state === "boot" && <p className="text-white/60">Abriendo…</p>}
        {state === "no-link" && (
          <div className="max-w-sm">
            <h1 className="text-[24px] font-semibold">Esta pantalla no tiene comandas</h1>
            <p className="mt-3 text-white/70">Ábrela con el enlace del panel de Nir®: Pedidos → Pantalla de comandas. Queda guardada en esta tableta.</p>
          </div>
        )}
        {state === "off" && (
          <div className="max-w-sm">
            <h1 className="text-[24px] font-semibold">Pantalla desactivada</h1>
            <p className="mt-3 text-white/70">{offMsg}</p>
          </div>
        )}
      </div>
    );
  }

  const cols = COLUMNS.filter((c) => c.key !== "pending" || data.approval || data.active.some((o) => o.status === "pending"));
  const bills = data.tabs.filter((t) => t.status === "bill").length;

  return (
    <div className="min-h-dvh bg-[#0e0e10] text-white print:bg-white">
      <div className="print:hidden">
        <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-white/10 bg-[#0e0e10]/95 px-4 py-3 backdrop-blur">
          <div className="min-w-[60%] flex-1 sm:min-w-0">
            <p className="text-[13px] text-white/55">Comandas · {data.totals.count} pedidos hoy · {formatPrice(data.totals.cents)}</p>
            <h1 className="truncate text-[20px] font-semibold">{data.business}</h1>
          </div>
          {data.paused && <span className="rounded-full bg-[#FFC82E] px-3 py-1 text-[13px] font-semibold text-black">Pedidos en pausa</span>}
          <nav className="order-last flex w-full rounded-full bg-white/10 p-1 sm:order-none sm:w-auto" aria-label="Vistas">
            {(
              [
                ["orders", "Pedidos"],
                ["tabs", bills ? `Cuentas (${bills})` : "Cuentas"],
                ["done", "Terminados"],
              ] as [typeof tabView, string][]
            ).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setTabView(k)} className={`min-h-10 flex-1 whitespace-nowrap rounded-full px-3 text-[15px] font-medium sm:flex-none sm:px-4 ${tabView === k ? "bg-white text-black" : "text-white/80"} ${k === "tabs" && bills ? "text-[#FFC82E]" : ""}`}>
                {l}
              </button>
            ))}
          </nav>
          {!sound && (
            <button type="button" onClick={enableSound} className="min-h-10 rounded-full bg-[#FFC82E] px-4 text-[15px] font-semibold text-black">
              Activar sonido
            </button>
          )}
        </header>

        {tabView === "orders" && (
          <main className={`grid gap-3 p-3 md:grid-cols-2 ${cols.length >= 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
            {cols.map((c) => {
              const list = data.active.filter((o) => c.statuses.includes(o.status));
              return (
                <section key={c.key} aria-label={c.title} className="min-w-0">
                  <h2 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-semibold text-white/70">
                    {c.title}
                    <span className="rounded-full bg-white/10 px-2 text-[13px]">{list.length}</span>
                  </h2>
                  <div className="space-y-3">
                    {list.length === 0 && <p className="rounded-2xl border border-dashed border-white/15 px-4 py-8 text-center text-[14px] text-white/40">Sin pedidos</p>}
                    {list.map((o) => (
                      <article key={o.id} className={`rounded-2xl p-4 ${o.status === "pending" ? "bg-[#3a2f0b]" : o.status === "ready" ? "bg-[#0f3a26]" : "bg-[#1b1b1f]"}`}>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[26px] font-bold leading-none">#{o.number}</p>
                          <p className="text-[13px] text-white/55">{ago(o.createdAt, now)}</p>
                        </div>
                        <p className="mt-1 text-[17px] font-semibold">{o.table !== null ? `Mesa ${o.table}` : o.label ? `Para: ${o.label}` : "Sin mesa"}</p>
                        <ul className="mt-3 space-y-2 text-[16px]">
                          {o.lines.map((l, i) => (
                            <li key={i}>
                              <span className="font-semibold">{l.qty} ×</span> {l.name}
                              {l.variant && <span className="text-white/70"> · {l.variant}</span>}
                              {l.options.length > 0 && <span className="block pl-6 text-[14px] text-white/65">{l.options.map((x) => x.split(": ")[1]).join(", ")}</span>}
                              {l.note && <span className="block pl-6 text-[14px] font-semibold text-[#FFC82E]">“{l.note}”</span>}
                            </li>
                          ))}
                        </ul>
                        <p className="mt-3 text-[14px] text-white/55">
                          {formatPrice(o.totalCents)} · {o.mode === "tab" ? "a la cuenta" : "paga en persona"}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {NEXT_STATUS[o.status] && (
                            <button type="button" disabled={busy === o.id} onClick={() => move(o, NEXT_STATUS[o.status]!)} className="min-h-12 flex-1 rounded-xl bg-white px-4 text-[16px] font-semibold text-black disabled:opacity-50">
                              {ACTION[o.status]}
                            </button>
                          )}
                          {(o.status === "pending" || o.status === "new") && (
                            <button type="button" disabled={busy === o.id} onClick={() => move(o, "rejected")} className="min-h-12 rounded-xl border border-white/25 px-4 text-[15px] disabled:opacity-50">
                              Rechazar
                            </button>
                          )}
                          <button type="button" onClick={() => print(o)} className="min-h-12 rounded-xl border border-white/25 px-4 text-[15px]" aria-label={`Imprimir ticket del pedido ${o.number}`}>
                            Imprimir
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </main>
        )}

        {tabView === "tabs" && (
          <main className="p-3">
            <div className="mb-3 flex justify-end">
              <button type="button" onClick={() => setAdding({ table: null })} className="min-h-11 rounded-full bg-white px-5 text-[15px] font-semibold text-black">
                + Agregar a una mesa
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.tabs.length === 0 && <p className="col-span-full py-12 text-center text-white/50">No hay cuentas abiertas.</p>}
              {data.tabs.map((t) => (
                <article key={t.id} className={`rounded-2xl p-4 ${t.status === "bill" ? "bg-[#3a2f0b] ring-2 ring-[#FFC82E]" : "bg-[#1b1b1f]"}`}>
                  <div className="flex items-baseline justify-between">
                    <p className="text-[22px] font-bold">Mesa {t.table}</p>
                    <p className="text-[22px] font-semibold tabular-nums">{formatPrice(t.totalCents)}</p>
                  </div>
                  <p className="mt-1 text-[14px] text-white/60">
                    {t.orders} {t.orders === 1 ? "pedido" : "pedidos"} · abierta {ago(t.openedAt, now)}
                  </p>
                  {t.status === "bill" && <p className="mt-2 font-semibold text-[#FFC82E]">Pidió la cuenta</p>}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setBillOf(t.table)} className="min-h-12 rounded-xl bg-white text-[16px] font-semibold text-black">
                      Ver cuenta
                    </button>
                    <button type="button" onClick={() => setAdding({ table: t.table })} className="min-h-12 rounded-xl border border-white/25 text-[15px]">
                      Agregar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </main>
        )}

        {tabView === "done" && (
          <main className="space-y-2 p-3">
            {data.done.length === 0 && <p className="py-12 text-center text-white/50">Todavía no hay pedidos terminados hoy.</p>}
            {data.done.map((o) => (
              <div key={o.id} className="flex items-center gap-3 rounded-xl bg-[#1b1b1f] px-4 py-3">
                <span className="w-14 text-[18px] font-bold">#{o.number}</span>
                <span className="min-w-0 flex-1 truncate">
                  {o.table !== null ? `Mesa ${o.table}` : o.label || "Sin mesa"} · {o.lines.map((l) => `${l.qty} ${l.name}`).join(", ")}
                </span>
                <span className="text-[14px] text-white/60">{STATUS_LABEL[o.status]}</span>
              </div>
            ))}
          </main>
        )}
        {billOf !== null && (
          <BillDialog table={billOf} call={call} onClose={() => setBillOf(null)} onPrint={printTheBill} onAdd={() => { setAdding({ table: billOf }); setBillOf(null); }} onClosed={() => closeTab(billOf)} busy={busy === `t${billOf}`} />
        )}
        {adding && (
          <AddDialog
            table={adding.table}
            call={call}
            onClose={() => setAdding(null)}
            onDone={(msg) => {
              setAdding(null);
              alertLater(msg);
              void load(true);
            }}
          />
        )}
        {toast && (
          <p role="alert" className="fixed inset-x-0 bottom-4 mx-auto w-fit rounded-full bg-white px-5 py-3 text-[15px] font-medium text-black shadow-lg">
            {toast}
          </p>
        )}
      </div>

      {/* Ticket para impresora térmica (58 u 80 mm): solo se ve al imprimir. */}
      {printing && <Ticket order={printing} business={data.business} />}
      {printBill && <BillTicket bill={printBill} business={data.business} />}
    </div>
  );
}

function Ticket({ order, business }: { order: Order; business: string }) {
  return (
    <div className="hidden print:block">
      <style>{`@page{size:80mm auto;margin:3mm}@media print{html,body{background:#fff!important}}`}</style>
      <div style={{ width: "72mm", fontFamily: "ui-monospace, Menlo, monospace", color: "#000", fontSize: "12px", lineHeight: 1.35 }}>
        <p style={{ textAlign: "center", fontWeight: 700 }}>{business}</p>
        <p style={{ textAlign: "center", fontSize: "22px", fontWeight: 800, margin: "4px 0" }}>#{order.number}</p>
        <p style={{ textAlign: "center", fontWeight: 700 }}>{order.table !== null ? `MESA ${order.table}` : order.label ? `PARA: ${order.label.toUpperCase()}` : ""}</p>
        <p style={{ textAlign: "center" }}>{new Date(order.createdAt).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</p>
        <hr style={{ border: 0, borderTop: "1px dashed #000", margin: "6px 0" }} />
        {order.lines.map((l, i) => (
          <div key={i} style={{ marginBottom: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <b>
                {l.qty} x {l.name}
                {l.variant ? ` (${l.variant})` : ""}
              </b>
              <span>{formatPrice(l.lineCents)}</span>
            </div>
            {l.options.length > 0 && <div style={{ paddingLeft: 12 }}>{l.options.map((x) => x.split(": ")[1]).join(", ")}</div>}
            {l.note && <div style={{ paddingLeft: 12, fontWeight: 700 }}>* {l.note}</div>}
          </div>
        ))}
        <hr style={{ border: 0, borderTop: "1px dashed #000", margin: "6px 0" }} />
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "14px" }}>
          <span>TOTAL</span>
          <span>{formatPrice(order.totalCents)}</span>
        </div>
        <p style={{ textAlign: "center", marginTop: 6 }}>{order.mode === "tab" ? "A la cuenta de la mesa" : "Paga en persona"}</p>
      </div>
    </div>
  );
}

/* ---------- Cuenta de una mesa ---------- */

type Bill = { table: number; status: "open" | "bill" | "closed"; openedAt: string; orders: number; lines: BillLine[]; totalCents: number };
type Call = (body: Record<string, unknown>) => Promise<{ ok: boolean; status: number; data: Record<string, unknown> & { error?: string } }>;

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div className="relative flex max-h-[92dvh] w-full max-w-[560px] flex-col rounded-t-3xl bg-[#18181b] text-white sm:rounded-3xl">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 className="text-[22px] font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10" aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto overflow-x-hidden px-5 pb-5">{children}</div>
      </div>
    </div>
  );
}

function BillDialog({ table, call, onClose, onPrint, onAdd, onClosed, busy }: { table: number; call: Call; onClose: () => void; onPrint: (b: Bill) => void; onAdd: () => void; onClosed: () => void; busy: boolean }) {
  const [bill, setBill] = useState<Bill | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    void call({ action: "tab", table }).then((r) => (r.ok ? setBill(r.data.bill as Bill) : setError(r.data.error ?? "No se pudo abrir la cuenta.")));
  }, [call, table]);
  return (
    <Dialog title={`Cuenta · Mesa ${table}`} onClose={onClose}>
      {error && <p className="py-6 text-center text-white/70">{error}</p>}
      {!bill && !error && <p className="py-6 text-center text-white/60">Cargando…</p>}
      {bill && (
        <>
          <p className="text-[14px] text-white/60">
            {bill.orders} {bill.orders === 1 ? "pedido" : "pedidos"} · {bill.status === "bill" ? "pidió la cuenta" : "abierta"}
          </p>
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10 text-[16px]">
            {bill.lines.map((l, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 py-2.5">
                <span>
                  <b>{l.qty} ×</b> {l.name}
                  {l.detail && <span className="block text-[14px] text-white/60">{l.detail}</span>}
                </span>
                <span className="tabular-nums">{formatPrice(l.lineCents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-baseline justify-between text-[24px] font-bold">
            <span>Total</span>
            <span className="tabular-nums">{formatPrice(bill.totalCents)}</span>
          </div>
          <p className="mt-1 text-[14px] text-white/60">Propina sugerida: {TIP_SUGGESTIONS.map((p) => `${p} % ${formatPrice(tipOf(bill.totalCents, p))}`).join(" · ")}</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onPrint(bill)} className="min-h-12 rounded-xl border border-white/25 text-[16px]">
              Imprimir cuenta
            </button>
            <button type="button" onClick={onAdd} className="min-h-12 rounded-xl border border-white/25 text-[16px]">
              Agregar algo
            </button>
          </div>
          {confirm ? (
            <div className="mt-3 rounded-xl bg-white/10 p-3">
              <p className="text-[15px]">¿Ya se cobraron {formatPrice(bill.totalCents)}? La cuenta se cierra y la mesa queda libre.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setConfirm(false)} className="min-h-12 rounded-xl border border-white/25">
                  Todavía no
                </button>
                <button type="button" disabled={busy} onClick={onClosed} className="min-h-12 rounded-xl bg-[#22c55e] font-semibold text-black disabled:opacity-50">
                  Sí, cobrada
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirm(true)} className="mt-3 min-h-14 w-full rounded-xl bg-white text-[17px] font-semibold text-black">
              Cobrada: cerrar cuenta
            </button>
          )}
        </>
      )}
    </Dialog>
  );
}

type MenuEntry = { id: string; name: string; category: string; priceCents: number; variants: { name: string; priceCents: number }[]; available: boolean; hasOptions: boolean };
type Pending = { key: string; label: string; cents: number; qty: number; line?: { itemId: string; variant: string | null; qty: number }; custom?: { name: string; priceCents: number; qty: number } };

function AddDialog({ table: initial, call, onClose, onDone }: { table: number | null; call: Call; onClose: () => void; onDone: (msg: string) => void }) {
  const [table, setTable] = useState(initial ? String(initial) : "");
  const [menu, setMenu] = useState<MenuEntry[] | null>(null);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Pending[]>([]);
  const [toKitchen, setToKitchen] = useState(true);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void call({ action: "menu" }).then((r) => r.ok && setMenu(r.data.items as MenuEntry[]));
  }, [call]);
  const fold = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const shown = (menu ?? []).filter((m) => m.available && !m.hasOptions && (!q || fold(`${m.name} ${m.category}`).includes(fold(q)))).slice(0, 40);
  const push = (p: Pending) => setItems((xs) => {
    const i = xs.findIndex((x) => x.key === p.key);
    return i >= 0 ? xs.map((x, n) => (n === i ? { ...x, qty: x.qty + 1 } : x)) : [...xs, p];
  });
  const total = items.reduce((a, x) => a + x.cents * x.qty, 0);
  const n = Number(table);
  const submit = async () => {
    if (!Number.isInteger(n) || n < 1) return setError("Escribe el número de mesa.");
    setBusy(true);
    setError(null);
    const r = await call({
      action: "add",
      table: n,
      toKitchen,
      lines: items.filter((x) => x.line).map((x) => ({ ...x.line!, qty: x.qty })),
      custom: items.filter((x) => x.custom).map((x) => ({ ...x.custom!, qty: x.qty })),
    });
    setBusy(false);
    if (!r.ok) return setError(r.data.error ?? "No se pudo agregar.");
    onDone(`Agregado a la mesa ${n}`);
  };
  return (
    <Dialog title="Agregar a la cuenta" onClose={onClose}>
      <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-2">
        <label className="text-[14px] text-white/70">
          Mesa
          <input value={table} onChange={(e) => setTable(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" className="mt-1 h-12 w-full rounded-xl bg-white/10 px-3 text-[18px] font-semibold outline-none focus:ring-2 focus:ring-white/40" />
        </label>
        <label className="text-[14px] text-white/70">
          Buscar en la carta
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerveza, tacos…" className="mt-1 h-12 w-full rounded-xl bg-white/10 px-3 text-[16px] outline-none focus:ring-2 focus:ring-white/40" />
        </label>
      </div>
      <ul className="mt-3 max-h-[34dvh] space-y-1.5 overflow-y-auto">
        {!menu && <li className="py-4 text-center text-white/60">Cargando la carta…</li>}
        {shown.map((m) =>
          m.variants.length ? (
            <li key={m.id} className="rounded-xl bg-white/5 p-2.5">
              <p className="px-1 text-[15px] font-semibold">{m.name}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {m.variants.map((v) => (
                  <button key={v.name} type="button" onClick={() => push({ key: `${m.id}|${v.name}`, label: `${m.name} · ${v.name}`, cents: v.priceCents, qty: 1, line: { itemId: m.id, variant: v.name, qty: 1 } })} className="min-h-11 rounded-full bg-white/10 px-3.5 text-[15px]">
                    {v.name} {formatPrice(v.priceCents)}
                  </button>
                ))}
              </div>
            </li>
          ) : (
            <li key={m.id}>
              <button type="button" onClick={() => push({ key: m.id, label: m.name, cents: m.priceCents, qty: 1, line: { itemId: m.id, variant: null, qty: 1 } })} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-white/5 px-3.5 text-left text-[15px]">
                <span>{m.name}</span>
                <span className="tabular-nums text-white/70">{formatPrice(m.priceCents)}</span>
              </button>
            </li>
          ),
        )}
      </ul>
      {menu && menu.some((m) => m.hasOptions) && <p className="mt-2 text-[13px] text-white/50">Los productos con opciones obligatorias se agregan a mano abajo.</p>}

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_88px_auto] gap-2">
        <input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Otro (descorche…)" aria-label="Otro concepto" className="h-12 min-w-0 rounded-xl bg-white/10 px-3 text-[15px] outline-none" />
        <input value={customPrice} onChange={(e) => setCustomPrice(e.target.value.replace(/[^\d.]/g, ""))} placeholder="$" inputMode="decimal" aria-label="Precio" className="h-12 min-w-0 rounded-xl bg-white/10 px-3 text-[15px] outline-none" />
        <button
          type="button"
          onClick={() => {
            const cents = Math.round(Number(customPrice) * 100);
            if (!customName.trim() || !Number.isFinite(cents) || cents < 0) return setError("Escribe qué es y su precio.");
            push({ key: `c|${customName.trim()}|${cents}`, label: customName.trim(), cents, qty: 1, custom: { name: customName.trim(), priceCents: cents, qty: 1 } });
            setCustomName("");
            setCustomPrice("");
            setError(null);
          }}
          className="h-12 rounded-xl bg-white/15 px-4 text-[15px] font-semibold"
        >
          Añadir
        </button>
      </div>

      {items.length > 0 && (
        <ul className="mt-4 space-y-1 rounded-xl bg-white/5 p-3 text-[15px]">
          {items.map((x) => (
            <li key={x.key} className="flex items-center justify-between gap-3">
              <span>
                <b>{x.qty} ×</b> {x.label}
              </span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums text-white/70">{formatPrice(x.cents * x.qty)}</span>
                <button type="button" onClick={() => setItems((xs) => xs.filter((y) => y.key !== x.key))} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10" aria-label={`Quitar ${x.label}`}>
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3 text-[15px]">
        <input type="checkbox" checked={toKitchen} onChange={(e) => setToKitchen(e.target.checked)} className="h-6 w-6 accent-white" />
        Mandar a cocina (si ya se sirvió, quítalo: solo se suma a la cuenta)
      </label>
      {error && <p className="mt-2 text-[15px] text-[#FFC82E]">{error}</p>}
      <button type="button" disabled={busy || !items.length} onClick={submit} className="mt-4 min-h-14 w-full rounded-xl bg-white text-[17px] font-semibold text-black disabled:opacity-40">
        {busy ? "Agregando…" : `Agregar a la mesa ${table || "—"}${items.length ? ` · ${formatPrice(total)}` : ""}`}
      </button>
    </Dialog>
  );
}

function BillTicket({ bill, business }: { bill: Bill; business: string }) {
  return (
    <div className="hidden print:block">
      <style>{`@page{size:80mm auto;margin:3mm}@media print{html,body{background:#fff!important}}`}</style>
      <div style={{ width: "72mm", fontFamily: "ui-monospace, Menlo, monospace", color: "#000", fontSize: "12px", lineHeight: 1.35 }}>
        <p style={{ textAlign: "center", fontWeight: 700 }}>{business}</p>
        <p style={{ textAlign: "center", fontSize: "18px", fontWeight: 800, margin: "4px 0" }}>CUENTA · MESA {bill.table}</p>
        <p style={{ textAlign: "center" }}>{new Date().toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</p>
        <hr style={{ border: 0, borderTop: "1px dashed #000", margin: "6px 0" }} />
        {bill.lines.map((l, i) => (
          <div key={i} style={{ marginBottom: 3 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>
                {l.qty} x {l.name}
              </span>
              <span>{formatPrice(l.lineCents)}</span>
            </div>
            {l.detail && <div style={{ paddingLeft: 12 }}>{l.detail}</div>}
          </div>
        ))}
        <hr style={{ border: 0, borderTop: "1px dashed #000", margin: "6px 0" }} />
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "15px" }}>
          <span>TOTAL</span>
          <span>{formatPrice(bill.totalCents)}</span>
        </div>
        <p style={{ marginTop: 6 }}>Propina no incluida. Sugerida:</p>
        {TIP_SUGGESTIONS.map((p) => (
          <div key={p} style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{p} %</span>
            <span>
              {formatPrice(tipOf(bill.totalCents, p))} (total {formatPrice(bill.totalCents + tipOf(bill.totalCents, p))})
            </span>
          </div>
        ))}
        <p style={{ textAlign: "center", marginTop: 8 }}>¡Gracias por su visita!</p>
      </div>
    </div>
  );
}
