import { OrdersPanel } from "@/components/admin/orders-panel";
import type { Order } from "@/lib/domain/types";

const ago = (m: number) => new Date(Date.now() - m * 60000).toISOString();
const o = (n: number, status: Order["status"], table: number | null, label: string, lines: [number, string, number][], mins: number): Order => ({
  id: `o${n}`, tenantId: "t", number: n, day: "", table, label, status, mode: "tab", tabId: null, paid: false, createdAt: ago(mins), updatedAt: ago(mins),
  lines: lines.map(([qty, name, cents]) => ({ itemId: name, name, variant: null, options: [], qty, unitCents: cents, lineCents: cents * qty, note: "", promo: null })),
  totalCents: lines.reduce((a, [q, , c]) => a + q * c, 0),
});

export default function Page() {
  const recent = [o(14, "new", 3, "", [[2, "Mezcal espadín", 9000], [1, "Guacamole", 9500]], 2), o(13, "preparing", null, "Ana", [[1, "Michelada", 7500]], 6), o(12, "delivered", 5, "", [[3, "Tacos al pastor", 2200]], 25)];
  return <OrdersPanel initial={{ active: true, mode: "tab", approval: false, askName: true, paused: false }} board={{ active: true, createdAt: ago(60 * 24 * 3) }} today={{ totals: { count: 14, cents: 284500 }, recent, openTabs: 3 }} canEdit readOnly={false} />;
}
