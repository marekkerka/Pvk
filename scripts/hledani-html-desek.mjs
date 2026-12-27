// Hledání HTML úředních desek obcí bez otevřených dat (pilot ADR 0042): obce s webem z Wikidat, titulní stránka ->
// odkaz „Úřední deska“ -> ověření (robots.txt, ochrana proti robotům, dost odkazů na dokumenty) -> src/desky-html-list.js.
// Spuštění: node scripts/hledani-html-desek.mjs <počet> [min. obyvatel] [kraje oddělené čárkou] > seznam.json
// Jeden až čtyři dotazy na obec, 8 obcí souběžně. Obce, které už máme v src/desky-list.js nebo src/desky-html-list.js, přeskočí.
import { DESKY } from "../src/desky-list.js";
import { DESKY_HTML } from "../src/desky-html-list.js";
import { fetchText } from "../src/http.js";
import { boardLinks } from "../src/desky-html.js";

const limit = Number(process.argv[2] || 400);
const minPop = Number(process.argv[3] || 500);
const kraje = (process.argv[4] || "").split(",").map((x) => x.trim()).filter(Boolean);
const UA = "vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)";

/** Dotaz na Wikidata jako CSV (lehčí než JSON), 3 pokusy: [{sloupec: hodnota}] (hodnoty bez čárek a uvozovek v CSV). */
const sparql = async (q) => {
  for (let k = 1; ; k++) {
    try {
      const r = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(q)}`, { headers: { Accept: "text/csv", "User-Agent": UA } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const [head, ...rows] = (await r.text()).trim().split(/\r?\n/);
      const cols = head.split(",");
      return rows.map((line) => {
        const v = [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"'));
        return Object.fromEntries(cols.map((c, i) => [c, { value: v[i] }]));
      });
    } catch (err) {
      if (k >= 3) throw err;
      await new Promise((res) => setTimeout(res, 5000 * k));
    }
  }
};
const towns = new Map();
for (const b of await sparql('SELECT ?kod ?web ?pop ?name WHERE { ?o wdt:P7606 ?kod ; wdt:P856 ?web ; rdfs:label ?name . FILTER(lang(?name)="cs") OPTIONAL { ?o wdt:P1082 ?pop } }')) {
  const t = towns.get(b.kod.value) || { kod: b.kod.value, web: b.web.value, name: b.name.value, pop: 0 };
  t.pop = Math.max(t.pop, Number(b.pop?.value || 0));
  towns.set(b.kod.value, t);
}
for (const b of await sparql('SELECT ?kod ?kl WHERE { ?o wdt:P7606 ?kod ; wdt:P131/wdt:P131? ?k . ?k wdt:P31 wd:Q38911 ; rdfs:label ?kl . FILTER(lang(?kl)="cs") }')) {
  const t = towns.get(b.kod.value);
  if (t) t.kraj = b.kl.value;
}
const base = (h) => String(h || "").replace(/^www\./, "");
const have = new Set([...DESKY, ...DESKY_HTML.map((d) => d.u)].map((u) => base(new URL(u).hostname)));
const known = (web) => {
  try {
    const h = base(new URL(web).hostname);
    return [...have].some((x) => x === h || x.endsWith("." + h));
  } catch {
    return true;
  }
};
// přednost kraje ze seznamu (v pořadí), uvnitř podle počtu obyvatel
const rank = (t) => (kraje.length ? (kraje.indexOf(t.kraj) + 1 || kraje.length + 1) : 1);
const cand = [...towns.values()].filter((t) => t.pop >= minPop && !known(t.web)).sort((a, b) => rank(a) - rank(b) || b.pop - a.pop);
console.error(`kandidátů ${cand.length}`);

const page = (u, accept = "text/html") => fetchText(u, { timeoutMs: 12000, accept }).catch(() => "");
/** robots.txt: cesta zakázaná pro „*“ (jednoduché čtení Disallow). */
async function robotsAllow(u) {
  const txt = await page(`${u.origin}/robots.txt`, "text/plain");
  let star = false;
  for (const line of txt.split(/\r?\n/)) {
    const [k, ...rest] = line.split(":");
    const v = rest.join(":").trim();
    if (/^user-agent$/i.test(k.trim())) star = v === "*";
    else if (star && /^disallow$/i.test(k.trim()) && v && u.pathname.startsWith(v)) return false;
  }
  return true;
}
const found = [];
const why = { bez_odkazu: 0, spatny_odkaz: 0, robots: 0, deska_nejde: 0, antibot: 0, malo_dokumentu: 0, chyba: 0 };
let i = 0;
async function worker() {
  while (i < cand.length && found.length < limit) {
    const t = cand[i++];
    try {
      const origin = new URL(t.web).origin.replace(/^http:/, "https:");
      const home = await page(origin + "/");
      // odkaz, jehož vlastní text je „Úřední deska“ (23. 12.: dřívější regex chytal i předchozí odkaz – titulní stránku, oznámení)
      const anchors = [...home.matchAll(/<a\b[^>]*href="([^"#]+)"[^>]*>([\s\S]{0,300}?)<\/a>/gi)].map((a) => [a[1], a[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()]);
      const m = anchors.find(([, txt]) => /^(?:elektronická\s+)?úřední\s+desk/i.test(txt)) || anchors.find(([href]) => /uredni[-_]?desk[a-z]*\/?(?:[?#]|$)/i.test(href));
      if (!m) { why.bez_odkazu++; continue; }
      const u = new URL(m[0].replace(/&amp;/g, "&"), origin + "/");
      // titulní stránka, archiv nebo jedno oznámení není deska; robots.txt zakazující desku respektovat
      if (!/^https?:$/.test(u.protocol) || u.pathname === "/" || /archiv/i.test(u.search) || u.pathname.length > 80) { why.spatny_odkaz++; continue; }
      if (!(await robotsAllow(u))) { why.robots++; continue; }
      const html = await page(u.toString());
      // ochrana proti robotům, výzva „klikněte“ (Vismo), captcha – neobcházet (AGENTS.md). Jen skutečná stránka s výzvou:
      // slovo „captcha“ má i běžný web se skriptem reCAPTCHA u formuláře (27. 12.: tak vypadlo ~1 800 obcí)
      if (!html) { why.deska_nejde++; continue; }
      if (/automatizovan\S* přístup|cf-challenge|Just a moment|Azure WAF/i.test(html) || (html.length < 15000 && /captcha/i.test(html))) { why.antibot++; continue; }
      const links = boardLinks(html, u.toString());
      const docs = links.filter((l) => l.title.length >= 15 && /\d/.test(l.href + l.context));
      if (docs.length < 5) { why.malo_dokumentu++; continue; } // deska bez seznamu dokumentů (iframe, skript) – tu pilot neumí
      if (found.length < limit) found.push({ u: u.toString(), obec: t.name, kod: t.kod, kraj: t.kraj || null, pop: t.pop, docs: docs.length });
      if (found.length % 25 === 0) console.error(`nalezeno ${found.length} (prošlo ${i})`);
    } catch {
      why.chyba++;
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(JSON.stringify(found.slice(0, limit), null, 1));
console.error(`hotovo: ${found.length} desek z ${i} obcí; vyřazeno: ${JSON.stringify(why)}`);
