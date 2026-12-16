import { paths, query } from "./paths";

describe("rutas de la API: nada de montos en la URL", () => {
  it("rechaza las claves que llevan montos", () => {
    for (const key of ["amount", "min_amount", "max_amount", "balance", "total", "price", "value"]) expect(() => query({ [key]: "100" })).toThrow(/Montos fuera de la URL/);
  });
  it("arma la consulta sin vacíos", () => {
    expect(query({ period: "2026-11", unread: true, none: null, empty: "" })).toBe("?period=2026-11&unread=true");
    expect(paths.notifications(true)).toBe("/notifications?unread=true");
    expect(paths.summaryBoth("h1", "2026-10")).toBe("/summary?scope=both&household_id=h1&period=2026-10");
  });
  it("las rutas con ids los codifican", () => {
    expect(paths.pushEndpoint("a/b")).toBe("/push/endpoints/a%2Fb");
  });
});

describe("rutas de la API: el tamaño de página", () => {
  it("ninguna pide más de 100 (FMS_PAGE_SIZE_MAX del backend: más es un 400 invalid_page y la pantalla queda en error)", () => {
    let seen = 0;
    for (const [name, build] of Object.entries(paths)) {
      let url: string;
      try {
        url = typeof build === "function" ? (build as (...args: string[]) => string)("x", "x", "x") : (build as string);
      } catch {
        continue; // un argumento de prueba que la ruta rechaza (p. ej. una clave con montos): no es una lista
      }
      const size = new URL(url, "http://localhost").searchParams.get("page_size");
      if (size === null) continue;
      seen += 1;
      expect([name, Number(size) <= 100]).toEqual([name, true]);
    }
    expect(seen).toBeGreaterThan(3);
  });
});
