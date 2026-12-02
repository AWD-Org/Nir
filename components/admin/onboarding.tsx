"use client";

import { useBusy } from "@/lib/client/use-busy";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { checkSlug, createBusiness } from "@/app/admin/actions";
import { ImagePicker } from "@/components/admin/image-picker";
import { refreshSession } from "@/components/auth/auth-client";
import { FormError } from "@/components/auth/auth-form";
import { Waves } from "@/components/brand/shapes";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Wordmark } from "@/components/ui/logo";
import { SITE_URL } from "@/lib/domain/links";
import { slugify } from "@/lib/domain/slug";

const EASE = [0.22, 1, 0.36, 1] as const;
const STEPS = [
  { title: "Tu negocio", body: "Nombre y dirección de tu página" },
  { title: "Logo", body: "Arriba de tu página y en tus tarjetas" },
  { title: "Portada", body: "La foto que abre tu página" },
];
const HOST = SITE_URL.replace(/^https?:\/\//, "");

/**
 * Bienvenida: una tarjeta sobre el panel ya armado (el panel se ve detrás, translúcido y desenfocado),
 * para que el dueño vea desde el primer momento dónde va a trabajar. Paso 0 crea el negocio; 1 y 2
 * (logo y portada) se pueden saltar.
 */
export function Onboarding({ step, needsTerms = false }: { step: 0 | 1 | 2; needsTerms?: boolean }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [current, setCurrent] = useState(step);
  useEffect(() => setCurrent(step), [step]);

  const go = (n: 1 | 2) => {
    setCurrent(n);
    router.replace(`/admin?bienvenida=${n === 1 ? "logo" : "portada"}`, { scroll: false });
  };
  const finish = () => {
    toast.success("Tu negocio está listo", { description: "Ahora arma tu carta." });
    router.replace("/admin");
    router.refresh();
  };

  return (
    <Dialog.Root open modal>
      <Dialog.Portal>
        <Dialog.Overlay asChild>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="fixed inset-0 z-50 bg-paper/55 backdrop-blur-[10px] backdrop-saturate-150"
          />
        </Dialog.Overlay>
        <Dialog.Content
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[94dvh] overflow-y-auto outline-none sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-48px)] sm:w-[min(880px,calc(100vw-48px))]"
        >
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
            className="grid overflow-hidden rounded-t-[24px] bg-surface shadow-[0_40px_100px_-30px_rgba(20,18,16,0.45),0_0_0_1px_rgba(20,18,16,0.06)] sm:grid-cols-[280px_minmax(0,1fr)] sm:rounded-[24px]"
          >
            {/* Columna de marca con los pasos */}
            <aside className="relative hidden overflow-hidden bg-brand p-7 text-white sm:block sm:rounded-l-[24px]">
              <Waves className="absolute -bottom-40 -left-32 h-[440px] w-[440px] text-white" rings={7} dot="var(--color-maiz)" />
              <Wordmark className="relative h-7 w-auto" />
              <ol className="relative mt-10 space-y-1" aria-label="Pasos">
                {STEPS.map((s, i) => {
                  const done = i < current;
                  const on = i === current;
                  return (
                    <li key={s.title} aria-current={on ? "step" : undefined} className={`flex gap-3 rounded-[12px] p-2.5 transition-colors duration-300 ${on ? "bg-white/12" : ""}`}>
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-colors duration-300 ${
                          done ? "bg-maiz text-ink" : on ? "bg-white text-brand" : "border border-white/40 text-white/70"
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                      </span>
                      <span>
                        <span className={`block text-[15px] font-semibold ${on || done ? "" : "text-white/75"}`}>{s.title}</span>
                        <span className="block text-[13px] text-white/70">{s.body}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </aside>

            <div className="p-6 sm:p-8">
              {/* Progreso en celular */}
              <div className="mb-5 flex gap-1.5 sm:hidden" aria-hidden>
                {STEPS.map((s, i) => (
                  <span key={s.title} className="h-1 flex-1 overflow-hidden rounded-full bg-line">
                    <motion.span className="block h-full origin-left bg-brand" initial={false} animate={{ scaleX: i <= current ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE }} />
                  </span>
                ))}
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current}
                  initial={reduce ? false : { opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
                  transition={{ duration: 0.35, ease: EASE }}
                >
                  {current === 0 && <CreateStep needsTerms={needsTerms} onDone={() => router.replace("/admin?bienvenida=logo")} />}
                  {current === 1 && <ImageStep kind="logo" onNext={() => go(2)} />}
                  {current === 2 && <ImageStep kind="cover" onNext={finish} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CreateStep({ needsTerms, onDone }: { needsTerms: boolean; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [check, setCheck] = useState<{ available: boolean; message: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useBusy();

  useEffect(() => {
    if (!touched) setSlug(slugify(name));
  }, [name, touched]);

  useEffect(() => {
    if (slug.length < 3) {
      setCheck(null);
      return;
    }
    setChecking(true);
    const t = setTimeout(async () => {
      setCheck(await checkSlug(slug));
      setChecking(false);
    }, 350);
    return () => clearTimeout(t);
  }, [slug]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Escribe el nombre de tu negocio.");
    if (needsTerms && !terms) return setError("Acepta los términos y el aviso de privacidad para continuar.");
    start(async () => {
      const r = await createBusiness({ name, slug, acceptTerms: terms });
      if (!r.ok) {
        setError(r.error);
        toast.error("No pudimos crear tu negocio", { description: r.error });
        return;
      }
      await refreshSession().catch(() => {});
      toast.success("Negocio creado");
      onDone();
      router.refresh();
    });
  }

  const slugHint = checking ? (
    <span className="text-ink-2">Revisando…</span>
  ) : check ? (
    <span className={`inline-flex items-center gap-1.5 ${check.available ? "text-ok" : "text-bad"}`}>
      {check.available && <Check className="h-3.5 w-3.5" />}
      {check.message}
    </span>
  ) : (
    "Letras minúsculas, números y guiones. Queda fija cuando grabemos tus tarjetas."
  );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="mb-2">
        <Dialog.Title className="font-display text-[28px] leading-[1.05]">Bienvenido a Nir®</Dialog.Title>
        <p className="mt-2 text-[15px] text-ink-2">Empecemos por tu negocio. Con este nombre armamos la dirección que va grabada en tus tarjetas.</p>
      </div>
      <Field id="bname" label="Nombre del negocio" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      <Field
        id="slug"
        label="Dirección de tu página"
        prefix={`${HOST}/`}
        inputClassName="num"
        maxLength={40}
        value={slug}
        onChange={(e) => {
          setTouched(true);
          setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
        }}
        hint={slugHint}
      />
      {needsTerms && (
        <label className="flex cursor-pointer items-start gap-3 text-[15px] text-ink-2">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          <span>
            Acepto los <Link href="/terminos" target="_blank" className="text-ink underline underline-offset-4">términos de servicio</Link> y el{" "}
            <Link href="/privacidad" target="_blank" className="text-ink underline underline-offset-4">aviso de privacidad</Link>.
          </span>
        </label>
      )}
      <FormError message={error} />
      <div className="flex justify-end pt-2">
        <Button type="submit" loading={pending} disabled={check?.available === false} className="w-full sm:w-auto sm:px-6">
          Crear mi negocio
        </Button>
      </div>
    </form>
  );
}

function ImageStep({ kind, onNext }: { kind: "logo" | "cover"; onNext: () => void }) {
  const [id, setId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const next = () => {
    if (leaving) return;
    setLeaving(true);
    onNext();
  };
  const logo = kind === "logo";
  return (
    <div className="space-y-5">
      <div>
        <Dialog.Title className="font-display text-[28px] leading-[1.05]">{logo ? "Sube tu logo" : "Elige tu portada"}</Dialog.Title>
        <p className="mt-2 text-[15px] text-ink-2">
          {logo ? "Aparece arriba de tu página y en tus tarjetas. Lo recortamos en cuadrado." : "La fachada, la barra o tu platillo más pedido. Se ve en horizontal."}
        </p>
      </div>
      <ImagePicker
        kind={kind}
        label={logo ? "Logo" : "Portada"}
        aspect={logo ? "square" : "wide"}
        imageId={id}
        onChange={(v) => {
          setId(v);
          toast.success(logo ? "Logo guardado" : "Portada guardada");
        }}
      />
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" disabled={leaving} onClick={next}>
          Lo hago después
        </Button>
        <Button type="button" disabled={!id || leaving} loading={leaving && !!id} onClick={next} className="sm:px-6">
          {logo ? "Continuar" : "Ir a mi panel"}
        </Button>
      </div>
    </div>
  );
}
