import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { QrDownload } from "@/components/admin/qr-download";
import { VerifyEmailButton } from "@/components/admin/verify-email";
import { CountUp, Stagger, StaggerItem } from "@/components/motion/reveal";
import { publicUrl } from "@/lib/domain/links";

export type HomeData = {
  name: string;
  /** Nombre de quien entra (de su cuenta); sin él, el saludo no lleva nombre. */
  person?: string | null;
  slug: string;
  live: boolean;
  today: number;
  week: number;
  items: number;
  checklist: { done: boolean; label: string; href: string }[];
  /** Correo de la cuenta sin verificar (cuentas con contraseña): primer pendiente. */
  unverifiedEmail?: string | null;
};

/** Inicio del panel. También se usa (con datos vacíos) como fondo de la bienvenida. */
export function HomeView({ d }: { d: HomeData }) {
  const total = d.checklist.length + (d.unverifiedEmail !== undefined ? 1 : 0);
  const pending = d.checklist.filter((c) => !c.done).length + (d.unverifiedEmail ? 1 : 0);
  const done = total - pending;
  return (
    <Stagger className="mx-auto max-w-[1180px] space-y-2.5">
      <StaggerItem>
        <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">{d.person ? `Hola, ${d.person}` : "Hola"}</h1>
        <p className="mt-1 text-[15px] text-ink-2">{d.name}</p>
      </StaggerItem>

      <StaggerItem as="section" className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Visitas">
        <Stat label="Visitas hoy" value={d.today} />
        <Stat label="Últimos 7 días" value={d.week} />
        <Stat label="Productos" value={d.items} />
      </StaggerItem>

      {pending > 0 && (
        <StaggerItem as="section" className="panel p-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold">Deja lista tu página</h2>
            <span className="num text-[13px] text-ink-2">
              {done}/{total}
            </span>
          </div>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full origin-left rounded-full bg-brand transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: `scaleX(${done / total})` }} />
          </div>
          <ul className="mt-1.5 divide-y divide-line">
            {d.unverifiedEmail && (
              <li className="flex min-h-12 items-center gap-3 py-1.5 text-[15px]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand bg-brand-tint">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                </span>
                <span className="min-w-0 flex-1">
                  Verifica tu correo
                  <span className="block truncate text-[13px] text-ink-2">Confirma que {d.unverifiedEmail} es tuyo. Sin esto no podemos activar tu página.</span>
                </span>
                <VerifyEmailButton email={d.unverifiedEmail} />
              </li>
            )}
            {d.checklist.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="group flex min-h-10 items-center gap-3 rounded-[8px] text-[15px] transition-colors hover:text-brand">
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${c.done ? "border-ok bg-ok text-white" : "border-line-2 group-hover:border-brand"}`}>
                    {c.done && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className={c.done ? "text-ink-2 line-through" : ""}>{c.label}</span>
                  {!c.done && <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-ink-3 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-brand" />}
                </Link>
              </li>
            ))}
          </ul>
        </StaggerItem>
      )}

      <StaggerItem as="section" className="panel p-3.5">
        <h2 className="text-[17px] font-semibold">Tu enlace</h2>
        {d.live ? (
          <div className="mt-3">
            <QrDownload url={publicUrl(d.slug)} slug={d.slug} />
          </div>
        ) : (
          <p className="mt-1.5 text-[15px] text-ink-2">
            Tu dirección será <span className="num text-ink">{publicUrl(d.slug).replace(/^https?:\/\//, "")}</span>. El QR para redes se habilita cuando AMOXTLI® active tu cuenta.
          </p>
        )}
      </StaggerItem>

      <StaggerItem as="section" className="grid gap-2 sm:grid-cols-2 sm:gap-3">
        <QuickLink href="/admin/carta" title="Cambia precios y agotados" body="Desde la lista, sin abrir cada producto." />
        <QuickLink href="/admin/estadisticas" title="Mira quién te visita" body="Toques por día, hora y mesa." />
      </StaggerItem>
    </Stagger>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel p-3 sm:p-3.5">
      <p className="truncate text-[13px] text-ink-2 sm:text-sm">{label}</p>
      <CountUp value={value} className="num mt-1 block text-[26px] font-medium leading-none sm:text-[30px]" />
    </div>
  );
}

function QuickLink({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="panel group flex items-center gap-3 p-3.5 transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-line-2 hover:shadow-[0_10px_24px_-14px_rgba(20,18,16,0.3)] active:translate-y-0 active:scale-[0.99]">
      <div className="flex-1">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-[14px] text-ink-2">{body}</p>
      </div>
      <ArrowRight className="h-5 w-5 shrink-0 text-ink-3 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-brand" />
    </Link>
  );
}
