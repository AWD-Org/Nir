import type { CSSProperties } from "react";
import type { TenantTheme } from "@/lib/domain/types";
import { resolveTheme } from "./index";

/** Variables CSS de la plantilla del negocio (las mismas que usa su página pública). */
export function themeVars(t: TenantTheme): CSSProperties {
  const theme = resolveTheme(t);
  return {
    "--bg": theme.bg,
    "--text": theme.text,
    "--muted": theme.muted,
    "--surface": theme.surface,
    "--line": theme.line,
    "--btn-bg": theme.buttonBg,
    "--btn-text": theme.buttonText,
    "--btn-border": theme.buttonBorder,
    "--accent": theme.accent,
    "--radius": theme.template.radius,
    "--display": theme.template.displayFont,
    backgroundColor: theme.bg,
    color: theme.text,
    fontFamily: theme.template.bodyFont,
  } as CSSProperties;
}

export const displayClassOf = (t: TenantTheme) => (resolveTheme(t).template.uppercaseDisplay ? "uppercase tracking-[0.01em]" : "");
