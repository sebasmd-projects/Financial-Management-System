import type { Currency, ExchangeRate, FxQuote } from "@/api/models";
import { convertToPesos, parseForeignAmount, parseRateInput } from "@/lib/decimal";

/** Las tasas de una moneda, de la más reciente a la más antigua. */
export function sortRates(rates: readonly ExchangeRate[]): ExchangeRate[] {
  return [...rates].sort((a, b) => (a.on === b.on ? 0 : a.on < b.on ? 1 : -1));
}

export interface ForeignState {
  enabled: boolean;
  currency: string;
  amount: string;
  /** Escribir una tasa propia en lugar de la que hay registrada. */
  ownRate: boolean;
  rate: string;
  rateSource: string;
}

export const EMPTY_FOREIGN: ForeignState = { enabled: false, currency: "", amount: "", ownRate: false, rate: "", rateSource: "" };

export type ForeignProblem = "currency" | "amount" | "rate_missing" | "rate_invalid" | "source_required";

export interface ForeignResult {
  /** La moneda elegida (con sus decimales), si hay. */
  currency: Currency | null;
  originalAmount: string | null;
  /** Tasa que se usará y de qué fecha/fuente/origen (`official`: la TRM; `user`: la tuya; `override`: la regla de la tarjeta o el banco; `own`: la que se escribe aquí); `null` si falta. */
  rate: { value: string; on: string; source: string; own: boolean; origin: FxQuote["origin"] | "own" } | null;
  /** Vista previa en pesos (el servidor es quien decide el valor que se asienta). */
  pesos: string | null;
  problems: ForeignProblem[];
  /** Campos del cuerpo de `POST movements` (sin `amount`: el servidor lo calcula). */
  body: Record<string, string> | null;
}

/** Resuelve el bloque «cobro en otra moneda»: validación, tasa elegida, vista previa en pesos y los campos que se envían. */
/** `quote` es lo que el servidor dice que regiría hoy para esa moneda, fecha y cuenta (TRM, tasa tuya o regla de la tarjeta); `null` si no hay. */
export function resolveForeign(state: ForeignState, currencies: readonly Currency[], quote: FxQuote | null, date: string): ForeignResult {
  const currency = currencies.find((c) => c.code === state.currency) ?? null;
  const problems: ForeignProblem[] = [];
  if (!currency) problems.push("currency");
  const originalAmount = currency ? parseForeignAmount(state.amount, currency.decimals) : null;
  if (currency && originalAmount === null) problems.push("amount");

  let rate: ForeignResult["rate"] = null;
  if (currency) {
    if (state.ownRate) {
      const value = parseRateInput(state.rate);
      if (value === null) problems.push("rate_invalid");
      else if (state.rateSource.trim() === "") problems.push("source_required");
      else rate = { value, on: date, source: state.rateSource.trim(), own: true, origin: "own" };
    } else {
      if (quote && quote.currency === currency.code) rate = { value: quote.rate, on: quote.rate_date, source: quote.source, own: false, origin: quote.origin };
      else problems.push("rate_missing");
    }
  }
  const pesos = originalAmount && rate ? convertToPesos(originalAmount, rate.value) : null;
  const body =
    currency && originalAmount && rate && problems.length === 0
      ? {
          original_amount: originalAmount,
          original_currency: currency.code,
          // Una tasa registrada la busca el servidor por la fecha; solo se envía la que la persona escribió.
          ...(rate.own ? { fx_rate: rate.value, fx_rate_date: rate.on, fx_source: rate.source } : {}),
        }
      : null;
  return { currency, originalAmount, rate, pesos, problems, body };
}
