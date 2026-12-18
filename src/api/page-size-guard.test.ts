import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_PAGE_SIZE } from "./paths";

/**
 * Guardia de contrato: ninguna lista pide más de `FMS_PAGE_SIZE_MAX` del backend (100). Más es un `400 invalid_page` y la pantalla dice «No pudimos
 * completar la acción» aunque la cuenta esté vacía. Una lista completa se lee por páginas (`useAll`). Busca en el código de la web, el núcleo
 * compartido y la app (`page_size: N`, `page_size=N`, `PAGE_SIZE = N`, `pageSize = N`).
 */
const ROOTS = ["src", "core", "mobile/src"].map((r) => path.resolve(__dirname, "../..", r));
const PATTERNS = [/page_size\s*[:=]\s*(\d+)/g, /page_size=(\d+)/g, /\bPAGE_SIZE\s*=\s*(\d+)/g, /\bpageSize\s*=\s*(\d+)/g];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name === "node_modules" || name === "dictionaries") return [];
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.|\.gen\.|fixtures/.test(name) ? [full] : [];
  });
}

describe("page_size de las listas", () => {
  it("el máximo que conoce la web es el del backend", () => {
    expect(MAX_PAGE_SIZE).toBe(100);
  });

  it("ninguna petición pide más del máximo", () => {
    const over: string[] = [];
    let seen = 0;
    for (const root of ROOTS) {
      for (const file of sources(root)) {
        const text = readFileSync(file, "utf8");
        for (const pattern of PATTERNS) {
          for (const match of text.matchAll(pattern)) {
            seen += 1;
            if (Number(match[1]) > MAX_PAGE_SIZE) over.push(`${path.relative(path.resolve(__dirname, "../.."), file)}: ${match[0]}`);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(10); // la guardia encuentra de verdad las peticiones (si cambia la forma de escribirlas, se actualiza aquí)
    expect(over).toEqual([]);
  });
});
