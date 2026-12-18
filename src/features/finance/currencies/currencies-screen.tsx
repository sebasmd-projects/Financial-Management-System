"use client";

import { useState } from "react";
import { api } from "@/api";
import type { Account, Consolidation, Currency, ExchangeRate, FxOverride } from "@/api/models";
import { paths, roots } from "@/api/paths";
import { fractionToPercent, percentToFraction } from "@/lib/amount-input";
import { formatDate, todayBogota } from "@/lib/dates";
import { toInt } from "@/lib/ints";
import { formatForeign, formatRate, parseRateInput } from "@/lib/decimal";
import { useI18n } from "@/i18n/provider";
import { Icon } from "@/ui/icons";
import { fill } from "../helpers";
import { useAll, useResource, useSubmit } from "../hooks";
import { Badge, Banner, Empty, ErrorState, FormActions, Loading, Modal, Money, ScreenHeader, Section, Segmented, SelectField, TextField, Tabs } from "../kit";
import { sortRates } from "./logic";

/**
 * `/configuracion/monedas`: la TRM oficial de hoy (se descarga sola), tus tasas fechadas con su fuente (opcionales), las reglas de tus tarjetas y
 * bancos para compras en otra moneda, y el consolidado en pesos (diseño §3.15, corte 2.5).
 */
export function CurrenciesScreen() {
  const { dict } = useI18n();
  const t = dict.fin.fx;
  const [tab, setTab] = useState<"rates" | "consolidation">("rates");
  const currencies = useResource<Currency[]>(paths.currencies());
  return (
    <div className="screen">
      <ScreenHeader title={dict.screens["config-monedas"]} eyebrow={dict.nav.sections.config} />
      <p className="hint">{t.hint}</p>
      {currencies.loading && !currencies.data && <Loading />}
      {currencies.failure && <ErrorState message={dict.fin.errors.generic} onRetry={currencies.reload} />}
      {currencies.data && (
        <Tabs label={t.tabs.label} value={tab} onChange={setTab} tabs={[{ value: "rates", label: t.tabs.rates }, { value: "consolidation", label: t.tabs.consolidation }]}>
          {tab === "rates" ? <RatesTab currencies={currencies.data} onChanged={currencies.reload} /> : <ConsolidationTab />}
        </Tabs>
      )}
    </div>
  );
}

function RatesTab({ currencies, onChanged }: { currencies: readonly Currency[]; onChanged: () => void }) {
  const { dict } = useI18n();
  const t = dict.fin.fx;
  const [picked, setPicked] = useState("");
  const code = picked || currencies[0]?.code || "";
  const rates = useAll<ExchangeRate>(code ? paths.exchangeRates({ currency: code }) : null);
  const [editing, setEditing] = useState<ExchangeRate | "new" | null>(null);
  const [removing, setRemoving] = useState<ExchangeRate | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (currencies.length === 0) return <Empty icon="wallet" title={t.noCurrenciesTitle} body={t.noCurrenciesBody} />;
  const current = currencies.find((c) => c.code === code);
  const list = sortRates(rates.items);
  const refresh = () => {
    rates.reload();
    onChanged();
  };
  return (
    <div className="fin-stack">
      <Segmented legend={t.currency} variant="chips" value={code} onChange={(v) => { setPicked(v); setNotice(null); }} options={currencies.map((c) => ({ value: c.code, label: c.code }))} />
      {current && <OfficialToday currency={current} />}
      {current && current.latest_rate && (
        <p className="muted">
          {`${t.latest}: ${fill(t.perUnit, { currency: code })} ${formatRate(current.latest_rate.rate)} · ${formatDate(current.latest_rate.on)} · ${t.origin[current.latest_rate.origin]}`}
        </p>
      )}
      {current && !current.latest_rate && <p className="muted">{t.noRate}</p>}
      <Section
        title={fill(t.ratesTitle, { currency: code })}
        aside={
          <button type="button" className="button button--primary" onClick={() => setEditing("new")}>
            <Icon name="plus" size={20} />
            {t.add}
          </button>
        }
      >
        {notice && <Banner tone="positive">{notice}</Banner>}
        {rates.loading && !rates.data && <Loading />}
        {rates.failure && <ErrorState message={dict.fin.errors.generic} onRetry={rates.reload} />}
        {rates.data && list.length === 0 && <Empty icon="wallet" title={fill(t.ratesEmptyTitle, { currency: code })} body={fill(t.ratesEmptyBody, { currency: code })} />}
        {list.length > 0 && (
          <ul className="fin-list">
            {list.map((rate, index) => (
              <li key={rate.id} className="fin-row fin-row--static">
                <span className="fin-row__main">
                  <span className="fin-row__title tabular">
                    {fill(t.perUnit, { currency: rate.currency })} {formatRate(rate.rate)}
                  </span>
                  <span className="fin-row__sub muted">
                    {formatDate(rate.on)} · {rate.source}
                  </span>
                  {index === 0 && <Badge tone="info">{t.latest}</Badge>}
                </span>
                <span className="actions">
                  <button type="button" className="button button--ghost" onClick={() => setEditing(rate)}>
                    {t.edit}
                    <span className="visually-hidden"> {formatDate(rate.on)}</span>
                  </button>
                  <button type="button" className="button button--ghost" onClick={() => setRemoving(rate)}>
                    {t.remove}
                    <span className="visually-hidden"> {formatDate(rate.on)}</span>
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="hint">{t.historyNote}</p>
      </Section>
      <RulesSection currency={code} />
      <Modal open={editing !== null} title={editing === "new" || editing === null ? fill(t.form.title, { currency: code }) : fill(t.form.editTitle, { date: formatDate(editing.on) })} onClose={() => setEditing(null)}>
        {editing !== null && (
          <RateForm
            currency={code}
            existing={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onDone={() => {
              setEditing(null);
              setNotice(t.form.saved);
              refresh();
            }}
          />
        )}
      </Modal>
      <Modal open={removing !== null} title={t.removeTitle} onClose={() => setRemoving(null)}>
        {removing !== null && (
          <RemoveRate
            rate={removing}
            onCancel={() => setRemoving(null)}
            onDone={() => {
              setRemoving(null);
              setNotice(t.removed);
              refresh();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

/** «TRM de hoy»: el valor oficial que rige, su vigencia y un enlace a la fuente. Solo el dólar la tiene; nada se escribe a mano. */
function OfficialToday({ currency }: { currency: Currency }) {
  const { dict } = useI18n();
  const t = dict.fin.fx.trm;
  const official = currency.official_rate;
  if (currency.code !== "USD" && !official) return null;
  return (
    <Section title={t.title}>
      {official ? (
        <div data-testid="trm-today">
          <p className="title-l tabular">
            {fill(dict.fin.fx.perUnit, { currency: currency.code })} {formatRate(official.rate)}
          </p>
          <p className="muted">{official.valid_from === official.valid_to ? fill(t.validOne, { date: formatDate(official.valid_from) }) : fill(t.validRange, { from: formatDate(official.valid_from), to: formatDate(official.valid_to) })}</p>
          <p className="hint">
            {t.source}:{" "}
            <a href={official.source_url} target="_blank" rel="noopener noreferrer">
              {t.sourceName}
              <span className="visually-hidden"> ({t.opensNewTab})</span>
            </a>
          </p>
          {!official.is_current && <Banner tone="warning">{t.notCurrent}</Banner>}
        </div>
      ) : (
        <p className="muted" data-testid="trm-none">
          {t.none}
        </p>
      )}
    </Section>
  );
}

type Target = { kind: "account" | "institution"; id: string };
const targetValue = (target: Target) => `${target.kind === "account" ? "a" : "i"}:${target.id}`;

/** Las reglas de una tarjeta, cuenta o banco para compras en otra moneda: «TRM + x %» o una tasa fija, con su fuente («Entidad»). */
function RulesSection({ currency }: { currency: string }) {
  const { dict, locale } = useI18n();
  const t = dict.fin.fx.rules;
  const rules = useAll<FxOverride>(paths.fxOverrides());
  const accounts = useAll<Account>(paths.accounts());
  const [editing, setEditing] = useState<FxOverride | "new" | null>(null);
  const [removing, setRemoving] = useState<FxOverride | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const names = new Map<string, string>();
  for (const a of accounts.items) {
    names.set(`a:${a.id}`, a.name);
    if (a.institution) names.set(`i:${a.institution.id}`, fill(t.institutionOption, { name: a.institution.name }));
  }
  const list = rules.items.filter((r) => r.currency === currency);
  const nameOf = (rule: FxOverride) => names.get(rule.account ? `a:${rule.account}` : `i:${rule.institution}`) ?? t.unknownTarget;
  return (
    <Section
      title={fill(t.title, { currency })}
      aside={
        <button type="button" className="button button--ghost" onClick={() => setEditing("new")}>
          <Icon name="plus" size={20} />
          {t.add}
        </button>
      }
    >
      <p className="hint">{t.hint}</p>
      {notice && <Banner tone="positive">{notice}</Banner>}
      {rules.loading && !rules.data && <Loading />}
      {rules.failure && <ErrorState message={dict.fin.errors.generic} onRetry={rules.reload} />}
      {rules.data && list.length === 0 && <p className="muted">{fill(t.none, { currency })}</p>}
      {list.length > 0 && (
        <ul className="fin-list">
          {list.map((rule) => (
            <li key={rule.id} className="fin-row fin-row--static">
              <span className="fin-row__main">
                <span className="fin-row__title">{nameOf(rule)}</span>
                <span className="fin-row__sub tabular">
                  {rule.mode === "trm_plus_percent" ? fill(t.summaryPercent, { percent: fractionToPercent(rule.value).replace(".", locale === "es" ? "," : ".") }) : fill(t.summaryFixed, { currency: rule.currency, rate: formatRate(rule.value) })} · {fill(t.from, { date: formatDate(rule.valid_from) })}
                </span>
                <span className="fin-row__sub muted">
                  {t.sourceShort}: {rule.source}
                </span>
              </span>
              <span className="actions">
                <button type="button" className="button button--ghost" onClick={() => setEditing(rule)}>
                  {dict.fin.fx.edit}
                  <span className="visually-hidden"> {nameOf(rule)}</span>
                </button>
                <button type="button" className="button button--ghost" onClick={() => setRemoving(rule)}>
                  {dict.fin.fx.remove}
                  <span className="visually-hidden"> {nameOf(rule)}</span>
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="hint">{t.historyNote}</p>
      <Modal open={editing !== null} title={editing === "new" || editing === null ? fill(t.formTitle, { currency }) : t.editTitle} onClose={() => setEditing(null)}>
        {editing !== null && (
          <RuleForm
            currency={currency}
            existing={editing === "new" ? null : editing}
            accounts={accounts.items}
            onCancel={() => setEditing(null)}
            onDone={() => {
              setEditing(null);
              setNotice(t.saved);
              rules.reload();
            }}
          />
        )}
      </Modal>
      <Modal open={removing !== null} title={t.removeTitle} onClose={() => setRemoving(null)}>
        {removing !== null && (
          <RemoveRule
            rule={removing}
            onCancel={() => setRemoving(null)}
            onDone={() => {
              setRemoving(null);
              setNotice(t.removed);
              rules.reload();
            }}
          />
        )}
      </Modal>
    </Section>
  );
}

function RuleForm({ currency, existing, accounts, onDone, onCancel }: { currency: string; existing: FxOverride | null; accounts: readonly Account[]; onDone: () => void; onCancel: () => void }) {
  const { dict, locale } = useI18n();
  const t = dict.fin.fx.rules;
  const submit = useSubmit();
  const options: { value: string; label: string }[] = [];
  const seen = new Set<number>();
  for (const a of accounts) {
    if (a.status !== "active") continue;
    options.push({ value: targetValue({ kind: "account", id: a.id }), label: a.name });
    if (a.institution && !seen.has(a.institution.id)) {
      seen.add(a.institution.id);
      options.push({ value: targetValue({ kind: "institution", id: String(a.institution.id) }), label: fill(t.institutionOption, { name: a.institution.name }) });
    }
  }
  const [target, setTarget] = useState(existing ? (existing.account ? `a:${existing.account}` : `i:${existing.institution}`) : "");
  const [mode, setMode] = useState<FxOverride["mode"]>(existing?.mode ?? "trm_plus_percent");
  const [valueText, setValueText] = useState(existing ? (existing.mode === "trm_plus_percent" ? fractionToPercent(existing.value) : existing.value) : "");
  const [validFrom, setValidFrom] = useState(existing?.valid_from ?? todayBogota());
  const [source, setSource] = useState(existing?.source ?? t.defaultSource);
  const [touched, setTouched] = useState(false);
  const value = mode === "trm_plus_percent" ? percentToFraction(valueText) : parseRateInput(valueText);
  const valid = (existing !== null || target !== "") && value !== null && source.trim() !== "" && validFrom !== "";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!valid || value === null) return;
    const result = existing
      ? await submit.run({ id: existing.id, mode, value, source: source.trim() }, (key) => api.patch(paths.fxOverride(existing.id), { mode, value, source: source.trim() }, { idempotencyKey: key, locale }))
      : await submit.run({ target, currency, mode, value, validFrom, source: source.trim() }, (key) =>
          api.post(roots.fxOverrides, { ...(target.startsWith("a:") ? { account: target.slice(2) } : { institution: toInt(target.slice(2), 1, 1_000_000) ?? 0 }), currency, mode, value, valid_from: validFrom, source: source.trim() }, { idempotencyKey: key, locale }),
        );
    if (result.ok) onDone();
  }
  return (
    <form onSubmit={onSubmit} className="fin-form" noValidate>
      {existing === null && <SelectField label={t.target} value={target} onChange={setTarget} options={options} placeholder={t.pickTarget} required error={touched && target === "" ? t.targetRequired : null} />}
      <Segmented legend={t.mode} value={mode} onChange={(v) => { setMode(v as FxOverride["mode"]); setValueText(""); }} options={[{ value: "trm_plus_percent", label: t.modes.trm_plus_percent }, { value: "fixed", label: t.modes.fixed }]} />
      <TextField
        label={mode === "trm_plus_percent" ? t.percent : fill(t.fixed, { currency })}
        hint={mode === "trm_plus_percent" ? t.percentHint : t.fixedHint}
        value={valueText}
        onChange={setValueText}
        inputMode="decimal"
        required
        error={touched && value === null ? (mode === "trm_plus_percent" ? t.percentInvalid : dict.fin.fx.form.rateInvalid) : null}
      />
      {existing === null && <TextField label={t.validFrom} type="date" value={validFrom} onChange={setValidFrom} required />}
      <TextField label={dict.fin.fx.form.source} hint={t.sourceHint} value={source} onChange={setSource} maxLength={300} required error={touched && source.trim() === "" ? dict.fin.errors.source_required : null} />
      {submit.error && <Banner tone="negative" live="assertive">{submit.error}</Banner>}
      <FormActions>
        <button type="submit" className="button button--primary" disabled={submit.pending}>
          {submit.pending ? dict.fin.common.saving : t.save}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          {dict.common.cancel}
        </button>
      </FormActions>
    </form>
  );
}

function RemoveRule({ rule, onDone, onCancel }: { rule: FxOverride; onDone: () => void; onCancel: () => void }) {
  const { dict } = useI18n();
  const t = dict.fin.fx.rules;
  const submit = useSubmit();
  async function confirm() {
    const result = await submit.run({ remove: rule.id }, () => api.delete(paths.fxOverride(rule.id)));
    if (result.ok) onDone();
  }
  return (
    <div className="fin-form">
      <p>{fill(t.removeBody, { date: formatDate(rule.valid_from) })}</p>
      {submit.error && <Banner tone="negative" live="assertive">{submit.error}</Banner>}
      <FormActions>
        <button type="button" className="button button--primary" onClick={confirm} disabled={submit.pending}>
          {submit.pending ? dict.fin.common.saving : t.removeConfirm}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          {dict.common.cancel}
        </button>
      </FormActions>
    </div>
  );
}

function RateForm({ currency, existing, onDone, onCancel }: { currency: string; existing: ExchangeRate | null; onDone: () => void; onCancel: () => void }) {
  const { dict, locale } = useI18n();
  const t = dict.fin.fx.form;
  const submit = useSubmit();
  const today = todayBogota();
  const [on, setOn] = useState(existing?.on ?? today);
  const [rateText, setRateText] = useState(existing ? existing.rate : "");
  const [source, setSource] = useState(existing?.source ?? "");
  const [touched, setTouched] = useState(false);
  const rate = parseRateInput(rateText);
  const future = on > today;
  const valid = rate !== null && source.trim() !== "" && on !== "" && !future;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    const result = existing
      ? await submit.run({ rate, source: source.trim(), id: existing.id }, (key) => api.patch(paths.exchangeRate(existing.id), { rate: rate!, source: source.trim() }, { idempotencyKey: key, locale }))
      : await submit.run({ currency, on, rate, source: source.trim() }, (key) => api.post(roots.exchangeRates, { currency, on, rate: rate!, source: source.trim() }, { idempotencyKey: key, locale }));
    if (result.ok) onDone();
  }
  return (
    <form onSubmit={onSubmit} className="fin-form" noValidate>
      <TextField label={t.date} type="date" value={on} onChange={setOn} required error={touched && future ? t.dateFuture : null} />
      <TextField label={fill(t.rate, { currency })} hint={t.rateHint} value={rateText} onChange={setRateText} inputMode="decimal" required error={touched && rate === null ? t.rateInvalid : null} />
      {rate !== null && <p className="fin-phrase">{fill(t.readBack, { currency, rate: formatRate(rate) })}</p>}
      <TextField label={t.source} hint={t.sourceHint} value={source} onChange={setSource} maxLength={300} required error={touched && source.trim() === "" ? dict.fin.errors.source_required : null} />
      {submit.error && <Banner tone="negative" live="assertive">{submit.error}</Banner>}
      <FormActions>
        <button type="submit" className="button button--primary" disabled={submit.pending}>
          {submit.pending ? dict.fin.common.saving : t.save}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          {dict.common.cancel}
        </button>
      </FormActions>
    </form>
  );
}

function RemoveRate({ rate, onDone, onCancel }: { rate: ExchangeRate; onDone: () => void; onCancel: () => void }) {
  const { dict } = useI18n();
  const t = dict.fin.fx;
  const submit = useSubmit();
  async function confirm() {
    const result = await submit.run({ remove: rate.id }, () => api.delete(paths.exchangeRate(rate.id)));
    if (result.ok) onDone();
  }
  return (
    <div className="fin-form">
      <p>{fill(t.removeBody, { currency: rate.currency, date: formatDate(rate.on) })}</p>
      {submit.error && <Banner tone="negative" live="assertive">{submit.error}</Banner>}
      <FormActions>
        <button type="button" className="button button--primary" onClick={confirm} disabled={submit.pending}>
          {submit.pending ? dict.fin.common.saving : t.removeConfirm}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          {dict.common.cancel}
        </button>
      </FormActions>
    </div>
  );
}

/** Mes en curso: del día 1 a hoy (fechas de negocio, America/Bogota). */
function monthToDate(): { from: string; to: string } {
  const today = todayBogota();
  return { from: `${today.slice(0, 8)}01`, to: today };
}

function ConsolidationTab() {
  const { dict } = useI18n();
  const t = dict.fin.fx.consolidation;
  const [range, setRange] = useState(monthToDate);
  const data = useResource<Consolidation>(range.from && range.to && range.from <= range.to ? paths.consolidation(range) : null);
  return (
    <div className="fin-stack">
      <p className="muted">{t.intro}</p>
      <div className="fin-grid-2">
        <TextField label={t.from} type="date" value={range.from} onChange={(from) => setRange((r) => ({ ...r, from }))} />
        <TextField label={t.to} type="date" value={range.to} onChange={(to) => setRange((r) => ({ ...r, to }))} />
      </div>
      {data.loading && !data.data && <Loading />}
      {data.failure && <ErrorState message={dict.fin.errors.generic} onRetry={data.reload} />}
      {data.data && data.data.rows.length === 0 && <Empty icon="wallet" title={t.emptyTitle} body={t.emptyBody} />}
      {data.data && data.data.rows.length > 0 && (
        <>
          <dl className="sim-summary">
            <div className="sim-summary__item">
              <dt className="muted">{dict.fin.fx.consolidation.spentTotal}</dt>
              <dd><Money value={data.data.spent_booked_total} /></dd>
            </div>
            <div className="sim-summary__item">
              <dt className="muted">{dict.fin.fx.consolidation.incomeTotal}</dt>
              <dd><Money value={data.data.income_booked_total} /></dd>
            </div>
          </dl>
          {data.data.rows.map((row) => (
            <Section key={row.currency} title={`${row.currency} · ${fill(t.movements, { count: String(row.count) })}`}>
              <div className="table-wrap">
                <table className="table">
                  <caption className="visually-hidden">{`${t.tableCaption}: ${row.currency}`}</caption>
                  <thead>
                    <tr>
                      <th scope="col"><span className="visually-hidden">{row.currency}</span></th>
                      <th scope="col" className="table__num">{t.original}</th>
                      <th scope="col" className="table__num">{t.booked}</th>
                      <th scope="col" className="table__num">{t.atLatest}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">{t.spent}</th>
                      <td className="table__num">{formatForeign(row.spent_original, row.currency)}</td>
                      <td className="table__num"><Money value={row.spent_booked} /></td>
                      <td className="table__num">{row.spent_at_latest_rate === null ? t.noLatest : <Money value={row.spent_at_latest_rate} />}</td>
                    </tr>
                    <tr>
                      <th scope="row">{t.income}</th>
                      <td className="table__num">{formatForeign(row.income_original, row.currency)}</td>
                      <td className="table__num"><Money value={row.income_booked} /></td>
                      <td className="table__num">{row.income_at_latest_rate === null ? t.noLatest : <Money value={row.income_at_latest_rate} />}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {row.latest_rate && <p className="hint">{fill(t.latestRate, { rate: formatRate(row.latest_rate.rate), date: formatDate(row.latest_rate.on), source: row.latest_rate.source })}</p>}
              {row.spent_difference !== null && (
                <p className="hint">
                  {t.difference}: <Money value={row.spent_difference} sign="always" />
                </p>
              )}
            </Section>
          ))}
        </>
      )}
    </div>
  );
}
