#!/usr/bin/env node
// Ověření každého testu: rozbije kód, který test volá, a čeká, že test spadne.
// Z těla testu zjistí funkce importované ze src/ (a pomocné funkce o úroveň níž ve stejném souboru), mutuje jejich těla
// po jedné a spouští jen ten jeden test. Test, který nespadne ani po N pokusech, danou logiku nehlídá.
//
//   node scripts/mutace-testu.mjs <repo> <test/soubor.test.js> [pokusů=25] [seznam.json] > vysledek.json
//
// seznam.json = [["soubor.test.js", "název testu"], …] – jen tyto testy; jinak všechny testy souboru.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { candidates, functionRange, resolveDefinition } from "./mutace-lib.mjs";

const [repo, testRel, triesArg = "25", listArg] = process.argv.slice(2);
const tries = Number(triesArg) || 25;
const testSrc = fs.readFileSync(path.join(repo, testRel), "utf8");
const only = listArg ? new Set(JSON.parse(fs.readFileSync(listArg, "utf8")).filter(([f]) => f === path.basename(testRel)).map(([, n]) => n)) : null;

// importy na úrovni souboru: import { a, b as c } from "../src/x.js"
const topImports = new Map();
for (const m of testSrc.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']\.\.\/((?:src|public)\/[\w-]+\.js)["']/g))
  for (const part of m[1].split(",")) {
    const [orig, alias] = part.trim().split(/\s+as\s+/);
    if (orig) topImports.set((alias || orig).trim(), { name: orig.trim(), file: m[2] });
  }

// jmenné prostory: const M = await import("../src/x.js") / import * as M from "../src/x.js" -> M.funkce
const namespaces = new Map();
for (const m of testSrc.matchAll(/(?:const\s+(\w+)\s*=\s*await\s+import\(\s*|import\s*\*\s*as\s+(\w+)\s+from\s*)["']\.\.\/((?:src|public)\/[\w-]+\.js)["']/g)) namespaces.set(m[1] || m[2], m[3]);
// pomocné funkce a konstanty testu na nejvyšší úrovni (harness, data…) – jejich těla se počítají k testu, který je volá
const helpers = new Map();
{
  const hs = [...testSrc.matchAll(/^(?:async\s+)?(?:function\s+(\w+)\s*\(|const\s+(\w+)\s*=)/gm)].map((m) => ({ name: m[1] || m[2], at: m.index }));
  hs.forEach((h, i) => {
    const end = Math.min(i + 1 < hs.length ? hs[i + 1].at : testSrc.length, (testSrc.indexOf("\ntest(", h.at) + 1 || testSrc.length + 1) - 1);
    helpers.set(h.name, testSrc.slice(h.at, end));
  });
}
const expandBody = (body) => {
  let out = body;
  const seen = new Set();
  for (let d = 0; d < 2; d++)
    for (const [n, txt] of helpers) if (!seen.has(n) && new RegExp(`\\b${n}\\b`).test(out) && !namespaces.has(n)) {
      seen.add(n);
      out += "\n" + txt;
    }
  return out;
};

// bloky testů
const blocks = [];
const re = /^test\(\s*"([^"]+)"/gm;
const starts = [...testSrc.matchAll(re)].map((m) => ({ name: m[1], at: m.index }));
starts.forEach((s, i) => blocks.push({ name: s.name, body: testSrc.slice(s.at, i + 1 < starts.length ? starts[i + 1].at : testSrc.length) }));

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const runTest = (name) => {
  const r = spawnSync(process.execPath, ["--test", `--test-name-pattern=^${escRe(name)}$`, testRel], { cwd: repo, encoding: "utf8", timeout: 60000 });
  const pass = /^# pass (\d+)/m.exec(r.stdout || "");
  const fail = /^# fail (\d+)/m.exec(r.stdout || "");
  return { pass: pass ? Number(pass[1]) : 0, fail: fail ? Number(fail[1]) : 0, timeout: r.error?.code === "ETIMEDOUT" };
};

const fileCache = new Map();
const src = (f) => (fileCache.has(f) ? fileCache.get(f) : (fileCache.set(f, fs.readFileSync(path.join(repo, f), "utf8")), fileCache.get(f)));

const results = [];
for (const b of blocks) {
  if (only && !only.has(b.name)) continue;
  // funkce volané v testu: importy v těle (const { a, b } = await import("../src/x.js")) + importy souboru použité v těle
  const used = new Map();
  const body = expandBody(b.body);
  for (const [ns, file] of namespaces) for (const m of body.matchAll(new RegExp(`\\b${ns}\\.(\\w+)`, "g"))) used.set(`${ns}.${m[1]}`, { name: m[1], file });
  for (const m of body.matchAll(/const\s*\{([^}]+)\}\s*=\s*await\s+import\(\s*["']\.\.\/((?:src|public)\/[\w-]+\.js)["']\s*\)/g))
    for (const part of m[1].split(",")) {
      const [orig, alias] = part.trim().split(/\s*:\s*/);
      if (orig && /^\w+$/.test(orig.trim())) used.set((alias || orig).trim(), { name: orig.trim(), file: m[2] });
    }
  for (const [alias, v] of topImports) if (new RegExp(`\\b${alias}\\b`).test(body)) used.set(alias, v);
  // + výchozí export index.js (worker.fetch) – mutovat celé obsluhy nemá smysl, přeskočit
  const ranges = [];
  for (const { name, file: file0 } of used.values()) {
    const file = resolveDefinition(src, file0, name); // i re-export (notify.js -> public/match.js)
    if (!file) continue;
    const s = src(file);
    const r = functionRange(s, name);
    if (!r) continue;
    ranges.push({ file, ...r, name });
    // pomocné funkce o úroveň níž ve stejném souboru
    const body = s.split("\n").slice(r.from, r.to + 1).join("\n");
    for (const id of new Set(body.match(/\b[a-zA-Z_]\w{2,}(?=\()/g) || [])) {
      if (id === name || ranges.some((x) => x.file === file && x.name === id)) continue;
      const h = functionRange(s, id);
      if (h && h.to - h.from < 400) ranges.push({ file, ...h, name: id, helper: true });
    }
  }
  const base = runTest(b.name);
  if (base.fail || !base.pass) {
    results.push({ test: b.name, status: "neprošel ani bez mutace", base });
    continue;
  }
  if (!ranges.length) {
    results.push({ test: b.name, status: "bez funkcí ze src/ (nelze cíleně rozbít)", functions: [...used.keys()] });
    continue;
  }
  // kandidáti: nejdřív přímo volané funkce, pak pomocné; deterministicky promíchat
  const cands = [];
  for (const r of ranges) for (const c of candidates(src(r.file), r).cands) cands.push({ ...c, file: r.file, fn: r.name, helper: !!r.helper });
  let seed = b.name.length * 7919;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const direct = cands.filter((c) => !c.helper).sort(() => rnd() - 0.5);
  const helpers = cands.filter((c) => c.helper).sort(() => rnd() - 0.5);
  const order = [...direct, ...helpers];
  let killed = null;
  let tried = 0;
  for (const c of order) {
    if (tried >= tries) break;
    const orig = src(c.file);
    const lines = orig.split("\n");
    lines[c.li] = lines[c.li].slice(0, c.col) + c.to + lines[c.li].slice(c.col + c.len);
    const full = path.join(repo, c.file);
    fs.writeFileSync(full, lines.join("\n"));
    try {
      if (spawnSync(process.execPath, ["--check", full]).status !== 0) continue;
      tried++;
      const r = runTest(b.name);
      if (r.fail || r.timeout) {
        killed = { file: c.file, fn: c.fn, line: c.li + 1, from: c.from, to: c.to, src: orig.split("\n")[c.li].trim().slice(0, 140), attempt: tried };
        break;
      }
    } finally {
      fs.writeFileSync(full, orig);
    }
  }
  results.push(killed ? { test: b.name, status: "spadne", killed } : { test: b.name, status: "NESPADNE", tried, functions: ranges.map((r) => `${r.file}:${r.name}`).slice(0, 8) });
}
console.log(JSON.stringify({ file: testRel, results }, null, 1));
