import { expect, test } from "@playwright/test";

/**
 * Pedidos desde la mesa contra los emuladores (Bar de Prueba, modo cuenta abierta):
 * el dueño crea la pantalla de comandas; un comensal toca la tarjeta de la mesa 1, pide desde la carta y
 * la cocina lo avanza; pide la cuenta y se cierra. Defensas: sin tarjeta no hay cuenta de mesa, agotados,
 * opciones inventadas, precios que no se pueden mandar desde el celular y pantalla sin enlace.
 */
const SHOTS = "test-results/capturas";
const TENANT = "t_demo000001";
const OWNER = { email: "dueno@nir.test", password: "nir-prueba-2026" };
let board = "";

test.describe.configure({ mode: "serial" });

test("el dueño abre la pantalla de comandas", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("Correo", { exact: true }).fill(OWNER.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(OWNER.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/admin/);
  await page.goto("/admin/pedidos");
  await expect(page.getByRole("heading", { name: "Pedidos", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Crear pantalla de comandas|Crear enlace nuevo/ }).click();
  const open = page.getByRole("link", { name: "Abrir aquí" });
  await expect(open).toBeVisible();
  board = (await open.getAttribute("href"))!.split("#")[1];
  expect(board.length).toBeGreaterThan(20);
  await page.screenshot({ path: `${SHOTS}/pedidos-panel-1440.png`, fullPage: true });
});

test("pedir en la mesa, cocina, cuenta y defensas", async ({ browser, request }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const send = (data: unknown) => page.request.post("/api/orders", { data });

  // Sin tarjeta, no hay mesa: en cuenta abierta no se puede pedir.
  expect((await send({ t: TENANT, lines: [{ itemId: "i_3", qty: 1 }] })).status()).toBe(400);

  // Toca la tarjeta de la mesa 1: queda la mesa firmada.
  await page.goto("/bar-de-prueba/1-k7m2");
  await expect(page).toHaveURL(/\/bar-de-prueba/);
  expect((await (await page.request.get(`/api/orders/context?t=${TENANT}`)).json()).table).toBe(1);

  // Agotado, producto inexistente y precio "propio" (se ignora: lo calcula el servidor).
  expect((await send({ t: TENANT, lines: [{ itemId: "i_4", qty: 1 }] })).status()).toBe(400);
  expect((await send({ t: TENANT, lines: [{ itemId: "nada", qty: 1 }] })).status()).toBe(400);
  const ok = await send({ t: TENANT, lines: [{ itemId: "i_3", qty: 2, priceCents: 1 }, { itemId: "i_1", variant: "Copa", qty: 1, note: "Con naranja" }] });
  expect(ok.status()).toBe(201);
  const created = await ok.json();
  expect(created.status).toBe("new");
  const view = async () => (await page.request.get(`/api/orders/view?id=${created.id}&k=${encodeURIComponent(created.key)}`)).json();
  let v = await view();
  expect(v.totalCents).toBe(2 * 9500 + 9000);
  expect(v.table).toBe(1);
  expect(v.tab).toMatchObject({ status: "open", totalCents: 28000, orders: 1 });
  // Sin la llave no se ve el pedido de otro.
  expect((await page.request.get(`/api/orders/view?id=${created.id}&k=otra`)).status()).toBe(404);

  // La cocina lo ve y lo avanza paso a paso.
  const kitchen = (data: unknown) => request.post("/api/comandas", { headers: { "x-nir-board": board }, data });
  expect((await request.post("/api/comandas", { headers: { "x-nir-board": "nada-que-ver-aqui-123456" }, data: { action: "list" } })).status()).toBe(401);
  const list = await (await kitchen({ action: "list" })).json();
  expect(list.active.some((o: { id: string }) => o.id === created.id)).toBe(true);
  expect((await kitchen({ action: "move", id: created.id, to: "ready" })).status()).toBe(409);
  expect((await kitchen({ action: "move", id: created.id, to: "preparing" })).ok()).toBeTruthy();
  expect((await view()).status).toBe("preparing");

  // La pantalla de comandas abre con su enlace.
  const tablet = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await tablet.goto(`/comandas#${board}`);
  await expect(tablet.getByText("Mesa 1").first()).toBeVisible();
  await tablet.screenshot({ path: `${SHOTS}/comandas-1280.png` });
  await tablet.close();

  // Otro celular de la misma mesa ve la cuenta completa; un celular sin tarjeta no ve nada.
  const friend = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const fp = await friend.newPage();
  expect((await (await fp.request.get(`/api/orders/table?t=${TENANT}`)).json())).toMatchObject({ table: null, bill: null });
  await fp.goto("/bar-de-prueba/1-k7m2");
  const fsend = await fp.request.post("/api/orders", { data: { t: TENANT, lines: [{ itemId: "i_3", qty: 1 }] } });
  expect(fsend.status()).toBe(201);

  // El mesero agrega a mano algo que ya sirvió (no va a cocina) y una línea libre.
  expect((await kitchen({ action: "add", table: 1, lines: [{ itemId: "i_1", variant: "Copa", qty: 1 }], custom: [{ name: "Descorche", priceCents: 15000, qty: 1 }], toKitchen: false })).status()).toBe(201);
  expect((await kitchen({ action: "add", table: 1, custom: [{ name: "Gratis", priceCents: -100, qty: 1 }] })).status()).toBe(400);

  // La cuenta se agrupa: 3 guacamoles, 2 copas de mezcal (una con nota) y el descorche.
  const tb = await (await fp.request.get(`/api/orders/table?t=${TENANT}`)).json();
  expect(tb.table).toBe(1);
  expect(tb.bill.totalCents).toBe(3 * 9500 + 2 * 9000 + 15000);
  expect(tb.bill.orders).toBe(3);
  expect(tb.bill.lines.find((l: { name: string }) => l.name === "Guacamole").qty).toBe(3);
  const detail = await (await kitchen({ action: "tab", table: 1 })).json();
  expect(detail.bill.totalCents).toBe(tb.bill.totalCents);
  const menu = await (await kitchen({ action: "menu" })).json();
  expect(menu.items.some((i: { id: string }) => i.id === "i_3")).toBe(true);

  // La pantalla de comandas muestra la cuenta de la mesa.
  const tablet2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await tablet2.goto(`/comandas#${board}`);
  await tablet2.getByRole("button", { name: /Cuentas/ }).click();
  await tablet2.getByRole("button", { name: "Ver cuenta" }).first().click();
  await expect(tablet2.getByRole("dialog", { name: "Cuenta · Mesa 1" })).toBeVisible();
  await expect(tablet2.getByText("Descorche")).toBeVisible();
  await tablet2.screenshot({ path: `${SHOTS}/comandas-cuenta-1280.png` });
  await tablet2.close();

  // El amigo pide la cuenta desde su celular; la cocina la cierra.
  expect((await fp.request.post("/api/orders/bill", { data: { t: TENANT } })).ok()).toBeTruthy();
  v = await view();
  expect(v.tab.status).toBe("bill");
  expect((await kitchen({ action: "closeTab", table: 1 })).ok()).toBeTruthy();
  v = await view();
  expect(v.tab.status).toBe("closed");

  // Ya cerrada, la tarjeta vieja no sirve para pedir (broma desde la calle): hay que volver a tocarla.
  expect((await fp.request.post("/api/orders", { data: { t: TENANT, lines: [{ itemId: "i_3", qty: 1 }] } })).status()).toBe(409);
  expect((await (await fp.request.get(`/api/orders/table?t=${TENANT}`)).json()).stale).toBe(true);
  await friend.close();

  // La carta pública ya trae el botón para agregar.
  await page.goto("/bar-de-prueba#carta");
  await page.getByText("Guacamole", { exact: true }).first().click();
  await expect(page.getByRole("button", { name: /^Agregar/ })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/pedido-ficha-390.png` });
  await ctx.close();
});
