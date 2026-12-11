"use client";

import { useBusy } from "@/lib/client/use-busy";
import { Working } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertTriangle, Check, GripVertical, Plus, Smartphone, Trash2, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { PublicView } from "@/components/public/public-view";
import { SocialIcon } from "@/components/public/social-icons";
import { Phone } from "@/components/ui/phone";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { BUTTON_LABELS, LIMITS, SOCIAL_LABELS } from "@/lib/domain/constants";
import { newId } from "@/lib/domain/id";
import { announcementWhen, DAY_LABELS, fromRules, hasSchedule, parseHoursText, toMin, toRules, weekSummary, WEEK_ORDER, type ScheduleRule } from "@/lib/domain/schedule";
import { buildPublicPage } from "@/lib/domain/publish";
import type { Announcement, ButtonConfig, DayKey, MenuDraft, MenuStyle, SocialKey, Tenant, TenantTheme, TimeRange, WeekSchedule } from "@/lib/domain/types";
import { MENU_STYLES, resolveTheme, TEMPLATE_LIST, TEMPLATES, themeIssues, type ResolvedTheme } from "@/lib/themes";
import { clearHoursText, removeProfileImage, saveAnnouncements, saveButtons, saveLinks, saveProfile, saveSchedule, saveTheme, saveWifi } from "@/app/admin/actions";
import { ImagePicker } from "./image-picker";
import { WhenFields } from "./when-fields";

type Result = { ok: true } | { ok: false; error: string };

/* ---------- Un solo guardar para toda la página ---------- */

type Entry = { title: string; dirty: boolean; blocked: string | null; save: () => Promise<Result> };
const SaveCtx = createContext<((id: string, e: Entry | null) => void) | null>(null);

const NAV: [string, string][] = [
  ["datos", "Datos"],
  ["horario", "Horario"],
  ["avisos", "Avisos"],
  ["enlaces", "Reseñas y redes"],
  ["wifi", "Wi-Fi"],
  ["botones", "Botones"],
  ["diseno", "Diseño"],
];

/** Cada sección se anota con sus cambios; la barra de abajo guarda todas las que cambiaron. */
function useSaveRegistry() {
  const entries = useRef(new Map<string, Entry>());
  const [, bump] = useState(0);
  const set = useCallback((id: string, e: Entry | null) => {
    const prev = entries.current.get(id);
    if (e) entries.current.set(id, e);
    else entries.current.delete(id);
    if (prev?.dirty !== e?.dirty || prev?.blocked !== e?.blocked) bump((n) => n + 1);
  }, []);
  const dirty = [...entries.current.entries()].filter(([, e]) => e.dirty);
  return { set, dirty };
}

function SectionNav({ dirtyIds }: { dirtyIds: Set<string> }) {
  const [active, setActive] = useState("datos");
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = NAV.map(([id]) => document.getElementById(id)).filter((x): x is HTMLElement => !!x);
    const io = new IntersectionObserver(
      (list) => {
        const top = list.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  // La pestaña activa siempre a la vista en la barra que se desliza de lado.
  useEffect(() => {
    bar.current?.querySelector<HTMLElement>(`[data-nav="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return (
    <nav aria-label="Secciones de tu página" className="sticky top-[61px] z-20 -mx-3 bg-paper/95 px-3 py-2 backdrop-blur-md md:top-0 md:-mx-5 md:px-5">
      <div ref={bar} className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {NAV.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            data-nav={id}
            aria-current={active === id ? "true" : undefined}
            className={`relative flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-medium transition-colors ${active === id ? "bg-ink text-white" : "text-ink-2 hover:bg-surface hover:text-ink"}`}
          >
            {label}
            {dirtyIds.has(id) && <span className="h-2 w-2 rounded-full bg-jitomate" aria-label="con cambios sin guardar" />}
          </a>
        ))}
      </div>
    </nav>
  );
}

function SaveBar({ dirty }: { dirty: [string, Entry][] }) {
  const [busy, run] = useBusy();
  const blocked = dirty.find(([, e]) => e.blocked);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const saveAll = () =>
    run(async () => {
      for (const [id, e] of dirty) {
        const r = await e.save();
        if (!r.ok) {
          toast.error(`${e.title}: ${r.error}`);
          go(id);
          return;
        }
      }
      toast.success(dirty.length > 1 ? "Todo guardado y publicado" : "Guardado y publicado");
    });
  if (!dirty.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-40 flex justify-center px-3 md:bottom-5 md:left-56">
      <div role="region" aria-label="Cambios sin guardar" className="anim-rise pointer-events-auto flex w-full max-w-[680px] items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-[0_18px_40px_-12px_rgba(20,18,16,0.35)]">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">{blocked ? "Revisa antes de guardar" : "Cambios sin guardar"}</p>
          {blocked ? (
            <button type="button" onClick={() => go(blocked[0])} className="block max-w-full truncate text-left text-[14px] text-bad underline-offset-2 hover:underline">
              {blocked[1].title}: {blocked[1].blocked}
            </button>
          ) : (
            <p className="truncate text-[14px] text-ink-2">{dirty.map(([, e]) => e.title).join(" · ")}</p>
          )}
        </div>
        <button type="button" className="btn-primary shrink-0" onClick={saveAll} disabled={busy || !!blocked}>
          {busy && <Working />}
          Guardar y publicar
        </button>
      </div>
    </div>
  );
}

/** Con cambios sin guardar: avisa antes de cerrar, recargar o irse a otra parte del panel. */
function useLeaveGuard(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.getAttribute("href")?.startsWith("#")) return;
      if (!window.confirm("Tienes cambios sin guardar en tu página. ¿Salir sin guardarlos?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);
}

export function PageEditor({ initial, draft, readOnly, hasCards }: { initial: Tenant; draft: MenuDraft; readOnly: boolean; hasCards: boolean }) {
  const [t, setT] = useState(initial);
  const [showPreview, setShowPreview] = useState(false);
  // Al elegir un estilo de carta, la vista previa abre la carta para verlo de inmediato.
  const [openMenu, setOpenMenu] = useState<{ view: "menu"; n: number } | undefined>();
  const showMenu = () => setOpenMenu((o) => ({ view: "menu", n: (o?.n ?? 0) + 1 }));
  const preview = useMemo(() => buildPublicPage(t, draft), [t, draft]);
  const registry = useSaveRegistry();
  useLeaveGuard(registry.dirty.length > 0);

  return (
    <SaveCtx.Provider value={registry.set}>
    <div className="mx-auto grid max-w-[1180px] gap-4 pb-24 lg:grid-cols-[minmax(0,1fr)_320px] xl:gap-8">
      <div className="min-w-0 space-y-2.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Página</h1>
            <p className="mt-1 text-[15px] text-ink-2">Lo que ve el comensal al acercar su celular a la tarjeta.</p>
          </div>
          <button className="btn-secondary lg:hidden" onClick={() => setShowPreview(true)}>
            <Smartphone className="h-4 w-4" /> Ver como comensal
          </button>
        </div>
        <SectionNav dirtyIds={new Set(registry.dirty.map(([id]) => id))} />

        <ProfileSection t={t} setT={setT} readOnly={readOnly} hasCards={hasCards} />
        <ScheduleSection t={t} setT={setT} readOnly={readOnly} />
        <AnnouncementsSection t={t} setT={setT} readOnly={readOnly} draft={draft} />
        <LinksSection t={t} setT={setT} readOnly={readOnly} />
        <WifiSection t={t} setT={setT} readOnly={readOnly} />
        <ButtonsSection t={t} setT={setT} readOnly={readOnly} hasMenu={Object.values(draft.items).some((i) => draft.categories[i.categoryId]?.visible)} />
        <ThemeSection t={t} setT={setT} readOnly={readOnly} onMenuStyle={showMenu} />
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-8">
          <p className="mb-3 text-center text-sm text-ink-2">Vista previa en vivo</p>
          <Phone>
            <PublicView key={preview.theme.templateId} page={preview} mode="preview" open={openMenu} />
          </Phone>
          <p className="mt-3 text-center text-sm text-ink-2">Se publica al guardar.</p>
        </div>
      </aside>

      <Sheet open={showPreview} onOpenChange={setShowPreview} title="Así lo ve el comensal">
        <div className="-mx-5 -my-5 h-[78dvh] overflow-y-auto [&_.min-h-dvh]:min-h-full">
          <PublicView page={preview} mode="preview" open={openMenu} />
        </div>
      </Sheet>
      {!readOnly && <SaveBar dirty={registry.dirty} />}
    </div>
    </SaveCtx.Provider>
  );
}

type SectionProps = { t: Tenant; setT: React.Dispatch<React.SetStateAction<Tenant>>; readOnly: boolean };

function Section({
  id,
  title,
  description,
  children,
  onSave,
  readOnly,
  dirty,
  disabledReason,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  onSave?: () => Promise<Result>;
  readOnly: boolean;
  dirty?: boolean;
  disabledReason?: string | null;
}) {
  const register = useContext(SaveCtx);
  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  useEffect(() => {
    if (!register || !onSave || readOnly) return;
    register(id, { title, dirty: !!dirty, blocked: dirty ? (disabledReason ?? null) : null, save: () => saveRef.current!() });
  }, [register, id, title, dirty, disabledReason, readOnly, onSave]);
  useEffect(() => () => register?.(id, null), [register, id]);
  return (
    <section id={id} className="panel anim-rise scroll-mt-32 p-3.5 sm:p-4 md:scroll-mt-20" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-[15px] text-ink-2">{description}</p>}
      <fieldset disabled={readOnly} className="mt-4 min-w-0 space-y-2.5">{children}</fieldset>
      {/* Se guarda con la barra de abajo; aquí solo se avisa si algo impide guardar esta sección. */}
      {onSave && !readOnly && dirty && disabledReason && (
        <p className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-sm text-bad">
          <AlertTriangle className="h-4 w-4" />
          {disabledReason}
        </p>
      )}
    </section>
  );
}

function useDirty<T>(value: T) {
  const [base, setBase] = useState(() => JSON.stringify(value));
  return { dirty: JSON.stringify(value) !== base, reset: () => setBase(JSON.stringify(value)) };
}

/* ---------- Datos del negocio ---------- */

function ProfileSection({ t, setT, readOnly, hasCards }: SectionProps & { hasCards: boolean }) {
  const v = { name: t.name, phone: t.profile.phone, address: t.profile.address };
  const d = useDirty(v);
  const set = (k: keyof typeof v, val: string) =>
    setT((x) => (k === "name" ? { ...x, name: val } : { ...x, profile: { ...x.profile, [k]: val } }));
  return (
    <Section
      id="datos"
      title="Datos del negocio"
      readOnly={readOnly}
      dirty={d.dirty}
      onSave={async () => {
        const r = await saveProfile(v);
        if (r.ok) d.reset();
        return r;
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
        <ImagePicker
          kind="logo"
          label="Logo"
          imageId={t.profile.logoImageId}
          ratio={t.profile.logoAspect}
          disabled={readOnly}
          onChange={(id, meta) => setT((x) => ({ ...x, profile: { ...x.profile, logoImageId: id, logoAspect: meta.aspect } }))}
          onRemove={async () => {
            setT((x) => ({ ...x, profile: { ...x.profile, logoImageId: null } }));
            const r = await removeProfileImage("logo");
            if (!r.ok) toast.error(r.error);
            else toast.success("Logo quitado");
          }}
        />
        <ImagePicker
          kind="cover"
          label="Portada"
          aspect="wide"
          imageId={t.profile.coverImageId}
          disabled={readOnly}
          onChange={(id) => setT((x) => ({ ...x, profile: { ...x.profile, coverImageId: id } }))}
          onRemove={async () => {
            setT((x) => ({ ...x, profile: { ...x.profile, coverImageId: null } }));
            const r = await removeProfileImage("cover");
            if (!r.ok) toast.error(r.error);
            else toast.success("Portada quitada");
          }}
        />
      </div>
      <Field
        id="p-name"
        label="Nombre del negocio"
        maxLength={60}
        value={v.name}
        disabled={hasCards}
        onChange={(e) => set("name", e.target.value)}
        hint={hasCards ? "El nombre ya está en tus tarjetas. Para cambiarlo, escríbenos." : undefined}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="p-address" label="Dirección" maxLength={160} placeholder="Calle, número y colonia" value={v.address} onChange={(e) => set("address", e.target.value)} />
        <Field id="p-phone" label="Teléfono" type="tel" maxLength={30} value={v.phone} onChange={(e) => set("phone", e.target.value)} />
      </div>
    </Section>
  );
}

/* ---------- Horario ---------- */

const DAY_CHIP: Record<DayKey, string> = { mon: "Lu", tue: "Ma", wed: "Mi", thu: "Ju", fri: "Vi", sat: "Sá", sun: "Do" };
const spanOf = (r: TimeRange) => {
  const o = toMin(r.open);
  const c = toMin(r.close);
  return [o, c <= o ? c + 1440 : c] as const;
};

/** Qué impide guardar el horario, en palabras del dueño. */
function scheduleProblem(rules: ScheduleRule[]): string | null {
  if (rules.some((r) => !r.days.length)) return "Elige al menos un día en cada horario.";
  if (rules.some((r) => !r.open || !r.close)) return "Pon la hora de apertura y de cierre.";
  if (rules.some((r) => r.open === r.close)) return "La apertura y el cierre no pueden ser a la misma hora.";
  const week = fromRules(rules);
  for (const d of WEEK_ORDER) {
    const rs = week[d];
    if (rs.length > 2) return `El ${DAY_LABELS[d].toLowerCase()} tiene más de dos horarios.`;
    if (rs.length === 2) {
      const [a0, a1] = spanOf(rs[0]);
      const [b0, b1] = spanOf(rs[1]);
      if (a0 < b1 && b0 < a1) return `Los horarios del ${DAY_LABELS[d].toLowerCase()} se enciman.`;
    }
  }
  return null;
}

function ScheduleSection({ t, setT, readOnly }: SectionProps) {
  // Lo guardado (la vista previa cambia t.profile.schedule mientras se edita, así que se guarda aparte).
  const [saved, setSaved] = useState(() => (hasSchedule(t.profile.schedule) ? t.profile.schedule : null));
  // Si todavía no hay horario por día, se propone lo que el dueño ya había escrito.
  const [fromText] = useState(() => (!saved && t.profile.hours ? parseHoursText(t.profile.hours) : null));
  const [rules, setRulesState] = useState<ScheduleRule[]>(() => (saved ? toRules(saved) : fromText ? [fromText] : []));
  const problem = scheduleProblem(rules);
  const setRules = (next: ScheduleRule[]) => {
    setRulesState(next);
    // La vista previa del teléfono se actualiza con lo que ya es válido.
    if (!scheduleProblem(next)) setT((x) => ({ ...x, profile: { ...x.profile, schedule: next.length ? fromRules(next) : null } }));
  };
  // Al abrir con el texto anterior, la vista previa también lo muestra.
  useEffect(() => {
    if (fromText) setRules([fromText]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const edit = (i: number, patch: Partial<ScheduleRule>) => setRules(rules.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const covered = new Set(rules.flatMap((r) => r.days));
  const add = () =>
    setRules([
      ...rules,
      rules.length ? { days: WEEK_ORDER.filter((x) => !covered.has(x)), open: "13:00", close: "22:00" } : { days: [...WEEK_ORDER], open: "13:00", close: "22:00" },
    ]);
  const canon = (w: WeekSchedule | null) => (w ? JSON.stringify(WEEK_ORDER.map((x) => (w[x] ?? []).map((r) => [r.open, r.close]))) : "null");
  const isDirty = canon(rules.length ? fromRules(rules) : null) !== canon(saved);

  return (
    <Section
      id="horario"
      title="Horario"
      description="Tu página dirá si estás abierto en este momento y a qué hora abres o cierras."
      readOnly={readOnly}
      dirty={isDirty}
      disabledReason={problem}
      onSave={async () => {
        const week = rules.length ? fromRules(rules) : null;
        const r = await saveSchedule(week);
        if (r.ok) {
          setT((x) => ({ ...x, profile: { ...x.profile, schedule: week, hours: week ? "" : x.profile.hours } }));
          setSaved(week);
          setRulesState(week ? toRules(week) : []);
        }
        return r;
      }}
    >
      {fromText && !saved && rules.length > 0 ? (
        <p className="rounded-[var(--radius-ctl)] bg-paper px-3 py-2.5 text-[15px] text-ink-2">
          Lo llenamos con el horario que tenías escrito («{t.profile.hours}»). Revísalo y guarda: este horario lo reemplaza.
        </p>
      ) : !saved && t.profile.hours && rules.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[var(--radius-ctl)] bg-paper px-3 py-2">
          <p className="py-1 text-[15px] text-ink-2">Hoy tu página muestra «{t.profile.hours}».</p>
          {!readOnly && (
            <button
              type="button"
              className="min-h-11 text-sm font-medium text-bad hover:underline"
              onClick={async () => {
                const r = await clearHoursText();
                if (!r.ok) return void toast.error(r.error);
                setT((x) => ({ ...x, profile: { ...x.profile, hours: "" } }));
                toast.success("Texto quitado de tu página");
              }}
            >
              Quitar ese texto
            </button>
          )}
        </div>
      ) : null}

      {rules.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 py-1">
          <p className="text-[15px] text-ink-2">Todavía no tienes horario por día.</p>
          <button type="button" className="btn-secondary" onClick={add}>
            <Plus className="h-4 w-4" /> Agregar horario
          </button>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {rules.map((r, i) => {
              const nextDay = r.open && r.close && toMin(r.close) <= toMin(r.open);
              return (
                <li key={i} className="max-w-[480px] space-y-2.5 py-3">
                  <div className="flex items-center gap-2">
                    <div className="grid flex-1 grid-cols-7 gap-1" role="group" aria-label={`Días del horario ${i + 1}`}>
                      {WEEK_ORDER.map((day) => {
                        const on = r.days.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            aria-pressed={on}
                            aria-label={DAY_LABELS[day]}
                            title={DAY_LABELS[day]}
                            onClick={() => edit(i, { days: on ? r.days.filter((x) => x !== day) : WEEK_ORDER.filter((x) => x === day || r.days.includes(x)) })}
                            className={`h-11 rounded-[var(--radius-ctl)] border text-sm font-medium transition-colors ${
                              on ? "border-ink bg-ink text-white" : "border-line-2 bg-surface text-ink-2 hover:border-ink"
                            }`}
                          >
                            {DAY_CHIP[day]}
                          </button>
                        );
                      })}
                    </div>
                    <button type="button" className="btn-ghost w-11 shrink-0 px-0" aria-label={`Quitar horario ${i + 1}`} onClick={() => setRules(rules.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pr-[52px]">
                    <Field type="time" label="Abre" value={r.open} onChange={(e) => edit(i, { open: e.target.value })} />
                    <Field
                      type="time"
                      label="Cierra"
                      value={r.close}
                      onChange={(e) => edit(i, { close: e.target.value })}
                      hint={nextDay ? "Cierra al día siguiente" : undefined}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-x-3">
            <button type="button" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand-strong hover:underline" onClick={add}>
              <Plus className="h-4 w-4" /> Agregar otro horario
            </button>
            <span className="text-[13px] text-ink-2">Para otros días o un segundo turno el mismo día.</span>
          </div>
          {!problem && (
            <div className="rounded-[var(--radius-ctl)] bg-paper px-3 py-2.5">
              <p className="text-[13px] font-medium text-ink-2">Así se verá en tu página</p>
              <p className="mt-0.5 text-[15px]">{weekSummary(fromRules(rules))}</p>
            </div>
          )}
        </>
      )}
    </Section>
  );
}

/* ---------- Avisos ---------- */


function AnnouncementsSection({ t, setT, readOnly, draft }: SectionProps & { draft: MenuDraft }) {
  const list = t.announcements ?? [];
  const d = useDirty(list);
  const setList = (l: Announcement[]) => setT((x) => ({ ...x, announcements: l }));
  const edit = (i: number, patch: Partial<Announcement>) => setList(list.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const products = useMemo(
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
  return (
    <Section
      id="avisos"
      title="Avisos"
      description={`Hasta ${LIMITS.announcements} avisos arriba de tus botones: una promoción, un platillo de temporada o un cambio de horario. Puedes elegir cuándo se ven.`}
      readOnly={readOnly}
      dirty={d.dirty}
      onSave={async () => {
        const r = await saveAnnouncements(list.map((a) => ({ ...a, title: a.title.trim(), body: a.body.trim() })));
        if (r.ok) d.reset();
        return r;
      }}
    >
      {list.length === 0 && <p className="text-[15px] text-ink-2">Todavía no tienes avisos.</p>}
      <ul className="space-y-3">
        {list.map((a, i) => {
          return (
            <li key={a.id} className="space-y-2.5 rounded-[var(--radius-ctl)] border border-line p-3">
              <div className="flex min-h-11 items-center gap-3">
                <Switch checked={a.enabled} onCheckedChange={(v) => edit(i, { enabled: v })} label={`Aviso ${i + 1} encendido`} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block text-[15px] font-medium">{a.enabled ? "Encendido" : "Apagado"}</span>
                  <span className="block text-[13px] text-ink-2">{announcementWhen(a)}</span>
                </span>
                <button type="button" className="btn-ghost w-11 shrink-0 px-0" aria-label={`Borrar aviso ${i + 1}`} onClick={() => setList(list.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <Field label="Título" maxLength={60} placeholder="Martes de mezcal al 2×1" value={a.title} onChange={(e) => edit(i, { title: e.target.value })} />
              <Field label="Texto (opcional)" maxLength={200} value={a.body} onChange={(e) => edit(i, { body: e.target.value })} />
              {products.length > 0 && (
                <Select label="Lleva a un producto (opcional)" value={a.itemId ?? ""} onChange={(e) => edit(i, { itemId: e.target.value || null })}>
                  <option value="">Ninguno</option>
                  {products.map((c) => (
                    <optgroup key={c.cid} label={c.name}>
                      {c.items.map(([iid, it]) => (
                        <option key={iid} value={iid}>{it.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              )}
              <div>
                <ImagePicker
                  kind="banner"
                  aspect="wide"
                  label="Foto (opcional)"
                  imageId={a.imageId ?? null}
                  disabled={readOnly}
                  onChange={(id) => edit(i, { imageId: id })}
                  onRemove={() => edit(i, { imageId: null })}
                />
                {!a.imageId && <p className="hint mt-1">Sin foto, se usa la del producto al que lleva (si tiene).</p>}
              </div>
              <details className="group rounded-[var(--radius-ctl)] bg-paper px-3 open:pb-3">
                <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-medium">Cuándo se ve</summary>
                <WhenFields value={a} onChange={(patch) => edit(i, patch)} />
              </details>
            </li>
          );
        })}
      </ul>
      {list.length < LIMITS.announcements && (
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            setList([...list, { id: newId("a", 8), title: "", body: "", itemId: null, startDate: null, endDate: null, days: [], from: null, to: null, enabled: true }])
          }
        >
          <Plus className="h-4 w-4" /> Agregar aviso
        </button>
      )}
    </Section>
  );
}

/* ---------- Reseñas y redes ---------- */

const SOCIAL_FIELDS: { key: SocialKey; placeholder: string; hint?: string }[] = [
  { key: "instagram", placeholder: "@tunegocio" },
  { key: "facebook", placeholder: "tunegocio o enlace" },
  { key: "tiktok", placeholder: "@tunegocio" },
  { key: "whatsapp", placeholder: "52 55 1234 5678", hint: "Con lada del país. Abre un chat con tu negocio." },
];

function LinksSection({ t, setT, readOnly }: SectionProps) {
  const d = useDirty(t.links);
  const set = (k: keyof Tenant["links"], val: string) => setT((x) => ({ ...x, links: { ...x.links, [k]: val } }));
  return (
    <Section
      id="enlaces"
      title="Reseñas y redes sociales"
      description="Las redes que dejes vacías no se muestran."
      readOnly={readOnly}
      dirty={d.dirty}
      onSave={async () => {
        const r = await saveLinks(t.links);
        if (r.ok) d.reset();
        return r;
      }}
    >
      <Field
        id="l-review"
        label="Enlace para reseñas de Google"
        inputMode="url"
        placeholder="https://g.page/r/..."
        value={t.links.googleReviewUrl}
        onChange={(e) => set("googleReviewUrl", e.target.value)}
        hint={<>En tu Perfil de Negocio de Google, toca &ldquo;Pedir reseñas&rdquo; y copia el enlace. El botón se muestra igual a todos tus comensales.</>}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {SOCIAL_FIELDS.map((f) => (
          <Field
            key={f.key}
            id={`l-${f.key}`}
            label={
              <span className="inline-flex items-center gap-1.5">
                <SocialIcon k={f.key} className="h-3.5 w-3.5" /> {SOCIAL_LABELS[f.key]}
              </span>
            }
            placeholder={f.placeholder}
            value={t.links[f.key]}
            onChange={(e) => set(f.key, e.target.value)}
            inputMode={f.key === "whatsapp" ? "tel" : "text"}
            hint={f.hint}
          />
        ))}
      </div>
    </Section>
  );
}

/* ---------- Wi-Fi ---------- */

function WifiSection({ t, setT, readOnly }: SectionProps) {
  const d = useDirty({ ssid: t.wifi.ssid, password: t.wifi.password });
  const set = (patch: Partial<Tenant["wifi"]>) => setT((x) => ({ ...x, wifi: { ...x.wifi, ...patch } }));
  return (
    <Section
      id="wifi"
      title="Wi-Fi"
      description="Cualquiera que abra tu página verá la red y la contraseña. El botón se prende o se apaga en Botones."
      readOnly={readOnly}
      dirty={d.dirty}
      onSave={async () => {
        const r = await saveWifi(t.wifi);
        if (r.ok) d.reset();
        return r;
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="w-ssid" label="Nombre de la red" maxLength={32} value={t.wifi.ssid} onChange={(e) => set({ ssid: e.target.value })} />
        <Field id="w-pass" label="Contraseña de la red" inputClassName="num" maxLength={63} value={t.wifi.password} onChange={(e) => set({ password: e.target.value })} autoComplete="off" />
      </div>
    </Section>
  );
}

/* ---------- Orden de botones ---------- */

function ButtonsSection({ t, setT, readOnly, hasMenu }: SectionProps & { hasMenu: boolean }) {
  const d = useDirty(t.buttons);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const keys = t.buttons.map((b) => b.key as string);
    setT((x) => ({ ...x, buttons: arrayMove(x.buttons, keys.indexOf(String(e.active.id)), keys.indexOf(String(e.over!.id))) }));
  };
  const missing = (b: ButtonConfig) =>
    b.key === "menu" && !hasMenu
      ? "Agrega productos a tu carta para que aparezca"
      : b.key === "reviews" && !t.links.googleReviewUrl
      ? "Falta el enlace de reseñas"
      : b.key === "social" && !["instagram", "facebook", "tiktok", "whatsapp"].some((k) => t.links[k as SocialKey])
        ? "Agrega al menos una red"
        : b.key === "wifi" && !t.wifi.ssid.trim()
          ? "Escribe el nombre de la red en Wi-Fi"
          : b.key === "wifi" && !t.wifi.enabled
            ? "Guarda para que aparezca"
            : null;
  return (
    <Section
      id="botones"
      title="Botones"
      description="Arrastra para cambiar el orden. Los botones sin información no se muestran."
      readOnly={readOnly}
      dirty={d.dirty}
      onSave={async () => {
        const r = await saveButtons(t.buttons);
        if (r.ok) d.reset();
        return r;
      }}
    >
      <DndContext id="botones-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={t.buttons.map((b) => b.key)} strategy={verticalListSortingStrategy}>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {t.buttons.map((b) => (
              <ButtonRow
                key={b.key}
                b={b}
                note={b.enabled ? missing(b) : null}
                readOnly={readOnly}
                onToggle={(v) =>
                  setT((x) => ({
                    ...x,
                    buttons: x.buttons.map((y) => (y.key === b.key ? { ...y, enabled: v } : y)),
                    wifi: b.key === "wifi" ? { ...x.wifi, enabled: v } : x.wifi,
                  }))
                }
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </Section>
  );
}

function ButtonRow({ b, note, readOnly, onToggle }: { b: ButtonConfig; note: string | null; readOnly: boolean; onToggle: (v: boolean) => void }) {
  const s = useSortable({ id: b.key, disabled: readOnly });
  return (
    <li ref={s.setNodeRef} style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }} className={`flex items-center gap-3 bg-surface px-2 py-2 ${s.isDragging ? "relative z-10 shadow-lg" : ""}`}>
      <button className="flex h-10 w-8 cursor-grab touch-none items-center justify-center text-ink-3 hover:text-ink" aria-label={`Mover ${BUTTON_LABELS[b.key]}`} {...s.attributes} {...s.listeners}>
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="flex-1">
        <p className="font-medium">{BUTTON_LABELS[b.key]}</p>
        {note && <p className="text-sm text-warn">{note}</p>}
      </div>
      <Switch checked={b.enabled} onCheckedChange={onToggle} label={`Mostrar ${BUTTON_LABELS[b.key]}`} />
    </li>
  );
}

/* ---------- Diseño por plantillas (RF15) ---------- */

function ThemeSection({ t, setT, readOnly, onMenuStyle }: SectionProps & { onMenuStyle: () => void }) {
  const d = useDirty(t.theme);
  const issues = themeIssues(t.theme);
  const set = (patch: Partial<TenantTheme>) => setT((x) => ({ ...x, theme: { ...x.theme, ...patch } }));
  return (
    <Section
      id="diseno"
      title="Diseño"
      description="Elige una plantilla, ajusta los colores a tu marca y escoge cómo se acomoda tu carta."
      readOnly={readOnly}
      dirty={d.dirty}
      disabledReason={issues[0] ?? null}
      onSave={async () => {
        const r = await saveTheme(t.theme);
        if (r.ok) d.reset();
        return r;
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Plantilla">
        {TEMPLATE_LIST.map((tpl) => {
          const on = t.theme.templateId === tpl.id;
          const r = resolveTheme({ templateId: tpl.id, ...tpl.defaults });
          return (
            <button
              key={tpl.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set({ templateId: tpl.id, ...TEMPLATES[tpl.id].defaults })}
              className={`overflow-hidden rounded-lg border-2 text-left transition-colors ${on ? "border-ink" : "border-line hover:border-line-2"}`}
            >
              <div className="flex h-24 flex-col justify-end gap-1.5 p-3" style={{ background: r.bg }}>
                <span className="text-[17px] leading-none" style={{ fontFamily: tpl.displayFont, color: r.text, textTransform: tpl.uppercaseDisplay ? "uppercase" : undefined, fontWeight: tpl.id === "noche" ? 800 : 400 }}>
                  Carta
                </span>
                <span className="block h-5 w-full border-[1.5px]" style={{ background: r.buttonBg, borderColor: r.buttonBorder, borderRadius: tpl.radius }} />
              </div>
              <div className="border-t border-line bg-surface px-3 py-2">
                <p className="text-[15px] font-medium">{tpl.name}</p>
                <p className="text-[13px] leading-snug text-ink-2">{tpl.description}</p>
              </div>
            </button>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ColorField key={`p-${t.theme.templateId}`} id="th-primary" label={t.theme.templateId === "noche" ? "Color de fondo" : "Color principal"} value={t.theme.primaryColor} onChange={(v) => set({ primaryColor: v })} />
        <ColorField key={`a-${t.theme.templateId}`} id="th-accent" label={t.theme.templateId === "noche" ? "Color de botones" : "Color de precios"} value={t.theme.accentColor} onChange={(v) => set({ accentColor: v })} />
      </div>
      <div>
        <p className="label">Estilo de la carta</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Estilo de la carta">
          {MENU_STYLES.map((m) => {
            const on = (MENU_STYLES.some((x) => x.id === t.theme.menuStyle) ? t.theme.menuStyle : "lista") === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  set({ menuStyle: m.id });
                  onMenuStyle();
                }}
                className={`overflow-hidden rounded-lg border-2 text-left transition-colors ${on ? "border-ink" : "border-line hover:border-line-2"}`}
              >
                <MenuStyleThumb style={m.id} r={resolveTheme(t.theme)} />
                <div className="border-t border-line bg-surface px-3 py-2">
                  <p className="text-[15px] font-medium">{m.name}</p>
                  <p className="text-[13px] leading-snug text-ink-2">{m.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <div className="flex gap-2">
      <input
        type="color"
        aria-label={`${label}: selector`}
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
        onChange={(e) => {
          setText(e.target.value.toUpperCase());
          onChange(e.target.value.toUpperCase());
        }}
        className="h-14 w-14 shrink-0 cursor-pointer rounded-[var(--radius-ctl)] border border-line-2 bg-surface p-1.5"
      />
      <Field
        id={id}
        label={label}
        className="flex-1"
        inputClassName="num uppercase"
        maxLength={7}
        value={text}
        onChange={(e) => {
          const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
          setText(v);
          if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toUpperCase());
        }}
      />
    </div>
  );
}

/** Dibujo esquemático de cada estilo de carta, con los colores de la plantilla elegida. */
function MenuStyleThumb({ style, r }: { style: MenuStyle; r: ResolvedTheme }) {
  const bar = (w: string, o = 1) => <span className="block h-1.5 rounded-full" style={{ width: w, background: r.text, opacity: o }} />;
  const price = <span className="block h-1.5 w-5 shrink-0 rounded-full" style={{ background: r.accent }} />;
  const photo = (cls: string) => <span className={`block shrink-0 ${cls}`} style={{ background: r.text, opacity: 0.14, borderRadius: 4 }} />;
  return (
    <div className="flex h-24 flex-col justify-center gap-2 px-3" style={{ background: r.bg }} aria-hidden>
      {style === "lista" &&
        [0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="flex-1 space-y-1">
              <div className="flex justify-between gap-2">{bar("55%")}{price}</div>
              {bar("70%", 0.35)}
            </div>
            {photo("h-5 w-5")}
          </div>
        ))}
      {style === "clasica" &&
        [0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-1.5">
            {bar(i === 1 ? "38%" : "30%")}
            <span className="flex-1 border-b-2 border-dotted" style={{ borderColor: r.text, opacity: 0.3 }} />
            {price}
          </div>
        ))}
      {style === "tarjetas" && (
        <div className="space-y-1.5">
          {[0, 1].map((i) => (
            <div key={i} className="overflow-hidden" style={{ background: r.surface, borderRadius: 5, boxShadow: "0 2px 6px rgba(0,0,0,.18)" }}>
              <span className="block h-6 w-full" style={{ background: r.text, opacity: 0.14 }} />
              <div className="flex items-center justify-between gap-2 px-1.5 py-1">
                {bar("55%")}
                {price}
              </div>
            </div>
          ))}
        </div>
      )}
      {style === "cuadricula" && (
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1">
              {photo("aspect-square w-full")}
              {bar("80%")}
              {price}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
