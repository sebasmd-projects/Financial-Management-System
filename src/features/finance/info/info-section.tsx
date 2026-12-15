"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { errorText } from "@/api/errors";
import { useI18n } from "@/i18n/provider";
import { Icon } from "@/ui/icons";
import { EMPTY_INFO, REVEAL_SECONDS, infoRevealPath, safeHttpsUrl, type Info, type InfoField, type InfoRoot } from "../../../../core/info";
import { fill } from "../helpers";
import { Banner, Modal, Section } from "../kit";
import { InfoEditor } from "./info-editor";

type Revealed = Record<string, string>;

/**
 * «Notas y datos» de un ítem (propietario, 2026-12-15): la nota, y cada dato con su etiqueta. Un dato sensible sale como «••••••••» y solo se ve con
 * el ojito (`POST …/info/{id}/reveal`: el servidor pide haber confirmado la contraseña o el código hace menos de 10 minutos y `api` abre el aviso de
 * reautenticación si hace falta). El valor revelado vive **solo en el estado de este componente**: se vuelve a ocultar a los {REVEAL_SECONDS} segundos,
 * al ocultar la pestaña y al desmontar; no va a una URL, a un registro ni a un almacenamiento. Copiar usa el portapapeles del navegador.
 * Un enlace (`url`) se abre con `rel="noopener noreferrer"` y `target="_blank"` y solo si es https sin credenciales.
 */
export function InfoSection({ root, id, info: given, canEdit = true, canReveal = true, onChanged }: { root: InfoRoot; id: string; info: Info | undefined; canEdit?: boolean; canReveal?: boolean; onChanged: () => void }) {
  const { dict, locale } = useI18n();
  const t = dict.fin.info;
  const info = given ?? EMPTY_INFO;
  const [revealed, setRevealed] = useState<Revealed>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<{ id: string; ok: boolean } | null>(null);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const hide = useCallback((fieldId: string) => {
    const timer = timers.current.get(fieldId);
    if (timer) clearTimeout(timer);
    timers.current.delete(fieldId);
    setRevealed((current) => {
      if (!(fieldId in current)) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
  }, []);
  const hideAll = useCallback(() => {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
    setRevealed({});
  }, []);

  useEffect(() => {
    const away = () => {
      if (document.visibilityState === "hidden") hideAll();
    };
    document.addEventListener("visibilitychange", away);
    const pending = timers.current;
    return () => {
      document.removeEventListener("visibilitychange", away);
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
    };
  }, [hideAll]);

  async function onReveal(field: InfoField) {
    if (field.id in revealed) return hide(field.id);
    setBusy(field.id);
    setError(null);
    const result = await api.post<{ id: string; value: string }>(infoRevealPath(root, id, field.id), undefined, { locale });
    setBusy(null);
    if (!result.ok) return setError(errorText(result, dict.fin.errors));
    setRevealed((current) => ({ ...current, [field.id]: result.data.value }));
    timers.current.set(field.id, setTimeout(() => hide(field.id), REVEAL_SECONDS * 1000));
  }

  async function onCopy(field: InfoField, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied({ id: field.id, ok: true });
    } catch {
      setCopied({ id: field.id, ok: false });
    }
    setTimeout(() => setCopied((current) => (current?.id === field.id ? null : current)), 2500);
  }

  const empty = !info.notes && info.fields.length === 0;
  return (
    <Section
      title={t.title}
      aside={
        canEdit ? (
          <button type="button" className="button button--ghost" onClick={() => { setSaved(false); setEditing(true); }}>
            {t.edit}
          </button>
        ) : undefined
      }
    >
      {saved && (
        <Banner tone="positive">
          <p>{t.saved}</p>
        </Banner>
      )}
      {error && <Banner tone="negative" live="assertive">{error}</Banner>}
      {empty && <p className="muted">{t.empty}</p>}
      {info.notes && <p className="info-notes">{info.notes}</p>}
      {info.fields.length > 0 && (
        <ul className="info-fields">
          {info.fields.map((field) => {
            const shown = field.sensitive ? revealed[field.id] : (field.value ?? "");
            const href = field.kind === "url" && shown !== undefined ? safeHttpsUrl(shown) : null;
            const name = field.label;
            return (
              <li key={field.id} className="info-field">
                <span className="muted info-field__label">
                  {field.label} · {t.kinds[field.kind]}
                  {field.sensitive ? ` · ${t.sensitiveTag}` : ""}
                </span>
                <span className="info-field__row">
                  {shown === undefined ? (
                    <span className="info-field__masked" aria-label={t.masked}>
                      {t.masked}
                    </span>
                  ) : href ? (
                    <a className="info-field__value" href={href} target="_blank" rel="noopener noreferrer" aria-label={fill(t.open, { label: name })}>
                      {shown} <Icon name="external" size={16} />
                    </a>
                  ) : (
                    <span className="info-field__value">{shown}</span>
                  )}
                  {field.sensitive && canReveal && (
                    <button type="button" className="icon-button" disabled={busy === field.id} aria-pressed={shown !== undefined} aria-label={fill(shown === undefined ? t.reveal : t.hide, { label: name })} onClick={() => void onReveal(field)}>
                      <Icon name={shown === undefined ? "eye" : "eye-off"} size={20} />
                    </button>
                  )}
                  {shown !== undefined && (
                    <button type="button" className="icon-button" aria-label={fill(t.copy, { label: name })} onClick={() => void onCopy(field, shown)}>
                      <Icon name="copy" size={20} />
                    </button>
                  )}
                  {copied?.id === field.id && (
                    <span className="hint" role="status">
                      {copied.ok ? t.copied : t.copyFailed}
                    </span>
                  )}
                </span>
                {field.sensitive && shown !== undefined && <span className="hint">{fill(t.hideSoon, { seconds: String(REVEAL_SECONDS) })}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {!canReveal && info.fields.some((f) => f.sensitive) && <p className="hint">{t.viewerNoReveal}</p>}
      <Modal open={editing} title={t.editTitle} onClose={() => setEditing(false)}>
        <InfoEditor
          root={root}
          id={id}
          info={info}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            hideAll(); // lo revelado puede ser el valor de antes de guardar
            setEditing(false);
            setSaved(true);
            onChanged();
          }}
        />
      </Modal>
    </Section>
  );
}
