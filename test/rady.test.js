import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL, SCHEDULE, CATEGORIES, publishedRady, findRada, radaPage, radyEnPage, resolveLinks, radaUrl, pragueIso } from "../src/rady.js";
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
  // texty přibývají postupně (agenti), každý musí mít termín; po dopsání všech 30 platí rovnost
  for (const id of ids) assert.ok(SCHEDULE.some((s) => s[0] === id), `${id}: chybí v SCHEDULE`);
  assert.equal(ALL.length, POSTS.length);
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

test("rady: zveřejnění podle rozvrhu – stránka, přehled i odkazy až od data", { skip: POSTS.length < SCHEDULE.length }, () => {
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

test("rady: stránka článku má meta tagy, hreflang, BlogPosting a FAQ", { skip: !POSTS.length }, async () => {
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
});
