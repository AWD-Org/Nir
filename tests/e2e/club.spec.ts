import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Tarjeta de la casa contra los emuladores: el dueño crea el escáner y ve el PIN; un comensal entra, se une
 * (primer sello de regalo), el escáner sella, el PIN respeta las 12 horas, gana y canjea el premio, y borra
 * su cuenta. También las defensas: sin escáner, código alterado, PIN equivocado, premio ajeno.
 */
const SHOTS = "test-results/capturas";
const SLUG = "bar-de-prueba";
const TENANT = "t_demo000001";
const AUTH = "http://127.0.0.1:9099";
const FS = "http://127.0.0.1:8080/v1/projects/demo-nir/databases/(default)/documents";
const OWNER = { email: "dueno@nir.test", password: "nir-prueba-2026" };

test.describe.configure({ mode: "serial" });

async function dinerToken(email: string) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "comensal-2026", returnSecureToken: true }),
  });
  const d = (await r.json()) as { idToken: string; localId: string };
  return d;
}

/** Escribe directo en el emulador (como administrador) para adelantar el reloj de una tarjeta. */
async function patchMember(uid: string, fields: Record<string, unknown>) {
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${k}`).join("&");
  const body = { fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v === null ? { nullValue: null } : { integerValue: String(v) }])) };
  const r = await fetch(`${FS}/clubMembers/${TENANT}_${uid}?${mask}`, { method: "PATCH", headers: { authorization: "Bearer owner", "content-type": "application/json" }, body: JSON.stringify(body) });
  expect(r.ok).toBeTruthy();
}

const scan = (req: APIRequestContext, scanner: string, data: Record<string, unknown>) => req.post("/api/club/scan", { headers: { "x-nir-scanner": scanner }, data });

let scanner = "";
let pin = "";

test("el dueño configura el escáner y ve el PIN del día", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("Correo", { exact: true }).fill(OWNER.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(OWNER.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/admin/);
  await page.goto("/admin/clientes");
  await expect(page.getByRole("heading", { name: "Clientes frecuentes" })).toBeVisible();
  pin = ((await page.locator("p.num", { hasText: /^\d{4}$/ }).first().textContent()) ?? "").trim();
  expect(pin).toMatch(/^\d{4}$/);
  await page.getByRole("button", { name: /Crear escáner|Crear enlace nuevo/ }).click();
  const open = page.getByRole("link", { name: "Abrir aquí" });
  await expect(open).toBeVisible();
  scanner = (await open.getAttribute("href"))!.split("#")[1];
  expect(scanner.length).toBeGreaterThan(20);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: `${SHOTS}/club-panel-1440.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.screenshot({ path: `${SHOTS}/club-panel-390.png`, fullPage: true });
});

test("comensal: unirse, sellar, esperar, ganar, canjear y borrar su cuenta", async ({ browser, request }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-MX" });
  const page: Page = await ctx.newPage();
  const diner = await dinerToken(`comensal-${Date.now()}@nir.test`);

  // Sin escáner válido no pasa nada.
  expect((await scan(request, "nada-que-ver-aqui-1234567", { action: "ping" })).status()).toBe(401);

  // Entra y se une con el primer sello de regalo.
  const s = await page.request.post("/api/club/session", { data: { idToken: diner.idToken, name: "Ana Prueba", tenantId: TENANT } });
  expect(s.ok()).toBeTruthy();
  let me = await (await page.request.get(`/api/club/me?t=${TENANT}`)).json();
  expect(me.signedIn).toBe(true);
  expect(me.name).toBe("Ana P.");
  expect(me.member.stamps).toBe(1);

  await page.goto(`/${SLUG}`);
  await expect(page.getByText("Tarjeta de la casa")).toBeVisible();
  await expect(page.getByText(/1 de 8/)).toBeVisible();
  await page.getByRole("button", { name: /Tarjeta de la casa/ }).click();
  await expect(page.getByRole("dialog", { name: "Tarjeta de la casa" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Tu código para el mesero" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/club-tarjeta-390.png` });

  // El escáner lee el código y sella.
  me = await (await page.request.get(`/api/club/me?t=${TENANT}`)).json();
  const look = await scan(request, scanner, { action: "lookup", card: me.member.token });
  expect(look.ok()).toBeTruthy();
  expect((await look.json()).card).toMatchObject({ name: "Ana P.", stamps: 1, goal: 8, canStamp: true });
  const st = await scan(request, scanner, { action: "stamp", card: me.member.token });
  expect((await st.json()).stamp).toMatchObject({ stamps: 2, earned: false });
  // La hoja abierta se entera sola y celebra.
  await expect(page.getByText("¡Sello registrado!")).toBeVisible({ timeout: 10_000 });

  // Mismo día: ni el escáner ni el PIN dan otro sello.
  expect((await scan(request, scanner, { action: "stamp", card: me.member.token })).status()).toBe(409);
  const wrong = pin === "0000" ? "1111" : "0000";
  expect((await page.request.post("/api/club/pin", { data: { t: TENANT, pin: wrong } })).status()).toBe(400);
  expect((await page.request.post("/api/club/pin", { data: { t: TENANT, pin } })).status()).toBe(409);

  // Código alterado o de otro negocio.
  const bad = me.member.token.replace(/.$/, (c: string) => (c === "A" ? "B" : "A"));
  expect((await scan(request, scanner, { action: "lookup", card: bad })).status()).toBe(400);

  // Ya pasaron 12 horas y le falta uno: con el PIN completa la tarjeta y gana el premio.
  await patchMember(diner.localId, { stamps: 7, lastStampAt: null });
  const won = await page.request.post("/api/club/pin", { data: { t: TENANT, pin } });
  expect(won.ok()).toBeTruthy();
  const wonBody = await won.json();
  expect(wonBody.stamp).toMatchObject({ earned: true, reward: "Un mezcal de la casa" });
  expect(wonBody.member.stamps).toBe(0);
  expect(wonBody.member.coupons).toHaveLength(1);
  const couponId = wonBody.member.coupons[0].id;

  // Otro comensal no puede canjear ese premio.
  const other = await dinerToken(`otro-${Date.now()}@nir.test`);
  const ctx2 = await browser.newContext();
  await ctx2.request.post("/api/club/session", { data: { idToken: other.idToken, tenantId: TENANT } });
  expect((await ctx2.request.post("/api/club/pin", { data: { t: TENANT, pin, couponId } })).status()).toBe(404);
  await ctx2.close();

  // El mesero escanea y canjea.
  me = await (await page.request.get(`/api/club/me?t=${TENANT}`)).json();
  const card = await (await scan(request, scanner, { action: "lookup", card: me.member.token })).json();
  expect(card.card.coupons).toEqual([{ id: couponId, title: "Un mezcal de la casa" }]);
  const red = await scan(request, scanner, { action: "redeem", card: me.member.token, couponId });
  expect((await red.json()).redeemed).toBe("Un mezcal de la casa");
  expect((await scan(request, scanner, { action: "redeem", card: me.member.token, couponId })).status()).toBe(404);

  // Borrar la cuenta deja todo limpio.
  expect((await page.request.delete("/api/club/account")).ok()).toBeTruthy();
  me = await (await page.request.get(`/api/club/me?t=${TENANT}`)).json();
  expect(me.signedIn).toBe(false);
  await ctx.close();
});

test("el escáner del negocio abre con su enlace", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(`/escaner#${scanner}`);
  await expect(page.getByText("Bar de Prueba")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/club-escaner-390.png` });
  await ctx.close();
});
