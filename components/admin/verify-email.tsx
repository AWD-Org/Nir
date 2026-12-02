"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { useBusy } from "@/lib/client/use-busy";
import { toast } from "sonner";
import { sendVerification } from "@/components/auth/auth-client";
import { Button } from "@/components/ui/button";
import { clientAuth } from "@/lib/firebase/client";

/** Botón para mandar (o reenviar) el enlace de verificación del correo de la cuenta. */
export function VerifyEmailButton({ email }: { email: string }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [busy, run] = useBusy();
  const [wait, setWait] = useState(0);

  useEffect(() => onAuthStateChanged(clientAuth(), setUser), []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  return (
    <Button
      type="button"
      size="sm"
      variant="primary"
      className="shrink-0 rounded-full px-3.5"
      loading={busy || user === undefined}
      disabled={wait > 0}
      onClick={() =>
        run(async () => {
          if (!user) return void toast.error("Vuelve a entrar para mandar el enlace.");
          const e = await sendVerification(user);
          if (e) return void toast.error(e);
          setWait(60);
          toast.success("Enlace enviado", { description: `Revisa ${email}; si no llega, busca en spam.` });
        })
      }
    >
      {wait > 0 ? `Reenviar en ${wait} s` : "Mandar enlace"}
    </Button>
  );
}
