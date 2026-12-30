import { test } from "node:test";
import assert from "node:assert/strict";
import { parseImpactAddress, matchAddresses, havarieWithoutEvent, endFromNote } from "../src/pvk-impacts.js";

test("PVK: dotčené adresy havárie bez události na mapě Veolie", () => {
  assert.deepEqual(parseImpactAddress("Praha, Dykova 1025/8"), { street: "Dykova", cp: "1025", co: "8" });
  assert.deepEqual(parseImpactAddress("P9, Březnická 179"), { street: "Březnická", cp: "179", co: null });
  const hav = [
    { id: "letnany-letovska-552", adresa: "Letovská 552", impactsUrl: "u1" },
    { id: "vinohrady-dykova-15", adresa: "Dykova 1165/15", impactsUrl: "u2" },
    { id: "x", adresa: "Jiná 1" }, // bez dopadu na dodávku
    { id: "y", adresa: "Lomená 10", impactsUrl: "u3", upresneni: "opraveno - probíhá napouštění" },
  ];
  const events = [{ zdroj: "PVK", addresses: [{ adresa: "Dykova 8, Praha" }] }];
  assert.deepEqual(havarieWithoutEvent(hav, events).map((h) => h.id), ["letnany-letovska-552"]);
  // adresa havárie se dvěma ulicemi („X 2137/7 / Y“) – událost na mapě má jen první (kontrola 1. 12.)
  const two = [{ id: "chodov", adresa: "Mírového hnutí 2137/7 / Leopoldova", impactsUrl: "u4" }];
  assert.deepEqual(havarieWithoutEvent(two, [{ zdroj: "PVK", addresses: [{ adresa: "Mírového hnutí 7, Praha" }] }]), []);
  assert.deepEqual(havarieWithoutEvent(two, [{ zdroj: "PVK", addresses: [{ adresa: "Leopoldova 3, Praha" }] }]), []);
  assert.equal(havarieWithoutEvent(two, events).length, 1);
  const f = (nazev, cp, co, lat, lon) => ({ properties: { nazev, cp, co }, geometry: { type: "Point", coordinates: [lon, lat] } });
  const parsed = [parseImpactAddress("Praha, Kladrubská 310"), parseImpactAddress("Praha, Dykova 1025/8")];
  const got = matchAddresses(parsed, [
    f("Kladrubská 310, Praha", 310, null, 50.1397, 14.511),
    f("Kladrubská 311, Praha", 311, null, 50.1398, 14.511), // není v seznamu
    f("Dykova 8, Praha", 1025, "8", 50.14, 14.512),
    f("Kladrubská 310, Praha", 310, null, 50.02, 14.3), // stejná ulice a č. p. jinde v Praze
  ]);
  assert.deepEqual(got.map((a) => a.adresa).sort(), ["Dykova 8, Praha", "Kladrubská 310, Praha"]);
  assert.ok(got.every((a) => a.lat > 50.1));
  assert.equal(endFromNote("předpoklad do 17:00", "2026-11-30T15:00"), "2026-11-30T17:00");
  assert.equal(endFromNote("předpoklad do 17:00", "2026-11-30T18:00"), null, "prošlý odhad");
  assert.equal(endFromNote("", "2026-11-30T15:00"), null);
});

test("PVK: havárie bez události na mapě se stahují souběžně, chyba jedné nezruší druhou (30. 12.)", async (t) => {
  const { pvkOnlyEvents } = await import("../src/pvk-impacts.js");
  const orig = globalThis.fetch;
  const log = console.log;
  t.after(() => ((globalThis.fetch = orig), (console.log = log)));
  console.log = () => {};
  const asked = [];
  let release;
  const both = new Promise((r) => (release = r));
  globalThis.fetch = async (u) => {
    asked.push(String(u));
    if (asked.length === 2) release();
    await Promise.race([both, new Promise((r) => setTimeout(r, 1000))]);
    if (String(u).includes("pad")) throw new Error("The operation was aborted");
    return new Response("<html></html>");
  };
  const h = (id) => ({ id: `soubezne-${id}`, adresa: `Ulice${id} 1`, impactsUrl: `https://example.org/${id}` });
  const t0 = Date.now();
  assert.deepEqual(await pvkOnlyEvents([h("pad"), h("ok"), h("treti")], []), []);
  assert.ok(Date.now() - t0 < 900, "druhý dotaz nečeká na první");
  assert.deepEqual(asked, ["https://example.org/pad", "https://example.org/ok"], "nejvýš PVK_ONLY_MAX");
});
