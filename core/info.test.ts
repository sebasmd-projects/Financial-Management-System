import { describe, expect, it } from "vitest";
import { draftBody, draftChanged, draftFromInfo, draftProblems, hasProblems, infoCounts, infoRevealPath, isSensitive, newField, safeHttpsUrl, type Info } from "./info";

const INFO: Info = {
  notes: "Torre 2",
  fields: [
    { id: "11111111-1111-4111-8111-111111111111", kind: "username", label: "Usuario", sensitive: false, has_value: true, value: "juan" },
    { id: "22222222-2222-4222-8222-222222222222", kind: "secret", label: "Clave", sensitive: true, has_value: true, value: null },
  ],
};

describe("URL de un campo", () => {
  it.each(["https://pagos.edificio.co/login", "HTTPS://Ejemplo.com/a?b=c#d", "https://pagos.co:8443/x", "  https://203.0.113.9/x  "])("acepta %s", (url) => {
    expect(safeHttpsUrl(url)).toMatch(/^https:\/\//);
  });
  it.each(["http://pagos.co", "javascript:alert(1)", "//pagos.co", "pagos.co", "https://user:pw@pagos.co", "https://pagos.co@evil.com", "https://pagos .co", "https://pagos.co/a b", "https://pagos.co\\@evil.com", "https://", "https:///x", "https://pagos.co:99999", "https://ex_ample.com", "https://[::1]/", "https://exámple.com", "data:text/html,x", "", "https://" + "a".repeat(1001)])("rechaza %j", (url) => {
    expect(safeHttpsUrl(url)).toBeNull();
  });
  it("normaliza el esquema a minúsculas", () => {
    expect(safeHttpsUrl("HTTPS://X.co/A")).toBe("https://X.co/A");
  });
});

describe("la ruta del ojito", () => {
  it("lleva solo ids", () => {
    expect(infoRevealPath("recurrences", "a/b", "c d")).toBe("/recurrences/a%2Fb/info/c%20d/reveal");
  });
});

describe("el borrador del editor", () => {
  it("un campo sensible existente sale vacío y se envía sin value (el servidor conserva el suyo)", () => {
    const draft = draftFromInfo(INFO);
    expect(draft.fields[1]).toMatchObject({ value: "", sensitive: true, wasSensitive: true });
    expect(hasProblems(draftProblems(draft))).toBe(false);
    const body = draftBody(draft);
    expect(body.notes).toBe("Torre 2");
    expect(body.fields?.[1]).toEqual({ id: "22222222-2222-4222-8222-222222222222", kind: "secret", label: "Clave", sensitive: true });
    expect(body.fields?.[0]).toEqual({ id: "11111111-1111-4111-8111-111111111111", kind: "username", label: "Usuario", sensitive: false, value: "juan" });
  });
  it("escribir un valor nuevo lo envía; desmarcar un sensible sin escribirlo de nuevo no se deja", () => {
    const draft = draftFromInfo(INFO);
    draft.fields[1].value = "otra-clave";
    expect(draftBody(draft).fields?.[1]).toMatchObject({ value: "otra-clave" });
    const leak = draftFromInfo({ ...INFO, fields: [{ ...INFO.fields[0], kind: "text", sensitive: true, value: null }] });
    leak.fields[0].sensitive = false;
    const problems = draftProblems(leak);
    expect(problems.fields[leak.fields[0].key]?.value).toBe("sensitive_value_required");
    leak.fields[0].value = "ahora-visible";
    expect(hasProblems(draftProblems(leak))).toBe(false);
  });
  it("un campo nuevo necesita etiqueta y valor; una URL, que sea https; y hay topes", () => {
    const draft = draftFromInfo(null);
    const field = newField("url");
    draft.fields.push(field);
    expect(draftProblems(draft).fields[field.key]).toEqual({ label: "label_required", value: "value_required" });
    field.label = "Pagar";
    field.value = "http://x.co";
    expect(draftProblems(draft).fields[field.key]).toEqual({ value: "invalid_url" });
    field.value = "https://x.co/p";
    expect(hasProblems(draftProblems(draft))).toBe(false);
    expect(draftBody(draft)).toEqual({ notes: null, fields: [{ kind: "url", label: "Pagar", sensitive: false, value: "https://x.co/p" }] });
    draft.notes = "x".repeat(2001);
    expect(draftProblems(draft).notes).toBe("notes_too_long");
    draft.notes = "";
    draft.fields = Array.from({ length: 21 }, () => ({ ...newField(), label: "a", value: "b" }));
    expect(draftProblems(draft).count).toBe("too_many_fields");
  });
  it("un secreto siempre es sensible", () => {
    expect(isSensitive("secret", false)).toBe(true);
    expect(isSensitive("text", false)).toBe(false);
    expect(newField("secret").sensitive).toBe(true);
    const draft = draftFromInfo(null);
    draft.fields.push({ ...newField("secret"), label: "Clave", value: "x", sensitive: false });
    expect(draftBody(draft).fields?.[0].sensitive).toBe(true);
  });
  it("detecta si cambió algo y cuenta lo que hay", () => {
    const draft = draftFromInfo(INFO);
    expect(draftChanged(draft, INFO)).toBe(false);
    draft.notes = "otra";
    expect(draftChanged(draft, INFO)).toBe(true);
    expect(infoCounts(INFO)).toEqual({ fields: 2, sensitive: 1, notes: true });
    expect(infoCounts(null)).toEqual({ fields: 0, sensitive: 0, notes: false });
  });
});
