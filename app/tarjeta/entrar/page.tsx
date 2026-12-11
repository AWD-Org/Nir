import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DinerSignIn } from "@/components/club/diner-sign-in";
import { inSentence } from "@/lib/domain/club";
import { isPublic } from "@/lib/domain/constants";
import { displayClassOf, themeVars } from "@/lib/themes/vars";
import { getPublicPage, resolveSlug } from "@/lib/server/public-data";

export const metadata: Metadata = { title: "Tu tarjeta de la casa", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ n?: string; via?: string }> };

export default async function Page({ searchParams }: Props) {
  const { n, via } = await searchParams;
  const info = n && /^[a-z0-9-]{3,40}$/i.test(n) ? await resolveSlug(n.toLowerCase()) : null;
  const page = info ? await getPublicPage(info.tenantId) : null;
  if (!info || !page || !isPublic(page.status) || !page.club) notFound();
  return (
    <div style={themeVars(page.theme)} className="min-h-dvh">
      <style>{`html,body{background:${(themeVars(page.theme) as { backgroundColor: string }).backgroundColor}}`}</style>
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-6 py-8">
        <DinerSignIn
          tenantId={info.tenantId}
          slug={info.currentSlug}
          business={page.name}
          reward={inSentence(page.club.reward)}
          goal={page.club.goal}
          via={via === "google" ? "google" : "correo"}
          displayClass={displayClassOf(page.theme)}
        />
      </div>
    </div>
  );
}
