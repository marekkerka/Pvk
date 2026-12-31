import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL, SCHEDULE, CATEGORIES, publishedRady, findRada, radaPage, radyEnPage, radyHome, resolveLinks, radaUrl, pragueIso, isPublished } from "../src/rady.js";
import { POSTS } from "../src/rady/index.js";
import { EDITORIAL, editorialsPage } from "../src/editorial.js";

const ALLOWED = new Set("h2 h3 p ul ol li strong em a table thead tbody tr th td blockquote br".split(" "));
const INTERNAL = {
  cs: ["/", "/odstavky-vody", "/vypadky-proudu", "/vypadky-tepla", "/netece-voda-co-delat", "/nejde-proud-co-delat", "/netopi-teplo-co-delat", "/obce", "/kraje", "/statistiky"],
  en: ["/en/", "/en/water-outages", "/en/power-outages", "/en/heating-outages", "/en/no-water-what-to-do", "/en/power-outage-what-to-do", "/en/no-heating-what-to-do", "/en/towns", "/en/regions", "/en/statistics"],
};

test("rady: každý text má termín zveřejnění a každý termín text", () => {
  const ids = POSTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, "duplicitní id");
  assert.deepEqual([...ids].sort(), SCHEDULE.map((s) => s[0]).sort());
  assert.equal(ALL.length, SCHEDULE.length);
});

test("rady: slugy, meta tagy, HTML a odkazy", () => {
  const slugs = { cs: new Set(EDITORIAL.map((e) => e.slug)), en: new Set() };
  for (const p of POSTS) {
    assert.ok(CATEGORIES[p.category], `${p.id}: kategorie`);
    assert.ok(p.sources.length >= 3 && p.sources.every((s) => s.name && /^https:\/\//.test(s.url)), `${p.id}: zdroje`);
    for (const lang of ["cs", "en"]) {
      const x = p[lang];
      const where = `${p.id}/${lang}`;
      assert.match(x.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, where);
      assert.ok(!slugs[lang].has(x.slug), `${where}: slug už existuje`);
      slugs[lang].add(x.slug);
      assert.ok(x.title.length >= 30 && x.title.length <= 65, `${where}: title ${x.title.length} znaků`);
      assert.ok(x.desc.length >= 110 && x.desc.length <= 160, `${where}: desc ${x.desc.length} znaků`);
      assert.ok(x.h1 && x.lead && !/<[^>]+>/.test(x.lead), `${where}: h1/lead`);
      assert.ok(x.faq.length >= 3 && x.faq.every((f) => f.length === 2 && !/<[^>]+>/.test(f.join(""))), `${where}: faq`);
      for (const m of x.body.matchAll(/<\/?([a-zA-Z0-9]+)([^>]*)>/g)) {
        assert.ok(ALLOWED.has(m[1].toLowerCase()), `${where}: značka <${m[1]}>`);
        assert.ok(!/\b(style|class|on\w+)=/.test(m[2]), `${where}: atribut ${m[2]}`);
      }
      for (const [, h] of x.body.matchAll(/<a\s+href="([^"]*)"/g)) {
        if (h.startsWith("rada:")) assert.ok(SCHEDULE.some((s) => s[0] === h.slice(5)) && h.slice(5) !== p.id, `${where}: ${h}`);
        else if (!h.startsWith("https://")) assert.ok(INTERNAL[lang].includes(h), `${where}: interní odkaz ${h}`);
      }
      const words = x.body.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
      assert.ok(words >= 1100, `${where}: jen ${words} slov`);
    }
  }
});

test("rady: zveřejnění podle rozvrhu – stránka, přehled i odkazy až od data", () => {
  assert.equal(pragueIso("2026-12-12T07:00"), "2026-12-12T07:00:00+01:00");
  assert.equal(pragueIso("2027-04-02T07:00"), "2027-04-02T07:00:00+02:00");
  const [firstId, firstAt] = SCHEDULE[0];
  const [lastId, lastAt] = SCHEDULE.at(-1);
  const before = Date.parse(pragueIso(firstAt)) - 60000;
  const mid = Date.parse(pragueIso(lastAt)) - 60000;
  assert.equal(publishedRady(before).length, 0);
  assert.equal(publishedRady(mid).length, SCHEDULE.length - 1);
  const first = ALL.find((p) => p.id === firstId);
  const last = ALL.find((p) => p.id === lastId);
  assert.equal(findRada(first.cs.slug, "cs", before), null);
  assert.ok(findRada(first.cs.slug, "cs", mid));
  assert.equal(findRada(last.en.slug, "en", mid), null);
  assert.equal(resolveLinks(`<a href="rada:${lastId}">x</a>`, "cs", mid), "x");
  assert.equal(resolveLinks(`<a href="rada:${firstId}">x</a>`, "en", mid), `<a href="${radaUrl(first, "en")}">x</a>`);
});

test("rady: stránka článku má meta tagy, hreflang, BlogPosting a FAQ", async () => {
  const p = ALL.at(-1);
  const now = Date.parse(p.published) + 1000;
  for (const lang of ["cs", "en"]) {
    const html = await radaPage({ origin: "https://vypadlo.cz", rada: p, lang, now }).text();
    assert.match(html, new RegExp(`<title>${p[lang].title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/&/g, "&amp;")} \\| vypadlo\\.cz</title>`));
    assert.match(html, /<meta property="og:type" content="article">/);
    assert.match(html, /article:published_time/);
    assert.match(html, /hreflang="(cs|en)"/);
    assert.match(html, /"@type":"BlogPosting"/);
    assert.match(html, /"@type":"FAQPage"/);
    assert.ok(!/href="rada:/.test(html), "nevyřešený odkaz rada:");
  }
  const en = await radyEnPage({ origin: "https://vypadlo.cz", now }).text();
  assert.ok(en.includes(radaUrl(p, "en")));
  const cs = await editorialsPage({ origin: "https://vypadlo.cz", now }).text();
  assert.ok(cs.includes(radaUrl(p, "cs")) && cs.includes("Souhrny z dat"));
  assert.match(cs, /<a href="\/clanky" aria-current="page">Články<\/a>/, "odkaz Články v horním menu");
});

test("rady: menu Články a přehledy fungují i bez zveřejněných textů", async () => {
  const cs = await editorialsPage({ origin: "https://vypadlo.cz", now: 0 }).text();
  assert.match(cs, /<a href="\/clanky" aria-current="page">Články<\/a>/);
  assert.ok(cs.includes("Souhrny z dat"));
  const en = await radyEnPage({ origin: "https://vypadlo.cz", now: 0 }).text();
  assert.match(en, /<a href="\/en\/articles" aria-current="page">Articles<\/a>/);
  // před termínem zveřejnění se žádný text nesmí ukázat (ani v přehledu, ani odkazem)
  const { ALL: rady, radaUrl } = await import("../src/rady.js");
  for (const p of rady) {
    assert.ok(!cs.includes(`href="${radaUrl(p, "cs")}"`), `nezveřejněná rada ${p.id} v přehledu`);
    assert.ok(!en.includes(`href="${radaUrl(p, "en")}"`), `nezveřejněná rada ${p.id} v anglickém přehledu`);
  }
});

// ---- posílení (mutační kontrola): rozvrh, kategorie, letní čas, stránka článku ----

test("rady: rozvrh má platný tvar, je řazený podle času a ALL je seřazené od nejnovějšího", () => {
  for (const [id, at] of SCHEDULE) {
    assert.match(at, /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d$/, `${id}: tvar data`);
    assert.ok(!Number.isNaN(Date.parse(pragueIso(at))), `${id}: platné datum`);
  }
  const times = SCHEDULE.map(([, at]) => Date.parse(pragueIso(at)));
  for (let i = 1; i < times.length; i++) assert.ok(times[i] >= times[i - 1], `${SCHEDULE[i][0]}: pořadí vydání neodpovídá datu`);
  // ALL: sestupně podle zveřejnění, při shodě času později v rozvrhu = výše
  const idx = (id) => SCHEDULE.findIndex((s) => s[0] === id);
  for (let i = 1; i < ALL.length; i++) {
    const a = ALL[i - 1], b = ALL[i];
    assert.ok(a.published > b.published || (a.published === b.published && idx(a.id) > idx(b.id)), `${a.id} před ${b.id}`);
  }
  assert.equal(ALL[0].id, SCHEDULE.at(-1)[0]);
  assert.deepEqual(ALL.slice(-3).map((p) => p.id), ["slovnik-vypadku", "havarie-vs-odstavka-vody", "pripravenost-na-blackout"], "shodný čas: později v rozvrhu = výš");
  for (const p of ALL) assert.ok(p.modified >= p.published, `${p.id}: změna před zveřejněním`);
});

test("rady: kategorie mají přesné české a anglické názvy", () => {
  assert.deepEqual(CATEGORIES, {
    pripravenost: ["Připravenost", "Preparedness"],
    voda: ["Voda", "Water"],
    elektrina: ["Elektřina", "Electricity"],
    teplo: ["Teplo a plyn", "Heating and gas"],
    pojmy: ["Odborné pojmy", "Explainers"],
  });
  for (const p of POSTS) assert.ok(Object.hasOwn(CATEGORIES, p.category), p.id);
});

test("rady: pražský čas – hranice letního času a měsíce", () => {
  const z = (s) => pragueIso(s).slice(-6);
  assert.equal(z("2027-01-15T10:00"), "+01:00");
  assert.equal(z("2027-02-28T10:00"), "+01:00");
  assert.equal(z("2027-03-27T10:00"), "+01:00", "den před přechodem");
  assert.equal(z("2027-03-28T10:00"), "+02:00", "poslední neděle v březnu 2027");
  assert.equal(z("2026-03-28T10:00"), "+01:00");
  assert.equal(z("2026-03-29T10:00"), "+02:00", "poslední neděle v březnu 2026");
  assert.equal(z("2027-04-01T10:00"), "+02:00");
  assert.equal(z("2027-09-30T10:00"), "+02:00");
  assert.equal(z("2027-10-01T10:00"), "+02:00");
  assert.equal(z("2027-10-30T10:00"), "+02:00", "den před koncem letního času");
  assert.equal(z("2027-10-31T10:00"), "+01:00", "poslední neděle v říjnu 2027");
  assert.equal(z("2026-10-24T10:00"), "+02:00");
  assert.equal(z("2026-10-25T10:00"), "+01:00", "poslední neděle v říjnu 2026");
  assert.equal(z("2026-11-15T10:00"), "+01:00");
  assert.equal(pragueIso("2026-12-12T07:05"), "2026-12-12T07:05:00+01:00");
});

test("rady: zveřejnění je přesně od minuty v rozvrhu (včetně) a jen v daném jazyce", () => {
  const p = ALL.find((x) => x.id === "zasoba-pitne-vody");
  const at = Date.parse(p.published);
  assert.equal(p.published, "2026-12-09T18:30:00+01:00");
  assert.equal(isPublished(p, at - 1), false);
  assert.equal(isPublished(p, at), true);
  assert.equal(publishedRady(at).some((x) => x.id === p.id), true);
  assert.equal(publishedRady(at - 1).some((x) => x.id === p.id), false);
  assert.equal(findRada(p.cs.slug, "cs", at).id, p.id);
  assert.equal(findRada(p.en.slug, "en", at).id, p.id);
  assert.equal(findRada(p.en.slug, "cs", at), null, "anglický slug v české sekci neexistuje");
  assert.equal(findRada(p.cs.slug, "en", at), null);
  assert.equal(findRada("neni", "cs", at), null);
  assert.equal(radaUrl(p, "cs"), `/clanky/${p.cs.slug}`);
  assert.equal(radaUrl(p, "en"), `/en/articles/${p.en.slug}`);
  assert.equal(radaUrl(p), radaUrl(p, "cs"));
  // dvojice odkazů: zveřejněný -> odkaz, nezveřejněný -> holý text, přívěsek atributů se zahodí
  assert.equal(resolveLinks(`a <a href="rada:${p.id}" class="x">T</a> b`, "cs", at), `a <a href="${radaUrl(p, "cs")}">T</a> b`);
  assert.equal(resolveLinks(`<a href="rada:${p.id}">T</a>`, "cs", at - 1), "T");
  assert.equal(resolveLinks(`<a href="rada:neexistuje">T</a>`, "cs", at), "T");
  assert.equal(resolveLinks(`<a href="https://x.cz/">T</a>`, "cs", at), `<a href="https://x.cz/">T</a>`);
});

test("rady: stránka článku – přesné údaje v hlavičce, JSON-LD, zdrojích a doporučených článcích", async () => {
  const origin = "https://vypadlo.cz";
  const now = Date.parse("2026-12-30T10:00:00Z");
  const base = ALL.find((x) => x.id === "zasoba-pitne-vody"); // kategorie pripravenost
  const ld = (html) => JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)[1])["@graph"];
  const html = await radaPage({ origin, rada: base, lang: "en", now }).text();
  const g = ld(html);
  const post = g.find((n) => n["@type"] === "BlogPosting");
  assert.equal(post.headline, base.en.h1);
  assert.equal(post.name, base.en.title);
  assert.equal(post.datePublished, "2026-12-09T18:30:00+01:00");
  assert.equal(post.dateModified, "2026-12-09T18:30:00+01:00");
  assert.equal(post.inLanguage, "en");
  assert.equal(post.articleSection, "Preparedness");
  assert.equal(post.image, `${origin}/og-en.jpg`);
  assert.equal(post.mainEntityOfPage, `${origin}/en/articles/${base.en.slug}`);
  assert.deepEqual(post.author, { "@type": "Organization", name: "vypadlo.cz", url: `${origin}/` });
  assert.equal(post.publisher.logo.url, `${origin}/icon-512.png`);
  assert.deepEqual(post.citation, base.sources.map((s) => s.url));
  assert.ok(post.wordCount > 1000);
  assert.deepEqual(g.find((n) => n["@type"] === "BreadcrumbList").itemListElement, [
    { "@type": "ListItem", position: 1, name: "Map", item: `${origin}/en/` },
    { "@type": "ListItem", position: 2, name: "Articles", item: `${origin}/en/articles` },
    { "@type": "ListItem", position: 3, name: base.en.h1, item: `${origin}/en/articles/${base.en.slug}` },
  ]);
  const faq = g.find((n) => n["@type"] === "FAQPage");
  assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), base.en.faq);
  assert.match(html, /<link rel="canonical" href="https:\/\/vypadlo\.cz\/en\/articles\/storing-drinking-water-at-home">/);
  assert.match(html, new RegExp(`<link rel="alternate" hreflang="cs" href="${origin}/clanky/${base.cs.slug}">`));
  assert.match(html, /<meta property="article:section" content="Preparedness">/);
  assert.match(html, /<meta property="article:modified_time" content="2026-12-09T18:30:00\+01:00">/);
  assert.match(html, /Preparedness · published <time datetime="2026-12-09T18:30:00\+01:00">9 December 2026<\/time> · \d+ min read<\/p>/);
  assert.doesNotMatch(html, /updated <time/);
  assert.match(html, /<a href="\/en\/">Map<\/a> › <a href="\/en\/articles">Articles<\/a> ›/);
  for (const s of base.sources) assert.ok(html.includes(`<li><a href="${s.url}" rel="noopener">${s.name.replace(/&/g, "&amp;")}</a></li>`), s.url);
  // doporučené: nejvýš 4, nikdy článek sám, nejdřív stejná kategorie, jen zveřejněné
  const rel = html.slice(html.indexOf("More articles"));
  const relLinks = [...rel.matchAll(/<div class="row-title"><a href="([^"]+)">/g)].map((m) => m[1]);
  assert.equal(relLinks.length, 4);
  assert.ok(!relLinks.includes(radaUrl(base, "en")));
  const pub = publishedRady(now).filter((r) => r.id !== base.id);
  const same = pub.filter((r) => r.category === base.category).map((r) => radaUrl(r, "en"));
  assert.deepEqual(relLinks.slice(0, same.length), same.slice(0, 4), "stejná kategorie jako první");
  assert.deepEqual(relLinks.slice(same.length), pub.filter((r) => r.category !== base.category).map((r) => radaUrl(r, "en")).slice(0, 4 - same.length));
  assert.match(rel, /<div class="row-when meta">Preparedness · 16 December 2026<\/div>/);

  // čeština: aktualizováno, krátký text (min. 3 minuty), dlouhý nadpis -> headline = title, nepublikovaný odkaz jako text, FAQ bez sekce
  const synth = {
    ...base,
    modified: "2026-12-20T10:00:00+01:00",
    sources: [{ name: "A & <B>", url: "https://x.cz/?a=1&b=2" }],
    cs: { ...base.cs, h1: "H".repeat(111), body: `<p>Krátký text s <a href="rada:${ALL[0].id}">budoucím</a> a <a href="rada:${base.id}x">cizím</a> odkazem.</p>`, faq: [] },
  };
  const cs = await radaPage({ origin, rada: synth, lang: "cs", now }).text();
  assert.match(cs, /Připravenost · zveřejněno <time datetime="2026-12-09T18:30:00\+01:00">9\. 12\. 2026<\/time> · aktualizováno <time datetime="2026-12-20T10:00:00\+01:00">20\. 12\. 2026<\/time> · čtení na 3 minut<\/p>/);
  const pc = ld(cs).find((n) => n["@type"] === "BlogPosting");
  assert.equal(pc.headline, base.cs.title, "h1 přes 110 znaků -> headline z title");
  assert.equal(pc.dateModified, "2026-12-20T10:00:00+01:00");
  assert.equal(pc.wordCount, 7);
  assert.equal(pc.image, `${origin}/og.jpg`);
  assert.equal(pc.articleSection, "Připravenost");
  assert.match(cs, /<li><a href="https:\/\/x\.cz\/\?a=1&amp;b=2" rel="noopener">A &amp; &lt;B&gt;<\/a><\/li>/, "název a adresa zdroje se escapují");
  assert.ok(!ld(cs).some((n) => n["@type"] === "FAQPage"), "prázdné FAQ nemá schema");
  assert.doesNotMatch(cs, /Časté otázky/);
  assert.match(cs, /Krátký text s budoucím a cizím odkazem\./);
  // před zveřejněním ostatních: žádné „Další články“
  const alone = await radaPage({ origin, rada: base, lang: "cs", now: Date.parse("2026-12-01T00:00:00Z") }).text();
  assert.doesNotMatch(alone, /Další články/);
  // h1 přesně 110 znaků zůstane
  const edge = { ...base, cs: { ...base.cs, h1: "H".repeat(110) } };
  assert.equal(ld(await radaPage({ origin, rada: edge, lang: "cs", now }).text()).find((n) => n["@type"] === "BlogPosting").headline, "H".repeat(110));
  // délka čtení: 1000 slov = 5 minut (200 slov/min)
  const longBody = { ...base, cs: { ...base.cs, body: `<p>${"slovo ".repeat(1000)}</p>` } };
  assert.match(await radaPage({ origin, rada: longBody, lang: "cs", now }).text(), /čtení na 5 minut/);
});

test("rady: přehled /clanky a /en/articles – jen zveřejněné, nejnovější první, s kategorií a datem", async () => {
  const origin = "https://vypadlo.cz";
  const now = Date.parse("2026-12-10T00:00:00Z"); // zveřejněny jen 4 (7. a 9. 12.)
  const pub = publishedRady(now);
  assert.deepEqual(pub.map((p) => p.id), ["zasoba-pitne-vody", "slovnik-vypadku", "havarie-vs-odstavka-vody", "pripravenost-na-blackout"]);
  const en = await radyEnPage({ origin, now }).text();
  const links = [...en.matchAll(/<div class="row-title"><a href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(links, pub.map((p) => radaUrl(p, "en")));
  assert.match(en, /<div class="row-when meta">Preparedness · 9 December 2026<\/div>/);
  assert.match(en, /<div class="row-when meta">Explainers · 7 December 2026<\/div>/);
  assert.match(en, /<link rel="alternate" hreflang="cs" href="https:\/\/vypadlo\.cz\/clanky">/);
  assert.match(en, /<link rel="canonical" href="https:\/\/vypadlo\.cz\/en\/articles">/);
  const cs = await editorialsPage({ origin, now }).text();
  const csLinks = [...cs.matchAll(/<div class="row-title"><a href="(\/clanky\/[^"]+)">/g)].map((m) => m[1]).slice(0, 4);
  assert.deepEqual(csLinks, pub.map((p) => radaUrl(p, "cs")));
  assert.match(cs, /<div class="row-when meta">Připravenost · 9\. 12\. 2026<\/div>/);
  assert.match(cs, /<h2>Rady a vysvětlení<\/h2>/);
  assert.doesNotMatch(cs, new RegExp(radaUrl(ALL[0], "cs")), "nezveřejněný článek v přehledu není");
  // bez zveřejněných rad není sekce „Rady a vysvětlení“, přehled dat zůstane
  const none = await editorialsPage({ origin, now: 0 }).text();
  assert.doesNotMatch(none, /Rady a vysvětlení/);
  assert.match(none, /<h2>Souhrny z dat<\/h2>/);
  assert.doesNotMatch(await radyEnPage({ origin, now: 0 }).text(), /class="row-title"/);
});

test("rady: úvodní stránka – nejvýš 5 nejnovějších zveřejněných, přímé odkazy v daném jazyce", () => {
  const now = Date.parse("2026-12-31T12:00:00+01:00");
  for (const lang of ["cs", "en"]) {
    const links = [...radyHome(lang, now).matchAll(/<a href="([^"]+)">/g)].map((m) => m[1]);
    assert.deepEqual(links, publishedRady(now).slice(0, 5).map((p) => radaUrl(p, lang)));
    assert.equal(links.length, 5);
  }
  assert.equal(radyHome("cs", Date.parse("2026-12-01T00:00:00Z")), "", "před prvním termínem nic");
});
