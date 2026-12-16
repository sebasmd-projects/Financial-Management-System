import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";
import { chromiumPath, REPORT_DIR, BASE_URL, MODE } from "./support/env";

/**
 * Suite UI/UX del FMS en Gherkin. Etiquetas (ver README):
 *   @smoke       caminos críticos, solo lectura (también contra un sitio desplegado: `--base-url`)
 *   @regression  todo, incluidas las combinaciones de datos vacíos y las altas (3+ por entidad)
 *   @responsive  corre además a 390 px (móvil); lo demás, solo a 1440 px (escritorio)
 *   @known-bug-N fallo CONOCIDO (1: Configuración, 2: aviso «¿Te cobraron…?», 3: cuenta de efectivo)
 * Se elige con `UIUX_TAGS` (expresión de etiquetas de Cucumber), p. ej. `@smoke` o `@regression and not @known-bug-1`.
 */
const tags = process.env.UIUX_TAGS || (MODE === "remote" ? "@smoke and @readonly" : undefined);
const testDir = defineBddConfig({
  features: "features/**/*.feature",
  steps: ["steps/**/*.ts"],
  tags,
  outputDir: ".features-gen",
});

const executablePath = chromiumPath();
const launchOptions = { executablePath };

export default defineConfig({
  testDir,
  globalSetup: "./global-setup.ts",
  globalTeardown: "./global-teardown.ts",
  outputDir: "test-results",
  // Las altas comparten la cuenta `crea` y los listados dependen del orden: un solo worker, en serie, es lo determinista.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: `${REPORT_DIR}/html`, open: "never" }],
    ["json", { outputFile: `${REPORT_DIR}/results.json` }],
  ],
  use: {
    baseURL: BASE_URL,
    locale: "es-CO",
    timezoneId: "America/Bogota",
    trace: "retain-on-failure",
    video: "off",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    launchOptions,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, launchOptions } },
    {
      name: "mobile",
      grep: /@responsive/,
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, launchOptions },
    },
  ],
});
