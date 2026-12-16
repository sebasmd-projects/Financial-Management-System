import { mkdirSync, rmSync } from "node:fs";
import { AUTH_DIR, MODE, STATE_DIR } from "./support/env";
import { loginAs } from "./support/login";
import { startLocalStack, stopLocalStack } from "./support/stack";
import { seedDemoData } from "./support/seed-data";

/**
 * Local: levanta Django + fms-web, siembra cuentas y datos y entra con cada persona (login real + TOTP).
 * Remoto (`UIUX_BASE_URL`): no levanta ni escribe nada; solo entra con la cuenta de `UIUX_EMAIL`.
 */
export default async function globalSetup(): Promise<void> {
  rmSync(AUTH_DIR, { recursive: true, force: true });
  mkdirSync(STATE_DIR, { recursive: true });
  if (MODE === "remote") {
    await loginAs("demo");
    return;
  }
  stopLocalStack(); // restos de una ejecución anterior que no se cerró
  await startLocalStack();
  for (const persona of ["vacio", "crea", "demo"] as const) await loginAs(persona);
  await seedDemoData();
}
