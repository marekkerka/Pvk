// Chyby v kódu, které našlo mutační testování 30. 12. (každý test ověřen: na původním kódu spadne).
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.fetch = async () => new Response("{}", { status: 503 });

test("statistiky: trvání poruchy v letním čase (dřív pevně +01:00, medián o hodinu kratší)", async () => {
  const { computeOutageStats } = await import("../src/history.js");
  const row = (start, endUtc) => ({ provider: "bvk", utility: "voda", kind: "porucha", status: "ukoncena", obec: "Brno", start, first_seen: "2026-07-10T06:00:00Z", ended_at: endUtc });
  // léto: 8:00 místního = 6:00 UTC, konec 10:00 UTC = 4 h
  assert.equal(computeOutageStats([row("2026-07-10T08:00", "2026-07-10T10:00:00Z")], { since: new Date("2026-07-01T00:00:00Z") }).medianTrvaniPoruchHodin, 4);
  // zima: 8:00 místního = 7:00 UTC, konec 11:00 UTC = 4 h
  assert.equal(computeOutageStats([{ ...row("2026-01-10T08:00", "2026-01-10T11:00:00Z"), first_seen: "2026-01-10T07:00:00Z" }], { since: new Date("2026-01-01T00:00:00Z") }).medianTrvaniPoruchHodin, 4);
});

test("Atom feed: řádek bez updated_at neudělá <updated>null</updated>", async () => {
  const { atomFeed } = await import("../src/feed.js");
  const rows = [{ id: 7, uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: "Chorvatská · Praha", obec: "Praha", streets: "[]", addresses_count: 0, start: "2099-12-01T08:00", end_est: "2099-12-01T16:00", first_seen: "2026-11-30T00:00:00Z", updated_at: null }];
  const xml = await atomFeed({ origin: "https://vypadlo.cz", rows, title: "t", selfPath: "/feed.xml", htmlPath: "/" }).text();
  assert.doesNotMatch(xml, /<updated>null<\/updated>/);
  assert.match(xml, /<feed[\s\S]*?<updated>\d{4}-\d{2}-\d{2}T/);
});

test("CHEVAK a PPD: „čp. 5“ není součást ulice, „v Praze 7“ je městská část", async () => {
  const { parseChevak, parsePpdDetail } = await import("../src/sources.js");
  const html = `<table class="aktualni-poruchy"><thead><tr><th>Od</th></tr></thead><tr><td>1. 1. 2099 8:00</td><td>1. 1. 2099 12:00</td><td>Aš</td><td>Petra Bezruče č.p. 31, Aš čp. 5</td><td>havárie</td></tr></table>`;
  const [o] = parseChevak(html, "2026-12-30T00:00");
  assert.deepEqual(o.streets, ["Petra Bezruče", "Aš"]);
  const card = { title: "Přerušení dodávek plynu", lead: "", url: "https://www.ppdistribuce.cz/cs/aktuality/x", date: "2026-12-06" };
  const detail = `<section class="detail-text prose"><p>Z důvodu závady došlo k přerušení dodávek plynu 120 odběratelům v Praze 7. Dotčeny jsou ulice: Dukelských hrdinů, Veletržní.</p></section>`;
  const g = parsePpdDetail(detail, card, "2026-12-07T10:00");
  assert.equal(g.mestskaCast, "Praha 7");
});
