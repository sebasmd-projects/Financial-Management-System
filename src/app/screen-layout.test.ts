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
  it("la rejilla del Resumen (`.summary__grid`) también: su carril desplazable ensanchaba la columna aun con `.screen` corregido", () => {
    const planning = readFileSync(join(process.cwd(), "src/features/finance/planning.css"), "utf8");
    expect(/\.summary__grid\s*\{([^}]*)\}/.exec(planning)![1]).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  });
  it("los carriles desplazables del Resumen son `position: relative`: el texto `visually-hidden` (absoluto) de sus tarjetas, sin ancestro posicionado, escapaba del recorte y ensanchaba la página a 905 px", () => {
    const planning = readFileSync(join(process.cwd(), "src/features/finance/planning.css"), "utf8");
    expect(/\.summary__rail-list\s*\{([^}]*)\}/.exec(planning)![1]).toMatch(/position:\s*relative/);
    expect(/\.summary__shortcuts \.fin-chips\s*\{([^}]*)\}/.exec(planning)![1]).toMatch(/position:\s*relative/);
  });
});
