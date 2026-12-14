import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

const day = (d, full, extra = {}) => ({ gasDayStart: d, full: String(full), trend: "-0.88", withdrawal: "419.1", injection: "12.33", gasInStorage: "25.98", workingGasVolume: "45.31", consumptionFull: "33.72", name: "Czech Republic", ...extra });

test("zásobníky plynu (GIE AGSI+): souhrn, uložení do meta a sekce ve Statistikách", async (t) => {
  const { summarizeAgsi, refreshGasStorage, loadGasStorage, heatingSeason } = await import("../src/gas-storage.js");
  const recent = { data: ["08", "07", "06", "05", "04", "03", "02", "01"].map((d, i) => day(`2026-12-${d}`, 57.35 + i * 0.9)) };
  const s = summarizeAgsi(recent, { data: [day("2025-12-08", 74.6)] });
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
  const fetcher = async (u, o) => (urls.push([u, o.headers["x-key"]]), u.includes("from=") ? { data: [day("2025-12-09", 73.9), day("2025-12-08", 74.6), day("2025-12-07", 75.1)] } : recent);
  assert.deepEqual(await refreshGasStorage({ DB: db, AGSI_API_KEY: "k" }, new Date("2026-12-10T19:03:00Z"), fetcher), { date: "2026-12-08", full: 57.35 });
  assert.equal(urls.length, 2);
  assert.match(urls[1][0], /from=2025-12-07&to=2025-12-09/); // okolí stejného kalendářního data loni, bere se přesně 8. 12.
  assert.ok(urls.every(([, k]) => k === "k"));
  const g = await loadGasStorage(db);
  assert.equal(g.full, 57.35);
  // API bez loňského dne: vezme se z uložené historie
  await db.prepare("INSERT INTO meta (k, v) VALUES ('gasHistory', ?)").bind(JSON.stringify({ days: [["2025-12-08", 80.62]] })).run();
  await refreshGasStorage({ DB: db, AGSI_API_KEY: "k" }, new Date("2026-12-10T19:03:00Z"), async (u) => (u.includes("from=") ? { data: [] } : recent));
  assert.equal((await loadGasStorage(db)).lastYearFull, 80.62);
  await refreshGasStorage({ DB: db, AGSI_API_KEY: "k" }, new Date("2026-12-10T19:03:00Z"), fetcher); // zpět na data z API pro další kontroly

  const { gasSection } = await import("../src/stats-page.js");
  const html = gasSection(g, "cs");
  assert.match(html, /57,4 %/);
  assert.match(html, /Teď<\/span><strong>57,4 %<\/strong>/);
  assert.match(html, /Loni<\/span><strong>74,6 %<\/strong><span class="gas-sub">stejný den/);
  assert.match(html, /za týden −6,3 p\. b\./);
  assert.match(html, /proti loňsku −17,2 p\. b\./);
  assert.match(html, /GIE AGSI\+/); // podmínka GIE: uvést zdroj
  assert.equal(gasSection(null), "");
  // nádrž: hladina zespodu do 57,35 % pláště (40–158), čára cíle 90 %
  const { gasTankSvg } = await import("../src/stats-page.js");
  const svg = gasTankSvg(57.35, { id: "t" });
  assert.match(svg, /<rect x="20" y="90\.3" width="100" height="67\.7"/);
  assert.match(svg, /y1="51\.8" y2="51\.8"/);
});

test("historie zásobníků: doplnění 3 roky zpět po stránkách, pak jen nové dny; souhrn a podstránka", async (t) => {
  const { refreshGasHistory, loadGasHistory, mergeHistory } = await import("../src/gas-storage.js");
  const { gasHistorySummary, gasHistoryPage, gasPath } = await import("../src/gas-page.js");
  assert.deepEqual(mergeHistory([["2026-01-02", 50]], [{ gasDayStart: "2026-01-01", full: "51.5" }, { gasDayStart: "2026-01-02", full: "49.9" }]), [["2026-01-01", 51.5], ["2026-01-02", 49.9]]); // oprava GIE přepíše
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  // umělá data: 2024-01-01 … 2026-12-08, sestupně jako GIE, po 300 na stránku
  const all = [];
  for (let d = Date.parse("2026-12-08T00:00:00Z"); d >= Date.parse("2024-01-01T00:00:00Z"); d -= 864e5) {
    const iso = new Date(d).toISOString().slice(0, 10);
    const doy = (d - Date.parse(`${iso.slice(0, 4)}-01-01T00:00:00Z`)) / 864e5;
    all.push({ gasDayStart: iso, full: String((50 + 40 * Math.sin(((doy - 120) / 365) * 2 * Math.PI) - (Number(iso.slice(0, 4)) - 2024) * 4).toFixed(2)) });
  }
  const urls = [];
  const fetcher = async (u) => {
    urls.push(u);
    const q = new URL(u).searchParams;
    const rows = all.filter((r) => r.gasDayStart >= q.get("from") && r.gasDayStart <= q.get("to"));
    const page = Number(q.get("page"));
    return { last_page: Math.ceil(rows.length / 300), total: rows.length, data: rows.slice((page - 1) * 300, page * 300) };
  };
  const now = new Date("2026-12-10T19:03:00Z");
  const r1 = await refreshGasHistory({ DB: db, AGSI_API_KEY: "k" }, now, fetcher);
  assert.equal(r1.from, "2023-01-01");
  assert.equal(urls.length, 4); // 1073 dní = 4 stránky
  const h = await loadGasHistory(db);
  assert.equal(h.days.length, all.length);
  assert.equal(h.days[0][0], "2024-01-01");
  const r2 = await refreshGasHistory({ DB: db, AGSI_API_KEY: "k" }, now, fetcher);
  assert.equal(r2.from, "2026-12-01"); // jen poslední týden
  assert.equal(urls.length, 5);

  const s = gasHistorySummary(h.days);
  assert.equal(s.lastDay, "2026-12-08");
  assert.deepEqual(s.years, [2026, 2025, 2024]);
  assert.equal(s.monthly[0].values.length, 12);
  assert.ok(s.max[1] >= s.lastFull && s.min[1] <= s.lastFull);
  const res = gasHistoryPage({ origin: "https://vypadlo.cz", lang: "cs", history: h });
  const html = await res.text();
  assert.match(html, /Zásobníky plynu v Česku/);
  assert.equal((html.match(/<polyline /g) || []).length, 3);
  assert.match(html, /cíl EU 90 %/);
  assert.match(html, /p\. b\. (méně|více) než ve stejný den loni/);
  assert.match(html, /GIE AGSI\+/);
  assert.equal(gasPath("en"), "/en/statistics/gas-storage");
  const empty = await gasHistoryPage({ origin: "https://vypadlo.cz", lang: "cs", history: null }).text();
  assert.match(empty, /noindex/);
});

test("AGSI: „n/a“ není měření, 0 % je platná hodnota, nad 100 % ne (review 14. 12.)", async () => {
  const { summarizeAgsi, mergeHistory } = await import("../src/gas-storage.js");
  const s = summarizeAgsi({ data: [{ gasDayStart: "2026-12-13", full: "n/a" }, { gasDayStart: "2026-12-12", full: "71.2" }] }, null);
  assert.equal(s.date, "2026-12-12");
  assert.equal(s.full, 71.2);
  assert.deepEqual(mergeHistory([], [{ gasDayStart: "2026-12-01", full: "0" }, { gasDayStart: "2026-12-02", full: "n/a" }, { gasDayStart: "2026-12-03", full: "130" }]), [["2026-12-01", 0]]);
});
