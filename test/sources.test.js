import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVecr, parseHouse, isDue, loadSources, SOURCES } from "../src/sources.js";
import { collectOutages } from "../src/outages.js";

const VECR = {
  type: "FeatureCollection",
  features: [
    { fid: "vecr_1", geometry: { type: "Point", coordinates: [14.4936, 50.048] }, properties: { SPOLECNOST: "Pražská teplárenská a.s.", TYP: "Prob", FORMAT: "C", TYP_UDALOSTI: "Porucha", LOKALITA: "Záběhlice", MESTO: "Praha", OMEZENI: "Teplo a teplá voda", POPIS: "Netěsnost", ZAHAJENI: "2026-04-08T10:00:00", UKONCENI: "2027-08-31T23:30:00" } },
    { fid: "vecr_1", geometry: { type: "Point", coordinates: [14.4936, 50.0479] }, properties: { SPOLECNOST: "Pražská teplárenská a.s.", TYP: "Prob", FORMAT: "S", TYP_UDALOSTI: "Porucha", LOKALITA: "Záběhlice", MESTO: "Praha", OMEZENI: "Teplo a teplá voda", OM_CISLO: "123", ULICE: "Choceradská", OM_ADRESY: "Choceradská, 3216/42, Záběhlice", ZAHAJENI: "2026-04-08T10:00:00", UKONCENI: "2027-08-31T23:30:00" } },
    { fid: "vecr_2", geometry: { type: "Point", coordinates: [17.2437, 49.5778] }, properties: { SPOLECNOST: "OLTERM & TD Olomouc, a.s.", TYP: "Prip", FORMAT: "S", TYP_UDALOSTI: "Plánovaná odstávka", MESTO: "Olomouc", OMEZENI: "Teplá voda", OM_CISLO: "9", ULICE: "Janského", OM_ADRESY: "Janského 469/8", ZAHAJENI: "2026-12-02T08:00:00", UKONCENI: "2026-12-02T14:00:00" } },
  ],
};

test("adresa domu z Veolie Energie", () => {
  assert.deepEqual(parseHouse("Choceradská, 3216/42, Záběhlice"), { s: "Choceradská", cp: "3216", co: "42" });
  assert.deepEqual(parseHouse("Janského 469/8"), { s: "Janského", cp: "469", co: "8" });
  assert.deepEqual(parseHouse("Nádražní 12"), { s: "Nádražní", cp: "12", co: null });
});

test("teplo: Veolia Energie -> Outage", () => {
  const [a, b] = parseVecr(VECR);
  assert.equal(a.provider, "ptas");
  assert.equal(a.utility, "teplo");
  assert.equal(a.kind, "porucha");
  assert.equal(a.status, "probiha");
  assert.equal(a.obec, "Praha");
  assert.equal(a.castObce, "Záběhlice");
  assert.equal(a.addresses.length, 1);
  assert.equal(a.addresses[0].cp, "3216");
  assert.equal(a.lat, 50.048); // středový bod události
  assert.equal(a.start, "2026-04-08T10:00");
  assert.equal(a.subUtility, "teplo");
  assert.match(a.uid, /^vecr:/);
  assert.equal(b.provider, "vecr");
  assert.equal(b.kind, "planovana");
  assert.equal(b.status, "planovana");
  assert.equal(b.subUtility, "tepla-voda");
  // stabilní klíč nezávislý na fid
  const again = parseVecr({ features: VECR.features.map((f) => ({ ...f, fid: f.fid + "x" })) });
  assert.equal(again[0].uid, a.uid);
});

test("rozvrh dalších zdrojů", () => {
  const src = { every: 10, offset: 2 };
  const now = Date.parse("2026-11-30T10:05:00Z");
  const meta = { fetchedAt: "2026-11-30T10:00:00Z" };
  assert.equal(isDue(src, 2, meta, now), true);
  assert.equal(isDue(src, 4, meta, now), false);
  assert.equal(isDue(src, 4, null, now), true); // nikdy nestaženo
  assert.equal(isDue(src, 4, { fetchedAt: "2026-11-30T09:30:00Z" }, now), true); // dlouho nestaženo
});

test("převzetí zdroje z minulého stavu a zapojení do jednotného modelu", async () => {
  const prevList = parseVecr(VECR).map((o) => ({ ...o, src: "vecr" }));
  const prev = { outages: prevList, meta: { vecr: { ok: true, fetchedAt: new Date().toISOString() } } };
  const r = await loadSources({ minute: 4, prev });
  assert.equal(r.meta.vecr.reused, true);
  assert.equal(r.outages.length, 2);
  const c = collectOutages({ sources: {}, extra: r });
  assert.equal(c.outages.length, 2);
  assert.ok(c.providers.includes("ptas") && c.providers.includes("vecr"));
  // zdroj s chybou -> jeho výpadky se neukončí (provider se nepředá)
  const bad = collectOutages({ sources: {}, extra: { outages: prevList, meta: { vecr: { ok: false } } } });
  assert.equal(bad.providers.length, 0);
  assert.ok(SOURCES.every((s) => s.providers?.length));
});
