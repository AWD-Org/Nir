import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Crea tu cuenta de Nir® y arma la carta digital de tu restaurante o bar en minutos.",
  alternates: { canonical: "/registro" },
};

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[1.02]">Crea tu cuenta</h1>
      <p className="mt-2 text-ink-2">
        Arma tu página y tu carta desde hoy. Se publica el día que instalamos tus tarjetas.
      </p>
      <div className="mt-8">
        <Suspense>
          <AuthForm mode="register" />
        </Suspense>
      </div>
      <p className="mt-8 text-center text-[15px] text-ink-2">
        ¿Ya tienes cuenta?{" "}
        <Link href="/entrar" className="font-semibold text-brand underline-offset-4 hover:underline">
          Entra
        </Link>
      </p>
    </>
  );
}
