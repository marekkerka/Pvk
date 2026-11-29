// Čárové ikony (24×24, stroke) jako SVG sprite. Vkládá se do každé stránky a používá přes
// <svg class="ic"><use href="#i-…"/></svg> – na serveru i v prohlížeči (app.js).

const PATHS = {
  drop: '<path d="M12 2.8s-6.5 7-6.5 11.6a6.5 6.5 0 0 0 13 0C18.5 9.8 12 2.8 12 2.8z"/>',
  "drop-off": '<path d="M12 2.8s-6.5 7-6.5 11.6a6.5 6.5 0 0 0 13 0C18.5 9.8 12 2.8 12 2.8z"/><path d="M3.5 3.5l17 17"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  truck: '<path d="M2.5 6.5h11v10h-11z"/><path d="M13.5 9.5h4l3 3v4h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  bell: '<path d="M6 8.5a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15 6 8.5"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>',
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
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  logo: '<path d="M12 1.5S4.2 9.9 4.2 15.3a7.8 7.8 0 0 0 15.6 0C19.8 9.9 12 1.5 12 1.5zm-3.4 13.2a.9.9 0 0 1 1.8 0 2.1 2.1 0 0 0 2.1 2.1.9.9 0 0 1 0 1.8 3.9 3.9 0 0 1-3.9-3.9z" fill="currentColor" stroke="none"/>',
};

export const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">${Object.entries(PATHS)
  .map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`)
  .join("")}</svg>`;

export const icon = (name, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/** Společná hlavička webu. current: "mapa" | "praha" | "statistiky" | "navod" */
export function siteHeader(current = "") {
  const a = (href, key, text, opt = "") => `<a href="${href}"${current === key ? ' aria-current="page"' : ""}${opt ? ` class="${opt}"` : ""}>${text}</a>`;
  return `<header class="site-header"><div class="wrap">
<a class="logo" href="/" aria-label="vypadlo.cz – úvod">${icon("logo")}<b>vypadlo<span>.cz</span></b></a>
<nav class="site-nav" aria-label="Hlavní">${a("/", "mapa", "Mapa", "opt")}${a("/praha/", "praha", "Praha")}${a("/statistiky", "statistiky", "Statistiky", "opt")}${a("/netece-voda-co-delat", "navod", "Co dělat")}</nav>
</div></header>`;
}

/** Společná patička webu. */
export function siteFooter() {
  return `<footer><div class="wrap">
<nav aria-label="Patička"><a href="/">Mapa výpadků</a><a href="/praha/">Praha podle městských částí</a><a href="/statistiky">Statistiky</a><a href="/netece-voda-co-delat">Neteče voda – co dělat</a><a href="/llms.txt">Pro vývojáře a AI</a></nav>
<p><strong>Neoficiální služba.</strong> Nejde o službu žádné vodárny. Data průběžně přebíráme z
<a href="https://www.pvk.cz/aktuality/havarie/" rel="noopener">přehledu havárií</a> a <a href="https://www.pvk.cz/aktuality/planovane-vyluky/" rel="noopener">plánovaných výluk PVK</a>
a z <a href="https://mapy.veoliavoda.cz/udalosti/" rel="noopener">mapy havárií a výluk Veolie</a>, adresy z RÚIAN (ČÚZK).
Závazné jsou informace vaší vodárny (v Praze PVK, <a href="tel:840111112">840 111 112</a>).</p>
<p><a href="https://github.com/marekkerka/pvk" rel="noopener">Zdrojový kód</a></p>
</div></footer>`;
}
