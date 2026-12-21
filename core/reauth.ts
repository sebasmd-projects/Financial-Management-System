/**
 * Reautenticación (la comparten la web y la app): una acción sensible (cerrar otros dispositivos, rotar o borrar una conexión de correo, ver la
 * cédula guardada…) pide haber confirmado la contraseña o el código hace poco: el servidor dice `403 reauthentication_required`. `request()` abre
 * el aviso de la plataforma y espera; varias peticiones a la vez comparten UN solo aviso. Si la persona confirma, la petición se repite una vez.
 * Nada de lo que se escribe se guarda: la contraseña o el código van del campo al servidor.
 *
 * El aviso ofrece SOLO los caminos que el servidor lista en `flows` (el 403 del FMS los trae arriba; el 401 de allauth, en `data.flows`):
 * `reauthenticate` → contraseña, `mfa_reauthenticate` → código. El personal entra con el segundo factor de django-otp (ADR-004) y no tiene
 * TOTP de allauth: el servidor no le ofrece `mfa_reauthenticate` y el aviso no le pide un código que `2fa/reauthenticate` rechazaría siempre.
 */
export type ReauthRequest = { id: number };
export type ReauthMode = "password" | "code";

const ALL_MODES: readonly ReauthMode[] = ["password", "code"];
const MODE_OF_FLOW: Record<string, ReauthMode> = { reauthenticate: "password", mfa_reauthenticate: "code" };

/** Los modos que la respuesta permite. Sin `flows` legible, o sin ninguno que el aviso sepa usar, los dos (como antes). */
export function reauthModes(body: unknown): ReauthMode[] {
  const top = (body as { flows?: unknown } | null | undefined)?.flows;
  const nested = (body as { data?: { flows?: unknown } } | null | undefined)?.data?.flows;
  const flows = Array.isArray(top) ? top : Array.isArray(nested) ? nested : null;
  if (!flows) return [...ALL_MODES];
  const ids = new Set(flows.map((flow) => (flow as { id?: unknown } | null)?.id));
  const modes = ALL_MODES.filter((mode) => [...ids].some((id) => typeof id === "string" && MODE_OF_FLOW[id] === mode));
  return modes.length ? modes : [...ALL_MODES];
}

export function createReauth() {
  let pending: Promise<boolean> | null = null;
  let resolve: ((done: boolean) => void) | null = null;
  let counter = 0;
  let offered: ReauthMode[] = [...ALL_MODES];
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  return {
    /** Abre el aviso (si no estaba abierto) con los modos que permite el servidor y resuelve `true` cuando la persona confirma, `false` si
     * cancela o la sesión termina. Con el aviso ya abierto se quedan los modos de quien lo abrió. */
    request(modes: readonly ReauthMode[] = ALL_MODES): Promise<boolean> {
      if (!pending) {
        counter += 1;
        offered = modes.length ? [...modes] : [...ALL_MODES];
        pending = new Promise<boolean>((done) => {
          resolve = done;
        });
        notify();
      }
      return pending;
    },
    settle(done: boolean) {
      const finish = resolve;
      pending = null;
      resolve = null;
      notify();
      finish?.(done);
    },
    isOpen: () => pending !== null,
    /** Los modos del aviso abierto, en orden de preferencia (contraseña primero). */
    modes: (): readonly ReauthMode[] => offered,
    version: () => counter * 2 + (pending ? 1 : 0),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type Reauth = ReturnType<typeof createReauth>;
