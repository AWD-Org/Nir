"use client";

import { createContext, type CSSProperties } from "react";

/** Colores de la plantilla para lo que se dibuja fuera de la raíz (fichas y hojas en un portal). */
export const ThemeVars = createContext<CSSProperties>({});
