// Kontrakt zapisovatel <-> čtenáři tabulky vypadky_log (příčina 500 u /vypadek/2462 a 2487, commit e715c35:
// outages.js začal psát u „cisterny“ {count, from} s `from` = ČÍSLO, articles.js ho ale formátoval jako datum).
// Test pouští SKUTEČNÝ zapisovač (recordOutages nad D1 v paměti) a výsledná data vykreslí všemi čtenáři.
//
// Inventář zápisů (src/outages.js, jediné místo, které do vypadky_log píše; jinde je jen SELECT):
//   zacatek     {kind: string, status: string, start: "YYYY-MM-DDTHH:MM"|null, endEst: totéž|null}
//   nove-uid    {from: string(uid), to: string(uid)}
//   znovu       {}
//   spusteno    {start: datum|null}
//   zmena-konce {from: datum|null, to: datum|null}
//   cisterny    {count: number, from: number}          <- `from` je počet, ne datum!
//   sloucena    {into: string(uid)}
//   konec / zruseno {endEst: datum|null}
// Čtenáři: src/articles.js logText + articlePage (přes /vypadek/<id>, /en/outage/<id> v index.js), index.js (sloucena -> redirect).
// feed.js, digest.js, history.js (stats), pages.js (její „log“ je z tabulky havarie, ne vypadky_log), agents.js (snímek dat)
// vypadky_log nečtou – jejich výstup z naplněné DB se přesto kontroluje níže.
import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { recordOutages } from "../src/outages.js";

globalThis.fetch = async () => new Response("{}", { status: 503 });
globalThis.caches ||= { default: { match: async () => undefined, put: async () => {} } };
globalThis.HTMLRewriter ||= class {
  on() {
    return this;
  }
  transform(res) {
    return res;
  }
};
const ctx = { waitUntil() {}, passThroughOnException() {} };
const worker = (await import("../src/index.js")).default;
const { articlePage, articleUrl } = await import("../src/articles.js");
const { feedRows, atomFeed } = await import("../src/feed.js");

const BAD = /\bnull\b|undefined|NaN|Invalid Date|\[object/;
const T0 = Date.parse("2026-12-10T08:00:00Z");
const at = (min) => new Date(T0 + min * 60000);
const base = { provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", obec: "Brno", streets: [], addressesCount: 1 };
const cis = (n) => ({ nahradniZasobovani: true, cisterny: Array.from({ length: n }, (_, i) => ({ adresa: `Ulice ${i + 1}`, typ: "Cisterna", naMiste: true })) });

async function scenario() {
  const db = await memoryD1();
  if (!db) return null;
  // každý scénář je samostatný výpadek; ostatní uid chráníme, aby je běh jiného scénáře neukončil
  const UIDS = ["bvk:A", "pre:B", "pre:C", "bvk:D", "bvk:E", "bvk:F1", "bvk:F2", "bvk:G", "bvk:H"];
  const rec = (own, min, outs, opts = {}) => recordOutages(db, outs, { providers: ["bvk", "pre"], now: at(min), ...opts, protectUids: UIDS.filter((u) => !own.includes(u)) });
  const A = { ...base, uid: "bvk:A", place: "Alfa, Brno", start: "2026-12-10T07:00", endEst: "2026-12-10T12:00" };
  // A: začátek s koncem -> změna konce -> konec zmizí (null) -> zase datum; cisterny 0 -> 2 -> 0; konec; znovu; konec
  await rec(["bvk:A"], 0, [A]);
  await rec(["bvk:A"], 60, [{ ...A, endEst: "2026-12-10T15:30" }]);
  await rec(["bvk:A"], 120, [{ ...A, endEst: null }]);
  await rec(["bvk:A"], 180, [{ ...A, endEst: "2026-12-11T09:00", relief: cis(2) }]);
  await rec(["bvk:A"], 240, [{ ...A, endEst: "2026-12-11T09:00", relief: cis(0) }]);
  await rec(["bvk:A"], 300, []);
  await rec(["bvk:A"], 400, [{ ...A, endEst: "2026-12-11T09:00" }]); // znovu (po > 30 min)
  await rec(["bvk:A"], 500, []); // konec podruhé
  // B: plánovaná -> spuštěna -> konec
  const B = { ...base, uid: "pre:B", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: "Beta, Brno", start: "2026-12-10T10:00", endEst: "2026-12-10T14:00" };
  await rec(["pre:B"], 0, [B]);
  await rec(["pre:B"], 300, [{ ...B, status: "probiha" }]);
  await rec(["pre:B"], 700, []);
  // C: plánovaná, zmizí před začátkem -> zrušeno
  const C = { ...B, uid: "pre:C", place: "Gama, Brno", start: "2099-01-01T10:00", endEst: null };
  await rec(["pre:C"], 0, [C]);
  await rec(["pre:C"], 60, []);
  // D: plánovaná odstávka, která začne jako porucha (kind se změní, typ logu žádný)
  const D = { ...base, uid: "bvk:D", place: "Delta, Brno", kind: "planovana", status: "planovana", start: "2026-12-10T09:00", endEst: null };
  await rec(["bvk:D"], 0, [D]);
  await rec(["bvk:D"], 120, [{ ...D, kind: "porucha", status: "probiha" }]);
  // E: blip – zmizí a do 30 min je zpět (záznam o konci se smaže)
  const E = { ...base, uid: "bvk:E", place: "Epsilon, Brno", start: "2026-12-10T06:00", endEst: "2026-12-10T20:00" };
  await rec(["bvk:E"], 0, [E]);
  await rec(["bvk:E"], 60, []);
  await rec(["bvk:E"], 80, [E]);
  // F: nové uid (volnější párování: změnil se konec i místo, shoduje se poskytovatel, druh, začátek, obec)
  const F = { ...base, uid: "bvk:F1", place: "Zeta, Brno", start: "2026-12-10T05:00", endEst: "2026-12-10T18:00" };
  await rec(["bvk:F1", "bvk:F2"], 0, [F]);
  await rec(["bvk:F1", "bvk:F2"], 60, [{ ...F, uid: "bvk:F2", place: "Zeta 2, Brno", endEst: "2026-12-10T19:00" }]);
  // G: kopie sloučená do hlavního záznamu
  const G = { ...base, uid: "bvk:G", place: "Eta, Brno", start: "2026-12-10T04:00", endEst: null };
  await rec(["bvk:G"], 0, [G]);
  await rec(["bvk:G"], 60, [], { keepUids: ["bvk:G"], mergedInto: { "bvk:G": "bvk:A" } });
  // H: cisterny jen přibudou (null konec, start null)
  const H = { ...base, uid: "bvk:H", place: "Theta, Brno", start: null, endEst: null };
  await rec(["bvk:H"], 0, [H]);
  await rec(["bvk:H"], 60, [{ ...H, relief: cis(1) }]);
  const ids = Object.fromEntries((await db.prepare("SELECT id, uid FROM vypadky").all()).results.map((r) => [r.uid, r.id]));
  db.batch = async (list) => Promise.all(list.map((st) => st.all())); // od teď jen čtení: D1 batch vrací výsledky dotazů
  const env = { DB: db, ASSETS: { fetch: async () => new Response("<html></html>") } };
  const get = (path) => worker.fetch(new Request("https://vypadlo.cz" + path), env, ctx);
  return { db, ids, env, get };
}

const strip = (html) => html.replace(/<[^>]+>/g, "\n");
const timeline = (html) => [...html.matchAll(/<li><time[^>]*>[^<]*<\/time> ([^<]*)<\/li>/g)].map((m) => m[1]).reverse(); // článek řadí od nejnovějšího

test("vypadky_log: zapisovač zapisuje jen známé typy a tvary dat", async (t) => {
  const s = await scenario();
  if (!s) return t.skip("node:sqlite není k dispozici");
  const rows = (await s.db.prepare("SELECT typ, data FROM vypadky_log").all()).results;
  const typy = new Set(rows.map((r) => r.typ));
  for (const typ of ["zacatek", "znovu", "spusteno", "zmena-konce", "cisterny", "konec", "zruseno", "sloucena", "nove-uid"]) assert.ok(typy.has(typ), `scénář nevytvořil typ ${typ}`);
  const isDate = (v) => v === null || (typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v));
  const shape = {
    zacatek: (d) => typeof d.kind === "string" && typeof d.status === "string" && isDate(d.start ?? null) && isDate(d.endEst ?? null),
    "nove-uid": (d) => typeof d.from === "string" && typeof d.to === "string",
    znovu: (d) => Object.keys(d).length === 0,
    spusteno: (d) => isDate(d.start ?? null),
    "zmena-konce": (d) => isDate(d.from) && isDate(d.to),
    cisterny: (d) => Number.isInteger(d.count) && Number.isInteger(d.from), // from = počet, ne datum
    sloucena: (d) => typeof d.into === "string",
    konec: (d) => isDate(d.endEst ?? null),
    zruseno: (d) => isDate(d.endEst ?? null),
  };
  for (const r of rows) {
    assert.ok(shape[r.typ], `neznámý typ logu ${r.typ} – doplň ho do kontraktu, logText i testu`);
    assert.ok(shape[r.typ](JSON.parse(r.data)), `${r.typ}: neočekávaný tvar ${r.data}`);
  }
});

test("vypadky_log: články (cs i en) se z dat zapisovače vykreslí s očekávanými texty", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-31T09:00:00Z") }); // rok se u letošních dat nevypisuje – pevné hodiny
  const s = await scenario();
  if (!s) return t.skip("node:sqlite není k dispozici");
  const page = async (uid, lang) => {
    const row = await s.db.prepare("SELECT * FROM vypadky WHERE id = ?").bind(s.ids[uid]).first();
    const res = await s.get(articleUrl(row, lang));
    assert.equal(res.status, 200, `${lang} ${uid}`);
    const html = await res.text();
    assert.doesNotMatch(strip(html), BAD, `${lang} ${uid}: v textu je null/undefined/NaN`);
    return timeline(html);
  };
  // A (cs)
  const a = await page("bvk:A", "cs");
  // záznamy se stejným časem (změna konce + cisterny v jednom běhu) nemají pevné pořadí -> porovnání bez pořadí
  const srt = (x) => [...x].sort();
  assert.deepEqual(srt(a), srt([
    "Výpadek se objevil v přehledu, předpokládaný konec 10. 12. 12:00.",
    "Nový odhad konce: 10. 12. 15:30 (dříve 10. 12. 12:00).",
    "Nový odhad konce: neuvedeno (dříve 10. 12. 15:30).",
    "Cisteren s pitnou vodou v okolí: 2.",
    "Nový odhad konce: 11. 12. 09:00 (dříve neuvedeno).",
    "Cisteren s pitnou vodou v okolí: 0.",
    "Zmizelo z přehledu – dodávka by měla být obnovena.",
    "Výpadek se znovu objevil v přehledu.",
    "Zmizelo z přehledu – dodávka by měla být obnovena.",
  ]));
  // A (en)
  const ae = await page("bvk:A", "en");
  assert.deepEqual(srt(ae), srt([
    "The outage appeared in the source data, estimated end 10 Dec 12:00.",
    "New estimated end: 10 Dec 15:30 (previously 10 Dec 12:00).",
    "New estimated end: not given (previously 10 Dec 15:30).",
    "Water tankers nearby: 2.",
    "New estimated end: 11 Dec 09:00 (previously not given).",
    "Water tankers nearby: 0.",
    "It disappeared from the source data – supply should be restored.",
    "The outage reappeared in the source data.",
    "It disappeared from the source data – supply should be restored.",
  ]));
  // B: plánovaná -> spuštěna -> konec
  assert.deepEqual(await page("pre:B", "cs"), ["Odstávka byla ohlášena na 10. 12. 10:00 – 10. 12. 14:00.", "Plánovaná odstávka začala.", "Zmizelo z přehledu – dodávka by měla být obnovena."]);
  assert.deepEqual(await page("pre:B", "en"), ["The shutdown was announced for 10 Dec 10:00 – 10 Dec 14:00.", "The planned shutdown started.", "It disappeared from the source data – supply should be restored."]);
  // C: zrušeno
  assert.deepEqual(await page("pre:C", "cs"), ["Odstávka byla ohlášena na 1. 1. 2099 10:00.", "Odstávka zmizela z přehledu před začátkem – nejspíš zrušena."]);
  assert.deepEqual(await page("pre:C", "en"), ["The shutdown was announced for 1 Jan 2099 10:00.", "The shutdown disappeared before it started – most likely cancelled."]);
  // D: odstávka -> porucha: „spuštěno“ podle aktuálního druhu (už porucha)
  assert.deepEqual(await page("bvk:D", "cs"), ["Odstávka byla ohlášena na 10. 12. 09:00.", "Přerušení dodávky začalo."]);
  assert.deepEqual(await page("bvk:D", "en"), ["The shutdown was announced for 10 Dec 09:00.", "The supply interruption started."]);
  // E: blip – bez „skončilo / znovu“
  assert.deepEqual(await page("bvk:E", "cs"), ["Výpadek se objevil v přehledu, předpokládaný konec 10. 12. 20:00."]);
  // F: nové uid + změna konce
  const f = await page("bvk:F2", "cs");
  assert.ok(f.includes("Provozovatel upravil popis výpadku (stejný začátek a obec)."), f.join("|"));
  assert.deepEqual(srt(await page("bvk:F2", "en")), srt(["The outage appeared in the source data, estimated end 10 Dec 18:00.", "The operator edited the outage description (same start and town).", "New estimated end: 10 Dec 19:00 (previously 10 Dec 18:00)."]));
  // H: bez začátku a konce, cisterny přibyly
  assert.deepEqual(await page("bvk:H", "cs"), ["Výpadek se objevil v přehledu.", "Cisteren s pitnou vodou v okolí: 1."]);
  assert.deepEqual(await page("bvk:H", "en"), ["The outage appeared in the source data.", "Water tankers nearby: 1."]);
  // G: sloučená kopie přesměruje na hlavní záznam
  const g = await s.db.prepare("SELECT * FROM vypadky WHERE id = ?").bind(s.ids["bvk:G"]).first();
  for (const lang of ["cs", "en"]) {
    const res = await s.get(articleUrl(g, lang));
    assert.equal(res.status, 301);
    assert.ok(res.headers.get("location").includes(`/${s.ids["bvk:A"]}-`), res.headers.get("location"));
  }
});

test("vypadky_log: feed, přehled týdne, statistiky a stránky obcí z dat zapisovače nehavarují", async (t) => {
  const s = await scenario();
  if (!s) return t.skip("node:sqlite není k dispozici");
  for (const lang of ["cs", "en"]) {
    const rows = await feedRows(s.db);
    const xml = await atomFeed({ origin: "https://vypadlo.cz", rows, lang, title: "t", selfPath: "/feed.xml", htmlPath: "/" }).text();
    assert.doesNotMatch(xml, BAD, `feed ${lang}`);
    assert.ok(rows.length >= 5);
  }
  const week = new Date(T0);
  const { isoWeek } = await import("../src/digest.js");
  const w = isoWeek(week.toISOString().slice(0, 10));
  const cs = (y, n) => `${y}-t${String(n).padStart(2, "0")}`;
  const paths = ["/feed.xml", "/en/feed.xml", "/obec/brno/feed.xml", "/prehledy", "/en/summaries", `/prehled/${cs(w.year, w.week)}`, "/api/stats", "/statistiky", "/en/statistics", "/obce", "/obec/brno", "/en/town/brno", "/elektrina", "/api/health"];
  for (const p of paths) {
    const res = await s.get(p);
    assert.ok([200, 301].includes(res.status), `${p} -> ${res.status}`);
    const body = await res.text();
    if (!p.startsWith("/api/")) assert.doesNotMatch(strip(body).replace(/<[^>]*$/, ""), /undefined|NaN|Invalid Date|\[object/, p);
  }
});

test("logText: každé pole každého typu jako null / číslo / řetězec / chybějící nesmí shodit článek", async () => {
  const typy = { zacatek: ["kind", "status", "start", "endEst"], "nove-uid": ["from", "to"], znovu: [], spusteno: ["start"], "zmena-konce": ["from", "to"], cisterny: ["count", "from"], sloucena: ["into"], konec: ["endEst"], zruseno: ["endEst"], upresneni: ["text"], "neznamy-typ": ["x"] };
  const hodnoty = [null, 3, "2026-12-10T08:00", "blbost", undefined];
  const row = { id: 1, uid: "bvk:X", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", place: "Test, Brno", obec: "Brno", streets: "[]", first_seen: "2026-12-10T08:00:00.000Z", last_seen: "2026-12-10T08:00:00.000Z", updated_at: "2026-12-10T08:00:00.000Z", start: "2026-12-10T07:00", end_est: null, relief: null, description: null };
  for (const lang of ["cs", "en"])
    for (const [typ, pole] of Object.entries(typy))
      for (const f of pole.length ? pole : [null])
        for (const v of hodnoty) {
          const data = Object.fromEntries(pole.map((p) => [p, p === f ? v : "2026-12-10T08:00"]).filter(([, x]) => x !== undefined));
          for (const raw of [JSON.stringify(data), ...(v === undefined ? [null, "", "{neplatné"] : [])]) {
            const logs = [{ at: "2026-12-10T08:00:00.000Z", typ, data: raw }];
            const label = `${lang} ${typ}.${f}=${JSON.stringify(v)} data=${raw}`;
            let res;
            assert.doesNotThrow(() => (res = articlePage({ origin: "https://vypadlo.cz", row, logs, ctx: { stats: {}, related: [] }, lang })), label);
            const li = timeline(await res.text());
            assert.equal(li.length, 1, label);
            assert.doesNotMatch(li[0], /null|undefined|NaN|Invalid Date/, `${label}: ${li[0]}`);
          }
        }
});
