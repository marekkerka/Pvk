// Stránky proudu a tepla podle městských částí (ADR 0051).
import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { districtsOf, serviceDistricts, districtServicePage, serviceOfPath, serviceUrl } from "../src/prague-services.js";
import { placePage } from "../src/pages.js";
import { buildIndex } from "../src/places.js";

const origin = "https://vypadlo.cz";
const row = (id, o = {}) => ({ id, uid: `u${id}`, provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: `Dlouhá ${id} · Praha`, obec: "Praha", cast_obce: "Nusle", mestska_cast: "Praha 4", start: "2099-01-11T08:00", end_est: "2099-01-11T15:00", ended_at: null, first_seen: "2026-12-01T08:00:00Z", addresses_count: 3, streets: "[]", ...o });
const heat = (id, cast_obce, o = {}) => row(id, { provider: "ptas", utility: "teplo", kind: "porucha", status: "probiha", mestska_cast: null, cast_obce, start: "2026-12-30T08:00", ...o });
const page = (o) => districtServicePage({ origin, slug: "praha-4", utility: "elektrina", rows: [], ...o }).text();
const robots = (h) => /name="robots" content="([^"]+)/.exec(h)[1];
const titleOf = (h) => /<title>([^<]*)/.exec(h)[1];

test("districtsOf: správní obvod podle čtvrti i starý (poštovní) obvod", () => {
  const d = (cast_obce, mestska_cast = null) => districtsOf({ cast_obce, mestska_cast }).join(" ");
  assert.equal(d("Chodov", "Praha 4"), "praha-4 praha-11");
  assert.equal(d("Chodov"), "praha-4 praha-11");
  assert.equal(d("Libeň", "Praha 9"), "praha-9"); // dodavatel část uvedl
  assert.equal(d("Libeň"), "praha-8 praha-9");
  assert.equal(d("Troja", "Praha 8"), "praha-8");
  assert.equal(d("Újezd Nad Lesy", "Praha 9"), "praha-9 praha-21"); // PRE píše „Nad“
  assert.equal(d("Vršovice "), "praha-10");
  assert.equal(d("Řepy"), "praha-6 praha-17");
  assert.equal(d("Kamýk, Krč, Libuš"), "praha-4 praha-12");
  assert.equal(d(null, "Praha 4"), "praha-4");
  assert.equal(d(null), "");
  assert.equal(d("Neznámá"), "");
});

test("stránka služby: jen výpadky části a služby, titulek bez stavu, noindex bez záznamů", async () => {
  const rows = [row(1), row(2, { cast_obce: "Libeň", mestska_cast: "Praha 8" }), heat(3, "Krč"), heat(4, null)];
  const p = await page({ rows });
  assert.equal(titleOf(p), "Výpadky proudu Praha 4 – aktuální a plánované odstávky elektřiny | vypadlo.cz");
  assert.match(p, /Dlouhá 1/);
  assert.doesNotMatch(p, /Dlouhá [234]/);
  assert.equal(robots(p), "index, follow");
  assert.match(p, /rel="canonical" href="https:\/\/vypadlo\.cz\/praha\/praha-4\/vypadky-proudu\/"/);
  assert.match(p, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/prague\/praha-4\/power-outages\/"/);
  const t = await page({ rows, utility: "teplo" });
  assert.match(t, /<h1>Praha 4: teď 1 výpadek tepla nebo teplé vody<\/h1>/);
  assert.match(t, /bez uvedené čtvrti<\/h3>[\s\S]*Dlouhá 4/); // výpadek bez čtvrti nezmizí
  assert.equal(titleOf(t), titleOf(await page({ rows: [], utility: "teplo" })));
  const empty = await page({ rows, slug: "praha-7" });
  assert.equal(robots(empty), "noindex, follow");
  assert.doesNotMatch(empty, /poštovní adrese/);
  assert.match(p, /poštovní adrese/);
  assert.match(await page({ rows, lang: "en", utility: "teplo" }), /<h1>Prague 4: 1 heating or hot water outage now<\/h1>/);
});

test("adresy služeb podle jazyka a části se záznamy", () => {
  assert.equal(serviceUrl("praha-4", "teplo"), "/praha/praha-4/vypadky-tepla/");
  assert.equal(serviceOfPath("vypadky-proudu", "cs"), "elektrina");
  assert.equal(serviceOfPath("vypadky-proudu", "en"), null);
  assert.deepEqual(serviceDistricts([row(1), heat(2, "Černý Most")]), { elektrina: ["praha-4"], teplo: ["praha-9", "praha-14"] });
});

test("stránka městské části: s vlastní stránkou proudu má v titulku jen vodu a odkazuje na ni", async () => {
  const index = buildIndex([]);
  const args = { origin, hub: index.hubs.get("praha-4"), index, data: { generatedAt: "2026-12-31T10:00:00Z", havarie: [], planovane: [] }, rows: [], sbiraniOd: null, links: new Map(), otherRows: [row(1)] };
  const h = await placePage({ ...args, services: { elektrina: ["praha-4"], teplo: [] } }).text();
  assert.equal(titleOf(h), "Aktuální havárie a odstávky vody Praha 4 | vypadlo.cz");
  assert.match(h, /href="\/praha\/praha-4\/vypadky-proudu\/"/);
  assert.doesNotMatch(h, /praha-4\/vypadky-tepla/);
});

test("web: adresy stránek, 404, mapa webu a odkazy z přehledů (D1)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("bez node:sqlite");
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 503 });
  t.after(() => (globalThis.fetch = realFetch));
  globalThis.caches ||= { default: { match: async () => undefined, put: async () => {} } };
  globalThis.HTMLRewriter ||= class { on() { return this; } transform(r) { return r; } };
  db.batch = async (l) => Promise.all(l.map((s) => s.all()));
  const now = new Date().toISOString();
  const ok = { ok: true, fetchedAt: now, loadMs: 5 };
  db.raw.prepare("INSERT INTO snapshot (id, at, data) VALUES (1, ?, ?)").run(now, JSON.stringify({ generatedAt: now, events: [], havarie: [], planovane: [], extra: { outages: [], tankers: [], meta: {} }, sources: { events: ok, havarie: ok, planovane: ok } }));
  const ins = db.raw.prepare("INSERT INTO vypadky (uid, provider, src, utility, kind, status, place, obec, cast_obce, mestska_cast, streets, start, first_seen, last_seen, updated_at) VALUES (?, ?, 'x', ?, 'planovana', 'planovana', ?, 'Praha', ?, ?, '[]', '2099-01-11T08:00', ?, ?, ?)");
  ins.run("a", "pre", "elektrina", "Květnová · Praha 4 - Chodov", "Chodov", "Praha 4", now, now, now);
  ins.run("b", "ptas", "teplo", "Vlčkova · Praha – Černý Most", "Černý Most", null, now, now, now);
  const worker = (await import("../src/index.js")).default;
  const env = { DB: db, ASSETS: { fetch: async () => new Response("<!doctype html><html><head><title>t</title></head><body></body></html>", { headers: { "content-type": "text/html" } }) } };
  const get = (p) => worker.fetch(new Request(origin + p), env, { waitUntil() {}, passThroughOnException() {} });
  for (const p of ["/praha/praha-11/vypadky-proudu/", "/praha/praha-14/vypadky-tepla/", "/en/prague/praha-14/heating-outages/", "/praha/praha-7/vypadky-proudu/"]) assert.equal((await get(p)).status, 200, p);
  for (const p of ["/praha/praha-11/power-outages/", "/praha/praha-77/vypadky-proudu/"]) assert.equal((await get(p)).status, 404, p);
  assert.equal((await get("/praha/praha-11/vypadky-proudu")).headers.get("location"), `${origin}/praha/praha-11/vypadky-proudu/`);
  const map = await (await get("/sitemap.xml")).text();
  assert.match(map, /\/praha\/praha-14\/vypadky-tepla\/</);
  assert.doesNotMatch(map, /praha-7\/vypadky/);
  assert.match(await (await get("/vypadky-proudu")).text(), /href="\/praha\/praha-11\/vypadky-proudu\/"/);
  assert.match(await (await get("/praha/")).text(), /href="\/praha\/praha-14\/vypadky-tepla\/"/);
  const hub = await (await get("/praha/praha-14/")).text();
  assert.match(hub, /Vlčkova/); // Černý Most se dřív k Praze 14 nepřiřadil
});
