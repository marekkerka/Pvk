// SEO: do statického index.html vložíme aktuální havárie (vyhledávače i agenti
// je vidí bez JavaScriptu), canonical/OG a strukturovaná data. Stránky míst
// (/praha/<mc>/…) a havárií jsou v pages.js.

import { allTankers } from "./data.js";
import { SPRITE, icon, siteHeader, siteFooter } from "./icons.js";
import { fmtLocal } from "./i18n.js";
import { slimStringify, compactForClient } from "./http.js";

export const SITE_NAME = "vypadlo.cz – výpadky vody v Česku";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function slugify(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function havarieItemHtml(h, lang = "cs") {
  const mc = slugify(h.mestskaCast || "");
  const base = lang === "en" ? "/en/prague" : "/praha";
  const where = h.mestskaCast ? `<a href="${base}/${mc}/">${esc(h.mestskaCast)}</a>` : "";
  const area = h.castObce && mc ? ` · <a href="${base}/${mc}/${slugify(h.castObce)}/">${esc(h.castObce)}</a>` : h.castObce ? ` · ${esc(h.castObce)}` : "";
  const title = h.udalost ? `<a href="${esc(h.udalost)}">${esc(h.adresa)}</a>` : esc(h.adresa);
  const affecting = h.impactsUrl || h.supplyUrl;
  return `<li class="row ${affecting ? "out" : "calm"}"><span class="badge-ic">${icon(affecting ? "drop-off" : "wrench")}</span><div class="row-main">
<div class="row-kind">${affecting ? (lang === "en" ? "Supply affected" : "Omezení dodávky") : lang === "en" ? "No supply impact" : "Havárie bez omezení dodávky"}${h.cisterny.length ? ` · ${h.cisterny.length}× ${lang === "en" ? "tanker" : "cisterna"}` : ""}</div>
<div class="row-title">${title}</div><div class="row-when meta">${where}${area}${h.upresneni ? ` · ${esc(h.upresneni)}` : ""}</div></div></li>`;
}

/** Statický výpis havárií omezujících dodávku (pro HTML bez JS). */
export function havarieListHtml(data, lang = "cs") {
  const affecting = data.havarie.filter((h) => h.impactsUrl || h.supplyUrl);
  if (!affecting.length) return `<p class="empty">${lang === "en" ? "PVK reports no incident affecting the water supply right now." : "PVK teď nehlásí žádnou havárii s omezením dodávky vody."}</p>`;
  return `<ul class="rows">${affecting.map((h) => havarieItemHtml(h, lang)).join("")}</ul>`;
}

export function tankersListHtml(data, lang = "cs") {
  const t = allTankers(data);
  if (!t.length) return `<p class="empty">${lang === "en" ? "No tankers are reported right now." : "Teď nejsou hlášené žádné cisterny."}</p>`;
  return `<ul class="rows">${t
    .map(
      (c) => `<li class="row tank"><span class="badge-ic">${icon("truck")}</span><div class="row-main">
<div class="row-kind">${c.instalovano ? (lang === "en" ? "On site" : "Na místě") : lang === "en" ? "On the way" : "Na cestě"} · ${esc(c.typ || "cisterna")}</div><div class="row-title">${esc(c.adresa)}</div>
<div class="row-when meta">${lang === "en" ? "Incident" : "Havárie"} ${esc([c.havarie.castObce, c.havarie.adresa].filter(Boolean).join(", "))}</div></div></li>`,
    )
    .join("")}</ul>`;
}

const KIND = { probiha: "Přerušení dodávky", zakal: "Zákal vody", nepitna: "Nepitná voda", planovana: "Plánovaná odstávka" };
const KIND_EN = { probiha: "Supply interrupted", zakal: "Cloudy water", nepitna: "Non-drinkable water", planovana: "Planned shutdown" };

/** „Dudkova 530, Praha“ -> {street:"Dudkova", town:"Praha"}; „Lešetice, 41“ -> {street:null, town:"Lešetice"}. */
export function splitAddress(a) {
  const [left, right = ""] = String(a).split(/,\s*/);
  if (/^\d+\w*$/.test(right)) return { street: null, town: left };
  // „Držkov 1“ (bez čárky) = obec a číslo popisné, ne ulice
  if (!right) return { street: null, town: left.replace(/\s+(č\.\s*p\.\s*)?\d+[\w/]*$/, "").trim() || null };
  return { street: left.replace(/\s+\d+\w*$/, ""), town: right || null };
}

/** Popisek místa výluky: „Dudkova, Bechyňská a další · Praha“. */
// Adresy Veolie uvádějí místo obce i část s římským číslem: „Děčín XXV-Chmelnice“ → obec Děčín, část Chmelnice
export const ROMAN_PART = /^(.+?)\s+[IVXLC]+-(\p{Lu}.*)$/u;
// „Děčín XXXIV-Chlum“ → „Děčín – Chlum“ (římské číslo části obce čtenáři nic neřekne)
export const townLabel = (t) => {
  const m = ROMAN_PART.exec(t);
  return m ? `${m[1]} – ${m[2]}` : t;
};

export function eventPlace(ev, lang = "cs") {
  if (ev.place) return lang === "en" ? ev.place.replace(/ a další\b/g, " and more") : ev.place;
  const streets = [];
  const towns = [];
  for (const a of ev.addresses) {
    const { street, town } = splitAddress(a.adresa);
    if (street && !streets.includes(street)) streets.push(street);
    if (town && !towns.includes(town)) towns.push(town);
  }
  const more = lang === "en" ? " and more" : " a další";
  const s = streets.slice(0, 3).join(", ") + (streets.length > 3 ? more : "");
  const t = towns.slice(0, 2).map(townLabel).join(", ") + (towns.length > 2 ? more : "");
  return [s, t].filter(Boolean).join(" · ") || (lang === "en" ? "Location not given" : "Místo neuvedeno");
}

const shortTime = (iso, lang = "cs") => fmtLocal(lang, iso);

/** Řádek výpadku (stejná struktura jako v app.js). */
export function outageRowHtml(ev, lang = "cs") {
  const en = lang === "en";
  const planned = ev.kind === "planovana";
  const when = planned
    ? `${shortTime(ev.start, lang)} – ${shortTime(ev.end, lang) || "?"}`
    : `${ev.startText === "Zahájeno" || !ev.start ? (en ? "ongoing" : "probíhá") : `${en ? "since" : "od"} ${shortTime(ev.start, lang)}`} · ${en ? "end" : "konec"} ${shortTime(ev.end, lang) || (en ? "not given yet" : "zatím neuveden")}`;
  const n = ev.addresses.length;
  const who = { PVK: "PVK", SCVK: "SčVK", VP: "Vodárna Plzeň" }[ev.zdroj] || (en ? "Veolia map" : "mapa Veolie");
  const link = en ? ev.clanekEn : ev.clanek;
  const nTxt = n ? ` · ${en ? `${n} ${n === 1 ? "address" : "addresses"}` : `${n} ${n === 1 ? "adresa" : n < 5 ? "adresy" : "adres"}`}` : "";
  return `<li class="row ${planned ? "plan" : "out"}"><span class="badge-ic">${icon(planned ? "calendar" : "drop-off")}</span><div class="row-main">
<div class="row-kind">${(en ? KIND_EN : KIND)[ev.kind] || (en ? "Outage" : "Výpadek")}</div><div class="row-title">${link ? `<a href="${esc(link)}">${esc(eventPlace(ev, lang))}</a>` : esc(eventPlace(ev, lang))}</div>
<div class="row-when meta">${esc(when)}${nTxt} · ${who}</div></div></li>`;
}

const EXTRA_ICON = { voda: "drop-off", teplo: "flame", elektrina: "bolt", plyn: "flame" };
const EXTRA_NAME = { voda: ["Voda", "Water"], teplo: ["Teplo", "Heating"], elektrina: ["Elektřina", "Power"], plyn: ["Plyn", "Gas"] };
const EXTRA_WHO = { "veolia-scv": "1. SčV", vakjno: "VAK Jablonné", tsdb: "TSDB", tkopr: "TEPLO Kopřivnice", mbpk: "MěBP Kralupy", cenergy: "C-Energy", tot: "Teplárna Otrokovice", chevak: "CHEVAK", vaknb: "VaK Nymburk", vschrudim: "VS Chrudim", vhos: "VHOS", aquaservis: "AQUA SERVIS", tprerov: "Teplo Přerov", thmu: "THMÚ", vhskh: "VHS Vrchlice-Maleč", scvoda: "Středočeská voda", mevakdk: "MěVaK Dvůr Králové", pelhr: "Pelhřimovská vodárenská", vaktu: "VaK Trutnov", vakjes: "VaK Jesenicka", aquaconsult: "Aquaconsult", desky: "úřední deska", cezlds: "ČEZ ESCO", sateza: "SATEZA", tts: "TTS energo", epribram: "Energo Příbram", "veolia-svas": "Středočeské vodárny", "veolia-vz": "Vodárna Zlín", "veolia-movo": "Středomoravská vodárenská", jkot: "Jihlavské kotelny", ppd: "PPD", vakbr: "VaK Bruntál", egd: "EG.D", vakhod: "VaK Hodonín", distep: "DISTEP", etas: "Energetika Třinec", cezd: "ČEZ Distribuce", vodakva: "VODAKVA", vakhb: "VaK Havlíčkův Brod", vakbv: "VaK Břeclav", vakpce: "VAK Pardubice", spvs: "ŠPVS", vakkm: "VaK Kroměříž", vakmb: "VaK Mladá Boleslav", bvk: "BVK", ovak: "OVAK", vas: "VAS", smvak: "SmVaK", pltep: "Plzeňská teplárenská", eop: "EOP", thhk: "THHK", tb: "Teplárny Brno", khp: "KHP", cezt: "ČEZ Teplárenská", vakvyskov: "VaK Vyškov", vakrk: "VaK Rychnov", vakna: "VaK Náchod", vakprerov: "VaK Přerov", pre: "PREdistribuce", ptas: "Pražská teplárenská", vecr: "Veolia Energie" };

/** Řádek výpadku z dalších zdrojů (teplo, elektřina, vodárny s vlastním zdrojem). */
export function extraRowHtml(o, lang = "cs") {
  const en = lang === "en";
  const i = en ? 1 : 0;
  const name = o.subUtility === "tepla-voda" ? (en ? "Hot water" : "Teplá voda") : (EXTRA_NAME[o.utility] || ["Služba", "Service"])[i];
  const kind = o.kind === "planovana" ? (en ? "planned shutdown" : "plánovaná odstávka") : en ? "fault" : "porucha";
  const when = `${o.start ? `${en ? "since" : "od"} ${shortTime(o.start, lang)}` : en ? "ongoing" : "probíhá"} · ${en ? "end" : "konec"} ${shortTime(o.endEst, lang) || (en ? "not given yet" : "zatím neuveden")}`;
  const link = en ? o.clanekEn : o.clanek;
  return `<li class="row out"><span class="badge-ic">${icon(EXTRA_ICON[o.utility] || "alert")}</span><div class="row-main">
<div class="row-kind">${esc(`${name} – ${kind}`)}</div><div class="row-title">${link ? `<a href="${esc(link)}">${esc(o.place || "")}</a>` : esc(o.place || "")}</div>
<div class="row-when meta">${esc(when)} · ${esc(EXTRA_WHO[o.provider] || o.provider)}</div></div></li>`;
}

export function outagesListHtml(data, lang = "cs") {
  const now = data.events.filter((e) => e.kind !== "planovana");
  const extra = (data.extra?.outages || []).filter((o) => o.status === "probiha");
  if (!now.length && !extra.length) return `<li class="empty">${lang === "en" ? "No outage is reported right now." : "Teď není hlášený žádný výpadek."}</li>`;
  return now.map((e) => outageRowHtml(e, lang)).join("") + extra.map((o) => extraRowHtml(o, lang)).join("");
}

/** Obohatí index.html o aktuální obsah. */
function jsonLd(origin, data) {
  const graph = [
    {
      "@type": "WebSite",
      "@id": `${origin}/#web`,
      name: SITE_NAME,
      url: `${origin}/`,
      inLanguage: "cs",
      description: "Neoficiální přehled havárií, odstávek vody a cisteren s pitnou vodou v Česku s upozorněním do telefonu.",
    },
  ];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

class SetHtml {
  constructor(html) {
    this.html = html;
  }
  element(el) {
    el.setInnerContent(this.html, { html: true });
  }
}

const HOME = {
  cs: {
    title: "Výpadky vody, proudu a tepla – havárie a odstávky | vypadlo.cz",
    desc: "Neteče voda nebo nejde proud? Zadejte adresu: uvidíte havárie a odstávky vody, elektřiny i tepla, kdy skončí a kde je cisterna. Upozornění do telefonu.",
    og: "Zadejte adresu a zjistěte, jestli vám teče voda, do kdy potrvá výpadek a kde je nejbližší cisterna. Upozornění do telefonu.",
  },
  en: {
    title: "Water, power and heating outages in Czechia | vypadlo.cz",
    desc: "No water or power? Enter your address to see water, power and heating outages and shutdowns, when they end and where the nearest tanker is. Alerts on your phone.",
    og: "Enter your address to see whether you have water, how long an outage will last and where the nearest tanker is. Alerts on your phone.",
  },
};

export function enhanceIndex(response, { origin, data, env, lang = "cs", towns = [], css = null, initialJson = null }) {
  const H = HOME[lang];
  const self = lang === "en" ? `${origin}/en/` : `${origin}/`;
  // ověření ve vyhledávačích (Google Search Console, Seznam Webmaster, Bing) – kódy z proměnných Workeru
  const verify = [
    env?.GOOGLE_SITE_VERIFICATION && `<meta name="google-site-verification" content="${esc(env.GOOGLE_SITE_VERIFICATION)}" />`,
    env?.SEZNAM_WMT && `<meta name="seznam-wmt" content="${esc(env.SEZNAM_WMT)}" />`,
    env?.BING_MSVALIDATE && `<meta name="msvalidate.01" content="${esc(env.BING_MSVALIDATE)}" />`,
  ].filter(Boolean);
  const head = [
    ...verify,
    `<link rel="canonical" href="${self}" />`,
    `<link rel="alternate" hreflang="cs" href="${origin}/" /><link rel="alternate" hreflang="en" href="${origin}/en/" /><link rel="alternate" hreflang="x-default" href="${origin}/" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${self}" />`,
    `<meta property="og:title" content="${esc(H.title)}" />`,
    `<meta property="og:description" content="${esc(H.og)}" />`,
    `<meta property="og:locale" content="${lang === "en" ? "en_GB" : "cs_CZ"}" />`,
    `<script>window.__LANG=${JSON.stringify(lang)}</script>`,
    `<meta property="og:image" content="${origin}/${lang === "en" ? "og-en.jpg" : "og.jpg"}" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<link rel="alternate" type="text/plain" href="/llms.txt" title="Popis pro AI agenty" />`,
    `<link rel="alternate" type="application/atom+xml" href="${lang === "en" ? "/en/feed.xml" : "/feed.xml"}" title="${lang === "en" ? "New outages" : "Nové výpadky"}" />`,
  ];
  if (data) head.push(`<script type="application/ld+json">${jsonLd(origin, data)}</script>`);
  // data jako JSON (JSON.parse je u velkých dat rychlejší než parsování JS literálu – méně blokuje hlavní vlákno)
  if (data) head.push(`<script id="initial-data" type="application/json">${(initialJson || slimStringify(compactForClient(data))).replace(/</g, "\\u003c")}</script>`);
  // měření (Cloudflare Web Analytics) vkládá analyticsSnippet v src/index.js do všech HTML stránek

  let rw = new HTMLRewriter().on("head", {
    element(el) {
      el.append(head.join("\n"), { html: true });
    },
  });
  // styly: vlastní CSS vložené do HTML, CSS mapy (Leaflet) bez blokování vykreslení
  if (css) rw = rw.on('link[href="/style.css"]', { element: (el) => el.replace(`<style>${css}</style>`, { html: true }) });
  rw = rw.on('link[href="/vendor/leaflet/leaflet.css"]', {
    element: (el) =>
      el.replace(`<link rel="preload" as="style" href="/vendor/leaflet/leaflet.css" onload="this.onload=null;this.rel='stylesheet'" /><noscript><link rel="stylesheet" href="/vendor/leaflet/leaflet.css" /></noscript>`, { html: true }),
  });
  rw = rw
    .on("#hdr", { element: (el) => el.replace(SPRITE + siteHeader("mapa", lang, lang === "en" ? "/" : "/en/"), { html: true }) })
    .on("#ftr", { element: (el) => el.replace(siteFooter(lang), { html: true }) });
  if (lang === "en") {
    rw = rw
      .on("html", { element: (el) => el.setAttribute("lang", "en") })
      .on("title", new SetHtml(esc(H.title)))
      .on('meta[name="description"]', { element: (el) => el.setAttribute("content", H.desc) })
      .on("[data-en]", { element: (el) => { el.setInnerContent(unescapeAttr(el.getAttribute("data-en")), { html: true }); el.removeAttribute("data-en"); } })
      .on("[data-en-placeholder]", { element: (el) => el.setAttribute("placeholder", el.getAttribute("data-en-placeholder")) })
      .on("[data-en-aria]", { element: (el) => el.setAttribute("aria-label", el.getAttribute("data-en-aria")) });
  }
  if (towns.length) {
    const base = lang === "en" ? "/en/town/" : "/obec/";
    const chips = towns
      .slice(0, 24)
      .map((t) => `<a href="${base}${esc(t.slug)}">${esc(lang === "en" && t.obec === "Praha" ? "Prague" : t.obec)}</a>`)
      .join(" ");
    rw = rw.on("#townChips", new SetHtml(`${chips} <a href="${lang === "en" ? "/en/towns" : "/obce"}">${lang === "en" ? "All towns" : "Všechny obce"} →</a>`));
  }
  if (data) {
    rw = rw
      .on("#tankers", new SetHtml(tankersListHtml(data, lang)))
      .on("#outages", new SetHtml(outagesListHtml(data, lang)));
  }
  const res = rw.transform(response);
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "public, max-age=30");
  return new Response(res.body, { status: res.status, headers });
}

export function robotsTxt(origin) {
  return new Response(
    `# Content Signals (https://contentsignals.org, ADR 0029): vyhledávání a odpovědi AI s odkazem ano, trénování AI ne\nUser-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\nDisallow: /api/confirm\nDisallow: /api/unsubscribe\nDisallow: /api/subscribe\nDisallow: /api/data\n\nSitemap: ${origin}/sitemap.xml\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } },
  );
}

/** Sitemap: urls = [{loc, lastmod?, changefreq?, priority?}] */
export function sitemapXml(urls) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}${u.changefreq ? `<changefreq>${u.changefreq}</changefreq>` : ""}${u.priority ? `<priority>${u.priority}</priority>` : ""}</url>`,
  )
  .join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

/** HTMLRewriter vrací hodnotu atributu tak, jak je v HTML (s entitami) – pro vložení jako HTML je dekódujeme. */
function unescapeAttr(v) {
  return String(v || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
