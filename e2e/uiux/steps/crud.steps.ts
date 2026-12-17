import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { screenId } from "../support/names";

const { When, Then } = createBdd(test);

When("completo los campos {string}", async ({ fms }, data: string) => {
  await fms.fillMany(data);
});

When("elijo la acción {string} de la fila {string}", async ({ fms }, action: string, name: string) => {
  await fms.rowAction(name, action);
});

When("pulso {string} en la fila {string}", async ({ page }, button: string, name: string) => {
  const row = page.getByRole("main").locator("li, article, tr, section").filter({ hasText: name }).last();
  await row.getByRole("button", { name: new RegExp(button) }).first().click();
  await page.waitForLoadState("networkidle");
});

When("confirmo con {string}", async ({ fms, page }, button: string) => {
  await fms.dialog.getByRole("button", { name: button }).click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
});

When("restauro {string} desde la Papelera", async ({ fms, page }, name: string) => {
  await fms.open(screenId("Papelera"));
  const item = page.getByRole("main").locator("li, article").filter({ hasText: name }).last();
  await item.getByRole("button", { name: /Restaurar/ }).click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
});

Then("la API confirma la creación", async ({ observed }) => {
  const created = observed.writes.filter((w) => w.method === "POST" && w.status === 201);
  expect(created.length, `ningún POST 201 (escrituras vistas: ${JSON.stringify(observed.writes)})`).toBeGreaterThan(0);
});

Then("la API confirma el cambio", async ({ observed }) => {
  const ok = observed.writes.filter((w) => w.status >= 200 && w.status < 300);
  expect(ok.length, `ninguna escritura 2xx (vistas: ${JSON.stringify(observed.writes)})`).toBeGreaterThan(0);
});

Then("veo {string} en la lista", async ({ page }, text: string) => {
  await expect(page.getByRole("main").getByText(text, { exact: false }).first()).toBeVisible();
});

Then("ya no veo {string} en la lista", async ({ page }, text: string) => {
  // Filas, no texto suelto: el aviso «pasó a la papelera» también nombra al elemento.
  await expect(page.getByRole("main").locator("li, article, tr").filter({ hasText: text })).toHaveCount(0);
});

Then("veo la fila {string} con {string}", async ({ page }, name: string, text: string) => {
  const row = page.getByRole("main").locator("li, article, tr").filter({ hasText: name }).first();
  await expect(row).toContainText(text);
});

Then("veo {string} en la Papelera", async ({ fms, page }, name: string) => {
  await fms.open(screenId("Papelera"));
  await expect(page.getByRole("main").getByText(name, { exact: false }).first()).toBeVisible();
});

Then("el importe de la fila {string} está entre {int} y {int} pesos", async ({ page }, name: string, min: number, max: number) => {
  const row = page.getByRole("main").locator("li, article, tr").filter({ hasText: name }).first();
  const text = await row.innerText();
  const m = text.match(/\$\s?(-?[\d.]+)(?:,\d+)?/);
  expect(m, `no encontré un importe en la fila «${name}»: ${text.slice(0, 80)}`).not.toBeNull();
  // Cifras enteras del texto en es-CO (puntos de miles). Solo para comprobar lo que se muestra.
  const pesos = BigInt(m![1].replace(/\./g, ""));
  expect(pesos >= BigInt(min) && pesos <= BigInt(max), `importe mostrado ${pesos} fuera de [${min}, ${max}]`).toBe(true);
});

When("pulso {string} en el formulario", async ({ fms, page }, button: string) => {
  await fms.form.getByRole("button", { name: new RegExp(button) }).first().click();
  await page.waitForTimeout(300);
});

Then("el valor de {string} se ve oculto", async ({ page }, name: string) => {
  const row = page.getByRole("main").locator("li, article").filter({ hasText: name }).last();
  await expect(row).toContainText("••••");
});

When("sigo el enlace {string}", async ({ page }, name: string) => {
  await page.getByRole("main").getByRole("link", { name }).first().click();
  await page.waitForLoadState("networkidle");
});
