import { test } from "node:test";
import assert from "node:assert/strict";
import { streetOf, computeStats } from "../src/history.js";

test("ulice z adresy PVK", () => {
  assert.equal(streetOf("Dykova 1165/15"), "Dykova");
  assert.equal(streetOf("U Homolky 124/5; naproti"), "U Homolky");
  assert.equal(streetOf("Opočenská / Beranových"), "Opočenská");
  assert.equal(streetOf("U Stavoservisu; Černokostelecká"), "U Stavoservisu");
  assert.equal(streetOf("Janovská 376"), "Janovská");
  assert.equal(streetOf("Káraný"), "Káraný");
  assert.equal(streetOf("nábřeží Edvarda Beneše 1550/7"), "nábřeží Edvarda Beneše");
});

test("statistiky: kde a kdy", () => {
  const row = (over) => ({ hkey: "k", adresa: "Dykova 1165/15", ulice: "Dykova", cast_obce: "Vinohrady", mestska_cast: "Praha 10", omezeni: 0, nzv: 0, max_cisteren: 0, lat: 50.07, lon: 14.45, ...over });
  const havarie = [
    // viděná hned při prvním běhu -> počítá se, ale ne do hodin
    row({ first_seen: "2026-11-01T10:00:00.000Z", last_seen: "2026-11-01T12:00:00.000Z" }),
    // 2026-11-10 07:30 UTC = 8:30 v Praze, úterý
    row({ first_seen: "2026-11-10T07:30:00.000Z", last_seen: "2026-11-10T11:30:00.000Z", omezeni: 1, max_cisteren: 2 }),
    row({ mestska_cast: "Praha 5", cast_obce: "Smíchov", ulice: "Kvildská", lat: 50.06, lon: 14.4, first_seen: "2026-11-12T20:00:00.000Z", last_seen: "2026-11-13T08:00:00.000Z" }),
  ];
  const vyluky = [
    { event_id: "1", kind: "probiha", planovana: 0, start: "2026-11-11T14:10", first_seen: "2026-11-11T13:12:00.000Z", ulice: '["Dudkova"]' },
    // už probíhala při prvním běhu sběru -> původ neznámý, nepočítá se
    { event_id: "4", kind: "probiha", planovana: 0, start: "2026-10-30T08:00", first_seen: "2026-11-01T10:00:00.000Z", ulice: '["Lýskova"]' },
    { event_id: "2", kind: "planovana", planovana: 1, start: "2026-12-01T08:00", ulice: '["Mladějovská","Dudkova"]' },
    { event_id: "3", kind: "probiha", planovana: 0, start: "2026-09-01T08:00", ulice: "[]" }, // mimo období
  ];
  const s = computeStats({ havarie, vyluky, since: new Date("2026-10-20T00:00:00Z"), now: new Date("2026-11-20T00:00:00Z"), sbiraniOd: "2026-11-01T10:00:00.000Z" });
  assert.equal(s.souhrn.havarie, 3);
  assert.equal(s.souhrn.havarieSOmezenim, 1);
  assert.equal(s.souhrn.havarieSCisternou, 1);
  assert.equal(s.souhrn.neplanovaneVyluky, 1);
  assert.equal(s.souhrn.planovaneVyluky, 1);
  assert.equal(s.souhrn.medianTrvaniHodin, 4);
  assert.deepEqual(s.mestskeCasti.map((r) => [r.nazev, r.havarie, r.omezeni]), [["Praha 10", 2, 1], ["Praha 5", 1, 0]]);
  assert.equal(s.hodiny[8].havarie, 1); // 8:30 Praha
  assert.equal(s.hodiny[21].havarie, 1); // 20:00 UTC = 21:00 Praha
  assert.equal(s.hodiny[10].havarie + s.hodiny[11].havarie, 0); // první běh se nepočítá
  assert.equal(s.hodiny[14].vyluky, 1);
  assert.equal(s.dny[1].havarie, 1); // úterý
  assert.equal(s.uliceVyluk[0].nazev, "Dudkova");
  assert.equal(s.mapa[0].pocet, 2);
  assert.ok(s.poDnech.length >= 19 && s.poDnech.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.datum)));
});

test("výpadek z WFS + doplnění z havárie PVK", async () => {
  const { fromVeoliaEvents } = await import("../src/outages.js");
  const ev = { id: "1", hlasenka: "326010203", zdroj: "PVK", kind: "probiha", start: "2026-11-27T17:09", end: "2026-11-29T22:00", nzv: true, centroid: [50.1, 14.5],
    addresses: [{ adresa: "Dudkova 530, Praha" }, { adresa: "Beranových 97, Praha" }] };
  const hav = [{ adresa: "Opočenská / Beranových", mestskaCast: "Praha 18", castObce: "Letňany", upresneni: "předpoklad do 22:00", impactsUrl: "https://pvk/x", cisterny: [] }];
  const [o] = fromVeoliaEvents([ev], hav);
  assert.equal(o.uid, "veolia:h326010203"); // hlášenka, ne id (to se ve WFS mění)
  assert.equal(o.provider, "pvk");
  assert.equal(o.kind, "porucha");
  assert.equal(o.mestskaCast, "Praha 18");
  assert.equal(o.castObce, "Letňany");
  assert.equal(o.obec, "Praha");
  assert.deepEqual(o.streets, ["Dudkova", "Beranových"]);
  assert.equal(o.sourceUrl, "https://www.pvk.cz/aktuality/havarie/"); // ne odkaz s hId – ten za hodinu nefunguje
  // mapa: konec 29. 11. 22:00, upřesnění PVK bez data -> zůstává; pozdější upřesnění vyhraje nad starším odhadem mapy
  assert.equal(o.endEst, "2026-11-29T22:00");
  const [o2] = fromVeoliaEvents([{ ...ev, start: "2026-12-10T11:24", end: "2026-12-10T12:30" }], [{ ...hav[0], upresneni: "předpoklad do 15:00" }]);
  assert.equal(o2.endEst, "2026-12-10T15:00");
  const [o3] = fromVeoliaEvents([{ ...ev, start: "2026-12-10T11:24", end: "2026-12-10T18:00" }], [{ ...hav[0], upresneni: "předpoklad do 15:00" }]);
  assert.equal(o3.endEst, "2026-12-10T18:00");
  const [p] = fromVeoliaEvents([{ ...ev, id: "2", hlasenka: null, zdroj: "SCV", kind: "planovana", addresses: [{ adresa: "Lešetice, 41" }] }]);
  assert.equal(p.uid, "veolia:id2");
  assert.equal(p.provider, "veolia-scv");
  assert.equal(p.status, "planovana");
  assert.equal(p.obec, "Lešetice");
  // část s římským číslem místo obce (SčVK Děčín)
  const [q] = fromVeoliaEvents([{ ...ev, id: "3", hlasenka: null, zdroj: "SCVK", addresses: [{ adresa: "Chmelnická 5, Děčín XXV-Chmelnice" }, { adresa: "Vilsnická 2, Děčín" }] }]);
  assert.equal(q.obec, "Děčín");
  assert.equal(q.castObce, "Chmelnice");
  assert.equal(q.place, "Chmelnická, Vilsnická · Děčín – Chmelnice, Děčín");
});

test("článek: titulek a úvod podle stavu", async () => {
  const { articleTitle, articleLead } = await import("../src/articles.js");
  const row = { id: 1, provider: "pvk", utility: "voda", kind: "porucha", status: "probiha", place: "Dudkova · Praha", obec: "Praha", mestska_cast: "Praha 18",
    streets: '["Dudkova"]', addresses_count: 9, start: "2026-11-27T17:09", end_est: "2026-11-29T22:00", first_seen: "2026-11-27T16:10:00Z", updated_at: "2026-11-27T16:10:00Z" };
  assert.match(articleTitle(row, "cs"), /^Výpadek vody: Dudkova · Praha \(27\. 11\. 2026\)$/);
  assert.match(articleLead(row, "cs", new Date("2026-11-28T10:00:00Z")), /9 adres.*Konec se předpokládá 29\. 11\. 22:00/);
  assert.match(articleLead(row, "en", new Date("2026-11-30T10:00:00Z")), /estimated end \(29 Nov 22:00\) has passed/);
  const ended = { ...row, status: "ukoncena", ended_at: "2026-11-29T21:30:00Z" };
  assert.match(articleTitle(ended, "cs"), /– obnoveno$/);
  assert.match(articleLead(ended, "cs"), /trval tedy asi 5\d,\d h|trval tedy asi 2 dny|trval tedy asi/);
  assert.match(articleTitle({ ...row, kind: "planovana", status: "zrusena" }, "en"), /cancelled$/);
});

test("článek: probíhající plánovaná odstávka", async () => {
  const { articleLead } = await import("../src/articles.js");
  const row = { provider: "eop", utility: "teplo", kind: "planovana", status: "probiha", obec: "Pardubice", place: "Nerudova · Pardubice", streets: '["Nerudova"]', addresses_count: 18, start: "2026-11-30T07:30", end_est: "2026-11-30T13:00", first_seen: "2026-11-30T06:00:00Z" };
  const during = new Date("2026-11-30T10:00:00Z"); // pevný čas – test nesmí záviset na dnešku
  assert.match(articleLead(row, "cs", during), /právě probíhá plánovaná odstávka tepla.*Konec se předpokládá/);
  assert.match(articleLead(row, "en", during), /planned heating shutdown is under way/);
});

test("snapshot se zapíše i bez mapy Veolie (události ze zálohy), ne když nejde nic", async () => {
  const { memoryD1 } = await import("./d1.js");
  const { recordHistory, loadSnapshot } = await import("../src/history.js");
  const db = await memoryD1();
  if (!db) return;
  const at = "2026-12-22T11:47:00.000Z";
  const base = { havarie: [], events: [], planovane: [], extra: { outages: [], meta: {} } };
  const pl = { ok: true, fetchedAt: "2026-12-23T00:00:00Z" };
  // pvk.cz nejde a nemá ani zálohu (studený start) -> zápis by smazal poslední stav
  const down = { ...base, sources: { havarie: { ok: false, error: "x" }, events: { ok: true, stale: true, archived: true, fetchedAt: at }, planovane: pl } };
  assert.equal((await recordHistory(db, down, new Date("2026-12-23T00:00:00Z"))).snapshot, false);
  const partial = { ...base, sources: { havarie: { ok: true, fetchedAt: "2026-12-23T00:00:00Z" }, events: { ok: true, stale: true, archived: true, fetchedAt: at }, planovane: pl } };
  assert.equal((await recordHistory(db, partial, new Date("2026-12-23T00:00:00Z"))).snapshot, true);
  // ADR 0049: ani mapa, ani pvk.cz nejsou čerstvé (obojí ze zálohy) -> ostatní zdroje se dál ukládají
  const bothArchived = { ...base, sources: { havarie: { ok: true, archived: true, fetchedAt: at }, events: { ok: true, archived: true, fetchedAt: at }, planovane: pl } };
  assert.equal((await recordHistory(db, bothArchived, new Date("2026-12-23T00:02:00Z"))).snapshot, true);
  const snap = await loadSnapshot(db);
  assert.equal(snap.data.sources.events.fetchedAt, at, "původní čas načtení mapy");
});
