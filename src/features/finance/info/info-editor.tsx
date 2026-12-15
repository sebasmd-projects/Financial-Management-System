"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { INFO_KINDS, INFO_LIMITS, draftBody, draftFromInfo, draftProblems, hasProblems, isSensitive, itemPath, newField, type Draft, type DraftField, type Info, type InfoKind, type InfoRoot } from "../../../../core/info";
import { Banner, Checkbox, SelectField, TextArea, TextField } from "../kit";
import { api } from "@/api";
import { useSubmit } from "../hooks";

/**
 * El editor de notas y datos de un ítem (en un diálogo). Un dato sensible que ya existe se muestra con el valor VACÍO: la aplicación nunca lo tiene;
 * dejarlo vacío lo conserva y escribir uno nuevo lo reemplaza. Para quitarle la marca de sensible hay que volver a escribir el valor.
 */
export function InfoEditor({ root, id, info, onCancel, onSaved }: { root: InfoRoot; id: string; info: Info; onCancel: () => void; onSaved: () => void }) {
  const { dict, locale } = useI18n();
  const t = dict.fin.info;
  const submit = useSubmit();
  const [draft, setDraft] = useState<Draft>(() => draftFromInfo(info));
  const [touched, setTouched] = useState(false);
  const problems = draftProblems(draft);

  const patch = (key: number, change: Partial<DraftField>) => setDraft((d) => ({ ...d, fields: d.fields.map((f) => (f.key === key ? { ...f, ...change } : f)) }));
  const move = (index: number, by: -1 | 1) =>
    setDraft((d) => {
      const fields = [...d.fields];
      const [item] = fields.splice(index, 1);
      fields.splice(index + by, 0, item);
      return { ...d, fields };
    });

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (hasProblems(problems)) return;
    const body = draftBody(draft);
    const result = await submit.run(body, (key) => api.patch(itemPath(root, id), { info: body }, { idempotencyKey: key, locale }));
    if (result.ok) onSaved();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="fin-form">
      <TextArea label={t.notes} hint={t.notesHint} value={draft.notes} onChange={(notes) => setDraft((d) => ({ ...d, notes }))} maxLength={INFO_LIMITS.notes} rows={4} error={touched && problems.notes ? t.problems[problems.notes] : null} />
      <h3 className="title-s">{t.fieldsTitle}</h3>
      {draft.fields.map((field, index) => {
        const mine = touched ? problems.fields[field.key] : undefined;
        const sensitive = isSensitive(field.kind, field.sensitive);
        const keeping = field.id !== null && field.wasSensitive && field.value === "";
        return (
          <fieldset key={field.key} className="info-edit">
            <legend className="visually-hidden">{field.label || `${t.fieldsTitle} ${index + 1}`}</legend>
            <SelectField
              label={t.kind}
              value={field.kind}
              onChange={(kind) => patch(field.key, { kind: kind as InfoKind, sensitive: kind === "secret" ? true : field.sensitive })}
              options={INFO_KINDS.map((k) => ({ value: k, label: t.kinds[k] }))}
            />
            <TextField label={t.label} hint={t.labelHint} value={field.label} onChange={(label) => patch(field.key, { label })} maxLength={INFO_LIMITS.label} required error={mine?.label ? t.problems[mine.label] : null} />
            <TextField
              label={t.value}
              hint={keeping ? t.valueKeep : undefined}
              value={field.value}
              onChange={(value) => patch(field.key, { value })}
              type={sensitive ? "password" : "text"}
              autoComplete={sensitive ? "new-password" : "off"}
              maxLength={field.kind === "url" ? INFO_LIMITS.url : INFO_LIMITS.value}
              required={!keeping}
              error={mine?.value ? t.problems[mine.value] : null}
            />
            <Checkbox label={t.sensitive} hint={field.kind === "secret" ? t.sensitiveAlways : undefined} checked={sensitive} disabled={field.kind === "secret"} onChange={(checked) => patch(field.key, { sensitive: checked })} />
            <div className="actions">
              <button type="button" className="button button--ghost" disabled={index === 0} onClick={() => move(index, -1)}>
                {t.up}
              </button>
              <button type="button" className="button button--ghost" disabled={index === draft.fields.length - 1} onClick={() => move(index, 1)}>
                {t.down}
              </button>
              <button type="button" className="button button--ghost" onClick={() => setDraft((d) => ({ ...d, fields: d.fields.filter((f) => f.key !== field.key) }))}>
                {t.remove}
              </button>
            </div>
          </fieldset>
        );
      })}
      {touched && problems.count && <p className="field__error">{t.problems[problems.count]}</p>}
      <button type="button" className="button button--ghost" disabled={draft.fields.length >= INFO_LIMITS.fields} onClick={() => setDraft((d) => ({ ...d, fields: [...d.fields, newField()] }))}>
        {t.add}
      </button>
      {submit.error && <Banner tone="negative" live="assertive">{submit.error}</Banner>}
      <div className="actions">
        <button type="submit" className="button button--primary" disabled={submit.pending}>
          {submit.pending ? t.saving : t.save}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
