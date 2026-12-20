import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { encodeQr, QR_MAX_BYTES } from "./qr";

const digest = (text: string) =>
  createHash("sha256")
    .update(
      encodeQr(text)
        .map((row) => row.map((on) => (on ? "1" : "0")).join(""))
        .join("\n"),
    )
    .digest("hex");

/**
 * Las sumas son de las matrices que producen `qrcode` (Python, la referencia) con nivel M y sin borde: este generador sale IGUAL a ella, y un
 * lector real (OpenCV) decodificó cada una al texto original al escribirlas. Cubren las versiones 1, 3, 4, 6, 8 y 10 (la 7+ lleva información de versión).
 */
const REFERENCE: [string, string][] = [
  ["https://sebasmoralesd.com/es/finanzas/app", "1916ff4760cb0c9f50ba4f342253da5094acea249cd1d770e204cdf5fcb2fb90"],
  ["https://sebasmoralesd.com/en/finance/app", "ec8d0d645f73642f8cbf5e0ffbcf8edbb26cbf36b63bcdef8ade33f7638fe092"],
  ["a", "e8ab680854e4019c4ac89bd0e19dfe1f7e967f3cafd048091b3e3ec474b6f431"],
  ["x".repeat(60), "8903ac311430c993d9b007375bfcfe3c8a9735cdafc677760d013660f42b96d5"],
  [`https://example.org/${"é".repeat(40)}`, "4eaa06c7a99a850da8f2ab45eb76af01c4c450e3bc55f57f7a730148537dcd83"],
  ["y".repeat(90), "1271596c3e0decefc61c187cf2892957d5335c8f623e9137fbf3ecbe75e32018"],
  ["z".repeat(150), "dc814b4d229659681b73f09dd97364d6dd9a168aca3bb15f1ae4b799216321a5"],
  ["w".repeat(213), "9018344b2b099d5ae203d2d7c698bf6d2fc5a066f826d48e5d60ada9af203e0f"],
];

describe("generador de QR", () => {
  it.each(REFERENCE)("%s… sale igual a la referencia", (text, hash) => {
    expect(digest(text)).toBe(hash);
  });

  it("el tamaño sigue a la versión (21 + 4·(v−1)) y es cuadrado", () => {
    const m = encodeQr("https://sebasmoralesd.com/es/finanzas/app");
    expect(m).toHaveLength(29);
    expect(m.every((row) => row.length === 29)).toBe(true);
  });

  it("lleva los tres patrones de búsqueda, la temporización y el módulo oscuro fijo", () => {
    const m = encodeQr("hola");
    const n = m.length;
    for (const [x, y] of [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ]) {
      for (let i = 0; i < 7; i++) {
        expect(m[y][x + i]).toBe(true);
        expect(m[y + 6][x + i]).toBe(true);
        expect(m[y + i][x]).toBe(true);
        expect(m[y + i][x + 6]).toBe(true);
      }
      expect(m[y + 3][x + 3]).toBe(true);
      expect(m[y + 1][x + 1]).toBe(false);
    }
    for (let i = 8; i < n - 8; i++) expect(m[6][i]).toBe(i % 2 === 0);
    expect(m[n - 8][8]).toBe(true);
  });

  it("es determinista", () => {
    expect(digest("https://sebasmoralesd.com/es/finanzas/app")).toBe(digest("https://sebasmoralesd.com/es/finanzas/app"));
  });

  it("el límite son 213 bytes: uno más lanza RangeError", () => {
    expect(QR_MAX_BYTES).toBe(213);
    expect(() => encodeQr("w".repeat(213))).not.toThrow();
    expect(() => encodeQr("w".repeat(214))).toThrow(RangeError);
  });
});
