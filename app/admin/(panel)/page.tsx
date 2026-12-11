import { HomeView } from "@/components/admin/home-view";
import { adminAuth } from "@/lib/firebase/admin";
import { Onboarding } from "@/components/admin/onboarding";
import { isPublic } from "@/lib/domain/constants";
import { dayKey, lastDayKeys } from "@/lib/domain/dates";
import { hasSchedule } from "@/lib/domain/schedule";
import { getDraft, getStats } from "@/lib/server/db";
import { requireOwner } from "@/lib/server/session";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ bienvenida?: string }> }) {
  const { tenant, session, role, canEditPage } = await requireOwner();
  // La cookie guarda el estado del momento en que se entró: si dice que no, se confirma con Firebase.
  const verified = session.emailVerified || (await adminAuth().getUser(session.uid).then((u) => u.emailVerified).catch(() => false));
  const { bienvenida } = await searchParams;
  const days = lastDayKeys(7);
  const [draft, stats] = await Promise.all([getDraft(tenant.id), getStats(tenant.id, days[0])]);
  const items = Object.keys(draft.items).length;

  return (
    <>
      <HomeView
        d={{
          name: tenant.name,
          // Solo el nombre de pila; si la cuenta no tiene nombre (solo correo), no se saluda con el correo.
          person: session.name && !session.name.includes("@") ? session.name.trim().split(/\s+/)[0] : null,
          slug: tenant.slug,
          live: isPublic(tenant.status),
          today: stats.find((s) => s.date === dayKey())?.visits ?? 0,
          week: stats.reduce((a, s) => a + (s.visits ?? 0), 0),
          items,
          unverifiedEmail: verified ? null : session.email,
          // El gerente sin permiso de página solo ve lo que le toca (la carta).
          checklist: [
            { done: !!tenant.profile.logoImageId, label: "Sube tu logo", href: "/admin/pagina#datos" },
            { done: items >= 5, label: `Agrega tus primeros 5 productos (${Math.min(items, 5)}/5)`, href: "/admin/carta" },
            { done: !!tenant.links.googleReviewUrl, label: "Pega tu enlace de reseñas de Google", href: "/admin/pagina#enlaces" },
            { done: Object.entries(tenant.links).some(([k, v]) => k !== "googleReviewUrl" && !!v), label: "Agrega al menos una red social", href: "/admin/pagina#enlaces" },
            { done: !!tenant.profile.hours || hasSchedule(tenant.profile.schedule), label: "Pon tu horario", href: "/admin/pagina#horario" },
          ].filter((c) => role === "owner" || canEditPage || c.href === "/admin/carta"),
        }}
      />
      {/* Bienvenida: logo y portada sobre el panel recién creado. */}
      {(bienvenida === "logo" || bienvenida === "portada") && <Onboarding step={bienvenida === "logo" ? 1 : 2} />}
    </>
  );
}
