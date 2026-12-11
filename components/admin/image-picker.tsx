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
}: {
  kind: "logo" | "cover" | "item";
  imageId: string | null;
  onChange: (id: string) => void;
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
  const aspectRatio = kind === "cover" ? 16 / 9 : 1;

  async function onFile(file: File, crop: CropRect) {
    setBusy(true);
    try {
      const { full, thumb } = await compressImage(file, { square: kind !== "cover", crop });
      setLocal(URL.createObjectURL(thumb));
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("full", full, "full.webp");
      fd.set("thumb", thumb, "thumb.webp");
      const r = await uploadImage(fd);
      if (!r.ok) throw new Error(r.error);
      onChange(r.data!.imageId);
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
        <ImageCropper file={pending} aspect={aspectRatio} circle={kind === "logo"} busy={busy} onCancel={() => setPending(null)} onConfirm={(crop) => onFile(pending, crop)} />
      </div>
    );
  }
  const box = aspect === "wide" ? "aspect-[16/9] w-full" : "h-28 w-28";

  return (
    <div>
      <span className="label">{label}</span>
      <div className={aspect === "wide" ? "flex flex-col items-start gap-2" : "flex flex-wrap items-end gap-x-3 gap-y-2"}>
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
          className={`${box} group relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-line-2 bg-paper text-ink-2 transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed`}
          aria-label={src ? `Cambiar ${label.toLowerCase()}` : `Subir ${label.toLowerCase()}`}
        >
          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6" />}
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Working className="scale-125 text-ink" />
            </span>
          )}
        </button>
        {src && !disabled && !busy && (imageId || local) && (
          <button type="button" className="btn-ghost min-h-10 px-3 text-sm" onClick={adjust} disabled={!imageId}>
            <Crop className="h-4 w-4" /> Ajustar
          </button>
        )}
        {src && onRemove && !disabled && (
          <button type="button" className="btn-ghost min-h-10 px-3 text-sm" onClick={() => { setLocal(null); onRemove(); }}>
            <Trash2 className="h-4 w-4" /> Quitar
          </button>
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
