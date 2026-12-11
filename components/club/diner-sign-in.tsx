"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { dinerAuthMessage, finishSignIn, googleSignIn, isReturning, sendEmailLink } from "./diner-auth";

type Step = "checking" | "google" | "form" | "sent" | "confirm-email" | "finishing";

const btn = "flex min-h-14 w-full items-center justify-center gap-2.5 border-[1.5px] px-5 text-[17px] font-semibold transition-transform active:scale-[0.985] disabled:opacity-60";
const primary: CSSProperties = { background: "var(--btn-bg)", color: "var(--btn-text)", borderColor: "var(--btn-border)", borderRadius: "var(--radius)" };
const secondary: CSSProperties = { borderColor: "var(--line)", borderRadius: "var(--radius)" };
const field = "mt-1.5 h-14 w-full border-[1.5px] bg-transparent px-4 text-[17px] outline-none focus:border-[var(--text)]";

export function DinerSignIn({ tenantId, slug, business, reward, goal, via, displayClass }: { tenantId: string; slug: string; business: string; reward: string; goal: number; via: "google" | "correo"; displayClass: string }) {
  const [step, setStep] = useState<Step>("checking");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const back = `/${slug}`;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      if (isReturning()) {
        setStep("finishing");
        try {
          const r = await finishSignIn(tenantId);
          if (r === "done") return location.replace(`${back}?tarjeta=1`);
          if (r === "need-email") return setStep("confirm-email");
          // Volvió sin terminar (canceló en Google): se queda aquí, sin abrir Google otra vez.
          return setStep("form");
        } catch (e) {
          setError(dinerAuthMessage(e));
          return setStep("form");
        }
      }
      if (via === "google") {
        setStep("google");
        try {
          await googleSignIn({ tenantId, slug });
        } catch (e) {
          setError(dinerAuthMessage(e));
          setStep("form");
        }
        return;
      }
      setStep("form");
    })();
  }, [tenantId, slug, via, back]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError("Revisa el correo.");
    try {
      await sendEmailLink(email, { tenantId, slug, name: name.trim() || undefined });
      setStep("sent");
    } catch (err) {
      setError(dinerAuthMessage(err));
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStep("finishing");
    try {
      const r = await finishSignIn(tenantId, email.trim());
      if (r === "done") location.replace(`${back}?tarjeta=1`);
      else setStep("confirm-email");
    } catch (err) {
      setError(dinerAuthMessage(err));
      setStep("confirm-email");
    }
  };

  const google = async () => {
    setError(null);
    setStep("google");
    try {
      await googleSignIn({ tenantId, slug });
    } catch (e) {
      setError(dinerAuthMessage(e));
      setStep("form");
    }
  };

  return (
    <>
      <a href={back} className="-ml-1 flex w-fit items-center gap-1 py-2 text-[15px] text-[var(--muted)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m15 6-6 6 6 6" />
        </svg>
        Volver a {business}
      </a>
      <h1 className={`mt-6 text-[32px] leading-[1.06] ${displayClass}`} style={{ fontFamily: "var(--display)" }}>
        Tu tarjeta de la casa
      </h1>
      <p className="mt-2 text-[17px] text-[var(--muted)]">
        Junta {goal} sellos en {business} y llévate <b className="font-semibold text-[var(--text)]">{reward}</b>.
      </p>

      <div className="mt-8" aria-live="polite">
        {(step === "checking" || step === "finishing" || step === "google") && (
          <p className="py-10 text-center text-[16px] text-[var(--muted)]">{step === "google" ? "Abriendo Google…" : step === "finishing" ? "Preparando tu tarjeta…" : ""}</p>
        )}

        {step === "form" && (
          <>
            <button type="button" onClick={google} className={btn} style={primary}>
              Continuar con Google
            </button>
            <div className="my-6 flex items-center gap-3 text-[14px] text-[var(--muted)]">
              <span className="h-px flex-1" style={{ background: "var(--line)" }} />o con tu correo, sin contraseña
              <span className="h-px flex-1" style={{ background: "var(--line)" }} />
            </div>
            <form onSubmit={send} noValidate>
              <label className="block text-[15px] font-medium">
                ¿Cómo te llamamos?
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={40} className={field} style={{ borderColor: "var(--line)", borderRadius: "min(var(--radius), 14px)" }} />
              </label>
              <label className="mt-4 block text-[15px] font-medium">
                Correo
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  className={field}
                  style={{ borderColor: "var(--line)", borderRadius: "min(var(--radius), 14px)" }}
                />
              </label>
              {error && (
                <p className="mt-3 text-[15px]" style={{ color: "var(--accent)" }} role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className={`${btn} mt-5`} style={secondary}>
                Mandarme el enlace
              </button>
            </form>
          </>
        )}

        {step === "sent" && (
          <div>
            <p className="text-[20px] font-semibold">Revisa tu correo</p>
            <p className="mt-2 text-[16px] leading-relaxed text-[var(--muted)]">
              Te mandamos un enlace a <b className="text-[var(--text)]">{email.trim()}</b>. Ábrelo en este mismo celular y tu tarjeta queda lista. Si no llega en un minuto, revisa la carpeta de spam.
            </p>
            <button type="button" onClick={() => setStep("form")} className={`${btn} mt-6`} style={secondary}>
              Usar otro correo
            </button>
          </div>
        )}

        {step === "confirm-email" && (
          <form onSubmit={confirm} noValidate>
            <p className="text-[16px] text-[var(--muted)]">Abriste el enlace en otro celular. Escribe el correo al que llegó para terminar.</p>
            <label className="mt-4 block text-[15px] font-medium">
              Correo
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" className={field} style={{ borderColor: "var(--line)", borderRadius: "min(var(--radius), 14px)" }} />
            </label>
            {error && (
              <p className="mt-3 text-[15px]" style={{ color: "var(--accent)" }} role="alert">
                {error}
              </p>
            )}
            <button type="submit" className={`${btn} mt-5`} style={primary}>
              Terminar
            </button>
          </form>
        )}
      </div>

      <p className="mt-auto pt-10 text-[13px] leading-relaxed text-[var(--muted)]">
        El premio lo da {business}. Tu cuenta es de Nir®, de AMOXTLI®, y sirve en cualquier negocio con tarjeta de la casa. {business} solo ve tu nombre con la inicial del apellido y tus visitas, nunca tu correo.{" "}
        <a href="/privacidad#comensales" className="underline underline-offset-2">
          Aviso de privacidad
        </a>{" "}
        ·{" "}
        <a href="/terminos#tarjeta" className="underline underline-offset-2">
          Términos
        </a>
      </p>
    </>
  );
}
