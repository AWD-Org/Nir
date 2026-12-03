"use client";

import { useState } from "react";
import { toast } from "sonner";
import { acceptInvite } from "@/app/admin/team-actions";
import { Button } from "@/components/ui/button";
import { useBusy } from "@/lib/client/use-busy";
import { logout, refreshSession } from "./auth-client";
import { FormError } from "./auth-form";

export function AcceptInvite({ token }: { token: string }) {
  const [busy, run] = useBusy();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  return (
    <div className="mt-6 space-y-3">
      <FormError message={error} />
      <Button
        type="button"
        className="w-full"
        loading={busy || done}
        onClick={() =>
          run(async () => {
            setError(null);
            const r = await acceptInvite(token);
            if (!r.ok) {
              setError(r.error);
              return void toast.error("No pudimos unirte", { description: r.error });
            }
            setDone(true);
            // La sesión se rehace con el nuevo negocio antes de abrir el panel.
            await refreshSession().catch(() => {});
            toast.success("Ya eres parte del equipo");
            window.location.replace("/admin/carta");
          })
        }
      >
        Aceptar invitación
      </Button>
    </div>
  );
}

/** Cierra la sesión actual y vuelve a entrar con el correo correcto (regresa a la invitación). */
export function SwitchAccount({ next }: { next: string }) {
  const [busy, run] = useBusy();
  return (
    <Button
      type="button"
      variant="secondary"
      className="mt-6 w-full"
      loading={busy}
      onClick={() =>
        run(async () => {
          await logout(false).catch(() => {});
          window.location.replace(`/entrar?next=${encodeURIComponent(next)}`);
        })
      }
    >
      Usar otra cuenta
    </Button>
  );
}
