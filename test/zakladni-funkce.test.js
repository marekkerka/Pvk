// Základní funkce webu nečekají na dodavatele (ADR 0046): jistič mapy Veolie, souběžná „Moje poloha“,
// párování adresy z RÚIAN s adresami mapy Veolie, krátká paměť adres bez Veolie, test rychlosti.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("jistič: po chybě mapy Veolie se návštěvnické dotazy 5 minut neptají", async () => {
  const { addressesNear, veoliaUp, veoliaReset } = await import("../src/wfs.js");
  veoliaReset();
  let calls = 0;
  const spadla = async () => {
    calls++;
    throw new Error("The operation was aborted");
  };
  await assert.rejects(addressesNear(50.07, 14.45, spadla));
  assert.equal(veoliaUp(), false);
  assert.equal(veoliaUp(Date.now() + 5 * 60 * 1000 + 1), true, "po 5 minutách zase zkusí");
  await assert.rejects(addressesNear(50.07, 14.45, spadla), /jistič/);
  assert.equal(calls, 1, "druhý dotaz už na mapu nečekal");
  veoliaReset();
  const ok = async () => ({ features: [{ geometry: { type: "Point", coordinates: [14.45, 50.07] }, properties: { nazev: "Dykova 2, Praha" } }] });
  assert.equal((await addressesNear(50.07, 14.45, ok)).length, 1);
  assert.equal(veoliaUp(), true);
});

test("Moje poloha: RÚIAN a Veolie souběžně, bez obou null místo chyby", async () => {
  const { addressAt } = await import("../src/ruian.js");
  const ruian = async () => ({ nazev: "Slezská 910/88, Vinohrady, 13000 Praha 3", lat: 50.0762, lon: 14.452 });
  const t0 = Date.now();
  const pomala = () => new Promise((res) => setTimeout(() => res(null), 150));
  const pomalyRuian = () => new Promise((res) => setTimeout(() => res({ nazev: "X 1, 11000 Praha", lat: 50, lon: 14 }), 150));
  assert.equal((await addressAt(50, 14, { veolia: pomala, ruian: pomalyRuian })).nazev, "X 1, 11000 Praha");
  assert.ok(Date.now() - t0 < 280, "dotazy běží souběžně, ne za sebou");
  const bez = await addressAt(50, 14, { veolia: null, ruian });
  assert.equal(bez.bezVeolie, true, "bez mapy Veolie se pozná (kratší paměť)");
  assert.equal(bez.label, "Slezská 88, Praha 3", "krátký popisek jako u našeptávače");
  assert.equal(bez.plna, "Slezská 910/88, Vinohrady, 13000 Praha 3");
  assert.equal((await addressAt(50, 14, { veolia: async () => null, ruian })).bezVeolie, undefined, "mimo mapu Veolie je adresa z RÚIAN konečná");
  const chyba = async () => {
    throw new Error("x");
  };
  assert.equal(await addressAt(50, 14, { veolia: chyba, ruian: chyba }), null);
});

test("paměť: adresa bez mapy Veolie jen 5 minut", async () => {
  const { cached } = await import("../src/cache.js");
  let n = 0;
  const loader = async () => ({ n: ++n, bezVeolie: true });
  const ttlOf = (v) => (v.bezVeolie ? 0 : 3600e3);
  await cached("t:bezVeolie", 3600e3, 3600e3, loader, { ttlOf });
  const r = await cached("t:bezVeolie", 3600e3, 3600e3, loader, { ttlOf });
  assert.equal(r.value.n, 2, "s ttlOf 0 se načte znovu");
  const r2 = await cached("t:bezVeolie", 3600e3, 3600e3, loader);
  assert.equal(r2.value.n, 2, "bez ttlOf platí ttlMs");
});

test("data: starý stav z cronu se s budgetMs 0 vrátí hned (bez živého stažení)", async () => {
  const { getData, setArchiveLoader } = await import("../src/data.js");
  const at = new Date(Date.now() - 3600e3).toISOString();
  setArchiveLoader(async () => ({ at, data: { events: [], havarie: [], planovane: [], sources: { events: { ok: false, fetchedAt: at } } } }));
  try {
    const d = await getData({ budgetMs: 0 });
    assert.equal(d.sources.events.ok, false);
    assert.ok(d.sources.events.ageS >= 3599);
  } finally {
    setArchiveLoader(null);
  }
});

test("adresa z RÚIAN = adresa mapy Veolie podle čísla domu, ulice a obce (do 150 m)", async () => {
  const { sameVeoliaHouse, hitsAddress } = await import("../src/notify.js");
  // KHP 29. 12.: body se liší o 25 m
  const khp = { adresa: "Sedláčkova 12, Hradec Králové", lat: 50.20006605, lon: 15.80857925 };
  const domov = { nazev: "Sedláčkova 1357/12, Pražské Předměstí, 50002 Hradec Králové", plna: "Sedláčkova 1357/12, Pražské Předměstí, 50002 Hradec Králové", lat: 50.20029, lon: 15.80857 };
  assert.equal(sameVeoliaHouse(khp, domov), true);
  assert.equal(hitsAddress({ addresses: [khp] }, domov), true);
  assert.equal(sameVeoliaHouse({ ...khp, adresa: "Sedláčkova 14, Hradec Králové" }, domov), false, "jiné číslo");
  assert.equal(sameVeoliaHouse({ ...khp, adresa: "Sedláčkova 1357, Hradec Králové" }, domov), false, "dům s č. o. se páruje podle č. o.");
  assert.equal(sameVeoliaHouse({ ...khp, adresa: "Sedláčkova 12, Pardubice" }, domov), false, "jiná obec");
  assert.equal(sameVeoliaHouse({ ...khp, lat: 50.203 }, domov), false, "dál než 150 m");
  // vesnice bez ulic
  const ves = { adresa: "Milostín, 28", lat: 50.1935, lon: 13.669 };
  assert.equal(sameVeoliaHouse(ves, { nazev: "č.p. 28, 27004 Milostín", lat: 50.19355, lon: 13.6691 }), true);
  assert.equal(sameVeoliaHouse({ ...ves, adresa: "Lešetice, 41" }, { nazev: "Lešetice 41, 26101 Příbram", lat: 50.1935, lon: 13.669 }), true, "část obce");
  assert.equal(sameVeoliaHouse({ ...ves, adresa: "Milostín, 29" }, { nazev: "č.p. 28, 27004 Milostín", lat: 50.1935, lon: 13.669 }), false);
  // Praha: „Praha 3“ v RÚIAN, „Praha“ ve Veolii
  assert.equal(sameVeoliaHouse({ adresa: "Slezská 88, Praha", lat: 50.0762, lon: 14.452 }, { nazev: "Slezská 910/88, Vinohrady, 13000 Praha 3", lat: 50.0763, lon: 14.4521 }), true);
  assert.equal(sameVeoliaHouse({ adresa: "Slezská 88, Praha", lat: 50.0762, lon: 14.452 }, { nazev: "Moje poloha", lat: 50.0762, lon: 14.452 }), false);
});

test("web páruje stejně jako upozornění (kopie sameVeoliaHouse v public/app.js)", () => {
  const body = (src) => {
    const i = src.indexOf("function sameVeoliaHouse(");
    return src.slice(i, src.indexOf("\n}\n", i));
  };
  assert.equal(body(fs.readFileSync("public/app.js", "utf8")), body(fs.readFileSync("src/notify.js", "utf8")));
});

test("test rychlosti: pomalé nebo nefunkční funkce jsou problém webu", async () => {
  const { runSelfTest, selfTestProblems } = await import("../src/selftest.js");
  const r = await runSelfTest(null, {
    suggest: async () => [{ key: "1_1", nazev: "Dykova 1079/10, Praha" }],
    lookupAddress: async () => ({ nazev: "x" }),
    lookupPosition: async () => false,
  });
  assert.equal(r.hledani.ok, true);
  assert.equal(r.adresa.ok, true);
  assert.equal(r.poloha.ok, false);
  const now = Date.now();
  const at = new Date(now).toISOString();
  const p = selfTestProblems({ at, hledani: { ms: 300, ok: true }, adresa: { ms: 4400, ok: true }, poloha: { ms: 100, ok: false, error: "HTTP 500" } }, now);
  assert.deepEqual(p.map((x) => x.proc), ["výběr adresy trvá 4,4 s", "„Moje poloha“: HTTP 500 (0,1 s)"]);
  assert.deepEqual(selfTestProblems({ at: new Date(now - 4 * 3600e3).toISOString(), adresa: { ms: 9000, ok: true } }, now), [], "starý výsledek se nehlásí");
});

test("jistič obecně: po chybě služba 5 minut nečeká", async () => {
  const { breaker } = await import("../src/cache.js");
  const b = breaker();
  let calls = 0;
  await assert.rejects(b.run(async () => (calls++, Promise.reject(new Error("timeout")))));
  await assert.rejects(b.run(async () => (calls++, 1)), /jistič/);
  assert.equal(calls, 1);
  assert.equal(b.up(Date.now() + 5 * 60 * 1000 + 1), true);
  b.reset();
  assert.equal(await b.run(async () => 7), 7);
});

test("/api/cez: když ČEZ neodpovídá, odpověď to řekne (karta nenapíše „nic nehlášeno“) a podruhé nečeká", async () => {
  const realFetch = globalThis.fetch;
  globalThis.caches ||= { default: { match: async () => undefined, put: async () => {} } };
  let cez = 0;
  globalThis.fetch = async (u) => {
    const url = String(u);
    if (url.includes("RUIAN")) return new Response(JSON.stringify({ features: [{ attributes: { kod: 555134, nazev: "Testov", okres: 3201 } }] }));
    if (url.includes("bezstavy")) {
      cez++;
      throw new Error("The operation was aborted");
    }
    return new Response("{}", { status: 503 });
  };
  try {
    const worker = (await import("../src/index.js")).default;
    const env = { ASSETS: { fetch: async () => new Response("") } };
    const ctx = { waitUntil() {}, passThroughOnException() {} };
    const j = await (await worker.fetch(new Request("https://vypadlo.cz/api/cez?lat=50.3011&lon=13.4011"), env, ctx)).json();
    assert.equal(j.nedostupne, true, JSON.stringify(j));
    assert.deepEqual(j.outages, []);
    const j2 = await (await worker.fetch(new Request("https://vypadlo.cz/api/cez?lat=50.3011&lon=13.4011"), env, ctx)).json();
    assert.equal(j2.nedostupne, true);
    assert.equal(cez, 1, "jistič: podruhé se ČEZ neptal");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("karta adresy: zdroj vody z historie (veolia-vodasok -> VODASOK), ať web pozná výpadek mapy", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 503 });
  try {
    const { coverageBy } = await import("../src/index.js");
    const { setArchiveLoader } = await import("../src/data.js");
    const at = new Date().toISOString();
    setArchiveLoader(async () => ({ at, data: { events: [], havarie: [], planovane: [], extra: { outages: [] }, sources: {} } }));
    const db = { prepare: (sql) => ({ bind: () => ({ first: async () => (/utility = \?/.test(sql) ? { provider: "veolia-vodasok" } : null) }) }) };
    const c = await coverageBy({ DB: db }, { lat: 50.17, lon: 12.66 });
    assert.equal(c.voda.zdroj, "VODASOK");
    assert.equal(c.voda.kdo, "VODA Sokolov");
    setArchiveLoader(null);
  } finally {
    globalThis.fetch = realFetch;
  }
});
