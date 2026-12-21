import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * `build-apk.sh --check`: las comprobaciones previas que paran ANTES de compilar (llave dentro del repositorio, contraseña ausente, ABIs
 * inválidas…). No compila nada: la compilación real está en README.md («Compilar el APK»).
 */
const SCRIPT = join(__dirname, "build-apk.sh");

function run(args: string[], env: Record<string, string>) {
  const result = spawnSync("bash", [SCRIPT, ...args], {
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...env } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return { code: result.status, err: result.stderr };
}

const hasJava = spawnSync("bash", ["-c", "command -v java && command -v keytool"]).status === 0;
const itJava = hasJava ? it : it.skip;
let dir: string;
let sdk: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "build-apk-"));
  sdk = join(dir, "sdk");
  mkdirSync(join(sdk, "licenses"), { recursive: true });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("build-apk.sh --check", () => {
  it("es ejecutable y la ayuda sale sin tocar nada", () => {
    const help = spawnSync("bash", [SCRIPT, "--help"], { encoding: "utf8" });
    expect(help.status).toBe(0);
    expect(help.stdout).toContain("FINANZAS_KEYSTORE");
    expect(help.stdout).toContain("FINANZAS_CERT_SHA256");
  });

  it("rechaza una opción desconocida", () => {
    expect(run(["--nada"], {}).err).toContain("opción desconocida");
  });

  it.each(["arm64-v8a,", "arm64-v8a;rm -rf /", "mips", "arm64-v8a\nx86"])("rechaza ABIs inválidas: %j", (abis) => {
    const result = run(["--check", "--abis", abis], { ANDROID_HOME: sdk });
    expect(result.code).not.toBe(0);
    expect(result.err).toContain("--abis no es válido");
  });

  itJava("sin FINANZAS_KEYSTORE pide la ruta y dice dónde se explica", () => {
    const result = run(["--check"], { ANDROID_HOME: sdk });
    expect(result.code).not.toBe(0);
    expect(result.err).toContain("FINANZAS_KEYSTORE");
  });

  itJava("la ruta de la llave tiene que ser absoluta y existir", () => {
    expect(run(["--check"], { ANDROID_HOME: sdk, FINANZAS_KEYSTORE: "relativa.jks" }).err).toContain("ruta absoluta");
    expect(run(["--check"], { ANDROID_HOME: sdk, FINANZAS_KEYSTORE: join(dir, "no-existe.jks") }).err).toContain("no existe el almacén");
  });

  itJava("se niega a usar una llave que está dentro de un repositorio git", () => {
    const repo = join(dir, "repo");
    mkdirSync(repo);
    expect(spawnSync("git", ["init", "-q", repo]).status).toBe(0);
    const jks = join(repo, "x.jks");
    writeFileSync(jks, "no es una llave");
    chmodSync(jks, 0o600);
    const result = run(["--check"], { ANDROID_HOME: sdk, FINANZAS_KEYSTORE: jks, FINANZAS_KEYSTORE_PASSWORD: "x" });
    expect(result.code).not.toBe(0);
    expect(result.err).toContain("dentro de un repositorio git");
  });

  itJava("sin contraseña y sin terminal no se queda esperando", () => {
    const jks = join(dir, "fuera.jks");
    writeFileSync(jks, "no es una llave");
    const result = run(["--check"], { ANDROID_HOME: sdk, FINANZAS_KEYSTORE: jks });
    expect(result.code).not.toBe(0);
    expect(result.err).toContain("FINANZAS_KEYSTORE_PASSWORD");
  });

  itJava("una huella que no es SHA-256 se rechaza antes de compilar", () => {
    const jks = join(dir, "fuera2.jks");
    writeFileSync(jks, "no es una llave");
    const result = run(["--check"], { ANDROID_HOME: sdk, FINANZAS_KEYSTORE: jks, FINANZAS_KEYSTORE_PASSWORD: "x", FINANZAS_CERT_SHA256: "abc" });
    expect(result.err).toContain("FINANZAS_CERT_SHA256");
  });

  itJava("un almacén que keytool no abre se detecta antes de esperar a Gradle", () => {
    const jks = join(dir, "roto.jks");
    writeFileSync(jks, "no es una llave");
    const result = run(["--check"], { ANDROID_HOME: sdk, FINANZAS_KEYSTORE: jks, FINANZAS_KEYSTORE_PASSWORD: "x" });
    expect(result.code).not.toBe(0);
    expect(result.err).toContain("keytool no abre el almacén");
  });
});
