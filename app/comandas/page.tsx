import type { Metadata, Viewport } from "next";
import { OrdersBoard } from "@/components/orders/board";

export const metadata: Metadata = { title: "Comandas", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#0e0e10" };

export default function Page() {
  return <OrdersBoard />;
}
