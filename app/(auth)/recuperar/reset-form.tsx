"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { authMessage, resetPassword } from "@/components/auth/auth-client";
import { FormError } from "@/components/auth/auth-form";
import { Button } from "@/components/ui/button";

export function ResetForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError("Escribe el correo de tu cuenta.");
    setState("busy");
    try {
      await resetPassword(email);
      setState("sent");
      toast.success("Enlace enviado", { description: "Revisa tu correo en unos minutos." });
    } catch (err) {
      // No revelamos si el correo existe.
      if ((err as { code?: string }).code === "auth/user-not-found") {
        setState("sent");
        toast.success("Enlace enviado", { description: "Revisa tu correo en unos minutos." });
      } else {
        setError(authMessage(err));
        setState("idle");
      }
    }
  }

  if (state === "sent") {
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="panel p-6">
        <p className="font-semibold">Revisa tu correo</p>
        <p className="mt-1 text-[15px] text-ink-2">
          Si hay una cuenta con <span className="font-medium text-ink">{email}</span>, en unos minutos te llega el enlace para crear una contraseña nueva. Si no lo ves, busca en spam.
        </p>
        <Link href="/entrar" className="btn-secondary mt-5 w-full">Volver a entrar</Link>
      </motion.div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="label">Correo de tu cuenta</label>
        <input id="email" type="email" inputMode="email" required className="field" autoComplete="email" placeholder="tu@negocio.mx" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <FormError message={error} />
      <Button type="submit" loading={state === "busy"} className="w-full">
        Mandarme el enlace
      </Button>
      <Link href="/entrar" className="btn-ghost w-full">Volver a entrar</Link>
    </form>
  );
}
