#!/usr/bin/env node
// Mutační testování bez závislostí: do souboru s kódem vnáší po jedné drobné chybě a ověřuje, že některý test spadne.
// Přežívající mutace = místo, které testy nehlídají. Testy, které nespadnou při žádné mutaci, jsou podezřelé.
//
//   node scripts/mutace.mjs <repo> <soubor.js> [počet=60] [seed=1] > vysledek.json
//
// <repo> je pracovní kopie (mutace se zapisují do ní a po běhu se vrátí). Spouštějí se jen testy, které soubor
// importují (přímo, nebo přes jiný modul – hledá se název souboru v test/*.test.js a v importech src/).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const [repo, rel, nArg = "60", seedArg = "1"] = process.argv.slice(2);
if (!repo || !rel) {
  console.error("použití: node scripts/mutace.mjs <repo> <soubor.js> [počet] [seed]");
  process.exit(2);
}
const file = path.join(repo, rel);
const orig = fs.readFileSync(file, "utf8");

// --- které testy soubor zasahují: test importuje soubor, nebo modul, který ho importuje (do hloubky 2) ---
const base = path.basename(rel);
const srcFiles = fs.readdirSync(path.join(repo, "src")).filter((f) => f.endsWith(".js"));
const importers = (name) => srcFiles.filter((f) => new RegExp(`from\\s+["'][^"']*/${name.replace(".", "\\.")}["']`).test(fs.readFileSync(path.join(repo, "src", f), "utf8")));
const names = new Set([base]);
for (let d = 0; d < 2; d++) for (const n of [...names]) for (const i of importers(n)) names.add(i);
const tests = fs.readdirSync(path.join(repo, "test")).filter((f) => f.endsWith(".test.js")).filter((t) => {
  const s = fs.readFileSync(path.join(repo, "test", t), "utf8");
  return [...names].some((n) => s.includes(`/${n}`));
});
if (!tests.length) {
  console.log(JSON.stringify({ file: rel, tests: [], note: "žádný test soubor nepoužívá" }));
  process.exit(0);
}

// --- kandidáti mutací (mimo komentáře) ---
const OPS = [
  [/===/g, "!=="], [/!==/g, "==="],
  [/(?<![<>=!])<=(?!=)/g, "<"], [/(?<![<>=!=])<(?![=<])/g, "<="],
  [/(?<![<>=!=])>=(?!=)/g, ">"], [/(?<![<>=!=-])>(?![=>])/g, ">="],
  [/&&/g, "||"], [/\|\|/g, "&&"],
  [/\btrue\b/g, "false"], [/\bfalse\b/g, "true"],
  [/!(?=[\w(.])(?!==?)/g, ""],
  [/(?<![\w.$])(\d+)(?![\w.]|\s*:\s*\d)/g, (m) => String(Number(m) + 1)],
  [/\\d\{1,2\}/g, "\\d{2}"], [/\\s\*/g, "\\s"], [/\\s\+/g, " "],
  [/\.slice\(0, (\d+)\)/g, ".slice(0, 1)"],
  [/\? "porucha" : "planovana"/g, '? "planovana" : "porucha"'],
  [/\bcontinue;/g, ";"],
  [/\.trim\(\)/g, ""],
  [/\.toLowerCase\(\)/g, ""],
];
const lines = orig.split("\n");
const cands = [];
let inBlock = false;
lines.forEach((line, li) => {
  const t = line.trim();
  if (inBlock) {
    if (t.includes("*/")) inBlock = false;
    return;
  }
  if (t.startsWith("/*")) {
    if (!t.includes("*/")) inBlock = true;
    return;
  }
  if (t.startsWith("//") || t.startsWith("*") || t.startsWith("import ") || !t) return;
  const code = line.replace(/\s\/\/\s.*$/, ""); // komentář na konci řádku
  OPS.forEach(([re, to], oi) => {
    re.lastIndex = 0;
    for (const m of code.matchAll(re)) cands.push({ li, col: m.index, len: m[0].length, from: m[0], to: typeof to === "function" ? to(m[0]) : to, op: oi });
  });
});

// deterministický výběr (seed)
let s = Number(seedArg) || 1;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = [];
const pool = [...cands];
while (pick.length < Math.min(Number(nArg), pool.length)) pick.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);

const run = () => {
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...tests.map((t) => path.join("test", t))], { cwd: repo, encoding: "utf8", timeout: 120000 });
  const failed = [...(r.stdout || "").matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((m) => m[1].trim()).filter((n) => !/^test\//.test(n));
  return { code: r.status, failed, timeout: r.error?.code === "ETIMEDOUT" };
};

const baseRun = run();
const results = [];
try {
  if (baseRun.code !== 0) throw new Error(`testy neprocházejí ani bez mutace: ${baseRun.failed.join(", ")}`);
  for (const c of pick) {
    const ls = [...lines];
    ls[c.li] = ls[c.li].slice(0, c.col) + c.to + ls[c.li].slice(c.col + c.len);
    fs.writeFileSync(file, ls.join("\n"));
    const chk = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (chk.status !== 0) {
      results.push({ ...c, line: c.li + 1, status: "neplatná" });
      continue;
    }
    const r = run();
    results.push({ line: c.li + 1, from: c.from, to: c.to, src: lines[c.li].trim().slice(0, 160), status: r.code === 0 ? "přežila" : r.timeout ? "timeout" : "zabita", failed: r.failed.slice(0, 8) });
  }
} finally {
  fs.writeFileSync(file, orig);
}
const valid = results.filter((r) => r.status !== "neplatná");
const out = {
  file: rel,
  tests,
  kandidatu: cands.length,
  zkouseno: valid.length,
  zabito: valid.filter((r) => r.status !== "přežila").length,
  prezilo: valid.filter((r) => r.status === "přežila"),
  zabijeci: Object.entries(valid.flatMap((r) => r.failed || []).reduce((a, n) => ((a[n] = (a[n] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]),
};
console.log(JSON.stringify(out, null, 1));
