import { test } from "node:test";
import assert from "node:assert/strict";
import { recordOutages } from "../src/outages.js";
import { memoryD1 } from "./d1.js";

const base = { provider: "veolia-vz", utility: "voda", kind: "planovana", status: "planovana", place: "Lípa, Zlín", obec: "Zlín", streets: [], addressesCount: 3, start: "2099-12-01T07:00", endEst: "2099-12-01T18:00" };

test("nové číslo hlášenky u stejné odstávky nezaloží nový výpadek", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const opts = { providers: ["veolia-vz"] };
  const r1 = await recordOutages(db, [{ ...base, uid: "veolia:h1" }], { ...opts, now: new Date("2026-11-30T00:00:00Z") });
  assert.equal(r1.nove.length, 1);
  const r2 = await recordOutages(db, [{ ...base, uid: "veolia:h2" }], { ...opts, now: new Date("2026-11-30T00:20:00Z") });
  assert.equal(r2.nove.length, 0);
  assert.equal(r2.ukoncene.length, 0);
  const rows = (await db.prepare("SELECT id, uid, status FROM vypadky").all()).results;
  assert.deepEqual(rows.map((r) => [r.uid, r.status]), [["veolia:h2", "planovana"]]);
  // jiná odstávka (jiný začátek) se pořád založí a zmizelá se zruší
  const r3 = await recordOutages(db, [{ ...base, uid: "veolia:h3", start: "2099-12-02T07:00" }], { ...opts, now: new Date("2026-11-30T00:40:00Z") });
  assert.equal(r3.nove.length, 1);
  assert.equal(r3.ukoncene.length, 1);
});

test("stránky obcí a služeb se vykreslí z evidence výpadků", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const { loadTowns, townRows, utilityRows, townPage, utilityPage, townsPage } = await import("../src/towns.js");
  const now = new Date("2026-11-30T10:00:00Z");
  await recordOutages(
    db,
    [
      { ...base, uid: "pre:1", provider: "pre", utility: "elektrina", obec: "Praha", place: "Chorvatská · Praha 10 - Vinohrady", start: "2099-12-01T08:00", endEst: "2099-12-01T16:00" },
      { ...base, uid: "bvk:1", provider: "bvk", obec: "Brno", place: "Pohankova · Brno", kind: "porucha", status: "probiha", start: "2026-11-30T08:00" },
    ],
    { providers: ["pre", "bvk"], now },
  );
  const towns = await loadTowns(db);
  assert.deepEqual(towns.map((x) => [x.slug, x.active]), [["brno", 1], ["praha", 1]]);
  const brno = towns[0];
  for (const lang of ["cs", "en"]) {
    const res = townPage({ origin: "https://vypadlo.cz", lang, town: brno, rows: await townRows(db, "Brno"), towns });
    const html = await res.text();
    assert.match(html, lang === "cs" ? /Brno: právě teď 1 výpadek/ : /Brno: 1 outage right now/);
    assert.match(html, /Pohankova/);
    const up = await utilityPage({ origin: "https://vypadlo.cz", lang, utility: "elektrina", rows: await utilityRows(db, "elektrina", now) }).text();
    assert.match(up, /Chorvatská/);
    assert.match(await townsPage({ origin: "https://vypadlo.cz", lang, towns }).text(), /href="\/(en\/town|obec)\/praha"/);
  }
});
