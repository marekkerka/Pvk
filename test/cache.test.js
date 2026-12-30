import test from "node:test";
import assert from "node:assert/strict";
import { cached, drainBackground, runInBackground } from "../src/cache.js";

const MIN = 60 * 1000;

test("cache: souběžné požadavky sdílejí jedno načtení, chyba zdroje se předá a další pokus načte znovu", async () => {
  let n = 0;
  const load = async () => { n++; await new Promise((r) => setTimeout(r, 5)); return "A"; };
  const [a, b] = await Promise.all([cached("t1", MIN, MIN, load), cached("t1", MIN, MIN, load)]);
  assert.deepEqual([a.value, b.value, n], ["A", "A", 1]);

  let m = 0;
  const bad = async () => { m++; await null; throw new Error("zdroj nejde"); };
  const res = await Promise.allSettled([cached("t2", MIN, MIN, bad), cached("t2", MIN, MIN, bad)]);
  assert.deepEqual(res.map((r) => r.reason?.message), ["zdroj nejde", "zdroj nejde"]);
  assert.equal(m, 1);
  assert.equal((await cached("t2", MIN, MIN, async () => "B")).value, "B");
});

test("cache: synchronní chyba loaderu klíč nezablokuje", async () => {
  await assert.rejects(cached("t3", MIN, MIN, () => { throw new Error("hned"); }), /hned/);
  assert.equal((await cached("t3", MIN, MIN, async () => "C")).value, "C");
});

test("cache: opuštěné načtení skončeného požadavku se nahradí vlastním (500 na /praha/praha-11/ 25. 12.)", async () => {
  // workerd: čekání na promise skončeného požadavku vyhodí chybu a `finally` v načtení nikdy neproběhne
  const abandoned = { then: (_, reject) => reject(new Error("This promise was created by a request that has since ended")) };
  cached("t4", MIN, MIN, () => new Promise(() => {})).catch(() => {});
  let n = 0;
  const load = async () => { n++; return "D"; };
  // načtení, které se nevyřídí: poznáme ho přes objekt inflight, jehož promise nahradíme odmítnutou
  const get = Map.prototype.get;
  Map.prototype.get = function (k) {
    const e = get.call(this, k);
    if (k === "t4" && e?.inflight && !n) e.inflight.promise = abandoned;
    return e;
  };
  try {
    const [a, b] = await Promise.all([cached("t4", MIN, MIN, load), cached("t4", MIN, MIN, load)]);
    assert.deepEqual([a.value, b.value, n], ["D", "D", 1]);
  } finally {
    Map.prototype.get = get;
  }
});

test("cache: opuštěná obnova na pozadí se po třech minutách spustí znovu", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1e12 });
  const opts = { swrMs: 60 * MIN };
  await cached("t5", MIN, MIN, async () => 1, opts);
  t.mock.timers.tick(2 * MIN);
  assert.equal((await cached("t5", MIN, MIN, () => new Promise(() => {}), opts)).refreshing, true);
  let n = 0;
  const load = async () => ++n + 1;
  t.mock.timers.tick(MIN);
  await cached("t5", MIN, MIN, load, opts);
  assert.equal(n, 0); // obnova ještě může běžet
  t.mock.timers.tick(3 * MIN);
  await cached("t5", MIN, MIN, load, opts);
  assert.equal(n, 1);
  await drainBackground().at(-1);
  assert.equal((await cached("t5", MIN, MIN, load, opts)).value, 2);
});

// --- mutace A: hranice čerstvosti, stará hodnota při chybě, obnova na pozadí ---
const tick = (t) => (ms) => t.mock.timers.tick(ms);
const counter = () => { const c = { n: 0, load: async () => ++c.n }; return c; };

test("cache: hodnota je čerstvá přesně do ttl, od ttl se načte znovu", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 2e12 });
  const c = counter();
  const r1 = await cached("h1", 10 * MIN, 60 * MIN, c.load);
  assert.deepEqual([r1.value, r1.stale, r1.fetchedAt], [1, false, 2e12]);
  tick(t)(10 * MIN - 1);
  const r2 = await cached("h1", 10 * MIN, 60 * MIN, c.load);
  assert.deepEqual([r2.value, c.n, r2.fetchedAt], [1, 1, 2e12]); // ještě čerstvá, z paměti
  tick(t)(1); // věk přesně ttl
  const r3 = await cached("h1", 10 * MIN, 60 * MIN, c.load);
  assert.deepEqual([r3.value, c.n, r3.stale, r3.fetchedAt], [2, 2, false, 2e12 + 10 * MIN]);
});

test("cache: ttlOf zkracuje čerstvost podle hodnoty, ale nikdy ji neprodlouží nad ttl", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 2e12 });
  // krátká: hodnota 1 platí jen 1 min
  const a = counter();
  await cached("h2a", 10 * MIN, 60 * MIN, a.load, { ttlOf: () => MIN });
  tick(t)(MIN - 1);
  assert.equal((await cached("h2a", 10 * MIN, 60 * MIN, a.load, { ttlOf: () => MIN })).value, 1);
  tick(t)(1);
  assert.equal((await cached("h2a", 10 * MIN, 60 * MIN, a.load, { ttlOf: () => MIN })).value, 2);
  // dlouhá: ttlOf chce hodinu, ale ttl je 10 min
  const b = counter();
  await cached("h2b", 10 * MIN, 60 * MIN, b.load, { ttlOf: () => 60 * MIN });
  tick(t)(10 * MIN - 1);
  assert.equal((await cached("h2b", 10 * MIN, 60 * MIN, b.load, { ttlOf: () => 60 * MIN })).value, 1);
  tick(t)(1);
  assert.equal((await cached("h2b", 10 * MIN, 60 * MIN, b.load, { ttlOf: () => 60 * MIN })).value, 2);
  // ttlOf dostane právě uloženou hodnotu
  const seen = [];
  await cached("h2c", 10 * MIN, 60 * MIN, async () => ({ x: 7 }), { ttlOf: (v) => (seen.push(v), 10 * MIN) });
  await cached("h2c", 10 * MIN, 60 * MIN, async () => ({ x: 8 }), { ttlOf: (v) => (seen.push(v), 10 * MIN) });
  assert.deepEqual(seen, [{ x: 7 }]);
  // souběžný druhý požadavek při prvním načtení: hodnota ještě není, ttlOf se na undefined nesmí volat
  const slow = async () => { await new Promise((r) => setTimeout(r, 5)); return { x: 1 }; };
  const [p, q] = await Promise.all([1, 2].map(() => cached("h2d", MIN, MIN, slow, { ttlOf: (v) => v.x * MIN })));
  assert.deepEqual([p.value, q.value], [{ x: 1 }, { x: 1 }]);
});

test("cache: po chybě zdroje se stará hodnota vrací jen do staleMs (hranice) a s textem chyby", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 2e12 });
  const fail = async () => { throw new Error("zdroj spadl"); };
  await cached("h3", MIN, 30 * MIN, async () => "stará");
  tick(t)(MIN); // už není čerstvá
  const s = await cached("h3", MIN, 30 * MIN, fail);
  assert.deepEqual(s, { value: "stará", fetchedAt: 2e12, stale: true, error: "zdroj spadl" });
  tick(t)(30 * MIN - MIN - 1); // věk staleMs - 1
  assert.equal((await cached("h3", MIN, 30 * MIN, fail)).stale, true);
  tick(t)(1); // věk přesně staleMs -> už se nevrací
  await assert.rejects(cached("h3", MIN, 30 * MIN, fail), /zdroj spadl/);
  // chyba se zapamatuje jako text, i když zdroj vyhodí něco jiného než Error
  await cached("h3b", MIN, 30 * MIN, async () => 1);
  tick(t)(MIN);
  assert.equal((await cached("h3b", MIN, 30 * MIN, async () => { throw "holý text"; })).error, "holý text");
  // úspěšné načtení vrátí stale:false a nové fetchedAt
  const ok = await cached("h3", MIN, 30 * MIN, async () => "nová");
  assert.deepEqual([ok.value, ok.stale, ok.error, ok.fetchedAt], ["nová", false, undefined, 2e12 + 31 * MIN]);
});

test("cache: bez staré hodnoty chyba zdroje projde ven a nic se neuloží", async () => {
  let n = 0;
  const bad = async () => { n++; throw new Error("nic"); };
  await assert.rejects(cached("h4", MIN, 60 * MIN, bad), /nic/);
  await assert.rejects(cached("h4", MIN, 60 * MIN, bad), /nic/);
  assert.equal(n, 2); // chybu si cache nepamatuje, načítá se znovu
});

test("cache: swr vrátí starou hodnotu hned a obnoví ji na pozadí, nad swrMs se čeká na nové načtení", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 2e12 });
  drainBackground();
  const opts = { swrMs: 60 * MIN };
  const c = counter();
  await cached("h5", MIN, MIN, c.load, opts);
  tick(t)(MIN); // stará, ale v okně swr
  const r = await cached("h5", MIN, MIN, c.load, opts);
  assert.deepEqual([r.value, r.stale, r.refreshing, r.fetchedAt], [1, false, true, 2e12]);
  const bg = drainBackground();
  assert.equal(bg.length, 1);
  assert.deepEqual(drainBackground(), []); // vyprázdněno
  await Promise.all(bg);
  assert.equal(c.n, 2);
  // další volání už vidí obnovenou čerstvou hodnotu, nic nespouští
  const r2 = await cached("h5", MIN, MIN, c.load, opts);
  assert.deepEqual([r2.value, r2.refreshing, c.n, drainBackground().length], [2, undefined, 2, 0]);
  // hranice swrMs: věk swrMs - 1 ještě odpoví hned, věk swrMs čeká na nové načtení
  tick(t)(60 * MIN - 1);
  assert.equal((await cached("h5", MIN, MIN, c.load, opts)).refreshing, true);
  await Promise.all(drainBackground());
  assert.equal(c.n, 3);
  tick(t)(60 * MIN); // věk obnovené hodnoty = swrMs
  const r3 = await cached("h5", MIN, MIN, c.load, opts);
  assert.deepEqual([r3.value, r3.refreshing, c.n, drainBackground().length], [4, undefined, 4, 0]);
});

test("cache: běžící obnova na pozadí se nespouští podruhé, opuštěná až po víc než 3 minutách (hranice)", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 2e12 });
  drainBackground();
  const opts = { swrMs: 600 * MIN };
  await cached("h6", MIN, MIN, async () => 0, opts);
  tick(t)(2 * MIN);
  let n = 0;
  const hang = () => { n++; return new Promise(() => {}); };
  await cached("h6", MIN, MIN, hang, opts);
  assert.equal(n, 1);
  for (const ms of [0, 3 * MIN - 1, 1]) { // 0, 3 min - 1 ms, přesně 3 min od začátku obnovy
    tick(t)(ms);
    await cached("h6", MIN, MIN, hang, opts);
    assert.equal(n, 1, `po ${ms} ms se obnova nesmí spouštět znovu`);
  }
  tick(t)(1); // 3 min + 1 ms
  await cached("h6", MIN, MIN, hang, opts);
  assert.equal(n, 2);
});

test("cache: selhaná obnova na pozadí starou hodnotu nezahodí a neshodí volající", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 2e12 });
  drainBackground();
  const opts = { swrMs: 60 * MIN };
  await cached("h7", MIN, MIN, async () => "ok", opts);
  tick(t)(2 * MIN);
  const r = await cached("h7", MIN, MIN, async () => { throw new Error("pozadí"); }, opts);
  assert.equal(r.value, "ok");
  const bg = drainBackground();
  assert.equal(bg.length, 1);
  assert.deepEqual(await Promise.allSettled(bg), [{ status: "fulfilled", value: undefined }]); // chyba spolknuta
  // po nezdaru není inflight zablokovaný: další volání zkusí obnovu znovu
  const r2 = await cached("h7", MIN, MIN, async () => "nové", opts);
  assert.equal(r2.refreshing, true);
  await Promise.all(drainBackground());
  assert.equal((await cached("h7", MIN, MIN, async () => "x", opts)).value, "nové");
});

test("cache: runInBackground předá promise k drainBackground a spolkne její chybu", async () => {
  drainBackground();
  runInBackground(Promise.reject(new Error("tichá chyba")));
  runInBackground(Promise.resolve(5));
  const bg = drainBackground();
  assert.equal(bg.length, 2);
  assert.deepEqual(await Promise.allSettled(bg), [{ status: "fulfilled", value: undefined }, { status: "fulfilled", value: 5 }]);
  assert.deepEqual(drainBackground(), []);
});
