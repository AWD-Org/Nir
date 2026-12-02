import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// Ayudante de acceso de Firebase servido desde el dominio de la app (ver lib/firebase/client.ts).
const FIREBASE_AUTH_HOST = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "nir-app-26fa6.firebaseapp.com";

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["firebase-admin"],
  experimental: { serverActions: { bodySizeLimit: "1mb" } },
  async rewrites() {
    return [
      { source: "/__/auth/:path*", destination: `https://${FIREBASE_AUTH_HOST}/__/auth/:path*` },
      { source: "/__/firebase/:path*", destination: `https://${FIREBASE_AUTH_HOST}/__/firebase/:path*` },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
