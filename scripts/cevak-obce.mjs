// Obnoví seznam stránek obcí ČEVAK (ADR 0052): node scripts/cevak-obce.mjs  (přepíše src/cevak-obce.js)
// 40 stránek seznamu, pauza 1 s, User-Agent vypadlo.cz. Obce = položky bez „ - “; obec, která vlastní stránku nemá
// (jen „Část - Obec“), se bere všemi částmi; „Nová Ves (okres …) - Nová Ves“ = obec.
import { readFileSync, writeFileSync } from "node:fs";
const UA = "vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)";
const BASE = "https://www.cevak.cz/qf/cs/ramjet/moje-obec/seznam";
const unesc = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
const items = new Map();
for (let p = 1; ; p++) {
  const html = await (await fetch(p === 1 ? BASE : `${BASE}?pageNumber=${p}`, { headers: { "User-Agent": UA } })).text();
  const before = items.size;
  for (const m of html.matchAll(/href="[^"]*localPartId=(\d+)[^"]*"[^>]*>([^<]*)</g)) items.set(Number(m[1]), unesc(m[2]));
  if (items.size === before || p > 60) break;
  await new Promise((r) => setTimeout(r, 1000));
}
const alone = new Set([...items.values()].filter((n) => !n.includes(" - ")));
const out = [];
for (const [id, n] of items) {
  if (!n.includes(" - ")) out.push([id, n]);
  else {
    const [x, y] = n.split(" - ").map((s) => s.trim());
    if (alone.has(y)) continue;
    if (/\(okres/.test(x)) out.push([id, x.replace(/\s*\(okres[^)]*\)/, "")]);
    else out.push(x === y ? [id, y] : [id, y, x]);
  }
}
out.sort((a, b) => a[1].localeCompare(b[1], "cs") || (a[2] || "").localeCompare(b[2] || "", "cs"));
// hlavička a větší města z dosavadního souboru
const FILE = new URL("../src/cevak-obce.js", import.meta.url);
const old = readFileSync(FILE, "utf8");
const head = old.slice(0, old.indexOf("export const CEVAK_OBCE"));
const tail = old.slice(old.indexOf("/** Větší města"));
if (out.length < 200) throw new Error(`jen ${out.length} obcí – seznam se nenačetl celý, soubor nepřepisuji`);
writeFileSync(FILE, `${head}export const CEVAK_OBCE = [\n${out.map((e) => `  ${JSON.stringify(e).replace(/,/g, ", ")}`).join(",\n")},\n];\n${tail.trimEnd()}\n`);
console.log(`${out.length} stránek obcí`);
