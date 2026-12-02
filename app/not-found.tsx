import { SystemScreen } from "@/components/ui/system-screen";

export default function NotFound() {
  return (
    <SystemScreen
      code="404"
      title="Esta página no está aquí."
      body="Puede que la dirección tenga un error o que la página ya no exista. Desde el inicio encuentras todo lo demás."
      primary={{ label: "Volver al inicio", href: "/" }}
      secondary={{ label: "Entrar a mi negocio", href: "/entrar" }}
    />
  );
}
