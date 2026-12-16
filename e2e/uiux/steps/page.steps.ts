import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";

const { When, Then } = createBdd(test);

Then("veo en la página {string}", async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
});

When("marco la casilla {string}", async ({ page }, label: string) => {
  await page.getByLabel(label, { exact: false }).check();
});

When("pulso el botón {string}", async ({ page }, name: string) => {
  await page.getByRole("button", { name }).first().click();
  await page.waitForLoadState("networkidle");
});

Then("el botón {string} está deshabilitado", async ({ page }, name: string) => {
  await expect(page.getByRole("button", { name }).first()).toBeDisabled();
});

Then("el botón {string} está habilitado", async ({ page }, name: string) => {
  await expect(page.getByRole("button", { name }).first()).toBeEnabled();
});

Then("la página muestra el resumen", async ({ page }) => {
  await expect(page.locator("main h1").first()).toBeVisible({ timeout: 20_000 });
});

// --- teclado ---------------------------------------------------------------------------------------------------------

When("abro el formulario {string} solo con el teclado", async ({ page }, button: string) => {
  const pattern = new RegExp(button);
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  let found = false;
  for (let i = 0; i < 80 && !found; i++) {
    await page.keyboard.press("Tab");
    found = await page.evaluate((src) => {
      const el = document.activeElement as HTMLElement | null;
      const name = (el?.getAttribute("aria-label") || el?.innerText || "").trim();
      return !!el && el.tagName === "BUTTON" && new RegExp(src).test(name);
    }, pattern.source);
  }
  expect(found, `no llegué al botón «${button}» con Tab en 80 pulsaciones`).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator("dialog[open], [role=dialog]:visible").last()).toBeVisible();
});

Then("el foco queda dentro del formulario", async ({ page }) => {
  const inside = await page.evaluate(() => {
    const dlg = document.querySelector("dialog[open], [role=dialog]");
    return !!dlg && dlg.contains(document.activeElement);
  });
  expect(inside, "el foco no está dentro del diálogo abierto").toBe(true);
});

When("escribo {string} en el campo enfocado y avanzo con Tab", async ({ page }, text: string) => {
  await page.keyboard.type(text);
  await page.keyboard.press("Tab");
});

When("envío el formulario con Enter desde el campo {string}", async ({ fms, page }, label: string) => {
  await fms.field(label).focus();
  await page.keyboard.press("Enter");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
});

When("completo con el teclado el campo {string} con {string}", async ({ fms, page }, label: string, value: string) => {
  await fms.field(label).focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.type(value);
});
