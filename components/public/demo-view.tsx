"use client";

import QRCode from "qrcode";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Phone } from "@/components/ui/phone";
import { Logo } from "@/components/ui/logo";
import { demoImage } from "@/lib/demo-image";
import { SOCIAL_LABELS } from "@/lib/domain/constants";
import type { PublicPage } from "@/lib/domain/types";
import { PublicView, imgSrc, type ExternalKey } from "./public-view";

const resolve = (id: string, size: "thumb" | "full") => (id.startsWith("u:") || id.startsWith("svg:") ? demoImage(id, size) : imgSrc(id, size));

export interface DemoInfo {
  giro: string;
  name: string;
  title: string;
  tagline: string;
  cover: string;
  templateName: string;
  styleName: string;
  highlights: string[];
  mailto: string;
}

/** Qué haría cada botón en un negocio real (en el ejemplo no salen de la página). */
function noteFor(k: ExternalKey): { title: string; body: string } {
  if (k === "reviews")
    return {
      title: "Reseñas en Google",
      body: "En tu negocio, este botón abre tu ficha de Google directo en «Escribir una reseña». Tus clientes califican desde la mesa, sin buscarte. Todos lo ven igual: Nir® no filtra quién deja reseña.",
    };
  if (k === "whatsapp") return { title: "WhatsApp", body: "Abre un chat con el WhatsApp de tu negocio, para reservar, preguntar o pedir para llevar." };
  return { title: SOCIAL_LABELS[k], body: `Abre tu perfil de ${SOCIAL_LABELS[k]} en la app, para que te sigan desde la mesa y vean lo que publicas.` };
}

function DemoNote({ k, onClose }: { k: ExternalKey; onClose: () => void }) {
  const n = noteFor(k);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={n.title}>
      <div className="anim-fade absolute inset-0 bg-black/55" onClick={onClose} aria-hidden />
      <div className="relative w-full max-w-[400px] rounded-2xl bg-white p-6 text-[#141210] shadow-2xl" style={{ animation: "dialog-in .25s cubic-bezier(.22,1,.36,1)" }}>
        <p className="text-[13px] font-medium text-[#5e5a54]">Así funciona en tu negocio</p>
        <p className="mt-1 text-[22px] font-semibold leading-tight">{n.title}</p>
        <p className="mt-3 text-[16px] leading-relaxed text-[#3d3a35]">{n.body}</p>
        <p className="mt-4 text-[13px] text-[#76726b]">Es un negocio de ejemplo: aquí el botón no sale de la página.</p>
        <button type="button" onClick={onClose} className="mt-5 min-h-12 w-full rounded-full bg-[#141210] text-[16px] font-semibold text-white" autoFocus>
          Entendido
        </button>
      </div>
    </div>
  );
}

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

/** Página de ejemplo: en el celular, como la vería un comensal; en escritorio, dentro de un teléfono con la guía al lado. */
export function DemoView({ page, info }: { page: PublicPage; info?: DemoInfo }) {
  const [note, setNote] = useState<ExternalKey | null>(null);
  const wide = useWide();

  if (wide && info) {
    return (
      <>
        <DemoDesktop page={page} info={info} onExternal={setNote} />
        {note && <DemoNote k={note} onClose={() => setNote(null)} />}
      </>
    );
  }
  return (
    <>
      {info && (
        <div className="relative z-10 flex items-center justify-center gap-3 bg-[#121214] px-4 py-2 text-[13px] text-white">
          <span>Negocio de ejemplo hecho con Nir®</span>
          <Link href="/demo" className="whitespace-nowrap font-semibold underline underline-offset-4">
            Otros ejemplos
          </Link>
        </div>
      )}
      <PublicView page={page} track={false} clubSample resolveImage={resolve} onExternal={setNote} />
      {note && <DemoNote k={note} onClose={() => setNote(null)} />}
    </>
  );
}

function DemoDesktop({ page, info, onExternal }: { page: PublicPage; info: DemoInfo; onExternal: (k: ExternalKey) => void }) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(location.href.split("#")[0], { width: 360, margin: 1, errorCorrectionLevel: "M" }).then(setQr);
  }, []);
  return (
    <div className="min-h-dvh bg-paper">
      <div className="mx-auto grid min-h-dvh max-w-[1240px] grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-10 px-8 py-8">
        <section className="flex flex-col py-4">
          <div className="flex items-center justify-between">
            <Logo />
            <Link href="/demo" className="text-[15px] font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline">
              ← Todos los ejemplos
            </Link>
          </div>
          <p className="mt-14 text-[15px] text-ink-2">
            {info.title} · Negocio de ejemplo
          </p>
          <h1 className="mt-1 font-display text-[48px] leading-[1.02]">{info.name}</h1>
          <p className="mt-2 text-[17px] text-ink-2">
            Plantilla {info.templateName} · Carta {info.styleName}
          </p>

          <h2 className="mt-10 text-[17px] font-semibold">Pruébalo en el teléfono</h2>
          <ul className="mt-3 space-y-2.5">
            {info.highlights.map((h) => (
              <li key={h} className="flex gap-3 text-[16px] leading-snug">
                <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-ok" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
                {h}
              </li>
            ))}
          </ul>

          <div className="mt-auto flex items-center gap-5 rounded-2xl border border-line bg-surface p-4">
            <div className="h-28 w-28 shrink-0 rounded-lg bg-white p-1">{qr && <img src={qr} alt="Código QR para abrir este ejemplo en tu celular" className="h-full w-full" />}</div>
            <div>
              <p className="text-[17px] font-semibold">Ábrelo en tu celular</p>
              <p className="mt-1 text-[15px] text-ink-2">Escanéalo con la cámara: así lo ve un comensal que toca la tarjeta de su mesa.</p>
              <a href={info.mailto} className="btn-primary mt-3">
                Quiero mi página
              </a>
            </div>
          </div>
        </section>

        <section className="relative flex items-center justify-center overflow-hidden rounded-[28px]" aria-label="Página de ejemplo en un teléfono">
          <img src={demoImage(info.cover, "full")} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[2px]" aria-hidden />
          <div className="absolute inset-0 bg-black/45" aria-hidden />
          <div className="relative py-8">
            <Phone width={330}>
              <PublicView page={page} mode="preview" track={false} clubSample resolveImage={resolve} onExternal={onExternal} />
            </Phone>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Miniatura del ejemplo dentro de un teléfono (índice de ejemplos). Solo para ver: no se puede tocar. */
export function DemoPhonePreview({ page, width = 240 }: { page: PublicPage; width?: number }) {
  return (
    <Phone width={width} interactive={false} device={402}>
      <PublicView page={page} mode="preview" track={false} clubSample resolveImage={resolve} />
    </Phone>
  );
}
