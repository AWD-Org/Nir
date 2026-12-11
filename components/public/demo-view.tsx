"use client";

import { demoImage } from "@/lib/demo-image";
import type { PublicPage } from "@/lib/domain/types";
import { PublicView, imgSrc } from "./public-view";

/** Página de ejemplo: fotos de Unsplash ("u:…") y sin contar visitas. */
export function DemoView({ page }: { page: PublicPage }) {
  return <PublicView page={page} track={false} clubSample resolveImage={(id, size) => (id.startsWith("u:") || id.startsWith("svg:") ? demoImage(id, size) : imgSrc(id, size))} />;
}
