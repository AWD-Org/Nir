import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

/**
 * Visita 1 completa contra los emuladores de Firebase:
 * registro con verificación de correo, regla de marcas, bienvenida sobre el panel, carta (manual y desde
 * archivo), página, cuenta de AMOXTLI® con código de autenticador, activación bloqueada sin correo
 * verificado, pagos, tarjetas, toque NFC/QR, tarjeta desactivada, estadísticas, permisos y suspensión.
 */
const SHOTS = "test-results/capturas";
const OWNER = { email: `dueno-${Date.now()}@nir.test`, password: "nir-prueba-2026" };
const MANAGER = { email: `gerente-${Date.now()}@nir.test`, password: "nir-prueba-2026" };
const STAFF = { email: "superadmin@nir.test", password: "nir-prueba-2026" };
const OLD_SELLER = { email: "vendedor@nir.test", password: "nir-prueba-2026" };
const NAME = "Taquería E2E";
const SLUG = "taqueria-e2e";
const AUTH_EMULATOR = "http://127.0.0.1:9099";

/* ---------- Utilidades ---------- */

async function shot(page: Page, name: string, widths = [1440, 390]) {
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${name}-${w}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function logout(page: Page) {
  await page.request.delete("/api/session");
  await page.context().clearCookies();
  await page.goto("/entrar");
  await page.evaluate(() => indexedDB.deleteDatabase("firebaseLocalStorageDb"));
}

async function fillLogin(page: Page, who: { email: string; password: string }) {
  await page.goto("/entrar");
  await page.getByLabel("Correo", { exact: true }).fill(who.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

/** Código TOTP (RFC 6238, SHA-1, 6 dígitos, 30 s) como lo calcula una app de autenticación. */
function totp(secret: string, step: number) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of secret.replace(/\s/g, "").toUpperCase()) {
    value = (value << 5) | alphabet.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
  const off = h[h.length - 1] & 0xf;
  const n = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

let mfaSecret = "";
let lastStep = -1;

/** Entra con la cuenta de AMOXTLI®: la primera vez configura el autenticador leyendo la clave en pantalla. */
async function staffLogin(page: Page) {
  await fillLogin(page, STAFF);
  const setup = page.getByText("Protege la cuenta");
  const required = page.getByText("Código de verificación");
  await expect(setup.or(required)).toBeVisible();
  if (await setup.isVisible()) {
    mfaSecret = (await page.locator("span.select-all").textContent())!.replace(/\s/g, "");
    expect(mfaSecret).toMatch(/^[A-Z2-7]{32}$/);
  }
  // Un código sirve una sola vez: si este periodo ya se usó, espera al siguiente.
  let step = Math.floor(Date.now() / 30000);
  if (step <= lastStep) {
    await page.waitForTimeout((lastStep + 1) * 30000 - Date.now() + 500);
    step = Math.floor(Date.now() / 30000);
  }
  lastStep = step;
  await page.locator("#otp").fill(totp(mfaSecret, step));
  await expect(page).toHaveURL(/\/console/);
}

/** Abre el enlace de verificación que el emulador de Auth guardó para ese correo. */
async function verifyEmail(page: Page, email: string) {
  const res = await page.request.get(`${AUTH_EMULATOR}/emulator/v1/projects/demo-nir/oobCodes`);
  const { oobCodes } = (await res.json()) as { oobCodes: { email: string; requestType: string; oobLink: string }[] };
  const link = oobCodes.reverse().find((c) => c.email === email && c.requestType === "VERIFY_EMAIL");
  expect(link, "el alta debe mandar el correo de verificación").toBeTruthy();
  await page.goto(link!.oobLink);
}

test.describe.configure({ mode: "serial" });

test("visita 1 completa y toque de tarjeta", async ({ page }) => {
  test.setTimeout(300_000);
  page.on("console", (m) => m.type() === "error" && console.log("[navegador]", m.text()));
  page.on("pageerror", (e) => console.log("[navegador]", e.message));

  /* Landing */
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Acercan el celular");
  await expect(page.locator('a[href^="mailto:nir@amoxtli.tech"]').first()).toBeVisible();
  await shot(page, "landing");

  /* Registro (RF02, RF04) y correo de verificación */
  await page.goto("/registro");
  await page.getByLabel("Tu nombre").fill("Dueño E2E");
  await page.getByLabel("Correo", { exact: true }).fill(OWNER.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(OWNER.password);
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page.getByText(/Acepta los términos/)).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/admin\/bienvenida/);

  /* Bienvenida sobre el panel (RF06) y regla de marcas protegidas */
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: /Bienvenido a Nir/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.getByLabel("Nombre del negocio").fill("McDonald's Centro");
  await expect(page.getByText(/marca de otra empresa/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Crear mi negocio" })).toBeDisabled();
  await page.getByLabel("Nombre del negocio").fill(NAME);
  await expect(page.getByLabel("Dirección de tu página")).toHaveValue(SLUG);
  await expect(page.getByText("Disponible")).toBeVisible();
  await shot(page, "bienvenida");
  await page.getByRole("button", { name: "Crear mi negocio" }).click();
  await expect(page.getByRole("heading", { name: "Sube tu logo" })).toBeVisible();
  await expect(page).toHaveURL(/bienvenida=logo/);
  await page.getByRole("button", { name: "Lo hago después" }).click();
  await expect(page.getByRole("heading", { name: "Elige tu portada" })).toBeVisible();
  await page.getByRole("button", { name: "Lo hago después" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText("Tu página está en vista previa")).toBeVisible();
  await expect(page.getByText("Verifica tu correo")).toBeVisible();
  await shot(page, "admin-inicio");

  /* Un negocio por cuenta (RF05) y sin acceso a la consola */
  await page.goto("/admin/bienvenida");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/console");
  await expect(page).toHaveURL(/\/admin/);

  /* Carta (RF08, RF09, RF13, RF14) */
  await page.goto("/admin/carta");
  await page.getByRole("button", { name: /Agregar 4 categorías/ }).click();
  await expect(page.getByRole("heading", { name: "Entradas" })).toBeVisible();
  await page.getByRole("button", { name: "Agregar producto" }).first().click();
  await page.getByLabel("Nombre del producto").fill("Tacos al pastor");
  await page.getByLabel("Precio", { exact: true }).fill("22");
  // Doble clic: la segunda pulsación no manda otra acción (el producto queda una sola vez).
  const save = page.locator('button[form="item-form"]');
  await save.click();
  await save.click({ force: true, timeout: 500 }).catch(() => {});
  await expect(page.getByText("Producto agregado")).toBeVisible();
  await expect(page.getByLabel("Precio de Tacos al pastor")).toHaveCount(1);
  await page.getByRole("button", { name: "Agregar producto" }).first().click();
  await page.getByLabel("Nombre del producto").fill("Gringa");
  await page.getByLabel("Precio", { exact: true }).fill("65");
  await page.locator('button[form="item-form"]').click();
  await expect(page.getByText("Producto agregado").first()).toBeVisible();

  const price = page.getByLabel("Precio de Tacos al pastor");
  await price.fill("25");
  await price.press("Enter");
  await expect(page.getByText("Precio guardado")).toBeVisible();
  await page.getByRole("switch", { name: "Gringa disponible" }).click();
  await expect(page.getByText("Marcado como agotado")).toBeVisible();

  /* Carta desde archivo (el dueño la carga desde su panel) */
  await page.getByRole("button", { name: /Cargar desde archivo|Cargar archivo/ }).click();
  await page.getByLabel("O pega aquí el contenido").fill("categoria,producto,descripcion,precio,variantes\nBebidas,Café de olla,Con piloncillo,35,\nBebidas,Agua fresca,,,Vaso:30|Jarra:90\n");
  await expect(page.getByText("2 productos en 1 categorías")).toBeVisible();
  await page.getByRole("button", { name: "Cargar 2 productos" }).click();
  await expect(page.getByText(/Carta cargada: 2 productos/)).toBeVisible();
  // El panel recarga para mostrar la carta nueva.
  await page.waitForEvent("load");
  await shot(page, "admin-carta");

  /* Persistencia al recargar */
  await page.reload();
  await expect(page.getByText("Café de olla")).toBeVisible();
  await expect(page.getByLabel("Precio de Tacos al pastor")).toHaveValue("25");

  /* Página (RF16, RF17) */
  await page.goto("/admin/pagina");
  await page.getByLabel("Enlace para reseñas de Google").fill("https://evil.com/review");
  await page.locator("#enlaces").getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/enlace que da Google/)).toBeVisible();
  await page.getByLabel("Enlace para reseñas de Google").fill("https://g.page/r/taqueria-e2e/review");
  await page.locator("#l-instagram").fill("@taqueriae2e");
  await page.locator("#enlaces").getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Guardado y publicado")).toBeVisible();
  await shot(page, "admin-pagina");

  /* Vista previa privada (RNF12) */
  await page.goto(`/${SLUG}`);
  await expect(page.getByRole("heading", { name: "Menú no disponible" })).toBeVisible();

  /* El antiguo rol de ventas ya no entra a la consola */
  await logout(page);
  await fillLogin(page, OLD_SELLER);
  await expect(page.getByText("ya no tiene acceso a la consola")).toBeVisible();

  /* Cuenta de AMOXTLI® con autenticador; activación bloqueada sin correo verificado (RF39, RF40) */
  await logout(page);
  await staffLogin(page);
  await shot(page, "console");
  await page.getByRole("link", { name: NAME }).click();
  await expect(page.getByText("Correo sin verificar")).toBeVisible();
  await page.getByLabel("Monto (MXN)").fill("1490");
  await page.getByLabel("Folio o referencia").fill("SPEI-E2E");
  await page.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByText("Pago registrado")).toBeVisible();
  await expect(page.getByRole("button", { name: "Activar cuenta" })).toBeDisabled();

  await verifyEmail(page, OWNER.email);
  await page.goto("/console");
  await page.getByRole("link", { name: NAME }).click();
  await expect(page.getByText("Correo verificado")).toBeVisible();
  await page.getByRole("button", { name: "Activar cuenta" }).click();
  await expect(page.getByText("Cuenta activada")).toBeVisible();

  /* Tarjetas (RF32) */
  await page.getByLabel("Mesas").fill("3");
  await page.getByRole("button", { name: "Generar tarjetas" }).click();
  await expect(page.getByText("Tarjetas generadas")).toBeVisible();
  const urlCell = page.getByRole("cell", { name: new RegExp(`/${SLUG}/1-`) });
  await expect(urlCell).toBeVisible();
  const card1 = (await urlCell.textContent())!.replace(/^[^/]+/, "");
  const card2 = (await page.getByRole("cell", { name: new RegExp(`/${SLUG}/2-`) }).textContent())!.replace(/^[^/]+/, "");
  await shot(page, "console-negocio");

  /* Página pública (RF25–RF28, RF31) */
  await page.goto(`/${SLUG}`);
  await expect(page.getByRole("heading", { name: NAME })).toBeVisible();
  await expect(page.getByRole("link", { name: /Déjanos tu reseña/ })).toHaveAttribute("href", /g\.page/);
  await expect(page.getByText(/Hecho con/)).toContainText("Nir®");
  await shot(page, "publica-inicio", [390]);
  await page.getByRole("button", { name: /Carta/ }).click();
  await expect(page.getByText("Tacos al pastor")).toBeVisible();
  await expect(page.getByText("$25")).toBeVisible();
  await expect(page.getByText("Agotado")).toBeVisible();
  await expect(page.getByText("Café de olla")).toBeVisible();
  await shot(page, "publica-carta", [390]);

  /* Toque de tarjeta NFC y QR (RF35, RNF09) */
  await page.goto(card1);
  await expect(page).toHaveURL(new RegExp(`/${SLUG}$`));
  await page.goto(`${card1}?s=qr`);
  await expect(page).toHaveURL(new RegExp(`/${SLUG}$`));

  /* Tarjeta desactivada (RF36) */
  await page.goto("/console");
  await page.getByRole("link", { name: NAME }).click();
  await page.getByRole("row", { name: new RegExp(`/${SLUG}/2-`) }).getByTitle("Desactivar").click();
  await page.getByRole("button", { name: "Desactivar", exact: true }).click();
  await expect(page.getByText("Tarjeta desactivada")).toBeVisible();
  await page.goto(card2);
  await expect(page).toHaveURL(/\/no-disponible/);

  /* Auditoría (RF44) */
  await page.goto("/console/auditoria");
  await expect(page.getByText("activate").first()).toBeVisible();
  await expect(page.getByText("payment.create").first()).toBeVisible();

  /* La consola no entra al panel de un negocio */
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/console/);

  /* Estadísticas del dueño (RF24); el pendiente de verificación ya no aparece */
  await logout(page);
  await fillLogin(page, OWNER);
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByText("Verifica tu correo")).toHaveCount(0);
  await page.goto("/admin/estadisticas");
  await expect(page.getByText("Por tarjeta (NFC + QR)").locator("..")).toContainText("2");
  await shot(page, "admin-estadisticas");

  /* Equipo: el dueño invita a su gerente por enlace */
  await page.goto("/admin/cuenta");
  await expect(page.getByText("1 de 3 personas")).toBeVisible();
  await page.getByLabel("Correo de tu gerente").fill(MANAGER.email);
  await page.getByRole("button", { name: "Crear invitación" }).click();
  await expect(page.getByText("Invitación lista")).toBeVisible();
  const inviteLink = (await page.locator("p.select-all").textContent())!.trim();
  expect(inviteLink).toMatch(/\/invitacion\/[\w-]{20,}$/);
  await expect(page.getByText("Invitación pendiente")).toBeVisible();
  await shot(page, "admin-equipo");

  /* El gerente crea su cuenta desde el enlace, verifica su correo y acepta */
  await logout(page);
  await page.goto(inviteLink);
  await expect(page.getByRole("heading", { name: "Te invitaron a Nir®" })).toBeVisible();
  await page.getByRole("link", { name: "Crear mi cuenta" }).click();
  await page.getByLabel("Tu nombre").fill("Gerente E2E");
  await page.getByLabel("Correo", { exact: true }).fill(MANAGER.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(MANAGER.password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/invitacion\//);
  await expect(page.getByRole("heading", { name: "Verifica tu correo" })).toBeVisible();
  await verifyEmail(page, MANAGER.email);
  await page.goto(inviteLink);
  await expect(page.getByRole("heading", { name: "Únete al equipo" })).toBeVisible();
  await page.getByRole("button", { name: "Aceptar invitación" }).click();
  await expect(page).toHaveURL(/\/admin\/carta/);

  /* El gerente lleva la carta, pero no la página, la cuenta ni los pagos */
  await page.getByRole("switch", { name: "Gringa disponible" }).click();
  await expect(page.locator("[data-sonner-toast]").getByText("Disponible", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Página", exact: true })).toHaveCount(0);
  await page.goto("/admin/pagina");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/cuenta");
  await expect(page.getByText("Gerente", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pagos" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Equipo" })).toHaveCount(0);
  await shot(page, "gerente-cuenta");

  /* Una cuenta gerente no crea un segundo negocio */
  await page.goto("/admin/bienvenida");
  await expect(page).toHaveURL(/\/admin$/);

  /* El dueño le da permiso de página y luego lo quita del equipo: pierde el acceso al momento */
  await logout(page);
  await fillLogin(page, OWNER);
  await expect(page).toHaveURL(/\/admin/);
  await page.goto("/admin/cuenta");
  await expect(page.getByText("2 de 3 personas")).toBeVisible();
  await page.getByRole("switch", { name: `${MANAGER.email} puede editar la página` }).click();
  await expect(page.getByText("Ahora también puede editar la página")).toBeVisible();
  await page.getByRole("button", { name: "Quitar", exact: true }).click();
  await page.getByRole("button", { name: "Quitar acceso" }).click();
  await expect(page.getByText("Acceso quitado")).toBeVisible();
  await expect(page.getByText("1 de 3 personas")).toBeVisible();

  await logout(page);
  await fillLogin(page, MANAGER);
  await expect(page).toHaveURL(/\/admin\/bienvenida/);
  await logout(page);
  await fillLogin(page, OWNER);
  await expect(page).toHaveURL(/\/admin/);

  /* Suspensión: la página deja de mostrarse sin perder datos (RF39) */
  await logout(page);
  await staffLogin(page);
  await page.getByRole("link", { name: NAME }).click();
  await page.getByRole("button", { name: "Suspender" }).click();
  await page.getByRole("button", { name: "Suspender", exact: true }).last().click();
  await expect(page.getByText("Cuenta suspendida")).toBeVisible();
  await page.goto(`/${SLUG}`);
  await expect(page.getByRole("heading", { name: "Menú no disponible" })).toBeVisible();
});
