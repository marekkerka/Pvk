import test from "node:test";
import assert from "node:assert/strict";
import { cached, drainBackground } from "../src/cache.js";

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
