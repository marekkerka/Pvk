// ADR 0049: zdroje jsou rovnocenné – selhání jednoho (mapa Veolie, pvk.cz) neovlivní ostatní.
import { test } from "node:test";
import assert from "node:assert/strict";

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

test("nenačtená vodárna mapy Veolie převezme výpadky z posledního stavu (dřív z webu zmizely)", async () => {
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

test("upozornění: výpadek pvk.cz převezme z minula jen PVK, ne vodu ostatních vodáren Veolie", async () => {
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

test("evidence staví na stejném Outage jako upozornění (fromVeoliaEvents)", async () => {
  const { fromVeoliaEvents } = await import("../src/outages.js");
  const { eventOutage } = await import("../public/match.js");
  const ev = { id: "x", hlasenka: "55", zdroj: "PVK", kind: "probiha", start: "2026-12-29T08:00", end: "2026-12-29T15:00", nzv: false, addresses: [{ adresa: "Bellušova 50, Praha", lat: 50.04, lon: 14.32 }], centroid: [50.04, 14.32] };
  const [o] = fromVeoliaEvents([ev]);
  const b = eventOutage(ev);
  for (const k of ["uid", "provider", "src", "utility", "kind", "status", "start", "endEst", "lat", "lon"]) assert.equal(o[k], b[k], k);
  assert.equal(o.place, "Bellušova · Praha");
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
});

test("převzaté výpadky PVK jen s ulicí, kterou přehled PVK pořád hlásí (Kloboučnická 29. 12.)", async () => {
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
