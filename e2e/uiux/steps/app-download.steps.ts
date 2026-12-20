import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";

const { Given, When, Then } = createBdd(test);

/** El manifiesto que nginx sirve junto al APK en producción; aquí se simula en el navegador (el servidor de pruebas no es nginx). */
const MANIFEST = {
  version: "0.1.0",
  versionCode: 7,
  size: 7_800_000,
  sha256: "ab12".repeat(16),
  minSdk: 26,
  date: "2026-12-20",
  file: "finanzas-0.1.0-7.apk",
};

Given("que hay un APK publicado", async ({ page }) => {
  await page.route("**/app/finanzas.json", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(MANIFEST) }));
});

Given("que no hay un APK publicado", async ({ page }) => {
  await page.route("**/app/finanzas.json", (route) => route.fulfill({ status: 404, contentType: "text/plain", body: "not found" }));
});

Then("el botón {string} apunta al APK", async ({ page }, name: string) => {
  const button = page.getByRole("main").getByRole("link", { name });
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("href", "/app/finanzas-0.1.0-7.apk");
  await expect(button).toHaveAttribute("download", "finanzas-0.1.0-7.apk");
});

Then("veo el código QR de la página", async ({ page }) => {
  await expect(page.getByRole("main").getByRole("img", { name: /Código QR/ })).toBeVisible();
});

Then("no hay ningún enlace de descarga del APK", async ({ page }) => {
  await expect(page.locator('a[href$=".apk"], a[download]')).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("img", { name: /Código QR/ })).toHaveCount(0);
});

When("abro el menú de la cuenta", async ({ page }) => {
  await page.getByRole("button", { name: "Menú de la cuenta" }).click();
});

Then("el menú de la cuenta ofrece {string}", async ({ page }, text: string) => {
  await expect(page.locator("#user-menu").getByRole("link", { name: text })).toBeVisible();
});

Then("el menú de la cuenta no ofrece {string}", async ({ page }, text: string) => {
  await expect(page.locator("#user-menu")).toBeVisible();
  await expect(page.locator("#user-menu").getByRole("link", { name: text })).toHaveCount(0);
});
