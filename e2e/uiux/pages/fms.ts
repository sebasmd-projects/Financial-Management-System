import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { SCREENS } from "../support/screens";
import type { Observed } from "../steps/fixtures";

export type Lang = "es" | "en";
const ROOT: Record<Lang, string> = { es: "/es/finanzas", en: "/en/finance" };

/** Page Object único de la app FMS: navegación, formularios (diálogos), validación, foco, axe y desborde. */
export class Fms {
  lang: Lang = "es";

  constructor(
    readonly page: Page,
    readonly observed: Observed,
  ) {}

  url(screen: string, lang: Lang = this.lang): string {
    const s = SCREENS[screen];
    if (!s) throw new Error(`Pantalla desconocida «${screen}». Conocidas: ${Object.keys(SCREENS).join(", ")}`);
    const rest = s[lang];
    return ROOT[lang] + (rest === "/" ? "" : rest);
  }

  async open(screen: string, lang: Lang = this.lang): Promise<void> {
    this.lang = lang;
    await this.page.goto(this.url(screen, lang));
    await this.settled();
  }

  /** La app está quieta: sin red pendiente y con el `<main>` pintado. */
  async settled(): Promise<void> {
    await this.page.waitForLoadState("networkidle");
    await expect(this.page.locator("main h1").first()).toBeVisible();
  }

  get dialog(): Locator {
    return this.page.locator("dialog[open], [role=dialog]:visible").last();
  }

  /** Abre un formulario pulsando un botón de la pantalla (fuera de un diálogo abierto). */
  async openForm(button: string | RegExp): Promise<void> {
    await this.page.getByRole("main").getByRole("button", { name: button }).first().click();
    await expect(this.dialog).toBeVisible();
  }

  field(label: string | RegExp, scope: Locator = this.dialog): Locator {
    return scope.getByLabel(label, { exact: false }).first();
  }

  async fill(label: string, value: string): Promise<void> {
    const control = this.field(label);
    const tag = await control.evaluate((el) => `${el.tagName}:${(el as HTMLInputElement).type}`);
    if (tag.startsWith("SELECT")) await control.selectOption({ label: value });
    else if (tag.endsWith("checkbox")) await (value === "sí" ? control.check() : control.uncheck());
    else if (tag.endsWith("radio")) await control.check();
    else await control.fill(value);
  }

  async submit(button: string | RegExp): Promise<void> {
    await this.dialog.getByRole("button", { name: button }).click();
    await this.page.waitForLoadState("networkidle");
  }

  /** Mensajes de error de campo visibles en el diálogo (los asocia `aria-describedby`/`role=alert`/`aria-invalid`). */
  invalidControls(): Locator {
    return this.dialog.locator("[aria-invalid=true]");
  }

  async closeDialog(): Promise<void> {
    const cancel = this.dialog.getByRole("button", { name: /Cancelar|Cancel|Cerrar|Close/ }).first();
    if (await cancel.isVisible()) await cancel.click();
    else await this.page.keyboard.press("Escape");
    await expect(this.dialog).toBeHidden();
  }

  async noHorizontalScroll(): Promise<void> {
    const over = await this.page.evaluate(() => ({ doc: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    expect(over.doc, "la página desborda en horizontal").toBeLessThanOrEqual(1);
  }

  async axe(): Promise<void> {
    const results = await new AxeBuilder({ page: this.page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0]?.target.join(" ")}`), "axe: violaciones graves o críticas").toEqual([]);
  }
}
