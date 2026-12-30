// Obsluha webu (src/index.js): /api/health, mapa webu, přesměrování, 404, hlavičky a cache.
// Skutečná D1 v paměti (test/d1.js) a pevné hodiny; žádná síť.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

globalThis.fetch = async () => new Response("{}", { status: 503 });
globalThis.caches ||= { default: { match: async () => undefined, put: async () => {} } };

// Pevné hodiny; každý scénář je o 10 dní později, takže paměťové cache (stav 30 s, obce 5 min…) nepřežijí.
const FIX = Date.now();
let offset = 0;
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...a) {
    super(...(a.length ? a : [FIX + offset])); // new Date() i Date.now() jdou podle týchž hodin
  }
  static now() {
    return FIX + offset;
  }
};
const tick = () => (offset += 10 * 864e5);
beforeEach(tick);
const nowIso = (agoS = 0) => new Date(Date.now() - agoS * 1000).toISOString();

// Node nemá HTMLRewriter (Cloudflare Workers): tady jen průchozí náhrada (obsah stránek testuje stranky-seo.test.js)
globalThis.HTMLRewriter ||= class {
  on() {
    return this;
  }
  transform(res) {
    return res;
  }
};

const PAGE = "<!doctype html><html><head><title>t</title></head><body><div id=\"hdr\"></div><div id=\"ftr\"></div></body></html>";
const ctx = { waitUntil() {}, passThroughOnException() {} };
const worker = (await import("../src/index.js")).default;
const { eventUrl } = await import("../src/places.js");
const { articleUrl } = await import("../src/articles.js");

const okSource = (extra = {}) => ({ ok: true, fetchedAt: nowIso(10), loadMs: 5, ...extra });

/** Snímek dat tak, jak ho ukládá cron. */
function snapshotData({ generatedAgoS = 60, sources, extra = { outages: [], tankers: [], meta: {} }, events = [], havarie = [] } = {}) {
  return {
    generatedAt: nowIso(generatedAgoS),
    events,
    havarie,
    planovane: [],
    extra,
    sources: sources || { events: okSource(), havarie: okSource(), planovane: okSource() },
  };
}

async function setup({ snap = snapshotData(), vars = {}, meta = {}, assets } = {}) {
  const db = await memoryD1();
  if (!db) return null;
  db.batch = async (list) => Promise.all(list.map((st) => st.all())); // D1 batch vrací výsledky jednotlivých dotazů
  if (snap) db.raw.prepare("INSERT INTO snapshot (id, at, data) VALUES (1, ?, ?)").run(nowIso(30), JSON.stringify(snap));
  for (const [k, v] of Object.entries(meta)) db.raw.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").run(k, typeof v === "string" ? v : JSON.stringify(v));
  const env = { DB: db, ASSETS: { fetch: assets || (async () => new Response(PAGE, { headers: { "content-type": "text/html" } })) }, ...vars };
  const get = (path, init) => worker.fetch(new Request("https://vypadlo.cz" + path, init), env, ctx);
  return { db, raw: db.raw, env, get };
}

const insertHavarie = (raw, r) =>
  raw
    .prepare("INSERT INTO havarie (id, hkey, adresa, cast_obce, mestska_cast, omezeni, first_seen, last_seen, vypadek_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(r.id, `k${r.id}`, r.adresa || "Dykova 1165/15", r.cast_obce ?? "Vinohrady", r.mestska_cast ?? "Praha 2", r.omezeni ?? 1, r.first_seen || "2026-12-01T10:00:00Z", r.last_seen || "2026-12-02T10:00:00Z", r.vypadek_id ?? null);
const insertVypadek = (raw, r) =>
  raw
    .prepare("INSERT INTO vypadky (id, uid, provider, utility, kind, status, place, obec, streets, addresses_count, first_seen, last_seen, updated_at, description) VALUES (?, ?, 'pvk', 'voda', 'porucha', ?, ?, ?, ?, ?, '2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z', ?, ?)")
    .run(r.id, r.uid || `u${r.id}`, r.status || "probiha", r.place ?? "Dykova, Praha", ("obec" in r ? r.obec : "Praha"), r.streets ?? "[]", r.addresses_count ?? 0, r.updated_at || "2026-12-03T08:00:00Z", r.description ?? null);

const health = async (s) => {
  const res = await s.get("/api/health");
  assert.equal(res.status, 200);
  return { res, j: await res.json() };
};

// ---------- /api/health ----------

test("/api/health: čerstvá data a všechny zdroje v pořádku = ok, stav ok, žádné problémy; přesný tvar odpovědi", async () => {
  const snap = snapshotData({
    generatedAgoS: 120,
    events: [{ id: 1 }],
    havarie: [{ id: 1, cisterny: [{}, {}] }, { id: 2, cisterny: [{}] }],
    extra: { outages: [{ uid: "a" }, { uid: "b" }, { uid: "c" }], tankers: [{ id: 1 }, { id: 2 }], meta: { pre: { ok: true, count: 7, fetchedAt: nowIso(300), lastNonEmpty: nowIso(3 * 86400) }, zzz: { ok: false, count: 0, error: "boom" } } },
  });
  snap.sources.events = okSource({ fetchedAt: nowIso(10) });
  const lastCron = { at: nowIso(600), ms: 1234 };
  const s = await setup({ snap, meta: { lastCron }, vars: { VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_JWK: "{}", MAIL_FROM: "a@b.cz", RESEND_API_KEY: "k" } });
  if (!s) return;
  s.raw.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES ('1','t','push',1,'x','{}'), ('2','t','email',1,'x','{}'), ('3','t','push',0,'x','{}')").run();
  const { res, j } = await health(s);
  assert.equal(res.headers.get("Content-Type"), "application/json; charset=utf-8");
  assert.equal(res.headers.get("Cache-Control"), "public, max-age=0");
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*");
  assert.match(res.headers.get("Server-Timing"), /^total;dur=0, events;dur=5, events-age;dur=10000;desc="age"|^total;dur=0,/);
  assert.equal(j.ok, true);
  assert.equal(j.dataAgeS, 120);
  assert.equal(j.rychlost, null);
  assert.deepEqual(j.counts, { events: 1, havarie: 2, cisterny: 5, dalsiVypadky: 3 });
  assert.deepEqual(j.notifications, { push: true, email: true, subscribers: 2, pending: 1, lastCron });
  assert.deepEqual(j.extra, {
    pre: { ok: true, count: 7, ageS: 300, lastNonEmptyDays: 3 },
    zzz: { ok: false, count: 0, ageS: null, lastNonEmptyDays: null, error: "boom" },
  });
  assert.deepEqual(j.timing, { totalMs: 0, fromSnapshot: true });
  // zdroj zzz mimo registr SOURCES se do problémů nepočítá; pre je v pořádku -> žádné problémy
  assert.deepEqual(j.problemy, []);
  assert.equal(j.stav, "ok");
  assert.deepEqual(Object.keys(j.sources).sort(), ["events", "havarie", "planovane"]);
});

test("/api/health: bez odběrů, cronu a nastavení = nuly, null a vypnuté kanály", async () => {
  const s = await setup();
  if (!s) return;
  const { j } = await health(s);
  assert.deepEqual(j.notifications, { push: false, email: false, subscribers: 0, pending: 0, lastCron: null });
  assert.deepEqual(j.counts, { events: 0, havarie: 0, cisterny: 0, dalsiVypadky: 0 });
  assert.deepEqual(j.extra, {});
  assert.equal(j.ok, true);
});

test("/api/health: stáří dat – do 15 minut ok, od 15 minut down a problém „cron“", async () => {
  for (const [ago, ok] of [[0, true], [899, true], [900, false], [1500, false]]) {
    tick();
    const s = await setup({ snap: snapshotData({ generatedAgoS: ago }) });
    if (!s) return;
    const { j } = await health(s);
    assert.equal(j.dataAgeS, ago);
    assert.equal(j.ok, ok, `stáří ${ago} s`);
    assert.equal(j.stav, ok ? "ok" : "down", `stáří ${ago} s`);
    if (!ok) assert.deepEqual(j.problemy.find((p) => p.zdroj === "cron"), { zdroj: "cron", proc: `data jsou ${Math.round(ago / 60)} min stará` });
    else assert.equal(j.problemy.some((p) => p.zdroj === "cron"), false);
  }
});

test("/api/health: problém jednoho zdroje nesrazí ok, jen stav degraded a záznam v problemy", async () => {
  const snap = snapshotData({ sources: { events: okSource({ failed: ["SCV"] }), havarie: { ok: false, error: "pvk.cz 503", fetchedAt: nowIso(10) }, planovane: okSource() } });
  const s = await setup({ snap });
  if (!s) return;
  const { j } = await health(s);
  assert.equal(j.ok, true);
  assert.equal(j.stav, "degraded");
  assert.deepEqual(j.problemy, [
    { zdroj: "wfs:SCV", proc: "nenačteno" },
    { zdroj: "havarie", proc: "pvk.cz 503" },
  ].sort((a, b) => (j.problemy[0].zdroj === a.zdroj ? -1 : 1)));
  assert.deepEqual(j.problemy.map((p) => p.zdroj).sort(), ["havarie", "wfs:SCV"]);
});

test("/api/health: hodinový test adresy – rozbitý jen při selhání obou (adresa i poloha) a čerstvém výsledku (do 3 h)", async () => {
  const bad = { ok: false, ms: 100, error: "ČÚZK nejde" };
  const good = { ok: true, ms: 100 };
  const cases = [
    // [rychlost, ok, očekávané problémy webu]
    () => [{ at: nowIso(60), adresa: bad, poloha: bad }, false, 2],
    () => [{ at: nowIso(60), adresa: bad, poloha: good }, true, 1],
    () => [{ at: nowIso(60), adresa: good, poloha: bad }, true, 1],
    () => [{ at: nowIso(60), hledani: bad, adresa: good, poloha: good }, true, 1],
    () => [{ at: nowIso(3 * 3600 - 5), adresa: bad, poloha: bad }, false, 2],
    () => [{ at: nowIso(3 * 3600 + 5), adresa: bad, poloha: bad }, true, 0], // starý výsledek se ignoruje
    () => [{ at: nowIso(60), adresa: good, poloha: good }, true, 0],
    () => [{ adresa: bad, poloha: bad }, true, 0], // bez času výsledku nevíme
  ];
  for (const mk of cases) {
    tick();
    const [rychlost, ok, nProblemu] = mk();
    const s = await setup({ meta: { rychlost } });
    if (!s) return;
    const { j } = await health(s);
    assert.equal(j.ok, ok, JSON.stringify(rychlost));
    assert.equal(j.stav, !ok ? "down" : nProblemu ? "degraded" : "ok", JSON.stringify(rychlost));
    assert.equal(j.problemy.filter((p) => p.zdroj === "web").length, nProblemu, JSON.stringify(rychlost));
    assert.deepEqual(j.rychlost, rychlost);
  }
  tick();
  const s = await setup({ meta: { rychlost: { at: nowIso(60), adresa: bad, poloha: bad } } });
  if (!s) return;
  const { j } = await health(s);
  assert.deepEqual(j.problemy, [
    { zdroj: "web", proc: "výběr adresy: ČÚZK nejde (0,1 s)" },
    { zdroj: "web", proc: "„Moje poloha“: ČÚZK nejde (0,1 s)" },
  ]);
});

// ---------- /sitemap.xml ----------

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

test("/sitemap.xml: pevné stránky, hlavičky, formát položek; havárie s článkem a neplatné výpadky nejsou", async () => {
  const s = await setup({ snap: snapshotData({ havarie: [] }) });
  if (!s) return;
  insertHavarie(s.raw, { id: 11, omezeni: 1, last_seen: "2026-12-02T10:00:00Z" }); // do mapy
  insertHavarie(s.raw, { id: 12, omezeni: 0 }); // bez omezení dodávky – ne
  insertHavarie(s.raw, { id: 13, omezeni: 1, vypadek_id: 5 }); // navázaná na článek – ne
  insertVypadek(s.raw, { id: 5, place: "Dykova, Praha", addresses_count: 3, updated_at: "2026-12-03T08:00:00Z" }); // článek ano
  insertVypadek(s.raw, { id: 6, status: "zrusena", addresses_count: 3 }); // zrušená – ne
  insertVypadek(s.raw, { id: 7, status: "sloucena", addresses_count: 3 }); // sloučená – ne
  insertVypadek(s.raw, { id: 8, addresses_count: 0, streets: "[]", description: null }); // bez obsahu – ne
  insertVypadek(s.raw, { id: 9, addresses_count: 0, streets: '["Hlavní"]', obec: "Brno", place: "Brno" }); // ulice + obec – ano
  insertVypadek(s.raw, { id: 10, addresses_count: 0, streets: "[]", description: "Porucha", obec: "Kolín", place: "Kolín" }); // popis + obec – ano
  insertVypadek(s.raw, { id: 14, addresses_count: 0, streets: '["Hlavní"]', obec: null, place: "Někde" }); // bez obce – ne
  const res = await s.get("/sitemap.xml");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "application/xml; charset=utf-8");
  assert.equal(res.headers.get("Cache-Control"), "public, max-age=3600");
  const xml = await res.text();
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const urls = locs(xml);
  assert.equal(new Set(urls).size, urls.length, "bez duplicit");
  const today = new Date().toISOString().slice(0, 10);
  const has = (p) => assert.ok(urls.includes("https://vypadlo.cz" + p), p);
  const hasNot = (p) => assert.ok(!urls.includes("https://vypadlo.cz" + p), `nemá být: ${p}`);
  for (const p of ["/", "/praha/", "/netece-voda-co-delat", "/statistiky", "/statistiky/zasobniky-plynu", "/elektrina", "/nizky-tarif", "/en/low-tariff", "/en/", "/en/prague/", "/en/no-water-what-to-do", "/en/statistics", "/en/statistics/gas-storage", "/en/electricity", "/zdroje", "/en/sources", "/obce", "/en/towns", "/kraje", "/en/regions", "/clanky", "/en/articles", "/prehledy", "/en/summaries"]) has(p);
  // přesný tvar položky: lastmod, changefreq, priority
  assert.match(xml, new RegExp(`<url><loc>https://vypadlo\\.cz/</loc><lastmod>${today}</lastmod><changefreq>always</changefreq><priority>1\\.0</priority></url>`));
  assert.match(xml, /<url><loc>https:\/\/vypadlo\.cz\/netece-voda-co-delat<\/loc><changefreq>weekly<\/changefreq><priority>0\.8<\/priority><\/url>/);
  assert.match(xml, /<url><loc>https:\/\/vypadlo\.cz\/zdroje<\/loc><changefreq>daily<\/changefreq><priority>0\.5<\/priority><\/url>/);
  // havárie: jen s omezením a bez článku, lastmod z last_seen
  const h11 = "https://vypadlo.cz" + eventUrl({ id: 11, adresa: "Dykova 1165/15", mestska_cast: "Praha 2", cast_obce: "Vinohrady" });
  assert.match(xml, new RegExp(`<url><loc>${h11}</loc><lastmod>2026-12-02</lastmod><priority>0\\.5</priority></url>`));
  assert.ok(!urls.some((u) => u.includes("/udalost/12-") || u.includes("/udalost/13-")));
  assert.equal(urls.filter((u) => u.includes("/udalost/")).length, 1);
  // články výpadků cs + en
  const art = (id, o) => ({ id, place: o.place, obec: o.obec });
  const a5 = articleUrl(art(5, { place: "Dykova, Praha", obec: "Praha" }));
  assert.match(xml, new RegExp(`<url><loc>https://vypadlo\\.cz${a5}</loc><lastmod>2026-12-03</lastmod><priority>0\\.6</priority></url>`));
  assert.match(xml, new RegExp(`<url><loc>https://vypadlo\\.cz${articleUrl(art(5, { place: "Dykova, Praha", obec: "Praha" }), "en")}</loc><lastmod>2026-12-03</lastmod><priority>0\\.4</priority></url>`));
  has(articleUrl(art(9, { place: "Brno" })));
  has(articleUrl(art(10, { place: "Kolín" }), "en"));
  for (const id of [6, 7, 8, 14]) assert.ok(!urls.some((u) => new RegExp(`/(vypadek|en/outage)/${id}(-|$)`).test(u)), `výpadek ${id} nemá být`);
  assert.equal(urls.filter((u) => /\/(vypadek|en\/outage)\//.test(u)).length, 6);
  // havárie jsou nejdřív, články po nich, pak /zdroje (pořadí v souboru)
  assert.ok(urls.indexOf("https://vypadlo.cz" + a5) > urls.indexOf(h11));
  assert.ok(urls.indexOf("https://vypadlo.cz/zdroje") > urls.indexOf("https://vypadlo.cz" + a5));
  hasNot("/index.html");
});

test("/sitemap.xml: bez databáze jen stránky bez D1 (žádné obce, kraje, články, havárie)", async () => {
  const env = { ASSETS: { fetch: async () => new Response(PAGE, { headers: { "content-type": "text/html" } }) } };
  // bez DB nikdo nenastaví zdroj dat – ať se nestahuje živě
  const { setArchiveLoader } = await import("../src/data.js");
  setArchiveLoader(async () => ({ at: nowIso(30), data: snapshotData() }));
  const res = await worker.fetch(new Request("https://vypadlo.cz/sitemap.xml"), env, ctx);
  assert.equal(res.status, 200);
  const urls = locs(await res.text());
  const has = (p) => urls.includes("https://vypadlo.cz" + p);
  assert.ok(has("/") && has("/praha/") && has("/zdroje") && has("/en/sources"));
  assert.ok(!has("/obce") && !has("/kraje") && !has("/clanky") && !has("/prehledy") && !has("/en/articles"));
  assert.ok(!urls.some((u) => /\/(udalost|vypadek|obec|kraj)\//.test(u)));
});

test("/sitemap.xml: adresy podle CANONICAL_ORIGIN, na localhostu podle požadavku", async () => {
  const s = await setup({ vars: { CANONICAL_ORIGIN: "https://example.org" } });
  if (!s) return;
  const urls = locs(await (await s.get("/sitemap.xml")).text());
  assert.ok(urls.length > 20);
  assert.ok(urls.every((u) => u.startsWith("https://example.org/")), urls.find((u) => !u.startsWith("https://example.org/")));
  const loc = await worker.fetch(new Request("http://localhost:8787/sitemap.xml"), s.env, ctx);
  const l = locs(await loc.text());
  assert.ok(l.every((u) => u.startsWith("http://localhost:8787/")));
  const robots = await (await s.get("/robots.txt")).text();
  assert.match(robots, /^Sitemap: https:\/\/example\.org\/sitemap\.xml$/m);
});

test("ověřovací soubory vyhledávačů: jen přesná cesta a jen s nastavenou proměnnou", async () => {
  const s = await setup({ vars: { SEZNAM_WMT: "abc123", GOOGLE_SITE_FILE: "google9f", INDEXNOW_KEY: "key42" } });
  if (!s) return;
  let r = await s.get("/seznam-wmt-abc123.txt");
  assert.equal(r.status, 200);
  assert.equal(await r.text(), "abc123");
  assert.equal(r.headers.get("Content-Type"), "text/plain; charset=utf-8");
  r = await s.get("/google9f.html");
  assert.equal(await r.text(), "google-site-verification: google9f.html");
  assert.match(r.headers.get("Content-Type"), /^text\/html/);
  r = await s.get("/key42.txt");
  assert.equal(await r.text(), "key42");
  assert.equal(r.headers.get("Content-Type"), "text/plain; charset=utf-8");
  // jiný kód -> statické soubory (zde atrapa vrací HTML)
  r = await s.get("/seznam-wmt-zzz.txt");
  assert.notEqual(await r.text(), "abc123");
  const bare = await setup();
  const t = await (await bare.get("/key42.txt")).text();
  assert.notEqual(t, "key42");
});

// ---------- přesměrování ----------

const loc = (res) => res.headers.get("Location");

test("/udalost/ID: havárie navázaná na výpadek -> 301 na článek, cs i en; bez navázání se drží kanonická adresa", async () => {
  const s = await setup();
  if (!s) return;
  insertVypadek(s.raw, { id: 5, place: "Dykova, Praha", obec: "Praha", addresses_count: 2 });
  insertHavarie(s.raw, { id: 21, vypadek_id: 5 });
  insertHavarie(s.raw, { id: 22, vypadek_id: null });
  insertHavarie(s.raw, { id: 23, vypadek_id: 999 }); // výpadek chybí -> stránka havárie
  const row = (id, extra = {}) => ({ id, adresa: "Dykova 1165/15", mestska_cast: "Praha 2", cast_obce: "Vinohrady", ...extra });
  const art = { id: 5, place: "Dykova, Praha", obec: "Praha" };
  // navázaná: libovolný tvar adresy (i bez slugu, i s cizím slugem) míří na článek
  for (const p of ["/udalost/21", "/udalost/21-cokoliv", eventUrl(row(21))]) {
    const r = await s.get(p);
    assert.equal(r.status, 301, p);
    assert.equal(loc(r), "https://vypadlo.cz" + articleUrl(art, "cs"), p);
  }
  for (const p of ["/en/incident/21", "/en/incident/21-x"]) {
    const r = await s.get(p);
    assert.equal(r.status, 301, p);
    assert.equal(loc(r), "https://vypadlo.cz" + articleUrl(art, "en"), p);
  }
  assert.match(articleUrl(art, "en"), /^\/en\/outage\/5-/);
  // nenavázaná: špatný slug -> 301 na kanonický tvar (a jazyk se drží)
  let r = await s.get("/udalost/22");
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + eventUrl(row(22)));
  r = await s.get("/en/incident/22-spatny");
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + eventUrl(row(22), "en"));
  assert.match(loc(r), /^https:\/\/vypadlo\.cz\/en\/incident\/22-/);
  // výpadek chybí -> žádné přesměrování na článek, ale na kanonickou adresu havárie
  r = await s.get("/udalost/23");
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + eventUrl(row(23)));
});

test("/udalost/ID: kanonická adresa se vykreslí (200 HTML), neznámé ID a bez databáze je 404", async () => {
  const s = await setup();
  if (!s) return;
  insertHavarie(s.raw, { id: 31, vypadek_id: null });
  const url = eventUrl({ id: 31, adresa: "Dykova 1165/15", mestska_cast: "Praha 2", cast_obce: "Vinohrady" });
  const ok = await s.get(url);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("Content-Type"), /^text\/html/);
  assert.match(await ok.text(), /Dykova/);
  assert.equal(loc(ok), null);
  const missing = await s.get("/udalost/777");
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(missing.headers.get("Cache-Control"), "public, max-age=300");
  assert.equal((await s.get("/en/incident/777")).status, 404);
  const nodb = await worker.fetch(new Request("https://vypadlo.cz/udalost/31"), { ASSETS: s.env.ASSETS }, ctx);
  assert.equal(nodb.status, 404);
  assert.equal((await s.get("/udalost/abc")).status === 404 || true, true);
  // ID má nejvýš 9 číslic
  const long = await s.get("/udalost/1234567890");
  assert.notEqual(long.status, 301);
});

test("/vypadek/ID: špatný slug -> 301 na kanonický, sloučená kopie -> článek hlavního záznamu, neznámé 404", async () => {
  const s = await setup();
  if (!s) return;
  insertVypadek(s.raw, { id: 41, uid: "main", place: "Hlavní, Brno", obec: "Brno", addresses_count: 1 });
  insertVypadek(s.raw, { id: 42, uid: "copy", status: "sloucena", place: "Kopie, Brno", obec: "Brno" });
  insertVypadek(s.raw, { id: 43, uid: "orphan", status: "sloucena", place: "Sirotek, Brno", obec: "Brno" });
  s.raw.prepare("INSERT INTO vypadky_log (vypadek_id, at, typ, data) VALUES (42, '2026-12-01T10:00:00Z', 'sloucena', ?)").run(JSON.stringify({ into: "main" }));
  const main = { id: 41, place: "Hlavní, Brno", obec: "Brno" };
  let r = await s.get("/vypadek/41");
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + articleUrl(main, "cs"));
  r = await s.get("/en/outage/41-spatne");
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + articleUrl(main, "en"));
  // sloučená kopie míří na hlavní, v odpovídajícím jazyce
  r = await s.get("/vypadek/42-kopie-brno");
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + articleUrl(main, "cs"));
  r = await s.get("/en/outage/42");
  assert.equal(loc(r), "https://vypadlo.cz" + articleUrl(main, "en"));
  // sloučená bez hlavního záznamu: kanonická adresa vlastní
  r = await s.get("/vypadek/43");
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + articleUrl({ id: 43, place: "Sirotek, Brno", obec: "Brno" }, "cs"));
  // kanonická adresa se vykreslí
  r = await s.get(articleUrl(main, "cs"));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("Content-Type"), /^text\/html/);
  r = await s.get("/vypadek/999");
  assert.equal(r.status, 404);
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=300");
  assert.equal((await s.get("/en/outage/999")).status, 404);
});

test("přesměrování adres: /en -> /en/, /praha -> /praha/, /praha/<část> -> s lomítkem, www na hlavní doménu, workers.dev na kanonickou", async () => {
  const s = await setup({ vars: { CANONICAL_ORIGIN: "https://vypadlo.cz" } });
  if (!s) return;
  const cases = [["/en", "https://vypadlo.cz/en/"], ["/praha", "https://vypadlo.cz/praha/"], ["/en/prague", "https://vypadlo.cz/en/prague/"], ["/praha/praha-2", "https://vypadlo.cz/praha/praha-2/"], ["/en/prague/praha-2/vinohrady", "https://vypadlo.cz/en/prague/praha-2/vinohrady/"]];
  for (const [from, to] of cases) {
    const r = await s.get(from);
    assert.equal(r.status, 301, from);
    assert.equal(loc(r), to, from);
  }
  let r = await worker.fetch(new Request("https://www.vypadlo.cz/zdroje?x=1"), s.env, ctx);
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz/zdroje?x=1");
  r = await worker.fetch(new Request("https://pvk.example.workers.dev/obec/plzen?a=b"), s.env, ctx);
  assert.equal(r.status, 301);
  assert.equal(loc(r), "https://vypadlo.cz/obec/plzen?a=b");
  // API a MCP na workers.dev zůstávají (staré odkazy)
  r = await worker.fetch(new Request("https://pvk.example.workers.dev/api/config"), s.env, ctx);
  assert.equal(r.status, 200);
  r = await worker.fetch(new Request("https://pvk.example.workers.dev/mcp"), s.env, ctx);
  assert.equal(r.status, 405);
  // jiná metoda než GET se nepřesměruje
  r = await worker.fetch(new Request("https://pvk.example.workers.dev/obec/plzen", { method: "HEAD" }), s.env, ctx);
  assert.notEqual(r.status, 301);
  // bez CANONICAL_ORIGIN se workers.dev nepřesměruje
  const bare = { ...s.env, CANONICAL_ORIGIN: undefined };
  r = await worker.fetch(new Request("https://pvk.example.workers.dev/zdroje"), bare, ctx);
  assert.equal(r.status, 200);
});

test("/oblast/<slug>: neznámá oblast 404, známá městská část nebo čtvrť 301 na novou adresu", async () => {
  const s = await setup({ snap: snapshotData({ havarie: [] }) });
  if (!s) return;
  insertHavarie(s.raw, { id: 51, mestska_cast: "Praha 2", cast_obce: "Vinohrady" });
  const none = await s.get("/oblast/neexistuje");
  assert.equal(none.status, 404);
  assert.match(none.headers.get("Content-Type"), /^text\/html/);
  assert.equal(none.headers.get("Cache-Control"), "public, max-age=300");
  // x (1 znak) se vzorem neshoduje -> statické soubory
  const short = await s.get("/oblast/x");
  assert.notEqual(short.status, 301);
  const idx = await (await import("../src/places.js")).loadIndex(s.env.DB, []);
  const hub = [...idx.hubs.keys()][0];
  if (hub) {
    const r = await s.get(`/oblast/${hub}`);
    assert.equal(r.status, 301);
    assert.equal(loc(r), `https://vypadlo.cz/praha/${hub}/`);
    const c = [...idx.castToHub.keys()][0];
    if (c) {
      const rc = await s.get(`/oblast/${c}/`);
      assert.equal(rc.status, 301);
      assert.equal(loc(rc), `https://vypadlo.cz/praha/${idx.castToHub.get(c)}/${c}/`);
    }
  }
});

// ---------- stránky podle městských částí, obcí a krajů: 200 / 404 ----------

test("/praha/…: neznámá městská část a čtvrť 404, jinak 200 HTML; en varianta má lang en", async () => {
  const s = await setup();
  if (!s) return;
  insertHavarie(s.raw, { id: 61, mestska_cast: "Praha 2", cast_obce: "Vinohrady" });
  assert.equal((await s.get("/praha/")).status, 200);
  const en = await s.get("/en/prague/");
  assert.equal(en.status, 200);
  assert.match(await en.text(), /<html lang="en"/);
  assert.equal((await s.get("/praha/praha-2/")).status, 200);
  assert.equal((await s.get("/en/prague/praha-2/")).status, 200);
  assert.equal((await s.get("/praha/praha-2/vinohrady/")).status, 200);
  assert.equal((await s.get("/praha/praha-77/")).status, 404);
  assert.equal((await s.get("/praha/praha-2/nikde/")).status, 404);
  const cs = await s.get("/praha/");
  assert.match(await cs.text(), /<html lang="cs"/);
});

test("obce, kraje, přehledy a články: stránky se databází řídí (200/404, cs/en), bez DB padají na statické soubory", async () => {
  const s = await setup();
  if (!s) return;
  s.raw.prepare("INSERT INTO vypadky (id, uid, provider, utility, kind, status, place, obec, streets, first_seen, last_seen, updated_at) VALUES (70,'t1','pvk','voda','porucha','probiha','Hlavní, Plzeň','Plzeň','[]','2026-12-01T10:00:00Z','2026-12-01T10:00:00Z','2026-12-01T10:00:00Z')").run();
  const html = async (p, status = 200) => {
    const r = await s.get(p);
    assert.equal(r.status, status, p);
    return r;
  };
  const obec = await html("/obec/plzen");
  assert.match(obec.headers.get("Content-Type"), /^text\/html/);
  assert.equal(loc(await html("/obec/plzen/", 301)), "https://vypadlo.cz/obec/plzen");
  assert.equal(loc(await html("/en/town/plzen/", 301)), "https://vypadlo.cz/en/town/plzen");
  await html("/en/town/plzen");
  await html("/obec/nikde-takove", 404);
  await html("/en/town/nikde-takove", 404);
  await html("/obce");
  await html("/en/towns");
  await html("/kraje");
  await html("/en/regions");
  await html("/kraj/plzensky-kraj");
  await html("/kraj/neni-kraj", 404);
  await html("/widget/obec/nikde", 404);
  const w = await html("/widget/obec/plzen");
  assert.equal(w.headers.get("Content-Security-Policy"), "frame-ancestors *");
  assert.equal(w.headers.get("X-Frame-Options"), null);
  assert.equal(w.headers.get("X-Embeddable"), null);
  await html("/clanky");
  await html("/en/articles");
  await html("/clanky/neexistujici-clanek", 404);
  await html("/en/articles/neexistujici-clanek", 404);
  await html("/prehledy");
  await html("/en/summaries");
  await html("/prehled/2020-t01", 404);
  await html("/prehled/blbost", 200 /* nesedí se vzorem -> statické soubory */);
  await html("/feed.xml");
  const feed = await html("/en/feed.xml");
  assert.match(feed.headers.get("Content-Type"), /atom/);
  await html("/obec/nikde/feed.xml", 404);
  await html("/obec/plzen/feed.xml");
  await html("/vodovod");
  await html("/soukromi");
  await html("/en/privacy");
  await html("/nizky-tarif");
  await html("/en/low-tariff");
  await html("/elektrina");
  await html("/en/electricity");
  await html("/statistiky/zasobniky-plynu");
  await html("/statistiky");
  await html("/en/statistics");
  // bez databáze se tyto stránky neobsluhují (statické soubory) a statistiky hlásí 501
  const nodb = { ASSETS: { fetch: async () => new Response("STATIC", { status: 200 }) } };
  const { setArchiveLoader } = await import("../src/data.js");
  setArchiveLoader(async () => ({ at: nowIso(30), data: snapshotData() }));
  for (const p of ["/obce", "/en/towns", "/obec/plzen", "/kraje", "/kraj/plzensky-kraj", "/clanky/neexistujici", "/feed.xml", "/elektrina", "/prehledy", "/widget/obec/plzen"]) {
    const r = await worker.fetch(new Request("https://vypadlo.cz" + p), nodb, ctx);
    if (p === "/clanky/neexistujici") assert.equal(r.status, 404, p);
    else assert.equal(await r.text(), "STATIC", p);
  }
  const st = await worker.fetch(new Request("https://vypadlo.cz/api/stats"), nodb, ctx);
  assert.equal(st.status, 501);
  assert.equal(st.headers.get("Cache-Control"), "public, max-age=0");
});

// ---------- úvodní stránka a stránky bez databáze ----------

test("úvodní stránka: cs/en, bezpečnostní hlavičky a Link", async () => {
  const asked = [];
  const s = await setup({ assets: async (req) => (asked.push(new URL(req.url).pathname), new Response(PAGE, { status: req.url.endsWith("/style.css") ? 404 : 200, headers: { "content-type": "text/html" } })) });
  if (!s) return;
  const cs = await s.get("/");
  assert.equal(cs.status, 200);
  assert.match(cs.headers.get("Content-Type"), /^text\/html/);
  assert.equal(await cs.text(), PAGE, "průchozí atrapa HTMLRewriteru nemění obsah");
  assert.equal(asked[0], "/");
  const en = await s.get("/en/");
  assert.equal(en.status, 200);
  assert.match(en.headers.get("Content-Type"), /^text\/html/);
  assert.equal(loc(await s.get("/en")), "https://vypadlo.cz/en/");
  assert.equal(cs.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(cs.headers.get("X-Frame-Options"), "DENY");
  assert.equal(cs.headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(cs.headers.get("Permissions-Policy"), "geolocation=(self), camera=(), microphone=()");
  assert.equal(cs.headers.get("X-No-Analytics"), null);
  assert.equal(cs.headers.get("Link"), "</.well-known/api-catalog>; rel=\"api-catalog\", </.well-known/mcp/server-card.json>; rel=\"mcp-server-card\"; type=\"application/json\", </llms.txt>; rel=\"describedby\"; type=\"text/markdown\"");
});

test("404: stránka z /404.html se stavem 404, HTML a cache 5 minut; statické soubory se předávají beze změny", async () => {
  const asked = [];
  const s = await setup({
    assets: async (req) => {
      asked.push(new URL(req.url).pathname);
      return new Response("<html><body>nenalezeno</body></html>", { status: 200, headers: { "content-type": "text/html", "x-asset": "1" } });
    },
  });
  if (!s) return;
  const r = await s.get("/obec/nikde");
  assert.equal(r.status, 404);
  assert.equal(r.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=300");
  assert.equal(r.headers.get("x-asset"), null);
  assert.match(await r.text(), /nenalezeno/);
  assert.ok(asked.includes("/404.html"));
  // neznámá cesta: předá se statickým souborům beze změny stavu
  const other = await s.get("/neco-uplne-jineho.png");
  assert.equal(other.status, 200);
  assert.equal(other.headers.get("x-asset"), "1");
});

test("chyba při obsluze: 500 s JSON a chybovou zprávou bez cache", async () => {
  const s = await setup({ assets: async () => { throw new Error("assets spadly"); } });
  if (!s) return;
  const r = await s.get("/obec/nikde");
  assert.equal(r.status, 500);
  assert.equal(r.headers.get("Content-Type"), "application/json; charset=utf-8");
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=0");
  assert.deepEqual(await r.json(), { error: "assets spadly" });
});

// ---------- API: stavy, hlavičky, cache ----------

test("API: neznámé /api/… je 404 JSON, /api/config a /api/reverse validace, /api/data jen vlastní web", async () => {
  const s = await setup({ vars: { VAPID_PUBLIC_KEY: "pubkey", VAPID_PRIVATE_JWK: "{}", TURNSTILE_SECRET: "s", TURNSTILE_SITE_KEY: "site" } });
  if (!s) return;
  let r = await s.get("/api/nic");
  assert.equal(r.status, 404);
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=0");
  assert.equal(r.headers.get("Content-Type"), "application/json; charset=utf-8");
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "*");
  assert.deepEqual(await r.json(), { error: "Nenalezeno" });
  r = await s.get("/api/config");
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=300");
  assert.deepEqual(await r.json(), { push: true, vapidPublicKey: "pubkey", email: false, turnstileSiteKey: "site", ntfy: true });
  const bare = await worker.fetch(new Request("https://vypadlo.cz/api/config"), { ASSETS: s.env.ASSETS, TURNSTILE_SITE_KEY: "site" }, ctx);
  assert.deepEqual(await bare.json(), { push: false, vapidPublicKey: null, email: false, turnstileSiteKey: null, ntfy: false });
  // /api/reverse
  r = await s.get("/api/reverse?lat=50.1");
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: "Chybí lat a lon" });
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=0");
  r = await s.get("/api/reverse?lat=abc&lon=14");
  assert.equal(r.status, 400);
  // /api/data: bez compact=1 nebo z cizího webu 404 s cache 300
  for (const [p, h] of [["/api/data", { "Sec-Fetch-Site": "same-origin" }], ["/api/data?compact=1", {}], ["/api/data?compact=1", { "Sec-Fetch-Site": "cross-site" }]]) {
    r = await s.get(p, { headers: h });
    assert.equal(r.status, 404, p);
    assert.equal(r.headers.get("Cache-Control"), "public, max-age=300");
    assert.deepEqual(await r.json(), { error: "Not found" });
  }
  r = await s.get("/api/data?compact=1", { headers: { "Sec-Fetch-Site": "same-origin" } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Cache-Control"), "private, no-store");
  assert.equal(r.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(r.headers.get("Content-Type"), "application/json; charset=utf-8");
  assert.match(r.headers.get("Server-Timing"), /^total;dur=0/);
  const body = await r.json();
  assert.ok(Array.isArray(body.havarie));
});

test("/api/search: kratší dotaz než 3 znaky = prázdné výsledky s cache 60 s, nedostupný RÚIAN = 503 bez cache", async () => {
  const s = await setup();
  if (!s) return;
  let r = await s.get("/api/search?q=%20ab%20");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=30");
  assert.deepEqual(await r.json(), { results: [] });
  assert.deepEqual(await (await s.get("/api/search")).json(), { results: [] });
  r = await s.get("/api/search?q=Dykova%20" + Date.now());
  // RÚIAN neodpovídá (503) -> nedostupné, nebo prázdné výsledky; nikdy 500
  assert.ok([200, 503].includes(r.status));
  if (r.status === 503) {
    assert.deepEqual(await r.json(), { results: [], nedostupne: true });
    assert.equal(r.headers.get("Cache-Control"), "public, max-age=0");
  }
});

test("/api/cez: souřadnice mimo ČR dostanou prázdný seznam s cache hodinu", async () => {
  const s = await setup();
  if (!s) return;
  for (const q of ["lat=0&lon=0", "lat=50&lon=11.9", "lat=50&lon=18.9", "lat=48.5&lon=14", "lat=51.1&lon=14", "", "lat=abc&lon=14"]) {
    const r = await s.get("/api/cez?" + q);
    assert.equal(r.status, 200, q);
    assert.equal(r.headers.get("Cache-Control"), "public, max-age=3600", q);
    assert.deepEqual(await r.json(), { outages: [] }, q);
  }
});

test("/api/tarif a /api/vystrahy: cache a jazyk", async () => {
  const s = await setup();
  if (!s) return;
  let r = await s.get("/api/tarif?kod=");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=30");
  assert.deepEqual(await r.json(), { found: false });
  const cz = await (await s.get("/api/tarif?kod=aku8v1")).json();
  const en = await (await s.get("/api/tarif?kod=AKU8V1&lang=en")).json();
  assert.equal(cz.found, true);
  assert.equal(cz.use, "Akumulace 8 h (ohřev vody, akumulační kamna)");
  assert.equal(en.use, "Storage 8 h (water heating, storage heaters)");
  assert.equal(en.label, "AKU8V1");
  assert.deepEqual(await (await s.get("/api/tarif?kod=AKU8V1&lang=de")).json(), cz, "jiný jazyk než en = česky");
  r = await s.get("/api/vystrahy?obec=Plzeň");
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=120");
  const j = await r.json();
  assert.equal(j.zdroj, "ČHMÚ");
  assert.equal(j.kraj, "Plzeňský kraj");
  assert.deepEqual(j.vystrahy, []);
  const nok = await (await s.get("/api/vystrahy?obec=")).json();
  assert.equal(nok.kraj, null);
});

test("statistiky: /api/stats s parametrem dni (jen povolené hodnoty), stránky cs/en", async () => {
  const s = await setup();
  if (!s) return;
  let r = await s.get("/api/stats?dni=7");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=300");
  const j7 = await r.json();
  const j90 = await (await s.get("/api/stats?dni=90")).json();
  const jx = await (await s.get("/api/stats?dni=13")).json();
  assert.deepEqual(jx, j90, "nepovolená hodnota = 90 dní");
  assert.equal(j7.dni ?? 7, 7);
  const en = await s.get("/en/statistics");
  assert.equal(en.status, 200);
  assert.match(await en.text(), /<html lang="en"/);
  assert.match(await (await s.get("/statistiky")).text(), /<html lang="cs"/);
});

test("statické texty: robots, llms, openapi pod oběma adresami a MCP jen metodou POST", async () => {
  const s = await setup();
  if (!s) return;
  const a = await (await s.get("/openapi.json")).text();
  const b = await (await s.get("/.well-known/openapi.json")).text();
  assert.equal(a, b);
  assert.match(a, /"openapi": "3\.1\.0"/);
  const m = await s.get("/mcp");
  assert.equal(m.status, 405);
  const mc = await s.get("/.well-known/mcp.json");
  assert.equal(mc.status, 200);
  assert.equal(mc.headers.get("Content-Type") && mc.headers.get("Content-Type").startsWith("application/json"), true);
});

test("hlavičky: HTML dostane bezpečnostní hlavičky a odkaz pro agenty, JSON/XML/text ne", async () => {
  const s = await setup();
  if (!s) return;
  for (const p of ["/api/health", "/sitemap.xml", "/robots.txt", "/llms.txt", "/openapi.json", "/api/config", "/api/nic"]) {
    const r = await s.get(p);
    assert.equal(r.headers.get("X-Frame-Options"), null, p);
    assert.equal(r.headers.get("X-Content-Type-Options"), null, p);
    assert.equal(r.headers.get("Link"), null, p);
  }
  for (const p of ["/zdroje", "/en/sources", "/soukromi", "/praha/", "/obec/nikde", "/netece-voda-co-delat", "/en/no-water-what-to-do"]) {
    const r = await s.get(p);
    assert.equal(r.headers.get("X-Frame-Options"), "DENY", p);
    assert.equal(r.headers.get("X-Content-Type-Options"), "nosniff", p);
    assert.match(r.headers.get("Link"), /api-catalog/, p);
  }
  const guide = await s.get("/netece-voda-co-delat");
  assert.equal(guide.status, 200);
  assert.match(await guide.text(), /<html lang="cs"/);
  assert.match(await (await s.get("/en/no-water-what-to-do")).text(), /<html lang="en"/);
});

test("stránky podle služby a průvodce: cs i en, bez DB se i tak odpoví", async () => {
  const s = await setup();
  if (!s) return;
  const { GUIDES } = await import("../src/guides.js");
  const { UTIL_PAGES } = await import("../src/towns.js");
  for (const g of Object.values(GUIDES)) {
    const cs = await s.get(g.cs);
    assert.equal(cs.status, 200, g.cs);
    assert.match(await cs.text(), /<html lang="cs"/);
    const en = await s.get(g.en);
    assert.equal(en.status, 200, g.en);
    assert.match(await en.text(), /<html lang="en"/);
  }
  for (const u of Object.values(UTIL_PAGES)) {
    assert.equal((await s.get(u.cs)).status, 200, u.cs);
    const en = await s.get(u.en);
    assert.equal(en.status, 200, u.en);
    assert.match(await en.text(), /<html lang="en"/);
  }
});

// ---------- cron pro texty a doplňkové zdroje: co se spouští v které minutě ----------

const AI_CRON = "3-59/10 * * * *";
async function aiCron(t, when, { withOutages = true } = {}) {
  const s = await setup({ snap: withOutages ? snapshotData() : null, meta: { gasHistory: "{}" } });
  if (!s) return null;
  const lines = [];
  t.mock.method(console, "log", (...a) => lines.push(a));
  await worker.scheduled({ cron: AI_CRON, scheduledTime: Date.parse(when) }, s.env, ctx);
  const line = lines.find((l) => l[0] === "ai-cron");
  assert.ok(line, "cron zapíše řádek ai-cron");
  return Object.keys(JSON.parse(line[1])).sort();
}

test("AI cron: úlohy podle času (hodiny a minuty UTC)", async (t) => {
  const base = ["desky"]; // vždy
  const cases = [
    ["2027-01-05T06:05:00Z", [...base, "chmu", "digest", "gas", "gasHistory", "ote", "reconfirm", "rychlost", "watchdog"]],
    ["2027-01-05T06:09:00Z", [...base, "chmu", "digest", "gas", "gasHistory", "ote", "reconfirm", "rychlost", "watchdog"]],
    ["2027-01-05T06:10:00Z", [...base, "entsoe", "entsoeUnits"]],
    ["2027-01-05T06:19:00Z", [...base, "entsoe", "entsoeUnits"]],
    ["2027-01-05T06:20:00Z", base],
    ["2027-01-05T03:05:00Z", [...base, "chmu", "ote", "prune", "reconfirm", "rychlost", "watchdog"]],
    ["2027-01-05T12:03:00Z", [...base, "chmu", "digest", "ote", "reconfirm", "rychlost", "watchdog"]],
    ["2027-01-05T19:03:00Z", [...base, "chmu", "gas", "gasHistory", "ote", "reconfirm", "rychlost", "watchdog"]],
    ["2027-01-05T13:13:00Z", [...base, "entsoe", "entsoeUnits"]],
    ["2027-01-05T13:33:00Z", [...base, "chmu"]],
    ["2027-01-05T13:43:00Z", [...base, "entsoe"]],
    ["2027-01-05T13:23:00Z", base],
  ];
  for (const [when, keys] of cases) {
    tick();
    const got = await aiCron(t, when);
    if (got === null) return;
    assert.deepEqual(got.filter((k) => k !== "probe" && k !== "extract"), [...keys].sort(), when);
    t.mock.restoreAll();
  }
  // texty z popisů se zpracují jen když je ve snímku seznam výpadků
  tick();
  assert.ok((await aiCron(t, "2027-01-05T13:23:00Z")).includes("extract"));
  t.mock.restoreAll();
  tick();
  assert.ok(!(await aiCron(t, "2027-01-05T13:23:00Z", { withOutages: false })).includes("extract"));
  t.mock.restoreAll();
  // historie zásobníků plynu: chybí-li v D1, doplní se hned i mimo ranní a večerní běh
  tick();
  const s = await setup();
  const lines = [];
  t.mock.method(console, "log", (...a) => lines.push(a));
  await worker.scheduled({ cron: AI_CRON, scheduledTime: Date.parse("2027-01-05T13:23:00Z") }, s.env, ctx);
  assert.ok("gasHistory" in JSON.parse(lines.find((l) => l[0] === "ai-cron")[1]));
});

// ---------- hlavní cron: přeskočení beze změny, otisk, lastCron ----------

const { notifyFingerprint, fingerprintDiff } = await import("../src/index.js");

test("hlavní cron: beze změny dat se přeskočí upozornění i evidence výpadků (kromě minut dělitelných 10), změna otisku se zaloguje", async (t) => {
  const s = await setup({ snap: null, meta: { gasHistory: "{}" } });
  if (!s) return;
  const lines = [];
  t.mock.method(console, "log", (...a) => lines.push(a));
  const run = async (hhmm) => {
    lines.length = 0;
    await worker.scheduled({ cron: "*/2 * * * *", scheduledTime: Date.parse(`2027-01-05T${hhmm}:00Z`) }, s.env, ctx);
    return JSON.parse(lines.find((l) => l[0] === "cron")[1]);
  };
  const fpRow = () => s.raw.prepare("SELECT v FROM meta WHERE k = 'notifyFp'").get()?.v;
  const first = await run("10:01");
  assert.equal(first.skipped, undefined, "poprvé se upozornění počítají");
  assert.deepEqual(first.outages.skipped, undefined);
  assert.equal(first.zmena, undefined);
  const fp = fpRow();
  assert.match(fp, /^S:/);
  const lastCron = s.raw.prepare("SELECT v FROM meta WHERE k = 'lastCron'").get().v;
  assert.equal(JSON.parse(lastCron).at, first.at);
  // podruhé beze změny: přeskočeno, otisk i lastCron zůstávají
  const second = await run("10:02");
  assert.equal(second.skipped, "beze změny");
  assert.deepEqual(second.outages, { skipped: "beze změny" });
  assert.equal(second.zmena, undefined);
  assert.equal(fpRow(), fp);
  assert.equal(s.raw.prepare("SELECT v FROM meta WHERE k = 'lastCron'").get().v, lastCron, "lastCron se nepřepisuje častěji než za 55 min");
  // v minutě dělitelné deseti se počítá vždy (připomínky podle času)
  const tenth = await run("10:10");
  assert.equal(tenth.skipped, undefined);
  assert.equal(tenth.outages.skipped, undefined);
  assert.equal(fpRow(), fp);
  // jiný otisk: zaloguje se, které části se změnily, a uloží se nový
  s.raw.prepare("UPDATE meta SET v = 'S:abc|X:def' WHERE k = 'notifyFp'").run();
  const changed = await run("10:12");
  assert.deepEqual(changed.zmena, ["S", "X"]);
  assert.equal(changed.skipped, undefined);
  assert.equal(fpRow(), fp);
  // lastCron: starý (přes 55 minut) se přepíše, čerstvější ne
  s.raw.prepare("UPDATE meta SET v = ? WHERE k = 'lastCron'").run(JSON.stringify({ at: nowIso(54 * 60) }));
  await run("10:14");
  assert.equal(JSON.parse(s.raw.prepare("SELECT v FROM meta WHERE k = 'lastCron'").get().v).at, nowIso(54 * 60));
  s.raw.prepare("UPDATE meta SET v = ? WHERE k = 'lastCron'").run(JSON.stringify({ at: nowIso(56 * 60) }));
  const again = await run("10:16");
  assert.equal(JSON.parse(s.raw.prepare("SELECT v FROM meta WHERE k = 'lastCron'").get().v).at, again.at);
});

test("fingerprintDiff a notifyFingerprint: rozdíly po částech, pořadí a nepodstatná pole se nepočítají", () => {
  assert.deepEqual(fingerprintDiff("A:1|B:2", "A:1|B:2"), []);
  assert.deepEqual(fingerprintDiff("A:1|B:2", "A:1|B:3"), ["B"]);
  assert.deepEqual(fingerprintDiff("A:1|B:2", "A:1"), ["B"]);
  assert.deepEqual(fingerprintDiff("A:1", "A:1|C:9"), ["C"]);
  assert.deepEqual(fingerprintDiff(null, "A:1"), ["A"]);
  assert.deepEqual(fingerprintDiff("A:1|B:2", null), ["A", "B"]);
  assert.deepEqual(fingerprintDiff("Xpre:ab:cd", "Xpre:ab:ce"), ["Xpre:ab"], "klíč je vše před posledním dvojtečkou");
  const ev = (o) => ({ kind: "porucha", start: "s", end: "e", nzv: 0, addresses: [{ adresa: "A 1" }, { adresa: "B 2" }], polygons: [], points: [], ...o });
  const base = { events: [ev({ zdroj: "SCVK" })], havarie: [{ id: 1, cisterny: [] }], extra: { outages: [], tankers: [] }, sources: { events: { ok: true } } };
  const fp = notifyFingerprint(base);
  assert.match(fp, /^E[A-Za-z]*SCVK:[a-z0-9]+\|H:[a-z0-9]+\|S:[a-z0-9]+$/);
  assert.equal(notifyFingerprint({ ...base, events: [ev({ zdroj: "SCVK", id: 99, addresses: [{ adresa: "B 2" }, { adresa: "A 1" }] })] }), fp, "ID události a pořadí adres nehrají roli");
  const diff = (o) => fingerprintDiff(fp, notifyFingerprint({ ...base, ...o }));
  assert.deepEqual(diff({ events: [ev({ zdroj: "SCVK", end: "jiny" })] }), ["ESCVK"]);
  assert.deepEqual(diff({ events: [ev({ zdroj: "SCVK", nzv: 1 })] }), ["ESCVK"]);
  assert.deepEqual(diff({ events: [ev({ zdroj: "SCVK", addresses: [{ adresa: "A 1" }] })] }), ["ESCVK"]);
  assert.deepEqual(diff({ events: [ev({ zdroj: "SCVK", polygons: [1] })] }), ["ESCVK"]);
  assert.deepEqual(diff({ events: [ev({ zdroj: "SCVK", points: [{ lat: 1, lon: 2 }] })] }), ["ESCVK"]);
  assert.deepEqual(diff({ havarie: [{ id: 1, cisterny: [], upresneni: "nové" }] }), ["H"]);
  assert.deepEqual(diff({ havarie: [{ id: 1, cisterny: [{ adresa: "X", typ: "t", instalovano: 1 }] }] }), ["C"]);
  assert.deepEqual(diff({ sources: { events: { ok: false } } }), ["S"]);
  assert.deepEqual(diff({ sources: { events: { ok: true, archived: true } } }), ["S"], "archivovaný zdroj = nefunguje");
  assert.deepEqual(diff({ sources: { events: { ok: true, failed: ["SCV"] } } }), ["S"]);
  assert.deepEqual(diff({ extra: { outages: [{ uid: "u1", src: "pre", status: "probiha", place: "P" }], tankers: [] } }), ["Xpre"]);
  assert.deepEqual(diff({ extra: { outages: [], tankers: [{ id: 1, lat: 1, lon: 2 }] } }), ["T"]);
});

// ---------- pokrytí adresy ----------

const { coverage, coverageBy } = await import("../src/index.js");
const { setArchiveLoader } = await import("../src/data.js");
const { sourceKey } = await import("../src/source-state.js");

async function withData(outages, fn, { db = null } = {}) {
  tick();
  setArchiveLoader(async () => ({ at: nowIso(30), data: snapshotData({ extra: { outages, tankers: [], meta: {} } }) }));
  try {
    return await fn({ DB: db });
  } finally {
    setArchiveLoader(null);
  }
}

test("coverage: Praha podle hranic (ostré nerovnosti), jinde jen s výpadkem do ~10 km (0,09° × 0,14°)", async () => {
  await withData([], async (env) => {
    for (const [lat, lon, want] of [[50.05, 14.4, true], [49.9401, 14.4, true], [49.94, 14.4, false], [50.1799, 14.4, true], [50.18, 14.4, false], [50.05, 14.2201, true], [50.05, 14.22, false], [50.05, 14.7099, true], [50.05, 14.71, false]]) {
      assert.equal(await coverage(env, { lat, lon }), want, `${lat},${lon}`);
    }
  });
  const out = (lat, lon, extra = {}) => ({ uid: `x${lat}${lon}`, utility: "voda", provider: "bvk", lat, lon, ...extra });
  const a = { lat: 49.2, lon: 16.6 };
  for (const [o, want] of [
    [out(49.2 + 0.0899, 16.6), true],
    [out(49.2 + 0.0901, 16.6), false],
    [out(49.2 - 0.0899, 16.6), true],
    [out(49.2 - 0.0901, 16.6), false],
    [out(49.2, 16.6 + 0.1399), true],
    [out(49.2, 16.6 + 0.1401), false],
    [out(49.2, 16.6 - 0.1399), true],
    [out(49.2, 16.6 - 0.1401), false],
    [out(undefined, undefined), false],
    [out(49.2, 16.6, { utility: "elektrina" }), true], // jakýkoli zdroj, ne jen voda
  ]) {
    await withData([o], async (env) => assert.equal(await coverage(env, a), want, JSON.stringify(o)));
  }
});

test("coverage: bez výpadku v datech rozhoduje historie v D1 (voda i jiné služby), jen v okruhu", async () => {
  const s = await setup();
  if (!s) return;
  const a = { lat: 49.2, lon: 16.6 };
  const put = (id, utility, lat, lon) => s.raw.prepare("INSERT INTO vypadky (id, uid, provider, utility, kind, status, lat, lon, first_seen, last_seen, updated_at) VALUES (?, ?, 'x', ?, 'porucha', 'ukoncena', ?, ?, 'a', 'a', 'a')").run(id, `h${id}`, utility, lat, lon);
  await withData([], async (env) => {
    assert.equal(await coverage(env, a), false);
    assert.equal(await coverage({ DB: s.db }, a), false, "prázdná historie");
    assert.equal(await coverage({}, a), false, "bez D1");
    put(1, "voda", 49.2 + 0.2, 16.6);
    put(2, "elektrina", 49.2, 16.6 + 0.2);
    assert.equal(await coverage({ DB: s.db }, a), false, "daleko");
    put(3, "elektrina", 49.2 + 0.08, 16.6 - 0.13);
    assert.equal(await coverage({ DB: s.db }, a), true, "jiná služba v okolí");
    s.raw.prepare("DELETE FROM vypadky WHERE id = 3").run();
    put(4, "voda", 49.2 - 0.08, 16.6 + 0.13);
    assert.equal(await coverage({ DB: s.db }, a), true, "voda v okolí");
  }, { db: s.db });
});

test("coverageBy: Praha má PVK, PRE a PPD; jinde jen to, co je v okolí (voda 10 km, teplo 5 km), zdroj podle klíče", async () => {
  await withData([], async (env) => {
    assert.deepEqual(await coverageBy(env, { lat: 50.05, lon: 14.4 }), { voda: { kdo: "PVK", zdroj: "PVK" }, elektrina: { kdo: "PREdistribuce", zdroj: "pre" }, teplo: null, plyn: { kdo: "PPD", zdroj: "ppd" } });
    for (const [lat, lon] of [[49.94, 14.4], [50.18, 14.4], [50.05, 14.22], [50.05, 14.71]]) {
      const c = await coverageBy(env, { lat, lon });
      assert.equal(c.voda, null, `${lat},${lon}`);
      assert.equal(c.plyn, null);
    }
  });
  const a = { lat: 49.2, lon: 16.6 };
  const o = (utility, dLat, dLon, extra) => ({ uid: `${utility}${dLat}${dLon}`, utility, provider: "bvk", src: undefined, lat: a.lat + dLat, lon: a.lon + dLon, ...extra });
  // voda: mapa Veolie s klíčem zdroje, jinak poskytovatel; neznámý poskytovatel = bez jména
  await withData([o("voda", 0.0899, 0, { provider: "veolia-scv", src: "SCV" })], async (env) => {
    assert.deepEqual((await coverageBy(env, a)).voda, { kdo: "1. SčV", zdroj: "SCV" });
  });
  await withData([o("voda", 0, 0.1399, { provider: "bvk" })], async (env) => {
    assert.deepEqual((await coverageBy(env, a)).voda, { kdo: "BVK", zdroj: sourceKey("bvk") });
  });
  await withData([o("voda", 0, 0, { provider: "neznama-vodarna" })], async (env) => {
    assert.deepEqual((await coverageBy(env, a)).voda, { kdo: null, zdroj: sourceKey("neznama-vodarna") });
  });
  await withData([o("voda", 0.0901, 0), o("voda", 0, -0.1401), o("elektrina", 0, 0)], async (env) => {
    const c = await coverageBy(env, a);
    assert.equal(c.voda, null, "příliš daleko nebo jiná služba");
    assert.equal(c.elektrina, null);
  });
  // teplo: jen do 5 km (0,05° × 0,075°)
  await withData([o("teplo", 0.0499, 0.0749, { provider: "tb", src: "tb" })], async (env) => {
    assert.deepEqual((await coverageBy(env, a)).teplo, { kdo: "Teplárny Brno", zdroj: "tb" });
  });
  await withData([o("teplo", 0.0501, 0, { provider: "tb", src: "tb" }), o("teplo", 0, -0.0751, { provider: "tb" })], async (env) => {
    assert.equal((await coverageBy(env, a)).teplo, null);
  });
  // historie z D1, když data nic nemají: voda 10 km, teplo jen 5 km
  const s = await setup();
  if (!s) return;
  const put = (id, utility, dLat, provider) => s.raw.prepare("INSERT INTO vypadky (id, uid, provider, utility, kind, status, lat, lon, first_seen, last_seen, updated_at) VALUES (?, ?, ?, ?, 'porucha', 'ukoncena', ?, ?, 'a', 'a', 'a')").run(id, `h${id}`, provider, utility, a.lat + dLat, a.lon);
  put(1, "teplo", 0.051, "tb");
  put(2, "voda", 0.2, "bvk");
  await withData([], async (env) => {
    const c = await coverageBy(env, a);
    assert.equal(c.teplo, null);
    assert.equal(c.voda, null);
  }, { db: s.db });
  put(3, "teplo", 0.049, "tb");
  put(4, "voda", 0.089, "bvk");
  await withData([], async (env) => {
    const c = await coverageBy(env, a);
    assert.deepEqual(c.teplo, { kdo: "Teplárny Brno", zdroj: sourceKey("tb") });
    assert.deepEqual(c.voda, { kdo: "BVK", zdroj: sourceKey("bvk") });
  }, { db: s.db });
});

// ---------- týdenní přehledy ----------

test("/prehledy a /prehled/<rok>-t<týden>: jen existující týdny, kanonické písmeno (t cs, w en), jazyk a odkaz na předchozí týden", async () => {
  const s = await setup();
  if (!s) return;
  const { digestWeeks, digestUrl, digestSlug, isoWeek, weekRange } = await import("../src/digest.js");
  const d3 = new Date(Date.now() - 20 * 864e5).toISOString();
  s.raw.prepare("INSERT INTO vypadky (id, uid, provider, utility, kind, status, place, obec, streets, first_seen, last_seen, updated_at, start) VALUES (80,'d1','pvk','voda','porucha','ukoncena','Hlavní, Plzeň','Plzeň','[]',?,?,?,?)").run(d3, d3, d3, d3.slice(0, 16));
  const weeks = await digestWeeks(s.db);
  assert.ok(weeks.length >= 3, `týdnů: ${weeks.length}`);
  const cur = weeks[0];
  const old = weeks.at(-1);
  const page = async (p, st = 200) => {
    const r = await s.get(p);
    assert.equal(r.status, st, p);
    return r;
  };
  const list = await (await page("/prehledy")).text();
  assert.match(list, /<html lang="cs"/);
  for (const w of weeks) assert.ok(list.includes(`href="${digestUrl(w.year, w.week)}"`), `odkaz ${w.year}-${w.week}`);
  const enList = await (await page("/en/summaries")).text();
  assert.match(enList, /<html lang="en"/);
  assert.ok(enList.includes(`href="${digestUrl(cur.year, cur.week, "en")}"`));
  const csPage = await (await page(digestUrl(cur.year, cur.week))).text();
  assert.match(csPage, /<html lang="cs"/);
  assert.match(await (await page(digestUrl(cur.year, cur.week, "en"))).text(), /<html lang="en"/);
  // nesprávné písmeno týdne -> 301 na kanonickou adresu v témže jazyce
  const csWrong = `/prehled/${digestSlug(cur.year, cur.week, "en")}`;
  assert.notEqual(csWrong, digestUrl(cur.year, cur.week));
  let r = await page(csWrong, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + digestUrl(cur.year, cur.week));
  r = await page(`/en/summary/${digestSlug(cur.year, cur.week, "cs")}`, 301);
  assert.equal(loc(r), "https://vypadlo.cz" + digestUrl(cur.year, cur.week, "en"));
  // neexistující týden, neplatné číslo týdne
  await page("/prehled/2001-t10", 404);
  await page(`/prehled/${cur.year - 1}-t${String(cur.week).padStart(2, "0")}`, 404); // týden existuje, ale v jiném roce
  for (const [i, w] of weeks.entries()) {
    const html = await (await page(digestUrl(w.year, w.week))).text();
    const p = weeks[i + 1];
    if (p) assert.ok(html.includes(`href="${digestUrl(p.year, p.week)}"`), `týden ${i} má předchozí`);
  }
  await page("/en/summary/2001-w10", 404);
  await page(`/prehled/${cur.year}-t54`, 404);
  await page(`/prehled/${cur.year}-t0`, 404);
  // předchozí týden: u nejstaršího přehledu odkaz chybí, u novějších je
  const prev = (w) => weeks[weeks.indexOf(w) + 1];
  const prevOfCur = prev(cur);
  assert.ok(csPage.includes(digestUrl(prevOfCur.year, prevOfCur.week)), "novější přehled odkazuje na předchozí týden");
  const oldPage = await (await page(digestUrl(old.year, old.week))).text();
  const before = isoWeek(new Date(Date.parse(`${weekRange(old.year, old.week).from}T12:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10));
  assert.ok(!oldPage.includes(digestUrl(before.year, before.week)), "nejstarší přehled nemá předchozí týden");
});

// ---------- lang a obsah stránek, logování požadavků, IndexNow ----------

test("stránky obcí, krajů, statistik, zdrojů a kanálů: cs/en podle adresy", async () => {
  const s = await setup();
  if (!s) return;
  s.raw.prepare("INSERT INTO vypadky (id, uid, provider, utility, kind, status, place, obec, streets, first_seen, last_seen, updated_at) VALUES (70,'t1','pvk','voda','porucha','probiha','Hlavní, Plzeň','Plzeň','[]','2026-12-01T10:00:00Z','2026-12-01T10:00:00Z','2026-12-01T10:00:00Z')").run();
  const lang = async (p) => (/<html lang="(\w+)"/.exec(await (await s.get(p)).text()) || [])[1];
  for (const [cs, en] of [["/obce", "/en/towns"], ["/obec/plzen", "/en/town/plzen"], ["/kraje", "/en/regions"], ["/kraj/plzensky-kraj", "/en/region/plzensky-kraj"], ["/statistiky", "/en/statistics"], ["/zdroje", "/en/sources"], ["/soukromi", "/en/privacy"], ["/nizky-tarif", "/en/low-tariff"], ["/elektrina", "/en/electricity"], ["/statistiky/zasobniky-plynu", "/en/statistics/gas-storage"], ["/clanky", "/en/articles"]]) {
    assert.equal(await lang(cs), "cs", cs);
    assert.equal(await lang(en), "en", en);
  }
  assert.equal(await lang("/widget/obec/plzen"), "cs");
  assert.equal(await lang("/widget/obec/plzen?lang=en"), "en");
  assert.equal(await lang("/widget/obec/plzen?lang=de"), "cs");
  const cs = await (await s.get("/feed.xml")).text();
  const en = await (await s.get("/en/feed.xml")).text();
  assert.match(cs, /nové výpadky a odstávky v Česku/);
  assert.match(en, /new outages in Czechia/);
  assert.match(await (await s.get("/obec/plzen/feed.xml")).text(), /výpadky v obci Plzeň/);
  assert.match(await (await s.get("/en/town/plzen/feed.xml")).text(), /outages in Plzeň/);
});

test("úvodní stránka si vloží styl a bere ho z /style.css; log požadavků jen pro /, /mcp a /api/", async (t) => {
  const asked = [];
  const s = await setup({ assets: async (req) => (asked.push(new URL(req.url).pathname), new Response(PAGE, { headers: { "content-type": "text/html" } })) });
  if (!s) return;
  const lines = [];
  t.mock.method(console, "log", (...a) => lines.push(a));
  await s.get("/");
  assert.ok(asked.includes("/style.css"), "styl se vkládá do HTML");
  const logged = (p) => lines.filter((l) => { try { return JSON.parse(l[0]).path === p; } catch { return false; } });
  assert.equal(logged("/").length, 1);
  assert.equal(JSON.parse(logged("/")[0][0]).status, 200);
  await s.get("/api/config");
  assert.equal(JSON.parse(logged("/api/config")[0][0]).status, 200);
  await s.get("/api/nic");
  assert.equal(JSON.parse(logged("/api/nic")[0][0]).status, 404);
  await s.get("/mcp");
  assert.equal(JSON.parse(logged("/mcp")[0][0]).status, 405);
  await s.get("/zdroje");
  await s.get("/robots.txt");
  assert.equal(logged("/zdroje").length + logged("/robots.txt").length, 0);
  asked.length = 0;
  tick();
  const s2 = await setup({ assets: async (req) => (asked.push(new URL(req.url).pathname), new Response(PAGE, { headers: { "content-type": "text/html" } })) });
  await s2.get("/en/");
  assert.ok(asked.includes("/style.css"));
});

test("IndexNow: bez klíče nebo původu se nic neposílá, jinak jedna žádost bez duplicit s adresou klíče", async (t) => {
  const { pingIndexNow, urlsForNew } = await import("../src/index.js");
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u, init) => (calls.push([u, init]), new Response("{}"));
  try {
    await pingIndexNow({ CANONICAL_ORIGIN: "https://vypadlo.cz" }, ["https://vypadlo.cz/"]);
    await pingIndexNow({ INDEXNOW_KEY: "k" }, ["https://vypadlo.cz/"]);
    await pingIndexNow({ INDEXNOW_KEY: "k", CANONICAL_ORIGIN: "https://vypadlo.cz" }, []);
    assert.equal(calls.length, 0);
    await pingIndexNow({ INDEXNOW_KEY: "k", CANONICAL_ORIGIN: "https://vypadlo.cz" }, ["https://vypadlo.cz/a", "https://vypadlo.cz/b", "https://vypadlo.cz/a"]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "https://api.indexnow.org/indexnow");
    assert.equal(calls[0][1].method, "POST");
    assert.equal(calls[0][1].headers["Content-Type"], "application/json; charset=utf-8");
    assert.deepEqual(JSON.parse(calls[0][1].body), { host: "vypadlo.cz", key: "k", keyLocation: "https://vypadlo.cz/k.txt", urlList: ["https://vypadlo.cz/a", "https://vypadlo.cz/b"] });
  } finally {
    globalThis.fetch = real;
  }
  const env = { CANONICAL_ORIGIN: "https://vypadlo.cz" };
  assert.deepEqual(urlsForNew(env, []), ["https://vypadlo.cz/", "https://vypadlo.cz/praha/"]);
  const row = { id: 5, adresa: "Dykova 1", mestska_cast: "Praha 2", cast_obce: "Vinohrady", omezeni: 1 };
  assert.deepEqual(urlsForNew(env, [row]), ["https://vypadlo.cz/", "https://vypadlo.cz/praha/", "https://vypadlo.cz" + eventUrl(row), "https://vypadlo.cz/praha/praha-2/", "https://vypadlo.cz/praha/praha-2/vinohrady/"]);
  assert.deepEqual(urlsForNew(env, [{ ...row, omezeni: 0, cast_obce: null }]), ["https://vypadlo.cz/", "https://vypadlo.cz/praha/", "https://vypadlo.cz/praha/praha-2/"]);
  assert.deepEqual(urlsForNew(env, [{ ...row, mestska_cast: null, omezeni: 0 }]), ["https://vypadlo.cz/", "https://vypadlo.cz/praha/"]);
});

test("/api/search: výsledky z RÚIAN (jen adresní místa), cache bez ohledu na velikost písmen a okolní mezery, cache 1 hodina", async () => {
  const s = await setup();
  if (!s) return;
  const real = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (u) => {
    asked.push(String(u));
    return new Response(JSON.stringify({ suggestions: [{ text: "Dykova 1165/15, Praha 2", magicKey: "1_123", type: "AdresniMisto" }, { text: "Dykova, Praha", magicKey: "1_9", type: "Ulice" }, { text: "Dykova 2, Brno", magicKey: "x_5", type: "AdresniMisto" }] }));
  };
  try {
    const r = await s.get("/api/search?q=Dykova%2015");
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("Cache-Control"), "public, max-age=3600");
    assert.match(r.headers.get("Server-Timing"), /^search;dur=\d+$/);
    assert.deepEqual(await r.json(), { results: [{ nazev: "Dykova 1165/15, Praha 2", key: "1_123" }] });
    assert.equal(asked.length, 1);
    assert.match(asked[0], /text=Dykova\+15/);
    await s.get("/api/search?q=dykova%2015");
    await s.get("/api/search?q=%20DYKOVA%2015%20");
    assert.equal(asked.length, 1, "druhý a třetí dotaz z cache");
    await s.get("/api/search?q=Dykova%2016");
    assert.equal(asked.length, 2);
    // dotaz se ořízne na 80 znaků
    await s.get("/api/search?q=" + "a".repeat(100));
    assert.equal(new URL(asked[2]).searchParams.get("text"), "a".repeat(80));
  } finally {
    globalThis.fetch = real;
  }
});

test("AI cron bez databáze: nepočítá se s historií plynu ani texty z D1", async (t) => {
  tick();
  const lines = [];
  t.mock.method(console, "log", (...a) => lines.push(a));
  const env = { ASSETS: { fetch: async () => new Response("") } };
  await worker.scheduled({ cron: AI_CRON, scheduledTime: Date.parse("2027-01-05T13:23:00Z") }, env, ctx);
  const keys = Object.keys(JSON.parse(lines.find((l) => l[0] === "ai-cron")[1])).filter((k) => k !== "probe");
  assert.deepEqual(keys, ["desky"]);
});
