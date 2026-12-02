import Link from "next/link";
import { AuthAside } from "@/components/auth/auth-aside";
import { Wordmark } from "@/components/ui/logo";
import { Toaster } from "@/components/ui/toaster";

/**
 * Acceso (entrar, crear cuenta, recuperar). En escritorio: bloque cobalto con la frase de marca y el
 * campo de anillos a la izquierda, formulario sobre papel a la derecha. En celular solo el formulario.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <AuthAside />
      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" aria-label="Nir, inicio" className="group text-ink lg:invisible">
            <Wordmark className="h-7 w-auto transition-transform duration-300 group-hover:-rotate-3" />
          </Link>
          <Link href="/" className="rounded-full px-3 py-2 text-[15px] text-ink-2 transition-colors hover:text-ink">
            Volver al inicio
          </Link>
        </header>
        <main className="flex flex-1 items-start justify-center px-5 pb-12 pt-4 sm:items-center sm:pt-0">
          <div className="anim-rise w-full max-w-[380px]">{children}</div>
        </main>
        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-5 py-6 text-sm text-ink-2">
          <Link href="/terminos" className="hover:text-ink">Términos</Link>
          <Link href="/privacidad" className="hover:text-ink">Privacidad</Link>
          <span className="lg:hidden">Nir® es un producto de AMOXTLI®</span>
        </footer>
      </div>
      <Toaster />
    </div>
  );
}
