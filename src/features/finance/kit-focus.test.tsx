// @vitest-environment happy-dom
import { act, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { typeInto, wait, mountScreen, type Mounted } from "@/test/render";
import { AmountField, SelectField, TextField } from "./kit";

/** Un formulario como los de las pantallas: validación al enviar y, opcionalmente, un error de campo que llega del servidor (422). */
function Demo({ serverError = false }: { serverError?: boolean }) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Falta el nombre";
    if (!amount.trim()) next.amount = "Falta el monto";
    if (!kind) next.kind = "Falta el tipo";
    setErrors(next);
    if (Object.keys(next).length === 0 && serverError) {
      await new Promise((resolve) => setTimeout(resolve, 5));
      setErrors({ amount: "El servidor no acepta este monto" });
    }
  }
  return (
    <form onSubmit={submit} noValidate>
      <TextField label="Nombre" value={name} onChange={setName} error={errors.name} />
      <AmountField label="Monto" value={amount} onChange={setAmount} error={errors.amount} />
      <SelectField label="Tipo" value={kind} onChange={setKind} placeholder="Elige" options={[{ value: "a", label: "A" }]} error={errors.kind} />
      <button type="submit">Guardar</button>
    </form>
  );
}

let view: Mounted | null = null;
afterEach(() => {
  view?.unmount();
  view = null;
});

const field = (label: string) => view!.host.querySelector<HTMLInputElement>(`#${CSS.escape([...view!.host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))!.htmlFor)}`)!;
const submit = () => act(() => { view!.host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
const focusButton = () => act(() => view!.host.querySelector("button")!.focus());

describe("foco al primer campo inválido (kit)", () => {
  it("tras un envío inválido el foco pasa del botón al primer campo con error", async () => {
    view = await mountScreen(<Demo />, {});
    focusButton();
    submit();
    await wait();
    expect(document.activeElement).toBe(field("Nombre"));
    expect(field("Nombre").getAttribute("aria-invalid")).toBe("true");
    expect(field("Nombre").getAttribute("aria-describedby")).toMatch(/-error$/);
  });

  it("si el primero ya es válido, va al primero que falla; y un reenvío con los mismos errores devuelve el foco ahí", async () => {
    view = await mountScreen(<Demo />, {});
    typeInto(field("Nombre"), "Ahorros");
    focusButton();
    submit();
    await wait();
    expect(document.activeElement).toBe(field("Monto"));
    focusButton();
    submit();
    await wait();
    expect(document.activeElement).toBe(field("Monto"));
  });

  it("Enter dentro de otro campo (el foco ya está en un campo) también lleva al primero con error", async () => {
    view = await mountScreen(<Demo />, {});
    typeInto(field("Monto"), "10");
    act(() => field("Tipo").focus());
    submit();
    await wait();
    expect(document.activeElement).toBe(field("Nombre"));
  });

  it("el error de campo que llega después del servidor (422) también recibe el foco", async () => {
    view = await mountScreen(<Demo serverError />, {});
    typeInto(field("Nombre"), "Ahorros");
    typeInto(field("Monto"), "10");
    typeInto(field("Tipo"), "a");
    focusButton();
    submit();
    await wait(40);
    expect(field("Monto").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(field("Monto"));
  });

  it("un error que aparece mientras se escribe en otro campo (sin envío) no le quita el foco", async () => {
    view = await mountScreen(<Demo />, {});
    focusButton();
    submit();
    await wait();
    act(() => field("Tipo").focus());
    typeInto(field("Tipo"), "a"); // se corrige el tipo; el error de Nombre y Monto ya estaba
    expect(document.activeElement).toBe(field("Tipo"));
  });
});
