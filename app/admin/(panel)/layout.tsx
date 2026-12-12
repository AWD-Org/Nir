import { AdminShell } from "@/components/admin/shell";
import { Toaster } from "@/components/ui/toaster";
import { requireOwner } from "@/lib/server/session";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { tenant, readOnly, session, role, canEditPage } = await requireOwner();
  return (
    <AdminShell
      tenant={{ name: tenant.name, slug: tenant.slug, status: tenant.status }}
      readOnly={readOnly}
      userEmail={session.email}
      manager={role === "manager"}
      canEditPage={canEditPage}
      clubOn={!!tenant.features?.club}
      ordersOn={!!tenant.features?.orders}
    >
      {children}
      <Toaster />
    </AdminShell>
  );
}
