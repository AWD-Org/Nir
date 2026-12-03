import { TeamPanel } from "@/components/admin/team-panel";

export default function Page() {
  return (
    <div className="mx-auto max-w-[1180px] space-y-2.5">
      <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Cuenta</h1>
      <TeamPanel ownerEmail="dueno@ejemplo.mx" members={[]} invites={[]} readOnly={false} />
    </div>
  );
}
