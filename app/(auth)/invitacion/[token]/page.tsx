import type { Metadata } from "next";
import Link from "next/link";
import { adminAuth } from "@/lib/firebase/admin";
import { col } from "@/lib/server/db";
import { getSession, isStaffRole } from "@/lib/server/session";
import { inviteId, sameEmail, type InviteDoc } from "@/lib/server/team";
import { AcceptInvite, SwitchAccount } from "@/components/auth/accept-invite";
import { VerifyEmailButton } from "@/components/admin/verify-email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invitación", robots: { index: false, follow: false } };

/** Enlace que el dueño manda a su gerente. Un solo uso, 7 días, solo para el correo invitado. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const snap = token.length >= 20 && token.length <= 64 ? await col.invites().doc(inviteId(token)).get() : null;
  const inv = snap?.exists ? (snap.data() as InviteDoc) : null;
  const here = `/invitacion/${token}`;

  if (!inv || inv.usedAt || inv.expiresAt < Date.now()) {
    return (
      <Box title="Esta invitación ya no sirve" body={!inv ? "El enlace no existe o lo cancelaron." : inv.usedAt ? "Ya se usó." : "Venció: las invitaciones duran 7 días."}>
        <p className="text-[15px] text-ink-2">Pide al dueño del negocio que te mande un enlace nuevo desde su panel (Cuenta → Equipo).</p>
        <Link href="/entrar" className="btn-secondary mt-6 w-full">Ir a entrar</Link>
      </Box>
    );
  }

  const intro = `Te invitaron a llevar la carta de ${inv.tenantName} en Nir®.`;
  const s = await getSession();

  if (!s) {
    return (
      <Box title="Te invitaron a Nir®" body={intro}>
        <p className="text-[15px] text-ink-2">
          La invitación es para <strong className="font-medium text-ink">{inv.email}</strong>. Crea tu cuenta o entra con ese correo.
        </p>
        <div className="mt-6 space-y-2.5">
          <Link href={`/registro?next=${encodeURIComponent(here)}`} className="btn-primary w-full">Crear mi cuenta</Link>
          <Link href={`/entrar?next=${encodeURIComponent(here)}`} className="btn-secondary w-full">Ya tengo cuenta, entrar</Link>
        </div>
      </Box>
    );
  }

  if (isStaffRole(s.role)) {
    return (
      <Box title="Usa otra cuenta" body="La cuenta de AMOXTLI® no puede ser parte de un negocio.">
        <SwitchAccount next={here} />
      </Box>
    );
  }

  if (!sameEmail(s.email, inv.email)) {
    return (
      <Box title="Esta invitación es para otro correo" body={intro}>
        <p className="text-[15px] text-ink-2">
          Entraste como <strong className="font-medium text-ink">{s.email}</strong>, pero la invitación es para{" "}
          <strong className="font-medium text-ink">{inv.email}</strong>.
        </p>
        <SwitchAccount next={here} />
      </Box>
    );
  }

  const verified = s.emailVerified || (await adminAuth().getUser(s.uid).then((u) => u.emailVerified).catch(() => false));
  if (!verified) {
    return (
      <Box title="Verifica tu correo" body={intro}>
        <p className="text-[15px] text-ink-2">
          Antes de unirte, confirma <strong className="font-medium text-ink">{s.email}</strong> con el enlace que te mandamos. Si no lo ves, revisa spam o pide otro.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <VerifyEmailButton email={s.email} />
          <Link href={here} className="btn-secondary w-full">Ya lo verifiqué</Link>
        </div>
      </Box>
    );
  }

  return (
    <Box title="Únete al equipo" body={intro}>
      <ul className="space-y-1.5 text-[15px] text-ink-2">
        <li>· Cambias productos, precios y agotados.</li>
        <li>· Ves las visitas de la página.</li>
        <li>· {inv.canEditPage ? "También puedes editar la página (diseño, logo, redes)." : "La página, la cuenta y los pagos los lleva el dueño."}</li>
      </ul>
      <AcceptInvite token={token} />
    </Box>
  );
}

function Box({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[1.02]">{title}</h1>
      <p className="mt-2 text-ink-2">{body}</p>
      <div className="mt-6">{children}</div>
    </>
  );
}
