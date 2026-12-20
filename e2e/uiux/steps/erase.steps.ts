import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { FmsApi } from "../support/api";
import { isoDay } from "../support/dates";
import { TEST_PASSWORD } from "../support/env";

const { Given, When } = createBdd(test);

/** Un gasto y su reembolso (`refund_of_id`): una referencia PROTECT entre movimientos que frenó una vez el borrado total con un 500. */
Given("que tengo un gasto con su reembolso registrado", async () => {
  const api = await FmsApi.as("crea");
  try {
    const accounts = await api.get("/accounts?page_size=100");
    const account = accounts.body.results[0];
    expect(account, "la cuenta «crea» necesita al menos una cuenta (las altas anteriores la crean)").toBeTruthy();
    const original = await api.must("/movements", { type: "expense", amount: "40000.00", date: isoDay(-1), account_id: account.id, description: "Gasto a reembolsar" });
    await api.must("/movements", { type: "expense", amount: "10000.00", date: isoDay(0), refund_of_id: original.id, description: "Reembolso parcial" });
  } finally {
    await api.dispose();
  }
});

When("escribo la frase de confirmación {string}", async ({ page }, phrase: string) => {
  await page.getByRole("textbox", { name: /Escribe/ }).fill(phrase);
});

/** La reautenticación se pide solo si la sesión no confirmó la contraseña o el código hace poco (`FMS_REAUTH_MINUTES`): si sale, se confirma; si no, el borrado ya siguió. */
When("confirmo mi identidad con la contraseña de prueba si me lo piden", async ({ page }) => {
  const field = page.getByLabel(/Contraseña/);
  if (await field.isVisible({ timeout: 5000 }).catch(() => false)) {
    await field.fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Confirmar" }).click();
  }
  await page.waitForLoadState("networkidle");
});
