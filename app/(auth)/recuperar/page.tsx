import type { Metadata } from "next";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[1.02]">Crea una contraseña nueva</h1>
      <p className="mt-2 text-ink-2">Escribe tu correo y te mandamos un enlace para cambiarla.</p>
      <div className="mt-8">
        <ResetForm />
      </div>
    </>
  );
}
