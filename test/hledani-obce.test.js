// Našeptávač: obce a části obcí („Vimperk“ bez ulice dřív nenašel nic) – výběr, pořadí, výchozí API beze změny.
import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestAll, suggestAddresses, resolvePlace, isPlaceKey } from "../src/ruian.js";

const VIMPERK = {
  suggestions: [
    { text: "Vimperk (Jihočeský kraj)", magicKey: "14_1919", type: "ObecSRozsirenouPusobnosti" },
    { text: "Vimperk (Jihočeský kraj)", magicKey: "13_2688", type: "ObecSPoverenymObecnimUradem" },
    { text: "Vimperk (Prachatice)", magicKey: "12_15649", type: "Obec" },
    { text: "Vimperk II (Prachatice)", magicKey: "11_5438", type: "CastObce" },
    { text: "Vimperk III (Prachatice)", magicKey: "11_5439", type: "CastObce" },
    { text: "Vimperk I (Prachatice)", magicKey: "11_5440", type: "CastObce" },
    { text: "Vimperk II (Prachatice)", magicKey: "11_9999", type: "CastObce" },
    { text: "Vimperk (Prachatice)", magicKey: "7_26478", type: "KatastralniUzemi" },
    { text: "Lipka u Vimperka (Prachatice)", magicKey: "7_14962", type: "KatastralniUzemi" },
    { text: "Pivovarská 2, Vimperk II, 38501 Vimperk", magicKey: "1_943792", type: "AdresniMisto" },
  ],
};
const stub = (body) => {
  const calls = [];
  const f = async (url) => (calls.push(url), body);
  f.calls = calls;
  return f;
};

test("suggestAll s places: obec a části obcí (bez duplicit, nejvýš 4) před adresami; ORP, katastr ne", async () => {
  const f = stub(VIMPERK);
  const r = await suggestAll("Vimperk", 10, f, { places: true });
  assert.deepEqual(r, [
    { nazev: "Vimperk (Prachatice)", key: "12_15649", typ: "obec" },
    { nazev: "Vimperk II (Prachatice)", key: "11_5438", typ: "cast" },
    { nazev: "Vimperk III (Prachatice)", key: "11_5439", typ: "cast" },
    { nazev: "Vimperk I (Prachatice)", key: "11_5440", typ: "cast" },
    { nazev: "Pivovarská 2, Vimperk II, 38501 Vimperk", key: "1_943792" },
  ]);
  const u = new URL(f.calls[0]);
  assert.equal(u.searchParams.get("text"), "Vimperk");
  assert.equal(u.searchParams.get("maxSuggestions"), "10");
  assert.equal((await suggestAll("Vimperk", 2, stub(VIMPERK), { places: true })).length, 2, "limit platí na celek");
});

test("suggestAll: s číslem v dotazu jen adresy; bez places jen adresy; suggestAddresses beze změny", async () => {
  assert.deepEqual((await suggestAll("Vimperk 2", 10, stub(VIMPERK), { places: true })).map((x) => x.key), ["1_943792"]);
  assert.deepEqual((await suggestAll("Vimperk", 10, stub(VIMPERK))).map((x) => x.key), ["1_943792"]);
  assert.deepEqual(await suggestAddresses("Vimperk", 10, stub(VIMPERK)), [{ nazev: "Pivovarská 2, Vimperk II, 38501 Vimperk", key: "1_943792" }]);
  assert.deepEqual(await suggestAll("xx", 10, stub({}), { places: true }), []);
});

test("isPlaceKey a resolvePlace: střed obce / části z RÚIAN, jiné klíče a prázdná odpověď = null", async () => {
  assert.equal(isPlaceKey("12_15649"), true);
  assert.equal(isPlaceKey("11_5438"), true);
  for (const k of ["1_943792", "14_1919", "7_26478", "12_", "12_1x", "", null]) assert.equal(isPlaceKey(k), false, String(k));
  const f = stub({ candidates: [{ address: "Vimperk", location: { x: 13.7627, y: 49.0457 } }] });
  assert.deepEqual(await resolvePlace("12_15649", "Vimperk (Prachatice)", f), { nazev: "Vimperk", typ: "obec", lat: 49.0457, lon: 13.7627 });
  const u = new URL(f.calls[0]);
  assert.equal(u.pathname.endsWith("/findAddressCandidates"), true);
  assert.equal(u.searchParams.get("magicKey"), "12_15649");
  assert.equal(u.searchParams.get("outSR"), "4326");
  assert.deepEqual(await resolvePlace("11_5438", "Vimperk II (Prachatice)", stub({ candidates: [{ location: { x: 13.77, y: 49.06 } }] })), { nazev: "Vimperk II", typ: "cast", lat: 49.06, lon: 13.77 });
  assert.equal(await resolvePlace("1_943792", "x", stub({ candidates: [{ location: { x: 1, y: 2 } }] })), null);
  assert.equal(await resolvePlace("12_1", "x", stub({ candidates: [] })), null);
  assert.equal(await resolvePlace("12_1", "x", stub({ candidates: [{ address: "X", location: {} }] })), null);
});
