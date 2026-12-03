"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, Working } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { authMessage, EmailNotVerified, finishGoogle, googlePending, loginEmail, loginGoogle, logout, MfaNeeded, registerEmail, sendVerification } from "./auth-client";
import { MfaStep } from "./mfa-step";
import { GoogleGlyph } from "./google-button";

const TERMS_ERROR = "Acepta los términos y el aviso de privacidad para crear tu cuenta.";

/** Solo rutas internas: evita que ?next= mande a otro sitio. */
function safeNext(wanted: string | null | undefined) {
  // Solo rutas del mismo sitio: sin "//", sin "\\" (el navegador lo trata como "/") y con el mismo origen.
  if (!wanted || !wanted.startsWith("/") || wanted.startsWith("//") || wanted.includes("\\")) return null;
  try {
    const u = new URL(wanted, location.origin);
    return u.origin === location.origin ? u.pathname + u.search + u.hash : null;
  } catch {
    return null;
  }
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

/** ?next= de la dirección actual. Se lee al usarlo (no con useSearchParams) para que el formulario
 *  venga ya armado en el HTML y no aparezca de golpe al cargar el JavaScript. */
function wantedNext() {
  return typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next");
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mfa, setMfa] = useState<MfaNeeded | null>(null);
  const [verify, setVerify] = useState<EmailNotVerified | null>(null);
  const register = mode === "register";
  // Candado del envío: un doble clic no manda dos accesos.
  const lock = useRef(false);

  const go = (next: string, wanted = wantedNext()) => {
    const target = safeNext(wanted);
    // Una cuenta nueva va a crear su negocio, salvo que venga de una invitación de equipo.
    const invite = target?.startsWith("/invitacion/");
    router.replace(target && (next !== "/admin/bienvenida" || invite) ? target : next);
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
    if (lock.current) return;
    lock.current = true;
    setBusy("email");
    try {
      go(register ? await registerEmail(name, email, password) : await loginEmail(email, password));
    } catch (err) {
      setBusy(null);
      lock.current = false;
      if (err instanceof MfaNeeded) return setMfa(err);
      if (err instanceof EmailNotVerified) return setVerify(err);
      setError(authMessage(err));
    }
  }

  async function onGoogle() {
    setError(null);
    if (register && !terms) return setError(TERMS_ERROR);
    if (lock.current) return;
    lock.current = true;
    setBusy("google");
    try {
      await loginGoogle(register, wantedNext());
      // La página se va a Google; el botón sigue trabajando hasta entonces.
    } catch (err) {
      setError(authMessage(err));
      setBusy(null);
      lock.current = false;
    }
  }

  if (mfa) {
    return (
      <MfaStep
        mfa={mfa}
        onDone={(next) => go(next)}
        onCancel={async () => {
          await logout(false).catch(() => {});
          setMfa(null);
          setPassword("");
        }}
      />
    );
  }

  if (verify) {
    return <VerifyEmail v={verify} onBack={() => setVerify(null)} />;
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

      <div className="my-6 flex items-center gap-3 text-[13px] text-ink-2">
        <span className="h-px flex-1 bg-line" />o con tu correo<span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {register && <Field id="name" label="Tu nombre" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
        <Field id="email" type="email" inputMode="email" label="Correo" autoComplete="email" placeholder="tu@negocio.mx" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <div>
          <Field
            id="password"
            type={show ? "text" : "password"}
            label="Contraseña"
            autoComplete={register ? "new-password" : "current-password"}
            required
            minLength={register ? 8 : undefined}
            hint={register ? "Mínimo 8 caracteres." : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            suffix={
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-pressed={show}
                className="flex h-10 w-10 items-center justify-center rounded-[8px] text-ink-2 transition-colors hover:bg-paper hover:text-ink"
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
            }
          />
          {!register && (
            <Link href="/recuperar" className="mt-2 inline-block text-sm font-medium text-brand underline-offset-4 hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
          )}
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

/** Correo sin verificar (solo la cuenta de AMOXTLI®): dice a dónde se mandó, por qué falló si falló y deja reenviar. */
function VerifyEmail({ v, onBack }: { v: EmailNotVerified; onBack: () => void }) {
  const [error, setError] = useState<string | null>(v.sendError);
  const [wait, setWait] = useState(v.sendError ? 0 : 60);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  return (
    <div className="space-y-4" role="status">
      <div>
        <p className="font-display text-[24px] leading-[1.05]">Verifica tu correo</p>
        <p className="mt-2 text-[15px] text-ink-2">
          {error ? "No pudimos mandar el enlace a " : "Te mandamos un enlace a "}
          <span className="font-medium text-ink">{v.user.email}</span>.
          {!error && " Llega de noreply@nir-app-26fa6.firebaseapp.com; si no lo ves en unos minutos, revisa spam."}
        </p>
      </div>
      <FormError message={error} />
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        loading={busy}
        disabled={wait > 0}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          const e = await sendVerification(v.user);
          setBusy(false);
          setError(e);
          if (!e) {
            setWait(60);
            toast.success("Correo reenviado");
          }
        }}
      >
        {wait > 0 ? `Reenviar en ${wait} s` : "Reenviar correo"}
      </Button>
      <Button type="button" className="w-full" onClick={onBack}>
        Ya lo verifiqué, entrar
      </Button>
    </div>
  );
}
