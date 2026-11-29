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
  const store = new Map();
  const kv = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v) };
  const s = { ...sub, confirmed: true };
  store.set("subs", JSON.stringify({ [s.id]: s }));
  const sent = [];
  const env = { KV: kv };
  const mk = (cisterny, tankersComplete = true) => ({
    ...data([ev()], cisterny),
    sources: { events: { ok: true }, havarie: { ok: true, tankersComplete } },
  });
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_u, init) => (sent.push(JSON.parse(init.body).title), { ok: true });
  try {
    await runNotifications(env, mk([tanker()])); // první běh jen uloží stav
    await runNotifications(env, mk([], false)); // detail cisteren se nenačetl
    assert.deepEqual(sent, []);
    await runNotifications(env, mk([])); // cisterna opravdu odjela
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
