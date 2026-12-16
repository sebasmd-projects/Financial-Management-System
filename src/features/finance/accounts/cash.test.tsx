// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { byText, click, mountScreen, typeInto, wait, type Mounted } from "@/test/render";
import { disambiguate } from "../helpers";
import { AccountDetail } from "./account-detail";
import { AccountRow, AccountsScreen } from "./accounts-screen";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => undefined, replace: () => undefined }), usePathname: () => "/es/finanzas" }));

// «Efectivo no debería de tener cuenta, solo ser efectivo» (propietario, 2026-12): sin banco, sin últimos dígitos, sin 4x1000, sin extracto.
const NEQUI = { id: 21, code: "nequi", name: "Nequi", kind: "wallet" };
const base = { type: "asset", currency: "COP", posted_balance: "50000", projected_balance: "50000", status: "active", is_default: false, liquid: true, info: null };
const CASH = { ...base, id: "cash-1", name: "Efectivo", kind: "cash", institution: null, last4: null, gmf_exempt: false };
const BANK = { ...base, id: "bank-1", name: "Nu", kind: "savings", institution: NEQUI, last4: "2395", gmf_exempt: true };
const page = (results: unknown[]) => ({ status: 200, json: { count: results.length, page: 1, page_size: 100, results } });

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  vi.unstubAllGlobals();
});

const labels = (host: HTMLElement): string[] => [...host.querySelectorAll("label")].map((l) => l.textContent ?? "");
const has = (host: HTMLElement, text: string) => labels(host).some((l) => l.includes(text));

async function openForm(accounts: unknown[], extra: Record<string, { status: number; json?: unknown }> = {}) {
  mounted = await mountScreen(<AccountsScreen tab="todas" />, { "GET /api/fms/v1/accounts?page_size=100": page(accounts), "GET /api/fms/v1/institutions": { status: 200, json: [NEQUI] }, ...extra });
  click(byText(mounted.host, "button", "Agregar cuenta"));
  await wait();
  return mounted;
}
const kindSelect = (host: HTMLElement) => [...host.querySelectorAll<HTMLSelectElement>("select")].find((s) => [...s.options].some((o) => o.value === "cash"))!;

describe("crear una cuenta de efectivo", () => {
  it("un ahorro pide banco, últimos dígitos y 4x1000; efectivo no pide ninguno", async () => {
    const m = await openForm([]);
    expect(has(m.host, "Institución") && has(m.host, "Últimos 4") && has(m.host, "4x1000")).toBe(true);
    typeInto(kindSelect(m.host), "cash");
    await wait();
    expect(has(m.host, "Institución")).toBe(false);
    expect(has(m.host, "Últimos 4")).toBe(false);
    expect(has(m.host, "4x1000")).toBe(false);
    expect(has(m.host, "Saldo inicial")).toBe(true);
  });

  it("lo que se escribió antes de elegir efectivo no viaja: el POST lleva solo nombre, tipo y saldo", async () => {
    const m = await openForm([], { "POST /api/fms/v1/accounts": { status: 201, json: CASH } });
    const inputs = () => [...m.host.querySelectorAll<HTMLInputElement>("input")];
    typeInto(inputs().find((i) => i.labels?.[0]?.textContent?.includes("Últimos 4"))!, "1234");
    typeInto([...m.host.querySelectorAll<HTMLSelectElement>("select")].find((s) => [...s.options].some((o) => o.value === "21"))!, "21");
    typeInto(kindSelect(m.host), "cash");
    await wait();
    typeInto(inputs().find((i) => i.labels?.[0]?.textContent?.includes("Nombre"))!, "Efectivo");
    click(byText(m.host, "button", "Crear cuenta"));
    await wait();
    const post = m.mock.calls.find((c) => c.method === "POST" && c.url.endsWith("/accounts"))!;
    expect(post.body).toMatchObject({ name: "Efectivo", kind: "cash" });
    expect(post.body).not.toHaveProperty("institution_id");
    expect(post.body).not.toHaveProperty("last4");
    expect(post.body).toHaveProperty("gmf_exempt", false);
  });
});

describe("ver una cuenta de efectivo", () => {
  it("la fila no muestra banco ni últimos dígitos aunque el dato viejo los tenga; la de un banco sí", async () => {
    mounted = await mountScreen(
      <>
        <AccountRow account={{ ...CASH, institution: NEQUI, last4: "9999" } as never} />
        <AccountRow account={BANK as never} />
      </>,
      {},
    );
    const rows = [...mounted.host.querySelectorAll("a")].map((a) => a.textContent ?? "");
    expect(rows[0]).toContain("Efectivo");
    expect(rows[0]).not.toMatch(/9999|Nequi|••••/);
    expect(rows[1]).toMatch(/2395/);
    expect(rows[1]).toContain("Nequi");
  });

  it("el detalle no ofrece 4x1000, banco, últimos dígitos ni conciliar con el extracto", async () => {
    mounted = await mountScreen(<AccountDetail id="cash-1" />, { "GET /api/fms/v1/accounts/cash-1": { status: 200, json: { ...CASH, institution: NEQUI, last4: "9999", gmf_exempt: true } } });
    const text = mounted.visible();
    expect(text).toContain("Efectivo");
    expect(text).not.toMatch(/9999|Nequi|Institución|Últimos|4x1000|Conciliar/);
    expect(mounted.host.querySelector('input[type="checkbox"]')).toBeNull();
    expect(mounted.host.querySelector('a[href*="conciliar"]')).toBeNull();
  });

  it("el detalle de un banco sigue con todo eso", async () => {
    mounted = await mountScreen(<AccountDetail id="bank-1" />, { "GET /api/fms/v1/accounts/bank-1": { status: 200, json: BANK } });
    const text = mounted.visible();
    for (const part of [/Nequi/, /2395/, /4x1000/, /Conciliar/]) expect(text).toMatch(part);
  });

  it("editar el efectivo solo cambia el nombre (sin últimos dígitos)", async () => {
    mounted = await mountScreen(<AccountDetail id="cash-1" />, { "GET /api/fms/v1/accounts/cash-1": { status: 200, json: CASH } });
    click(byText(mounted.host, "button", "Editar"));
    await wait();
    expect(has(mounted.host, "Últimos")).toBe(false);
    expect(has(mounted.host, "Nombre")).toBe(true);
  });

  it("los nombres repetidos no ponen «••dígitos» al efectivo", () => {
    const out = disambiguate([{ name: "Caja", kind: "cash", last4: "1111" }, { name: "Caja", kind: "savings", last4: "2222" }]);
    expect(out.map((a) => a.name)).toEqual(["Caja · Efectivo", "Caja · Ahorros ••2222"]);
  });
});
