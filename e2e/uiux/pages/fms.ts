import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "../support/env";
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

  /** Donde viven los campos: el diálogo abierto o, si no hay, el `<main>` (los formularios de página: movimiento, recurrencia). */
  get form(): Locator {
    return this.page.locator("dialog[open], [role=dialog]:visible").last().or(this.page.getByRole("main")).last();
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

  field(label: string | RegExp, scope: Locator = this.form): Locator {
    // Solo controles de formulario: el botón «?» de ayuda también lleva el nombre del campo en su aria-label.
    return scope.getByLabel(label, { exact: false }).and(scope.locator("input, select, textarea")).first();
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

  /** Rellena varios campos a partir de `Campo=valor; Campo=valor` (los separa `;`). Casillas y radios: cualquier valor las marca, `no` las desmarca. */
  async fillMany(data: string): Promise<void> {
    for (const pair of data.split(";").map((p) => p.trim()).filter(Boolean)) {
      const i = pair.indexOf("=");
      await this.fill(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }

  /** Abre el menú «Más acciones de <nombre>» de una fila y elige una acción. */
  async rowAction(name: string, action: string): Promise<void> {
    await this.page.getByRole("button", { name: `Más acciones de ${name}` }).click();
    await this.page.getByRole("menuitem", { name: action }).click();
  }

  async fill(label: string, value: string): Promise<void> {
    // «Grupo:Etiqueta» limita la búsqueda a un grupo con nombre (p. ej. «Hacia:Efectivo» en una transferencia, donde las cuentas se repiten).
    const grouped = label.match(/^([^:]+):(.+)$/);
    const control = grouped ? this.field(grouped[2], this.form.getByRole("group", { name: grouped[1] })) : this.field(label);
    await control.waitFor({ state: "visible" });
    const tag = await control.evaluate((el) => `${el.tagName}:${(el as HTMLInputElement).type}`);
    if (tag.startsWith("SELECT")) await control.selectOption({ label: value });
    else if (tag.endsWith("checkbox")) await (value === "no" ? control.uncheck() : control.check());
    else if (tag.endsWith("radio")) await control.check();
    else await control.fill(value);
  }

  /**
   * Intenta enviar el formulario abierto. Devuelve `"bloqueado"` si el botón está deshabilitado (la app impide el envío)
   * o `"enviado"` tras pulsarlo.
   */
  async submit(button: string | RegExp): Promise<"bloqueado" | "enviado"> {
    const pattern = typeof button === "string" ? new RegExp(button) : button;
    const control = this.form.getByRole("button", { name: pattern }).first();
    if (await control.isDisabled()) return "bloqueado";
    await control.click();
    await this.confirmIdentityIfAsked();
    await this.page.waitForLoadState("networkidle");
    await this.page.waitForTimeout(400);
    return "enviado";
  }

  /**
   * Las acciones sensibles (crear una conexión de correo, ver un secreto…) piden volver a confirmar la identidad si la sesión es de hace
   * más de unos minutos (403 `reauthentication_required`): el aviso «Confirma que eres tú» pide la contraseña. Aquí se contesta con la de
   * la cuenta de prueba y la petición se repite sola. En un sitio remoto la suite no escribe, así que nunca llega aquí.
   */
  async confirmIdentityIfAsked(): Promise<void> {
    const ask = this.page.getByRole("dialog", { name: /Confirma que eres tú/ });
    // El aviso sale cuando responde el 403, no al pulsar: se espera un momento a que aparezca (si no aparece, no se pidió).
    const asked = await ask.waitFor({ state: "visible", timeout: 2500 }).then(() => true, () => false);
    if (!asked) return;
    await ask.getByLabel("Contraseña", { exact: false }).fill(TEST_PASSWORD);
    await ask.getByRole("button", { name: /^Confirmar/ }).click();
    await expect(ask).toBeHidden();
  }

  /** Mensajes de error de campo visibles en el diálogo (los asocia `aria-describedby`/`role=alert`/`aria-invalid`). */
  invalidControls(): Locator {
    return this.form.locator("[aria-invalid=true]");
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
