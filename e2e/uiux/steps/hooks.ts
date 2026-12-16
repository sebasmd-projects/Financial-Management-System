import { createBdd } from "playwright-bdd";
import path from "node:path";
import { test, indexShot, shotPath } from "./fixtures";
import { SHOTS_DIR } from "../support/env";

const { AfterStep, After } = createBdd(test);

/** Una captura DESPUÉS de cada paso: es el registro visual de cada flujo (se enlaza desde REPORT.md y el informe HTML). */
AfterStep(async ({ page, $step, $testInfo, shotIndex }) => {
  shotIndex.n += 1;
  const project = $testInfo.project.name;
  const feature = path.basename($testInfo.file).replace(/\.feature\.spec\.js$/, "").replace(/\.spec\.js$/, "");
  const file = shotPath(project, feature, $testInfo.title, shotIndex.n, $step.title);
  try {
    await page.screenshot({ path: file, animations: "disabled" });
  } catch {
    return; // la página se cerró (p. ej. el paso falló por navegar): no oculta el fallo real
  }
  await $testInfo.attach(`${String(shotIndex.n).padStart(2, "0")} ${$step.title}`.slice(0, 120), { path: file, contentType: "image/png" });
  indexShot({ project, feature, scenario: $testInfo.title, n: shotIndex.n, step: $step.title, file: path.relative(SHOTS_DIR, file) });
});

/** Si el escenario falla, deja constancia de las respuestas de la API que fallaron (estado y código, nunca importes). */
After(async ({ observed, $testInfo }) => {
  if (observed.apiErrors.length || observed.pageErrors.length) {
    await $testInfo.attach("observado.json", {
      body: JSON.stringify({ apiErrors: observed.apiErrors, pageErrors: observed.pageErrors, consoleErrors: observed.consoleErrors.slice(0, 10) }, null, 2),
      contentType: "application/json",
    });
  }
});
