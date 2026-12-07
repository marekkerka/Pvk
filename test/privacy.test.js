import { test } from "node:test";
import assert from "node:assert/strict";
import { scrubPii, pruneDebugData } from "../src/privacy.js";
import { storedSample } from "../src/probes.js";
import { memoryD1 } from "./d1.js";

test("scrubPii: e-maily, telefony a kontaktní osoby pryč, adresy a termíny zůstanou", () => {
  const t = "Vyřizuje: Jan Novák\nInfo na tel. 602 123 456 nebo +420602123456, jan.novak@example.cz\nČeská 12, č. p. 345, 1.12.2026 7:30–15:00, PSČ 370 01";
  const s = scrubPii(t);
  assert.doesNotMatch(s, /Novák|602|example/);
  assert.match(s, /Česká 12, č\. p\. 345, 1\.12\.2026 7:30–15:00, PSČ 370 01/);
  assert.match(s, /Vyřizuje: \[skryto\]/);
  assert.equal(scrubPii(null), null);
});

test("storedSample: odkazy tel: a mailto: bez čísla a adresy", () => {
  const s = storedSample('<a href="tel:+420602123456">volejte</a> <a href="mailto:a@b.cz">psát</a><script>x</script>');
  assert.doesNotMatch(s, /602123456|a@b\.cz|script/);
});

test("pruneDebugData: staré poznámky a vzorky pryč, data zůstanou", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("bez node:sqlite");
  const now = new Date("2026-12-20T03:00:00Z");
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('a','b','u','t','2026-12-01','el','[1]','stará','2026-12-01T00:00:00Z')").run();
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('b','b','u','t','2026-12-15','el',NULL,'nová','2026-12-15T00:00:00Z')").run();
  const put = (k, v) => db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").bind(k, JSON.stringify(v)).run();
  await put("probe:x", { hash: "h", sample: "<p>old</p>", since: "2026-12-01T00:00:00Z", at: "2026-12-19T00:00:00Z" });
  await put("probe:x:prvni", { sample: "<p>old</p>", at: "2026-12-01T00:00:00Z" });
  await put("probe:y", { hash: "h", sample: "<p>new</p>", since: "2026-12-18T00:00:00Z" });
  await put("probe:x:v:2026-12-01T00:00:00.000Z", { sample: "<p>old</p>", at: "2026-12-01T00:00:00Z" });
  await put("probe:x:v:2026-12-19T00:00:00.000Z", { sample: "<p>new</p>", at: "2026-12-19T00:00:00Z" });
  const r = await pruneDebugData(db, now);
  assert.deepEqual(r, { notes: 1, samples: 3 });
  assert.deepEqual((await db.prepare("SELECT k FROM meta WHERE k LIKE 'probe:x:v:%'").all()).results.map((x) => x.k), ["probe:x:v:2026-12-19T00:00:00.000Z"], "historie vzorků také jen 14 dní");
  const rows = (await db.prepare("SELECT hash, data, note FROM desky ORDER BY hash").all()).results;
  assert.deepEqual(rows.map((x) => [x.hash, x.data, x.note]), [["a", "[1]", null], ["b", null, "nová"]]);
  const x = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:x'").first()).v);
  assert.equal(x.sample, null);
  assert.equal(x.hash, "h");
  assert.equal(await db.prepare("SELECT 1 FROM meta WHERE k = 'probe:x:prvni'").first(), null);
  assert.ok(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:y'").first()).v).sample);
});
