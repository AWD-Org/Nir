import "@fontsource/big-shoulders-display/800";
import "@fontsource-variable/instrument-sans";
import "@fontsource/young-serif";
import "@fontsource-variable/schibsted-grotesk";
import { ClubPanel } from "@/components/admin/club-panel";
import { fakeTenant } from "@/lib/dev/fakes";

const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

export default function Page({ searchParams }: { searchParams: Promise<{ vacio?: string }> }) {
  void searchParams;
  const t = fakeTenant();
  const recent = [
    { name: "Ana R.", stamps: 5, visits: 13, rewards: 1, redeemed: 1, d: 0 },
    { name: "Luis M.", stamps: 2, visits: 2, rewards: 0, redeemed: 0, d: 1 },
    { name: "Sofía G.", stamps: 7, visits: 7, rewards: 0, redeemed: 0, d: 2 },
    { name: "Jorge P.", stamps: 1, visits: 0, rewards: 0, redeemed: 0, d: 4 },
    { name: "Valeria C.", stamps: 0, visits: 16, rewards: 2, redeemed: 1, d: 6 },
  ].map((m, i) => ({ id: `m${i}`, ...m, lastAt: day(m.d) }));
  return (
    <ClubPanel
      business={t.name}
      theme={t.theme}
      initial={t.club!}
      overview={{ total: 48, capped: false, returning: 21, last30: { joins: 31, stamps: 96, rewards: 6, redeems: 5 }, recent }}
      pin="4827"
      scanner={{ active: true, createdAt: day(9) }}
      canEdit
      readOnly={false}
    />
  );
}
