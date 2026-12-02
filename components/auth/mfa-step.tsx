"use client";

import QRCode from "qrcode";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { authMessage, MfaNeeded, startSession } from "./auth-client";
import { FormError } from "./auth-form";

/**
 * Segundo paso de la cuenta de AMOXTLI®: código de 6 dígitos de la app de autenticación (cambia cada
 * 30 segundos). La primera vez muestra el QR para agregar la cuenta a la app.
 */
export function MfaStep({ mfa, onDone, onCancel }: { mfa: MfaNeeded; onDone: (next: string) => void; onCancel: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const setup = mfa.kind === "setup";

  useEffect(() => {
    if (setup && mfa.uri) QRCode.toDataURL(mfa.uri, { width: 360, margin: 1, color: { dark: "#141210", light: "#FFFFFF" } }).then(setQr);
    input.current?.focus();
  }, [setup, mfa.uri]);

  const lock = useRef(false);
  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (code.length !== 6) return setError("Escribe los 6 dígitos.");
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      onDone(await startSession(mfa.user, { code }));
    } catch (err) {
      setError(authMessage(err));
      setCode("");
      setBusy(false);
      lock.current = false;
      input.current?.focus();
    }
  }

  return (
    <motion.form initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <p className="font-display text-[24px] leading-[1.05]">{setup ? "Protege la cuenta" : "Código de verificación"}</p>
        <p className="mt-2 text-[15px] text-ink-2">
          {setup
            ? "Escanea el código con tu app de autenticación (Google Authenticator, 1Password o Authy) y escribe los 6 dígitos que muestra."
            : "Escribe los 6 dígitos que muestra tu app de autenticación. Cambian cada 30 segundos."}
        </p>
      </div>
      {setup && (
        <div className="panel flex flex-col items-center gap-3 p-4">
          {qr ? <img src={qr} alt="Código QR para agregar la cuenta a tu app de autenticación" className="h-44 w-44" /> : <div className="skeleton h-44 w-44" />}
          {mfa.secret && (
            <p className="text-center text-[13px] text-ink-2">
              ¿No puedes escanear? Escribe esta clave:
              <span className="num mt-1 block select-all break-all text-[14px] tracking-wider text-ink">{mfa.secret.match(/.{1,4}/g)?.join(" ")}</span>
            </p>
          )}
        </div>
      )}
      <div>
        <label htmlFor="otp" className="sr-only">Código de 6 dígitos</label>
        <input
          ref={input}
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 6);
            setCode(v);
            if (v.length === 6) setTimeout(() => (document.getElementById("otp-submit") as HTMLButtonElement | null)?.click(), 0);
          }}
          placeholder="000000"
          className="num h-16 w-full rounded-[var(--radius-ctl)] border border-line-2 bg-surface text-center text-[28px] tracking-[0.5em] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-line-2 focus:border-ink focus:ring-2 focus:ring-ink/10"
        />
      </div>
      <FormError message={error} />
      <Button id="otp-submit" type="submit" loading={busy} className="w-full">
        {setup ? "Activar y entrar" : "Entrar"}
      </Button>
      <button type="button" onClick={onCancel} className="btn-ghost w-full">
        Usar otra cuenta
      </button>
    </motion.form>
  );
}
