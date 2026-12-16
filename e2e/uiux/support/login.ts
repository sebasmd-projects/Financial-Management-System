import { request, type APIRequestContext } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { AUTH_DIR, authFile, BASE_URL, credentials, type Persona } from "./env";
import { totp } from "./totp";

/**
 * Inicio de sesión REAL (contraseña + TOTP) contra la API headless de allauth que atiende el mismo origen que la web
 * (`/_allauth/browser/v1/...`, como el CV). Guarda las cookies en `.state/auth/<persona>.json` (storageState).
 */
export async function loginAs(persona: Persona): Promise<void> {
  const cred = credentials(persona);
  const api = await request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: { Origin: BASE_URL } });
  try {
    await api.get("/_allauth/browser/v1/auth/session"); // pone la cookie CSRF
    const login = await api.post("/_allauth/browser/v1/auth/login", {
      data: { email: cred.email, password: cred.password },
      headers: { "X-CSRFToken": await csrfToken(api) },
    });
    if (login.status() !== 200 && login.status() !== 401) throw new Error(`login ${persona}: HTTP ${login.status()}`);
    const flows = ((await login.json()).data?.flows ?? []) as { id: string; is_pending?: boolean }[];
    if (flows.some((f) => f.id === "mfa_authenticate" && f.is_pending)) {
      // allauth no acepta dos veces el mismo código: se prueba el paso actual y los vecinos.
      let ok = false;
      for (const step of [0, 1, -1]) {
        const res = await api.post("/_allauth/browser/v1/auth/2fa/authenticate", {
          data: { code: totp(cred.totpSecret, step) },
          headers: { "X-CSRFToken": await csrfToken(api) },
        });
        if (res.status() === 200) {
          ok = true;
          break;
        }
      }
      if (!ok) throw new Error(`login ${persona}: el código TOTP no fue aceptado`);
    } else if (login.status() !== 200) {
      throw new Error(`login ${persona}: flujo inesperado (${flows.map((f) => f.id).join(",")})`);
    }
    mkdirSync(AUTH_DIR, { recursive: true });
    await api.storageState({ path: authFile(persona) });
  } finally {
    await api.dispose();
  }
}

async function csrfToken(api: APIRequestContext): Promise<string> {
  const state = await api.storageState();
  const token = state.cookies.find((c) => c.name === "csrftoken")?.value;
  if (!token) throw new Error("sin cookie csrftoken");
  return token;
}
