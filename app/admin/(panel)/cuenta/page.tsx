import { CONCEPT_LABELS } from "@/lib/domain/billing";
import { formatDate } from "@/lib/domain/dates";
import { formatPrice } from "@/lib/domain/money";
import { kitMailUrl, SALES_EMAIL } from "@/lib/domain/links";
import { StatusBadge } from "@/components/ui/status-badge";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { getPayments } from "@/lib/server/db";
import { requireOwner } from "@/lib/server/session";
import { getTeam } from "@/lib/server/team";
import { TeamPanel } from "@/components/admin/team-panel";

export const metadata = { title: "Cuenta" };

/** RF23: plan, entrega de tarjetas, próximo pago e historial (solo lectura). */
export default async function Page() {
  const { tenant, session, role, canEditPage, readOnly } = await requireOwner();
  if (role === "manager") return <ManagerAccount business={tenant.name} email={session.email} canEditPage={canEditPage} />;
  const [payments, team] = await Promise.all([getPayments(tenant.id), getTeam(tenant.id)]);
  const b = tenant.billing;
  return (
    <Stagger className="mx-auto max-w-[1180px] space-y-2.5">
      <StaggerItem><h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Cuenta</h1></StaggerItem>

      <StaggerItem as="section" className="panel divide-y divide-line">
        <Row label="Estado"><StatusBadge status={tenant.status} /></Row>
        <Row label="Plan">{b.cycle === "annual" ? "Anual" : "Mensual"}</Row>
        <Row label="Alta pagada">{formatDate(b.setupPaidAt)}</Row>
        <Row label="Tarjetas entregadas">{formatDate(b.cardsDeliveredAt)}</Row>
        <Row label="Próximo pago">{b.nextPaymentAt ? formatDate(b.nextPaymentAt) : "Se fija al entregar tus tarjetas"}</Row>
        <Row label="Correo de la cuenta">{session.email}</Row>
      </StaggerItem>

      <StaggerItem as="div">
        <TeamPanel ownerEmail={session.email} members={team.members} invites={team.invites} readOnly={readOnly} />
      </StaggerItem>

      <StaggerItem as="section" className="panel p-3.5">
        <h2 className="font-semibold">Pagos</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-[15px] text-ink-2">Aún no hay pagos registrados.</p>
        ) : (
          <div className="-mx-4 mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-line text-sm text-ink-2">
                  <th className="px-4 py-2 font-medium">Fecha</th>
                  <th className="px-4 py-2 font-medium">Concepto</th>
                  <th className="px-4 py-2 font-medium">Cubre hasta</th>
                  <th className="px-4 py-2 text-right font-medium">Monto</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-2.5">{formatDate(p.paidAt)}</td>
                    <td className="px-4 py-2.5">{CONCEPT_LABELS[p.concept]}</td>
                    <td className="px-4 py-2.5">{formatDate(p.coversUntil)}</td>
                    <td className="num px-4 py-2.5 text-right">{formatPrice(p.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </StaggerItem>

      <StaggerItem as="div"><p className="text-[15px] text-ink-2">
        Los pagos se hacen por transferencia o liga de pago. ¿Dudas con tu cuenta o necesitas más tarjetas?{" "}
        <a href={kitMailUrl(tenant.name)} className="font-medium text-brand underline-offset-4 hover:underline">
          Escríbenos a {SALES_EMAIL}
        </a>
        .
      </p></StaggerItem>
    </Stagger>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <span className="text-[15px] text-ink-2">{label}</span>
      <span className="text-[15px] font-medium">{children}</span>
    </div>
  );
}

/** El gerente no ve plan ni pagos: solo su acceso. */
function ManagerAccount({ business, email, canEditPage }: { business: string; email: string; canEditPage: boolean }) {
  return (
    <Stagger className="mx-auto max-w-[1180px] space-y-2.5">
      <StaggerItem><h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Cuenta</h1></StaggerItem>
      <StaggerItem as="section" className="panel divide-y divide-line">
        <Row label="Negocio">{business}</Row>
        <Row label="Tu papel">Gerente</Row>
        <Row label="Puedes editar">{canEditPage ? "Carta y página" : "Carta"}</Row>
        <Row label="Tu correo">{email}</Row>
      </StaggerItem>
      <StaggerItem as="div"><p className="text-[15px] text-ink-2">
        El plan, los pagos y el equipo los lleva el dueño del negocio. Si necesitas más permisos, pídeselo a él.
      </p></StaggerItem>
    </Stagger>
  );
}
