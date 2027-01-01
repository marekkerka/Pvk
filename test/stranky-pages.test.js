// Testy SEO stránek (src/pages.js): přesné odkazy, escapování cizího textu, CS vs EN, okrajové případy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isLive, historySummary, relatedSection, placePage, prahaPage, eventPage, guidePage } from "../src/pages.js";
import { buildIndex } from "../src/places.js";

globalThis.fetch = async () => new Response("{}", { status: 503 });

const ORIGIN = "https://vypadlo.cz";
const NOW = Date.parse("2026-12-01T12:00:00Z");
const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();
const text = (res) => res.text();
const meta = (html, re) => html.match(re)?.[1];
const titleOf = (html) => meta(html, /<title>(.*?)<\/title>/s);
const descOf = (html) => meta(html, /<meta name="description" content="(.*?)">/s);
const h1Of = (html) => meta(html, /<h1>(.*?)<\/h1>/s);
const robotsOf = (html) => meta(html, /<meta name="robots" content="(.*?)">/);
const canonOf = (html) => meta(html, /<link rel="canonical" href="(.*?)">/);
const ldOf = (html) => JSON.parse(meta(html, /<script type="application\/ld\+json">(.*?)<\/script>/s))["@graph"];

const hav = (o = {}) => ({ id: "h1", adresa: "Bellušova 1800", castObce: "Stodůlky", mestskaCast: "Praha 13", upresneni: "", impactsUrl: null, supplyUrl: null, cisterny: [], ...o });
const mkIndex = (live = []) => buildIndex([{ mestska_cast: "Praha 13", cast_obce: "Stodůlky", n: 5, om: 2, last: "2026-11-01T00:00:00Z" }], live);
const data0 = (o = {}) => ({ generatedAt: "2026-12-01T12:00:00Z", havarie: [], planovane: [], extra: { tankers: [] }, ...o });
const planned = (o = {}) => ({ datum: "2026-12-05", od: "08:00", do: "14:00", cast: "Stodůlky", obvod: "Praha 13", nazev: "Oprava řadu", url: "https://www.pvk.cz/x?a=1&b=2", zruseno: false, ...o });

// ---------- isLive / historySummary ----------

test("isLive: musí být viděná v posledních 30 min A být v aktuálním přehledu (hranice přesně 30 min = už ne)", () => {
  const data = { havarie: [{ id: "a" }] };
  const mk = (ms) => ({ hkey: "a", last_seen: new Date(NOW - ms).toISOString() });
  assert.equal(isLive(mk(29 * 60000 + 59000), data, NOW), true);
  assert.equal(isLive(mk(30 * 60000), data, NOW), false);
  assert.equal(isLive(mk(31 * 60000), data, NOW), false);
  assert.equal(isLive(mk(0), { havarie: [{ id: "b" }] }, NOW), false);
  assert.equal(isLive(mk(0), { havarie: [] }, NOW), false);
  assert.equal(isLive(mk(0), {}, NOW), false);
  assert.equal(isLive(mk(0), undefined, NOW), false);
  assert.equal(isLive(mk(0), data, NOW), true);
});

test("isLive: výchozí 'teď' je skutečný čas", () => {
  const data = { havarie: [{ id: "a" }] };
  assert.equal(isLive({ hkey: "a", last_seen: iso(60000) }, data), true);
  assert.equal(isLive({ hkey: "a", last_seen: iso(3600000) }, data), false);
});

test("historySummary: počty, medián trvání jen z vyřešených s omezením a známým začátkem, řazení ulic", () => {
  const sbiraniOd = "2026-11-01T00:00:00Z";
  const H = 3600000;
  const t = (h) => new Date(Date.parse("2026-11-10T00:00:00Z") + h * H).toISOString();
  const rows = [
    { omezeni: 1, max_cisteren: 2, ulice: "Zelená", first_seen: t(0), last_seen: t(2), hkey: "1" }, // 2 h
    { omezeni: 1, max_cisteren: 0, ulice: "Zelená", first_seen: t(10), last_seen: t(14), hkey: "2" }, // 4 h
    { omezeni: 1, max_cisteren: 1, ulice: "Alfa", first_seen: t(20), last_seen: t(26), hkey: "3" }, // 6 h
    { omezeni: 1, max_cisteren: 0, ulice: "Beta", first_seen: t(30), last_seen: t(31), hkey: "live" }, // probíhá -> ne
    { omezeni: 0, max_cisteren: 0, ulice: null, first_seen: t(40), last_seen: t(90), hkey: "5" }, // bez omezení -> ne
    { omezeni: 1, max_cisteren: 0, ulice: "Alfa", first_seen: "2026-11-01T00:10:00Z", last_seen: "2026-11-01T09:00:00Z", hkey: "6" }, // začátek ~ start sběru -> neznámý
  ];
  const now = Date.parse(t(31)) + 60000;
  const s = historySummary(rows, { havarie: [{ id: "live" }] }, sbiraniOd, now);
  assert.equal(s.total, 6);
  assert.equal(s.omezeni, 5);
  assert.equal(s.cisterny, 2);
  assert.equal(s.median, 4);
  // Alfa 2×, Zelená 2× (shoda -> abecedně), Beta 1×
  assert.deepEqual(s.streets, [["Alfa", 2], ["Zelená", 2], ["Beta", 1]]);
});

test("historySummary: sudý počet = průměr prostředních, prázdné vstupy, bez data sběru, max 8 ulic", () => {
  const H = 3600000;
  const base = Date.parse("2026-11-10T00:00:00Z");
  const r = (i, dur) => ({ omezeni: 1, ulice: `U${i}`, first_seen: new Date(base + i * 100 * H).toISOString(), last_seen: new Date(base + i * 100 * H + dur * H).toISOString(), hkey: `k${i}` });
  const s4 = historySummary([r(0, 2), r(1, 4), r(2, 10), r(3, 20)], { havarie: [] }, null, base + 9999 * H);
  assert.equal(s4.median, 7);
  const s = historySummary([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => r(i, 1)), { havarie: [] }, null, base + 9999 * H);
  assert.equal(s.streets.length, 8);
  assert.deepEqual(s.streets.map((x) => x[0]), ["U0", "U1", "U2", "U3", "U4", "U5", "U6", "U7"]);
  assert.equal(historySummary([r(0, 3)], { havarie: [] }, null, base + 9999 * H).median, 3);
  const e = historySummary([], { havarie: [] }, null);
  assert.deepEqual(e, { total: 0, omezeni: 0, cisterny: 0, median: null, streets: [] });
  // hranice neznámého začátku: přesně 15 min po začátku sběru ještě neznámý, 16 min už známý
  const sb = "2026-11-01T00:00:00Z";
  const mk = (min) => ({ omezeni: 1, first_seen: new Date(Date.parse(sb) + min * 60000).toISOString(), last_seen: new Date(Date.parse(sb) + min * 60000 + 2 * H).toISOString(), hkey: "x" });
  assert.equal(historySummary([mk(15)], { havarie: [] }, sb, Date.parse(sb) + 99 * H).median, null);
  assert.equal(historySummary([mk(16)], { havarie: [] }, sb, Date.parse(sb) + 99 * H).median, 2);
});

// ---------- placePage ----------

const placeArgs = (o = {}) => {
  const data = o.data || data0();
  const index = o.index || mkIndex(data.havarie);
  return { origin: ORIGIN, hub: index.hubs.get("praha-13"), index, data, rows: [], sbiraniOd: "2026-11-01T00:00:00Z", links: new Map(), lang: "cs", ...o, data, index };
};
const place = async (o) => text(placePage(placeArgs(o)));

test("placePage CS: probíhající havárie s omezením – titulek, h1, popis, escapování, odkaz, cisterna", async () => {
  const h = hav({ adresa: "Bellušova <b>1800", upresneni: "x&y", impactsUrl: "https://pvk.cz/i", cisterny: [{ typ: "Rozvoz", adresa: "P13, Mohylová 5", instalovano: true, lat: 50.1, lon: 14.3, potvrzeno: true }] });
  const html = await place({ data: data0({ havarie: [h], planovane: [planned({ nazev: "Oprava <i>" })] }), links: new Map([["h1", "/udalost/1-x"]]) });
  assert.equal(titleOf(html), "Aktuální havárie a odstávky vody Praha 13 | vypadlo.cz");
  assert.equal(h1Of(html), "Praha 13: PVK hlásí 1 havárii s omezením dodávky vody");
  assert.equal(descOf(html), "Praha 13: kde neteče voda, kdy má být havárie opravená, kde stojí cisterna a jaké odstávky jsou v plánu. Historie havárií a upozornění na vaši adresu zdarma.");
  assert.match(html, /class="card place-status bad"/);
  assert.match(html, /#i-drop-off/);
  assert.match(html, /<a href="\/udalost\/1-x">Bellušova &lt;b&gt;1800<\/a> <span class="badge red">omezení dodávky<\/span> <span class="badge green">1× cisterna<\/span>/);
  assert.match(html, /<div class="meta">Stodůlky · x&amp;y<\/div>/);
  assert.doesNotMatch(html, /<b>1800/);
  assert.match(html, /<li>Mohylová 5 – na místě · <a href="https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=50\.1,14\.3&travelmode=walking" rel="noopener">navigovat<\/a><\/li>/);
  assert.match(html, /<h2>Probíhající havárie – Praha 13<\/h2>/);
  assert.match(html, /Aktualizováno 1\. 12\. 2026 13:00 · data PVK kontrolujeme každé 2 minuty/);
  assert.match(html, /data-share="Praha 13: PVK hlásí 1 havárii s omezením dodávky vody – vypadlo\.cz"/);
  assert.equal(robotsOf(html), "index, follow");
  assert.equal(canonOf(html), "https://vypadlo.cz/praha/praha-13/");
  assert.match(html, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/prague\/praha-13\/"/);
  assert.equal(ldOf(html)[0].dateModified, "2026-12-01T12:00:00Z");
});

test("placePage: bez odkazu na stránku havárie je adresa jen text; havárie bez omezení není 'omezení' a není v titulku", async () => {
  const html = await place({ data: data0({ havarie: [hav({ cisterny: [] })] }) });
  assert.match(html, /<h3>Bellušova 1800<\/h3>/);
  assert.doesNotMatch(html, /badge red/);
  assert.doesNotMatch(html, /badge green">\d+× cisterna/);
  assert.equal(h1Of(html), "Praha 13: PVK teď nehlásí žádnou havárii s omezením dodávky vody");
  assert.match(html, /class="card place-status ok"/);
  assert.match(html, /#i-check/);
});

test("placePage: probíhající havárie řazené tak, že s omezením jsou první; supplyUrl se počítá jako omezení", async () => {
  const data = data0({ havarie: [hav({ id: "a", adresa: "Aaa 1" }), hav({ id: "b", adresa: "Bbb 2", supplyUrl: "https://x" }), hav({ id: "c", adresa: "Ccc 3", impactsUrl: "https://y" })] });
  const html = await place({ data });
  const ia = html.indexOf("Aaa 1");
  assert.ok(html.indexOf("Bbb 2") < ia && html.indexOf("Ccc 3") < ia);
  assert.equal(h1Of(html), "Praha 13: PVK hlásí 2 havárie s omezením dodávky vody");
  assert.equal(titleOf(html), "Aktuální havárie a odstávky vody Praha 13 | vypadlo.cz");
});

test("placePage: skloňování počtu havárií (1 / 2–4 / 5+) a výčet max. 3 částí obce v titulku", async () => {
  const mk = (n) => Array.from({ length: n }, (_, i) => hav({ id: `h${i}`, impactsUrl: "u", castObce: ["Alfa", "Beta", "Gama", "Delta", "Alfa"][i % 5] }));
  const h5 = await place({ data: data0({ havarie: mk(5) }) });
  assert.equal(h1Of(h5), "Praha 13: PVK hlásí 5 havárií s omezením dodávky vody");
  assert.equal(titleOf(h5), "Aktuální havárie a odstávky vody Praha 13 | vypadlo.cz");
  const h4 = await place({ data: data0({ havarie: mk(4) }) });
  assert.equal(h1Of(h4), "Praha 13: PVK hlásí 4 havárie s omezením dodávky vody");
});

test("placePage: čtvrť (cast) – titulek bez výčtu částí, štítek 'Čtvrť (Praha 13)', jen havárie dané čtvrti, drobečky", async () => {
  const data = data0({ havarie: [hav({ id: "a", impactsUrl: "u", adresa: "Mohylová 5" }), hav({ id: "b", impactsUrl: "u", adresa: "Jinde 1", castObce: "Řeporyje" })] });
  const index = mkIndex(data.havarie);
  const cast = { slug: "stodulky", name: "Stodůlky" };
  const html = await place({ data, index, cast });
  assert.equal(titleOf(html), "Aktuální havárie a odstávky vody Stodůlky, Praha 13 | vypadlo.cz");
  assert.equal(h1Of(html), "Stodůlky (Praha 13): PVK hlásí 1 havárii s omezením dodávky vody");
  assert.match(html, /Mohylová 5/);
  assert.doesNotMatch(html, /Jinde 1/);
  assert.match(html, /<a href="\/praha\/praha-13\/">Praha 13<\/a> › <span aria-current="page">Stodůlky<\/span>/);
  assert.equal(canonOf(html), "https://vypadlo.cz/praha/praha-13/stodulky/");
  assert.doesNotMatch(html, /Části obce/);
  assert.match(html, /<h2>Probíhající havárie – Stodůlky<\/h2>/);
  const ld = ldOf(html);
  assert.equal(ld.find((n) => n["@type"] === "AdministrativeArea").name, "Stodůlky (Praha 13)");
  assert.deepEqual(ld.find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => [i.position, i.name, i.item]), [
    [1, "Mapa", "https://vypadlo.cz/"], [2, "Praha", "https://vypadlo.cz/praha/"], [3, "Praha 13", "https://vypadlo.cz/praha/praha-13/"], [4, "Stodůlky", "https://vypadlo.cz/praha/praha-13/stodulky/"],
  ]);
});

test("placePage: plánovaná výluka – titulek/h1 s nejbližší nezrušenou, zrušená se přeskočí a je označená", async () => {
  const data = data0({ planovane: [planned({ zruseno: true, datum: "2026-12-02", od: "07:00", do: "09:00" }), planned({ datum: "2026-12-07", od: "09:30", do: "15:00" })] });
  const html = await place({ data });
  assert.equal(titleOf(html), "Aktuální havárie a odstávky vody Praha 13 | vypadlo.cz");
  assert.equal(h1Of(html), "Praha 13: nejbližší plánovaná výluka pondělí 7. 12. 09:30–15:00");
  assert.match(html, /class="card place-status plan"/);
  assert.match(html, /#i-calendar/);
  assert.match(html, /<div class="item cancelled"><h3>středa 2\. 12\. 07:00–09:00 · Stodůlky\s+<span class="badge green">zrušeno<\/span>/);
  assert.match(html, /<div class="item"><h3>pondělí 7\. 12\. 09:30–15:00 · Stodůlky\s+<span class="badge blue">plánovaná výluka<\/span>/);
  assert.match(html, /<a href="https:\/\/www\.pvk\.cz\/x\?a=1&amp;b=2" rel="noopener">dotčené ulice na pvk\.cz<\/a>/);
});

test("placePage: jen zrušená výluka = stav 'bez poruch'; plánovaná výluka z jiné čtvrti se nezobrazí", async () => {
  const data = data0({ planovane: [planned({ zruseno: true }), planned({ cast: "Řeporyje", obvod: "Praha 13" }), planned({ cast: "Nikde", obvod: "Praha 5" })] });
  const html = await place({ data, cast: { slug: "stodulky", name: "Stodůlky" } });
  assert.equal(titleOf(html), "Aktuální havárie a odstávky vody Stodůlky, Praha 13 | vypadlo.cz");
  assert.match(html, /class="card place-status ok"/);
  assert.match(html, /class="item cancelled"/);
  assert.doesNotMatch(html, /Řeporyje|Nikde/);
  assert.doesNotMatch(html, /plánované výluky: /);
});

test("placePage: bez dat – klidný stav, prázdné seznamy, KPI s pomlčkou a 'začátkem sběru'", async () => {
  const html = await place({ sbiraniOd: null });
  assert.equal(titleOf(html), "Aktuální havárie a odstávky vody Praha 13 | vypadlo.cz");
  assert.equal(descOf(html), "Praha 13: kde neteče voda, kdy má být havárie opravená, kde stojí cisterna a jaké odstávky jsou v plánu. Historie havárií a upozornění na vaši adresu zdarma.");
  assert.match(html, /PVK teď v této oblasti žádnou havárii nehlásí\./);
  assert.match(html, /PVK teď pro tuto oblast žádnou plánovanou výluku neoznamuje\./);
  assert.match(html, /<strong>0<\/strong><span>havárií od začátku sběru<\/span>/);
  assert.match(html, /<strong>–<\/strong><span>medián trvání<\/span>/);
  assert.match(html, /Data sbíráme průběžně od spuštění\./);
  assert.doesNotMatch(html, /Cisterny s pitnou vodou/);
  assert.doesNotMatch(html, /Nejčastěji/);
  assert.equal(robotsOf(html), "index, follow");
});

test("placePage: historie – KPI, nejčastější ulice, max 20 položek, odkaz na havárii/článek, stav 'probíhá'", async () => {
  const live = hav({ id: "live", impactsUrl: "u" });
  const rows = Array.from({ length: 25 }, (_, i) => ({ id: 100 + i, hkey: `k${i}`, adresa: `Ulice${i} 1; jiná`, ulice: i < 3 ? "Hlavní" : `U${i}`, omezeni: i % 2, max_cisteren: i === 0 ? 1 : 0, mestska_cast: "Praha 13", cast_obce: i === 1 ? null : "Stodůlky", first_seen: "2026-11-10T08:00:00Z", last_seen: "2026-11-10T10:00:00Z" }));
  rows[0] = { ...rows[0], hkey: "live", last_seen: iso(1000), first_seen: "2026-11-10T08:00:00Z", vypadek_id: "77-abc" };
  const html = await place({ data: data0({ havarie: [live] }), rows });
  assert.equal((html.match(/<li><a href="\/udalost\//g) || []).length + (html.match(/<li><a href="\/vypadek\//g) || []).length, 20);
  assert.match(html, /<li><a href="\/vypadek\/77-abc">Ulice0 1<\/a> <span class="muted">· 10\. 11\. 2026 · Stodůlky · probíhá<\/span><\/li>/);
  assert.match(html, /<li><a href="\/udalost\/101-praha-13-ulice1-1">Ulice1 1<\/a> <span class="muted">· 10\. 11\. 2026 · omezení dodávky<\/span><\/li>/);
  assert.match(html, /<strong>25<\/strong><span>havárií od 1\. 11\. 2026<\/span>/);
  assert.match(html, /<strong>12<\/strong><span>s omezením dodávky<\/span>/);
  assert.match(html, /<strong>1<\/strong><span>s cisternou<\/span>/);
  assert.match(html, /<strong>Nejčastěji:<\/strong> Hlavní \(3\), U10 \(1\), U11 \(1\), U12 \(1\), U13 \(1\), U14 \(1\), U15 \(1\), U16 \(1\)<\/p>/);
  assert.match(html, /<strong>25<\/strong>/);
});

test("placePage: KPI – skloňování 'havárie/havárií' a 'incident/incidents'", async () => {
  const mkRows = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, hkey: `k${i}`, adresa: "A 1", first_seen: "2026-11-10T08:00:00Z", last_seen: "2026-11-10T09:00:00Z" }));
  for (const [n, cs, en] of [[1, "havárie", "incident"], [4, "havárie", "incidents"], [5, "havárií", "incidents"], [0, "havárií", "incidents"]]) {
    assert.match(await place({ rows: mkRows(n) }), new RegExp(`<strong>${n}</strong><span>${cs} od 1\\. 11\\. 2026`));
    assert.match(await place({ rows: mkRows(n), lang: "en" }), new RegExp(`<strong>${n}</strong><span>${en} since 1 Nov 2026`));
  }
});

test("placePage: medián trvání v KPI zformátovaný", async () => {
  const rows = [{ id: 1, hkey: "a", adresa: "A 1", omezeni: 1, first_seen: "2026-11-10T08:00:00Z", last_seen: "2026-11-10T13:30:00Z" }];
  assert.match(await place({ rows }), /<strong>5,5 h<\/strong><span>medián trvání<\/span>/);
  assert.match(await place({ rows, lang: "en" }), /<strong>5\.5 h<\/strong><span>median duration<\/span>/);
});

test("placePage: robots noindex jen pro prázdnou čtvrť; hub nebo čtvrť s daty/historií se indexují", async () => {
  const cast = { slug: "stodulky", name: "Stodůlky" };
  assert.equal(robotsOf(await place({ cast })), "noindex, follow");
  assert.equal(robotsOf(await place({})), "index, follow");
  const row = { id: 1, hkey: "a", adresa: "A 1", first_seen: "2026-11-10T08:00:00Z", last_seen: "2026-11-10T09:00:00Z" };
  assert.equal(robotsOf(await place({ cast, rows: [row] })), "index, follow");
  assert.equal(robotsOf(await place({ cast, data: data0({ havarie: [hav()] }) })), "index, follow");
  assert.equal(robotsOf(await place({ cast, data: data0({ planovane: [planned()] }) })), "index, follow");
});

test("placePage: části obce seřazené podle počtu, pak abecedně; 'ostatní městské části' bez aktuální a bez nečíslovaných", async () => {
  const index = buildIndex([
    { mestska_cast: "Praha 13", cast_obce: "Zličín", n: 2, om: 0 },
    { mestska_cast: "Praha 13", cast_obce: "Řeporyje", n: 9, om: 0 },
    { mestska_cast: "Praha 13", cast_obce: "Stodůlky", n: 2, om: 0 },
    { mestska_cast: "Středočeský kraj", cast_obce: null, n: 1, om: 0 },
  ]);
  const html = await place({ index });
  const links = html.match(/<p class="links">(<a href="\/praha\/praha-13\/.*?)<\/p>/)[1];
  assert.equal(links, '<a href="/praha/praha-13/reporyje/">Řeporyje</a> <span class="muted">(9)</span> · <a href="/praha/praha-13/stodulky/">Stodůlky</a> <span class="muted">(2)</span> · <a href="/praha/praha-13/zlicin/">Zličín</a> <span class="muted">(2)</span>');
  const other = html.match(/<h2>Další městské části<\/h2><p class="links">(.*?)<\/p>/)[1];
  assert.doesNotMatch(other, /Praha 13/);
  assert.match(other, /^<a href="\/praha\/praha-1\/">Praha 1<\/a> <a href="\/praha\/praha-2\/">Praha 2<\/a>/);
  assert.doesNotMatch(other, /Středočeský/);
});

test("placePage: cisterny jen z dané části; 'na cestě' a bez souřadnic bez odkazu navigace; cizí obvod se nezobrazí", async () => {
  const data = data0({
    havarie: [
      hav({ id: "a", cisterny: [{ typ: "x", adresa: "P13, Cesta 1", instalovano: false, lat: null }] }),
      hav({ id: "b", mestskaCast: "Praha 5", castObce: "Smíchov", cisterny: [{ typ: "x", adresa: "Cizí 9", instalovano: true, lat: 1, lon: 2 }] }),
    ],
    extra: { tankers: [{ typ: "x", adresa: "Mimo 3", instalovano: true, lat: 1, lon: 2 }] },
  });
  const html = await place({ data });
  assert.match(html, /<li>Cesta 1 – na cestě<\/li>/);
  assert.doesNotMatch(html, /Cizí 9|Mimo 3/);
  assert.match(await place({ data, lang: "en" }), /<li>Cesta 1 – on the way<\/li>/);
});

test("placePage EN: texty, adresy, 'Prague 13', odkazy /en/", async () => {
  const h = hav({ impactsUrl: "u", cisterny: [{ typ: "x", adresa: "A 1", instalovano: true, lat: 1, lon: 2 }] });
  const data = data0({ havarie: [h], planovane: [planned({ datum: "2026-12-05" })] });
  const html = await place({ data, lang: "en", links: new Map([["h1", "/en/incident/1-x"]]) });
  assert.equal(titleOf(html), "Water outages in Prague 13 – current and planned | vypadlo.cz");
  assert.equal(h1Of(html), "Prague 13: PVK reports 1 incident affecting the water supply");
  assert.equal(descOf(html), "Prague 13: where the water is off, when it should be back, where the tankers are and what shutdowns are planned. Incident history and free alerts for your address.");
  assert.match(html, /<html lang="en">/);
  assert.equal(canonOf(html), "https://vypadlo.cz/en/prague/praha-13/");
  assert.match(html, /hreflang="cs" href="https:\/\/vypadlo\.cz\/praha\/praha-13\/"/);
  assert.match(html, /<a href="\/en\/">Map<\/a> › <a href="\/en\/prague\/">Prague<\/a> › <span aria-current="page">Prague 13<\/span>/);
  assert.match(html, /aria-label="Breadcrumb"/);
  assert.match(html, /Updated 1 Dec 2026, 13:00 · PVK data checked every 2 minutes/);
  assert.match(html, /<h2>Current incidents – Prague 13<\/h2>/);
  assert.match(html, /<span class="badge red">supply affected<\/span> <span class="badge green">1× tanker<\/span>/);
  assert.match(html, /Saturday 5 Dec 08:00–14:00 · Stodůlky\s+<span class="badge blue">planned shutdown<\/span>/);
  assert.match(html, /affected streets on pvk\.cz \(Czech\)/);
  assert.match(html, /<a href="\/en\/statistics">Outage statistics →<\/a>/);
  assert.match(html, /<a href="\/en\/no-water-what-to-do">Full guide →<\/a>/);
  assert.match(html, /<a href="\/en\/prague\/praha-1\/">Prague 1<\/a>/);
  assert.match(html, /<form class="search-mini" action="\/en\/"/);
  assert.match(html, /rel="noopener">directions<\/a>/);
  assert.match(html, /Stodůlky<\/a> <span class="muted">\(5\)<\/span>/);
  assert.match(html, /href="\/en\/prague\/praha-13\/stodulky\/"/);
});

test("placePage: elektřina v okolí – titulek 'vody a proudu', probíhající odstávka proudu přebije 'bez poruch'", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-01T12:00:00Z") }); // rok se u letošních dat nevypisuje – pevné hodiny
  const eRow = (o = {}) => ({ id: 5, utility: "elektrina", kind: "planovana", status: "planovana", place: "Stodůlky", obec: "Praha", start: "2026-12-10T08:00", end_est: "2026-12-10T12:00", first_seen: "2026-12-01T00:00:00Z", ...o });
  const plain = await place({ otherRows: [eRow()] });
  assert.equal(titleOf(plain), "Aktuální havárie vody a výpadky proudu Praha 13 | vypadlo.cz");
  const run = await place({ otherRows: [eRow({ status: "probiha" })] });
  assert.equal(titleOf(run), "Aktuální havárie vody a výpadky proudu Praha 13 | vypadlo.cz");
  assert.match(run, /<h2>Proud a teplo – Praha 13<\/h2>/);
  assert.match(run, /<li class="row out">/);
  assert.match(run, /#i-bolt/);
  assert.match(run, /<div class="row-when meta">probíhá<\/div>/);
  assert.match(plain, /<li class="row plan">/);
  assert.match(plain, /<div class="row-when meta">10\. 12\. 08:00 – 10\. 12\. 12:00<\/div>/);
  assert.match(plain, /<a href="\/vypadky-proudu">Výpadky proudu<\/a> · <a href="\/vypadky-tepla">Výpadky tepla<\/a>/);
  const en = await place({ otherRows: [eRow({ status: "probiha" })], lang: "en" });
  assert.equal(titleOf(en), "Water and power outages in Prague 13 – current and planned | vypadlo.cz");
  assert.match(en, /<a href="\/en\/power-outages">Power outages<\/a> · <a href="\/en\/heating-outages">Heating outages<\/a>/);
  const enPlain = await place({ otherRows: [eRow()], lang: "en" });
  assert.equal(titleOf(enPlain), "Water and power outages in Prague 13 – current and planned | vypadlo.cz");
  // teplo: ikona plamene a titulek se o proudu nezmiňuje
  const teplo = await place({ otherRows: [eRow({ utility: "teplo" })] });
  assert.match(teplo, /#i-flame/);
  assert.equal(titleOf(teplo), "Aktuální havárie a odstávky vody Praha 13 | vypadlo.cz");
  // jiný titulek (plánovaná výluka) také přepíše úvod
  const pl = await place({ otherRows: [eRow()], data: data0({ planovane: [planned()] }) });
  assert.match(titleOf(pl), /^Aktuální havárie vody a výpadky proudu Praha 13 \|/);
  const havRun = await place({ otherRows: [eRow({ status: "probiha" })], data: data0({ havarie: [hav({ impactsUrl: "u" })] }) });
  assert.match(titleOf(havRun), /^Aktuální havárie vody a výpadky proudu Praha 13 \|/);
});

test("placePage: řádek proudu bez časů má otazníky, text z DB je escapovaný", async () => {
  const row = { id: 9, utility: "elektrina", kind: "planovana", status: "planovana", place: "<script>x</script>", obec: "Praha", start: null, end_est: null, first_seen: "2026-12-01T00:00:00Z" };
  const html = await place({ otherRows: [row] });
  assert.match(html, /<div class="row-when meta">\? – \?<\/div>/);
  assert.doesNotMatch(html, /<script>x/);
});

// ---------- prahaPage ----------

const praha = (o = {}) => {
  const data = o.data || data0();
  return text(prahaPage({ origin: ORIGIN, index: o.index || mkIndex(data.havarie), data, links: o.links || new Map(), lang: o.lang || "cs" }));
};

test("prahaPage CS: tabulka obvodů s počty, 'bez poruch' vs 'N× omezení', plánované bez zrušených, odkazy", async () => {
  const data = data0({
    havarie: [hav({ id: "a", impactsUrl: "u" }), hav({ id: "b", supplyUrl: "u", adresa: "Druhá 2" }), hav({ id: "c", adresa: "Bez omezení 3" })],
    planovane: [planned(), planned({ zruseno: true }), planned({ cast: "Stodůlky", datum: "2026-12-06" })],
  });
  const html = await praha({ data, links: new Map([["a", "/udalost/1-a"]]) });
  assert.equal(titleOf(html), "Aktuální havárie vody Praha – přehled podle městských částí | vypadlo.cz");
  assert.equal(h1Of(html), "Havárie a odstávky vody v Praze podle městských částí");
  assert.equal(descOf(html), "Přehled havárií, výpadků a plánovaných odstávek vody ve všech městských částech Prahy. Aktuální stav, cisterny a historie.");
  assert.match(html, /Aktualizováno 1\. 12\. 2026 13:00 · PVK teď hlásí 2 havárie s omezením dodávky vody\./);
  assert.match(html, /<tr><td><a href="\/praha\/praha-13\/">Praha 13<\/a><\/td><td><span class="badge red">2× omezení<\/span><\/td><td>2<\/td><td>5<\/td><\/tr>/);
  assert.match(html, /<tr><td><a href="\/praha\/praha-1\/">Praha 1<\/a><\/td><td><span class="muted">bez poruch<\/span><\/td><td>–<\/td><td>0<\/td><\/tr>/);
  assert.ok(html.indexOf(">Praha 2<") < html.indexOf(">Praha 10<") && html.indexOf(">Praha 10<") < html.indexOf(">Praha 22<"));
  assert.match(html, /<th>Městská část<\/th><th>Teď<\/th><th>Plánované<\/th><th>Havárie celkem<\/th>/);
  assert.match(html, /<h2>Právě teď s omezením dodávky<\/h2>/);
  assert.match(html, /<a href="\/udalost\/1-a">Bellušova 1800<\/a>/);
  assert.match(html, /<h3>Druhá 2 /);
  assert.doesNotMatch(html, /Bez omezení 3/);
  assert.match(html, /<h2>Plánované výluky v Praze<\/h2>/);
  assert.equal((html.match(/class="item cancelled"/g) || []).length, 1);
  assert.equal(canonOf(html), "https://vypadlo.cz/praha/");
  assert.match(html, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/prague\/"/);
  assert.equal(robotsOf(html), "index, follow");
  assert.equal(ldOf(html)[0].dateModified, "2026-12-01T12:00:00Z");
});

test("prahaPage: klid – bez sekcí 'právě teď' a 'plánované', titulek bez počtu; planovane chybí = bez pádu", async () => {
  const html = await praha({ data: { generatedAt: "2026-12-01T12:00:00Z" } });
  assert.equal(titleOf(html), "Aktuální havárie vody Praha – přehled podle městských částí | vypadlo.cz");
  assert.match(html, /PVK teď hlásí 0 havárií s omezením dodávky vody\./);
  assert.doesNotMatch(html, /Právě teď s omezením|Plánované výluky v Praze/);
  assert.equal((html.match(/bez poruch/g) || []).length, 22);
  assert.match(html, /<td>0<\/td><\/tr>/);
  assert.doesNotMatch(await praha({ data: data0({ planovane: [] }) }), /Plánované výluky v Praze/);
});

test("prahaPage EN", async () => {
  const data = data0({ havarie: [hav({ impactsUrl: "u" })], planovane: [planned()] });
  const html = await praha({ data, lang: "en", links: new Map([["h1", "/en/incident/1-a"]]) });
  assert.equal(titleOf(html), "Water outages in Prague today – current and planned, by district | vypadlo.cz");
  assert.equal(h1Of(html), "Water outages and shutdowns in Prague by district");
  assert.match(html, /PVK reports 1 incident affecting the water supply right now\./);
  assert.match(html, /<tr><td><a href="\/en\/prague\/praha-13\/">Prague 13<\/a><\/td><td><span class="badge red">1× affected<\/span><\/td><td>1<\/td><td>5<\/td><\/tr>/);
  assert.match(html, /<span class="muted">no incidents<\/span>/);
  assert.match(html, /<th>District<\/th><th>Now<\/th><th>Planned<\/th><th>Incidents total<\/th>/);
  assert.match(html, /<h2>Affecting the supply right now<\/h2>/);
  assert.match(html, /<h2>Planned shutdowns in Prague<\/h2>/);
  assert.equal(canonOf(html), "https://vypadlo.cz/en/prague/");
  assert.match(html, /hreflang="cs" href="https:\/\/vypadlo\.cz\/praha\/"/);
  assert.match(html, /<meta name="description" content="Water incidents, outages and planned shutdowns in every district of Prague\. Current status, water tankers and history\.">/);
  assert.match(html, /<a href="\/en\/">Map<\/a> › <span aria-current="page">Prague<\/span>/);
});

// ---------- relatedSection ----------

test("relatedSection: probíhající vs. dřívější, název oblasti, odkaz na obvod, escapování, EN", () => {
  const data = { havarie: [{ id: "live" }] };
  const live = { id: 2, hkey: "live", adresa: "Živá <1>", first_seen: iso(3600000), last_seen: iso(1000) };
  const old = { id: 1, hkey: "old", adresa: "Stará 2", first_seen: "2026-11-02T08:00:00Z", last_seen: "2026-11-02T12:00:00Z", vypadek_id: "55-x" };
  const row = { cast_obce: "Stodů<lky", mestska_cast: "Praha 13" };
  const cs = relatedSection("cs", row, [live, old], data, "praha-13");
  assert.match(cs, /<h2>Další probíhající havárie – Stodů&lt;lky<\/h2>/);
  assert.match(cs, /Živá &lt;1&gt;/);
  assert.match(cs, /<h3 style="margin-top:16px">Dřívější havárie \(vyřešené\)<\/h3><ul class="hist"><li><a href="\/vypadek\/55-x">Stará 2<\/a>/);
  assert.match(cs, /<p style="margin-top:12px"><a href="\/praha\/praha-13\/">Vše pro Praha 13 →<\/a><\/p>/);
  assert.ok(cs.indexOf("Živá") < cs.indexOf("Stará"));
  const en = relatedSection("en", { mestska_cast: "Praha 13" }, [old], data, "praha-13");
  assert.match(en, /<h2>Other ongoing incidents – Prague 13<\/h2>/);
  assert.match(en, /No other incident is ongoing here right now\./);
  assert.match(en, /Earlier incidents \(resolved\)/);
  assert.match(en, /<a href="\/en\/prague\/praha-13\/">All for Prague 13 →<\/a>/);
  assert.match(en, /<a href="\/en\/outage\/55-x">Stará 2<\/a>/);
  // jen probíhající: žádné "Dřívější"; bez městské části žádný odkaz a oblast "okolí"
  const onlyLive = relatedSection("cs", {}, [live], data, "");
  assert.doesNotMatch(onlyLive, /Dřívější|Vše pro/);
  assert.match(onlyLive, /– okolí<\/h2>/);
  assert.match(relatedSection("en", {}, [live], data, ""), /– nearby<\/h2>/);
  assert.match(relatedSection("cs", { mestska_cast: "Praha 5" }, [live], data, "praha-5"), /– Praha 5<\/h2>/);
});

// ---------- eventPage ----------

const evRow = (o = {}) => ({ id: 42, hkey: "h1", adresa: "Bellušova 1800; Další", cast_obce: "Stodůlky", mestska_cast: "Praha 13", omezeni: 1, max_cisteren: 0, upresneni: null, lat: 50.04, first_seen: "2026-11-10T08:00:00Z", last_seen: "2026-11-10T12:00:00Z", ...o });
const event = (o = {}) => text(eventPage({ origin: ORIGIN, row: evRow(), log: [], data: data0(), related: [], links: new Map(), lang: "cs", ...o }));

test("eventPage CS: vyřešená havárie – titulek, popis, status, časová osa, noindex logika, drobečky, JSON-LD", async () => {
  const log = [
    { at: "2026-11-10T08:00:00Z", typ: "zacatek", text: "Havárie se objevila." },
    { at: "2026-11-10T09:00:00Z", typ: "upresneni", text: "Upřesnění PVK: <b>oprava</b>" },
  ];
  const html = await event({ log });
  assert.equal(titleOf(html), "Havárie vody Praha 13 – Bellušova 1800 (10. 11. 2026) – vyřešeno | vypadlo.cz");
  assert.equal(descOf(html), "Bellušova 1800, Stodůlky, Praha 13: havárie vody od 10. 11. 2026 09:00. Vyřešeno, trvala asi 4 h. Průběh, cisterny a upozornění.");
  assert.equal(h1Of(html), "Havárie vody: Bellušova 1800, Stodůlky, Praha 13");
  assert.match(html, /<strong>Vyřešeno – z přehledu PVK zmizela 10\. 11\. 2026 13:00<\/strong>/);
  assert.match(html, /class="card place-status ok"/);
  assert.match(html, /#i-check/);
  assert.match(html, /Poprvé v přehledu PVK 10\. 11\. 2026 09:00 · trvala asi 4 h/);
  assert.doesNotMatch(html, /Zkontrolovat moji adresu/);
  assert.doesNotMatch(html, /Co dělat teď/);
  assert.equal(robotsOf(html), "index, follow");
  assert.equal(canonOf(html), "https://vypadlo.cz/udalost/42-praha-13-bellusova-1800");
  assert.match(html, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/incident\/42-praha-13-bellusova-1800"/);
  // osa: nejnovější nahoře, přidaný konec, escapování
  const tl = html.match(/<ol class="timeline">(.*?)<\/ol>/s)[1];
  const items = [...tl.matchAll(/<li><time datetime="(.*?)">(.*?)<\/time> (.*?)<\/li>/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(items, [
    ["2026-11-10T12:00:00Z", "10. 11. 2026 13:00", "Havárie zmizela z přehledu PVK – dodávka by měla být obnovena."],
    ["2026-11-10T09:00:00Z", "10. 11. 2026 10:00", "Upřesnění PVK: &lt;b&gt;oprava&lt;/b&gt;"],
    ["2026-11-10T08:00:00Z", "10. 11. 2026 09:00", "Havárie se objevila."],
  ]);
  const ld = ldOf(html);
  assert.deepEqual(ld.find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => i.name), ["Mapa", "Praha", "Praha 13", "Stodůlky", "Bellušova 1800"]);
  assert.equal(ld[0].dateModified, "2010-11-10T12:00:00Z".replace("2010", "2026"));
  assert.match(html, /<a rel="nofollow" href="\/\?q=Bellu%C5%A1ova%201800">Zobrazit na mapě<\/a>/);
});

test("eventPage: robots noindex pro havárii bez omezení; vyřešená bez max_cisteren nemá 'Cisterny:' v popisu", async () => {
  const html = await event({ row: evRow({ omezeni: 0 }) });
  assert.equal(robotsOf(html), "noindex, follow");
  assert.doesNotMatch(descOf(html), /Cisterny/);
  assert.match(descOf(await event({ row: evRow({ max_cisteren: 2 }) })), / Cisterny: 2\. Průběh/);
});

test("eventPage CS: probíhající s omezením – cisterny z aktuálních dat, odkaz na dotčené adresy, výzva ke kontrole, 'co dělat'", async () => {
  const h = hav({ id: "h1", impactsUrl: "https://pvk.cz/dotcene?a=1&b=2", cisterny: [{ typ: "x", adresa: "P13, Mohylová 5", instalovano: false, lat: 50.1, lon: 14.3 }, { typ: "x", adresa: "Bez gps 2", instalovano: true }] });
  const row = evRow({ last_seen: iso(1000), upresneni: "Oprava <řadu>", max_cisteren: 2 });
  const html = await event({ row, data: data0({ havarie: [h] }) });
  assert.equal(titleOf(html), "Havárie vody Praha 13 – Bellušova 1800 (10. 11. 2026) | vypadlo.cz");
  assert.match(descOf(html), /havárie vody od 10\. 11\. 2026 09:00\. Stále probíhá\. Cisterny: 2\. Průběh/);
  assert.match(html, /<strong>Probíhá – PVK hlásí omezení dodávky vody<\/strong>/);
  assert.match(html, /class="card place-status bad"/);
  assert.match(html, /#i-drop-off/);
  assert.match(html, / · Oprava &lt;řadu&gt;<\/p>/);
  assert.doesNotMatch(html, /trvala asi/);
  assert.match(html, /<a href="https:\/\/pvk\.cz\/dotcene\?a=1&amp;b=2" rel="noopener">Dotčené adresy na pvk\.cz<\/a>/);
  assert.match(html, /<a class="btn" rel="nofollow" href="\/\?q=Bellu%C5%A1ova">Zkontrolovat moji adresu a zapnout upozornění<\/a>/);
  assert.match(html, /<li>Mohylová 5 – na cestě · <a href="https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=50\.1,14\.3&travelmode=walking" rel="noopener">navigovat<\/a><\/li><li>Bez gps 2 – na místě<\/li>/);
  assert.match(html, /<h2>Co dělat teď<\/h2>/);
  assert.match(html, /data-share="Bellušova 1800: Probíhá – PVK hlásí omezení dodávky vody"/);
  assert.equal(ldOf(html)[0].dateModified, "2026-12-01T12:00:00Z");
  // probíhající bez omezení
  const noOm = await event({ row: evRow({ omezeni: 0, last_seen: iso(1000) }), data: data0({ havarie: [hav()] }) });
  assert.match(noOm, /<strong>Probíhá – havárie bez hlášeného omezení dodávky<\/strong>/);
  assert.match(noOm, /class="card place-status plan"/);
  assert.match(noOm, /#i-wrench/);
  assert.doesNotMatch(noOm, /Dotčené adresy/);
  assert.doesNotMatch(noOm, /Cisterny s pitnou/);
});

test("eventPage: chybějící pole – bez městské části a lat, bez cast_obce", async () => {
  const row = evRow({ mestska_cast: null, cast_obce: null, lat: null, adresa: "Dlouhá 5" });
  const html = await event({ row });
  assert.equal(titleOf(html), "Havárie vody Praha – Dlouhá 5 (10. 11. 2026) – vyřešeno | vypadlo.cz");
  assert.equal(h1Of(html), "Havárie vody: Dlouhá 5");
  assert.doesNotMatch(html, /Zobrazit na mapě/);
  assert.deepEqual(ldOf(html).find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => i.name), ["Mapa", "Praha", "Dlouhá 5"]);
  // část obce bez městské části se do drobenky nedostane
  const only = await event({ row: evRow({ mestska_cast: null }) });
  assert.deepEqual(ldOf(only).find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => i.name), ["Mapa", "Praha", "Bellušova 1800"]);
  assert.match(h1Of(only), /Bellušova 1800, Stodůlky$/);
});

test("eventPage: s navázaným článkem a související havárie", async () => {
  const rel = [{ id: 7, hkey: "zzz", adresa: "Jiná 3", first_seen: "2026-11-01T08:00:00Z", last_seen: "2026-11-01T10:00:00Z" }];
  const html = await event({ related: rel });
  assert.match(html, /<h2>Další probíhající havárie – Stodůlky<\/h2>/);
  assert.match(html, /<a href="\/udalost\/7-praha-jina-3">Jiná 3<\/a>/);
  assert.match(html, /<a href="\/praha\/praha-13\/">Vše pro Praha 13 →<\/a>/);
  assert.doesNotMatch(await event({ related: [] }), /Další probíhající/);
});

test("eventPage EN: překlad časové osy podle typu, upřesnění, stavy, Prague 13", async () => {
  const log = [
    { at: "2026-11-10T08:00:00Z", typ: "zacatek", text: "cs" },
    { at: "2026-11-10T08:30:00Z", typ: "omezeni", text: "cs" },
    { at: "2026-11-10T09:00:00Z", typ: "nzv", text: "cs" },
    { at: "2026-11-10T09:30:00Z", typ: "cisterny", text: "cs" },
    { at: "2026-11-10T10:00:00Z", typ: "upresneni", text: "Upřesnění PVK:   oprava řadu" },
    { at: "2026-11-10T10:30:00Z", typ: "neznamy", text: "Český text" },
  ];
  const html = await event({ lang: "en", log });
  assert.equal(titleOf(html), "Water incident Prague 13 – Bellušova 1800 (10 Nov 2026) – resolved | vypadlo.cz");
  assert.equal(descOf(html), "Bellušova 1800, Stodůlky, Prague 13: water incident since 10 Nov 2026, 09:00. Resolved after about 4 h. Timeline, tankers and alerts.");
  assert.equal(h1Of(html), "Water incident: Bellušova 1800, Stodůlky, Prague 13");
  assert.match(html, /<strong>Resolved – removed from the PVK list on 10 Nov 2026, 13:00<\/strong>/);
  assert.match(html, /First listed by PVK 10 Nov 2026, 09:00 · lasted about 4 h/);
  const texts = [...html.match(/<ol class="timeline">(.*?)<\/ol>/s)[1].matchAll(/<\/time> (.*?)<\/li>/g)].map((m) => m[1]);
  assert.deepEqual(texts, [
    "The incident disappeared from the PVK list – supply should be restored.",
    "Český text",
    "PVK note: oprava řadu",
    "Water tanker(s) on site.",
    "PVK provides alternative drinking-water supply.",
    "PVK reports the water supply is affected.",
    "The incident appeared in the PVK list.",
  ]);
  assert.equal(canonOf(html), "https://vypadlo.cz/en/incident/42-praha-13-bellusova-1800");
  assert.match(html, /<a href="\/en\/prague\/praha-13\/">Prague 13<\/a>/);
  assert.match(html, /<a rel="nofollow" href="\/en\/\?q=Bellu%C5%A1ova%201800">Show on the map<\/a>/);
  const liveEn = await event({ lang: "en", row: evRow({ last_seen: iso(1000), max_cisteren: 1 }), data: data0({ havarie: [hav({ impactsUrl: "https://x", cisterny: [{ typ: "x", adresa: "A 1", instalovano: true }] })] }) });
  assert.match(liveEn, /<strong>Ongoing – PVK reports the water supply is affected<\/strong>/);
  assert.match(liveEn, /Still ongoing\. Tankers: 1\. Timeline/);
  assert.match(liveEn, /<a href="https:\/\/x" rel="noopener">Affected addresses on pvk\.cz \(Czech\)<\/a>/);
  assert.match(liveEn, /Check my address and get alerts/);
  assert.match(liveEn, /<h2>What to do now<\/h2>/);
  assert.match(liveEn, /<li>A 1 – on site<\/li>/);
  assert.match(liveEn, /Bring clean containers\. A “Rozvoz” tanker/);
});

// ---------- guidePage ----------

const guide = (o = {}) => text(guidePage({ origin: ORIGIN, data: data0(), links: new Map(), lang: "cs", ...o }));

test("guidePage CS: klid vs. aktuální havárie (max 4, odkazy, název místa), pevné texty a odkazy", async () => {
  const calm = await guide();
  assert.match(calm, /<p>Právě teď v Praze PVK nehlásí žádnou havárii s omezením dodávky vody\.<\/p>/);
  assert.equal(titleOf(calm), "Neteče voda? Co dělat, kam volat a kde je cisterna | vypadlo.cz");
  assert.equal(h1Of(calm), "Neteče voda? Co dělat krok za krokem");
  assert.equal(canonOf(calm), "https://vypadlo.cz/netece-voda-co-delat");
  assert.match(calm, /hreflang="en" href="https:\/\/vypadlo\.cz\/en\/no-water-what-to-do"/);
  assert.match(calm, /<a href="tel:840111112">840 111 112<\/a> \(nonstop\)/);
  assert.match(calm, /<h2>5\. Když voda znovu teče<\/h2>/);
  assert.match(calm, /<a href="\/praha\/">přehledu Prahy<\/a>/);
  assert.deepEqual(ldOf(calm).find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => [i.name, i.item]), [["Mapa", "https://vypadlo.cz/"], ["Neteče voda – co dělat", "https://vypadlo.cz/netece-voda-co-delat"]]);
  const hs = [
    hav({ id: "a", adresa: "Lovosická 12, Praha", castObce: "Prosek", impactsUrl: "u" }),
    hav({ id: "b", adresa: "Mohylová 5/7", castObce: null, mestskaCast: "Praha 13", supplyUrl: "u" }),
    hav({ id: "c", adresa: "Bez omezení 1" }),
    hav({ id: "d", adresa: "<Zlá> 9", castObce: "A&B", impactsUrl: "u", mestskaCast: "Praha 5" }),
    hav({ id: "e", adresa: "Čtvrtá 4", castObce: "X", impactsUrl: "u" }),
    hav({ id: "f", adresa: "Pátá 5", castObce: "Y", impactsUrl: "u" }),
  ];
  const html = await guide({ data: data0({ havarie: hs }), links: new Map([["a", "/udalost/1-a"]]) });
  assert.match(html, /<p>Právě teď v Praze PVK hlásí <strong>5 havárií s omezením dodávky vody<\/strong>: <a href="\/udalost\/1-a">Lovosická \(Prosek\)<\/a>, <a href="\/praha\/praha-13\/">Mohylová \(Praha 13\)<\/a>, <a href="\/praha\/praha-5\/">&lt;Zlá&gt; \(A&amp;B\)<\/a>, <a href="\/praha\/praha-13\/">Čtvrtá \(X\)<\/a>\.<\/p>/);
  assert.doesNotMatch(html, /Pátá/);
  assert.doesNotMatch(html, /Bez omezení/);
});

test("guidePage: pvkPlace – ulice bez čísla, jen část nebo jen ulice, 1 havárie v jednotném čísle", async () => {
  const one = await guide({ data: data0({ havarie: [hav({ id: "a", adresa: "Nad Lesem, Praha", castObce: null, mestskaCast: null, impactsUrl: "u" })] }) });
  assert.match(one, /PVK hlásí <strong>1 havárii s omezením dodávky vody<\/strong>: <a href="\/praha\/\/">Nad Lesem<\/a>\.<\/p>/);
  const onlyPart = await guide({ data: data0({ havarie: [hav({ id: "a", adresa: "", castObce: "Prosek", impactsUrl: "u" })] }) });
  assert.match(onlyPart, /<a href="\/praha\/praha-13\/">Prosek<\/a>\.<\/p>/);
  const two = await guide({ data: data0({ havarie: [hav({ id: "a", impactsUrl: "u" }), hav({ id: "b", impactsUrl: "u", adresa: "Druhá 2" })] }) });
  assert.match(two, /<strong>2 havárie s omezením dodávky vody<\/strong>/);
});

test("guidePage EN", async () => {
  const data = data0({ havarie: [hav({ id: "a", adresa: "Lovosická 12", castObce: null, mestskaCast: "Praha 10", impactsUrl: "u" })] });
  const html = await guide({ lang: "en", data });
  assert.match(html, /<p>Right now PVK reports <strong>1 incident affecting the water supply in Prague<\/strong>: <a href="\/en\/prague\/praha-10\/">Lovosická \(Prague 10\)<\/a>\.<\/p>/);
  assert.equal(titleOf(html), "No water? What to do, who to call and where to find a tanker | vypadlo.cz");
  assert.equal(canonOf(html), "https://vypadlo.cz/en/no-water-what-to-do");
  assert.match(html, /<h1>No water\? What to do, step by step<\/h1>/);
  assert.match(html, /in Prague it is PVK <a href="tel:840111112">840 111 112<\/a> \(24\/7\)/);
  assert.match(html, /<a href="\/en\/prague\/">Prague overview<\/a>/);
  assert.match(await guide({ lang: "en" }), /Right now PVK reports no incident affecting the water supply in Prague\./);
  assert.match(html, /<a href="\/en\/">map<\/a>/);
});

// ---------- doplnění po mutačním běhu ----------

test("sdílecí tlačítko: text potvrzení podle jazyka; výluka bez části obce ukáže obvod (EN 'Prague 5')", async () => {
  assert.match(await place({}), /data-copied="Odkaz zkopírován"/);
  assert.match(await place({ lang: "en" }), /data-copied="Link copied"/);
  const data = data0({ planovane: [planned({ cast: "", obvod: "Praha 13" })] });
  assert.match(await place({ data }), /· Praha 13\s+<span class="badge blue">/);
  const p5 = await praha({ data: data0({ planovane: [planned({ cast: "", obvod: "Praha 5" })] }), lang: "en" });
  assert.match(p5, /· Prague 5\s+<span class="badge blue">planned shutdown/);
  const none = await praha({ data: data0({ planovane: [planned({ cast: undefined, obvod: undefined })] }) });
  assert.match(none, /14:00 ·\s+<span class="badge blue">/);
});

test("eventPage: adresa cisterny bez předpony 'P13,' i při více mezerách", async () => {
  const h = hav({ id: "h1", cisterny: [{ typ: "x", adresa: "P5,   Hlavní 1", instalovano: true }, { typ: "x", adresa: "Příčná P9, 2", instalovano: true }] });
  const html = await event({ row: evRow({ last_seen: iso(1000) }), data: data0({ havarie: [h] }) });
  assert.match(html, /<li>Hlavní 1 – na místě<\/li><li>Příčná P9, 2 – na místě<\/li>/);
});
