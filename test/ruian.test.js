import { test } from "node:test";
import assert from "node:assert/strict";

test("Moje poloha: při výpadku mapy Veolie adresa z RÚIAN (29. 12.)", async () => {
  const { addressAt, ruianNearest } = await import("../src/ruian.js");
  const vzorek = { features: [
    { attributes: { adresa: "K Vodojemu 889, 73553 Dolní Lutyně" }, geometry: { x: 18.40985, y: 49.88905 } },
    { attributes: { adresa: "K Vodojemu 1130, 73553 Dolní Lutyně" }, geometry: { x: 18.4093, y: 49.88884 } },
  ] };
  const ruian = (la, lo) => ruianNearest(la, lo, async () => vzorek);
  const spadla = async () => { throw new Error("The operation was aborted"); };
  assert.equal((await addressAt(49.8888, 18.4093, { veolia: spadla, ruian })).nazev, "K Vodojemu 1130, 73553 Dolní Lutyně");
  assert.equal((await addressAt(49.8888, 18.4093, { veolia: async () => ({ nazev: "Dykova 2, Praha" }), ruian })).nazev, "Dykova 2, Praha");
  assert.equal(await ruian(49.95, 18.4093), null, "nic do 80 m");
  await assert.rejects(ruianNearest(50, 14, async () => ({ error: { code: 500 } })), "chyba služby není „bez adresy“");
});
