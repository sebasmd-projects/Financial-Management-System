import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";

const { Then } = createBdd(test);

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
