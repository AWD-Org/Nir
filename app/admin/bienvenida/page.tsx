import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { HomeView } from "@/components/admin/home-view";
import { Onboarding } from "@/components/admin/onboarding";
import { Toaster } from "@/components/ui/toaster";
import { getUser } from "@/lib/server/db";
import { isStaffRole, requireSession } from "@/lib/server/session";

export const metadata = { title: "Bienvenido", robots: { index: false } };

/**
 * Alta del negocio: la tarjeta de bienvenida va sobre el panel tal como se verá (con datos vacíos),
 * translúcido detrás. Con el negocio ya creado, logo y portada siguen sobre el panel real.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ paso?: string }> }) {
  const s = await requireSession("/admin/bienvenida");
  if (isStaffRole(s.role)) redirect("/console");
  const { paso } = await searchParams;
  if (s.tenantId) redirect(paso === "logo" || paso === "portada" ? `/admin?bienvenida=${paso}` : "/admin");
  const user = await getUser(s.uid);
  return (
    <AdminShell tenant={{ name: "Tu negocio", slug: "tu-negocio", status: "preview" }} readOnly={false} viewingAs={false} userEmail={s.email}>
      <div inert aria-hidden>
        <HomeView
          d={{
            name: "tu negocio",
            slug: "tu-negocio",
            live: false,
            today: 0,
            week: 0,
            items: 0,
            checklist: [
              { done: false, label: "Sube tu logo", href: "#" },
              { done: false, label: "Agrega tus primeros 5 productos (0/5)", href: "#" },
              { done: false, label: "Pega tu enlace de reseñas de Google", href: "#" },
              { done: false, label: "Agrega al menos una red social", href: "#" },
              { done: false, label: "Escribe tu horario", href: "#" },
            ],
          }}
        />
      </div>
      <Onboarding step={0} needsTerms={!user?.termsAcceptedAt} />
      <Toaster />
    </AdminShell>
  );
}
