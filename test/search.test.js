import { test } from "node:test";
import assert from "node:assert/strict";
import { caseVariants, normalizeQuery, wfsPrefix } from "../src/wfs.js";

test("varianty velikosti písmen pro názvy ulic", () => {
  assert.ok(caseVariants("nábřeží edvarda").includes("nábřeží Edvarda"));
  assert.ok(caseVariants("u santošky").includes("U Santošky"));
  assert.ok(caseVariants("náměstí míru 5").includes("náměstí Míru 5"));
  assert.ok(caseVariants("dykova 2").includes("Dykova 2"));
  assert.equal(caseVariants("dykova 2").length, 2); // čísla se nemění
  assert.ok(caseVariants("a b c d e").length <= 4);
});

test("adresa ve tvaru PVK (č.p./č.o.)", () => {
  assert.equal(normalizeQuery("Dykova 1165/15"), "Dykova 15");
  assert.equal(normalizeQuery("  Bellušova   50, Praha 13 "), "Bellušova 50");
  assert.equal(normalizeQuery("Hábova 1518/26a"), "Hábova 26a");
  assert.equal(normalizeQuery("NÁBŘEŽÍ Edvarda"), "nábřeží Edvarda");
});

test("dlouhý dotaz se pro WFS zkrátí na dvě slova", () => {
  assert.deepEqual(wfsPrefix("nábřeží edvarda beneše 3"), { prefix: "nábřeží edvarda", truncated: true });
  assert.deepEqual(wfsPrefix("náměstí míru 5"), { prefix: "náměstí míru 5", truncated: false });
});

test("čísla domu z adresy RÚIAN", async () => {
  const { houseNumbers, shortLabel } = await import("../src/ruian.js");
  assert.deepEqual(houseNumbers("Dykova 959/2, Vinohrady, 10100 Praha 10"), { cp: "959", co: "2" });
  assert.deepEqual(houseNumbers("č.p. 41, 26231 Lešetice"), { cp: "41", co: null });
  assert.deepEqual(houseNumbers("Hábova 1518/26a, Stodůlky, 15500 Praha 5"), { cp: "1518", co: "26a" });
  assert.equal(shortLabel("Bellušova 1867/50, Stodůlky, 15500 Praha 5"), "Bellušova 50, Praha 5");
  assert.equal(shortLabel("č.p. 41, 26231 Lešetice"), "č. p. 41, Lešetice");
});
