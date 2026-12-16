import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { screenId } from "../support/names";
import type { Lang } from "../pages/fms";

const { Given, When, Then } = createBdd(test);

Given("que abro la pantalla {string}", async ({ fms }, name: string) => {
  await fms.open(screenId(name), "es");
});

Given("que abro la pantalla {string} en {string}", async ({ fms }, name: string, lang: string) => {
  await fms.open(screenId(name), lang as Lang);
});

When("abro la pantalla {string}", async ({ fms }, name: string) => {
  await fms.open(screenId(name), fms.lang);
});

Then("veo el título {string}", async ({ page }, title: string) => {
  await expect(page.locator("main h1").first()).toContainText(title);
});

Then("veo el texto {string}", async ({ page }, text: string) => {
  await expect(page.getByRole("main").getByText(text, { exact: false }).first()).toBeVisible();
});

Then("no veo el texto {string}", async ({ page }, text: string) => {
  await expect(page.getByRole("main").getByText(text, { exact: false })).toHaveCount(0);
});
