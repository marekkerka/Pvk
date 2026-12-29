import { test } from "node:test";
import assert from "node:assert/strict";

test("Moje poloha: adresa jen z RÚIAN (ADR 0047)", async () => {
  const { addressAt, ruianNearest } = await import("../src/ruian.js");
  const vzorek = { features: [
    { attributes: { adresa: "K Vodojemu 889, 73553 Dolní Lutyně" }, geometry: { x: 18.40985, y: 49.88905 } },
    { attributes: { adresa: "K Vodojemu 1130, 73553 Dolní Lutyně" }, geometry: { x: 18.4093, y: 49.88884 } },
  ] };
  const ruian = (la, lo) => ruianNearest(la, lo, async () => vzorek);
  const a = await addressAt(49.8888, 18.4093, { ruian });
  assert.equal(a.nazev, "K Vodojemu 1130, 73553 Dolní Lutyně");
  assert.equal(a.label, "K Vodojemu 1130, Dolní Lutyně");
  assert.equal(await addressAt(49.8888, 18.4093, { ruian: async () => { throw new Error("x"); } }), null, "RÚIAN nejde -> „Moje poloha“ podle polohy");
  assert.equal(await ruian(49.95, 18.4093), null, "nic do 80 m");
  await assert.rejects(ruianNearest(50, 14, async () => ({ error: { code: 500 } })), "chyba služby není „bez adresy“");
});
