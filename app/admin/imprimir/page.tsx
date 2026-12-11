import "@fontsource/big-shoulders-display/800";
import "@fontsource-variable/instrument-sans";
import "@fontsource/young-serif";
import "@fontsource-variable/schibsted-grotesk";
import { PrintMenu } from "@/components/admin/print-menu";
import { getDraft } from "@/lib/server/db";
import { requireOwner } from "@/lib/server/session";

export const metadata = { title: "Carta para imprimir", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { tenant } = await requireOwner("menu");
  return <PrintMenu tenant={tenant} draft={await getDraft(tenant.id)} />;
}
