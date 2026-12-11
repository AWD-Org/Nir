"use client";

import { useCallback, useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { inSentence, missingLabel } from "@/lib/domain/club";
import type { PublicClub } from "@/lib/domain/types";
import { ThemeVars } from "./theme-vars";

type Coupon = { id: string; title: string; createdAt?: string };
type MemberView = {
  stamps: number;
  visits: number;
  rewards: number;
  nextStampAt: string | null;
  coupons: Coupon[];
  token: string;
  tokenExp: number;
};
type Me = { signedIn: false } | { signedIn: true; name: string; member: MemberView | null };

interface Props {
  club: PublicClub;
  tenantId: string;
  slug: string;
  business: string;
  displayClass: string;
  /** Vista previa del panel y páginas de ejemplo: tarjeta de muestra, sin red. */
  sample?: boolean;
}

const SAMPLE: Me = { signedIn: true, name: "Ana R.", member: { stamps: 3, visits: 2, rewards: 0, nextStampAt: null, coupons: [], token: "NIR-EJEMPLO", tokenExp: 0 } };
const POLL_MS = 4000;
/** Después de 5 minutos con la tarjeta abierta se deja de consultar (el código se renueva con un toque). */
const POLL_FOR_MS = 5 * 60_000;
const R = "min(var(--radius), 22px)";
const time = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

/** Tarjeta de la casa en el inicio de la página del negocio. */
export function ClubCard({ club: raw, tenantId, slug, business, displayClass, sample }: Props) {
  // El premio va a media frase ("llévate un mezcal…").
  const club = { ...raw, reward: inSentence(raw.reward) };
  const [me, setMe] = useState<Me | null>(sample ? SAMPLE : null);
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);

  const refresh = useCallback(async () => {
    if (sample) return null;
    const r = await fetch(`/api/club/me?t=${encodeURIComponent(tenantId)}`, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return null;
    const data = (await r.json()) as Me;
    setMe(data);
    return data;
  }, [sample, tenantId]);

  useEffect(() => {
    if (sample) return;
    void refresh();
    // Al volver de entrar (?tarjeta=1) la hoja se abre sola.
    const url = new URL(location.href);
    if (url.searchParams.has("tarjeta")) {
      setOpen(true);
      url.searchParams.delete("tarjeta");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
  }, [refresh, sample]);

  const m = me?.signedIn ? me.member : null;
  const ready = (m?.coupons.length ?? 0) > 0;

  return (
    <>
      <button
        ref={anchor}
        type="button"
        onClick={() => setOpen(true)}
        className="anim-rise mt-3 w-full border-[1.5px] p-4 text-left transition-transform active:scale-[0.985]"
        style={{ borderColor: ready ? "var(--accent)" : "var(--line)", background: "var(--surface)", borderRadius: "var(--radius)", "--i": 3 } as CSSProperties}
        aria-haspopup="dialog"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="text-[17px] font-semibold">Tarjeta de la casa</span>
          {ready ? (
            <span className="shrink-0 px-2.5 py-1 text-[13px] font-semibold" style={{ background: "var(--accent)", color: "var(--bg)", borderRadius: "999px" }}>
              Premio listo
            </span>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="m9 6 6 6-6 6" />
            </svg>
          )}
        </span>
        <Dots stamps={m ? m.stamps : 0} goal={club.goal} size={14} className="mt-3" />
        <span className="mt-2.5 block text-[15px] leading-snug text-[var(--muted)]">
          {ready ? (
            <>Ya ganaste: <b className="font-semibold text-[var(--text)]">{m!.coupons[0].title}</b></>
          ) : m ? (
            <>
              {m.stamps} de {club.goal} · {missingLabel(m.stamps, club.goal).toLowerCase()} para <b className="font-semibold text-[var(--text)]">{club.reward}</b>
            </>
          ) : (
            <>
              Junta {club.goal} visitas y llévate <b className="font-semibold text-[var(--text)]">{club.reward}</b>
            </>
          )}
        </span>
      </button>
      {open && (
        <ClubSheet
          anchor={anchor}
          club={club}
          me={me}
          setMe={setMe}
          refresh={refresh}
          tenantId={tenantId}
          slug={slug}
          business={business}
          displayClass={displayClass}
          sample={!!sample}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/* ---------- Sellos ---------- */

function Dots({ stamps, goal, size, className = "" }: { stamps: number; goal: number; size: number; className?: string }) {
  return (
    <span className={`flex flex-wrap gap-1.5 ${className}`} aria-hidden>
      {Array.from({ length: goal }, (_, i) => (
        <span
          key={i}
          className="inline-block rounded-full border-[1.5px]"
          style={{ width: size, height: size, borderColor: i < stamps ? "var(--accent)" : "var(--line)", background: i < stamps ? "var(--accent)" : "transparent" }}
        />
      ))}
    </span>
  );
}

function StampGrid({ stamps, goal, fresh }: { stamps: number; goal: number; fresh: number | null }) {
  const cols = goal <= 6 ? goal : Math.ceil(goal / 2);
  return (
    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="img" aria-label={`${stamps} de ${goal} sellos`}>
      {Array.from({ length: goal }, (_, i) => {
        const on = i < stamps;
        const last = i === goal - 1;
        return (
          <span
            key={i}
            className="relative flex aspect-square items-center justify-center rounded-full border-2"
            style={{ borderColor: on ? "var(--accent)" : "var(--line)", borderStyle: on ? "solid" : "dashed" }}
          >
            {on ? (
              <span
                className="flex h-[82%] w-[82%] items-center justify-center rounded-full"
                style={{ background: "var(--accent)", color: "var(--bg)", animation: fresh === i ? "stamp-in .55s cubic-bezier(.22,1,.36,1) both" : undefined }}
              >
                <svg viewBox="0 0 24 24" className="h-[46%] w-[46%]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
            ) : last ? (
              <GiftIcon className="h-[44%] w-[44%] text-[var(--muted)]" />
            ) : (
              <span className="text-[13px] tabular-nums text-[var(--muted)]">{i + 1}</span>
            )}
          </span>
        );
      })}
    </div>
  );
}

function GiftIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v7.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12M12 8v12.5M12 8S10.5 3.5 8 3.5 5.5 6 6.5 7s5.5 1 5.5 1Zm0 0s1.5-4.5 4-4.5 2.5 2.5 1.5 3.5S12 8 12 8Z" />
    </svg>
  );
}

/* ---------- Hoja de la tarjeta ---------- */

type Celebrate = { kind: "stamp"; reward: boolean } | { kind: "redeem"; title: string; at: Date };

function ClubSheet({
  anchor,
  club,
  me,
  setMe,
  refresh,
  tenantId,
  slug,
  business,
  displayClass,
  sample,
  onClose,
}: {
  anchor: React.RefObject<HTMLElement | null>;
  club: PublicClub;
  me: Me | null;
  setMe: (m: Me) => void;
  refresh: () => Promise<Me | null>;
  tenantId: string;
  slug: string;
  business: string;
  displayClass: string;
  sample: boolean;
  onClose: () => void;
}) {
  const { backgroundColor: _bg, ...vars } = useContext(ThemeVars);
  void _bg;
  const [host, setHost] = useState<{ el: HTMLElement; inPhone: boolean } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [pin, setPin] = useState(false);
  const [fresh, setFresh] = useState<number | null>(null);
  const [party, setParty] = useState<Celebrate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prev = useRef<MemberView | null>(me?.signedIn ? me.member : null);

  useEffect(() => {
    const phone = anchor.current?.closest<HTMLElement>(".phone-screen") ?? null;
    setHost({ el: phone?.parentElement ?? document.body, inPhone: !!phone });
    const scroller = phone ?? document.documentElement;
    const old = scroller.style.overflow;
    scroller.style.overflow = "hidden";
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      scroller.style.overflow = old;
      window.removeEventListener("keydown", onKey);
    };
  }, [anchor, onClose]);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), [host]);

  const member = me?.signedIn ? me.member : null;

  // Detecta lo que pasó del lado del mesero (sello o canje) y lo celebra.
  const notice = useCallback((next: MemberView | null) => {
    const before = prev.current;
    prev.current = next;
    if (!before || !next) return;
    const gotReward = next.rewards > before.rewards;
    if (next.visits > before.visits) {
      setFresh(gotReward ? null : next.stamps - 1);
      setParty({ kind: "stamp", reward: gotReward });
      navigator.vibrate?.(gotReward ? [60, 80, 120] : 60);
    } else {
      const gone = before.coupons.find((c) => !next.coupons.some((n) => n.id === c.id));
      if (gone) {
        setParty({ kind: "redeem", title: gone.title, at: new Date() });
        navigator.vibrate?.([40, 60, 40]);
      }
    }
  }, []);

  // Mientras la tarjeta está abierta, se revisa cada pocos segundos (renueva el QR y ve los sellos).
  // A los 5 minutos se pausa para no gastar consultas con el celular olvidado en la mesa.
  const openedAt = useRef(Date.now());
  const [idle, setIdle] = useState(false);
  const hasMember = !!member;
  useEffect(() => {
    if (sample || !hasMember || idle) return;
    let stop = false;
    const tick = async () => {
      if (stop || document.hidden) return;
      if (Date.now() - openedAt.current > POLL_FOR_MS) return setIdle(true);
      const d = await refresh();
      if (d?.signedIn) notice(d.member);
    };
    const id = window.setInterval(tick, POLL_MS);
    // Al volver a la pestaña, el código se renueva de inmediato.
    const onVisible = () => document.visibilityState === "visible" && void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sample, hasMember, idle, refresh, notice]);
  const wake = async () => {
    openedAt.current = Date.now();
    setIdle(false);
    const d = await refresh();
    if (d?.signedIn) notice(d.member);
  };

  const join = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/club/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: tenantId }) });
      const data = (await r.json()) as { member?: MemberView; error?: string };
      if (!r.ok || !data.member) throw new Error(data.error ?? "No pudimos crear tu tarjeta.");
      prev.current = data.member;
      if (me?.signedIn) setMe({ ...me, member: data.member });
      if (data.member.stamps > 0) {
        setFresh(0);
        navigator.vibrate?.(60);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos crear tu tarjeta.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    const { dinerSignOut } = await import("@/components/club/diner-auth");
    await dinerSignOut();
    prev.current = null;
    setMe({ signedIn: false });
  };

  if (!host) return null;
  const entrar = (via: "google" | "correo") => `/tarjeta/entrar?n=${encodeURIComponent(slug)}&via=${via}`;

  return createPortal(
    <div className={`${host.inPhone ? "absolute" : "fixed"} inset-0 z-[80] flex flex-col justify-end`} style={vars} role="dialog" aria-modal="true" aria-label="Tarjeta de la casa">
      <div className="anim-fade absolute inset-0 bg-black/55" onClick={onClose} aria-hidden />
      <div
        className="relative mx-auto max-h-[92%] w-full max-w-[480px] overflow-y-auto overscroll-contain"
        style={{ background: "var(--bg)", color: "var(--text)", borderRadius: `${R} ${R} 0 0`, animation: "sheet-up 0.34s cubic-bezier(0.22, 1, 0.36, 1)" }}
      >
        <div className="sticky top-0 z-10 flex h-12 items-center justify-center" style={{ background: "var(--bg)" }}>
          <span className="h-1 w-10 rounded-full" style={{ background: "var(--line)" }} aria-hidden />
          <button ref={closeRef} type="button" onClick={onClose} className="absolute right-2.5 top-1.5 flex h-10 w-10 items-center justify-center rounded-full" aria-label="Cerrar">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="px-5 pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.75rem))]">
          <p className="text-[15px] text-[var(--muted)]">{business}</p>
          {me === null ? (
            <div className="py-16 text-center text-[15px] text-[var(--muted)]">Cargando tu tarjeta…</div>
          ) : !member ? (
            <>
              <h2 className={`mt-1 text-[30px] leading-[1.08] ${displayClass}`} style={{ fontFamily: "var(--display)" }}>
                Junta {club.goal} sellos y llévate {club.reward}
              </h2>
              <div className="mt-6">
                <StampGrid stamps={club.welcomeStamp ? 1 : 0} goal={club.goal} fresh={null} />
              </div>
              <ul className="mt-6 space-y-2.5 text-[16px] leading-snug">
                <li className="flex gap-3">
                  <Check /> Te sellan una vez en cada visita: enseñas tu código y listo.
                </li>
                {club.welcomeStamp && (
                  <li className="flex gap-3">
                    <Check /> El primer sello va de regalo.
                  </li>
                )}
                <li className="flex gap-3">
                  <Check /> Sin descargar nada. Tu tarjeta vive en esta página.
                </li>
              </ul>
              {error && <p className="mt-4 text-[15px]" style={{ color: "var(--accent)" }}>{error}</p>}
              <div className="mt-7 flex flex-col gap-3">
                {me.signedIn ? (
                  <PrimaryButton onClick={join} disabled={busy}>
                    {busy ? "Creando tu tarjeta…" : "Empezar mi tarjeta"}
                  </PrimaryButton>
                ) : sample ? (
                  <PrimaryButton disabled>Continuar con Google</PrimaryButton>
                ) : (
                  <>
                    <a href={entrar("google")} className={primaryCls} style={primarySt}>
                      <GoogleG /> Continuar con Google
                    </a>
                    <a href={entrar("correo")} className={secondaryCls} style={secondarySt}>
                      Usar mi correo
                    </a>
                  </>
                )}
              </div>
              <p className="mt-5 text-[13px] leading-relaxed text-[var(--muted)]">
                {me.signedIn ? `Entraste como ${me.name}. ` : ""}
                El premio lo da {business}. Tus datos los cuida AMOXTLI®:{" "}
                <a href="/privacidad#comensales" className="underline underline-offset-2">
                  aviso de privacidad
                </a>
                .
              </p>
            </>
          ) : pin ? (
            <PinPad
              tenantId={tenantId}
              coupons={member.coupons}
              sample={sample}
              onBack={() => setPin(false)}
              onDone={(next) => {
                notice(next);
                if (me?.signedIn) setMe({ ...me, member: next });
                setPin(false);
              }}
            />
          ) : (
            <>
              <h2 className={`mt-1 text-[30px] leading-[1.08] ${displayClass}`} style={{ fontFamily: "var(--display)" }}>
                Tu tarjeta
              </h2>
              <p className="mt-1.5 text-[16px] text-[var(--muted)]">
                {member.stamps} de {club.goal} · {missingLabel(member.stamps, club.goal).toLowerCase()} para <b className="font-semibold text-[var(--text)]">{club.reward}</b>
              </p>
              <div className="mt-5">
                <StampGrid stamps={member.stamps} goal={club.goal} fresh={fresh} />
              </div>

              {member.coupons.map((c) => (
                <div key={c.id} className="mt-5 flex items-start gap-3 p-4" style={{ background: "var(--accent)", color: "var(--bg)", borderRadius: R }}>
                  <GiftIcon className="mt-0.5 h-7 w-7 shrink-0" />
                  <div>
                    <p className="text-[13px] font-semibold opacity-85">Premio listo</p>
                    <p className="text-[19px] font-semibold leading-tight">{c.title}</p>
                    <p className="mt-1 text-[14px] opacity-85">Enséñale tu código al mesero para canjearlo.</p>
                  </div>
                </div>
              ))}

              <QrBlock token={member.token} sample={sample} idle={idle} onWake={wake} />
              <p className="mt-3 text-center text-[15px] text-[var(--muted)]">
                {member.nextStampAt
                  ? `Ya tienes el sello de esta visita. El siguiente, después de las ${time(member.nextStampAt)}.`
                  : member.coupons.length
                    ? "Enséñale este código al mesero para tu sello o tu premio."
                    : "Enséñale este código al mesero para tu sello."}
              </p>
              <button type="button" onClick={() => setPin(true)} className="mx-auto mt-2 block px-3 py-2 text-[15px] underline underline-offset-4">
                ¿No tienen escáner? Usar el PIN
              </button>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-[14px] text-[var(--muted)]" style={{ borderColor: "var(--line)" }}>
                <span>Hola, {me?.signedIn ? me.name : ""}</span>
                {!sample && (
                  <span className="flex gap-4">
                    <a href="/tarjeta/cuenta" className="underline underline-offset-2">
                      Mi cuenta
                    </a>
                    <button type="button" onClick={signOut} className="underline underline-offset-2">
                      Salir
                    </button>
                  </span>
                )}
              </div>
            </>
          )}
        </div>
        {party && <Party party={party} club={club} displayClass={displayClass} onClose={() => setParty(null)} />}
      </div>
    </div>,
    host.el,
  );
}

/* ---------- Código QR del comensal ---------- */

function QrBlock({ token, sample, idle, onWake }: { token: string; sample: boolean; idle: boolean; onWake: () => void }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    import("qrcode").then((QR) =>
      QR.toString(token, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#FFFFFF" } }).then((s) => live && setSvg(s)),
    );
    return () => {
      live = false;
    };
  }, [token]);
  return (
    <div className="relative mx-auto mt-6 w-[min(240px,70vw)] bg-white p-3" style={{ borderRadius: R }}>
      <div className="aspect-square w-full" aria-label="Tu código para el mesero" role="img" dangerouslySetInnerHTML={svg ? { __html: svg } : undefined} />
      {sample && (
        <span className="absolute inset-x-0 bottom-1/2 translate-y-1/2 bg-black/75 py-1 text-center text-[13px] font-semibold text-white">Ejemplo</span>
      )}
      {idle && (
        <button type="button" onClick={onWake} className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/92 text-[16px] font-semibold text-[#111]" style={{ borderRadius: R }}>
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" />
          </svg>
          Toca para renovar tu código
        </button>
      )}
    </div>
  );
}

/* ---------- PIN del día ---------- */

function PinPad({ tenantId, coupons, sample, onBack, onDone }: { tenantId: string; coupons: Coupon[]; sample: boolean; onBack: () => void; onDone: (m: MemberView) => void }) {
  const [digits, setDigits] = useState("");
  const [target, setTarget] = useState<string>("visit");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (pin: string) => {
    if (sample) {
      setError("Es un ejemplo: en un negocio real, aquí se registra la visita.");
      setDigits("");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/club/pin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ t: tenantId, pin, couponId: target === "visit" ? undefined : target }),
      });
      const data = (await r.json()) as { member?: MemberView; error?: string };
      if (!r.ok || !data.member) throw new Error(data.error ?? "No se pudo registrar.");
      onDone(data.member);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar.");
      setDigits("");
      navigator.vibrate?.([30, 40, 30]);
    } finally {
      setBusy(false);
    }
  };

  const press = (d: string) => {
    if (busy) return;
    setError(null);
    const next = (digits + d).slice(0, 4);
    setDigits(next);
    if (next.length === 4) void send(next);
  };

  return (
    <div>
      <button type="button" onClick={onBack} className="-ml-1 flex items-center gap-1 py-2 text-[15px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m15 6-6 6 6 6" />
        </svg>
        Volver a mi código
      </button>
      <h2 className="mt-2 text-[24px] font-semibold leading-tight">Pásale tu celular al mesero</h2>
      <p className="mt-1 text-[16px] text-[var(--muted)]">Quien te atiende escribe el PIN de hoy.</p>
      {coupons.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Qué registrar">
          {[{ id: "visit", title: "Registrar visita" }, ...coupons.map((c) => ({ id: c.id, title: `Canjear: ${c.title}` }))].map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={target === o.id}
              onClick={() => setTarget(o.id)}
              className="border-[1.5px] px-3.5 py-2 text-[15px]"
              style={{ borderRadius: "999px", borderColor: target === o.id ? "var(--text)" : "var(--line)", background: target === o.id ? "var(--text)" : "transparent", color: target === o.id ? "var(--bg)" : "var(--text)" }}
            >
              {o.title}
            </button>
          ))}
        </div>
      )}
      <div className="mt-6 flex justify-center gap-3" aria-live="polite" aria-label={`${digits.length} de 4 dígitos`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex h-14 w-12 items-center justify-center border-2 text-[26px] font-semibold" style={{ borderRadius: "min(var(--radius), 14px)", borderColor: i === digits.length ? "var(--text)" : "var(--line)" }}>
            {digits[i] ? "•" : ""}
          </span>
        ))}
      </div>
      <p className="mt-3 min-h-6 text-center text-[15px]" style={{ color: "var(--accent)" }} role="alert">
        {busy ? "Registrando…" : error}
      </p>
      <div className="mx-auto mt-2 grid max-w-[300px] grid-cols-3 gap-2.5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => (k === "⌫" ? setDigits((d) => d.slice(0, -1)) : press(k))}
              className="h-14 text-[24px] font-medium tabular-nums transition-transform active:scale-95"
              style={{ background: "var(--surface)", borderRadius: "min(var(--radius), 16px)" }}
              aria-label={k === "⌫" ? "Borrar" : k}
            >
              {k}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

/* ---------- Celebración y comprobante de canje ---------- */

function Party({ party, club, displayClass, onClose }: { party: Celebrate; club: PublicClub; displayClass: string; onClose: () => void }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (party.kind !== "redeem") {
      const t = window.setTimeout(onClose, party.reward ? 4500 : 2200);
      return () => window.clearTimeout(t);
    }
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [party, onClose]);

  if (party.kind === "stamp") {
    return (
      <button type="button" onClick={onClose} className="anim-fade absolute inset-0 z-20 flex flex-col items-center justify-center px-8 text-center" style={{ background: "var(--bg)" }}>
        <span className="flex h-28 w-28 items-center justify-center rounded-full" style={{ background: "var(--accent)", color: "var(--bg)", animation: "stamp-in .6s cubic-bezier(.22,1,.36,1) both" }}>
          {party.reward ? (
            <GiftIcon className="h-14 w-14" />
          ) : (
            <svg viewBox="0 0 24 24" className="h-14 w-14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          )}
        </span>
        <p className={`mt-6 text-[32px] leading-tight ${displayClass}`} style={{ fontFamily: "var(--display)" }} role="status">
          {party.reward ? "¡Ganaste tu premio!" : "¡Sello registrado!"}
        </p>
        <p className="mt-2 text-[17px] text-[var(--muted)]">{party.reward ? club.reward : "Gracias por volver."}</p>
      </button>
    );
  }
  // Canje: fondo con el acento que late y la hora corriendo, para que el mesero vea que no es una captura vieja.
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden px-8 text-center" style={{ background: "var(--accent)", color: "var(--bg)" }} role="status">
      <span className="absolute h-[140%] w-[140%] rounded-full" style={{ background: "radial-gradient(circle, rgba(255,255,255,.28), transparent 60%)", animation: "live-glow 1.6s ease-in-out infinite" }} aria-hidden />
      <p className="relative text-[18px] font-semibold opacity-90">Canjeado</p>
      <p className={`relative mt-2 text-[34px] leading-tight ${displayClass}`} style={{ fontFamily: "var(--display)" }}>
        {party.title}
      </p>
      <p className="relative mt-5 text-[44px] font-semibold tabular-nums">{now.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
      <p className="relative text-[15px] opacity-85">{now.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</p>
      <button type="button" onClick={onClose} className="relative mt-10 border-2 px-6 py-3 text-[16px] font-semibold" style={{ borderColor: "currentColor", borderRadius: "999px" }}>
        Listo
      </button>
    </div>
  );
}

/* ---------- Piezas ---------- */

const primaryCls = "flex min-h-14 w-full items-center justify-center gap-2.5 border-[1.5px] px-5 text-[17px] font-semibold transition-transform active:scale-[0.985] disabled:opacity-60";
const primarySt: CSSProperties = { background: "var(--btn-bg)", color: "var(--btn-text)", borderColor: "var(--btn-border)", borderRadius: "var(--radius)" };
const secondaryCls = "flex min-h-14 w-full items-center justify-center border-[1.5px] px-5 text-[17px] font-medium transition-transform active:scale-[0.985]";
const secondarySt: CSSProperties = { borderColor: "var(--line)", borderRadius: "var(--radius)" };

function PrimaryButton({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={primaryCls} style={primarySt} {...p}>
      {children}
    </button>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
