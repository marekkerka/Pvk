// Základní funkce webu nečekají na dodavatele (ADR 0046): jistič mapy Veolie, souběžná „Moje poloha“,
// párování adresy z RÚIAN s adresami mapy Veolie, krátká paměť adres bez Veolie, test rychlosti.
import { test } from "node:test";
import assert from "node:assert/strict";

// výchozí síť testů: žádná (úlohy na pozadí po skončení testu jinak sahaly na skutečné ČEZ)
globalThis.fetch = async () => new Response("{}", { status: 503 });
import fs from "node:fs";

test("adresa nezávisí na dodavatelích: výběr i poloha jen z RÚIAN, s kódem adresního místa (ADR 0047)", async () => {
  const { resolveSuggestion, addressAt, kodFromKey } = await import("../src/ruian.js");
  assert.equal(kodFromKey("1_21761507"), 21761507);
  assert.equal(kodFromKey("x"), null);
  const urls = [];
  const fetcher = async (u) => (urls.push(u), { candidates: [{ address: "Slezská 1466/39, Vinohrady, 13000 Praha 3", location: { x: 14.452, y: 50.0761 } }] });
  const a = await resolveSuggestion("1_21761507", "Slezská 1466/39", fetcher);
  assert.deepEqual(a, { nazev: "Slezská 1466/39, Vinohrady, 13000 Praha 3", label: "Slezská 39, Praha 3", plna: "Slezská 1466/39, Vinohrady, 13000 Praha 3", lat: 50.0761, lon: 14.452, kod: 21761507 });
  assert.ok(urls.every((u) => u.includes("cuzk.cz")), "jen ČÚZK");
  const src = fs.readFileSync("src/ruian.js", "utf8");
  assert.doesNotMatch(src, /from "\.\/wfs\.js"/, "ruian.js nesahá na mapu Veolie");
  assert.equal(await addressAt(50, 14, { ruian: async () => null }), null);
});

test("paměť: ttlOf zkrátí čerstvost podle hodnoty", async () => {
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

test("web páruje stejně jako upozornění: jediná implementace v public/match.js (ADR 0049)", async () => {
  const app = fs.readFileSync("public/app.js", "utf8");
  // klient nemá vlastní kopie párovacích funkcí, importuje sdílený modul (s verzí kvůli cache prohlížeče)
  assert.match(app, /import \{[^}]*\bhitsOutage\b[^}]*\} from "\.\/match\.js\?v=\d+"/);
  assert.match(app, /import \{[^}]*\bdistanceM\b[^}]*\bstreetOf\b[^}]*\} from "\.\/match\.js\?v=\d+"/);
  assert.match(app, /\bhitsOutage\(/, "a skutečně se volá");
  // verze v importu odpovídá souboru (jinak prohlížeč drží starou kopii párování)
  assert.ok(fs.existsSync("public/match.js"));
  for (const own of ["function sameVeoliaHouse(", "function sameHouse(", "function sameTown(", "function sameStreetTown(", "const cpOf =", "function partOk("]) assert.ok(!app.includes(own), `public/app.js nemá mít vlastní ${own}`);
  // server používá tytéž funkce
  const notify = await import("../src/notify.js");
  const match = await import("../public/match.js");
  for (const n of ["hitsOutage", "hitsAddress", "sameVeoliaHouse", "partStreetHit", "streetOf", "cpOf"]) assert.equal(notify[n], match[n], n);
  // modul nemá závislosti (běží v prohlížeči)
  assert.ok(!/^import /m.test(fs.readFileSync("public/match.js", "utf8")));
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

test("jistič obecně: po chybě služba 5 minut nečeká", async (t) => {
  const { breaker } = await import("../src/cache.js");
  const t0 = Date.now();
  const c = { now: t0 };
  t.mock.method(Date, "now", () => c.now);
  const MIN5 = 5 * 60 * 1000;
  const b = breaker();
  assert.equal(b.up(0), true, "nový jistič je zavřený pro nic");
  assert.equal(b.up(1), true);
  let calls = 0;
  await assert.rejects(b.run(async () => (calls++, Promise.reject(new Error("timeout")))), /timeout/);
  await assert.rejects(b.run(async () => (calls++, 1)), /jistič/);
  assert.equal(calls, 1);
  // přesné hranice: 5 minut od chyby
  assert.equal(b.up(t0 + MIN5 - 1), false);
  assert.equal(b.up(t0 + MIN5), true);
  c.now = t0 + MIN5 - 1;
  await assert.rejects(b.run(async () => (calls++, 1)), /jistič/);
  assert.equal(calls, 1, "o milisekundu dřív se funkce nevolá");
  c.now = t0 + MIN5;
  assert.equal(await b.run(async () => (calls++, 7)), 7, "přesně po 5 minutách se služba zkusí znovu");
  assert.equal(calls, 2);
  // trip(now) vrací čas konce, trip/reset ručně
  assert.equal(b.trip(t0), t0 + MIN5);
  assert.equal(b.up(t0 + 1), false);
  b.reset();
  assert.equal(b.up(t0 + 1), true);
  assert.equal(await b.run(async () => 8), 8);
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

// ---------- paměťová cache a jistič: přesné chování s ovládaným časem ----------
const clock = (t, start = Date.now()) => {
  const c = { now: start };
  t.mock.method(Date, "now", () => c.now);
  return c;
};

test("cached: čerstvá hodnota se nenačítá znovu, po TTL ano; ttlOf zkracuje, ale neprodlužuje", async (t) => {
  const { cached } = await import("../src/cache.js");
  const c = clock(t);
  let n = 0;
  const loader = async () => ({ n: ++n });
  const a = await cached("c1:a", 1000, 5000, loader);
  assert.deepEqual([a.value.n, a.stale, a.fetchedAt], [1, false, c.now]);
  c.now += 999;
  const fresh = await cached("c1:a", 1000, 5000, loader);
  assert.deepEqual([fresh.value.n, fresh.stale, fresh.refreshing, fresh.error], [1, false, undefined, undefined], "999 ms < TTL");
  c.now += 1;
  assert.equal((await cached("c1:a", 1000, 5000, loader)).value.n, 2, "přesně TTL = znovu");
  // ttlOf kratší než ttlMs
  n = 0;
  await cached("c1:b", 10000, 50000, loader, { ttlOf: () => 100 });
  c.now += 99;
  assert.equal((await cached("c1:b", 10000, 50000, loader, { ttlOf: () => 100 })).value.n, 1);
  c.now += 1;
  assert.equal((await cached("c1:b", 10000, 50000, loader, { ttlOf: () => 100 })).value.n, 2);
  // ttlOf delší než ttlMs: platí ttlMs
  n = 0;
  await cached("c1:c", 100, 50000, loader, { ttlOf: () => 99999 });
  c.now += 100;
  assert.equal((await cached("c1:c", 100, 50000, loader, { ttlOf: () => 99999 })).value.n, 2);
  // ttlOf dostane uloženou hodnotu
  const seen = [];
  await cached("c1:d", 1000, 5000, async () => "hodnota");
  await cached("c1:d", 1000, 5000, async () => "jina", { ttlOf: (v) => (seen.push(v), 1000) });
  assert.deepEqual(seen, ["hodnota"]);
});

test("cached: souběžné žádosti sdílí jedno načtení, chyba bez staré hodnoty se vyhodí a nezapamatuje", async (t) => {
  const { cached } = await import("../src/cache.js");
  clock(t);
  let calls = 0;
  let release;
  const gate = new Promise((r) => (release = r));
  const loader = async () => (calls++, await gate, "ok");
  const ps = [cached("c2:a", 1000, 1000, loader), cached("c2:a", 1000, 1000, loader), cached("c2:a", 1000, 1000, loader)];
  release();
  const rs = await Promise.all(ps);
  assert.equal(calls, 1);
  assert.deepEqual(rs.map((r) => r.value), ["ok", "ok", "ok"]);
  // první načtení selže: výjimka s původní chybou; příště se zkusí znovu
  let fails = 0;
  await assert.rejects(cached("c2:b", 1000, 1000, async () => (fails++, Promise.reject(new Error("zdroj nejde")))), /zdroj nejde/);
  await assert.rejects(cached("c2:b", 1000, 1000, async () => (fails++, Promise.reject(new Error("zdroj nejde")))), /zdroj nejde/);
  assert.equal(fails, 2);
  assert.equal((await cached("c2:b", 1000, 1000, async () => "už jde")).value, "už jde");
});

test("cached: po selhání obnovy se vrátí stará hodnota jen do staleMs, s příznakem stale a chybou", async (t) => {
  const { cached } = await import("../src/cache.js");
  const c = clock(t);
  const t0 = c.now;
  await cached("c3:a", 1000, 5000, async () => "stará");
  c.now = t0 + 1000;
  const r = await cached("c3:a", 1000, 5000, async () => Promise.reject(new Error("HTTP 503")));
  assert.deepEqual([r.value, r.stale, r.error, r.fetchedAt], ["stará", true, "HTTP 503", t0]);
  c.now = t0 + 4999;
  assert.equal((await cached("c3:a", 1000, 5000, async () => Promise.reject(new Error("x")))).stale, true, "těsně před staleMs");
  c.now = t0 + 5000;
  await assert.rejects(cached("c3:a", 1000, 5000, async () => Promise.reject(new Error("HTTP 503"))), /HTTP 503/);
  // chyba bez zprávy (ne Error) se uloží jako text
  await cached("c3:b", 1000, 5000, async () => 1);
  c.now += 1000;
  assert.equal((await cached("c3:b", 1000, 5000, async () => Promise.reject("holý text"))).error, "holý text");
});

test("cached: swrMs vrátí hned starou hodnotu a obnoví ji na pozadí, nad swrMs čeká na novou", async (t) => {
  const { cached, drainBackground } = await import("../src/cache.js");
  const c = clock(t);
  const t0 = c.now;
  let n = 0;
  const loader = async () => ({ n: ++n });
  await cached("c4:a", 1000, 9000, loader, { swrMs: 5000 });
  c.now = t0 + 2000;
  const r = await cached("c4:a", 1000, 9000, loader, { swrMs: 5000 });
  assert.deepEqual([r.value.n, r.refreshing, r.stale], [1, true, false]);
  await Promise.all(drainBackground());
  assert.equal(n, 2, "obnova doběhla na pozadí");
  assert.equal((await cached("c4:a", 1000, 9000, loader, { swrMs: 5000 })).value.n, 2, "a je čerstvá");
  // druhý požadavek během obnovy ji nezakládá znovu
  c.now += 2000;
  let release;
  const slow = async () => (await new Promise((res) => (release = res)), { n: ++n });
  const r1 = await cached("c4:a", 1000, 9000, slow, { swrMs: 5000 });
  const r2 = await cached("c4:a", 1000, 9000, slow, { swrMs: 5000 });
  assert.deepEqual([r1.refreshing, r2.refreshing], [true, true]);
  release();
  await Promise.all(drainBackground());
  assert.equal(n, 3, "jen jedna obnova");
  // starší než swrMs: čeká se na novou hodnotu
  c.now += 6000;
  const waited = await cached("c4:a", 1000, 9000, loader, { swrMs: 5000 });
  assert.deepEqual([waited.value.n, waited.refreshing], [4, undefined]);
});

test("cached: načtení obnovy, které nikdy nedoběhlo (opuštěné), po 3 minutách nahradí nové; mladé se nezdvojuje", async (t) => {
  const { cached, drainBackground } = await import("../src/cache.js");
  const c = clock(t);
  const t0 = c.now;
  await cached("c5:a", 1000, 1e9, async () => "v1");
  c.now = t0 + 2000;
  let calls = 0;
  const never = async () => (calls++, new Promise(() => {})); // požadavek skončil, promise se nikdy nevyřídí
  const opts = { swrMs: 1e9 };
  assert.equal((await cached("c5:a", 1000, 1e9, never, opts)).refreshing, true);
  assert.equal(calls, 1);
  c.now = t0 + 2000 + 3 * 60 * 1000;
  await cached("c5:a", 1000, 1e9, never, opts);
  assert.equal(calls, 1, "přesně 3 min ještě ne");
  c.now += 1;
  await cached("c5:a", 1000, 1e9, never, opts);
  assert.equal(calls, 2, "po 3 minutách se založí nové načtení");
  void drainBackground();
});

test("jistič: úspěch nic nemění, chyba zavře na ms včetně přesné hranice, run během výpadku funkci nevolá", async (t) => {
  const { breaker } = await import("../src/cache.js");
  const c = clock(t);
  const t0 = c.now;
  const b = breaker(1000);
  assert.equal(await b.run(async () => "ok"), "ok");
  assert.equal(b.up(), true);
  const boom = new Error("timeout");
  await assert.rejects(b.run(async () => Promise.reject(boom)), (e) => e === boom, "původní chyba");
  assert.equal(b.up(t0), false);
  assert.equal(b.up(t0 + 999), false);
  assert.equal(b.up(t0 + 1000), true, "přesně po ms je služba zase nahoře");
  let called = 0;
  c.now = t0 + 500;
  await assert.rejects(b.run(async () => (called++, "x")), /jistič: služba nedávno neodpověděla/);
  assert.equal(called, 0);
  c.now = t0 + 1000;
  assert.equal(await b.run(async () => (called++, "znovu")), "znovu");
  assert.equal(called, 1);
  // trip a reset ručně, výchozí doba 5 minut
  const d = breaker();
  assert.equal(d.trip(t0), t0 + 5 * 60 * 1000);
  assert.equal(d.up(t0 + 5 * 60 * 1000 - 1), false);
  assert.equal(d.up(t0 + 5 * 60 * 1000), true);
  d.trip(t0);
  d.reset();
  assert.equal(d.up(t0), true);
  c.now = t0;
  d.trip();
  assert.equal(d.up(t0 + 1), false, "trip bez argumentu používá aktuální čas");
  // dva jističe jsou nezávislé
  const e = breaker(1000);
  await assert.rejects(e.run(async () => Promise.reject(new Error("a"))));
  assert.equal(breaker(1000).up(), true);
});

test("getData: stav z cronu – čerstvý se vrátí hned, starý jen s budgetMs 0, bez stavu null; události po konci pryč, stáří zdrojů spočtené", async (t) => {
  const { getData, setArchiveLoader } = await import("../src/data.js");
  const c = clock(t, Date.now() + 60e3); // jiný test už stav do paměťové cache (30 s) uložil
  const live = (at, data) => setArchiveLoader(async () => (data === undefined ? { at, data: null } : { at, data }));
  t.after(() => setArchiveLoader(null));
  const snap = (fetchedAt) => ({
    events: [
      { id: "stara", kind: "probiha", start: "2020-01-01T08:00", end: "2020-01-01T10:00", addresses: [] },
      { id: "budouci", kind: "probiha", start: new Date(c.now - 864e5).toISOString().slice(0, 16), end: "2099-01-01T10:00", addresses: [] },
    ],
    havarie: [],
    planovane: [],
    sources: { events: { ok: true, fetchedAt }, havarie: { ok: true } },
  });
  const ago = (ms) => new Date(c.now - ms).toISOString();
  // čerstvý stav (60 s): vrátí se, i když je budgetMs 0
  live(ago(60e3), snap(ago(90e3)));
  const fresh = await getData({ budgetMs: 0 });
  assert.deepEqual(fresh.events.map((e) => e.id), ["budouci"], "skončené události se odfiltrují");
  assert.deepEqual(fresh.timing, { totalMs: 0, fromSnapshot: true });
  assert.equal(fresh.sources.events.ageS, 90);
  assert.equal(fresh.sources.havarie.ageS, undefined, "bez fetchedAt se stáří nepočítá");
  // starý stav (1 h) s budgetMs 0: vrátí se hned bez živého stahování
  c.now += 31e3; // cache stavu v paměti platí 30 s
  live(ago(3600e3), snap(ago(3700e3)));
  const old = await getData({ budgetMs: 0 });
  assert.equal(old.sources.events.ageS, 3700);
  assert.equal(old.timing.fromSnapshot, true);
  // žádný uložený stav: s budgetMs 0 null (nestahuje se živě)
  c.now += 31e3;
  live(ago(1000));
  assert.equal(await getData({ budgetMs: 0 }), null);
  // loader selže: také null
  c.now += 31e3;
  setArchiveLoader(async () => Promise.reject(new Error("D1 nejde")));
  assert.equal(await getData({ budgetMs: 0 }), null);
});

test("cached: hranice swrMs – těsně pod ní hned stará hodnota, přesně na ní čekání na novou; čerstvá hodnota není stale", async (t) => {
  const { cached, drainBackground } = await import("../src/cache.js");
  const c = clock(t);
  const t0 = c.now;
  let n = 0;
  const loader = async () => ({ n: ++n });
  const first = await cached("c6:a", 1000, 1e9, loader, { swrMs: 5000 });
  assert.deepEqual([first.stale, first.refreshing], [false, undefined]);
  const hit = await cached("c6:a", 1000, 1e9, loader, { swrMs: 5000 });
  assert.deepEqual([hit.value.n, hit.stale, hit.refreshing, hit.fetchedAt], [1, false, undefined, t0], "čerstvá hodnota");
  c.now = t0 + 4999;
  assert.equal((await cached("c6:a", 1000, 1e9, loader, { swrMs: 5000 })).refreshing, true);
  await Promise.all(drainBackground());
  assert.equal(n, 2);
  // obnova na pozadí nastavila nové fetchedAt = t0 + 4999; přesně swrMs od něj se čeká na novou hodnotu
  c.now = t0 + 4999 + 5000;
  const r = await cached("c6:a", 1000, 1e9, loader, { swrMs: 5000 });
  assert.deepEqual([r.value.n, r.refreshing], [3, undefined]);
});

test("adresa z RÚIAN = adresa mapy Veolie: mezery v číslech a obci, č. p. bez mezer, jednosložková adresa se nepáruje", async () => {
  const { sameVeoliaHouse } = await import("../src/notify.js");
  const at = (adresa) => ({ adresa, lat: 50.2, lon: 15.8 });
  const h = (nazev) => ({ nazev, plna: nazev, lat: 50.2, lon: 15.8 });
  assert.equal(sameVeoliaHouse(at("Dykova 10, Praha"), h("Dykova10, 10100 Praha")), true, "číslo bez mezery za ulicí");
  assert.equal(sameVeoliaHouse(at("Dykova 10, Praha"), h("Dykova  10, 10100 Praha")), true, "dvě mezery");
  assert.equal(sameVeoliaHouse(at("Dykova 10, Praha"), h("Dykova 959/10, Vinohrady, 10100 Praha  3")), true, "dvě mezery před číslem obvodu");
  assert.equal(sameVeoliaHouse(at("Dykova 10, Praha"), h("Dykova 959/10, Vinohrady, 10100 Praha 3")), true);
  assert.equal(sameVeoliaHouse(at("Dykova 10, Brno"), h("Dykova 959/10, Vinohrady, 10100 Praha 3")), false, "jiná obec");
  // zápis adresy z mapy Veolie: velká písmena, mezery navíc, chybějící mezera za čárkou
  const hk = h("Sedláčkova 1357/12, Pražské Předměstí, 50002 Hradec Králové");
  assert.equal(sameVeoliaHouse(at("SEDLÁČKOVA 12, HRADEC KRÁLOVÉ"), hk), true, "velká písmena");
  assert.equal(sameVeoliaHouse(at(" Sedláčkova 12, Hradec Králové "), hk), true, "mezery na okrajích");
  assert.equal(sameVeoliaHouse(at("Sedláčkova  12, Hradec  Králové"), hk), true, "dvojité mezery");
  assert.equal(sameVeoliaHouse(at("Sedláčkova 12,Hradec Králové"), hk), true, "bez mezery za čárkou");
  assert.equal(sameVeoliaHouse(at("Sedláčkova 12, Hradec Králové"), h("Sedláčkova 1357/12, Pražské Předměstí, 50002Hradec Králové")), true, "PSČ bez mezery před obcí");
  assert.equal(sameVeoliaHouse(at("Sedláčkova 12, Hradec Králové"), h("Sedláčkova 1357/12, Pražské Předměstí, 500 02 Hradec Králové")), true, "PSČ s mezerou");
  assert.equal(sameVeoliaHouse(at("Sedláčkova 12a, Hradec Králové"), h("Sedláčkova 1357/12a, Pražské Předměstí, 50002 Hradec Králové")), true, "č. o. s písmenem");
  assert.equal(sameVeoliaHouse(at("Sedláčkova 12, Hradec Králové"), h("Sedláčkova 1357/12a, Pražské Předměstí, 50002 Hradec Králové")), false, "12 ≠ 12a");
  assert.equal(sameVeoliaHouse(at("Milostín, 28"), h("č.p.28, 27004 Milostín")), true, "č.p. bez mezery");
  assert.equal(sameVeoliaHouse(at("Milostín, 28"), h("č. p. 28, 27004 Milostín")), true, "č. p. s mezerami");
  assert.equal(sameVeoliaHouse(at("Milostín, 29"), h("č.p.28, 27004 Milostín")), false);
  assert.equal(sameVeoliaHouse(at("Sedláčkova 12, Sedláčkova"), h("Sedláčkova 12")), false, "RÚIAN adresa bez čárky (bez obce) se nepáruje");
  assert.equal(sameVeoliaHouse(null, h("Dykova 10, Praha")), false);
  assert.equal(sameVeoliaHouse({ adresa: "Dykova 10, Praha", lat: "50.2", lon: 15.8 }, h("Dykova 10, 10100 Praha")), false, "bez číselné polohy");
  assert.equal(sameVeoliaHouse({ lat: 50.2, lon: 15.8 }, h("Dykova 10, 10100 Praha")), false, "bez adresy");
  // hranice vzdálenosti 150 m: 0.00134° zeměpisné šířky ≈ 149 m, 0.00136° ≈ 151 m
  const near = (d) => sameVeoliaHouse({ adresa: "Dykova 10, Praha", lat: 50.2 + d, lon: 15.8 }, h("Dykova 959/10, Vinohrady, 10100 Praha 3"));
  assert.equal(near(0.00134), true);
  assert.equal(near(0.00136), false);
});

test("getData: stav do 15 minut je čerstvý (nic se nestahuje), od 15 minut se na pozadí stáhne živě; bez stavu se čeká na živá data", async (t) => {
  const { getData, setArchiveLoader } = await import("../src/data.js");
  const { drainBackground } = await import("../src/cache.js");
  const c = clock(t, Date.now() + 10 * 60e3);
  const realFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = async () => (fetches++, new Response("{}", { status: 503 }));
  t.after(() => {
    globalThis.fetch = realFetch;
    setArchiveLoader(null);
  });
  const MAX = 15 * 60 * 1000;
  const mkSnap = (ageMs) => ({ at: new Date(c.now - ageMs).toISOString(), data: { events: [], havarie: [], planovane: [], extra: { outages: [] }, sources: { events: { ok: true } } } });
  const settle = async () => {
    await Promise.all(drainBackground());
    await new Promise((r) => setTimeout(r, 30));
    await Promise.all(drainBackground());
  };
  c.now += 31e3;
  setArchiveLoader(async () => mkSnap(MAX - 1));
  const fresh = await getData({ budgetMs: 1 });
  await settle();
  assert.equal(fresh.timing.fromSnapshot, true);
  assert.equal(fetches, 0, "čerstvý stav: žádné živé stahování");
  c.now += 31e3;
  setArchiveLoader(async () => mkSnap(MAX));
  const old = await getData({ budgetMs: 1 });
  await settle();
  // živé stahování se spustilo: buď sáhlo na síť, nebo (zdroje už v paměti jiných testů) vrátilo hned živá data
  assert.ok(fetches > 0 || old.timing.fromSnapshot !== true, "starý stav: živé stahování se spustilo");
  // bez uloženého stavu a s budgetMs > 0 se čeká na živá data (ne null)
  await settle();
  c.now += 10 * 60e3;
  setArchiveLoader(async () => ({ at: new Date(c.now).toISOString(), data: null }));
  const built = await getData();
  assert.ok(built && built.sources && built.timing && built.timing.fromSnapshot === undefined, "sestavená živá data");
});

test("/api/cez: souřadnice mimo ČR, výpadky obce bez chyby, po výpadku ČEZ poslední data s příznakem nedostupne", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.caches ||= { default: { match: async () => undefined, put: async () => {} } };
  t.after(() => (globalThis.fetch = realFetch));
  const c = clock(t, Date.now() + 20 * 60e3); // jistič z jiného testu (5 min) i paměť obcí jsou za námi
  let cezUp = true;
  let cez = 0;
  const item = { opened_at: "2026-12-30T08:00:00", fix_expected_at: "2099-01-01T00:00:00", addresses: { towns: [{ name: "Testov", town_districts: [{ town_parts: [{ name: "Testov", streets: [{ name: "Hlavní", house_nums: "1, 2" }] }] }] }] } };
  globalThis.fetch = async (u) => {
    const url = String(u);
    if (url.includes("RUIAN")) return new Response(JSON.stringify({ features: [{ attributes: { kod: 555134, nazev: "Testov", okres: 3201 } }] }));
    if (url.includes("bezstavy")) {
      cez++;
      if (!cezUp) throw new Error("The operation was aborted");
      return new Response(JSON.stringify({ outages: [item], outages_in_town: [] }));
    }
    return new Response("{}", { status: 503 });
  };
  const worker = (await import("../src/index.js")).default;
  const env = { ASSETS: { fetch: async () => new Response("") } };
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const get = (q) => worker.fetch(new Request(`https://vypadlo.cz/api/cez?${q}`), env, ctx);
  // mimo ČR / bez souřadnic: prázdný seznam bez dotazu ven, dlouhá cache
  for (const q of ["lat=40&lon=14", "lat=50&lon=30", "lat=50.3011", "lat=abc&lon=def", "lat=48.5&lon=14", "lat=50&lon=12"]) {
    const r = await get(q);
    assert.deepEqual(await r.json(), { outages: [] }, q);
    assert.equal(r.headers.get("Cache-Control"), "public, max-age=3600", q);
  }
  assert.equal(cez, 0);
  // ČEZ odpovídá: výpadky obce bez interních polí, bez příznaku nedostupne
  const ok = await get("lat=50.3011&lon=13.4011");
  const j = await ok.json();
  assert.equal(j.nedostupne, undefined);
  assert.equal(j.obec.kod, 555134);
  assert.equal(j.outages.length, 1);
  for (const k of ["geoQuery", "geoNear", "qt"]) assert.ok(!(k in j.outages[0]), k);
  assert.equal(ok.headers.get("Cache-Control"), "public, max-age=600");
  assert.equal(cez, 1);
  // do 5 minut se ČEZ znovu neptá
  c.now += 4 * 60e3;
  await get("lat=50.3011&lon=13.4011");
  assert.equal(cez, 1);
  // po 5 minutách ČEZ nejde: poslední data a příznak, kratší cache
  c.now += 2 * 60e3;
  cezUp = false;
  const bad = await get("lat=50.3011&lon=13.4011");
  const jb = await bad.json();
  assert.equal(cez, 2);
  assert.equal(jb.nedostupne, true);
  assert.equal(jb.outages.length, 1, "poslední známá data zůstanou");
  assert.equal(bad.headers.get("Cache-Control"), "public, max-age=60");
});
