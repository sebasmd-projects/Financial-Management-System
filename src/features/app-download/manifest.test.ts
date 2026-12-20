import { describe, expect, it, vi } from "vitest";
import { androidLabel, apkPath, APP_MANIFEST_URL, fetchManifest, formatSize, parseManifest } from "./manifest";

const GOOD = { version: "0.1.0", versionCode: 7, size: 7_800_000, sha256: "a".repeat(64), minSdk: 26, date: "2026-12-20", file: "finanzas-0.1.0-7.apk" };

describe("parseManifest", () => {
  it("acepta el manifiesto que escribe build-apk.sh", () => {
    expect(parseManifest(GOOD)).toEqual(GOOD);
  });
  it("ignora campos de más (no los copia)", () => {
    expect(parseManifest({ ...GOOD, extra: "<script>" })).toEqual(GOOD);
  });
  it.each([
    ["no es un objeto", null],
    ["es una lista", [GOOD]],
    ["versión con letras", { ...GOOD, version: "0.1.0-beta" }],
    ["versionCode 0", { ...GOOD, versionCode: 0 }],
    ["versionCode decimal", { ...GOOD, versionCode: 1.5 }],
    ["versionCode como texto", { ...GOOD, versionCode: "7" }],
    ["tamaño negativo", { ...GOOD, size: -1 }],
    ["tamaño 0", { ...GOOD, size: 0 }],
    ["sha256 corto", { ...GOOD, sha256: "abc" }],
    ["sha256 en mayúsculas", { ...GOOD, sha256: "A".repeat(64) }],
    ["sha256 con un carácter fuera de hex", { ...GOOD, sha256: `${"a".repeat(63)}g` }],
    ["minSdk inverosímil", { ...GOOD, minSdk: 3 }],
    ["fecha con hora", { ...GOOD, date: "2026-12-20T10:00:00Z" }],
    ["fecha imposible", { ...GOOD, date: "2026-13-40" }],
    ["archivo que sale de /app/", { ...GOOD, file: "../x.apk" }],
    ["archivo con ruta", { ...GOOD, file: "a/finanzas-0.1.0-7.apk" }],
    ["archivo que no concuerda con la versión", { ...GOOD, file: "finanzas-0.1.0-8.apk" }],
    ["archivo de otra app", { ...GOOD, file: "otra-0.1.0-7.apk" }],
    ["falta un campo", { ...GOOD, sha256: undefined }],
  ])("lo rechaza si %s", (_name, raw) => {
    expect(parseManifest(raw)).toBeNull();
  });
});

describe("presentación", () => {
  it("el APK se baja de /app/ con el nombre del manifiesto", () => {
    expect(apkPath(GOOD)).toBe("/app/finanzas-0.1.0-7.apk");
  });
  it.each([
    [512, "es", "512 B"],
    [2048, "es", "2,0 KB"],
    [7_800_000, "es", "7,4 MB"],
    [7_800_000, "en", "7.4 MB"],
    [1024 ** 3, "en", "1.0 GB"],
  ] as const)("%d bytes (%s) → %s", (bytes, locale, text) => {
    expect(formatSize(bytes, locale)).toBe(text);
  });
  it("Android mínimo con su nombre, o solo el nivel de API si no se conoce", () => {
    expect(androidLabel(26)).toBe("Android 8.0 (API 26)");
    expect(androidLabel(34)).toBe("Android 14 (API 34)");
    expect(androidLabel(99)).toBe("API 99");
  });
});

describe("fetchManifest", () => {
  const reply = (status: number, body: string) => vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch;

  it("pide el manifiesto sin credenciales y sin guardarlo en caché del navegador", async () => {
    const fetcher = reply(200, JSON.stringify(GOOD));
    expect(await fetchManifest(fetcher)).toEqual(GOOD);
    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(APP_MANIFEST_URL);
    expect(init.credentials).toBe("omit");
    expect(init.cache).toBe("no-cache");
  });
  it("404 (no hay APK publicado) → null", async () => {
    expect(await fetchManifest(reply(404, "no"))).toBeNull();
  });
  it("JSON roto → null", async () => {
    expect(await fetchManifest(reply(200, "{no es json"))).toBeNull();
  });
  it("forma inválida → null", async () => {
    expect(await fetchManifest(reply(200, JSON.stringify({ ...GOOD, sha256: "x" })))).toBeNull();
  });
  it("sin red → null", async () => {
    expect(await fetchManifest((async () => Promise.reject(new TypeError("red"))) as typeof fetch)).toBeNull();
  });
});
