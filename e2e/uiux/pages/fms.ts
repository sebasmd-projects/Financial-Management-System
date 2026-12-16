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
    const pattern = typeof button === "string" ? new RegExp(button) : button;
    await this.page.getByRole("main").getByRole("button", { name: pattern }).first().click();
    await expect(this.dialog).toBeVisible();
  }

  field(label: string | RegExp, scope: Locator = this.dialog): Locator {
    return scope.getByLabel(label, { exact: false }).first();
  }

  /** Texto del mensaje de error visible de un campo: el elemento que enlaza su `aria-describedby` o el de al lado. */
  async errorOf(label: string): Promise<string> {
    const control = this.field(label);
    return control.evaluate((el) => {
      const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
      const texts = ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? "").filter(Boolean);
      return texts.join(" ");
    });
  }

  /** ¿El foco está en el primer control inválido del formulario? */
  async focusIsOnFirstInvalid(): Promise<boolean> {
    const first = this.invalidControls().first();
    if ((await first.count()) === 0) return false;
    return first.evaluate((el) => el === document.activeElement);
  }

  async fill(label: string, value: string): Promise<void> {
    const control = this.field(label);
    await control.waitFor({ state: "visible" });
    const tag = await control.evaluate((el) => `${el.tagName}:${(el as HTMLInputElement).type}`);
    if (tag.startsWith("SELECT")) await control.selectOption({ label: value });
    else if (tag.endsWith("checkbox")) await (value === "sí" ? control.check() : control.uncheck());
    else if (tag.endsWith("radio")) await control.check();
    else await control.fill(value);
  }

  /**
   * Intenta enviar el formulario abierto. Devuelve `"bloqueado"` si el botón está deshabilitado (la app impide el envío)
   * o `"enviado"` tras pulsarlo.
   */
  async submit(button: string | RegExp): Promise<"bloqueado" | "enviado"> {
    const pattern = typeof button === "string" ? new RegExp(button) : button;
    const control = this.dialog.getByRole("button", { name: pattern }).first();
    if (await control.isDisabled()) return "bloqueado";
    await control.click();
    await this.page.waitForLoadState("networkidle");
    await this.page.waitForTimeout(400);
    return "enviado";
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
