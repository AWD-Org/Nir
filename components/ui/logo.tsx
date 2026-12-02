import Link from "next/link";

/**
 * Marca de Nir (docs/sistema-de-diseno). El logotipo "nir" en minúsculas con el punto de la i en jitomate:
 * el punto es el toque. El isotipo "la ficha" es la tarjeta con la mordida y el punto. Nunca juntos.
 */
export function Wordmark({
  className = "h-6 w-auto",
  dot = "var(--color-jitomate)",
  title = "Nir",
  registered = true,
}: {
  className?: string;
  dot?: string;
  title?: string;
  /** Marca registrada: ® pequeño arriba a la derecha de la r. */
  registered?: boolean;
}) {
  return (
    <svg viewBox={`0 0 ${registered ? 1700 : 1540} 816`} className={className} role="img" aria-label={registered ? `${title}®` : title}>
      <g transform="translate(0 816) scale(1 -1)" fill="currentColor">
        <path transform="translate(0 0)" d="M65.02197265625 0V527.54345703125H214.607421875L227.32470703125 439.71728515625H236.32470703125Q264.23779296875 476.54345703125 300.966064453125 498.271728515625Q337.6943359375 520 379.1943359375 529.771728515625Q420.6943359375 539.54345703125 461.8681640625 539.54345703125Q538.58544921875 539.54345703125 589.7158203125 515.184814453125Q640.84619140625 490.826171875 666.661376953125 441.65234375Q692.4765625 392.478515625 692.4765625 318.3916015625V0H507.7392578125V292.76123046875Q507.7392578125 319.6962890625 500.141357421875 340.47900390625Q492.54345703125 361.26171875 478.032470703125 374.71826171875Q463.521484375 388.1748046875 442.2822265625 394.989990234375Q421.04296875 401.80517578125 393.216796875 401.80517578125Q353.564453125 401.80517578125 321.04248046875 385.707275390625Q288.5205078125 369.609375 269.139892578125 341.141845703125Q249.75927734375 312.67431640625 249.75927734375 275.10888671875V0Z" />
        <path transform="translate(735 0)" d="M65.02197265625 0V527.54345703125H249.75927734375V0Z" />
        <path transform="translate(1030 0)" d="M65.02197265625 0V527.54345703125H214.607421875L227.32470703125 438.34765625H235.8681640625Q251.2158203125 470.15185546875 275.4765625 493.06494140625Q299.7373046875 515.97802734375 330.965576171875 528.032470703125Q362.19384765625 540.0869140625 397.302734375 540.0869140625Q417.4765625 540.0869140625 435.52001953125 537.315185546875Q453.5634765625 534.54345703125 469.7373046875 528.45654296875V383.0009765625H382.259765625Q347.15087890625 383.0009765625 322.096435546875 371.6748046875Q297.0419921875 360.3486328125 281.12890625 340.881103515625Q265.2158203125 321.41357421875 257.487548828125 296.630859375Q249.75927734375 271.84814453125 249.75927734375 243.93505859375V0Z" />
      </g>
      <circle data-toque cx="892" cy="108" r="98" fill={dot} />
      {registered && (
        <g aria-hidden>
          <circle cx="1612" cy="330" r="62" fill="none" stroke="currentColor" strokeWidth="13" />
          <text x="1612" y="362" textAnchor="middle" fontSize="92" fontWeight="700" style={{ fontFamily: "var(--font-archivo), system-ui, sans-serif" }} fill="currentColor">R</text>
        </g>
      )}
    </svg>
  );
}

/** Isotipo: la ficha. `cut` es el color del fondo donde va (para la mordida). */
export function NirMark({ className = "h-7 w-7", card = "var(--color-brand)", cut = "var(--color-surface)" }: { className?: string; card?: string; cut?: string }) {
  return (
    <svg viewBox="0 0 640 640" className={className} aria-hidden>
      <rect x="40" y="120" width="560" height="420" rx="64" fill={card} />
      <circle cx="508" cy="150" r="150" fill={cut} />
      <circle cx="508" cy="150" r="82" fill="var(--color-jitomate)" />
    </svg>
  );
}

export function Logo({ href = "/", sub, className = "h-7 w-auto" }: { href?: string; sub?: string; className?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2 text-ink" aria-label="Nir, inicio">
      <Wordmark className={`${className} transition-transform duration-300 group-hover:-rotate-2`} />
      {sub && <span className="ml-1 rounded-md bg-ink px-1.5 py-0.5 text-[12px] font-semibold text-white">{sub}</span>}
    </Link>
  );
}
