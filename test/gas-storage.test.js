import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

const day = (d, full, extra = {}) => ({ gasDayStart: d, full: String(full), trend: "-0.88", withdrawal: "419.1", injection: "12.33", gasInStorage: "25.98", workingGasVolume: "45.31", consumptionFull: "33.72", name: "Czech Republic", ...extra });

test("zásobníky plynu (GIE AGSI+): souhrn, uložení do meta a sekce ve Statistikách", async (t) => {
  const { summarizeAgsi, refreshGasStorage, loadGasStorage, heatingSeason } = await import("../src/gas-storage.js");
  const recent = { data: ["08", "07", "06", "05", "04", "03", "02", "01"].map((d, i) => day(`2026-12-${d}`, 57.35 + i * 0.9)) };
  const s = summarizeAgsi(recent, { data: [day("2025-12-09", 74.6)] });
  assert.equal(s.date, "2026-12-08");
  assert.equal(s.full, 57.35);
  assert.equal(Math.round(s.weekAgoFull * 100) / 100, 63.65); // 1. 12.
  assert.equal(s.lastYearFull, 74.6);
  assert.equal(summarizeAgsi({ data: [] }, null), null);
  assert.equal(heatingSeason(new Date("2026-12-10T12:00:00Z")), true);
  assert.equal(heatingSeason(new Date("2026-07-10T12:00:00Z")), false);

  assert.deepEqual(await refreshGasStorage({ DB: {} }), { skipped: "bez klíče" });
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const urls = [];
  const fetcher = async (u, o) => (urls.push([u, o.headers["x-key"]]), u.includes("date=") ? { data: [day("2025-12-09", 74.6)] } : recent);
  assert.deepEqual(await refreshGasStorage({ DB: db, AGSI_API_KEY: "k" }, new Date("2026-12-10T19:03:00Z"), fetcher), { date: "2026-12-08", full: 57.35 });
  assert.equal(urls.length, 2);
  assert.match(urls[1][0], /date=2025-12-09/);
  assert.ok(urls.every(([, k]) => k === "k"));
  const g = await loadGasStorage(db);
  assert.equal(g.full, 57.35);

  const { gasSection } = await import("../src/stats-page.js");
  const html = gasSection(g, "cs");
  assert.match(html, /57,4 %/);
  assert.match(html, /Teď<\/span><strong>57,4 %<\/strong>/);
  assert.match(html, /Loni<\/span><strong>74,6 %<\/strong><span class="gas-sub">stejný den/);
  assert.match(html, /za týden −6,3 p\. b\./);
  assert.match(html, /proti loňsku −17,2 p\. b\./);
  assert.match(html, /GIE AGSI\+/); // podmínka GIE: uvést zdroj
  assert.equal(gasSection(null), "");
});
