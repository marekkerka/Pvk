// Testy cílené na přeživší mutace jádra (mutační testování): každý assert hlídá konkrétní chování,
// které dřív žádný test nehlídal. Bez sítě, D1 v paměti.
import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

globalThis.fetch = async () => {
  throw new Error("test nesmí sahat na síť");
};
console.log = () => {}; // zdroje při chybě logují JSON řádky – v testech jen hluk

// ============================================================ public/match.js
const M = await import("../public/match.js");

test("match: evOf čte evidenční číslo i bez mezer kolem „č. ev.“", () => {
  assert.equal(M.evOf("Staré Splavy č.ev. 211, 47163 Doksy"), "211");
  assert.equal(M.evOf("Staré Splavy č.ev.211, 47163 Doksy"), "211"); // bez mezery za „ev.“
  assert.equal(M.evOf("Staré Splavy č. ev. 211"), "211");
  assert.equal(M.evOf("Staré Splavy č.ev. 211"), "211"); // bez mezery mezi „č.“ a „ev.“
  assert.equal(M.evOf("Chorvatská 1398/15"), null);
});

test("match: normStreet sjednotí „nám.“ a „tř.“ i bez mezery za tečkou", () => {
  assert.equal(M.normStreet("nám. Míru"), "náměstí míru");
  assert.equal(M.normStreet("nám.Míru"), "náměstí míru");
  assert.equal(M.normStreet("Jižní Nám.  Míru"), "jižní náměstí míru");
  assert.equal(M.normStreet("tř. Svobody"), "třída svobody");
  assert.equal(M.normStreet("tř.Svobody"), "třída svobody");
  assert.equal(M.normStreet("Vojtěšská  tř.  Svobody"), "vojtěšská třída svobody");
  assert.equal(M.normStreet(null), "");
});

test("match: bod adresy bez názvu / „Moje poloha“ má okruh 40 m, adresa s názvem 12 m", () => {
  // výpadek s adresou ~30 m od odběru (0.00027° lat ≈ 30 m)
  const o = { addresses: [{ lat: 50.0, lon: 14.4, t: "Jinde 1, Praha" }] };
  const subAt = { lat: 50.00027, lon: 14.4 };
  assert.ok(M.distanceM(subAt, o.addresses[0]) > 25 && M.distanceM(subAt, o.addresses[0]) < 35);
  assert.equal(M.hitsOutage(o, { ...subAt }), true, "bez názvu = poloha, 40 m");
  assert.equal(M.hitsOutage(o, { ...subAt, nazev: "Moje poloha" }), true, "Moje poloha, 40 m");
  assert.equal(M.hitsOutage(o, { ...subAt, nazev: "Ulice 5, Praha" }), false, "adresa s názvem jen 12 m");
  // body bez textové adresy se řídí stejnými okruhy
  const op = { points: [{ lat: 50.0, lon: 14.4 }] };
  assert.equal(M.hitsOutage(op, { ...subAt }), true);
  assert.equal(M.hitsOutage(op, { ...subAt, nazev: "Ulice 5, Praha" }), false);
  // poloha dál než 40 m netrefí
  assert.equal(M.hitsOutage(o, { lat: 50.0006, lon: 14.4 }), false);
});

test("match: partStreetHit respektuje část obce výpadku", () => {
  const o = { streetsPart: ["Hlavní"], obec: "Opava", castObce: "Kateřinky", lat: 49.9, lon: 17.9 };
  const base = { nazev: "Hlavní 5, Opava", lat: 49.9, lon: 17.9 };
  assert.equal(M.partStreetHit(o, { ...base, plna: "Hlavní 5, Kateřinky, 74701 Opava" }), true);
  assert.equal(M.partStreetHit(o, { ...base, plna: "Hlavní 5, Město, 74601 Opava" }), false);
  assert.equal(M.partStreetHit({ ...o, castObce: null }, { ...base, plna: "Hlavní 5, Město, 74601 Opava" }), true);
});

test("match: sameVeoliaHouse toleruje chybějící mezeru za čárkou v adrese z mapy Veolie", () => {
  const h = { nazev: "Sedláčkova 1357/12, Pražské Předměstí, 50002 Hradec Králové", plna: "Sedláčkova 1357/12, Pražské Předměstí, 50002 Hradec Králové", lat: 50.2, lon: 15.8 };
  assert.equal(M.sameVeoliaHouse({ adresa: "Sedláčkova 12, Hradec Králové", lat: 50.2, lon: 15.8 }, h), true);
  assert.equal(M.sameVeoliaHouse({ adresa: "Sedláčkova 12,Hradec Králové", lat: 50.2, lon: 15.8 }, h), true);
  assert.equal(M.sameVeoliaHouse({ adresa: "Sedláčkova 13, Hradec Králové", lat: 50.2, lon: 15.8 }, h), false);
  assert.equal(M.sameVeoliaHouse({ adresa: "Sedláčkova 12, Plzeň", lat: 50.2, lon: 15.8 }, h), false);
});

test("match: eventOutage – ulice z webu vodárny jen u události bez adres", () => {
  const bez = M.eventOutage({ id: 1, webStreets: ["Dlouhá", "Krátká"], addresses: [] });
  assert.deepEqual(bez.streets, ["Dlouhá", "Krátká"]);
  const bezWeb = M.eventOutage({ id: 2 });
  assert.deepEqual(bezWeb.streets, []);
  const s = M.eventOutage({ id: 3, webStreets: ["Dlouhá"], addresses: [{ adresa: "Dlouhá 1, Brno", lat: 49.2, lon: 16.6 }] });
  assert.deepEqual(s.streets, []);
  assert.deepEqual(s.addresses, [{ t: "Dlouhá 1, Brno", lat: 49.2, lon: 16.6 }]);
});

// ============================================================ src/outages.js
const O = await import("../src/outages.js");

test("outages: endFromNote čte datum i čas v různých zápisech (jedno- i dvouciferné, mezery)", () => {
  const st = "2026-12-01T10:00";
  assert.equal(O.endFromNote("Do 2. 12. 2026, 15:00", st), "2026-12-02T15:00");
  assert.equal(O.endFromNote("Do 2.12.2026,15:00", st), "2026-12-02T15:00", "bez mezer");
  assert.equal(O.endFromNote("do 2.  12.  2026,  15:00", st), "2026-12-02T15:00", "víc mezer");
  assert.equal(O.endFromNote("do 2. 12. 2026 15.30", st), "2026-12-02T15:30", "bez čárky, tečka v čase");
  assert.equal(O.endFromNote("do 2. 12. 2026, 9:30", st), "2026-12-02T09:30", "jednociferná hodina");
  assert.equal(O.endFromNote("do 3. 1. 2027, 9:30", st), "2027-01-03T09:30", "jednociferný den i měsíc");
  assert.equal(O.endFromNote("do 12. 12. 2026, 15:00", st), "2026-12-12T15:00");
  // jen čas: den začátku, nebo další den, když už minul
  assert.equal(O.endFromNote("předpoklad do 15:00", st), "2026-12-01T15:00");
  assert.equal(O.endFromNote("předpoklad do  15:00", st), "2026-12-01T15:00", "dvě mezery");
  assert.equal(O.endFromNote("předpoklad do 9:30", st), "2026-12-02T09:30", "čas před začátkem = další den");
  assert.equal(O.endFromNote("předpoklad do 10:00", st), "2026-12-02T10:00", "stejný čas jako začátek = další den");
  assert.equal(O.endFromNote("předpoklad do 23:30", st), "2026-12-01T23:30", "23 hodin je platné");
  assert.equal(O.endFromNote("předpoklad do 24:00", st), null, "24 hodin není platný čas");
  assert.equal(O.endFromNote("předpoklad do 15:00", null), null, "bez začátku nelze určit den");
  assert.equal(O.endFromNote("bez času", st), null);
  assert.equal(O.endFromNote(null, st), null);
});

test("outages: fromVeoliaEvents převezme z havárie PVK cisterny jako náhradní zásobování (adresa bez „P10, “)", () => {
  const ev = { id: 7, kind: "havarie", zdroj: "PVK", addresses: [{ adresa: "Opočenská 5, Praha 4", lat: 50.0, lon: 14.4 }], obec: "Praha", start: "2026-12-01T08:00", end: null, centroid: [50, 14.4] };
  const hav = [{ id: "h1", adresa: "Opočenská", impactsUrl: "https://x/impact", upresneni: "předpoklad do 15:00", mestskaCast: "Praha 4", castObce: "Kamýk", cisterny: [{ adresa: "P4, Opočenská 1", typ: "pitna", instalovano: true }, { adresa: "P10,Jinde 2", typ: "pitna", instalovano: false }] }];
  const [o] = O.fromVeoliaEvents([ev], hav);
  assert.equal(o.provider, "pvk");
  assert.deepEqual(o.relief, {
    nahradniZasobovani: true,
    cisterny: [
      { adresa: "Opočenská 1", typ: "pitna", naMiste: true },
      { adresa: "Jinde 2", typ: "pitna", naMiste: false },
    ],
  });
  assert.equal(o.endEst, "2026-12-01T15:00");
  assert.equal(o.mestskaCast, "Praha 4");
  assert.equal(o.castObce, "Kamýk");
  assert.equal(o.pvkHavarie, "h1");
});

test("outages: collectOutages – ulice havárií s omezením se drží jen při použitelném přehledu PVK", () => {
  const havarie = [
    { adresa: "Opočenská 5", impactsUrl: "https://x/i" },
    { adresa: "Dlouhá 1", supplyUrl: "https://x/s" },
    { adresa: "Krátká 2" }, // bez omezení dodávky
  ];
  const keep = (src) => O.collectOutages({ sources: { havarie: src }, havarie }).keepStreets;
  assert.deepEqual(keep({ ok: true }), ["Opočenská", "Dlouhá"], "čerstvý přehled (bez ageS)");
  assert.deepEqual(keep({ ok: true, archived: true, ageS: 100 }), ["Opočenská", "Dlouhá"], "záloha mladší než 6 h");
  assert.deepEqual(keep({ ok: true, archived: true, ageS: 6 * 3600 - 1 }), ["Opočenská", "Dlouhá"]);
  assert.deepEqual(keep({ ok: true, archived: true, ageS: 6 * 3600 }), [], "záloha přesně 6 h už ne");
  assert.deepEqual(keep({ ok: true, archived: true }), [], "záloha bez stáří ne");
  assert.deepEqual(keep({ ok: false }), []);
  assert.deepEqual(O.collectOutages({ sources: {}, havarie: undefined }).keepStreets, []);
  assert.deepEqual(O.collectOutages({ sources: { havarie: { ok: true } } }).keepStreets, [], "bez pole havarie");
});

const mk = (over) => ({ provider: "veolia-vz", utility: "voda", kind: "porucha", status: "probiha", place: "Lípa, Zlín", obec: "Zlín", streets: [], addressesCount: 1, start: "2026-11-30T07:00", endEst: "2026-11-30T18:00", uid: "veolia:h1", src: "VZ", ...over });
const logs = async (db) => (await db.prepare("SELECT vypadek_id, typ, data FROM vypadky_log ORDER BY id").all()).results.map((r) => [r.typ, JSON.parse(r.data)]);

test("outages: log konce nese předpokládaný konec, přeuidování nese staré a nové uid", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const opts = { providers: ["veolia-vz"] };
  await O.recordOutages(db, [mk({})], { ...opts, now: new Date("2026-11-30T08:00:00Z") });
  const r = await O.recordOutages(db, [], { ...opts, now: new Date("2026-11-30T09:00:00Z") });
  assert.equal(r.ukoncene.length, 1);
  const l = await logs(db);
  assert.deepEqual(l.map((x) => x[0]), ["zacatek", "konec"]);
  assert.deepEqual(l[0][1], { kind: "porucha", status: "probiha", start: "2026-11-30T07:00", endEst: "2026-11-30T18:00" });
  assert.deepEqual(l[1][1], { endEst: "2026-11-30T18:00" });
});

test("outages: nové uid (volnější shoda) se zapíše s původním i novým uid", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const opts = { providers: ["bvk"] };
  const a = { provider: "bvk", src: "bvk", utility: "voda", kind: "porucha", status: "probiha", place: "Staré místo", obec: "Brno", streets: [], start: "2026-11-30T07:00", endEst: null, uid: "bvk:stary" };
  await O.recordOutages(db, [a], { ...opts, now: new Date("2026-11-30T08:00:00Z") });
  const r = await O.recordOutages(db, [{ ...a, uid: "bvk:novy", place: "Jiný text místa" }], { ...opts, now: new Date("2026-11-30T08:20:00Z") });
  assert.equal(r.nove.length, 0);
  const l = await logs(db);
  assert.deepEqual(l.map((x) => x[0]), ["zacatek", "nove-uid"]);
  assert.deepEqual(l[1][1], { from: "bvk:stary", to: "bvk:novy" });
});

test("outages: výpadek zpět přesně po 30 min od konce už není kolísání zdroje (zapíše se „znovu“)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const opts = { providers: ["veolia-vz"] };
  const run = async (list, iso) => O.recordOutages(db, list, { ...opts, now: new Date(iso) });
  const types = async () => (await logs(db)).map((x) => x[0]);
  // 29 min 59 s od konce -> kolísání: záznam o konci zmizí, „znovu“ se nepřidá
  await run([mk({})], "2026-11-30T08:00:00Z");
  await run([], "2026-11-30T08:10:00Z");
  await run([mk({})], "2026-11-30T08:39:59Z");
  assert.deepEqual(await types(), ["zacatek"]);
  // přesně 30 min od konce -> skutečný návrat
  const db2 = await memoryD1();
  const run2 = async (list, iso) => O.recordOutages(db2, list, { ...opts, now: new Date(iso) });
  await run2([mk({})], "2026-11-30T08:00:00Z");
  await run2([], "2026-11-30T08:10:00Z");
  await run2([mk({})], "2026-11-30T08:40:00Z");
  assert.deepEqual((await logs(db2)).map((x) => x[0]), ["zacatek", "konec", "znovu"]);
});

// ============================================================ src/notify.js
const N = await import("../src/notify.js");
const { memoryStore } = await import("../src/store.js");

test("notify: inCzechia – všechny čtyři hranice obdélníku platí současně", () => {
  assert.equal(N.inCzechia(49.8, 15.5), true);
  assert.equal(N.inCzechia(48.5, 12.0), true, "hranice jsou uvnitř");
  assert.equal(N.inCzechia(51.1, 18.9), true);
  assert.equal(N.inCzechia(48.4, 15.5), false, "jižně");
  assert.equal(N.inCzechia(51.2, 15.5), false, "severně");
  assert.equal(N.inCzechia(49.8, 11.9), false, "západně");
  assert.equal(N.inCzechia(49.8, 19.0), false, "východně");
  assert.equal(N.inCzechia(40, 5), false);
});

test("notify: fmtDist – přesně 1000 m je už „1,0 km“", () => {
  assert.equal(N.fmtDist(999), "1000 m");
  assert.equal(N.fmtDist(1000), "1,0 km");
  assert.equal(N.fmtDist(234), "230 m");
  assert.equal(N.fmtDist(1540), "1,5 km");
});

const dataOf = (events, havarie = [], extra = undefined) => ({ events, havarie, extra });
const evAt = (over = {}) => ({ id: "e1", kind: "probiha", start: "2026-11-25T14:30", end: "2026-11-26T15:00", addresses: [{ adresa: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321 }], polygons: [], ...over });
const subAt = { id: "s1", nazev: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321, channel: "email", email: "t@example.cz", origin: "https://vypadlo.cz", confirmed: true };

test("notify: computeState – cisterny: předpona „P4,“ se čistí i bez mezery, poloměr je včetně hranice, bez polohy se ignorují", () => {
  const h = [{ adresa: "X", cisterny: [{ adresa: "P4,Opočenská 1", typ: "R", instalovano: true, lat: 50.0411, lon: 14.3233 }, { adresa: "Bez polohy 2", typ: "R" }] }];
  const st = N.computeState(subAt, dataOf([], h));
  assert.equal(st.tankers.length, 1);
  assert.equal(st.tankers[0].adresa, "Opočenská 1");
  assert.equal(st.tankers[0].key, "Opočenská 1");
  // extra cisterny: s polohou ano, bez polohy ne; klíč z id, jinak z adresy
  const ex = { tankers: [{ id: "t-1", adresa: "P1, Ulice 3", typ: "R", lat: 50.0411, lon: 14.3233 }, { id: "t-2", adresa: "Bez polohy" }, { adresa: "P2,Druhá 4", lat: 50.0412, lon: 14.3233 }] };
  const st2 = N.computeState(subAt, dataOf([], [], ex));
  assert.deepEqual(st2.tankers.map((t) => [t.key, t.adresa]), [["t-1", "Ulice 3"], ["Druhá 4", "Druhá 4"]]);
  // hranice poloměru: přesně 1500 m patří mezi blízké (sub v bodě 0,0 – vzdálenost vychází přesně 1500)
  const z = { id: "z", nazev: "Nikde 1", lat: 0, lon: 0 };
  const edge = { id: "t-e", adresa: "Okraj 1", lat: 0, lon: 0.013489824088780957 };
  assert.equal(M.distanceM({ lat: 0, lon: 0 }, edge), N.TANKER_RADIUS_M);
  assert.deepEqual(N.computeState(z, dataOf([], [], { tankers: [edge] })).tankers.map((t) => t.key), ["t-e"]);
  assert.deepEqual(N.computeState(z, dataOf([], [{ adresa: "H", cisterny: [{ ...edge, adresa: "Okraj 1" }] }])).tankers.length, 1);
  assert.equal(N.computeState(z, dataOf([], [], { tankers: [{ ...edge, lon: 0.0135 }] })).tankers.length, 0);
});

test("notify: carryOver – bez nenačtených zdrojů nebo bez minulého stavu vrací aktuální stav beze změny", () => {
  const prev = { running: { id: "a", zdroj: "SCVK" }, planned: [{ id: "p", zdroj: "SCVK", start: "x" }] };
  const mkCur = () => ({ running: null, planned: [] });
  assert.deepEqual(N.carryOver(prev, mkCur(), undefined), mkCur());
  assert.deepEqual(N.carryOver(prev, mkCur(), new Set()), mkCur());
  assert.deepEqual(N.carryOver(null, mkCur(), new Set(["SCVK"])), mkCur());
  const c = N.carryOver(prev, mkCur(), new Set(["SCVK"]));
  assert.equal(c.running.id, "a");
  assert.equal(c.planned.length, 1);
});

const mkState = (over = {}) => ({ v: N.STATE_V, running: null, planned: [], tankers: [], util: {}, ...over });

test("notify: připomínka odstávky – „dnes“ jen když je to týž den, nebo zbývá méně než 6 h", () => {
  // zima: pražský čas = UTC+1. Start 2. 12. 02:00, teď 1. 12. 20:00 místního času = přesně 6 h předem, jiný den
  const planned = [{ id: "p1", start: "2026-12-02T02:00", end: "2026-12-02T06:00", zdroj: "PVK" }];
  const prev = mkState({ planned });
  const cur = mkState({ planned });
  const at = (iso) => N.diffStates({ ...subAt, nazev: "Bellušova 50, Praha" }, prev, cur, Date.parse(iso));
  const six = at("2026-12-01T19:00:00Z");
  assert.equal(six.length, 1);
  assert.match(six[0].title, /Zítra odstávka vody/);
  const five = at("2026-12-01T20:00:00Z"); // 5 h předem
  assert.equal(five.length, 1);
  assert.match(five[0].title, /Dnes odstávka vody/);
  // dál než 14 h se nepřipomíná, po začátku už vůbec
  assert.deepEqual(at("2026-12-01T10:00:00Z"), []);
  assert.deepEqual(at("2026-12-02T01:30:00Z"), []);
  // stejný den, ale víc než 6 h
  const same = N.diffStates(subAt, mkState({ planned: [{ ...planned[0], start: "2026-12-02T20:00", end: "2026-12-02T23:00" }] }), mkState({ planned: [{ ...planned[0], start: "2026-12-02T20:00", end: "2026-12-02T23:00" }] }), Date.parse("2026-12-02T08:00:00Z"));
  assert.match(same[0].title, /Dnes odstávka/);
});

test("notify: název místa – „Moje poloha“ a odběr bez názvu se v textu nahradí obecným popisem", () => {
  const run = (nazev) => {
    const s = { ...subAt, nazev };
    return [N.diffStates(s, mkState(), mkState({ running: { id: "1", end: "2026-11-26T15:00", kind: "probiha", zdroj: "PVK" }, tankers: [] }))[0].title, N.summaryMessage(s, mkState()).message];
  };
  const [t1, s1] = run("Moje poloha");
  assert.match(t1, /: vaše poloha$/);
  assert.match(s1, /^Upozornění pro vaši polohu jsou zapnutá\./);
  const [t2, s2] = run(undefined);
  assert.match(t2, /: vaše poloha$/);
  assert.match(s2, /^Upozornění pro vaši polohu/);
  const [t3, s3] = run("Bellušova 50, Praha");
  assert.match(t3, /: Bellušova 50$/, "„, Praha“ se z názvu odřízne");
  assert.match(s3, /^Upozornění pro Bellušova 50 jsou/);
  // anglicky
  const en = N.diffStates({ ...subAt, lang: "en", nazev: "Moje poloha" }, mkState(), mkState({ running: { id: "1", end: null, kind: "probiha", zdroj: "PVK" } }))[0].title;
  assert.match(en, /: your location$/);
  assert.match(N.summaryMessage({ ...subAt, lang: "en", nazev: "Moje poloha" }, mkState()).message, /^Alerts for your location are on\./);
});

test("notify: plánovaná výluka pod novým id (stejný zdroj a začátek) se neohlásí znovu", () => {
  const p = (id, start = "2026-12-02T08:00", zdroj = "PVK") => ({ id, start, end: "2026-12-02T15:00", zdroj });
  const prev = mkState({ planned: [p("a")] });
  assert.deepEqual(N.diffStates(subAt, prev, mkState({ planned: [p("b")] })).filter((m) => /Plánovaná/.test(m.title)), [], "nové id, stejný začátek a zdroj");
  assert.equal(N.diffStates(subAt, prev, mkState({ planned: [p("b", "2026-12-03T08:00")] })).filter((m) => /Plánovaná/.test(m.title)).length, 1, "jiný začátek = nová výluka");
  assert.equal(N.diffStates(subAt, prev, mkState({ planned: [p("b", "2026-12-02T08:00", "SCVK")] })).filter((m) => /Plánovaná/.test(m.title)).length, 1, "jiný zdroj = nová výluka");
  assert.equal(N.diffStates(subAt, mkState(), mkState({ planned: [p("b")] })).filter((m) => /Plánovaná/.test(m.title)).length, 1, "bez minulých plánovaných");
});

test("notify: sendNtfy – tlačítko a odkaz podle jazyka odběru", async () => {
  const bodies = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => (bodies.push(JSON.parse(init.body)), { ok: true });
  try {
    const msg = { title: "T", message: "M", tags: ["x"], priority: 3 };
    await N.sendNtfy({ topic: "t", origin: "https://vypadlo.cz", lang: "en" }, msg);
    await N.sendNtfy({ topic: "t", origin: "https://vypadlo.cz", lang: "cs" }, msg);
    await N.sendNtfy({ topic: "t" }, { ...msg, lat: 50.1, lon: 14.2 });
  } finally {
    globalThis.fetch = orig;
  }
  assert.deepEqual(bodies[0].actions, [{ action: "view", label: "Open map", url: "https://vypadlo.cz/en/" }]);
  assert.deepEqual(bodies[1].actions, [{ action: "view", label: "Otevřít mapu", url: "https://vypadlo.cz/" }]);
  assert.equal(bodies[1].click, "https://vypadlo.cz");
  assert.equal(bodies[2].actions, undefined);
  assert.equal(bodies[2].click, "https://www.google.com/maps/dir/?api=1&destination=50.1,14.2&travelmode=walking");
});

async function harness(subs, states = {}) {
  const store = memoryStore(subs.map((s) => ({ ...s })), states);
  const sent = [];
  let fail = null;
  const env = { MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", EMAIL: { send: async (m) => (fail ? Promise.reject(new Error(fail)) : (sent.push(m.subject), { messageId: "x" })) } };
  return { store, sent, setFail: (f) => (fail = f), run: (d, opts) => N.runNotifications(env, d, () => {}, store, opts) };
}
const liveData = (events) => ({ events, havarie: [], sources: { events: { ok: true }, havarie: { ok: true } } });

test("notify: rozpočet požadavků – přesně vyčerpaný rozpočet nic neodkládá, nulový odloží vše bez posunu stavu", async () => {
  const subs = [subAt, { ...subAt, id: "s2" }];
  // rozpočet 2, dvě zprávy po jedné: obě odejdou, nic se neodloží
  let h = await harness(subs);
  await h.run(liveData([]));
  let r = await h.run(liveData([evAt()]), { budget: 2 });
  assert.deepEqual(r, { subs: 2, sent: 2, gone: 0, failed: undefined, deferred: undefined, capped: undefined, wrote: 2 });
  assert.equal(h.sent.length, 2);
  // rozpočet 0: nic neodejde, odběry se odloží a jejich stav zůstane (zprávy přijdou příště)
  h = await harness(subs);
  await h.run(liveData([]));
  r = await h.run(liveData([evAt()]), { budget: 0 });
  assert.equal(r.sent, 0);
  assert.equal(r.deferred, 2);
  assert.equal(r.wrote, 0);
  assert.equal(h.store._states.s1.running, null, "stav se neposunul");
  r = await h.run(liveData([evAt()]), { budget: 10 });
  assert.equal(r.sent, 2);
  assert.equal(r.deferred, undefined);
});

test("notify: výsledek běhu hlásí selhání odeslání (failed) a vynechává nulová počítadla", async () => {
  const h = await harness([subAt]);
  await h.run(liveData([]));
  h.setFail("Email Service E_INTERNAL_SERVER_ERROR");
  const r = await h.run(liveData([evAt()]));
  assert.equal(r.failed, 1);
  assert.equal(r.deferred, 1);
  assert.equal(r.capped, undefined);
  assert.equal(r.sent, 0);
});

// ============================================================ src/data.js
const D = await import("../src/data.js");
const { pragueNow, ZDROJE, EXTRA_WFS } = await import("../src/wfs.js");

test("data: allTankers – cisterny PVK i jiných vodáren (adresa, příznak „na místě“)", () => {
  const out = D.allTankers({
    havarie: [{ adresa: "Jeremiášova", castObce: "Stodůlky", mestskaCast: "Praha 13", upresneni: "x", cisterny: [{ typ: "Rozvoz", adresa: "P5, Hábova 1518/26", instalovano: true, potvrzeno: "25.11.", lat: 50, lon: 14 }, { typ: "Voznice", adresa: "P10,Kejhova 1", instalovano: false }, { typ: "Voznice" }] }],
    extra: { tankers: [{ typ: "Cisterna", adresa: "Dlouhá 1", instalovano: true, lat: 49, lon: 16 }, { typ: "Cisterna", instalovano: 0 }] },
  });
  assert.deepEqual(out.map((t) => [t.adresa, t.instalovano]), [["Hábova 1518/26", true], ["Kejhova 1", false], ["", false], ["Dlouhá 1", true], ["", false]]);
  assert.equal(out[0].havarie.castObce, "Stodůlky");
  assert.equal(out[0].potvrzeno, "25.11.");
  assert.equal(out[1].lat, null);
  assert.equal(out[3].potvrzeno, null);
  assert.deepEqual(out[3].havarie, { adresa: null, castObce: null, mestskaCast: null, upresneni: null });
});

// --- buildData nad podvrženou sítí: každý scénář posune čas o 13 h, ať cache z minulého scénáře vyprší ---
const realNow = Date.now.bind(Date);
let skew = 0;
let frozen = null; // pevný čas pro testy hranic (ms)
Date.now = () => frozen ?? realNow() + skew;
const nextScenario = () => (skew += 13 * 3600 * 1000);

const HAV_LIST = `<h2 class="h2big">Přehled řešených havárií k 29. 11. 2026, 19:30</h2>
<div class="havarie sortable">
  <div class="hrow">
    <div class="hcol hcol-s">Praha 13<span>, </span></div>
    <div class="hcol hcol-s">Stodůlky<span>, </span></div>
    <div class="hcol hcol-s">Jeremiášova / Lýskova</div>
    <div class="hcol"><a href="/aktuality/havarie/?action=detail&hId=10692499&show=impacts">Ano</a></div>
    <div class="hcol"><a href="/aktuality/havarie/?action=detail&hId=10692499&show=supply">Ano</a></div>
    <div class="hcol hsm">předpoklad do 22:00</div>
  </div>
</div>`;
const SUPPLY = `<table><tbody><tr><td>Rozvoz</td><td>P5, Hábova 1518/26</td><td>Ano</td><td>25.11.2026 19:43</td></tr></tbody></table>`;
const IMPACTS = `<p class="list">Oblast s omezením<br />Praha, Dykova 1025/8<br /></p>`;
const plannedHtml = (days) => days.map((d, i) => `<a href="/aktuality/planovane-vyluky/v${i}" class="item"><h2>Přerušení dodávky vody v části Praha 19 - Kbely dne ${Number(d.slice(8))}. ${Number(d.slice(5, 7))}. ${d.slice(0, 4)}</h2><p>Dne ${Number(d.slice(8))}. ${Number(d.slice(5, 7))}. ${d.slice(0, 4)} od 8:00 hod. do 14:00 hod. v ulici Hlavní.</p></a>`).join("");
const wfsFeature = (zdroj, id) => ({ type: "Feature", properties: { id, zdroj, hlasenka: `${id}00`, typ: "Havar", datum_zahajeni: "2099-01-01 08:00", datum_ukonceni: "2099-12-31 08:00" }, geometry: { type: "Point", coordinates: [14.4, 50.0] } });

/** cfg: pvk/other/extra = "ok" | "fail" (WFS vodárny), features = {zdroj: [feature]}, havarie, planned: [dny] */
function fakeNet(cfg = {}) {
  const calls = [];
  const json = (o) => ({ ok: true, status: 200, url: "", text: async () => JSON.stringify(o), json: async () => o });
  const html = (s) => ({ ok: true, status: 200, url: "", text: async () => s });
  globalThis.fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    const u = decodeURIComponent(url);
    if (/ppu_pu_om/i.test(u) && u.includes("mapy.veoliavoda.cz")) {
      const isPvk = u.includes(">PVK<");
      if ((isPvk ? cfg.pvk : cfg.other) === "fail") throw new Error("WFS nejde");
      const want = isPvk ? ["PVK"] : ZDROJE.filter((z) => z !== "PVK");
      return json({ features: want.flatMap((z) => cfg.features?.[z] || []) });
    }
    if (cfg.geocode && /typeName=c_adresa/i.test(u)) return json({ features: [{ properties: { nazev: "Hábova 26, Praha", cp: 1518, co: "26" }, geometry: { type: "Point", coordinates: [14.32, 50.04] } }] });
    const ex = EXTRA_WFS.find((x) => url.startsWith(x.base));
    if (ex) {
      if (cfg.extra === "fail") throw new Error("server nejde");
      return json({ features: cfg.features?.[ex.zdroj] || [] });
    }
    if (url.includes("show=supply")) return html(SUPPLY);
    if (url.includes("show=impacts")) return html(IMPACTS);
    if (url.includes("pvk.cz/aktuality/havarie")) {
      if (cfg.havarie === "fail") throw new Error("pvk.cz nejde");
      return html(HAV_LIST);
    }
    if (url.includes("planovane-vyluky")) return url.includes("page=2") ? html("") : html(plannedHtml(cfg.planned || []));
    throw new Error(`síť není k dispozici: ${url}`);
  };
  return calls;
}
const dayShift = (n) => new Date(Date.parse(`${pragueNow().slice(0, 10)}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

test("data: buildData – všechno načteno: události z mapy i z vlastních serverů, plánované jen dnešní a budoucí, cisterny bez polohy = neúplný seznam", async () => {
  nextScenario();
  const today = pragueNow().slice(0, 10);
  fakeNet({ features: { SCV: [wfsFeature("SCV", "1")], SCVK: [wfsFeature("SCVK", "2")], PVK: [wfsFeature("PVK", "3")] }, planned: [dayShift(-1), today, dayShift(1)] });
  const d = await D.buildData({ fresh: false });
  assert.deepEqual(d.events.map((e) => e.zdroj).sort(), ["PVK", "SCV", "SCVK"], "události PVK, vodáren mapy Veolie i vlastních serverů");
  assert.equal(d.sources.events.ok, true);
  assert.equal(d.sources.events.stale, false);
  assert.equal(d.sources.events.partial, undefined);
  assert.equal(d.sources.events.failed, undefined);
  assert.deepEqual(d.planovane.map((p) => p.datum), [today, dayShift(1)], "včerejší se zahodí, dnešní zůstane");
  // adresu cisterny nejde zjistit (síť pro geokódování není) -> seznam cisteren je neúplný
  assert.equal(d.havarie.length, 1);
  assert.equal(d.havarie[0].cisterny[0].geoError, true);
  assert.equal(d.sources.havarie.tankersComplete, false);
});

test("data: buildData – nejde jen část vodáren: výsledek je čerstvý, ale „partial“ a se seznamem nenačtených", async () => {
  nextScenario();
  fakeNet({ features: { SCV: [wfsFeature("SCV", "1")] }, extra: "fail", havarie: "fail", planned: [] });
  const d = await D.buildData({ fresh: false });
  assert.equal(d.sources.events.ok, true);
  assert.deepEqual(d.events.map((e) => e.zdroj), ["SCV"], "vodárny mapy Veolie se načetly, i když vlastní servery ne");
  assert.deepEqual(d.sources.events.failed, EXTRA_WFS.map((x) => x.zdroj));
  assert.equal(d.sources.havarie.ok, false);
  assert.equal(d.sources.havarie.error, "pvk.cz nejde");
  assert.equal(d.sources.planovane.ok, true);
  assert.deepEqual(d.planovane, []);
});

test("data: buildData – mapa Veolie ani SčVK z Workeru nejdou: PVK, ostatní vodárny i SčVK z relay (ADR 0040)", async () => {
  nextScenario();
  fakeNet({ pvk: "fail", other: "fail", extra: "fail" });
  const at = new Date(Date.now()).toISOString();
  const other = ZDROJE.filter((z) => z !== "PVK");
  const relay = Object.fromEntries([...other.map((z) => [`wfs-${z.toLowerCase()}`, { at, json: { features: z === "SCV" ? [wfsFeature("SCV", "1")] : [] } }]), ["wfs-pvk", { at, json: { features: [wfsFeature("PVK", "3")] } }], ["wfs-scvk", { at, json: { features: [wfsFeature("SCVK", "2")] } }]]);
  const log = console.log;
  console.log = () => {};
  try {
    const d = await D.buildData({ fresh: false, relay });
    assert.deepEqual(d.events.map((e) => e.zdroj).sort(), ["PVK", "SCV", "SCVK"]);
    assert.deepEqual(d.sources.events.failed, ["VP"], "jen Plzeň (bez relay) chybí");
  } finally {
    console.log = log;
  }
});

test("data: buildData – vodárny mapy Veolie nejdou, ale vlastní servery ano (a obráceně)", async () => {
  nextScenario();
  fakeNet({ other: "fail", features: { SCVK: [wfsFeature("SCVK", "2")], PVK: [wfsFeature("PVK", "3")] } });
  const d = await D.buildData({ fresh: false });
  assert.deepEqual(d.events.map((e) => e.zdroj).sort(), ["PVK", "SCVK"]);
  assert.deepEqual(d.sources.events.failed, ZDROJE.filter((z) => z !== "PVK"));
});

test("data: buildData – PVK nejde, ostatní ano: data jsou „stale“ a „partial“, PVK ve failed", async () => {
  nextScenario();
  fakeNet({ pvk: "fail", features: { SCV: [wfsFeature("SCV", "1")] } });
  const d = await D.buildData({ fresh: false });
  assert.equal(d.sources.events.ok, true);
  assert.equal(d.sources.events.stale, true);
  assert.equal(d.sources.events.partial, true);
  assert.deepEqual(d.sources.events.failed, ["PVK"]);
  assert.deepEqual(d.events.map((e) => e.zdroj), ["SCV"]);
});

test("data: buildData – převzaté události ostatních vodáren (reuseOther) se nestahují a jejich failed se zachová", async () => {
  nextScenario();
  const calls = fakeNet({ features: { PVK: [wfsFeature("PVK", "3")] } });
  const reuse = { events: [], failed: ["SCVK"], fetchedAt: Date.now() };
  const d = await D.buildData({ fresh: true, reuseOther: reuse, minute: 1 });
  assert.deepEqual(d.sources.events.failed, ["SCVK"]);
  assert.deepEqual(d.sources.events.otherFailed, ["SCVK"], "otherFailed je z převzatých dat");
  assert.equal(calls.filter((u) => /ppu_pu_om/i.test(u) && !decodeURIComponent(u).includes(">PVK<")).length, 0, "ostatní vodárny se znovu nestahují");
});

test("data: buildData – bez zdrojů a bez zálohy jsou události prázdné a zdroje nedostupné", async () => {
  nextScenario();
  fakeNet({ pvk: "fail", other: "fail", extra: "fail", havarie: "fail" });
  D.setArchiveLoader(null);
  const d = await D.buildData({ fresh: false });
  assert.equal(d.sources.events.ok, false);
  assert.deepEqual(d.events, []);
  assert.equal(d.sources.havarie.ok, false);
});

test("data: buildData – záloha z D1 nahradí nedostupné zdroje (ok, stale, archived) a náhradní události se pak nestahují", async () => {
  nextScenario();
  const calls = fakeNet({ pvk: "fail", other: "fail", extra: "fail", havarie: "fail", planned: [] });
  const at = new Date(realNow() + skew - 3600 * 1000).toISOString();
  D.setArchiveLoader(async () => ({
    at,
    data: {
      events: [{ id: "a1", zdroj: "SCV", hlasenka: "1", kind: "probiha", start: "2099-01-01T08:00", end: "2099-12-31T08:00", addresses: [], polygons: [] }],
      havarie: [{ id: "x", adresa: "Archivní", cisterny: [], impactsUrl: "https://www.pvk.cz/aktuality/havarie/?action=detail&hId=1&show=impacts" }],
      sources: { events: { ok: true, url: "u" }, havarie: { ok: true } },
    },
  }));
  try {
    const d = await D.buildData({ fresh: true, minute: 1 });
    assert.equal(d.sources.events.ok, true);
    assert.equal(d.sources.events.archived, true);
    assert.equal(d.sources.events.stale, true);
    assert.equal(d.sources.havarie.ok, true);
    assert.equal(d.sources.havarie.archived, true);
    assert.deepEqual(d.events.map((e) => e.id), ["a1"]);
    assert.deepEqual(d.havarie.map((h) => h.adresa), ["Archivní"]);
    assert.ok(d.sources.events.ageS >= 3590, "stáří je podle zálohy");
    assert.ok(d.sources.events.error, "chyba zdroje zůstává vidět");
    assert.equal(calls.filter((u) => u.includes("show=impacts")).length, 0, "ze zálohy se náhradní události PVK nedělají");
  } finally {
    D.setArchiveLoader(null);
  }
});

test("data: buildData (cron) – havárie PVK bez události na mapě: z živých dat se stáhne seznam dotčených adres", async () => {
  nextScenario();
  const calls = fakeNet({ features: {}, planned: [] });
  const d = await D.buildData({ fresh: true, minute: 1 });
  assert.equal(d.sources.events.archived, undefined);
  assert.ok(calls.some((u) => u.includes("show=impacts")), "živá data -> náhradní události ze seznamu adres");
  assert.ok(Array.isArray(d.events));
});

test("data: buildData – nenačtená vodárna mapy Veolie se převezme ze zálohy (carried)", async () => {
  nextScenario();
  fakeNet({ features: { PVK: [] }, other: "fail", extra: "fail", planned: [] });
  const at = new Date(realNow() + skew - 60 * 1000).toISOString();
  D.setArchiveLoader(async () => ({ at, data: { events: [{ id: "c1", zdroj: "SCV", hlasenka: "5", kind: "probiha", start: "2099-01-01T08:00", end: "2099-12-31T08:00", addresses: [], polygons: [] }], sources: {} } }));
  try {
    const d = await D.buildData({ fresh: false });
    assert.deepEqual(d.events.map((e) => [e.id, e.carried]), [["c1", true]]);
    assert.ok(d.sources.events.carried.includes("SCV"));
  } finally {
    D.setArchiveLoader(null);
  }
});

test("data: buildData – adresa cisterny se geokóduje (poloha, přesnost) a seznam cisteren je pak úplný", async () => {
  nextScenario();
  fakeNet({ geocode: true, planned: [] });
  const d = await D.buildData({ fresh: false });
  const c = d.havarie[0].cisterny[0];
  assert.equal(c.lat, 50.04);
  assert.equal(c.lon, 14.32);
  assert.equal(c.presnaPoloha, true);
  assert.equal(c.geoError, undefined);
  assert.equal(d.sources.havarie.tankersComplete, true);
});

test("data: getData – starý uložený stav spustí živé stažení; návštěva dostane živá data, a když nestihne, uložený stav", async () => {
  nextScenario();
  const calls = fakeNet({ features: { SCV: [wfsFeature("SCV", "9")] }, planned: [] });
  const at = new Date(realNow() + skew - 20 * 60 * 1000).toISOString(); // starší než 15 min
  const snap = { at, data: { events: [], havarie: [], planovane: [], sources: { events: { ok: true, fetchedAt: at } }, extra: { outages: [], meta: {} } } };
  D.setArchiveLoader(async () => snap);
  try {
    const live = await D.getData({ budgetMs: 5000 });
    assert.ok(calls.length > 0, "živé stažení se spustilo");
    assert.notEqual(live.timing.fromSnapshot, true);
    assert.deepEqual(live.events.map((e) => e.zdroj), ["SCV"]);
    // čerstvý uložený stav (do 15 min) se jen vrátí, zdroje se nestahují
    nextScenario();
    const calls2 = fakeNet({});
    const fresh = { ...snap, at: new Date(realNow() + skew - 60 * 1000).toISOString() };
    D.setArchiveLoader(async () => fresh);
    const d = await D.getData({ budgetMs: 5000 });
    assert.equal(d.timing.fromSnapshot, true);
    assert.equal(calls2.length, 0);
  } finally {
    D.setArchiveLoader(null);
  }
});

// ============================================================ src/history.js
const H = await import("../src/history.js");

test("history: streetOf – předpona „P5,“ bez mezery a okrajové mezery", () => {
  assert.equal(H.streetOf("P5,Hábova 1518/26"), "Hábova");
  assert.equal(H.streetOf("  Dykova  "), "Dykova");
  assert.equal(H.streetOf("P10, U Stavoservisu; Černokostelecká"), "U Stavoservisu");
});

const hav = (over = {}) => ({ id: "h1", adresa: "Dykova 1165/15", castObce: "Vinohrady", mestskaCast: "Praha 10", upresneni: null, impactsUrl: null, supplyUrl: null, cisterny: [], ...over });
const histData = (havarie, havSrc = { ok: true }) => ({ havarie, events: [], planovane: [], sources: { havarie: havSrc, events: { ok: true, fetchedAt: "x" }, planovane: { ok: true } }, extra: { outages: [], meta: {} } });
const histLog = async (db) => (await db.prepare("SELECT typ FROM udalosti_log ORDER BY id").all()).results.map((r) => r.typ);
const geoNet = (ok) => {
  let n = 0;
  globalThis.fetch = async () => {
    n++;
    if (!ok) throw new Error("geokódování nejde");
    const body = JSON.stringify({ features: [{ properties: { nazev: "Dykova 15, Praha", cp: 1165, co: "15" }, geometry: { type: "Point", coordinates: [14.45, 50.07] } }] });
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  };
  return () => n;
};

test("history: havárie se zapisují jen z čerstvého přehledu PVK (ok, ne stale, ne archivní; partial smí)", async (t) => {
  geoNet(false);
  const cases = [
    [{ ok: true }, 1],
    [{ ok: true, stale: true, partial: true }, 1],
    [{ ok: true, stale: true }, 0],
    [{ ok: true, archived: true }, 0],
    [{ ok: true, stale: true, partial: true, archived: true }, 0],
    [{ ok: false, error: "x" }, 0],
    [{ ok: false, archived: true }, 0],
    [undefined, 0],
  ];
  for (const [src, nove] of cases) {
    const db = await memoryD1();
    if (!db) return t.skip("node:sqlite není k dispozici");
    const d = histData([hav()], src);
    if (!src) delete d.sources.havarie;
    const r = await H.recordHistory(db, d, new Date("2026-12-23T10:00:00Z"));
    assert.equal(r.havarieNove, nove, JSON.stringify(src));
    assert.equal((await db.prepare("SELECT COUNT(*) n FROM havarie").first()).n, nove);
  }
});

test("history: opakovaná havárie se přepíše jen při změně (omezení, NZV, cisterny, upřesnění) a loguje jen to, co se změnilo", async (t) => {
  geoNet(false);
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const t0 = Date.parse("2026-12-23T10:00:00Z");
  const run = (h, min) => H.recordHistory(db, histData([h]), new Date(t0 + min * 60000));
  assert.equal((await run(hav({ upresneni: "předpoklad do 22:00" }), 0)).havarieNove, 1);
  assert.deepEqual(await histLog(db), ["zacatek", "upresneni"]);
  // beze změny do 10 min: nic se nezapíše
  let r = await run(hav({ upresneni: "předpoklad do 22:00" }), 5);
  assert.equal(r.havarieZmeny, 0);
  // upřesnění zmizelo (null) – to není změna, uloženo zůstává
  r = await run(hav({ upresneni: null }), 6);
  assert.equal(r.havarieZmeny, 0);
  // změna jen upřesnění -> jen záznam „upresneni“
  r = await run(hav({ upresneni: "předpoklad do 23:00" }), 7);
  assert.equal(r.havarieZmeny, 1);
  assert.deepEqual(await histLog(db), ["zacatek", "upresneni", "upresneni"]);
  // jen omezení
  r = await run(hav({ upresneni: "předpoklad do 23:00", impactsUrl: "https://x/i" }), 8);
  assert.equal(r.havarieZmeny, 1);
  assert.deepEqual((await histLog(db)).slice(3), ["omezeni"]);
  // jen cisterny (omezení i NZV zůstávají, takže se nelogují znovu)
  r = await run(hav({ upresneni: "předpoklad do 23:00", impactsUrl: "https://x/i", cisterny: [{}] }), 9);
  assert.equal(r.havarieZmeny, 1);
  assert.deepEqual((await histLog(db)).slice(4), ["cisterny"]);
  // jen NZV
  r = await run(hav({ upresneni: "předpoklad do 23:00", impactsUrl: "https://x/i", supplyUrl: "https://x/s", cisterny: [{}] }), 10);
  assert.equal(r.havarieZmeny, 1);
  assert.deepEqual((await histLog(db)).slice(5), ["nzv"]);
  // beze změny: po 10 min se last_seen jen obnoví (bez záznamu v časové ose)
  const same = hav({ upresneni: "předpoklad do 23:00", impactsUrl: "https://x/i", supplyUrl: "https://x/s", cisterny: [{}] });
  r = await run(same, 11);
  assert.equal(r.havarieZmeny, 0);
  r = await run(same, 21);
  assert.equal(r.havarieZmeny, 1);
  assert.equal((await histLog(db)).length, 6);
  const row = await db.prepare("SELECT omezeni, nzv, max_cisteren, upresneni FROM havarie").first();
  assert.deepEqual({ ...row }, { omezeni: 1, nzv: 1, max_cisteren: 1, upresneni: "předpoklad do 23:00" });
});

test("history: poloha havárie bez souřadnic se dohledá jen první hodinu (přesně 60 min ještě ano)", async (t) => {
  for (const [offsetMs, expectGeo] of [[3600000, true], [3600001, false]]) {
    const db = await memoryD1();
    if (!db) return t.skip("node:sqlite není k dispozici");
    const t0 = Date.parse("2026-12-23T10:00:00Z");
    geoNet(false);
    await H.recordHistory(db, histData([hav()]), new Date(t0));
    assert.equal((await db.prepare("SELECT lat FROM havarie").first()).lat, null);
    const calls = geoNet(true);
    await H.recordHistory(db, histData([hav()]), new Date(t0 + offsetMs));
    assert.equal(calls() > 0, expectGeo, `po ${offsetMs} ms`);
    const lat = (await db.prepare("SELECT lat FROM havarie").first()).lat;
    assert.equal(lat, expectGeo ? 50.07 : null);
  }
});

test("history: vylukaFromVypadek – druh a plánovanost podle řádku evidence", () => {
  const r = (kind) => ({ uid: "veolia:h123", kind, start: "2026-12-01T08:00", end_est: "2026-12-01T12:00", addresses_count: 0, streets: '["A"]', first_seen: "x" });
  assert.deepEqual(H.vylukaFromVypadek(r("porucha")), { event_id: "h123", kind: "probiha", planovana: 0, start: "2026-12-01T08:00", end: "2026-12-01T12:00", adres: 0, ulice: '["A"]', first_seen: "x" });
  assert.equal(H.vylukaFromVypadek(r("kvalita")).kind, "zakal");
  assert.equal(H.vylukaFromVypadek(r("kvalita")).planovana, 0);
  const p = H.vylukaFromVypadek(r("planovana"));
  assert.deepEqual([p.kind, p.planovana], ["planovana", 1]);
  assert.equal(H.vylukaFromVypadek({ ...r("porucha"), streets: "{rozbité", addresses_count: 7 }).ulice, "[]");
  assert.equal(H.vylukaFromVypadek({ ...r("porucha"), addresses_count: 7 }).adres, 7);
});

test("history: computeStats – neplánovaná výluka bez first_seen se počítá (původ známe), viděná při prvním běhu ne", () => {
  const since = new Date("2026-11-01T00:00:00Z"), now = new Date("2026-11-10T00:00:00Z");
  const v = (over) => ({ kind: "probiha", planovana: 0, start: "2026-11-04T07:30", ulice: "[]", ...over });
  const sbiraniOd = "2026-11-01T10:00:00.000Z";
  const s = H.computeStats({
    havarie: [],
    vyluky: [v({ event_id: "a" }), v({ event_id: "b", first_seen: sbiraniOd }), v({ event_id: "c", first_seen: "2026-11-01T10:20:00.000Z" })],
    since,
    now,
    sbiraniOd,
  });
  assert.equal(s.souhrn.neplanovaneVyluky, 2);
});

test("history: computeOutageStats – hodina a trvání, když zdroj uvádí jen datum (T00:00)", () => {
  const since = new Date("2026-12-01T00:00:00Z"), now = new Date("2026-12-10T00:00:00Z");
  const base = { provider: "khp", utility: "voda", kind: "porucha", status: "probiha", obec: "Brno", ended_at: null };
  const stats = (rows) => H.computeOutageStats(rows, { since, now });
  const s = stats([
    { ...base, start: "2026-12-05T00:00", first_seen: "2026-12-05T09:00:00.000Z" }, // jen datum, viděno ten den v 10:00 -> 10 h
    { ...base, start: "2026-12-05T07:30", first_seen: "2026-12-05T12:00:00.000Z" }, // přesný čas -> 7 h (ne 13)
    { ...base, start: "2026-12-05T00:00", first_seen: "2026-12-06T09:00:00.000Z" }, // viděno až další den -> půlnoc
    { ...base, start: null, first_seen: "2026-12-05T20:00:00.000Z" }, // bez začátku -> kdy jsme ho viděli (21 h)
    { ...base, start: "2026-12-05T00:00", first_seen: "2026-12-05T00:00:00.000Z" }, // viděno v 1:00 místního času (po 0:59) -> 1 h
  ]);
  assert.equal(s.celkem, 5);
  assert.deepEqual(s.hodiny.map((n, h) => [h, n]).filter(([, n]) => n), [[0, 1], [1, 1], [7, 1], [10, 1], [21, 1]]);
  // trvání: zdroj s přesným začátkem počítá od něj; „viděno přesně v 0:59“ ještě není jen datum
  const e = { ...base, status: "ukoncena", start: "2026-12-07T00:00", first_seen: "2026-12-06T23:59:00.000Z", ended_at: "2026-12-07T04:00:00.000Z" };
  assert.equal(stats([e]).medianTrvaniPoruchHodin, 5);
  // běžící výpadek (i s pozůstatkem ended_at) se do trvání nepočítá
  const running = { ...base, status: "probiha", start: "2026-12-05T07:30", first_seen: "2026-12-05T07:00:00.000Z", ended_at: "2026-12-05T20:00:00.000Z" };
  assert.equal(stats([e, running]).medianTrvaniPoruchHodin, 5);
  assert.equal(stats([running]).medianTrvaniPoruchHodin, null);
  // jen datum -> trvání od prvního spatření (13:00 - 10:00 místně = 4 h)
  const d = { ...base, status: "ukoncena", start: "2026-12-08T00:00", first_seen: "2026-12-08T09:00:00.000Z", ended_at: "2026-12-08T13:00:00.000Z" };
  assert.equal(stats([d]).medianTrvaniPoruchHodin, 4);
});

test("history: computeStats – plánovaná výluka se začátkem přesně na začátku období patří do období", () => {
  const since = new Date("2026-11-01T00:00:00Z"), now = new Date("2026-11-10T00:00:00Z");
  const p = (start) => ({ event_id: start, kind: "planovana", planovana: 1, start, ulice: "[]" });
  assert.equal(H.computeStats({ havarie: [], vyluky: [p("2026-11-01T00:00"), p("2026-10-31T23:59")], since, now }).souhrn.planovaneVyluky, 1);
});

// ============================================================ src/cache.js
const C = await import("../src/cache.js");

test("cache: stale-while-revalidate – do swrMs vrátí hned starou hodnotu (stale: false, refreshing), od swrMs čeká na nové načtení", async () => {
  try {
    frozen = 1_000_000;
    let n = 0;
    const load = async () => ++n;
    assert.equal((await C.cached("c:swr", 100, 10_000, load, { swrMs: 500 })).value, 1);
    frozen += 499; // starší než TTL, ale uvnitř swr
    const a = await C.cached("c:swr", 100, 10_000, load, { swrMs: 500 });
    assert.deepEqual({ v: a.value, stale: a.stale, refreshing: a.refreshing }, { v: 1, stale: false, refreshing: true });
    await Promise.all(C.drainBackground());
    assert.equal(n, 2, "obnova proběhla na pozadí");
    // přesně swrMs od posledního načtení (načteno v čase 1 000 499): už se čeká na nové
    frozen = 1_000_499 + 500;
    const b = await C.cached("c:swr", 100, 10_000, load, { swrMs: 500 });
    assert.deepEqual({ v: b.value, stale: b.stale, refreshing: b.refreshing }, { v: 3, stale: false, refreshing: undefined });
  } finally {
    frozen = null;
  }
});

test("cache: čerstvé načtení není „stale“, selhání obnovy vrátí starou hodnotu s textem chyby (i když se hodí řetězec)", async () => {
  try {
    frozen = 5_000_000;
    const first = await C.cached("c:err", 100, 10_000, async () => "v1");
    assert.deepEqual({ v: first.value, stale: first.stale }, { v: "v1", stale: false });
    frozen += 200; // po TTL
    const again = await C.cached("c:err", 100, 10_000, async () => {
      throw "boom"; // ne Error – bez .message
    });
    assert.deepEqual({ v: again.value, stale: again.stale, error: again.error }, { v: "v1", stale: true, error: "boom" });
    frozen += 200;
    const withErr = await C.cached("c:err", 100, 10_000, async () => {
      throw new Error("zdroj nejde");
    });
    assert.equal(withErr.error, "zdroj nejde");
    // starší než staleMs: chyba se propaguje
    frozen += 20_000;
    await assert.rejects(C.cached("c:err", 100, 10_000, async () => { throw new Error("pořád nejde"); }), /pořád nejde/);
    // chyba bez hodnoty (undefined/null) se zapíše jako text, ne TypeError
    await assert.rejects(C.cached("c:err2", 100, 10_000, async () => { throw undefined; }), (e) => e === undefined);
    const e2 = await C.cached("c:err2", 100, 10_000, async () => "ok");
    assert.equal(e2.value, "ok");
  } finally {
    frozen = null;
  }
});

test("cache: jistič – po chybě je služba nedostupná přesně do uplynutí doby, pak se zkusí znovu", async () => {
  try {
    frozen = 9_000_000;
    const b = C.breaker(1000);
    assert.equal(b.up(), true);
    b.trip();
    assert.equal(b.up(frozen + 999), false);
    assert.equal(b.up(frozen + 1000), true, "přesně po uplynutí je služba zase „up“");
    await assert.rejects(b.run(async () => "x"), /jistič/);
    frozen += 999;
    await assert.rejects(b.run(async () => "x"), /jistič/);
    frozen += 1; // přesně downUntil
    assert.equal(await b.run(async () => "x"), "x");
    // chyba uvnitř run() jistič sepne a propustí původní chybu
    await assert.rejects(b.run(async () => { throw new Error("ven"); }), /ven/);
    assert.equal(b.up(), false);
    b.reset();
    assert.equal(b.up(), true);
  } finally {
    frozen = null;
  }
});

// ============================================================ src/http.js
const Ht = await import("../src/http.js");

test("http: fetchText – finalUrl se zavolá jen když je zadaný a odpověď nese adresu", async () => {
  const orig = globalThis.fetch;
  const res = (url) => ({ ok: true, status: 200, url, text: async () => "t" });
  try {
    globalThis.fetch = async () => res("https://x.cz/po-presmerovani");
    assert.equal(await Ht.fetchText("https://x.cz/a"), "t", "bez finalUrl nespadne");
    const got = [];
    await Ht.fetchText("https://x.cz/a", { finalUrl: (u) => got.push(u) });
    assert.deepEqual(got, ["https://x.cz/po-presmerovani"]);
    globalThis.fetch = async () => res(undefined);
    await Ht.fetchText("https://x.cz/a", { finalUrl: (u) => got.push(u) });
    assert.equal(got.length, 1, "odpověď bez adresy callback nevolá");
    globalThis.fetch = async () => ({ ok: false, status: 503, text: async () => "" });
    await assert.rejects(Ht.fetchText("https://x.cz/a"), /HTTP 503 pro https:\/\/x\.cz\/a/);
  } finally {
    globalThis.fetch = orig;
  }
});

test("http: slimStringify zaokrouhlí desetinná čísla na 5 míst, zbytek nechá a vyhodí interní pole", () => {
  assert.equal(
    Ht.slimStringify({ lat: 50.123456789, n: 5, s: "text", neg: -0.000004, big: 12345678901, t: true, nul: null, ruian: { a: 1 }, geoQuery: "x" }),
    '{"lat":50.12346,"n":5,"s":"text","neg":0,"big":12345678901,"t":true,"nul":null}',
  );
});

test("http: compactForClient – adresy jako pole, výpadky bez prázdných polí a bez textu adresy, který web složí sám", () => {
  const data = {
    events: [{ id: 1, addresses: [{ adresa: "A 1", lat: 50, lon: 14 }] }, { id: 2 }],
    extra: {
      merged: [{ uid: "m" }],
      outages: [
        { uid: "u1", obec: "Brno", castObce: null, mestskaCast: undefined, streets: ["Dlouhá"], addresses: [{ s: "Dlouhá", co: "5", t: "Dlouhá 5", lat: 49, lon: 16, cp: null }, { s: "Dlouhá", cp: "7", co: "2", t: "Dlouhá 7", lat: 49, lon: 16 }, { s: "Krátká", cp: "1", t: "Jiný text", lat: null }, { t: "Jen text" }] },
        { uid: "u2", obec: "Praha", streets: ["Krátká"], utility: "voda", addresses: [] },
        { uid: "u3", streets: ["Dlouhá"] },
      ],
    },
  };
  const c = Ht.compactForClient(data);
  assert.deepEqual(c.events, [{ id: 1, a: [["A 1", 50, 14]] }, { id: 2, a: [] }]);
  assert.equal(c.extra.merged, undefined);
  assert.deepEqual(c.extra.outages[0], { uid: "u1", obec: "Brno", addresses: [{ s: "Dlouhá", co: "5", lat: 49, lon: 16 }, { s: "Dlouhá", cp: "7", co: "2", lat: 49, lon: 16 }, { s: "Krátká", cp: "1", t: "Jiný text" }, { t: "Jen text" }] });
  assert.deepEqual(c.extra.outages[1], { uid: "u2", obec: "Praha", streets: ["Krátká"], utility: "voda", addresses: [] }, "ulice zůstávají u výpadků bez adres");
  assert.deepEqual(c.extra.outages[2], { uid: "u3", streets: ["Dlouhá"] });
  // bez extra zůstane extra prázdné (a nespadne)
  assert.equal(Ht.compactForClient({ events: [] }).extra, undefined);
});

// ============================================================ src/source-state.js, src/source-store.js
const SS = await import("../src/source-state.js");
const { SOURCES } = await import("../src/sources.js");

test("source-state: poskytovatel -> klíč jeho zdroje (vlastní zdroj před úřední deskou, první vlastník vyhrává)", () => {
  const owner = new Map();
  for (const x of SOURCES) if (x.key !== "desky") for (const p of x.providers || []) if (!owner.has(p)) owner.set(p, x.key);
  assert.ok(owner.size > 20);
  for (const [p, key] of owner) if (!p.startsWith("veolia-") && p !== "pvk") assert.equal(SS.sourceKey(p), SS.sourceKey(key), p); // „veolia-…“ a „pvk“ řeší kód mapy Veolie
  assert.equal(SS.sourceKey("cevak"), "cevak", "poskytovatele nesou dva zdroje, platí první");
  for (const p of SOURCES.find((x) => x.key === "desky").providers) if (!owner.has(p)) assert.equal(SS.sourceKey(p), "desky", p);
  assert.equal(SS.sourceKey("veolia-svas"), "SVAS");
  assert.equal(SS.sourceKey("pvk"), "PVK");
  assert.equal(SS.sourceKey("neznamy-zdroj"), "neznamy-zdroj");
  assert.equal(SS.sourceKey(null), null);
});

test("source-state: stav mapy Veolie – aktuální / zastaralá (stale i archivní) / nedostupná / převzatá", () => {
  const st = (ev) => SS.sourceState({ sources: { events: ev } }, "SCV");
  assert.equal(st({ ok: true }), "aktualni");
  assert.equal(st({ ok: true, stale: true }), "zastarala");
  assert.equal(st({ ok: true, archived: true }), "zastarala");
  assert.equal(st({ ok: true, stale: true, archived: true }), "zastarala");
  assert.equal(st({ ok: false }), "nedostupna");
  assert.equal(st({ ok: true, failed: ["SCV"] }), "nedostupna");
  assert.equal(st({ ok: true, failed: ["SCV"], carried: ["SCV"] }), "zastarala");
  assert.equal(SS.sourceState({}, "SCV"), "nedostupna");
  assert.equal(SS.sourceDown({ sources: { events: { ok: true, archived: true } } }, "SCV"), true);
  assert.equal(SS.sourceDown({ sources: { events: { ok: true } } }, "SCV"), false);
});

test("source-store: řádek „ostatní vodárny“ se zapíše jen z čerstvě stažených dat a jen při změně", async (t) => {
  const { saveSourceState, loadSourceState } = await import("../src/source-store.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const events = [{ id: "1", zdroj: "SCV" }, { id: "2", zdroj: "PVK" }, { id: "3", zdroj: "VZ", carried: true }, { id: "4", zdroj: "SVAS", pvkOnly: true }, { id: "5" }];
  const mkData = (ev) => ({ events, sources: { events: ev }, extra: { meta: {}, outages: [] } });
  const at = "2026-12-20T10:00:00.000Z";
  const rows = async () => (await db.prepare("SELECT key, meta, items FROM source_state").all()).results;
  // nic se nezapíše: mapa nejde, záloha, bez času stažení
  for (const ev of [{ ok: false, otherFetchedAt: at }, { ok: true, archived: true, otherFetchedAt: at }, { ok: true }, undefined]) {
    assert.equal(await saveSourceState(db, mkData(ev)), 0, JSON.stringify(ev));
  }
  assert.deepEqual(await rows(), []);
  assert.equal(await saveSourceState(db, mkData({ ok: true, otherFetchedAt: at, otherFailed: ["SCVK"] })), 1);
  const [r] = await rows();
  assert.equal(r.key, "wfs:other");
  assert.deepEqual(JSON.parse(r.meta), { fetchedAt: at });
  assert.deepEqual(JSON.parse(r.items), { events: [{ id: "1", zdroj: "SCV" }], failed: ["SCVK"] });
  // beze změny času stažení se nezapisuje
  const prev = await loadSourceState(db);
  assert.equal(prev.other.fetchedAt, Date.parse(at));
  assert.deepEqual(prev.other.failed, ["SCVK"]);
  assert.equal(await saveSourceState(db, mkData({ ok: true, otherFetchedAt: at }), prev), 0);
  // nové stažení bez nenačtených vodáren: failed je prázdné pole
  assert.equal(await saveSourceState(db, mkData({ ok: true, otherFetchedAt: "2026-12-20T10:06:00.000Z" }), prev), 1);
  assert.deepEqual(JSON.parse((await rows())[0].items).failed, []);
});

test("history: computeStats – trvání havárie se počítá až od last_seen starší než 20 min (přesně 20 min ještě ne)", () => {
  const now = new Date("2026-11-05T12:00:00Z"), since = new Date("2026-11-01T00:00:00Z");
  const r = (last) => ({ hkey: "k", adresa: "A 1", ulice: "A", cast_obce: "C", mestska_cast: "P1", omezeni: 1, max_cisteren: 0, lat: 50, lon: 14, first_seen: "2026-11-05T08:00:00.000Z", last_seen: last });
  const med = (last) => H.computeStats({ havarie: [r(last)], vyluky: [], since, now }).souhrn.medianTrvaniHodin;
  assert.equal(med("2026-11-05T11:40:00.000Z"), null);
  assert.equal(med("2026-11-05T11:39:59.999Z"), 3.7);
});

test("history: computeStats – ulice výluk se sčítají a havárie s last_seen přesně na začátku období patří do období", () => {
  const since = new Date("2026-11-01T00:00:00Z"), now = new Date("2026-11-10T00:00:00Z");
  const v = (id, ulice) => ({ event_id: id, kind: "probiha", planovana: 0, start: "2026-11-04T07:30", ulice: JSON.stringify(ulice) });
  const h = (last) => ({ hkey: "k", adresa: "A 1", ulice: "A", cast_obce: "C", mestska_cast: "P1", omezeni: 0, max_cisteren: 0, lat: 50, lon: 14, first_seen: "2026-10-30T00:00:00.000Z", last_seen: last });
  const s = H.computeStats({ havarie: [h("2026-11-01T00:00:00.000Z"), h("2026-10-31T23:59:59.999Z")], vyluky: [v("1", ["Dudkova", "Lýskova"]), v("2", ["Dudkova"]), v("3", ["Dudkova"])], since, now });
  assert.deepEqual(s.uliceVyluk, [{ nazev: "Dudkova", vyluky: 3 }, { nazev: "Lýskova", vyluky: 1 }]);
  assert.equal(s.souhrn.havarie, 1);
});
