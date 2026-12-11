import type { Metadata, Viewport } from "next";
import { Scanner } from "@/components/club/scanner";

export const metadata: Metadata = { title: "Escáner de tarjetas", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#0e0e10" };

export default function Page() {
  return <Scanner />;
}
