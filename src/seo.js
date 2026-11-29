// SEO: do statického index.html vložíme aktuální havárie (vyhledávače i agenti
// je vidí bez JavaScriptu), canonical/OG a strukturovaná data. Stránky míst
// (/praha/<mc>/…) a havárií jsou v pages.js.

import { allTankers } from "./data.js";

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
  return `<div class="item"><h3>${title}${h.cisterny.length ? ` <span class="badge green">${h.cisterny.length}× cisterna</span>` : ""}</h3>
<div class="meta">${where}${area}${h.upresneni ? ` · ${esc(h.upresneni)}` : ""}</div></div>`;
}

/** Statický výpis havárií omezujících dodávku (pro HTML bez JS). */
export function havarieListHtml(data) {
  const affecting = data.havarie.filter((h) => h.impactsUrl || h.supplyUrl);
  if (!affecting.length) return `<p class="muted">PVK teď nehlásí žádnou havárii s omezením dodávky vody.</p>`;
  return affecting.map(havarieItemHtml).join("");
}

export function tankersListHtml(data) {
  const t = allTankers(data);
  if (!t.length) return `<p class="muted">PVK teď nehlásí žádné cisterny.</p>`;
  return t
    .map(
      (c) => `<div class="item"><h3>${esc(c.adresa)} <span class="badge ${c.instalovano ? "green" : "orange"}">${c.instalovano ? "na místě" : "na cestě"}</span></h3>
<div class="meta">${esc(c.typ || "")} · havárie ${esc([c.havarie.castObce, c.havarie.adresa].filter(Boolean).join(", "))}</div></div>`,
    )
    .join("");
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
  if (data) {
    rw = rw.on("#havarie", new SetHtml(havarieListHtml(data))).on("#tankers", new SetHtml(tankersListHtml(data)));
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
