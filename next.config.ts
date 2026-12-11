import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
const emulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";

function csp() {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' https://apis.google.com${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com${emulators ? " http://127.0.0.1:9099 http://localhost:9099" : ""}${dev ? " ws: http://localhost:*" : ""}`,
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(dev || emulators ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

// Ayudante de acceso de Firebase servido desde el dominio de la app (ver lib/firebase/client.ts).
const FIREBASE_AUTH_HOST = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "nir-app-26fa6.firebaseapp.com";

// Dirección de producción que da el hosting al compilar (Vercel: VERCEL_PROJECT_PRODUCTION_URL; Netlify: URL).
// Solo se usa si no hay NEXT_PUBLIC_PUBLIC_URL (ver lib/domain/links.ts).
const hostUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.URL;

const config: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_SITE_FALLBACK: hostUrl || "" },
  serverExternalPackages: ["firebase-admin"],
  // El CSS va dentro del HTML: sin hojas que bloqueen el primer pintado (quien abre una carta llega en frío desde la tarjeta).
  experimental: { serverActions: { bodySizeLimit: "1mb" }, inlineCss: true },
  // Metadatos siempre en el <head>, no en streaming: título y descripción listos para cualquier lector.
  htmlLimitedBots: /.*/,
  async rewrites() {
    return [
      { source: "/__/auth/:path*", destination: `https://${FIREBASE_AUTH_HOST}/__/auth/:path*` },
      { source: "/__/firebase/:path*", destination: `https://${FIREBASE_AUTH_HOST}/__/firebase/:path*` },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // CSP aplicada en la app. Next necesita scripts en línea (sin nonces para no volver dinámicas todas las
      // páginas); lo demás queda cerrado: sin scripts de otros dominios, sin objetos, sin marcos ajenos.
      // El ayudante de acceso de Firebase (/__/auth) trae sus propios scripts y queda fuera.
      { source: "/((?!__/).*)", headers: [{ key: "Content-Security-Policy", value: csp() }] },
      // El escáner de tarjetas es la única página que usa la cámara (va después: esta cabecera gana).
      { source: "/escaner", headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }] },
    ];
  },
};

export default config;
