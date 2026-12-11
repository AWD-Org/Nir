import "@fontsource/big-shoulders-display/800";
import "@fontsource-variable/instrument-sans";
import "@fontsource/young-serif";
import "@fontsource-variable/schibsted-grotesk";
import { ClubLocked } from "@/components/admin/club-panel";
import { fakeTenant } from "@/lib/dev/fakes";
import { CLUB } from "@/lib/domain/club";

export default function Page() {
  const t = fakeTenant();
  return <ClubLocked plan={CLUB.planName} business={t.name} theme={t.theme} email="nir@amoxtli.tech" />;
}
