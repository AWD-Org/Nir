"use client";

import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { BUTTON_LABELS, SOCIAL_LABELS, TAGS } from "@/lib/domain/constants";
import { formatPrice } from "@/lib/domain/money";
import { socialHref } from "@/lib/domain/publish";
import type { ButtonKey, MenuStyle, OptionGroup, PublicCategory, PublicItem, PublicPage, SocialKey } from "@/lib/domain/types";
import { resolveTheme } from "@/lib/themes";
import { SocialIcon } from "./social-icons";
import { ThemeVars } from "./theme-vars";
import { ClubCard } from "./club-card";
import { OrderBar, OrderPicker, OrderProvider, useOrdering } from "./ordering";
import { Announcements, OpenNow, useNow } from "./home-extras";
import { applyPromotions, type PromoItem } from "@/lib/domain/promotions";
import { SITE_URL } from "@/lib/domain/links";

export type View = "home" | "menu" | "social" | "wifi";
const HASH: Record<View, string> = { home: "", menu: "#carta", social: "#redes", wifi: "#wifi" };
const fromHash = (h: string): View => (h === "#carta" ? "menu" : h === "#redes" ? "social" : h === "#wifi" ? "wifi" : "home");
const TAG_LABEL = Object.fromEntries(TAGS.map((t) => [t.id, t.label]));


/** Páginas de ejemplo: los enlaces de reseñas y redes no salen a otro sitio; los atiende quien la muestra. */
export type ExternalKey = "reviews" | SocialKey;
const External = createContext<((k: ExternalKey) => void) | null>(null);

export const imgSrc = (id: string, size: "thumb" | "full") => `/img/${id}/${size}`;

interface Props {
  page: PublicPage;
  /** live: página real (historial y estadísticas). preview: vista previa del admin o de la landing. */
  mode?: "live" | "preview";
  /** Para vistas previas que muestran imágenes aún no guardadas. */
  resolveImage?: (id: string, size: "thumb" | "full") => string;
  /** Solo vistas previas: controla la sección desde fuera (historia animada de la landing). */
  forceView?: View;
  /** Botón resaltado (por ejemplo, el de reseñas en la historia de la landing). */
  highlight?: ButtonKey;
  /** Solo vistas previas: abre una sección cada vez que cambia `n` (el comensal puede seguir navegando). */
  open?: { view: View; n: number };
  /** false: no cuenta visitas (páginas de ejemplo). */
  track?: boolean;
  /** Tarjeta de la casa de muestra (páginas de ejemplo): sin cuenta ni red. */
  clubSample?: boolean;
  /** Páginas de ejemplo: en lugar de abrir Google o las redes, avisa qué haría el botón. */
  onExternal?: (k: ExternalKey) => void;
}

export function PublicView({ page, mode = "live", resolveImage, forceView, highlight, open, track = true, clubSample = false, onExternal }: Props) {
  const theme = useMemo(() => resolveTheme(page.theme), [page.theme]);
  const [ownView, setView] = useState<View>("home");
  const view = mode === "preview" && forceView ? forceView : ownView;
  useEffect(() => {
    if (open && mode === "preview") setView(open.view);
  }, [open?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastForced = useRef(forceView);
  if (forceView !== lastForced.current) {
    lastForced.current = forceView;
  }
  // Dirección de la transición: entrar a una sección desliza desde la derecha; volver, desde la izquierda.
  const moved = useRef(false);
  if (forceView && forceView !== "home") moved.current = true;
  const anim = !moved.current ? "" : view === "home" ? "anim-in-left" : "anim-in-right";
  const tracker = useTracker(page.slug, mode === "live" && track);
  const img = resolveImage ?? imgSrc;
  const rootRef = useRef<HTMLDivElement>(null);

  // Navegación con el botón "atrás" del celular.
  useEffect(() => {
    if (mode !== "live") return;
    setView(fromHash(location.hash));
    const sync = () => {
      moved.current = true;
      setView(fromHash(location.hash));
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [mode]);

  const go = useCallback(
    (v: View) => {
      moved.current = true;
      if (mode === "live") {
        if (v === "home") history.back();
        else history.pushState(null, "", HASH[v]);
        window.scrollTo({ top: 0 });
      } else {
        rootRef.current?.scrollTo?.({ top: 0 });
      }
      setView(v);
    },
    [mode],
  );

  // Un aviso puede llevar directo a un producto: abre la carta y su ficha.
  const [focusItem, setFocusItem] = useState<string | null>(null);
  const openItem = useCallback(
    (id: string) => {
      setFocusItem(id);
      go("menu");
    },
    [go],
  );

  const style = {
    "--bg": theme.bg,
    "--text": theme.text,
    "--muted": theme.muted,
    "--surface": theme.surface,
    "--line": theme.line,
    "--btn-bg": theme.buttonBg,
    "--btn-text": theme.buttonText,
    "--btn-border": theme.buttonBorder,
    "--accent": theme.accent,
    "--header-bg": theme.headerBg,
    "--header-text": theme.headerText,
    "--radius": theme.template.radius,
    "--display": theme.template.displayFont,
    "--body": theme.template.bodyFont,
    backgroundColor: theme.bg,
    color: theme.text,
    fontFamily: theme.template.bodyFont,
  } as CSSProperties;

  const displayClass = theme.template.uppercaseDisplay ? "uppercase tracking-[0.01em]" : "";

  return (
    <ThemeVars.Provider value={style}>
    <External.Provider value={onExternal ?? null}>
    <TrackCtx.Provider value={tracker}>
    <LiveCtx.Provider value={mode === "live"}>
    <div ref={rootRef} style={style} className="anim-fade min-h-full w-full overflow-x-clip" data-template={theme.template.id}>
      {mode === "live" && (
        // El navegador del celular pinta su barra superior, la inferior y el rebote del scroll con el fondo del documento.
        <style>{`html,body{background:${theme.bg};color-scheme:${isDark(theme.bg) ? "dark" : "light"}}`}</style>
      )}
      <MaybeOrders page={page} sample={clubSample || mode !== "live"}>
      <div key={view} className={`mx-auto flex min-h-dvh w-full max-w-[480px] flex-col ${anim}`}>
        {view === "home" && (
          <Home page={page} displayClass={displayClass} img={img} go={go} openItem={openItem} tracker={tracker} template={theme.template.id} live={mode === "live"} highlight={highlight} clubSample={clubSample || mode !== "live"} />
        )}
        {view === "menu" && (
          <MenuSection page={page} displayClass={displayClass} img={img} back={() => go("home")} mode={mode} focusItem={focusItem} onFocused={() => setFocusItem(null)} />
        )}
        {view === "social" && <SocialSection page={page} displayClass={displayClass} back={() => go("home")} tracker={tracker} />}
        {view === "wifi" && <WifiSection page={page} displayClass={displayClass} back={() => go("home")} />}
        {(view === "home" || view === "menu") && page.ordering && <OrderBar />}
      </div>
      </MaybeOrders>
    </div>
    </LiveCtx.Provider>
    </TrackCtx.Provider>
    </External.Provider>
    </ThemeVars.Provider>
  );
}

/** Con pedidos activos, la carta lleva carrito y estado del pedido. */
function MaybeOrders({ page, sample, children }: { page: PublicPage; sample: boolean; children: React.ReactNode }) {
  return page.ordering ? (
    <OrderProvider page={page} sample={sample}>
      {children}
    </OrderProvider>
  ) : (
    <>{children}</>
  );
}

/* ---------- Inicio tipo Linktree ---------- */

function Home({
  page,
  displayClass,
  img,
  go,
  openItem,
  tracker,
  template,
  live,
  highlight,
  clubSample,
}: {
  page: PublicPage;
  displayClass: string;
  img: (id: string, s: "thumb" | "full") => string;
  go: (v: View) => void;
  openItem: (id: string) => void;
  tracker: Tracker;
  template: string;
  live: boolean;
  highlight?: ButtonKey;
  clubSample: boolean;
}) {
  const hasCover = !!page.coverImageId;
  const logoAspect = page.logoImageId ? Math.min(3, Math.max(0.75, page.logoAspect ?? 1)) : 1;
  // En vistas previas (admin, landing) el nombre no es el h1 de la página que lo contiene.
  const Title = live ? "h1" : "p";
  return (
    <>
      <header className="relative">
        {hasCover ? (
          <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--surface)]">
            <img src={img(page.coverImageId!, "full")} alt="" className="h-full w-full object-cover" fetchPriority="high" />
          </div>
        ) : (
          <div className="h-28 w-full" style={{ background: "var(--header-bg)" }} />
        )}
        <div className="px-6">
          {/* El logo conserva su forma: cuadrado (círculo en las plantillas redondas) o rectángulo
              con esquinas suaves, siempre de 96 px de alto. */}
          <div
            className="anim-pop -mt-12 h-24 overflow-hidden border-4 bg-[var(--surface)]"
            style={{
              borderColor: "var(--bg)",
              width: `${Math.round(96 * logoAspect)}px`,
              maxWidth: "100%",
              borderRadius: template === "noche" ? "0" : logoAspect < 1.15 ? "999px" : "18px",
            }}
          >
            {page.logoImageId ? (
              <img src={img(page.logoImageId, "thumb")} alt={`Logo de ${page.name}`} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-3xl font-semibold" style={{ fontFamily: "var(--display)" }}>
                {page.name.slice(0, 1)}
              </div>
            )}
          </div>
        </div>
      </header>

      <Main className="flex flex-1 flex-col px-6 pb-8 pt-4">
        <Title className={`anim-rise text-[34px] leading-[1.05] ${displayClass}`} style={{ fontFamily: "var(--display)", fontWeight: template === "noche" ? 800 : 400 }}>
          {page.name}
        </Title>
        {page.profile.schedule ? (
          <OpenNow schedule={page.profile.schedule} />
        ) : (
          page.profile.hours && <p className="mt-2 text-[16px] text-[var(--muted)]">{page.profile.hours}</p>
        )}
        {!!page.announcements?.length && (
          <Announcements
            items={page.announcements}
            products={Object.fromEntries(page.menu.categories.flatMap((c) => c.items.map((i) => [i.id, i])))}
            img={img}
            displayClass={displayClass}
            preview={!live}
            onOpenItem={openItem}
            onSeen={(id) => tracker.ann(id, "v")}
            onTap={(id) => tracker.ann(id, "t")}
          />
        )}

        <nav aria-label="Accesos" className="mt-7 flex flex-col gap-3">
          {page.buttons.map((key, i) => (
            <div key={key} className="anim-rise" style={{ "--i": i + 2 } as CSSProperties}>
              <LinkButton k={key} page={page} go={go} tracker={tracker} highlighted={highlight === key} />
            </div>
          ))}
          {page.buttons.length === 0 && (
            <p className="text-[16px] text-[var(--muted)]">Este negocio todavía no configura su página.</p>
          )}
        </nav>
        {page.club && <ClubCard club={page.club} tenantId={page.tenantId} slug={page.slug} business={page.name} displayClass={displayClass} sample={clubSample} />}

        <footer className="mt-auto pt-10 text-[15px] leading-relaxed text-[var(--muted)]">
          {page.profile.address && <p>{page.profile.address}</p>}
          {page.profile.phone && (
            <p>
              <a className="underline underline-offset-4" href={`tel:${page.profile.phone.replace(/\s/g, "")}`}>
                {page.profile.phone}
              </a>
            </p>
          )}
          <p className="mt-6 text-[13px]">
            Hecho con{" "}
            <a href={SITE_URL} className="underline underline-offset-4">
              Nir®
            </a>
            , un producto de AMOXTLI®
          </p>
        </footer>
      </Main>
    </>
  );
}

const ICONS: Record<ButtonKey, React.ReactNode> = {
  menu: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <path d="M9 9h6M9 13h6" strokeLinecap="round" />
    </svg>
  ),
  reviews: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
      <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
    </svg>
  ),
  social: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6" />
    </svg>
  ),
  wifi: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a5 5 0 0 1 6.4 0" />
      <circle cx="12" cy="19.2" r="1" fill="currentColor" />
    </svg>
  ),
};

function LinkButton({ k, page, go, tracker, highlighted }: { k: ButtonKey; page: PublicPage; go: (v: View) => void; tracker: Tracker; highlighted?: boolean }) {
  const external = useContext(External);
  const cls =
    "flex min-h-14 w-full items-center gap-3 border-[1.5px] px-5 text-left text-[17px] font-medium transition-transform active:scale-[0.985]";
  const st: CSSProperties = {
    background: "var(--btn-bg)",
    color: "var(--btn-text)",
    borderColor: "var(--btn-border)",
    borderRadius: "var(--radius)",
    ...(highlighted ? { outline: "3px solid #FA1F6F", outlineOffset: "3px", transform: "scale(1.03)" } : {}),
    transition: "transform .35s cubic-bezier(.22,1,.36,1), outline-color .35s",
  };
  const content = (
    <>
      <span className="flex shrink-0">{ICONS[k]}</span>
      <span className="flex-1">{BUTTON_LABELS[k]}</span>
      <svg viewBox="0 0 24 24" className="h-4 w-4 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        {k === "reviews" ? <path d="M7 17 17 7M9 7h8v8" /> : <path d="m9 6 6 6-6 6" />}
      </svg>
    </>
  );
  if (k === "reviews" && page.reviews) {
    return (
      <a
        href={page.reviews.url}
        target="_blank"
        rel="noopener"
        className={cls}
        style={st}
        onClick={(e) => {
          if (external) {
            e.preventDefault();
            return external("reviews");
          }
          tracker.click("reviews");
        }}
      >
        {content}
      </a>
    );
  }
  const view: View = k === "menu" ? "menu" : k === "social" ? "social" : "wifi";
  return (
    <button
      type="button"
      className={cls}
      style={st}
      onClick={() => {
        tracker.click(k);
        go(view);
      }}
    >
      {content}
    </button>
  );
}

/* ---------- Secciones ---------- */

function SectionBar({ title, back, displayClass, action }: { title: string; back: () => void; displayClass: string; action?: React.ReactNode }) {
  const Title = useContext(LiveCtx) ? "h1" : "h2";
  return (
    <div data-section-bar className="flex items-center gap-2 px-3 pb-2 pt-3">
      <button type="button" onClick={back} className="flex h-11 w-11 items-center justify-center" aria-label="Volver al inicio" style={{ borderRadius: "var(--radius)" }}>
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m15 6-6 6 6 6" />
        </svg>
      </button>
      <Title className={`min-w-0 text-[24px] leading-tight ${displayClass}`} style={{ fontFamily: "var(--display)", fontWeight: displayClass ? 800 : 400 }}>
        {title}
      </Title>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  );
}

/** Minúsculas y sin acentos: "Café" encuentra "cafe" y al revés. */
const fold = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
/** Desde cuántos productos vale la pena buscar. */
const SEARCH_FROM = 8;

function SearchIcon({ className = "h-[22px] w-[22px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

function MenuSection({
  page,
  displayClass,
  img,
  back,
  mode,
  focusItem,
  onFocused,
}: {
  page: PublicPage;
  displayClass: string;
  img: (id: string, s: "thumb" | "full") => string;
  back: () => void;
  mode: "live" | "preview";
  focusItem?: string | null;
  onFocused?: () => void;
}) {
  // Promociones vigentes: cambian precios y etiquetas, y forman una sección "Promociones" al inicio.
  const now = useNow();
  const withPromos = useMemo(() => applyPromotions(page.menu.categories, page.promotions, now, mode === "preview"), [page.menu.categories, page.promotions, now, mode]);
  const all: PublicCategory[] = useMemo(
    () => (withPromos.promoted.length ? [{ id: "promos", name: "Promociones", items: withPromos.promoted }, ...withPromos.categories] : withPromos.categories),
    [withPromos],
  );
  // Buscador y filtros: solo con cartas de cierto tamaño o con etiquetas, y solo las etiquetas que existen.
  const itemCount = useMemo(() => page.menu.categories.reduce((n, c) => n + c.items.length, 0), [page.menu.categories]);
  const tagsHere = useMemo(() => TAGS.filter((t) => all.some((c) => c.items.some((i) => i.tags.includes(t.id)))), [all]);
  const canSearch = itemCount >= SEARCH_FROM || tagsHere.length > 0;
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const query = useDeferredValue(q);
  const filtering = searching && (query.trim() !== "" || picked.length > 0);
  const cats = useMemo(() => {
    if (!filtering) return all;
    const words = fold(query.trim()).split(/\s+/).filter(Boolean);
    return all
      .filter((c) => c.id !== "promos")
      .map((c) => {
        const catText = fold(c.name);
        return {
          ...c,
          items: c.items.filter((i) => {
            if (picked.some((t) => !i.tags.includes(t))) return false;
            if (!words.length) return true;
            const text = `${catText} ${fold(i.name)} ${fold(i.description)} ${i.variants.map((v) => fold(v.name)).join(" ")} ${(i.options ?? []).map((g) => g.choices.map((c) => fold(c.name)).join(" ")).join(" ")}`;
            return words.every((w) => text.includes(w));
          }),
        };
      })
      .filter((c) => c.items.length);
  }, [all, filtering, query, picked]);
  const found = useMemo(() => cats.reduce((n, c) => n + c.items.length, 0), [cats]);
  const [active, setActive] = useState(all[0]?.id);
  const [detail, setDetail] = useState<PublicItem | null>(null);
  // En la página real, la ficha ocupa un paso del historial: el botón "atrás" del celular la cierra
  // en lugar de sacar al comensal de la carta.
  const track = useContext(TrackCtx);
  const openDetail = useCallback(
    (i: PublicItem) => {
      const p = promoOf(i);
      if (p) track?.promo(p.id, "t");
      if (mode === "live" && !history.state?.nirDetail) history.pushState({ nirDetail: true, nirSearch: !!history.state?.nirSearch }, "", location.hash || "#carta");
      setDetail(i);
    },
    [mode, track],
  );
  const closeDetail = useCallback(() => {
    if (mode === "live" && history.state?.nirDetail) history.back();
    else setDetail(null);
  }, [mode]);
  useEffect(() => {
    if (mode !== "live") return;
    const onPop = () => {
      if (!history.state?.nirDetail) setDetail(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [mode]);
  // Llegando desde un aviso: abre la ficha de ese producto.
  useEffect(() => {
    if (!focusItem) return;
    const it = all.flatMap((c) => c.items).find((i) => i.id === focusItem);
    if (it) openDetail(it);
    onFocused?.();
  }, [focusItem]); // eslint-disable-line react-hooks/exhaustive-deps
  const mainRef = useRef<HTMLElement>(null);
  const style = page.theme.menuStyle ?? "lista";
  const chipsRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  // Mientras se desplaza por un toque en una categoría, el observador no cambia la activa.
  const lockUntil = useRef(0);

  useEffect(() => {
    const els = cats.map((c) => document.getElementById(`cat-${c.id}`)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const scroller = scrollParent(els[0]);
    const offset = (barRef.current?.offsetHeight ?? 110) + 10;
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() < lockUntil.current) return;
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id.replace("cat-", ""));
      },
      { root: scroller === window ? null : (scroller as HTMLElement), rootMargin: `-${offset}px 0px -55% 0px` },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [cats, mode]);

  // La barra de categorías se desplaza en horizontal sin mover la página
  // (scrollIntoView cancelaría el desplazamiento vertical en curso).
  useEffect(() => {
    const bar = chipsRef.current;
    const chip = bar?.querySelector<HTMLElement>(`[data-cat="${active}"]`);
    if (!bar || !chip) return;
    bar.scrollTo({ left: chip.offsetLeft - (bar.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  const toTop = () => {
    const el = mainRef.current;
    if (!el) return;
    const scroller = scrollParent(el);
    if (scroller === window) window.scrollTo({ top: 0, behavior: "instant" });
    else (scroller as HTMLElement).scrollTo({ top: 0, behavior: "instant" });
  };
  const endSearch = useCallback(() => {
    setSearching(false);
    setQ("");
    setPicked([]);
  }, []);
  // Como la ficha: buscar ocupa un paso del historial, así "atrás" cierra la búsqueda y no la carta.
  const openSearch = () => {
    if (mode === "live" && !history.state?.nirSearch) history.pushState({ nirSearch: true }, "", location.hash || "#carta");
    setSearching(true);
    toTop();
  };
  const closeSearch = () => {
    if (mode === "live" && history.state?.nirSearch) history.back();
    else endSearch();
    toTop();
  };
  useEffect(() => {
    if (mode !== "live") return;
    const onPop = () => {
      if (!history.state?.nirSearch && !history.state?.nirDetail) endSearch();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [mode, endSearch]);
  const toggleTag = (id: string) => {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    toTop();
  };

  const jump = (id: string) => {
    const el = document.getElementById(`cat-${id}`);
    if (!el) return;
    setActive(id);
    lockUntil.current = Date.now() + 1000;
    const scroller = scrollParent(el);
    const offset = (barRef.current?.offsetHeight ?? 110) + 4;
    const isWin = scroller === window;
    const sc = scroller as HTMLElement;
    const current = isWin ? window.scrollY : sc.scrollTop;
    const view = isWin ? window.innerHeight : sc.clientHeight;
    const target = isWin
      ? el.getBoundingClientRect().top + window.scrollY - offset
      : el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - offset;
    // En cartas largas, salta casi al destino y termina con un desplazamiento corto y suave.
    if (Math.abs(target - current) > view * 1.5) {
      const near = target - Math.sign(target - current) * view * 0.6;
      if (isWin) window.scrollTo({ top: near, behavior: "instant" });
      else sc.scrollTo({ top: near, behavior: "instant" });
    }
    if (isWin) window.scrollTo({ top: target, behavior: "smooth" });
    else sc.scrollTo({ top: target, behavior: "smooth" });
  };

  return (
    <>
      <div ref={barRef} data-sticky-bar className="sticky top-0 z-10" style={{ background: "var(--bg)" }}>
        {searching ? (
          <SearchBar q={q} setQ={setQ} close={closeSearch} tags={tagsHere} picked={picked} toggle={toggleTag} />
        ) : (
          <SectionBar
            title="Carta"
            back={back}
            displayClass={displayClass}
            action={
              canSearch && (
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label={tagsHere.length ? "Buscar o filtrar en la carta" : "Buscar en la carta"}
                  className="flex h-11 w-11 items-center justify-center"
                  style={{ borderRadius: "var(--radius)" }}
                >
                  <SearchIcon />
                </button>
              )
            }
          />
        )}
        {!searching && cats.length > 1 && (
          <div ref={chipsRef} className="flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none]" role="tablist" aria-label="Categorías">
            {cats.map((c) => {
              const on = c.id === active;
              return (
                <button
                  key={c.id}
                  data-cat={c.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => jump(c.id)}
                  className="flex min-h-11 shrink-0 items-center whitespace-nowrap border px-4 text-[15px] font-medium"
                  style={{
                    borderRadius: "var(--radius)",
                    borderColor: on ? "var(--text)" : "var(--line)",
                    background: on ? "var(--text)" : "transparent",
                    color: on ? "var(--bg)" : "var(--text)",
                  }}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        )}
        <div className="h-px w-full" style={{ background: "var(--line)" }} />
      </div>

      <Main ref={mainRef} className="flex-1 px-4 pb-16">
        {filtering ? (
          <p className="px-2 pt-4 text-[14px] text-[var(--muted)]" role="status" aria-live="polite">
            {found === 0 ? "" : found === 1 ? "1 producto" : `${found} productos`}
          </p>
        ) : null}
        {filtering && found === 0 && (
          <div className="px-2 py-12 text-center">
            <p className="text-[17px] font-medium">No encontramos nada{query.trim() ? ` con “${query.trim()}”` : " con esos filtros"}.</p>
            <p className="mt-1 text-[15px] text-[var(--muted)]">Prueba con otra palabra o quita un filtro.</p>
            <button
              type="button"
              onClick={closeSearch}
              className="mt-5 border px-4 py-2.5 text-[15px] font-medium"
              style={{ borderRadius: "var(--radius)", borderColor: "var(--line)" }}
            >
              Ver toda la carta
            </button>
          </div>
        )}
        {!filtering && cats.length === 0 && <p className="px-2 py-10 text-[16px] text-[var(--muted)]">La carta se está preparando.</p>}
        {cats.map((c) => (
          c.id === "promos" ? (
            <PromoStrip key={c.id} cat={c} displayClass={displayClass} img={img} onOpen={openDetail} />
          ) : (
            <CategoryBlock key={c.id} cat={c} style={style} displayClass={displayClass} img={img} onOpen={openDetail} />
          )
        ))}
      </Main>
      {detail && <ItemDetail item={detail} img={img} displayClass={displayClass} anchor={mainRef} onClose={closeDetail} />}
    </>
  );
}

/** Campo de búsqueda en el lugar del título, con las etiquetas de la carta como filtros. */
function SearchBar({
  q,
  setQ,
  close,
  tags,
  picked,
  toggle,
}: {
  q: string;
  setQ: (v: string) => void;
  close: () => void;
  tags: { id: string; label: string }[];
  picked: string[];
  toggle: (id: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="px-3 pb-3 pt-3">
      <div className="flex items-center gap-2">
        <label
          className="flex h-11 min-w-0 flex-1 items-center gap-2 border px-3"
          style={{ borderRadius: "var(--radius)", borderColor: "var(--line)", background: "var(--surface)" }}
        >
          <SearchIcon className="h-5 w-5 shrink-0 text-[var(--muted)]" />
          <span className="sr-only">Buscar en la carta</span>
          <input
            ref={input}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            placeholder="Busca un platillo o bebida"
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[var(--muted)] [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Borrar búsqueda" className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center text-[var(--muted)]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          )}
        </label>
        <button type="button" onClick={close} className="h-11 shrink-0 px-2 text-[15px] font-medium">
          Cancelar
        </button>
      </div>
      {tags.length > 0 && (
        <div className="-mx-3 mt-2.5 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]" role="group" aria-label="Filtrar por">
          {tags.map((t) => {
            const on = picked.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t.id)}
                className="shrink-0 whitespace-nowrap border px-3.5 py-1.5 text-[14px] font-medium"
                style={{
                  borderRadius: "var(--radius)",
                  borderColor: on ? "var(--text)" : "var(--line)",
                  background: on ? "var(--text)" : "transparent",
                  color: on ? "var(--bg)" : "var(--text)",
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

type Img = (id: string, s: "thumb" | "full") => string;

const displayStyle = (displayClass: string): CSSProperties => ({ fontFamily: "var(--display)", fontWeight: displayClass ? 800 : 400 });
/** Las fotos no heredan el radio de píldora de algunas plantillas. */
/** Las fotos siempre llevan esquinas suaves (también en Noche, cuyos botones son rectos) y nunca son píldora. */
const PHOTO_RADIUS = "clamp(10px, var(--radius), 18px)";
const priceColor = (off: boolean) => ({ color: off ? "var(--muted)" : "var(--accent)" });
const fromPrice = (i: PublicItem) => (i.variants.length ? Math.min(...i.variants.map((v) => v.priceCents)) : i.priceCents);
const promoOf = (i: PublicItem) => (i as PromoItem).promo;
/** Precio anterior del "desde" en la cuadrícula. */
const fromWas = (i: PublicItem) => {
  const p = i as PromoItem;
  if (!p.variants.length) return p.wasCents;
  const min = p.variants.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
  return min.wasCents;
};

/** Precio con el anterior tachado cuando hay descuento. */
function Price({ cents, was }: { cents: number; was?: number }) {
  return (
    <>
      {was !== undefined && was > cents && (
        <s className="mr-1.5 text-[0.85em] font-normal text-[var(--muted)] [font-variant-numeric:normal]" aria-label={`Antes ${formatPrice(was)}`}>
          {formatPrice(was)}
        </s>
      )}
      {formatPrice(cents)}
    </>
  );
}

/** Recuadro de la promoción en la ficha: etiqueta grande, nombre, hasta cuándo y qué significa. */
function PromoNote({ item, displayClass }: { item: PublicItem; displayClass: string }) {
  const p = promoOf(item)!;
  const pi = item as PromoItem;
  const saved = pi.variants.length
    ? Math.max(0, ...pi.variants.map((v) => (v.wasCents ?? v.priceCents) - v.priceCents))
    : (pi.wasCents ?? pi.priceCents) - pi.priceCents;
  const meaning =
    p.tag === "2×1"
      ? "Pides dos y pagas uno."
      : saved > 0
        ? `Ahorras ${pi.variants.length > 1 ? "hasta " : ""}${formatPrice(saved)}${pi.variants.length ? "" : " en cada uno"}.`
        : "El descuento ya está aplicado en el precio.";
  return (
    <div
      className="mt-5 flex items-center gap-4 border p-4"
      style={{
        background: "color-mix(in srgb, var(--accent) 10%, var(--bg))",
        borderColor: "color-mix(in srgb, var(--accent) 40%, transparent)",
        borderRadius: "min(var(--radius), 18px)",
      }}
    >
      <span
        className={`shrink-0 text-[30px] leading-none ${displayClass}`}
        style={{ ...displayStyle(displayClass), color: "color-mix(in srgb, var(--accent) 80%, var(--text))" }}
      >
        {p.tag === "Precio especial" ? "Especial" : p.tag}
      </span>
      <div className="min-w-0">
        {p.title && <p className="text-[16px] font-semibold leading-snug">{p.title}</p>}
        <p className="text-[14px] leading-snug text-[var(--muted)]">{[p.until, meaning].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );
}

/** Etiqueta de promoción: teñida con el acento y con texto que pasa contraste en las tres plantillas. */
function PromoChip({ item, className = "" }: { item: PublicItem; className?: string }) {
  const p = promoOf(item);
  if (!p) return null;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[13px] font-semibold ${className}`}
      style={{
        background: "color-mix(in srgb, var(--accent) 16%, var(--bg))",
        color: "color-mix(in srgb, var(--accent) 78%, var(--text))",
        borderRadius: "var(--radius)",
      }}
    >
      {p.tag}
    </span>
  );
}

/** Cómo se elige en el grupo, en palabras del comensal. */
function pickRule(g: OptionGroup): string {
  if (g.max <= 1) return g.min > 0 ? "Elige 1" : "Elige 1 · opcional";
  if (g.min > 0) return "Elige al menos 1";
  return g.max >= g.choices.length ? "Elige las que quieras" : `Elige hasta ${g.max}`;
}

/** Un producto se abre en su ficha con un toque (o Enter/espacio con teclado). */
const tap = (onOpen: () => void) => ({
  role: "button" as const,
  tabIndex: 0,
  onClick: onOpen,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen();
    }
  },
});

/** Nombre del producto; si es recomendado de la casa, una estrella pequeña al final,
 *  pegada a la última palabra para que nunca quede sola en un renglón. */
function Name({ item }: { item: PublicItem }) {
  if (!item.featured) return <>{item.name}</>;
  const words = item.name.split(" ");
  const last = words.pop();
  return (
    <>
      {words.length > 0 && `${words.join(" ")} `}
      <span className="whitespace-nowrap">
        {last}
        <span role="img" aria-label="Recomendado de la casa" title="Recomendado de la casa">
          <FavStar className="-mt-[0.2em] ml-1.5 inline-block h-[0.8em] w-[0.8em] align-middle" />
        </span>
      </span>
    </>
  );
}

function FavStar({ className = "-mt-0.5 mr-1 inline-block h-[0.85em] w-[0.85em] align-middle" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" style={{ color: "var(--accent)" }} aria-hidden="true">
      <path d="m12 2.8 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.1 6.4 20l1.1-6.2L3 9.4l6.2-.9z" />
    </svg>
  );
}

/** Ficha del producto: foto grande, descripción, variantes y etiquetas. Dentro del teléfono de la vista previa
 *  se dibuja en el teléfono; en la página real, sobre toda la pantalla. */
function ItemDetail({ item, img, displayClass, anchor, onClose }: { item: PublicItem; img: Img; displayClass: string; anchor: React.RefObject<HTMLElement | null>; onClose: () => void }) {
  const ordering = useOrdering();
  const { backgroundColor: _bg, ...vars } = useContext(ThemeVars);
  void _bg;
  const [host, setHost] = useState<{ el: HTMLElement; inPhone: boolean } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Dentro del teléfono de la vista previa o de una hoja del panel (que bloquea lo de afuera),
    // la ficha se dibuja ahí mismo; en la página real, sobre toda la pantalla.
    const phone = anchor.current?.closest<HTMLElement>(".phone-screen") ?? null;
    const sheet = phone ? null : (anchor.current?.closest<HTMLElement>("[data-sheet]") ?? null);
    setHost({ el: phone?.parentElement ?? sheet ?? document.body, inPhone: !!(phone || sheet) });
    const inner = sheet && anchor.current ? scrollParent(anchor.current) : null;
    const scroller = phone ?? (inner instanceof HTMLElement ? inner : null) ?? document.documentElement;
    const prev = scroller.style.overflow;
    scroller.style.overflow = "hidden";
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      scroller.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [anchor, onClose]);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), [host]);

  if (!host) return null;
  const off = !item.available;
  const picking = !!ordering?.page.ordering && item.available && !ordering.page.ordering.paused;
  return createPortal(
    <div className={`${host.inPhone ? "absolute" : "fixed"} inset-0 z-[80] flex flex-col justify-end`} style={vars} role="dialog" aria-modal="true" aria-label={item.name}>
      <div className="anim-fade absolute inset-0 bg-black/55" onClick={onClose} aria-hidden />
      <div
        className="relative mx-auto max-h-[90%] w-full max-w-[480px] overflow-y-auto overscroll-contain"
        style={{ background: "var(--bg)", color: "var(--text)", borderRadius: "min(var(--radius), 22px) min(var(--radius), 22px) 0 0", animation: "sheet-up 0.34s cubic-bezier(0.22, 1, 0.36, 1)" }}
      >
        {/* Barra y botón de cerrar flotan sobre la foto (que va de orilla a orilla) y se quedan al desplazar. */}
        <div className="sticky top-0 z-10 h-0">
          <div className="absolute inset-x-0 top-0 flex h-12 items-center justify-center">
            <span className="h-1 w-10 rounded-full" style={{ background: item.imageId ? "rgba(255,255,255,.75)" : "var(--line)" }} aria-hidden />
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="absolute right-2.5 top-2 flex h-10 w-10 items-center justify-center rounded-full"
              style={item.imageId ? { background: "rgba(0,0,0,.45)", color: "#fff" } : { background: "var(--bg)", color: "var(--text)" }}
              aria-label="Cerrar"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
        {item.imageId ? (
          // Cuadrada, igual que en el ajustador del panel. La miniatura (ya en caché) se ve mientras carga la grande.
          <img
            src={img(item.imageId, "full")}
            alt={item.name}
            decoding="async"
            className="aspect-square max-h-[52dvh] w-full object-cover"
            style={{
              filter: off ? "grayscale(1)" : undefined,
              backgroundImage: `url(${img(item.imageId, "thumb")})`,
              backgroundSize: "cover",
              backgroundColor: "var(--surface)",
            }}
          />
        ) : (
          <div className="h-12" aria-hidden />
        )}
        <div className={`px-5 pb-[max(2.75rem,calc(env(safe-area-inset-bottom)+2rem))] ${item.imageId ? "pt-5" : "pt-1"}`}>
          {/* Nombre y precio arriba; lo demás en bloques con aire. */}
          <div className="flex items-start justify-between gap-3">
            <h2 className={`min-w-0 text-[30px] leading-[1.08] ${displayClass}`} style={displayStyle(displayClass)}>
              {item.name}
            </h2>
            {item.variants.length === 0 && (
              <span
                className="mt-0.5 shrink-0 whitespace-nowrap border px-3 py-1.5 text-[19px] font-semibold tabular-nums"
                style={{ ...priceColor(off), borderColor: "var(--line)", borderRadius: "min(var(--radius), 999px)" }}
              >
                <Price cents={item.priceCents} was={(item as PromoItem).wasCents} />
              </span>
            )}
          </div>
          {(item.featured || off) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {item.featured && (
                <span className="inline-flex items-center px-2.5 py-1 text-[13px] font-semibold" style={{ background: "var(--surface)", borderRadius: "var(--radius)" }}>
                  <FavStar />
                  Recomendado de la casa
                </span>
              )}
              {off && (
                <span className="border px-2.5 py-1 text-[13px] font-semibold" style={{ borderRadius: "var(--radius)", borderColor: "var(--text)" }}>
                  Agotado
                </span>
              )}
            </div>
          )}
          {item.description && <p className="mt-4 text-[16px] leading-relaxed text-[var(--muted)]">{item.description}</p>}

          {/* Con pedidos, las variantes y opciones se eligen abajo (OrderPicker): no se repiten aquí. */}
          {item.variants.length > 0 && !picking && (
            <ul className="mt-4 border-t" style={{ borderColor: "var(--line)" }}>
              {item.variants.map((v) => (
                <li key={v.name} className="flex items-baseline justify-between gap-4 border-b py-3 text-[16px]" style={{ borderColor: "var(--line)" }}>
                  <span>{v.name}</span>
                  <span className="font-semibold tabular-nums" style={priceColor(off)}>
                    <Price cents={v.priceCents} was={(v as PromoItem["variants"][number]).wasCents} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          {promoOf(item) && <PromoNote item={item} displayClass={displayClass} />}
          {!picking && item.options?.map((g, gi) => (
            <section key={gi} className="mt-6" aria-label={g.name}>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-[17px] font-semibold">{g.name}</h3>
                <span className="shrink-0 text-[14px] text-[var(--muted)]">{pickRule(g)}</span>
              </div>
              <ul className="mt-1 border-t" style={{ borderColor: "var(--line)" }}>
                {g.choices.map((c, ci) => (
                  <li key={ci} className="flex items-baseline justify-between gap-4 border-b py-2.5 text-[16px]" style={{ borderColor: "var(--line)" }}>
                    <span>{c.name}</span>
                    {c.priceCents > 0 && (
                      <span className="shrink-0 tabular-nums" style={priceColor(off)}>
                        + {formatPrice(c.priceCents)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Badges item={item} showOff={false} />
          <OrderPicker item={item} onAdded={onClose} />
        </div>
      </div>
    </div>,
    host.el,
  );
}

/**
 * Promociones vigentes: tarjetas grandes que se deslizan de lado, teñidas con el acento de la plantilla.
 * Con foto, la etiqueta va sobre la foto; sin foto, la etiqueta es la protagonista.
 */
function PromoStrip({ cat, displayClass, img, onOpen }: { cat: PublicCategory; displayClass: string; img: Img; onOpen: (i: PublicItem) => void }) {
  const single = cat.items.length === 1;
  // Cada promoción vigente cuenta una vista por visita cuando se abre la carta.
  const track = useContext(TrackCtx);
  const ids = [...new Set(cat.items.map((i) => promoOf(i)?.id).filter(Boolean))].join(",");
  useEffect(() => {
    for (const id of ids.split(",").filter(Boolean)) track?.promo(id, "v");
  }, [ids, track]);
  // Si alguna tiene foto, las que no tienen llevan un bloque del mismo alto con la etiqueta en grande;
  // si ninguna tiene, todas son tarjetas compactas de texto.
  const photoOf = (i: PublicItem) => i.imageId ?? promoOf(i)?.imageId ?? null;
  const anyPhoto = cat.items.some((i) => photoOf(i));
  return (
    <section id={`cat-${cat.id}`} className="pt-6" aria-label="Promociones">
      <h2 className={`px-2 text-[22px] ${displayClass}`} style={displayStyle(displayClass)}>
        {cat.name}
      </h2>
      <div className="-mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
        {cat.items.map((item, n) => {
          const p = promoOf(item)!;
          const pi = item as PromoItem;
          const was = item.variants.length ? fromWas(item) : pi.wasCents;
          const badge = (
            <span
              className={`inline-flex items-center px-2.5 py-1 text-[17px] leading-none ${displayClass}`}
              style={{ ...displayStyle(displayClass), background: "var(--accent)", color: "var(--bg)", borderRadius: "min(var(--radius), 10px)" }}
            >
              {p.tag}
            </span>
          );
          return (
            <div
              key={item.id}
              {...tap(() => onOpen(item))}
              className={`anim-rise flex shrink-0 cursor-pointer snap-start flex-col overflow-hidden border ${single ? "w-full" : "w-[78%] max-w-[300px]"}`}
              style={{
                background: "color-mix(in srgb, var(--accent) 10%, var(--surface))",
                borderColor: "color-mix(in srgb, var(--accent) 40%, transparent)",
                borderRadius: PHOTO_RADIUS,
                "--i": Math.min(n, 6),
              } as CSSProperties}
            >
              {photoOf(item) ? (
                <div className="relative">
                  <img src={img(photoOf(item)!, item.imageId ? "thumb" : "full")} alt={item.name} loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover" style={{ background: "var(--surface)" }} />
                  <span className="absolute left-2.5 top-2.5 shadow-sm">{badge}</span>
                </div>
              ) : anyPhoto ? (
                <div
                  className="flex aspect-[16/10] w-full items-center justify-center"
                  style={{
                    background:
                      "repeating-linear-gradient(135deg, color-mix(in srgb, var(--accent) 16%, var(--surface)) 0 14px, color-mix(in srgb, var(--accent) 22%, var(--surface)) 14px 28px)",
                    color: "color-mix(in srgb, var(--accent) 82%, var(--text))",
                  }}
                >
                  <span className={`text-[44px] leading-none ${displayClass}`} style={displayStyle(displayClass)}>
                    {p.tag === "Precio especial" ? formatPrice(fromPrice(item)) : p.tag}
                  </span>
                </div>
              ) : (
                // Sin fotos en ninguna: la etiqueta grande es la protagonista (el precio especial ya va abajo).
                <div className="px-3.5 pt-3.5">
                  {p.tag === "Precio especial" ? (
                    badge
                  ) : (
                    <span className={`block text-[38px] leading-none ${displayClass}`} style={{ ...displayStyle(displayClass), color: "color-mix(in srgb, var(--accent) 80%, var(--text))" }}>
                      {p.tag}
                    </span>
                  )}
                </div>
              )}
              <div className="flex flex-1 flex-col p-3.5">
                {(p.title || p.until) && (
                  <p className="mb-1 text-[13px] font-semibold" style={{ color: "color-mix(in srgb, var(--accent) 78%, var(--text))" }}>
                    {[p.title, p.until].filter(Boolean).join(" · ")}
                  </p>
                )}
                <h3 className="line-clamp-2 text-[17px] font-semibold leading-snug">{item.name}</h3>
                <p className="mt-auto pt-2 text-[18px] font-semibold tabular-nums" style={{ color: "color-mix(in srgb, var(--accent) 78%, var(--text))" }}>
                  {item.variants.length > 0 && <span className="text-[14px] font-normal text-[var(--muted)]">desde </span>}
                  <Price cents={fromPrice(item)} was={was} />
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Un estilo desconocido o retirado se muestra como Lista. */
function CategoryBlock({ cat, style, displayClass, img, onOpen }: { cat: PublicCategory; style: MenuStyle; displayClass: string; img: Img; onOpen: (i: PublicItem) => void }) {
  if (style === "clasica") {
    return (
      <section id={`cat-${cat.id}`} className="pt-9">
        <h2 className={`flex items-center gap-4 px-2 text-center text-[22px] ${displayClass}`} style={displayStyle(displayClass)}>
          <span className="h-px flex-1" style={{ background: "var(--line)" }} />
          {cat.name}
          <span className="h-px flex-1" style={{ background: "var(--line)" }} />
        </h2>
        <div className="mt-5 space-y-5 px-2">
          {cat.items.map((i, n) => (
            <ClassicItem key={i.id} item={i} index={n} onOpen={() => onOpen(i)} />
          ))}
        </div>
      </section>
    );
  }
  if (style === "tarjetas") {
    const noPhotos = !cat.items.some((x) => x.imageId);
    return (
      <section id={`cat-${cat.id}`} className="pt-7">
        <h2 className={`px-1 text-[22px] ${displayClass}`} style={displayStyle(displayClass)}>
          {cat.name}
        </h2>
        <div className="mt-3 space-y-4">
          {cat.items.map((i, n) => (
            <CardItem key={i.id} item={i} index={n} img={img} noPhotos={noPhotos} displayClass={displayClass} onOpen={() => onOpen(i)} />
          ))}
        </div>
      </section>
    );
  }
  if (style === "cuadricula") {
    return (
      <section id={`cat-${cat.id}`} className="pt-7">
        <h2 className={`px-1 text-[22px] ${displayClass}`} style={displayStyle(displayClass)}>
          {cat.name}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5">
          {cat.items.map((i, n) => (
            <GridItem key={i.id} item={i} index={n} img={img} displayClass={displayClass} textOnly={!cat.items.some((x) => x.imageId)} onOpen={() => onOpen(i)} />
          ))}
        </div>
      </section>
    );
  }
  return (
    <section id={`cat-${cat.id}`} className="pt-6">
      <h2 className={`px-2 text-[22px] ${displayClass}`} style={displayStyle(displayClass)}>
        {cat.name}
      </h2>
      <div className="mt-2">
        {cat.items.map((i, n) => (
          <ItemRow key={i.id} item={i} img={img} index={n} onOpen={() => onOpen(i)} />
        ))}
      </div>
    </section>
  );
}

function Badges({ item, showOff = true }: { item: PublicItem; showOff?: boolean }) {
  const off = !item.available && showOff;
  if (!item.tags.length && !off) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {off && (
        <span className="border px-2 py-0.5 text-[13px] font-semibold" style={{ borderRadius: "var(--radius)", borderColor: "var(--text)" }}>
          Agotado
        </span>
      )}
      {item.tags.map((t) => (
        <span key={t} className="px-2 py-0.5 text-[13px]" style={{ background: "var(--surface)", borderRadius: "var(--radius)" }}>
          {TAG_LABEL[t] ?? t}
        </span>
      ))}
    </div>
  );
}

/** Carta impresa: nombre, línea punteada y precio; las variantes van en su propio renglón. */
function ClassicItem({ item, index, onOpen }: { item: PublicItem; index: number; onOpen: () => void }) {
  const off = !item.available;
  const leader = <span className="mb-[0.45em] min-w-6 flex-1 border-b-2 border-dotted" style={{ borderColor: "var(--line)" }} aria-hidden />;
  return (
    <div {...tap(onOpen)} className="anim-rise cursor-pointer" style={{ "--i": Math.min(index, 8) } as CSSProperties}>
      {/* items-end: si el nombre ocupa dos renglones, los puntos y el precio van con el último */}
      <div className="flex items-end gap-2">
        <h3 className={`text-[17px] font-semibold leading-snug ${off ? "line-through decoration-1" : ""}`}>
          <Name item={item} />
        </h3>
        {item.variants.length === 0 ? (
          <>
            {leader}
            <span className="shrink-0 text-[17px] font-semibold tabular-nums" style={priceColor(off)}>
              <Price cents={item.priceCents} was={(item as PromoItem).wasCents} />
            </span>
          </>
        ) : (
          off && <span className="text-[13px] font-semibold uppercase tracking-wide">Agotado</span>
        )}
      </div>
      {item.variants.length === 0 && off && <p className="text-[13px] font-semibold uppercase tracking-wide">Agotado</p>}
      {promoOf(item) && <PromoChip item={item} className="mt-1" />}
      {item.description && <p className="mt-0.5 text-[15px] italic leading-relaxed text-[var(--muted)]">{item.description}</p>}
      {item.variants.length > 0 && (
        <ul className="mt-1.5 space-y-1 pl-3">
          {item.variants.map((v) => (
            <li key={v.name} className="flex items-baseline gap-2 text-[15px]">
              <span className="text-[var(--muted)]">{v.name}</span>
              {leader}
              <span className="shrink-0 font-semibold tabular-nums" style={priceColor(off)}>
                <Price cents={v.priceCents} was={(v as PromoItem["variants"][number]).wasCents} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {item.tags.length > 0 && <p className="mt-1 text-[13px] text-[var(--muted)]">{item.tags.map((t) => TAG_LABEL[t] ?? t).join(" · ")}</p>}
    </div>
  );
}

/** Foto del producto; si no tiene, un mosaico neutro con cubiertos para que la composición no tenga huecos. */
function PhotoOrInitial({ item, img, size, className, flat }: { item: PublicItem; img: Img; size: "thumb" | "full"; className: string; displayClass?: string; flat?: boolean }) {
  const off = !item.available;
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ borderRadius: flat ? 0 : PHOTO_RADIUS, background: "var(--surface)" }}>
      {item.imageId ? (
        <img
          src={img(item.imageId, size)}
          alt={item.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          style={{ filter: off ? "grayscale(1)" : undefined }}
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center"
          style={{ backgroundImage: "radial-gradient(var(--line) 1.2px, transparent 1.2px)", backgroundSize: "12px 12px", color: "var(--muted)" }}
          aria-hidden
        >
          <svg viewBox="0 0 24 24" className="h-9 w-9 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17 21V3c-2 1.5-3 4-3 7v3h3" />
          </svg>
        </span>
      )}
      {off && (
        <span className="absolute left-2 top-2 px-2 py-0.5 text-[12px] font-semibold" style={{ background: "var(--bg)", color: "var(--text)", borderRadius: "var(--radius)" }}>
          Agotado
        </span>
      )}
    </div>
  );
}

/**
 * Estilo Tarjetas: una tarjeta a todo lo ancho por producto, con la foto grande arriba (como una
 * publicación), nombre y precio en la misma línea y la promoción en una cinta sobre la foto.
 */
function CardItem({ item, index, img, noPhotos, displayClass, onOpen }: { item: PublicItem; index: number; img: Img; noPhotos: boolean; displayClass: string; onOpen: () => void }) {
  const off = !item.available;
  const p = promoOf(item);
  // Sin foto, la tarjeta es compacta: un hueco con cubiertos de este tamaño se vería vacío.
  const showPhoto = !!item.imageId;
  void noPhotos;
  return (
    <div
      {...tap(onOpen)}
      className="anim-rise cursor-pointer overflow-hidden border"
      style={{
        background: "var(--surface)",
        borderColor: "var(--line)",
        borderRadius: "clamp(12px, var(--radius), 22px)",
        boxShadow: "0 1px 2px rgba(0,0,0,.05), 0 14px 30px -18px rgba(0,0,0,.45)",
        "--i": Math.min(index, 8),
      } as CSSProperties}
    >
      {showPhoto && (
        <div className="relative">
          {item.imageId ? (
            <img
              src={img(item.imageId, "full")}
              alt={item.name}
              loading="lazy"
              decoding="async"
              className="aspect-[16/10] w-full object-cover"
              style={{ filter: off ? "grayscale(1)" : undefined, backgroundImage: `url(${img(item.imageId, "thumb")})`, backgroundSize: "cover", backgroundColor: "var(--surface)" }}
            />
          ) : (
            <PhotoOrInitial item={item} img={img} size="thumb" className="aspect-[16/10] w-full" flat />
          )}
          {p && !off && (
            <span
              className={`absolute left-3 top-3 px-2.5 py-1 text-[15px] leading-none shadow-sm ${displayClass}`}
              style={{ ...displayStyle(displayClass), background: "var(--accent)", color: "var(--bg)", borderRadius: "min(var(--radius), 10px)" }}
            >
              {p.tag}
            </span>
          )}
          {off && (
            <span className="absolute left-3 top-3 px-2 py-0.5 text-[12px] font-semibold" style={{ background: "var(--bg)", color: "var(--text)", borderRadius: "var(--radius)" }}>
              Agotado
            </span>
          )}
        </div>
      )}
      <div className="p-4">
        {p && !showPhoto && <PromoChip item={item} className="mb-2" />}
        <div className="flex items-start justify-between gap-3">
          <h3 className={`min-w-0 text-[19px] leading-snug ${displayClass}`} style={displayStyle(displayClass)}>
            <Name item={item} />
          </h3>
          {item.variants.length === 0 && (
            <span className="shrink-0 text-[18px] font-semibold tabular-nums" style={priceColor(off)}>
              <Price cents={item.priceCents} was={(item as PromoItem).wasCents} />
            </span>
          )}
        </div>
        {p?.title && (
          <p className="mt-0.5 text-[13px] font-semibold" style={{ color: "color-mix(in srgb, var(--accent) 78%, var(--text))" }}>
            {[p.title, p.until].filter(Boolean).join(" · ")}
          </p>
        )}
        {item.description && <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-[var(--muted)]">{item.description}</p>}
        {item.variants.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
            {item.variants.map((v) => (
              <span key={v.name}>
                <span className="text-[var(--muted)]">{v.name}</span>{" "}
                <span className="font-semibold tabular-nums" style={priceColor(off)}>
                  <Price cents={v.priceCents} was={(v as PromoItem["variants"][number]).wasCents} />
                </span>
              </span>
            ))}
          </div>
        )}
        {off && !showPhoto && <p className="mt-2 text-[13px] font-semibold uppercase tracking-wide">Agotado</p>}
      </div>
    </div>
  );
}

function GridItem({ item, index, img, displayClass, textOnly, onOpen }: { item: PublicItem; index: number; img: Img; displayClass: string; textOnly: boolean; onOpen: () => void }) {
  const off = !item.available;
  // Si ningún producto de la categoría tiene foto, la cuadrícula se arma con tarjetas de texto.
  if (textOnly) {
    return (
      <div
        {...tap(onOpen)}
        className="anim-rise relative flex min-h-[132px] min-w-0 cursor-pointer flex-col p-3"
        style={{ background: "var(--surface)", borderRadius: PHOTO_RADIUS, "--i": Math.min(index, 8) } as CSSProperties}
      >
        <h3 className={`line-clamp-3 text-[17px] leading-snug ${displayClass}`} style={displayStyle(displayClass)}>
          <Name item={item} />
        </h3>
        {item.description && <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-[var(--muted)]">{item.description}</p>}
        {promoOf(item) && <PromoChip item={item} className="mt-2 self-start" />}
        <p className="mt-auto pt-2 text-[15px] font-semibold tabular-nums" style={priceColor(off)}>
          {off ? <span className="text-[13px] font-semibold uppercase tracking-wide">Agotado</span> : (
            <span>
              {item.variants.length > 0 && <span className="font-normal text-[var(--muted)]">desde </span>}
              <Price cents={fromPrice(item)} was={fromWas(item)} />
            </span>
          )}
        </p>
      </div>
    );
  }
  return (
    <div {...tap(onOpen)} className="anim-rise flex min-w-0 cursor-pointer flex-col" style={{ "--i": Math.min(index, 8) } as CSSProperties}>
      <div className="relative">
        <PhotoOrInitial item={item} img={img} size="thumb" className="aspect-square w-full" displayClass={displayClass} />
        {promoOf(item) && <PromoChip item={item} className="absolute right-2 top-2 shadow-sm" />}
      </div>
      <h3 className="mt-2 line-clamp-3 text-[15px] font-semibold leading-snug">
        <Name item={item} />
      </h3>
      {item.description && <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug text-[var(--muted)]">{item.description}</p>}
      {/* El precio va al pie: en cada fila de la cuadrícula los precios quedan a la misma altura. */}
      <p className="mt-auto pt-1 text-[15px] font-semibold tabular-nums" style={priceColor(off)}>
        {off ? (
          <span className="text-[13px] font-semibold uppercase tracking-wide">Agotado</span>
        ) : (
          <>
            {item.variants.length > 0 && <span className="font-normal text-[var(--muted)]">desde </span>}
            <Price cents={fromPrice(item)} was={fromWas(item)} />
          </>
        )}
      </p>
    </div>
  );
}

function ItemRow({ item, img, index, onOpen }: { item: PublicItem; img: Img; index: number; onOpen: () => void }) {
  const off = !item.available;
  return (
    <div {...tap(onOpen)} className="anim-rise flex cursor-pointer gap-4 border-b px-2 py-4" style={{ borderColor: "var(--line)", "--i": Math.min(index, 8) } as CSSProperties}>
      <div className="min-w-0 flex-1">
        <div className="flex items-end justify-between gap-3">
          <h3 className="text-[17px] font-semibold leading-snug">
            <Name item={item} />
          </h3>
          {item.variants.length === 0 && (
            <span className="shrink-0 text-[17px] font-semibold tabular-nums" style={{ color: off ? "var(--muted)" : "var(--accent)" }}>
              <Price cents={item.priceCents} was={(item as PromoItem).wasCents} />
            </span>
          )}
        </div>
        {item.description && <p className="mt-1 text-[15px] leading-relaxed text-[var(--muted)]">{item.description}</p>}
        {item.variants.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
            {item.variants.map((v) => (
              <li key={v.name}>
                <span className="text-[var(--muted)]">{v.name}</span>{" "}
                <span className="font-semibold tabular-nums" style={{ color: off ? "var(--muted)" : "var(--accent)" }}>
                  <Price cents={v.priceCents} was={(v as PromoItem["variants"][number]).wasCents} />
                </span>
              </li>
            ))}
          </ul>
        )}
        {(item.tags.length > 0 || off || promoOf(item)) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <PromoChip item={item} />
            {off && (
              <span className="border px-2 py-0.5 text-[13px] font-semibold" style={{ borderRadius: "var(--radius)", borderColor: "var(--text)" }}>
                Agotado
              </span>
            )}
            {item.tags.map((t) => (
              <span key={t} className="px-2 py-0.5 text-[13px]" style={{ background: "var(--surface)", borderRadius: "var(--radius)" }}>
                {TAG_LABEL[t] ?? t}
              </span>
            ))}
          </div>
        )}
      </div>
      {item.imageId && (
        <img
          src={img(item.imageId, "thumb")}
          alt={item.name}
          loading="lazy"
          decoding="async"
          width={88}
          height={88}
          className="h-[88px] w-[88px] shrink-0 object-cover"
          style={{ borderRadius: "clamp(10px, calc(var(--radius) / 2), 16px)", filter: off ? "grayscale(1)" : undefined, background: "var(--surface)" }}
        />
      )}
    </div>
  );
}

function SocialSection({ page, displayClass, back, tracker }: { page: PublicPage; displayClass: string; back: () => void; tracker: Tracker }) {
  const external = useContext(External);
  const entries = Object.entries(page.social) as [SocialKey, string][];
  return (
    <>
      <SectionBar title="Redes sociales" back={back} displayClass={displayClass} />
      <Main className="flex flex-col gap-3 px-6 pb-10 pt-4">
        {entries.map(([k, v], n) => (
          <a
            key={k}
            style={{ borderColor: "var(--line)", borderRadius: "var(--radius)", background: "var(--surface)", "--i": n } as CSSProperties}
            href={socialHref(k, v)}
            target="_blank"
            rel="noopener"
            onClick={(e) => {
              if (external) {
                e.preventDefault();
                return external(k);
              }
              tracker.social(k);
            }}
            className="anim-rise flex min-h-14 items-center gap-3 border-[1.5px] px-5 text-[17px] font-medium"
          >
            <SocialIcon k={k} className="h-6 w-6 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{SOCIAL_LABELS[k]}</span>
            <span className="min-w-0 max-w-[45%] truncate text-[15px] text-[var(--muted)]">{k === "whatsapp" ? "Enviar mensaje" : v.replace(/^https?:\/\/(www\.)?/, "")}</span>
          </a>
        ))}
      </Main>
    </>
  );
}

function WifiSection({ page, displayClass, back }: { page: PublicPage; displayClass: string; back: () => void }) {
  const [copied, setCopied] = useState(false);
  if (!page.wifi) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(page.wifi!.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* el usuario puede copiar a mano */
    }
  };
  return (
    <>
      <SectionBar title="Wi-Fi" back={back} displayClass={displayClass} />
      <Main className="px-6 pb-10 pt-4">
        <dl className="border-[1.5px] p-5" style={{ borderColor: "var(--line)", borderRadius: "var(--radius)", background: "var(--surface)" }}>
          <dt className="text-[15px] text-[var(--muted)]">Red</dt>
          <dd className="mt-1 break-all text-[20px] font-semibold">{page.wifi.ssid}</dd>
          {page.wifi.password && (
            <>
              <dt className="mt-5 text-[15px] text-[var(--muted)]">Contraseña</dt>
              <dd className="mt-1 break-all font-mono text-[20px] font-semibold">{page.wifi.password}</dd>
            </>
          )}
        </dl>
        {page.wifi.password && (
          <button
            type="button"
            onClick={copy}
            className="mt-4 flex min-h-14 w-full items-center justify-center border-[1.5px] text-[17px] font-medium"
            style={{ background: "var(--btn-bg)", color: "var(--btn-text)", borderColor: "var(--btn-border)", borderRadius: "var(--radius)" }}
          >
            <span key={String(copied)} className={copied ? "anim-pop" : ""}>{copied ? "Contraseña copiada" : "Copiar contraseña"}</span>
          </button>
        )}
        <p aria-live="polite" className="sr-only">
          {copied ? "Contraseña copiada" : ""}
        </p>
      </Main>
    </>
  );
}

/* ---------- Estadísticas (sin datos personales) ---------- */

interface Tracker {
  click: (k: ButtonKey) => void;
  social: (k: SocialKey) => void;
  /** Avisos y promociones: "v" se vio (una vez por visita), "t" se tocó. */
  ann: (id: string, kind: "v" | "t") => void;
  promo: (id: string, kind: "v" | "t") => void;
}

/** El contador llega a la carta y a los avisos sin pasarlo de mano en mano. */
const TrackCtx = createContext<Tracker | null>(null);
/** Página real o vista previa: en la real, el título de cada sección es el h1 de la página. */
const LiveCtx = createContext(false);

/** En la página real es el <main>; dentro de una vista previa (que ya vive en otro main) es un div. */
const Main = (({ ref, ...p }: React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement> }) =>
  useContext(LiveCtx) ? <main ref={ref} {...p} /> : <div ref={ref as React.Ref<HTMLDivElement>} {...p} />) as (p: React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement | null> }) => React.ReactElement;

function useTracker(slug: string, enabled: boolean): Tracker {
  type Counts = Record<string, { v?: number; t?: number }>;
  const state = useRef({ visit: false, person: false, clicks: {} as Record<string, number>, social: {} as Record<string, number>, ann: {} as Counts, promo: {} as Counts });
  // Lo ya visto en esta visita no se vuelve a contar como vista.
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;
    // La tarjeta ya contó la visita y redirige con #t; un enlace directo la cuenta aquí.
    if (location.hash === "#t") {
      history.replaceState(null, "", location.pathname);
    } else {
      state.current.visit = true;
    }
    // Personas (aprox.): una marca anónima en este celular, "ya contado hoy en este negocio".
    // No sale del celular nada más que un sí/no; sin cookies ni identificadores.
    try {
      const key = `nir:p:${slug}`;
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
      if (localStorage.getItem(key) !== today) {
        localStorage.setItem(key, today);
        state.current.person = true;
      }
    } catch {
      /* sin almacenamiento (modo privado estricto): no se cuenta como persona */
    }
    const flush = () => {
      const s = state.current;
      if (!s.visit && !s.person && !Object.keys(s.clicks).length && !Object.keys(s.social).length && !Object.keys(s.ann).length && !Object.keys(s.promo).length) return;
      const body = JSON.stringify({ slug, visit: s.visit, person: s.person, clicks: s.clicks, social: s.social, ann: s.ann, promo: s.promo });
      // Se envía lo acumulado y se reinicia, para no contar dos veces si el comensal regresa.
      state.current = { visit: false, person: false, clicks: {}, social: {}, ann: {}, promo: {} };
      if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
        fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
      }
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [slug, enabled]);

  const mark = (key: string) => {
    if (seen.current.has(key)) return false;
    seen.current.add(key);
    return true;
  };
  return useMemo(
    () => ({
      click: (k) => {
        if (!enabled) return;
        state.current.clicks[k] = (state.current.clicks[k] ?? 0) + 1;
      },
      social: (k) => {
        if (!enabled) return;
        state.current.social[k] = (state.current.social[k] ?? 0) + 1;
      },
      ann: (id, kind) => {
        if (!enabled) return;
        if (kind === "v" && !mark(`a:${id}`)) return;
        const c = (state.current.ann[id] ??= {});
        c[kind] = (c[kind] ?? 0) + 1;
      },
      promo: (id, kind) => {
        if (!enabled) return;
        if (kind === "v" && !mark(`p:${id}`)) return;
        const c = (state.current.promo[id] ??= {});
        c[kind] = (c[kind] ?? 0) + 1;
      },
    }),
    [enabled],
  );
}

/** El contenedor que se desplaza: la ventana en la página real, el marco del teléfono en las vistas previas. */
function scrollParent(el: HTMLElement): HTMLElement | Window {
  let p = el.parentElement;
  while (p) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
    p = p.parentElement;
  }
  return window;
}

function isDark(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum < 128;
}
