"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Working } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useBusy } from "@/lib/client/use-busy";
import { LIMITS } from "@/lib/domain/constants";
import { newId } from "@/lib/domain/id";
import { centsToInput, formatPrice, parsePrice } from "@/lib/domain/money";
import { promoTag } from "@/lib/domain/promotions";
import { announcementWhen } from "@/lib/domain/schedule";
import type { MenuDraft, PromoKind, Promotion } from "@/lib/domain/types";
import { savePromotions } from "@/app/admin/actions";
import { WhenFields } from "./when-fields";
import { ImagePicker } from "./image-picker";

const KINDS: { id: PromoKind; label: string; hint: string }[] = [
  { id: "percent", label: "% de descuento", hint: "Baja el precio de todos los tamaños" },
  { id: "2x1", label: "2×1", hint: "El precio no cambia; se marca la promoción" },
  { id: "price", label: "Precio especial", hint: "Solo productos de un precio" },
];

const fold = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** "Cervezas, Cubetas y 2 productos" */
function targetSummary(p: Promotion, draft: MenuDraft): string {
  const cats = p.categoryIds.map((id) => draft.categories[id]?.name).filter(Boolean) as string[];
  const items = p.itemIds.filter((id) => draft.items[id] && !p.categoryIds.includes(draft.items[id].categoryId));
  const parts = [...cats];
  if (items.length === 1) parts.push(draft.items[items[0]].name);
  else if (items.length > 1) parts.push(`${items.length} productos`);
  if (!parts.length) return "Sin productos";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

export function PromotionsPanel({
  draft,
  promos,
  setPromos,
  readOnly,
}: {
  draft: MenuDraft;
  promos: Promotion[];
  setPromos: (p: Promotion[]) => void;
  readOnly: boolean;
}) {
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [, start] = useBusy();

  const save = async (next: Promotion[], ok: string) => {
    const r = await savePromotions(next);
    if (!r.ok) {
      toast.error(r.error);
      return false;
    }
    setPromos(next);
    toast.success(ok);
    return true;
  };

  const blank = (): Promotion => ({
    id: newId("p", 8),
    title: "",
    kind: "percent",
    value: 20,
    itemIds: [],
    categoryIds: [],
    startDate: null,
    endDate: null,
    days: [],
    from: null,
    to: null,
    enabled: true,
  });

  return (
    <section className="panel mt-4 p-3.5 sm:p-4" aria-labelledby="promos-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="promos-title" className="text-lg font-semibold">Promociones</h2>
          <p className="mt-0.5 text-[15px] text-ink-2">2×1, descuentos o precio especial, siempre o por horario. En tu carta se ve el precio anterior tachado.</p>
        </div>
        {!readOnly && promos.length < LIMITS.promotions && (
          <button type="button" className="btn-secondary shrink-0" onClick={() => setEditing(blank())}>
            <Plus className="h-4 w-4" /> Promoción
          </button>
        )}
      </div>

      {promos.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {promos.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <Switch
                checked={p.enabled}
                disabled={readOnly}
                label={`${promoTag(p)} ${p.title} encendida`}
                onCheckedChange={(v) => start(async () => void (await save(promos.map((x) => (x.id === p.id ? { ...x, enabled: v } : x)), v ? "Promoción encendida" : "Promoción apagada")))}
              />
              <button type="button" className="min-w-0 flex-1 rounded-md py-1 text-left hover:bg-paper/70" onClick={() => setEditing(p)} disabled={readOnly}>
                <span className="flex flex-wrap items-center gap-x-2">
                  <span className="rounded-md bg-brand-strong/10 px-1.5 py-0.5 text-[13px] font-semibold text-brand-strong">{promoTag(p)}</span>
                  <span className="truncate text-[15px] font-medium">
                    {p.title || targetSummary(p, draft)}
                    {p.kind === "price" && ` · ${formatPrice(p.value)}`}
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-ink-2">
                  {p.title ? `${targetSummary(p, draft)} · ` : ""}
                  {announcementWhen(p)}
                </span>
              </button>
              {!readOnly && (
                <button type="button" className="btn-ghost w-11 shrink-0 px-0" aria-label="Editar promoción" onClick={() => setEditing(p)}>
                  <Pencil className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <PromoSheet
          initial={editing}
          draft={draft}
          isNew={!promos.some((p) => p.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={async (p) => {
            const exists = promos.some((x) => x.id === p.id);
            const ok = await save(exists ? promos.map((x) => (x.id === p.id ? p : x)) : [...promos, p], "Promoción guardada");
            if (ok) setEditing(null);
          }}
          onDelete={async () => {
            const ok = await save(
              promos.filter((x) => x.id !== editing.id),
              "Promoción borrada",
            );
            if (ok) setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function PromoSheet({
  initial,
  draft,
  isNew,
  onClose,
  onSave,
  onDelete,
}: {
  initial: Promotion;
  draft: MenuDraft;
  isNew: boolean;
  onClose: () => void;
  onSave: (p: Promotion) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [p, setP] = useState(initial);
  const [valueText, setValueText] = useState(initial.kind === "price" ? centsToInput(initial.value) : String(initial.value || ""));
  const [error, setError] = useState<string | null>(null);
  const [pickOpen, setPickOpen] = useState(isNew);
  const [q, setQ] = useState("");
  const [pending, start] = useBusy();
  const set = (patch: Partial<Promotion>) => setP((x) => ({ ...x, ...patch }));

  const cats = useMemo(
    () =>
      Object.entries(draft.categories)
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([cid, c]) => ({
          cid,
          name: c.name,
          items: Object.entries(draft.items)
            .filter(([, i]) => i.categoryId === cid)
            .sort(([, a], [, b]) => a.order - b.order),
        }))
        .filter((c) => c.items.length),
    [draft],
  );
  const words = fold(q.trim()).split(/\s+/).filter(Boolean);
  const shown = cats
    .map((c) => ({ ...c, items: words.length ? c.items.filter(([, i]) => words.every((w) => fold(`${c.name} ${i.name}`).includes(w))) : c.items }))
    .filter((c) => c.items.length);

  const itemOn = (iid: string, cid: string) => p.categoryIds.includes(cid) || p.itemIds.includes(iid);
  const toggleCat = (cid: string) => {
    const on = p.categoryIds.includes(cid);
    const inCat = cats.find((c) => c.cid === cid)?.items.map(([iid]) => iid) ?? [];
    set({ categoryIds: on ? p.categoryIds.filter((x) => x !== cid) : [...p.categoryIds, cid], itemIds: p.itemIds.filter((x) => !inCat.includes(x)) });
  };
  const toggleItem = (iid: string, cid: string) => {
    if (p.categoryIds.includes(cid)) {
      // Quitar uno de una categoría completa: pasa a lista de productos sin ese.
      const rest = (cats.find((c) => c.cid === cid)?.items ?? []).map(([x]) => x).filter((x) => x !== iid);
      set({ categoryIds: p.categoryIds.filter((x) => x !== cid), itemIds: [...p.itemIds, ...rest] });
    } else set({ itemIds: p.itemIds.includes(iid) ? p.itemIds.filter((x) => x !== iid) : [...p.itemIds, iid] });
  };

  const selected = Object.entries(draft.items).filter(([iid, i]) => itemOn(iid, i.categoryId));
  const skipped = p.kind === "price" ? selected.filter(([, i]) => i.variants.length > 0 || (parsePrice(valueText) ?? 0) >= i.priceCents) : [];

  function submit() {
    setError(null);
    let value = 0;
    if (p.kind === "percent") {
      value = Math.round(Number(valueText));
      if (!Number.isFinite(value) || value < 5 || value > 90) return setError("El descuento va de 5 % a 90 %.");
    } else if (p.kind === "price") {
      const c = parsePrice(valueText);
      if (c === null || c <= 0) return setError("Escribe el precio especial, por ejemplo 99.");
      value = c;
    }
    if (!p.itemIds.length && !p.categoryIds.length) return setError("Elige al menos un producto o una categoría.");
    if (!!p.from !== !!p.to) return setError("Pon la hora de inicio y la de fin, o ninguna.");
    start(() => onSave({ ...p, value, title: p.title.trim() }));
  }

  return (
    <Sheet
      open
      onOpenChange={(v) => !v && onClose()}
      title={isNew ? "Nueva promoción" : "Editar promoción"}
      footer={
        <div className="flex items-center gap-2">
          {!isNew && (
            <button type="button" className="btn-ghost px-3 hover:text-bad" aria-label="Borrar promoción" disabled={pending} onClick={() => start(onDelete)}>
              <Trash2 className="h-[18px] w-[18px]" />
            </button>
          )}
          {error && <p className="min-w-0 flex-1 text-sm text-bad">{error}</p>}
          <button type="button" className="btn-primary ml-auto min-w-36" disabled={pending} onClick={submit}>
            {pending && <Working />}
            Guardar
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <span className="label">Tipo</span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo de promoción">
            {KINDS.map((k) => {
              const on = p.kind === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    set({ kind: k.id });
                    setValueText(k.id === "percent" ? "20" : "");
                  }}
                  className={`min-h-14 rounded-[var(--radius-ctl)] border px-2 text-center text-[14px] font-medium leading-tight ${
                    on ? "border-ink bg-ink text-white" : "border-line-2 bg-surface hover:border-ink"
                  }`}
                >
                  {k.label}
                </button>
              );
            })}
          </div>
          <p className="hint mt-1">{KINDS.find((k) => k.id === p.kind)!.hint}.</p>
        </div>

        {p.kind !== "2x1" && (
          <Field
            label={p.kind === "percent" ? "Descuento" : "Precio especial"}
            inputMode={p.kind === "percent" ? "numeric" : "decimal"}
            inputClassName="num"
            prefix={p.kind === "price" ? "$" : undefined}
            suffix={p.kind === "percent" ? <span className="px-2 text-[15px] text-ink-2">%</span> : undefined}
            value={valueText}
            onChange={(e) => setValueText(e.target.value)}
            placeholder={p.kind === "percent" ? "20" : "99"}
          />
        )}

        <Field label="Nombre (opcional)" placeholder="Happy hour, Martes de alitas…" maxLength={40} value={p.title} onChange={(e) => set({ title: e.target.value })} />

        <div>
          <ImagePicker
            kind="promo"
            aspect="wide"
            label="Foto (opcional)"
            imageId={p.imageId ?? null}
            onChange={(id) => set({ imageId: id })}
            onRemove={() => set({ imageId: null })}
          />
          <p className="hint mt-1">Se ve en la sección Promociones de tu carta en los productos que no tienen foto propia.</p>
        </div>

        <div>
          <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left" onClick={() => setPickOpen((v) => !v)} aria-expanded={pickOpen}>
            <span>
              <span className="label mb-0">Productos</span>
              <span className="block text-[15px]">
                {selected.length ? `${targetSummary(p, draft)} · ${selected.length} ${selected.length === 1 ? "producto" : "productos"}` : "Elige productos o categorías completas"}
              </span>
            </span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-ink-2 transition-transform ${pickOpen ? "rotate-180" : ""}`} />
          </button>
          {skipped.length > 0 && (
            <p className="mt-1 text-[13px] text-warn">
              El precio especial no aplica a {skipped.length === 1 ? `«${skipped[0][1].name}»` : `${skipped.length} productos`}: tienen varios precios o ya cuestan eso o menos.
            </p>
          )}
          {pickOpen && (
            <div className="mt-2 rounded-[var(--radius-ctl)] border border-line">
              <div className="border-b border-line p-2">
                <Field label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} suffix={<Search className="mr-2 h-4 w-4 text-ink-3" />} />
              </div>
              <div className="max-h-[42dvh] overflow-y-auto overscroll-contain">
                {shown.map((c) => {
                  const whole = p.categoryIds.includes(c.cid);
                  return (
                    <div key={c.cid} className="border-b border-line last:border-b-0">
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 bg-paper/60 px-3">
                        <input type="checkbox" className="h-4 w-4 accent-[var(--color-ink)]" checked={whole} onChange={() => toggleCat(c.cid)} />
                        <span className="flex-1 text-[15px] font-semibold">{c.name}</span>
                        <span className="text-[13px] text-ink-2">Toda la categoría</span>
                      </label>
                      <ul>
                        {c.items.map(([iid, i]) => (
                          <li key={iid}>
                            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 pl-6">
                              <input type="checkbox" className="h-4 w-4 accent-[var(--color-ink)]" checked={itemOn(iid, c.cid)} onChange={() => toggleItem(iid, c.cid)} />
                              <span className="min-w-0 flex-1 truncate text-[15px]">{i.name}</span>
                              <span className="num shrink-0 text-[13px] text-ink-2">
                                {i.variants.length ? `${i.variants.length} precios` : formatPrice(i.priceCents)}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {!shown.length && <p className="p-4 text-[15px] text-ink-2">Nada coincide con «{q}».</p>}
              </div>
            </div>
          )}
        </div>

        <div>
          <span className="label">Cuándo aplica</span>
          <p className="hint mb-2 mt-0">Sin fechas, días ni horas, aplica siempre.</p>
          <WhenFields value={p} onChange={set} />
        </div>
      </div>
    </Sheet>
  );
}
