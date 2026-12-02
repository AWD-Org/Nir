"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Working } from "@/components/ui/button";
import { authMessage, finishGoogle, googlePending, loginEmail, loginGoogle, registerEmail } from "./auth-client";
import { GoogleGlyph } from "./google-button";

const TERMS_ERROR = "Acepta los términos y el aviso de privacidad para crear tu cuenta.";

/** Solo rutas internas: evita que ?next= mande a otro sitio. */
function safeNext(wanted: string | null | undefined) {
  return wanted && wanted.startsWith("/") && !wanted.startsWith("//") ? wanted : null;
}

export function FormError({ message }: { message: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          key={message}
          role="alert"
          initial={{ opacity: 0, height: 0, y: -4 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <span className="flex items-start gap-2.5 rounded-[var(--radius-ctl)] bg-bad-tint px-3 py-2.5 text-[15px] text-bad">
            <span className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-bad" aria-hidden />
            {message}
          </span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const register = mode === "register";

  const go = (next: string, wanted = params.get("next")) => {
    const target = safeNext(wanted);
    router.replace(target && next !== "/admin/bienvenida" ? target : next);
    router.refresh();
  };

  // Al volver de Google: terminar el acceso aquí mismo.
  useEffect(() => {
    if (!googlePending()) return;
    setFinishing(true);
    finishGoogle()
      .then((r) => {
        if (r) go(r.next, r.wanted);
        else setFinishing(false);
      })
      .catch((err) => {
        setError(authMessage(err));
        setFinishing(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) return setError("Escribe tu correo y tu contraseña.");
    if (register && password.length < 8) return setError("Usa una contraseña de al menos 8 caracteres.");
    if (register && !terms) return setError(TERMS_ERROR);
    setBusy("email");
    try {
      go(register ? await registerEmail(name, email, password) : await loginEmail(email, password));
    } catch (err) {
      setError(authMessage(err));
      setBusy(null);
    }
  }

  async function onGoogle() {
    setError(null);
    if (register && !terms) return setError(TERMS_ERROR);
    setBusy("google");
    try {
      await loginGoogle(register, params.get("next"));
      // La página se va a Google; el botón sigue trabajando hasta entonces.
    } catch (err) {
      setError(authMessage(err));
      setBusy(null);
    }
  }

  if (finishing) {
    return (
      <div className="panel flex flex-col items-center gap-4 px-6 py-10 text-center" role="status" aria-live="polite">
        <Working className="text-brand" />
        <div>
          <p className="font-semibold">Terminando de entrar con Google</p>
          <p className="mt-1 text-[15px] text-ink-2">Un momento, estamos abriendo tu negocio.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Button type="button" variant="secondary" onClick={onGoogle} loading={busy === "google"} disabled={!!busy} icon={<GoogleGlyph />} className="w-full">
        {register ? "Crear cuenta con Google" : "Entrar con Google"}
      </Button>

      <div className="my-6 flex items-center gap-3 text-[13px] text-ink-3">
        <span className="h-px flex-1 bg-line" />o con tu correo<span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {register && (
          <div>
            <label htmlFor="name" className="label">Tu nombre</label>
            <input id="name" className="field" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">Correo</label>
          <input
            id="email"
            type="email"
            inputMode="email"
            className="field"
            autoComplete="email"
            placeholder="tu@negocio.mx"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className="label">Contraseña</label>
            {!register && (
              <Link href="/recuperar" className="text-sm font-medium text-brand underline-offset-4 hover:underline">
                ¿La olvidaste?
              </Link>
            )}
          </div>
          <div className="relative">
            <input
              id="password"
              type={show ? "text" : "password"}
              className="field pr-12"
              autoComplete={register ? "new-password" : "current-password"}
              required
              minLength={register ? 8 : undefined}
              aria-describedby={register ? "password-hint" : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={show}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[8px] text-ink-2 transition-colors hover:bg-paper hover:text-ink"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={show ? "off" : "on"}
                  initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.6, rotate: 20 }}
                  transition={{ duration: 0.16 }}
                >
                  {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
          {register && <p id="password-hint" className="hint">Mínimo 8 caracteres.</p>}
        </div>

        {register && (
          <label className="flex cursor-pointer items-start gap-3 text-[15px] text-ink-2">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
            <span>
              Acepto los{" "}
              <Link href="/terminos" className="text-ink underline underline-offset-4" target="_blank">términos de servicio</Link> y el{" "}
              <Link href="/privacidad" className="text-ink underline underline-offset-4" target="_blank">aviso de privacidad</Link>.
            </span>
          </label>
        )}

        <FormError message={error} />

        <Button type="submit" loading={busy === "email"} disabled={!!busy} className="w-full">
          {register ? "Crear mi cuenta" : "Entrar"}
        </Button>
      </form>
    </div>
  );
}
