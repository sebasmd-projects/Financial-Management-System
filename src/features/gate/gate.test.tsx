// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SessionProvider } from "@/features/session/provider";
import { createSessionStore } from "@/features/session/store";
import { mountScreen, wait, type Mounted } from "@/test/render";
import { Gate } from "./gate";

let pathname = "/es/finanzas/cuentas";
vi.mock("next/navigation", () => ({ usePathname: () => pathname, useRouter: () => ({ push: () => undefined, replace: () => undefined }) }));

let view: Mounted | null = null;
afterEach(() => {
  view?.unmount();
  view = null;
  vi.restoreAllMocks();
});

/** Sesión inválida: `/me` responde 401. Devuelve cuántas veces se pidió `/me` y cuántas se redirigió. */
async function mountAnonymous(path: string) {
  pathname = path;
  const get = vi.fn(async () => ({ ok: false as const, status: 401, code: "unauthenticated", data: undefined }));
  const replace = vi.spyOn(window.location, "replace").mockImplementation(() => undefined);
  const store = createSessionStore({ get } as never);
  view = await mountScreen(
    <SessionProvider store={store}>
      <Gate>
        <p>contenido</p>
      </Gate>
    </SessionProvider>,
    {},
  );
  await wait(80);
  return { get, replace };
}

describe("compuerta con la sesión inválida", () => {
  it("desde una pantalla de la app: UNA petición a /me y UNA redirección al inicio de sesión con la ruta de vuelta", async () => {
    const { get, replace } = await mountAnonymous("/es/finanzas/cuentas");
    expect(get).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace.mock.calls[0][0]).toBe("/es/account/login?next=%2Fes%2Ffinanzas%2Fcuentas");
  });

  it("fuera de la app (el propio inicio de sesión servido aquí) NO redirige a sí misma: era el bucle de ~10 /me por segundo", async () => {
    const { get, replace } = await mountAnonymous("/es/account/login");
    expect(get).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
    expect(view!.visible()).toContain("Te llevamos a iniciar sesión");
    // El enlace manual sigue ahí.
    expect(view!.host.querySelector("a.button")!.getAttribute("href")).toContain("/es/account/login");
  });
});

describe("compuerta y las pantallas públicas (la descarga de la app)", () => {
  it.each(["/es/finanzas/app", "/en/finance/app"])("%s sin sesión: se ve en su marco, SIN redirigir al inicio de sesión", async (path) => {
    const { replace } = await mountAnonymous(path);
    expect(replace).not.toHaveBeenCalled();
    expect(view!.visible()).toContain("contenido");
    expect(view!.host.querySelectorAll("main#contenido")).toHaveLength(1);
    expect(view!.host.querySelector(".landing__header a.button[href*='/account/login']")!.getAttribute("href")).toBe("/es/account/login?next=%2Fes%2Ffinanzas");
  });

  it("el marco público enlaza al otro idioma de la MISMA pantalla", async () => {
    await mountAnonymous("/es/finanzas/app");
    expect(view!.host.querySelector('a[hreflang="en"]')!.getAttribute("href")).toBe("/en/finance/app");
  });

  it("una pantalla privada sigue redirigiendo (la excepción es solo la de la tabla)", async () => {
    const { replace } = await mountAnonymous("/es/finanzas/perfil");
    expect(replace).toHaveBeenCalledTimes(1);
  });
});
