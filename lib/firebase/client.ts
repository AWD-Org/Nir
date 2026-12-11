"use client";

import { getApps, initializeApp } from "firebase/app";
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth";

// Configuración web de Firebase (proyecto nir-app-26fa6). Es pública por diseño: la protegen
// las reglas de Firestore y los dominios autorizados de Auth. Las variables de entorno la reemplazan.
const FIREBASE_AUTH_HOST = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "nir-app-26fa6.firebaseapp.com";

/**
 * Con Google en la misma pestaña, Safari y Chrome bloquean el almacenamiento de terceros y el regreso
 * falla si el ayudante de Firebase vive en otro dominio. Por eso, en producción, el dominio de acceso es el
 * mismo de la app: next.config reenvía /__/auth/* a Firebase. En local (y si se desactiva con
 * NEXT_PUBLIC_AUTH_SAME_ORIGIN=false) se usa el dominio de Firebase.
 */
function authDomain() {
  if (typeof window === "undefined") return FIREBASE_AUTH_HOST;
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (local || process.env.NEXT_PUBLIC_USE_EMULATORS === "true" || process.env.NEXT_PUBLIC_AUTH_SAME_ORIGIN === "false") return FIREBASE_AUTH_HOST;
  return location.host;
}

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyAY7vTgFRiJZB7JXc40-UsQmEKZ2oKhG1o",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "nir-app-26fa6",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:312128824882:web:817619b5f91c5b139f3e2b",
};

let auth: Auth | null = null;

/** Solo se usa Firebase Authentication en el navegador; los datos pasan por el servidor. */
export function clientAuth(): Auth {
  if (auth) return auth;
  const app = getApps().find((a) => a.name === "[DEFAULT]") ?? initializeApp({ ...config, authDomain: authDomain() });
  // Sin el resolvedor de redirección: getAuth() lo trae y carga apis.google.com en cada pantalla.
  // Solo el acceso con Google lo pasa (auth-client.ts).
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  auth.languageCode = "es";
  if (process.env.NEXT_PUBLIC_USE_EMULATORS === "true") {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return auth;
}

let dinerAuth: Auth | null = null;

/**
 * Acceso de comensales (tarjeta de la casa): una app de Firebase aparte, para que su sesión no se
 * mezcle con la del panel si alguien usa el mismo celular para ambas cosas.
 */
export function clientDinerAuth(): Auth {
  if (dinerAuth) return dinerAuth;
  const app = getApps().find((a) => a.name === "diner") ?? initializeApp({ ...config, authDomain: authDomain() }, "diner");
  dinerAuth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  dinerAuth.languageCode = "es";
  if (process.env.NEXT_PUBLIC_USE_EMULATORS === "true") {
    connectAuthEmulator(dinerAuth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return dinerAuth;
}
