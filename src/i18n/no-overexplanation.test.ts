import { describe, expect, it } from "vitest";
import { en } from "./dictionaries/en";
import { es } from "./dictionaries/es";

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

/** Decisión del propietario (2026-12-18): «sobra, no es necesaria tanta sobreexplicación». Estos textos no vuelven a las pantallas. */
const REMOVED = [
  "Nada se confirma solo, salvo las reglas que tú aceptaste",
  "Divide una compra con otras personas",
  "El archivo se lee solo para enviarlo",
  "Los archivos con fórmulas o macros",
  "Se reutilizan solos cuando el título",
  "Los simuladores calculan y comparan",
  "Objetivos mayores:",
  "Cada cambio de tus datos financieros, tuyo o de un administrador",
  "Lo que eliminas se queda aquí 30 días",
  "Un ZIP con todos tus datos",
  "Las copias de seguridad cifradas hechas antes de hoy",
  "Algunos bancos mandan el extracto en un PDF",
  "Así como puedes borrar todo",
  "Esta pantalla llega pronto",
  "Nothing is confirmed on its own, except the rules you accepted",
  "Split a purchase with other people",
  "The file is read only to send it",
  "Files with formulas or macros",
  "Simulators calculate and compare",
  "Everything you delete stays here for 30 days",
];

describe("sin sobreexplicación", () => {
  it("los párrafos de introducción que el propietario quitó no están en ningún diccionario", () => {
    const all = [...strings(es), ...strings(en)];
    for (const removed of REMOVED) expect(all.filter((text) => text.includes(removed)), removed).toEqual([]);
  });
});
