"use client";

import { Working } from "@/components/ui/button";
import { useRef, useState } from "react";
import { Crop, ImagePlus, Trash2 } from "lucide-react";
import { ImageCropper } from "./image-cropper";
import type { CropRect } from "@/lib/media/compress";
import { toast } from "sonner";
import { compressImage } from "@/lib/media/compress";
import { uploadImage } from "@/app/admin/actions";

export function ImagePicker({
  kind,
  imageId,
  onChange,
  label,
  aspect = "square",
  disabled,
  onRemove,
  ratio,
}: {
  /** Ancho / alto de la imagen actual (logo), para que la vista previa conserve su forma. */
  ratio?: number | null;
  kind: "logo" | "cover" | "item" | "banner" | "promo";
  imageId: string | null;
  /** aspect: ancho / alto de lo publicado (el logo conserva su forma). */
  onChange: (id: string, meta: { aspect: number }) => void;
  label: string;
  aspect?: "square" | "wide";
  disabled?: boolean;
  onRemove?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState<string | null>(null);
  // Foto elegida que el dueño está acomodando antes de subirla.
  const [pending, setPending] = useState<File | null>(null);
  const aspectRatio = kind === "cover" || kind === "banner" || kind === "promo" ? 16 / 9 : kind === "logo" ? "auto" : 1;

  async function onFile(file: File, crop: CropRect) {
    setBusy(true);
    try {
      const { full, thumb } = await compressImage(file, { square: kind === "item", thumbSquare: kind === "item" || kind === "cover", crop });
      const ratio = crop.sw / crop.sh;
      setLocal(URL.createObjectURL(thumb));
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("full", full, "full.webp");
      fd.set("thumb", thumb, "thumb.webp");
      if (kind === "logo") fd.set("aspect", String(ratio));
      const r = await uploadImage(fd);
      if (!r.ok) throw new Error(r.error);
      onChange(r.data!.imageId, { aspect: ratio });
      setPending(null);
      // Pide ambos tamaños una vez desde aquí: la CDN los guarda y el primer comensal no espera.
      for (const size of ["thumb", "full"]) void fetch(`/img/${r.data!.imageId}/${size}`).catch(() => null);
      toast.success(kind === "item" ? "Foto lista" : "Imagen guardada");
    } catch (e) {
      setLocal(null);
      toast.error(e instanceof Error ? e.message : "No pudimos subir la imagen.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  /** Reajusta la foto ya publicada (parte de su versión grande). */
  async function adjust() {
    if (!imageId) return;
    try {
      const b = await fetch(`/img/${imageId}/full`).then((r) => (r.ok ? r.blob() : Promise.reject()));
      setPending(new File([b], "foto.webp", { type: b.type || "image/webp" }));
    } catch {
      toast.error("No pudimos abrir la foto para ajustarla.");
    }
  }

  const src = local ?? (imageId ? `/img/${imageId}/${aspect === "wide" ? "full" : "thumb"}` : null);

  if (pending) {
    return (
      <div className={aspect === "wide" ? "w-full" : "w-full sm:w-[300px]"}>
        <span className="label">{label}</span>
        <ImageCropper file={pending} aspect={aspectRatio} circle={kind === "logo"} allowFit={kind === "logo"} busy={busy} onCancel={() => setPending(null)} onConfirm={(crop) => onFile(pending, crop)} />
      </div>
    );
  }
  const box = aspect === "wide" ? "aspect-[16/9] w-full" : "h-28 w-28";
  const boxStyle = kind === "logo" && ratio && ratio > 1.05 ? { width: `${Math.round(112 * Math.min(2.2, ratio))}px` } : undefined;
  const tool =
    "flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink shadow-[0_1px_3px_rgba(0,0,0,.25)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ink";

  return (
    <div>
      <span className="label">{label}</span>
      <div className={`${box} group relative shrink-0`} style={boxStyle}>
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
          className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg border text-ink-2 transition-colors hover:text-ink disabled:cursor-not-allowed ${
            src ? "border-line bg-paper" : "border-dashed border-line-2 bg-paper hover:border-ink"
          }`}
          aria-label={src ? `Cambiar ${label.toLowerCase()}` : `Subir ${label.toLowerCase()}`}
          title={src ? "Toca para cambiarla" : undefined}
        >
          {src ? <img src={src} alt="" className={`h-full w-full ${kind === "logo" ? "object-contain" : "object-cover"}`} /> : <ImagePlus className="h-6 w-6" />}
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Working className="scale-125 text-ink" />
            </span>
          )}
        </button>
        {/* Acciones discretas sobre la imagen: ajustar y quitar. */}
        {src && !disabled && !busy && (
          <div className="absolute right-1.5 top-1.5 flex gap-1.5">
            {imageId && (
              <button type="button" className={tool} onClick={adjust} aria-label={`Ajustar ${label.toLowerCase()}`} title="Ajustar">
                <Crop className="h-3.5 w-3.5" />
              </button>
            )}
            {onRemove && (
              <button type="button" className={tool} onClick={() => { setLocal(null); onRemove(); }} aria-label={`Quitar ${label.toLowerCase()}`} title="Quitar">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Archivo de ${label.toLowerCase()}`}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setPending(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
