/**
 * Un generador de códigos QR sin dependencias: modo de bytes (UTF-8), corrección de errores M (~15 %), versiones 1 a 10 (hasta 213 bytes),
 * suficiente para una dirección del sitio. Sigue ISO/IEC 18004: patrones de función, relleno, Reed-Solomon sobre GF(256), las 8 máscaras con
 * su penalización y la información de formato y versión. `qr.test.ts` lo compara con una implementación de referencia y con un lector real.
 */

/** Una matriz cuadrada de módulos: `true` es oscuro. */
export type QrMatrix = boolean[][];

// Por versión (1..10), nivel M: [palabras de corrección por bloque, bloques del grupo 1, datos por bloque del grupo 1, bloques del grupo 2, datos por bloque del grupo 2].
const BLOCKS_M: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [10, 1, 16, 0, 0],
  [16, 1, 28, 0, 0],
  [26, 1, 44, 0, 0],
  [18, 2, 32, 0, 0],
  [24, 2, 43, 0, 0],
  [16, 4, 27, 0, 0],
  [18, 4, 31, 0, 0],
  [22, 2, 38, 2, 39],
  [22, 3, 36, 2, 37],
  [26, 4, 43, 1, 44],
];
const ALIGNMENT: ReadonlyArray<readonly number[]> = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function generator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= mul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function remainder(data: readonly number[], degree: number): number[] {
  const gen = generator(degree);
  const result = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ result[0];
    result.shift();
    result.push(0);
    for (let i = 0; i < degree; i++) result[i] ^= mul(gen[i + 1], factor);
  }
  return result;
}

const dataCapacity = (version: number) => {
  const [, g1, d1, g2, d2] = BLOCKS_M[version - 1];
  return g1 * d1 + g2 * d2;
};

/** Bytes máximos que caben (modo bytes, nivel M, versión 10). */
export const QR_MAX_BYTES = dataCapacity(10) - 3;

function bch(value: number, poly: number, bits: number): number {
  let v = value << bits;
  const top = 31 - Math.clz32(poly);
  for (let i = 31 - Math.clz32(v); i >= top; i--) if (v & (1 << i)) v ^= poly << (i - top);
  return (value << bits) | v;
}

function buildCodewords(bytes: Uint8Array, version: number): number[] {
  const capacity = dataCapacity(version);
  const bits: number[] = [];
  const push = (value: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

  const [eccLen, g1, d1, g2, d2] = BLOCKS_M[version - 1];
  const blocks: number[][] = [];
  let offset = 0;
  for (let i = 0; i < g1 + g2; i++) {
    const size = i < g1 ? d1 : d2;
    blocks.push(data.slice(offset, offset + size));
    offset += size;
  }
  const ecc = blocks.map((block) => remainder(block, eccLen));
  const out: number[] = [];
  for (let i = 0; i < Math.max(d1, d2); i++) for (const block of blocks) if (i < block.length) out.push(block[i]);
  for (let i = 0; i < eccLen; i++) for (const block of ecc) out.push(block[i]);
  return out;
}

interface Grid {
  size: number;
  dark: boolean[][];
  fn: boolean[][];
}

function setFn(grid: Grid, x: number, y: number, dark: boolean) {
  grid.dark[y][x] = dark;
  grid.fn[y][x] = true;
}

function drawFunctionPatterns(grid: Grid, version: number) {
  const { size } = grid;
  for (let i = 0; i < size; i++) {
    setFn(grid, 6, i, i % 2 === 0);
    setFn(grid, i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ]) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        setFn(grid, x, y, d !== 2 && d !== 4);
      }
  }
  const centers = ALIGNMENT[version - 1];
  for (const cy of centers)
    for (const cx of centers) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setFn(grid, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  // Reserva las zonas de formato y versión (se rellenan después) y el módulo oscuro fijo.
  for (let i = 0; i < 9; i++) {
    if (i === 6) continue; // el patrón de temporización sigue siendo el de la fila y la columna 6
    setFn(grid, 8, i, false);
    setFn(grid, i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    setFn(grid, size - 1 - i, 8, false);
    setFn(grid, 8, size - 1 - i, false);
  }
  setFn(grid, 8, size - 8, true);
  if (version >= 7) {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) {
        setFn(grid, size - 11 + j, i, false);
        setFn(grid, i, size - 11 + j, false);
      }
  }
}

function drawFormat(grid: Grid, mask: number) {
  const { size } = grid;
  const bits = bch(mask, 0x537, 10) ^ 0x5412; // nivel M = 00, luego la máscara
  const bit = (i: number) => ((bits >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) setFn(grid, 8, i, bit(i));
  setFn(grid, 8, 7, bit(6));
  setFn(grid, 8, 8, bit(7));
  setFn(grid, 7, 8, bit(8));
  for (let i = 9; i < 15; i++) setFn(grid, 14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) setFn(grid, size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) setFn(grid, 8, size - 15 + i, bit(i));
  setFn(grid, 8, size - 8, true);
}

function drawVersion(grid: Grid, version: number) {
  if (version < 7) return;
  const { size } = grid;
  const bits = bch(version, 0x1f25, 12);
  for (let i = 0; i < 18; i++) {
    const on = ((bits >>> i) & 1) === 1;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFn(grid, a, b, on);
    setFn(grid, b, a, on);
  }
}

function placeData(grid: Grid, codewords: readonly number[]) {
  const { size } = grid;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!grid.fn[y][x] && i < codewords.length * 8) {
          grid.dark[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
          i++;
        }
      }
  }
}

const MASKS: ReadonlyArray<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function applyMask(grid: Grid, mask: number) {
  for (let y = 0; y < grid.size; y++) for (let x = 0; x < grid.size; x++) if (!grid.fn[y][x] && MASKS[mask](x, y)) grid.dark[y][x] = !grid.dark[y][x];
}

function penalty(dark: boolean[][]): number {
  const size = dark.length;
  let score = 0;
  const lines: boolean[][] = [];
  for (let i = 0; i < size; i++) {
    lines.push(dark[i]);
    lines.push(dark.map((row) => row[i]));
  }
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    // Patrón 1:1:3:1:1 con 4 claros a un lado.
    for (let i = 0; i + 11 <= size; i++) {
      const w = line.slice(i, i + 11);
      const a = [true, false, true, true, true, false, true, false, false, false, false];
      const b = [false, false, false, false, true, false, true, true, true, false, true];
      if (w.every((v, k) => v === a[k]) || w.every((v, k) => v === b[k])) score += 40;
    }
  }
  for (let y = 0; y < size - 1; y++)
    for (let x = 0; x < size - 1; x++) {
      const c = dark[y][x];
      if (c === dark[y][x + 1] && c === dark[y + 1][x] && c === dark[y + 1][x + 1]) score += 3;
    }
  const total = size * size;
  const on = dark.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
  score += Math.floor(Math.abs(on * 20 - total * 10) / total) * 10; // 10 puntos por cada 5 % de desvío del 50 %
  return score;
}

/** El QR de un texto. Lanza `RangeError` si no cabe (más de `QR_MAX_BYTES` bytes en UTF-8). */
export function encodeQr(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  let version = 1;
  while (version <= 10 && bytes.length > dataCapacity(version) - (version < 10 ? 2 : 3)) version++;
  if (version > 10) throw new RangeError(`El texto no cabe en un QR de versión 10 (${bytes.length} bytes)`);
  const size = version * 4 + 17;
  const grid: Grid = { size, dark: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)), fn: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)) };
  drawFunctionPatterns(grid, version);
  placeData(grid, buildCodewords(bytes, version));
  let best: { mask: number; score: number } | null = null;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(grid, mask);
    drawFormat(grid, mask);
    const score = penalty(grid.dark);
    if (best === null || score < best.score) best = { mask, score };
    applyMask(grid, mask); // deshace
  }
  applyMask(grid, best!.mask);
  drawFormat(grid, best!.mask);
  drawVersion(grid, version);
  return grid.dark;
}
