"use client";

import { useEffect } from "react";
import { SystemScreen } from "@/components/ui/system-screen";

/** Algo falló al mostrar una pantalla: se puede reintentar sin perder el lugar. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <SystemScreen
      code="Ups"
      title="Algo se trabó de nuestro lado."
      body={`No es algo que hayas hecho tú. Intenta de nuevo; si sigue pasando, escríbenos y dinos este código: ${error.digest ?? "sin código"}.`}
      primary={{ label: "Intentar de nuevo", onClick: reset }}
      secondary={{ label: "Volver al inicio", href: "/" }}
    />
  );
}
