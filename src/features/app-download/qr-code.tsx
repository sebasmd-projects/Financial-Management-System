import { encodeQr } from "./qr";

const QUIET = 4;

/**
 * Un QR en SVG, sin imágenes ni scripts de terceros. Siempre negro sobre blanco (con su zona de silencio): un lector no entiende un QR
 * invertido, así que NO sigue el tema oscuro. Un texto que no cabe devuelve `null` y quien lo usa muestra su aviso.
 */
export function QrCode({ text, label, size = 192 }: { text: string; label: string; size?: number }) {
  let matrix: boolean[][];
  try {
    matrix = encodeQr(text);
  } catch {
    return null;
  }
  const n = matrix.length;
  const total = n + QUIET * 2;
  // Un solo trazo por tramo horizontal oscuro: un `<path>` en vez de cientos de `<rect>`.
  let d = "";
  matrix.forEach((row, y) => {
    let x = 0;
    while (x < n) {
      if (!row[x]) {
        x++;
        continue;
      }
      let end = x;
      while (end < n && row[end]) end++;
      d += `M${x + QUIET} ${y + QUIET}h${end - x}v1h${x - end}z`;
      x = end;
    }
  });
  return (
    <svg className="app-qr" role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${total} ${total}`} shapeRendering="crispEdges">
      <rect width={total} height={total} fill="#ffffff" />
      <path d={d} fill="#000000" />
    </svg>
  );
}
