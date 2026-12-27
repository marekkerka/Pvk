// Hledání dalších úředních desek v otevřených datech (OFN): obce s webem z Wikidat (P856, kód obce P7606, počet obyvatel),
// které ještě nejsou v src/desky-list.js. U každé: titulní stránka -> odkaz na úřední desku -> známé systémy (Vismo,
// GINIS, eDeska, WAB) -> OFN export, ověřený parserem. Jeden až pár dotazů na obec, 24 obcí souběžně (SOUBEZNE=n).
// Spuštění: node scripts/hledani-desek.mjs [min. počet obyvatel, výchozí 500] [výstup.json]  (u 2 700 obcí ~5 min)
// Nalezené adresy zkontroluj (duplicity podle IČO, obec už v seznamu pod jinou adresou) a přidej do src/desky-list.js.
import fs from "node:fs";
import { parseBoardJson } from "../src/desky.js";
import { fetchText } from "../src/http.js";
import { DESKY } from "../src/desky-list.js";
const minPop = Number(process.argv[2] || 500);
const out = process.argv[3] || "nalezene-desky.json";
const UA = "vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)";
const q = "SELECT ?kod ?web ?pop WHERE { ?obec wdt:P7606 ?kod . ?obec wdt:P856 ?web . OPTIONAL { ?obec wdt:P1082 ?pop } }";
const wd = await (await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(q)}`, { headers: { Accept: "application/sparql-results+json", "User-Agent": UA } })).json();
const base = (h) => String(h || "").replace(/^www\./, "");
const have = new Set(DESKY.map((u) => base(new URL(u).hostname)));
const known = (web) => { try { const h = base(new URL(web).hostname); return [...have].some((x) => x === h || x.endsWith("." + h)); } catch { return true; } };
const byKod = new Map();
for (const b of wd.results.bindings) {
  const r = byKod.get(b.kod.value) || [b.kod.value, b.web.value, 0];
  r[2] = Math.max(r[2], Number(b.pop?.value || 0));
  byKod.set(b.kod.value, r);
}
const cand = [...byKod.values()].filter((r) => r[2] >= minPop && !known(r[1])).sort((a, b) => b[2] - a[2]);
console.error(`obcí s webem ${byKod.size}, kandidátů (>= ${minPop} obyv., ještě nemáme) ${cand.length}`);
const ACC = "application/ld+json,application/json,*/*;q=0.5";
const board = async (u) => {
  try {
    const raw = await fetchText(u, { timeoutMs: 12000, accept: ACC });
    if (!/^\s*[\[{\uFEFF]/.test(raw)) return null;
    const j = parseBoardJson(raw);
    return Array.isArray(j?.informace) ? { url: u, items: j.informace.length, ico: j.provozovatel?.ičo || null } : null;
  } catch { return null; }
};
const page = (u) => fetchText(u, { timeoutMs: 12000, accept: "text/html" }).catch(() => "");
const abs = (h, base) => { try { return new URL(h.replace(/&amp;/g, "&"), base); } catch { return null; } };
function exportCandidates(html, base) {
  const out = new Set();
  for (const m of html.matchAll(/href="([^"]+)"/gi)) {
    const u = abs(m[1], base);
    if (!u) continue;
    const s = u.toString();
    if (/opendata|open-data|uredni-deska\.json|\.jsonld|ODExportData|\/data\/\d+$/i.test(s)) out.add(s);
    if (/^\/eDeska/i.test(u.pathname)) out.add(`${u.origin}${u.pathname.match(/^\/eDeska\d*/i)[0]}/opendata`);
    if (/\/wab\//i.test(u.pathname)) out.add(`${u.origin}/wab/eud/ODExportData.action`);
    if (/ginis/i.test(s) && /UDE/i.test(s)) out.add(`${u.origin}/gordic/ginis/App/UDE/opendata/opendata.json`);
  }
  // „Otevřená data úřední desky“
  for (const m of html.matchAll(/href="([^"]+)"[^>]*>[^<]*Otev(?:ř|&#x159;)en(?:á|&#xE1;) data/gi)) { const u = abs(m[1], base); if (u) out.add(u.toString()); }
  return [...out].slice(0, 4);
}
const res = [];
let i = 0, done = 0;
async function worker() {
  while (i < cand.length) {
    const [kod, web, pop] = cand[i++];
    try { await one(kod, web, pop); } catch (e) { console.error('chyba', web, String(e.message || e).slice(0, 80)); }
    if (++done % 200 === 0) { console.error(`${done}/${cand.length}, nalezeno ${res.length}`); fs.writeFileSync(out, JSON.stringify(res, null, 1)); }
  }
}
async function one(kod, web, pop) {
  {
    let origin;
    try { origin = new URL(web).origin.replace(/^http:/, "https:"); } catch { return; }
    // starý Vismo: pevná adresa exportu
    let hit = await board(`${origin}/opendata-uredni-deska`);
    if (hit) return void res.push({ kod, web, pop, ...hit });
    const home = await page(origin + "/");
    // odkaz na úřední desku z titulní stránky
    const ud = /href="([^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*Úřední\s+desk/i.exec(home) || /href="([^"]*uredni[-_]?desk[^"]*)"/i.exec(home);
    const udUrl = ud ? abs(ud[1], origin + "/") : null;
    const pages = [[home, origin + "/"]];
    if (udUrl) pages.push([await page(udUrl.toString()), udUrl.toString()]);
    for (const [h, b] of pages) {
      for (const c of exportCandidates(h, b)) { hit = await board(c); if (hit) break; }
      if (hit) break;
    }
    if (!hit && udUrl && udUrl.origin !== origin) {
      for (const p of ["/eDeska/opendata", "/wab/eud/ODExportData.action", "/gordic/ginis/App/UDE/opendata/opendata.json"]) { hit = await board(udUrl.origin + p); if (hit) break; }
    }
    if (hit) res.push({ kod, web, pop, ...hit });
  }
}
await Promise.all(Array.from({ length: Number(process.env.SOUBEZNE || 24) }, worker));
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(`kandidátů ${cand.length}, nalezeno ${res.length}`);
