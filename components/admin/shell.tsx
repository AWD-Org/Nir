"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { motion, MotionConfig } from "motion/react";
import { logout } from "@/components/auth/auth-client";
import { BookTextIcon } from "@/components/icons/animated/book-text";
import { ChartColumnIncreasingIcon } from "@/components/icons/animated/chart-column-increasing";
import { ExternalLinkIcon } from "@/components/icons/animated/external-link";
import { EyeIcon } from "@/components/icons/animated/eye";
import { HomeIcon } from "@/components/icons/animated/home";
import { LogoutIcon } from "@/components/icons/animated/logout";
import { PaletteIcon } from "@/components/icons/animated/palette";
import { UsersIcon } from "@/components/icons/animated/users";
import { BellIcon } from "@/components/icons/animated/bell";
import { WalletIcon } from "@/components/icons/animated/wallet";
import { Working } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/logo";
import { StatusBadge } from "@/components/ui/status-badge";
import { isPublic } from "@/lib/domain/constants";
import { kitMailUrl } from "@/lib/domain/links";
import type { TenantStatus } from "@/lib/domain/types";

type AnimIcon = React.ForwardRefExoticComponent<
  { size?: number; className?: string } & React.RefAttributes<{ startAnimation: () => void; stopAnimation: () => void }>
>;

const NAV: { href: string; label: string; short?: string; icon: AnimIcon }[] = [
  { href: "/admin", label: "Inicio", icon: HomeIcon as AnimIcon },
  { href: "/admin/carta", label: "Carta", icon: BookTextIcon as AnimIcon },
  { href: "/admin/pagina", label: "Página", icon: PaletteIcon as AnimIcon },
  { href: "/admin/pedidos", label: "Pedidos", icon: BellIcon as AnimIcon },
  { href: "/admin/estadisticas", label: "Estadísticas", short: "Datos", icon: ChartColumnIncreasingIcon as AnimIcon },
  { href: "/admin/clientes", label: "Clientes", icon: UsersIcon as AnimIcon },
  { href: "/admin/cuenta", label: "Cuenta", icon: WalletIcon as AnimIcon },
];

/** Enlace con ícono animado: el ícono se mueve al pasar el mouse por toda la fila, no solo por el ícono. */
function IconLink({
  icon: Icon,
  size = 18,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Link> & { icon: AnimIcon; size?: number }) {
  const ref = useRef<{ startAnimation: () => void; stopAnimation: () => void }>(null);
  return (
    <Link {...props} className={className} onMouseEnter={() => ref.current?.startAnimation()} onMouseLeave={() => ref.current?.stopAnimation()}>
      <Icon ref={ref} size={size} className="relative z-10 flex shrink-0 items-center" />
      {children}
      <Pending />
    </Link>
  );
}

/** Mientras carga la sección elegida, el enlace muestra los puntos de trabajo (respuesta inmediata al clic). */
function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <Working className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-brand" /> : null;
}

export function AdminShell({
  tenant,
  readOnly,
  userEmail,
  manager = false,
  canEditPage = true,
  clubOn = false,
  ordersOn = false,
  children,
}: {
  tenant: { name: string; slug: string; status: TenantStatus };
  readOnly: boolean;
  userEmail: string;
  /** Gerente invitado: sin "Página" (salvo permiso) y sin la venta del kit. */
  manager?: boolean;
  canEditPage?: boolean;
  /** Tarjeta de la casa incluida en su plan. Sin ella, "Clientes" se ve en escritorio (como invitación) y no en la barra del celular. */
  clubOn?: boolean;
  /** Pedidos desde la mesa incluidos en su plan (misma regla que Clientes). */
  ordersOn?: boolean;
  children: React.ReactNode;
}) {
  const nav = NAV.filter((n) => n.href !== "/admin/pagina" || canEditPage);
  const tabs = nav.filter((n) => (n.href !== "/admin/clientes" || clubOn) && (n.href !== "/admin/pedidos" || ordersOn));
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  const live = isPublic(tenant.status);

  const [leaving, setLeaving] = useState(false);
  const signOut = () => {
    if (leaving) return;
    setLeaving(true);
    toast.loading("Cerrando sesión…", { id: "logout" });
    void logout();
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh md:flex">
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="px-4 pb-3 pt-4">
          <Link href="/admin" aria-label="Nir®, inicio" className="group inline-block text-ink">
            <Wordmark className="h-6 w-auto transition-transform duration-300 group-hover:-rotate-3" />
          </Link>
        </div>
        <div className="mx-2 mb-2 rounded-[12px] bg-paper px-3 py-2.5">
          <p className="truncate text-[15px] font-semibold leading-tight" title={tenant.name}>{tenant.name}</p>
          <div className="mt-1.5"><StatusBadge status={tenant.status} /></div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2" aria-label="Secciones">
          {nav.map(({ href, label, icon }) => (
            <IconLink
              key={href}
              href={href}
              icon={icon}
              aria-current={active(href) ? "page" : undefined}
              className={`relative flex min-h-10 items-center gap-2.5 rounded-[10px] px-2.5 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/50 ${
                active(href) ? "text-brand" : "text-ink-2 hover:bg-paper/70 hover:text-ink"
              }`}
            >
              {active(href) && (
                <motion.span layoutId="nav-active" className="absolute inset-0 z-0 rounded-[10px] bg-brand-tint" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
              )}
              <span className="relative z-10">{label}</span>
            </IconLink>
          ))}
        </nav>
        <div className="space-y-0.5 border-t border-line p-2">
          <IconLink
            href={live ? `/${tenant.slug}` : "/admin/vista-previa"}
            target="_blank"
            icon={(live ? ExternalLinkIcon : EyeIcon) as AnimIcon}
            className="flex min-h-10 items-center gap-2.5 rounded-[10px] px-2.5 text-[15px] text-ink-2 transition-colors hover:bg-paper hover:text-ink"
          >
            {live ? "Ver mi página" : "Vista previa"}
          </IconLink>
          <SignOutButton onClick={signOut} pending={leaving} />
          <p className="truncate px-2.5 pt-1 text-xs text-ink-3" title={userEmail}>{userEmail}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        {/* Encabezado (móvil) */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface/90 px-3 py-2.5 backdrop-blur-md md:hidden">
          <Wordmark className="h-5 w-auto shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight">{tenant.name}</p>
            <StatusBadge status={tenant.status} />
          </div>
          <Link href={live ? `/${tenant.slug}` : "/admin/vista-previa"} target="_blank" className="btn-secondary min-h-9 rounded-full px-3.5 text-sm">
            {live ? "Ver página" : "Vista previa"}
          </Link>
        </header>

        {tenant.status === "preview" && (
          <div className="flex items-center justify-between gap-3 border-b border-brand/15 bg-brand-tint px-3 py-2 md:px-6" role="status">
            <p className="text-[14px] leading-snug text-ink md:text-[15px]">
              <strong>Tu página está en vista previa.</strong>
              <span className="hidden md:inline"> Arma tu carta; se publica cuando instalemos tus tarjetas Nir®.</span>
              <span className="md:hidden"> Se publica al instalar tus tarjetas.</span>
            </p>
            {!manager && (
              <a href={kitMailUrl(tenant.name)} className="btn-primary min-h-9 shrink-0 rounded-full px-4 text-sm">
                Pide tu kit Nir®
              </a>
            )}
          </div>
        )}
        {readOnly && (
          <div className="border-b border-bad/20 bg-bad-tint px-3 py-2 text-[15px] text-bad md:px-6" role="status">
            <strong>Tu cuenta está {tenant.status === "cancelled" ? "cancelada" : "suspendida"}.</strong> Tu página no se muestra y el admin está en solo lectura. Registra tu pago con AMOXTLI® para reactivarla; tu información se conserva.
          </div>
        )}

        <main className="flex-1 px-3 py-3.5 md:px-5 md:py-5">{children}</main>
      </div>

      {/* Barra inferior (móvil) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        aria-label="Secciones"
      >
        {tabs.map(({ href, label, short, icon }) => (
          <IconLink
            key={href}
            href={href}
            icon={icon}
            size={20}
            aria-current={active(href) ? "page" : undefined}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-transform active:scale-95 ${active(href) ? "text-brand" : "text-ink-2"}`}
          >
            {active(href) && (
              <motion.span layoutId="tab-active" className="absolute inset-x-5 top-0 z-0 h-[3px] rounded-b-full bg-brand" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
            )}
            {tabs.length > 5 && short ? short : label}
          </IconLink>
        ))}
      </nav>
    </div>
    </MotionConfig>
  );
}

function SignOutButton({ onClick, pending }: { onClick: () => void; pending: boolean }) {
  const ref = useRef<{ startAnimation: () => void; stopAnimation: () => void }>(null);
  return (
    <button
      onClick={onClick}
      disabled={pending}
      onMouseEnter={() => ref.current?.startAnimation()}
      onMouseLeave={() => ref.current?.stopAnimation()}
      className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-[15px] text-ink-2 transition-colors hover:bg-paper hover:text-ink disabled:opacity-60"
    >
      <LogoutIcon ref={ref} size={18} className="flex shrink-0 items-center" />
      {pending ? "Saliendo…" : "Salir"}
    </button>
  );
}
