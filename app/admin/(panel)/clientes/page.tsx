import "@fontsource/big-shoulders-display/800";
import "@fontsource-variable/instrument-sans";
import "@fontsource/young-serif";
import "@fontsource-variable/schibsted-grotesk";
import { ClubPanel, ClubLocked } from "@/components/admin/club-panel";
import { clubEnabled, DEFAULT_CLUB, CLUB } from "@/lib/domain/club";
import { SALES_EMAIL } from "@/lib/domain/links";
import { clubOverview, dayPin, pinStatus, scannerInfo } from "@/lib/server/club";
import { requireOwner } from "@/lib/server/session";

export const metadata = { title: "Clientes frecuentes" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const ctx = await requireOwner("menu");
  const { tenant } = ctx;
  if (!clubEnabled(tenant)) {
    return <ClubLocked plan={CLUB.planName} business={tenant.name} theme={tenant.theme} email={SALES_EMAIL} />;
  }
  const [overview, pin, scanner, pinState] = await Promise.all([clubOverview(tenant.id), dayPin(tenant.id), scannerInfo(tenant.id), pinStatus(tenant.id)]);
  return (
    <ClubPanel
      business={tenant.name}
      theme={tenant.theme}
      initial={{ ...DEFAULT_CLUB, ...tenant.club }}
      overview={overview}
      pin={pin}
      pinPaused={pinState.paused}
      scanner={scanner}
      canEdit={ctx.can("page") && !ctx.readOnly}
      readOnly={ctx.readOnly}
    />
  );
}
