"use client";

import { useState } from "react";
import { dinerSignOut } from "./diner-auth";

export function DinerAccountActions() {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const out = async () => {
    setBusy(true);
    await dinerSignOut();
    location.replace("/tarjeta/cuenta");
  };

  const erase = async () => {
    setBusy(true);
    setError(null);
    const r = await fetch("/api/club/account", { method: "DELETE" }).catch(() => null);
    if (!r?.ok) {
      setBusy(false);
      setError("No pudimos borrar tu cuenta. Intenta de nuevo o escribe a hello@amoxtli.tech.");
      return;
    }
    await dinerSignOut();
    location.replace("/tarjeta/cuenta?borrada=1");
  };

  return (
    <div className="mt-6 flex flex-col gap-3">
      <button type="button" onClick={out} disabled={busy} className="btn-secondary w-full justify-center">
        Salir en este celular
      </button>
      {!confirm ? (
        <button type="button" onClick={() => setConfirm(true)} className="py-2 text-[15px] text-bad underline underline-offset-4">
          Borrar mi cuenta
        </button>
      ) : (
        <div className="rounded-xl border border-bad/40 bg-white p-4">
          <p className="font-medium">¿Borrar tu cuenta y todas tus tarjetas?</p>
          <p className="mt-1 text-[15px] text-ink-2">Perderás tus sellos y premios sin canjear. No se puede deshacer.</p>
          {error && <p className="mt-2 text-[15px] text-bad">{error}</p>}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setConfirm(false)} disabled={busy} className="btn-secondary flex-1 justify-center">
              Cancelar
            </button>
            <button type="button" onClick={erase} disabled={busy} className="btn-danger flex-1 justify-center">
              {busy ? "Borrando…" : "Sí, borrar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
