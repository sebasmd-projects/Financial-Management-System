// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MeResponse } from "@/api/types";
import { resetManifestCache } from "@/features/app-download/use-manifest";
import { click, mountScreen, wait, type Mounted } from "@/test/render";
import { MoreSheet } from "./more-sheet";
import { UserMenu } from "./user-menu";

vi.mock("next/navigation", () => ({ usePathname: () => "/es/finanzas", useRouter: () => ({ push: () => undefined, replace: () => undefined }) }));

const MANIFEST = { version: "0.1.0", versionCode: 7, size: 7_800_000, sha256: "ab12".repeat(16), minSdk: 26, date: "2026-12-20", file: "finanzas-0.1.0-7.apk" };
const WITH = { "GET /app/finanzas.json": { status: 200, json: MANIFEST } };
const WITHOUT = { "GET /app/finanzas.json": { status: 404, json: {} } };
const ME = { user: { display_name: "Ana" } } as unknown as MeResponse;

let view: Mounted | null = null;
beforeEach(() => resetManifestCache());
afterEach(() => {
  view?.unmount();
  view = null;
  vi.unstubAllGlobals();
});

describe("«Descargar la app» en el menú de la cuenta", () => {
  it("con APK publicado, el elemento va a /es/finanzas/app", async () => {
    view = await mountScreen(<UserMenu me={ME} />, WITH, "es");
    click(view.host.querySelector("button[aria-haspopup]"));
    await wait();
    const link = [...view.host.querySelectorAll("a")].find((a) => a.textContent?.includes("Descargar la app"));
    expect(link?.getAttribute("href")).toBe("/es/finanzas/app");
  });

  it("sin APK, el menú no lo trae", async () => {
    view = await mountScreen(<UserMenu me={ME} />, WITHOUT, "es");
    click(view.host.querySelector("button[aria-haspopup]"));
    await wait();
    expect(view.visible()).not.toContain("Descargar la app");
    expect(view.host.querySelector('a[href$="/app"]')).toBeNull();
  });

  it("en inglés va a /en/finance/app", async () => {
    view = await mountScreen(<UserMenu me={ME} />, WITH, "en");
    click(view.host.querySelector("button[aria-haspopup]"));
    await wait();
    expect(view.host.querySelector('a[href="/en/finance/app"]')?.textContent).toContain("Download the app");
  });
});

describe("«Descargar la app» en la hoja «Más»", () => {
  it("con APK publicado está en el pie; sin él, no", async () => {
    view = await mountScreen(<MoreSheet open={false} onClose={() => undefined} />, WITH, "es");
    expect(view.host.querySelector('.sheet__footer a[href="/es/finanzas/app"]')).not.toBeNull();
    view.unmount();
    resetManifestCache();
    view = await mountScreen(<MoreSheet open={false} onClose={() => undefined} />, WITHOUT, "es");
    expect(view.host.querySelector('.sheet__footer a[href="/es/finanzas/app"]')).toBeNull();
  });
});
