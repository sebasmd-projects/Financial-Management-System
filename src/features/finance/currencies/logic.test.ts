import { describe, expect, it } from "vitest";
import type { Currency, ExchangeRate, FxQuote } from "@/api/models";
import { EMPTY_FOREIGN, resolveForeign, sortRates } from "./logic";

const USD: Currency = { code: "USD", decimals: 2, default: true, latest_rate: null, official_rate: null };
const JPY: Currency = { code: "JPY", decimals: 0, default: false, latest_rate: null, official_rate: null };
const rate = (id: string, on: string, value: string, currency = "USD"): ExchangeRate => ({ id, currency, on, rate: value, source: "Banco de la República" });
const RATES = [rate("a", "2026-11-01", "3900"), rate("b", "2026-11-10", "3912.4"), rate("c", "2026-11-20", "4000")];
/** Lo que el servidor responde a `fx/quote` (una unidad): la tasa que regiría y de dónde sale. */
const quote = (over: Partial<FxQuote> = {}): FxQuote => ({ currency: "USD", original_amount: "1", amount: "3912.4", rate: "3912.4", rate_date: "2026-11-10", source: "TRM oficial", origin: "official", base_rate: "3912.4", ...over });

describe("tasas del usuario", () => {
  it("ordena de la más reciente a la más antigua", () => {
    expect(sortRates(RATES).map((r) => r.id)).toEqual(["c", "b", "a"]);
  });
});

describe("cobro en otra moneda", () => {
  const on = { ...EMPTY_FOREIGN, enabled: true, currency: "USD", amount: "2,99" };
  it("US$2,99 con la TRM oficial: pesos de la vista previa y cuerpo sin amount ni tasa (la busca el servidor)", () => {
    const r = resolveForeign(on, [USD], quote(), "2026-11-15");
    expect(r.problems).toEqual([]);
    expect(r.pesos).toBe("11698.08");
    expect(r.rate).toMatchObject({ value: "3912.4", on: "2026-11-10", own: false, origin: "official" });
    expect(r.body).toEqual({ original_amount: "2.99", original_currency: "USD" });
  });
  it("con la regla de la tarjeta (TRM + 3 %) estima con esa tasa, en decimales exactos", () => {
    const r = resolveForeign(on, [USD], quote({ origin: "override", rate: "4029.772", source: "Entidad: 3912.4 + 3 %" }), "2026-11-15");
    expect(r.rate?.origin).toBe("override");
    expect(r.pesos).toBe("12049.02");
  });
  it("sin tasa (ni TRM descargada ni la tuya) avisa y no deja enviar", () => {
    const r = resolveForeign(on, [USD], null, "2026-10-01");
    expect(r.problems).toEqual(["rate_missing"]);
    expect(r.body).toBeNull();
    expect(r.pesos).toBeNull();
  });
  it("una tasa de otra moneda no se usa", () => {
    expect(resolveForeign(on, [USD], quote({ currency: "EUR" }), "2026-11-15").problems).toEqual(["rate_missing"]);
  });
  it("una tasa propia exige fuente y viaja con su fecha y fuente", () => {
    const own = { ...on, ownRate: true, rate: "4.100,5" };
    expect(resolveForeign(own, [USD], null, "2026-10-01").problems).toEqual(["source_required"]);
    const r = resolveForeign({ ...own, rateSource: " Casa de cambio " }, [USD], null, "2026-10-01");
    expect(r.problems).toEqual([]);
    expect(r.body).toEqual({ original_amount: "2.99", original_currency: "USD", fx_rate: "4100.5", fx_rate_date: "2026-10-01", fx_source: "Casa de cambio" });
  });
  it("los decimales los pone la moneda (yen sin decimales)", () => {
    expect(resolveForeign({ ...on, currency: "JPY", amount: "1.500" }, [JPY], quote({ currency: "JPY" }), "2026-11-15").originalAmount).toBe("1500");
    expect(resolveForeign({ ...on, currency: "JPY", amount: "15,5" }, [JPY], quote({ currency: "JPY" }), "2026-11-15").problems).toContain("amount");
  });
  it("moneda ausente o monto ilegible", () => {
    expect(resolveForeign({ ...on, currency: "" }, [USD], quote(), "2026-11-15").problems).toEqual(["currency"]);
    expect(resolveForeign({ ...on, amount: "abc" }, [USD], quote(), "2026-11-15").problems).toContain("amount");
  });
});
