"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const KEY = "nir:escaner";

type Card = {
  name: string;
  stamps: number;
  goal: number;
  visits: number;
  reward: string;
  canStamp: boolean;
  nextStampAt: string | null;
  coupons: { id: string; title: string }[];
};
type Done = { kind: "stamp"; name: string; stamps: number; goal: number; earned: boolean; reward: string } | { kind: "redeem"; title: string };
type State =
  | { s: "boot" }
  | { s: "no-link" }
  | { s: "off"; message: string }
  | { s: "scan" }
  | { s: "card"; raw: string; card: Card }
  | { s: "done"; raw: string; done: Done }
  | { s: "error"; message: string };

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

function readToken(): string | null {
  try {
    const fromHash = location.hash.slice(1);
    if (fromHash.length >= 20) {
      localStorage.setItem(KEY, fromHash);
      history.replaceState(null, "", location.pathname);
      return fromHash;
    }
    return localStorage.getItem(KEY);
  } catch {
    return location.hash.slice(1) || null;
  }
}

/** Escáner del negocio: lee el QR de la tarjeta del cliente y registra la visita o canjea el premio. */
export function Scanner() {
  const [token, setToken] = useState<string | null>(null);
  const [business, setBusiness] = useState<string>("");
  const [state, setState] = useState<State>({ s: "boot" });
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async (body: Record<string, unknown>) => {
      const r = await fetch("/api/club/scan", { method: "POST", headers: { "content-type": "application/json", "x-nir-scanner": token ?? "" }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({ error: "Sin respuesta del servidor." }));
      return { ok: r.ok, status: r.status, data };
    },
    [token],
  );

  useEffect(() => {
    const t = readToken();
    if (!t) return setState({ s: "no-link" });
    setToken(t);
  }, []);

  useEffect(() => {
    if (!token) return;
    call({ action: "ping" }).then(({ ok, data }) => {
      if (!ok) return setState({ s: "off", message: data.error ?? "Este escáner no está activo." });
      setBusiness(data.business);
      setState({ s: "scan" });
    });
  }, [token, call]);

  const onCode = useCallback(
    async (raw: string) => {
      setBusy(true);
      const { ok, data } = await call({ action: "lookup", card: raw });
      setBusy(false);
      if (!ok) {
        navigator.vibrate?.([40, 50, 40]);
        return setState({ s: "error", message: data.error ?? "No se pudo leer la tarjeta." });
      }
      navigator.vibrate?.(40);
      setState({ s: "card", raw, card: data.card });
    },
    [call],
  );

  const stamp = async (raw: string) => {
    setBusy(true);
    const { ok, data } = await call({ action: "stamp", card: raw });
    setBusy(false);
    if (!ok) return setState({ s: "error", message: data.error });
    navigator.vibrate?.(data.stamp.earned ? [60, 80, 120] : 60);
    setState({ s: "done", raw, done: { kind: "stamp", ...data.stamp } });
  };

  const redeem = async (raw: string, couponId: string) => {
    setBusy(true);
    const { ok, data } = await call({ action: "redeem", card: raw, couponId });
    setBusy(false);
    if (!ok) return setState({ s: "error", message: data.error });
    navigator.vibrate?.([60, 80, 60]);
    setState({ s: "done", raw, done: { kind: "redeem", title: data.redeemed } });
  };

  const again = () => setState({ s: "scan" });

  return (
    <div className="flex min-h-dvh flex-col bg-[#0e0e10] text-white">
      <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <p className="text-[13px] text-white/60">Escáner de tarjetas</p>
          <h1 className="truncate text-[18px] font-semibold">{business || "Nir®"}</h1>
        </div>
      </header>

      <main className="relative flex flex-1 flex-col">
        {state.s === "boot" && <p className="m-auto text-white/60">Abriendo…</p>}

        {state.s === "no-link" && (
          <Message title="Este celular no tiene el escáner">
            Pídele al dueño que lo abra desde su panel de Nir®: <b>Clientes frecuentes → Escáner</b>. Se abre una sola vez y queda guardado en este celular.
          </Message>
        )}

        {state.s === "off" && <Message title="Escáner desactivado">{state.message} El dueño puede crear uno nuevo desde su panel.</Message>}

        {(state.s === "scan" || state.s === "card" || state.s === "error") && <Camera paused={state.s !== "scan" || busy} onCode={onCode} />}

        {state.s === "scan" && !busy && (
          <p className="absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] px-6 text-center text-[16px] text-white/85">Apunta al código de la tarjeta del cliente</p>
        )}
        {busy && <p className="absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] text-center text-[16px]">Leyendo…</p>}

        {state.s === "card" && (
          <Sheet>
            <p className="text-[14px] text-black/55">Cliente</p>
            <p className="text-[28px] font-semibold leading-tight">{state.card.name}</p>
            <div className="mt-3 flex flex-wrap gap-1.5" aria-label={`${state.card.stamps} de ${state.card.goal} sellos`}>
              {Array.from({ length: state.card.goal }, (_, i) => (
                <span key={i} className="h-4 w-4 rounded-full border-2" style={{ borderColor: i < state.card.stamps ? "#111" : "#ccc", background: i < state.card.stamps ? "#111" : "transparent" }} />
              ))}
            </div>
            <p className="mt-2 text-[15px] text-black/60">
              {state.card.stamps} de {state.card.goal} sellos · {state.card.visits} {state.card.visits === 1 ? "visita" : "visitas"}
            </p>

            {state.card.coupons.map((c) => (
              <button key={c.id} type="button" disabled={busy} onClick={() => redeem(state.raw, c.id)} className="mt-4 flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl bg-[#FFC82E] px-5 text-left text-[17px] font-semibold text-black disabled:opacity-60">
                <span>Canjear premio: {c.title}</span>
                <span aria-hidden>→</span>
              </button>
            ))}

            {state.card.canStamp ? (
              <button type="button" disabled={busy} onClick={() => stamp(state.raw)} className="mt-4 min-h-16 w-full rounded-2xl bg-black text-[18px] font-semibold text-white disabled:opacity-60">
                Registrar visita
              </button>
            ) : (
              <p className="mt-4 rounded-2xl bg-black/5 px-4 py-3 text-[15px] text-black/70">
                Ya tiene el sello de esta visita{state.card.nextStampAt ? `. El siguiente, después de las ${hhmm(state.card.nextStampAt)}.` : "."}
              </p>
            )}
            <button type="button" onClick={again} className="mt-2 min-h-12 w-full text-[16px] text-black/60">
              Cancelar
            </button>
          </Sheet>
        )}

        {state.s === "error" && (
          <Sheet>
            <p className="text-[22px] font-semibold leading-tight">No se pudo</p>
            <p className="mt-2 text-[16px] text-black/70">{state.message}</p>
            <button type="button" onClick={again} className="mt-5 min-h-14 w-full rounded-2xl bg-black text-[17px] font-semibold text-white">
              Escanear de nuevo
            </button>
          </Sheet>
        )}

        {state.s === "done" && <DoneScreen done={state.done} onNext={again} onRedeemNow={() => onCode(state.raw)} />}
      </main>
    </div>
  );
}

function DoneScreen({ done, onNext, onRedeemNow }: { done: Done; onNext: () => void; onRedeemNow: () => void }) {
  const earned = done.kind === "stamp" && done.earned;
  useEffect(() => {
    if (earned) return;
    const t = window.setTimeout(onNext, 3500);
    return () => window.clearTimeout(t);
  }, [earned, onNext]);
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-8 text-center" style={{ background: done.kind === "redeem" || earned ? "#FFC82E" : "#157347", color: done.kind === "redeem" || earned ? "#111" : "#fff" }} role="status">
      <span className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-current" style={{ animation: "stamp-in .55s cubic-bezier(.22,1,.36,1) both" }}>
        <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      {done.kind === "stamp" ? (
        <>
          <p className="mt-6 text-[30px] font-semibold leading-tight">{earned ? "¡Completó su tarjeta!" : "Sello registrado"}</p>
          <p className="mt-2 text-[18px] opacity-85">{earned ? `${done.name} ganó: ${done.reward}` : `${done.name} · ${done.stamps} de ${done.goal}`}</p>
          {earned && (
            <div className="mt-8 flex w-full max-w-sm flex-col gap-2">
              <button type="button" onClick={onRedeemNow} className="min-h-14 rounded-2xl bg-black text-[17px] font-semibold text-white">
                Canjear el premio ahora
              </button>
              <button type="button" onClick={onNext} className="min-h-12 text-[16px] font-medium">
                Lo canjea en otra visita
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-6 text-[30px] font-semibold leading-tight">Premio canjeado</p>
          <p className="mt-2 text-[18px] opacity-85">{done.title}</p>
        </>
      )}
      {!earned && (
        <button type="button" onClick={onNext} className="mt-10 rounded-full border-2 border-current px-6 py-3 text-[16px] font-semibold">
          Escanear otra
        </button>
      )}
    </div>
  );
}

function Sheet({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-10 rounded-t-3xl bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 text-black" style={{ animation: "sheet-up .3s cubic-bezier(.22,1,.36,1)" }}>
      {children}
    </div>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="m-auto max-w-sm px-6 text-center">
      <p className="text-[22px] font-semibold">{title}</p>
      <p className="mt-3 text-[16px] leading-relaxed text-white/70">{children}</p>
    </div>
  );
}

/* ---------- Cámara ---------- */

type Detector = (v: HTMLVideoElement, c: HTMLCanvasElement) => Promise<string | null>;

async function makeDetector(): Promise<Detector> {
  const BD = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
  if (BD) {
    try {
      const d = new BD({ formats: ["qr_code"] });
      return async (v) => (await d.detect(v))[0]?.rawValue ?? null;
    } catch {
      /* sigue con jsQR */
    }
  }
  const jsQR = (await import("jsqr")).default;
  return async (v, c) => {
    const w = v.videoWidth;
    const h = v.videoHeight;
    if (!w || !h) return null;
    // Cuadro central reducido: más rápido y suficiente para un QR de pantalla.
    const side = Math.min(w, h);
    const size = Math.min(640, side);
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(v, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
    const img = ctx.getImageData(0, 0, size, size);
    return jsQR(img.data, size, size, { inversionAttempts: "dontInvert" })?.data ?? null;
  };
}

function Camera({ paused, onCode }: { paused: boolean; onCode: (raw: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const last = useRef<{ raw: string; at: number } | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    let timer = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const detect = await makeDetector();
        const loop = async () => {
          if (stop) return;
          if (!pausedRef.current && v.readyState >= 2) {
            const raw = await detect(v, canvas.current!).catch(() => null);
            // El mismo código no se lee dos veces seguidas en 3 s (el cliente sigue apuntando).
            if (raw && !(last.current && last.current.raw === raw && Date.now() - last.current.at < 3000)) {
              last.current = { raw, at: Date.now() };
              onCode(raw);
            }
          }
          timer = window.setTimeout(loop, 180);
        };
        void loop();
      } catch (e) {
        const name = (e as { name?: string })?.name;
        setError(name === "NotAllowedError" ? "Permite el uso de la cámara para escanear (en los ajustes del navegador)." : "No se pudo abrir la cámara de este celular.");
      }
    })();
    return () => {
      stop = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  if (error) return <Message title="Sin cámara">{error}</Message>;
  return (
    <div className="relative flex-1 overflow-hidden">
      <video ref={video} className="absolute inset-0 h-full w-full object-cover" playsInline muted />
      <canvas ref={canvas} className="hidden" />
      {/* Marco de enfoque */}
      <div className="pointer-events-none absolute left-1/2 top-[42%] aspect-square w-[min(68vw,320px)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border-[3px] border-white/90 shadow-[0_0_0_100vmax_rgba(0,0,0,.45)]" aria-hidden />
    </div>
  );
}
