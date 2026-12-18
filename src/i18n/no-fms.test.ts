import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "./dictionaries/en";
import { es } from "./dictionaries/es";

/**
 * «FMS» es el nombre interno del proyecto: a la persona se le dice «gestor financiero» / «finance manager» (o «Finanzas»). Esta prueba
 * falla si una cadena que se ve (los diccionarios es/en, los títulos de pantalla incluidos, o un texto escrito a mano en un componente)
 * trae la sigla. Los identificadores (`FMS_API`), las rutas (`/api/fms/`) y los comentarios no cuentan.
 */
const SIGLA = /\bFMS\b/;

function strings(value: unknown, path = ""): { path: string; text: string }[] {
  if (typeof value === "string") return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !full.includes("/test/") ? [full] : [];
  });
}

/** Las cadenas y el texto JSX de una línea de código (sin comentarios de línea ni de bloque). */
function visibleText(line: string): string[] {
  const trimmed = line.trim();
  if (/^(\/\/|\/\*|\*)/.test(trimmed)) return [];
  const found: string[] = [];
  for (const match of line.matchAll(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g)) found.push(match[0]);
  for (const match of line.matchAll(/>([^<>{}]*)</g)) found.push(match[1]);
  return found;
}

describe("la sigla FMS no se le muestra a nadie", () => {
  it.each([
    ["español", es],
    ["inglés", en],
  ])("el diccionario en %s (títulos de pantalla, avisos, errores) no la lleva", (_name, dict) => {
    expect(strings(dict).filter((entry) => SIGLA.test(entry.text)).map((entry) => entry.path)).toEqual([]);
  });

  it("ningún texto escrito a mano en un componente la lleva", () => {
    const offenders: string[] = [];
    for (const file of sources("src")) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          if (visibleText(line).some((text) => SIGLA.test(text))) offenders.push(`${file}:${index + 1}`);
        });
    }
    expect(offenders).toEqual([]);
  });
});
