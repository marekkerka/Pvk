import { test } from "node:test";
import assert from "node:assert/strict";

test("stránka havárie: vyřešené havárie v okolí zvlášť, ať nevypadají jako probíhající (10. 12.)", async () => {
  const { relatedSection } = await import("../src/pages.js");
  const now = new Date().toISOString();
  const row = { cast_obce: "Stodůlky", mestska_cast: "Praha 13" };
  const old = { id: 1, hkey: "a", adresa: "Bellušova 1800", first_seen: "2026-11-02T08:00:00Z", last_seen: "2026-11-02T12:00:00Z" };
  const cur = { id: 2, hkey: "b", adresa: "Mohylová 5", first_seen: now, last_seen: now };
  const onlyOld = relatedSection("cs", row, [old], { havarie: [] }, "praha-13");
  assert.match(onlyOld, /Jiná havárie tu právě neprobíhá/);
  assert.match(onlyOld, /Dřívější havárie \(vyřešené\)/);
  const both = relatedSection("cs", row, [old, cur], { havarie: [{ id: "b" }] }, "praha-13");
  assert.ok(both.indexOf("Mohylová") < both.indexOf("Dřívější havárie"));
  assert.doesNotMatch(both, /neprobíhá/);
  assert.equal(relatedSection("cs", row, [], { havarie: [] }, "x"), "");
});
