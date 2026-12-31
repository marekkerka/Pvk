// SEO stránky vykreslené na serveru (česky i anglicky):
//   /praha/ · /praha/<mc>/ · /praha/<mc>/<co>/ · /udalost/<id>-<slug> · /netece-voda-co-delat
//   /en/prague/ · /en/prague/<mc>/ · /en/prague/<mc>/<co>/ · /en/incident/<id>-<slug> · /en/no-water-what-to-do
// Obsah je vždy z dat (aktuální stav, plánované výluky, historie) – žádný šablonový text bez dat.

import { allTankers } from "./data.js";
import { slugify } from "./seo.js";
import { hubUrl, castUrl, eventUrl, havarieUrl, streetLabel, plannedPlace } from "./places.js";
import { icon } from "./icons.js";
import { pageShell, esc } from "./shell.js";
import { fmtIso, fmtLocal, fmtDuration, nf, plural } from "./i18n.js";
import { articleUrl, articleTitle } from "./articles.js";
import { serviceUrl, districtLinks } from "./prague-services.js";

const PVK_TEL = `<a href="tel:840111112">840 111 112</a>`;
const LIVE_MS = 30 * 60 * 1000; // havárie viděná v posledních 30 min = probíhá
const UNKNOWN_START_MS = 15 * 60 * 1000;
const HOME = (lang) => (lang === "en" ? "/en/" : "/");
const PRAHA = (lang) => (lang === "en" ? "/en/prague/" : "/praha/");
const GUIDE = (lang) => (lang === "en" ? "/en/no-water-what-to-do" : "/netece-voda-co-delat");
const STATS = (lang) => (lang === "en" ? "/en/statistics" : "/statistiky");
const mkL = (lang) => (cs, en) => (lang === "en" ? en : cs);

const fmtDateTime = (lang, iso) => fmtIso(lang, iso);
const fmtDate = (lang, iso) => fmtIso(lang, iso, { time: false });
const fmtDay = (lang, ymd) => {
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const wd = date.toLocaleDateString(lang === "en" ? "en-GB" : "cs-CZ", { timeZone: "UTC", weekday: "long" });
  return lang === "en" ? `${wd} ${d} ${date.toLocaleDateString("en-GB", { timeZone: "UTC", month: "short" })}` : `${wd} ${d}. ${m}.`;
};
const havN = (lang, n) => plural(lang, n, ["havárie", "havárie", "havárií"], ["incident", "incidents"]);
const havAcc = (lang, n) => plural(lang, n, ["havárii", "havárie", "havárií"], ["incident", "incidents"]); // 4. pád: „hlásí 1 havárii“
/** „Praha 10“ -> „Prague 10“ v angličtině (jen názvy obvodů). */
const placeName = (lang, name) => (lang === "en" ? String(name || "").replace(/^Praha(?= \d|$)/, "Prague") : name);

/** Je havárie z D1 ještě v aktuálním přehledu PVK? */
export function isLive(row, data, now = Date.now()) {
  return now - Date.parse(row.last_seen) < LIVE_MS && (data?.havarie || []).some((h) => h.id === row.hkey);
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

// ---------- kousky obsahu ----------

function breadcrumbs(origin, lang, items) {
  const html = `<nav class="crumbs" aria-label="${lang === "en" ? "Breadcrumb" : "Drobečková navigace"}">${items
    .map((it, i) => (i < items.length - 1 ? `<a href="${esc(it.url)}">${esc(it.name)}</a>` : `<span aria-current="page">${esc(it.name)}</span>`))
    .join(" › ")}</nav>`;
  const ld = {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: origin + it.url })),
  };
  return { html, ld };
}

const searchForm = (lang) => {
  const L = mkL(lang);
  return `<form class="search-mini" action="${HOME(lang)}" method="get" role="search"><label for="q2" class="visually-hidden">${L("Adresa", "Address")}</label>
<input id="q2" name="q" type="search" placeholder="${L("Ulice a číslo, obec – např. Bellušova 50, Praha", "Street and number, town – e.g. Bellušova 50, Praha")}" autocomplete="off" required>
<button class="btn" type="submit">${L("Zkontrolovat adresu", "Check address")}</button></form>`;
};

const shareButton = (lang, text) =>
  `<p class="share"><button class="btn secondary" type="button" data-share="${esc(text)}" data-copied="${lang === "en" ? "Link copied" : "Odkaz zkopírován"}">${icon("share")}<span>${lang === "en" ? "Share" : "Sdílet"}</span></button></p>`;

const navLink = (t) => `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}&travelmode=walking`;

function liveItem(lang, h, links) {
  const L = mkL(lang);
  const url = links.get(h.id);
  const tankers = h.cisterny?.length ? ` <span class="badge green">${h.cisterny.length}× ${L("cisterna", "tanker")}</span>` : "";
  const affect = h.impactsUrl || h.supplyUrl ? ` <span class="badge red">${L("omezení dodávky", "supply affected")}</span>` : "";
  const title = url ? `<a href="${esc(url)}">${esc(h.adresa)}</a>` : esc(h.adresa);
  return `<div class="item"><h3>${title}${affect}${tankers}</h3><div class="meta">${esc([h.castObce, h.upresneni].filter(Boolean).join(" · "))}</div></div>`;
}

function plannedItem(lang, p) {
  const L = mkL(lang);
  return `<div class="item${p.zruseno ? " cancelled" : ""}"><h3>${esc(fmtDay(lang, p.datum))} ${esc(p.od)}–${esc(p.do)} · ${esc(p.cast || placeName(lang, p.obvod) || "")}
${p.zruseno ? ` <span class="badge green">${L("zrušeno", "cancelled")}</span>` : ` <span class="badge blue">${L("plánovaná výluka", "planned shutdown")}</span>`}</h3>
<div class="meta">PVK: ${esc(p.nazev)} · <a href="${esc(p.url)}" rel="noopener">${L("dotčené ulice na pvk.cz", "affected streets on pvk.cz (Czech)")}</a></div></div>`;
}

function historyItem(lang, r, data) {
  const L = mkL(lang);
  const live = isLive(r, data);
  return `<li><a href="${esc(havarieUrl(r, lang))}">${esc(streetLabel(r.adresa))}</a> <span class="muted">· ${esc(fmtDate(lang, r.first_seen))}${
    r.cast_obce ? ` · ${esc(r.cast_obce)}` : ""
  }${r.omezeni ? ` · ${L("omezení dodávky", "supply affected")}` : ""}${live ? ` · ${L("probíhá", "ongoing")}` : ""}</span></li>`;
}

function kpis(lang, sum, sbiraniOd) {
  const L = mkL(lang);
  const since = sbiraniOd ? esc(fmtDate(lang, sbiraniOd)) : L("začátku sběru", "the start");
  return `<div class="kpis">
<div><strong>${nf(lang, sum.total)}</strong><span>${L(sum.total >= 1 && sum.total <= 4 ? "havárie" : "havárií", sum.total === 1 ? "incident" : "incidents")} ${L("od", "since")} ${since}</span></div>
<div><strong>${nf(lang, sum.omezeni)}</strong><span>${L("s omezením dodávky", "affecting supply")}</span></div>
<div><strong>${nf(lang, sum.cisterny)}</strong><span>${L("s cisternou", "with a tanker")}</span></div>
<div><strong>${sum.median == null ? "–" : esc(fmtDuration(lang, sum.median))}</strong><span>${L("medián trvání", "median duration")}</span></div></div>`;
}

// ---------- stránky ----------

/** /praha/<mc>/ nebo /praha/<mc>/<co>/ (a anglické /en/prague/…) */
export function placePage({ origin, hub, cast = null, index, data, rows, sbiraniOd, links, lang = "cs", otherRows = [], services = {} }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const hubName = placeName(lang, hub.name);
  const name = cast ? cast.name : hubName;
  const path = cast ? castUrl(hub.slug, cast.slug, lang) : hubUrl(hub.slug, lang);
  const altPath = cast ? castUrl(hub.slug, cast.slug, other) : hubUrl(hub.slug, other);
  const live = (data.havarie || []).filter((h) => slugify(h.mestskaCast || "") === hub.slug && (!cast || slugify(h.castObce || "") === cast.slug));
  const affecting = live.filter((h) => h.impactsUrl || h.supplyUrl);
  const planned = (data.planovane || []).filter((p) => {
    const pl = plannedPlace(p, index);
    return pl.mc === hub.slug && (!cast || pl.co === cast.slug);
  });
  const sum = historySummary(rows, data, sbiraniOd);
  const nextPlanned = planned.find((p) => !p.zruseno);
  const label = cast ? `${cast.name} (${hubName})` : hubName;

  let headline;
  if (affecting.length) {
    headline = L(`${label}: PVK hlásí ${havAcc(lang, affecting.length)} s omezením dodávky vody`, `${label}: PVK reports ${havAcc(lang, affecting.length)} affecting the water supply`);
  } else if (nextPlanned) {
    headline = L(
      `${label}: nejbližší plánovaná výluka ${fmtDay(lang, nextPlanned.datum)} ${nextPlanned.od}–${nextPlanned.do}`,
      `${label}: next planned shutdown ${fmtDay(lang, nextPlanned.datum)} ${nextPlanned.od}–${nextPlanned.do}`,
    );
  } else {
    headline = L(`${label}: PVK teď nehlásí žádnou havárii s omezením dodávky vody`, `${label}: PVK reports no incident affecting the water supply right now`);
  }
  // Titulek a popisek bez okamžitého stavu: Google je ukazuje z poslední návštěvy (ADR 0050).
  // V části jsou i odstávky proudu -> titulek je zmíní (lidé hledají „výpadek proudu Praha 9“).
  const place = cast && !slugify(hubName).includes(slugify(cast.name)) ? `${cast.name}, ${hubName}` : name;
  // Městská část s vlastní stránkou proudu (ADR 0051) má v titulku jen vodu, ať si stránky nekonkurují.
  const own = cast ? [] : ["elektrina", "teplo"].filter((u) => services[u]?.includes(hub.slug));
  const title = !own.includes("elektrina") && otherRows.some((r) => r.utility === "elektrina")
    ? L(`Aktuální havárie vody a výpadky proudu ${place} | vypadlo.cz`, `Water and power outages in ${place} – current and planned | vypadlo.cz`)
    : L(`Aktuální havárie a odstávky vody ${place} | vypadlo.cz`, `Water outages in ${place} – current and planned | vypadlo.cz`);
  const desc = L(
    `${label}: kde neteče voda, kdy má být havárie opravená, kde stojí cisterna a jaké odstávky jsou v plánu. Historie havárií a upozornění na vaši adresu zdarma.`,
    `${label}: where the water is off, when it should be back, where the tankers are and what shutdowns are planned. Incident history and free alerts for your address.`,
  );

  const crumbs = breadcrumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L("Praha", "Prague"), url: PRAHA(lang) },
    { name: hubName, url: hubUrl(hub.slug, lang) },
    ...(cast ? [{ name: cast.name, url: path }] : []),
  ]);
  const casti = cast ? [] : [...hub.casti.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "cs"));
  const tankers = allTankers(data).filter((t) => slugify(t.havarie.mestskaCast || "") === hub.slug && (!cast || slugify(t.havarie.castObce || "") === cast.slug));
  const others = index
    .sorted()
    .filter((h) => /^Praha \d+$/.test(h.name) && h.slug !== hub.slug)
    .map((h) => `<a href="${esc(hubUrl(h.slug, lang))}">${esc(placeName(lang, h.name))}</a>`)
    .join(" ");
  const updated = data.generatedAt;

  const body = `${crumbs.html}
<section class="card place-status ${affecting.length ? "bad" : nextPlanned ? "plan" : "ok"}">
<div class="status-line"><span class="badge-ic">${icon(affecting.length ? "drop-off" : nextPlanned ? "calendar" : "check")}</span><h1>${esc(headline)}</h1></div>
<p class="meta">${L("Aktualizováno", "Updated")} ${esc(fmtDateTime(lang, updated))} · ${L("data PVK kontrolujeme každé 2 minuty", "PVK data checked every 2 minutes")}</p>
${searchForm(lang)}
<p class="meta">${L("Zadejte svou adresu – uvidíte, jestli se vás výpadek týká, do kdy má trvat, nejbližší cisternu, a můžete si zapnout upozornění.", "Enter your address to see whether an outage affects you, when it should end, the nearest tanker – and turn on alerts.")}</p>
${shareButton(lang, `${headline} – vypadlo.cz`)}
</section>

<section class="card"><h2>${L("Probíhající havárie", "Current incidents")} – ${esc(name)}</h2>
${live.length ? live.sort((a, b) => (b.impactsUrl || b.supplyUrl ? 1 : 0) - (a.impactsUrl || a.supplyUrl ? 1 : 0)).map((h) => liveItem(lang, h, links)).join("") : `<p class="muted">${L("PVK teď v této oblasti žádnou havárii nehlásí.", "PVK reports no incident in this area right now.")}</p>`}
${tankers.length ? `<h3>${L("Cisterny s pitnou vodou", "Drinking-water tankers")}</h3><ul>${tankers.map((t) => `<li>${esc(t.adresa)} – ${t.instalovano ? L("na místě", "on site") : L("na cestě", "on the way")}${typeof t.lat === "number" ? ` · <a href="${navLink(t)}" rel="noopener">${L("navigovat", "directions")}</a>` : ""}</li>`).join("")}</ul>` : ""}
</section>

<section class="card"><h2>${L("Plánované výluky vody", "Planned water shutdowns")} – ${esc(name)}</h2>
${planned.length ? planned.map((p) => plannedItem(lang, p)).join("") : `<p class="muted">${L("PVK teď pro tuto oblast žádnou plánovanou výluku neoznamuje.", "PVK announces no planned shutdown for this area right now.")}</p>`}
</section>

${otherRows.length || own.length ? `<section class="card"><h2>${L("Proud a teplo", "Power and heating")} – ${esc(name)}</h2>${own.length ? `<p class="links">${own.map((u) => `<a href="${serviceUrl(hub.slug, u, lang)}">${icon(u === "elektrina" ? "bolt" : "flame")} ${u === "elektrina" ? L(`Výpadky proudu ${name}`, `Power outages in ${name}`) : L(`Výpadky teplé vody a tepla ${name}`, `Hot water and heating outages in ${name}`)}</a>`).join(" · ")}</p>` : ""}${otherRows.length ? "" : `<p class="muted">${L("Teď tu není hlášený žádný výpadek ani odstávka.", "No outage or shutdown is reported here right now.")}</p>`}<ul class="rows">${otherRows
    .map((r) => `<li class="row ${r.status === "probiha" ? "out" : "plan"}"><span class="badge-ic">${icon(r.utility === "elektrina" ? "bolt" : "flame")}</span><div class="row-main"><div class="row-title"><a href="${esc(articleUrl(r, lang))}">${esc(articleTitle(r, lang))}</a></div><div class="row-when meta">${esc(r.status === "probiha" ? L("probíhá", "ongoing") : `${fmtLocal(lang, r.start) || "?"} – ${fmtLocal(lang, r.end_est) || "?"}`)}</div></div></li>`)
    .join("")}</ul><p class="meta"><a href="${lang === "en" ? "/en/power-outages" : "/vypadky-proudu"}">${L("Výpadky proudu", "Power outages")}</a> · <a href="${lang === "en" ? "/en/heating-outages" : "/vypadky-tepla"}">${L("Výpadky tepla", "Heating outages")}</a></p></section>` : ""}

<section class="card"><h2>${L("Historie havárií", "Incident history")} – ${esc(name)}</h2>
${kpis(lang, sum, sbiraniOd)}
${sum.streets.length ? `<p><strong>${L("Nejčastěji", "Most often")}:</strong> ${sum.streets.map(([s, n]) => `${esc(s)} (${n})`).join(", ")}</p>` : ""}
${rows.length ? `<ul class="hist">${rows.slice(0, 20).map((r) => historyItem(lang, r, data)).join("")}</ul>` : `<p class="muted">${L("Zatím tu nemáme zaznamenanou žádnou havárii. Data sbíráme průběžně od", "No incident recorded here yet. We have been collecting data since")} ${sbiraniOd ? esc(fmtDate(lang, sbiraniOd)) : L("spuštění", "launch")}.</p>`}
<p><a href="${STATS(lang)}">${L("Statistiky výpadků", "Outage statistics")} →</a></p>
</section>

${casti.length ? `<section class="card"><h2>${L("Části obce", "Neighbourhoods")}</h2><p class="links">${casti.map((c) => `<a href="${esc(castUrl(hub.slug, c.slug, lang))}">${esc(c.name)}</a> <span class="muted">(${c.n})</span>`).join(" · ")}</p></section>` : ""}

<section class="card"><h2>${L("Neteče vám voda?", "No water?")}</h2><ul>
<li>${L("Zadejte adresu výše – když je výpadek hlášený, uvidíte předpokládaný konec a nejbližší cisternu.", "Enter your address above – if an outage is reported, you will see the estimated end and the nearest tanker.")}</li>
<li>${L("Když výpadek hlášený není, zeptejte se sousedů a zkontrolujte hlavní uzávěr.", "If nothing is reported, ask your neighbours and check the main valve.")} <a href="${GUIDE(lang)}">${L("Celý postup", "Full guide")} →</a></li>
<li>${L("Nehlášenou poruchu nahlaste PVK:", "Report an unlisted fault to PVK:")} ${PVK_TEL} (${L("nonstop", "24/7")}).</li></ul></section>

<section class="card"><h2>${L("Další městské části", "Other districts")}</h2><p class="links">${others}</p><p><a href="${PRAHA(lang)}">${L("Všechny městské části", "All districts")} →</a></p></section>`;

  return pageShell({
    lang,
    origin,
    path,
    altPath,
    title,
    desc,
    body,
    nav: "praha",
    // čtvrť bez historie i aktuálních dat by byla prázdná stránka
    robots: cast && !rows.length && !live.length && !planned.length ? "noindex, follow" : "index, follow",
    modified: updated,
    ld: [crumbs.ld, { "@type": "AdministrativeArea", name: label, containedInPlace: { "@type": "City", name: "Praha" } }],
  });
}

/** /praha/ – přehled městských částí */
export function prahaPage({ origin, index, data, links, lang = "cs", services = {} }) {
  const L = mkL(lang);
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
  const crumbs = breadcrumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L("Praha", "Prague"), url: PRAHA(lang) },
  ]);
  const rowsHtml = hubs
    .map((h) => {
      const l = liveBy.get(h.slug) || 0;
      const p = plannedBy.get(h.slug) || 0;
      return `<tr><td><a href="${esc(hubUrl(h.slug, lang))}">${esc(placeName(lang, h.name))}</a></td><td>${l ? `<span class="badge red">${l}× ${L("omezení", "affected")}</span>` : `<span class="muted">${L("bez poruch", "no incidents")}</span>`}</td><td>${p ? `${p}` : "–"}</td><td>${nf(lang, h.n)}</td></tr>`;
    })
    .join("");
  const title = L("Aktuální havárie vody Praha – přehled podle městských částí | vypadlo.cz", "Water outages in Prague today – current and planned, by district | vypadlo.cz");
  const h1 = L("Havárie a odstávky vody v Praze podle městských částí", "Water outages and shutdowns in Prague by district");
  const body = `${crumbs.html}
<section class="card"><h1>${h1}</h1>
<p class="meta">${L("Aktualizováno", "Updated")} ${esc(fmtDateTime(lang, data.generatedAt))} · ${L(`PVK teď hlásí ${havAcc(lang, affecting.length)} s omezením dodávky vody.`, `PVK reports ${havAcc(lang, affecting.length)} affecting the water supply right now.`)}</p>
${searchForm(lang)}
</section>
<section class="card"><div class="table-wrap"><table class="places"><thead><tr><th>${L("Městská část", "District")}</th><th>${L("Teď", "Now")}</th><th>${L("Plánované", "Planned")}</th><th>${L("Havárie celkem", "Incidents total")}</th></tr></thead><tbody>${rowsHtml}</tbody></table></div></section>
${services.elektrina?.length ? `<section class="card"><h2>${L("Výpadky proudu podle městských částí", "Power outages by district")}</h2><p class="links">${districtLinks(services.elektrina, "elektrina", lang)}</p></section>
` : ""}${services.teplo?.length ? `<section class="card"><h2>${L("Výpadky teplé vody a tepla podle městských částí", "Hot water and heating outages by district")}</h2><p class="links">${districtLinks(services.teplo, "teplo", lang)}</p></section>
` : ""}${affecting.length ? `<section class="card"><h2>${L("Právě teď s omezením dodávky", "Affecting the supply right now")}</h2>${affecting.map((h) => liveItem(lang, h, links)).join("")}</section>` : ""}
${(data.planovane || []).length ? `<section class="card"><h2>${L("Plánované výluky v Praze", "Planned shutdowns in Prague")}</h2>${data.planovane.map((p) => plannedItem(lang, p)).join("")}</section>` : ""}`;
  return pageShell({
    lang,
    origin,
    path: PRAHA(lang),
    altPath: PRAHA(lang === "en" ? "cs" : "en"),
    title,
    desc: L(
      "Přehled havárií, výpadků a plánovaných odstávek vody ve všech městských částech Prahy. Aktuální stav, cisterny a historie.",
      "Water incidents, outages and planned shutdowns in every district of Prague. Current status, water tankers and history.",
    ),
    body,
    nav: "praha",
    modified: data.generatedAt,
    ld: [crumbs.ld],
  });
}

/**
 * Další havárie v okolí: probíhající zvlášť a vyřešené jako „Dřívější havárie (vyřešené)“ – jinak seznam starých
 * havárií vypadal, jako by v půlce Prahy 13 neteklo (kontrola 10. 12.).
 */
export function relatedSection(lang, row, related, data, mcSlug) {
  if (!related.length) return "";
  const L = mkL(lang);
  const area = esc(row.cast_obce || placeName(lang, row.mestska_cast) || L("okolí", "nearby"));
  const live = related.filter((r) => isLive(r, data));
  const past = related.filter((r) => !isLive(r, data));
  const list = (rows) => `<ul class="hist">${rows.map((r) => historyItem(lang, r, data)).join("")}</ul>`;
  return `<section class="card"><h2>${L("Další probíhající havárie", "Other ongoing incidents")} – ${area}</h2>${
    live.length ? list(live) : `<p>${L("Jiná havárie tu právě neprobíhá.", "No other incident is ongoing here right now.")}</p>`
  }${past.length ? `<h3 style="margin-top:16px">${L("Dřívější havárie (vyřešené)", "Earlier incidents (resolved)")}</h3>${list(past)}` : ""}${
    row.mestska_cast ? `<p style="margin-top:12px"><a href="${esc(hubUrl(mcSlug, lang))}">${L("Vše pro", "All for")} ${esc(placeName(lang, row.mestska_cast))} →</a></p>` : ""
  }</section>`;
}

/** /udalost/<id>-<slug> – trvalá stránka jedné havárie */
export function eventPage({ origin, row, log, data, related, links, lang = "cs" }) {
  const L = mkL(lang);
  const live = isLive(row, data);
  const current = live ? data.havarie.find((h) => h.id === row.hkey) : null;
  const mcSlug = slugify(row.mestska_cast || "");
  const coSlug = slugify(row.cast_obce || "");
  const where = [row.cast_obce, placeName(lang, row.mestska_cast)].filter(Boolean).join(", ");
  const street = streetLabel(row.adresa);
  const date = fmtDate(lang, row.first_seen);
  const hours = (Date.parse(row.last_seen) - Date.parse(row.first_seen)) / 3600000;
  const title = L(
    `Havárie vody ${row.mestska_cast || "Praha"} – ${street} (${date})${live ? "" : " – vyřešeno"} | vypadlo.cz`,
    `Water incident ${placeName(lang, row.mestska_cast) || "Prague"} – ${street} (${date})${live ? "" : " – resolved"} | vypadlo.cz`,
  );
  const status = live
    ? row.omezeni
      ? L("Probíhá – PVK hlásí omezení dodávky vody", "Ongoing – PVK reports the water supply is affected")
      : L("Probíhá – havárie bez hlášeného omezení dodávky", "Ongoing – no reported impact on the water supply")
    : L(`Vyřešeno – z přehledu PVK zmizela ${fmtDateTime(lang, row.last_seen)}`, `Resolved – removed from the PVK list on ${fmtDateTime(lang, row.last_seen)}`);
  const desc = L(
    `${street}, ${where}: havárie vody od ${fmtDateTime(lang, row.first_seen)}. ${live ? "Stále probíhá." : `Vyřešeno, trvala asi ${fmtDuration(lang, hours)}.`}${row.max_cisteren ? ` Cisterny: ${row.max_cisteren}.` : ""} Průběh, cisterny a upozornění.`,
    `${street}, ${where}: water incident since ${fmtDateTime(lang, row.first_seen)}. ${live ? "Still ongoing." : `Resolved after about ${fmtDuration(lang, hours)}.`}${row.max_cisteren ? ` Tankers: ${row.max_cisteren}.` : ""} Timeline, tankers and alerts.`,
  );

  // texty časové osy jsou v D1 česky – v angličtině je přeložíme podle typu
  const EN_LOG = {
    zacatek: "The incident appeared in the PVK list.",
    omezeni: "PVK reports the water supply is affected.",
    nzv: "PVK provides alternative drinking-water supply.",
    cisterny: "Water tanker(s) on site.",
  };
  const timeline = log.map((l) => ({ at: l.at, text: lang === "en" ? (l.typ === "upresneni" ? `PVK note: ${l.text.replace(/^Upřesnění PVK:\s*/, "")}` : EN_LOG[l.typ] || l.text) : l.text }));
  if (!live) timeline.push({ at: row.last_seen, text: L("Havárie zmizela z přehledu PVK – dodávka by měla být obnovena.", "The incident disappeared from the PVK list – supply should be restored.") });
  timeline.sort((a, b) => b.at.localeCompare(a.at));

  const crumbs = breadcrumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L("Praha", "Prague"), url: PRAHA(lang) },
    ...(row.mestska_cast ? [{ name: placeName(lang, row.mestska_cast), url: hubUrl(mcSlug, lang) }] : []),
    ...(row.cast_obce && row.mestska_cast ? [{ name: row.cast_obce, url: castUrl(mcSlug, coSlug, lang) }] : []),
    { name: street, url: eventUrl(row, lang) },
  ]);

  const tankers = current?.cisterny || [];
  const body = `${crumbs.html}
<section class="card place-status ${live ? (row.omezeni ? "bad" : "plan") : "ok"}">
<div class="status-line"><span class="badge-ic">${icon(live ? (row.omezeni ? "drop-off" : "wrench") : "check")}</span><div><h1>${L("Havárie vody", "Water incident")}: ${esc(street)}${where ? `, ${esc(where)}` : ""}</h1>
<p class="verdict" style="margin-top:4px"><strong>${esc(status)}</strong></p></div></div>
<p class="meta">${L("Poprvé v přehledu PVK", "First listed by PVK")} ${esc(fmtDateTime(lang, row.first_seen))}${live ? "" : ` · ${L("trvala asi", "lasted about")} ${esc(fmtDuration(lang, hours))}`}${row.upresneni ? ` · ${esc(row.upresneni)}` : ""}</p>
${current?.impactsUrl ? `<p><a href="${esc(current.impactsUrl)}" rel="noopener">${L("Dotčené adresy na pvk.cz", "Affected addresses on pvk.cz (Czech)")}</a></p>` : ""}
<div class="actions-row">${live ? `<a class="btn" rel="nofollow" href="${HOME(lang)}?q=${encodeURIComponent(street.replace(/\s+\d.*$/, ""))}">${L("Zkontrolovat moji adresu a zapnout upozornění", "Check my address and get alerts")}</a>` : ""}
${shareButton(lang, `${street}: ${status}`)}</div>
</section>
${tankers.length ? `<section class="card"><h2>${L("Cisterny s pitnou vodou", "Drinking-water tankers")}</h2><ul>${tankers.map((t) => `<li>${esc(String(t.adresa).replace(/^P\d+,\s*/, ""))} – ${t.instalovano ? L("na místě", "on site") : L("na cestě", "on the way")}${typeof t.lat === "number" ? ` · <a href="${navLink(t)}" rel="noopener">${L("navigovat", "directions")}</a>` : ""}</li>`).join("")}</ul><p class="meta">${L("Vezměte si čisté nádoby. Cisterna typu „Rozvoz“ objíždí okolí, adresa je orientační.", "Bring clean containers. A “Rozvoz” tanker drives around the area; the address is approximate.")}</p></section>` : ""}
<section class="card"><h2>${L("Průběh", "Timeline")}</h2><ol class="timeline">${timeline.map((t) => `<li><time datetime="${esc(t.at)}">${esc(fmtDateTime(lang, t.at))}</time> ${esc(t.text)}</li>`).join("")}</ol>
<p class="meta">${L("Časy jsou podle toho, kdy se změna objevila v přehledu PVK (obnovuje se zhruba každých 30–60 minut).", "Times reflect when the change appeared in the PVK list (updated roughly every 30–60 minutes).")}</p></section>
${live ? `<section class="card"><h2>${L("Co dělat teď", "What to do now")}</h2><ul><li>${L("Natočte si zásobu vody, jakmile začne znovu téct.", "Store some water as soon as it flows again.")}</li><li>${L("Pitnou vodu berte z cisterny, vlastní čisté nádoby s sebou.", "Get drinking water from a tanker; bring clean containers.")}</li><li>${L("Po obnovení nechte vodu chvíli odtéct, může být zakalená.", "After restoration, let the water run for a while – it may be cloudy.")}</li><li>${L("Dovoz vody pro nemocné či nepohyblivé: PVK", "Water delivery for sick or immobile people: PVK")} ${PVK_TEL}.</li></ul></section>` : ""}
${row.lat ? `<p><a rel="nofollow" href="${HOME(lang)}?q=${encodeURIComponent(street)}">${L("Zobrazit na mapě", "Show on the map")}</a></p>` : ""}
${relatedSection(lang, row, related, data, mcSlug)}`;

  return pageShell({
    lang,
    origin,
    path: eventUrl(row, lang),
    altPath: eventUrl(row, lang === "en" ? "cs" : "en"),
    title,
    desc,
    body,
    nav: "praha",
    // havárie bez omezení dodávky jsou pro hledající málo zajímavé – neindexovat
    robots: row.omezeni ? "index, follow" : "noindex, follow",
    modified: live ? data.generatedAt : row.last_seen,
    ld: [crumbs.ld],
  });
}

/** /netece-voda-co-delat – návod */
/** „Lovosická (Prosek)“ – ulice bez čísla domu a část obce. */
function pvkPlace(h, lang) {
  const street = String(h.adresa || "").split(/[,/]/)[0].replace(/\s+\d.*$/, "").trim();
  const part = h.castObce || placeName(lang, h.mestskaCast);
  return street && part ? `${street} (${part})` : street || part;
}

export function guidePage({ origin, data, links, lang = "cs" }) {
  const L = mkL(lang);
  const affecting = (data.havarie || []).filter((h) => h.impactsUrl || h.supplyUrl);
  const crumbs = breadcrumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L("Neteče voda – co dělat", "No water – what to do"), url: GUIDE(lang) },
  ]);
  const now = affecting.length
    ? `${L("Právě teď v Praze PVK hlásí", "Right now PVK reports")} <strong>${L(`${havAcc(lang, affecting.length)} s omezením dodávky vody`, `${havAcc(lang, affecting.length)} affecting the water supply in Prague`)}</strong>: ${affecting
        .slice(0, 4)
        // ulice a část obce – dvě havárie ve stejné části („Prosek, Prosek“) jinak nejdou rozlišit
        .map((h) => `<a href="${esc(links.get(h.id) || hubUrl(slugify(h.mestskaCast || ""), lang))}">${esc(pvkPlace(h, lang))}</a>`)
        .join(", ")}.`
    : L("Právě teď v Praze PVK nehlásí žádnou havárii s omezením dodávky vody.", "Right now PVK reports no incident affecting the water supply in Prague.");
  const body = `${crumbs.html}
<section class="card"><h1>${L("Neteče voda? Co dělat krok za krokem", "No water? What to do, step by step")}</h1>
<p>${now}</p>
${searchForm(lang)}</section>
<section class="card"><h2>${L("1. Zjistěte, jestli je výpadek hlášený", "1. Check whether an outage is reported")}</h2>
<p>${L(
    `Zadejte adresu výše nebo na <a href="/">mapě</a> – kdekoli v Česku. Když vodárna hlásí havárii nebo plánovanou odstávku, uvidíte předpokládaný konec, nejbližší cisternu s pitnou vodou a můžete si zapnout upozornění, až voda znovu poteče.`,
    `Enter your address above or on the <a href="/en/">map</a> – anywhere in Czechia. If the water company reports an incident or planned shutdown, you will see the estimated end and the nearest drinking-water tanker, and you can turn on an alert for when the water is back.`,
  )}</p></section>
<section class="card"><h2>${L("2. Nic hlášeného není? Jsem to jen já?", "2. Nothing reported? Is it just me?")}</h2><ul>
${L(
    `<li><strong>Zeptejte se sousedů</strong> – když voda neteče i jim, jde nejspíš o poruchu v ulici nebo v domě.</li>
<li><strong>Hlavní uzávěr a vodoměr</strong> – zkontrolujte, jestli není uzavřený (např. po opravě v domě).</li>
<li><strong>Panelový dům</strong> – vyšší patra často zásobuje domovní tlaková stanice (čerpadlo). Volejte správce nebo SVJ.</li>
<li><strong>Jen teplá voda?</strong> To není vodárna – volejte správce domu nebo dodavatele tepla.</li>
<li><strong>Mráz</strong> – potrubí v nevytápěném sklepě nebo garáži může zamrznout.</li>`,
    `<li><strong>Ask your neighbours</strong> – if they have no water either, the fault is probably in the street or the building.</li>
<li><strong>Main valve and water meter</strong> – check it is not closed (e.g. after a repair in the building).</li>
<li><strong>Apartment block</strong> – upper floors are often supplied by a booster pump. Call the building manager or owners' association.</li>
<li><strong>Only hot water?</strong> That is not the water company – call the building manager or heat supplier.</li>
<li><strong>Frost</strong> – pipes in an unheated cellar or garage can freeze.</li>`,
  )}</ul></section>
<section class="card"><h2>${L("3. Nahlaste poruchu své vodárně", "3. Report the fault to your water company")}</h2>
<p>${L(
    `Číslo poruchové linky najdete na faktuře za vodu nebo na webu vodárny; v Praze je to PVK ${PVK_TEL} (nonstop). Nahlaste adresu a od kdy voda neteče. Pokud vidíte vytékající vodu na ulici, řekněte přesné místo.`,
    `The fault line number is on your water bill or the water company's website; in Prague it is PVK ${PVK_TEL} (24/7). Give your address and since when there is no water. If you see water leaking in the street, give the exact spot.`,
  )}</p></section>
<section class="card"><h2>${L("4. Pitná voda během výpadku", "4. Drinking water during an outage")}</h2><ul>
${L(
    `<li>Při delší havárii vodárny přistavují <strong>cisterny s pitnou vodou</strong> – pražské najdete na <a href="/">mapě</a>. Vezměte si čisté nádoby.</li>
<li>Cisterna typu „Rozvoz“ objíždí oblast, uvedená adresa je orientační.</li>
<li>Lidé, kteří si pro vodu dojít nemohou (nemocní, nepohybliví), mohou vodárnu požádat o dovoz.</li>
<li>Pomozte sousedům, kteří potřebují pomoc – pošlete jim odkaz.</li>`,
    `<li>During longer incidents, water companies bring <strong>drinking-water tankers</strong> – Prague tankers are on the <a href="/en/">map</a>. Bring clean containers.</li>
<li>A “Rozvoz” tanker drives around the area; the listed address is approximate.</li>
<li>People who cannot fetch water (sick, immobile) can ask the water company for delivery.</li>
<li>Help neighbours who need it – send them the link.</li>`,
  )}</ul></section>
<section class="card"><h2>${L("5. Když voda znovu teče", "5. When the water is back")}</h2><ul>
${L(
    `<li>Voda může být chvíli <strong>zakalená nebo vzduchovat</strong> – nechte ji odtéct, až bude čirá.</li>
<li>Perlátory a filtry se mohou ucpat – vyčistěte je.</li>
<li>Pokud je voda zakalená i po delší době, volejte vodárnu.</li>`,
    `<li>The water may be <strong>cloudy or contain air</strong> for a while – let it run until it is clear.</li>
<li>Tap aerators and filters can clog – clean them.</li>
<li>If the water stays cloudy for long, call your water company.</li>`,
  )}</ul></section>
<section class="card"><h2>${L("Upozornění, až to příště vypadne", "Get alerted next time")}</h2>
<p>${L(
    `Na <a href="/">mapě</a> zadejte svou adresu a e-mail – upozornění přijde e-mailem, bez registrace. Napíšeme, když na adrese začne výpadek, změní se odhad konce, přijede cisterna nebo voda znovu poteče. Pražské výpadky podle městských částí najdete v <a href="/praha/">přehledu Prahy</a>.`,
    `Enter your address and e-mail on the <a href="/en/">map</a> – alerts come by e-mail, no account needed. You get a message when an outage starts at your address, the estimated end changes, a tanker arrives or the water is back. Prague outages by district are in the <a href="/en/prague/">Prague overview</a>.`,
  )}</p></section>`;
  return pageShell({
    lang,
    origin,
    path: GUIDE(lang),
    altPath: GUIDE(lang === "en" ? "cs" : "en"),
    title: L("Neteče voda? Co dělat, kam volat a kde je cisterna | vypadlo.cz", "No water? What to do, who to call and where to find a tanker | vypadlo.cz"),
    desc: L(
      "Neteče vám voda? Jak zjistit, jestli jde o havárii nebo odstávku, kde je nejbližší cisterna s pitnou vodou, jak poruchu nahlásit a co dělat po obnovení dodávky.",
      "No running water? How to find out whether it is an incident or a planned shutdown, where the nearest drinking-water tanker is, how to report a fault and what to do after the supply is restored.",
    ),
    body,
    nav: "navod",
    modified: data.generatedAt,
    ld: [crumbs.ld],
  });
}
