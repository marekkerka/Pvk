// SEO stránky vykreslené na serveru: /praha/, /praha/<mc>/, /praha/<mc>/<co>/,
// /udalost/<id>-<slug> a návod /netece-voda-co-delat. Obsah je vždy z dat
// (aktuální stav, plánované výluky, historie) – žádný šablonový text bez dat.

import { allTankers } from "./data.js";
import { slugify } from "./seo.js";
import { hubUrl, castUrl, eventUrl, streetLabel, plannedPlace } from "./places.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nf = (n) => new Intl.NumberFormat("cs-CZ").format(n);
const TZ = { timeZone: "Europe/Prague" };
const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString("cs-CZ", { ...TZ, day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
const fmtDate = (iso) => new Date(iso).toLocaleDateString("cs-CZ", { ...TZ, day: "numeric", month: "numeric", year: "numeric" });
const fmtDay = (ymd) => {
  const [y, m, d] = ymd.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("cs-CZ", { timeZone: "UTC", weekday: "long" });
  return `${wd} ${d}. ${m}.`;
};
const plural = (n, one, few, many) => `${nf(n)} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
const havN = (n) => plural(n, "havárie", "havárie", "havárií");
const havAcc = (n) => plural(n, "havárii", "havárie", "havárií"); // 4. pád: „hlásí 1 havárii“

const PVK_TEL = `<a href="tel:840111112">840 111 112</a>`;
const LIVE_MS = 30 * 60 * 1000; // havárie viděná v posledních 30 min = probíhá
const UNKNOWN_START_MS = 15 * 60 * 1000;

/** Je havárie z D1 ještě v aktuálním přehledu PVK? */
export function isLive(row, data, now = Date.now()) {
  return now - Date.parse(row.last_seen) < LIVE_MS && (data?.havarie || []).some((h) => h.id === row.hkey);
}

function durationText(hours) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${String(Math.round(hours * 10) / 10).replace(".", ",")} h`;
  return plural(Math.round(hours / 24), "den", "dny", "dní");
}

function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Souhrn historie pro stránky míst. */
export function historySummary(rows, data, sbiraniOd, now = Date.now()) {
  const collect = sbiraniOd ? Date.parse(sbiraniOd) : 0;
  const known = (r) => Date.parse(r.first_seen) - collect > UNKNOWN_START_MS;
  const durations = rows
    .filter((r) => r.omezeni && known(r) && !isLive(r, data, now))
    .map((r) => (Date.parse(r.last_seen) - Date.parse(r.first_seen)) / 3600000);
  const streets = new Map();
  for (const r of rows) if (r.ulice) streets.set(r.ulice, (streets.get(r.ulice) || 0) + 1);
  return {
    total: rows.length,
    omezeni: rows.filter((r) => r.omezeni).length,
    cisterny: rows.filter((r) => r.max_cisteren > 0).length,
    median: median(durations),
    streets: [...streets.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "cs")).slice(0, 8),
  };
}

// ---------- rozvržení ----------

function breadcrumbs(origin, items) {
  const html = `<nav class="crumbs" aria-label="Drobečková navigace">${items
    .map((it, i) => (i < items.length - 1 ? `<a href="${esc(it.url)}">${esc(it.name)}</a>` : `<span aria-current="page">${esc(it.name)}</span>`))
    .join(" › ")}</nav>`;
  const ld = {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: origin + it.url })),
  };
  return { html, ld };
}

const searchForm = (placeholder = "Ulice a číslo, např. Bellušova 50") =>
  `<form class="search-mini" action="/" method="get" role="search"><label for="q2" class="visually-hidden">Adresa</label>
<input id="q2" name="q" type="search" placeholder="${esc(placeholder)}" autocomplete="off" required>
<button class="btn" type="submit">Zkontrolovat adresu</button></form>`;

const shareButton = (text) =>
  `<button class="btn secondary share" type="button" data-share="${esc(text)}">Sdílet</button>`;

const SHARE_JS = `<script>document.addEventListener("click",function(e){var b=e.target.closest("[data-share]");if(!b)return;var d={title:document.title,text:b.dataset.share,url:location.href};
if(navigator.share){navigator.share(d).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(location.href).then(function(){b.textContent="Odkaz zkopírován";});}});</script>`;

function layout({ origin, path, title, desc, robots = "index, follow", sub, body, ld = [], modified }) {
  const graph = [
    {
      "@type": "WebPage",
      "@id": `${origin}${path}#page`,
      url: origin + path,
      name: title,
      description: desc,
      inLanguage: "cs",
      isPartOf: { "@id": `${origin}/#web` },
      ...(modified ? { dateModified: modified } : {}),
    },
    ...ld,
  ];
  const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}">
<link rel="canonical" href="${esc(origin + path)}"><meta property="og:type" content="website"><meta property="og:url" content="${esc(origin + path)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:locale" content="cs_CZ"><meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0b5cab"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script></head>
<body><header class="top"><p class="brand"><a href="/">💧 vypadlo.cz</a></p>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</header>
<main>${body}</main>
<footer><p><strong>Neoficiální služba.</strong> Nejde o službu žádné vodárny. Data přebíráme z
<a href="https://www.pvk.cz/aktuality/havarie/" rel="noopener">přehledu havárií</a> a <a href="https://www.pvk.cz/aktuality/planovane-vyluky/" rel="noopener">plánovaných výluk PVK</a>
a z <a href="https://mapy.veoliavoda.cz/udalosti/" rel="noopener">mapy havárií a výluk Veolie</a>. Závazné jsou informace vaší vodárny (v Praze PVK, ${PVK_TEL}).</p>
<p><a href="/">Mapa výpadků</a> · <a href="/praha/">Praha</a> · <a href="/statistiky">Statistiky</a> · <a href="/netece-voda-co-delat">Neteče voda – co dělat</a></p></footer>
${SHARE_JS}</body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=120" } });
}

// ---------- kousky obsahu ----------

function liveItem(h, links) {
  const url = links.get(h.id);
  const tankers = h.cisterny?.length ? ` <span class="badge green">${h.cisterny.length}× cisterna</span>` : "";
  const affect = h.impactsUrl || h.supplyUrl ? ` <span class="badge red">omezení dodávky</span>` : "";
  const title = url ? `<a href="${esc(url)}">${esc(h.adresa)}</a>` : esc(h.adresa);
  return `<div class="item"><h3>${title}${affect}${tankers}</h3><div class="meta">${esc([h.castObce, h.upresneni].filter(Boolean).join(" · "))}</div></div>`;
}

function plannedItem(p) {
  return `<div class="item${p.zruseno ? " cancelled" : ""}"><h3>${esc(fmtDay(p.datum))} ${esc(p.od)}–${esc(p.do)} · ${esc(p.cast || p.obvod || "")}
${p.zruseno ? ` <span class="badge green">zrušeno</span>` : ` <span class="badge blue">plánovaná výluka</span>`}</h3>
<div class="meta">PVK: ${esc(p.nazev)} · <a href="${esc(p.url)}" rel="noopener">dotčené ulice na pvk.cz</a></div></div>`;
}

function historyItem(r, data) {
  const live = isLive(r, data);
  return `<li><a href="${esc(eventUrl(r))}">${esc(streetLabel(r.adresa))}</a> <span class="muted">· ${esc(fmtDate(r.first_seen))}${
    r.cast_obce ? ` · ${esc(r.cast_obce)}` : ""
  }${r.omezeni ? " · omezení dodávky" : ""}${live ? " · probíhá" : ""}</span></li>`;
}

function kpis(sum, sbiraniOd) {
  return `<div class="kpis">
<div><strong>${nf(sum.total)}</strong><span>${sum.total === 1 ? "havárie" : "havárií"} od ${sbiraniOd ? esc(fmtDate(sbiraniOd)) : "začátku sběru"}</span></div>
<div><strong>${nf(sum.omezeni)}</strong><span>s omezením dodávky</span></div>
<div><strong>${nf(sum.cisterny)}</strong><span>s cisternou</span></div>
<div><strong>${sum.median == null ? "–" : esc(durationText(sum.median))}</strong><span>medián trvání</span></div></div>`;
}

// ---------- stránky ----------

/** /praha/<mc>/ nebo /praha/<mc>/<co>/ */
export function placePage({ origin, hub, cast = null, index, data, rows, sbiraniOd, links }) {
  const placeName = cast ? cast.name : hub.name;
  const path = cast ? castUrl(hub.slug, cast.slug) : hubUrl(hub.slug);
  const live = (data.havarie || []).filter((h) => slugify(h.mestskaCast || "") === hub.slug && (!cast || slugify(h.castObce || "") === cast.slug));
  const affecting = live.filter((h) => h.impactsUrl || h.supplyUrl);
  const planned = (data.planovane || []).filter((p) => {
    const pl = plannedPlace(p, index);
    return pl.mc === hub.slug && (!cast || pl.co === cast.slug);
  });
  const sum = historySummary(rows, data, sbiraniOd);
  const areas = [...new Set(affecting.map((h) => h.castObce).filter(Boolean))].slice(0, 3).join(", ");
  const nextPlanned = planned.find((p) => !p.zruseno);
  const label = cast ? `${cast.name} (${hub.name})` : hub.name;

  let title;
  let headline;
  if (affecting.length) {
    title = `${placeName}: ${havN(affecting.length)} vody s omezením dodávky${areas && !cast ? ` – ${areas}` : ""} | vypadlo.cz`;
    headline = `🚱 ${label}: PVK hlásí ${havAcc(affecting.length)} s omezením dodávky vody`;
  } else if (nextPlanned) {
    title = `Odstávky a havárie vody ${placeName} – plánovaná výluka ${fmtDay(nextPlanned.datum)} | vypadlo.cz`;
    headline = `📅 ${label}: nejbližší plánovaná výluka ${fmtDay(nextPlanned.datum)} ${nextPlanned.od}–${nextPlanned.do}`;
  } else {
    title = `Havárie a odstávky vody ${placeName} – aktuálně bez poruch | vypadlo.cz`;
    headline = `✅ ${label}: PVK teď nehlásí žádnou havárii s omezením dodávky vody`;
  }
  const desc = `${label}: ${affecting.length ? `${havN(affecting.length)} s omezením dodávky vody právě teď` : "aktuálně bez hlášené havárie s omezením dodávky"}${
    planned.length ? `, plánované výluky: ${planned.filter((p) => !p.zruseno).length}` : ""
  }. Cisterny, upozornění na vaši adresu a historie havárií (${sum.total}).`;

  const crumbs = breadcrumbs(origin, [
    { name: "Mapa", url: "/" },
    { name: "Praha", url: "/praha/" },
    { name: hub.name, url: hubUrl(hub.slug) },
    ...(cast ? [{ name: cast.name, url: path }] : []),
  ]);
  const casti = cast ? [] : [...hub.casti.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "cs"));
  const tankers = allTankers(data).filter((t) => slugify(t.havarie.mestskaCast || "") === hub.slug && (!cast || slugify(t.havarie.castObce || "") === cast.slug));
  const others = index
    .sorted()
    .filter((h) => /^Praha \d+$/.test(h.name) && h.slug !== hub.slug)
    .map((h) => `<a href="${esc(hubUrl(h.slug))}">${esc(h.name)}</a>`)
    .join(" ");
  const updated = data.generatedAt;

  const body = `${crumbs.html}
<section class="card place-status ${affecting.length ? "bad" : nextPlanned ? "plan" : "ok"}">
<h1>${esc(headline)}</h1>
<p class="meta">Aktualizováno ${esc(fmtDateTime(updated))} · data PVK kontrolujeme každé 2 minuty</p>
${searchForm()}
<p class="meta">Zadejte svou adresu – uvidíte, jestli se vás výpadek týká, do kdy má trvat, nejbližší cisternu, a můžete si zapnout upozornění.</p>
${shareButton(`${headline} – aktuální stav na vypadlo.cz`)}
</section>

<section class="card"><h2>Probíhající havárie – ${esc(placeName)}</h2>
${live.length ? live.sort((a, b) => (b.impactsUrl || b.supplyUrl ? 1 : 0) - (a.impactsUrl || a.supplyUrl ? 1 : 0)).map((h) => liveItem(h, links)).join("") : `<p class="muted">PVK teď v této oblasti žádnou havárii nehlásí.</p>`}
${tankers.length ? `<h3>Cisterny s pitnou vodou</h3><ul>${tankers.map((t) => `<li>${esc(t.adresa)} – ${t.instalovano ? "na místě" : "na cestě"}${typeof t.lat === "number" ? ` · <a href="https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}&travelmode=walking" rel="noopener">navigovat</a>` : ""}</li>`).join("")}</ul>` : ""}
</section>

<section class="card"><h2>Plánované výluky vody – ${esc(placeName)}</h2>
${planned.length ? planned.map(plannedItem).join("") : `<p class="muted">PVK teď pro tuto oblast žádnou plánovanou výluku neoznamuje.</p>`}
</section>

<section class="card"><h2>Historie havárií – ${esc(placeName)}</h2>
${kpis(sum, sbiraniOd)}
${sum.streets.length ? `<p><strong>Nejčastěji:</strong> ${sum.streets.map(([s, n]) => `${esc(s)} (${n})`).join(", ")}</p>` : ""}
${rows.length ? `<ul class="hist">${rows.slice(0, 20).map((r) => historyItem(r, data)).join("")}</ul>` : `<p class="muted">Zatím tu nemáme zaznamenanou žádnou havárii. Data sbíráme průběžně od ${sbiraniOd ? esc(fmtDate(sbiraniOd)) : "spuštění"}.</p>`}
<p><a href="/statistiky">Statistiky pro celou Prahu →</a></p>
</section>

${casti.length ? `<section class="card"><h2>Části obce</h2><p class="links">${casti.map((c) => `<a href="${esc(castUrl(hub.slug, c.slug))}">${esc(c.name)}</a> <span class="muted">(${c.n})</span>`).join(" · ")}</p></section>` : ""}

<section class="card"><h2>Neteče vám voda?</h2><ul>
<li>Zadejte adresu výše – když je výpadek hlášený, uvidíte předpokládaný konec a nejbližší cisternu.</li>
<li>Když výpadek hlášený není, zeptejte se sousedů a zkontrolujte hlavní uzávěr. <a href="/netece-voda-co-delat">Celý postup →</a></li>
<li>Nehlášenou poruchu nahlaste PVK: ${PVK_TEL} (nonstop).</li></ul></section>

<section class="card"><h2>Další městské části</h2><p class="links">${others}</p><p><a href="/praha/">Všechny městské části →</a></p></section>`;

  return layout({
    origin,
    path,
    title,
    desc,
    sub: cast ? `Výpadky vody – ${cast.name}, ${hub.name}` : `Výpadky vody – ${hub.name}`,
    body,
    // čtvrť bez historie i aktuálních dat by byla prázdná stránka
    robots: cast && !rows.length && !live.length && !planned.length ? "noindex, follow" : "index, follow",
    modified: updated,
    ld: [crumbs.ld, { "@type": "AdministrativeArea", name: label, containedInPlace: { "@type": "City", name: "Praha" } }],
  });
}

/** /praha/ – přehled městských částí */
export function prahaPage({ origin, index, data, links }) {
  const hubs = index.sorted();
  const liveBy = new Map();
  for (const h of data.havarie || []) {
    if (!(h.impactsUrl || h.supplyUrl)) continue;
    const s = slugify(h.mestskaCast || "");
    liveBy.set(s, (liveBy.get(s) || 0) + 1);
  }
  const plannedBy = new Map();
  for (const p of data.planovane || []) {
    if (p.zruseno) continue;
    const { mc } = plannedPlace(p, index);
    plannedBy.set(mc, (plannedBy.get(mc) || 0) + 1);
  }
  const affecting = (data.havarie || []).filter((h) => h.impactsUrl || h.supplyUrl);
  const crumbs = breadcrumbs(origin, [
    { name: "Mapa", url: "/" },
    { name: "Praha", url: "/praha/" },
  ]);
  const rowsHtml = hubs
    .map((h) => {
      const l = liveBy.get(h.slug) || 0;
      const p = plannedBy.get(h.slug) || 0;
      return `<tr><td><a href="${esc(hubUrl(h.slug))}">${esc(h.name)}</a></td><td>${l ? `<span class="badge red">${l}× omezení</span>` : `<span class="muted">bez poruch</span>`}</td><td>${p ? `${p}` : "–"}</td><td>${nf(h.n)}</td></tr>`;
    })
    .join("");
  const title = `Havárie a odstávky vody v Praze podle městských částí${affecting.length ? ` – teď ${havN(affecting.length)}` : ""} | vypadlo.cz`;
  const body = `${crumbs.html}
<section class="card"><h1>Havárie a odstávky vody v Praze podle městských částí</h1>
<p class="meta">Aktualizováno ${esc(fmtDateTime(data.generatedAt))} · PVK teď hlásí ${havAcc(affecting.length)} s omezením dodávky vody.</p>
${searchForm()}
</section>
<section class="card"><table class="places"><thead><tr><th>Městská část</th><th>Teď</th><th>Plánované</th><th>Havárie celkem</th></tr></thead><tbody>${rowsHtml}</tbody></table></section>
${affecting.length ? `<section class="card"><h2>Právě teď s omezením dodávky</h2>${affecting.map((h) => liveItem(h, links)).join("")}</section>` : ""}
${(data.planovane || []).length ? `<section class="card"><h2>Plánované výluky v Praze</h2>${data.planovane.map(plannedItem).join("")}</section>` : ""}`;
  return layout({
    origin,
    path: "/praha/",
    title,
    desc: "Přehled havárií, výpadků a plánovaných odstávek vody ve všech městských částech Prahy. Aktuální stav, cisterny a historie.",
    sub: "Výpadky vody podle městských částí",
    body,
    modified: data.generatedAt,
    ld: [crumbs.ld],
  });
}

/** /udalost/<id>-<slug> – trvalá stránka jedné havárie */
export function eventPage({ origin, row, log, data, related, links }) {
  const live = isLive(row, data);
  const current = live ? data.havarie.find((h) => h.id === row.hkey) : null;
  const mcSlug = slugify(row.mestska_cast || "");
  const coSlug = slugify(row.cast_obce || "");
  const where = [row.cast_obce, row.mestska_cast].filter(Boolean).join(", ");
  const street = streetLabel(row.adresa);
  const date = fmtDate(row.first_seen);
  const title = `Havárie vody ${row.mestska_cast || "Praha"} – ${street} (${date})${live ? "" : " – vyřešeno"} | vypadlo.cz`;
  const status = live
    ? row.omezeni
      ? "🚱 Probíhá – PVK hlásí omezení dodávky vody"
      : "🔧 Probíhá – havárie bez hlášeného omezení dodávky"
    : `✅ Vyřešeno – z přehledu PVK zmizela ${fmtDateTime(row.last_seen)}`;
  const hours = (Date.parse(row.last_seen) - Date.parse(row.first_seen)) / 3600000;
  const desc = `${street}, ${where}: havárie vody od ${fmtDateTime(row.first_seen)}. ${live ? "Stále probíhá." : `Vyřešeno, trvala asi ${durationText(hours)}.`}${
    row.max_cisteren ? ` Cisterny: ${row.max_cisteren}.` : ""
  } Průběh, cisterny a upozornění.`;

  const timeline = [...log.map((l) => ({ at: l.at, text: l.text }))];
  if (!live) timeline.push({ at: row.last_seen, text: "Havárie zmizela z přehledu PVK – dodávka by měla být obnovena." });
  timeline.sort((a, b) => b.at.localeCompare(a.at));

  const crumbs = breadcrumbs(origin, [
    { name: "Mapa", url: "/" },
    { name: "Praha", url: "/praha/" },
    ...(row.mestska_cast ? [{ name: row.mestska_cast, url: hubUrl(mcSlug) }] : []),
    ...(row.cast_obce && row.mestska_cast ? [{ name: row.cast_obce, url: castUrl(mcSlug, coSlug) }] : []),
    { name: street, url: eventUrl(row) },
  ]);

  const tankers = current?.cisterny || [];
  const body = `${crumbs.html}
<section class="card place-status ${live ? (row.omezeni ? "bad" : "plan") : "ok"}">
<h1>Havárie vody: ${esc(street)}${where ? `, ${esc(where)}` : ""}</h1>
<p class="verdict"><strong>${esc(status)}</strong></p>
<p class="meta">Poprvé v přehledu PVK ${esc(fmtDateTime(row.first_seen))}${live ? "" : ` · trvala asi ${esc(durationText(hours))}`}${row.upresneni ? ` · ${esc(row.upresneni)}` : ""}</p>
${current?.impactsUrl ? `<p><a href="${esc(current.impactsUrl)}" rel="noopener">Dotčené adresy na pvk.cz</a></p>` : ""}
${live ? `<p><a class="btn" href="/?q=${encodeURIComponent(street.replace(/\s+\d.*$/, ""))}">Zkontrolovat moji adresu a zapnout upozornění</a></p>` : ""}
${shareButton(`${street}: ${status}`)}
</section>
${tankers.length ? `<section class="card"><h2>Cisterny s pitnou vodou</h2><ul>${tankers.map((t) => `<li>${esc(String(t.adresa).replace(/^P\d+,\s*/, ""))} – ${t.instalovano ? "na místě" : "na cestě"}${typeof t.lat === "number" ? ` · <a href="https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}&travelmode=walking" rel="noopener">navigovat</a>` : ""}</li>`).join("")}</ul><p class="meta">Vezměte si čisté nádoby. Cisterna typu „Rozvoz“ objíždí okolí, adresa je orientační.</p></section>` : ""}
<section class="card"><h2>Průběh</h2><ol class="timeline">${timeline.map((t) => `<li><time datetime="${esc(t.at)}">${esc(fmtDateTime(t.at))}</time> ${esc(t.text)}</li>`).join("")}</ol>
<p class="meta">Časy jsou podle toho, kdy se změna objevila v přehledu PVK (obnovuje se zhruba každých 30–60 minut).</p></section>
${live ? `<section class="card"><h2>Co dělat teď</h2><ul><li>Natočte si zásobu vody, jakmile začne znovu téct.</li><li>Pitnou vodu berte z cisterny, vlastní čisté nádoby s sebou.</li><li>Po obnovení nechte vodu chvíli odtéct, může být zakalená.</li><li>Dovoz vody pro nemocné či nepohyblivé: PVK ${PVK_TEL}.</li></ul></section>` : ""}
${row.lat ? `<p><a href="/?q=${encodeURIComponent(street)}">Zobrazit na mapě</a></p>` : ""}
${related.length ? `<section class="card"><h2>Další havárie – ${esc(row.cast_obce || row.mestska_cast || "okolí")}</h2><ul class="hist">${related.map((r) => historyItem(r, data)).join("")}</ul>${row.mestska_cast ? `<p><a href="${esc(hubUrl(mcSlug))}">Vše pro ${esc(row.mestska_cast)} →</a></p>` : ""}</section>` : ""}`;

  return layout({
    origin,
    path: eventUrl(row),
    title,
    desc,
    sub: `Havárie vody – ${where || "Praha"}`,
    body,
    // havárie bez omezení dodávky jsou pro hledající málo zajímavé – neindexovat
    robots: row.omezeni ? "index, follow" : "noindex, follow",
    modified: live ? data.generatedAt : row.last_seen,
    ld: [crumbs.ld],
  });
}

/** /netece-voda-co-delat – návod */
export function guidePage({ origin, data, links }) {
  const affecting = (data.havarie || []).filter((h) => h.impactsUrl || h.supplyUrl);
  const crumbs = breadcrumbs(origin, [
    { name: "Mapa", url: "/" },
    { name: "Neteče voda – co dělat", url: "/netece-voda-co-delat" },
  ]);
  const body = `${crumbs.html}
<section class="card"><h1>Neteče voda? Co dělat krok za krokem</h1>
<p>${affecting.length ? `Právě teď v Praze PVK hlásí <strong>${havAcc(affecting.length)} s omezením dodávky vody</strong>: ${affecting.slice(0, 4).map((h) => `<a href="${esc(links.get(h.id) || hubUrl(slugify(h.mestskaCast || "")))}">${esc(h.castObce || h.mestskaCast)}</a>`).join(", ")}.` : "Právě teď v Praze PVK nehlásí žádnou havárii s omezením dodávky vody."}</p>
${searchForm()}</section>
<section class="card"><h2>1. Zjistěte, jestli je výpadek hlášený</h2>
<p>Zadejte adresu výše nebo na <a href="/">mapě</a> – kdekoli v Česku. Když vodárna hlásí havárii nebo plánovanou odstávku, uvidíte předpokládaný konec, nejbližší cisternu s pitnou vodou a můžete si zapnout upozornění, až voda znovu poteče.</p></section>
<section class="card"><h2>2. Nic hlášeného není? Jsem to jen já?</h2><ul>
<li><strong>Zeptejte se sousedů</strong> – když voda neteče i jim, jde nejspíš o poruchu v ulici nebo v domě.</li>
<li><strong>Hlavní uzávěr a vodoměr</strong> – zkontrolujte, jestli není uzavřený (např. po opravě v domě).</li>
<li><strong>Panelový dům</strong> – vyšší patra často zásobuje domovní tlaková stanice (čerpadlo). Volejte správce nebo SVJ.</li>
<li><strong>Jen teplá voda?</strong> To není vodárna – volejte správce domu nebo dodavatele tepla.</li>
<li><strong>Mráz</strong> – potrubí v nevytápěném sklepě nebo garáži může zamrznout.</li></ul></section>
<section class="card"><h2>3. Nahlaste poruchu své vodárně</h2>
<p>Číslo poruchové linky najdete na faktuře za vodu nebo na webu vodárny; v Praze je to PVK ${PVK_TEL} (nonstop). Nahlaste adresu a od kdy voda neteče. Pokud vidíte vytékající vodu na ulici, řekněte přesné místo.</p></section>
<section class="card"><h2>4. Pitná voda během výpadku</h2><ul>
<li>Při delší havárii vodárny přistavují <strong>cisterny s pitnou vodou</strong> – pražské najdete na <a href="/">mapě</a>. Vezměte si čisté nádoby.</li>
<li>Cisterna typu „Rozvoz“ objíždí oblast, uvedená adresa je orientační.</li>
<li>Lidé, kteří si pro vodu dojít nemohou (nemocní, nepohybliví), mohou vodárnu požádat o dovoz.</li>
<li>Pomozte sousedům, kteří potřebují pomoc – pošlete jim odkaz.</li></ul></section>
<section class="card"><h2>5. Když voda znovu teče</h2><ul>
<li>Voda může být chvíli <strong>zakalená nebo vzduchovat</strong> – nechte ji odtéct, až bude čirá.</li>
<li>Perlátory a filtry se mohou ucpat – vyčistěte je.</li>
<li>Pokud je voda zakalená i po delší době, volejte vodárnu.</li></ul></section>
<section class="card"><h2>Upozornění, až to příště vypadne</h2>
<p>Na <a href="/">mapě</a> zadejte svou adresu a klepněte na „Upozornit mě“ – upozornění přijde přímo do telefonu, bez registrace. Přijde zpráva, když na adrese začne výpadek, změní se odhad konce, přijede cisterna nebo voda znovu poteče. Pražské výpadky podle městských částí najdete v <a href="/praha/">přehledu Prahy</a>.</p></section>`;
  return layout({
    origin,
    path: "/netece-voda-co-delat",
    title: "Neteče voda? Co dělat, kam volat a kde je cisterna | vypadlo.cz",
    desc: "Neteče vám voda? Jak zjistit, jestli jde o havárii nebo odstávku, kde je nejbližší cisterna s pitnou vodou, jak poruchu nahlásit a co dělat po obnovení dodávky.",
    sub: "Neteče voda – co dělat",
    body,
    modified: data.generatedAt,
    ld: [crumbs.ld],
  });
}
