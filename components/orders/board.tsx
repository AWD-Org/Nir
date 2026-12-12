"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/domain/money";
import { NEXT_STATUS, STATUS_LABEL } from "@/lib/domain/orders";
import type { Order, OrderMode, OrderStatus, Tab } from "@/lib/domain/types";

const KEY = "nir:comandas";
const POLL_MS = 4000;

type BoardData = {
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

  const load = useCallback(async () => {
    const r = await call({ action: "list" });
    if (r.status === 401) {
      setOffMsg(r.data.error);
      return setState("off");
    }
    if (!r.ok) return;
    const d = r.data as BoardData;
    // Sonido solo por pedidos que no estaban (no al abrir la pantalla).
    const ids = new Set(d.active.map((o) => o.id));
    if (seen.current) {
      const fresh = d.active.some((o) => !seen.current!.has(o.id) && (o.status === "new" || o.status === "pending"));
      const billNow = d.tabs.some((t) => t.status === "bill");
      if ((fresh || (billNow && !data?.tabs.some((t) => t.status === "bill"))) && audio.current) beep(audio.current);
    }
    seen.current = ids;
    setData(d);
    setState("ok");
  }, [call, data]);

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
    void load();
  };
  const closeTab = async (table: number) => {
    setBusy(`t${table}`);
    await call({ action: "closeTab", table });
    setBusy(null);
    void load();
  };
  const [toast, setToast] = useState<string | null>(null);
  const alertLater = (m?: string) => {
    setToast(m ?? "No se pudo.");
    window.setTimeout(() => setToast(null), 3500);
  };

  const print = (o: Order) => {
    setPrinting(o);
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
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-white/55">Comandas · {data.totals.count} pedidos hoy · {formatPrice(data.totals.cents)}</p>
            <h1 className="truncate text-[20px] font-semibold">{data.business}</h1>
          </div>
          {data.paused && <span className="rounded-full bg-[#FFC82E] px-3 py-1 text-[13px] font-semibold text-black">Pedidos en pausa</span>}
          <nav className="flex rounded-full bg-white/10 p-1" aria-label="Vistas">
            {(
              [
                ["orders", "Pedidos"],
                ...(data.mode === "tab" ? [["tabs", bills ? `Cuentas (${bills})` : "Cuentas"]] : []),
                ["done", "Terminados"],
              ] as [typeof tabView, string][]
            ).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setTabView(k)} className={`min-h-10 rounded-full px-4 text-[15px] font-medium ${tabView === k ? "bg-white text-black" : "text-white/80"} ${k === "tabs" && bills ? "text-[#FFC82E]" : ""}`}>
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
          <main className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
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
                <button type="button" disabled={busy === `t${t.table}`} onClick={() => closeTab(t.table)} className="mt-3 min-h-12 w-full rounded-xl bg-white text-[16px] font-semibold text-black disabled:opacity-50">
                  Cobrada: cerrar cuenta
                </button>
              </article>
            ))}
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
        {toast && (
          <p role="alert" className="fixed inset-x-0 bottom-4 mx-auto w-fit rounded-full bg-white px-5 py-3 text-[15px] font-medium text-black shadow-lg">
            {toast}
          </p>
        )}
      </div>

      {/* Ticket para impresora térmica (58 u 80 mm): solo se ve al imprimir. */}
      {printing && <Ticket order={printing} business={data.business} />}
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
