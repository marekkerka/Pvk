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
for (const i of importers(base)) names.add(i); // jen přímí importéři (hlubší řetěz = pomalé běhy, stejné testy)
const tests = fs.readdirSync(path.join(repo, "test")).filter((f) => f.endsWith(".test.js")).filter((t) => {
  const s = fs.readFileSync(path.join(repo, "test", t), "utf8");
  return [...names].some((n) => s.includes(`/${n}`));
});
if (!tests.length) {
  console.log(JSON.stringify({ file: rel, tests: [], note: "žádný test soubor nepoužívá" }));
  process.exit(0);
}

// --- lexer: co je kód, řetězec, šablona, komentář, regulární výraz (mutovat jen logiku, ne texty a HTML) ---
// mask[i]: "c" kód, "s" řetězec/text šablony, "r" regulární výraz, "k" komentář
function lex(src) {
  const mask = new Array(src.length).fill("c");
  let i = 0;
  const stack = []; // vnořené šablony: počet otevřených { v ${…}
  let prevSig = ""; // poslední významný znak kódu (rozlišení regulárního výrazu a dělení)
  const regexAllowed = () => !prevSig || /[(,=:[!&|?{};+\-*%<>~^]$/.test(prevSig) || /\b(?:return|typeof|case|of|in|do|else|void|throw|new|delete|instanceof)$/.test(prevSig);
  const mark = (a, b, t) => { for (let k = a; k < b; k++) mask[k] = t; };
  const tmpl = () => { // uvnitř šablony od pozice i, vrací po ukončení nebo po „${“
    const st = i;
    while (i < src.length) {
      if (src[i] === "\\") { i += 2; continue; }
      if (src[i] === "`") { i++; mark(st, i, "s"); return "end"; }
      if (src[i] === "$" && src[i + 1] === "{") { i += 2; mark(st, i, "s"); return "expr"; }
      i++;
    }
    mark(st, i, "s");
    return "end";
  };
  while (i < src.length) {
    const ch = src[i];
    const nx = src[i + 1];
    if (ch === "/" && nx === "/") { const e = src.indexOf("\n", i); const end = e < 0 ? src.length : e; mark(i, end, "k"); i = end; continue; }
    if (ch === "/" && nx === "*") { const e = src.indexOf("*/", i + 2); const end = e < 0 ? src.length : e + 2; mark(i, end, "k"); i = end; continue; }
    if (ch === "'" || ch === '"') {
      const st = i++;
      while (i < src.length && src[i] !== ch && src[i] !== "\n") i += src[i] === "\\" ? 2 : 1;
      i++;
      mark(st, i, "s");
      prevSig = "x";
      continue;
    }
    if (ch === "`") { i++; if (tmpl() === "expr") stack.push(0); prevSig = "x"; continue; }
    if (stack.length && ch === "{") { stack[stack.length - 1]++; i++; prevSig = "{"; continue; }
    if (stack.length && ch === "}") {
      if (stack[stack.length - 1] === 0) { stack.pop(); mask[i] = "s"; i++; if (tmpl() === "expr") stack.push(0); prevSig = "x"; continue; }
      stack[stack.length - 1]--; i++; prevSig = "}"; continue;
    }
    if (ch === "/" && regexAllowed()) {
      const st = i++;
      let cls = false;
      while (i < src.length && src[i] !== "\n") {
        if (src[i] === "\\") { i += 2; continue; }
        if (src[i] === "[") cls = true;
        else if (src[i] === "]") cls = false;
        else if (src[i] === "/" && !cls) break;
        i++;
      }
      i++;
      while (/[a-z]/.test(src[i] || "")) i++;
      mark(st, i, "r");
      prevSig = "x";
      continue;
    }
    if (!/\s/.test(ch)) {
      if (/[\w$]/.test(ch)) { const m = /^[\w$]+/.exec(src.slice(i, i + 40)); prevSig = m[0]; i += m[0].length; continue; }
      prevSig = ch;
    }
    i++;
  }
  return mask;
}

// --- kandidáti mutací: [regex, náhrada, kde smí být ("c" kód / "r" regulární výraz)] ---
const OPS = [
  [/===/g, "!==", "c"], [/!==/g, "===", "c"],
  [/(?<![<>=!])<=(?!=)/g, "<", "c"], [/(?<![<>=!=])<(?![=<])/g, "<=", "c"],
  [/(?<![<>=!=])>=(?!=)/g, ">", "c"], [/(?<![<>=!=-])>(?![=>])/g, ">=", "c"],
  [/&&/g, "||", "c"], [/\|\|/g, "&&", "c"],
  [/\btrue\b/g, "false", "c"], [/\bfalse\b/g, "true", "c"],
  [/!(?=[\w(.])(?!==?)/g, "", "c"],
  [/\? "porucha" : "planovana"/g, '? "planovana" : "porucha"', "c"],
  [/\bcontinue;/g, ";", "c"],
  [/\.trim\(\)/g, "", "c"],
  [/\.toLowerCase\(\)/g, "", "c"],
  [/\breturn null;/g, "return undefined;", "x"], // ekvivalentní – vypnuto (x)
  [/\\d\{1,2\}/g, "\\d{2}", "r"], [/\\s\*/g, "\\s", "r"], [/\\s\+/g, " ", "r"], [/\)\?/g, ")", "r"], [/\]\?/g, "]", "r"],
];
const mask = lex(orig);
const lines = orig.split("\n");
const lineStart = [];
{ let p = 0; for (const l of lines) { lineStart.push(p); p += l.length + 1; } }
const cands = [];
lines.forEach((line, li) => {
  if (/console\.(log|error|warn)|Cache-Control|max_tokens|^\s*import /.test(line)) return; // logy, hlavičky, importy – šum
  OPS.forEach(([re, to, where], oi) => {
    if (where === "x") return;
    re.lastIndex = 0;
    for (const m of line.matchAll(re)) {
      const at = lineStart[li] + m.index;
      // celá shoda musí ležet v požadované oblasti
      let ok = true;
      for (let k = at; k < at + m[0].length; k++) if (mask[k] !== where) { ok = false; break; }
      if (ok) cands.push({ li, col: m.index, len: m[0].length, from: m[0], to, op: oi });
    }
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
