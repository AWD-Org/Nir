import QRCode from "qrcode";
import { PrintBar } from "@/components/admin/print-bar";
import { isPublic, TAGS } from "@/lib/domain/constants";
import { publicUrl } from "@/lib/domain/links";
import { formatPrice } from "@/lib/domain/money";
import { buildPublicPage } from "@/lib/domain/publish";
import { hasSchedule, weekSummary } from "@/lib/domain/schedule";
import type { MenuDraft, OptionGroup, PublicItem, Tenant } from "@/lib/domain/types";
import { TEMPLATES } from "@/lib/themes";

const TAG_LABEL = Object.fromEntries(TAGS.map((t) => [t.id, t.label]));

/**
 * La carta en papel tamaño carta, con la tipografía de la plantilla. El navegador la imprime o la
 * guarda como PDF (sin servicios externos). Fondo blanco siempre: ahorra tinta y se lee en cualquier impresora.
 */
export async function PrintMenu({ tenant, draft }: { tenant: Tenant; draft: MenuDraft }) {
  // La carta impresa se arma aunque el botón "Carta" esté apagado en la página.
  const page = buildPublicPage({ ...tenant, buttons: tenant.buttons.map((b) => (b.key === "menu" ? { ...b, enabled: true } : b)) }, draft);
  const tpl = TEMPLATES[tenant.theme.templateId] ?? TEMPLATES.claro;
  const url = publicUrl(tenant.slug);
  const qr = isPublic(tenant.status) ? await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) : null;
  const hours = hasSchedule(tenant.profile.schedule) ? weekSummary(tenant.profile.schedule) : tenant.profile.hours;
  const display = { fontFamily: tpl.displayFont, fontWeight: tpl.uppercaseDisplay ? 800 : 400, textTransform: tpl.uppercaseDisplay ? "uppercase" : undefined } as const;
  const categories = page.menu.categories;

  return (
    <div className="print-root min-h-dvh bg-[#E9E7E2] text-[#16181C]" style={{ fontFamily: tpl.bodyFont }}>
      <style>{`
        @page { size: letter; margin: 14mm 14mm 16mm; }
        @media print {
          html, body, .print-root { background: #fff !important; }
          .no-print { display: none !important; }
          .sheet { box-shadow: none !important; margin: 0 !important; padding: 0 !important; width: auto !important; min-height: 0 !important; }
        }
        .menu-cols { column-gap: 12mm; }
        @media (min-width: 720px), print { .menu-cols { column-count: 2; } }
        .keep { break-inside: avoid; page-break-inside: avoid; }
      `}</style>
      <PrintBar empty={categories.length === 0} />

      <article className="sheet mx-auto my-6 w-full max-w-[216mm] bg-white px-6 py-8 shadow-[0_1px_3px_rgba(0,0,0,.12)] sm:px-[14mm] sm:py-[14mm]" style={{ minHeight: "279mm" }}>
        <header className="keep flex items-start gap-5 border-b-2 border-[#16181C] pb-5">
          {page.logoImageId && (
            <img
              src={`/img/${page.logoImageId}/thumb`}
              alt=""
              className="h-20 shrink-0 object-contain"
              style={{ width: `${Math.round(80 * Math.min(3, Math.max(0.75, page.logoAspect ?? 1)))}px`, borderRadius: (page.logoAspect ?? 1) < 1.15 ? "999px" : "10px" }}
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-[34px] leading-[1.05]" style={display}>
              {page.name}
            </h1>
            <div className="mt-2 space-y-0.5 text-[12.5px] leading-snug text-[#4A4E55]">
              {hours && <p>{hours}</p>}
              {(tenant.profile.address || tenant.profile.phone) && <p>{[tenant.profile.address, tenant.profile.phone].filter(Boolean).join(" · ")}</p>}
            </div>
          </div>
          {qr && (
            <div className="hidden shrink-0 text-center sm:block print:block">
              <div className="h-[22mm] w-[22mm] [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="mt-1 text-[9px] text-[#4A4E55]">Carta digital</p>
            </div>
          )}
        </header>

        {categories.length === 0 ? (
          <p className="no-print py-16 text-center text-[15px] text-[#4A4E55]">Tu carta todavía no tiene productos en categorías visibles.</p>
        ) : (
          <div className="menu-cols mt-6">
            {categories.map((c) => (
              <section key={c.id} className="mb-6">
                <h2 className="keep mb-2 border-b border-[#C9CCD1] pb-1 text-[20px] leading-tight" style={display}>
                  {c.name}
                </h2>
                <ul>
                  {c.items.map((i) => (
                    <PrintItem key={i.id} item={i} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <footer className="keep mt-4 border-t border-[#C9CCD1] pt-3 text-[10.5px] text-[#4A4E55]">
          {qr ? <p>Esta carta también está en {url.replace(/^https?:\/\//, "")}</p> : null}
          <p>Precios en pesos mexicanos (MXN).</p>
        </footer>
      </article>
    </div>
  );
}

function PrintItem({ item }: { item: PublicItem }) {
  const tags = item.tags.map((t) => TAG_LABEL[t]).filter(Boolean);
  return (
    <li className="keep py-1.5">
      <div className="flex items-baseline gap-2 text-[14px] font-semibold leading-snug">
        <span>
          {item.name}
          {item.featured && <span aria-label="Recomendado de la casa"> ★</span>}
        </span>
        {item.variants.length === 0 && (
          <>
            <span aria-hidden className="min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-[#9AA0A8]" />
            <span className="tabular-nums">{formatPrice(item.priceCents)}</span>
          </>
        )}
      </div>
      {item.description && <p className="text-[12px] leading-snug text-[#4A4E55]">{item.description}</p>}
      {item.variants.length > 0 && (
        <p className="text-[12.5px] leading-snug">
          {item.variants.map((v, k) => (
            <span key={k}>
              {k > 0 && <span className="text-[#9AA0A8]"> · </span>}
              {v.name} <span className="whitespace-nowrap font-semibold">{formatPrice(v.priceCents)}</span>
            </span>
          ))}
        </p>
      )}
      {item.options?.map((g, k) => <OptionLine key={k} g={g} />)}
      {tags.length > 0 && <p className="text-[11px] italic text-[#4A4E55]">{tags.join(", ")}</p>}
    </li>
  );
}

function OptionLine({ g }: { g: OptionGroup }) {
  return (
    <p className="text-[12px] leading-snug text-[#4A4E55]">
      <span className="font-medium text-[#16181C]">{g.name}:</span>{" "}
      {g.choices.map((c, k) => (
        <span key={k}>
          {k > 0 && ", "}
          {c.name}
          {c.priceCents > 0 && <span className="whitespace-nowrap"> +{formatPrice(c.priceCents)}</span>}
        </span>
      ))}
    </p>
  );
}
