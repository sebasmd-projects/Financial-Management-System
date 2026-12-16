import path from "node:path";

/** Raíz de la suite (`e2e/uiux`). */
export const SUITE_DIR = path.resolve(__dirname, "..");
/** Raíz del repositorio del FMS (`e2e/uiux/../..`). */
export const FMS_DIR = path.resolve(SUITE_DIR, "..", "..");
export const STATE_DIR = path.join(SUITE_DIR, ".state");
export const AUTH_DIR = path.join(STATE_DIR, "auth");
export const REPORT_DIR = path.join(SUITE_DIR, "report");
export const SHOTS_DIR = path.join(REPORT_DIR, "shots");

/** `local`: la suite levanta Django + fms-web propios. `remote`: apunta a un sitio YA desplegado (solo lectura). */
export const MODE: "local" | "remote" = process.env.UIUX_BASE_URL ? "remote" : "local";
export const API_PORT = Number(process.env.UIUX_API_PORT ?? 8110);
export const WEB_PORT = Number(process.env.UIUX_WEB_PORT ?? 3110);
export const BASE_URL = (process.env.UIUX_BASE_URL ?? `http://127.0.0.1:${WEB_PORT}`).replace(/\/$/, "");
export const API_URL = `http://127.0.0.1:${API_PORT}`;

/** Credenciales de PRUEBA del seed local (públicas a propósito; ver `support/seed_users.py`). */
export const TEST_PASSWORD = "Uiux-Test-Passw0rd!2026";
export const TEST_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

export type Persona = "vacio" | "crea" | "demo" | "nuevo";

export interface Credentials {
  email: string;
  password: string;
  totpSecret: string;
}

/**
 * Credenciales de cada persona. En local, las del seed. En remoto, UNA cuenta del propietario por variables de entorno
 * (`UIUX_EMAIL`, `UIUX_PASSWORD`, `UIUX_TOTP_SECRET`): nunca se escriben en el repositorio ni en el informe.
 */
export function credentials(persona: Persona): Credentials {
  if (MODE === "remote") {
    const email = process.env.UIUX_EMAIL;
    const password = process.env.UIUX_PASSWORD;
    const totpSecret = process.env.UIUX_TOTP_SECRET;
    if (!email || !password || !totpSecret) {
      throw new Error("Modo remoto: define UIUX_EMAIL, UIUX_PASSWORD y UIUX_TOTP_SECRET (solo en tu entorno, nunca en git).");
    }
    return { email, password, totpSecret };
  }
  return { email: `${persona}@example.test`, password: TEST_PASSWORD, totpSecret: TEST_TOTP_SECRET };
}

export function authFile(persona: Persona): string {
  return path.join(AUTH_DIR, `${persona}.json`);
}

/** Chromium ya instalado, si lo hay (entornos sin descarga); si no, el de `npx playwright install chromium`. */
export function chromiumPath(): string | undefined {
  return process.env.UIUX_CHROMIUM || undefined;
}
