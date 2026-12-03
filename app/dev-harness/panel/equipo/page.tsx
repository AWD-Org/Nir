import { TeamPanel } from "@/components/admin/team-panel";

export default function Page() {
  const in3 = Date.now() + 3 * 86_400_000;
  return (
    <div className="mx-auto max-w-[1180px] space-y-2.5">
      <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Cuenta</h1>
      <TeamPanel
        ownerEmail="dueno@ejemplo.mx"
        members={[{ uid: "u1", email: "gerente@ejemplo.mx", name: "Laura Gerente", canEditPage: false, addedAt: "" }]}
        invites={[{ id: "i1", email: "turno@ejemplo.mx", canEditPage: true, expiresAt: in3 }]}
        readOnly={false}
      />
    </div>
  );
}
