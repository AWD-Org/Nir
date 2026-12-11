"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

export function PrintBar({ empty }: { empty: boolean }) {
  return (
    <div className="no-print sticky top-0 z-10 bg-ink text-white">
      <div className="mx-auto flex max-w-[216mm] items-center gap-3 px-4 py-2.5">
        <Link href="/admin/carta" className="flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium hover:bg-white/15">
          <ArrowLeft className="h-4 w-4" /> Volver
        </Link>
        <p className="mr-auto hidden min-w-0 text-sm text-white/75 md:block">Para el archivo, elige «Guardar como PDF».</p>
        <button
          type="button"
          disabled={empty}
          onClick={() => window.print()}
          className="ml-auto flex min-h-11 items-center gap-2 rounded-md bg-white px-4 text-sm font-semibold text-ink hover:bg-white/90 disabled:opacity-50"
        >
          <Printer className="h-4 w-4" />
          <span className="sm:hidden">Imprimir o PDF</span>
          <span className="hidden sm:inline">Imprimir o guardar PDF</span>
        </button>
      </div>
    </div>
  );
}
