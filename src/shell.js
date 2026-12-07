// Společná kostra HTML stránky pro oba jazyky: hlavička, patička, ikony, canonical, hreflang, JSON-LD.

import { SPRITE, siteHeader, siteFooter } from "./icons.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const SHARE_JS = `<script>document.addEventListener("click",function(e){var b=e.target.closest("[data-share]");if(!b)return;var d={title:document.title,text:b.dataset.share,url:location.href};
if(navigator.share){navigator.share(d).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(location.href).then(function(){b.lastChild.textContent=b.dataset.copied||"OK";});}});</script>`;

/**
 * @param {object} o
 * @param {"cs"|"en"} o.lang
 * @param {string} o.origin
 * @param {string} o.path        cesta této stránky
 * @param {string} [o.altPath]   cesta stejné stránky v druhém jazyce (hreflang + přepínač)
 * @param {string} o.title
 * @param {string} o.desc
 * @param {string} o.body        obsah uvnitř <main><div class="wrap stack">
 * @param {object[]} [o.ld]      další uzly JSON-LD @graph
 * @param {string} [o.robots]
 * @param {string} [o.modified]
 * @param {string} [o.nav]       aktivní položka hlavičky
 * @param {string} [o.ogType]
 * @param {string} [o.head]      další značky do <head> (např. article:published_time)
 */
export function pageShell({ lang = "cs", origin, path, altPath = null, title, desc, body, ld = [], robots = "index, follow", modified = null, nav = "", ogType = "website", status = 200, head = "" }) {
  const other = lang === "cs" ? "en" : "cs";
  const url = origin + path;
  const graph = [
    {
      "@type": "WebPage",
      "@id": `${url}#page`,
      url,
      name: title,
      description: desc,
      inLanguage: lang,
      isPartOf: { "@type": "WebSite", "@id": `${origin}/#web`, name: "vypadlo.cz", url: `${origin}/` },
      ...(modified ? { dateModified: modified } : {}),
    },
    ...ld,
  ];
  const alternates = altPath
    ? `<link rel="alternate" hreflang="${lang}" href="${esc(url)}"><link rel="alternate" hreflang="${other}" href="${esc(origin + altPath)}"><link rel="alternate" hreflang="x-default" href="${esc(origin + (lang === "cs" ? path : altPath))}">`
    : "";
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}">
<link rel="canonical" href="${esc(url)}">${alternates}
<meta property="og:type" content="${ogType}">${head}<meta property="og:url" content="${esc(url)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="${lang === "en" ? "en_GB" : "cs_CZ"}"><meta property="og:site_name" content="vypadlo.cz"><meta property="og:image" content="${esc(origin)}/${lang === "en" ? "og-en.jpg" : "og.jpg"}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b2f52"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" href="/fonts/plus-jakarta-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script></head>
<body>${SPRITE}${siteHeader(nav, lang, altPath)}
<main><div class="wrap stack">${body}</div></main>
${siteFooter(lang)}
${SHARE_JS}</body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=120", "Content-Language": lang } });
}

export { esc };
