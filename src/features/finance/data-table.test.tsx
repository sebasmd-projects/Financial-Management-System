// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { click, mountScreen, typeInto, type Mounted } from "@/test/render";
import { BarChart } from "./charts";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
});

const rows = Array.from({ length: 12 }, (_, i) => ({
  key: String(i),
  label: `Mes ${i + 1}`,
  text: `Mes ${i + 1}`,
  values: [{ node: `$${(i + 1) * 100}`, width: (i + 1) * 8, raw: String((i + 1) * 100) }],
}));

describe("«Ver como tabla»: la tabla de la app (ordenar, filtrar, paginar)", () => {
  it("pagina de 10 en 10, filtra por texto y ordena por cifra sin usar Number", async () => {
    mounted = await mountScreen(<BarChart caption="Gasto" series={["Monto"]} rows={rows} />, {});
    const body = () => [...mounted!.host.querySelectorAll("figure details tbody tr")].map((tr) => tr.querySelector("th")?.textContent);
    expect(body()).toHaveLength(10);
    expect(mounted.host.querySelector("nav.pager")).toBeTruthy();
    click([...mounted.host.querySelectorAll("nav.pager button")].find((b) => b.textContent === "Siguiente") ?? null);
    expect(body()).toEqual(["Mes 11", "Mes 12"]);
    typeInto(mounted.host.querySelector<HTMLInputElement>('input[type="search"]')!, "mes 3");
    expect(body()).toEqual(["Mes 3"]);
    typeInto(mounted.host.querySelector<HTMLInputElement>('input[type="search"]')!, "");
    const sort = mounted.host.querySelector<HTMLButtonElement>('button.table__sort[aria-label="Ordenar por Monto"]')!;
    click(sort);
    click(sort);
    expect(sort.closest("th")?.getAttribute("aria-sort")).toBe("descending");
    expect(body()[0]).toBe("Mes 12");
  });

  it("el dibujo cabe: una columna por fila en una altura fija, decorativo y sin desbordar", async () => {
    mounted = await mountScreen(<BarChart caption="Gasto" series={["Monto"]} rows={rows} />, {});
    const plot = mounted.host.querySelector<HTMLElement>(".chart__plot")!;
    expect(plot.getAttribute("aria-hidden")).toBe("true");
    expect(plot.style.gridTemplateColumns).toBe("repeat(12, minmax(0, 1fr))");
    expect(plot.querySelectorAll(".chart__col")).toHaveLength(12);
  });
});
