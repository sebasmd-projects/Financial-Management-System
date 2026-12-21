/**
 * El APK de la app Android y su manifiesto. nginx los sirve desde un directorio del servidor (`/app/`, ver `DEPLOYMENT.md` del CV, §41):
 * el APK con el nombre `finanzas-<versión>-<versionCode>.apk` (inmutable) y `finanzas.json` (sin caché) con lo que la página muestra.
 * Lo escribe `mobile/scripts/build-apk.sh`; aquí solo se LEE y se valida. Nada de esto es financiero ni personal.
 */

/** Dónde cuelga todo (mismo origen). El manifiesto se pide desde el navegador: si no hay APK publicado, responde 404 y la app no muestra el enlace. */
export const APP_DIR = "/app";
export const APP_MANIFEST_URL = `${APP_DIR}/finanzas.json`;

export interface AppManifest {
  /** Versión visible (`0.1.0`). */
  version: string;
  /** El `versionCode` de Android (entero creciente). */
  versionCode: number;
  /** Tamaño del APK en bytes. */
  size: number;
  /** SHA-256 del APK, en minúsculas. */
  sha256: string;
  /** Nivel de API mínimo de Android (`minSdk`). */
  minSdk: number;
  /** Fecha de la compilación, `AAAA-MM-DD` (hora de Bogotá). */
  date: string;
  /** Nombre del archivo dentro de `/app/`. */
  file: string;
}

const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const DATE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const FILE = /^finanzas-\d{1,4}\.\d{1,4}\.\d{1,4}-\d{1,9}\.apk$/;

const isInt = (value: unknown, min: number, max: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

/**
 * Valida el JSON del manifiesto. Devuelve `null` ante CUALQUIER irregularidad (un campo que falta, un tipo equivocado, un nombre de archivo
 * que se sale de `/app/`): la página dice «no hay versión» en vez de ofrecer un enlace roto o una suma de comprobación inventada.
 */
export function parseManifest(raw: unknown): AppManifest | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const m = raw as Record<string, unknown>;
  const { version, versionCode, size, sha256, minSdk, date, file } = m;
  if (typeof version !== "string" || !VERSION.test(version)) return null;
  if (!isInt(versionCode, 1, 2_100_000_000)) return null;
  if (!isInt(size, 1, 2 ** 31)) return null;
  if (typeof sha256 !== "string" || !SHA256.test(sha256)) return null;
  if (!isInt(minSdk, 21, 99)) return null;
  if (typeof date !== "string" || !DATE.test(date)) return null;
  // El nombre decide la URL de descarga: solo el que sigue la plantilla y concuerda con la versión y el código del propio manifiesto.
  if (typeof file !== "string" || !FILE.test(file) || file !== `finanzas-${version}-${versionCode}.apk`) return null;
  return { version, versionCode, size, sha256, minSdk, date, file };
}

/** La dirección relativa de descarga del APK. */
export function apkPath(manifest: AppManifest): string {
  return `${APP_DIR}/${manifest.file}`;
}

/** `7,4 MB` / `7.4 MB` (base 1024, un decimal). No es dinero: un número normal basta. */
export function formatSize(bytes: number, locale: "es" | "en"): string {
  const units = ["B", "KB", "MB", "GB"];
  let unit = 0;
  while (bytes >= 1024 ** (unit + 1) && unit < units.length - 1) unit++;
  if (unit === 0) return `${bytes} B`;
  // Décimas con enteros (sin `toFixed`: la regla del repositorio es no formatear con `Number`, y aquí tampoco hace falta).
  const tenths = Math.round((bytes * 10) / 1024 ** unit);
  const text = `${Math.floor(tenths / 10)}${locale === "es" ? "," : "."}${tenths % 10}`;
  return `${text} ${units[unit]}`;
}

const ANDROID_NAMES: Record<number, string> = {
  21: "5.0",
  22: "5.1",
  23: "6.0",
  24: "7.0",
  25: "7.1",
  26: "8.0",
  27: "8.1",
  28: "9",
  29: "10",
  30: "11",
  31: "12",
  32: "12L",
  33: "13",
  34: "14",
  35: "15",
  36: "16",
};

/** `Android 8.0 (API 26)`; para un nivel que no está en la tabla, solo el nivel de API. */
export function androidLabel(minSdk: number): string {
  const name = ANDROID_NAMES[minSdk];
  return name ? `Android ${name} (API ${minSdk})` : `API ${minSdk}`;
}

export type ManifestState = { kind: "loading" } | { kind: "none" } | { kind: "ready"; manifest: AppManifest };

/** Pide el manifiesto. Cualquier fallo (404, red, JSON roto, forma inválida) es «no hay APK»: nunca un error que se le enseñe a la persona. */
export async function fetchManifest(fetcher: typeof fetch = fetch): Promise<AppManifest | null> {
  try {
    const response = await fetcher(APP_MANIFEST_URL, { cache: "no-cache", credentials: "omit", headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    return parseManifest(await response.json());
  } catch {
    return null;
  }
}
