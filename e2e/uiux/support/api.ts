import { request, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { authFile, BASE_URL, type Persona } from "./env";

/** Cliente mínimo de la API del FMS con la sesión de una persona (mismas cookies y CSRF que el navegador). Solo para sembrar y comprobar. */
export class FmsApi {
  private constructor(private readonly ctx: APIRequestContext) {}

  static async as(persona: Persona): Promise<FmsApi> {
    return new FmsApi(await request.newContext({ baseURL: BASE_URL, storageState: authFile(persona), extraHTTPHeaders: { Origin: BASE_URL } }));
  }

  private async csrf(): Promise<string> {
    const state = await this.ctx.storageState();
    return state.cookies.find((c) => c.name === "csrftoken" || c.name === "__Host-csrftoken")?.value ?? "";
  }

  async get<T = any>(path: string): Promise<{ status: number; body: T }> {
    const res = await this.ctx.get(`/api/fms/v1${path}`);
    return { status: res.status(), body: (await res.json().catch(() => ({}))) as T };
  }

  async post<T = any>(path: string, data: unknown): Promise<{ status: number; body: T }> {
    const res = await this.ctx.post(`/api/fms/v1${path}`, {
      data,
      headers: { "X-CSRFToken": await this.csrf(), "Idempotency-Key": randomUUID() },
    });
    return { status: res.status(), body: (await res.json().catch(() => ({}))) as T };
  }

  /** POST que exige 2xx; si falla, el error lleva estado y código (nunca el cuerpo, que podría llevar importes). */
  async must<T = any>(path: string, data: unknown): Promise<T> {
    const r = await this.post<T>(path, data);
    if (r.status >= 300) throw new Error(`POST ${path} -> ${r.status} ${(r.body as any)?.code ?? ""}`);
    return r.body;
  }

  async dispose(): Promise<void> {
    await this.ctx.dispose();
  }
}
