// Testy src/seo.js a src/places.js (přímé importy – hlídá je mutační skript).
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.fetch = async () => new Response("{}", { status: 503 });

// Node nemá HTMLRewriter (Cloudflare Workers) – minimální náhrada pro selektory, které enhanceIndex používá.
const VOID = new Set(["link", "meta", "input", "br", "img"]);
class FakeRewriter {
  rules = [];
  on(sel, h) {
    const m = /^([a-z]*)(?:#([\w-]+))?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/.exec(sel);
    assert.ok(m, `selektor ${sel}`);
    this.rules.push({ tag: m[1], id: m[2], attr: m[3], val: m[4], h: typeof h === "function" ? { element: h } : h });
    return this;
  }
  transform(res) {
    const rules = this.rules;
    return new Response(
      new ReadableStream({
        async start(c) {
          let html = await res.text();
          for (const r of rules) html = FakeRewriter.apply(html, r);
          c.enqueue(new TextEncoder().encode(html));
          c.close();
        },
      }),
      { status: res.status, headers: res.headers },
    );
  }
  static apply(html, r) {
    let out = "";
    let pos = 0;
    const re = /<([a-zA-Z][\w-]*)((?:\s[^>]*?)?)(\/?)>/g;
    let m;
    while ((m = re.exec(html))) {
      const [whole, tag, rawAttrs] = m;
      const attrs = new Map([...rawAttrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? ""]));
      if (r.tag && r.tag !== tag.toLowerCase()) continue;
      if (r.id && attrs.get("id") !== r.id) continue;
      if (r.attr && (!attrs.has(r.attr) || (r.val !== undefined && attrs.get(r.attr) !== r.val))) continue;
      let end = m.index + whole.length;
      let inner = "";
      if (!VOID.has(tag.toLowerCase())) {
        let depth = 1;
        const tr = new RegExp(`<(/?)${tag}(?=[\\s>/])[^>]*>`, "gi");
        tr.lastIndex = end;
        let t;
        while ((t = tr.exec(html))) {
          depth += t[1] ? -1 : 1;
          if (!depth) break;
        }
        inner = html.slice(end, t.index);
        end = t.index + t[0].length;
      }
      const state = { attrs, inner, before: "", after: "", replaced: null, append: "", prepend: "" };
      const el = {
        getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
        setAttribute: (k, v) => attrs.set(k, String(v).replace(/"/g, "&quot;")),
        removeAttribute: (k) => attrs.delete(k),
        // HTML se vkládá jen s { html: true } (jinak by ho Workers escapoval)
        setInnerContent: (v, o) => (assert.equal(o?.html, true, "setInnerContent bez html:true"), (state.inner = v)),
        replace: (v, o) => (assert.equal(o?.html, true, "replace bez html:true"), (state.replaced = v)),
        append: (v, o) => (assert.equal(o?.html, true, "append bez html:true"), (state.append += v)),
        prepend: (v, o) => (assert.equal(o?.html, true, "prepend bez html:true"), (state.prepend += v)),
      };
      r.h.element(el);
      out += html.slice(pos, m.index);
      if (state.replaced !== null) out += state.replaced;
      else {
        const a = [...attrs].map(([k, v]) => ` ${k}="${v}"`).join("");
        out += VOID.has(tag.toLowerCase()) ? `<${tag}${a}>` : `<${tag}${a}>${state.prepend}${state.inner}${state.append}</${tag}>`;
      }
      pos = end;
      re.lastIndex = end;
    }
    return out + html.slice(pos);
  }
}
globalThis.HTMLRewriter = FakeRewriter;

const seo = await import("../src/seo.js");
const places = await import("../src/places.js");
const { slugify, splitAddress, townLabel, ROMAN_PART, eventPlace, outageRowHtml, outagesListHtml, havarieListHtml, tankersListHtml, sitemapXml, robotsTxt, enhanceIndex, SITE_NAME } = seo;
const Y = new Date().getUTCFullYear();

// ---------- seo.js ----------

test("slugify: diakritika, mezery, okraje, prázdné vstupy", () => {
  assert.equal(slugify("Praha-Řeporyje"), "praha-reporyje");
  assert.equal(slugify("  Černý Most / Újezd  "), "cerny-most-ujezd");
  assert.equal(slugify("Praha 13"), "praha-13");
  assert.equal(slugify("---a---"), "a");
  assert.equal(slugify("ŽLUŤOUČKÝ kůň"), "zlutoucky-kun");
  assert.equal(slugify(null), "");
  assert.equal(slugify(undefined), "");
  assert.equal(slugify(0), "");
  assert.equal(slugify("!!!"), "");
  assert.equal(slugify("a&b"), "a-b");
});

test("splitAddress: ulice+obec, jen obec, číslo popisné bez čárky", () => {
  assert.deepEqual(splitAddress("Dudkova 530, Praha"), { street: "Dudkova", town: "Praha" });
  assert.deepEqual(splitAddress("Lešetice, 41"), { street: null, town: "Lešetice" });
  assert.deepEqual(splitAddress("Lešetice, 41a"), { street: null, town: "Lešetice" });
  assert.deepEqual(splitAddress("Držkov 1"), { street: null, town: "Držkov" });
  assert.deepEqual(splitAddress("Držkov č. p. 12/3"), { street: null, town: "Držkov" });
  assert.deepEqual(splitAddress("Držkov"), { street: null, town: "Držkov" });
  assert.deepEqual(splitAddress("U Homolky 12a, Praha 5"), { street: "U Homolky", town: "Praha 5" });
  assert.deepEqual(splitAddress("Bechyňská, Praha"), { street: "Bechyňská", town: "Praha" });
  assert.deepEqual(splitAddress("Dudkova  530, Praha"), { street: "Dudkova", town: "Praha" }); // víc mezer před číslem
  assert.deepEqual(splitAddress("Dudkova\t530,Praha"), { street: "Dudkova", town: "Praha" }); // bez mezery za čárkou
  assert.deepEqual(splitAddress("Dudkova 5,   Praha"), { street: "Dudkova", town: "Praha" });
});

test("townLabel / ROMAN_PART: římské číslo části obce se nahradí pomlčkou", () => {
  assert.equal(townLabel("Děčín XXV-Chmelnice"), "Děčín – Chmelnice");
  assert.equal(townLabel("Děčín XXXIV-Chlum"), "Děčín – Chlum");
  assert.equal(townLabel("Praha 5"), "Praha 5");
  assert.equal(townLabel("Ústí nad Labem"), "Ústí nad Labem");
  assert.equal(townLabel("Brno IV-kralovo"), "Brno IV-kralovo"); // část musí začínat velkým písmenem
  assert.equal(townLabel("Plzeň X-Černice"), "Plzeň – Černice");
  assert.ok(ROMAN_PART.test("Děčín I-Staré Město"));
  assert.ok(!ROMAN_PART.test("Děčín 1-Město"));
});

test("eventPlace: hotový popisek, česky i anglicky", () => {
  assert.equal(eventPlace({ place: "Dudkova a další · Praha" }), "Dudkova a další · Praha");
  assert.equal(eventPlace({ place: "Dudkova a další · Praha a další" }, "en"), "Dudkova and more · Praha and more");
  assert.equal(eventPlace({ place: "Rozšířená ulice" }, "en"), "Rozšířená ulice"); // „a další“ jen jako celé slovo
  assert.equal(eventPlace({ place: "Praha a dalšími" }, "en"), "Praha a dalšími");
});

test("eventPlace: skládání z adres (limity 3 ulice / 2 obce, deduplikace, pole t i adresa)", () => {
  const ev = { addresses: [{ adresa: "A 1, Praha" }, { adresa: "B 2, Praha" }, { adresa: "A 3, Praha" }, { t: "C 1, Brno" }] };
  assert.equal(eventPlace(ev), "A, B, C · Praha, Brno");
  const many = { addresses: ["A", "B", "C", "D"].map((s, i) => ({ adresa: `${s} 1, Obec${i}` })) };
  assert.equal(eventPlace(many), "A, B, C a další · Obec0, Obec1 a další");
  assert.equal(eventPlace(many, "en"), "A, B, C and more · Obec0, Obec1 and more");
  const three = { addresses: ["A", "B", "C"].map((s) => ({ adresa: `${s} 1, Obec` })) };
  assert.equal(eventPlace(three), "A, B, C · Obec"); // přesně 3 = bez „a další“
  const twoTowns = { addresses: [{ adresa: "X 1, T1" }, { adresa: "X 1, T2" }] };
  assert.equal(eventPlace(twoTowns), "X · T1, T2");
  assert.equal(eventPlace({ addresses: [{ adresa: "Lešetice, 41" }] }), "Lešetice");
  assert.equal(eventPlace({ addresses: [{ adresa: "Y 1, Děčín XXV-Chmelnice" }] }), "Y · Děčín – Chmelnice");
});

test("eventPlace: bez místa", () => {
  assert.equal(eventPlace({}), "Místo neuvedeno");
  assert.equal(eventPlace({ addresses: [] }, "en"), "Location not given");
  assert.equal(eventPlace({ place: "" }), "Místo neuvedeno");
});

const outage = (o) => ({ uid: "x:1", utility: "voda", status: "probiha", start: null, endEst: null, addresses: [], ...o });

test("outageRowHtml: probíhající voda z mapy Veolie, česky", () => {
  const html = outageRowHtml(
    outage({ uid: "veolia:h1", src: "PVK", quality: "zakal", start: `${Y}-12-05T08:30`, endEst: `${Y}-12-05T16:00`, startText: "Od", place: "Dudkova", addressesCount: 3, clanek: "/vypadek/1" }),
  );
  assert.ok(html.startsWith('<li class="row out"><span class="badge-ic"><svg class="ic" aria-hidden="true"><use href="#i-drop-off"/></svg></span>'));
  assert.match(html, /<div class="row-kind">Zákal vody<\/div>/);
  assert.match(html, /<div class="row-title"><a href="\/vypadek\/1">Dudkova<\/a><\/div>/);
  assert.match(html, /<div class="row-when meta">od 5\. 12\. 08:30 · konec 5\. 12\. 16:00 · 3 adresy · PVK<\/div>/);
});

test("outageRowHtml: anglicky, bez odkazu a s přepínáním en odkazu", () => {
  const html = outageRowHtml(
    outage({ uid: "veolia:id9", src: "SCVK", quality: "nepitna", start: `${Y}-12-05T08:30`, place: "Dudkova a další", addressesCount: 1, clanek: "/vypadek/1", clanekEn: "/en/outage/1" }),
    "en",
  );
  assert.match(html, /<div class="row-kind">Non-drinkable water<\/div>/);
  assert.match(html, /<a href="\/en\/outage\/1">Dudkova and more<\/a>/);
  assert.match(html, /since 5 Dec 08:30 · end not given yet · 1 address · SčVK<\/div>/);
  const noLink = outageRowHtml(outage({ uid: "veolia:1", place: "Nikde" }), "en");
  assert.match(noLink, /<div class="row-title">Nikde<\/div>/);
  assert.doesNotMatch(noLink, /<a /);
});

test("outageRowHtml: probíhá (Zahájeno / bez startu), konec neuveden", () => {
  const a = outageRowHtml(outage({ uid: "veolia:1", src: "VP", start: `${Y}-12-05T08:30`, startText: "Zahájeno", place: "P" }));
  assert.match(a, /probíhá · konec zatím neuveden · Vodárna Plzeň</);
  const b = outageRowHtml(outage({ uid: "veolia:1", src: "XX", place: "P" }), "en");
  assert.match(b, /ongoing · end not given yet · Veolia map</);
  const c = outageRowHtml(outage({ uid: "veolia:1", src: "XX", place: "P" }));
  assert.match(c, /· mapa Veolie</);
  assert.match(c, /<div class="row-kind">Přerušení dodávky<\/div>/); // bez quality
});

test("outageRowHtml: plánovaná odstávka – rozsah, ikona kalendáře, třída plan", () => {
  const html = outageRowHtml(outage({ uid: "veolia:1", src: "PVK", status: "planovana", start: `${Y}-12-05T08:00`, endEst: `${Y}-12-05T14:00`, place: "P" }));
  assert.match(html, /^<li class="row plan">/);
  assert.match(html, /#i-calendar/);
  assert.match(html, /Plánovaná odstávka/);
  assert.match(html, new RegExp(`5\\. 12\\. 08:00 – 5\\. 12\\. 14:00 · PVK`));
  assert.match(outageRowHtml(outage({ uid: "veolia:1", status: "planovana", start: `${Y}-12-05T08:00`, place: "P" }), "en"), /5 Dec 08:00 – \? · /);
  assert.match(outageRowHtml(outage({ uid: "veolia:1", status: "planovana", place: "P" }), "en"), /Planned shutdown/);
});

test("outageRowHtml: nevodní zdroje (teplo, elektřina, teplá voda) a počet adres se u nich nezobrazí", () => {
  const heat = outageRowHtml(outage({ uid: "tsdb:1", utility: "teplo", provider: "tsdb", kind: "porucha", place: "Dvorská", addresses: [{}, {}] }));
  assert.match(heat, /#i-flame/);
  assert.match(heat, /<div class="row-kind">Teplo – porucha<\/div>/);
  assert.match(heat, /probíhá · konec zatím neuveden · TSDB</);
  assert.doesNotMatch(heat, /adres/);
  const el = outageRowHtml(outage({ uid: "egd:1", utility: "elektrina", provider: "egd", kind: "planovana", place: "X" }), "en");
  assert.match(el, /#i-bolt/);
  assert.match(el, /Power – planned shutdown/);
  assert.match(el, /· EG\.D</);
  const hot = outageRowHtml(outage({ uid: "vakjno:1", utility: "voda", provider: "vakjno", subUtility: "tepla-voda", place: "X" }));
  assert.match(hot, /Teplá voda – porucha/);
  assert.match(hot, /#i-drop-off/);
  assert.match(hot, /VAK Jablonné/);
  assert.match(outageRowHtml(outage({ uid: "q", utility: "plyn", provider: "neznamy", place: "X" }), "en"), /Gas – fault.*neznamy/s);
  assert.match(outageRowHtml(outage({ uid: "q", utility: "plyn", provider: "x", place: "X" })), /#i-flame/);
  assert.match(outageRowHtml(outage({ uid: "q", utility: "nic", provider: "x", place: "X" })), /Služba – porucha[\s\S]*#i-alert|#i-alert[\s\S]*Služba – porucha/);
  assert.match(outageRowHtml(outage({ uid: "q", utility: "nic", provider: "x", place: "X" }), "en"), /Service – fault/);
});

test("outageRowHtml: pluralizace počtu adres (česky)", () => {
  const n = (k) => outageRowHtml(outage({ uid: "veolia:1", src: "PVK", place: "P", addressesCount: k })).match(/ · (\d+ \S+) · PVK/)?.[1];
  assert.equal(n(1), "1 adresa");
  assert.equal(n(2), "2 adresy");
  assert.equal(n(4), "4 adresy");
  assert.equal(n(5), "5 adres");
  assert.equal(n(0), undefined);
  // bez addressesCount se počítá délka addresses
  assert.match(outageRowHtml(outage({ uid: "veolia:1", src: "PVK", place: "P", addresses: [{ adresa: "A 1, X" }, { adresa: "B 1, X" }] })), /· 2 adresy · PVK/);
  assert.match(outageRowHtml(outage({ uid: "veolia:1", src: "PVK", place: "P", addressesCount: 2 }), "en"), /· 2 addresses · PVK/);
});

test("outageRowHtml: escapování HTML ve všech vkládaných polích", () => {
  const html = outageRowHtml(outage({ uid: "veolia:1", src: "PVK", place: `<b>"A" & 'B'</b>`, clanek: `/x"onmouseover="y` }));
  assert.match(html, /&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;\/b&gt;/);
  assert.match(html, /href="\/x&quot;onmouseover=&quot;y"/);
  assert.doesNotMatch(html, /<b>/);
  const prov = outageRowHtml(outage({ uid: "z:1", utility: "teplo", provider: "<i>", place: "P" }));
  assert.match(prov, /· &lt;i&gt;</);
});

test("outagesListHtml: jen probíhající, mapa Veolie před extra, prázdný stav", () => {
  const ev = { id: 5, zdroj: "PVK", kind: "probiha", start: `${Y}-12-05T08:30`, place: "Mapová", clanek: "/vypadek/5", clanekEn: "/en/outage/5", startText: "Od" };
  const planned = { id: 6, zdroj: "PVK", kind: "planovana", place: "Plán" };
  const extra = [
    { uid: "tsdb:1", utility: "teplo", provider: "tsdb", status: "probiha", place: "Teplárna", addresses: [] },
    { uid: "tsdb:2", utility: "teplo", provider: "tsdb", status: "planovana", place: "Plánované teplo", addresses: [] },
  ];
  const html = outagesListHtml({ events: [ev, planned], extra: { outages: extra } });
  assert.equal((html.match(/<li /g) || []).length, 2);
  assert.ok(html.indexOf("Mapová") < html.indexOf("Teplárna"));
  assert.match(html, /<a href="\/vypadek\/5">Mapová<\/a>/);
  assert.doesNotMatch(html, /Plán/);
  assert.match(outagesListHtml({ events: [ev] }, "en"), /<a href="\/en\/outage\/5">Mapová<\/a>/);
  assert.equal(outagesListHtml({}), '<li class="empty">Teď není hlášený žádný výpadek.</li>');
  assert.equal(outagesListHtml({ events: [planned], extra: {} }, "en"), '<li class="empty">No outage is reported right now.</li>');
});

const hav = (o) => ({ adresa: "Dykova 1", mestskaCast: "Praha 10", castObce: null, upresneni: null, udalost: null, cisterny: [], impactsUrl: null, supplyUrl: null, ...o });

test("havarieListHtml: jen havárie s omezením, odkazy na městskou část a čtvrť, EN prefix", () => {
  const data = { havarie: [hav({ impactsUrl: "u", castObce: "Vršovice", upresneni: "pod <mostem>", udalost: "https://pvk.cz/x?a=1&b=2", adresa: "Žitná 5", cisterny: [{}, {}] }), hav({ adresa: "Klid 1" })] };
  const html = havarieListHtml(data);
  assert.ok(html.startsWith('<ul class="rows"><li class="row out">'));
  assert.doesNotMatch(html, /Klid/);
  assert.match(html, /#i-drop-off/);
  assert.match(html, /Omezení dodávky · 2× cisterna/);
  assert.match(html, /<a href="https:\/\/pvk\.cz\/x\?a=1&amp;b=2">Žitná 5<\/a>/);
  assert.match(html, /<a href="\/praha\/praha-10\/">Praha 10<\/a> · <a href="\/praha\/praha-10\/vrsovice\/">Vršovice<\/a> · pod &lt;mostem&gt;/);
  const en = havarieListHtml(data, "en");
  assert.match(en, /Supply affected · 2× tanker/);
  assert.match(en, /<a href="\/en\/prague\/praha-10\/vrsovice\/">Vršovice<\/a>/);
});

test("havarieListHtml: supplyUrl stačí, čtvrť bez městské části je jen text, bez adresního odkazu", () => {
  const html = havarieListHtml({ havarie: [hav({ supplyUrl: "s", mestskaCast: null, castObce: "Lipence", adresa: "Ulice 1" })] });
  assert.match(html, /<div class="row-title">Ulice 1<\/div>/);
  assert.match(html, /<div class="row-when meta"> · Lipence<\/div>/);
  assert.doesNotMatch(html, /Omezení dodávky ·/);
  assert.match(html, /Omezení dodávky<\/div>/);
});

test("havarieListHtml: prázdný stav česky a anglicky", () => {
  assert.equal(havarieListHtml({ havarie: [hav({})] }), '<p class="empty">PVK teď nehlásí žádnou havárii s omezením dodávky vody.</p>');
  assert.equal(havarieListHtml({ havarie: [] }, "en"), '<p class="empty">PVK reports no incident affecting the water supply right now.</p>');
});

test("havarieItemHtml (přes seznam): havárie bez omezení se nevypíše, takže wrench se neukáže", () => {
  assert.doesNotMatch(havarieListHtml({ havarie: [hav({ impactsUrl: "x" })] }), /wrench/);
});

test("tankersListHtml: cisterny z havárií i z extra, stavy, escapování, prázdný stav", () => {
  const data = {
    havarie: [hav({ adresa: "Žitná <5>", castObce: "Vinohrady", cisterny: [{ typ: "KUBA", adresa: "P2, Náměstí 1", instalovano: true }, { adresa: "Ulice 2", instalovano: false }] })],
    extra: { tankers: [{ typ: "Cisterna 5 m3", adresa: "Obec 12", instalovano: true }] },
  };
  const html = tankersListHtml(data);
  assert.equal((html.match(/<li class="row tank">/g) || []).length, 3);
  assert.match(html, /Na místě · KUBA<\/div><div class="row-title">Náměstí 1<\/div>\n<div class="row-when meta">Havárie Vinohrady, Žitná &lt;5&gt;<\/div>/);
  assert.match(html, /Na cestě · cisterna<\/div><div class="row-title">Ulice 2/);
  assert.match(html, /Na místě · Cisterna 5 m3<\/div><div class="row-title">Obec 12<\/div>\n<div class="row-when meta">Havárie <\/div>/);
  assert.match(html, /#i-truck/);
  const en = tankersListHtml(data, "en");
  assert.match(en, /On site · KUBA/);
  assert.match(en, /On the way · cisterna/);
  assert.match(en, /Incident Vinohrady/);
  assert.equal(tankersListHtml({ havarie: [] }), '<p class="empty">Teď nejsou hlášené žádné cisterny.</p>');
  assert.equal(tankersListHtml({ havarie: [] }, "en"), '<p class="empty">No tankers are reported right now.</p>');
});

test("sitemapXml: struktura, volitelná pole, escapování URL", async () => {
  const res = sitemapXml([
    { loc: "https://x.cz/a?b=1&c=2", lastmod: "2026-12-01", changefreq: "daily", priority: "0.8" },
    { loc: "https://x.cz/b" },
  ]);
  assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "public, max-age=3600");
  assert.equal(
    await res.text(),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://x.cz/a?b=1&amp;c=2</loc><lastmod>2026-12-01</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>
  <url><loc>https://x.cz/b</loc></url>
</urlset>`,
  );
  assert.match(await sitemapXml([]).text(), /<urlset [^>]*>\n\n<\/urlset>$/);
});

test("robotsTxt: Content-Signal, zakázané cesty a odkaz na sitemapu", async () => {
  const res = robotsTxt("https://vypadlo.cz");
  assert.equal(res.headers.get("content-type"), "text/plain; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "public, max-age=3600");
  const txt = await res.text();
  assert.match(txt, /^# Content Signals .*\nUser-agent: \*\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: \/\n/);
  for (const p of ["/api/confirm", "/api/unsubscribe", "/api/subscribe", "/api/data"]) assert.ok(txt.includes(`Disallow: ${p}\n`), p);
  assert.ok(txt.endsWith("\nSitemap: https://vypadlo.cz/sitemap.xml\n"));
});

const INDEX = `<!doctype html><html lang="cs"><head><title>T</title><meta name="description" content="D"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/vendor/leaflet/leaflet.css"></head><body><div id="hdr"></div><p data-en="Ahoj &lt;b&gt;&amp;" data-en-placeholder="Search" data-en-aria="Label">Čau</p><input data-en-placeholder="Search" placeholder="Hledat"><div id="townChips"></div><div id="tankers"></div><ul id="outages"></ul><div id="ftr"></div></body></html>`;
const run = async (opts) => {
  const res = enhanceIndex(new Response(INDEX, { headers: { "Content-Type": "text/html" } }), opts);
  return { res, html: await res.text() };
};
const DATA = { havarie: [], events: [], extra: {} };

test("enhanceIndex (cs): canonical, hreflang, OG, ověřovací meta, JSON-LD, initial-data, hlavičky", async () => {
  const { res, html } = await run({ origin: "https://vypadlo.cz", data: DATA, env: { GOOGLE_SITE_VERIFICATION: 'g"1', SEZNAM_WMT: "s1", BING_MSVALIDATE: "b1" } });
  assert.equal(res.headers.get("cache-control"), "public, max-age=30");
  assert.equal(res.status, 200);
  assert.match(html, /<meta name="google-site-verification" content="g&quot;1" \/>/);
  assert.match(html, /<meta name="seznam-wmt" content="s1" \/>/);
  assert.match(html, /<meta name="msvalidate\.01" content="b1" \/>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/vypadlo\.cz\/" \/>/);
  assert.match(html, /<link rel="alternate" hreflang="cs" href="https:\/\/vypadlo\.cz\/" \/><link rel="alternate" hreflang="en" href="https:\/\/vypadlo\.cz\/en\/" \/><link rel="alternate" hreflang="x-default" href="https:\/\/vypadlo\.cz\/" \/>/);
  assert.match(html, /<meta property="og:url" content="https:\/\/vypadlo\.cz\/" \/>/);
  assert.match(html, /og:title" content="Výpadky vody, proudu a tepla – havárie a odstávky \| vypadlo\.cz"/);
  assert.match(html, /og:description" content="Zadejte adresu a zjistěte, jestli vám teče voda/);
  assert.match(html, /og:locale" content="cs_CZ"/);
  assert.match(html, /<script>window\.__LANG="cs"<\/script>/);
  assert.match(html, /og:image" content="https:\/\/vypadlo\.cz\/og\.jpg" \/><meta property="og:image:width" content="1200" \/><meta property="og:image:height" content="630" \/>/);
  assert.match(html, /twitter:card" content="summary_large_image"/);
  assert.match(html, /href="\/feed\.xml" title="Nové výpadky"/);
  assert.match(html, /href="\/llms\.txt"/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(ld["@context"], "https://schema.org");
  assert.deepEqual(ld["@graph"].map((g) => [g["@type"], g["@id"], g.url, g.name, g.inLanguage]), [["WebSite", "https://vypadlo.cz/#web", "https://vypadlo.cz/", SITE_NAME, "cs"]]);
  assert.match(ld["@graph"][0].description, /^Neoficiální přehled havárií/);
  const init = JSON.parse(html.match(/<script id="initial-data" type="application\/json">(.*?)<\/script>/s)[1]);
  assert.ok(Array.isArray(init.havarie));
  assert.match(html, /<div id="tankers"><p class="empty">Teď nejsou hlášené žádné cisterny\.<\/p><\/div>/);
  assert.match(html, /<ul id="outages"><li class="empty">Teď není hlášený žádný výpadek\.<\/li><\/ul>/);
  assert.match(html, /<html lang="cs">/);
  assert.match(html, /<title>T<\/title>/); // čeština nemění title
  assert.match(html, /<svg [^>]*display:none/); // sprite z hlavičky
  assert.doesNotMatch(html, /id="hdr"/);
  assert.doesNotMatch(html, /id="ftr"/);
  assert.match(html, /rel="preload" as="style" href="\/vendor\/leaflet\/leaflet\.css"/);
  assert.match(html, /<noscript><link rel="stylesheet" href="\/vendor\/leaflet\/leaflet\.css" \/><\/noscript>/);
  assert.match(html, /<link rel="stylesheet" href="\/style\.css">/); // bez css se styl nenahrazuje
});

test("enhanceIndex: bez env a bez data nejsou ověřovací meta, JSON-LD ani initial-data", async () => {
  const { html } = await run({ origin: "https://o.cz" });
  assert.doesNotMatch(html, /google-site-verification|seznam-wmt|msvalidate/);
  assert.doesNotMatch(html, /ld\+json|initial-data/);
  assert.match(html, /<div id="tankers"><\/div>/);
  assert.match(html, /<div id="townChips"><\/div>/);
  const only = await run({ origin: "https://o.cz", env: { SEZNAM_WMT: "x" } });
  assert.match(only.html, /seznam-wmt/);
  assert.doesNotMatch(only.html, /google-site|msvalidate/);
});

test("enhanceIndex: vlastní CSS a předpočítané JSON, '<' se v JSON escapuje", async () => {
  const { html } = await run({ origin: "https://o.cz", data: DATA, css: "body{color:red}", initialJson: '{"x":"</script>"}' });
  assert.match(html, /<style>body\{color:red\}<\/style>/);
  assert.doesNotMatch(html, /<link rel="stylesheet" href="\/style\.css">/);
  assert.match(html, /<script id="initial-data" type="application\/json">\{"x":"\\u003c\/script>"\}<\/script>/);
});

test("enhanceIndex (en): jazyk, titulek, popisek, data-en, canonical, chips obcí", async () => {
  const towns = [{ slug: "praha", obec: "Praha" }, { slug: "brno", obec: "Brno" }];
  const { html } = await run({ origin: "https://vypadlo.cz", data: DATA, lang: "en", towns });
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>Water, power and heating outages in Czechia \| vypadlo\.cz<\/title>/);
  assert.match(html, /<meta name="description" content="No water or power\? Enter your address/);
  assert.match(html, /<link rel="canonical" href="https:\/\/vypadlo\.cz\/en\/" \/>/);
  assert.match(html, /og:url" content="https:\/\/vypadlo\.cz\/en\/"/);
  assert.match(html, /og:locale" content="en_GB"/);
  assert.match(html, /window\.__LANG="en"/);
  assert.match(html, /og:image" content="https:\/\/vypadlo\.cz\/og-en\.jpg"/);
  assert.match(html, /href="\/en\/feed\.xml" title="New outages"/);
  assert.match(html, /<p [^>]*>Ahoj <b>&<\/p>/); // data-en se dekóduje a atribut zmizí
  assert.doesNotMatch(html, /data-en="/);
  assert.match(html, /placeholder="Search"/);
  assert.match(html, /aria-label="Label"/);
  assert.match(html, /<div id="townChips"><a href="\/en\/town\/praha">Prague<\/a> <a href="\/en\/town\/brno">Brno<\/a> <a href="\/en\/towns">All towns →<\/a><\/div>/);
  assert.match(html, /<div id="tankers"><p class="empty">No tankers are reported right now\.<\/p>/);
});

test("enhanceIndex (cs): chips obcí – odkazy /obec/, max. 24, escapování, Praha zůstává česky", async () => {
  const towns = Array.from({ length: 30 }, (_, i) => ({ slug: `o${i}`, obec: i === 0 ? "Praha" : `Obec <${i}>` }));
  const { html } = await run({ origin: "https://o.cz", towns });
  const chips = html.match(/<div id="townChips">(.*?)<\/div>/s)[1];
  assert.equal((chips.match(/href="\/obec\//g) || []).length, 24);
  assert.ok(chips.startsWith('<a href="/obec/o0">Praha</a> <a href="/obec/o1">Obec &lt;1&gt;</a>'));
  assert.ok(chips.includes('<a href="/obec/o23">'));
  assert.ok(!chips.includes("/obec/o24"));
  assert.ok(chips.endsWith('<a href="/obce">Všechny obce →</a>'));
});

// ---------- places.js ----------

const { OBVODY, hubUrl, castUrl, eventUrl, havarieUrl, streetLabel, buildIndex, loadIndex, plannedPlace, eventLinks } = places;

test("OBVODY: Praha 1–22", () => {
  assert.equal(OBVODY.length, 22);
  assert.equal(OBVODY[0], "Praha 1");
  assert.equal(OBVODY[21], "Praha 22");
});

test("hubUrl / castUrl: cs a en prefix", () => {
  assert.equal(hubUrl("praha-5"), "/praha/praha-5/");
  assert.equal(hubUrl("praha-5", "en"), "/en/prague/praha-5/");
  assert.equal(castUrl("praha-5", "smichov"), "/praha/praha-5/smichov/");
  assert.equal(castUrl("praha-5", "smichov", "en"), "/en/prague/praha-5/smichov/");
});

test("streetLabel: ořízne doplněk za středníkem, prázdné hodnoty", () => {
  assert.equal(streetLabel("U Homolky 124/5; naproti"), "U Homolky 124/5");
  assert.equal(streetLabel("  Dykova 1165/15  "), "Dykova 1165/15");
  assert.equal(streetLabel(null), "");
  assert.equal(streetLabel(undefined), "");
});

test("eventUrl: id + slug (městská část, jinak čtvrť, jinak praha), EN prefix, limit 70 znaků", () => {
  assert.equal(eventUrl({ id: 12, mestska_cast: "Praha 10", adresa: "Dykova 1165/15; naproti" }), "/udalost/12-praha-10-dykova-1165-15");
  assert.equal(eventUrl({ id: 12, mestska_cast: "Praha 10", adresa: "Dykova 1" }, "en"), "/en/incident/12-praha-10-dykova-1");
  assert.equal(eventUrl({ id: 3, mestska_cast: null, cast_obce: "Řeporyje", adresa: "Žitná 5" }), "/udalost/3-reporyje-zitna-5");
  assert.equal(eventUrl({ id: 4, adresa: "Žitná 5" }), "/udalost/4-praha-zitna-5");
  assert.equal(eventUrl({ id: 5 }), "/udalost/5-praha");
  const long = eventUrl({ id: 7, mestska_cast: "Praha 10", adresa: "a".repeat(200) });
  assert.equal(long, `/udalost/7-praha-10-${"a".repeat(70 - "praha-10-".length)}`);
  assert.equal(long.split("/")[2].length, 2 + 70);
});

test("havarieUrl: navázaný výpadek má přednost před stránkou havárie", () => {
  const row = { id: 9, mestska_cast: "Praha 4", adresa: "Na Pankráci 1", vypadek_id: "veolia:h5" };
  assert.equal(havarieUrl(row), "/vypadek/veolia:h5");
  assert.equal(havarieUrl(row, "en"), "/en/outage/veolia:h5");
  assert.equal(havarieUrl({ ...row, vypadek_id: null }), "/udalost/9-praha-4-na-pankraci-1");
  assert.equal(havarieUrl({ ...row, vypadek_id: null }, "en"), "/en/incident/9-praha-4-na-pankraci-1");
  assert.equal(havarieUrl({ ...row, vypadek_id: 0 }), "/udalost/9-praha-4-na-pankraci-1");
});

test("buildIndex: 22 obvodů vždy, sčítání n/om, nejnovější last, čtvrti, castToHub", () => {
  const idx = buildIndex([
    { mestska_cast: "Praha 5", cast_obce: "Smíchov", n: 3, om: 2, last: "2026-12-01" },
    { mestska_cast: "Praha 5", cast_obce: "Smíchov", n: 1, om: 1, last: "2026-12-05" },
    { mestska_cast: "Praha 5", cast_obce: "Smíchov", n: 1, om: 0, last: "2026-11-01" },
    { mestska_cast: "Praha 5", cast_obce: "Zbraslav", n: 2, om: 0, last: "2026-10-01" },
    { mestska_cast: "Praha 5", cast_obce: null, n: 4, om: 1, last: "2026-12-03" },
    { mestska_cast: "Praha-Zličín", cast_obce: "Zličín", last: null },
    { mestska_cast: null, cast_obce: "Nikde", n: 9, om: 9, last: "2030-01-01" },
  ]);
  assert.equal(idx.hubs.size, 23);
  for (let i = 1; i <= 22; i++) assert.ok(idx.hubs.has(`praha-${i}`));
  const h5 = idx.hubs.get("praha-5");
  assert.equal(h5.name, "Praha 5");
  assert.equal(h5.slug, "praha-5");
  assert.equal(h5.n, 11);
  assert.equal(h5.om, 4);
  assert.equal(h5.last, "2026-12-05");
  assert.deepEqual([...h5.casti.keys()], ["smichov", "zbraslav"]);
  assert.deepEqual(h5.casti.get("smichov"), { slug: "smichov", name: "Smíchov", n: 5, om: 3, last: "2026-12-05" });
  assert.deepEqual(h5.casti.get("zbraslav"), { slug: "zbraslav", name: "Zbraslav", n: 2, om: 0, last: "2026-10-01" });
  const z = idx.hubs.get("praha-zlicin");
  assert.deepEqual([z.n, z.om, z.last], [0, 0, null]);
  assert.equal(idx.castToHub.get("smichov"), "praha-5");
  assert.equal(idx.castToHub.get("zlicin"), "praha-zlicin");
  assert.equal(idx.hubs.get("praha-1").n, 0);
  assert.equal(idx.hubs.get("praha-1").last, null);
  assert.equal(idx.castToHub.has("nikde"), false);
});

test("buildIndex: čtvrť patří prvnímu hubu, který ji má", () => {
  const idx = buildIndex([
    { mestska_cast: "Praha 2", cast_obce: "Vyšehrad", n: 1, om: 0, last: null },
    { mestska_cast: "Praha 4", cast_obce: "Vyšehrad", n: 1, om: 0, last: null },
  ]);
  assert.equal(idx.castToHub.get("vysehrad"), "praha-2");
});

test("buildIndex: last zůstane starší, když přijde mladší řádek; živé havárie doplní chybějící čtvrť", () => {
  const idx = buildIndex(
    [{ mestska_cast: "Praha 6", cast_obce: "Dejvice", n: 2, om: 1, last: "2026-12-10" }, { mestska_cast: "Praha 6", cast_obce: "Dejvice", n: 1, om: 1, last: "2026-12-01" }],
    [
      { mestskaCast: "Praha 6", castObce: "Dejvice" }, // už je v rejstříku → nepřidá se nic navíc
      { mestskaCast: "Praha 6", castObce: "Bubeneč" },
      { mestskaCast: "Praha 7", castObce: null },
      { mestskaCast: "Praha-Nebušice", castObce: "Nebušice" },
      { mestskaCast: null, castObce: "Nic" },
    ],
  );
  const h6 = idx.hubs.get("praha-6");
  assert.equal(h6.last, "2026-12-10");
  assert.equal(h6.casti.get("dejvice").last, "2026-12-10");
  assert.equal(h6.casti.get("dejvice").n, 3);
  assert.equal(h6.n, 3);
  assert.deepEqual([...h6.casti.keys()], ["dejvice", "bubenec"]);
  assert.deepEqual(h6.casti.get("bubenec"), { slug: "bubenec", name: "Bubeneč", n: 0, om: 0, last: null });
  assert.equal(idx.hubs.get("praha-7").casti.size, 0);
  assert.ok(idx.hubs.has("praha-nebusice"));
  assert.equal(idx.castToHub.get("nebusice"), "praha-nebusice");
  assert.equal(idx.hubs.size, 23);
});

test("buildIndex.sorted: Praha 1–22 číselně, pak ostatní česky podle abecedy", () => {
  const idx = buildIndex([
    { mestska_cast: "Praha-Zličín", n: 1, om: 0 },
    { mestska_cast: "Praha-Čakovice", n: 1, om: 0 },
    { mestska_cast: "Praha-Běchovice", n: 1, om: 0 },
  ]);
  const names = idx.sorted().map((h) => h.name);
  assert.deepEqual(names.slice(0, 22), OBVODY);
  assert.deepEqual(names.slice(22), ["Praha-Běchovice", "Praha-Čakovice", "Praha-Zličín"]);
  assert.equal(names.indexOf("Praha 2") < names.indexOf("Praha 10"), true);
});

test("loadIndex: bez DB jen obvody + živé; s DB se dotaz provede jednou (cache), řádky se sloučí", async () => {
  const noDb = await loadIndex(null, [{ mestskaCast: "Praha-Kunratice", castObce: "Kunratice" }]);
  assert.equal(noDb.hubs.size, 23);
  assert.ok(noDb.hubs.has("praha-kunratice"));
  const calls = [];
  const db = {
    prepare(sql) {
      calls.push(sql);
      return { all: async () => ({ results: [{ mestska_cast: "Praha 3", cast_obce: "Žižkov", n: 4, om: 2, last: "2026-12-02" }] }) };
    },
  };
  const a = await loadIndex(db, [{ mestskaCast: "Praha 3", castObce: "Olšany" }]);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /FROM havarie WHERE mestska_cast IS NOT NULL GROUP BY 1, 2/);
  assert.equal(a.hubs.get("praha-3").n, 4);
  assert.deepEqual([...a.hubs.get("praha-3").casti.keys()], ["zizkov", "olsany"]);
  const b = await loadIndex(db);
  assert.equal(calls.length, 1); // z cache
  assert.equal(b.hubs.get("praha-3").casti.has("olsany"), false); // živá data se do cache nezapékají
});

test("plannedPlace: opravy čtvrtí (Zbraslav, Sobín, Lipence, Radotín), rejstřík, jinak obvod", () => {
  const index = buildIndex([{ mestska_cast: "Praha 5", cast_obce: "Smíchov", n: 1, om: 0 }, { mestska_cast: "Praha 15", cast_obce: "Zbraslav", n: 1, om: 0 }]);
  assert.deepEqual(plannedPlace({ cast: "Zbraslav", obvod: "Praha 5" }, index), { mc: "praha-16", co: "zbraslav" });
  assert.deepEqual(plannedPlace({ cast: "Sobín", obvod: "Praha 6" }, index), { mc: "praha-17", co: "sobin" });
  assert.deepEqual(plannedPlace({ cast: "Lipence" }, index), { mc: "praha-16", co: "lipence" });
  assert.deepEqual(plannedPlace({ cast: "Radotín" }, index), { mc: "praha-16", co: "radotin" });
  assert.deepEqual(plannedPlace({ cast: "Smíchov", obvod: "Praha 1" }, index), { mc: "praha-5", co: "smichov" });
  assert.deepEqual(plannedPlace({ cast: "Neznámá", obvod: "Praha 8" }, index), { mc: "praha-8", co: "neznama" });
  assert.deepEqual(plannedPlace({}, index), { mc: "", co: "" });
});

test("eventLinks: bez DB prázdná mapa; s DB hkey -> odkaz, dotaz za posledních 7 dní, cache", async () => {
  assert.equal((await eventLinks(null)).size, 0);
  const binds = [];
  let sqls = [];
  const db = {
    prepare(sql) {
      sqls.push(sql);
      return {
        bind(since) {
          binds.push(since);
          return {
            all: async () => ({
              results: [
                { id: 1, hkey: "k1", adresa: "Dykova 1; x", mestska_cast: "Praha 10", cast_obce: null, vypadek_id: null },
                { id: 2, hkey: "k2", adresa: "Y 2", mestska_cast: null, cast_obce: "Řeporyje", vypadek_id: "veolia:h2" },
              ],
            }),
          };
        },
      };
    },
  };
  const before = Date.now();
  const m = await eventLinks(db);
  assert.equal(m.get("k1"), "/udalost/1-praha-10-dykova-1");
  assert.equal(m.get("k2"), "/vypadek/veolia:h2");
  assert.equal(m.size, 2);
  assert.equal(sqls.length, 1);
  assert.match(sqls[0], /WHERE last_seen >= \? ORDER BY id/);
  const days = (before - Date.parse(binds[0])) / 86400000;
  assert.ok(days > 6.99 && days < 7.01, String(days));
  const en = await eventLinks(db, "en"); // cache je sdílená, odkazy se skládají podle jazyka
  assert.equal(sqls.length, 1);
  assert.equal(en.get("k1"), "/en/incident/1-praha-10-dykova-1");
  assert.equal(en.get("k2"), "/en/outage/veolia:h2");
});

test("enhanceIndex: články na úvodní stránce se vloží do #homeArticles", async () => {
  const page = INDEX.replace('<div id="ftr">', '<ul id="homeArticles"></ul><div id="ftr">');
  const res = enhanceIndex(new Response(page, { headers: { "Content-Type": "text/html" } }), { origin: "https://vypadlo.cz", articles: '<li><a href="/clanky/x">X</a></li>' });
  assert.match(await res.text(), /<ul id="homeArticles"><li><a href="\/clanky\/x">X<\/a><\/li><\/ul>/);
});

test("odkazy na vyhledání adresy (?q=) mají v šablonách nofollow", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const f of ["articles.js", "pages.js"]) {
    const src = await readFile(new URL(`../src/${f}`, import.meta.url), "utf8");
    const links = src.match(/<a [^>]*\?q=/g) || [];
    assert.ok(links.length, f);
    for (const l of links) assert.match(l, /rel="nofollow"/, `${f}: ${l}`);
  }
});
