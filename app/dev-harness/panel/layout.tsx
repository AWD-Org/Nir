import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { Toaster } from "@/components/ui/toaster";
import { fakeTenant, harnessOn } from "@/lib/dev/fakes";

// Igual que el layout real del panel, sin sesión.
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  if (!harnessOn()) notFound();
  const t = fakeTenant();
  return (
    <AdminShell tenant={{ name: t.name, slug: t.slug, status: t.status }} readOnly={false} userEmail="dueno@ejemplo.mx" clubOn ordersOn>
      {children}
      <Toaster />
    </AdminShell>
  );
}
