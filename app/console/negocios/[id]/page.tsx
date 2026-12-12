import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { AuditTable } from "@/components/console/audit-table";
import { MenuImport } from "@/components/admin/menu-import";
import { CardsPanel, DeliveryForm, FeaturesPanel, PaymentForm, RenameForm, SlugForm, StatusActions, type Similar } from "@/components/console/tenant-panels";
import { similarNames } from "@/lib/domain/similar";
import { CLUB } from "@/lib/domain/club";
import { ORDERS } from "@/lib/domain/orders";
import { col } from "@/lib/server/db";
import { StatusBadge } from "@/components/ui/status-badge";
import { CONCEPT_LABELS } from "@/lib/domain/billing";
import { formatDate } from "@/lib/domain/dates";
import { formatPrice } from "@/lib/domain/money";
import { getAudit, getCards, getDraft, getPayments, getTenant, getUser } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/session";
import { adminAuth } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireStaff();
  const { id } = await params;
  const tenant = await getTenant(id);
  if (!tenant) notFound();
  const [owner, cards, payments, audit, draft] = await Promise.all([getUser(tenant.ownerUid), getCards(id), getPayments(id), getAudit(id, 50), getDraft(id)]);
  const b = tenant.billing;
  const ownerVerified = await adminAuth().getUser(tenant.ownerUid).then((u) => u.emailVerified).catch(() => false);
  // Otros negocios con nombre parecido (aviso al activar). Solo nombre, dirección y estado.
  const others = await col.tenants().select("name", "slug", "status").get();
  const similar: Similar[] = others.docs
    .filter((d) => d.id !== id && similarNames(tenant.name, String(d.data().name ?? "")))
    .map((d) => ({ id: d.id, name: String(d.data().name), slug: String(d.data().slug), status: d.data().status }));

  return (
    <div className="space-y-2.5">
      <Link href="/console" className="inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink"><ArrowLeft className="h-4 w-4" /> Negocios</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">{tenant.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[15px] text-ink-2">
            <StatusBadge status={tenant.status} />
            <a href={`/${tenant.slug}`} target="_blank" className="num inline-flex items-center gap-1 hover:text-ink">/{tenant.slug} <ExternalLink className="h-3.5 w-3.5" /></a>
            <span>· {owner?.email}</span>
            <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${ownerVerified ? "bg-ok-tint text-ok" : "bg-bad-tint text-bad"}`}>
              {ownerVerified ? "Correo verificado" : "Correo sin verificar"}
            </span>
          </p>
        </div>
        <StatusActions tenant={tenant} isSuper={s.role === "superadmin"} ownerVerified={ownerVerified} similar={similar} />
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Alta pagada" value={formatDate(b.setupPaidAt)} />
        <Fact label="Tarjetas entregadas" value={formatDate(b.cardsDeliveredAt)} />
        <Fact label="Próximo pago" value={b.nextPaymentAt ? formatDate(b.nextPaymentAt) : b.prepaidMonths ? `${b.prepaidMonths} meses prepagados` : "—"} />
        <Fact label="Carta" value={`${Object.keys(draft.items).length} productos`} />
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Registrar pago</h2>
          <PaymentForm tenantId={id} />
        </section>
        <section className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Pagos</h2>
          {payments.length === 0 ? (
            <p className="text-ink-2">Sin pagos.</p>
          ) : (
            <ul className="divide-y divide-line text-[15px]">
              {payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {CONCEPT_LABELS[p.concept]} <span className="text-sm text-ink-2">· {formatDate(p.paidAt)}{p.coversUntil ? ` · cubre hasta ${formatDate(p.coversUntil)}` : ""}</span>
                  </span>
                  <span className="num">{formatPrice(p.amountCents)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="mb-3 text-[15px] font-semibold">Entrega de tarjetas</h3>
            <DeliveryForm tenantId={id} delivered={b.cardsDeliveredAt} />
          </div>
        </section>
      </div>


      <section className="panel p-3.5">
        <h2 className="mb-4 font-semibold">Funciones del plan</h2>
        <FeaturesPanel tenantId={id} club={!!tenant.features?.club} plan={CLUB.planName} orders={!!tenant.features?.orders} ordersPlan={ORDERS.planName} />
      </section>

      <section className="panel p-3.5">
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-semibold">
            Cargar carta (CSV)
            <span className="text-sm font-normal text-ink-2">{Object.keys(draft.items).length} productos hoy</span>
          </summary>
          <p className="mb-4 mt-1 text-[15px] text-ink-2">
            Para dar de alta la carta del negocio a partir de las fotos de su carta impresa. Se publica al guardar y queda en la auditoría.
          </p>
          <MenuImport tenantId={id} currentItems={Object.keys(draft.items).length} />
        </details>
      </section>

      <section className="panel p-3.5">
        <h2 className="mb-4 font-semibold">Tarjetas</h2>
        <CardsPanel tenant={tenant} cards={cards} />
      </section>

      {s.role === "superadmin" && (
        <section className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Dirección del negocio</h2>
          <SlugForm tenantId={id} slug={tenant.slug} canRelease={tenant.status === "preview" && !tenant.activatedAt && cards.length === 0} />
        </section>
      )}

      {s.role === "superadmin" && (
        <section className="panel p-3.5">
          <h2 className="mb-4 font-semibold">Nombre del negocio</h2>
          <RenameForm tenantId={id} name={tenant.name} />
        </section>
      )}

      <section className="panel">
        <h2 className="px-4 pb-2 pt-4 font-semibold">Auditoría</h2>
        <AuditTable entries={audit} />
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-3.5">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}
