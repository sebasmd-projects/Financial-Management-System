import { test as base } from "playwright-bdd";
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { authFile, MODE, SHOTS_DIR, type Persona } from "../support/env";
import { Fms } from "../pages/fms";

export interface Observed {
  /** Respuestas de la API del FMS con estado ≥ 400: método, ruta (sin consulta), estado y `code` del cuerpo. Nunca importes. */
  apiErrors: { method: string; path: string; status: number; code: string }[];
  /** Escrituras a la API del FMS (POST/PATCH/PUT/DELETE) con su estado: si un formulario inválido guardó algo, sale aquí. */
  writes: { method: string; path: string; status: number }[];
  consoleErrors: string[];
  pageErrors: string[];
  /** Estado que comparten los pasos de un escenario (ids creados, nombres, etc.). */
  memo: Record<string, string>;
}

const PERSONAS: Persona[] = ["vacio", "crea", "demo", "nuevo"];

function personaOf(tags: string[]): Persona {
  const hit = tags.map((t) => t.replace(/^@/, "")).find((t) => t.startsWith("as-"));
  const name = (hit?.slice(3) ?? "demo") as Persona;
  if (!PERSONAS.includes(name)) throw new Error(`Etiqueta @as-${name} desconocida`);
  return name;
}

export const test = base.extend<{ observed: Observed; shotIndex: { n: number }; fms: Fms }>({
  // La sesión sale del login real (global-setup). En remoto solo existe la cuenta del propietario (`demo`).
  storageState: async ({ $tags }, use) => use(authFile(MODE === "remote" ? "demo" : personaOf($tags))),
  colorScheme: async ({ $tags }, use) => use($tags.includes("@dark") ? "dark" : "light"),
  observed: async ({ page }, use) => {
    const observed: Observed = { apiErrors: [], writes: [], consoleErrors: [], pageErrors: [], memo: {} };
    // Contra un sitio DESPLEGADO la suite es de solo lectura: cualquier escritura del navegador a la API se aborta (y se cuenta).
    if (MODE === "remote") {
      await page.route(/\/(api\/fms|_allauth)\//, (route) => {
        const m = route.request().method();
        if (m === "GET" || m === "HEAD" || m === "OPTIONS") return route.continue();
        observed.writes.push({ method: m, path: new URL(route.request().url()).pathname, status: 0 });
        return route.abort("blockedbyclient");
      });
    }
    page.on("response", async (res) => {
      const url = new URL(res.url());
      if (!url.pathname.startsWith("/api/fms/")) return;
      const method = res.request().method();
      if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") observed.writes.push({ method, path: url.pathname, status: res.status() });
      if (res.status() < 400) return;
      let code = "";
      try {
        code = String(((await res.json()) as { code?: unknown }).code ?? "");
      } catch {
        /* sin cuerpo JSON */
      }
      observed.apiErrors.push({ method: res.request().method(), path: url.pathname, status: res.status(), code });
    });
    page.on("console", (m) => {
      if (m.type() === "error") observed.consoleErrors.push(m.text().slice(0, 200));
    });
    page.on("pageerror", (e) => observed.pageErrors.push(String(e.message).slice(0, 200)));
    await use(observed);
  },
  shotIndex: async ({}, use) => use({ n: 0 }),
  fms: async ({ page, observed }, use) => use(new Fms(page, observed)),
});

/** Nombre de archivo seguro a partir de un título. */
export function slug(text: string, max = 60): string {
  return (
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, max) || "paso"
  );
}

export function shotPath(project: string, feature: string, scenario: string, n: number, step: string): string {
  const dir = path.join(SHOTS_DIR, project, slug(feature, 40), slug(scenario, 70));
  mkdirSync(dir, { recursive: true });
  return path.join(dir, `${String(n).padStart(2, "0")}-${slug(step)}.png`);
}

export function indexShot(entry: Record<string, string | number>): void {
  mkdirSync(SHOTS_DIR, { recursive: true });
  appendFileSync(path.join(SHOTS_DIR, "index.jsonl"), JSON.stringify(entry) + "\n");
}
