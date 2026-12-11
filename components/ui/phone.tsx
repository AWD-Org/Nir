/**
 * Marco de iPhone 18 Pro (bezel oficial de Apple Design Resources, uso en maquetas) para la vista previa
 * en vivo y la landing. La pantalla ocupa el área transparente del bezel: 5.333 % a los lados y 2.5 % arriba y abajo.
 */
const RATIO = 2760 / 1350;
/** iPhone de 6.3": 402 × 874 puntos. */
const DEVICE_W = 402;

export function Phone({
  children,
  className = "",
  interactive = true,
  width = 300,
  device = interactive ? DEVICE_W : null,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  width?: number;
  /** Ancho real del celular que se simula: la página se acomoda a ese ancho y se reduce para caber,
   *  así se ve en la misma proporción que en un iPhone. null = sin escalar (ilustraciones de la landing). */
  device?: number | null;
}) {
  const height = Math.round(width * RATIO);
  const screenW = width * (1 - 0.10666);
  const screenH = height * 0.95;
  const k = device ? screenW / device : 1;
  return (
    <div className={`relative mx-auto shrink-0 drop-shadow-[0_30px_40px_rgba(20,18,16,0.28)] ${className}`} style={{ width, height }}>
      <div
        className="absolute overflow-hidden bg-white"
        style={{ left: "5.333%", right: "5.333%", top: "2.5%", bottom: "2.5%", borderRadius: Math.round(screenW * 0.135) }}
      >
        {/* Decorativo (landing): no se puede tocar ni desplazar, así el dedo siempre mueve la página. */}
        {/* zoom (no transform): el contenido se acomoda a 402 px y todo, incluido el scroll y la ficha, queda a escala. */}
        <div className="relative" style={device ? { zoom: k, width: device, height: screenH / k } : { height: "100%" }}>
          <div
            className={`phone-screen h-full [scrollbar-width:none] [&_.min-h-dvh]:min-h-full ${interactive ? "overflow-y-auto" : "pointer-events-none overflow-hidden"}`}
            inert={!interactive || undefined}
          >
            {children}
          </div>
        </div>
      </div>
      <img
        src="/devices/iphone-18-pro-black.webp"
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none"
      />
    </div>
  );
}
