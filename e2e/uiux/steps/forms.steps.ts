import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { screenId } from "../support/names";

const { Given, When, Then } = createBdd(test);

Given("que abro el formulario {string} de la pantalla {string}", async ({ fms }, button: string, screen: string) => {
  await fms.open(screenId(screen), fms.lang);
  await fms.openForm(button);
});

When("abro el formulario {string}", async ({ fms }, button: string) => {
  await fms.openForm(button);
});

When("completo {string} con {string}", async ({ fms }, label: string, value: string) => {
  await fms.fill(label, value);
});

When("elijo {string} en {string}", async ({ fms }, option: string, label: string) => {
  await fms.field(label).selectOption({ label: option });
});

When("dejo {string} vacío", async ({ fms }, label: string) => {
  await fms.field(label).fill("");
});

When("intento guardar con {string}", async ({ fms, observed }, button: string) => {
  observed.memo.submit = await fms.submit(button);
});

When("guardo con {string}", async ({ fms, observed }, button: string) => {
  observed.memo.submit = await fms.submit(button);
  expect(observed.memo.submit, `«${button}» está deshabilitado: el formulario válido no se pudo enviar`).toBe("enviado");
});

When("cierro el formulario", async ({ fms }) => {
  await fms.closeDialog();
});

Then("el formulario sigue abierto", async ({ fms }) => {
  await expect(fms.dialog).toBeVisible();
});

Then("el envío queda bloqueado o veo errores en los campos", async ({ fms, observed }) => {
  const blocked = observed.memo.submit === "bloqueado";
  const withErrors = (await fms.invalidControls().count()) > 0;
  expect(blocked || withErrors, "ni el botón quedó deshabilitado ni hay campos con error").toBe(true);
});

Then("no se guardó nada", async ({ observed }) => {
  expect(observed.writes.filter((w) => w.status < 400), "escrituras exitosas a la API").toEqual([]);
  expect(observed.apiErrors.filter((e) => e.method !== "GET"), "escrituras rechazadas por la API").toEqual([]);
});

Then("veo el error {string} en el campo {string}", async ({ fms }, message: string, label: string) => {
  await expect(fms.field(label)).toHaveAttribute("aria-invalid", "true");
  expect(await fms.errorOf(label)).toContain(message);
});

Then("el campo {string} está marcado como inválido", async ({ fms }, label: string) => {
  await expect(fms.field(label)).toHaveAttribute("aria-invalid", "true");
});

Then("el campo {string} no está marcado como inválido", async ({ fms }, label: string) => {
  await expect(fms.field(label)).not.toHaveAttribute("aria-invalid", "true");
});

Then("cada campo con error explica el problema con un mensaje asociado", async ({ fms }) => {
  const controls = fms.invalidControls();
  const n = await controls.count();
  for (let i = 0; i < n; i++) {
    const text = await controls.nth(i).evaluate((el) => {
      const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
      return ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? "").join(" ").trim();
    });
    expect(text.length, `el campo inválido #${i + 1} no tiene mensaje enlazado por aria-describedby`).toBeGreaterThan(0);
  }
});

Then("el foco está en el primer campo con error", async ({ fms }) => {
  expect(await fms.focusIsOnFirstInvalid(), "tras un envío inválido el foco debería ir al primer campo con error").toBe(true);
});

Then("el diálogo tiene un nombre accesible y cierra con Escape", async ({ fms, page }) => {
  await expect(fms.dialog).toHaveAccessibleName(/.+/);
  await page.keyboard.press("Escape");
  await expect(fms.dialog).toBeHidden();
});
