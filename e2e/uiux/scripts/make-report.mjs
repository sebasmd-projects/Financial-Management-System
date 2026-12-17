#!/usr/bin/env node
// Une el resultado de Playwright (report/results.json) con el índice de capturas (report/shots/index.jsonl) y escribe:
//   report/REPORT.md      tabla de escenarios (estado, etiquetas) con enlaces a las capturas de cada paso
//   report/gallery.html   galería estática (se abre con doble clic): cada escenario con la captura de cada paso
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const report = path.join(root, "report");
const resultsFile = path.join(report, "results.json");
const indexFile = path.join(report, "shots", "index.jsonl");
if (!existsSync(resultsFile)) {
  console.error("No hay report/results.json: corre antes la suite.");
  process.exit(1);
}

const results = JSON.parse(readFileSync(resultsFile, "utf8"));
const shots = existsSync(indexFile) ? readFileSync(indexFile, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const byKey = new Map();
for (const s of shots) {
  const k = `${s.project}|${s.scenario}`;
  if (!byKey.has(k)) byKey.set(k, []);
  byKey.get(k).push(s);
}

const rows = [];
function walk(suite, trail) {
  const title = suite.title && !suite.title.endsWith(".js") ? [...trail, suite.title] : trail;
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const last = t.results?.[t.results.length - 1];
      const status = t.status === "expected" ? "pass" : t.status === "skipped" ? "skip" : t.status === "flaky" ? "flaky" : "FAIL";
      const tags = (spec.tags ?? t.tags ?? []).map((x) => (x.startsWith("@") ? x : `@${x}`));
      const err = last?.error?.message?.replace(/\u001b\[[0-9;]*m/g, "").split("\n").find((l) => l.trim()) ?? "";
      rows.push({ feature: title[0] ?? "", scenario: spec.title, project: t.projectName, status, tags, err: err.slice(0, 200), ms: last?.duration ?? 0 });
    }
  }
  for (const child of suite.suites ?? []) walk(child, title);
}
for (const s of results.suites ?? []) walk(s, []);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const known = (r) => r.tags.find((t) => t.startsWith("@known-bug"));
const counts = { pass: 0, FAIL: 0, skip: 0, flaky: 0 };
for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
const failKnown = rows.filter((r) => r.status === "FAIL" && known(r)).length;

let md = `# Informe UI/UX del FMS\n\nGenerado: ${new Date().toISOString()}\n\n`;
md += `**${rows.length} escenarios** · ✅ ${counts.pass} · ❌ ${counts.FAIL} (de ellos ${failKnown} con fallo conocido etiquetado) · ⏭ ${counts.skip}\n\n`;
md += `Galería con la captura de cada paso: [gallery.html](gallery.html) · Informe de Playwright: \`npx playwright show-report report/html\`\n\n`;
md += `| Característica | Escenario | Vista | Estado | Etiquetas | Capturas |\n|---|---|---|---|---|---|\n`;
for (const r of rows) {
  const list = byKey.get(`${r.project}|${r.scenario}`) ?? [];
  const first = list[0], last = list[list.length - 1];
  const links = first ? `[1](shots/${first.file})…[${list.length}](shots/${last.file}) (${list.length} pasos)` : "—";
  const st = r.status === "pass" ? "✅" : r.status === "FAIL" ? "❌" : r.status;
  md += `| ${r.feature} | ${r.scenario.replace(/\|/g, "\\|")} | ${r.project} | ${st}${r.status === "FAIL" && r.err ? ` <sub>${r.err.replace(/\|/g, "\\|")}</sub>` : ""} | ${r.tags.join(" ")} | ${links} |\n`;
}
writeFileSync(path.join(report, "REPORT.md"), md);

let html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Informe UI/UX del FMS</title>
<style>body{font:14px system-ui;margin:20px;background:#f6f5f1;color:#111}h1{font-size:20px}details{background:#fff;border:1px solid #ddd;border-radius:8px;margin:8px 0;padding:8px 12px}summary{cursor:pointer;font-weight:600}
.pass{color:#0a7a3d}.FAIL{color:#b3261e}.tag{background:#eee;border-radius:4px;padding:0 6px;margin-left:4px;font-size:12px}.steps{display:flex;flex-wrap:wrap;gap:12px;margin-top:10px}
figure{margin:0;width:260px}figure img{width:100%;border:1px solid #ccc;border-radius:6px}figcaption{font-size:12px;color:#444;margin-top:4px}.err{color:#b3261e;font-size:12px}</style>
<h1>Informe UI/UX del FMS</h1><p>${rows.length} escenarios · ${counts.pass} pasan · ${counts.FAIL} fallan (${failKnown} con fallo conocido) · generado ${new Date().toISOString()}</p>`;
let lastFeature = "";
for (const r of rows) {
  if (r.feature !== lastFeature) {
    html += `<h2>${esc(r.feature)}</h2>`;
    lastFeature = r.feature;
  }
  const list = byKey.get(`${r.project}|${r.scenario}`) ?? [];
  html += `<details${r.status === "FAIL" ? " open" : ""}><summary><span class="${r.status}">${r.status === "pass" ? "✔" : r.status === "FAIL" ? "✘" : r.status}</span> ${esc(r.scenario)} <small>[${r.project}]</small>${r.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</summary>`;
  if (r.err) html += `<p class="err">${esc(r.err)}</p>`;
  html += `<div class="steps">${list.map((s) => `<figure><a href="shots/${encodeURI(s.file)}"><img loading="lazy" src="shots/${encodeURI(s.file)}" alt="${esc(s.step)}"></a><figcaption>${s.n}. ${esc(s.step)}</figcaption></figure>`).join("")}</div></details>`;
}
html += "</html>";
writeFileSync(path.join(report, "gallery.html"), html);
console.log(`REPORT.md y gallery.html en ${report} (${rows.length} escenarios: ${counts.pass} ok, ${counts.FAIL} fallan)`);
