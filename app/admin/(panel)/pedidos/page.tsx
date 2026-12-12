import { OrdersLocked, OrdersPanel } from "@/components/admin/orders-panel";
import { SALES_EMAIL } from "@/lib/domain/links";
import { DEFAULT_ORDERING, ORDERS, ordersEnabled } from "@/lib/domain/orders";
import { boardInfo, ordersToday } from "@/lib/server/orders";
import { requireOwner } from "@/lib/server/session";

export const metadata = { title: "Pedidos" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const ctx = await requireOwner("menu");
  const { tenant } = ctx;
  if (!ordersEnabled(tenant)) return <OrdersLocked plan={ORDERS.planName} business={tenant.name} email={SALES_EMAIL} />;
  const [board, today] = await Promise.all([boardInfo(tenant.id), ordersToday(tenant.id)]);
  return <OrdersPanel initial={{ ...DEFAULT_ORDERING, ...tenant.ordering }} board={board} today={today} canEdit={ctx.can("page") && !ctx.readOnly} readOnly={ctx.readOnly} />;
}
