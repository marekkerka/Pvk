import { test } from "node:test";
import assert from "node:assert/strict";
import { computeState, diffStates } from "../src/notify.js";

const sub = { id: "s1", nazev: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321, channel: "ntfy", topic: "t" };

const ev = (over = {}) => ({
  id: "e1",
  kind: "probiha",
  start: "2026-11-25T14:30",
  end: "2026-11-26T15:00",
  nzv: true,
  addresses: [{ adresa: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321 }],
  polygons: [],
  ...over,
});
const tanker = (over = {}) => ({ typ: "Rozvoz", adresa: "P5, Hábova 1518/26", instalovano: true, lat: 50.0467, lon: 14.3119, ...over });
const data = (events, cisterny = []) => ({ events, havarie: [{ adresa: "Jeremiášova / Lýskova", cisterny }] });

const titles = (msgs) => msgs.map((m) => m.title);

test("začátek výpadku s cisternou", () => {
  const prev = computeState(sub, data([]));
  const cur = computeState(sub, data([ev()], [tanker()]));
  const msgs = diffStates(sub, prev, cur);
  assert.equal(msgs.length, 2);
  assert.match(msgs[0].title, /Bez vody: Bellušova 50/);
  assert.match(msgs[0].message, /26\. 11\. 15:00/);
  assert.match(msgs[0].message, /Hábova 1518\/26/);
  assert.match(msgs[1].title, /Cisterna .* od vás/);
});

test("posun konce a konec výpadku", () => {
  const a = computeState(sub, data([ev()]));
  const b = computeState(sub, data([ev({ end: "2026-11-26T22:00" })]));
  assert.deepEqual(titles(diffStates(sub, a, b)), ["⏱️ Nový odhad konce výluky: Bellušova 50"]);
  const c = computeState(sub, data([]));
  assert.deepEqual(titles(diffStates(sub, b, c)), ["💧 Voda by měla téct: Bellušova 50"]);
});

test("cisterna přijela na místo a odjela", () => {
  const a = computeState(sub, data([ev()], [tanker({ instalovano: false })]));
  const b = computeState(sub, data([ev()], [tanker({ instalovano: true })]));
  assert.match(diffStates(sub, a, b)[0].title, /je na místě/);
  const c = computeState(sub, data([ev()], []));
  assert.match(diffStates(sub, b, c)[0].title, /odjela/);
});

test("cisterny bez výpadku na adrese se nehlásí, vzdálené se ignorují", () => {
  const a = computeState(sub, data([]));
  const b = computeState(sub, data([], [tanker()]));
  assert.equal(diffStates(sub, a, b).length, 0);
  const far = computeState(sub, data([ev()], [tanker({ lat: 50.1, lon: 14.5 })]));
  assert.equal(far.tankers.length, 0);
});

test("plánovaná výluka se hlásí jednou", () => {
  const a = computeState(sub, data([]));
  const b = computeState(sub, data([ev({ id: "p1", kind: "planovana", start: "2026-12-02T08:00", end: "2026-12-02T15:00" })]));
  assert.deepEqual(titles(diffStates(sub, a, b)), ["📅 Plánovaná výluka: Bellušova 50"]);
  assert.equal(diffStates(sub, b, b).length, 0);
});

test("neúplný seznam cisteren neposílá falešné „cisterna odjela“", async () => {
  const { runNotifications } = await import("../src/notify.js");
  const { memoryStore } = await import("../src/store.js");
  const store = memoryStore([{ ...sub, confirmed: true }]);
  const sent = [];
  const env = {};
  const mk = (cisterny, tankersComplete = true) => ({
    ...data([ev()], cisterny),
    sources: { events: { ok: true }, havarie: { ok: true, tankersComplete } },
  });
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_u, init) => (sent.push(JSON.parse(init.body).title), { ok: true });
  try {
    await runNotifications(env, mk([tanker()]), console.log, store); // první běh jen uloží stav
    await runNotifications(env, mk([], false), console.log, store); // detail cisteren se nenačetl
    assert.deepEqual(sent, []);
    await runNotifications(env, mk([]), console.log, store); // cisterna opravdu odjela
    assert.deepEqual(sent, ["Cisterna odjela: Hábova 1518/26"]);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("zákal není hlášen jako výpadek dodávky", () => {
  const prev = computeState(sub, data([]));
  const cur = computeState(sub, data([ev({ kind: "zakal" })]));
  assert.match(diffStates(sub, prev, cur)[0].title, /Zakalená voda/);
});

test("teplo a elektřina: shoda podle ulice a č. p., zprávy česky i anglicky", async () => {
  const { computeState, diffStates, hitsOutage, cpOf, streetOf } = await import("../src/notify.js");
  assert.equal(cpOf("Chorvatská 1398/15, Vinohrady, 10100 Praha 10"), "1398");
  assert.equal(streetOf("Chorvatská 1398/15, Vinohrady, 10100 Praha 10"), "Chorvatská");
  const sub = { id: "x", nazev: "Chorvatská 1398, Praha", plna: "Chorvatská 1398/15, Vinohrady, 10100 Praha 10", lat: 50.0751, lon: 14.4542 };
  const pre = { uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", castObce: "Vinohrady", lat: null, lon: null, start: "2026-12-01T08:00", endEst: "2026-12-01T16:00", addresses: [{ s: "Chorvatská", cp: "1398" }] };
  assert.equal(hitsOutage(pre, sub), true);
  assert.equal(hitsOutage({ ...pre, castObce: "Žižkov" }, sub), false);
  assert.equal(hitsOutage(pre, { ...sub, lat: 49.2, lon: 16.6 }), false); // Brno – mimo Prahu
  const data = (outs) => ({ events: [], havarie: [], extra: { outages: outs } });
  const s0 = computeState(sub, data([]));
  const s1 = computeState(sub, data([pre]));
  assert.deepEqual(diffStates(sub, { running: null, planned: [], tankers: [] }, s1), [], "první běh bez util jen uloží stav");
  assert.deepEqual(diffStates(sub, s0, s1).map((m) => m.title), ["📅 Plánovaná odstávka elektřiny: Chorvatská 1398"]);
  const en = { ...sub, lang: "en" };
  assert.deepEqual(diffStates(en, s0, s1).map((m) => m.title), ["📅 Planned power shutdown: Chorvatská 1398"]);
  const s2 = computeState(sub, data([{ ...pre, status: "probiha" }]));
  assert.deepEqual(diffStates(sub, s1, s2), [], "začátek ohlášené odstávky se znovu nehlásí");
  assert.deepEqual(diffStates(sub, s2, s0).map((m) => m.title), ["✅ Proud by měl být zpět: Chorvatská 1398"]);
  const heat = { uid: "vecr:1", provider: "ptas", utility: "teplo", subUtility: "tepla-voda", kind: "porucha", status: "probiha", lat: 50.0751, lon: 14.4542, endEst: "2026-12-01T16:00", addresses: [{ s: "Chorvatská", cp: "1398", lat: 50.07511, lon: 14.45421 }] };
  assert.deepEqual(diffStates(en, s0, computeState(en, data([heat]))).map((m) => m.title), ["🚿 No hot water: Chorvatská 1398"]);
  // vodárna s vlastním zdrojem (BVK) = voda
  const bvk = { uid: "bvk:H1", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", endEst: "2026-12-01T16:00", addresses: [{ lat: 50.0751, lon: 14.4542 }] };
  const w = diffStates(sub, s0, computeState(sub, data([bvk])));
  assert.equal(w[0].title, "🚱 Bez vody: Chorvatská 1398");
  assert.match(w[0].message, /^BVK hlásí/);
});

test("připomínka plánované odstávky večer předem (jen jednou)", async () => {
  const { computeState, diffStates, pragueToMs } = await import("../src/notify.js");
  const sub = { id: "r", nazev: "Chorvatská 1398, Praha", plna: "Chorvatská 1398/15, Vinohrady, 10100 Praha 10", lat: 50.0751, lon: 14.4542 };
  const pre = { uid: "pre:9", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", castObce: "Vinohrady", start: "2026-12-01T08:00", endEst: "2026-12-01T16:00", addresses: [{ s: "Chorvatská", cp: "1398" }] };
  const data = { events: [], havarie: [], extra: { outages: [pre] } };
  const s1 = computeState(sub, data);
  s1.util = s1.util; // už známá odstávka
  const day = pragueToMs("2026-11-30T12:00");
  assert.deepEqual(diffStates(sub, { ...s1, reminded: {} }, computeState(sub, data), day), [], "den předem v poledne ještě ne");
  const evening = pragueToMs("2026-11-30T18:30");
  const cur = computeState(sub, data);
  const msgs = diffStates(sub, s1, cur, evening);
  assert.deepEqual(msgs.map((m) => m.title), ["⏰ Zítra odstávka elektřiny: Chorvatská 1398"]);
  assert.match(msgs[0].message, /od 8:00 do 16:00/);
  assert.deepEqual(diffStates(sub, cur, computeState(sub, data), evening + 600000), [], "podruhé už ne");
  const en = diffStates({ ...sub, lang: "en" }, s1, computeState(sub, data), evening);
  assert.equal(en[0].title, "⏰ Power shutdown tomorrow: Chorvatská 1398");
});

test("zdroj bez čísel domů: shoda obce a ulice", async () => {
  const { computeState, diffStates, streetLevelHit } = await import("../src/notify.js");
  const sub = { id: "s", nazev: "Na Chalupách 12, Bohumín", plna: "Na Chalupách 12, Pudlov, 73551 Bohumín", lat: 49.903, lon: 18.346 };
  const o = { uid: "smvak:1", provider: "smvak", utility: "voda", kind: "planovana", status: "planovana", obec: "Bohumín", streets: ["Na Chalupách"], addresses: [], lat: 49.9035, lon: 18.3462, start: "2099-12-02T08:00", endEst: "2099-12-02T15:00" };
  assert.equal(streetLevelHit(o, sub), true);
  assert.equal(streetLevelHit({ ...o, obec: "Karviná" }, sub), false);
  assert.equal(streetLevelHit({ ...o, streets: ["Jiná"] }, sub), false);
  assert.equal(streetLevelHit({ ...o, lat: null, lon: null }, sub), false, "bez polohy výpadku ne");
  assert.equal(streetLevelHit({ ...o, castObce: "Záblatí" }, sub), false, "jiná část obce");
  assert.equal(streetLevelHit({ ...o, castObce: "Pudlov" }, sub), true);
  assert.equal(streetLevelHit({ ...o, lat: 49.95, lon: 18.346 }, sub), false, "5 km od přesné polohy ulice");
  assert.equal(streetLevelHit({ ...o, lat: 49.95, lon: 18.346, geoCoarse: true }, sub), true, "poloha jen obce – větší okruh");
  const data = (outs) => ({ events: [], havarie: [], extra: { outages: outs } });
  const msgs = diffStates(sub, computeState(sub, data([])), computeState(sub, data([o])));
  assert.equal(msgs.length, 1);
  assert.match(msgs[0].message, /SmVaK plánuje .*Týká se vaší ulice/);
});
