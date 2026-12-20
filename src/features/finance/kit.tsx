"use client";

/**
 * Piezas de interfaz de las pantallas financieras (diseño §5): campos con etiqueta, segmentos, fichas, hoja modal, insignias,
 * progreso, estados vacío / cargando / error. Accesibles por teclado, con etiqueta visible y objetivos de 44 dp.
 */
import Link from "next/link";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { ApiResult } from "@/api/client";
import { errorText } from "@/api/errors";
import { amountInputProblem, normalizeAmountInput } from "@/lib/amount-input";
import { formatCop, formatCopCompact, HIDDEN_AMOUNT, spokenCop } from "@/lib/money";
import { useI18n } from "@/i18n/provider";
import { Icon, type IconName } from "@/ui/icons";
import { useScrollLock } from "@/ui/scroll-lock";

/** `help`: la explicación corta de la pantalla, detrás de un «(?)» junto al título (sin párrafo de introducción). */
export function ScreenHeader({ title, eyebrow, back, actions, help }: { title: string; eyebrow?: string; back?: { href: string; label: string }; actions?: ReactNode; help?: string }) {
  return (
    <header className="fin-header">
      {back && (
        <Link href={back.href} className="fin-back">
          <Icon name="arrow-left" size={20} />
          <span>{back.label}</span>
        </Link>
      )}
      <div className="fin-header__row">
        <div className="fin-header__titles">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          {help ? (
            <div className="fin-header__title">
              <h1 className="title-l">{title}</h1>
              <HelpTip label={title} text={help} />
            </div>
          ) : (
            <h1 className="title-l">{title}</h1>
          )}
        </div>
        {actions && <div className="fin-header__actions">{actions}</div>}
      </div>
    </header>
  );
}

export function Loading({ label }: { label?: string }) {
  const { dict } = useI18n();
  return (
    <div className="fin-loading" role="status" aria-live="polite">
      <span className="fin-loading__bar" aria-hidden="true" />
      <span className="visually-hidden">{label ?? dict.loading}</span>
    </div>
  );
}

type Failure = Extract<ApiResult<unknown>, { ok: false }>;

/**
 * Un fallo real de lectura. Con `failure` dice QUÉ falló en lenguaje llano a partir del `code` de la API (`errorText`: la ruta no existe,
 * el filtro no es válido, la sesión no alcanza…) y deja una referencia corta (estado y código, nunca valores) para soporte; el texto genérico
 * queda solo para lo desconocido (un 5xx) y la red tiene el suyo. Un resultado vacío NO es un error: se pinta con `Empty` y su acción de agregar.
 */
export function ErrorState({ message, failure, onRetry }: { message?: string; failure?: Failure | null; onRetry?: () => void }) {
  const { dict } = useI18n();
  const text = message ?? (failure ? errorText(failure, dict.fin.errors) : dict.fin.errors.generic);
  const reference = failure && failure.status !== 0 && !(dict.fin.errors as Record<string, string | undefined>)[failure.code] ? `${failure.status} ${failure.code}` : null;
  return (
    <div className="status status--negative" role="alert">
      <Icon name="alert" size={20} />
      <div>
        <p>{text}</p>
        {reference && (
          <p className="muted">
            {dict.fin.errors.reference}: {reference}
          </p>
        )}
        {onRetry && (
          <button type="button" className="button button--ghost fin-retry" onClick={onRetry}>
            {dict.common.retry}
          </button>
        )}
      </div>
    </div>
  );
}

export function Banner({ tone, children, live = "polite" }: { tone: "positive" | "warning" | "negative"; children: ReactNode; live?: "polite" | "assertive" | "off" }) {
  return (
    <div className={`status status--${tone}`} role={live === "assertive" ? "alert" : "status"} aria-live={live}>
      <Icon name={tone === "positive" ? "check" : "alert"} size={20} />
      <div>{children}</div>
    </div>
  );
}

export function Empty({ title, body, action, icon = "wallet" }: { title: string; body?: string; action?: ReactNode; icon?: IconName }) {
  return (
    <section className="empty">
      <div className="empty__art" aria-hidden="true">
        <Icon name={icon} size={40} />
      </div>
      <h2 className="title-m">{title}</h2>
      {body && <p className="muted">{body}</p>}
      {action}
    </section>
  );
}

/** «Ocultar montos» del Resumen: mientras vale `true`, todo `Money` debajo pinta `•••••`. Solo en memoria (no se guarda). */
export const HiddenAmountsContext = createContext(false);

/**
 * Un monto: el valor formateado (una sola función de formato, `lib/money.ts`) y, para el lector de pantalla, el valor
 * COMPLETO en palabras. El color nunca es la única señal: el signo (+/−) siempre va escrito.
 */
export function Money({ value, sign = "auto", kind, compact = false, estimated = false, strike = false, tone }: { value: string; sign?: "auto" | "always"; kind?: "egreso" | "ingreso" | "transferencia"; compact?: boolean; estimated?: boolean; strike?: boolean; tone?: "positive" | "negative" | "warning" | "muted" }) {
  const { dict, locale } = useI18n();
  const hidden = useContext(HiddenAmountsContext);
  const shown = hidden ? HIDDEN_AMOUNT : compact ? formatCopCompact(value, { sign, estimated }) : formatCop(value, { sign, estimated });
  const classes = ["money", "tabular", tone ? `money--${tone}` : "", strike ? "money--strike" : ""].filter(Boolean).join(" ");
  return (
    <span className={classes}>
      <span aria-hidden="true">{shown}</span>
      <span className="visually-hidden">{hidden ? dict.fin.dash.hiddenAmount : spokenCop(value, kind, locale)}</span>
    </span>
  );
}

/** Una plantilla con huecos `{name}` rellenos con elementos (p. ej. un `<Money>`): `Necesitas {amount} disponibles`. */
export function Slots({ template, vars }: { template: string; vars: Record<string, ReactNode> }) {
  const parts = template.split(/(\{\w+\})/g);
  return (
    <>
      {parts.map((part, index) => {
        const name = /^\{(\w+)\}$/.exec(part)?.[1];
        return name !== undefined && name in vars ? <span key={index}>{vars[name]}</span> : part === "" ? null : <span key={index}>{part}</span>;
      })}
    </>
  );
}

export function Badge({ tone = "neutral", children, dashed = false }: { tone?: "neutral" | "info" | "positive" | "warning" | "negative"; children: ReactNode; dashed?: boolean }) {
  return <span className={`badge badge--${tone}${dashed ? " badge--dashed" : ""}`}>{children}</span>;
}

export function Progress({ percent, label, tone = "primary" }: { percent: number; label: string; tone?: "primary" | "warning" | "negative" | "positive" }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped} aria-label={label}>
      <div className={`progress__fill progress__fill--${tone}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

/**
 * «Gastado» de una compra a cuotas (decisión del propietario, 2026-11-10): en el MISMO cuadro, GRANDE y en naranja el costo
 * total real (cuotas + intereses) y pequeño y en rojo el valor de la compra. Ambos con rótulo escrito: el color no es la señal.
 */
export function SpentFigure({ totalRealCost, purchaseValue }: { totalRealCost: string; purchaseValue: string }) {
  const { dict } = useI18n();
  return (
    <div className="spent" data-testid="spent">
      <p className="spent__total">
        <span className="spent__label">{dict.fin.spent.realCost}</span>
        <Money value={totalRealCost} />
      </p>
      <p className="spent__purchase">
        <span className="spent__label">{dict.fin.spent.purchaseValue}</span>
        <Money value={purchaseValue} />
      </p>
    </div>
  );
}

/* ---------- Campos ---------- */

interface BaseField {
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  /** Ayuda «(?)»: una explicación corta de un dato poco obvio (botón que abre un texto; teclado, lector de pantalla y toque). */
  help?: string;
}

/**
 * «(?)» de ayuda: un botón con una explicación corta que NO ocupa lugar en la pantalla hasta que se pide. Se abre con el cursor encima,
 * con el foco del teclado y con el toque (el clic lo fija; otro clic o Esc lo cierra); el cursor puede pasar al texto sin que se cierre
 * (WCAG 1.4.13). Al abrirse, el texto es un `role="tooltip"` y el botón lo describe con `aria-describedby`; el foco lo abre, así que un lector de
 * pantalla lo anuncia al enfocar el botón. Se acomoda para no salirse de la pantalla (390 px incluidos).
 */
export function HelpTip({ label, text }: { label: string; text: string }) {
  const { dict } = useI18n();
  const [transient, setTransient] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = transient || pinned;
  const id = useId();
  const tipRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!tip) return;
    const rect = tip.getBoundingClientRect();
    const margin = 8;
    const viewport = document.documentElement.clientWidth;
    const shift = rect.right > viewport - margin ? viewport - margin - rect.right : rect.left < margin ? margin - rect.left : 0;
    tip.style.setProperty("--tip-shift", `${Math.round(shift)}px`);
  }, [open]);
  const close = () => {
    setTransient(false);
    setPinned(false);
  };
  return (
    <span
      className="help-tip"
      onMouseEnter={() => setTransient(true)}
      onMouseLeave={() => setTransient(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        type="button"
        className="help-tip__button"
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        aria-label={dict.fin.help.helpFor.replace("{label}", label)}
        onFocus={() => setTransient(true)}
        onBlur={() => setTransient(false)}
        onClick={() => (open ? close() : setPinned(true))}
      >
        <span aria-hidden="true">?</span>
      </button>
      {open && (
        <span ref={tipRef} id={id} role="tooltip" className="help-tip__text">
          {text}
        </span>
      )}
    </span>
  );
}

/**
 * Foco al primer campo inválido (WCAG 3.3.1, UI/UX): tras un envío inválido el foco se queda en el botón y quien usa teclado o lector de pantalla no
 * sabe qué falló. Se resuelve UNA vez aquí, en el armazón de todo campo del kit (`FieldShell`: texto, monto, área, lista, combobox), no en cada
 * formulario, y vale igual para el error que llega del servidor (422) cuando el formulario lo pasa como `error` del campo.
 *
 * Un `submit` reciente (capturado antes de que React lo atienda; se olvida en 5 s o en cuanto se teclea) mueve el foco al PRIMER control con
 * `aria-invalid` del formulario, aunque el foco estuviera en otro campo (Enter dentro de un campo). Sin envío, un error que aparece mientras se
 * escribe NO le quita el foco a quien escribe. Si el error ya estaba y se reenvía igual, el `submit` vuelve a mandar el foco al primero.
 */
const RECENT_SUBMIT_MS = 5000;
let lastSubmit: { form: EventTarget | null; at: number } | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("submit", (event) => { lastSubmit = { form: event.target, at: Date.now() }; }, true);
  document.addEventListener("input", () => { lastSubmit = null; }, true);
}
const TEXT_CONTROL = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),select,textarea";

function useFocusWhenInvalid(id: string, error: string | null | undefined) {
  useEffect(() => {
    if (!error) return;
    const control = document.getElementById(id);
    const form = control?.closest("form");
    if (!control || !form) return;
    const focusIfFirst = () => {
      if (form.querySelector('[aria-invalid="true"]') === control) control.focus();
    };
    const active = document.activeElement;
    const typingElsewhere = active instanceof HTMLElement && active !== control && form.contains(active) && active.matches(TEXT_CONTROL);
    const submitted = lastSubmit !== null && lastSubmit.form === form && Date.now() - lastSubmit.at < RECENT_SUBMIT_MS;
    if (submitted || !typingElsewhere) focusIfFirst();
    const onSubmit = () => window.setTimeout(focusIfFirst, 0);
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, [id, error]);
}

export function FieldShell({ id, label, hint, error, required, help, children }: BaseField & { id: string; children: ReactNode }) {
  const { dict } = useI18n();
  useFocusWhenInvalid(id, error);
  const labelNode = (
    <label htmlFor={id} className="field__label">
      {label}
      {required ? <span className="visually-hidden"> ({dict.fin.common.required})</span> : null}
    </label>
  );
  return (
    <div className="field">
      {help ? (
        <div className="field__labelrow">
          {labelNode}
          <HelpTip label={label} text={help} />
        </div>
      ) : (
        labelNode
      )}
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string | null): string | undefined {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function TextField({ label, hint, error, required, help, value, onChange, type = "text", inputMode, autoComplete = "off", maxLength, placeholder, list, name }: BaseField & { value: string; onChange: (value: string) => void; type?: "text" | "date" | "email" | "time" | "password"; inputMode?: "text" | "decimal" | "numeric"; autoComplete?: string; maxLength?: number; placeholder?: string; list?: string; name?: string }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} help={help}>
      <input id={id} name={name} className="input" type={type} value={value} inputMode={inputMode} autoComplete={autoComplete} maxLength={maxLength} placeholder={placeholder} list={list} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} onChange={(event) => onChange(event.target.value)} />
    </FieldShell>
  );
}

/**
 * Monto en pesos: texto con teclado decimal; el valor se interpreta con `lib/amount-input.ts`, nunca con `Number`. Hasta 2
 * decimales: más se avisa aquí mismo (`too_many_decimals`, el mismo código del servidor, que además puede devolverlo: `apiCode`).
 *
 * La vista previa («$1.000.000», con los decimales tal como se escriben) la calcula el propio campo: ningún formulario tiene que
 * acordarse de ella, y un campo opcional vacío no muestra nada. Todo monto en pesos de un formulario usa este componente
 * (`kit.test.tsx` lo vigila).
 */
export function AmountField(props: BaseField & { value: string; onChange: (value: string) => void; apiCode?: string | null }) {
  const id = useId();
  const { dict } = useI18n();
  const { value, onChange, apiCode, ...shell } = props;
  const decimals = amountInputProblem(value) === "too_many_decimals" || apiCode === "too_many_decimals";
  const error = decimals ? dict.fin.errors.too_many_decimals : shell.error;
  const normalized = decimals ? null : normalizeAmountInput(value);
  const preview = normalized !== null ? formatCop(normalized) : null;
  return (
    <FieldShell id={id} {...shell} error={error} hint={shell.hint}>
      <input id={id} className="input input--amount tabular" type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={value} required={shell.required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, shell.hint, error)} onChange={(event) => onChange(event.target.value)} />
      {preview && (
        <p className="fin-amount-preview tabular" aria-live="polite" data-testid="amount-preview">
          {preview}
        </p>
      )}
    </FieldShell>
  );
}

export function TextArea({ label, hint, error, required, help, value, onChange, maxLength, rows = 3 }: BaseField & { value: string; onChange: (value: string) => void; maxLength?: number; rows?: number }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} help={help}>
      <textarea id={id} className="input" rows={rows} value={value} maxLength={maxLength} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} onChange={(event) => onChange(event.target.value)} />
    </FieldShell>
  );
}

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

export function SelectField({ label, hint, error, required, help, value, onChange, options, placeholder }: BaseField & { value: string; onChange: (value: string) => void; options: readonly Option[]; placeholder?: string }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} help={help}>
      <select id={id} className="input" value={value} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} onChange={(event) => onChange(event.target.value)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function Checkbox({ label, checked, onChange, hint, disabled = false, help }: { label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: string; disabled?: boolean; help?: string }) {
  const id = useId();
  const box = (
    <label className="check" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
  return (
    <div className="field">
      {help ? (
        <div className="field__labelrow">
          {box}
          <HelpTip label={label} text={help} />
        </div>
      ) : (
        box
      )}
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * Elección única (radios nativos con aspecto de segmentos o fichas): flechas para moverse, Espacio para elegir, lector de
 * pantalla anuncia el grupo y la opción. `legend` es visible salvo `hideLegend`.
 */
export function Segmented({ legend, options, value, onChange, variant = "segments", hideLegend = false }: { legend: string; options: readonly Option[]; value: string; onChange: (value: string) => void; variant?: "segments" | "chips"; hideLegend?: boolean }) {
  const group = useId();
  return (
    <fieldset className={`choice choice--${variant}`}>
      <legend className={hideLegend ? "visually-hidden" : "field__label"}>{legend}</legend>
      <div className="choice__options">
        {options.map((option) => (
          <label key={option.value} className="choice__option">
            <input type="radio" name={group} value={option.value} checked={value === option.value} disabled={option.disabled} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Pestañas que son enlaces (cada una es una pantalla de la tabla de rutas). */
export function LinkTabs({ label, items }: { label: string; items: readonly { href: string; label: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="fin-tabs">
      {items.map((item) => (
        <Link key={item.href} href={item.href} className="fin-tab" aria-current={item.current ? "page" : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function Pager({ page, count, pageSize, onPage }: { page: number; count: number; pageSize: number; onPage: (page: number) => void }) {
  const { dict } = useI18n();
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label={dict.fin.common.pagination}>
      <button type="button" className="button button--ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {dict.fin.common.previous}
      </button>
      <span className="muted" aria-live="polite">
        {page} / {pages}
      </span>
      <button type="button" className="button button--ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {dict.fin.common.next}
      </button>
    </nav>
  );
}

/** Hoja modal (<dialog> nativo: atrapa el foco, Esc cierra, devuelve el foco). El contenido se monta solo mientras está abierta. */
export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { dict } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useScrollLock(open);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="sheet__header">
        <h2 id={titleId} className="title-m">
          {title}
        </h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label={dict.common.close}>
          <Icon name="x" />
        </button>
      </div>
      <div className="sheet__body">{open ? children : null}</div>
    </dialog>
  );
}

/** Un bloque con título (`<section>` con `aria-labelledby`). */
export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="fin-section">
      <div className="fin-section__head">
        <h2 id={id} className="title-s">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="actions fin-form-actions">{children}</div>;
}

export function DefinitionList({ rows }: { rows: readonly { label: string; value: ReactNode }[] }) {
  return (
    <dl className="deflist">
      {rows.map((row) => (
        <div key={row.label} className="deflist__row">
          <dt className="muted">{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Pestañas de una misma pantalla (no cambian de URL): `tablist` con flechas izquierda y derecha, y un único panel visible
 * (`tabpanel`) rotulado por la pestaña activa.
 */
export function Tabs<T extends string>({ label, tabs, value, onChange, children }: { label: string; tabs: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; children: ReactNode }) {
  const base = useId();
  const move = (event: React.KeyboardEvent, index: number) => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (delta === 0) return;
    event.preventDefault();
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    onChange(next.value);
    document.getElementById(`${base}-${next.value}`)?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label={label} className="fin-tabs">
        {tabs.map((tab, index) => (
          <button key={tab.value} type="button" role="tab" id={`${base}-${tab.value}`} className="fin-tab" aria-selected={tab.value === value} aria-controls={`${base}-panel`} tabIndex={tab.value === value ? 0 : -1} onClick={() => onChange(tab.value)} onKeyDown={(event) => move(event, index)}>
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${value}`} tabIndex={0}>
        {children}
      </div>
    </div>
  );
}
