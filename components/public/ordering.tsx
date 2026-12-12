"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { formatPrice } from "@/lib/domain/money";
import { lineKey, MODE_LABEL, ORDERS, orderTotal, priceLines, STATUS_LABEL, type CartLineInput } from "@/lib/domain/orders";
import type { OrderLine, OrderStatus, PublicItem, PublicPage } from "@/lib/domain/types";
import { ThemeVars } from "./theme-vars";

/* ---------- Estado del pedido en este celular ---------- */

type Mine = { id: string; k: string; number: number; at: number };
type View = {
  id: string;
  number: number;
  status: OrderStatus;
  table: number | null;
  label: string;
  lines: OrderLine[];
  totalCents: number;
  tab: { status: "open" | "bill" | "closed"; totalCents: number; orders: number } | null;
};

interface Ctx {
  page: PublicPage;
  sample: boolean;
  cart: CartLineInput[];
  table: number | null;
  add: (l: CartLineInput) => void;
  setQty: (i: number, qty: number) => void;
  clear: () => void;
  estimate: (lines: CartLineInput[]) => { lines: OrderLine[] | null; total: number; problem: string | null };
  sheet: "cart" | "status" | null;
  open: (s: "cart" | "status" | null) => void;
  mine: Mine[];
  views: Record<string, View>;
  send: (name: string) => Promise<string | null>;
  bill: () => Promise<string | null>;
}

const OrderCtx = createContext<Ctx | null>(null);
export const useOrdering = () => useContext(OrderCtx);

const store = {
  get<T>(k: string, fb: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : fb;
    } catch {
      return fb;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  },
};

/** Pedidos de las últimas 6 horas: los que el comensal sigue viendo en su celular. */
const RECENT_MS = 6 * 3_600_000;
const ENDED: OrderStatus[] = ["delivered", "rejected", "cancelled"];

export function OrderProvider({ page, sample, children }: { page: PublicPage; sample: boolean; children: React.ReactNode }) {
  const cartKey = `nir:carrito:${page.tenantId}`;
  const mineKey = `nir:pedidos:${page.tenantId}`;
  const [cart, setCart] = useState<CartLineInput[]>([]);
  const [mine, setMine] = useState<Mine[]>([]);
  const [views, setViews] = useState<Record<string, View>>({});
  const [sheet, open] = useState<"cart" | "status" | null>(null);
  const [table, setTable] = useState<number | null>(sample ? 4 : null);

  useEffect(() => {
    if (sample) return;
    setCart(store.get(cartKey, []));
    setMine(store.get<Mine[]>(mineKey, []).filter((m) => Date.now() - m.at < RECENT_MS));
    fetch(`/api/orders/context?t=${encodeURIComponent(page.tenantId)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { table: number | null }) => setTable(d.table))
      .catch(() => {});
  }, [sample, cartKey, mineKey, page.tenantId]);

  const saveCart = useCallback(
    (next: CartLineInput[]) => {
      setCart(next);
      if (!sample) store.set(cartKey, next);
    },
    [cartKey, sample],
  );

  const add = useCallback(
    (l: CartLineInput) => {
      const k = lineKey(l);
      const i = cart.findIndex((x) => lineKey(x) === k);
      saveCart(i >= 0 ? cart.map((x, n) => (n === i ? { ...x, qty: Math.min(ORDERS.maxQty, x.qty + l.qty) } : x)) : [...cart, l]);
      navigator.vibrate?.(30);
    },
    [cart, saveCart],
  );
  const setQty = useCallback((i: number, qty: number) => saveCart(qty <= 0 ? cart.filter((_, n) => n !== i) : cart.map((x, n) => (n === i ? { ...x, qty: Math.min(ORDERS.maxQty, qty) } : x))), [cart, saveCart]);
  const clear = useCallback(() => saveCart([]), [saveCart]);

  const estimate = useCallback(
    (lines: CartLineInput[]) => {
      try {
        const priced = priceLines(page, lines, new Date());
        return { lines: priced, total: orderTotal(priced), problem: null };
      } catch (e) {
        return { lines: null, total: 0, problem: e instanceof Error ? e.message : "Revisa tu pedido." };
      }
    },
    [page],
  );

  // Estado de los pedidos: se consulta mientras haya alguno en curso.
  const refresh = useCallback(async () => {
    if (sample) return;
    const pending = mine.filter((m) => {
      const v = views[m.id];
      return !v || !ENDED.includes(v.status) || (v.tab && v.tab.status !== "closed");
    });
    for (const m of pending.slice(-5)) {
      const r = await fetch(`/api/orders/view?id=${m.id}&k=${encodeURIComponent(m.k)}`, { cache: "no-store" }).catch(() => null);
      if (r?.ok) {
        const v = (await r.json()) as View;
        setViews((old) => {
          const before = old[m.id]?.status;
          if (before && before !== v.status && v.status === "ready") navigator.vibrate?.([80, 60, 80]);
          return { ...old, [m.id]: v };
        });
      }
    }
  }, [mine, views, sample]);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const activeCount = mine.filter((m) => !ENDED.includes(views[m.id]?.status ?? "new")).length;
  useEffect(() => {
    if (sample || !mine.length) return;
    void refreshRef.current();
    const id = window.setInterval(() => !document.hidden && void refreshRef.current(), activeCount || sheet === "status" ? 6000 : 30000);
    return () => window.clearInterval(id);
  }, [sample, mine.length, activeCount, sheet]);

  const send = useCallback(
    async (name: string): Promise<string | null> => {
      if (sample) {
        // Ejemplo: el pedido "avanza" solo para enseñar cómo se ve.
        const id = `ej${Date.now()}`;
        const est = estimate(cart);
        const number = 23;
        const base: View = { id, number, status: "new", table, label: name, lines: est.lines ?? [], totalCents: est.total, tab: page.ordering?.mode === "tab" ? { status: "open", totalCents: est.total, orders: 1 } : null };
        setMine((m) => [...m, { id, k: "", number, at: Date.now() }]);
        setViews((v) => ({ ...v, [id]: base }));
        clear();
        open("status");
        const step = (status: OrderStatus, ms: number) => window.setTimeout(() => setViews((v) => (v[id] ? { ...v, [id]: { ...v[id], status } } : v)), ms);
        step("preparing", 2500);
        step("ready", 6000);
        return null;
      }
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ t: page.tenantId, lines: cart, name }),
      }).catch(() => null);
      if (!r) return "Sin conexión. Revisa tu internet e intenta de nuevo.";
      const d = (await r.json().catch(() => ({}))) as { id?: string; key?: string; number?: number; error?: string };
      if (!r.ok || !d.id || !d.key) return d.error ?? "No se pudo enviar tu pedido.";
      const next = [...mine, { id: d.id, k: d.key, number: d.number ?? 0, at: Date.now() }];
      setMine(next);
      store.set(mineKey, next);
      clear();
      open("status");
      navigator.vibrate?.(60);
      return null;
    },
    [sample, cart, page, mine, mineKey, clear, estimate, table],
  );

  const bill = useCallback(async (): Promise<string | null> => {
    const last = [...mine].reverse().find((m) => views[m.id]?.tab && views[m.id]!.tab!.status !== "closed");
    if (!last) return "No encontramos la cuenta de tu mesa.";
    if (sample) {
      setViews((v) => ({ ...v, [last.id]: { ...v[last.id], tab: { ...v[last.id].tab!, status: "bill" } } }));
      return null;
    }
    const r = await fetch("/api/orders/bill", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: last.id, k: last.k }) }).catch(() => null);
    const d = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
    if (!r?.ok) return d?.error ?? "No se pudo pedir la cuenta.";
    await refreshRef.current();
    return null;
  }, [mine, views, sample]);

  const value = useMemo<Ctx>(
    () => ({ page, sample, cart, table, add, setQty, clear, estimate, sheet, open, mine, views, send, bill }),
    [page, sample, cart, table, add, setQty, clear, estimate, sheet, mine, views, send, bill],
  );
  return (
    <OrderCtx.Provider value={value}>
      {children}
      {sheet === "cart" && <CartSheet onClose={() => open(null)} />}
      {sheet === "status" && <StatusSheet onClose={() => open(null)} />}
    </OrderCtx.Provider>
  );
}

/* ---------- Agregar desde la ficha del producto ---------- */

export function OrderPicker({ item, onAdded }: { item: PublicItem; onAdded: () => void }) {
  const o = useOrdering();
  const [variant, setVariant] = useState<string | null>(item.variants.length === 1 ? item.variants[0].name : null);
  const [picks, setPicks] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  if (!o?.page.ordering || !item.available) return null;
  if (o.page.ordering.paused) {
    return <p className="mt-6 rounded-xl p-3 text-[15px]" style={{ background: "var(--surface)" }}>La cocina pausó los pedidos por un momento. Pídele a tu mesero.</p>;
  }
  const line: CartLineInput = { itemId: item.id, variant, options: picks, qty, note };
  const est = o.estimate([line]);
  const toggle = (group: string, choice: string, max: number) => {
    const key = `${group}: ${choice}`;
    setPicks((p) => {
      if (p.includes(key)) return p.filter((x) => x !== key);
      const inGroup = p.filter((x) => x.startsWith(`${group}: `));
      // Elegir una sola: cambia la elección; varias: hasta el máximo.
      if (max === 1) return [...p.filter((x) => !x.startsWith(`${group}: `)), key];
      return inGroup.length >= max ? p : [...p, key];
    });
  };
  return (
    <section className="mt-6 border-t pt-5" style={{ borderColor: "var(--line)" }} aria-label="Agregar a tu pedido">
      {item.variants.length > 1 && (
        <Choices title="Elige uno" items={item.variants.map((v) => ({ id: v.name, label: v.name, extra: formatPrice(v.priceCents) }))} selected={variant ? [variant] : []} onPick={(id) => setVariant(id)} />
      )}
      {item.options?.map((g) => (
        <Choices
          key={g.name}
          title={g.name}
          hint={g.min > 0 ? (g.max === 1 ? "Elige una" : `Elige de ${g.min} a ${g.max}`) : g.max === 1 ? "Opcional" : `Hasta ${g.max}`}
          multi={g.max > 1}
          items={g.choices.map((c) => ({ id: c.name, label: c.name, extra: c.priceCents ? `+ ${formatPrice(c.priceCents)}` : "" }))}
          selected={picks.filter((p) => p.startsWith(`${g.name}: `)).map((p) => p.slice(g.name.length + 2))}
          onPick={(id) => toggle(g.name, id, g.max)}
        />
      ))}
      <label className="mt-5 block text-[15px] font-medium">
        Nota para la cocina <span className="font-normal text-[var(--muted)]">(opcional)</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={ORDERS.noteMax}
          placeholder="Sin cebolla, bien dorado…"
          className="mt-1.5 h-12 w-full border-[1.5px] bg-transparent px-3.5 text-[16px] outline-none focus:border-[var(--text)]"
          style={{ borderColor: "var(--line)", borderRadius: "min(var(--radius), 12px)" }}
        />
      </label>
      <div className="sticky bottom-0 -mx-5 mt-5 flex items-center gap-3 px-5 pb-1 pt-3" style={{ background: "var(--bg)" }}>
        <Stepper value={qty} onChange={setQty} label={item.name} />
        <button
          type="button"
          disabled={!!est.problem}
          onClick={() => {
            o.add(line);
            onAdded();
          }}
          className="flex min-h-14 flex-1 items-center justify-between gap-3 border-[1.5px] px-5 text-[17px] font-semibold transition-transform active:scale-[0.985] disabled:opacity-50"
          style={{ background: "var(--btn-bg)", color: "var(--btn-text)", borderColor: "var(--btn-border)", borderRadius: "var(--radius)" }}
        >
          <span>Agregar</span>
          <span className="tabular-nums">{est.problem ? "" : formatPrice(est.total)}</span>
        </button>
      </div>
      {est.problem && <p className="mt-2 text-[14px] text-[var(--muted)]">{est.problem}</p>}
    </section>
  );
}

function Choices({ title, hint, items, selected, onPick, multi }: { title: string; hint?: string; items: { id: string; label: string; extra: string }[]; selected: string[]; onPick: (id: string) => void; multi?: boolean }) {
  return (
    <fieldset className="mt-5 first:mt-0">
      <legend className="flex w-full items-baseline justify-between gap-3">
        <span className="text-[17px] font-semibold">{title}</span>
        {hint && <span className="text-[14px] text-[var(--muted)]">{hint}</span>}
      </legend>
      <div className="mt-2 flex flex-col gap-2">
        {items.map((c) => {
          const on = selected.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => onPick(c.id)}
              className="flex min-h-12 items-center gap-3 border-[1.5px] px-3.5 text-left text-[16px]"
              style={{ borderColor: on ? "var(--text)" : "var(--line)", borderRadius: "min(var(--radius), 12px)" }}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center border-2 ${multi ? "rounded-[5px]" : "rounded-full"}`}
                style={{ borderColor: on ? "var(--text)" : "var(--line)", background: on ? "var(--text)" : "transparent" }}
                aria-hidden
              >
                {on && (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="var(--bg)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                )}
              </span>
              <span className="flex-1">{c.label}</span>
              {c.extra && <span className="shrink-0 tabular-nums text-[var(--muted)]">{c.extra}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const btn = "flex h-12 w-11 items-center justify-center text-[22px] disabled:opacity-40";
  return (
    <div className="flex shrink-0 items-center border-[1.5px]" style={{ borderColor: "var(--line)", borderRadius: "var(--radius)" }}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={`Una menos de ${label}`}>
        −
      </button>
      <span className="w-7 text-center text-[17px] font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= ORDERS.maxQty} aria-label={`Una más de ${label}`}>
        +
      </button>
    </div>
  );
}

/* ---------- Barra fija: tu pedido ---------- */

export function OrderBar() {
  const o = useOrdering();
  if (!o?.page.ordering) return null;
  const count = o.cart.reduce((a, l) => a + l.qty, 0);
  const latest = [...o.mine].reverse().find((m) => o.views[m.id]);
  const view = latest ? o.views[latest.id] : null;
  const tabOpen = view?.tab && view.tab.status !== "closed";
  const live = view && (!ENDED.includes(view.status) || tabOpen);
  if (!count && !live) return null;
  const est = count ? o.estimate(o.cart) : null;
  return (
    <div className="sticky bottom-0 z-30 mt-auto px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2" style={{ background: "linear-gradient(to top, var(--bg) 70%, transparent)" }}>
      {count ? (
        <button
          type="button"
          onClick={() => o.open("cart")}
          className="flex min-h-14 w-full items-center gap-3 px-5 text-[17px] font-semibold shadow-lg transition-transform active:scale-[0.985]"
          style={{ background: "var(--btn-bg)", color: "var(--btn-text)", borderRadius: "var(--radius)" }}
        >
          <span className="flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[14px] tabular-nums" style={{ background: "var(--btn-text)", color: "var(--btn-bg)" }}>
            {count}
          </span>
          <span className="flex-1 text-left">Ver tu pedido</span>
          <span className="tabular-nums">{est && !est.problem ? formatPrice(est.total) : ""}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => o.open("status")}
          className="flex min-h-14 w-full items-center gap-3 border-[1.5px] px-5 text-left text-[16px] shadow-lg"
          style={{ background: "var(--surface)", borderColor: "var(--line)", borderRadius: "var(--radius)" }}
        >
          <span className="relative flex h-3 w-3 shrink-0" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: "var(--accent)" }} />
            <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: "var(--accent)" }} />
          </span>
          <span className="flex-1">
            <b className="font-semibold">Pedido #{view!.number}</b> · {STATUS_LABEL[view!.status]}
          </span>
          {tabOpen && <span className="shrink-0 text-[15px] tabular-nums text-[var(--muted)]">Cuenta {formatPrice(view!.tab!.totalCents)}</span>}
        </button>
      )}
    </div>
  );
}

/* ---------- Hojas ---------- */

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { backgroundColor: _bg, ...vars } = useContext(ThemeVars);
  void _bg;
  const [host, setHost] = useState<{ el: HTMLElement; inPhone: boolean } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const phone = anchor.current?.closest<HTMLElement>(".phone-screen") ?? null;
    setHost({ el: phone?.parentElement ?? document.body, inPhone: !!phone });
    const scroller = phone ?? document.documentElement;
    const old = scroller.style.overflow;
    scroller.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      scroller.style.overflow = old;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  const R = "min(var(--radius), 22px)";
  return (
    <>
      <span ref={anchor} hidden />
      {host &&
        createPortal(
          <div className={`${host.inPhone ? "absolute" : "fixed"} inset-0 z-[85] flex flex-col justify-end`} style={vars} role="dialog" aria-modal="true" aria-label={title}>
            <div className="anim-fade absolute inset-0 bg-black/55" onClick={onClose} aria-hidden />
            <div className="relative mx-auto flex max-h-[92%] w-full max-w-[480px] flex-col" style={{ background: "var(--bg)", color: "var(--text)", borderRadius: `${R} ${R} 0 0`, animation: "sheet-up 0.34s cubic-bezier(0.22, 1, 0.36, 1)" }}>
              <div className="flex items-center justify-between px-5 pb-2 pt-4">
                <h2 className="text-[22px] font-semibold">{title}</h2>
                <button type="button" onClick={onClose} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full" aria-label="Cerrar">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))]">{children}</div>
            </div>
          </div>,
          host.el,
        )}
    </>
  );
}

const primary: CSSProperties = { background: "var(--btn-bg)", color: "var(--btn-text)", borderColor: "var(--btn-border)", borderRadius: "var(--radius)" };

function CartSheet({ onClose }: { onClose: () => void }) {
  const o = useOrdering()!;
  const mode = o.page.ordering!.mode;
  const [name, setName] = useState(() => (o.sample ? "" : store.get("nir:nombre", "")));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const est = o.estimate(o.cart);
  const needsName = o.table === null && o.page.ordering!.askName;
  const needsTable = mode === "tab" && o.table === null;

  const submit = async () => {
    if (needsName && !name.trim()) return setError("Escribe tu nombre para llamarte cuando esté listo.");
    setBusy(true);
    setError(null);
    if (!o.sample) store.set("nir:nombre", name.trim());
    const e = await o.send(name.trim());
    setBusy(false);
    if (e) setError(e);
  };

  return (
    <Sheet title="Tu pedido" onClose={onClose}>
      {o.cart.length === 0 ? (
        <p className="py-8 text-center text-[16px] text-[var(--muted)]">Tu pedido está vacío. Toca un producto de la carta para agregarlo.</p>
      ) : (
        <>
          <ul className="divide-y" style={{ borderColor: "var(--line)" }}>
            {o.cart.map((l, i) => {
              const p = est.lines?.[i];
              return (
                <li key={i} className="flex items-start gap-3 py-3" style={{ borderColor: "var(--line)" }}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold leading-snug">{p?.name ?? "Producto"}</p>
                    {(l.variant || l.options?.length) && <p className="text-[14px] text-[var(--muted)]">{[l.variant, ...(l.options ?? []).map((x) => x.split(": ")[1])].filter(Boolean).join(" · ")}</p>}
                    {l.note && <p className="text-[14px] italic text-[var(--muted)]">“{l.note}”</p>}
                    {p && <p className="mt-1 text-[15px] font-semibold tabular-nums">{formatPrice(p.lineCents)}</p>}
                  </div>
                  <Stepper value={l.qty} onChange={(n) => o.setQty(i, n)} label={p?.name ?? "producto"} />
                </li>
              );
            })}
          </ul>

          <div className="mt-2 flex items-baseline justify-between border-t pt-3 text-[18px] font-semibold" style={{ borderColor: "var(--line)" }}>
            <span>Total</span>
            <span className="tabular-nums">{est.problem ? "—" : formatPrice(est.total)}</span>
          </div>
          {est.problem && <p className="mt-2 text-[15px]" style={{ color: "var(--accent)" }}>{est.problem}</p>}

          <div className="mt-5 rounded-xl p-3.5 text-[15px] leading-snug" style={{ background: "var(--surface)" }}>
            {o.table !== null ? <p className="font-semibold">Mesa {o.table}</p> : null}
            <p className="text-[var(--muted)]">
              {mode === "tab" ? "Se suma a la cuenta de tu mesa. Pides la cuenta cuando quieras." : mode === "inperson" ? "Pagas en persona, como siempre." : MODE_LABEL[mode]}
            </p>
          </div>

          {needsTable && <p className="mt-3 text-[15px]" style={{ color: "var(--accent)" }}>Para pedir a la cuenta de tu mesa, acerca tu celular a la tarjeta de la mesa o escanea su QR.</p>}

          {needsName && (
            <label className="mt-4 block text-[15px] font-medium">
              ¿A nombre de quién?
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={ORDERS.nameMax}
                autoComplete="given-name"
                className="mt-1.5 h-12 w-full border-[1.5px] bg-transparent px-3.5 text-[16px] outline-none focus:border-[var(--text)]"
                style={{ borderColor: "var(--line)", borderRadius: "min(var(--radius), 12px)" }}
              />
            </label>
          )}

          {error && (
            <p className="mt-3 text-[15px]" style={{ color: "var(--accent)" }} role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={busy || !!est.problem || needsTable}
            className="mt-5 flex min-h-14 w-full items-center justify-center border-[1.5px] text-[17px] font-semibold disabled:opacity-50"
            style={primary}
          >
            {busy ? "Enviando…" : `Enviar pedido${est.problem ? "" : ` · ${formatPrice(est.total)}`}`}
          </button>
          {o.sample && <p className="mt-3 text-center text-[13px] text-[var(--muted)]">Es un ejemplo: el pedido no llega a ninguna cocina.</p>}
        </>
      )}
    </Sheet>
  );
}

const STEPS: OrderStatus[] = ["new", "preparing", "ready"];

function StatusSheet({ onClose }: { onClose: () => void }) {
  const o = useOrdering()!;
  const [msg, setMsg] = useState<string | null>(null);
  const list = [...o.mine].reverse().map((m) => o.views[m.id]).filter(Boolean) as View[];
  const tab = list.find((v) => v.tab && v.tab.status !== "closed")?.tab ?? null;
  return (
    <Sheet title="Tus pedidos" onClose={onClose}>
      {list.length === 0 && <p className="py-8 text-center text-[16px] text-[var(--muted)]">Cargando…</p>}
      {tab && (
        <div className="mb-4 rounded-xl p-4" style={{ background: "var(--surface)" }}>
          <div className="flex items-baseline justify-between">
            <p className="text-[15px] text-[var(--muted)]">Cuenta de tu mesa</p>
            <p className="text-[22px] font-semibold tabular-nums">{formatPrice(tab.totalCents)}</p>
          </div>
          {tab.status === "bill" ? (
            <p className="mt-2 text-[15px] font-semibold">Ya pediste la cuenta: en un momento te la llevan.</p>
          ) : (
            <button
              type="button"
              onClick={async () => setMsg(await o.bill())}
              className="mt-3 flex min-h-12 w-full items-center justify-center border-[1.5px] text-[16px] font-semibold"
              style={primary}
            >
              Pedir la cuenta
            </button>
          )}
          {msg && <p className="mt-2 text-[14px]" style={{ color: "var(--accent)" }}>{msg}</p>}
        </div>
      )}
      <ul className="space-y-3">
        {list.map((v) => {
          const off = v.status === "rejected" || v.status === "cancelled";
          const at = STEPS.indexOf(v.status === "pending" ? "new" : v.status === "delivered" ? "ready" : v.status);
          return (
            <li key={v.id} className="rounded-xl border-[1.5px] p-4" style={{ borderColor: v.status === "ready" ? "var(--accent)" : "var(--line)" }}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[20px] font-semibold">#{v.number}</p>
                <p className="text-[15px] font-semibold" style={{ color: v.status === "ready" ? "var(--accent)" : undefined }}>
                  {v.status === "ready" ? (v.table !== null ? "¡Listo! Ya va a tu mesa" : "¡Listo! Pasa por él") : STATUS_LABEL[v.status]}
                </p>
              </div>
              {!off && (
                <div className="mt-3 grid grid-cols-3 gap-1.5" aria-hidden>
                  {STEPS.map((s, i) => (
                    <span key={s} className="h-1.5 rounded-full transition-colors" style={{ background: i <= at ? "var(--accent)" : "var(--line)" }} />
                  ))}
                </div>
              )}
              {v.status === "pending" && <p className="mt-2 text-[14px] text-[var(--muted)]">El equipo lo revisa y lo manda a cocina.</p>}
              {off && <p className="mt-2 text-[14px] text-[var(--muted)]">El negocio no pudo aceptarlo. Pregúntale a tu mesero.</p>}
              <ul className="mt-3 space-y-0.5 text-[15px]">
                {v.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>
                      {l.qty} × {l.name}
                      {l.variant ? ` (${l.variant})` : ""}
                    </span>
                    <span className="tabular-nums text-[var(--muted)]">{formatPrice(l.lineCents)}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => o.open(null)} className="mt-5 flex min-h-12 w-full items-center justify-center text-[16px] underline underline-offset-4">
        Seguir viendo la carta
      </button>
    </Sheet>
  );
}
