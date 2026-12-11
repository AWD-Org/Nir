import type { Metadata } from "next";
import Link from "next/link";
import { DinerAccountActions } from "@/components/club/diner-account";
import { Logo } from "@/components/ui/logo";
import { dinerCards, getDiner } from "@/lib/server/club";

export const metadata: Metadata = { title: "Mi cuenta de tarjetas", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ borrada?: string }> }) {
  const { borrada } = await searchParams;
  const diner = await getDiner();
  const cards = diner ? await dinerCards(diner.uid) : [];
  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-line px-4 py-4 md:px-8">
        <Logo />
      </header>
      <main className="mx-auto max-w-[520px] px-4 py-10">
        <h1 className="text-[30px] font-semibold leading-tight">Mi cuenta de tarjetas</h1>
        {!diner && borrada ? (
          <p className="mt-3 rounded-xl bg-ok-tint px-4 py-3 text-[16px] text-ok">Tu cuenta y tus tarjetas se borraron.</p>
        ) : !diner ? (
          <p className="mt-3 text-[16px] text-ink-2">No has entrado en este celular. Abre la página de un negocio y toca «Tarjeta de la casa».</p>
        ) : (
          <>
            <p className="mt-2 text-[16px] text-ink-2">
              {diner.name} · {diner.email}
            </p>
            <h2 className="mt-8 text-[18px] font-semibold">Tus tarjetas</h2>
            {cards.length === 0 ? (
              <p className="mt-2 text-ink-2">Aún no tienes tarjetas.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-white">
                {cards.map((c, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.tenantName}</p>
                      <p className="text-[14px] text-ink-2">
                        {c.stamps} de {c.goal} sellos · {c.visits} {c.visits === 1 ? "visita" : "visitas"}
                        {c.rewards ? ` · ${c.rewards} ${c.rewards === 1 ? "premio" : "premios"}` : ""}
                      </p>
                    </div>
                    {c.slug && (
                      <Link href={`/${c.slug}?tarjeta=1`} className="btn-secondary shrink-0">
                        Abrir
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <h2 className="mt-10 text-[18px] font-semibold">Tus datos</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              Guardamos tu nombre, tu correo y tus sellos. Cada negocio solo ve tu nombre con la inicial del apellido y tus visitas. Si borras tu cuenta, se borran tus tarjetas y premios en todos los negocios, y no se pueden recuperar.{" "}
              <Link href="/privacidad#comensales" className="underline underline-offset-2">
                Aviso de privacidad
              </Link>
            </p>
            <DinerAccountActions />
          </>
        )}
      </main>
    </div>
  );
}
