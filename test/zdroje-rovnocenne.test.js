// ADR 0049: zdroje jsou rovnocenné – selhání jednoho (mapa Veolie, pvk.cz) neovlivní ostatní.
import { test } from "node:test";
import assert from "node:assert/strict";
import { recordOutages } from "../src/outages.js";
import { memoryD1 } from "./d1.js";

const strong = {}; // posílené kontroly – definice na konci souboru

test("klíč zdroje: kód mapy, poskytovatel i klíč registru -> jeden klíč", async () => {
  const { sourceKey } = await import("../src/source-state.js");
  assert.equal(sourceKey("SVAS"), "SVAS");
  assert.equal(sourceKey("veolia-svas"), "SVAS");
  assert.equal(sourceKey("veolia-vodasok"), "VODASOK");
  assert.equal(sourceKey("pvk"), "PVK");
  assert.equal(sourceKey("vakhod"), "hod");
  assert.equal(sourceKey("ptas"), "vecr");
  assert.equal(sourceKey("cezd"), "cez");
  assert.equal(sourceKey("bvk"), "bvk");
  assert.equal(sourceKey(null), null);
});

test("stav zdroje: každý zdroj zvlášť, mapa Veolie po vodárnách", async () => {
  const { sourceState, sourceDown } = await import("../src/source-state.js");
  const data = {
    sources: { events: { ok: true, failed: ["SVAS", "KHP"], carried: ["SVAS"] } },
    extra: { meta: { bvk: { ok: true, fetchedAt: "x" }, hod: { ok: false, fetchedAt: "x" }, novy: { ok: false, pending: true } } },
  };
  assert.equal(sourceState(data, "PVK"), "aktualni");
  assert.equal(sourceState(data, "SVAS"), "zastarala");
  assert.equal(sourceState(data, "KHP"), "nedostupna");
  assert.equal(sourceState(data, "bvk"), "aktualni");
  assert.equal(sourceState(data, "vakhod"), "zastarala");
  assert.equal(sourceState(data, "novy"), "nedostupna");
  assert.equal(sourceState(data, "neznamy"), null);
  assert.equal(sourceDown(data, "veolia-svas"), true);
  assert.equal(sourceDown(data, "bvk"), false);
  // mapa nejde vůbec
  assert.equal(sourceState({ sources: { events: { ok: false } } }, "VZ"), "nedostupna");
});

test("nenačtená vodárna mapy Veolie převezme výpadky z posledního stavu (dřív z webu zmizely)", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-29T12:00:00Z") }); // platnost převzatých událostí se měří od dneška
  const { carryFailedEvents } = await import("../src/data.js");
  const end = "2099-01-01T12:00";
  const prev = [
    { zdroj: "SVAS", hlasenka: "1", kind: "probiha", start: "2026-12-29T08:00", end },
    { zdroj: "SVAS", hlasenka: "2", kind: "probiha", start: "2026-12-29T08:00", end: "2020-01-01T10:00" }, // skončil
    { zdroj: "PVK", hlasenka: "3", kind: "probiha", start: "2026-12-29T08:00", end }, // PVK se načetla
    { zdroj: "KHP", hlasenka: "4", kind: "probiha", start: "2026-12-29T08:00", end }, // už v datech
  ];
  const now = [{ zdroj: "PVK", hlasenka: "9", kind: "probiha", end }, { zdroj: "KHP", hlasenka: "4", kind: "probiha", end }];
  const c = carryFailedEvents(now, ["SVAS", "KHP"], prev);
  assert.deepEqual(c.map((e) => [e.zdroj, e.hlasenka, e.carried]), [["SVAS", "1", true]]);
});

test("upozornění: výpadek pvk.cz převezme z minula jen PVK, ne vodu ostatních vodáren Veolie", async (t) => {
  const { runNotifications } = await import("../src/notify.js");
  const { memoryStore } = await import("../src/store.js");
  const zlin = { id: "z1", nazev: "Dlouhá 1, Zlín", lat: 49.2265, lon: 17.6672, channel: "email", email: "t@example.cz", origin: "https://vypadlo.cz", confirmed: true };
  const store = memoryStore([zlin]);
  const sent = [];
  const env = { MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", EMAIL: { send: async (m) => (sent.push(m.subject), { messageId: "x" }) } };
  const ev = { id: "e1", hlasenka: "77", zdroj: "VZ", kind: "probiha", start: "2026-12-29T08:00", end: "2026-12-29T15:00", nzv: false, addresses: [{ adresa: "Dlouhá 1, Zlín", lat: 49.2265, lon: 17.6672 }], polygons: [] };
  const mk = (events, havOk) => ({ events, havarie: [], extra: { outages: [], meta: {} }, sources: { events: { ok: true }, havarie: havOk ? { ok: true } : { ok: true, archived: true } } });
  await runNotifications(env, mk([ev], true), console.log, store); // výchozí stav
  await runNotifications(env, mk([ev], true), console.log, store);
  assert.deepEqual(sent, []);
  // pvk.cz nejde (přehled havárií jen ze zálohy) a výpadek ve Zlíně z mapy zmizel -> „voda teče“ se pošle
  await runNotifications(env, mk([], false), console.log, store);
  assert.equal(sent.length, 1);
  assert.match(sent[0], /Dlouhá 1/);
  await strong.notif(t);
});


test("evidence: výpadek pvk.cz nesmaže obohacení výpadků z mapy Veolie, stará záloha ano", async () => {
  const { collectOutages } = await import("../src/outages.js");
  const ev = { id: "e1", hlasenka: "5", zdroj: "PVK", kind: "probiha", start: "2026-12-29T08:00", end: "2026-12-29T15:00", nzv: true, addresses: [{ adresa: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321 }], polygons: [], centroid: [50.04107, 14.32321] };
  const hav = [{ adresa: "Bellušova", ulice: "Bellušova", mestskaCast: "Praha 13", castObce: "Stodůlky", upresneni: "Oprava potrubí", cisterny: [{ typ: "Cisterna", adresa: "Bellušova 40", instalovano: true }] }];
  const mk = (havSrc) => ({ events: [ev], havarie: hav, extra: { outages: [], meta: {} }, sources: { events: { ok: true }, havarie: havSrc } });
  const cis = (d) => collectOutages(d).outages.find((o) => o.provider === "pvk")?.relief?.cisterny?.length || 0;
  const fresh = cis(mk({ ok: true }));
  assert.equal(cis(mk({ ok: true, archived: true, ageS: 600 })), fresh, "záloha 10 min stará platí");
  assert.equal(cis(mk({ ok: true, archived: true, ageS: 8 * 3600 })), 0, "záloha 8 h stará už ne");
});

test("časová osa: počet cisteren, který se do 30 min vrátí, nezanechá záznam", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { recordOutages } = await import("../src/outages.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = (n) => ({ uid: "veolia:h5", provider: "pvk", utility: "voda", kind: "porucha", status: "probiha", place: "Bellušova · Praha", obec: "Praha", streets: [], addressesCount: 1, start: "2026-12-29T08:00", endEst: "2026-12-29T15:00", relief: n ? { nahradniZasobovani: true, cisterny: Array.from({ length: n }, (_, i) => ({ adresa: `A ${i}` })) } : null });
  const at = (m) => new Date(Date.parse("2026-12-29T08:00:00Z") + m * 60000);
  const opts = { providers: ["pvk"] };
  await recordOutages(db, [o(3)], { ...opts, now: at(0) });
  await recordOutages(db, [o(0)], { ...opts, now: at(2) }); // pvk.cz chvíli nešel
  await recordOutages(db, [o(3)], { ...opts, now: at(4) });
  const typy = async () => (await db.prepare("SELECT typ FROM vypadky_log ORDER BY at, id").all()).results.map((r) => r.typ);
  assert.deepEqual(await typy(), ["zacatek"]);
  await recordOutages(db, [o(5)], { ...opts, now: at(60) });
  assert.deepEqual(await typy(), ["zacatek", "cisterny"]);
  await strong.cisterny(t);
});

test("zdraví webu: jednotlivý zdroj web neshodí, jen stará data z cronu", async () => {
  const { sourceProblems } = await import("../src/watchdog.js");
  const now = Date.parse("2026-12-29T10:00:00Z");
  const ok = { ok: true, fetchedAt: "2026-12-29T09:59:00Z" };
  const p = sourceProblems({ sources: { events: { ...ok, failed: ["KHP"] }, havarie: ok, planovane: { ok: false, error: "500" } } }, now, []);
  assert.deepEqual(p.map((x) => x.key).sort(), ["planovane", "wfs:KHP"]);
});

test("evidence: výpadek ukončí jen jeho vlastní kanál (mapa Veolie vs. web vodárny téhož poskytovatele)", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { recordOutages } = await import("../src/outages.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const map = { uid: "veolia:h1", provider: "veolia-svas", src: "SVAS", utility: "voda", kind: "porucha", status: "probiha", place: "Kladno", obec: "Kladno", streets: [], addressesCount: 3, start: "2026-12-29T08:00", endEst: "2026-12-29T15:00" };
  const web = { ...map, uid: "svash:x", src: "svash", place: "Beroun", obec: "Beroun" };
  await recordOutages(db, [map, web], { providers: ["veolia-svas"], channels: ["SVAS", "svash"], now: new Date("2026-12-29T08:10:00Z") });
  // mapa vodárny se nenačetla (SVAS chybí v kanálech), web vodárny ano a výpadek z mapy v něm není -> mapa ho neukončí
  await recordOutages(db, [web], { providers: ["veolia-svas"], channels: ["svash"], now: new Date("2026-12-29T08:20:00Z") });
  const st = async () => Object.fromEntries((await db.prepare("SELECT uid, status FROM vypadky").all()).results.map((r) => [r.uid, r.status]));
  assert.deepEqual(await st(), { "veolia:h1": "probiha", "svash:x": "probiha" });
  // mapa se načetla a výpadek v ní není -> skončil
  await recordOutages(db, [web], { providers: ["veolia-svas"], channels: ["SVAS", "svash"], now: new Date("2026-12-29T08:30:00Z") });
  assert.equal((await st())["veolia:h1"], "ukoncena");
  await strong.channels(t);
});

test("evidence: volné převzetí uid jen při shodě ulic (dvě odstávky ČEZ 07:30 v téže obci)", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { recordOutages } = await import("../src/outages.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const a = { uid: "cez:a", provider: "cezd", src: "cez", utility: "elektrina", kind: "planovana", status: "planovana", place: "Lipová · Kladno", obec: "Kladno", streets: ["Lipová"], addressesCount: 4, start: "2027-01-10T07:30", endEst: "2027-01-10T14:00" };
  const b = { ...a, uid: "cez:b", place: "Dubová · Kladno", streets: ["Dubová"], endEst: "2027-01-10T15:00" };
  await recordOutages(db, [a], { providers: ["cezd"], channels: ["cez"], now: new Date("2026-12-29T08:00:00Z") });
  const r = await recordOutages(db, [b], { providers: ["cezd"], channels: ["cez"], now: new Date("2026-12-29T08:10:00Z") });
  assert.equal(r.nove.length, 1, "jiná ulice = nový výpadek, ne přepsaný článek");
  await strong.loose(t);
});

test("mapa Veolie jako běžný zdroj: událost -> Outage, párování a stav odběru přes jeden model", async () => {
  const { eventOutage, hitsAddress, hitsOutage } = await import("../public/match.js");
  const { veoliaKey } = await import("../src/wfs.js");
  const { computeState, allOutages } = await import("../src/notify.js");
  const ev = { id: "x9", hlasenka: "123", zdroj: "SVAS", kind: "zakal", start: "2026-12-29T08:00", end: "2026-12-29T15:00", nzv: true, addresses: [{ adresa: "Dlouhá 5, Kladno", lat: 50.147, lon: 14.102 }], centroid: [50.147, 14.102] };
  const o = eventOutage(ev);
  assert.equal(o.uid, `veolia:${veoliaKey(ev)}`);
  assert.deepEqual([o.provider, o.src, o.kind, o.quality, o.status, o.endEst], ["veolia-svas", "SVAS", "kvalita", "zakal", "probiha", "2026-12-29T15:00"]);
  const sub = { nazev: "Dlouhá 5, Kladno", plna: "Dlouhá 1234/5, Kročehlavy, 27201 Kladno", lat: 50.147, lon: 14.102 };
  assert.equal(hitsAddress(ev, sub), true);
  assert.equal(hitsOutage(o, sub), true);
  assert.equal(hitsAddress(ev, { ...sub, lat: 50.2, lon: 14.2, nazev: "Jiná 1, Kladno", plna: "Jiná 1, 27201 Kladno" }), false);
  // stav odběru: identita = hlášenka (beze změny proti dřívějšku), zdroj = kód mapy, druh = zákal
  const st = computeState({ id: "s", ...sub }, { events: [ev], havarie: [], extra: { outages: [] } });
  assert.deepEqual(st.running, { id: "h123", end: "2026-12-29T15:00", nzv: true, kind: "zakal", zdroj: "SVAS" });
  assert.equal(allOutages({ events: [ev], extra: { outages: [{ uid: "bvk:1" }] } }).length, 2);
});

test("polygon mapy Veolie bez adres nepáruje celou obec (přesný rozsah), ulice z webu vodárny ano", async () => {
  const { hitsAddress } = await import("../public/match.js");
  const sub = { nazev: "Lešetín I 600, Zlín", plna: "Lešetín I 600, 76001 Zlín", lat: 49.2265, lon: 17.6672 };
  const poly = { id: "p", hlasenka: "9", zdroj: "VZ", kind: "probiha", addresses: [], obec: "Zlín", place: "Zlín", centroid: [49.2265, 17.6672] };
  assert.equal(hitsAddress(poly, sub), false, "celá obec ne");
  assert.equal(hitsAddress({ ...poly, webStreets: ["Lešetín I"] }, sub), true, "ulice ze sloučené kopie webu vodárny");
});

test("evidence staví na stejném Outage jako upozornění (fromVeoliaEvents)", async (t) => {
  const { fromVeoliaEvents } = await import("../src/outages.js");
  const { eventOutage } = await import("../public/match.js");
  const ev = { id: "x", hlasenka: "55", zdroj: "PVK", kind: "probiha", start: "2026-12-29T08:00", end: "2026-12-29T15:00", nzv: false, addresses: [{ adresa: "Bellušova 50, Praha", lat: 50.04, lon: 14.32 }], centroid: [50.04, 14.32] };
  const [o] = fromVeoliaEvents([ev]);
  const b = eventOutage(ev);
  for (const k of ["uid", "provider", "src", "utility", "kind", "status", "start", "endEst", "lat", "lon"]) assert.equal(o[k], b[k], k);
  assert.equal(o.place, "Bellušova · Praha");
  await strong.endNote(t);
  await strong.providerOf(t);
  await strong.fvPlaces(t);
  await strong.fvPvk(t);
});

test("stav zdrojů v source_state: zápis jen změněných řádků, cron z něj převezme minulý stav", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { loadSourceState, saveSourceState } = await import("../src/source-store.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  assert.equal(await loadSourceState(db), null);
  const data = {
    sources: { events: { ok: true, otherFetchedAt: "2026-12-29T10:00:00.000Z" } },
    events: [{ zdroj: "SVAS", hlasenka: "1" }, { zdroj: "PVK", hlasenka: "2" }, { zdroj: "VZ", hlasenka: "3", carried: true }],
    extra: {
      outages: [{ uid: "bvk:1", src: "bvk" }, { uid: "cez:1", src: "cez" }],
      merged: [{ uid: "khp:1", src: "khp", mergedInto: "veolia:h9" }],
      tankers: [{ id: "nzv:1", src: "nzv" }],
      meta: { bvk: { ok: true, fetchedAt: "a" }, cez: { ok: true, fetchedAt: "b" }, khp: { ok: true, fetchedAt: "c" }, nzv: { ok: true, fetchedAt: "d" }, novy: { ok: false, pending: true } },
    },
  };
  assert.equal(await saveSourceState(db, data, null), 5); // 4 zdroje + vodárny mapy (bez „novy“)
  const st = await loadSourceState(db);
  assert.deepEqual(st.extra.outages.map((o) => o.uid).sort(), ["bvk:1", "cez:1"]);
  assert.deepEqual(st.extra.merged.map((o) => o.uid), ["khp:1"]);
  assert.deepEqual(st.extra.tankers.map((o) => o.id), ["nzv:1"]);
  assert.deepEqual(st.other.events.map((e) => e.hlasenka), ["1"], "jen ostatní vodárny, bez převzatých a bez PVK");
  // další běh: ČEZ převzatý podle rozvrhu (reused) a beze změny -> nic se nezapíše
  const again = { ...data, extra: { ...data.extra, meta: { ...data.extra.meta, cez: { ok: true, fetchedAt: "b", reused: true } } } };
  assert.equal(await saveSourceState(db, again, st), 0);
  // BVK nově stažený -> jen jeden řádek
  const bvk = { ...again, extra: { ...again.extra, meta: { ...again.extra.meta, bvk: { ok: true, fetchedAt: "a2" } } } };
  assert.equal(await saveSourceState(db, bvk, await loadSourceState(db)), 1);
});

test("jedna evidence: plánovaná odstávka zůstane plánovanou po začátku; statistiky mapy z vypadky", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { recordOutages } = await import("../src/outages.js");
  const { vylukaFromVypadek } = await import("../src/history.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = { uid: "veolia:h7", provider: "veolia-svas", src: "SVAS", utility: "voda", kind: "planovana", status: "planovana", place: "Kladno", obec: "Kladno", streets: ["Dlouhá"], addressesCount: 4, start: "2026-12-29T08:00", endEst: "2026-12-29T15:00" };
  await recordOutages(db, [o], { providers: ["veolia-svas"], channels: ["SVAS"], now: new Date("2026-12-29T06:00:00Z") });
  // mapa Veolie po zahájení vede odstávku jako poruchu
  await recordOutages(db, [{ ...o, kind: "porucha", status: "probiha" }], { providers: ["veolia-svas"], channels: ["SVAS"], now: new Date("2026-12-29T07:10:00Z") });
  const r = await db.prepare("SELECT uid, kind, status, start, end_est, addresses_count, streets, first_seen FROM vypadky").first();
  assert.deepEqual([r.kind, r.status], ["planovana", "probiha"]);
  const v = vylukaFromVypadek(r);
  assert.deepEqual([v.event_id, v.planovana, v.kind, v.end, v.adres, v.ulice], ["h7", 1, "planovana", "2026-12-29T15:00", 4, '["Dlouhá"]']);
});

test("porucha, u které zdroj chvíli kolísal na „plánovanou“, zůstane poruchou (Hodonín 2260)", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { recordOutages } = await import("../src/outages.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = { uid: "hod:1", provider: "vakhod", src: "hod", utility: "voda", kind: "porucha", status: "probiha", place: "Krumvíř", obec: "Krumvíř", streets: [], addressesCount: 0, start: "2026-12-22T00:00", endEst: "2026-12-22T12:00" };
  const run = (x, iso) => recordOutages(db, [{ ...o, ...x }], { providers: ["vakhod"], channels: ["hod"], now: new Date(iso) });
  await run({}, "2026-12-22T05:44:00Z");
  await run({ kind: "planovana", status: "planovana" }, "2026-12-22T12:05:00Z");
  await run({}, "2026-12-22T12:07:00Z");
  assert.equal((await db.prepare("SELECT kind FROM vypadky").first()).kind, "porucha");
  await strong.sticky(t);
});

test("havárie PVK se naváže na výpadek (poslední epizoda, jen jednou) a odkaz vede na článek", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { recordOutages } = await import("../src/outages.js");
  const { havarieUrl } = await import("../src/places.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  for (const fs of ["2026-11-01T08:00:00Z", "2026-12-29T08:00:00Z"])
    await db.prepare("INSERT INTO havarie (hkey, adresa, omezeni, nzv, max_cisteren, first_seen, last_seen) VALUES ('H1', 'Bellušova', 1, 0, 0, ?, ?)").bind(fs, fs).run();
  const o = { uid: "veolia:h5", provider: "pvk", src: "PVK", utility: "voda", kind: "porucha", status: "probiha", place: "Bellušova · Praha", obec: "Praha", streets: ["Bellušova"], addressesCount: 3, start: "2026-12-29T08:00", endEst: "2026-12-29T15:00", pvkHavarie: "H1" };
  await recordOutages(db, [o], { providers: ["pvk"], channels: ["PVK"], now: new Date("2026-12-29T08:10:00Z") });
  const rows = (await db.prepare("SELECT first_seen, vypadek_id FROM havarie ORDER BY first_seen").all()).results;
  const vid = (await db.prepare("SELECT id FROM vypadky WHERE uid = 'veolia:h5'").first()).id;
  assert.deepEqual(rows.map((r) => r.vypadek_id), [null, vid]);
  assert.equal(havarieUrl({ id: 9, adresa: "Bellušova", vypadek_id: vid }), `/vypadek/${vid}`);
  assert.match(havarieUrl({ id: 9, adresa: "Bellušova", mestska_cast: "Praha 13" }), /^\/udalost\/9-/);
});

test("druh u jiných zdrojů než mapa Veolie určuje parser (havárie s budoucím začátkem není odstávka)", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const { recordOutages } = await import("../src/outages.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const o = { uid: "tb:havarijni-x", provider: "tb", src: "tb", utility: "teplo", kind: "planovana", status: "planovana", place: "Brno", obec: "Brno", streets: [], addressesCount: 0, start: "2026-12-27T00:00", endEst: "2026-12-28T23:59" };
  await recordOutages(db, [o], { providers: ["tb"], channels: ["tb"], now: new Date("2026-12-24T10:00:00Z") });
  await recordOutages(db, [{ ...o, kind: "porucha", status: "probiha" }], { providers: ["tb"], channels: ["tb"], now: new Date("2026-12-27T10:00:00Z") });
  assert.equal((await db.prepare("SELECT kind FROM vypadky").first()).kind, "porucha");
  await strong.sticky(t);
});

test("převzaté výpadky PVK jen s ulicí, kterou přehled PVK pořád hlásí (Kloboučnická 29. 12.)", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-29T12:00:00Z") }); // platnost převzatých událostí se měří od dneška
  const { carryFailedEvents, havarieStreets } = await import("../src/data.js");
  const end = "2099-01-01T12:00";
  const prev = [
    { zdroj: "PVK", hlasenka: "1", kind: "probiha", start: "2026-12-29T08:00", end, addresses: [{ adresa: "Moldavská 5, Praha" }] },
    { zdroj: "PVK", hlasenka: "2", kind: "probiha", start: "2026-12-24T11:58", end: null, addresses: [{ adresa: "Kloboučnická 2, Praha" }] },
    { zdroj: "SCVK", hlasenka: "3", kind: "probiha", start: "2026-12-29T08:00", end, addresses: [{ adresa: "Krčínova 1, Ústí nad Labem" }] },
  ];
  const streets = havarieStreets([{ adresa: "Moldavská 1361/9" }, { adresa: "Opočenská / Beranových" }]);
  assert.deepEqual(carryFailedEvents([], ["PVK", "SCVK"], prev, streets).map((e) => e.hlasenka), ["1", "3"]);
  assert.equal(carryFailedEvents([], ["PVK"], prev, null).length, 2); // bez kontroly (pvk.cz nejde) obě PVK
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

  strong.notif = async (t) => {
    const { runNotifications } = await import("../src/notify.js");
    const { memoryStore } = await import("../src/store.js");
    const zlin = { id: "z1", nazev: "Dlouhá 1, Zlín", lat: 49.2265, lon: 17.6672, channel: "email", email: "t@example.cz", origin: "https://vypadlo.cz", confirmed: true };
    const ev = (zdroj, hl) => ({ id: `e${hl}`, hlasenka: hl, zdroj, kind: "probiha", start: "2026-12-29T08:00", end: "2026-12-29T15:00", nzv: false, addresses: [{ adresa: "Dlouhá 1, Zlín", lat: 49.2265, lon: 17.6672 }], polygons: [] });
    const mk = (events, { havOk = true, evOk = true } = {}) => ({ events, havarie: [], extra: { outages: [], meta: {} }, sources: { events: { ok: evOk }, havarie: havOk ? { ok: true } : { ok: true, archived: true } } });
    const scen = async (first, second) => {
      const store = memoryStore([zlin]);
      const sent = [];
      const env = { MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", EMAIL: { send: async (m) => (sent.push({ to: m.to, from: m.from, subject: m.subject }), { messageId: "x" }) } };
      const r0 = await runNotifications(env, first, () => {}, store);
      const r1 = await runNotifications(env, second, () => {}, store);
      const st = store._states.z1;
      return { r0, r1, sent, running: st.running, mails: st.mail?.n };
    };
    const from = { name: "vypadlo.cz", email: "upozorneni@vypadlo.cz" };
    const running = (zdroj, id) => ({ id, end: "2026-12-29T15:00", nzv: false, kind: "probiha", zdroj });
    // první běh jen uloží výchozí stav a nic neposílá
    const a = await scen(mk([ev("VZ", "77")]), mk([ev("VZ", "77")]));
    assert.deepEqual([a.r0.subs, a.r0.sent, a.r0.wrote], [1, 0, 1]);
    assert.deepEqual([a.sent, a.running, a.mails], [[], running("VZ", "h77"), undefined]);
    // pvk.cz nejde, ale výpadek vodárny VZ je v mapě dál: nic
    const b = await scen(mk([ev("VZ", "77")]), mk([ev("VZ", "77")], { havOk: false }));
    assert.deepEqual([b.sent, b.running], [[], running("VZ", "h77")]);
    // pvk.cz nejde a výpadek VZ z mapy zmizel: skutečný konec -> „voda by měla téct“
    const c = await scen(mk([ev("VZ", "77")]), mk([], { havOk: false }));
    assert.deepEqual(c.sent, [{ to: "t@example.cz", from, subject: "Voda by měla téct: Dlouhá 1, Zlín" }]);
    assert.deepEqual([c.r1.sent, c.running, c.mails], [1, null, 1]);
    // pvk.cz nejde a zmizel výpadek PVK: nevíme, jestli skončil -> stav se drží, nic neposílat
    const d = await scen(mk([ev("PVK", "78")]), mk([], { havOk: false }));
    assert.deepEqual([d.sent, d.running, d.r1.sent], [[], running("PVK", "h78"), 0]);
    // pvk.cz funguje a výpadek PVK zmizel: konec
    const d2 = await scen(mk([ev("PVK", "78")]), mk([]));
    assert.deepEqual(d2.sent.map((m) => m.subject), ["Voda by měla téct: Dlouhá 1, Zlín"]);
    // mapa Veolie nejde vůbec: výpadek VZ se drží
    const e = await scen(mk([ev("VZ", "77")]), mk([], { evOk: false }));
    assert.deepEqual([e.sent, e.running], [[], running("VZ", "h77")]);
    // mapa nejde a pvk.cz taky: drží se obojí
    const e2 = await scen(mk([ev("VZ", "77"), ev("PVK", "78")]), mk([], { evOk: false, havOk: false }));
    assert.deepEqual(e2.sent, []);
    // nový výpadek se ohlásí
    const f = await scen(mk([]), mk([ev("VZ", "77")]));
    assert.deepEqual(f.sent, [{ to: "t@example.cz", from, subject: "Bez vody: Dlouhá 1, Zlín" }]);
    assert.deepEqual([f.running, f.mails], [running("VZ", "h77"), 1]);
    // nepotvrzený odběr a jiný kanál než e-mail se nezpracují a jejich stav se nezapíše
    const store = memoryStore([{ ...zlin, id: "n1", confirmed: false }, { ...zlin, id: "p1", channel: "push" }]);
    const r = await runNotifications({}, mk([ev("VZ", "77")]), () => {}, store);
    assert.deepEqual([r.subs, r.sent, r.wrote], [2, 0, 0]);
    assert.deepEqual(store._states, {});
    // smazaný odběr: jeho stav se odstraní
    const st2 = memoryStore([zlin], { gone1: { v: 2 } });
    const r2 = await runNotifications({}, mk([]), () => {}, st2);
    assert.deepEqual([r2.wrote, Object.keys(st2._states).sort()], [2, ["z1"]]);
    // bez databáze se nic neděje
    assert.deepEqual(await runNotifications({}, mk([]), () => {}, null), { skipped: "no DB" });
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

  strong.sticky = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const opts = { providers: ["x"] };
    const plan = (uid, over) => o({ uid, kind: "planovana", status: "planovana", start: "2026-12-10T12:00", ...over });
    const go = (x, m) => recordOutages(db, x, { ...opts, now: at(m) });
    // zachycena před začátkem (10:00 UTC = 11:00 Praha < 12:00)
    await go([plan("veolia:a"), plan("jiny:b"), plan("veolia:c", { start: "2026-12-10T10:30" }), plan("veolia:d", { kind: "planovana", status: "probiha", start: "2026-12-10T10:30" }), plan("veolia:e", { start: "2026-12-10T11:00" })], 0);
    // c: už zachycena po začátku (10:30 < 11:00 Praha) a ještě „planovana“ -> kolísání na poruchu ji neposune
    // d: zachycena rovnou jako probíhající plánovaná
    await go([plan("veolia:a", { kind: "porucha", status: "probiha" }), plan("jiny:b", { kind: "porucha", status: "probiha" }), plan("veolia:c", { start: "2026-12-10T10:30", kind: "porucha", status: "probiha" }), plan("veolia:d", { start: "2026-12-10T10:30", kind: "porucha", status: "probiha" }), plan("veolia:e", { start: "2026-12-10T11:00", kind: "porucha", status: "probiha" })], 90);
    const kind = Object.fromEntries((await rows(db, "uid, kind")).map((x) => [x.uid, x.kind]));
    assert.deepEqual(kind, { "veolia:a": "planovana", "jiny:b": "porucha", "veolia:c": "porucha", "veolia:d": "planovana", "veolia:e": "porucha" }); // e: zachycena přesně v čase začátku, ještě „předem“ není
    // porucha, která nebyla ohlášená jako plánovaná, plánovanou nikdy nebude
    const e = await memoryD1();
    await recordOutages(e, [o({ uid: "veolia:p" })], { ...opts, now: at(0) });
    await recordOutages(e, [o({ uid: "veolia:p", kind: "planovana", status: "planovana" })], { ...opts, now: at(10) });
    await recordOutages(e, [o({ uid: "veolia:p" })], { ...opts, now: at(20) });
    assert.equal((await rows(e, "kind"))[0].kind, "porucha");
  };

  strong.channels = async (t) => {
    const db = await memoryD1();
    if (!db) return;
    const a = o({ uid: "x:a", src: "s1" });
    const b = o({ uid: "x:b", src: "s2" });
    const c = o({ uid: "x:c", src: null });
    await recordOutages(db, [a, b, c], { providers: ["x"], channels: ["s1", "s2"], now: at(0) });
    const st = async () => Object.fromEntries((await rows(db)).map((x) => [x.uid, x.status]));
    await recordOutages(db, [], { providers: ["x"], channels: ["s1"], now: at(10) });
    assert.deepEqual(await st(), { "x:a": "ukoncena", "x:b": "probiha", "x:c": "ukoncena" }, "s2 se nenačetl, takže b zůstane; záznam bez src (starší) se řídí poskytovatelem");
    await recordOutages(db, [a, b, c], { providers: ["x"], channels: ["s1", "s2"], now: at(20) });
    await recordOutages(db, [], { providers: ["x"], channels: ["s1", "s2"], protectUids: ["x:a", "x:b"], now: at(30) });
    assert.deepEqual(await st(), { "x:a": "probiha", "x:b": "probiha", "x:c": "ukoncena" }, "chráněná uid se neukončí ani při načteném kanálu");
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

  strong.endNote = async (t) => {
    const { endFromNote } = await import("../src/outages.js");
    const S = "2026-12-10T11:24";
    const cases = [
      ["předpoklad do 15:00", S, "2026-12-10T15:00"],
      ["předpoklad do 11:25", S, "2026-12-10T11:25"], // o minutu po začátku = týž den
      ["předpoklad do 11:24", S, "2026-12-11T11:24"], // přesně v čase začátku = už další den
      ["předpoklad do 9:05", S, "2026-12-11T09:05"],
      ["předpoklad do 10:00", "2026-12-31T20:00", "2027-01-01T10:00"], // přes konec roku
      ["do 23:59", S, "2026-12-10T23:59"],
    ["předpoklad do\u00a015:00", S, "2026-12-10T15:00"], // pevná mezera
    ["předpoklad do   15:00", S, "2026-12-10T15:00"],
      ["do 24:00", S, null],
      ["do 15.30", S, "2026-12-10T15:30"], // tečka místo dvojtečky
      ["Do 2. 12. 2026, 15:00", S, "2026-12-02T15:00"],
      ["Do 2.12.2026 7:05", "x", "2026-12-02T07:05"], // plné datum nepotřebuje začátek
      ["do 12.1.2027,15:00", S, "2027-01-12T15:00"], // bez mezer, s čárkou
      ["do  3. 1. 2027 08:00", null, "2027-01-03T08:00"],
      ["od 8:00 trvá, do 15:00 opraví", S, "2026-12-10T15:00"],
      ["bez konce", S, null],
      ["do 15:00", "bez data", null],
      ["do 15:00", undefined, null],
      [null, S, null],
      ["do 1:5", S, null], // minuty musí mít dvě číslice
      ["do 10:005", S, null],
    ];
    for (const [note, start, want] of cases) assert.equal(endFromNote(note, start), want, `${note} | ${start}`);
  };

  strong.providerOf = async (t) => {
    const { providerOf, KIND_OF } = await import("../src/outages.js");
    const { eventOutage, providerOfZdroj } = await import("../public/match.js");
    assert.deepEqual(["PVK", undefined, "", "SCVK", "VP", "SVAS", "KHP", "VZ"].map(providerOf), ["pvk", "pvk", "pvk", "scvk", "vodarna-plzen", "veolia-svas", "veolia-khp", "veolia-vz"]);
    assert.equal(providerOf, providerOfZdroj);
    assert.deepEqual(KIND_OF, { probiha: "porucha", planovana: "planovana", zakal: "kvalita", nepitna: "kvalita" });
    const ev = (over) => ({ id: "5", hlasenka: "77", zdroj: "SVAS", kind: "probiha", start: "2026-12-10T08:00", end: "2026-12-10T12:00", nzv: false, addresses: [{ adresa: "A 1, Kladno", lat: 50.1, lon: 14.1 }], centroid: [50.2, 14.2], ...over });
    const pick = (o) => [o.uid, o.provider, o.src, o.kind, o.status, o.quality, o.start, o.endEst, o.relief, o.lat, o.lon];
    assert.deepEqual(pick(eventOutage(ev())), ["veolia:h77", "veolia-svas", "SVAS", "porucha", "probiha", null, "2026-12-10T08:00", "2026-12-10T12:00", null, 50.2, 14.2]);
    assert.deepEqual(pick(eventOutage(ev({ hlasenka: null, zdroj: undefined, kind: "planovana", end: null, nzv: true, centroid: null }))), ["veolia:id5", "pvk", "PVK", "planovana", "planovana", null, "2026-12-10T08:00", null, { nahradniZasobovani: true }, null, null]);
    const z = eventOutage(ev({ kind: "zakal" }));
    assert.deepEqual([z.kind, z.status, z.quality], ["kvalita", "probiha", "zakal"]);
    assert.deepEqual([eventOutage(ev({ kind: "nepitna" })).kind, eventOutage(ev({ kind: "nepitna" })).quality], ["kvalita", "nepitna"]);
    assert.deepEqual(plain(eventOutage(ev()).addresses), [{ t: "A 1, Kladno", lat: 50.1, lon: 14.1 }]);
    assert.deepEqual(eventOutage(ev({ addresses: [], webStreets: ["Lipová"] })).streets, ["Lipová"]);
    assert.deepEqual(eventOutage(ev({ webStreets: ["Lipová"] })).streets, []); // s adresami se ulice neberou z webu vodárny
    const same = ev();
    assert.equal(eventOutage(same), eventOutage(same), "výsledek se pamatuje k události");
  };

  strong.fvPlaces = async (t) => {
    const { fromVeoliaEvents } = await import("../src/outages.js");
    const base = { id: "1", hlasenka: "9", zdroj: "SVAS", kind: "probiha", start: "2026-12-10T08:00", end: null, nzv: false, centroid: [50.1, 14.5] };
    const adr = (a) => ({ adresa: a });
    const one = (extra) => fromVeoliaEvents([{ ...base, ...extra }])[0];
    const A = (...xs) => xs.map(adr);
    // popisek: nejvýš 3 ulice a 2 obce, zbytek „a další“
    const big = one({ addresses: A("A 1, Praha", "B 2, Praha", "C 3, Praha", "D 4, Praha", "E 5, Brno", "F 6, Brno", "G 7, Plzeň") });
    assert.deepEqual([big.place, big.streets, big.obec, big.addressesCount], ["A, B, C a další · Praha, Brno a další", ["A", "B", "C", "D", "E", "F", "G"], "Praha", 7]);
    assert.equal(one({ addresses: A("A 1, Praha", "B 2, Praha", "C 3, Praha") }).place, "A, B, C · Praha");
    assert.equal(one({ addresses: A("A 1, Praha", "B 2, Brno") }).place, "A, B · Praha, Brno");
    assert.equal(one({ addresses: A("A 1, Praha", "B 2, Brno", "C 3, Plzeň") }).place, "A, B, C · Praha, Brno a další");
    // obec s římským číslem části, jen obec bez ulice
    const d = one({ addresses: A("Chmelnická 5, Děčín XXV-Chmelnice") });
    assert.deepEqual([d.obec, d.castObce, d.place], ["Děčín", "Chmelnice", "Chmelnická · Děčín – Chmelnice"]);
    const l = one({ addresses: A("Lešetice, 41"), obec: "Jinde", place: "Text místa" });
    assert.deepEqual([l.obec, l.castObce, l.place, l.streets], ["Lešetice", null, "Lešetice", []]);
    // bez adres: popisek a obec z události, ulice z webu vodárny; bez čehokoli „Místo neuvedeno“
    const w = one({ addresses: [], obec: "Zlín", place: "Zlín", webStreets: ["Lipová"] });
    assert.deepEqual([w.place, w.obec, w.streets, w.addressesCount, w.castObce], ["Zlín", "Zlín", ["Lipová"], 0, null]);
    const w2 = one({ addresses: [], obec: "Zlín", place: "Okolí Zlína", webStreets: [] });
    assert.equal(w2.place, "Okolí Zlína");
    const w3 = one({ addresses: [], webStreets: ["Lipová"], place: "Okolí Zlína" });
    assert.equal(w3.place, "Okolí Zlína", "bez adres platí text místa z události");
    assert.equal(one({ addresses: [], webStreets: ["Lipová", "Dubová"], place: null, obec: "Zlín" }).place, "Lipová, Dubová", "bez textu místa se složí z ulic webu");
    const nothing = one({ addresses: [], obec: null, place: null });
    assert.deepEqual([nothing.place, nothing.obec], ["Místo neuvedeno", null]);
    // odkaz na zdroj podle kódu mapy
    assert.equal(one({ addresses: A("A 1, Kladno") }).sourceUrl, "https://mapy.veoliavoda.cz/udalosti/?branch=SVAS");
    assert.equal(one({ addresses: A("A 1, Kladno"), zdroj: undefined }).sourceUrl, "https://mapy.veoliavoda.cz/udalosti/?branch=PVK");
    // další pole nejsou z PVK
    assert.deepEqual([big.mestskaCast, big.description, big.pvkHavarie], [null, null, undefined]);
  };

  strong.fvPvk = async (t) => {
    const { fromVeoliaEvents } = await import("../src/outages.js");
    const ev = { id: "1", hlasenka: "9", zdroj: "PVK", kind: "probiha", start: "2026-12-10T08:00", end: null, nzv: true, centroid: [50.1, 14.5], addresses: [{ adresa: "Dudkova 1, Praha" }, { adresa: "Beranových 97, Praha" }] };
    const hav = { id: "H1", adresa: "Opočenská / Beranových", mestskaCast: "Praha 18", castObce: "Letňany", upresneni: "předpoklad do 15:00", impactsUrl: "https://pvk/x",
      cisterny: [{ typ: "Cisterna", adresa: "P10, Bellušova 40", instalovano: true }, { typ: "Beczka", adresa: "Jiná 2" }, { typ: "Cisterna", adresa: "P5,Nová 1" }] };
    const run = (e = {}, h = hav) => plain(fromVeoliaEvents([{ ...ev, ...e }], h === null ? [] : [h])[0]);
    const full = run();
    assert.deepEqual([full.mestskaCast, full.castObce, full.description, full.endEst, full.sourceUrl, full.pvkHavarie], ["Praha 18", "Letňany", "předpoklad do 15:00", "2026-12-10T15:00", "https://www.pvk.cz/aktuality/havarie/", "H1"]);
    assert.deepEqual(full.relief, { nahradniZasobovani: true, cisterny: [{ adresa: "Bellušova 40", typ: "Cisterna", naMiste: true }, { adresa: "Jiná 2", typ: "Beczka", naMiste: false }, { adresa: "Nová 1", typ: "Cisterna", naMiste: false }] });
    // stejná ulice jako část „X / Y“ a oddělovač „;“
    assert.equal(run({}, { ...hav, adresa: "U Stavoservisu; Dudkova 5" }).pvkHavarie, "H1");
    // odkaz „supplyUrl“ stačí, bez obou odkazů havárie neomezuje dodávku a nepřebírá se
    assert.equal(run({}, { ...hav, impactsUrl: undefined, supplyUrl: "https://s" }).pvkHavarie, "H1");
    const none = run({}, { ...hav, impactsUrl: undefined });
    assert.deepEqual([none.pvkHavarie, none.mestskaCast, none.endEst, none.sourceUrl, none.relief], [undefined, null, null, "https://mapy.veoliavoda.cz/udalosti/?branch=PVK", { nahradniZasobovani: true }]);
    // jiná ulice, plánovaná odstávka a jiná vodárna se nedoplňují
    assert.equal(run({ addresses: [{ adresa: "Jiná 1, Praha" }] }).pvkHavarie, undefined);
    assert.equal(run({ kind: "planovana" }).pvkHavarie, undefined);
    const svas = run({ zdroj: "SVAS" });
    assert.deepEqual([svas.pvkHavarie, svas.mestskaCast, svas.provider], [undefined, null, "veolia-svas"]);
    // prázdná pole havárie: žádný popis, cisterny ani městská část; relief zůstává z mapy
    const sparse = run({}, { ...hav, mestskaCast: undefined, castObce: undefined, upresneni: undefined, cisterny: [] });
    assert.deepEqual([sparse.mestskaCast, sparse.castObce, sparse.description, sparse.endEst, sparse.relief, sparse.pvkHavarie], [null, null, null, null, { nahradniZasobovani: true }, "H1"]);
    // konec: platí pozdější z mapy a upřesnění
    assert.equal(run({ end: "2026-12-10T18:00" }).endEst, "2026-12-10T18:00");
    assert.equal(run({ end: "2026-12-10T12:00" }).endEst, "2026-12-10T15:00");
    assert.equal(run({ end: "2026-12-10T15:00" }).endEst, "2026-12-10T15:00");
    // výsledek nesdílí relief s pamětí události (druhé volání nezíská cisterny z prvního)
    const e1 = { ...ev };
    fromVeoliaEvents([e1], [hav]);
    assert.deepEqual(plain(fromVeoliaEvents([e1], [])[0].relief), { nahradniZasobovani: true });
  };
}

test("API: omezení teplé vody jen „v ulici“ se projeví ve stavSluzeb.teplo (mutační testy 30. 12.)", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Lipová 5, Brno", plna: "Lipová 5/3, Žabovřesky, 61600 Brno", lat: 49.2, lon: 16.58, pokryti: true };
  const o = { uid: "tb:x", provider: "tb", src: "tb", utility: "teplo", subUtility: "tepla-voda", kind: "planovana", status: "planovana", obec: "Brno", streetsPart: ["Lipová"], lat: 49.2, lon: 16.58, start: "2027-01-05T08:00", endEst: "2027-01-05T14:00", place: "Lipová · Brno" };
  const st = addressStatus(addr, { events: [], havarie: [], extra: { outages: [o], meta: {} }, sources: {} });
  assert.equal(st.omezeniVUlici.length, 1);
  assert.equal(st.stavSluzeb.teplo, "omezeni_v_ulici");
});

test("anonymizace ladicích vzorků: e-mail s diakritikou celý pryč", async () => {
  const { scrubPii } = await import("../src/privacy.js");
  assert.doesNotMatch(scrubPii("Pište na jméno.příjmení@obec.cz nebo info@vodárna.cz."), /jméno|příjmení|info@|@/);
});
