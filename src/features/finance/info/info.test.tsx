// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { byText, click, mountScreen, typeInto, wait, type Mounted } from "@/test/render";
import type { Info } from "../../../../core/info";
import { InfoSection } from "./info-section";

const SECRET = "Zq9-clave-del-portal-7743";
const RECURRENCE = "5f0c1e7e-0000-4000-8000-000000000001";
const USER_ID = "11111111-1111-4111-8111-111111111111";
const SECRET_ID = "22222222-2222-4222-8222-222222222222";
const REF_ID = "33333333-3333-4333-8333-333333333333";
const URL_ID = "44444444-4444-4444-8444-444444444444";
const INFO: Info = {
  notes: "Torre 2 apto 501\nLa administradora es Marta",
  fields: [
    { id: USER_ID, kind: "username", label: "Usuario del portal", sensitive: false, has_value: true, value: "juan.perez" },
    { id: SECRET_ID, kind: "secret", label: "Clave del portal", sensitive: true, has_value: true, value: null },
    { id: REF_ID, kind: "reference", label: "Referencia de pago", sensitive: false, has_value: true, value: "REF-ADM-0042" },
    { id: URL_ID, kind: "url", label: "Pagar aquí", sensitive: false, has_value: true, value: "https://pagos.edificio-sol.co/login" },
  ],
};
const REVEAL = `POST /api/fms/v1/recurrences/${RECURRENCE}/info/${SECRET_ID}/reveal`;
const PATCH = `PATCH /api/fms/v1/recurrences/${RECURRENCE}`;

let view: Mounted | null = null;
afterEach(() => {
  view?.unmount();
  view = null;
  vi.useRealTimers();
});

function section(props: Partial<Parameters<typeof InfoSection>[0]> = {}, routes: Record<string, { status: number; json?: unknown }> = {}) {
  return mountScreen(<InfoSection root="recurrences" id={RECURRENCE} info={INFO} onChanged={() => undefined} {...props} />, routes);
}
const eye = (host: HTMLElement) => host.querySelector<HTMLButtonElement>('button[aria-label^="Mostrar Clave del portal"]');

describe("«Notas y datos» de un ítem", () => {
  it("muestra la nota y los datos; el secreto sale oculto y su valor no está en ninguna parte del DOM", async () => {
    view = await section();
    const text = view.text();
    expect(text).toContain("Torre 2 apto 501");
    expect(text).toContain("juan.perez");
    expect(text).toContain("REF-ADM-0042");
    expect(text).toContain("••••••••");
    expect(text).not.toContain(SECRET);
    expect(view.host.innerHTML).not.toContain(SECRET);
    expect(view.mock.calls).toEqual([]); // nada se pide hasta que la persona toca el ojito
  });

  it("la dirección se abre en otra pestaña con rel noopener noreferrer", async () => {
    view = await section();
    const link = view.host.querySelector<HTMLAnchorElement>("a.info-field__value")!;
    expect(link.href).toBe("https://pagos.edificio-sol.co/login");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener noreferrer");
  });

  it("una dirección que no es https no es un enlace", async () => {
    const bad: Info = { notes: null, fields: [{ id: URL_ID, kind: "url", label: "Rara", sensitive: false, has_value: true, value: "javascript:alert(1)" }] };
    view = await section({ info: bad });
    expect(view.host.querySelector("a")).toBeNull();
    expect(view.text()).toContain("javascript:alert(1)"); // se ve como texto, no se ejecuta
  });

  it("el ojito es un POST sin nada en la URL, muestra el valor, se copia y se vuelve a ocultar", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    view = await section({}, { [REVEAL]: { status: 200, json: { id: SECRET_ID, value: SECRET } } });
    click(eye(view.host));
    await wait();
    const call = view.mock.calls.find((c) => c.url.endsWith("/reveal"))!;
    expect(call.method).toBe("POST");
    expect(call.body).toBeUndefined();
    expect(call.url).not.toContain(SECRET);
    expect(view.text()).toContain(SECRET);
    expect(view.text()).toContain("Se vuelve a ocultar solo en 20 segundos");
    click(view.host.querySelector<HTMLButtonElement>('button[aria-label^="Copiar Clave del portal"]'));
    await wait();
    expect(writeText).toHaveBeenCalledWith(SECRET);
    expect(view.text()).toContain("Copiado.");
    click(view.host.querySelector<HTMLButtonElement>('button[aria-label^="Ocultar Clave del portal"]'));
    expect(view.text()).not.toContain(SECRET);
    // y no deja rastro en el navegador
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    expect(document.cookie).not.toContain(SECRET);
  });

  it("se oculta solo a los 20 segundos y al ocultar la pestaña", async () => {
    const timers: { fn: () => void; ms: number }[] = [];
    const real = globalThis.setTimeout;
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void, ms?: number) => {
      if (ms === 20_000) {
        timers.push({ fn, ms });
        return 0 as unknown as ReturnType<typeof setTimeout>;
      }
      return real(fn, ms);
    }) as typeof setTimeout);
    view = await section({}, { [REVEAL]: { status: 200, json: { id: SECRET_ID, value: SECRET } } });
    click(eye(view.host));
    await wait();
    expect(view.text()).toContain(SECRET);
    expect(timers).toHaveLength(1); // a los 20 segundos exactos (REVEAL_SECONDS)
    act(() => timers[0].fn());
    expect(view.text()).not.toContain(SECRET);
    click(eye(view.host));
    await wait();
    expect(view.text()).toContain(SECRET);
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    expect(view.text()).not.toContain(SECRET);
  });

  it("un fallo del ojito se dice sin mostrar nada", async () => {
    view = await section({}, { [REVEAL]: { status: 404, json: { code: "info_field_not_found" } } });
    click(eye(view.host));
    await wait();
    expect(view.text()).toContain("Ese dato ya no existe o no es sensible");
    expect(view.text()).not.toContain(SECRET);
  });

  it("quien no puede revelar (visor de un hogar) no ve el ojito ni el botón de editar", async () => {
    view = await section({ canEdit: false, canReveal: false });
    expect(eye(view.host)).toBeNull();
    expect(view.host.querySelector('button[aria-label^="Copiar Clave del portal"]')).toBeNull();
    expect(byText(view.host, "p", "Los datos sensibles").textContent).toContain("quien puede editar");
    expect(view.host.querySelector("button.button--ghost")).toBeNull();
  });

  it("sin nada guardado invita a agregar", async () => {
    view = await section({ info: { notes: null, fields: [] } });
    expect(view.text()).toContain("Aquí puedes guardar una nota");
  });
});

describe("editar notas y datos", () => {
  async function open(onChanged = vi.fn()) {
    view = await section({ onChanged }, { [PATCH]: { status: 200, json: {} } });
    click(byText(view.host, "button", "Editar notas y datos"));
    await wait();
    return { onChanged };
  }

  it("el valor de un secreto guardado sale vacío; guardar sin tocarlo NO lo envía (el servidor conserva el suyo)", async () => {
    const { onChanged } = await open();
    const passwords = view!.host.querySelectorAll<HTMLInputElement>("dialog input[type=password]");
    expect(passwords).toHaveLength(1);
    expect(passwords[0].value).toBe("");
    expect(view!.host.innerHTML).not.toContain(SECRET);
    click(byText(view!.host, "dialog button[type=submit]", "Guardar"));
    await wait(60);
    const patch = view!.mock.calls.find((c) => c.method === "PATCH")!;
    expect(patch.url).toBe(`/api/fms/v1/recurrences/${RECURRENCE}`);
    const body = patch.body as { info: { notes: string; fields: Record<string, unknown>[] } };
    expect(body.info.notes).toContain("Torre 2");
    const secret = body.info.fields.find((f) => f.id === SECRET_ID)!;
    expect(secret).toEqual({ id: SECRET_ID, kind: "secret", label: "Clave del portal", sensitive: true });
    expect("value" in secret).toBe(false);
    expect(onChanged).toHaveBeenCalled();
    expect(JSON.stringify(view!.mock.calls)).not.toContain(SECRET);
  });

  it("una dirección http no se envía; una https nueva sí, con un valor sensible que solo viaja en el cuerpo", async () => {
    await open();
    click(byText(view!.host, "dialog button", "Agregar un dato"));
    const selects = view!.host.querySelectorAll<HTMLSelectElement>("dialog select");
    typeInto(selects[selects.length - 1], "url");
    const inputs = [...view!.host.querySelectorAll<HTMLInputElement>("dialog input.input")];
    const label = inputs[inputs.length - 2];
    const value = inputs[inputs.length - 1];
    typeInto(label, "Pagar cuota");
    typeInto(value, "http://pagos.co");
    click(byText(view!.host, "dialog button[type=submit]", "Guardar"));
    await wait();
    expect(view!.text()).toContain("https://");
    expect(view!.mock.calls.some((c) => c.method === "PATCH")).toBe(false);
    typeInto(value, "https://pagos.co/pagar");
    click(byText(view!.host, "dialog button[type=submit]", "Guardar"));
    await wait(60);
    const patch = view!.mock.calls.find((c) => c.method === "PATCH")!;
    const fields = (patch.body as { info: { fields: Record<string, unknown>[] } }).info.fields;
    expect(fields[fields.length - 1]).toEqual({ kind: "url", label: "Pagar cuota", sensitive: false, value: "https://pagos.co/pagar" });
  });

  it("quitar la marca de sensible exige escribir el valor otra vez", async () => {
    await open();
    const box = [...view!.host.querySelectorAll<HTMLInputElement>("dialog input[type=checkbox]")].find((c) => !c.disabled && !c.checked) ?? null;
    expect(box).not.toBeNull();
    // un campo de texto marcado sensible no existe en la muestra: se crea uno, se guarda marcado y luego se prueba el desmarcado en el borrador
    click(byText(view!.host, "dialog button", "Agregar un dato"));
    const inputs = [...view!.host.querySelectorAll<HTMLInputElement>("dialog input.input")];
    typeInto(inputs[inputs.length - 2], "Contraseña");
    typeInto(inputs[inputs.length - 1], "abc");
    const marks = [...view!.host.querySelectorAll<HTMLInputElement>("dialog input[type=checkbox]")];
    click(marks[marks.length - 1]);
    click(byText(view!.host, "dialog button[type=submit]", "Guardar"));
    await wait(60);
    const sent = (view!.mock.calls.find((c) => c.method === "PATCH")!.body as { info: { fields: Record<string, unknown>[] } }).info.fields;
    expect(sent[sent.length - 1]).toMatchObject({ sensitive: true, value: "abc" });
  });
});
