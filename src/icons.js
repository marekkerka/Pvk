import { t, path } from "./i18n.js";

// Čárové ikony (24×24, stroke) jako SVG sprite. Vkládá se do každé stránky a používá přes
// <svg class="ic"><use href="#i-…"/></svg> – na serveru i v prohlížeči (app.js).

const PATHS = {
  drop: '<path d="M12 2.8s-6.5 7-6.5 11.6a6.5 6.5 0 0 0 13 0C18.5 9.8 12 2.8 12 2.8z"/>',
  "drop-off": '<path d="M12 2.8s-6.5 7-6.5 11.6a6.5 6.5 0 0 0 13 0C18.5 9.8 12 2.8 12 2.8z"/><path d="M3.5 3.5l17 17"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  truck: '<path d="M2.5 6.5h11v10h-11z"/><path d="M13.5 9.5h4l3 3v4h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  bell: '<path d="M6 8.5a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15 6 8.5"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>',
  nav: '<path d="M3.5 11.2 20.5 3.5l-7.7 17-2.1-7.2z"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.4a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.6" r="2.4"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4-4"/>',
  share: '<path d="M4.5 12.5v6a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6"/><path d="M16 6.5l-4-4-4 4"/><path d="M12 2.5v13"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16.5v-5M12 7.8h.01"/>',
  alert: '<path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.2M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M16 3v4M8 3v4M3.5 10h17"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  flame: '<path d="M12 21.5a6.5 6.5 0 0 0 6.5-6.5c0-4.6-4-6.7-4.6-11.5-2.6 1.6-4.4 4.4-4.4 7.2-1-.6-1.7-1.8-1.8-3.2C6.3 9.2 5.5 11.4 5.5 15a6.5 6.5 0 0 0 6.5 6.5z"/><path d="M12 21.5a2.7 2.7 0 0 1-2.7-2.7c0-1.9 1.6-2.9 2.7-4.8 1.1 1.9 2.7 2.9 2.7 4.8a2.7 2.7 0 0 1-2.7 2.7z"/>',
  bolt: '<path d="M13.5 2.5 4.5 13.5h7l-1 8 9-11h-7z"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  // značka (2. 12.): špendlík = vaše adresa, přerušená linka = výpadek čehokoli (voda, elektřina, teplo)
  logo: '<g transform="scale(.046875)"><rect width="512" height="512" rx="104" fill="#0b5cab"/><path d="M256 56c-95 0-168 72-168 164 0 118 168 236 168 236s168-118 168-236c0-92-73-164-168-164z" fill="#fff"/><path d="M150 222h52l26-52 34 112 26-60h24" fill="none" stroke="#0b5cab" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/><path d="M346 222h16" fill="none" stroke="#ff7a1a" stroke-width="30" stroke-linecap="round"/></g>',
};

export const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">${Object.entries(PATHS)
  .map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`)
  .join("")}</svg>`;

export const icon = (name, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/** Společná hlavička webu. current: "mapa" | "praha" | "statistiky" | "navod"; alt = adresa stejné stránky v druhém jazyce. */
export function siteHeader(current = "", lang = "cs", alt = null) {
  const label = { home: "map", prague: "prague", towns: "towns", stats: "stats", guide: "guide", articles: "articles" };
  const a = (key, cur, opt = "") =>
    `<a href="${path(key, lang)}"${current === cur || (cur === "obce" && current === "praha") ? ' aria-current="page"' : ""}${opt ? ` class="${opt}"` : ""}>${t(lang, `nav.${label[key] || "guide"}`)}</a>`;
  const other = lang === "cs" ? "en" : "cs";
  const altHref = alt || path("home", other);
  return `<header class="site-header"><div class="wrap">
<a class="logo" href="${path("home", lang)}" aria-label="vypadlo.cz">${icon("logo")}<b>vypadlo<span>.cz</span></b></a>
<nav class="site-nav" aria-label="${lang === "en" ? "Main" : "Hlavní"}">${a("home", "mapa", "opt")}${a("towns", "obce")}${a("stats", "statistiky", "opt")}${a("guide", "navod")}${a("articles", "clanky")}<a href="${altHref}" hreflang="${other}" lang="${other}">${other.toUpperCase()}</a></nav>
</div></header>`;
}

/** Společná patička webu. */
export function siteFooter(lang = "cs") {
  return `<footer><div class="wrap">
<nav aria-label="${lang === "en" ? "Footer" : "Patička"}"><a href="${path("home", lang)}">${t(lang, "foot.map")}</a><a href="${path("water", lang)}">${t(lang, "foot.water")}</a><a href="${path("power", lang)}">${t(lang, "foot.power")}</a><a href="${path("heat", lang)}">${t(lang, "foot.heat")}</a><a href="${path("towns", lang)}">${t(lang, "foot.towns")}</a><a href="${path("regions", lang)}">${t(lang, "foot.regions")}</a><a href="${path("digests", lang)}">${t(lang, "foot.digests")}</a><a href="${path("articles", lang)}">${t(lang, "foot.articles")}</a><a href="${path("stats", lang)}">${t(lang, "foot.stats")}</a><a href="${path("guide", lang)}">${t(lang, "foot.guide")}</a><a href="${path("sources", lang)}">${t(lang, "foot.sources")}</a><a href="/llms.txt">${t(lang, "foot.dev")}</a><a href="${path("privacy", lang)}">${t(lang, "foot.privacy")}</a></nav>
<p>${t(lang, "foot.disclaimer")}</p>
</div></footer>`;
}
