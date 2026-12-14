import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

// vzorky ve tvaru odpovědí ENTSO-E Transparency Platform (GL_MarketDocument, Publication_MarketDocument)
const period = (start, end, res, pts) =>
  `<Period><timeInterval><start>${start}</start><end>${end}</end></timeInterval><resolution>${res}</resolution>${pts.map(([p, q]) => `<Point><position>${p}</position><quantity>${q}</quantity></Point>`).join("")}</Period>`;
const LOAD = `<GL_MarketDocument xmlns="urn:iec62325.351:tc57wg16:451-6:generationloaddocument:3:0"><TimeSeries><mRID>1</mRID><businessType>A04</businessType><outBiddingZone_Domain.mRID codingScheme="A01">10YCZ-CEPS-----N</outBiddingZone_Domain.mRID><curveType>A01</curveType>
${period("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT15M", [[1, 7000], [2, 7100], [3, 7200], [4, 7300]])}</TimeSeries></GL_MarketDocument>`;
const gen = (psr, pts, { consumption = false, curve = "A01" } = {}) =>
  `<TimeSeries><mRID>${psr}</mRID>${consumption ? `<outBiddingZone_Domain.mRID codingScheme="A01">10YCZ-CEPS-----N</outBiddingZone_Domain.mRID>` : `<inBiddingZone_Domain.mRID codingScheme="A01">10YCZ-CEPS-----N</inBiddingZone_Domain.mRID>`}<curveType>${curve}</curveType><MktPSRType><psrType>${psr}</psrType></MktPSRType>${period("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT15M", pts)}</TimeSeries>`;
const GEN = `<GL_MarketDocument>${[
  gen("B14", [[1, 4000], [2, 4000], [3, 4000], [4, 4000]]),
  gen("B02", [[1, 2500], [2, 2600], [3, 2600], [4, 2700]]),
  gen("B05", [[1, 300], [2, 300], [3, 300], [4, 300]]),
  gen("B16", [[1, 100]], { curve: "A03" }), // A03: opakovaná hodnota se vynechává
  gen("B10", [[1, 200], [2, 200], [3, 200], [4, 200]]),
  gen("B10", [[1, 500], [2, 500], [3, 500], [4, 500]], { consumption: true }), // čerpání – není výroba
  gen("B20", [[1, 150], [2, 150], [3, 150]]), // poslední čtvrthodina ještě chybí
].join("")}</GL_MarketDocument>`;
const flow = (q) => `<Publication_MarketDocument><TimeSeries><in_Domain.mRID>A</in_Domain.mRID><out_Domain.mRID>B</out_Domain.mRID><curveType>A01</curveType>${period("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT60M", [[1, q]])}</TimeSeries></Publication_MarketDocument>`;
const unit = (id, name, psr, pts) => `<TimeSeries><mRID>${id}</mRID><inBiddingZone_Domain.mRID>10YCZ-CEPS-----N</inBiddingZone_Domain.mRID><curveType>A01</curveType><MktPSRType><psrType>${psr}</psrType><PowerSystemResources><mRID codingScheme="A01">${id}</mRID><name>${name}</name></PowerSystemResources></MktPSRType>${period("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT15M", pts)}</TimeSeries>`;
const UNITS = `<GL_MarketDocument>${unit("27W-ETE-B1", "ETE B1", "B14", [[1, 1050], [2, 1055], [3, 1056], [4, 1058]])}${unit("27W-DSE-G1", "DLS G1", "B10", [[1, 0], [2, 320]])}</GL_MarketDocument>`;
const ACK = `<Acknowledgement_MarketDocument><Reason><code>999</code><text>No matching data found for Data item ACTUAL_GENERATION_PER_PRODUCTION_TYPE</text></Reason></Acknowledgement_MarketDocument>`;

test("ENTSO-E: parsování – čtvrthodiny, hodinové toky na 4 čtvrthodiny, křivka A03 doplní opakované hodnoty", async () => {
  const { parseEntsoe } = await import("../src/entsoe.js");
  const [s] = parseEntsoe(LOAD);
  assert.equal(s.values.size, 4);
  assert.equal(s.values.get(Date.parse("2026-12-11T08:45Z")), 7300);
  const solar = parseEntsoe(GEN).find((x) => x.psr === "B16");
  assert.deepEqual([...solar.values.values()], [100, 100, 100, 100]);
  const [f] = parseEntsoe(flow(800));
  assert.equal(f.values.size, 4);
  assert.equal(f.values.get(Date.parse("2026-12-11T08:30Z")), 800);
  assert.deepEqual(parseEntsoe(ACK), []);
});

test("ENTSO-E: obnova v AI cronu – skupiny zdrojů, čerpání mimo výrobu, poslední úplná čtvrthodina, saldo po hranicích; token nikdy v chybě", async (t) => {
  const { refreshEntsoe, loadEntsoe, latest, NEIGHBOURS } = await import("../src/entsoe.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const urls = [];
  const fetcher = async (u) => {
    urls.push(u);
    const q = new URL(u).searchParams;
    if (q.get("documentType") === "A65") return LOAD;
    if (q.get("documentType") === "A75") return GEN;
    if (q.get("documentType") === "A73") return UNITS;
    if (q.get("in_Domain") === NEIGHBOURS[3].eic && q.get("out_Domain") === "10YCZ-CEPS-----N") throw new Error(`HTTP 503 pro ${u}`); // dovoz ze SK selže
    return flow(q.get("out_Domain") === "10YCZ-CEPS-----N" ? 900 : 300);
  };
  const now = new Date("2026-12-11T08:50:00Z");
  const r = await refreshEntsoe({ DB: db, ENTSOE_TOKEN: "tajny-token-123" }, now, fetcher);
  assert.equal(urls.length, 13); // spotřeba, výroba, bloky, 5 hranic × 2 směry
  assert.ok(urls.filter((u) => !u.includes("A73")).every((u) => u.includes("periodStart=202612100800") && u.includes("periodEnd=202612110900")), "25 h od celé hodiny");
  assert.ok(urls.find((u) => u.includes("A73")).includes("periodStart=202612100900"), "bloky nejvýš 24 h (limit API)");
  assert.ok(!JSON.stringify(r).includes("tajny-token-123"), "token se nesmí objevit ve výsledku ani chybě");
  assert.match(r.errors[0], /ENTSO-E A11: HTTP 503/);
  const d = await loadEntsoe(db);
  assert.equal(d.n, 100);
  assert.deepEqual(d.gen.uhli.slice(96), [2800, 2900, 2900, 3000]); // hnědé + černé uhlí
  assert.deepEqual(d.gen.voda.slice(96), [200, 200, 200, 200]); // bez čerpání
  assert.equal(d.gen.ostatni[99], null);
  assert.deepEqual(d.units["27W-ETE-B1"], { name: "ETE B1", psr: "B14", mw: 1058, at: "2026-12-11T08:45:00.000Z" });
  assert.equal(d.units["27W-DSE-G1"].mw, 320, "poslední hodnota bloku, i když další čtvrthodiny ještě nejsou");
  const cur = latest(d);
  assert.equal(new Date(cur.at).toISOString(), "2026-12-11T08:45:00.000Z");
  assert.deepEqual([cur.load, cur.gen, cur.balance], [7300, 7300, 0]);
  assert.equal(Math.round(cur.cleanShare * 100), 59); // jádro + voda + slunce = 4300 z 7300
  assert.deepEqual(cur.borders.map((b) => [b.key, b.net]), [["DE50", 600], ["DETT", 600], ["PL", 600], ["AT", 600]]); // SK bez dovozu vynechán
  assert.equal(cur.netFlows, null, "bez všech hranic se saldo z toků nepočítá");

  // stránka: čísla, tabulka zdrojů, schéma toků, žádný token; bez dat noindex
  const { electricityPage } = await import("../src/electricity-page.js");
  const html = await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data: d }).text();
  assert.match(html, /<h1>Elektřina v Česku teď<\/h1>/);
  assert.match(html, /spotřebovává <strong>7\s300 MW<\/strong>/);
  assert.match(html, /Uhlí<\/th><td>3\s000 MW<\/td><td>41 %<\/td>/);
  assert.match(html, /vývoz 600 MW/);
  assert.match(html, /<title>[^<]*9:00|<title>/);
  assert.ok(!html.includes("tajny-token"));
  const en = await electricityPage({ origin: "https://vypadlo.cz", lang: "en", data: d }).text();
  assert.match(en, /Czechia now uses <strong>7,300 MW<\/strong>/);
  const empty = await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data: null }).text();
  assert.match(empty, /noindex/);
});

test("ENTSO-E: prázdné bloky za 24 h – jednou denně nejmenší zpoždění, stránka ukáže datum výkonu", async (t) => {
  const { probeA73, refreshEntsoe, loadEntsoe } = await import("../src/entsoe.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const urls = [];
  // ENTSO-E má bloky až 3 dny zpátky (okno končící end − 3 d)
  const end = Date.parse("2026-12-14T10:00:00Z");
  const fetcher = async (u) => (urls.push(u), new URL(u).searchParams.get("periodEnd") === "202612111000" ? UNITS : "<Acknowledgement_MarketDocument/>");
  const r = await probeA73({ DB: db, ENTSOE_TOKEN: "x" }, new Date("2026-12-14T09:13:00Z"), end, fetcher);
  assert.equal(r.lag, 3);
  assert.equal(urls.length, 3, "hledá od nejmenšího zpoždění a skončí u prvního nálezu");
  assert.ok(r.units > 0);
  const again = await probeA73({ DB: db, ENTSOE_TOKEN: "x" }, new Date("2026-12-14T20:00:00Z"), end, fetcher);
  assert.equal(again.lag, 3, "do druhého dne z paměti");
  assert.equal(urls.length, 3);

  // celý běh: živé bloky prázdné -> bloky ze dne se zpožděním, příznak unitsDelayed
  const full = async (u) => {
    const q = new URL(u).searchParams;
    if (q.get("documentType") === "A65") return LOAD;
    if (q.get("documentType") === "A75") return GEN;
    if (q.get("documentType") === "A73") return q.get("periodEnd") === "202612080900" ? UNITS : "<Acknowledgement_MarketDocument/>";
    return flow(300);
  };
  const db2 = await memoryD1();
  await db2.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const res = await refreshEntsoe({ DB: db2, ENTSOE_TOKEN: "x" }, new Date("2026-12-11T08:50:00Z"), full);
  assert.equal(res.a73probe.lag, 3);
  const d = await loadEntsoe(db2);
  assert.equal(d.unitsDelayed, true);
  assert.ok(Object.keys(d.units).length > 0);
  const { electricityPage } = await import("../src/electricity-page.js");
  const units = { units: Object.entries(d.units).map(([id, u]) => ({ id, name: u.name, psr: u.psr, mw: 1100 })) };
  const html = await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data: d, units }).text();
  assert.match(html, /<th scope="col">Výkon \d+\. \d+\. \d+:\d+<\/th>/);
  assert.doesNotMatch(html, /<th scope="col">Teď<\/th>/);
});

test("ENTSO-E: bez tokenu se nic nestahuje", async () => {
  const { refreshEntsoe } = await import("../src/entsoe.js");
  assert.deepEqual(await refreshEntsoe({ DB: {} }, new Date(), () => assert.fail("nemá se volat")), { skipped: "bez tokenu" });
});

test("ENTSO-E: seznam bloků (A71) jednou za týden", async (t) => {
  const { refreshEntsoeUnits, loadEntsoeUnits } = await import("../src/entsoe.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const cap = `<GL_MarketDocument>${unit("27W-ETE-B1", "ETE B1", "B14", [[1, 1086]]).replace(/2026-12-11T08:00Z/, "2025-12-31T23:00Z").replace(/2026-12-11T09:00Z/, "2026-12-31T23:00Z").replace("PT15M", "P1Y")}</GL_MarketDocument>`;
  let calls = 0;
  const fetcher = async (u) => (calls++, assert.match(u, /documentType=A71/), cap);
  const env = { DB: db, ENTSOE_TOKEN: "x" };
  assert.deepEqual(await refreshEntsoeUnits(env, new Date("2026-12-11T09:13:00Z"), fetcher), { units: 1 });
  assert.deepEqual((await loadEntsoeUnits(db)).units, [{ id: "27W-ETE-B1", name: "ETE B1", psr: "B14", mw: 1086 }]);
  assert.deepEqual(await refreshEntsoeUnits(env, new Date("2026-12-12T09:13:00Z"), fetcher), { unchanged: 1 });
  assert.equal(calls, 1);
});

test("Elektrárny: bloky ENTSO-E -> elektrárny s polohou, duplicitní řádky A71 jednou, neznámý blok bez polohy; mapa a tabulka", async () => {
  const { plantsFrom } = await import("../src/power-plants.js");
  const units = [
    { id: "27W-PU-EPC1----Y", name: "EPC1_______", psr: "B02", mw: 1010 },
    { id: "27W-PU-EPC2----S", name: "EPC2_______", psr: "B04", mw: 845 },
    { id: "27W-PU-EDAL----O", name: "EDAL_______", psr: "B10", mw: 475 },
    { id: "27W-PU-EDAL----O", name: "EDAL_______", psr: "B10", mw: 475 },
    { id: "27X-UCED-UEP---2", name: "EPRJ", psr: "B04", mw: 108 },
  ];
  const live = { "27W-PU-EPC1----Y": { mw: 700 }, "27W-PU-EPC2----S": { mw: 0 } };
  const p = plantsFrom(units, live);
  assert.deepEqual(p.map((x) => [x.key, x.cap, x.now, x.psr, x.lat != null]), [
    ["pocerady", 1855, 700, "B02", true],
    ["dalesice", 475, null, "B10", true],
    ["unit:EPRJ", 108, null, "B04", false],
  ]);
  const { electricityPage } = await import("../src/electricity-page.js");
  const { buildEntsoe } = await import("../src/entsoe.js");
  const from = Date.parse("2026-12-11T08:00Z");
  const one = (v) => [{ values: new Map([[from, v]]) }];
  const data = { ...buildEntsoe({ from, n: 1, load: one(9000), gen: [{ psr: "B02", inDomain: "CZ", values: new Map([[from, 9500]]) }], flows: {} }), units: live };
  const html = await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data, units: { units } }).text();
  assert.match(html, /<h2>Velké elektrárny<\/h2>/);
  assert.match(html, /Počerady<\/th><td class="el-kind">uhlí, plyn<\/td><td>1\s855 MW<\/td><td>700 MW<\/td>/);
  assert.match(html, /EPRJ <small class="meta">\(bez polohy\)<\/small>/);
  assert.match(html, /class="el-pm-grid" clip-path/);
  assert.match(html, /class="el-city-t">Praha</);
  assert.match(html, /OpenStreetMap/);
  // bez seznamu bloků sekce není
  assert.doesNotMatch(await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data }).text(), /Velké elektrárny/);
});

test("Mapa elektráren: každá elektrárna má název, popisky ani značky se nepřekrývají (všechny bloky ENTSO-E 2026)", async () => {
  const { plantsFrom, PLANTS } = await import("../src/power-plants.js");
  const { plantsLayout } = await import("../src/electricity-page.js");
  // všechny známé elektrárny (kódy z A71 pro rok 2026) s instalovaným výkonem
  const units = PLANTS.flatMap((p) => p.codes.map((c, i) => ({ id: `27W-PU-${c}`, name: `${c}_______`, psr: i ? "B04" : "B02", mw: 300 })));
  for (const lang of ["cs", "en"]) {
    const { placed, obstacles } = plantsLayout(plantsFrom(units, {}), lang);
    const plants = placed.filter((t) => t.kind === "plant");
    assert.equal(plants.length, PLANTS.length);
    assert.ok(plants.every((t) => t.box), `${lang}: bez názvu: ${plants.filter((t) => !t.box).map((t) => t.text)}`);
    const boxes = placed.filter((t) => t.box).map((t) => t.box);
    const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) assert.ok(!hit(boxes[i], boxes[j]), `${lang}: ${placed.filter((t) => t.box)[i].text} × ${placed.filter((t) => t.box)[j].text}`);
      for (const o of obstacles) assert.ok(!hit(boxes[i], o), `${lang}: popisek ${placed.filter((t) => t.box)[i].text} přes značku`);
    }
    // značky se nepřekrývají navzájem
    const m = obstacles.slice(0, PLANTS.length);
    for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) assert.ok(!hit(m[i], m[j]), `${lang}: značky ${i} × ${j}`);
  }
});

test("ENTSO-E: saldo toků jen z čtvrthodiny společné všem hranicím (review 14. 12.)", async () => {
  const { latest, NEIGHBOURS } = await import("../src/entsoe.js");
  const n = 4;
  const row = (vals) => vals;
  const flows = {};
  for (const nb of NEIGHBOURS) flows[nb.key] = { exp: row([100, 100, 100, 100]), imp: row([0, 0, 0, 0]) };
  flows.PL = { exp: [100, 100, 100, null], imp: [0, 0, 0, null] }; // Polsko o čtvrthodinu pozadu
  flows.AT.exp[3] = 900; // poslední čtvrthodina jen u části hranic
  const d = { n, from: "2026-12-14T10:00:00.000Z", load: [5000, 5000, 5000, 5000], gen: { jadro: [5000, 5000, 5000, 5000] }, flows };
  const cur = latest(d);
  assert.equal(new Date(cur.netFlowsAt).toISOString(), "2026-12-14T10:30:00.000Z");
  assert.equal(cur.netFlows, 100 * NEIGHBOURS.length);
  assert.ok(cur.borders.every((b) => b.at === cur.netFlowsAt), "všechny hranice ze stejné čtvrthodiny");
});
