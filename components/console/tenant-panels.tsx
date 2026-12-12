"use client";

import { useBusy } from "@/lib/client/use-busy";
import { Working } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Ban, Download, Eye, Nfc, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Confirm } from "@/components/ui/confirm";
import { CONCEPT_LABELS } from "@/lib/domain/billing";
import { STATUS_LABELS } from "@/lib/domain/constants";
import { formatDate } from "@/lib/domain/dates";
import { parsePrice } from "@/lib/domain/money";
import type { Card, PaymentConcept, Tenant } from "@/lib/domain/types";
import { lockTag, nfcSupported, verifyUrl, writeUrl } from "@/lib/cards/nfc";
import { cardUrl } from "@/lib/cards/suffix";
import { SITE_URL } from "@/lib/domain/links";

/** La dirección de la tarjeta se arma con el dominio vigente, no con el que había al generarla. */
const urlOf = (c: Card) => cardUrl(SITE_URL, c.slug, c.table, c.suffix);
import { changeSlug, disableCard, generateCards, markCardWritten, recordDelivery, recordPayment, releaseSlug, renameTenant, setFeature, setStatus } from "@/app/console/actions";
import { Switch } from "@/components/ui/switch";

type R = { ok: true; data?: unknown } | { ok: false; error: string };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

function useAction() {
  const router = useRouter();
  const [pending, start] = useBusy();
  // Devuelve una promesa para que los diálogos de confirmación esperen a que termine.
  const exec = (p: () => Promise<R>, ok: string, after?: () => void) =>
    start(async () => {
      const r = await p();
      if (!r.ok) return void toast.error(r.error);
      toast.success(ok);
      after?.();
      router.refresh();
    });
  return { pending, exec };
}

/* ---------- Estado de la cuenta ---------- */

export interface Similar {
  id: string;
  name: string;
  slug: string;
  status: Tenant["status"];
}

export function StatusActions({ tenant, isSuper, ownerVerified, similar = [] }: { tenant: Tenant; isSuper: boolean; ownerVerified: boolean; similar?: Similar[] }) {
  const { pending, exec } = useAction();
  const router = useRouter();
  const [confirm, setConfirm] = useState<null | "suspended" | "cancelled">(null);
  const [askActivate, setAskActivate] = useState(false);
  const canActivate = ["preview", "suspended"].includes(tenant.status);
  const activate = () => exec(() => setStatus(tenant.id, "active"), "Cuenta activada; la página ya es pública");
  return (
    <div className="flex flex-wrap gap-2">
      {canActivate && similar.length > 0 && <SimilarWarning similar={similar} />}
      {canActivate && (
        <button className="btn-primary" disabled={pending || !tenant.billing.setupPaidAt || !ownerVerified} title={!tenant.billing.setupPaidAt ? "Registra primero el pago del alta" : !ownerVerified ? "El dueño aún no verifica su correo" : undefined} onClick={() => (similar.length ? setAskActivate(true) : activate())}>
          {pending && <Working />} Activar cuenta
        </button>
      )}
      <Confirm
        open={askActivate}
        onOpenChange={setAskActivate}
        title="¿Es el dueño real?"
        description={`Hay ${similar.length === 1 ? "otro negocio" : `${similar.length} negocios`} con nombre parecido a “${tenant.name}”. Activa solo si confirmaste en persona que esta cuenta es del dueño.`}
        confirmLabel="Sí, activar"
        onConfirm={activate}
      />
      {["active", "due", "grace"].includes(tenant.status) && (
        <button className="btn-danger" disabled={pending} onClick={() => setConfirm("suspended")}>Suspender</button>
      )}
      {isSuper && tenant.status !== "cancelled" && (
        <button className="btn-ghost text-bad" disabled={pending} onClick={() => setConfirm("cancelled")}>Cancelar cuenta</button>
      )}
      {!tenant.billing.setupPaidAt && canActivate && <p className="w-full text-sm text-ink-2">Para activar, registra primero el pago del alta (RN02).</p>}
      {!ownerVerified && canActivate && <p className="w-full text-sm text-bad">Para activar, el dueño tiene que verificar su correo desde su panel.</p>}
      <Confirm
        open={!!confirm}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={confirm === "cancelled" ? "¿Cancelar esta cuenta?" : "¿Suspender esta cuenta?"}
        description={confirm === "cancelled" ? "La página deja de mostrarse. Los datos se conservan 12 meses y después se borran." : "La página pública mostrará “Menú no disponible” y el admin queda en solo lectura. No se borra nada."}
        confirmLabel={confirm === "cancelled" ? "Cancelar cuenta" : "Suspender"}
        onConfirm={() => exec(() => setStatus(tenant.id, confirm!), confirm === "cancelled" ? "Cuenta cancelada" : "Cuenta suspendida")}
      />
    </div>
  );
}

/** Aviso antes de activar: otro negocio con nombre parecido puede ser una suplantación o un duplicado. */
function SimilarWarning({ similar }: { similar: Similar[] }) {
  return (
    <div className="w-full rounded-[var(--radius-ctl)] border border-warn/40 bg-warn-tint p-3 text-[15px]" role="status">
      <p className="font-semibold">Nombre parecido a {similar.length === 1 ? "otro negocio" : `${similar.length} negocios`}</p>
      <ul className="mt-1.5 space-y-1">
        {similar.map((x) => (
          <li key={x.id}>
            <a href={`/console/negocios/${x.id}`} className="font-medium underline underline-offset-4">{x.name}</a>{" "}
            <span className="num text-ink-2">/{x.slug}</span> <span className="text-ink-2">· {STATUS_LABELS[x.status]}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-ink-2">Antes de activar, confirma que esta cuenta es del dueño real. Si alguien apartó la dirección de otro, libérala abajo.</p>
    </div>
  );
}

/* ---------- Registrar pago (RF40) ---------- */

export function PaymentForm({ tenantId }: { tenantId: string }) {
  const { pending, exec } = useAction();
  const [f, setF] = useState({ concept: "setup" as PaymentConcept, amount: "", method: "transfer", reference: "", paidAt: today() });
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const cents = parsePrice(f.amount);
        if (cents === null) return void toast.error("Escribe el monto, por ejemplo 1490.");
        exec(() => recordPayment(tenantId, { concept: f.concept, amountCents: cents, method: f.method, reference: f.reference, paidAt: f.paidAt }), "Pago registrado", () => setF((x) => ({ ...x, amount: "", reference: "" })));
      }}
    >
      <Select id="pay-concept" label="Concepto" value={f.concept} onChange={(e) => setF({ ...f, concept: e.target.value as PaymentConcept })}>
        {(Object.keys(CONCEPT_LABELS) as PaymentConcept[]).map((c) => <option key={c} value={c}>{CONCEPT_LABELS[c]}</option>)}
      </Select>
      <Field id="pay-amount" label="Monto (MXN)" prefix="$" inputClassName="num" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
      <Select id="pay-method" label="Método" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
        <option value="transfer">Transferencia</option>
        <option value="stripe_link">Liga de pago</option>
      </Select>
      <Field id="pay-date" type="date" label="Fecha de pago" value={f.paidAt} onChange={(e) => setF({ ...f, paidAt: e.target.value })} />
      <Field id="pay-ref" className="sm:col-span-2" label="Folio o referencia" maxLength={80} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
      <div className="sm:col-span-2">
        <button className="btn-dark w-full sm:w-auto" disabled={pending}>{pending && <Working />}Registrar pago</button>
        <p className="hint">Mensualidad y anualidad extienden la vigencia; si se pagan antes de entregar tarjetas, cuentan desde la entrega.</p>
      </div>
    </form>
  );
}

/* ---------- Entrega de tarjetas (RF41) ---------- */

export function DeliveryForm({ tenantId, delivered }: { tenantId: string; delivered: string | null }) {
  const { pending, exec } = useAction();
  const [date, setDate] = useState(today());
  return (
    <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); exec(() => recordDelivery(tenantId, date), "Entrega registrada; el primer cobro queda a un mes"); }}>
      <Field id="del-date" type="date" label="Fecha de entrega" value={date} onChange={(e) => setDate(e.target.value)} />
      <button className="btn-secondary min-h-14" disabled={pending}>{pending && <Working />}{delivered ? "Corregir entrega" : "Registrar entrega"}</button>
      {delivered && <p className="w-full text-sm text-ink-2">Entregadas el {formatDate(delivered)}.</p>}
    </form>
  );
}

/* ---------- Tarjetas (RF32–RF36, RF45) ---------- */

const CARD_STATUS: Record<Card["status"], string> = { produced: "Producida", delivered: "Entregada", disabled: "Desactivada" };

export function CardsPanel({ tenant, cards }: { tenant: Tenant; cards: Card[] }) {
  const { pending, exec } = useAction();
  const [tables, setTables] = useState(String(Math.max(tenant.tables.length, 10)));
  const [confirm, setConfirm] = useState<{ card: Card; replace: boolean } | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [nfc, setNfc] = useState<{ card: Card; step: string } | null>(null);
  const live = cards.filter((c) => c.status !== "disabled");

  const pdfLock = useRef(false);
  async function downloadPdf(list: Card[]) {
    if (pdfLock.current) return;
    pdfLock.current = true;
    setPdfBusy(true);
    try {
      const { buildCardsPdf } = await import("@/lib/cards/pdf");
      const bytes = await buildCardsPdf({
        name: tenant.name,
        logoImageId: tenant.profile.logoImageId,
        cards: list.map((c) => ({ table: c.table, url: urlOf(c) })),
        wifi: tenant.wifi.enabled ? { ssid: tenant.wifi.ssid, password: tenant.wifi.password } : null,
      });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `nir-${tenant.slug}-tarjetas.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No pudimos generar el PDF.");
    } finally {
      setPdfBusy(false);
      pdfLock.current = false;
    }
  }

  const nfcLock = useRef(false);
  async function writeNfc(card: Card) {
    if (!nfcSupported()) return void toast.error("El grabado NFC funciona en Chrome para Android.");
    if (nfcLock.current) return;
    nfcLock.current = true;
    const ctrl = new AbortController();
    try {
      setNfc({ card, step: "Acerca la tarjeta al celular para grabar." });
      await writeUrl(urlOf(card), ctrl.signal);
      setNfc({ card, step: "Grabada. Acércala otra vez para verificar." });
      const ok = await verifyUrl(urlOf(card), ctrl.signal);
      if (!ok) throw new Error("La tarjeta no tiene la dirección correcta. Vuelve a grabarla.");
      setNfc({ card, step: "Verificada. Acércala una última vez para bloquearla." });
      await lockTag(ctrl.signal);
      await markCardWritten(card.id);
      toast.success(`Mesa ${card.table}: grabada, verificada y bloqueada`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo grabar la tarjeta.");
    } finally {
      ctrl.abort();
      setNfc(null);
      nfcLock.current = false;
    }
  }

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); exec(() => generateCards(tenant.id, Number(tables)), "Tarjetas generadas"); }}>
        <Field id="tables" type="number" min={1} max={100} label="Mesas" className="w-28" inputClassName="num" value={tables} onChange={(e) => setTables(e.target.value)} />
        <button className="btn-dark min-h-14" disabled={pending}>{pending && <Working />}Generar tarjetas</button>
        <button type="button" className="btn-secondary min-h-14" disabled={pdfBusy || live.length === 0} onClick={() => downloadPdf(live)}>
          {pdfBusy ? <Working /> : <Download className="h-4 w-4" />} PDF para imprenta
        </button>
        <p className="w-full text-sm text-ink-2">
          Incluidas en el alta: <span className="num">{tenant.billing.includedCards}</span> · vigentes: <span className="num">{live.length}</span>. Solo se crean tarjetas para mesas que no tengan una vigente.
        </p>
      </form>

      {nfc && (
        <div className="flex items-center gap-3 rounded-lg border border-brand/30 bg-brand-tint px-4 py-3" role="status">
          <Nfc className="h-5 w-5 text-brand-strong" />
          <p className="text-[15px]"><strong>Mesa {nfc.card.table}.</strong> {nfc.step}</p>
        </div>
      )}

      {cards.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-ink-2">
                <th className="px-3 py-2 font-medium">Mesa</th>
                <th className="px-3 py-2 font-medium">Dirección grabada</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="px-3 py-2 font-medium">NFC</th>
                <th className="px-3 py-2 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.id} className={`border-b border-line/70 last:border-0 ${c.status === "disabled" ? "text-ink-3" : ""}`}>
                  <td className="num px-3 py-2">{c.table}</td>
                  <td className="num px-3 py-2">{urlOf(c).replace(/^https?:\/\//, "")}</td>
                  <td className="px-3 py-2">{CARD_STATUS[c.status]}{c.disabledAt ? ` · ${formatDate(c.disabledAt)}` : ""}</td>
                  <td className="px-3 py-2">{c.writtenAt ? "Bloqueada" : "—"}</td>
                  <td className="px-3 py-2">
                    {c.status !== "disabled" && (
                      <div className="flex justify-end gap-1">
                        <button className="btn-ghost min-h-9 px-2 text-sm" disabled={!!nfc} onClick={() => writeNfc(c)} title="Grabar NFC (Chrome Android)"><Nfc className="h-4 w-4" />Grabar</button>
                        <button className="btn-ghost min-h-9 px-2 text-sm" disabled={pdfBusy} onClick={() => downloadPdf([c])} title="PDF de esta tarjeta"><Download className="h-4 w-4" /></button>
                        <button className="btn-ghost min-h-9 px-2 text-sm" onClick={() => setConfirm({ card: c, replace: true })} title="Reponer"><RefreshCw className="h-4 w-4" /></button>
                        <button className="btn-ghost min-h-9 px-2 text-sm hover:text-bad" onClick={() => setConfirm({ card: c, replace: false })} title="Desactivar"><Ban className="h-4 w-4" /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Confirm
        open={!!confirm}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={confirm?.replace ? `¿Reponer la tarjeta de la mesa ${confirm.card.table}?` : `¿Desactivar la tarjeta de la mesa ${confirm?.card.table}?`}
        description={confirm?.replace ? "La tarjeta actual deja de funcionar al instante y se crea una nueva con otro código para grabar e imprimir. La reposición se cobra aparte." : "La tarjeta deja de funcionar al instante y muestra “Menú no disponible”. Queda en el historial."}
        confirmLabel={confirm?.replace ? "Reponer" : "Desactivar"}
        onConfirm={() => exec(() => disableCard(confirm!.card.id, confirm!.replace), confirm!.replace ? "Tarjeta repuesta" : "Tarjeta desactivada")}
      />
    </div>
  );
}

/* ---------- Cambio de slug (solo superadmin) ---------- */

export function SlugForm({ tenantId, slug, canRelease = false }: { tenantId: string; slug: string; canRelease?: boolean }) {
  const { pending, exec } = useAction();
  const [value, setValue] = useState(slug);
  const [ask, setAsk] = useState(false);
  return (
    <>
    {canRelease && (
      <div className="mb-4 rounded-[var(--radius-ctl)] border border-line p-3">
        <p className="text-[15px] font-medium">Liberar /{slug}</p>
        <p className="mt-1 text-sm text-ink-2">Este negocio no se ha activado y no tiene tarjetas. Si apartó el nombre de otro restaurante, libera la dirección: recibe una al azar y /{slug} queda disponible, sin redirección.</p>
        <button type="button" className="btn-secondary mt-2.5" disabled={pending} onClick={() => setAsk(true)}>
          {pending && <Working />} Liberar dirección
        </button>
        <Confirm
          open={ask}
          onOpenChange={setAsk}
          danger
          title={`¿Liberar /${slug}?`}
          description="El negocio recibe una dirección nueva al azar y esta queda libre para otro. Queda en la auditoría."
          confirmLabel="Liberar"
          onConfirm={() => exec(() => releaseSlug(tenantId), `Listo: /${slug} quedó libre`)}
        />
      </div>
    )}
    <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); exec(() => changeSlug(tenantId, value), "Dirección cambiada; la anterior redirige a la nueva"); }}>
      <Field id="slug-new" label="Nueva dirección" className="min-w-0 flex-1" inputClassName="num" value={value} onChange={(e) => setValue(e.target.value.toLowerCase())} />
      <button className="btn-secondary min-h-14" disabled={pending || value === slug}>Cambiar</button>
      <p className="w-full text-sm text-ink-2">Las tarjetas grabadas con la dirección anterior siguen funcionando.</p>
    </form>
    </>
  );
}

/* ---------- Nombre del negocio ---------- */

export function RenameForm({ tenantId, name }: { tenantId: string; name: string }) {
  const { pending, exec } = useAction();
  const [value, setValue] = useState(name);
  return (
    <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); exec(() => renameTenant(tenantId, value), "Nombre cambiado"); }}>
      <Field id="name-new" label="Nombre del negocio" className="min-w-0 flex-1" maxLength={60} value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="btn-secondary min-h-14" disabled={pending || value.trim() === name}>{pending && <Working />} Guardar</button>
      <p className="w-full text-sm text-ink-2">Se ve en la página al instante. No cambia la dirección ni las tarjetas ya grabadas.</p>
    </form>
  );
}

/* ---------- Funciones del plan ---------- */

export function FeaturesPanel({ tenantId, club, plan, orders, ordersPlan }: { tenantId: string; club: boolean; plan: string; orders: boolean; ordersPlan: string }) {
  const { pending, exec } = useAction();
  return (
    <div className="space-y-4">
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="font-medium">Pedidos desde la mesa</p>
        <p className="mt-0.5 text-[15px] text-ink-2">Parte de {ordersPlan}. Encendido, el dueño elige el modo y abre su pantalla de comandas. Apagarlo quita el botón de pedir de la carta.</p>
      </div>
      <Switch
        checked={orders}
        disabled={pending}
        label="Pedidos desde la mesa"
        tone="brand"
        onCheckedChange={(v) => exec(() => setFeature(tenantId, "orders", v), v ? "Pedidos encendidos" : "Pedidos apagados")}
      />
    </div>
    <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
      <div>
        <p className="font-medium">Tarjeta de la casa (clientes frecuentes)</p>
        <p className="mt-0.5 text-[15px] text-ink-2">
          Parte de {plan}. Encendida, el dueño la configura en su panel. Apagarla la quita de la página pero conserva clientes y sellos.
        </p>
      </div>
      <Switch
        checked={club}
        disabled={pending}
        label="Tarjeta de la casa"
        tone="brand"
        onCheckedChange={(v) => exec(() => setFeature(tenantId, "club", v), v ? "Tarjeta de la casa encendida" : "Tarjeta de la casa apagada")}
      />
    </div>
    </div>
  );
}
