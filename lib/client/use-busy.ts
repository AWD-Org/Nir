"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Candado para acciones (guardar, eliminar, activar…). Se cierra en el mismo clic, antes de que React
 * vuelva a pintar, así que un doble clic nunca manda dos veces la acción. `busy` sirve para mostrar el
 * botón trabajando y deshabilitado. `run` devuelve la promesa de la acción (o nada si ya había una).
 */
export function useBusy() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(<T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (lock.current) return Promise.resolve(undefined);
    lock.current = true;
    setBusy(true);
    return fn().finally(() => {
      lock.current = false;
      setBusy(false);
    });
  }, []);
  return [busy, run] as const;
}
