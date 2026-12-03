"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Link2, MessageCircle, UserRound, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { cancelInvite, createInvite, removeMember, setMemberPage } from "@/app/admin/team-actions";
import { FormError } from "@/components/auth/auth-form";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useBusy } from "@/lib/client/use-busy";
import { EMAIL_RE, MAX_TEAM } from "@/lib/domain/team";
import type { InviteRow, MemberRow } from "@/lib/server/team";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Equipo del negocio (solo el dueño): invitar gerentes por enlace, permiso de página y quitar acceso. */
export function TeamPanel({
  ownerEmail,
  members,
  invites,
  readOnly,
}: {
  ownerEmail: string;
  members: MemberRow[];
  invites: InviteRow[];
  readOnly: boolean;
}) {
  const used = 1 + members.length + invites.length;
  const full = used >= MAX_TEAM;
  const [link, setLink] = useState<{ url: string; email: string } | null>(null);

  return (
    <section className="panel p-3.5" aria-labelledby="equipo">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="equipo" className="font-semibold">Equipo</h2>
        <span className="num text-sm text-ink-2">{used} de {MAX_TEAM} personas</span>
      </div>
      <p className="mt-1 text-[15px] text-ink-2">
        Invita a tu gerente para que lleve la carta: precios, agotados y productos. Cuenta, pagos y equipo siguen siendo solo tuyos.
      </p>

      <ul className="mt-3 divide-y divide-line rounded-[var(--radius-ctl)] border border-line">
        <Person icon={<UserRound className="h-4 w-4" />} title={ownerEmail} subtitle="Dueño · tú" />
        <AnimatePresence initial={false}>
          {members.map((m) => (
            <MemberItem key={m.uid} m={m} readOnly={readOnly} />
          ))}
          {invites.map((i) => (
            <InviteItem key={i.id} i={i} readOnly={readOnly} />
          ))}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {link && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden"
          >
            <LinkBox url={link.url} email={link.email} onClose={() => setLink(null)} />
          </motion.div>
        )}
      </AnimatePresence>

      {!readOnly && (full ? (
        <p className="mt-3 text-[15px] text-ink-2">Tu equipo está completo. Quita a alguien o cancela una invitación para invitar a otra persona.</p>
      ) : (
        <InviteForm onCreated={setLink} />
      ))}
    </section>
  );
}

function Person({ icon, title, subtitle, children }: { icon: React.ReactNode; title: string; subtitle: string; children?: React.ReactNode }) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.25, ease: EASE }}
      className="flex flex-wrap items-center gap-3 px-3 py-2.5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-ink-2" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        <span className="block break-words text-[13px] text-ink-2">{subtitle}</span>
      </span>
      {/* En celular los controles bajan a su propia línea, alineados con el texto. */}
      {children && <div className="flex basis-full items-center justify-between gap-2 pl-12 sm:basis-auto sm:justify-end sm:pl-0">{children}</div>}
    </motion.li>
  );
}

function MemberItem({ m, readOnly }: { m: MemberRow; readOnly: boolean }) {
  const router = useRouter();
  const [page, setPage] = useState(m.canEditPage);
  const [busy, run] = useBusy();
  const [ask, setAsk] = useState(false);
  return (
    <Person icon={<UserRound className="h-4 w-4" />} title={m.name || m.email} subtitle={m.name ? `Gerente · ${m.email}` : "Gerente"}>
      <label className="flex items-center gap-2 text-[14px] text-ink-2">
        <Switch
          checked={page}
          disabled={readOnly || busy}
          tone="brand"
          label={`${m.email} puede editar la página`}
          onCheckedChange={(v) =>
            run(async () => {
              setPage(v);
              const r = await setMemberPage(m.uid, v);
              if (!r.ok) {
                setPage(!v);
                return void toast.error(r.error);
              }
              toast.success(v ? "Ahora también puede editar la página" : "Ya no puede editar la página");
            })
          }
        />
        Editar página
      </label>
      {!readOnly && (
        <Button type="button" variant="ghost" size="sm" onClick={() => setAsk(true)} className="text-bad">
          Quitar
        </Button>
      )}
      <Confirm
        open={ask}
        onOpenChange={setAsk}
        danger
        title="¿Quitar del equipo?"
        description={`${m.email} pierde el acceso en este momento. Puedes volver a invitarlo después.`}
        confirmLabel="Quitar acceso"
        onConfirm={async () => {
          const r = await removeMember(m.uid);
          if (!r.ok) return void toast.error(r.error);
          toast.success("Acceso quitado");
          router.refresh();
        }}
      />
    </Person>
  );
}

function InviteItem({ i, readOnly }: { i: InviteRow; readOnly: boolean }) {
  const router = useRouter();
  const [busy, run] = useBusy();
  const days = Math.max(1, Math.ceil((i.expiresAt - Date.now()) / 86_400_000));
  return (
    <Person icon={<Link2 className="h-4 w-4" />} title={i.email} subtitle={`Invitación pendiente · vence en ${days} ${days === 1 ? "día" : "días"}${i.canEditPage ? " · con página" : ""}`}>
      {!readOnly && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          loading={busy}
          onClick={() =>
            run(async () => {
              const r = await cancelInvite(i.id);
              if (!r.ok) return void toast.error(r.error);
              toast.success("Invitación cancelada");
              router.refresh();
            })
          }
        >
          Cancelar
        </Button>
      )}
    </Person>
  );
}

function InviteForm({ onCreated }: { onCreated: (l: { url: string; email: string }) => void }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [page, setPage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useBusy();
  return (
    <form
      className="mt-3 space-y-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!EMAIL_RE.test(email.trim())) return setError("Escribe el correo de la persona que quieres invitar.");
        run(async () => {
          const r = await createInvite({ email, canEditPage: page });
          if (!r.ok) {
            setError(r.error);
            return void toast.error("No se creó la invitación", { description: r.error });
          }
          onCreated(r.data!);
          setEmail("");
          setPage(false);
          toast.success("Invitación lista", { description: "Copia el enlace y mándaselo." });
          router.refresh();
        });
      }}
    >
      <Field id="invite-email" type="email" inputMode="email" autoComplete="off" label="Correo de tu gerente" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label className="flex cursor-pointer items-start gap-3 text-[15px]">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]" checked={page} onChange={(e) => setPage(e.target.checked)} />
        <span>
          También puede editar la página
          <span className="block text-[13px] text-ink-2">Diseño, logo, portada, redes, Wi-Fi y horario. Lo puedes cambiar después.</span>
        </span>
      </label>
      <FormError message={error} />
      <Button type="submit" loading={busy} className="w-full sm:w-auto sm:px-6">
        Crear invitación
      </Button>
    </form>
  );
}

function LinkBox({ url, email, onClose }: { url: string; email: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Te invito a llevar la carta de nuestro negocio en Nir®. Entra con ${email}: ${url}`;
  return (
    <div className="mt-3 rounded-[var(--radius-ctl)] border border-brand/25 bg-brand-tint p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[15px]">
          <strong>Enlace para {email}.</strong> Sirve una sola vez, 7 días, y solo con ese correo.
        </p>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-surface">
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="num mt-2 break-all rounded-[8px] bg-surface px-2.5 py-2 text-[13px] text-ink-2 select-all">{url}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          onClick={async () => {
            await navigator.clipboard.writeText(url).catch(() => {});
            setCopied(true);
            toast.success("Enlace copiado");
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copiado" : "Copiar enlace"}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary min-h-9 gap-2 px-3 text-sm"
        >
          <MessageCircle className="h-4 w-4" /> Mandar por WhatsApp
        </a>
      </div>
      <p className="mt-2 text-[13px] text-ink-2">Por seguridad no lo volvemos a mostrar. Si se pierde, crea otra invitación.</p>
    </div>
  );
}
