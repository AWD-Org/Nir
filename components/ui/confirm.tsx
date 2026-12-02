"use client";

import * as A from "@radix-ui/react-alert-dialog";
import { useState } from "react";
import { Working } from "./button";

export function Confirm({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  danger = true,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  /** Si devuelve una promesa, el diálogo se queda abierto con el botón trabajando hasta que termina. */
  onConfirm: () => void | Promise<unknown>;
  danger?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <A.Root open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <A.Portal>
        <A.Overlay data-overlay className="fixed inset-0 z-50 bg-ink/40" />
        <A.Content data-dialog className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-surface p-6 shadow-2xl">
          <A.Title className="text-lg font-semibold">{title}</A.Title>
          <A.Description className="mt-2 text-ink-2">{description}</A.Description>
          <div className="mt-6 flex justify-end gap-2">
            <A.Cancel className="btn-secondary" disabled={busy}>Cancelar</A.Cancel>
            <A.Action
              className={danger ? "btn bg-bad text-white hover:bg-[#912018]" : "btn-primary"}
              disabled={busy}
              aria-busy={busy || undefined}
              onClick={async (e) => {
                e.preventDefault();
                if (busy) return;
                setBusy(true);
                try {
                  await onConfirm();
                } finally {
                  setBusy(false);
                  onOpenChange(false);
                }
              }}
            >
              <span className={busy ? "opacity-0" : ""}>{confirmLabel}</span>
              {busy && (
                <span className="absolute inset-0 flex items-center justify-center">
                  <Working />
                </span>
              )}
            </A.Action>
          </div>
        </A.Content>
      </A.Portal>
    </A.Root>
  );
}
