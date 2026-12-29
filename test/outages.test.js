import { test } from "node:test";
import assert from "node:assert/strict";
import { recordOutages } from "../src/outages.js";
import { memoryD1 } from "./d1.js";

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

test("statistiky ze všech zdrojů", async () => {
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
});

test("widget pro web obce", async () => {
  const { townWidget } = await import("../src/towns.js");
  const res = townWidget({ origin: "https://vypadlo.cz", town: { obec: "Brno", slug: "brno" }, rows: [{ id: 5, utility: "voda", kind: "porucha", status: "probiha", place: "Pohankova · Brno", obec: "Brno", start: "2026-11-30T08:00", end_est: "2026-11-30T15:00", first_seen: "2026-11-30T07:00:00Z" }] });
  assert.equal(res.headers.get("X-Embeddable"), "1");
  const html = await res.text();
  assert.match(html, /Pohankova/);
  assert.match(html, /https:\/\/vypadlo\.cz\/obec\/brno/);
});

test("návody proud a teplo", async () => {
  const { utilityGuidePage } = await import("../src/guides.js");
  for (const u of ["elektrina", "teplo"]) for (const lang of ["cs", "en"]) {
    const html = await utilityGuidePage({ origin: "https://vypadlo.cz", utility: u, lang, rows: [{ status: "probiha" }, { status: "planovana" }] }).text();
    assert.match(html, /<h1>/);
    assert.match(html, lang === "cs" ? /1 probíhající výpadek/ : /1 ongoing outage/);
  }
});

test("stránka zdrojů", async () => {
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
});

test("Atom feed", async () => {
  const { atomFeed } = await import("../src/feed.js");
  const rows = [{ id: 7, uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: "Chorvatská · Praha 10 - Vinohrady", obec: "Praha", streets: '["Chorvatská"]', addresses_count: 3, start: "2099-12-01T08:00", end_est: "2099-12-01T16:00", first_seen: "2026-11-30T00:00:00Z", updated_at: "2026-11-30T00:00:00Z" }];
  const xml = await atomFeed({ origin: "https://vypadlo.cz", rows, title: "t", selfPath: "/feed.xml", htmlPath: "/" }).text();
  assert.match(xml, /<feed xmlns="http:\/\/www.w3.org\/2005\/Atom"/);
  assert.match(xml, /https:\/\/vypadlo.cz\/vypadek\/7-/);
  assert.match(xml, /Plánovaná odstávka elektřiny/);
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
});

test("otisk dat nezávisí na ID událostí mapy Veolie (mění se při přegenerování)", async () => {
  const { notifyFingerprint } = await import("../src/index.js");
  const ev = (id) => ({ id, zdroj: "SCVK", kind: "probiha", start: "2026-11-30T08:00", end: null, addresses: [{ adresa: "Hlavní 1, Děčín", lat: 50.7, lon: 14.2 }], polygons: [] });
  assert.equal(notifyFingerprint({ events: [ev("51401151")] }), notifyFingerprint({ events: [ev("51401166")] }));
  assert.notEqual(notifyFingerprint({ events: [ev("1")] }), notifyFingerprint({ events: [{ ...ev("1"), end: "2026-11-30T12:00" }] }));
});

test("stránky krajů: kraj podle obce nebo polohy, přehled a stránka kraje", async () => {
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
  assert.match(html, /Výpadky vody, proudu a tepla v Olomouckém kraji – teď 0, plánováno 1/);
  assert.match(html, /\/obec\/jesenik/);
  assert.doesNotMatch(html, /\/obec\/ostrava/);
  const hub = await regionsPage({ origin: "https://vypadlo.cz", rows }).text();
  assert.match(hub, /\/kraj\/moravskoslezsky-kraj/);
  assert.match(hub, /teď 1 · plánováno 0/);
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

test("redakční články: stránka, rozcestník, interní odkazy vedou na existující cesty", async () => {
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

test("detail výpadku: štítek stavu, fakta, výzva k upozornění a souvislosti bez data v titulku", async () => {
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
});
