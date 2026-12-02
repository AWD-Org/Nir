"use client";

/** Último recurso si falla el layout raíz: sin dependencias, con estilos en línea. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-MX">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#141210", color: "#fff", minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
        <main style={{ maxWidth: 480 }}>
          <p style={{ fontSize: 64, fontWeight: 900, color: "#ff5a36", margin: 0 }}>Ups</p>
          <h1 style={{ fontSize: 28, margin: "12px 0" }}>Nir® no pudo cargar.</h1>
          <p style={{ opacity: 0.8, lineHeight: 1.5 }}>Revisa tu conexión e intenta de nuevo en un momento.</p>
          <button onClick={reset} style={{ marginTop: 20, background: "#ff5a36", color: "#141210", border: 0, borderRadius: 999, padding: "12px 22px", fontWeight: 700, fontSize: 15 }}>
            Intentar de nuevo
          </button>
        </main>
      </body>
    </html>
  );
}
