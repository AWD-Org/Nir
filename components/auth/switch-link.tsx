"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Enlace entre entrar y crear cuenta que conserva ?next= (por ejemplo, una invitación de equipo). */
export function SwitchLink({ href, children }: { href: string; children: React.ReactNode }) {
  const [to, setTo] = useState(href);
  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) setTo(`${href}?next=${encodeURIComponent(next)}`);
  }, [href]);
  return (
    <Link href={to} className="font-semibold text-brand underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
