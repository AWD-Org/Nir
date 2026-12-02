import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default function Page() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[1.02]">Entra a tu negocio</h1>
      <p className="mt-2 text-ink-2">Cambia precios, marca agotados y mira cuántas mesas te visitan.</p>
      <div className="mt-8">
        <Suspense>
          <AuthForm mode="login" />
        </Suspense>
      </div>
      <p className="mt-8 text-center text-[15px] text-ink-2">
        ¿Aún no tienes cuenta?{" "}
        <Link href="/registro" className="font-semibold text-brand underline-offset-4 hover:underline">
          Crea una
        </Link>
      </p>
    </>
  );
}
