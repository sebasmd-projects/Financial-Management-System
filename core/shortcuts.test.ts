import { describe, expect, it } from "vitest";
import { shortcutLabel } from "./shortcuts";

describe("un atajo del Resumen se lee como una tarjeta de Gastos fijos", () => {
  it("el texto del banco: el tipo de movimiento de título y el resto en tipo título", () => {
    expect(shortcutLabel("TRANSFERENCIA A *3013547253")).toEqual({ title: "Transferencia", detail: "A *3013547253" });
    expect(shortcutLabel("BRE-B a SANTIAGO PATINO ORTIZ (llave 1001479150)")).toEqual({ title: "Bre-b", detail: "A Santiago Patino Ortiz (Llave 1001479150)" });
    expect(shortcutLabel("COMPRA EN TIENDA D1 CALLE 80")).toEqual({ title: "Compra", detail: "En Tienda D1 Calle 80" });
  });

  it("las siglas se quedan en mayúsculas y los conectores de en medio en minúscula", () => {
    expect(shortcutLabel("PAGO QR A PANADERIA DE LA ESQUINA")).toEqual({ title: "Pago QR", detail: "A Panaderia de la Esquina" });
    expect(shortcutLabel("PAGO PSE DE CLARO")).toEqual({ title: "Pago PSE", detail: "De Claro" });
  });

  it("sin palabra que separe, todo es título y no hay detalle", () => {
    expect(shortcutLabel("NETFLIX.COM")).toEqual({ title: "Netflix.com", detail: "" });
  });

  it("lo que escribió la persona no se toca, salvo la primera letra", () => {
    expect(shortcutLabel("Gasolina")).toEqual({ title: "Gasolina", detail: "" });
    expect(shortcutLabel("mercado en el D1")).toEqual({ title: "Mercado", detail: "En el D1" });
    expect(shortcutLabel("  Almuerzo con Juan  ")).toEqual({ title: "Almuerzo con Juan", detail: "" });
  });
});
