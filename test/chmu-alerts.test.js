import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

const info = (event, level, onset, expires, areas, lang = "cs") => `<info><language>${lang}</language><event>${event}</event><onset>${onset}</onset>${expires ? `<expires>${expires}</expires>` : ""}
<description>Silný vítr s nárazy kolem 20 m/s.

Možné komplikace v energetice.</description><instruction>Zajistit okna.</instruction>
<parameter><valueName>awareness_level</valueName><value>2; ${level}; Moderate</value></parameter>
${areas.map((a) => `<area><areaDesc>${a}</areaDesc><geocode><valueName>CISORP</valueName><value>1100</value></geocode></area>`).join("")}</info>`;
const CAP = `<alert>${[
  info("Silný vítr", "yellow", "2026-12-11T06:00:00+01:00", "2026-12-11T07:00:00+01:00", ["Hlavní město Praha", "Jihočeský kraj (Dačice, Jindřichův Hradec)"]),
  info("Silný vítr", "yellow", "2026-12-11T07:00:00+01:00", "2026-12-11T14:00:00+01:00", ["Jihočeský kraj (Dačice, Jindřichův Hradec)"]),
  info("Kluzké povrchy", "orange", "2026-12-11T02:00:00+01:00", "2026-12-11T10:00:00+01:00", ["Plzeňský kraj"]),
  info("Žádná výstraha před větrem", "green", "2026-12-10T11:00:00+01:00", "", ["Plzeňský kraj"]),
  info("Vysoké teploty ovlivňující zdraví člověka", "yellow", "2026-12-10T11:00:00+01:00", "", ["Plzeňský kraj"]),
  info("Silný vítr", "yellow", "2026-12-09T06:00:00+01:00", "2026-12-09T09:00:00+01:00", ["Plzeňský kraj"]), // prošlá
  info("Strong wind", "yellow", "2026-12-11T06:00:00+01:00", "2026-12-11T07:00:00+01:00", ["Praha"], "en"),
].join("")}</alert>`;
const NOW = new Date("2026-12-10T15:00:00Z");

test("výstrahy ČHMÚ: nejnovější soubor, parsování CAP, párování podle kraje, sloučení navazujících intervalů", async (t) => {
  const { latestCapFile, parseCap, alertsForKraj, refreshChmuAlerts, loadChmuAlerts, alertsHtml } = await import("../src/chmu-alerts.js");
  const listing = `<a href="alert_cap_50_091200.xml">alert_cap_50_091200.xml</a>      09-Dec-2026 12:00   100
<a href="alert_cap_50_101004.xml">alert_cap_50_101004.xml</a>      10-Dec-2026 10:05   100
<a href="alert_cap_70_101100.xml">alert_cap_70_101100.xml</a>      10-Dec-2026 11:00   100
<a href="alert_cap_50_311200.xml">alert_cap_50_311200.xml</a>      31-Mar-2026 14:30   100`;
  assert.deepEqual(latestCapFile(listing), { file: "alert_cap_50_101004.xml", at: "2026-12-10T10:05" });

  const all = parseCap(CAP, NOW);
  assert.deepEqual(all.map((a) => [a.event, a.level]), [["Kluzké povrchy", "oranzova"], ["Silný vítr", "zluta"], ["Silný vítr", "zluta"]]); // bez „Žádná…“, zdraví, prošlých a angličtiny
  assert.equal(all[1].desc, "Silný vítr s nárazy kolem 20 m/s.");
  const jc = alertsForKraj(all, "Jihočeský kraj", NOW);
  assert.equal(jc.length, 1); // 6–7 h a 7–14 h jako jeden řádek
  assert.deepEqual([jc[0].onset, jc[0].expires, jc[0].orp], ["2026-12-11T06:00:00+01:00", "2026-12-11T14:00:00+01:00", ["Dačice", "Jindřichův Hradec"]]);
  assert.deepEqual(alertsForKraj(all, "Praha", NOW).map((a) => [a.event, a.orp]), [["Silný vítr", null]]); // „Hlavní město Praha“
  assert.deepEqual(alertsForKraj(all, "Plzeňský kraj", NOW).map((a) => a.event), ["Kluzké povrchy"]);
  assert.deepEqual(alertsForKraj(all, "Zlínský kraj", NOW), []);
  assert.deepEqual(alertsForKraj(all, "Plzeňský kraj", new Date("2026-12-11T12:00:00Z")), []); // po konci
  const html = alertsHtml(alertsForKraj(all, "Jihočeský kraj", NOW), "cs", "Jihočeský kraj", NOW);
  assert.match(html, /Silný vítr.*nízké nebezpečí.*od 11\. 12\. 06:00 do 11\. 12\. 14:00.*platí pro Dačice, Jindřichův Hradec/s);
  assert.match(html, /ČHMÚ/);
  assert.equal(alertsHtml([], "cs"), "");

  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  const calls = [];
  const fetcher = async (u) => (calls.push(u), u.endsWith("/") ? listing : CAP);
  assert.deepEqual(await refreshChmuAlerts({ DB: db }, NOW, fetcher), { file: "alert_cap_50_101004.xml", alerts: 3 });
  assert.equal((await loadChmuAlerts(db)).alerts.length, 3);
  assert.deepEqual(await refreshChmuAlerts({ DB: db }, NOW, fetcher), { file: "alert_cap_50_101004.xml", unchanged: true }); // stejný soubor se nestahuje
  assert.equal(calls.filter((u) => u.endsWith(".xml")).length, 1);
});

test("ČHMÚ: stejný jev se žlutou a červenou pro různá území nesplyne pod první barvu (review 14. 12.)", async () => {
  const { parseCap } = await import("../src/chmu-alerts.js");
  const info = (lvl, area) => `<info><language>cs</language><event>Silný vítr</event><onset>2026-12-14T10:00:00+01:00</onset><expires>2099-12-15T10:00:00+01:00</expires><parameter><valueName>awareness_level</valueName><value>2; ${lvl}; Moderate</value></parameter><area><areaDesc>${area}</areaDesc></area></info>`;
  for (const order of [[info("yellow", "Liberecký kraj"), info("red", "Královéhradecký kraj")], [info("red", "Královéhradecký kraj"), info("yellow", "Liberecký kraj")]]) {
    const list = parseCap(`<alert>${order.join("")}</alert>`, new Date("2026-12-14T12:00:00Z"));
    const byKraj = Object.fromEntries(list.flatMap((a) => a.areas.map((x) => [x.kraj, a.level])));
    assert.deepEqual(byKraj, { "Liberecký kraj": "zluta", "Královéhradecký kraj": "cervena" });
  }
});
