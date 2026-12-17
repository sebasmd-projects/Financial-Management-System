// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Account, ImportPreview, ImportPreviewRow } from "@/api/models";
import { mountScreen, typeInto, type Mounted } from "@/test/render";
import { buildUpload, canTransfer, isInbound, needsDestination, storedAs, tally, transfersBody, uploadFingerprint } from "./logic";
import { ReviewStep } from "./review-step";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/es/finanzas/cuentas/importar", useSearchParams: () => new URLSearchParams() }));

const row = (number: number, extra: Partial<ImportPreviewRow>): ImportPreviewRow => ({
  number, date: "2026-11-12", amount: "-200000.00", description: "RETIRO CAJERO BANCOLOMBIA", reference: "", match: "new", candidate_id: null, action: "import",
  counterparty: null, identifier: null, identifier_hint: null, recurrence: null, category_id: null, transfer_reason: "", transfer_to_id: null, transfer_from_id: null, kind: null, installments: null, period_start: null, period_end: null,
  refund_of_id: null, refund_of_row: null, counter_account: null, issue: "", validity: "valid", reasons: [], ...extra,
});
const preview = (rows: ImportPreviewRow[]): ImportPreview => ({
  kind: "csv", needs_mapping: false, headers: [], sample: [], mapping: null, mapping_source: "saved", suggested_mapping: null,
  rows, recurrence_suggestions: [], errors: [], notes: [], meta: {}, counts: { new: rows.length },
  summary: { rows_read: rows.length, valid: rows.length, warnings: 0, errors: 0 }, target: "account", card: null, sign_detected: null, sign_used: null, kind_counts: {},
} as ImportPreview);
const account = (id: string, name: string, kind: string): Account => ({ id, name, kind, type: "asset", status: "active" }) as Account;
const ACCOUNTS = [account("src", "Ahorros", "savings"), account("cash", "Efectivo", "cash"), account("nq", "Nequi", "wallet")];

let view: Mounted | null = null;
afterEach(() => {
  view?.unmount();
  view = null;
});
const COUNTERPARTIES = { "GET /api/fms/v1/counterparties?page_size=100": { status: 200, json: { count: 0, page: 1, page_size: 100, results: [] } } };

describe("lógica de transferencias del extracto", () => {
  it("lo nuevo, salga o entre, se puede importar como transferencia; el cuerpo lleva cadenas, nunca montos", () => {
    expect(canTransfer(row(1, {}))).toBe(true);
    expect(canTransfer(row(1, { amount: "5000.00" }))).toBe(true);
    expect(isInbound(row(1, { amount: "5000.00" }))).toBe(true);
    expect(isInbound(row(1, {}))).toBe(false);
    expect(canTransfer(row(1, { match: "matches_pending" }))).toBe(false);
    expect(canTransfer(row(1, { match: "matches_other_leg" }))).toBe(false); // sin elección, se funde sola
    expect(canTransfer(row(1, { match: "matches_other_leg" }), true)).toBe(true); // con lo elegido, se puede cambiar
    expect(needsDestination(row(1, { issue: "transfer_destination_required" }))).toBe(true);
    expect(transfersBody(new Map())).toBeNull();
    expect(transfersBody(new Map([[2, "cash"], [3, ""]]))).toEqual({ "2": "cash", "3": "" });
    const file = new File(["x"], "e.csv");
    const form = buildUpload({ file, accountId: "src", mapping: null, transfers: new Map([[2, "cash"]]) });
    expect(form.get("transfers")).toBe(JSON.stringify({ "2": "cash" }));
    expect(buildUpload({ file, accountId: "src", mapping: null }).get("transfers")).toBeNull();
    expect(JSON.stringify(uploadFingerprint({ file, accountId: "src", mapping: null, transfers: new Map([[2, "cash"]]) }))).toContain('"transfers":{"2":"cash"}');
  });
  it("una fila con destino se guarda como transferencia, no como egreso; una fundida se cuenta aparte", () => {
    const withdrawal = row(2, { transfer_reason: "cash_withdrawal", transfer_to_id: "cash" });
    expect(storedAs(withdrawal, new Map())).toBe("transfer");
    expect(storedAs(row(3, {}), new Map())).toBe("expense");
    expect(storedAs(row(3, { amount: "5000.00", transfer_reason: "user", transfer_from_id: "nq" }), new Map())).toBe("transfer"); // entra: viene de otra cuenta
    expect(storedAs(row(3, { amount: "5000.00" }), new Map())).toBe("income");
    const merged = row(4, { match: "matches_other_leg", action: "merge", amount: "75000.00" });
    expect(storedAs(merged, new Map())).toBe("merge");
    expect(tally([withdrawal, merged], new Map())).toEqual({ import: 1, confirm: 0, link: 0, merge: 1, skip: 0 });
  });
});

describe("vista previa: «Importar como»", () => {
  it("un retiro de cajero ya viene como transferencia a la cuenta de efectivo; elegir otra cuenta o «Movimiento normal» avisa al padre", async () => {
    const onTransfer = vi.fn();
    const rows = [row(2, { transfer_reason: "cash_withdrawal", transfer_to_id: "cash", category_id: null })];
    view = await mountScreen(<ReviewStep preview={preview(rows)} choices={new Map()} onToggle={() => undefined} accounts={ACCOUNTS} source="src" onTransfer={onTransfer} />, COUNTERPARTIES);
    expect(view.visible()).toContain("Se guardará como una transferencia confirmada (no es un gasto)");
    const select = document.querySelector<HTMLSelectElement>("[data-testid=transfer-2]")!;
    expect(select.value).toBe("cash");
    expect([...select.options].map((o) => o.value)).toEqual(["", "cash", "nq"]); // sin el propio origen
    typeInto(select, "nq");
    expect(onTransfer).toHaveBeenCalledWith(expect.objectContaining({ number: 2 }), "nq");
    typeInto(select, "");
    expect(onTransfer).toHaveBeenLastCalledWith(expect.objectContaining({ number: 2 }), "");
  });

  it("sin cuenta de efectivo que elegir, la fila exige destino: no se puede incluir y se dice por qué", async () => {
    const rows = [row(2, { transfer_reason: "cash_withdrawal", transfer_to_id: null, issue: "transfer_destination_required", action: "skip", validity: "warning" })];
    view = await mountScreen(<ReviewStep preview={preview(rows)} choices={new Map()} onToggle={() => undefined} accounts={ACCOUNTS} source="src" onTransfer={() => undefined} />, COUNTERPARTIES);
    expect(view.visible()).toContain("Un retiro de efectivo no es un gasto: elige a qué cuenta pasó la plata.");
    expect(view.visible()).toContain("Elige la cuenta destino");
    expect(document.querySelector<HTMLInputElement>("input[type=checkbox]")!.disabled).toBe(true);
  });

  it("lo que entra ofrece «Importar como» con el ORIGEN: «Transferencia desde…»; el servidor devuelve el origen en transfer_from_id", async () => {
    const onTransfer = vi.fn();
    const rows = [row(2, { amount: "75000.00", description: "RECIBIDO DE JUAN", transfer_reason: "user", transfer_from_id: "nq" })];
    view = await mountScreen(<ReviewStep preview={preview(rows)} choices={new Map()} onToggle={() => undefined} accounts={ACCOUNTS} source="src" onTransfer={onTransfer} />, COUNTERPARTIES);
    const select = document.querySelector<HTMLSelectElement>("[data-testid=transfer-2]")!;
    expect(select.value).toBe("nq");
    expect([...select.options].map((o) => o.text)).toEqual(["Movimiento normal", "Transferencia desde Efectivo", "Transferencia desde Nequi"]);
    expect(view.visible()).toContain("Se guardará como una transferencia confirmada (no es un gasto)");
    typeInto(select, "cash");
    expect(onTransfer).toHaveBeenCalledWith(expect.objectContaining({ number: 2 }), "cash");
  });

  it("una tarjeta o lo que cruzó con algo no ofrece «Importar como»; la otra pierna se explica y, con lo elegido, el selector se queda", async () => {
    const rows = [row(3, { match: "matches_other_leg", action: "merge", amount: "75000.00", description: "RECIBIDO" })];
    view = await mountScreen(<ReviewStep preview={preview(rows)} choices={new Map()} onToggle={() => undefined} accounts={ACCOUNTS} source="src" onTransfer={() => undefined} />, COUNTERPARTIES);
    expect(document.querySelector("[data-testid=transfer-3]")).toBeNull();
    expect(view.visible()).toContain("la otra pierna de una transferencia");
    expect(view.visible()).toContain("se funden en UNA transferencia");
    view.unmount();
    view = await mountScreen(<ReviewStep preview={preview(rows)} choices={new Map()} transfers={new Map([[3, "nq"]])} onToggle={() => undefined} accounts={ACCOUNTS} source="src" onTransfer={() => undefined} />, COUNTERPARTIES);
    expect(document.querySelector<HTMLSelectElement>("[data-testid=transfer-3]")!.value).toBe("nq"); // lo elegido sigue visible aunque se funda
  });
});
