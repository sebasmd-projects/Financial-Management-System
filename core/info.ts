/**
 * Notas y datos adicionales de un ítem (propietario, 2026-12-15), sin nada de plataforma: la web y la app comparten esta lógica.
 *
 * Una recurrencia, tarjeta, crédito, deuda, cuenta, meta o presupuesto lleva un texto libre y una lista de **campos** (texto, referencia o
 * código de pago, URL, usuario, secreto), cada uno con su etiqueta; cualquiera puede ser **sensible**. El servidor NUNCA devuelve el valor de un
 * campo sensible en una lista o un detalle (`value: null`, `has_value: true`): solo `POST …/info/{id}/reveal` («el ojito») lo entrega, y pide
 * haber confirmado la contraseña o el código hace menos de 10 minutos. Aquí: los tipos, el borrador del editor y su cuerpo, la comprobación de una
 * URL (el servidor la vuelve a validar) y la ruta del ojito. Nada de esto va a una URL, a un registro ni a un almacenamiento: el valor revelado vive
 * en el estado de un componente unos segundos.
 */
import type { components } from "./api/schema.gen";

type S = components["schemas"];

export type InfoKind = S["InfoFieldKindEnum"];
export type Info = S["Info"];
export type InfoField = S["InfoField"];
export type InfoInput = S["InfoInput"];

/** Las raíces de la API que llevan notas: `{root}/{id}/info/{field}/reveal`. */
export type InfoRoot = "recurrences" | "cards" | "loans" | "debts" | "accounts" | "budgets" | "goals";

export const INFO_KINDS: readonly InfoKind[] = ["text", "reference", "url", "username", "secret"];
export const INFO_LIMITS = { notes: 2000, fields: 20, label: 60, value: 500, url: 1000 } as const;
/** Cuántos segundos se ve un valor revelado antes de volver a ocultarse. */
export const REVEAL_SECONDS = 20;

const id = (value: string) => encodeURIComponent(value);
/** 1 a 65535, sin pasar por `Number`. */
const PORT = /^(?:[1-9]\d{0,3}|[1-5]\d{4}|6[0-4]\d{3}|65[0-4]\d{2}|655[0-2]\d|6553[0-5])$/;

/** `POST`: el ojito. Nada del valor en la ruta, solo ids. */
export function infoRevealPath(root: InfoRoot, itemId: string, fieldId: string): string {
  return `/${root}/${id(itemId)}/info/${id(fieldId)}/reveal`;
}

export function itemPath(root: InfoRoot, itemId: string): string {
  return `/${root}/${id(itemId)}`;
}

export const EMPTY_INFO: Info = { notes: null, fields: [] };

/** `secret` es siempre sensible; el resto, si la persona lo marca. */
export function isSensitive(kind: InfoKind, marked: boolean): boolean {
  return kind === "secret" || marked;
}

/**
 * Una URL de un campo: solo `https`, sin usuario ni contraseña, con un servidor de nombre (o IPv4) y sin espacios. Devuelve la URL tal cual para el
 * `href`, o `null` si no se debe abrir. El servidor aplica las mismas reglas; esto solo evita enlaces peligrosos y avisa antes de enviar.
 */
export function safeHttpsUrl(value: string): string | null {
  const text = value.trim();
  if (text.length === 0 || text.length > INFO_LIMITS.url || /[\s\\\u0000-\u001f\u007f]/.test(text)) return null;
  const match = /^https:\/\/([^/?#]*)([/?#].*)?$/i.exec(text);
  if (!match) return null;
  const authority = match[1];
  if (authority.includes("@")) return null;
  const host = /^(.*?)(?::(\d{1,5}))?$/.exec(authority);
  if (!host) return null;
  const [, name, port] = host;
  if (!/^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(name)) return null;
  if (port !== undefined && !PORT.test(port)) return null;
  return `https${text.slice(5)}`;
}

/** Un campo del editor. `key` es solo de React; `id` es el del servidor (campos existentes). */
export interface DraftField {
  key: number;
  id: string | null;
  kind: InfoKind;
  label: string;
  /** Lo que la persona escribe. Vacío en un campo sensible existente = conservar el que ya está guardado (la app nunca lo tiene). */
  value: string;
  sensitive: boolean;
  /** Estaba marcado como sensible en el servidor (para exigir el valor de nuevo si lo desmarca). */
  wasSensitive: boolean;
}

export interface Draft {
  notes: string;
  fields: DraftField[];
}

let counter = 0;
const nextKey = () => (counter += 1);

export function draftFromInfo(info: Info | null | undefined): Draft {
  return {
    notes: info?.notes ?? "",
    fields: (info?.fields ?? []).map((f) => ({
      key: nextKey(),
      id: f.id,
      kind: f.kind,
      label: f.label,
      value: f.sensitive ? "" : (f.value ?? ""),
      sensitive: f.sensitive,
      wasSensitive: f.sensitive,
    })),
  };
}

export function newField(kind: InfoKind = "text"): DraftField {
  return { key: nextKey(), id: null, kind, label: "", value: "", sensitive: kind === "secret", wasSensitive: false };
}

export type DraftProblem = "label_required" | "value_required" | "invalid_url" | "sensitive_value_required" | "too_many_fields" | "notes_too_long" | "value_too_long";
export type DraftProblems = { notes?: DraftProblem; count?: DraftProblem; fields: Record<number, { label?: DraftProblem; value?: DraftProblem }> };

/** Lo que el servidor rechazaría, antes de enviarlo. `{ fields: {} }` sin más claves = nada que corregir. */
export function draftProblems(draft: Draft): DraftProblems {
  const problems: DraftProblems = { fields: {} };
  if (draft.notes.length > INFO_LIMITS.notes) problems.notes = "notes_too_long";
  if (draft.fields.length > INFO_LIMITS.fields) problems.count = "too_many_fields";
  for (const f of draft.fields) {
    const out: { label?: DraftProblem; value?: DraftProblem } = {};
    if (f.label.trim() === "") out.label = "label_required";
    const value = f.value.trim();
    const sensitive = isSensitive(f.kind, f.sensitive);
    const keeps = f.id !== null && f.wasSensitive && value === "";
    if (keeps && !sensitive) out.value = "sensitive_value_required"; // desmarcar un secreto exige escribirlo de nuevo
    else if (!keeps && value === "") out.value = "value_required";
    else if (value.length > (f.kind === "url" ? INFO_LIMITS.url : INFO_LIMITS.value)) out.value = "value_too_long";
    else if (f.kind === "url" && value !== "" && safeHttpsUrl(value) === null) out.value = "invalid_url";
    if (out.label || out.value) problems.fields[f.key] = out;
  }
  return problems;
}

export function hasProblems(problems: DraftProblems): boolean {
  return Boolean(problems.notes || problems.count) || Object.keys(problems.fields).length > 0;
}

/**
 * El cuerpo de `info` para un alta o un `PATCH`. Un campo existente cuyo valor sensible no se tocó va **sin `value`** (el servidor conserva el suyo).
 * `fields` sustituye la lista entera, en este orden. Notas vacías = `null`.
 */
export function draftBody(draft: Draft): InfoInput {
  return {
    notes: draft.notes.trim() === "" ? null : draft.notes,
    fields: draft.fields.map((f) => {
      const value = f.value.trim();
      const sensitive = isSensitive(f.kind, f.sensitive);
      return {
        ...(f.id !== null ? { id: f.id } : {}),
        kind: f.kind,
        label: f.label.trim(),
        sensitive,
        ...(value !== "" ? { value } : {}),
      };
    }),
  };
}

/** ¿El borrador cambió algo respecto de lo que hay? (para pedir confirmación al cerrar el editor). */
export function draftChanged(draft: Draft, info: Info | null | undefined): boolean {
  const base = draftFromInfo(info);
  if (draft.notes !== base.notes || draft.fields.length !== base.fields.length) return true;
  return draft.fields.some((f, i) => {
    const b = base.fields[i];
    return f.id !== b.id || f.kind !== b.kind || f.label !== b.label || f.value !== b.value || f.sensitive !== b.sensitive;
  });
}

/** El resumen de una línea que se muestra en una lista: «2 datos · 1 sensible», o `null` si no hay nada. */
export function infoCounts(info: Info | null | undefined): { fields: number; sensitive: number; notes: boolean } {
  const fields = info?.fields ?? [];
  return { fields: fields.length, sensitive: fields.filter((f) => f.sensitive).length, notes: Boolean(info?.notes) };
}
