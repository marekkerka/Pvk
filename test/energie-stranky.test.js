// Stránky plynu a elektřiny (src/gas-page.js, src/electricity-page.js): přesná čísla, formáty, CS/EN, prahy, prázdné stavy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gasHistorySummary, gasHistoryChart, gasHistoryPage, gasPath } from "../src/gas-page.js";
import { electricityPage, electricityChart, flowsSchema, placeLabels, plantsLayout, elPath } from "../src/electricity-page.js";
import { latest } from "../src/entsoe.js";

globalThis.fetch = async () => new Response("{}", { status: 503 });
const ORIGIN = "https://vypadlo.cz";
const NB = "\u00a0"; // cs-CZ oddělovač tisíců

// ---------- plyn ----------
const DAYS = [
  ["2024-12-30", 90], ["2025-01-01", 80], ["2025-03-10", 40.25], ["2025-12-30", 70],
  ["2026-01-01", 60.04], ["2026-02-01", 50], ["2026-03-15", 30.55], ["2026-04-01", 31], ["2026-12-30", 74.44],
];

test("plyn: souhrn historie – poslední den, loňsko, maximum/minimum letos, roky a hodnoty k 1. dni měsíce", () => {
  assert.equal(gasHistorySummary([]), null);
  assert.equal(gasHistorySummary(undefined), null);
  const s = gasHistorySummary(DAYS);
  assert.equal(s.lastDay, "2026-12-30");
  assert.equal(s.lastFull, 74.44);
  assert.equal(s.lastYearSame, 70);
  assert.deepEqual(s.max, ["2026-12-30", 74.44]);
  assert.deepEqual(s.min, ["2026-03-15", 30.55]);
  assert.deepEqual(s.years, [2026, 2025, 2024]);
  assert.deepEqual(s.monthly[0], { year: 2026, values: [60.04, 50, null, 31, null, null, null, null, null, null, null, null] });
  assert.deepEqual(s.monthly[1].values.slice(0, 3), [80, null, null]);
  assert.deepEqual(s.monthly[2].values, Array(12).fill(null));
  // rok bez dat se z grafu vynechá a loňsko bez stejného dne je null
  const s2 = gasHistorySummary([["2026-05-01", 20], ["2026-05-02", 21]]);
  assert.deepEqual(s2.years, [2026]);
  assert.equal(s2.lastYearSame, null);
  assert.deepEqual(s2.max, ["2026-05-02", 21]);
  assert.deepEqual(s2.min, ["2026-05-01", 20]);
  // při shodě hodnot vyhrává první den (max) / první den (min)
  const tie = gasHistorySummary([["2026-05-01", 20], ["2026-05-02", 20], ["2026-05-03", 20]]);
  assert.deepEqual([tie.max[0], tie.min[0]], ["2026-05-01", "2026-05-01"]);
});

test("plyn: graf – čáry po letech, souřadnice, osa, měsíce, čára cíle EU 90 %", () => {
  const svg = gasHistoryChart(DAYS, [2026, 2025], "cs");
  // x = 44 + doy/365 * 664, y = 12 + (1 - f/100) * 258
  assert.match(svg, /<polyline points="44\.0,63\.6 167\.7,166\.2 704\.4,89\.4"/); // 2025: 1. 1. = 80 %, 10. 3. = 40,25 %, 30. 12. = 70 %
  const lines = svg.match(/<polyline [^>]*>/g);
  assert.equal(lines.length, 2);
  assert.match(lines[0], /stroke:var\(--muted\)" stroke-width="2" stroke-opacity="0\.9"/, "starší rok se kreslí první (pod letošním)");
  assert.match(lines[1], /^<polyline points="44\.0,115\.1 100\.4,141\.0 176\.8,191\.2 207\.7,190\.0 704\.4,77\.9" fill="none" style="stroke:var\(--accent\)" stroke-width="3\.5" stroke-opacity="1"/);
  // dvě tečky stačí, jeden bod čáru nedává
  assert.doesNotMatch(gasHistoryChart([["2026-01-01", 50]], [2026], "cs"), /<polyline/);
  assert.match(gasHistoryChart([["2026-01-01", 50], ["2026-01-02", 60]], [2026], "cs"), /<polyline points="44\.0,141\.0 45\.8,115\.2"/, "dva body už čáru dávají");
  assert.match(svg, /<line x1="44" x2="708" y1="270" y2="270"[^>]*\/><text x="38" y="274" text-anchor="end"[^>]*>0 %<\/text>/);
  assert.match(svg, /y1="141" y2="141"[^>]*\/><text x="38" y="145"[^>]*>50 %<\/text>/);
  assert.match(svg, /y1="12" y2="12"[^>]*\/><text x="38" y="16"[^>]*>100 %<\/text>/);
  // cíl EU na 90 % = y 37.8
  assert.match(svg, /y1="37\.8" y2="37\.8" style="stroke:var\(--ink\)" stroke-width="1\.5" stroke-dasharray="6 5"\/><text x="708" y="32\.8" text-anchor="end"[^>]*>cíl EU 90 %<\/text>/);
  assert.match(svg, /<text x="71\.3" y="292"[^>]*>led<\/text>/);
  assert.match(svg, /<text x="127\.7" y="292"[^>]*>úno<\/text>/);
  assert.match(svg, />pro<\/text>/);
  assert.match(svg, /aria-label="Naplnění zásobníků po dnech v roce, 2026, 2025"/);
  const en = gasHistoryChart(DAYS, [2026, 2025], "en");
  assert.match(en, />EU target 90%<\/text>/);
  assert.match(en, /<text[^>]*>Jan<\/text>/);
  assert.match(en, /aria-label="Gas storage filling by day of year, 2026, 2025"/);
  assert.doesNotMatch(en, /cíl EU|led</);
});

test("plyn: stránka CS – věta s rozdílem proti loňsku, KPI, tabulka po měsících, odkazy a SEO", async () => {
  const res = gasHistoryPage({ origin: ORIGIN, lang: "cs", history: { days: DAYS, updatedAt: "2026-12-30T19:05:00Z" } });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /30\. 12\. 2026 byly podzemní zásobníky na území ČR plné na <strong>74,4 %<\/strong>, o 4,4 p\. b\. více než ve stejný den loni\./);
  assert.match(html, /<title>Zásobníky plynu v Česku – historie naplnění \| vypadlo\.cz<\/title>/);
  assert.match(html, /Zásobníky plynu v ČR jsou 30\. 12\. 2026 plné na 74,4 %\./);
  assert.match(html, /<dt>Teď<\/dt><dd>74,4 %<\/dd>/);
  assert.match(html, /<dt>Loni ve stejný den<\/dt><dd>70,0 %<\/dd>/);
  assert.match(html, /<dt>Letos nejvíc<\/dt><dd>74,4 %<small>30\. 12\. 2026<\/small><\/dd>/);
  assert.match(html, /<dt>Letos nejméně<\/dt><dd>30,6 %<small>15\. 3\. 2026<\/small><\/dd>/);
  assert.match(html, /<th scope="col">1\. den měsíce<\/th><th scope="col">2026<\/th><th scope="col">2025<\/th><th scope="col">2024<\/th>/);
  assert.match(html, /<tr><th scope="row">leden<\/th><td>60,0 %<\/td><td>80,0 %<\/td><td>–<\/td><\/tr>/);
  assert.match(html, /<tr><th scope="row">únor<\/th><td>50,0 %<\/td><td>–<\/td><td>–<\/td><\/tr>/);
  assert.match(html, /<tr><th scope="row">duben<\/th><td>31,0 %<\/td>/);
  assert.equal((html.match(/<tr><th scope="row">/g) || []).length, 12);
  assert.match(html, /<span class="gh-leg"><i style="background:var\(--accent\);opacity:1;height:4px"><\/i>2026<\/span><span class="gh-leg"><i style="background:var\(--muted\);opacity:0\.9;height:3px"><\/i>2025<\/span><span class="gh-leg"><i style="background:var\(--muted\);opacity:0\.45;height:2px"><\/i>2024<\/span>/);
  assert.match(html, /<nav class="crumbs" aria-label="Drobečková navigace"><a href="\/statistiky">Statistiky<\/a>/);
  assert.match(html, /<a href="https:\/\/agsi\.gie\.eu\/" rel="noopener">GIE AGSI\+<\/a>[^<]*obnovuje se jednou denně\./);
  assert.match(html, /rel="canonical" href="https:\/\/vypadlo\.cz\/statistiky\/zasobniky-plynu"/);
  assert.match(html, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/statistics\/gas-storage"/);
  assert.match(html, /"dateModified":"2026-12-30T19:05:00Z"/);
  assert.match(html, /aria-label="Teď: 74,4 %"/);
  assert.doesNotMatch(html, /noindex/);
  assert.equal(gasPath("cs"), "/statistiky/zasobniky-plynu");
});

test("plyn: stránka EN – desetinná tečka, anglické popisky, „lower“ při poklesu, rozdíl pod 0,05 p. b. se nezobrazí", async () => {
  const en = await gasHistoryPage({ origin: ORIGIN, lang: "en", history: { days: DAYS } }).text();
  assert.match(en, /On 30 Dec 2026 underground storage in Czechia was <strong>74\.4 %<\/strong> full, 4\.4 pp higher than on the same day last year\. Gas is withdrawn/);
  assert.match(en, /<title>Gas storage in Czechia – filling history \| vypadlo\.cz<\/title>/);
  assert.match(en, /<dt>Same day last year<\/dt><dd>70\.0 %<\/dd>/);
  assert.match(en, /<dt>This year's low<\/dt><dd>30\.6 %<small>15 Mar 2026<\/small>/);
  assert.match(en, /<th scope="col">1st of month<\/th>/);
  assert.match(en, /<tr><th scope="row">Jan<\/th><td>60\.0 %<\/td>/);
  assert.match(en, /<a href="\/en\/statistics">Statistics<\/a> › <span aria-current="page">Gas storage<\/span>/);
  assert.match(en, /updated daily\./);
  assert.match(en, /rel="canonical" href="https:\/\/vypadlo\.cz\/en\/statistics\/gas-storage"/);
  assert.doesNotMatch(en, /Zásobníky|p\. b\./);
  const lower = await gasHistoryPage({ origin: ORIGIN, lang: "en", history: { days: [["2025-06-02", 79], ["2026-06-02", 60]] } }).text();
  assert.match(lower, /19\.0 pp lower than on the same day last year/);
  const lowerCs = await gasHistoryPage({ origin: ORIGIN, lang: "cs", history: { days: [["2025-06-02", 81], ["2026-06-02", 60]] } }).text();
  assert.match(lowerCs, /plné na <strong>60,0 %<\/strong>, o 21,0 p\. b\. méně než ve stejný den loni/);
  // rozdíl 0,04 p. b. (< 0,05) se do věty nedává; 0,06 ano
  const same = await gasHistoryPage({ origin: ORIGIN, lang: "cs", history: { days: [["2025-06-02", 60], ["2026-06-02", 60.04]] } }).text();
  assert.doesNotMatch(same, /p\. b\./);
  const edge = await gasHistoryPage({ origin: ORIGIN, lang: "cs", history: { days: [["2025-06-02", 60], ["2026-06-02", 60.06]] } }).text();
  assert.match(edge, /o 0,1 p\. b\. více/);
  // přesně 0,05 p. b. (0,05 − 0 je v plovoucí čárce přesně 0,05) se ještě ukáže, CS i EN
  const exactCs = await gasHistoryPage({ origin: ORIGIN, lang: "cs", history: { days: [["2025-06-02", 0], ["2026-06-02", 0.05]] } }).text();
  assert.match(exactCs, /o 0,1 p\. b\. více než ve stejný den loni/);
  const exactEn = await gasHistoryPage({ origin: ORIGIN, lang: "en", history: { days: [["2025-06-02", 0], ["2026-06-02", 0.05]] } }).text();
  assert.match(exactEn, /full, 0\.1 pp higher than on the same day last year/);
  // bez loňského dne: žádná věta o rozdílu a v KPI pomlčka
  const noLy = await gasHistoryPage({ origin: ORIGIN, lang: "cs", history: { days: [["2026-06-01", 50], ["2026-06-02", 51]] } }).text();
  assert.doesNotMatch(noLy, /ve stejný den loni/);
  assert.match(noLy, /<dt>Loni ve stejný den<\/dt><dd>–<\/dd>/);
});

test("plyn: bez historie – hláška, noindex a titulek, bez grafu", async () => {
  for (const history of [null, { days: [] }, {}]) {
    const cs = await gasHistoryPage({ origin: ORIGIN, lang: "cs", history }).text();
    assert.match(cs, /Historii právě načítáme, zkuste to prosím později\./);
    assert.match(cs, /<meta name="robots" content="noindex, follow"/);
    assert.match(cs, /Historie naplnění zásobníků plynu v Česku\./);
    assert.doesNotMatch(cs, /<svg class="gas-chart"|<polyline/);
  }
  const en = await gasHistoryPage({ origin: ORIGIN, lang: "en", history: null }).text();
  assert.match(en, /The history is loading, please try again later\./);
  assert.match(en, /Gas storage filling history in Czechia\./);
  assert.match(en, /<span aria-current="page">Gas storage<\/span>/);
  assert.match(en, /hreflang="cs" href="https:\/\/vypadlo\.cz\/statistiky\/zasobniky-plynu"/);
});

// ---------- elektřina ----------
const FROM = Date.parse("2026-12-11T08:00Z"); // 09:00 pražského času
const N = 14;
const fill = (v) => Array(N).fill(v);
const flow = (exp, imp) => ({ exp: fill(exp), imp: fill(imp) });
const base = (over = {}) => ({
  from: new Date(FROM).toISOString(),
  n: N,
  fetchedAt: "2026-12-11T11:20:00.000Z",
  load: [8000, 8100, 8200, 8300, 8400, 8500, 8600, 8700, 8800, 8900, 9000, 9100, 9200, null],
  gen: { jadro: fill(3000), uhli: fill(2000), voda: fill(1234), vitr: fill(0) },
  flows: { DE50: flow(1500, 100), DETT: flow(200, 900), PL: flow(0, 1000), SK: flow(300, 300), AT: flow(50, 10) },
  units: {},
  ...over,
});
const page = (data, lang = "cs", units = null) => electricityPage({ origin: ORIGIN, lang, data, units }).text();

test("elektřina: graf 24 h – osa, stohované plochy, čára spotřeby, popisky po 3 h a tooltipy po hodinách", () => {
  const d = base({ load: [8000, 8100, 8200, 8300, null, 8500, 8600, 8700, 8800, 8900, 9000, 9100, 9200, null] });
  const now = latest(d);
  const svg = electricityChart(d, now, "cs");
  assert.match(svg, /<text x="50" y="274"[^>]*>0<\/text>/);
  assert.match(svg, new RegExp(`<text x="50" y="28" text-anchor="end"[^>]*>10${NB}000</text>`));
  assert.match(svg, /<text x="56" y="11" text-anchor="start"[^>]*>MW<\/text>/);
  assert.equal((svg.match(/<line /g) || []).length, 6, "osa po 2 000 MW do 10 000");
  // jádro 3 000 dole (y 270 -> 196.2), uhlí nad ním (do 147)
  assert.match(svg, /<polygon points="56\.0,196\.2 110\.3,196\.2 [^"]*708\.0,270\.0 653\.7,270\.0[^"]*" style="fill:var\(--el-jadro\);stroke:var\(--surface\)" stroke-width="1"\/>/);
  assert.match(svg, /<polygon points="56\.0,147\.0 [^"]*708\.0,196\.2 [^"]*56\.0,196\.2" style="fill:var\(--el-uhli\)/);
  assert.equal((svg.match(/<polygon /g) || []).length, 4);
  // čára spotřeby přeskočí chybějící hodnotu (index 4), poslední bod je index 12 (9 200 MW)
  const line = svg.match(/<polyline points="([^"]*)" fill="none" style="stroke:var\(--ink\)" stroke-width="2"/)[1].split(" ");
  assert.equal(line.length, 12);
  assert.equal(line[0], "56.0,73.2");
  assert.equal(line[11], "708.0,43.7"); // 24 + (1 − 9 200/10 000) · 246
  assert.ok(!line.some((p) => p.startsWith("273.3,")), "bod bez spotřeby se nekreslí");
  // popisky 9:00 a 12:00, ne 10:00 a 11:00
  assert.deepEqual([...svg.matchAll(/text-anchor="middle" font-size="11" style="fill:var\(--muted\)">([^<]+)</g)].map((m) => m[1]), ["9:00", "12:00"]);
  const titles = [...svg.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1]);
  assert.deepEqual(titles, [
    `09:00: spotřeba 8${NB}000 MW, výroba 6${NB}234 MW`,
    `10:00: spotřeba – , výroba 6${NB}234 MW`.replace("– ,", "–,"),
    `11:00: spotřeba 8${NB}800 MW, výroba 6${NB}234 MW`,
    `12:00: spotřeba 9${NB}200 MW, výroba 6${NB}234 MW`,
  ]);
  assert.match(svg, /<rect x="164\.7" y="24" width="217\.3" height="246" fill="transparent">/);
  const en = electricityChart(d, now, "en");
  assert.match(en, /<title>11:00: load 8,800 MW, generation 6,234 MW<\/title>/);
  assert.match(en, />10,000<\/text>/);
  assert.match(en, /aria-label="Electricity generation in Czechia by source and load over the last 24 hours"/);
  // osa se zaokrouhluje nahoru na 2 000 a nejmíň 2 000
  const low = base({ load: fill(10), gen: { jadro: fill(5) } });
  assert.match(electricityChart(low, latest(low), "cs"), new RegExp(`2${NB}000</text>`));
  assert.doesNotMatch(electricityChart(low, latest(low), "cs"), new RegExp(`4${NB}000</text>`));
});

test("elektřina: graf – dlouhá řada se ořízne na posledních 96 čtvrthodin", () => {
  const n = 120;
  const d = { from: new Date(FROM).toISOString(), n, load: Array(n).fill(5000), gen: { jadro: Array(n).fill(5000) }, flows: {} };
  const svg = electricityChart(d, latest(d), "cs");
  assert.equal(svg.match(/<polyline points="([^"]*)"/)[1].split(" ").length, 96);
  assert.equal((svg.match(/<title>/g) || []).length, 24, "24 hodin = 24 tooltipů");
  // první hodina grafu: index 24 -> 08:00Z + 6 h = 14:00Z = 15:00 pražského času
  assert.match(svg, />15:00</);
});

test("elektřina: schéma toků – směr šipky, barva, tloušťka, popisky vývoz/dovoz, EN názvy", () => {
  const now = latest(base());
  const svg = flowsSchema(now, "cs");
  assert.match(svg, /aria-label="Mapa toků elektřiny přes hranice Česka"/);
  assert.match(svg, />Česko<\/text>/);
  const lines = svg.match(/<line [^>]*>/g);
  assert.deepEqual(lines, [
    // 50Hertz: vývoz 1 400 MW (největší = nejsilnější čára), šipka míří ven z Česka
    '<line x1="163.9" y1="110.9" x2="140.7" y2="77.8" style="stroke:var(--accent)" stroke-width="10.0"/>',
    // TenneT: dovoz 700 MW, šipka míří dovnitř (čára začíná za hranicí), barva inkoustu
    '<line x1="88.8" y1="214.3" x2="135.6" y2="198.3" style="stroke:var(--ink)" stroke-width="6.5"/>',
    '<line x1="362.0" y1="56.0" x2="339.3" y2="98.0" style="stroke:var(--ink)" stroke-width="8.0"/>',
    // Slovensko: saldo 0 se bere jako vývoz, nejtenčí čára
    '<line x1="461.0" y1="233.3" x2="504.9" y2="255.4" style="stroke:var(--accent)" stroke-width="3.0"/>',
    '<line x1="280.0" y1="256.6" x2="280.0" y2="307.7" style="stroke:var(--accent)" stroke-width="3.2"/>',
  ]);
  assert.deepEqual(svg.match(/<polygon [^>]*>/g), [
    '<polygon points="129.8,62.3 150.3,71.1 131.0,84.6" style="fill:var(--accent)"/>',
    '<polygon points="150.2,193.2 138.7,207.3 132.5,189.2" style="fill:var(--ink)"/>',
    '<polygon points="331.2,113.0 330.0,93.0 348.6,103.0" style="fill:var(--ink)"/>',
    '<polygon points="515.6,260.8 501.5,262.1 508.2,248.8" style="fill:var(--accent)"/>',
    '<polygon points="280.0,319.9 272.4,307.7 287.6,307.7" style="fill:var(--accent)"/>',
  ]);
  assert.match(svg, new RegExp(`<tspan font-weight="700">Německo</tspan><tspan x="78\\.5" dy="15" class="el-map-sub">50Hertz</tspan><tspan x="78\\.5" dy="17" font-weight="700">vývoz 1${NB}400 MW</tspan>`));
  assert.match(svg, new RegExp(`<tspan font-weight="700">Polsko</tspan><tspan x="413\\.2" dy="17" font-weight="700">dovoz 1${NB}000 MW</tspan>`));
  assert.match(svg, /class="el-map-sub">TenneT<\/tspan><tspan[^>]*>dovoz 700 MW/);
  assert.match(svg, /Rakousko<\/tspan><tspan[^>]*>vývoz 40 MW/);
  const en = flowsSchema(now, "en");
  assert.match(en, /<tspan font-weight="700">Poland<\/tspan>/);
  assert.match(en, /Slovakia/);
  assert.match(en, /Austria/);
  assert.match(en, /export 1,400 MW/);
  assert.match(en, /import 1,000 MW/);
  assert.match(en, /aria-label="Map of electricity flows across Czech borders"/);
  assert.match(en, />Czechia<\/text>/);
  assert.doesNotMatch(en, /vývoz|dovoz/);
});

test("elektřina: stránka CS při dovozu – věta, KPI, tabulka zdrojů s podíly, tabulka toků se znaménky, titulek", async () => {
  const html = await page(base());
  assert.match(html, /<h1>Elektřina v Česku teď<\/h1>/);
  assert.match(html, new RegExp(`Česko teď spotřebovává <strong>9${NB}200 MW</strong> a elektrárny vyrábějí <strong>6${NB}234 MW</strong>\\. Chybějících <strong>260 MW</strong> se dováží ze sousedních zemí\\.`));
  assert.match(html, /<title>Elektřina v Česku teď – spotřeba, výroba a vývoz \| vypadlo\.cz<\/title>/);
  assert.match(html, new RegExp(`content="Česko teď spotřebovává 9${NB}200 MW, vyrábí 6${NB}234 MW a dováží 260 MW\\. Výroba podle zdrojů`));
  assert.match(html, /Údaj za čtvrthodinu 11\. 12\. 12:00–12:15\. Provozovatelé ho zveřejňují se zpožděním zhruba hodinu\./);
  assert.match(html, new RegExp(`<dt>Spotřeba</dt><dd>9${NB}200 MW</dd>`));
  assert.match(html, new RegExp(`<dt>Výroba</dt><dd>6${NB}234 MW</dd>`));
  assert.match(html, /<dt>Dovoz<\/dt><dd>260 MW<\/dd>/);
  assert.match(html, /<dt>Z jádra a obnovitelných zdrojů<\/dt><dd>68 %<\/dd>/); // (3000+1234+0)/6234
  assert.match(html, new RegExp(`Jádro</th><td>3${NB}000 MW</td><td>48 %</td></tr><tr><th scope="row"><span class="el-sw" style="background:var\\(--el-uhli\\)"></span>Uhlí</th><td>2${NB}000 MW</td><td>32 %</td></tr>`));
  assert.match(html, new RegExp(`Voda</th><td>1${NB}234 MW</td><td>20 %</td>`));
  // pruh zdrojů: nulový zdroj (vítr) se do pruhu nedává, ale v tabulce je
  assert.equal((html.match(/<i style="flex:/g) || []).length, 3);
  assert.match(html, /<i style="flex:1234 1 0;background:var\(--el-voda\)" title="Voda: 1\s234 MW"><\/i>/);
  assert.match(html, /Vítr<\/th><td>0 MW<\/td><td>0 %<\/td>/);
  // tabulka toků: znaménka a jednotky, saldo 0 s plusem
  assert.match(html, new RegExp(`<tr><th scope="row">Německo \\(50Hertz\\)</th><td>1${NB}500 MW</td><td>100 MW</td><td>\\+1${NB}400 MW</td></tr>`));
  assert.match(html, new RegExp(`<tr><th scope="row">Německo \\(TenneT\\)</th><td>200 MW</td><td>900 MW</td><td>−700 MW</td></tr>`));
  assert.match(html, new RegExp(`<tr><th scope="row">Polsko</th><td>0 MW</td><td>1${NB}000 MW</td><td>−1${NB}000 MW</td></tr>`));
  assert.match(html, /<tr><th scope="row">Slovensko<\/th><td>300 MW<\/td><td>300 MW<\/td><td>\+0 MW<\/td><\/tr>/);
  assert.match(html, /Fyzické toky po vedeních do sousedních soustav, 11\. 12\. 12:15\./);
  assert.match(html, /<h2>Posledních 24 hodin<\/h2>/);
  assert.match(html, /<span class="el-leg"><i style="background:var\(--el-voda\)"><\/i>Voda<\/span>/);
  assert.match(html, /<span class="el-leg"><i class="el-line"><\/i>Spotřeba<\/span>/);
  // zdroj bez řady (slunce) není v legendě ani v tabulce
  assert.doesNotMatch(html, /--el-slunce\)"><\/i>Slunce/);
  assert.match(html, /<a href="https:\/\/transparency\.entsoe\.eu\/" rel="noopener">ENTSO-E Transparency Platform<\/a>/);
  assert.match(html, /<a href="\/statistiky">Další statistiky<\/a> · <a href="\/nizky-tarif">Kdy běží nízký tarif<\/a>/);
  assert.match(html, /rel="canonical" href="https:\/\/vypadlo\.cz\/elektrina"/);
  assert.match(html, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/electricity"/);
  assert.match(html, /"dateModified":"2026-12-11T11:20:00\.000Z"/);
  assert.doesNotMatch(html, /noindex/);
  assert.doesNotMatch(html, /Velké elektrárny/, "bez seznamu bloků není sekce elektráren");
  assert.equal(elPath("cs"), "/elektrina");
  assert.equal(elPath("en"), "/en/electricity");
});

test("elektřina: stránka při přebytku (vývoz) CS i EN a bez ENTSO-E toků", async () => {
  const d = base({ gen: { jadro: fill(5000), uhli: fill(3000), voda: fill(1500) }, flows: { DE50: flow(2000, 0), DETT: flow(500, 100), PL: flow(100, 100), SK: flow(300, 0), AT: flow(0, 100) } });
  // gen 9 500, load 9 200, saldo = 2000+400+0+300−100 = 2 600 (ze skutečných toků, ne gen−load)
  const cs = await page(d);
  assert.match(cs, new RegExp(`Přebytek <strong>2${NB}600 MW</strong> teče do sousedních zemí\\.`));
  assert.match(cs, new RegExp(`<dt>Vývoz</dt><dd>2${NB}600 MW</dd>`));
  assert.match(cs, new RegExp(`a vyváží 2${NB}600 MW\\.`));
  assert.match(cs, /<dt>Z jádra a obnovitelných zdrojů<\/dt><dd>68 %<\/dd>/);
  const en = await page(d, "en");
  assert.match(en, /Czechia now uses <strong>9,200 MW<\/strong> and power plants generate <strong>9,500 MW<\/strong>\. The surplus of <strong>2,600 MW<\/strong> flows to neighbouring countries\./);
  assert.match(en, /generates 9,500 MW and exports 2,600 MW\./);
  assert.match(en, /<title>Electricity in Czechia now – load, generation and exports \| vypadlo\.cz<\/title>/);
  assert.match(en, /<dt>Exports<\/dt><dd>2,600 MW<\/dd>/);
  assert.match(en, /<dt>From nuclear and renewables<\/dt><dd>68%<\/dd>/);
  assert.match(en, /<h2>What generates the power now<\/h2>/);
  assert.match(en, /<th scope="col">Source<\/th><th scope="col">Output<\/th><th scope="col">Share<\/th>/);
  assert.match(en, /Jádro|Nuclear<\/th>/);
  assert.match(en, /<tr><th scope="row">Germany \(50Hertz\)<\/th><td>2,000 MW<\/td><td>0 MW<\/td><td>\+2,000 MW<\/td>/);
  assert.match(en, /<th scope="col">Neighbour<\/th><th scope="col">Export<\/th><th scope="col">Import<\/th><th scope="col">Net<\/th>/);
  assert.match(en, /Quarter-hour 11\.12\.|Quarter-hour 11 Dec 12:00–12:15\./);
  assert.match(en, /<a href="\/en\/statistics">More statistics<\/a> · <a href="\/en\/low-tariff">When the low tariff runs<\/a>/);
  assert.match(en, /Updated every 30 minutes\./);
  assert.match(en, /rel="canonical" href="https:\/\/vypadlo\.cz\/en\/electricity"/);
  assert.doesNotMatch(en, /Spotřeba|vývoz|Přebytek/);
  // bez toků: saldo = výroba − spotřeba a sekce „Přes hranice“ chybí
  const none = await page(base({ flows: {} }));
  assert.match(none, new RegExp(`Chybějících <strong>2${NB}966 MW</strong> se dováží`));
  assert.doesNotMatch(none, /<h2>Přes hranice|<svg class="el-flows"/);
  // chybí-li jen jeden soused, souhrnné saldo toků se nepoužije (gen − load)
  const partial = await page(base({ flows: { DE50: flow(5000, 0) } }));
  assert.match(partial, new RegExp(`Chybějících <strong>2${NB}966 MW</strong>`));
  assert.match(partial, /<h2>Přes hranice<\/h2>/);
});

test("elektřina: bez dat nebo bez použitelné čtvrthodiny – hláška a noindex", async () => {
  for (const data of [null, { n: 0 }, { from: new Date(FROM).toISOString(), n: 3, load: [null, null, null], gen: {}, flows: {} }]) {
    const cs = await page(data);
    assert.match(cs, /<h1>Elektřina v Česku teď<\/h1><p>Data právě načítáme, zkuste to prosím později\.<\/p>/);
    assert.match(cs, /<meta name="robots" content="noindex, follow"/);
    assert.match(cs, /content="Spotřeba a výroba elektřiny v Česku\."/);
    assert.doesNotMatch(cs, /el-chart|el-kpi/);
  }
  const en = await page(null, "en");
  assert.match(en, /The data is loading, please try again later\./);
  assert.match(en, /content="Electricity load and generation in Czechia\."/);
  assert.match(en, /<h1>Electricity in Czechia now<\/h1>/);
});

test("elektřina: elektrárny – tabulka, popisky bez polohy, sloupec Teď × Výkon se zpožděním, escapování, mapa", async () => {
  const units = { units: [
    { id: "A", name: "EPC1_______", psr: "B02", mw: 1010 },
    { id: "B", name: "EPC2_______", psr: "B04", mw: 845 },
    { id: "C", name: "ETEM_______", psr: "B14", mw: 1080 },
    { id: "D", name: "<b>X&Y</b>", psr: "B16", mw: 120 },
  ] };
  const live = { A: { mw: 700, at: "2026-12-11T09:45:00Z" }, B: { mw: 0, at: "2026-12-11T09:45:00Z" } };
  const html = await page(base({ units: live }), "cs", units);
  assert.match(html, /<h2>Velké elektrárny<\/h2>/);
  assert.match(html, new RegExp(`Temelín</th><td class="el-kind">jádro</td><td>1${NB}080 MW</td><td>–</td></tr>`));
  assert.match(html, new RegExp(`Počerady</th><td class="el-kind">uhlí, plyn</td><td>1${NB}855 MW</td><td>700 MW</td></tr>`));
  assert.match(html, /<\/span>&lt;b&gt;X <small class="meta">\(bez polohy\)<\/small>/);
  assert.doesNotMatch(html, /<b>X/);
  assert.match(html, /<th scope="col">Teď<\/th>/);
  assert.match(html, /<th scope="col" class="el-kind">Zdroj<\/th><th scope="col">Instalováno<\/th>/);
  // legenda mapy jen ze zdrojů, které na mapě jsou (jádro, uhlí, plyn není hlavní zdroj elektrárny Počerady)
  const leg = html.match(/<div class="el-legend el-pm-legend">(.*?)<\/div>/)[1];
  assert.match(leg, /Jádro/);
  assert.match(leg, /Uhlí/);
  assert.doesNotMatch(leg, /Slunce|Vítr/);
  assert.match(html, /<rect x="[\d.]+" y="[\d.]+" width="5\.6" height="5\.6" rx="1" class="el-pl" style="--c:var\(--el-jadro\)"><title>Temelín: instalováno 1\s080 MW<\/title>/);
  assert.match(html, /<title>Počerady: instalováno 1\s855 MW, teď 700 MW<\/title>/);
  assert.equal((html.match(/class="el-pl"/g) || []).length, 2, "elektrárna bez polohy na mapě není");
  assert.match(html, /class="el-pl-t" style="--c:var\(--el-jadro\)">Temelín<\/text>/);
  // bez živých hodnot sloupec „Teď“ vůbec není
  const dry = await page(base({ units: {} }), "cs", units);
  assert.doesNotMatch(dry, /<th scope="col">Teď<\/th>/);
  assert.match(dry, new RegExp(`Temelín</th><td class="el-kind">jádro</td><td>1${NB}080 MW</td></tr>`));
  // zpožděné bloky: hlavička s datem posledního údaje (9:45 UTC = 10:45)
  const late = await page(base({ units: live, unitsDelayed: true }), "cs", units);
  assert.match(late, /<th scope="col">Výkon 11\. 12\. 10:45<\/th>/);
  assert.doesNotMatch(late, /<th scope="col">Teď<\/th>/);
  const en = await page(base({ units: live, unitsDelayed: true }), "en", units);
  assert.match(en, /<th scope="col">Output 11 Dec 10:45<\/th>/);
  assert.match(en, /<th scope="row"><span[^>]*><\/span>Temelín<\/th><td class="el-kind">nuclear<\/td>/);
  assert.match(en, /<td class="el-kind">coal, gas<\/td>/);
  assert.match(en, /\(no location\)/);
  assert.match(en, /Power plants with units over 100 MW according to ENTSO-E/);
  assert.match(en, /<title>Počerady: installed 1,855 MW, now 700 MW<\/title>/);
  assert.match(en, /<th scope="col">Power plant<\/th>/);
});

test("elektřina: rozmístění popisků – bez překrytí, vejde se, přesun souseda, kdo se nevejde, má box null", () => {
  const bounds = [0, 0, 100, 50];
  const it = (x, y, text, extra = {}) => ({ x, y, text, fs: 8, half: 3, ...extra });
  const out = placeLabels([it(30, 25, "AAAA"), it(60, 25, "BBBB")], [], bounds);
  assert.equal(out.length, 2);
  assert.ok(out.every((o) => o.box));
  const [a, b] = out.map((o) => o.box);
  assert.ok(!(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]), "boxy se nepřekrývají");
  assert.ok(out.every((o) => o.box[0] >= 0 && o.box[2] <= 100 && o.box[1] >= 0 && o.box[3] <= 50), "uvnitř mapy");
  assert.deepEqual([out[0].tx, out[0].ty, out[0].anchor], [34.2, 27.8, "start"], "první volná poloha je vpravo od značky");
  // zkratka, když se celý název nevejde
  const tight = placeLabels([it(50, 25, "Dlouhý název města", { alt: "D. n. m." })], [], [10, 5, 90, 45]);
  assert.equal(tight[0].text, "D. n. m.");
  // nevejde se nic -> box null, položka zůstane
  const none = placeLabels([it(5, 5, "Příliš dlouhý popisek pro malou mapu")], [], [0, 0, 20, 12]);
  assert.equal(none[0].box, null);
  assert.equal(none[0].text, "Příliš dlouhý popisek pro malou mapu");
  // překážka vpravo od značky -> popisek vlevo
  const obst = placeLabels([it(30, 25, "AB")], [[34, 15, 60, 35]], bounds);
  assert.equal(obst[0].anchor, "end");
  assert.ok(obst[0].tx < 30);
});

test("elektřina: plantsLayout – značky mimo města a navzájem, každá elektrárna s polohou má popisek v mapě", async () => {
  const { plantsFrom } = await import("../src/power-plants.js");
  const units = [["EDUK", "B14", 2040], ["EDAL", "B10", 480], ["EPR2", "B02", 1000], ["ETU2", "B02", 800], ["ETEM", "B14", 2160], ["ETPL", "B02", 150], ["ELI1", "B10", 120]].map(([c, psr, mw]) => ({ id: c, name: `${c}_______`, psr, mw }));
  const plants = plantsFrom(units);
  const lay = plantsLayout(plants, "cs");
  assert.equal(lay.onMap.length, 7);
  assert.deepEqual(lay.onMap.map((o) => o.p.key), ["temelin", "dukovany", "prunerov", "tusimice", "dalesice", "plzen", "lipno"], "největší první");
  for (let a = 0; a < lay.onMap.length; a++)
    for (let b = a + 1; b < lay.onMap.length; b++) {
      const [ax, ay] = lay.onMap[a].xy;
      const [bx, by] = lay.onMap[b].xy;
      assert.ok(Math.max(Math.abs(ax - bx), Math.abs(ay - by)) >= lay.M + 1.6 - 0.2, `značky ${a} a ${b} se nepřekrývají`);
    }
  for (const o of lay.onMap) for (const c of lay.cities) assert.ok(Math.hypot(o.xy[0] - c.xy[0], o.xy[1] - c.xy[1]) >= lay.M / 2 + 3.2 - 0.2, "značka neleží na městě");
  const plantLabels = lay.placed.filter((t) => t.kind === "plant");
  assert.equal(plantLabels.length, 7);
  assert.ok(plantLabels.every((t) => t.box), "každá elektrárna má popisek");
  assert.deepEqual(plantLabels.map((t) => t.text).sort(), ["Dalešice", "Dukovany", "Lipno", "Plzeňská teplárenská", "Prunéřov", "Temelín", "Tušimice"]);
  const enLay = plantsLayout(plants, "en");
  assert.ok(enLay.placed.some((t) => t.text === "Plzeň heating plant"));
  assert.ok(enLay.placed.some((t) => t.kind === "city" && t.text === "Ústí"), "EN zkracuje Ústí n. L. na Ústí");
  assert.ok(lay.placed.some((t) => t.kind === "city" && t.text === "Praha" && t.box));
});
