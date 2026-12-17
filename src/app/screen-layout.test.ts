import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("pantalla (.screen): sin desborde horizontal en el teléfono", () => {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
  it("la rejilla de una pantalla es de UNA columna `minmax(0, 1fr)`: un hijo ancho (carril desplazable, `nowrap`) no ensancha la página", () => {
    const rule = /\n\.screen\s*\{([^}]*)\}/.exec(css)![1];
    expect(rule).toMatch(/display:\s*grid/);
    expect(rule).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  });
});
