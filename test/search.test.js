import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeQuery } from "../src/wfs.js";

test("adresa ve tvaru PVK (č.p./č.o.)", () => {
  assert.equal(normalizeQuery("Dykova 1165/15"), "Dykova 15");
  assert.equal(normalizeQuery("  Bellušova   50, Praha 13 "), "Bellušova 50");
  assert.equal(normalizeQuery("Hábova 1518/26a"), "Hábova 26a");
  assert.equal(normalizeQuery("NÁBŘEŽÍ Edvarda"), "nábřeží Edvarda");
});

test("čísla domu z adresy RÚIAN", async () => {
  const { houseNumbers, shortLabel } = await import("../src/ruian.js");
  assert.deepEqual(houseNumbers("Dykova 959/2, Vinohrady, 10100 Praha 10"), { cp: "959", co: "2" });
  assert.deepEqual(houseNumbers("č.p. 41, 26231 Lešetice"), { cp: "41", co: null });
  assert.deepEqual(houseNumbers("Hábova 1518/26a, Stodůlky, 15500 Praha 5"), { cp: "1518", co: "26a" });
  assert.equal(shortLabel("Bellušova 1867/50, Stodůlky, 15500 Praha 5"), "Bellušova 50, Praha 5");
  assert.equal(shortLabel("č.p. 41, 26231 Lešetice"), "č. p. 41, Lešetice");
});
