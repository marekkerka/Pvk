// Rady a vysvětlení v sekci Články (/clanky/<slug>, /en/articles/<slug>) – evergreen texty o přípravě
// na výpadky a o odborných pojmech, česky i anglicky. Texty jsou v src/rady/<id>.js, tady je rozvrh
// zveřejnění, odkazy a vykreslení. Článek se ukáže (stránka, přehled, sitemap, odkazy z jiných rad) až
// od svého data – blog roste postupně a datum zveřejnění je pravdivé (ADR 0033).

import { pageShell, esc } from "./shell.js";
import { POSTS } from "./rady/index.js";

/** Rozvrh zveřejnění (místní čas Praha). Pořadí = pořadí vydání. */
export const SCHEDULE = [
  ["pripravenost-na-blackout", "2026-12-07T21:45"],
  ["havarie-vs-odstavka-vody", "2026-12-07T21:45"],
  ["slovnik-vypadku", "2026-12-07T21:45"],
  ["zasoba-pitne-vody", "2026-12-09T18:30"],
  ["planovana-odstavka-elektriny", "2026-12-12T07:00"],
  ["lednice-mrazak-vypadek", "2026-12-16T14:45"],
  ["zamrzle-potrubi-vodomer", "2026-12-18T08:40"],
  ["distributor-vs-obchodnik", "2026-12-23T17:50"],
  ["cisterna-nahradni-zasobovani", "2026-12-25T17:50"],
  ["kalamita-obnova-dodavky", "2026-12-28T09:40"],
  ["jak-k-vam-jde-elektrina", "2026-12-29T13:30"],
  ["svetlo-vareni-teplo-bez-proudu", "2027-01-02T13:25"],
  ["topna-sezona-pravidla", "2027-01-05T12:05"],
  ["nahrada-za-vypadek-elektriny", "2027-01-06T10:20"],
  ["bez-vody-v-byte", "2027-01-09T15:45"],
  ["jistic-chranic-prepetova-ochrana", "2027-01-12T17:40"],
  ["zakalena-voda-po-oprave", "2027-01-16T08:35"],
  ["blackout-prenosova-soustava", "2027-01-20T08:45"],
  ["nouzove-zavazadlo", "2027-01-26T07:40"],
  ["jak-funguje-dalkove-vytapeni", "2027-01-29T20:50"],
  ["hlavni-uzaver-vody-vodomer", "2027-02-04T15:45"],
  ["zalozni-zdroje-elektriny", "2027-02-09T14:15"],
  ["mobilni-sit-pri-blackoutu", "2027-02-11T07:25"],
  ["vodojem-tlakova-pasma", "2027-02-15T13:00"],
  ["prava-odberatele-vody", "2027-02-18T09:05"],
  ["unik-plynu-co-delat", "2027-02-23T19:05"],
  ["teplota-teple-vody-legionela", "2027-03-01T12:15"],
  ["vodovodni-sit-pojmy", "2027-03-04T13:45"],
  ["zdravotnicke-pristroje-vypadek-proudu", "2027-03-10T11:35"],
  ["letni-odstavka-teple-vody", "2027-03-13T20:15"],
];

export const CATEGORIES = {
  pripravenost: ["Připravenost", "Preparedness"],
  voda: ["Voda", "Water"],
  elektrina: ["Elektřina", "Electricity"],
  teplo: ["Teplo a plyn", "Heating and gas"],
  pojmy: ["Odborné pojmy", "Explainers"],
};

const WHEN = new Map(SCHEDULE.map(([id, at]) => [id, at]));
/** Pražský místní čas -> ISO s posunem (zimní/letní čas podle data, poslední neděle v březnu/říjnu). */
export function pragueIso(local) {
  const [d, t] = local.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const lastSun = (mo) => {
    const x = new Date(Date.UTC(y, mo, 0));
    return x.getUTCDate() - x.getUTCDay();
  };
  const summer = (m > 3 && m < 10) || (m === 3 && day >= lastSun(3)) || (m === 10 && day < lastSun(10));
  return `${d}T${t}:00${summer ? "+02:00" : "+01:00"}`;
}

export const ALL = POSTS.filter((p) => WHEN.has(p.id))
  .map((p) => ({ ...p, published: pragueIso(WHEN.get(p.id)), modified: p.updated ? pragueIso(p.updated) : pragueIso(WHEN.get(p.id)) }))
  .sort((a, b) => b.published.localeCompare(a.published) || SCHEDULE.findIndex((s) => s[0] === b.id) - SCHEDULE.findIndex((s) => s[0] === a.id));

export const isPublished = (p, now = Date.now()) => Date.parse(p.published) <= now;
export const publishedRady = (now = Date.now()) => ALL.filter((p) => isPublished(p, now));
export const radaUrl = (p, lang = "cs") => (lang === "en" ? `/en/articles/${p.en.slug}` : `/clanky/${p.cs.slug}`);
export const findRada = (slug, lang = "cs", now = Date.now()) => ALL.find((p) => p[lang].slug === slug && isPublished(p, now)) || null;

const fmtDate = (iso, lang) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return lang === "en" ? `${d} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}` : `${d}. ${m}. ${y}`;
};
const words = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const L = (lang) => (cs, en) => (lang === "en" ? en : cs);

/** Odkazy `rada:<id>` -> adresa článku v daném jazyce; na dosud nezveřejněný článek jen text. */
export function resolveLinks(html, lang, now = Date.now()) {
  return html.replace(/<a href="rada:([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/g, (m, id, text) => {
    const p = ALL.find((x) => x.id === id);
    return p && isPublished(p, now) ? `<a href="${radaUrl(p, lang)}">${text}</a>` : text;
  });
}

const row = (p, lang) =>
  `<li class="row"><div class="row-main"><div class="row-title"><a href="${radaUrl(p, lang)}">${esc(p[lang].h1)}</a></div><div class="row-note meta">${esc(p[lang].lead)}</div><div class="row-when meta">${esc(CATEGORIES[p.category][lang === "en" ? 1 : 0])} · ${fmtDate(p.published, lang)}</div></div></li>`;

/** Seznam rad pro přehled /clanky a /en/articles. */
export function radyList(lang = "cs", now = Date.now()) {
  return publishedRady(now).map((p) => row(p, lang)).join("");
}

/** Nejnovější rady na úvodní stránce (přímé odkazy, ať se k článkům dostanou lidé i vyhledávače). */
export function radyHome(lang = "cs", now = Date.now(), limit = 5) {
  return publishedRady(now)
    .slice(0, limit)
    .map((p) => `<li class="row"><div class="row-main"><div class="row-title"><a href="${radaUrl(p, lang)}">${esc(p[lang].h1)}</a></div><div class="row-when meta">${esc(CATEGORIES[p.category][lang === "en" ? 1 : 0])} · ${fmtDate(p.published, lang)}</div></div></li>`)
    .join("");
}

/** /clanky/<slug> a /en/articles/<slug> */
export function radaPage({ origin, rada: p, lang = "cs", now = Date.now() }) {
  const t = L(lang);
  const x = p[lang];
  const path = radaUrl(p, lang);
  const listPath = lang === "en" ? "/en/articles" : "/clanky";
  const home = lang === "en" ? "/en/" : "/";
  const cat = CATEGORIES[p.category][lang === "en" ? 1 : 0];
  const body = resolveLinks(x.body, lang, now);
  const minutes = Math.max(3, Math.round(words(body) / 200));
  const pub = publishedRady(now).filter((r) => r.id !== p.id);
  const related = [...pub.filter((r) => r.category === p.category), ...pub.filter((r) => r.category !== p.category)].slice(0, 4);
  const faq = x.faq || [];
  const html = `<nav class="crumbs" aria-label="${t("Drobečková navigace", "Breadcrumbs")}"><a href="${home}">${t("Mapa", "Map")}</a> › <a href="${listPath}">${t("Články", "Articles")}</a> › <span aria-current="page">${esc(x.h1)}</span></nav>
<article class="card editorial">
<h1>${esc(x.h1)}</h1>
<p class="meta">${esc(cat)} · ${t("zveřejněno", "published")} <time datetime="${p.published}">${fmtDate(p.published, lang)}</time>${p.modified !== p.published ? ` · ${t("aktualizováno", "updated")} <time datetime="${p.modified}">${fmtDate(p.modified, lang)}</time>` : ""} · ${t(`čtení na ${minutes} minut`, `${minutes} min read`)}</p>
<p class="lead"><strong>${esc(x.lead)}</strong></p>
${body}
${faq.length ? `<h2>${t("Časté otázky", "Frequently asked questions")}</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}` : ""}
<h2>${t("Zdroje", "Sources")}</h2>
<ul>${p.sources.map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a></li>`).join("")}</ul>
<p class="meta">${t(
    "Článek má obecně informativní povahu. Závazné jsou vždy pokyny provozovatele (vodárny, distributora, teplárny) a předpisy v aktuálním znění. vypadlo.cz je neoficiální přehled výpadků z veřejných zdrojů.",
    "This article is for general information only. Instructions from the operator (water company, distribution system operator, heating plant) and the current wording of regulations always take precedence. vypadlo.cz is an unofficial overview of outages built from public sources.",
  )} <a href="${home}">${t("Zkontrolujte svou adresu", "Check your address")}</a>.</p>
</article>
${related.length ? `<section class="card"><h2>${t("Další články", "More articles")}</h2><ul class="rows">${related.map((r) => row(r, lang)).join("")}</ul></section>` : ""}`;
  return pageShell({
    lang,
    origin,
    path,
    altPath: radaUrl(p, lang === "en" ? "cs" : "en"),
    title: `${x.title} | vypadlo.cz`,
    desc: x.desc,
    body: html,
    nav: "clanky",
    ogType: "article",
    modified: p.modified,
    head: `<meta property="article:published_time" content="${p.published}"><meta property="article:modified_time" content="${p.modified}"><meta property="article:section" content="${esc(cat)}">`,
    ld: [
      {
        "@type": "BlogPosting",
        headline: x.h1.length <= 110 ? x.h1 : x.title,
        name: x.title,
        description: x.desc,
        datePublished: p.published,
        dateModified: p.modified,
        inLanguage: lang,
        articleSection: cat,
        wordCount: words(body),
        mainEntityOfPage: origin + path,
        author: { "@type": "Organization", name: "vypadlo.cz", url: `${origin}/` },
        publisher: { "@type": "Organization", name: "vypadlo.cz", url: `${origin}/`, logo: { "@type": "ImageObject", url: `${origin}/icon-512.png` } },
        image: `${origin}/${lang === "en" ? "og-en.jpg" : "og.jpg"}`,
        citation: p.sources.map((s) => s.url),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t("Mapa", "Map"), item: origin + home },
          { "@type": "ListItem", position: 2, name: t("Články", "Articles"), item: origin + listPath },
          { "@type": "ListItem", position: 3, name: x.h1, item: origin + path },
        ],
      },
      ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] : []),
    ],
  });
}

/** /en/articles – anglický přehled (souhrny z dat jsou jen česky). */
export function radyEnPage({ origin, now = Date.now() }) {
  const body = `<nav class="crumbs" aria-label="Breadcrumbs"><a href="/en/">Map</a> › <span aria-current="page">Articles</span></nav>
<section class="card"><h1>Articles: advice and explainers on water, power and heating outages</h1>
<p class="meta">How to prepare for outages, what to do when the water, electricity or heating goes off, and what the technical terms used by Czech water companies, distribution system operators and heating plants mean. New articles are added regularly.</p>
<ul class="rows">${radyList("en", now)}</ul></section>`;
  return pageShell({
    lang: "en",
    origin,
    path: "/en/articles",
    altPath: "/clanky",
    title: "Articles: outage advice and explainers | vypadlo.cz",
    desc: "Practical advice on preparing for water, power and heating outages in Czechia, your rights as a customer and plain-English explanations of the technical terms.",
    body,
    nav: "clanky",
  });
}
