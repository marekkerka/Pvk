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
