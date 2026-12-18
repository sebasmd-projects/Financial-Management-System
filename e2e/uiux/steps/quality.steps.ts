import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { SCREENS } from "../support/screens";

const { When, Then } = createBdd(test);

/** El aviso genérico que NO debe salir ante un dato inválido (los errores son de campo). */
const GENERIC = /No pudimos completar la acción|We couldn.t complete the action/;

Then("no hay errores del servidor ni de la página", async ({ observed }) => {
  const server = observed.apiErrors.filter((e) => e.status >= 500);
  expect(server, "respuestas 5xx de la API").toEqual([]);
  expect(observed.pageErrors, "excepciones no capturadas en la página").toEqual([]);
});

Then("ninguna petición a la API falla", async ({ observed }) => {
  expect(observed.apiErrors, "respuestas ≥ 400 de la API (estado y código)").toEqual([]);
});

Then("no aparece el aviso genérico de error", async ({ page }) => {
  await expect(page.getByText(GENERIC)).toHaveCount(0);
});

Then("la pantalla no desborda en horizontal", async ({ fms }) => {
  await fms.noHorizontalScroll();
});

Then("axe no encuentra violaciones graves ni críticas", async ({ fms }) => {
  await fms.axe();
});

Then("el formulario cabe en la pantalla", async ({ fms, page }) => {
  const box = await fms.dialog.boundingBox();
  const vp = page.viewportSize()!;
  expect(box, "el diálogo no tiene caja").not.toBeNull();
  expect(box!.x, "el diálogo se sale por la izquierda").toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, "el diálogo se sale por la derecha").toBeLessThanOrEqual(vp.width + 1);
  await fms.noHorizontalScroll();
});

/** Un aviso de error VISIBLE en la zona principal (los `role=alert` vacíos del anunciador de rutas de Next no cuentan). */
async function errorBanners(page: import("@playwright/test").Page): Promise<string[]> {
  const texts = await page.locator("main [role=alert]").allInnerTexts();
  return texts.map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => t !== "");
}

Then("no hay ningún aviso de error en la página", async ({ page }) => {
  expect(await errorBanners(page), "avisos de error visibles").toEqual([]);
  await expect(page.getByText(GENERIC)).toHaveCount(0);
});

When("elijo el filtro {string}", async ({ page }, name: string) => {
  await page.locator("fieldset.choice label").filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).first().click();
  await page.waitForLoadState("networkidle");
});

/** Cada pantalla sin parámetros, una tras otra: ninguna pide algo que falla ni pinta un aviso de error. Junta todos los fallos antes de decir cuáles. */
When("recorro todas las pantallas sin parámetros", async ({ fms, page, observed }) => {
  const problems: string[] = [];
  for (const screen of Object.keys(SCREENS)) {
    const before = observed.apiErrors.length;
    await fms.open(screen);
    for (const e of observed.apiErrors.slice(before)) problems.push(`${screen}: ${e.method} ${e.path} → ${e.status} ${e.code}`);
    for (const banner of await errorBanners(page)) problems.push(`${screen}: aviso «${banner.slice(0, 80)}»`);
  }
  observed.memo.problems = problems.join("\n");
});

Then("ninguna pantalla falla ni muestra un aviso de error", async ({ observed }) => {
  expect(observed.memo.problems ?? "", "peticiones fallidas y avisos de error por pantalla").toBe("");
});
