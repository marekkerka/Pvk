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
