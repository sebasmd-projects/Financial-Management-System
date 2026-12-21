// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountScreen, wait, type Mounted } from "@/test/render";
import { AppDownloadLink } from "./app-download-link";
import { AppDownloadScreen } from "./app-download-screen";
import { resetManifestCache } from "./use-manifest";

vi.mock("next/navigation", () => ({ usePathname: () => "/es/finanzas/app", useRouter: () => ({ push: () => undefined, replace: () => undefined }) }));

const MANIFEST = { version: "0.1.0", versionCode: 7, size: 7_800_000, sha256: "ab12".repeat(16), minSdk: 26, date: "2026-12-20", file: "finanzas-0.1.0-7.apk" };
const WITH = { "GET /app/finanzas.json": { status: 200, json: MANIFEST } };
const WITHOUT = { "GET /app/finanzas.json": { status: 404, json: { code: "not_found" } } };

let view: Mounted | null = null;
beforeEach(() => resetManifestCache());
afterEach(() => {
  view?.unmount();
  view = null;
  vi.unstubAllGlobals();
});

describe("pantalla de descarga con un APK publicado", () => {
  it("botón de descarga al APK, y versión, tamaño, fecha, Android mínimo y SHA-256 (es)", async () => {
    view = await mountScreen(<AppDownloadScreen />, WITH, "es");
    const button = view.host.querySelector<HTMLAnchorElement>("a.button--primary")!;
    expect(button.textContent).toContain("Descargar para Android");
    expect(button.getAttribute("href")).toBe("/app/finanzas-0.1.0-7.apk");
    expect(button.getAttribute("download")).toBe("finanzas-0.1.0-7.apk");
    const text = view.visible();
    expect(text).toContain("0.1.0");
    expect(text).toContain("7,4 MB");
    expect(text).toContain("20/12/2026");
    expect(text).toContain("Android 8.0 (API 26) o superior");
    expect(view.host.querySelector("code")!.textContent).toBe(MANIFEST.sha256);
    expect(text).toContain("Instalar apps desconocidas");
    expect(text).not.toMatch(/\bFMS\b/);
  });

  it("en inglés: textos y tamaño con punto", async () => {
    view = await mountScreen(<AppDownloadScreen />, WITH, "en");
    const text = view.visible();
    expect(view.host.querySelector("a.button--primary")!.textContent).toContain("Download for Android");
    expect(text).toContain("7.4 MB");
    expect(text).toContain("Android 8.0 (API 26) or later");
    expect(text).toContain("How to install it");
    expect(text).not.toMatch(/\bFMS\b/);
  });

  it("un QR accesible con la dirección de ESTA página (la del navegador)", async () => {
    view = await mountScreen(<AppDownloadScreen />, WITH, "es");
    const qr = view.host.querySelector("svg.app-qr")!;
    expect(qr.getAttribute("role")).toBe("img");
    expect(qr.getAttribute("aria-label")).toBe("Código QR con la dirección de esta página");
    expect(qr.querySelector("path")!.getAttribute("d")!.length).toBeGreaterThan(100);
    expect(view.visible()).toContain(`${window.location.origin}/es/finanzas/app`);
  });

  it("un solo h1, y la lista de pasos es una lista ordenada", async () => {
    view = await mountScreen(<AppDownloadScreen />, WITH, "es");
    expect(view.host.querySelectorAll("h1")).toHaveLength(1);
    expect(view.host.querySelectorAll("ol.app-steps > li")).toHaveLength(4);
  });
});

describe("pantalla de descarga sin APK", () => {
  it.each([
    ["404", WITHOUT],
    ["manifiesto inválido", { "GET /app/finanzas.json": { status: 200, json: { ...MANIFEST, sha256: "no" } } }],
    ["JSON roto", { "GET /app/finanzas.json": { status: 200, body: "{x" } }],
  ])("%s: lo dice y no ofrece ningún enlace de descarga ni QR", async (_name, routes) => {
    view = await mountScreen(<AppDownloadScreen />, routes, "es");
    expect(view.visible()).toContain("Aún no hay una versión para descargar");
    expect(view.host.querySelector("a[download]")).toBeNull();
    expect(view.host.querySelector('a[href*=".apk"]')).toBeNull();
    expect(view.host.querySelector("svg.app-qr")).toBeNull();
  });
});

describe("el enlace «Descargar la app» de los menús", () => {
  it("aparece con un APK publicado, con el destino de la pantalla", async () => {
    view = await mountScreen(<AppDownloadLink href="/es/finanzas/app" label="Descargar la app" />, WITH, "es");
    const link = view.host.querySelector("a")!;
    expect(link.getAttribute("href")).toBe("/es/finanzas/app");
    expect(link.textContent).toContain("Descargar la app");
  });

  it("sin APK no pinta nada (ni un enlace roto ni un hueco)", async () => {
    view = await mountScreen(<AppDownloadLink href="/es/finanzas/app" label="Descargar la app" />, WITHOUT, "es");
    await wait(30);
    expect(view.host.innerHTML).toBe("");
  });

  it("mientras pregunta tampoco pinta nada, y pide el manifiesto UNA vez aunque haya varios enlaces", async () => {
    view = await mountScreen(
      <>
        <AppDownloadLink href="/a" label="uno" />
        <AppDownloadLink href="/b" label="dos" />
      </>,
      WITH,
      "es",
    );
    expect(view.host.querySelectorAll("a")).toHaveLength(2);
    expect(view.mock.calls.filter((call) => call.url === "/app/finanzas.json")).toHaveLength(1);
  });
});
