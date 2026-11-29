// SEO: do statického index.html vložíme aktuální havárie (vyhledávače i agenti
// je vidí bez JavaScriptu), canonical/OG a strukturovaná data. Stránky míst
// (/praha/<mc>/…) a havárií jsou v pages.js.

import { allTankers } from "./data.js";
import { SPRITE, icon, siteHeader, siteFooter } from "./icons.js";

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

function havarieItemHtml(h) {
  const mc = slugify(h.mestskaCast || "");
  const where = h.mestskaCast ? `<a href="/praha/${mc}/">${esc(h.mestskaCast)}</a>` : "";
  const area = h.castObce && mc ? ` · <a href="/praha/${mc}/${slugify(h.castObce)}/">${esc(h.castObce)}</a>` : h.castObce ? ` · ${esc(h.castObce)}` : "";
  const title = h.udalost ? `<a href="${esc(h.udalost)}">${esc(h.adresa)}</a>` : esc(h.adresa);
  const affecting = h.impactsUrl || h.supplyUrl;
  return `<li class="row ${affecting ? "out" : "calm"}"><span class="badge-ic">${icon(affecting ? "drop-off" : "wrench")}</span><div class="row-main">
<div class="row-kind">${affecting ? "Omezení dodávky" : "Havárie bez omezení dodávky"}${h.cisterny.length ? ` · ${h.cisterny.length}× cisterna` : ""}</div>
<div class="row-title">${title}</div><div class="row-when meta">${where}${area}${h.upresneni ? ` · ${esc(h.upresneni)}` : ""}</div></div></li>`;
}

/** Statický výpis havárií omezujících dodávku (pro HTML bez JS). */
export function havarieListHtml(data) {
  const affecting = data.havarie.filter((h) => h.impactsUrl || h.supplyUrl);
  if (!affecting.length) return `<p class="empty">PVK teď nehlásí žádnou havárii s omezením dodávky vody.</p>`;
  return `<ul class="rows">${affecting.map(havarieItemHtml).join("")}</ul>`;
}

export function tankersListHtml(data) {
  const t = allTankers(data);
  if (!t.length) return `<p class="empty">Teď nejsou hlášené žádné cisterny.</p>`;
  return `<ul class="rows">${t
    .map(
      (c) => `<li class="row tank"><span class="badge-ic">${icon("truck")}</span><div class="row-main">
<div class="row-kind">${c.instalovano ? "Na místě" : "Na cestě"} · ${esc(c.typ || "cisterna")}</div><div class="row-title">${esc(c.adresa)}</div>
<div class="row-when meta">Havárie ${esc([c.havarie.castObce, c.havarie.adresa].filter(Boolean).join(", "))}</div></div></li>`,
    )
    .join("")}</ul>`;
}

const KIND = { probiha: "Přerušení dodávky", zakal: "Zákal vody", nepitna: "Nepitná voda", planovana: "Plánovaná odstávka" };

/** „Dudkova 530, Praha“ -> {street:"Dudkova", town:"Praha"}; „Lešetice, 41“ -> {street:null, town:"Lešetice"}. */
export function splitAddress(a) {
  const [left, right = ""] = String(a).split(/,\s*/);
  if (/^\d+\w*$/.test(right)) return { street: null, town: left };
  return { street: left.replace(/\s+\d+\w*$/, ""), town: right || null };
}

/** Popisek místa výluky: „Dudkova, Bechyňská a další · Praha“. */
export function eventPlace(ev) {
  const streets = [];
  const towns = [];
  for (const a of ev.addresses) {
    const { street, town } = splitAddress(a.adresa);
    if (street && !streets.includes(street)) streets.push(street);
    if (town && !towns.includes(town)) towns.push(town);
  }
  const s = streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : "");
  const t = towns.slice(0, 2).join(", ") + (towns.length > 2 ? " a další" : "");
  return [s, t].filter(Boolean).join(" · ") || "Místo neuvedeno";
}

const shortTime = (iso) => {
  if (!iso) return null;
  const [d, t] = iso.split("T");
  const [, m, day] = d.split("-");
  return `${Number(day)}. ${Number(m)}.${t && t !== "00:00" ? ` ${t}` : ""}`;
};

/** Řádek výpadku (stejná struktura jako v app.js). */
export function outageRowHtml(ev) {
  const planned = ev.kind === "planovana";
  const when = planned
    ? `${shortTime(ev.start)} – ${shortTime(ev.end) || "?"}`
    : `${ev.startText === "Zahájeno" || !ev.start ? "probíhá" : `od ${shortTime(ev.start)}`} · konec ${shortTime(ev.end) || "zatím neuveden"}`;
  const n = ev.addresses.length;
  const who = ev.zdroj === "PVK" ? "PVK" : "mapa Veolie";
  return `<li class="row ${planned ? "plan" : "out"}"><span class="badge-ic">${icon(planned ? "calendar" : "drop-off")}</span><div class="row-main">
<div class="row-kind">${KIND[ev.kind] || "Výpadek"}</div><div class="row-title">${ev.clanek ? `<a href="${esc(ev.clanek)}">${esc(eventPlace(ev))}</a>` : esc(eventPlace(ev))}</div>
<div class="row-when meta">${esc(when)}${n ? ` · ${n} ${n === 1 ? "adresa" : n < 5 ? "adresy" : "adres"}` : ""} · ${who}</div></div></li>`;
}

export function outagesListHtml(data) {
  const now = data.events.filter((e) => e.kind !== "planovana");
  if (!now.length) return `<li class="empty">Teď není hlášený žádný výpadek vody.</li>`;
  return now.map(outageRowHtml).join("");
}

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
    {
      "@type": "Dataset",
      name: "Aktuální výpadky vody a cisterny v Česku",
      description: "Probíhající a plánované výluky dodávky pitné vody (PVK a vodárny skupiny Veolia) a místa náhradního zásobování.",
      url: `${origin}/`,
      isAccessibleForFree: true,
      inLanguage: "cs",
      dateModified: data.generatedAt,
      spatialCoverage: { "@type": "Country", name: "Česko" },
      distribution: [
        { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${origin}/api/data` },
      ],
      isBasedOn: ["https://www.pvk.cz/aktuality/havarie/", "https://mapy.veoliavoda.cz/udalosti/"],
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

/** Obohatí index.html o aktuální obsah. */
export function enhanceIndex(response, { origin, data, env }) {
  const head = [
    `<link rel="canonical" href="${origin}/" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${origin}/" />`,
    `<meta property="og:title" content="Výpadky vody v Česku – havárie, odstávky, cisterny | vypadlo.cz" />`,
    `<meta property="og:description" content="Zadejte adresu a zjistěte, jestli vám teče voda, do kdy potrvá výpadek a kde je nejbližší cisterna. Upozornění do telefonu." />`,
    `<meta property="og:locale" content="cs_CZ" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<link rel="alternate" type="text/plain" href="/llms.txt" title="Popis pro AI agenty" />`,
    `<link rel="alternate" type="application/json" href="/api/data" title="Aktuální data (JSON)" />`,
  ];
  if (data) head.push(`<script type="application/ld+json">${jsonLd(origin, data)}</script>`);
  if (data) head.push(`<script>window.__INITIAL_DATA__=${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`);
  if (env.CF_BEACON_TOKEN) {
    head.push(
      `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: env.CF_BEACON_TOKEN })}'></script>`,
    );
  }

  let rw = new HTMLRewriter().on("head", {
    element(el) {
      el.append(head.join("\n"), { html: true });
    },
  });
  rw = rw
    .on("#hdr", { element: (el) => el.replace(SPRITE + siteHeader("mapa"), { html: true }) })
    .on("#ftr", { element: (el) => el.replace(siteFooter(), { html: true }) });
  if (data) {
    rw = rw
      .on("#havarie", new SetHtml(havarieListHtml(data)))
      .on("#tankers", new SetHtml(tankersListHtml(data)))
      .on("#outages", new SetHtml(outagesListHtml(data)));
  }
  const res = rw.transform(response);
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "public, max-age=30");
  return new Response(res.body, { status: res.status, headers });
}

export function robotsTxt(origin) {
  return new Response(
    `User-agent: *\nAllow: /\nDisallow: /api/confirm\nDisallow: /api/unsubscribe\nDisallow: /api/subscribe\n\nSitemap: ${origin}/sitemap.xml\n`,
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
