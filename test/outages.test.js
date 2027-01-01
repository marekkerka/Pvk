import { test } from "node:test";
import assert from "node:assert/strict";
import { recordOutages } from "../src/outages.js";
import { memoryD1 } from "./d1.js";

const strong = {}; // posílené kontroly – definice na konci souboru
const base = { provider: "veolia-vz", utility: "voda", kind: "planovana", status: "planovana", place: "Lípa, Zlín", obec: "Zlín", streets: [], addressesCount: 3, start: "2099-12-01T07:00", endEst: "2099-12-01T18:00" };

test("nové číslo hlášenky u stejné odstávky nezaloží nový výpadek", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const opts = { providers: ["veolia-vz"] };
  const r1 = await recordOutages(db, [{ ...base, uid: "veolia:h1" }], { ...opts, now: new Date("2026-11-30T00:00:00Z") });
  assert.equal(r1.nove.length, 1);
  const r2 = await recordOutages(db, [{ ...base, uid: "veolia:h2" }], { ...opts, now: new Date("2026-11-30T00:20:00Z") });
  assert.equal(r2.nove.length, 0);
  assert.equal(r2.ukoncene.length, 0);
  const rows = (await db.prepare("SELECT id, uid, status FROM vypadky").all()).results;
  assert.deepEqual(rows.map((r) => [r.uid, r.status]), [["veolia:h2", "planovana"]]);
  // jiná odstávka (jiný začátek) se pořád založí a zmizelá se zruší
  const r3 = await recordOutages(db, [{ ...base, uid: "veolia:h3", start: "2099-12-02T07:00" }], { ...opts, now: new Date("2026-11-30T00:40:00Z") });
  assert.equal(r3.nove.length, 1);
  assert.equal(r3.ukoncene.length, 1);
  await strong.nullDb(t);
  await strong.refresh(t);
  await strong.dupUid(t);
  await strong.rekey(t);
});

test("stránky obcí a služeb se vykreslí z evidence výpadků", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const { loadTowns, townRows, utilityRows, townPage, utilityPage, townsPage } = await import("../src/towns.js");
  const now = new Date("2026-11-30T10:00:00Z");
  await recordOutages(
    db,
    [
      { ...base, uid: "pre:1", provider: "pre", utility: "elektrina", obec: "Praha", place: "Chorvatská · Praha 10 - Vinohrady", start: "2099-12-01T08:00", endEst: "2099-12-01T16:00" },
      { ...base, uid: "bvk:1", provider: "bvk", obec: "Brno", place: "Pohankova · Brno", kind: "porucha", status: "probiha", start: "2026-11-30T08:00" },
    ],
    { providers: ["pre", "bvk"], now },
  );
  const towns = await loadTowns(db);
  assert.deepEqual(towns.map((x) => [x.slug, x.active]), [["brno", 1], ["praha", 1]]);
  const brno = towns[0];
  for (const lang of ["cs", "en"]) {
    const res = townPage({ origin: "https://vypadlo.cz", lang, town: brno, rows: await townRows(db, "Brno"), towns });
    const html = await res.text();
    assert.match(html, lang === "cs" ? /Brno: právě teď 1 výpadek/ : /Brno: 1 outage right now/);
    assert.match(html, /Pohankova/);
    // nový vzhled (ADR 0038): štítek stavu, věta po službách, v seznamu titulek bez obce a data
    assert.match(html, /class="status-pill bad"/);
    assert.match(html, lang === "cs" ? /Teď je hlášený výpadek: voda \(1\)/ : /Outages reported now: water \(1\)/);
    assert.doesNotMatch(html, /row-title"><a [^>]*>[^<]*· Brno/);
    const up = await utilityPage({ origin: "https://vypadlo.cz", lang, utility: "elektrina", rows: await utilityRows(db, "elektrina", now) }).text();
    assert.match(up, /Chorvatská/);
    assert.match(await townsPage({ origin: "https://vypadlo.cz", lang, towns }).text(), /href="\/(en\/town|obec)\/praha"/);
  }
});

test("statistiky ze všech zdrojů", async (t) => {
  const { computeOutageStats } = await import("../src/history.js");
  const { statsPage } = await import("../src/stats-page.js");
  const rows = [
    { provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", start: "2026-12-01T08:00", first_seen: "2026-11-30T00:00:00Z" },
    { provider: "bvk", utility: "voda", kind: "porucha", status: "ukoncena", obec: "Brno", start: "2026-11-30T08:00", first_seen: "2026-11-30T07:00:00Z", ended_at: "2026-11-30T11:00:00Z" },
    { provider: "vas", utility: "voda", kind: "planovana", status: "zrusena", obec: "Znojmo", start: "2026-12-01T08:00", first_seen: "2026-11-30T00:00:00Z" },
  ];
  const s = computeOutageStats(rows, { since: new Date("2026-11-01T00:00:00Z") });
  assert.equal(s.celkem, 2);
  assert.deepEqual(s.sluzby.voda, { celkem: 1, poruchy: 1, planovane: 0, ted: 0 });
  assert.equal(s.hodiny[8], 1);
  assert.equal(s.medianTrvaniPoruchHodin, 4);
  assert.deepEqual(s.obce.map((o) => o.nazev), ["Brno", "Praha"]);
  // zdroj s jen datem („T00:00“): hodina a trvání od prvního výskytu, ne od půlnoci (SmVaK, kontrola 29. 12.)
  const d = computeOutageStats([{ provider: "smvak", utility: "voda", kind: "porucha", status: "ukoncena", obec: "Ostrava", start: "2026-12-10T00:00", first_seen: "2026-12-10T09:20:00Z", ended_at: "2026-12-10T12:20:00Z" }], { since: new Date("2026-11-01T00:00:00Z") });
  assert.equal(d.hodiny[0], 0);
  assert.equal(d.hodiny[10], 1);
  assert.equal(d.medianTrvaniPoruchHodin, 3);
  const empty = { souhrn: { havarie: 0, havarieSOmezenim: 0, havarieSCisternou: 0, neplanovaneVyluky: 0, planovaneVyluky: 0, medianTrvaniHodin: null }, dni: 30, mestskeCasti: [], castiObce: [], ulice: [], uliceVyluk: [], hodiny: Array.from({ length: 24 }, (_, h) => ({ hodina: h, havarie: 0, vyluky: 0 })), dny: Array.from({ length: 7 }, () => ({ nazev: "x", havarie: 0, vyluky: 0 })), poDnech: [], mapa: [], poznamky: [], vsechnySluzby: s };
  for (const lang of ["cs", "en"]) {
    const html = await statsPage({ origin: "https://vypadlo.cz", stats: empty, lang }).text();
    assert.match(html, lang === "cs" ? /Voda, proud a teplo v celém Česku/ : /Water, power and heating across Czechia/);
    assert.match(html, /BVK/);
  }
  await strong.ostats(t);
  await strong.statspage(t);
});

test("widget pro web obce", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-31T09:00:00Z") }); // rok se u letošních dat nevypisuje – pevné hodiny
  const { townWidget } = await import("../src/towns.js");
  const res = townWidget({ origin: "https://vypadlo.cz", town: { obec: "Brno", slug: "brno" }, rows: [{ id: 5, utility: "voda", kind: "porucha", status: "probiha", place: "Pohankova · Brno", obec: "Brno", start: "2026-11-30T08:00", end_est: "2026-11-30T15:00", first_seen: "2026-11-30T07:00:00Z" }] });
  assert.equal(res.headers.get("X-Embeddable"), "1");
  const html = await res.text();
  assert.match(html, /Pohankova/);
  assert.match(html, /https:\/\/vypadlo\.cz\/obec\/brno/);
  await strong.widget(t);
});

test("návody proud a teplo", async (t) => {
  const { utilityGuidePage } = await import("../src/guides.js");
  for (const u of ["elektrina", "teplo"]) for (const lang of ["cs", "en"]) {
    const html = await utilityGuidePage({ origin: "https://vypadlo.cz", utility: u, lang, rows: [{ status: "probiha" }, { status: "planovana" }] }).text();
    assert.match(html, /<h1>/);
    assert.match(html, lang === "cs" ? /1 probíhající výpadek/ : /1 ongoing outage/);
  }
  await strong.guides(t);
});

test("stránka zdrojů", async (t) => {
  const { sourcesPage } = await import("../src/sources-page.js");
  const data = { generatedAt: new Date().toISOString(), sources: { havarie: { ok: true, fetchedAt: new Date().toISOString() } }, events: [], havarie: [{}], planovane: [], extra: { meta: { pre: { ok: true, count: 69, fetchedAt: new Date().toISOString() } } } };
  for (const lang of ["cs", "en"]) {
    const html = await sourcesPage({ origin: "https://vypadlo.cz", data, lang }).text();
    assert.match(html, /PREdistribuce/);
    assert.match(html, />69</);
    // každý zdroj má vyplněnou službu – u Pražské plynárenské byl sloupec „Služba“ prázdný (kontrola 29. 12.)
    assert.match(html, lang === "cs" ? /plynárenská Distribuce[^<]*<\/a><\/td><td data-label="Služba">Plyn</ : /Distribuce \(gas, Prague\)<\/a><\/td><td data-label="Service">Gas</);
    assert.doesNotMatch(html, /data-label="(?:Služba|Service)"><\/td>/);
  }
  await strong.sources(t);
});

test("Atom feed", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-31T09:00:00Z") }); // rok se u letošních dat nevypisuje – pevné hodiny
  const { atomFeed } = await import("../src/feed.js");
  const rows = [{ id: 7, uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: "Chorvatská · Praha 10 - Vinohrady", obec: "Praha", streets: '["Chorvatská"]', addresses_count: 3, start: "2099-12-01T08:00", end_est: "2099-12-01T16:00", first_seen: "2026-11-30T00:00:00Z", updated_at: "2026-11-30T00:00:00Z" }];
  const xml = await atomFeed({ origin: "https://vypadlo.cz", rows, title: "t", selfPath: "/feed.xml", htmlPath: "/" }).text();
  assert.match(xml, /<feed xmlns="http:\/\/www.w3.org\/2005\/Atom"/);
  assert.match(xml, /https:\/\/vypadlo.cz\/vypadek\/7-/);
  assert.match(xml, /Plánovaná odstávka elektřiny/);
  await strong.feed(t);
});

test("PVK výpadek mimo mapu Veolie, ale s havárií v přehledu PVK, se neukončí", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = { uid: "veolia:h9", provider: "pvk", utility: "voda", kind: "porucha", status: "probiha", place: "Odlehlá · Praha", obec: "Praha", streets: ["Odlehlá"], addressesCount: 69, start: "2026-11-30T08:00", endEst: null };
  await recordOutages(db, [o], { providers: ["pvk"], now: new Date("2026-11-30T09:00:00Z") });
  const r = await recordOutages(db, [], { providers: ["pvk"], now: new Date("2026-11-30T09:10:00Z"), keepStreets: ["Odlehlá"] });
  assert.equal(r.ukoncene.length, 0);
  const r2 = await recordOutages(db, [], { providers: ["pvk"], now: new Date("2026-11-30T09:20:00Z"), keepStreets: [] });
  assert.equal(r2.ukoncene.length, 1);
  await strong.closing(t);
  await strong.keep(t);
});

test("PVK: nová hlášenka na téže ulici ukončí starý záznam, i když havárie trvá (30. 12., Moldavská)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = (uid, over) => ({ uid, provider: "pvk", utility: "voda", kind: "porucha", status: "probiha", place: "Arménská, Moldavská · Praha", obec: "Praha", streets: ["Arménská", "Moldavská"], addressesCount: 9, start: "2026-12-29T10:39", endEst: "2026-12-29T18:00", ...over });
  const opts = { providers: ["pvk"], keepStreets: ["Moldavská"] };
  await recordOutages(db, [o("veolia:h1")], { ...opts, now: new Date("2026-12-29T10:00:00Z") });
  // plánovaná odstávka ani jiná ulice havárii nenahrazují
  const other = [o("veolia:h3", { streets: ["Jiná"], place: "Jiná · Praha", start: "2026-12-29T16:00" }), o("veolia:h4", { kind: "planovana", start: "2026-12-29T16:30" })];
  assert.deepEqual((await recordOutages(db, other, { ...opts, now: new Date("2026-12-29T16:10:00Z") })).ukoncene, []);
  const r = await recordOutages(db, [...other, o("veolia:h2", { start: "2026-12-29T16:59", endEst: "2026-12-30T15:00" })], { ...opts, now: new Date("2026-12-29T16:20:00Z") });
  assert.deepEqual(r.ukoncene.map((x) => x.uid), ["veolia:h1"]);
});

test("otisk dat nezávisí na ID událostí mapy Veolie (mění se při přegenerování)", async () => {
  const { notifyFingerprint } = await import("../src/index.js");
  const ev = (id) => ({ id, zdroj: "SCVK", kind: "probiha", start: "2026-11-30T08:00", end: null, addresses: [{ adresa: "Hlavní 1, Děčín", lat: 50.7, lon: 14.2 }], polygons: [] });
  assert.equal(notifyFingerprint({ events: [ev("51401151")] }), notifyFingerprint({ events: [ev("51401166")] }));
  assert.notEqual(notifyFingerprint({ events: [ev("1")] }), notifyFingerprint({ events: [{ ...ev("1"), end: "2026-11-30T12:00" }] }));
});

test("stránky krajů: kraj podle obce nebo polohy, přehled a stránka kraje", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-31T09:00:00Z") }); // rok se u letošních dat nevypisuje – pevné hodiny
  const { krajOf } = await import("../src/kraje.js");
  const { regionPage, regionsPage } = await import("../src/towns.js");
  const { KRAJ_BY_SLUG } = await import("../src/kraje.js");
  assert.equal(krajOf({ obec: "Jeseník" }).slug, "olomoucky-kraj");
  assert.equal(krajOf({ obec: "Vratimov", lat: 49.77, lon: 18.31 }).slug, "moravskoslezsky-kraj");
  assert.equal(krajOf({ lat: 50.08, lon: 14.42 }).slug, "praha");
  assert.equal(krajOf({ obec: "Neznámá" }), null);
  const rows = [
    { id: 1, uid: "a", provider: "cezd", utility: "elektrina", kind: "planovana", status: "planovana", place: "Lipovská · Jeseník", obec: "Jeseník", start: "2026-12-01T08:00", end_est: "2026-12-01T12:00", first_seen: "2026-11-30T10:00:00Z", addresses_count: 3, streets: "[]", kraj: "olomoucky-kraj" },
    { id: 2, uid: "b", provider: "smvak", utility: "voda", kind: "porucha", status: "probiha", place: "Ostrava", obec: "Ostrava", start: "2026-11-30T08:00", first_seen: "2026-11-30T08:00:00Z", addresses_count: 0, streets: "[]", kraj: "moravskoslezsky-kraj" },
  ];
  const html = await regionPage({ origin: "https://vypadlo.cz", kraj: KRAJ_BY_SLUG.get("olomoucky-kraj"), rows }).text();
  assert.match(html, /<title>Aktuální výpadky vody, proudu a tepla v Olomouckém kraji \| vypadlo\.cz<\/title>/);
  assert.match(html, /\/obec\/jesenik/);
  assert.doesNotMatch(html, /\/obec\/ostrava/);
  const hub = await regionsPage({ origin: "https://vypadlo.cz", rows }).text();
  assert.match(hub, /\/kraj\/moravskoslezsky-kraj/);
  assert.match(hub, /teď 1 · plánováno 0/);
  await strong.regions(t);
  await strong.krajof(t);
});

test("týdenní přehled: ISO týdny, souhrn a text ze šablony", async () => {
  const { isoWeek, weekRange, summarize, digestLead, digestPage, parseDigestSlug } = await import("../src/digest.js");
  assert.deepEqual(isoWeek("2026-11-30"), { year: 2026, week: 49 });
  assert.deepEqual(isoWeek("2027-01-03"), { year: 2026, week: 53 });
  assert.deepEqual(weekRange(2026, 49), { from: "2026-11-30", to: "2026-12-06" });
  assert.deepEqual(parseDigestSlug("2026-t49"), { year: 2026, week: 49 });
  const rows = [
    { id: 1, utility: "voda", kind: "porucha", status: "ukoncena", obec: "Ostrava", place: "Hlavní · Ostrava", start: "2026-11-24T08:00", ended_at: "2026-11-24T13:00:00Z", first_seen: "2026-11-24T07:00:00Z", lat: 49.82, lon: 18.26, addresses_count: 0, streets: "[]" },
    { id: 2, utility: "elektrina", kind: "planovana", status: "ukoncena", obec: "Ostrava", place: "Dlouhá · Ostrava", start: "2026-11-25T07:30", end_est: "2026-11-25T14:00", first_seen: "2026-11-20T10:00:00Z", lat: 49.83, lon: 18.27, addresses_count: 12, streets: "[]" },
    { id: 3, utility: "teplo", kind: "porucha", status: "probiha", obec: "Plzeň", place: "Plzeň", start: "2026-11-26T10:00", first_seen: "2026-11-26T09:00:00Z", addresses_count: 0, streets: "[]" },
  ];
  const s = summarize(rows);
  assert.equal(s.total, 3);
  assert.equal(s.unplanned, 2);
  assert.deepEqual(s.towns[0], ["Ostrava", 2]);
  assert.deepEqual(s.kraje.map((k) => k[0]), ["moravskoslezsky-kraj", "plzensky-kraj"]);
  assert.equal(Math.round(s.longest[0].h), 6); // 8:00 místního času -> 14:00 místního (13:00 UTC)
  const lead = digestLead("cs", s, summarize(rows.slice(0, 2)), weekRange(2026, 48));
  assert.match(lead, /evidovali 3 výpadky \(\+50 % proti minulému týdnu\): voda 1, elektřina 1, teplo 1\./);
  assert.match(lead, /Nejvíc jich bylo v obcích Ostrava \(2\), Plzeň \(1\), z krajů nejvíc v Moravskoslezském kraji\./);
  const html = await digestPage({ origin: "https://vypadlo.cz", year: 2026, week: 48, rows, prevRows: [], now: new Date("2026-12-01T10:00:00Z") }).text();
  assert.match(html, /<h1>Výpadky vody, proudu a tepla: 23\.&nbsp;11\.&nbsp;2026 – 29\.&nbsp;11\.&nbsp;2026<\/h1>/); // datum se v nadpisu nezalomí
  assert.match(html, /href="\/kraj\/moravskoslezsky-kraj"/);
  assert.doesNotMatch(html, /Týden ještě probíhá/);
  assert.match(html, /href="\/prehled\/2026-t47"/);
  // první přehled nemá na co odkázat zpět (404, kontrola webu 29. 12.)
  const first = await digestPage({ origin: "https://vypadlo.cz", year: 2026, week: 48, rows, prevRows: [], now: new Date("2026-12-01T10:00:00Z"), hasPrev: false }).text();
  assert.doesNotMatch(first, /předchozí týden/);
  assert.match(first, /další týden →<\/a> · <a href="\/prehledy">/);
});

test("redakční články: stránka, rozcestník, interní odkazy vedou na existující cesty", async (t) => {
  const { EDITORIAL, editorialPage, editorialsPage } = await import("../src/editorial.js");
  assert.ok(EDITORIAL.length >= 4);
  for (const a of EDITORIAL) {
    assert.match(a.slug, /^[a-z0-9-]+$/);
    assert.ok(a.title.length <= 110 && a.desc.length <= 300, a.slug);
    const html = await editorialPage({ origin: "https://vypadlo.cz", article: a }).text();
    assert.match(html, /"@type":"NewsArticle"/);
    for (const [, href] of a.body.matchAll(/href="([^"]+)"/g)) assert.match(href, /^\/(|praha\/praha-\d+\/|kraj\/[a-z-]+|obec\/[a-z0-9-]+|kraje|vypadky-proudu|vypadky-tepla|odstavky-vody|nejde-proud-co-delat|netece-voda-co-delat|netopi-teplo-co-delat)$/, href);
  }
  assert.match(await editorialsPage({ origin: "https://vypadlo.cz" }).text(), /Plánované odstávky elektřiny v prosinci 2026/);
  await strong.editorial(t);
});

test("Workers AI texty: kontrola čísel a češtiny, uložení úvodu k týdennímu přehledu", async () => {
  const { validateAiText, numbersIn } = await import("../src/ai-text.js");
  const facts = "V týdnu 23. 11. 2026 – 29. 11. 2026 jsme evidovali 16 výpadků: voda 15, teplo 1. Polovina skončila do 7,5 h. Ostrava 1 736 adres.";
  assert.deepEqual(numbersIn("7,5 h a 1 736 adres"), ["7.5", "1736"]);
  const ok = "Za týden od 23. 11. do 29. 11. 2026 evidujeme 16 výpadků, z toho 15 se týkalo vody a jeden tepla. Polovina skončila do 7,5 hodiny, v Ostravě šlo o 1 736 adres.";
  assert.equal(validateAiText(ok, facts), ok);
  assert.equal(validateAiText(ok.replace("16 výpadků", "18 výpadků"), facts), null); // vymyšlené číslo
  assert.equal(validateAiText(ok.replace("evidujeme", "evidujeme s开始"), facts), null); // jiné písmo uprostřed textu
  assert.equal(validateAiText("In the week we recorded 16 outages, mostly water related and one heating outage in total, which is quite a lot for this time of the year.", facts), null); // není česky

  const { refreshDigestAi, loadDigestAi, digestFacts } = await import("../src/digest.js");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  await db.prepare("INSERT INTO vypadky (uid, provider, utility, kind, status, place, obec, start, first_seen, last_seen, updated_at, addresses_count, streets) VALUES ('a', 'pvk', 'voda', 'porucha', 'probiha', 'Lomená · Praha', 'Praha', '2026-11-30T14:11', '2026-11-30T13:11:00Z', '2026-11-30T13:11:00Z', '2026-11-30T13:11:00Z', 10, '[]')").run();
  let calls = 0;
  const env = { DB: db, AI: { run: async (model, { messages }) => { calls++; const f = messages[1].content; return { response: `Tento týden evidujeme ${/evidovali (\d+)/.exec(f)[1]} výpadek vody, a to v Praze v ulici Lomená, kde se oprava týká vodovodu. Další čísla se budou průběžně doplňovat podle údajů vodáren.` }; } } };
  const during = await refreshDigestAi(env, new Date("2026-12-01T10:00:00Z"));
  assert.deepEqual(during.digestAi, []); // probíhající týden se nepíše – čísla by hned zastarala
  const { digestWeeks, comparableWeek } = await import("../src/digest.js");
  const wk = await digestWeeks(db, new Date("2026-12-15T10:00:00Z"));
  assert.deepEqual(wk.map((w) => [w.week, w.full]), [[51, true], [50, true], [49, true]]);
  await db.prepare("INSERT INTO vypadky (uid, provider, utility, kind, status, place, obec, start, first_seen, last_seen, updated_at, addresses_count, streets) VALUES ('old', 'vas', 'voda', 'porucha', 'probiha', 'Znojmo', 'Znojmo', '2023-09-13T07:00', '2026-11-30T13:12:00Z', '2026-11-30T13:12:00Z', '2026-11-30T13:12:00Z', 0, '[]')").run();
  const wk2 = await digestWeeks(db, new Date("2026-12-15T10:00:00Z"));
  assert.deepEqual(wk2.map((w) => [w.week, w.full]).slice(-2), [[49, true], [48, false]]); // ne až do roku 2023
  await db.prepare("DELETE FROM vypadky WHERE uid = 'old'").run();
  assert.equal(comparableWeek(wk, 1)?.week, 49);
  assert.equal(comparableWeek(wk, 2), null);
  const now = new Date("2026-12-08T10:00:00Z");
  const r = await refreshDigestAi(env, now);
  assert.ok(r.digestAi.some((x) => x.ok), JSON.stringify(r));
  const again = await refreshDigestAi(env, now);
  assert.ok(again.digestAi.every((x) => x.skipped), "beze změny dat se model znovu nevolá");
  assert.equal(calls, 1);
  const { weekRows } = await import("../src/digest.js");
  const rows = await weekRows(db, 2026, 49);
  const st = await loadDigestAi(db, 2026, 49, digestFacts("cs", 2026, 49, rows, null, false));
  assert.match(st.text, /Lomená/);
});

test("AI texty: placený model přes OpenRouter má přednost, při chybě nebo zamítnutí Gemma", async () => {
  const { aiRewriteWithModel, textModel, AI_MODEL } = await import("../src/ai-text.js");
  const facts = "V týdnu jsme evidovali 16 výpadků: voda 15, teplo 1.";
  const good = "V týdnu jsme evidovali 16 výpadků, z toho 15 se týkalo vody a jeden tepla. Všechny byly neplánované a týkaly se hlavně Moravskoslezského kraje a Prahy.";
  const gemma = { run: async () => ({ response: good.replace("Všechny", "Ty") }) };
  assert.equal(textModel({ AI: gemma }), AI_MODEL);
  const orig = globalThis.fetch;
  const sent = [];
  try {
    globalThis.fetch = async (u, init) => (sent.push(JSON.parse(init.body)), new Response(JSON.stringify({ choices: [{ message: { content: good } }] })));
    const env = { AI: gemma, OPENROUTER_API_KEY: "k", TEXT_MODEL: "vendor/model-x" };
    assert.deepEqual(await aiRewriteWithModel(env, facts, "Napiš."), { text: good, model: "vendor/model-x" });
    assert.equal(sent[0].model, "vendor/model-x");
    globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: good.replace("16", "18") } }] })); // vymyšlené číslo
    assert.equal((await aiRewriteWithModel(env, facts, "Napiš.")).model, AI_MODEL);
    globalThis.fetch = async () => new Response("{}", { status: 402 });
    assert.equal((await aiRewriteWithModel(env, facts, "Napiš.")).model, AI_MODEL);
  } finally {
    globalThis.fetch = orig;
  }
});

test("AI čtení popisů: ověření proti textu, uložení výsledku a doplnění ulic (ADR 0019)", async () => {
  const { validateExtraction, aiCandidates, refreshAiExtract, applyAiExtract, extractInput, inputHash } = await import("../src/ai-extract.js");
  const text = "Obec: Kojetín. Popis: dne 3.12..2026 bude přerušena dodávka vody ve Sladovní ulici v Kojetíně, č.p. 12 a 14.";
  const v = validateExtraction({ typ: "planovana", ulice: ["Sladovní", "Masarykova", "Kojetín"], cisla: ["12", "99"], nahradni: null }, text, "Kojetín");
  assert.deepEqual(v, { typ: "planovana", ulice: ["Sladovní"], cisla: ["12"], nahradni: null }); // vymyšlená ulice/číslo a název obce pryč
  assert.equal(validateExtraction("nesmysl", text), null);
  // obchody, budovy a varianty jedné ulice pryč (kontrola 4. 12.)
  const t2 = "Božkova, 17. listopadu, Za Splavem, Nemocnice, TESCO, Lídl, Albert, autoservis, myčka, Bartoníčkova, náměstí Míru";
  assert.deepEqual(validateExtraction({ typ: "planovana", ulice: ["Božkova", "17. listopadu", "Za Splavem", "Nemocnice", "TESCO", "Lídl", "Albert", "autoservis", "myčka", "Bartoníčkova", "Bartoníčková", "náměstí Míru"] }, t2).ulice, ["Božkova", "17. listopadu", "Za Splavem", "Bartoníčkova", "náměstí Míru"]);

  const outages = [
    { uid: "vas:1", src: "vas", obec: "Znojmo", place: "Znojmo – město", description: "celá ul. Vinohrady, bytové domy na ul. Loucká", streets: [], addresses: [] },
    { uid: "vas:2", src: "vas", obec: "Znojmo", description: "Gagarinova", streets: ["Gagarinova"], addresses: [] }, // už má ulice
    { uid: "pre:1", src: "pre", obec: "Praha", description: "dlouhý popis bez ulic", streets: [], addresses: [] }, // zdroj mimo seznam
  ];
  assert.deepEqual(aiCandidates(outages).map((o) => o.uid), ["vas:1"]);
  assert.match(extractInput({ ...outages[0], kind: "planovana", start: "2026-12-02T08:00", endEst: "2026-12-02T15:00" }), /^Oznámení vodárny o plánovaném přerušení dodávky vody\. Obec: Znojmo\. Termín: 2\.12\.2026 8:00 – 2\.12\.2026 15:00\. Místo: Znojmo – město\. Popis: celá ul\. Vinohrady/);

  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  let calls = 0;
  const env = { DB: db, AI: { run: async () => { calls++; return { response: JSON.stringify({ typ: "planovana", obce: ["Znojmo"], ulice: ["Vinohrady", "Loucká", "Vymyšlená"], cisla: [], od: null, do: null, nahradni: null }) }; } } };
  const r = await refreshAiExtract(env, outages);
  assert.deepEqual([r.new, r.withStreets], [1, 1]);
  await refreshAiExtract(env, outages);
  assert.equal(calls, 1, "stejný text se modelu posílá jen jednou");
  const fresh = outages.map((o) => ({ ...o, streets: [...o.streets] }));
  assert.equal(await applyAiExtract(db, fresh), 1);
  assert.deepEqual(fresh[0].streets, ["Vinohrady", "Loucká"]);
  assert.deepEqual(fresh[0].aiStreets, ["Vinohrady", "Loucká"]);
  assert.deepEqual(fresh[1].streets, ["Gagarinova"]);
  // ulice od modelu i v textu místa (12. 12.: „Pardubice“ bez Dašické); vstup modelu se nemění ani u znovu použitých dat
  assert.equal(fresh[0].place, "Vinohrady, Loucká · Znojmo – město");
  const hash0 = inputHash(outages[0]);
  const reused = JSON.parse(JSON.stringify(fresh[0]));
  assert.equal(inputHash(reused), hash0);
  await applyAiExtract(db, [reused]);
  assert.equal(reused.place, "Vinohrady, Loucká · Znojmo – město");

  // ADR 0030: model čte i popis, ve kterém pravidla našla jen část ulic – výsledek se sjednotí (Opava, kontrola 4. 12.)
  const opava = { uid: "smvak:126691", src: "smvak", kind: "porucha", obec: "Opava", place: "Tolstého · Opava – Předměstí", description: "Opava, Tolstého 1611/24 - porucha na vodovodu – Dostojevského 1646/7 a část ul. Tolstého – Umožněno předzásobení", streets: ["Tolstého"], addresses: [] };
  assert.deepEqual(aiCandidates([opava]).map((o) => o.uid), ["smvak:126691"], "pravidla něco našla, popis je ale volný text");
  const env2 = { DB: db, AI: { run: async () => ({ response: JSON.stringify({ typ: "mozne_omezeni", obce: ["Opava"], ulice: ["Dostojevského", "Tolstého", "Puškinova"], cisla: ["1646"], od: null, do: null, nahradni: false }) }) } };
  await refreshAiExtract(env2, [opava]);
  const o2 = { ...opava, streets: [...opava.streets] };
  assert.equal(await applyAiExtract(db, [o2]), 1);
  assert.deepEqual(o2.streets, ["Tolstého", "Dostojevského"], "sjednocení, vymyšlená Puškinova pryč");
  assert.deepEqual(o2.aiStreets, ["Dostojevského"]);
  assert.equal(o2.maybe, undefined, "typ od modelu nepřebije výpadek, který poznala pravidla");
  await applyAiExtract(db, [o2]);
  assert.deepEqual(o2.streets, ["Tolstého", "Dostojevského"], "opakované použití (znovu použitá data) nic nezdvojí");
  // výsledek uložený před zpřísněním kontroly: obchody se při použití zahodí
  await db.prepare("INSERT INTO ai_extract (hash, src, data, model, at) VALUES (?, ?, ?, ?, ?)").bind(inputHash({ ...opava, uid: "smvak:x", description: opava.description + " TESCO" }), "smvak", JSON.stringify({ typ: "porucha", ulice: ["TESCO", "Lídl", "Dostojevského", "Kollárova"], cisla: [], nahradni: null }), "m", "2026-12-04").run();
  const o3 = { ...opava, uid: "smvak:x", description: opava.description + " TESCO", streets: ["Tolstého"] };
  await applyAiExtract(db, [o3]);
  assert.deepEqual(o3.streets, ["Tolstého", "Dostojevského", "Kollárova"]);
  // ulice doplněná později změní otisk dat pro upozornění
  const { notifyFingerprint } = await import("../src/index.js");
  const fp = (st) => notifyFingerprint({ events: [], havarie: [], extra: { outages: [{ ...opava, streets: st }] } });
  assert.notEqual(fp(["Tolstého"]), fp(["Tolstého", "Dostojevského"]));
});

test("PVK: předpokládaný konec z upřesnění, když ho mapa nemá", async () => {
  const { endFromNote } = await import("../src/outages.js");
  assert.equal(endFromNote("předpoklad do 15:00", "2026-12-01T09:00"), "2026-12-01T15:00");
  assert.equal(endFromNote("předpoklad do 6:00", "2026-11-30T23:12"), "2026-12-01T06:00"); // přes půlnoc
  assert.equal(endFromNote("Do 2. 12. 2026, 15:00", "2026-11-30T23:12"), "2026-12-02T15:00");
  assert.equal(endFromNote("opraveno - probíhá napouštění", "2026-12-01T09:00"), null);
  assert.equal(endFromNote("předpoklad do 15:00", null), null);
});

test("událost Veolie bez adres: obec podle polohy místo „Místo neuvedeno“", async () => {
  const { nameUnaddressedEvents } = await import("../src/data.js");
  const { fromVeoliaEvents } = await import("../src/outages.js");
  const { eventPlace } = await import("../src/seo.js");
  const evs = [
    { id: "1", zdroj: "VZ", kind: "probiha", centroid: [49.06734, 17.97349], addresses: [] },
    { id: "2", zdroj: "VZ", kind: "probiha", centroid: [49.2, 17.7], addresses: [{ adresa: "Vodní 105, Zlín" }] },
  ];
  let calls = 0;
  await nameUnaddressedEvents(evs, { lookup: async () => (calls++, { nazev: "Slavičín" }) });
  assert.equal(calls, 1);
  assert.equal(evs[0].place, "Slavičín");
  assert.equal(evs[1].place, undefined);
  assert.equal(eventPlace(evs[0]), "Slavičín");
  const [o] = fromVeoliaEvents([evs[0]]);
  assert.deepEqual([o.place, o.obec], ["Slavičín", "Slavičín"]);
});

test("KHP i na mapě Veolie: na webu jednou, stávající záznam se neoznačí jako zrušený (kontrola 1. 12.)", async (t) => {
  const { mergeDuplicates } = await import("../src/data.js");
  const khp = { uid: "khp:brnenska", src: "khp", provider: "khp", utility: "voda", kind: "planovana", status: "planovana", place: "Brněnská · Hradec Králové", obec: "Hradec Králové", streets: ["Brněnská"], addressesCount: 0, lat: 50.20945, lon: 15.8325, start: "2099-12-04T08:00", endEst: "2099-12-04T13:00" };
  const other = { ...khp, uid: "khp:jinde", lat: 50.4, lon: 16.1 };
  const ev = { zdroj: "KHP", start: "2099-12-04T08:00", end: "2099-12-04T13:00", centroid: [50.20263, 15.84057] };
  const extra = mergeDuplicates({ outages: [khp, other], meta: {} }, [ev]);
  assert.deepEqual(extra.outages.map((o) => o.uid), ["khp:jinde"]);
  assert.deepEqual(extra.merged.map((o) => o.uid), ["khp:brnenska"]);
  // jiný čas = jiná odstávka; událost jiné vodárny se nepočítá
  assert.equal(mergeDuplicates({ outages: [khp] }, [{ ...ev, end: "2099-12-04T12:00" }]).outages.length, 1);
  assert.equal(mergeDuplicates({ outages: [khp] }, [{ ...ev, zdroj: "SCV" }]).outages.length, 1);
  // khp.cz jen s dnem (start 00:00), mapa Veolie s časem – stejný den a konec = kopie (kontrola 3. 12.)
  const den = { ...khp, uid: "khp:den", start: "2099-12-04T00:00" };
  assert.equal(mergeDuplicates({ outages: [den] }, [ev]).outages.length, 0);
  assert.equal(mergeDuplicates({ outages: [den] }, [{ ...ev, start: "2099-12-05T08:00", end: "2099-12-05T13:00" }]).outages.length, 1);
  // 13. 12.: i konec jen dnem („Oprava 14.12.2026“ -> 23:59), mapa „14. 12. 15:00“ = kopie; jiný den konce ne
  const dny = { ...den, uid: "khp:dny", endEst: "2099-12-05T23:59" };
  assert.equal(mergeDuplicates({ outages: [dny] }, [{ ...ev, end: "2099-12-05T15:00" }]).outages.length, 0);
  assert.equal(mergeDuplicates({ outages: [dny] }, [{ ...ev, end: "2099-12-06T15:00" }]).outages.length, 1);
  // havárie z webu Vodárny Zlín (8. 12.): web „v 18:30“, mapa „11:52“ – stejný den a do 1,5 km = kopie; plánovaná výluka ne
  const vz = { ...khp, uid: "vzh:abc", src: "vzh", provider: "veolia-vz", kind: "porucha", lat: 49.2266, lon: 17.6672, start: "2099-12-04T18:30", endEst: "2099-12-09T23:59" };
  const hav = { zdroj: "VZ", kind: "probiha", start: "2099-12-04T11:52", end: null, centroid: [49.2290, 17.6701] };
  const hav1 = { ...hav };
  assert.equal(mergeDuplicates({ outages: [vz] }, [hav1]).outages.length, 0);
  assert.equal(hav1.place, "Brněnská · Hradec Králové"); // událost mapy bez adres převezme místo s ulicemi z webu
  const { fromVeoliaEvents } = await import("../src/outages.js");
  const [wo] = fromVeoliaEvents([{ ...hav1, id: "9", hlasenka: "9", addresses: [] }]);
  assert.deepEqual([wo.place, wo.streets], ["Brněnská · Hradec Králové", ["Brněnská"]]);
  // dvě kopie u jedné události: ulice z té bližší
  const far = { ...vz, uid: "vzh:far", place: "Příkrá · Zlín", streets: ["Příkrá"], lat: 49.2340, lon: 17.6672 };
  const hav2 = { ...hav };
  const two = mergeDuplicates({ outages: [far, vz] }, [hav2]);
  assert.equal(hav2.place, "Brněnská · Hradec Králové");
  assert.deepEqual(two.outages.map((o) => o.uid), ["vzh:far"]); // vzdálenější je jiná havárie – zůstane vidět
  const withAddr = { ...hav, addresses: [{ adresa: "Kvítková 1, Zlín" }] };
  mergeDuplicates({ outages: [vz] }, [withAddr]);
  assert.equal(withAddr.place, undefined); // adresy z mapy jsou přesnější
  assert.equal(mergeDuplicates({ outages: [vz] }, [{ ...hav, kind: "planovana" }]).outages.length, 1);
  assert.equal(mergeDuplicates({ outages: [vz] }, [{ ...hav, start: "2099-12-05T08:00" }]).outages.length, 1);
  // událost z mapy zmizí -> kopie se vrátí na web
  assert.deepEqual(mergeDuplicates(extra, []).outages.map((o) => o.uid).sort(), ["khp:brnenska", "khp:jinde"]);

  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await recordOutages(db, [khp, other], { providers: ["khp"], now: new Date("2026-12-01T10:00:00Z") });
  const r = await recordOutages(db, extra.outages, { providers: ["khp"], keepUids: extra.merged.map((o) => o.uid), now: new Date("2026-12-02T10:00:00Z") });
  assert.equal(r.ukoncene.length, 0);
  const rows = (await db.prepare("SELECT uid, status FROM vypadky ORDER BY uid").all()).results;
  assert.deepEqual(rows.map((x) => x.status), ["planovana", "planovana"]);
});

test("sloučená kopie KHP: stav „sloucena“ s odkazem na hlavní záznam, při rozdělení se znovu otevře", async (t) => {
  const { mergeDuplicates } = await import("../src/data.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const khp = { uid: "khp:x", src: "khp", provider: "khp", utility: "voda", kind: "planovana", status: "planovana", place: "Nezvalova · Hradec Králové", obec: "Hradec Králové", streets: ["Nezvalova"], addressesCount: 0, lat: 50.2, lon: 15.83, start: "2099-12-04T08:00", endEst: "2099-12-04T15:00" };
  const ev = { zdroj: "KHP", hlasenka: "226001491", id: "e1", start: "2099-12-04T08:00", end: "2099-12-04T15:00", centroid: [50.201, 15.831] };
  await recordOutages(db, [khp], { providers: ["khp"], now: new Date("2026-12-01T10:00:00Z") });
  const extra = mergeDuplicates({ outages: [khp] }, [ev]);
  assert.equal(extra.merged[0].mergedInto, "veolia:h226001491");
  const into = Object.fromEntries(extra.merged.map((o) => [o.uid, o.mergedInto]));
  const r = await recordOutages(db, extra.outages, { providers: ["khp"], keepUids: ["khp:x"], mergedInto: into, now: new Date("2026-12-02T10:00:00Z") });
  assert.equal(r.ukoncene.length, 0);
  const row = await db.prepare("SELECT id, status FROM vypadky WHERE uid = 'khp:x'").first();
  assert.equal(row.status, "sloucena");
  const lg = await db.prepare("SELECT data FROM vypadky_log WHERE vypadek_id = ? AND typ = 'sloucena'").bind(row.id).first();
  assert.equal(JSON.parse(lg.data).into, "veolia:h226001491");
  // událost z mapy zmizela -> kopie se vrátí a zase platí
  await recordOutages(db, mergeDuplicates(extra, []).outages, { providers: ["khp"], now: new Date("2026-12-03T10:00:00Z") });
  assert.equal((await db.prepare("SELECT status FROM vypadky WHERE uid = 'khp:x'").first()).status, "planovana");
});

test("detail výpadku: štítek stavu, fakta, výzva k upozornění a souvislosti bez data v titulku", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-31T09:00:00Z") }); // rok se u letošních dat nevypisuje – pevné hodiny
  const { articlePage } = await import("../src/articles.js");
  const row = { id: 7, uid: "bvk:1", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", obec: "Brno", place: "Pohankova · Brno", streets: '["Pohankova"]', start: "2026-11-30T08:00", end_est: "2026-11-30T16:00", first_seen: "2026-11-30T07:00:00Z", updated_at: "2026-11-30T07:00:00Z", addresses_count: 4, lat: 49.2, lon: 16.6, source_url: "https://www.bvk.cz/" };
  const rel = { ...row, id: 6, status: "ukoncena", place: "Kotlářská · Brno", start: "2026-11-29T08:00", ended_at: "2026-11-29T12:00:00Z" };
  const html = await articlePage({ origin: "https://vypadlo.cz", row, logs: [], ctx: { stats: {}, related: [rel], sbiraniOd: "2026-11-29" }, lang: "cs" }).text();
  assert.match(html, /class="status-pill bad">Probíhá/);
  assert.match(html, /Napište mi, až poteče/);
  assert.match(html, /<dt>Náhradní voda<\/dt><dd>neuvedena/);
  assert.match(html, /Kotlářská · Brno<\/a><span class="meta">[^<]*vyřešeno/);
  assert.doesNotMatch(html, /Kotlářská · Brno \(/);
  const same = await articlePage({ origin: "https://vypadlo.cz", row: { ...row, description: "Brno" }, logs: [], ctx: { stats: {} }, lang: "cs" }).text();
  assert.doesNotMatch(same, /Upřesnění zdroje/); // poznámka jen s názvem obce nic neříká
  await strong.article(t);
});

test("otisk: změna č. o., č. ev., zeměpisné délky nebo bodu změní otisk, pořadí adres ne (review 14. 12.)", async () => {
  const { notifyFingerprint } = await import("../src/index.js");
  const o = (addresses, extra = {}) => ({ extra: { outages: [{ uid: "cez:1:1", src: "cez", status: "planovana", addresses, ...extra }] } });
  const a = [{ s: "Lesní", cp: "5", co: "1" }, { s: "Polní", ce: "7" }];
  assert.notEqual(notifyFingerprint(o(a)), notifyFingerprint(o([{ ...a[0], co: "2" }, a[1]])));
  assert.notEqual(notifyFingerprint(o(a)), notifyFingerprint(o([a[0], { ...a[1], ce: "8" }])));
  assert.notEqual(notifyFingerprint(o(a, { lat: 50, lon: 14 })), notifyFingerprint(o(a, { lat: 50, lon: 15 })));
  assert.equal(notifyFingerprint(o(a)), notifyFingerprint(o([a[1], a[0]])));
  const ev = (points) => ({ events: [{ zdroj: "VZ", kind: "probiha", start: "x", end: "y", addresses: [], points }] });
  assert.notEqual(notifyFingerprint(ev([{ lat: 50, lon: 14 }])), notifyFingerprint(ev([{ lat: 50.1, lon: 14 }])));
});

test("kanály: výpadek ukončí jen jeho vlastní zdroj (ČEVAK × Táborsko, mapa Veolie × web VZ, voda z desek) – review 14. 12.", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const { collectOutages } = await import("../src/outages.js");
  const at = (m) => new Date(`2026-12-14T10:${m}:00Z`);
  const vstab = { ...base, uid: "vstab:1", provider: "cevak", src: "vstab", kind: "porucha", status: "probiha", start: "2026-12-14T08:00", endEst: "2099-12-14T18:00" };
  const wfs = { ...base, uid: "veolia:h9", kind: "porucha", status: "probiha", start: "2026-12-14T08:00", endEst: "2099-12-14T18:00" };
  const voda = { ...base, uid: "deskyvoda:5:lipa", provider: "desky", src: "desky", kind: "planovana", status: "probiha", start: "2026-12-14T08:00", endEst: "2099-12-14T18:00" };
  await recordOutages(db, [vstab, wfs, voda], { providers: ["cevak", "veolia-vz", "desky"], now: at("00") });
  // Táborsko selhalo (jen minulá data), ČEVAK prošel; mapa Veolie spadla, web VZ prošel; desky prošly bez vodního oznámení
  const data = {
    sources: { events: { ok: false } },
    extra: { meta: { cevak: { ok: true }, vstab: { ok: false }, vzh: { ok: true }, desky: { ok: true } }, outages: [vstab] },
  };
  const c = collectOutages(data);
  await recordOutages(db, c.outages, { ...c, now: at("10") });
  const st = Object.fromEntries((await db.prepare("SELECT uid, status FROM vypadky").all()).results.map((r) => [r.uid, r.status]));
  assert.equal(st["vstab:1"], "probiha", "Táborsko nenačteno – neukončit kvůli zdravému ČEVAK");
  assert.equal(st["veolia:h9"], "probiha", "mapa Veolie nenačtena – neukončit kvůli webu VZ");
  assert.equal(st["deskyvoda:5:lipa"], "ukoncena", "vodní oznámení z desek zmizelo a desky prošly");
});

test("SčVK a Vodárna Plzeň (vlastní server, uid veolia:) – zmizelý výpadek se ukončí (15. 12. Pihel)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const { collectOutages } = await import("../src/outages.js");
  const ev = (id, obec) => ({ id, zdroj: "SCVK", kind: "planovana", start: "2099-12-16T08:00", end: "2099-12-16T15:00", addresses: [], obec, place: obec, lat: 50.7, lon: 14.0 });
  const data = (evs) => ({ sources: { events: { ok: true } }, events: evs, extra: {} });
  const c1 = collectOutages(data([ev("a1", "Pihel"), ev("a2", "Lom")]));
  assert.ok(c1.wfsFed.includes("scvk"));
  await recordOutages(db, c1.outages, { ...c1, now: new Date("2026-12-15T02:00:00Z") });
  const c2 = collectOutages(data([ev("a2", "Lom")]));
  await recordOutages(db, c2.outages, { ...c2, now: new Date("2026-12-15T03:00:00Z") });
  const st = (await db.prepare("SELECT obec, status FROM vypadky ORDER BY obec").all()).results.map((r) => [r.obec, r.status]);
  const active = (x) => x === "planovana" || x === "probiha";
  assert.deepEqual(st.map(([o, s]) => [o, active(s)]), [["Lom", true], ["Pihel", false]]);
});

test("přejmenovaný výpadek (KHP slug, Kroměříž místo) převezme nové uid, jen když je shoda jednoznačná", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const k = { provider: "km", utility: "voda", kind: "porucha", status: "probiha", obec: "Bystřice pod Hostýnem", streets: [], addressesCount: 0, start: "2026-12-08T08:00", endEst: "2026-12-08T14:00" };
  await recordOutages(db, [{ ...k, uid: "km:a", place: "Rychlov" }], { providers: ["km"], now: new Date("2026-12-08T08:10:00Z") });
  const r = await recordOutages(db, [{ ...k, uid: "km:b", place: "Bystřice pod Hostýnem, Rychlov", endEst: "2026-12-08T15:00" }], { providers: ["km"], now: new Date("2026-12-08T08:20:00Z") });
  assert.deepEqual([r.nove.length, r.ukoncene.length], [0, 0]);
  const rows = (await db.prepare("SELECT uid, status FROM vypadky").all()).results;
  assert.deepEqual(rows.map((x) => [x.uid, x.status]), [["km:b", "probiha"]]);
  // dva nové kandidáti se stejným začátkem a obcí -> nejednoznačné, žádné převzetí
  await recordOutages(db, [{ ...k, uid: "km:c", place: "A" }, { ...k, uid: "km:d", place: "B" }], { providers: ["km"], now: new Date("2026-12-08T08:30:00Z") });
  const st = Object.fromEntries((await db.prepare("SELECT uid, status FROM vypadky").all()).results.map((x) => [x.uid, x.status]));
  assert.equal(st["km:b"], "ukoncena");
  await strong.loose(t);
});

test("krátký výpadek zdroje nezanechá v časové ose „skončilo / znovu“ (Plzeň 2272, 22. 12.)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = { uid: "pltep:x", provider: "pltep", utility: "teplo", kind: "porucha", status: "probiha", place: "Božická · Plzeň", obec: "Plzeň", streets: ["Božická"], addressesCount: 1, start: "2026-12-22T08:00", endEst: "2026-12-22T18:00" };
  const opts = { providers: ["pltep"] };
  await recordOutages(db, [o], { ...opts, now: new Date("2026-12-22T09:00:00Z") });
  await recordOutages(db, [], { ...opts, now: new Date("2026-12-22T17:00:00Z") }); // zdroj ho na chvíli nevrátil
  await recordOutages(db, [o], { ...opts, now: new Date("2026-12-22T17:04:00Z") });
  const log = async () => (await db.prepare("SELECT typ FROM vypadky_log ORDER BY at, rowid").all()).results.map((r) => r.typ);
  assert.deepEqual(await log(), ["zacatek"], "konec do 30 min smazán, „znovu“ se nepřidá");
  const row = await db.prepare("SELECT status, ended_at FROM vypadky WHERE uid = 'pltep:x'").first();
  assert.equal(row.status, "probiha");
  assert.equal(row.ended_at, null);
  // skutečný návrat po delší době zůstane vidět
  await recordOutages(db, [], { ...opts, now: new Date("2026-12-22T18:00:00Z") });
  await recordOutages(db, [o], { ...opts, now: new Date("2026-12-22T19:00:00Z") });
  assert.deepEqual(await log(), ["zacatek", "konec", "znovu"]);
  await strong.blip(t);
});

test("časová osa skryje starší dvojice „skončilo / znovu“ do 30 min", async () => {
  const { withoutBlips } = await import("../src/outages.js");
  const L = (at, typ) => ({ at, typ, data: "{}" });
  const logs = [L("2026-12-22T07:42:00Z", "zacatek"), L("2026-12-22T17:01:00Z", "konec"), L("2026-12-22T17:03:00Z", "znovu"), L("2026-12-22T17:13:00Z", "konec"), L("2026-12-22T17:17:00Z", "znovu"), L("2026-12-22T23:29:00Z", "konec"), L("2026-12-23T09:00:00Z", "znovu")];
  assert.deepEqual(withoutBlips(logs).map((x) => x.typ), ["zacatek", "konec", "znovu"]);
});

test("kolísající zdroj nezaplní časovou osu změnami konce, spuštěním ani sloučením (22. 12., 28. 12.)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = { uid: "vakhod:x", provider: "vakhod", utility: "voda", kind: "planovana", status: "planovana", place: "Hodonín", obec: "Hodonín", streets: [], addressesCount: 0, start: "2026-12-22T08:00", endEst: "2026-12-22T12:00" };
  const opts = { providers: ["vakhod"] };
  const at = (m) => new Date(Date.parse("2026-12-22T07:00:00Z") + m * 60000);
  await recordOutages(db, [o], { ...opts, now: at(0) });
  const run = (x, m) => recordOutages(db, [{ ...o, ...x }], { ...opts, now: at(m) });
  // konec 12 -> 16 -> 12 -> 16 -> 12 po dvou minutách, plánovaná/probíhá střídavě
  await run({ endEst: "2026-12-22T16:00", status: "probiha" }, 2);
  await run({ endEst: "2026-12-22T12:00", status: "planovana" }, 4);
  await run({ endEst: "2026-12-22T16:00", status: "probiha" }, 6);
  await run({ endEst: "2026-12-22T12:00", status: "planovana" }, 8);
  const log = async () => (await db.prepare("SELECT typ, data FROM vypadky_log ORDER BY at, id").all()).results.map((r) => r.typ + (r.typ === "zmena-konce" ? JSON.parse(r.data).to.slice(11) : ""));
  assert.deepEqual(await log(), ["zacatek", "spusteno"]);
  // skutečná změna konce zůstane, i když se vrátí později než za 30 min
  await run({ endEst: "2026-12-22T16:00", status: "probiha" }, 60);
  await run({ endEst: "2026-12-22T12:00", status: "probiha" }, 120);
  assert.deepEqual(await log(), ["zacatek", "spusteno", "zmena-konce16:00", "zmena-konce12:00"]);

  // sloučení s mapou Veolie se zapíše jen jednou, i když se střídá s rozdělením
  const s = { ...o, uid: "svash:y", provider: "veolia-svas", status: "probiha", kind: "porucha" };
  const so = { providers: ["veolia-svas"] };
  for (let i = 0; i < 3; i++) {
    await recordOutages(db, [s], { ...so, now: at(200 + i * 10) });
    await recordOutages(db, [], { ...so, keepUids: ["svash:y"], mergedInto: { "svash:y": "veolia:h1" }, now: at(205 + i * 10) });
  }
  const n = await db.prepare("SELECT COUNT(*) n FROM vypadky_log l JOIN vypadky v ON v.id = l.vypadek_id WHERE v.uid = 'svash:y' AND typ = 'sloucena'").first();
  assert.equal(n.n, 1);
  await strong.timeline(t);
  await strong.merged(t);
  await strong.cisterny(t);
});

test("zdroj po týdnech použije stejné uid pro nový výpadek -> nový záznam, starý článek zůstane (Třebíč 303)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = { uid: "tb:malinovskeho-2", provider: "tb", utility: "voda", kind: "porucha", status: "probiha", place: "Malinovského nám. 2", obec: "Třebíč", streets: [], addressesCount: 0, start: "2026-11-30T06:00", endEst: "2026-11-30T14:00" };
  const opts = { providers: ["tb"] };
  await recordOutages(db, [o], { ...opts, now: new Date("2026-11-30T06:00:00Z") });
  await recordOutages(db, [], { ...opts, now: new Date("2026-11-30T23:00:00Z") });
  const r = await recordOutages(db, [{ ...o, start: "2026-12-22T09:00", endEst: "2026-12-22T15:00" }], { ...opts, now: new Date("2026-12-22T09:20:00Z") });
  assert.equal(r.nove.length, 1);
  const rows = (await db.prepare("SELECT id, uid, status, start FROM vypadky ORDER BY id").all()).results;
  assert.deepEqual(rows.map((x) => [x.uid, x.status, x.start]), [[`tb:malinovskeho-2~${rows[0].id}`, "ukoncena", "2026-11-30T06:00"], ["tb:malinovskeho-2", "probiha", "2026-12-22T09:00"]]);
  const typy = (await db.prepare("SELECT vypadek_id, typ FROM vypadky_log ORDER BY id").all()).results.map((x) => `${x.vypadek_id}:${x.typ}`);
  assert.deepEqual(typy, [`${rows[0].id}:zacatek`, `${rows[0].id}:konec`, `${rows[1].id}:zacatek`]);
  // návrat do 3 dní se stejným začátkem zůstane „znovu“ u téhož záznamu
  await recordOutages(db, [], { ...opts, now: new Date("2026-12-22T16:00:00Z") });
  await recordOutages(db, [{ ...o, start: "2026-12-22T09:00", endEst: "2026-12-22T15:00" }], { ...opts, now: new Date("2026-12-23T07:00:00Z") });
  assert.equal((await db.prepare("SELECT COUNT(*) n FROM vypadky").first()).n, 2);
  await strong.reuse(t);
  await strong.reuseCancelled(t);
});

// ---------------------------------------------------------------------------------------------
// Posílení hlídání (mutační kontrola): tyto kontroly volají původní testy výše, aby test při rozbití
// kódu skutečně spadl (ověřeno scripts/mutace-testu.mjs).
// ---------------------------------------------------------------------------------------------
{
  const MIN = 60000;
  const T0 = Date.parse("2026-12-10T10:00:00Z");
  const at = (m) => new Date(T0 + m * MIN);
  const o = (over = {}) => ({ uid: "x:1", provider: "x", utility: "voda", kind: "porucha", status: "probiha", place: "Lipová · Zlín", obec: "Zlín", streets: [], addressesCount: 1, start: "2026-12-10T09:00", endEst: "2026-12-10T18:00", ...over });
  const rows = async (db, cols = "uid, status") => (await db.prepare(`SELECT ${cols} FROM vypadky ORDER BY id`).all()).results.map((r) => ({ ...r }));
  const logs = async (db) => (await db.prepare("SELECT l.vypadek_id id, l.typ, l.data, v.uid FROM vypadky_log l JOIN vypadky v ON v.id = l.vypadek_id ORDER BY l.at, l.id").all()).results.map((r) => ({ uid: r.uid, typ: r.typ, data: JSON.parse(r.data) }));
  const plain = (x) => JSON.parse(JSON.stringify(x));

  // --- articlePage: celé tělo stránky (text a odkazy) pro dvanáct variant řádku výpadku a jazyka ---
  const txt = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, "\u00a0").replace(/\s+/g, " ").trim();
  const bodyOf = (h) => h.slice(h.indexOf('<nav class="crumbs">'), h.indexOf("</article>"));

  // --- statsPage: text a odkazy celé stránky pro čtyři varianty (jazyk, období, začátek sběru, prázdná data) ---

  strong.article = async (t) => {
    const { articlePage } = await import("../src/articles.js");
    const row = { id: 7, uid: "bvk:1", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", obec: "Brno", place: "Pohankova · Brno", streets: '["Pohankova","Lipová"]', start: "2026-11-30T08:00", end_est: "2026-11-30T16:00", first_seen: "2026-11-30T07:00:00Z", updated_at: "2026-11-30T07:30:00Z", addresses_count: 4, lat: 49.2, lon: 16.6, source_url: "https://www.bvk.cz/", relief: JSON.stringify({ cisterny: [{ adresa: "Cihelní 1", naMiste: true }, { adresa: "Kotlářská 2" }] }), description: "Oprava potrubí" };
    const logs = [{ at: "2026-11-30T07:00:00Z", typ: "zacatek", data: "{}" }, { at: "2026-11-30T09:00:00Z", typ: "zmena-konce", data: JSON.stringify({ from: "2026-11-30T14:00", to: "2026-11-30T16:00" }) }];
    const rel = { ...row, id: 6, status: "ukoncena", place: "Kotlářská · Brno", start: "2026-11-29T08:00", ended_at: "2026-11-29T12:00:00Z" };
    const ctxFull = { stats: { inObec: 3, inStreet: 2, street: "Pohankova", avgHoursObec: 5 }, related: [rel], sbiraniOd: "2026-11-01" };
    const scenarios = [
      ["cs", row, logs, ctxFull],
      ["en", row, logs, ctxFull],
      ["en", { ...row, utility: "elektrina", status: "planovana", kind: "planovana", relief: null, description: null }, [], { stats: {}, related: [] }],
      ["cs", { ...row, utility: "teplo", status: "ukoncena", ended_at: "2026-11-30T12:00:00Z", streets: "[]", lat: null, addresses_count: 0, relief: null, description: null }, [], { stats: {}, related: [rel] }],
      ["cs", { ...row, utility: "elektrina", status: "zrusena", kind: "planovana", obec: null, place: "Neznámo", streets: "[]", lat: null, addresses_count: 0, relief: null, description: "Brno", end_est: null }, [], { stats: { inObec: 5 }, related: [] }],
      ["en", { ...row, relief: null, description: "Brno" }, [], { stats: { inObec: 1, inStreet: 1, street: "Pohankova" }, related: [rel] }],
      ["cs", { ...row, relief: JSON.stringify({ nahradniZasobovani: true }), description: null, kind: "planovana", status: "planovana", end_est: null }, [], { stats: { inObec: 2, inStreet: 2, avgHoursObec: 0.5 }, related: [], sbiraniOd: "2026-11-01" }],
      // neznámá služba, bez odkazu na zdroj, příbuzné výpadky v každém stavu
      ["en", { ...row, utility: "plyn", source_url: null, relief: null, description: null }, [], { stats: {}, related: [{ ...rel, id: 11, status: "probiha" }, { ...rel, id: 12, status: "planovana", kind: "planovana" }, { ...rel, id: 13, status: "zrusena", kind: "planovana", start: null }] }],
      ["cs", { ...row, utility: "plyn", source_url: null, relief: null, description: null }, [], { stats: {}, related: [{ ...rel, id: 11, status: "probiha" }, { ...rel, id: 13, status: "zrusena", kind: "planovana", start: null }] }],
      // indexace: jen adresy / jen ulice / jen popis s obcí / nic
      ["cs", { ...row, addresses_count: 2, streets: "[]", description: null, relief: null }, [], { stats: {} }],
      ["cs", { ...row, addresses_count: 0, description: null, relief: null }, [], { stats: {} }],
      ["cs", { ...row, addresses_count: 0, streets: "[]", description: "Oprava", relief: null }, [], { stats: {} }],
      ["cs", { ...row, addresses_count: 0, streets: "[]", description: null, relief: null }, [], { stats: {} }],
    ];
    const expected = [
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Výpadek vody",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Brno Probíhá Výpadek vody: Pohankova · Brno (30. 11. 2026) Dodávka vody je v lokalitě Brno přerušená od 30. 11. 08:00. Týká se 4 adres v ulicích Pohankova a Lipová. Předpokládaný konec (30. 11. 16:00) už uplynul a obnovení zatím ohlášené není. V okolí jsou 2 cisterny s pitnou vodou. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Začátek 30. 11. 08:00 Předpoklad konce 30. 11. 16:00 Kde Brno 4 adresy Náhradní voda 2 cisterny Napište mi, až poteče Na mapě Sdílet Dotčené ulice Pohankova Lipová Klepněte na ulici a zadejte číslo domu – ukážeme, jestli se výpadek týká přímo vás. Průběh 30. 11. 2026 10:00 Nový odhad konce: 30. 11. 16:00 (dříve 30. 11. 14:00). 30. 11. 2026 08:00 Výpadek se objevil v přehledu. Cisterny Na místě Cihelní 1 Na cestě Kotlářská 2 Upřesnění zdroje Oprava potrubí Co dělat teď Pitnou vodu berte z cisterny, vezměte si čisté nádoby. Zapněte si upozornění – dáme vědět, až má voda znovu téct. Nehlášenou poruchu nahlaste své vodárně. Celý postup, co dělat, když neteče voda V souvislostech Je to 3. výpadek vody v obci Brno, který evidujeme od 1. 11. 2026. V ulici Pohankova jde o 2. výpadek. Výpadky v této obci trvají v průměru 5 h. Další výpadky v okolí Výpadek vody: Kotlářská · Brno 29. 11. 08:00 · vyřešeno Všechny výpadky – Brno Výpadky vody v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Lipov%C3%A1%2C%20Brno",
          "/netece-voda-co-delat",
          "/vypadek/6-kotlarska-brno",
          "/obec/brno",
          "/odstavky-vody",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/en/outage/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Water outage",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Map › Brno Ongoing Water outage: Pohankova · Brno (30 Nov 2026) The water supply is interrupted in Brno since 30 Nov 08:00. It affects 4 addresses in Pohankova and Lipová. The estimated end (30 Nov 16:00) has passed and restoration has not been announced yet. 2 water tankers are available nearby. BVK (Brno Water) · updated 30 Nov 2026, 08:30 Start 30 Nov 08:00 Estimated end 30 Nov 16:00 Where Brno 4 addresses Alternative supply 2 tankers Tell me when water is back On the map Share Affected streets Pohankova Lipová Tap a street and add your house number – we will show whether the outage affects you. Timeline 30 Nov 2026, 10:00 New estimated end: 30 Nov 16:00 (previously 30 Nov 14:00). 30 Nov 2026, 08:00 The outage appeared in the source data. Water tankers On site Cihelní 1 On the way Kotlářská 2 Source note Oprava potrubí What to do now Get drinking water from a tanker and bring clean containers. Turn on alerts – we will tell you when the water should be back. Report an unlisted fault to your water company. Full guide: what to do when there is no water In context This is water outage no. 3 in Brno that we have recorded since 1 Nov 2026. It is outage no. 2 in Pohankova. Outages in this municipality last 5 h on average. Other outages nearby Water outage: Kotlářská · Brno 29 Nov 08:00 · resolved All outages – Brno Water outages in Czechia Outage statistics Source: BVK (Brno Water) . This article is generated from the source data and updated automatically. Unofficial service – the operator's information is authoritative.",
        "hrefs": [
          "/en/",
          "/en/town/brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Lipov%C3%A1%2C%20Brno",
          "/en/no-water-what-to-do",
          "/en/outage/6-kotlarska-brno",
          "/en/town/brno",
          "/en/water-outages",
          "/en/statistics",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "plan",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/en/outage/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Power outage",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Map › Brno Planned Planned power shutdown: Pohankova · Brno (30 Nov 2026) BVK has announced a planned power shutdown in Brno from 30 Nov 08:00 to 30 Nov 16:00. It affects 4 addresses in Pohankova and Lipová. BVK (Brno Water) · updated 30 Nov 2026, 08:30 Planned start 30 Nov 08:00 Estimated end 30 Nov 16:00 Where Brno 4 addresses Remind me before the shutdown On the map Share Affected streets Pohankova Lipová Tap a street and add your house number – we will show whether the outage affects you. What to do now Charge your phone, power bank and torch. Shut down computers and sensitive electronics. Keep the fridge and freezer closed during the outage. Full guide: what to do in a power outage In context We have not recorded any other outage in this area yet. All outages – Brno Power outages in Czechia Outage statistics Source: BVK (Brno Water) . This article is generated from the source data and updated automatically. Unofficial service – the operator's information is authoritative.",
        "hrefs": [
          "/en/",
          "/en/town/brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Lipov%C3%A1%2C%20Brno",
          "/en/power-outage-what-to-do",
          "/en/town/brno",
          "/en/power-outages",
          "/en/statistics",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "ok",
        "robots": "noindex, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T12:00",
        "about": "Výpadek tepla",
        "place": {
          "@type": "Place",
          "name": "Brno"
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Brno Ukončeno Výpadek tepla: Pohankova · Brno (30. 11. 2026) – obnoveno Dodávka tepla v lokalitě Brno by už měla být obnovena. Výpadek začal 30. 11. 08:00 a z přehledu (BVK) zmizel 30. 11. 2026 13:00, trval tedy asi 5 h. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Začátek 30. 11. 08:00 Zmizelo z přehledu 30. 11. 2026 13:00 Kde Brno Sdílet Po obnovení dodávky Pokud radiátory nehřejí, odvzdušněte je. Teplá voda může chvíli téct vlažná nebo zakalená – nechte ji odtéct. Přetrvávající problém hlaste správci domu nebo dodavateli tepla. Celý postup, co dělat, když netopí topení V souvislostech Je to první výpadek tepla, který v této obci evidujeme; další výpadky v obci jsou níže. Další výpadky v okolí Výpadek vody: Kotlářská · Brno 29. 11. 08:00 · vyřešeno Všechny výpadky – Brno Výpadky tepla v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/netopi-teplo-co-delat",
          "/vypadek/6-kotlarska-brno",
          "/obec/brno",
          "/vypadky-tepla",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "ok",
        "robots": "noindex, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-neznamo",
        "temporalCoverage": "2026-11-30T08:00/..",
        "about": "Výpadek elektřiny",
        "place": {
          "@type": "Place",
          "name": "Česko"
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Výpadek Zrušeno Plánovaná odstávka elektřiny: Neznámo (30. 11. 2026) – zrušeno Plánovaná odstávka elektřiny v lokalitě Česko naplánovaná na 30. 11. 08:00 zmizela z přehledu (BVK) dřív, než začala – nejspíš byla zrušena. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Plánovaný začátek 30. 11. 08:00 Předpoklad konce neuveden Kde Česko Sdílet Upřesnění zdroje Brno Po obnovení dodávky Zkontrolujte jistič a nastavení hodin a spotřebičů. Zkontrolujte potraviny v mrazáku. Pokud proud nejde jen u vás, je problém nejspíš v domě – volejte elektrikáře. Celý postup, co dělat, když nejde proud V souvislostech V této lokalitě zatím jiný výpadek neevidujeme. Výpadky elektřiny v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/nejde-proud-co-delat",
          "/vypadky-proudu",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/en/outage/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Water outage",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Map › Brno Ongoing Water outage: Pohankova · Brno (30 Nov 2026) The water supply is interrupted in Brno since 30 Nov 08:00. It affects 4 addresses in Pohankova and Lipová. The estimated end (30 Nov 16:00) has passed and restoration has not been announced yet. BVK (Brno Water) · updated 30 Nov 2026, 08:30 Start 30 Nov 08:00 Estimated end 30 Nov 16:00 Where Brno 4 addresses Alternative supply not stated Tell me when water is back On the map Share Affected streets Pohankova Lipová Tap a street and add your house number – we will show whether the outage affects you. What to do now Get drinking water elsewhere (bottled water, neighbours outside the area) – the source does not mention alternative supply. Switch off appliances that need water (washing machine, dishwasher, boiler). Turn on alerts – we will tell you when the water should be back. Report an unlisted fault to your water company. Full guide: what to do when there is no water In context This is the first water outage we recorded in this municipality; other outages are listed below. Other outages nearby Water outage: Kotlářská · Brno 29 Nov 08:00 · resolved All outages – Brno Water outages in Czechia Outage statistics Source: BVK (Brno Water) . This article is generated from the source data and updated automatically. Unofficial service – the operator's information is authoritative.",
        "hrefs": [
          "/en/",
          "/en/town/brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Lipov%C3%A1%2C%20Brno",
          "/en/no-water-what-to-do",
          "/en/outage/6-kotlarska-brno",
          "/en/town/brno",
          "/en/water-outages",
          "/en/statistics",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "plan",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/..",
        "about": "Výpadek vody",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Brno Plánováno Plánovaná odstávka vody: Pohankova · Brno (30. 11. 2026) BVK ohlašuje plánovanou odstávku vody v lokalitě Brno od 30. 11. 08:00. Týká se 4 adres v ulicích Pohankova a Lipová. Náhradní zásobování má být zajištěno. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Plánovaný začátek 30. 11. 08:00 Předpoklad konce neuveden Kde Brno 4 adresy Náhradní voda zajištěna Upozornit mě před odstávkou Na mapě Sdílet Dotčené ulice Pohankova Lipová Klepněte na ulici a zadejte číslo domu – ukážeme, jestli se výpadek týká přímo vás. Co dělat teď Natočte si vodu do zásoby předem – na pití, vaření i splachování. Vypněte spotřebiče, které potřebují vodu (pračka, myčka, bojler). Zapněte si upozornění pro svou adresu. Celý postup, co dělat, když neteče voda V souvislostech Je to 2. výpadek vody v obci Brno, který evidujeme od 1. 11. 2026. Výpadky v této obci trvají v průměru 30 min. Všechny výpadky – Brno Výpadky vody v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Lipov%C3%A1%2C%20Brno",
          "/netece-voda-co-delat",
          "/obec/brno",
          "/odstavky-vody",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/en/outage/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Gas outage",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "text": "Map › Brno Ongoing Gas outage: Pohankova · Brno (30 Nov 2026) The gas supply is interrupted in Brno since 30 Nov 08:00. It affects 4 addresses in Pohankova and Lipová. The estimated end (30 Nov 16:00) has passed and restoration has not been announced yet. BVK (Brno Water) · updated 30 Nov 2026, 08:30 Start 30 Nov 08:00 Estimated end 30 Nov 16:00 Where Brno 4 addresses Tell me when it is back On the map Share Affected streets Pohankova Lipová Tap a street and add your house number – we will show whether the outage affects you. What to do now Ventilate briefly, close curtains. Never heat with a gas stove or oven – risk of carbon monoxide poisoning. Check on elderly or ill neighbours. In context This is the first gas outage we recorded in this municipality; other outages are listed below. Other outages nearby Water outage: Kotlářská · Brno 29 Nov 08:00 · ongoing Planned water shutdown: Kotlářská · Brno 29 Nov 08:00 · planned Planned water shutdown: Kotlářská · Brno 30 Nov 2026, 08:00 · cancelled All outages – Brno Gas outages in Czechia Outage statistics Source: BVK (Brno Water) . This article is generated from the source data and updated automatically. Unofficial service – the operator's information is authoritative.",
        "hrefs": [
          "/en/",
          "/en/town/brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Pohankova%2C%20Brno",
          "/en/?q=Lipov%C3%A1%2C%20Brno",
          "/en/outage/11-kotlarska-brno",
          "/en/outage/12-kotlarska-brno",
          "/en/outage/13-kotlarska-brno",
          "/en/town/brno",
          "/en/statistics",
          "/en/statistics"
        ]
      },
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Výpadek plynu",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "text": "Mapa › Brno Probíhá Výpadek plynu: Pohankova · Brno (30. 11. 2026) Dodávka plynu je v lokalitě Brno přerušená od 30. 11. 08:00. Týká se 4 adres v ulicích Pohankova a Lipová. Předpokládaný konec (30. 11. 16:00) už uplynul a obnovení zatím ohlášené není. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Začátek 30. 11. 08:00 Předpoklad konce 30. 11. 16:00 Kde Brno 4 adresy Napište mi, až to půjde Na mapě Sdílet Dotčené ulice Pohankova Lipová Klepněte na ulici a zadejte číslo domu – ukážeme, jestli se výpadek týká přímo vás. Co dělat teď Větrejte krátce a nárazově, zatáhněte závěsy. Nepoužívejte k vytápění plynový sporák ani trouby – hrozí otrava CO. Starší a nemocné sousedy se zeptejte, zda nepotřebují pomoc. V souvislostech Je to první výpadek plynu, který v této obci evidujeme; další výpadky v obci jsou níže. Další výpadky v okolí Výpadek vody: Kotlářská · Brno 29. 11. 08:00 · probíhá Plánovaná odstávka vody: Kotlářská · Brno 30. 11. 2026 08:00 · zrušeno Všechny výpadky – Brno Výpadky plynu v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Lipov%C3%A1%2C%20Brno",
          "/vypadek/11-kotlarska-brno",
          "/vypadek/13-kotlarska-brno",
          "/obec/brno",
          "/statistiky",
          "/statistiky"
        ]
      },
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Výpadek vody",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Brno Probíhá Výpadek vody: Pohankova · Brno (30. 11. 2026) Dodávka vody je v lokalitě Brno přerušená od 30. 11. 08:00. Týká se 2 adres. Předpokládaný konec (30. 11. 16:00) už uplynul a obnovení zatím ohlášené není. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Začátek 30. 11. 08:00 Předpoklad konce 30. 11. 16:00 Kde Brno 2 adresy Náhradní voda neuvedena Napište mi, až poteče Na mapě Sdílet Co dělat teď Pitnou vodu si obstarejte jinde (balená voda, sousedé mimo dotčenou oblast) – náhradní zásobování zdroj neuvádí. Vypněte spotřebiče, které potřebují vodu (pračka, myčka, bojler). Zapněte si upozornění – dáme vědět, až má voda znovu téct. Nehlášenou poruchu nahlaste své vodárně. Celý postup, co dělat, když neteče voda V souvislostech V této lokalitě zatím jiný výpadek neevidujeme. Všechny výpadky – Brno Výpadky vody v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/?q=Brno",
          "/?q=Brno",
          "/netece-voda-co-delat",
          "/obec/brno",
          "/odstavky-vody",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Výpadek vody",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Brno Probíhá Výpadek vody: Pohankova · Brno (30. 11. 2026) Dodávka vody je v lokalitě Brno přerušená od 30. 11. 08:00. Týká se ulic Pohankova a Lipová. Předpokládaný konec (30. 11. 16:00) už uplynul a obnovení zatím ohlášené není. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Začátek 30. 11. 08:00 Předpoklad konce 30. 11. 16:00 Kde Brno Náhradní voda neuvedena Napište mi, až poteče Na mapě Sdílet Dotčené ulice Pohankova Lipová Klepněte na ulici a zadejte číslo domu – ukážeme, jestli se výpadek týká přímo vás. Co dělat teď Pitnou vodu si obstarejte jinde (balená voda, sousedé mimo dotčenou oblast) – náhradní zásobování zdroj neuvádí. Vypněte spotřebiče, které potřebují vodu (pračka, myčka, bojler). Zapněte si upozornění – dáme vědět, až má voda znovu téct. Nehlášenou poruchu nahlaste své vodárně. Celý postup, co dělat, když neteče voda V souvislostech V této lokalitě zatím jiný výpadek neevidujeme. Všechny výpadky – Brno Výpadky vody v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Pohankova%2C%20Brno",
          "/?q=Lipov%C3%A1%2C%20Brno",
          "/netece-voda-co-delat",
          "/obec/brno",
          "/odstavky-vody",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "bad",
        "robots": "index, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Výpadek vody",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Brno Probíhá Výpadek vody: Pohankova · Brno (30. 11. 2026) Dodávka vody je v lokalitě Brno přerušená od 30. 11. 08:00. Předpokládaný konec (30. 11. 16:00) už uplynul a obnovení zatím ohlášené není. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Začátek 30. 11. 08:00 Předpoklad konce 30. 11. 16:00 Kde Brno Náhradní voda neuvedena Napište mi, až poteče Na mapě Sdílet Upřesnění zdroje Oprava Co dělat teď Pitnou vodu si obstarejte jinde (balená voda, sousedé mimo dotčenou oblast) – náhradní zásobování zdroj neuvádí. Vypněte spotřebiče, které potřebují vodu (pračka, myčka, bojler). Zapněte si upozornění – dáme vědět, až má voda znovu téct. Nehlášenou poruchu nahlaste své vodárně. Celý postup, co dělat, když neteče voda V souvislostech V této lokalitě zatím jiný výpadek neevidujeme. Všechny výpadky – Brno Výpadky vody v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/?q=Brno",
          "/?q=Brno",
          "/netece-voda-co-delat",
          "/obec/brno",
          "/odstavky-vody",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      },
      {
        "pill": "bad",
        "robots": "noindex, follow",
        "canonical": "https://vypadlo.cz/vypadek/7-pohankova-brno",
        "temporalCoverage": "2026-11-30T08:00/2026-11-30T16:00",
        "about": "Výpadek vody",
        "place": {
          "@type": "Place",
          "name": "Brno",
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": 49.2,
            "longitude": 16.6
          }
        },
        "isBasedOn": "https://www.bvk.cz/",
        "text": "Mapa › Brno Probíhá Výpadek vody: Pohankova · Brno (30. 11. 2026) Dodávka vody je v lokalitě Brno přerušená od 30. 11. 08:00. Předpokládaný konec (30. 11. 16:00) už uplynul a obnovení zatím ohlášené není. Brněnské vodárny a kanalizace (BVK) · aktualizováno 30. 11. 2026 08:30 Začátek 30. 11. 08:00 Předpoklad konce 30. 11. 16:00 Kde Brno Náhradní voda neuvedena Napište mi, až poteče Na mapě Sdílet Co dělat teď Pitnou vodu si obstarejte jinde (balená voda, sousedé mimo dotčenou oblast) – náhradní zásobování zdroj neuvádí. Vypněte spotřebiče, které potřebují vodu (pračka, myčka, bojler). Zapněte si upozornění – dáme vědět, až má voda znovu téct. Nehlášenou poruchu nahlaste své vodárně. Celý postup, co dělat, když neteče voda V souvislostech V této lokalitě zatím jiný výpadek neevidujeme. Všechny výpadky – Brno Výpadky vody v Česku Statistiky výpadků Zdroj: Brněnské vodárny a kanalizace (BVK) . Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.",
        "hrefs": [
          "/",
          "/obec/brno",
          "/?q=Brno",
          "/?q=Brno",
          "/netece-voda-co-delat",
          "/obec/brno",
          "/odstavky-vody",
          "/statistiky",
          "https://www.bvk.cz/"
        ]
      }
    ];
    assert.equal(scenarios.length, expected.length);
    for (const [i, [lang, r, l, ctx]] of scenarios.entries()) {
      const h = await articlePage({ origin: "https://vypadlo.cz", row: r, logs: l, ctx, lang }).text();
      const b = bodyOf(h);
      const art = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)[1])["@graph"].find((x) => x["@type"] === "NewsArticle");
      const got = {
        pill: /class="status-pill ([^"]+)"/.exec(b)[1],
        robots: /<meta name="robots" content="([^"]+)"/.exec(h)[1],
        canonical: /<link rel="canonical" href="([^"]+)"/.exec(h)[1],
     
        temporalCoverage: art.temporalCoverage,
        about: art.about.name,
        place: art.contentLocation,
        isBasedOn: art.isBasedOn,
        text: txt(b),
        hrefs: [...b.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((x) => !x.startsWith("#")),
      };
      assert.deepEqual(JSON.parse(JSON.stringify(got)), expected[i], `varianta ${i + 1} (${lang}, ${r.utility}, ${r.status})`);
      const alt = [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`).sort();
      const slug = r.obec ? "7-pohankova-brno" : "7-neznamo";
      assert.deepEqual(alt, [`cs https://vypadlo.cz/vypadek/${slug}`, `en https://vypadlo.cz/en/outage/${slug}`, `x-default https://vypadlo.cz/vypadek/${slug}`], `alternativy varianty ${i + 1}`);
    }
  };

  strong.statspage = async (t) => {
    const { statsPage } = await import("../src/stats-page.js");
    const { computeOutageStats } = await import("../src/history.js");
    t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-01T00:00:00Z") });
    const rows = [
      { provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", start: "2026-12-01T08:00", first_seen: "2026-11-30T00:00:00Z" },
      { provider: "bvk", utility: "voda", kind: "porucha", status: "ukoncena", obec: "Brno", start: "2026-11-30T08:00", first_seen: "2026-11-30T07:00:00Z", ended_at: "2026-11-30T11:00:00Z" },
      { provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", obec: "Brno", start: "2026-11-30T10:00", first_seen: "2026-11-30T09:00:00Z" },
      { provider: "pltep", utility: "teplo", kind: "porucha", status: "ukoncena", obec: "Plzeň", start: "2026-11-29T14:00", first_seen: "2026-11-29T13:00:00Z", ended_at: "2026-11-29T16:30:00Z" },
      { provider: "vas", utility: "voda", kind: "planovana", status: "zrusena", obec: "Znojmo", start: "2026-12-01T08:00", first_seen: "2026-11-30T00:00:00Z" },
    ];
    const vsechny = computeOutageStats(rows, { since: new Date("2026-11-01T00:00:00Z") });
    const hodiny = Array.from({ length: 24 }, (_, h) => ({ hodina: h, havarie: h === 8 ? 3 : h === 21 ? 1 : 0, vyluky: h === 14 ? 2 : 0 }));
    const dny = ["pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota", "neděle"].map((nazev, i) => ({ nazev, havarie: i === 1 ? 4 : i, vyluky: i === 2 ? 2 : 0 }));
    const mkStats = (over = {}) => ({
      souhrn: { havarie: 12, havarieSOmezenim: 7, havarieSCisternou: 2, neplanovaneVyluky: 5, planovaneVyluky: 9, medianTrvaniHodin: 3.5 },
      dni: 30, sbiraniOd: "2026-11-20T00:00:00.000Z",
      mestskeCasti: [{ nazev: "Praha 10", havarie: 5, omezeni: 3 }, { nazev: "Praha 5", havarie: 2, omezeni: 0 }],
      castiObce: [{ nazev: "Vinohrady", havarie: 4, omezeni: 1 }],
      ulice: [{ nazev: "Dykova", havarie: 3, omezeni: 2 }],
      uliceVyluk: [{ nazev: "Dudkova", vyluky: 3 }, { nazev: "Beranových", vyluky: 1 }],
      hodiny, dny,
      poDnech: [{ datum: "2026-11-29", havarie: 2, omezeni: 1 }, { datum: "2026-11-30", havarie: 0, omezeni: 0 }],
      mapa: [{ lat: 50.07, lon: 14.45, adresa: "Dykova 15", castObce: "Vinohrady", pocet: 2, omezeni: 1 }],
      poznamky: ["Poznámka první.", "Poznámka druhá."],
      vsechnySluzby: vsechny,
      ...over,
    });
    const rows2 = [...rows,
      { provider: "cezd", utility: "elektrina", kind: "porucha", status: "probiha", obec: "Kladno", start: "2026-11-30T09:00", first_seen: "2026-11-30T08:00:00Z" },
      { provider: "veolia-svas", utility: "voda", kind: "planovana", status: "planovana", obec: "Kladno", start: "2026-12-02T09:00", first_seen: "2026-11-30T08:00:00Z" },
    ];
    const vsechny2 = computeOutageStats(rows2, { since: new Date("2026-11-01T00:00:00Z") });
    const variants = [
      ["cs", mkStats()],
      ["en", mkStats()],
      ["cs", mkStats({ dni: 7, sbiraniOd: "2026-10-01T00:00:00.000Z" })],
      ["cs", mkStats({ dni: 30, sbiraniOd: "2026-11-01T00:00:00.000Z", vsechnySluzby: vsechny2 })], // sběr přesně tak dlouho, jak je období: bez upozornění
      ["en", mkStats({ dni: 3650, sbiraniOd: "2026-11-20T00:00:00.000Z" })], // „vše“: bez upozornění i při krátkém sběru
      ["en", mkStats({ dni: 90, sbiraniOd: null, souhrn: { havarie: 0, havarieSOmezenim: 0, havarieSCisternou: 0, neplanovaneVyluky: 0, planovaneVyluky: 0, medianTrvaniHodin: null }, vsechnySluzby: null })],
    ];
    const expected = [
      {
        "title": "Statistiky výpadků vody, proudu a tepla – kde a kdy | vypadlo.cz",
        "canonical": "https://vypadlo.cz/statistiky",
        "text": "vypadlo .cz Mapa Obce Statistiky Co dělat Články EN Kde a kdy vypadává voda, proud a teplo Průběžně sbíraná data ze všech sledovaných zdrojů. Po najetí na graf nebo řádek uvidíte přesná čísla. 7 dní 30 dní 90 dní rok vše Data sbíráme od 20. 11. 2026, takže zatím pokrývají jen 11 dní z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti. Voda, proud a teplo v celém Česku Ze všech sledovaných zdrojů (vodárny, distributoři elektřiny, teplárny) za vybrané období, bez zrušených odstávek. Voda teď 1 2 poruchy 2 plánované 0 Elektřina 1 poruchy zatím nesledujeme plánované 1 Teplo 1 poruchy 1 plánované 0 Medián trvání poruchy 4 h všechny služby Obce s nejvíc výpadky Brno 2 Plzeň 1 Praha 1 Všechny obce → Podle provozovatele BVK 2 PREdistribuce 1 Plzeňská teplárenská 1 Přehled zdrojů → Hodina, kdy porucha začala 1 0 0 3 6 9 12 15 18 21 Den v týdnu 2 1 0 po út st čt pá so ne Praha a vodárny skupiny Veolia Podrobnější historie: havárie z přehledu PVK v Praze a výluky z mapy Veolie (Praha, střední Čechy, Plzeň, Zlín a další). Havárie celkem 12 S omezením dodávky 7 S cisternou 2 Neplánované výluky 5 Plánované výluky 9 Medián trvání 3,5 h havárie s omezením Mapa havárií v Praze Havárie podle městských částí Praha 10 5 Praha 5 2 Zobrazit jako tabulku Městská část Havárie S omezením dodávky Praha 10 5 3 Praha 5 2 0 Havárie podle částí obce Vinohrady 4 Ulice s nejvíc haváriemi Dykova 3 Ulice nejčastěji dotčené výlukami Dudkova 3 Beranových 1 Stejný název ulice v různých obcích se sčítá. Hodina začátku havárie nebo výluky Havárie Neplánované výluky 3 0 0 3 6 9 12 15 18 21 Zobrazit jako tabulku Hodina Havárie Neplánované výluky 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 3 0 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 2 15:00 0 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 1 0 22:00 0 0 23:00 0 0 Den v týdnu Havárie Neplánované výluky 6 3 0 po út st čt pá so ne Zobrazit jako tabulku Den Havárie Neplánované výluky pondělí 0 0 úterý 4 0 středa 2 2 čtvrtek 3 0 pátek 4 0 sobota 5 0 neděle 6 0 Nové havárie po dnech 2 1 0 29. 11. 30. 11. Zobrazit jako tabulku Den Nové havárie S omezením dodávky 2026-11-29 2 1 2026-11-30 0 0 Jak počítáme Poznámka první. Poznámka druhá. Data pro vlastní analýzu: /api/stats?dni=30 (JSON). Mapa výpadků Odstávky vody Výpadky proudu Výpadky tepla Obce Kraje Týdenní přehledy Články Statistiky Neteče voda – co dělat Zdroje dat Pro AI agenty Soukromí Neoficiální služba – neprovozuje ji žádná vodárna, distributor ani teplárna. Data průběžně přebíráme z veřejných přehledů provozovatelů ( přehled zdrojů ), adresy z RÚIAN (ČÚZK). Závazné jsou vždy informace vašeho provozovatele.",
        "tips": [
          "právě probíhá",
          "Zdroje elektřiny dávají veřejně jen plánované odstávky.",
          "Brno\nvoda: 2 · proud: 0 · teplo: 0",
          "Plzeň\nvoda: 0 · proud: 0 · teplo: 1",
          "Praha\nvoda: 0 · proud: 1 · teplo: 0",
          "BVK\n2",
          "PREdistribuce\n1",
          "Plzeňská teplárenská\n1",
          "0:00–0:59\nPoruchy: 0",
          "1:00–1:59\nPoruchy: 0",
          "2:00–2:59\nPoruchy: 0",
          "3:00–3:59\nPoruchy: 0",
          "4:00–4:59\nPoruchy: 0",
          "5:00–5:59\nPoruchy: 0",
          "6:00–6:59\nPoruchy: 0",
          "7:00–7:59\nPoruchy: 0",
          "8:00–8:59\nPoruchy: 1",
          "9:00–9:59\nPoruchy: 0",
          "10:00–10:59\nPoruchy: 1",
          "11:00–11:59\nPoruchy: 0",
          "12:00–12:59\nPoruchy: 0",
          "13:00–13:59\nPoruchy: 0",
          "14:00–14:59\nPoruchy: 1",
          "15:00–15:59\nPoruchy: 0",
          "16:00–16:59\nPoruchy: 0",
          "17:00–17:59\nPoruchy: 0",
          "18:00–18:59\nPoruchy: 0",
          "19:00–19:59\nPoruchy: 0",
          "20:00–20:59\nPoruchy: 0",
          "21:00–21:59\nPoruchy: 0",
          "22:00–22:59\nPoruchy: 0",
          "23:00–23:59\nPoruchy: 0",
          "pondělí\nPoruchy: 2",
          "úterý\nPoruchy: 0",
          "středa\nPoruchy: 0",
          "čtvrtek\nPoruchy: 0",
          "pátek\nPoruchy: 0",
          "sobota\nPoruchy: 0",
          "neděle\nPoruchy: 1",
          "Praha 10\n5 havárií\nz toho s omezením dodávky: 3",
          "Praha 5\n2 havárie\nz toho s omezením dodávky: 0",
          "Vinohrady\n4 havárie\nz toho s omezením dodávky: 1",
          "Dykova\n3 havárie\nz toho s omezením dodávky: 2",
          "Dudkova\n3 výluky",
          "Beranových\n1 výluka",
          "0:00–0:59\nHavárie: 0\nNeplánované výluky: 0",
          "1:00–1:59\nHavárie: 0\nNeplánované výluky: 0",
          "2:00–2:59\nHavárie: 0\nNeplánované výluky: 0",
          "3:00–3:59\nHavárie: 0\nNeplánované výluky: 0",
          "4:00–4:59\nHavárie: 0\nNeplánované výluky: 0",
          "5:00–5:59\nHavárie: 0\nNeplánované výluky: 0",
          "6:00–6:59\nHavárie: 0\nNeplánované výluky: 0",
          "7:00–7:59\nHavárie: 0\nNeplánované výluky: 0",
          "8:00–8:59\nHavárie: 3\nNeplánované výluky: 0",
          "9:00–9:59\nHavárie: 0\nNeplánované výluky: 0",
          "10:00–10:59\nHavárie: 0\nNeplánované výluky: 0",
          "11:00–11:59\nHavárie: 0\nNeplánované výluky: 0",
          "12:00–12:59\nHavárie: 0\nNeplánované výluky: 0",
          "13:00–13:59\nHavárie: 0\nNeplánované výluky: 0",
          "14:00–14:59\nHavárie: 0\nNeplánované výluky: 2",
          "15:00–15:59\nHavárie: 0\nNeplánované výluky: 0",
          "16:00–16:59\nHavárie: 0\nNeplánované výluky: 0",
          "17:00–17:59\nHavárie: 0\nNeplánované výluky: 0",
          "18:00–18:59\nHavárie: 0\nNeplánované výluky: 0",
          "19:00–19:59\nHavárie: 0\nNeplánované výluky: 0",
          "20:00–20:59\nHavárie: 0\nNeplánované výluky: 0",
          "21:00–21:59\nHavárie: 1\nNeplánované výluky: 0",
          "22:00–22:59\nHavárie: 0\nNeplánované výluky: 0",
          "23:00–23:59\nHavárie: 0\nNeplánované výluky: 0",
          "pondělí\nHavárie: 0\nNeplánované výluky: 0",
          "úterý\nHavárie: 4\nNeplánované výluky: 0",
          "středa\nHavárie: 2\nNeplánované výluky: 2",
          "čtvrtek\nHavárie: 3\nNeplánované výluky: 0",
          "pátek\nHavárie: 4\nNeplánované výluky: 0",
          "sobota\nHavárie: 5\nNeplánované výluky: 0",
          "neděle\nHavárie: 6\nNeplánované výluky: 0",
          "29. 11.\nHavárie: 2",
          "30. 11.\nHavárie: 0"
        ],
        "hrefs": [
          "/",
          "/",
          "/obce",
          "/statistiky",
          "/netece-voda-co-delat",
          "/clanky",
          "/en/statistics",
          "/statistiky?dni=7",
          "/statistiky?dni=90",
          "/statistiky?dni=365",
          "/statistiky?dni=3650",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/zdroje",
          "/api/stats?dni=30",
          "/",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/kraje",
          "/prehledy",
          "/clanky",
          "/statistiky",
          "/netece-voda-co-delat",
          "/zdroje",
          "/llms.txt",
          "/soukromi",
          "/zdroje",
          "https://www.openstreetmap.org/copyright"
        ]
      },
      {
        "title": "Water, power and heating outage statistics – where and when | vypadlo.cz",
        "canonical": "https://vypadlo.cz/en/statistics",
        "text": "vypadlo .cz Map Towns Statistics What to do Articles CS Where and when water, power and heating fail Continuously collected data from all monitored sources. Hover over a chart or a row to see exact numbers. 7 days 30 days 90 days year all We have been collecting data since 20 Nov 2026, so it covers only 11 days of the selected period. Shutdowns from the Veolia map go further back. Water, power and heating across Czechia From all monitored sources (water companies, power distributors, heating plants) in the selected period, without cancelled shutdowns. Water now 1 2 faults 2 planned 0 Power 1 faults not tracked yet planned 1 Heating 1 faults 1 planned 0 Median fault duration 4 h all services Towns with most outages Brno 2 Plzeň 1 Praha 1 All towns → By operator BVK 2 PREdistribuce 1 Plzeňská teplárenská 1 Data sources → Hour the fault started 1 0 0 3 6 9 12 15 18 21 Day of the week 2 1 0 Mo Tu We Th Fr Sa Su Prague and Veolia water companies More detailed history: incidents from the PVK list in Prague and outages from the Veolia map (Prague, Central Bohemia, Plzeň, Zlín and more). Incidents in total 12 Affecting supply 7 With a tanker 2 Unplanned outages 5 Planned shutdowns 9 Median duration 3.5 h incidents affecting supply Map of incidents in Prague Incidents by district Praha 10 5 Praha 5 2 Show as a table District Incidents Affecting supply Praha 10 5 3 Praha 5 2 0 Incidents by neighbourhood Vinohrady 4 Streets with most incidents Dykova 3 Streets most often affected by outages Dudkova 3 Beranových 1 The same street name in different towns is counted together. Hour the incident or outage started Incidents Unplanned outages 3 0 0 3 6 9 12 15 18 21 Show as a table Hour Incidents Unplanned outages 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 3 0 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 2 15:00 0 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 1 0 22:00 0 0 23:00 0 0 Day of the week Incidents Unplanned outages 6 3 0 Mo Tu We Th Fr Sa Su Show as a table Day Incidents Unplanned outages Monday 0 0 Tuesday 4 0 Wednesday 2 2 Thursday 3 0 Friday 4 0 Saturday 5 0 Sunday 6 0 New incidents per day 2 1 0 29. 11. 30. 11. Show as a table Day New incidents Affecting supply 2026-11-29 2 1 2026-11-30 0 0 How we count Incidents come from the PVK list; the start is when an incident first appeared in the list (PVK refreshes it roughly every 30–60 minutes). Incidents already running when data collection started are counted, but not in start time and duration. Unplanned outages = supply interruptions from the Veolia map, with the start time given by the operator. Data for your own analysis: /api/stats?dni=30 (JSON). Outage map Water outages Power outages Heating outages Towns Regions Weekly summaries Articles Statistics No water – what to do Data sources For AI agents Privacy Unofficial service – not run by any water, power or heating company. Data comes from public lists of the operators ( list of sources ); addresses from RÚIAN (ČÚZK). Your operator's information is always authoritative.",
        "tips": [
          "ongoing now",
          "Power sources publish only planned shutdowns.",
          "Brno\nwater: 2 · power: 0 · heating: 0",
          "Plzeň\nwater: 0 · power: 0 · heating: 1",
          "Praha\nwater: 0 · power: 1 · heating: 0",
          "BVK\n2",
          "PREdistribuce\n1",
          "Plzeňská teplárenská\n1",
          "0:00–0:59\nFaults: 0",
          "1:00–1:59\nFaults: 0",
          "2:00–2:59\nFaults: 0",
          "3:00–3:59\nFaults: 0",
          "4:00–4:59\nFaults: 0",
          "5:00–5:59\nFaults: 0",
          "6:00–6:59\nFaults: 0",
          "7:00–7:59\nFaults: 0",
          "8:00–8:59\nFaults: 1",
          "9:00–9:59\nFaults: 0",
          "10:00–10:59\nFaults: 1",
          "11:00–11:59\nFaults: 0",
          "12:00–12:59\nFaults: 0",
          "13:00–13:59\nFaults: 0",
          "14:00–14:59\nFaults: 1",
          "15:00–15:59\nFaults: 0",
          "16:00–16:59\nFaults: 0",
          "17:00–17:59\nFaults: 0",
          "18:00–18:59\nFaults: 0",
          "19:00–19:59\nFaults: 0",
          "20:00–20:59\nFaults: 0",
          "21:00–21:59\nFaults: 0",
          "22:00–22:59\nFaults: 0",
          "23:00–23:59\nFaults: 0",
          "Monday\nFaults: 2",
          "Tuesday\nFaults: 0",
          "Wednesday\nFaults: 0",
          "Thursday\nFaults: 0",
          "Friday\nFaults: 0",
          "Saturday\nFaults: 0",
          "Sunday\nFaults: 1",
          "Praha 10\n5 incidents\naffecting supply: 3",
          "Praha 5\n2 incidents\naffecting supply: 0",
          "Vinohrady\n4 incidents\naffecting supply: 1",
          "Dykova\n3 incidents\naffecting supply: 2",
          "Dudkova\n3 shutdowns",
          "Beranových\n1 shutdown",
          "0:00–0:59\nIncidents: 0\nUnplanned outages: 0",
          "1:00–1:59\nIncidents: 0\nUnplanned outages: 0",
          "2:00–2:59\nIncidents: 0\nUnplanned outages: 0",
          "3:00–3:59\nIncidents: 0\nUnplanned outages: 0",
          "4:00–4:59\nIncidents: 0\nUnplanned outages: 0",
          "5:00–5:59\nIncidents: 0\nUnplanned outages: 0",
          "6:00–6:59\nIncidents: 0\nUnplanned outages: 0",
          "7:00–7:59\nIncidents: 0\nUnplanned outages: 0",
          "8:00–8:59\nIncidents: 3\nUnplanned outages: 0",
          "9:00–9:59\nIncidents: 0\nUnplanned outages: 0",
          "10:00–10:59\nIncidents: 0\nUnplanned outages: 0",
          "11:00–11:59\nIncidents: 0\nUnplanned outages: 0",
          "12:00–12:59\nIncidents: 0\nUnplanned outages: 0",
          "13:00–13:59\nIncidents: 0\nUnplanned outages: 0",
          "14:00–14:59\nIncidents: 0\nUnplanned outages: 2",
          "15:00–15:59\nIncidents: 0\nUnplanned outages: 0",
          "16:00–16:59\nIncidents: 0\nUnplanned outages: 0",
          "17:00–17:59\nIncidents: 0\nUnplanned outages: 0",
          "18:00–18:59\nIncidents: 0\nUnplanned outages: 0",
          "19:00–19:59\nIncidents: 0\nUnplanned outages: 0",
          "20:00–20:59\nIncidents: 0\nUnplanned outages: 0",
          "21:00–21:59\nIncidents: 1\nUnplanned outages: 0",
          "22:00–22:59\nIncidents: 0\nUnplanned outages: 0",
          "23:00–23:59\nIncidents: 0\nUnplanned outages: 0",
          "Monday\nIncidents: 0\nUnplanned outages: 0",
          "Tuesday\nIncidents: 4\nUnplanned outages: 0",
          "Wednesday\nIncidents: 2\nUnplanned outages: 2",
          "Thursday\nIncidents: 3\nUnplanned outages: 0",
          "Friday\nIncidents: 4\nUnplanned outages: 0",
          "Saturday\nIncidents: 5\nUnplanned outages: 0",
          "Sunday\nIncidents: 6\nUnplanned outages: 0",
          "29. 11.\nIncidents: 2",
          "30. 11.\nIncidents: 0"
        ],
        "hrefs": [
          "/en/",
          "/en/",
          "/en/towns",
          "/en/statistics",
          "/en/no-water-what-to-do",
          "/en/articles",
          "/statistiky",
          "/en/statistics?dni=7",
          "/en/statistics?dni=90",
          "/en/statistics?dni=365",
          "/en/statistics?dni=3650",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/sources",
          "/api/stats?dni=30",
          "/en/",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/regions",
          "/en/summaries",
          "/en/articles",
          "/en/statistics",
          "/en/no-water-what-to-do",
          "/en/sources",
          "/llms.txt",
          "/en/privacy",
          "/en/sources",
          "https://www.openstreetmap.org/copyright"
        ]
      },
      {
        "title": "Statistiky výpadků vody, proudu a tepla – kde a kdy | vypadlo.cz",
        "canonical": "https://vypadlo.cz/statistiky",
        "text": "vypadlo .cz Mapa Obce Statistiky Co dělat Články EN Kde a kdy vypadává voda, proud a teplo Průběžně sbíraná data ze všech sledovaných zdrojů. Po najetí na graf nebo řádek uvidíte přesná čísla. 7 dní 30 dní 90 dní rok vše Voda, proud a teplo v celém Česku Ze všech sledovaných zdrojů (vodárny, distributoři elektřiny, teplárny) za vybrané období, bez zrušených odstávek. Voda teď 1 2 poruchy 2 plánované 0 Elektřina 1 poruchy zatím nesledujeme plánované 1 Teplo 1 poruchy 1 plánované 0 Medián trvání poruchy 4 h všechny služby Obce s nejvíc výpadky Brno 2 Plzeň 1 Praha 1 Všechny obce → Podle provozovatele BVK 2 PREdistribuce 1 Plzeňská teplárenská 1 Přehled zdrojů → Hodina, kdy porucha začala 1 0 0 3 6 9 12 15 18 21 Den v týdnu 2 1 0 po út st čt pá so ne Praha a vodárny skupiny Veolia Podrobnější historie: havárie z přehledu PVK v Praze a výluky z mapy Veolie (Praha, střední Čechy, Plzeň, Zlín a další). Havárie celkem 12 S omezením dodávky 7 S cisternou 2 Neplánované výluky 5 Plánované výluky 9 Medián trvání 3,5 h havárie s omezením Mapa havárií v Praze Havárie podle městských částí Praha 10 5 Praha 5 2 Zobrazit jako tabulku Městská část Havárie S omezením dodávky Praha 10 5 3 Praha 5 2 0 Havárie podle částí obce Vinohrady 4 Ulice s nejvíc haváriemi Dykova 3 Ulice nejčastěji dotčené výlukami Dudkova 3 Beranových 1 Stejný název ulice v různých obcích se sčítá. Hodina začátku havárie nebo výluky Havárie Neplánované výluky 3 0 0 3 6 9 12 15 18 21 Zobrazit jako tabulku Hodina Havárie Neplánované výluky 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 3 0 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 2 15:00 0 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 1 0 22:00 0 0 23:00 0 0 Den v týdnu Havárie Neplánované výluky 6 3 0 po út st čt pá so ne Zobrazit jako tabulku Den Havárie Neplánované výluky pondělí 0 0 úterý 4 0 středa 2 2 čtvrtek 3 0 pátek 4 0 sobota 5 0 neděle 6 0 Nové havárie po dnech 2 1 0 29. 11. 30. 11. Zobrazit jako tabulku Den Nové havárie S omezením dodávky 2026-11-29 2 1 2026-11-30 0 0 Jak počítáme Poznámka první. Poznámka druhá. Data pro vlastní analýzu: /api/stats?dni=7 (JSON). Mapa výpadků Odstávky vody Výpadky proudu Výpadky tepla Obce Kraje Týdenní přehledy Články Statistiky Neteče voda – co dělat Zdroje dat Pro AI agenty Soukromí Neoficiální služba – neprovozuje ji žádná vodárna, distributor ani teplárna. Data průběžně přebíráme z veřejných přehledů provozovatelů ( přehled zdrojů ), adresy z RÚIAN (ČÚZK). Závazné jsou vždy informace vašeho provozovatele.",
        "tips": [
          "právě probíhá",
          "Zdroje elektřiny dávají veřejně jen plánované odstávky.",
          "Brno\nvoda: 2 · proud: 0 · teplo: 0",
          "Plzeň\nvoda: 0 · proud: 0 · teplo: 1",
          "Praha\nvoda: 0 · proud: 1 · teplo: 0",
          "BVK\n2",
          "PREdistribuce\n1",
          "Plzeňská teplárenská\n1",
          "0:00–0:59\nPoruchy: 0",
          "1:00–1:59\nPoruchy: 0",
          "2:00–2:59\nPoruchy: 0",
          "3:00–3:59\nPoruchy: 0",
          "4:00–4:59\nPoruchy: 0",
          "5:00–5:59\nPoruchy: 0",
          "6:00–6:59\nPoruchy: 0",
          "7:00–7:59\nPoruchy: 0",
          "8:00–8:59\nPoruchy: 1",
          "9:00–9:59\nPoruchy: 0",
          "10:00–10:59\nPoruchy: 1",
          "11:00–11:59\nPoruchy: 0",
          "12:00–12:59\nPoruchy: 0",
          "13:00–13:59\nPoruchy: 0",
          "14:00–14:59\nPoruchy: 1",
          "15:00–15:59\nPoruchy: 0",
          "16:00–16:59\nPoruchy: 0",
          "17:00–17:59\nPoruchy: 0",
          "18:00–18:59\nPoruchy: 0",
          "19:00–19:59\nPoruchy: 0",
          "20:00–20:59\nPoruchy: 0",
          "21:00–21:59\nPoruchy: 0",
          "22:00–22:59\nPoruchy: 0",
          "23:00–23:59\nPoruchy: 0",
          "pondělí\nPoruchy: 2",
          "úterý\nPoruchy: 0",
          "středa\nPoruchy: 0",
          "čtvrtek\nPoruchy: 0",
          "pátek\nPoruchy: 0",
          "sobota\nPoruchy: 0",
          "neděle\nPoruchy: 1",
          "Praha 10\n5 havárií\nz toho s omezením dodávky: 3",
          "Praha 5\n2 havárie\nz toho s omezením dodávky: 0",
          "Vinohrady\n4 havárie\nz toho s omezením dodávky: 1",
          "Dykova\n3 havárie\nz toho s omezením dodávky: 2",
          "Dudkova\n3 výluky",
          "Beranových\n1 výluka",
          "0:00–0:59\nHavárie: 0\nNeplánované výluky: 0",
          "1:00–1:59\nHavárie: 0\nNeplánované výluky: 0",
          "2:00–2:59\nHavárie: 0\nNeplánované výluky: 0",
          "3:00–3:59\nHavárie: 0\nNeplánované výluky: 0",
          "4:00–4:59\nHavárie: 0\nNeplánované výluky: 0",
          "5:00–5:59\nHavárie: 0\nNeplánované výluky: 0",
          "6:00–6:59\nHavárie: 0\nNeplánované výluky: 0",
          "7:00–7:59\nHavárie: 0\nNeplánované výluky: 0",
          "8:00–8:59\nHavárie: 3\nNeplánované výluky: 0",
          "9:00–9:59\nHavárie: 0\nNeplánované výluky: 0",
          "10:00–10:59\nHavárie: 0\nNeplánované výluky: 0",
          "11:00–11:59\nHavárie: 0\nNeplánované výluky: 0",
          "12:00–12:59\nHavárie: 0\nNeplánované výluky: 0",
          "13:00–13:59\nHavárie: 0\nNeplánované výluky: 0",
          "14:00–14:59\nHavárie: 0\nNeplánované výluky: 2",
          "15:00–15:59\nHavárie: 0\nNeplánované výluky: 0",
          "16:00–16:59\nHavárie: 0\nNeplánované výluky: 0",
          "17:00–17:59\nHavárie: 0\nNeplánované výluky: 0",
          "18:00–18:59\nHavárie: 0\nNeplánované výluky: 0",
          "19:00–19:59\nHavárie: 0\nNeplánované výluky: 0",
          "20:00–20:59\nHavárie: 0\nNeplánované výluky: 0",
          "21:00–21:59\nHavárie: 1\nNeplánované výluky: 0",
          "22:00–22:59\nHavárie: 0\nNeplánované výluky: 0",
          "23:00–23:59\nHavárie: 0\nNeplánované výluky: 0",
          "pondělí\nHavárie: 0\nNeplánované výluky: 0",
          "úterý\nHavárie: 4\nNeplánované výluky: 0",
          "středa\nHavárie: 2\nNeplánované výluky: 2",
          "čtvrtek\nHavárie: 3\nNeplánované výluky: 0",
          "pátek\nHavárie: 4\nNeplánované výluky: 0",
          "sobota\nHavárie: 5\nNeplánované výluky: 0",
          "neděle\nHavárie: 6\nNeplánované výluky: 0",
          "29. 11.\nHavárie: 2",
          "30. 11.\nHavárie: 0"
        ],
        "hrefs": [
          "/",
          "/",
          "/obce",
          "/statistiky",
          "/netece-voda-co-delat",
          "/clanky",
          "/en/statistics",
          "/statistiky?dni=30",
          "/statistiky?dni=90",
          "/statistiky?dni=365",
          "/statistiky?dni=3650",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/zdroje",
          "/api/stats?dni=7",
          "/",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/kraje",
          "/prehledy",
          "/clanky",
          "/statistiky",
          "/netece-voda-co-delat",
          "/zdroje",
          "/llms.txt",
          "/soukromi",
          "/zdroje",
          "https://www.openstreetmap.org/copyright"
        ]
      },
      {
        "title": "Statistiky výpadků vody, proudu a tepla – kde a kdy | vypadlo.cz",
        "canonical": "https://vypadlo.cz/statistiky",
        "text": "vypadlo .cz Mapa Obce Statistiky Co dělat Články EN Kde a kdy vypadává voda, proud a teplo Průběžně sbíraná data ze všech sledovaných zdrojů. Po najetí na graf nebo řádek uvidíte přesná čísla. 7 dní 30 dní 90 dní rok vše Voda, proud a teplo v celém Česku Ze všech sledovaných zdrojů (vodárny, distributoři elektřiny, teplárny) za vybrané období, bez zrušených odstávek. Voda teď 1 3 poruchy 2 plánované 1 Elektřina teď 1 2 poruchy 1 plánované 1 Teplo 1 poruchy 1 plánované 0 Medián trvání poruchy 4 h všechny služby Obce s nejvíc výpadky Brno 2 Kladno 2 Plzeň 1 Praha 1 Všechny obce → Podle provozovatele BVK 2 PREdistribuce 1 Plzeňská teplárenská 1 ČEZ Distribuce 1 Středočeské vodárny 1 Přehled zdrojů → Hodina, kdy porucha začala 1 0 0 3 6 9 12 15 18 21 Den v týdnu 3 0 po út st čt pá so ne Praha a vodárny skupiny Veolia Podrobnější historie: havárie z přehledu PVK v Praze a výluky z mapy Veolie (Praha, střední Čechy, Plzeň, Zlín a další). Havárie celkem 12 S omezením dodávky 7 S cisternou 2 Neplánované výluky 5 Plánované výluky 9 Medián trvání 3,5 h havárie s omezením Mapa havárií v Praze Havárie podle městských částí Praha 10 5 Praha 5 2 Zobrazit jako tabulku Městská část Havárie S omezením dodávky Praha 10 5 3 Praha 5 2 0 Havárie podle částí obce Vinohrady 4 Ulice s nejvíc haváriemi Dykova 3 Ulice nejčastěji dotčené výlukami Dudkova 3 Beranových 1 Stejný název ulice v různých obcích se sčítá. Hodina začátku havárie nebo výluky Havárie Neplánované výluky 3 0 0 3 6 9 12 15 18 21 Zobrazit jako tabulku Hodina Havárie Neplánované výluky 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 3 0 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 2 15:00 0 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 1 0 22:00 0 0 23:00 0 0 Den v týdnu Havárie Neplánované výluky 6 3 0 po út st čt pá so ne Zobrazit jako tabulku Den Havárie Neplánované výluky pondělí 0 0 úterý 4 0 středa 2 2 čtvrtek 3 0 pátek 4 0 sobota 5 0 neděle 6 0 Nové havárie po dnech 2 1 0 29. 11. 30. 11. Zobrazit jako tabulku Den Nové havárie S omezením dodávky 2026-11-29 2 1 2026-11-30 0 0 Jak počítáme Poznámka první. Poznámka druhá. Data pro vlastní analýzu: /api/stats?dni=30 (JSON). Mapa výpadků Odstávky vody Výpadky proudu Výpadky tepla Obce Kraje Týdenní přehledy Články Statistiky Neteče voda – co dělat Zdroje dat Pro AI agenty Soukromí Neoficiální služba – neprovozuje ji žádná vodárna, distributor ani teplárna. Data průběžně přebíráme z veřejných přehledů provozovatelů ( přehled zdrojů ), adresy z RÚIAN (ČÚZK). Závazné jsou vždy informace vašeho provozovatele.",
        "tips": [
          "právě probíhá",
          "právě probíhá",
          "Brno\nvoda: 2 · proud: 0 · teplo: 0",
          "Kladno\nvoda: 1 · proud: 1 · teplo: 0",
          "Plzeň\nvoda: 0 · proud: 0 · teplo: 1",
          "Praha\nvoda: 0 · proud: 1 · teplo: 0",
          "BVK\n2",
          "PREdistribuce\n1",
          "Plzeňská teplárenská\n1",
          "ČEZ Distribuce\n1",
          "Středočeské vodárny\n1",
          "0:00–0:59\nPoruchy: 0",
          "1:00–1:59\nPoruchy: 0",
          "2:00–2:59\nPoruchy: 0",
          "3:00–3:59\nPoruchy: 0",
          "4:00–4:59\nPoruchy: 0",
          "5:00–5:59\nPoruchy: 0",
          "6:00–6:59\nPoruchy: 0",
          "7:00–7:59\nPoruchy: 0",
          "8:00–8:59\nPoruchy: 1",
          "9:00–9:59\nPoruchy: 1",
          "10:00–10:59\nPoruchy: 1",
          "11:00–11:59\nPoruchy: 0",
          "12:00–12:59\nPoruchy: 0",
          "13:00–13:59\nPoruchy: 0",
          "14:00–14:59\nPoruchy: 1",
          "15:00–15:59\nPoruchy: 0",
          "16:00–16:59\nPoruchy: 0",
          "17:00–17:59\nPoruchy: 0",
          "18:00–18:59\nPoruchy: 0",
          "19:00–19:59\nPoruchy: 0",
          "20:00–20:59\nPoruchy: 0",
          "21:00–21:59\nPoruchy: 0",
          "22:00–22:59\nPoruchy: 0",
          "23:00–23:59\nPoruchy: 0",
          "pondělí\nPoruchy: 3",
          "úterý\nPoruchy: 0",
          "středa\nPoruchy: 0",
          "čtvrtek\nPoruchy: 0",
          "pátek\nPoruchy: 0",
          "sobota\nPoruchy: 0",
          "neděle\nPoruchy: 1",
          "Praha 10\n5 havárií\nz toho s omezením dodávky: 3",
          "Praha 5\n2 havárie\nz toho s omezením dodávky: 0",
          "Vinohrady\n4 havárie\nz toho s omezením dodávky: 1",
          "Dykova\n3 havárie\nz toho s omezením dodávky: 2",
          "Dudkova\n3 výluky",
          "Beranových\n1 výluka",
          "0:00–0:59\nHavárie: 0\nNeplánované výluky: 0",
          "1:00–1:59\nHavárie: 0\nNeplánované výluky: 0",
          "2:00–2:59\nHavárie: 0\nNeplánované výluky: 0",
          "3:00–3:59\nHavárie: 0\nNeplánované výluky: 0",
          "4:00–4:59\nHavárie: 0\nNeplánované výluky: 0",
          "5:00–5:59\nHavárie: 0\nNeplánované výluky: 0",
          "6:00–6:59\nHavárie: 0\nNeplánované výluky: 0",
          "7:00–7:59\nHavárie: 0\nNeplánované výluky: 0",
          "8:00–8:59\nHavárie: 3\nNeplánované výluky: 0",
          "9:00–9:59\nHavárie: 0\nNeplánované výluky: 0",
          "10:00–10:59\nHavárie: 0\nNeplánované výluky: 0",
          "11:00–11:59\nHavárie: 0\nNeplánované výluky: 0",
          "12:00–12:59\nHavárie: 0\nNeplánované výluky: 0",
          "13:00–13:59\nHavárie: 0\nNeplánované výluky: 0",
          "14:00–14:59\nHavárie: 0\nNeplánované výluky: 2",
          "15:00–15:59\nHavárie: 0\nNeplánované výluky: 0",
          "16:00–16:59\nHavárie: 0\nNeplánované výluky: 0",
          "17:00–17:59\nHavárie: 0\nNeplánované výluky: 0",
          "18:00–18:59\nHavárie: 0\nNeplánované výluky: 0",
          "19:00–19:59\nHavárie: 0\nNeplánované výluky: 0",
          "20:00–20:59\nHavárie: 0\nNeplánované výluky: 0",
          "21:00–21:59\nHavárie: 1\nNeplánované výluky: 0",
          "22:00–22:59\nHavárie: 0\nNeplánované výluky: 0",
          "23:00–23:59\nHavárie: 0\nNeplánované výluky: 0",
          "pondělí\nHavárie: 0\nNeplánované výluky: 0",
          "úterý\nHavárie: 4\nNeplánované výluky: 0",
          "středa\nHavárie: 2\nNeplánované výluky: 2",
          "čtvrtek\nHavárie: 3\nNeplánované výluky: 0",
          "pátek\nHavárie: 4\nNeplánované výluky: 0",
          "sobota\nHavárie: 5\nNeplánované výluky: 0",
          "neděle\nHavárie: 6\nNeplánované výluky: 0",
          "29. 11.\nHavárie: 2",
          "30. 11.\nHavárie: 0"
        ],
        "hrefs": [
          "/",
          "/",
          "/obce",
          "/statistiky",
          "/netece-voda-co-delat",
          "/clanky",
          "/en/statistics",
          "/statistiky?dni=7",
          "/statistiky?dni=90",
          "/statistiky?dni=365",
          "/statistiky?dni=3650",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/zdroje",
          "/api/stats?dni=30",
          "/",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/kraje",
          "/prehledy",
          "/clanky",
          "/statistiky",
          "/netece-voda-co-delat",
          "/zdroje",
          "/llms.txt",
          "/soukromi",
          "/zdroje",
          "https://www.openstreetmap.org/copyright"
        ]
      },
      {
        "title": "Water, power and heating outage statistics – where and when | vypadlo.cz",
        "canonical": "https://vypadlo.cz/en/statistics",
        "text": "vypadlo .cz Map Towns Statistics What to do Articles CS Where and when water, power and heating fail Continuously collected data from all monitored sources. Hover over a chart or a row to see exact numbers. 7 days 30 days 90 days year all Water, power and heating across Czechia From all monitored sources (water companies, power distributors, heating plants) in the selected period, without cancelled shutdowns. Water now 1 2 faults 2 planned 0 Power 1 faults not tracked yet planned 1 Heating 1 faults 1 planned 0 Median fault duration 4 h all services Towns with most outages Brno 2 Plzeň 1 Praha 1 All towns → By operator BVK 2 PREdistribuce 1 Plzeňská teplárenská 1 Data sources → Hour the fault started 1 0 0 3 6 9 12 15 18 21 Day of the week 2 1 0 Mo Tu We Th Fr Sa Su Prague and Veolia water companies More detailed history: incidents from the PVK list in Prague and outages from the Veolia map (Prague, Central Bohemia, Plzeň, Zlín and more). Incidents in total 12 Affecting supply 7 With a tanker 2 Unplanned outages 5 Planned shutdowns 9 Median duration 3.5 h incidents affecting supply Map of incidents in Prague Incidents by district Praha 10 5 Praha 5 2 Show as a table District Incidents Affecting supply Praha 10 5 3 Praha 5 2 0 Incidents by neighbourhood Vinohrady 4 Streets with most incidents Dykova 3 Streets most often affected by outages Dudkova 3 Beranových 1 The same street name in different towns is counted together. Hour the incident or outage started Incidents Unplanned outages 3 0 0 3 6 9 12 15 18 21 Show as a table Hour Incidents Unplanned outages 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 3 0 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 2 15:00 0 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 1 0 22:00 0 0 23:00 0 0 Day of the week Incidents Unplanned outages 6 3 0 Mo Tu We Th Fr Sa Su Show as a table Day Incidents Unplanned outages Monday 0 0 Tuesday 4 0 Wednesday 2 2 Thursday 3 0 Friday 4 0 Saturday 5 0 Sunday 6 0 New incidents per day 2 1 0 29. 11. 30. 11. Show as a table Day New incidents Affecting supply 2026-11-29 2 1 2026-11-30 0 0 How we count Incidents come from the PVK list; the start is when an incident first appeared in the list (PVK refreshes it roughly every 30–60 minutes). Incidents already running when data collection started are counted, but not in start time and duration. Unplanned outages = supply interruptions from the Veolia map, with the start time given by the operator. Data for your own analysis: /api/stats?dni=3650 (JSON). Outage map Water outages Power outages Heating outages Towns Regions Weekly summaries Articles Statistics No water – what to do Data sources For AI agents Privacy Unofficial service – not run by any water, power or heating company. Data comes from public lists of the operators ( list of sources ); addresses from RÚIAN (ČÚZK). Your operator's information is always authoritative.",
        "tips": [
          "ongoing now",
          "Power sources publish only planned shutdowns.",
          "Brno\nwater: 2 · power: 0 · heating: 0",
          "Plzeň\nwater: 0 · power: 0 · heating: 1",
          "Praha\nwater: 0 · power: 1 · heating: 0",
          "BVK\n2",
          "PREdistribuce\n1",
          "Plzeňská teplárenská\n1",
          "0:00–0:59\nFaults: 0",
          "1:00–1:59\nFaults: 0",
          "2:00–2:59\nFaults: 0",
          "3:00–3:59\nFaults: 0",
          "4:00–4:59\nFaults: 0",
          "5:00–5:59\nFaults: 0",
          "6:00–6:59\nFaults: 0",
          "7:00–7:59\nFaults: 0",
          "8:00–8:59\nFaults: 1",
          "9:00–9:59\nFaults: 0",
          "10:00–10:59\nFaults: 1",
          "11:00–11:59\nFaults: 0",
          "12:00–12:59\nFaults: 0",
          "13:00–13:59\nFaults: 0",
          "14:00–14:59\nFaults: 1",
          "15:00–15:59\nFaults: 0",
          "16:00–16:59\nFaults: 0",
          "17:00–17:59\nFaults: 0",
          "18:00–18:59\nFaults: 0",
          "19:00–19:59\nFaults: 0",
          "20:00–20:59\nFaults: 0",
          "21:00–21:59\nFaults: 0",
          "22:00–22:59\nFaults: 0",
          "23:00–23:59\nFaults: 0",
          "Monday\nFaults: 2",
          "Tuesday\nFaults: 0",
          "Wednesday\nFaults: 0",
          "Thursday\nFaults: 0",
          "Friday\nFaults: 0",
          "Saturday\nFaults: 0",
          "Sunday\nFaults: 1",
          "Praha 10\n5 incidents\naffecting supply: 3",
          "Praha 5\n2 incidents\naffecting supply: 0",
          "Vinohrady\n4 incidents\naffecting supply: 1",
          "Dykova\n3 incidents\naffecting supply: 2",
          "Dudkova\n3 shutdowns",
          "Beranových\n1 shutdown",
          "0:00–0:59\nIncidents: 0\nUnplanned outages: 0",
          "1:00–1:59\nIncidents: 0\nUnplanned outages: 0",
          "2:00–2:59\nIncidents: 0\nUnplanned outages: 0",
          "3:00–3:59\nIncidents: 0\nUnplanned outages: 0",
          "4:00–4:59\nIncidents: 0\nUnplanned outages: 0",
          "5:00–5:59\nIncidents: 0\nUnplanned outages: 0",
          "6:00–6:59\nIncidents: 0\nUnplanned outages: 0",
          "7:00–7:59\nIncidents: 0\nUnplanned outages: 0",
          "8:00–8:59\nIncidents: 3\nUnplanned outages: 0",
          "9:00–9:59\nIncidents: 0\nUnplanned outages: 0",
          "10:00–10:59\nIncidents: 0\nUnplanned outages: 0",
          "11:00–11:59\nIncidents: 0\nUnplanned outages: 0",
          "12:00–12:59\nIncidents: 0\nUnplanned outages: 0",
          "13:00–13:59\nIncidents: 0\nUnplanned outages: 0",
          "14:00–14:59\nIncidents: 0\nUnplanned outages: 2",
          "15:00–15:59\nIncidents: 0\nUnplanned outages: 0",
          "16:00–16:59\nIncidents: 0\nUnplanned outages: 0",
          "17:00–17:59\nIncidents: 0\nUnplanned outages: 0",
          "18:00–18:59\nIncidents: 0\nUnplanned outages: 0",
          "19:00–19:59\nIncidents: 0\nUnplanned outages: 0",
          "20:00–20:59\nIncidents: 0\nUnplanned outages: 0",
          "21:00–21:59\nIncidents: 1\nUnplanned outages: 0",
          "22:00–22:59\nIncidents: 0\nUnplanned outages: 0",
          "23:00–23:59\nIncidents: 0\nUnplanned outages: 0",
          "Monday\nIncidents: 0\nUnplanned outages: 0",
          "Tuesday\nIncidents: 4\nUnplanned outages: 0",
          "Wednesday\nIncidents: 2\nUnplanned outages: 2",
          "Thursday\nIncidents: 3\nUnplanned outages: 0",
          "Friday\nIncidents: 4\nUnplanned outages: 0",
          "Saturday\nIncidents: 5\nUnplanned outages: 0",
          "Sunday\nIncidents: 6\nUnplanned outages: 0",
          "29. 11.\nIncidents: 2",
          "30. 11.\nIncidents: 0"
        ],
        "hrefs": [
          "/en/",
          "/en/",
          "/en/towns",
          "/en/statistics",
          "/en/no-water-what-to-do",
          "/en/articles",
          "/statistiky",
          "/en/statistics?dni=7",
          "/en/statistics?dni=30",
          "/en/statistics?dni=90",
          "/en/statistics?dni=365",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/sources",
          "/api/stats?dni=3650",
          "/en/",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/regions",
          "/en/summaries",
          "/en/articles",
          "/en/statistics",
          "/en/no-water-what-to-do",
          "/en/sources",
          "/llms.txt",
          "/en/privacy",
          "/en/sources",
          "https://www.openstreetmap.org/copyright"
        ]
      },
      {
        "title": "Water, power and heating outage statistics – where and when | vypadlo.cz",
        "canonical": "https://vypadlo.cz/en/statistics",
        "text": "vypadlo .cz Map Towns Statistics What to do Articles CS Where and when water, power and heating fail Continuously collected data from all monitored sources. Hover over a chart or a row to see exact numbers. 7 days 30 days 90 days year all Data collection is just starting. The statistics will fill in over time. Prague and Veolia water companies More detailed history: incidents from the PVK list in Prague and outages from the Veolia map (Prague, Central Bohemia, Plzeň, Zlín and more). Incidents in total 0 Affecting supply 0 With a tanker 0 Unplanned outages 0 Planned shutdowns 0 Median duration – incidents affecting supply Map of incidents in Prague Incidents by district Praha 10 5 Praha 5 2 Show as a table District Incidents Affecting supply Praha 10 5 3 Praha 5 2 0 Incidents by neighbourhood Vinohrady 4 Streets with most incidents Dykova 3 Streets most often affected by outages Dudkova 3 Beranových 1 The same street name in different towns is counted together. Hour the incident or outage started Incidents Unplanned outages 3 0 0 3 6 9 12 15 18 21 Show as a table Hour Incidents Unplanned outages 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 3 0 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 2 15:00 0 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 1 0 22:00 0 0 23:00 0 0 Day of the week Incidents Unplanned outages 6 3 0 Mo Tu We Th Fr Sa Su Show as a table Day Incidents Unplanned outages Monday 0 0 Tuesday 4 0 Wednesday 2 2 Thursday 3 0 Friday 4 0 Saturday 5 0 Sunday 6 0 New incidents per day 2 1 0 29. 11. 30. 11. Show as a table Day New incidents Affecting supply 2026-11-29 2 1 2026-11-30 0 0 How we count Incidents come from the PVK list; the start is when an incident first appeared in the list (PVK refreshes it roughly every 30–60 minutes). Incidents already running when data collection started are counted, but not in start time and duration. Unplanned outages = supply interruptions from the Veolia map, with the start time given by the operator. Data for your own analysis: /api/stats?dni=90 (JSON). Outage map Water outages Power outages Heating outages Towns Regions Weekly summaries Articles Statistics No water – what to do Data sources For AI agents Privacy Unofficial service – not run by any water, power or heating company. Data comes from public lists of the operators ( list of sources ); addresses from RÚIAN (ČÚZK). Your operator's information is always authoritative.",
        "tips": [
          "Praha 10\n5 incidents\naffecting supply: 3",
          "Praha 5\n2 incidents\naffecting supply: 0",
          "Vinohrady\n4 incidents\naffecting supply: 1",
          "Dykova\n3 incidents\naffecting supply: 2",
          "Dudkova\n3 shutdowns",
          "Beranových\n1 shutdown",
          "0:00–0:59\nIncidents: 0\nUnplanned outages: 0",
          "1:00–1:59\nIncidents: 0\nUnplanned outages: 0",
          "2:00–2:59\nIncidents: 0\nUnplanned outages: 0",
          "3:00–3:59\nIncidents: 0\nUnplanned outages: 0",
          "4:00–4:59\nIncidents: 0\nUnplanned outages: 0",
          "5:00–5:59\nIncidents: 0\nUnplanned outages: 0",
          "6:00–6:59\nIncidents: 0\nUnplanned outages: 0",
          "7:00–7:59\nIncidents: 0\nUnplanned outages: 0",
          "8:00–8:59\nIncidents: 3\nUnplanned outages: 0",
          "9:00–9:59\nIncidents: 0\nUnplanned outages: 0",
          "10:00–10:59\nIncidents: 0\nUnplanned outages: 0",
          "11:00–11:59\nIncidents: 0\nUnplanned outages: 0",
          "12:00–12:59\nIncidents: 0\nUnplanned outages: 0",
          "13:00–13:59\nIncidents: 0\nUnplanned outages: 0",
          "14:00–14:59\nIncidents: 0\nUnplanned outages: 2",
          "15:00–15:59\nIncidents: 0\nUnplanned outages: 0",
          "16:00–16:59\nIncidents: 0\nUnplanned outages: 0",
          "17:00–17:59\nIncidents: 0\nUnplanned outages: 0",
          "18:00–18:59\nIncidents: 0\nUnplanned outages: 0",
          "19:00–19:59\nIncidents: 0\nUnplanned outages: 0",
          "20:00–20:59\nIncidents: 0\nUnplanned outages: 0",
          "21:00–21:59\nIncidents: 1\nUnplanned outages: 0",
          "22:00–22:59\nIncidents: 0\nUnplanned outages: 0",
          "23:00–23:59\nIncidents: 0\nUnplanned outages: 0",
          "Monday\nIncidents: 0\nUnplanned outages: 0",
          "Tuesday\nIncidents: 4\nUnplanned outages: 0",
          "Wednesday\nIncidents: 2\nUnplanned outages: 2",
          "Thursday\nIncidents: 3\nUnplanned outages: 0",
          "Friday\nIncidents: 4\nUnplanned outages: 0",
          "Saturday\nIncidents: 5\nUnplanned outages: 0",
          "Sunday\nIncidents: 6\nUnplanned outages: 0",
          "29. 11.\nIncidents: 2",
          "30. 11.\nIncidents: 0"
        ],
        "hrefs": [
          "/en/",
          "/en/",
          "/en/towns",
          "/en/statistics",
          "/en/no-water-what-to-do",
          "/en/articles",
          "/statistiky",
          "/en/statistics?dni=7",
          "/en/statistics?dni=30",
          "/en/statistics?dni=365",
          "/en/statistics?dni=3650",
          "/api/stats?dni=90",
          "/en/",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/regions",
          "/en/summaries",
          "/en/articles",
          "/en/statistics",
          "/en/no-water-what-to-do",
          "/en/sources",
          "/llms.txt",
          "/en/privacy",
          "/en/sources",
          "https://www.openstreetmap.org/copyright"
        ]
      }
    ];
    const txt2 = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, "\u00a0").replace(/\s+/g, " ").trim();
    for (const [i, [lang, stats]] of variants.entries()) {
      const h = await statsPage({ origin: "https://vypadlo.cz", stats, lang }).text();
      const main = h.slice(h.indexOf("<body>"));
      const got = { title: /<title>([^<]*)<\/title>/.exec(h)[1], canonical: /<link rel="canonical" href="([^"]+)"/.exec(h)[1], text: txt2(main), tips: [...main.matchAll(/(?:data-tip|title)="([^"]*)"/g)].map((m) => m[1]), hrefs: [...main.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((x) => !x.startsWith("#")) };
      assert.deepEqual(got, expected[i], `varianta ${i + 1} (${lang})`);
      assert.match(h, new RegExp(`<meta property="og:image" content="https://vypadlo\\.cz/${lang === "en" ? "og-en" : "og"}\\.jpg">`), `og:image varianty ${i + 1}`);
    }
  };

  strong.ostats = async (t) => {
    const { computeOutageStats } = await import("../src/history.js");
    const R = (over) => ({ provider: "bvk", utility: "voda", kind: "porucha", status: "ukoncena", obec: "Brno", start: "2026-11-30T08:00", first_seen: "2026-11-30T07:00:00Z", ended_at: null, ...over });
    const rows = [
      R({ ended_at: "2026-11-30T11:00:00Z" }), // pondělí 8:00, trvala 4 h (8:00 místního = 7:00 UTC)
      R({ status: "probiha", start: "2026-11-30T10:00", first_seen: "2026-11-30T09:00:00Z" }),
      R({ provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", start: "2026-12-01T08:00" }), // plánovaná: jen v součtech, ne v hodinách
      R({ status: "zrusena", obec: "Zrušená" }), // zrušené se nepočítají
      R({ provider: "pltep", utility: "teplo", obec: "Plzeň", start: "2026-11-01T00:59", first_seen: "2026-10-31T23:00:00Z" }), // minutu před obdobím (od 1:00 místního)
      R({ provider: "pltep", utility: "teplo", obec: "Plzeň", start: "2026-11-01T01:00", first_seen: "2026-11-01T00:00:00Z", ended_at: "2026-11-01T03:00:00Z" }), // přesně od začátku období
      R({ provider: "km", start: null, first_seen: "2026-11-15T10:30:00Z", ended_at: "2026-11-15T14:30:00Z", obec: "Kroměříž" }), // bez začátku: od prvního výskytu (11:30 místního)
      R({ provider: "smvak", obec: "Ostrava", start: "2026-12-10T00:00", first_seen: "2026-12-10T09:20:00Z", ended_at: "2026-12-10T12:20:00Z" }), // jen datum: hodina a trvání od prvního výskytu
      R({ provider: "smvak", obec: "Ostrava", start: "2026-12-11T00:00", first_seen: "2026-12-11T23:30:00Z", ended_at: "2026-12-12T01:30:00Z" }), // první výskyt už další den místního času: platí půlnoc
      R({ provider: "smvak", obec: "Ostrava", start: "2026-12-12T00:00", first_seen: "2026-12-11T23:30:00Z", ended_at: "2026-12-12T00:30:00Z" }), // první výskyt 0:30 (do 0:59): platí půlnoc
      R({ provider: "vas", obec: null, ended_at: "2026-11-30T07:00:00Z" }), // konec před začátkem: bez trvání
      R({ provider: "vas", obec: null, start: "2026-12-20T08:00", first_seen: "2026-12-20T07:00:00Z", ended_at: "2027-03-01T08:00:00Z" }), // přes 60 dní: bez trvání
      R({ provider: "x", utility: "plyn", kind: "kvalita", status: "probiha", obec: "Brno", start: "2026-11-27T22:30", first_seen: "2026-11-27T21:30:00Z" }),
    ];
    const s = computeOutageStats(rows, { since: new Date("2026-11-01T00:00:00Z") });
    assert.equal(s.celkem, 11);
    assert.deepEqual(s.sluzby, {
      voda: { celkem: 8, poruchy: 8, planovane: 0, ted: 1 },
      elektrina: { celkem: 1, poruchy: 0, planovane: 1, ted: 0 },
      teplo: { celkem: 1, poruchy: 1, planovane: 0, ted: 0 },
      plyn: { celkem: 1, poruchy: 1, planovane: 0, ted: 1 },
    });
    assert.deepEqual(s.provozovatele, [["smvak", 3], ["bvk", 2], ["vas", 2], ["pre", 1], ["pltep", 1], ["km", 1], ["x", 1]].map(([provider, pocet]) => ({ provider, pocet })));
    assert.deepEqual(s.obce, [
      { nazev: "Brno", celkem: 3, voda: 2, elektrina: 0, teplo: 0, plyn: 1 },
      { nazev: "Ostrava", celkem: 3, voda: 3, elektrina: 0, teplo: 0 },
      { nazev: "Kroměříž", celkem: 1, voda: 1, elektrina: 0, teplo: 0 },
      { nazev: "Plzeň", celkem: 1, voda: 0, elektrina: 0, teplo: 1 },
      { nazev: "Praha", celkem: 1, voda: 0, elektrina: 1, teplo: 0 },
    ]);
    assert.deepEqual(s.hodiny, [2, 1, 0, 0, 0, 0, 0, 0, 3, 0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
    assert.deepEqual(s.dny, [3, 0, 0, 1, 2, 1, 3]); // po–ne; trvání 1,5 3 3 4 4 26,5 h -> medián (horní) 4
    assert.equal(s.medianTrvaniPoruchHodin, 4);
    // bez ukončených poruch není medián; since chybí = bez omezení období
    const none = computeOutageStats([R({ status: "probiha", first_seen: "2020-01-01T00:00:00Z", start: "2020-01-01T08:00" })]);
    assert.deepEqual([none.celkem, none.medianTrvaniPoruchHodin], [1, null]);
    // žebříček obcí se ořízne na 20
    const many = Array.from({ length: 22 }, (_, i) => R({ obec: `Obec ${String.fromCharCode(97 + (i % 26))}`, kind: "planovana", status: "planovana" }));
    const m = computeOutageStats(many, { since: new Date("2026-11-01T00:00:00Z") });
    assert.equal(m.obce.length, 20);
    assert.equal(m.celkem, 22);
    // medián sudého počtu je horní ze dvou prostředních, zaokrouhlený na desetinu
    const two = computeOutageStats([R({ ended_at: "2026-11-30T09:00:00Z" }), R({ ended_at: "2026-11-30T09:20:00Z" })], { since: new Date("2026-11-01T00:00:00Z") });
    assert.equal(two.medianTrvaniPoruchHodin, 2.3); // 2 h a 2,33 h
    // jen ukončené poruchy s rozumným trváním (0 < h < 60 dní) vstupují do mediánu
    const since = { since: new Date("2026-11-01T00:00:00Z") };
    const ended = (h, over = {}) => R({ ended_at: new Date(Date.parse("2026-11-30T07:00:00Z") + h * 3600000).toISOString(), ...over }); // začátek 8:00 místního = 7:00 UTC
    assert.equal(computeOutageStats([ended(2), ended(-1), ended(-1)], since).medianTrvaniPoruchHodin, 2, "konec před začátkem se nepočítá");
    assert.equal(computeOutageStats([ended(2), ended(24 * 60), ended(24 * 60)], since).medianTrvaniPoruchHodin, 2, "přesně 60 dní už ne");
    assert.equal(computeOutageStats([ended(2), ended(24 * 60 - 1), ended(24 * 60 - 1)], since).medianTrvaniPoruchHodin, 1439, "těsně pod 60 dní ano");
    assert.equal(computeOutageStats([ended(2, { status: "probiha" }), ended(3), ended(4), ended(0.5, { status: "probiha" })], since).medianTrvaniPoruchHodin, 4, "probíhající (i s ended_at) a bez ended_at se nepočítají");
    assert.equal(computeOutageStats([R({ status: "ukoncena", ended_at: null })], since).medianTrvaniPoruchHodin, null);
    // jen datum a první výskyt přesně 0:59 místního: platí půlnoc ze zdroje (hranice)
    const edge = computeOutageStats([R({ start: "2026-12-13T00:00", first_seen: "2026-12-12T23:59:00Z" })], since);
    assert.deepEqual([edge.hodiny[0], edge.hodiny[1]], [1, 0]);
    const edge2 = computeOutageStats([R({ start: "2026-12-13T00:00", first_seen: "2026-12-13T00:00:00Z" })], since);
    assert.deepEqual([edge2.hodiny[0], edge2.hodiny[1]], [0, 1]); // 1:00 místního: už od prvního výskytu
    // …a trvání se tam počítá od půlnoci zdroje (2 h), ne od prvního výskytu (1 h)
    assert.equal(computeOutageStats([R({ start: "2026-12-13T00:00", first_seen: "2026-12-12T23:59:00Z", ended_at: "2026-12-13T01:00:00Z" })], since).medianTrvaniPoruchHodin, 2);
    assert.equal(computeOutageStats([R({ start: "2026-12-13T00:00", first_seen: "2026-12-13T00:00:00Z", ended_at: "2026-12-13T01:00:00Z" })], since).medianTrvaniPoruchHodin, 1);
  };

  strong.widget = async (t) => {
    const { townWidget } = await import("../src/towns.js");
    const town = { obec: "Brno", slug: "brno" };
    const R = (over) => ({ id: 5, utility: "voda", kind: "porucha", status: "probiha", place: "Pohankova · Brno", obec: "Brno", start: "2026-11-30T08:00", end_est: "2026-11-30T15:00", first_seen: "2026-11-30T07:00:00Z", ...over });
    const rows = [
      R({ id: 1, status: "planovana", kind: "planovana", utility: "elektrina", place: "Lipová · Brno", start: "2026-12-02T08:00", end_est: "2026-12-02T12:00" }),
      R({ id: 2 }),
      R({ id: 3, utility: "teplo", place: null, end_est: null }),
      R({ id: 4, status: "planovana", kind: "planovana", place: "Dubová <b>& Co</b>", start: null, end_est: null }),
      R({ id: 8, status: "ukoncena" }),
    ];
    const many = Array.from({ length: 9 }, (_, i) => R({ id: 20 + i, place: "Ulice " + i + " · Brno" }));
    const cases = [
      ["cs: běžící, pak plánované, ukončené mimo", () => townWidget({ origin: "https://vypadlo.cz", town, rows })],
      ["en", () => townWidget({ origin: "https://vypadlo.cz", town, rows, lang: "en" })],
      ["prázdno cs", () => townWidget({ origin: "https://vypadlo.cz", town, rows: [R({ status: "ukoncena" })] })],
      ["prázdno en", () => townWidget({ origin: "https://vypadlo.cz", town, rows: [], lang: "en" })],
      ["nejvýš 6 položek", () => townWidget({ origin: "https://vypadlo.cz", town, rows: many })],
    ];
    const expected = [
      {
        "title": "Výpadky – Brno",
        "robots": "noindex",
        "text": "Výpadky vody, proudu a tepla – Brno Voda Pohankova · Brno probíhá · konec 30. 11. 15:00 Teplo Brno probíhá Voda Dubová &lt;b&gt;&amp; Co&lt;/b&gt; ? – ? Elektřina Lipová · Brno 2. 12. 08:00 – 2. 12. 12:00 Všechny výpadky a upozornění na vaši adresu · vypadlo.cz",
        "hrefs": [
          "https://vypadlo.cz/vypadek/2-pohankova-brno",
          "https://vypadlo.cz/vypadek/3-brno",
          "https://vypadlo.cz/vypadek/4-dubova-b-co-b",
          "https://vypadlo.cz/vypadek/1-lipova-brno",
          "https://vypadlo.cz/obec/brno"
        ],
        "headers": {
          "X-Embeddable": "1",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=120"
        }
      },
      {
        "title": "Outages – Brno",
        "robots": "noindex",
        "text": "Water, power and heating outages – Brno Water Pohankova · Brno ongoing · end 30 Nov 15:00 Heating Brno ongoing Water Dubová &lt;b&gt;&amp; Co&lt;/b&gt; ? – ? Power Lipová · Brno 2 Dec 08:00 – 2 Dec 12:00 All outages and alerts for your address · vypadlo.cz",
        "hrefs": [
          "https://vypadlo.cz/en/outage/2-pohankova-brno",
          "https://vypadlo.cz/en/outage/3-brno",
          "https://vypadlo.cz/en/outage/4-dubova-b-co-b",
          "https://vypadlo.cz/en/outage/1-lipova-brno",
          "https://vypadlo.cz/en/town/brno"
        ],
        "headers": {
          "X-Embeddable": "1",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=120"
        }
      },
      {
        "title": "Výpadky – Brno",
        "robots": "noindex",
        "text": "Výpadky vody, proudu a tepla – Brno Teď není hlášený žádný výpadek ani plánovaná odstávka. Všechny výpadky a upozornění na vaši adresu · vypadlo.cz",
        "hrefs": [
          "https://vypadlo.cz/obec/brno"
        ],
        "headers": {
          "X-Embeddable": "1",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=120"
        }
      },
      {
        "title": "Outages – Brno",
        "robots": "noindex",
        "text": "Water, power and heating outages – Brno No outage or planned shutdown is reported right now. All outages and alerts for your address · vypadlo.cz",
        "hrefs": [
          "https://vypadlo.cz/en/town/brno"
        ],
        "headers": {
          "X-Embeddable": "1",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=120"
        }
      },
      {
        "title": "Výpadky – Brno",
        "robots": "noindex",
        "text": "Výpadky vody, proudu a tepla – Brno Voda Ulice 0 · Brno probíhá · konec 30. 11. 15:00 Voda Ulice 1 · Brno probíhá · konec 30. 11. 15:00 Voda Ulice 2 · Brno probíhá · konec 30. 11. 15:00 Voda Ulice 3 · Brno probíhá · konec 30. 11. 15:00 Voda Ulice 4 · Brno probíhá · konec 30. 11. 15:00 Voda Ulice 5 · Brno probíhá · konec 30. 11. 15:00 Všechny výpadky a upozornění na vaši adresu · vypadlo.cz",
        "hrefs": [
          "https://vypadlo.cz/vypadek/20-ulice-0-brno",
          "https://vypadlo.cz/vypadek/21-ulice-1-brno",
          "https://vypadlo.cz/vypadek/22-ulice-2-brno",
          "https://vypadlo.cz/vypadek/23-ulice-3-brno",
          "https://vypadlo.cz/vypadek/24-ulice-4-brno",
          "https://vypadlo.cz/vypadek/25-ulice-5-brno",
          "https://vypadlo.cz/obec/brno"
        ],
        "headers": {
          "X-Embeddable": "1",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=120"
        }
      }
    ];
    assert.equal(cases.length, expected.length);
    const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
    const facts = (h) => {
      const b = h.includes("<body") ? h.slice(h.indexOf("<body")) : h;
      return {
        title: /<title>([^<]*)<\/title>/.exec(h)?.[1],
        desc: /<meta name="description" content="([^"]*)"/.exec(h)?.[1],
        canonical: /<link rel="canonical" href="([^"]+)"/.exec(h)?.[1],
        robots: /<meta name="robots" content="([^"]+)"/.exec(h)?.[1],
        text: strip(b).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, "\u00a0").replace(/\s+/g, " ").trim(),
        hrefs: [...strip(b).matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((x) => !x.startsWith("#")),
      };
    };
    for (const [i, [name, f]] of cases.entries()) {
      const r = await f();
      const got = { ...facts(await r.text()), headers: Object.fromEntries(["X-Embeddable","Content-Type","Cache-Control"].map((k) => [k, r.headers.get(k)])) };
      assert.deepEqual(JSON.parse(JSON.stringify(got)), expected[i], name);
    }
    // třída položky podle stavu (barevný proužek): běžící „out“, plánované „plan“
    const html = await townWidget({ origin: "https://vypadlo.cz", town, rows }).text();
    assert.deepEqual([...html.matchAll(/<li class="(\w+)"/g)].map((m) => m[1]), ["out", "out", "plan", "plan"]);
  };

  strong.regions = async (t) => {
    const { regionPage, regionsPage } = await import("../src/towns.js");
    const { KRAJ_BY_SLUG } = await import("../src/kraje.js");
    const R = (over) => ({ id: 1, uid: "a", provider: "cezd", utility: "elektrina", kind: "planovana", status: "planovana", place: "Lipovská · Jeseník", obec: "Jeseník", start: "2026-12-01T08:00", end_est: "2026-12-01T12:00", first_seen: "2026-11-30T10:00:00Z", addresses_count: 3, streets: "[]", kraj: "olomoucky-kraj", ...over });
    const rows = [
      R({ id: 1 }),
      R({ id: 2, status: "probiha", kind: "porucha", utility: "voda", place: "Lesní · Šumperk", obec: "Šumperk", start: "2026-11-30T08:00" }),
      R({ id: 3, status: "probiha", kind: "porucha", utility: "voda", place: "Polní · Šumperk", obec: "Šumperk", start: "2026-11-30T09:00" }),
      R({ id: 4, status: "probiha", kind: "porucha", utility: "teplo", place: "Hanácká · Olomouc", obec: "Olomouc", start: "2026-11-30T10:00" }),
      R({ id: 5, status: "ukoncena", kind: "porucha", utility: "voda", place: "Stará · Prostějov", obec: "Prostějov", start: "2026-11-20T08:00", ended_at: "2026-11-20T12:00:00Z" }),
      R({ id: 6, status: "planovana", place: "Vedlejší · Ostrava", obec: "Ostrava", kraj: "moravskoslezsky-kraj" }),
      R({ id: 7, status: "probiha", kind: "porucha", utility: "voda", place: "Jiná · Brno", obec: "Brno", kraj: "jihomoravsky-kraj" }),
      R({ id: 8, status: "planovana", place: "Bez kraje", obec: "Nikde", kraj: null }),
    ];
    const o = "https://vypadlo.cz";
    const cases = [
      ["kraj cs", () => regionPage({ origin: o, kraj: KRAJ_BY_SLUG.get("olomoucky-kraj"), rows })],
      ["kraj en", () => regionPage({ origin: o, lang: "en", kraj: KRAJ_BY_SLUG.get("olomoucky-kraj"), rows })],
      ["kraj bez výpadků", () => regionPage({ origin: o, kraj: KRAJ_BY_SLUG.get("zlinsky-kraj"), rows })],
      ["kraj jen plánované en", () => regionPage({ origin: o, lang: "en", kraj: KRAJ_BY_SLUG.get("moravskoslezsky-kraj"), rows })],
      ["přehled cs", () => regionsPage({ origin: o, rows })],
      ["přehled en", () => regionsPage({ origin: o, lang: "en", rows })],
    ];
    const expected = [
      {
        "title": "Aktuální výpadky vody, proudu a tepla v Olomouckém kraji | vypadlo.cz",
        "desc": "Kde v Olomouckém kraji neteče voda, nejde proud nebo netopí topení: aktuální havárie a plánované odstávky, předpokládaný konec, mapa a upozornění na vaši adresu zdarma.",
        "canonical": "https://vypadlo.cz/kraj/olomoucky-kraj",
        "robots": "index, follow",
        "text": "Mapa › Kraje › Olomoucký kraj Olomoucký kraj: teď 3 výpadky Plánováno: 1 (elektřina 1). Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku. Adresa Zkontrolovat adresu Šumperk (2) · Jeseník (1) · Olomouc (1) Probíhá teď Výpadek tepla: Hanácká · Olomouc od 30. 11. 10:00 · konec 1. 12. 12:00 · 3 adresy · Olomouc Výpadek vody: Polní · Šumperk od 30. 11. 09:00 · konec 1. 12. 12:00 · 3 adresy · Šumperk Výpadek vody: Lesní · Šumperk od 30. 11. 08:00 · konec 1. 12. 12:00 · 3 adresy · Šumperk Plánované odstávky úterý 1. 12. (1) Plánovaná odstávka elektřiny: Lipovská · Jeseník 1. 12. 08:00 – 1. 12. 12:00 · 3 adresy · Jeseník Skončilo za posledních 30 dní Výpadek vody: Stará · Prostějov skončilo 20. 11. 2026 13:00 · 3 adresy · Prostějov Další kraje Jihočeský kraj · Jihomoravský kraj · Karlovarský kraj · Kraj Vysočina · Královéhradecký kraj · Liberecký kraj · Moravskoslezský kraj · Pardubický kraj · Plzeňský kraj · Praha · Středočeský kraj · Ústecký kraj · Zlínský kraj Výpadky vody · Výpadky proudu · Výpadky tepla · Všechny obce · Kraje · Týdenní přehledy",
        "hrefs": [
          "/",
          "/kraje",
          "/obec/sumperk",
          "/obec/jesenik",
          "/obec/olomouc",
          "/vypadek/4-hanacka-olomouc",
          "/obec/olomouc",
          "/vypadek/3-polni-sumperk",
          "/obec/sumperk",
          "/vypadek/2-lesni-sumperk",
          "/obec/sumperk",
          "/vypadek/1-lipovska-jesenik",
          "/obec/jesenik",
          "/vypadek/5-stara-prostejov",
          "/obec/prostejov",
          "/kraj/jihocesky-kraj",
          "/kraj/jihomoravsky-kraj",
          "/kraj/karlovarsky-kraj",
          "/kraj/kraj-vysocina",
          "/kraj/kralovehradecky-kraj",
          "/kraj/liberecky-kraj",
          "/kraj/moravskoslezsky-kraj",
          "/kraj/pardubicky-kraj",
          "/kraj/plzensky-kraj",
          "/kraj/praha",
          "/kraj/stredocesky-kraj",
          "/kraj/ustecky-kraj",
          "/kraj/zlinsky-kraj",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/kraje",
          "/prehledy"
        ]
      },
      {
        "title": "Water, power and heating outages in the Olomouc Region – current and planned | vypadlo.cz",
        "desc": "Where the water, power or heating is off in the Olomouc Region: current faults and planned shutdowns, estimated end, map and free alerts for your address.",
        "canonical": "https://vypadlo.cz/en/region/olomoucky-kraj",
        "robots": "index, follow",
        "text": "Map › Regions › Olomouc Region Olomouc Region: 3 outages now Planned: 1. Unofficial overview from operators&#39; data; the region is derived from the outage location. Address Check address Šumperk (2) · Jeseník (1) · Olomouc (1) Ongoing now Heating outage: Hanácká · Olomouc since 30 Nov 10:00 · end 1 Dec 12:00 · 3 addresses · Olomouc Water outage: Polní · Šumperk since 30 Nov 09:00 · end 1 Dec 12:00 · 3 addresses · Šumperk Water outage: Lesní · Šumperk since 30 Nov 08:00 · end 1 Dec 12:00 · 3 addresses · Šumperk Planned shutdowns Tuesday 1 Dec (1) Planned power shutdown: Lipovská · Jeseník 1 Dec 08:00 – 1 Dec 12:00 · 3 addresses · Jeseník Ended in the last 30 days Water outage: Stará · Prostějov ended 20 Nov 2026, 13:00 · 3 addresses · Prostějov Other regions South Bohemian Region · South Moravian Region · Karlovy Vary Region · Vysočina Region · Hradec Králové Region · Liberec Region · Moravian-Silesian Region · Pardubice Region · Pilsen Region · Prague · Central Bohemian Region · Ústí nad Labem Region · Zlín Region Water outages · Power outages · Heating outages · All towns · Regions · Weekly summaries",
        "hrefs": [
          "/en/",
          "/en/regions",
          "/en/town/sumperk",
          "/en/town/jesenik",
          "/en/town/olomouc",
          "/en/outage/4-hanacka-olomouc",
          "/en/town/olomouc",
          "/en/outage/3-polni-sumperk",
          "/en/town/sumperk",
          "/en/outage/2-lesni-sumperk",
          "/en/town/sumperk",
          "/en/outage/1-lipovska-jesenik",
          "/en/town/jesenik",
          "/en/outage/5-stara-prostejov",
          "/en/town/prostejov",
          "/en/region/jihocesky-kraj",
          "/en/region/jihomoravsky-kraj",
          "/en/region/karlovarsky-kraj",
          "/en/region/kraj-vysocina",
          "/en/region/kralovehradecky-kraj",
          "/en/region/liberecky-kraj",
          "/en/region/moravskoslezsky-kraj",
          "/en/region/pardubicky-kraj",
          "/en/region/plzensky-kraj",
          "/en/region/praha",
          "/en/region/stredocesky-kraj",
          "/en/region/ustecky-kraj",
          "/en/region/zlinsky-kraj",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/regions",
          "/en/summaries"
        ]
      },
      {
        "title": "Aktuální výpadky vody, proudu a tepla ve Zlínském kraji | vypadlo.cz",
        "desc": "Kde ve Zlínském kraji neteče voda, nejde proud nebo netopí topení: aktuální havárie a plánované odstávky, předpokládaný konec, mapa a upozornění na vaši adresu zdarma.",
        "canonical": "https://vypadlo.cz/kraj/zlinsky-kraj",
        "robots": "index, follow",
        "text": "Mapa › Kraje › Zlínský kraj Zlínský kraj: teď žádný hlášený výpadek Plánováno: 0. Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku. Adresa Zkontrolovat adresu Probíhá teď Teď není hlášený žádný výpadek. Plánované odstávky Žádná plánovaná odstávka není ohlášená. Skončilo za posledních 30 dní Zatím nic. Další kraje Jihočeský kraj · Jihomoravský kraj · Karlovarský kraj · Kraj Vysočina · Královéhradecký kraj · Liberecký kraj · Moravskoslezský kraj · Olomoucký kraj · Pardubický kraj · Plzeňský kraj · Praha · Středočeský kraj · Ústecký kraj Výpadky vody · Výpadky proudu · Výpadky tepla · Všechny obce · Kraje · Týdenní přehledy",
        "hrefs": [
          "/",
          "/kraje",
          "/kraj/jihocesky-kraj",
          "/kraj/jihomoravsky-kraj",
          "/kraj/karlovarsky-kraj",
          "/kraj/kraj-vysocina",
          "/kraj/kralovehradecky-kraj",
          "/kraj/liberecky-kraj",
          "/kraj/moravskoslezsky-kraj",
          "/kraj/olomoucky-kraj",
          "/kraj/pardubicky-kraj",
          "/kraj/plzensky-kraj",
          "/kraj/praha",
          "/kraj/stredocesky-kraj",
          "/kraj/ustecky-kraj",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/kraje",
          "/prehledy"
        ]
      },
      {
        "title": "Water, power and heating outages in the Moravian-Silesian Region – current and planned | vypadlo.cz",
        "desc": "Where the water, power or heating is off in the Moravian-Silesian Region: current faults and planned shutdowns, estimated end, map and free alerts for your address.",
        "canonical": "https://vypadlo.cz/en/region/moravskoslezsky-kraj",
        "robots": "index, follow",
        "text": "Map › Regions › Moravian-Silesian Region Moravian-Silesian Region: no outage reported right now Planned: 1. Unofficial overview from operators&#39; data; the region is derived from the outage location. Address Check address Ostrava (1) Ongoing now No outage is reported right now. Planned shutdowns Tuesday 1 Dec (1) Planned power shutdown: Vedlejší · Ostrava 1 Dec 08:00 – 1 Dec 12:00 · 3 addresses · Ostrava Ended in the last 30 days Nothing yet. Other regions South Bohemian Region · South Moravian Region · Karlovy Vary Region · Vysočina Region · Hradec Králové Region · Liberec Region · Olomouc Region · Pardubice Region · Pilsen Region · Prague · Central Bohemian Region · Ústí nad Labem Region · Zlín Region Water outages · Power outages · Heating outages · All towns · Regions · Weekly summaries",
        "hrefs": [
          "/en/",
          "/en/regions",
          "/en/town/ostrava",
          "/en/outage/6-vedlejsi-ostrava",
          "/en/town/ostrava",
          "/en/region/jihocesky-kraj",
          "/en/region/jihomoravsky-kraj",
          "/en/region/karlovarsky-kraj",
          "/en/region/kraj-vysocina",
          "/en/region/kralovehradecky-kraj",
          "/en/region/liberecky-kraj",
          "/en/region/olomoucky-kraj",
          "/en/region/pardubicky-kraj",
          "/en/region/plzensky-kraj",
          "/en/region/praha",
          "/en/region/stredocesky-kraj",
          "/en/region/ustecky-kraj",
          "/en/region/zlinsky-kraj",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/regions",
          "/en/summaries"
        ]
      },
      {
        "title": "Výpadky a odstávky podle krajů – voda, proud, teplo | vypadlo.cz",
        "desc": "Přehled havárií, poruch a plánovaných odstávek vody, elektřiny a tepla ve všech krajích Česka.",
        "canonical": "https://vypadlo.cz/kraje",
        "robots": "index, follow",
        "text": "Mapa › Kraje Výpadky vody, proudu a tepla podle krajů Havárie, poruchy a plánované odstávky ve všech 14 krajích. Podrobnosti podle obcí jsou na stránce kraje. Adresa Zkontrolovat adresu Jihočeský kraj teď 0 · plánováno 0 Jihomoravský kraj teď 1 · plánováno 0 Karlovarský kraj teď 0 · plánováno 0 Kraj Vysočina teď 0 · plánováno 0 Královéhradecký kraj teď 0 · plánováno 0 Liberecký kraj teď 0 · plánováno 0 Moravskoslezský kraj teď 0 · plánováno 1 Olomoucký kraj teď 3 · plánováno 1 Pardubický kraj teď 0 · plánováno 0 Plzeňský kraj teď 0 · plánováno 0 Praha teď 0 · plánováno 0 Středočeský kraj teď 0 · plánováno 0 Ústecký kraj teď 0 · plánováno 0 Zlínský kraj teď 0 · plánováno 0 Výpadky vody · Výpadky proudu · Výpadky tepla · Všechny obce · Kraje · Týdenní přehledy Všechny obce →",
        "hrefs": [
          "/",
          "/kraj/jihocesky-kraj",
          "/kraj/jihomoravsky-kraj",
          "/kraj/karlovarsky-kraj",
          "/kraj/kraj-vysocina",
          "/kraj/kralovehradecky-kraj",
          "/kraj/liberecky-kraj",
          "/kraj/moravskoslezsky-kraj",
          "/kraj/olomoucky-kraj",
          "/kraj/pardubicky-kraj",
          "/kraj/plzensky-kraj",
          "/kraj/praha",
          "/kraj/stredocesky-kraj",
          "/kraj/ustecky-kraj",
          "/kraj/zlinsky-kraj",
          "/odstavky-vody",
          "/vypadky-proudu",
          "/vypadky-tepla",
          "/obce",
          "/kraje",
          "/prehledy",
          "/obce"
        ]
      },
      {
        "title": "Outages and shutdowns by region – water, power, heating | vypadlo.cz",
        "desc": "Faults and planned shutdowns of water, power and heating in all Czech regions.",
        "canonical": "https://vypadlo.cz/en/regions",
        "robots": "index, follow",
        "text": "Map › Regions Water, power and heating outages by region Faults and planned shutdowns in all 14 regions. Town details are on each region page. Address Check address South Bohemian Region 0 now · 0 planned South Moravian Region 1 now · 0 planned Karlovy Vary Region 0 now · 0 planned Vysočina Region 0 now · 0 planned Hradec Králové Region 0 now · 0 planned Liberec Region 0 now · 0 planned Moravian-Silesian Region 0 now · 1 planned Olomouc Region 3 now · 1 planned Pardubice Region 0 now · 0 planned Pilsen Region 0 now · 0 planned Prague 0 now · 0 planned Central Bohemian Region 0 now · 0 planned Ústí nad Labem Region 0 now · 0 planned Zlín Region 0 now · 0 planned Water outages · Power outages · Heating outages · All towns · Regions · Weekly summaries All towns →",
        "hrefs": [
          "/en/",
          "/en/region/jihocesky-kraj",
          "/en/region/jihomoravsky-kraj",
          "/en/region/karlovarsky-kraj",
          "/en/region/kraj-vysocina",
          "/en/region/kralovehradecky-kraj",
          "/en/region/liberecky-kraj",
          "/en/region/moravskoslezsky-kraj",
          "/en/region/olomoucky-kraj",
          "/en/region/pardubicky-kraj",
          "/en/region/plzensky-kraj",
          "/en/region/praha",
          "/en/region/stredocesky-kraj",
          "/en/region/ustecky-kraj",
          "/en/region/zlinsky-kraj",
          "/en/water-outages",
          "/en/power-outages",
          "/en/heating-outages",
          "/en/towns",
          "/en/regions",
          "/en/summaries",
          "/en/towns"
        ]
      }
    ];
    assert.equal(cases.length, expected.length);
    const TEXT_MAX = 100000;
    const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
    const facts = (h) => {
      const b = h.includes("<main>") ? h.slice(h.indexOf("<main>"), h.indexOf("</main>")) : h.includes("<body") ? h.slice(h.indexOf("<body")) : h;
      return {
        title: /<title>([^<]*)<\/title>/.exec(h)?.[1],
        desc: /<meta name="description" content="([^"]*)"/.exec(h)?.[1],
        canonical: /<link rel="canonical" href="([^"]+)"/.exec(h)?.[1],
        robots: /<meta name="robots" content="([^"]+)"/.exec(h)?.[1],
        text: strip(b).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, "\u00a0").replace(/\s+/g, " ").trim().slice(0, TEXT_MAX),
        hrefs: [...strip(b).matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((x) => !x.startsWith("#")),
      };
    };
    for (const [i, [name, f]] of cases.entries()) {
      const r = await f();
      const got = { ...facts(await r.text()), headers: undefined };
      assert.deepEqual(JSON.parse(JSON.stringify(got)), expected[i], name);
    }
  };

  strong.guides = async (t) => {
    const { utilityGuidePage } = await import("../src/guides.js");
    const o = "https://vypadlo.cz";
    const rows = [{ status: "probiha" }, { status: "probiha" }, { status: "probiha" }, { status: "planovana" }, { status: "planovana" }, { status: "ukoncena" }, { status: "ukoncena" }, { status: "zrusena" }];
    const one = [{ status: "probiha" }, { status: "planovana" }];
    const cases = [
      ["elektrina cs 3 + 2", () => utilityGuidePage({ origin: o, utility: "elektrina", lang: "cs", rows })],
      ["elektrina en 3 + 2", () => utilityGuidePage({ origin: o, utility: "elektrina", lang: "en", rows })],
      ["elektrina cs 1 + 1", () => utilityGuidePage({ origin: o, utility: "elektrina", lang: "cs", rows: one })],
      ["teplo cs 1 + 1", () => utilityGuidePage({ origin: o, utility: "teplo", lang: "cs", rows: one })],
      ["teplo en 1 + 1", () => utilityGuidePage({ origin: o, utility: "teplo", lang: "en", rows: one })],
      ["teplo cs 3 + 2", () => utilityGuidePage({ origin: o, utility: "teplo", lang: "cs", rows })],
      ["teplo en nic", () => utilityGuidePage({ origin: o, utility: "teplo", lang: "en" })],
    ];
    const expected = [
      {
        "title": "Nejde proud? Co dělat při výpadku elektřiny – krok za krokem | vypadlo.cz",
        "desc": "Výpadek proudu: jak zjistit, jestli jde o poruchu v síti nebo jen u vás, kam volat (ČEZ, PRE, EG.D), co dělat s lednicí a spotřebiči a jak dostat upozornění na odstávku.",
        "canonical": "https://vypadlo.cz/nejde-proud-co-delat",
        "robots": "index, follow",
        "text": "Mapa › Nejde proud? Co dělat krok za krokem Nejde proud? Co dělat krok za krokem Právě teď sledujeme 3 probíhající výpadky a 2 plánované odstávky. Přehled → Adresa Zkontrolovat adresu 1. Jde proud jen vám? Jistič a chránič – zkontrolujte elektroměrový rozvaděč a domovní jističe. Vypadlý chránič často způsobí jeden vadný spotřebi",
        "hrefs": [
          "/",
          "/vypadky-proudu",
          "tel:800823823",
          "tel:800850860",
          "tel:800225577",
          "/"
        ]
      },
      {
        "title": "Power outage? What to do, step by step | vypadlo.cz",
        "desc": "Power outage: how to tell whether it is the grid or just your home, whom to call (ČEZ, PRE, EG.D), what to do with the fridge and appliances, and how to get alerts.",
        "canonical": "https://vypadlo.cz/en/power-outage-what-to-do",
        "robots": "index, follow",
        "text": "Map › No power? What to do, step by step No power? What to do, step by step Right now we track 3 ongoing outages and 2 planned shutdowns. Overview → Address Check address 1. Is it just you? Breaker and RCD – check the meter cabinet and your fuse box. A tripped RCD is often caused by one faulty appliance. Neighbours and street li",
        "hrefs": [
          "/en/",
          "/en/power-outages",
          "tel:800823823",
          "tel:800850860",
          "tel:800225577",
          "/en/"
        ]
      },
      {
        "title": "Nejde proud? Co dělat při výpadku elektřiny – krok za krokem | vypadlo.cz",
        "desc": "Výpadek proudu: jak zjistit, jestli jde o poruchu v síti nebo jen u vás, kam volat (ČEZ, PRE, EG.D), co dělat s lednicí a spotřebiči a jak dostat upozornění na odstávku.",
        "canonical": "https://vypadlo.cz/nejde-proud-co-delat",
        "robots": "index, follow",
        "text": "Mapa › Nejde proud? Co dělat krok za krokem Nejde proud? Co dělat krok za krokem Právě teď sledujeme 1 probíhající výpadek a 1 plánovanou odstávku. Přehled → Adresa Zkontrolovat adresu 1. Jde proud jen vám? Jistič a chránič – zkontrolujte elektroměrový rozvaděč a domovní jističe. Vypadlý chránič často způsobí jeden vadný spotřeb",
        "hrefs": [
          "/",
          "/vypadky-proudu",
          "tel:800823823",
          "tel:800850860",
          "tel:800225577",
          "/"
        ]
      },
      {
        "title": "Netopí topení nebo neteče teplá voda? Co dělat – krok za krokem | vypadlo.cz",
        "desc": "Nehřejí radiátory nebo neteče teplá voda: jak zjistit, jestli jde o odstávku teplárny, poruchu v domě nebo vzduch v radiátoru, koho kontaktovat a jak dostat upozornění.",
        "canonical": "https://vypadlo.cz/netopi-teplo-co-delat",
        "robots": "index, follow",
        "text": "Mapa › Netopí topení nebo neteče teplá voda? Co dělat Netopí topení nebo neteče teplá voda? Co dělat Právě teď sledujeme 1 probíhající výpadek a 1 plánovanou odstávku. Přehled → Adresa Zkontrolovat adresu 1. Je hlášená odstávka nebo porucha teplárny? Zadejte adresu výše – sledujeme Pražskou teplárenskou, Veolia Energie, Plzeňsko",
        "hrefs": [
          "/",
          "/vypadky-tepla",
          "/"
        ]
      },
      {
        "title": "No heating or hot water? What to do, step by step | vypadlo.cz",
        "desc": "Cold radiators or no hot water: how to tell a heating plant shutdown from a fault in the building or air in the radiator, whom to contact and how to get alerts.",
        "canonical": "https://vypadlo.cz/en/no-heating-what-to-do",
        "robots": "index, follow",
        "text": "Map › No heating or hot water? What to do No heating or hot water? What to do Right now we track 1 ongoing outage and 1 planned shutdown. Overview → Address Check address 1. Is a heating plant shutdown or fault reported? Enter your address above – we follow Pražská teplárenská, Veolia Energie, Plzeňská teplárenská, Teplárny Brno",
        "hrefs": [
          "/en/",
          "/en/heating-outages",
          "/en/"
        ]
      },
      {
        "title": "Netopí topení nebo neteče teplá voda? Co dělat – krok za krokem | vypadlo.cz",
        "desc": "Nehřejí radiátory nebo neteče teplá voda: jak zjistit, jestli jde o odstávku teplárny, poruchu v domě nebo vzduch v radiátoru, koho kontaktovat a jak dostat upozornění.",
        "canonical": "https://vypadlo.cz/netopi-teplo-co-delat",
        "robots": "index, follow",
        "text": "Mapa › Netopí topení nebo neteče teplá voda? Co dělat Netopí topení nebo neteče teplá voda? Co dělat Právě teď sledujeme 3 probíhající výpadky a 2 plánované odstávky. Přehled → Adresa Zkontrolovat adresu 1. Je hlášená odstávka nebo porucha teplárny? Zadejte adresu výše – sledujeme Pražskou teplárenskou, Veolia Energie, Plzeňskou",
        "hrefs": [
          "/",
          "/vypadky-tepla",
          "/"
        ]
      },
      {
        "title": "No heating or hot water? What to do, step by step | vypadlo.cz",
        "desc": "Cold radiators or no hot water: how to tell a heating plant shutdown from a fault in the building or air in the radiator, whom to contact and how to get alerts.",
        "canonical": "https://vypadlo.cz/en/no-heating-what-to-do",
        "robots": "index, follow",
        "text": "Map › No heating or hot water? What to do No heating or hot water? What to do Right now we track 0 ongoing outages and 0 planned shutdowns. Overview → Address Check address 1. Is a heating plant shutdown or fault reported? Enter your address above – we follow Pražská teplárenská, Veolia Energie, Plzeňská teplárenská, Teplárny Br",
        "hrefs": [
          "/en/",
          "/en/heating-outages",
          "/en/"
        ]
      }
    ];
    assert.equal(cases.length, expected.length);
    const TEXT_MAX = 330;
    const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
    const facts = (h) => {
      const b = h.includes("<main>") ? h.slice(h.indexOf("<main>"), h.indexOf("</main>")) : h.includes("<body") ? h.slice(h.indexOf("<body")) : h;
      return {
        title: /<title>([^<]*)<\/title>/.exec(h)?.[1],
        desc: /<meta name="description" content="([^"]*)"/.exec(h)?.[1],
        canonical: /<link rel="canonical" href="([^"]+)"/.exec(h)?.[1],
        robots: /<meta name="robots" content="([^"]+)"/.exec(h)?.[1],
        text: strip(b).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, "\u00a0").replace(/\s+/g, " ").trim().slice(0, TEXT_MAX),
        hrefs: [...strip(b).matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((x) => !x.startsWith("#")),
      };
    };
    for (const [i, [name, f]] of cases.entries()) {
      const r = await f();
      const got = { ...facts(await r.text()), headers: undefined };
      assert.deepEqual(JSON.parse(JSON.stringify(got)), expected[i], name);
    }
    // ikona služby, odkaz na jazykovou mutaci a přehled
    const g = async (utility, lang) => (await utilityGuidePage({ origin: o, utility, lang, rows }).text());
    assert.match(await g("elektrina", "cs"), /<use href="#i-bolt"\/><\/svg><\/span><h1>/);
    assert.match(await g("teplo", "cs"), /<use href="#i-flame"\/><\/svg><\/span><h1>/);
    assert.match(await g("elektrina", "cs"), /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/power-outage-what-to-do"/);
    assert.match(await g("elektrina", "en"), /hreflang="cs" href="https:\/\/vypadlo\.cz\/nejde-proud-co-delat"/);
    assert.match(await g("teplo", "cs"), /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/no-heating-what-to-do"/);
    assert.match(await g("teplo", "en"), /hreflang="cs" href="https:\/\/vypadlo\.cz\/netopi-teplo-co-delat"/);
  };

  strong.feed = async (t) => {
    const { atomFeed } = await import("../src/feed.js");
    const rows = [
      { id: 7, uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: "Chorvatská · Praha 10 - Vinohrady", obec: "Praha", streets: '["Chorvatská"]', addresses_count: 3, start: "2099-12-01T08:00", end_est: "2099-12-01T16:00", first_seen: "2026-11-30T00:00:00Z", updated_at: "2026-11-30T01:00:00Z" },
      { id: 8, uid: "bvk:2", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", place: "Dolní & <Horní> · Brno", obec: "Brno", streets: "[]", addresses_count: 0, start: "2026-11-30T08:00", first_seen: "2026-11-30T07:00:00Z", updated_at: "2026-12-02T09:30:00Z" },
      { id: 9, uid: "bvk:3", provider: "bvk", utility: "voda", kind: "porucha", status: "ukoncena", ended_at: "2026-11-29T12:00:00Z", place: "Staré · Brno", obec: "Brno", streets: "[]", addresses_count: 0, start: "2026-11-29T08:00", first_seen: "2026-11-29T07:00:00Z", updated_at: "2026-11-29T07:00:00Z" },
    ];
    const cases = [
      ["cs", () => atomFeed({ origin: "https://vypadlo.cz", rows, title: "Výpadky \"a\" & 'b'", selfPath: "/feed.xml", htmlPath: "/" })],
      ["en", () => atomFeed({ origin: "https://vypadlo.cz", rows, lang: "en", title: "Outages", selfPath: "/en/feed.xml", htmlPath: "/en/" })],
    ];
    const expected = [
      {
        "title": "Výpadky &quot;a&quot; &amp; &apos;b&apos;",
        "text": "https://vypadlo.cz/feed.xml Výpadky &quot;a&quot; &amp; &apos;b&apos; 2026-12-02T09:30:00Z vypadlo.cz https://vypadlo.cz/vypadek/7-chorvatska-praha-10-vinohrady Plánovaná odstávka elektřiny: Chorvatská · Praha 10 - Vinohrady (1. 12. 2099) 2026-11-30T01:00:00Z 2026-11-30T00:00:00Z PRE ohlašuje plánovanou odstávku elektřiny v lokalitě Praha od 1. 12. 2099 08:00 do 1. 12. 2099 16:00. Týká se 3 adres v ulici Chorvatská. https://vypadlo.cz/vypadek/8-dolni-horni-brno Výpadek vody: Dolní &amp; &lt;Horní&gt; · Brno (30. 11. 2026) 2026-12-02T09:30:00Z 2026-11-30T07:00:00Z Dodávka vody je v lokalitě Brno přerušená od 30. 11. 08:00. Předpokládaný konec zatím nebyl zveřejněn. https://vypadlo.cz/vypadek/9-stare-brno Výpadek vody: Staré · Brno (29. 11. 2026) – obnoveno 2026-11-29T07:00:00Z 2026-11-29T07:00:00Z Dodávka vody v lokalitě Brno by už měla být obnovena. Výpadek začal 29. 11. 08:00 a z přehledu (BVK) zmizel 29. 11. 2026 13:00, trval tedy asi 5 h.",
        "hrefs": [
          "https://vypadlo.cz/feed.xml",
          "https://vypadlo.cz/",
          "https://vypadlo.cz/vypadek/7-chorvatska-praha-10-vinohrady",
          "https://vypadlo.cz/vypadek/8-dolni-horni-brno",
          "https://vypadlo.cz/vypadek/9-stare-brno"
        ],
        "headers": {
          "Content-Type": "application/atom+xml; charset=utf-8",
          "Cache-Control": "public, max-age=300"
        }
      },
      {
        "title": "Outages",
        "text": "https://vypadlo.cz/en/feed.xml Outages 2026-12-02T09:30:00Z vypadlo.cz https://vypadlo.cz/en/outage/7-chorvatska-praha-10-vinohrady Planned power shutdown: Chorvatská · Praha 10 - Vinohrady (1 Dec 2099) 2026-11-30T01:00:00Z 2026-11-30T00:00:00Z PRE has announced a planned power shutdown in Praha from 1 Dec 2099 08:00 to 1 Dec 2099 16:00. It affects 3 addresses in Chorvatská. https://vypadlo.cz/en/outage/8-dolni-horni-brno Water outage: Dolní &amp; &lt;Horní&gt; · Brno (30 Nov 2026) 2026-12-02T09:30:00Z 2026-11-30T07:00:00Z The water supply is interrupted in Brno since 30 Nov 08:00. No estimated end has been published yet. https://vypadlo.cz/en/outage/9-stare-brno Water outage: Staré · Brno (29 Nov 2026) – restored 2026-11-29T07:00:00Z 2026-11-29T07:00:00Z The water supply in Brno should be back. The outage started 29 Nov 08:00 and disappeared from BVK&apos;s list on 29 Nov 2026, 13:00, so it lasted about 5 h.",
        "hrefs": [
          "https://vypadlo.cz/en/feed.xml",
          "https://vypadlo.cz/en/",
          "https://vypadlo.cz/en/outage/7-chorvatska-praha-10-vinohrady",
          "https://vypadlo.cz/en/outage/8-dolni-horni-brno",
          "https://vypadlo.cz/en/outage/9-stare-brno"
        ],
        "headers": {
          "Content-Type": "application/atom+xml; charset=utf-8",
          "Cache-Control": "public, max-age=300"
        }
      }
    ];
    assert.equal(cases.length, expected.length);
    const TEXT_MAX = 100000;
    const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
    const facts = (h) => {
      const b = h.includes("<main>") ? h.slice(h.indexOf("<main>"), h.indexOf("</main>")) : h.includes("<body") ? h.slice(h.indexOf("<body")) : h;
      return {
        title: /<title>([^<]*)<\/title>/.exec(h)?.[1],
        desc: /<meta name="description" content="([^"]*)"/.exec(h)?.[1],
        canonical: /<link rel="canonical" href="([^"]+)"/.exec(h)?.[1],
        robots: /<meta name="robots" content="([^"]+)"/.exec(h)?.[1],
        text: strip(b).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, "\u00a0").replace(/\s+/g, " ").trim().slice(0, TEXT_MAX),
        hrefs: [...strip(b).matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((x) => !x.startsWith("#")),
      };
    };
    for (const [i, [name, f]] of cases.entries()) {
      const r = await f();
      const got = { ...facts(await r.text()), headers: Object.fromEntries(["Content-Type","Cache-Control"].map((k) => [k, r.headers.get(k)])) };
      assert.deepEqual(JSON.parse(JSON.stringify(got)), expected[i], name);
    }
  };

  strong.krajof = async (t) => {
    const { krajOf, KRAJE, KRAJ_BY_SLUG } = await import("../src/kraje.js");
    const s = (x) => krajOf(x)?.slug ?? null;
    // známá obec má přednost před polohou i uvnitř pražského obdélníku (zasahuje do Středočeského kraje); obdélník jen bez obce
    assert.equal(s({ obec: "Praha" }), "praha");
    assert.equal(s({ obec: "Praha", lat: 49, lon: 17 }), "praha");
    assert.equal(s({ obec: "Jeseník" }), "olomoucky-kraj");
    assert.equal(s({ obec: "Jeseník", lat: 50.08, lon: 14.42 }), "olomoucky-kraj");
    assert.equal(s({ obec: "Praha-západ", lat: 50.0, lon: 14.3 }), "stredocesky-kraj");
    assert.equal(s({ obec: "Vratimov", lat: 49.77, lon: 18.31 }), "moravskoslezsky-kraj");
    for (const [obec, slug] of [["Brno", "jihomoravsky-kraj"], ["Plzeň", "plzensky-kraj"], ["České Budějovice", "jihocesky-kraj"], ["Liberec", "liberecky-kraj"], ["Hradec Králové", "kralovehradecky-kraj"], ["Pardubice", "pardubicky-kraj"], ["Jihlava", "kraj-vysocina"], ["Zlín", "zlinsky-kraj"], ["Olomouc", "olomoucky-kraj"], ["Ostrava", "moravskoslezsky-kraj"], ["Ústí nad Labem", "ustecky-kraj"], ["Karlovy Vary", "karlovarsky-kraj"], ["Kladno", "stredocesky-kraj"], ["Třebíč", "kraj-vysocina"]]) assert.equal(s({ obec }), slug, obec);
    // pražský obdélník: hranice 49,94–50,18 N a 14,22–14,71 E jsou vyloučené
    assert.equal(s({ lat: 50.0, lon: 14.4 }), "praha");
    for (const p of [{ lat: 49.94, lon: 14.4 }, { lat: 50.18, lon: 14.4 }, { lat: 50.0, lon: 14.22 }, { lat: 50.0, lon: 14.71 }]) assert.equal(s(p), "stredocesky-kraj", JSON.stringify(p));
    for (const p of [{ lat: 49.9400001, lon: 14.4 }, { lat: 50.1799, lon: 14.4 }, { lat: 50.0, lon: 14.2201 }, { lat: 50.0, lon: 14.7099 }]) assert.equal(s(p), "praha", JSON.stringify(p));
    // neznámá obec: podle polohy nejbližší ORP; bez obou souřadnic nebo mimo Česko nic
    assert.equal(s({ obec: "Neznámá", lat: 49.77, lon: 18.31 }), "moravskoslezsky-kraj");
    assert.equal(s({ lat: 48.97, lon: 14.47 }), "jihocesky-kraj");
    assert.equal(s({ lat: 49.2, lon: 16.6 }), "jihomoravsky-kraj");
    assert.equal(s({ lat: 50.77, lon: 15.06 }), "liberecky-kraj");
    assert.equal(s({ lat: 50.35, lon: 12.4 }), "karlovarsky-kraj");
    assert.equal(s({ lat: 52, lon: 21 }), null);
    assert.equal(s({ obec: "Neznámá" }), null);
    assert.equal(s({ obec: "Neznámá", lat: 49.77 }), null);
    assert.equal(s({ lat: 49.77, lon: "18.31" }), null);
    assert.equal(s({}), null);
    // číselník krajů
    assert.equal(KRAJE.length, 14);
    assert.equal(KRAJ_BY_SLUG.size, 14);
    assert.deepEqual([KRAJ_BY_SLUG.get("praha").cs, KRAJ_BY_SLUG.get("praha").kod], ["Praha", 19]);
    assert.deepEqual([KRAJ_BY_SLUG.get("kraj-vysocina").en, KRAJ_BY_SLUG.get("kraj-vysocina").loc], ["Vysočina Region", "v Kraji Vysočina"]);
    for (const k of KRAJE) assert.equal(KRAJ_BY_SLUG.get(k.slug), k);
    // regionRows: kraj se určí v kódu podle obce / polohy, neznámý = null
    const { regionRows, regionPage, regionsPage } = await import("../src/towns.js");
    const { recordOutages } = await import("../src/outages.js");
    const db = await memoryD1();
    if (db) {
      const mk = (uid, obec, over = {}) => ({ uid, provider: "x", utility: "voda", kind: "porucha", status: "probiha", place: `${obec} · ${obec}`, obec, streets: [], addressesCount: 1, start: "2026-12-10T09:00", endEst: null, ...over });
      await recordOutages(db, [mk("x:1", "Jeseník"), mk("x:2", "Neznámá obec"), mk("x:3", "Brno", { lat: 50.05, lon: 14.4 })], { providers: ["x"], now: new Date("2026-12-10T10:00:00Z") });
      const rr = await regionRows(db, new Date("2026-12-10T10:00:00Z"));
      assert.deepEqual(rr.map((r) => [r.obec, r.kraj]).sort(), [["Brno", "jihomoravsky-kraj"], ["Jeseník", "olomoucky-kraj"], ["Neznámá obec", null]]);
      await recordOutages(db, [], { providers: ["x"], now: new Date("2026-12-10T11:00:00Z") });
      assert.equal((await regionRows(db, new Date("2026-12-10T12:00:00Z"))).length, 3, "ukončené do 30 dní zůstávají");
      assert.equal((await regionRows(db, new Date("2027-01-20T12:00:00Z"))).length, 0, "ukončené starší než 30 dní ne");
    }
    // jazykové alternativy a kanonické adresy
    const alt = async (res) => [...(await res.text()).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`).sort();
    const kraj = KRAJ_BY_SLUG.get("olomoucky-kraj");
    assert.deepEqual(await alt(regionPage({ origin: "https://vypadlo.cz", kraj, rows: [] })), ["cs https://vypadlo.cz/kraj/olomoucky-kraj", "en https://vypadlo.cz/en/region/olomoucky-kraj", "x-default https://vypadlo.cz/kraj/olomoucky-kraj"]);
    assert.deepEqual(await alt(regionPage({ origin: "https://vypadlo.cz", lang: "en", kraj, rows: [] })), ["cs https://vypadlo.cz/kraj/olomoucky-kraj", "en https://vypadlo.cz/en/region/olomoucky-kraj", "x-default https://vypadlo.cz/kraj/olomoucky-kraj"]);
    assert.deepEqual(await alt(regionsPage({ origin: "https://vypadlo.cz", rows: [] })), ["cs https://vypadlo.cz/kraje", "en https://vypadlo.cz/en/regions", "x-default https://vypadlo.cz/kraje"]);
    assert.deepEqual(await alt(regionsPage({ origin: "https://vypadlo.cz", lang: "en", rows: [] })), ["cs https://vypadlo.cz/kraje", "en https://vypadlo.cz/en/regions", "x-default https://vypadlo.cz/kraje"]);
  };

  strong.sources = async (t) => {
    const { sourcesPage } = await import("../src/sources-page.js");
    const { SOURCES } = await import("../src/sources.js");
    const NOW = Date.parse("2026-12-30T10:00:00Z");
    t.mock.timers.enable({ apis: ["Date"], now: NOW });
    const iso = (min) => new Date(NOW - min * 60000).toISOString();
    const mk = (over = {}) => ({
      generatedAt: iso(0),
      sources: { havarie: { ok: true, fetchedAt: iso(0.5) }, planovane: { ok: true, stale: true, fetchedAt: iso(30) }, events: { ok: true, archived: true, fetchedAt: iso(5) } },
      events: [{}, {}, {}], havarie: [{}], planovane: [{}, {}],
      extra: { meta: { bvk: { ok: true, count: 5, fetchedAt: iso(3) }, ovak: { ok: true, count: 0, fetchedAt: iso(120), lastNonEmpty: iso(26 * 60) }, vecr: { ok: true, count: 7, fetchedAt: iso(186) }, smvak: { ok: false, count: 2, fetchedAt: iso(1) }, nzv: { ok: true, count: 3, fetchedAt: iso(1) } } },
      ...over,
    });
    const table = async (data, lang) => {
      const h = await sourcesPage({ origin: "https://vypadlo.cz", data, lang }).text();
      return { h, rows: [...h.matchAll(/<tr><td>([\s\S]*?)<\/tr>/g)].map((m) => ({ url: /href="([^"]+)"/.exec(m[1])[1], cells: [...("<td>" + m[1]).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")) })) };
    };
    const by = (rows, needle) => rows.find((r) => r.cells[0].includes(needle));
    const cs = await table(mk(), "cs");
    assert.equal(cs.rows.length, 3 + SOURCES.length);
    assert.ok(cs.rows.every((r) => r.cells[1]), "každý zdroj má vyplněnou službu");
    assert.deepEqual(cs.rows.slice(0, 3).map((r) => [r.url, ...r.cells]), [
      ["https://www.pvk.cz/aktuality/havarie/", "Pražské vodovody a kanalizace (PVK) – havárie a cisterny", "Voda", "před 1 min", "1", "v pořádku"],
      ["https://www.pvk.cz/aktuality/planovane-vyluky/", "PVK – plánované výluky", "Voda", "před 30 min", "2", "nedostupný – ukazujeme poslední stav"],
      ["https://mapy.veoliavoda.cz/udalosti/", "Mapa havárií a výluk vodáren skupiny Veolia (vč. SčVK a Vodárny Plzeň)", "Voda", "před 5 min", "3", "nedostupný – ukazujeme poslední stav"],
    ]);
    assert.deepEqual(by(cs.rows, "Brněnské vodárny").cells, ["Brněnské vodárny a kanalizace", "Voda", "před 3 min", "5", "v pořádku"]);
    assert.deepEqual(by(cs.rows, "Ostravské vodárny").cells, ["Ostravské vodárny a kanalizace", "Voda", "30. 12. 2026 09:00", "0 · naposledy 29. 12. 2026 09:00", "nedostupný – ukazujeme poslední stav"]);
    assert.deepEqual(by(cs.rows, "Veolia Energie").cells, ["Veolia Energie (teplo)", "Teplo", "30. 12. 2026 07:54", "7", "nedostupný – ukazujeme poslední stav"]); // načteno před 186 min
    assert.deepEqual(by(cs.rows, "Severomoravské").cells, ["Severomoravské vodovody a kanalizace", "Voda", "před 1 min", "2", "nedostupný – ukazujeme poslední stav"]); // zdroj ohlásil chybu
    assert.deepEqual(by(cs.rows, "Teplárny Brno").cells, ["Teplárny Brno", "Teplo", "–", "–", "nedostupný – ukazujeme poslední stav"]); // nikdy nenačteno
    assert.deepEqual(by(cs.rows, "Cisterny vodáren").cells, ["Cisterny vodáren Veolie mimo Prahu", "Voda", "před 1 min", "3 cisterny", "v pořádku"]);
    assert.match(cs.h, /<title>Zdroje dat o výpadcích vody, proudu a tepla \| vypadlo\.cz<\/title>/);
    assert.match(cs.h, new RegExp(`Odkud vypadlo\\.cz bere data: ${3 + SOURCES.length} zdrojů vodáren`));
    const en = await table(mk(), "en");
    assert.deepEqual(en.rows.slice(0, 3).map((r) => r.cells.slice(1)), [["Water", "1 min ago", "1", "OK"], ["Water", "30 min ago", "2", "unavailable – showing last state"], ["Water", "5 min ago", "3", "unavailable – showing last state"]]);
    assert.deepEqual(by(en.rows, "Brno water company").cells, ["Brno water company (BVK)", "Water", "3 min ago", "5", "OK"]);
    assert.deepEqual(by(en.rows, "Ostrava water company").cells, ["Ostrava water company (OVAK)", "Water", "30 Dec 2026, 09:00", "0 · last 29 Dec 2026, 09:00", "unavailable – showing last state"]);
    assert.deepEqual(by(en.rows, "water tankers outside Prague").cells, ["Veolia water tankers outside Prague", "Water", "1 min ago", "3 tankers", "OK"]);
    assert.match(en.h, /<title>Data sources for water, power and heating outages \| vypadlo\.cz<\/title>/);
    assert.match(en.h, /hreflang="cs" href="https:\/\/vypadlo\.cz\/zdroje"/);
    assert.match(cs.h, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/sources"/);
    // hranice čerstvosti: zdroj registru = 3 intervaly + 5 min (BVK po 6 min = 23 min, Veolia Energie po 10 min = 35 min)
    const age = async (key, min) => (by((await table(mk({ extra: { meta: { [key]: { ok: true, count: 1, fetchedAt: iso(min) } } } }), "cs")).rows, key === "bvk" ? "Brněnské vodárny" : "Veolia Energie")).cells[4];
    assert.equal(await age("bvk", 22.9), "v pořádku");
    assert.equal(await age("bvk", 23), "nedostupný – ukazujeme poslední stav");
    assert.equal(await age("vecr", 34.9), "v pořádku");
    assert.equal(await age("vecr", 35), "nedostupný – ukazujeme poslední stav");
    // základní zdroje: čerstvé do 20 min, starší jen když je cache nevede jako zastaralé; archivní záloha nikdy
    const base = async (key, s) => (await table(mk({ sources: { havarie: { ok: true, fetchedAt: iso(0) }, planovane: { ok: true, fetchedAt: iso(0) }, events: { ok: true, fetchedAt: iso(0) }, [key]: s } }), "cs")).rows[["havarie", "planovane", "events"].indexOf(key)].cells[4];
    assert.equal(await base("planovane", { ok: true, stale: true, fetchedAt: iso(19.9) }), "v pořádku");
    assert.equal(await base("planovane", { ok: true, stale: true, fetchedAt: iso(20.1) }), "nedostupný – ukazujeme poslední stav");
    assert.equal(await base("planovane", { ok: true, fetchedAt: iso(300) }), "v pořádku"); // stará, ale cache ji nevede jako zastaralou
    assert.equal(await base("planovane", { ok: false, fetchedAt: iso(1) }), "nedostupný – ukazujeme poslední stav");
    assert.equal(await base("events", { ok: true, archived: true, fetchedAt: iso(1) }), "nedostupný – ukazujeme poslední stav");
    assert.equal(await base("havarie", {}), "nedostupný – ukazujeme poslední stav");
    // počty: každý základní zdroj počítá svůj seznam
    const counts = (await table(mk(), "cs")).rows.slice(0, 3).map((r) => r.cells[3]);
    assert.deepEqual(counts, ["1", "2", "3"]);
    // „právě teď“ do 30 s, od 60 min datum; domovský odkaz podle jazyka
    const cellOf = async (min) => (await table(mk({ sources: { havarie: { ok: true, fetchedAt: iso(min) }, planovane: {}, events: {} } }), "cs")).rows[0].cells[2];
    assert.equal(await cellOf(0.4), "právě teď");
    assert.equal(await cellOf(0.5), "před 1 min");
    assert.equal(await cellOf(59), "před 59 min");
    assert.equal(await cellOf(60), "30. 12. 2026 10:00");
    assert.equal(await base("planovane", { ok: true, stale: true, fetchedAt: iso(20) }), "nedostupný – ukazujeme poslední stav", "přesně 20 min už není čerstvé");
    assert.match(cs.h, /<nav class="crumbs"[^>]*><a href="\/">Mapa<\/a>/);
    assert.match(en.h, /<nav class="crumbs"[^>]*><a href="\/en\/">Map<\/a>/);
  };

  strong.editorial = async (t) => {
    const { EDITORIAL, editorialPage, editorialsPage } = await import("../src/editorial.js");
    const A = { slug: "zkusebni-clanek", title: "Zkušební <článek> & spol.", desc: "Popis článku.", date: "2026-12-05", lead: "Úvod článku.", body: '<p>Text s <a href="/kraje">odkazem</a>.</p>' };
    const html = await editorialPage({ origin: "https://vypadlo.cz", article: A }).text();
    const main = html.slice(html.indexOf("<main>"), html.indexOf("</main>"));
    const text = main.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    assert.match(text, /^Mapa › Články › Zkušební &lt;článek&gt; &amp; spol\. Zkušební &lt;článek&gt; &amp; spol\. vypadlo\.cz · 5\. 12\. 2026 · stav dat k uvedenému dni/);
    assert.match(main, /<time datetime="2026-12-05">5\. 12\. 2026<\/time>/);
    assert.match(main, /<p class="lead"><strong>Úvod článku\.<\/strong><\/p>\s*<p>Text s <a href="\/kraje">odkazem<\/a>\.<\/p>/);
    assert.match(html, /<link rel="canonical" href="https:\/\/vypadlo\.cz\/clanky\/zkusebni-clanek">/);
    assert.match(html, /<title>Zkušební &lt;článek&gt; &amp; spol\. \| vypadlo\.cz<\/title>/);
    assert.match(html, /<meta name="description" content="Popis článku\.">/);
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1])["@graph"];
    const na = ld.find((x) => x["@type"] === "NewsArticle");
    assert.deepEqual([na.headline, na.datePublished, na.dateModified, na.mainEntityOfPage, na.image, na.inLanguage], [A.title, "2026-12-05T21:00:00+01:00", "2026-12-05T21:00:00+01:00", "https://vypadlo.cz/clanky/zkusebni-clanek", "https://vypadlo.cz/og.jpg", "cs"]);
    assert.deepEqual(ld.find((x) => x["@type"] === "BreadcrumbList").itemListElement.map((i) => [i.position, i.name, i.item]), [[1, "Mapa", "https://vypadlo.cz/"], [2, "Články", "https://vypadlo.cz/clanky"], [3, A.title, "https://vypadlo.cz/clanky/zkusebni-clanek"]]);
    // „Další články“: ostatní články v pořadí seznamu, nejvýš 5, bez sebe
    const others = [...main.slice(main.indexOf("Další články")).matchAll(/href="(\/clanky\/[^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(others, EDITORIAL.slice(0, 5).map((a) => `/clanky/${a.slug}`));
    const self = EDITORIAL[1];
    const html2 = await editorialPage({ origin: "https://vypadlo.cz", article: self }).text();
    const others2 = [...html2.slice(html2.indexOf("Další články")).matchAll(/href="(\/clanky\/[^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(others2, EDITORIAL.filter((a) => a !== self).slice(0, 5).map((a) => `/clanky/${a.slug}`));
    // rozcestník: články s daty od nejnovějšího
    const hub = await editorialsPage({ origin: "https://vypadlo.cz", now: Date.parse("2026-12-30T10:00:00Z") }).text();
    const hubMain = hub.slice(hub.indexOf("Souhrny z dat"));
    const hrefs = [...hubMain.matchAll(/href="(\/clanky\/[^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(hrefs, [...EDITORIAL].sort((a, b) => b.date.localeCompare(a.date)).map((a) => `/clanky/${a.slug}`));
    assert.match(hub, /<link rel="canonical" href="https:\/\/vypadlo\.cz\/clanky">/);
    assert.match(hub, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/articles"/);
    assert.match(hub, /<title>Články: rady a souhrny o výpadcích vody, proudu a tepla \| vypadlo\.cz<\/title>/);
    for (const a of EDITORIAL) assert.match(hubMain, new RegExp(`${a.slug}[\\s\\S]*?${a.lead.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    // data článků: platné ISO a v textu zobrazená jako D. M. RRRR
    for (const a of EDITORIAL) assert.match(a.date, /^\d{4}-\d{2}-\d{2}$/);
  };

  strong.nullDb = async (t) => {
    assert.deepEqual(await recordOutages(null, [o()], { providers: ["x"] }), { skipped: "no DB" });
  };

  strong.timeline = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    const p = o({ status: "planovana", kind: "planovana", start: "2026-12-10T12:00" });
    const r0 = await recordOutages(db, [p], { ...opts, now: at(0) });
    assert.deepEqual(r0.nove.map((x) => [x.uid, x.place, x.obec, x.utility, x.kind]), [["x:1", "Lipová · Zlín", "Zlín", "voda", "planovana"]]);
    assert.equal(typeof r0.nove[0].id, "number");
    assert.deepEqual(r0.ukoncene, []);
    assert.equal(r0.zapsano, 2); // vložení + záznam do osy
    await recordOutages(db, [{ ...p, status: "probiha", endEst: "2026-12-10T20:00" }], { ...opts, now: at(60) });
    await recordOutages(db, [{ ...p, status: "probiha", endEst: "2026-12-10T20:00", relief: { cisterny: [{ adresa: "A" }, { adresa: "B" }] } }], { ...opts, now: at(120) });
    const r3 = await recordOutages(db, [], { ...opts, now: at(180) });
    assert.deepEqual(r3.ukoncene.map((x) => [x.uid, x.place, x.obec]), [["x:1", "Lipová · Zlín", "Zlín"]]);
    assert.equal(r3.zapsano, 2);
    await recordOutages(db, [{ ...p, endEst: "2026-12-10T20:00", relief: { cisterny: [{ adresa: "A" }, { adresa: "B" }] } }], { ...opts, now: at(240) });
    assert.deepEqual(await logs(db), [
      { uid: "x:1", typ: "zacatek", data: { kind: "planovana", status: "planovana", start: "2026-12-10T12:00", endEst: "2026-12-10T18:00" } },
      { uid: "x:1", typ: "spusteno", data: { start: "2026-12-10T12:00" } },
      { uid: "x:1", typ: "zmena-konce", data: { from: "2026-12-10T18:00", to: "2026-12-10T20:00" } },
      { uid: "x:1", typ: "cisterny", data: { count: 2, from: 0 } },
      { uid: "x:1", typ: "konec", data: { endEst: "2026-12-10T20:00" } },
      { uid: "x:1", typ: "znovu", data: {} },
    ]);
    const v = await db.prepare("SELECT status, ended_at, end_est, relief FROM vypadky").first();
    assert.deepEqual([v.status, v.ended_at], ["planovana", null]); // zdroj ji naposledy vedl jako plánovanou
  };

  strong.refresh = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    await recordOutages(db, [o()], { ...opts, now: at(0) });
    const row = () => db.prepare("SELECT first_seen, last_seen, updated_at FROM vypadky").first();
    const iso = (m) => at(m).toISOString();
    assert.deepEqual({ ...(await row()) }, { first_seen: iso(0), last_seen: iso(0), updated_at: iso(0) });
    const same = await recordOutages(db, [o()], { ...opts, now: at(60) });
    assert.equal(same.zapsano, 0);
    assert.deepEqual({ ...(await row()) }, { first_seen: iso(0), last_seen: iso(0), updated_at: iso(0) });
    await recordOutages(db, [o()], { ...opts, now: at(6 * 60 - 1) });
    assert.equal((await row()).last_seen, iso(0), "těsně před 6 h se neobnovuje");
    await recordOutages(db, [o()], { ...opts, now: at(6 * 60) });
    assert.deepEqual({ ...(await row()) }, { first_seen: iso(0), last_seen: iso(6 * 60), updated_at: iso(0) });
    await recordOutages(db, [o({ addressesCount: 1, place: "Nová 5 · Zlín" })], { ...opts, now: at(6 * 60 + 5) });
    assert.deepEqual({ ...(await row()) }, { first_seen: iso(0), last_seen: iso(6 * 60 + 5), updated_at: iso(6 * 60 + 5) });
    assert.equal((await db.prepare("SELECT place FROM vypadky").first()).place, "Nová 5 · Zlín");
    assert.deepEqual((await logs(db)).map((l) => l.typ), ["zacatek"], "změna místa se do osy nezapisuje");
  };

  strong.dupUid = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const r = await recordOutages(db, [o(), o({ place: "Jiné" })], { providers: ["x"], now: at(0) });
    assert.equal(r.nove.length, 1);
    assert.deepEqual(await rows(db, "uid, place"), [{ uid: "x:1", place: "Lipová · Zlín" }]);
  };

  strong.closing = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    // 10. 12. 10:00 UTC = 11:00 v Praze
    const mk = (n, over) => o({ uid: `x:${n}`, place: `P${n}`, ...over });
    await recordOutages(db, [
      mk(1, { kind: "planovana", status: "planovana", start: "2026-12-10T11:02" }), // ještě nezačala
      mk(2, { kind: "planovana", status: "planovana", start: "2026-12-10T11:01" }), // začíná přesně v okamžiku zmizení
      mk(3, { kind: "planovana", status: "planovana", start: "2026-12-10T11:00" }), // už měla začít
      mk(4, { kind: "planovana", status: "probiha", start: "2026-12-10T11:30" }), // běží (zdroj), začátek v budoucnu
      mk(5, { kind: "planovana", status: "planovana", start: null }), // bez začátku
      mk(6, { kind: "porucha", status: "planovana", start: "2026-12-10T11:30" }), // porucha s budoucím začátkem
    ], { ...opts, now: at(0) });
    const r = await recordOutages(db, [], { ...opts, now: at(1) });
    assert.deepEqual(Object.fromEntries((await rows(db)).map((x) => [x.uid, x.status])), { "x:1": "zrusena", "x:2": "ukoncena", "x:3": "ukoncena", "x:4": "ukoncena", "x:5": "ukoncena", "x:6": "zrusena" });
    assert.equal(r.ukoncene.length, 6);
    const typ = Object.fromEntries((await logs(db)).filter((l) => l.typ !== "zacatek").map((l) => [l.uid, l.typ]));
    assert.deepEqual(typ, { "x:1": "zruseno", "x:2": "konec", "x:3": "konec", "x:4": "konec", "x:5": "konec", "x:6": "zruseno" });
  };

  strong.blip = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    await recordOutages(db, [o()], { ...opts, now: at(0) });
    await recordOutages(db, [], { ...opts, now: at(10) });
    await recordOutages(db, [o()], { ...opts, now: at(10 + 29) });
    assert.deepEqual((await logs(db)).map((l) => l.typ), ["zacatek"]);
    await recordOutages(db, [], { ...opts, now: at(100) });
    await recordOutages(db, [o()], { ...opts, now: at(100 + 30) }); // přesně 30 min = už se zobrazí
    assert.deepEqual((await logs(db)).map((l) => l.typ), ["zacatek", "konec", "znovu"]);
  };

  strong.reuse = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    const D = 24 * 60;
    await recordOutages(db, [o()], { ...opts, now: at(0) });
    await recordOutages(db, [], { ...opts, now: at(60) });
    // 3 dny - 1 min, jiný začátek -> pořád stejný záznam (znovu)
    let r = await recordOutages(db, [o({ start: "2026-12-12T09:00" })], { ...opts, now: at(60 + 3 * D - 1) });
    assert.equal(r.nove.length, 0);
    assert.equal((await rows(db)).length, 1);
    await recordOutages(db, [], { ...opts, now: at(60 + 3 * D) });
    // ukončený před 5 dny, ale stejný začátek -> znovu otevřený, ne nový
    r = await recordOutages(db, [o({ start: "2026-12-12T09:00" })], { ...opts, now: at(60 + 3 * D + 5 * D) });
    assert.equal(r.nove.length, 0);
    assert.deepEqual(await rows(db), [{ uid: "x:1", status: "probiha" }]);
    // ukončený před přesně 3 dny a jiný začátek -> nový záznam, starý uvolní uid
    await recordOutages(db, [], { ...opts, now: at(60 + 8 * D + 10) });
    r = await recordOutages(db, [o({ start: "2026-12-30T09:00" })], { ...opts, now: at(60 + 8 * D + 10 + 3 * D) });
    assert.equal(r.nove.length, 1);
    const all = await rows(db, "id, uid, status, start");
    assert.equal(all.length, 2);
    assert.deepEqual(all.map((x) => [x.uid, x.status]), [[`x:1~${all[0].id}`, "ukoncena"], ["x:1", "probiha"]]);
  };

  strong.reuseCancelled = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    const p = o({ kind: "planovana", status: "planovana", start: "2026-12-20T08:00" });
    await recordOutages(db, [p], { ...opts, now: at(0) });
    await recordOutages(db, [], { ...opts, now: at(10) });
    assert.equal((await rows(db))[0].status, "zrusena");
    const r = await recordOutages(db, [{ ...p, start: "2026-12-28T08:00" }], { ...opts, now: at(10 + 4 * 24 * 60) });
    assert.equal(r.nove.length, 1);
    assert.equal((await rows(db)).length, 2);
  };

  strong.rekey = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    await recordOutages(db, [o({ uid: "x:a" })], { ...opts, now: at(0) });
    // původní uid je v datech dál -> nový je skutečně druhý výpadek, nic se nepřevezme
    let r = await recordOutages(db, [o({ uid: "x:a" }), o({ uid: "x:b" })], { ...opts, now: at(10) });
    assert.deepEqual(r.nove.map((x) => x.uid), ["x:b"]);
    assert.deepEqual((await rows(db)).map((x) => x.uid), ["x:a", "x:b"]);
    // poskytovatel nemá v tomto běhu čerstvá data -> záznam „nelze ukončit“, tedy ani převzít
    const db2 = await memoryD1();
    await recordOutages(db2, [o({ uid: "x:a" })], { ...opts, now: at(0) });
    r = await recordOutages(db2, [o({ uid: "x:b" })], { providers: ["jiny"], now: at(10) });
    assert.equal(r.nove.length, 1);
    assert.deepEqual((await rows(db2)).map((x) => x.uid), ["x:a", "x:b"]);
    // chráněné uid se nepřebírá
    const db3 = await memoryD1();
    await recordOutages(db3, [o({ uid: "x:a" })], { ...opts, now: at(0) });
    r = await recordOutages(db3, [o({ uid: "x:b" })], { ...opts, protectUids: ["x:a"], now: at(10) });
    assert.equal(r.nove.length, 1);
    assert.deepEqual(r.ukoncene, []);
    // běžný případ: stejné uid přebráno, bez záznamu v ose (přesná shoda), stav i článek zůstávají
    const db4 = await memoryD1();
    await recordOutages(db4, [o({ uid: "x:a" })], { ...opts, now: at(0) });
    r = await recordOutages(db4, [o({ uid: "x:b" })], { ...opts, now: at(10) });
    assert.deepEqual([r.nove.length, r.ukoncene.length], [0, 0]);
    assert.deepEqual(await rows(db4), [{ uid: "x:b", status: "probiha" }]);
    assert.deepEqual((await logs(db4)).map((l) => l.typ), ["zacatek"]);
  };

  strong.loose = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    const old = o({ uid: "x:old", place: "Starý text", streets: ["Lipová"] });
    const noStreets = o({ uid: "x:old", place: "Starý text", streets: [] });
    const cases = [
      ["jiná obec", old, o({ uid: "x:new", place: "Nový text", obec: "Otrokovice", streets: ["Lipová"] }), false],
      ["jiný začátek", old, o({ uid: "x:new", place: "Nový text", start: "2026-12-10T09:30", streets: ["Lipová"] }), false],
      ["jiný druh", old, o({ uid: "x:new", place: "Nový text", kind: "planovana", streets: ["Lipová"] }), false],
      ["jiné ulice", old, o({ uid: "x:new", place: "Nový text", streets: ["Dubová"] }), false],
      ["společná ulice", o({ uid: "x:old", place: "Starý text", streets: ["Lipová", "Dubová"] }), o({ uid: "x:new", place: "Nový text", streets: ["Dubová", "Javorová"] }), true],
      ["původní bez ulic", noStreets, o({ uid: "x:new", place: "Nový text", streets: ["Dubová"] }), true],
      ["nový bez ulic", old, o({ uid: "x:new", place: "Nový text", streets: [] }), true],
      ["nový bez pole ulic", old, (({ streets, ...r }) => ({ ...r, uid: "x:new", place: "Nový text" }))(o()), true],
    ];
    for (const [name, a, b, takeOver] of cases) {
      const d = await memoryD1();
      await recordOutages(d, [a], { ...opts, now: at(0) });
      const r = await recordOutages(d, [b], { ...opts, now: at(10) });
      assert.equal(r.nove.length, takeOver ? 0 : 1, name);
      assert.equal(r.ukoncene.length, takeOver ? 0 : 1, name);
      if (takeOver) {
        assert.deepEqual(await rows(d), [{ uid: "x:new", status: "probiha" }], name);
        assert.deepEqual((await logs(d)).map((l) => [l.typ, l.data]), [["zacatek", { kind: "porucha", status: "probiha", start: "2026-12-10T09:00", endEst: "2026-12-10T18:00" }], ["nove-uid", { from: "x:old", to: "x:new" }]], name);
      }
    }
    // záznam bez začátku se volně nepřebírá
    const d = await memoryD1();
    await recordOutages(d, [o({ uid: "x:old", place: "A", start: null })], { ...opts, now: at(0) });
    const r = await recordOutages(d, [o({ uid: "x:new", place: "B", start: null })], { ...opts, now: at(10) });
    assert.deepEqual([r.nove.length, r.ukoncene.length], [1, 1]);
    // dva původní se stejným klíčem a jeden nový -> nejednoznačné
    const e = await memoryD1();
    await recordOutages(e, [o({ uid: "x:o1", place: "A" }), o({ uid: "x:o2", place: "B" })], { ...opts, now: at(0) });
    const r2 = await recordOutages(e, [o({ uid: "x:n", place: "C" })], { ...opts, now: at(10) });
    assert.deepEqual([r2.nove.length, r2.ukoncene.length], [1, 2]);
  };

  strong.keep = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const mk = (uid, over) => o({ uid, provider: "pvk", streets: ["Odlehlá"], ...over });
    const opts = { providers: ["pvk", "x"] };
    await recordOutages(db, [
      mk("pvk:1"), // drží se
      mk("pvk:2", { streets: ["Jiná"] }), // jiná ulice
      mk("pvk:3", { kind: "planovana", status: "planovana", start: "2099-01-01T08:00" }), // plánovaná se neudrží
      mk("x:4", { provider: "x" }), // jiný poskytovatel
      mk("pvk:5", { streets: [] }), // bez ulic
    ], { ...opts, now: at(0) });
    const r = await recordOutages(db, [], { ...opts, keepStreets: ["Odlehlá"], now: at(10) });
    assert.deepEqual(r.ukoncene.map((x) => x.uid).sort(), ["pvk:2", "pvk:3", "pvk:5", "x:4"]);
    assert.deepEqual((await rows(db)).filter((x) => x.status === "probiha").map((x) => x.uid), ["pvk:1"]);
    // poškozený JSON ulic v záznamu nesmí shodit zápis
    await db.prepare("UPDATE vypadky SET streets = '{rozbité' WHERE uid = 'pvk:1'").run();
    const r2 = await recordOutages(db, [], { ...opts, keepStreets: ["Odlehlá"], now: at(20) });
    assert.deepEqual(r2.ukoncene.map((x) => x.uid), ["pvk:1"]);
  };

  strong.merged = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    await recordOutages(db, [o({ uid: "x:m" }), o({ uid: "x:k" })], { ...opts, now: at(0) });
    const r = await recordOutages(db, [], { ...opts, keepUids: ["x:m", "x:k"], mergedInto: { "x:m": "veolia:h1" }, now: at(10) });
    assert.deepEqual(r.ukoncene, []);
    assert.deepEqual(await rows(db), [{ uid: "x:m", status: "sloucena" }, { uid: "x:k", status: "probiha" }]);
    assert.deepEqual((await logs(db)).filter((l) => l.typ === "sloucena"), [{ uid: "x:m", typ: "sloucena", data: { into: "veolia:h1" } }]);
    // sloučený záznam už není aktivní, další běh ho nezapíše znovu
    const r2 = await recordOutages(db, [], { ...opts, keepUids: ["x:m", "x:k"], mergedInto: { "x:m": "veolia:h2" }, now: at(20) });
    assert.equal(r2.zapsano, 0);
    assert.equal((await logs(db)).filter((l) => l.typ === "sloucena").length, 1);
  };

  strong.cisterny = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const rel = (n) => (n ? { nahradniZasobovani: true, cisterny: Array.from({ length: n }, (_, i) => ({ adresa: `A ${i}` })) } : null);
    const run = (n, m) => recordOutages(db, [o({ relief: rel(n) })], { providers: ["x"], now: at(m) });
    const typy = async () => (await logs(db)).filter((l) => l.typ !== "zacatek").map((l) => [l.typ, l.data]);
    await run(3, 0);
    await run(0, 40);
    assert.deepEqual(await typy(), [["cisterny", { count: 0, from: 3 }]]);
    await run(3, 69); // do 30 min od předchozí změny: záznam zmizí a nový se nezapíše
    assert.deepEqual(await typy(), []);
    // přesně 30 min: změna zůstane a návrat se zapíše
    const db2 = await memoryD1();
    const run2 = (n, m) => recordOutages(db2, [o({ relief: rel(n) })], { providers: ["x"], now: at(m) });
    await run2(3, 0);
    await run2(0, 40);
    await run2(3, 70);
    assert.deepEqual((await logs(db2)).filter((l) => l.typ !== "zacatek").map((l) => [l.typ, l.data]), [["cisterny", { count: 0, from: 3 }], ["cisterny", { count: 3, from: 0 }]]);
    // jiný počet než před změnou: obě změny zůstanou
    const db3 = await memoryD1();
    const run3 = (n, m) => recordOutages(db3, [o({ relief: rel(n) })], { providers: ["x"], now: at(m) });
    await run3(3, 0);
    await run3(0, 5);
    await run3(5, 10);
    assert.deepEqual((await logs(db3)).filter((l) => l.typ !== "zacatek").map((l) => [l.typ, l.data]), [["cisterny", { count: 0, from: 3 }], ["cisterny", { count: 5, from: 0 }]]);
    // stejný počet: nic nového (ani při jiném obsahu cisteren)
    const db4 = await memoryD1();
    await recordOutages(db4, [o({ relief: rel(2) })], { providers: ["x"], now: at(0) });
    await recordOutages(db4, [o({ relief: { cisterny: [{ adresa: "Jiná" }, { adresa: "Další" }] } })], { providers: ["x"], now: at(10) });
    assert.deepEqual((await logs(db4)).map((l) => l.typ), ["zacatek"]);
  };
}

test("článek: změna počtu cisteren (from je číslo, ne datum) stránku neshodí", async () => {
  const { articlePage } = await import("../src/articles.js");
  const row = { id: 2487, uid: "veolia:h326010964", provider: "pvk", utility: "voda", kind: "porucha", status: "ukoncena", place: "Bydžovská · Praha", obec: "Praha", streets: '["Bydžovská"]', addresses_count: 12, start: "2026-12-30T08:40", end_est: "2026-12-30T14:00", ended_at: "2026-12-30T11:01:00.883Z", relief: '{"nahradniZasobovani":true}', first_seen: "2026-12-30T08:20:54.498Z", last_seen: "2026-12-30T10:30:55.654Z", updated_at: "2026-12-30T11:01:00.883Z" };
  const logs = [
    { at: "2026-12-30T10:30:55.654Z", typ: "zmena-konce", data: '{"from":"2026-12-30T15:00","to":"2026-12-30T14:00"}' },
    { at: "2026-12-30T10:30:55.654Z", typ: "cisterny", data: '{"count":0,"from":1}' },
  ];
  for (const [lang, veta, konec] of [["cs", "Cisteren s pitnou vodou v okolí: 0.", "14:00 (dříve"], ["en", "Water tankers nearby: 0.", "14:00 (previously"]]) {
    const r = articlePage({ origin: "https://vypadlo.cz", row, logs, ctx: { stats: {}, related: [], sbiraniOd: "2026-11-29" }, lang });
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes(veta));
    assert.ok(html.includes(konec));
  }
});
