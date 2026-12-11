import { HomeView } from "@/components/admin/home-view";
import { Onboarding } from "@/components/admin/onboarding";

export default async function Page({ searchParams }: { searchParams: Promise<{ bienvenida?: string }> }) {
  const { bienvenida } = await searchParams;
  return (
    <>
      <HomeView
        d={{
          name: "Cantina El Ejemplo", person: "Eli", slug: "cantina-el-ejemplo", live: false, today: 12, week: 86, items: 14, unverifiedEmail: "dueno@ejemplo.mx",
          checklist: [
            { done: true, label: "Sube tu logo", href: "#" },
            { done: true, label: "Agrega tus primeros 5 productos (5/5)", href: "#" },
            { done: false, label: "Pega tu enlace de reseñas de Google", href: "#" },
            { done: false, label: "Agrega al menos una red social", href: "#" },
            { done: false, label: "Escribe tu horario", href: "#" },
          ],
        }}
      />
      {(bienvenida === "logo" || bienvenida === "portada") && <Onboarding step={bienvenida === "logo" ? 1 : 2} />}
    </>
  );
}
