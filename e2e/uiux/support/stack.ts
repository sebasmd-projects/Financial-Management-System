import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { API_PORT, API_URL, BASE_URL, FMS_DIR, STATE_DIR, SUITE_DIR, WEB_PORT } from "./env";

/** Repositorio del CV (Django): `CV_REPO`, o el hermano `../cv-all-in-one-resume` del clon del FMS. */
export function cvRepo(): string {
  const dir = path.resolve(process.env.CV_REPO ?? path.join(FMS_DIR, "..", "cv-all-in-one-resume"));
  if (!existsSync(path.join(dir, "backend", "manage.py"))) {
    throw new Error(`No encuentro el backend del CV en ${dir}. Clónalo al lado del FMS o define CV_REPO=/ruta/al/cv-all-in-one-resume.`);
  }
  return dir;
}

export const DATABASE_URL = process.env.UIUX_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/cv_e2e_fms_uiux";
const LOG_DIR = path.join(STATE_DIR, "logs");
const PID_FILE = path.join(STATE_DIR, "pids.json");

function dbName(url: string): string {
  return new URL(url).pathname.replace(/^\//, "");
}

/** La suite VACÍA la base (`flush`): solo una cuyo nombre lleve «e2e». */
export function assertDisposableDatabase(url = DATABASE_URL): void {
  if (!/e2e/i.test(dbName(url))) throw new Error(`UIUX_DATABASE_URL apunta a «${dbName(url)}»: la suite vacía la base y solo acepta nombres con «e2e».`);
}

function djangoEnv(): NodeJS.ProcessEnv {
  const mail = path.join(STATE_DIR, "mail");
  mkdirSync(mail, { recursive: true });
  return {
    ...process.env,
    DJANGO_SETTINGS_MODULE: "config.settings.dev",
    DATABASE_URL,
    CV_FMS_ENABLED: "true",
    // Llave maestra de PRUEBA (64 hex), solo para esta base desechable.
    FMS_MASTER_KEY: "ab".repeat(32),
    SECRET_KEY: "uiux-only-not-a-secret",
    ALLOWED_HOSTS: "127.0.0.1,localhost",
    CSRF_TRUSTED_ORIGINS: BASE_URL,
    EMAIL_URL: `filemail:///${mail}`,
    EMAIL_MX_CHECK: "false",
    VISITOR_THROTTLE_SCALE: "100",
    OTP_TOTP_THROTTLE_FACTOR: "0",
    // Con dominio de ingesta (inventado) se pueden CREAR conexiones de correo sin ningún servidor real.
    FMS_SYNC_INGEST_DOMAINS: "ingest.example.test",
    UV_SYSTEM_CERTS: "1",
  };
}

function run(cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, input?: string): void {
  const r = spawnSync(cmd, args, { cwd, env, input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} falló (${r.status}):\n${(r.stdout ?? "").slice(-1500)}\n${(r.stderr ?? "").slice(-3000)}`);
}

function start(name: string, cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): ChildProcess {
  mkdirSync(LOG_DIR, { recursive: true });
  const out = openSync(path.join(LOG_DIR, `${name}.log`), "w");
  const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ["ignore", out, out] });
  child.unref();
  return child;
}

async function waitFor(url: string, label: string, timeoutMs = 120_000): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* aún no */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${label} no respondió en ${timeoutMs / 1000}s (${url}). Mira ${LOG_DIR}.`);
}

function lockPrefix(): string[] {
  return process.env.UIUX_LOCK ? ["flock", process.env.UIUX_LOCK] : [];
}

/** Levanta Django (migra, vacía, siembra cuentas) y fms-web (build + start) y devuelve cómo pararlos. */
export async function startLocalStack(): Promise<() => void> {
  assertDisposableDatabase();
  const cv = cvRepo();
  const backend = path.join(cv, "backend");
  const env = djangoEnv();
  rmSync(path.join(STATE_DIR, "mail"), { recursive: true, force: true });

  // Base limpia con lo que siembran las migraciones (parámetros del GMF, UVT…): `flush` también las borraría y el GMF fallaría.
  const reset = "from django.db import connection\nc = connection.cursor()\nc.execute('DROP SCHEMA public CASCADE')\nc.execute('CREATE SCHEMA public')\nprint('schema reset')\n";
  run("uv", ["run", "python", "manage.py", "shell"], backend, env, reset);
  run("uv", ["run", "python", "manage.py", "migrate", "--noinput"], backend, env);
  run("uv", ["run", "python", "manage.py", "shell"], backend, env, readFileSync(path.join(SUITE_DIR, "support", "seed_users.py"), "utf8"));

  const api = start("django", "uv", ["run", "uvicorn", "config.asgi:application", "--host", "127.0.0.1", "--port", String(API_PORT), "--lifespan", "off"], backend, env);

  // `next.config.ts` decide las reescrituras de `/api/fms/` y `/_allauth/` al CONSTRUIR: el build lleva la URL de Django.
  const webEnv: NodeJS.ProcessEnv = { ...process.env, SITE_URL: BASE_URL, FMS_BACKEND_PROXY_URL: API_URL };
  delete webEnv.NODE_ENV;
  const stamp = path.join(FMS_DIR, ".next", `.uiux-build-${API_PORT}-${WEB_PORT}`);
  if (!(process.env.UIUX_SKIP_BUILD && existsSync(stamp))) {
    const [bin, ...pre] = [...lockPrefix(), "npm"];
    run(bin, [...pre, "run", "build"], FMS_DIR, webEnv);
    writeFileSync(stamp, new Date().toISOString());
  }
  const web = start("fms-web", "npx", ["next", "start", "--port", String(WEB_PORT)], FMS_DIR, webEnv);

  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(PID_FILE, JSON.stringify({ api: api.pid, web: web.pid }));
  await waitFor(`${API_URL}/api/fms/v1/health`, "Django");
  await waitFor(`${BASE_URL}/_fms/healthz`, "fms-web");
  return stopLocalStack;
}

export function stopLocalStack(): void {
  if (!existsSync(PID_FILE)) return;
  try {
    const pids = JSON.parse(readFileSync(PID_FILE, "utf8")) as { api?: number; web?: number };
    for (const pid of [pids.api, pids.web]) {
      if (!pid) continue;
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        /* ya no estaba */
      }
    }
  } finally {
    rmSync(PID_FILE, { force: true });
  }
}
