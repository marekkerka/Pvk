// SEO: do statického index.html vložíme aktuální havárie (vyhledávače i agenti
// je vidí bez JavaScriptu), canonical/OG a strukturovaná data. Stránky /oblast/<slug>
// mají vlastní URL pro dotazy typu „neteče voda Stodůlky“.

import { allTankers } from "./data.js";

export const SITE_NAME = "vypadlo.cz – výpadky vody v Praze";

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
  const where = [h.mestskaCast, h.castObce].filter(Boolean).join(", ");
  const area = h.castObce ? ` · <a href="/oblast/${slugify(h.castObce)}">${esc(h.castObce)}</a>` : "";
  return `<div class="item"><h3>${esc(h.adresa)}${h.cisterny.length ? ` <span class="badge green">${h.cisterny.length}× cisterna</span>` : ""}</h3>
<div class="meta">${esc(where)}${h.upresneni ? ` · ${esc(h.upresneni)}` : ""}${area}</div></div>`;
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
      description: "Neoficiální přehled havárií, výluk vody a cisteren s pitnou vodou v Praze s upozorněním e-mailem.",
    },
    {
      "@type": "Dataset",
      name: "Aktuální výpadky vody a cisterny v Praze",
      description: "Probíhající a plánované výluky dodávky pitné vody a místa náhradního zásobování (cisterny) v síti PVK.",
      url: `${origin}/`,
      isAccessibleForFree: true,
      inLanguage: "cs",
      dateModified: data.generatedAt,
      spatialCoverage: { "@type": "Place", name: "Praha" },
      distribution: [
        { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${origin}/api/data` },
      ],
      isBasedOn: ["https://www.pvk.cz/aktuality/havarie/", "https://mapy.veoliavoda.cz/udalosti/?branch=PVK"],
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
    `<meta property="og:title" content="Výpadky vody a cisterny v Praze | vypadlo.cz" />`,
    `<meta property="og:description" content="Zadejte adresu a zjistěte, jestli vám teče voda, do kdy potrvá výluka a kde je nejbližší cisterna. Upozornění e-mailem." />`,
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

/** Stránka /oblast/<slug> – výpadky v jedné části Prahy. */
export function areaPage({ origin, slug, data }) {
  const havarie = data.havarie.filter((h) => slugify(h.castObce) === slug || slugify(h.mestskaCast) === slug);
  const known = havarie[0];
  const name = known ? (slugify(known.castObce) === slug ? known.castObce : known.mestskaCast) : slug.replace(/-/g, " ").replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  const affecting = havarie.filter((h) => h.impactsUrl || h.supplyUrl);
  const title = `Neteče voda ${name}? Aktuální výpadky vody a cisterny | vypadlo.cz`;
  const desc = affecting.length
    ? `${name}: ${affecting.length} hlášená havárie s omezením dodávky vody. Kde jsou cisterny a kdy poteče voda.`
    : `${name}: PVK teď nehlásí žádný výpadek vody. Zadejte adresu a nechte si posílat upozornění e-mailem.`;
  const body = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${origin}/oblast/${slug}"><link rel="stylesheet" href="/style.css">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Výpadky vody Praha", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name, item: `${origin}/oblast/${slug}` },
    ],
  }).replace(/</g, "\\u003c")}</script></head>
<body><header class="top"><h1><a href="/" style="color:#fff;text-decoration:none">💧 vypadlo.cz</a></h1><p class="sub">Výpadky vody – ${esc(name)}</p></header>
<main><section class="card"><h2>${esc(name)}: ${affecting.length ? "hlášené výpadky vody" : "žádné hlášené výpadky"}</h2>
${affecting.length ? affecting.map(havarieItemHtml).join("") : `<p>PVK teď v této oblasti nehlásí havárii s omezením dodávky vody.</p>`}
<p><a href="/">Zkontrolovat konkrétní adresu na mapě a zapnout upozornění e-mailem →</a></p></section>
<section class="card"><h2>Co dělat, když neteče voda</h2><ul>
<li>Na <a href="/">mapě</a> zadejte svou adresu – uvidíte, jestli je výpadek hlášený a do kdy má trvat.</li>
<li>Při delší havárii PVK přistavuje cisterny s pitnou vodou; vezměte si vlastní nádoby.</li>
<li>Nehlášenou poruchu nahlaste PVK na lince <a href="tel:840111112">840 111 112</a>.</li>
<li>Po obnovení dodávky může voda chvíli téct zakalená – nechte ji odtéct.</li></ul></section>
<p class="status muted">Aktualizováno ${esc(new Date(data.generatedAt).toLocaleString("cs-CZ", { timeZone: "Europe/Prague" }))} · neoficiální služba, závazné jsou informace PVK</p></main></body></html>`;
  return new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60" } });
}

export function robotsTxt(origin) {
  return new Response(
    `User-agent: *\nAllow: /\nDisallow: /api/confirm\nDisallow: /api/unsubscribe\nDisallow: /api/subscribe\n\nSitemap: ${origin}/sitemap.xml\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } },
  );
}

/** Sitemap: hlavní strana, llms.txt a všechny oblasti, které kdy měly havárii (seznam z KV). */
export function sitemapXml(origin, areas, lastmod) {
  const urls = [
    { loc: `${origin}/`, changefreq: "always", priority: "1.0" },
    { loc: `${origin}/statistiky`, changefreq: "daily", priority: "0.7" },
    ...[...areas].sort().map((slug) => ({ loc: `${origin}/oblast/${slug}`, changefreq: "hourly", priority: "0.6" })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

/** Oblasti z aktuálních dat (pro sitemap). */
export function areasFromData(data) {
  const s = new Set();
  for (const h of data.havarie) {
    if (h.castObce) s.add(slugify(h.castObce));
    if (h.mestskaCast) s.add(slugify(h.mestskaCast));
  }
  return s;
}
