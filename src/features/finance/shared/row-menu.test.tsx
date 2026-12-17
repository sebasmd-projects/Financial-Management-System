// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { click, mountScreen, wait, type Mounted } from "@/test/render";
import { RowMenu } from "./remove";

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

let view: Mounted | null = null;
afterEach(() => {
  view?.unmount();
  view = null;
  vi.restoreAllMocks();
});

const trigger = () => view!.host.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
const items = () => [...view!.host.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const key = (el: Element, k: string) => act(() => { el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); });
const mount = async () => { view = await mountScreen(<RowMenu name="Ahorros" editHref="/x" onDelete={() => undefined} />, {}); };

describe("menú «⋮» de las filas: teclado y foco", () => {
  it("al abrir el foco va a «Editar»; ↓/↑ se mueven en círculo; Inicio/Fin saltan", async () => {
    await mount();
    click(trigger());
    await wait();
    expect(items().map((i) => i.textContent)).toEqual(["Editar", "Eliminar"]);
    expect(document.activeElement).toBe(items()[0]);
    key(document.activeElement!, "ArrowDown");
    expect(document.activeElement).toBe(items()[1]);
    key(document.activeElement!, "ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    key(document.activeElement!, "ArrowUp");
    expect(document.activeElement).toBe(items()[1]);
    key(document.activeElement!, "Home");
    expect(document.activeElement).toBe(items()[0]);
    key(document.activeElement!, "End");
    expect(document.activeElement).toBe(items()[1]);
  });

  it("Esc cierra el menú y devuelve el foco al botón", async () => {
    await mount();
    click(trigger());
    await wait();
    key(document.activeElement!, "Escape");
    await wait();
    expect(items()).toHaveLength(0);
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger());
  });

  it("↓ en el botón cerrado abre el menú", async () => {
    await mount();
    act(() => trigger().focus());
    key(trigger(), "ArrowDown");
    await wait();
    expect(items()).toHaveLength(2);
  });

  it("si no cabe debajo (última fila / borde del visor) abre hacia arriba; si cabe, hacia abajo", async () => {
    await mount();
    const rect = (top: number, height: number) => ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    const spy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.matches('button[aria-haspopup="menu"]') ? rect(740, 40) : rect(0, 0);
    });
    click(trigger());
    await wait();
    expect(view!.host.querySelector(".row-menu__list")!.classList.contains("row-menu__list--up")).toBe(true);
    key(document.activeElement!, "Escape");
    await wait();
    spy.mockImplementation(function (this: Element) {
      return this.matches('button[aria-haspopup="menu"]') ? rect(100, 40) : rect(0, 0);
    });
    click(trigger());
    await wait();
    expect(view!.host.querySelector(".row-menu__list")!.classList.contains("row-menu__list--up")).toBe(false);
  });
});

describe("menú «⋮»: apilamiento (CSS)", () => {
  const css = readFileSync(join(process.cwd(), "src/features/finance/fms5.css"), "utf8");
  it("`.row-menu` lleva transform (contexto de apilamiento) Y z-index: sin él las filas siguientes tapaban el menú", () => {
    const rule = /\.row-menu\s*\{([^}]*)\}/.exec(css)![1];
    expect(rule).toMatch(/transform:/);
    expect(rule).toMatch(/z-index:\s*[1-9]/);
  });
  it("hay variante hacia arriba", () => {
    expect(css).toMatch(/\.row-menu__list--up\s*\{[^}]*bottom:\s*100%/);
  });
});
