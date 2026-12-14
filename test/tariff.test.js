import { test } from "node:test";
import assert from "node:assert/strict";
import { tariffNow, czHoliday, pragueParts, findPre, CEZ_BANDS, tariffPage } from "../src/tariff-page.js";
import { PRE_HDO } from "../src/hdo-pre.js";

const week = (b) => Array.from({ length: 8 }, () => b);

test("svátky: pevné i Velikonoce", () => {
  assert.ok(czHoliday("2026-12-24"));
  assert.ok(czHoliday("2027-03-26")); // Velký pátek 2027
  assert.ok(czHoliday("2027-03-29")); // Velikonoční pondělí 2027
  assert.ok(!czHoliday("2027-03-30"));
});

test("pražský čas: den v týdnu a minuta (zima UTC+1)", () => {
  const p = pragueParts(Date.parse("2026-12-14T09:30:00Z"));
  assert.deepEqual(p, { ymd: "2026-12-14", dow: 0, min: 630 });
});

test("NT teď a do kdy, přes půlnoc spojené", () => {
  const w = week([[0, 360], [1320, 1440]]); // 22:00–6:00
  const mon = { ymd: "2026-12-14", dow: 0 };
  assert.deepEqual(tariffNow(w, { ...mon, min: 23 * 60 }), { nt: true, until: { day: 1, min: 360 } });
  assert.deepEqual(tariffNow(w, { ...mon, min: 12 * 60 }), { nt: false, until: { day: 0, min: 1320 } });
});

test("svátek bere zvláštní řádek PRE", () => {
  const w = [...Array.from({ length: 7 }, () => [[0, 60]]), [[0, 1440]]];
  assert.equal(tariffNow(w, { ymd: "2026-12-25", dow: 4, min: 600 }).nt, true);
  assert.equal(tariffNow(w, { ymd: "2026-12-18", dow: 4, min: 600 }).nt, false);
});

test("víkendová sazba ČEZ: NT od pátku 12:00", () => {
  const v = CEZ_BANDS.find((g) => g.variants[0].id === "VIKV1").variants[0];
  assert.deepEqual(tariffNow(v.week, { ymd: "2026-12-16", dow: 2, min: 600 }), { nt: false, until: { day: 2, min: 720 } });
  assert.deepEqual(tariffNow(v.week, { ymd: "2026-12-19", dow: 5, min: 600 }), { nt: true, until: { day: 1, min: 1320 } });
});

test("pásma ČEZ přes půlnoc a 20 h u přímotopu", () => {
  const ptv1 = CEZ_BANDS.flatMap((g) => g.variants).find((v) => v.id === "PTV1");
  assert.equal(ptv1.week[0].reduce((a, [f, t]) => a + t - f, 0), 20 * 60);
  assert.deepEqual(ptv1.week[0][0], [0, 540]);
});

test("program PRE: povel podle čísla i označení, 8 nebo 20 h denně", () => {
  assert.equal(findPre("517")[0].povel, "A4B3DP1");
  assert.equal(findPre(" a4b3dp1 ")[0].code, 517);
  assert.equal(findPre("AMM").length, 2);
  for (const c of PRE_HDO.codes) for (const d of c.week) assert.ok([8, 20].includes(d.reduce((a, [f, t]) => a + t - f, 0) / 60), `${c.code}`);
});

test("stránka: výsledek hledání a neznámý kód", async () => {
  const html = await tariffPage({ origin: "https://vypadlo.cz", q: "517", now: Date.parse("2026-12-14T09:30:00Z") }).text();
  assert.match(html, /Povel 517 \(A4B3DP1\)/);
  assert.match(html, /noindex/);
  const miss = await tariffPage({ origin: "https://vypadlo.cz", q: "<x>" }).text();
  assert.match(miss, /Kód nenalezen/);
  assert.doesNotMatch(miss, /<x>/);
  const en = await tariffPage({ origin: "https://vypadlo.cz", lang: "en" }).text();
  assert.match(en, /When the low tariff runs/);
});

test("API tarifu: kód PRE, varianta ČEZ, neznámý kód", async () => {
  const { tariffStatus, findTariff } = await import("../src/tariff-page.js");
  const at = Date.parse("2026-12-14T13:30:00Z"); // pondělí 14:30
  assert.deepEqual(tariffStatus("517", "cs", at), { found: true, dist: "pre", id: "517", label: "517 (A4B3DP1)", use: "Odblokování NT sazby C/D 55d_56d", nt: true, text: "nízký tarif do 17:40" });
  const c = tariffStatus("aku8v4", "en", at);
  assert.equal(c.dist, "cez");
  assert.equal(c.text, "high tariff until 22:00");
  assert.equal(findTariff("tcv1")[0].id, "TČV1");
  assert.deepEqual(tariffStatus("xyz"), { found: false });
});

test("HDO PRE: mimo platnost programu se stav teď neukazuje (review 14. 12.)", async () => {
  const { tariffStatus, tariffPage } = await import("../src/tariff-page.js");
  const before = Date.parse("2026-11-20T10:00:00Z");
  const r = tariffStatus("517", "cs", before);
  assert.equal(r.nt, null);
  assert.ok(r.outOfDate);
  assert.equal(tariffStatus("AKU8V4", "cs", before).nt !== null, true, "ČEZ pásma se netýká");
  const html = await tariffPage({ origin: "https://vypadlo.cz", q: "517", now: Date.parse("2028-01-05T10:00:00Z") }).text();
  assert.match(html, /program mimo platnost/);
});
