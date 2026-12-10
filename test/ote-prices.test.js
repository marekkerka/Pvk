import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

const P = [182, 171, 166, 160, 160, 185, 295, 275, 246, 232, 216, 207, 210, 218, 222, 245, 264, 260, 230, 217, 205, 192, 218, 197];
const chart = (prices) => ({ axis: {}, graph: {}, data: { dataLine: [{ title: "Množství (MWh)", point: prices.map((y, i) => ({ x: String(i + 1), y: 4000 })) }, { title: "60min cena (EUR/MWh)", point: prices.map((y, i) => ({ x: String(i + 1), y })) }] } });

test("ceny elektřiny OTE: parsování grafu, uložení, výběr dne a karta ve Statistikách", async (t) => {
  const { parseOteChart, cheapest, refreshOtePrices, loadOtePrices, pickDay } = await import("../src/ote-prices.js");
  assert.deepEqual(parseOteChart(chart(P)), P);
  assert.equal(parseOteChart({ data: { dataLine: [] } }), null);
  assert.deepEqual(cheapest(P).lo, 3); // 3–4 h (160 je i v 4–5 h, bere se první)
  assert.deepEqual(cheapest(P).hi, 6);

  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const now = new Date("2026-12-10T14:05:00Z");
  const urls = [];
  const fetcher = async (u) => (urls.push(u), u.includes("2026-12-11") ? chart(P) : chart(P.map((x) => x + 10)));
  assert.deepEqual(await refreshOtePrices({ DB: db }, now, fetcher), { days: ["2026-12-10", "2026-12-11"] });
  assert.deepEqual(await refreshOtePrices({ DB: db }, now, fetcher), { unchanged: "2026-12-11" }); // zítřek už máme
  assert.equal(urls.length, 2);
  const pick = pickDay(await loadOtePrices(db), now);
  assert.deepEqual([pick.day, pick.tomorrow, pick.prices[3]], ["2026-12-11", true, 160]);
  assert.equal(pickDay(null, now), null);

  const { otePricesSection } = await import("../src/stats-page.js");
  const html = otePricesSection(pick, "cs");
  assert.match(html, /nejlevněji 3–4 h<\/strong> \(160 €\/MWh\)/);
  assert.match(html, /nejdráž 6–7 h<\/strong> \(295 €\/MWh\)/);
  assert.match(html, /OTE, a\.s\./);
  assert.equal((html.match(/<i class="(?:lo|hi|)" style="height/g) || []).length, 24);
  assert.match(html, /<span style="bottom:100%">295 €<\/span>/); // osa y: nejvyšší cena nahoře
  assert.match(html, /<span style="bottom:54\.2%">160 €<\/span>/); // a nejnižší ve své výšce
  assert.equal(otePricesSection(null), "");
});
