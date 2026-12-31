// Proud a teplo podle městských částí Prahy (ADR 0051):
//   /praha/praha-<n>/vypadky-proudu/ · /praha/praha-<n>/vypadky-tepla/
//   /en/prague/praha-<n>/power-outages/ · /en/prague/praha-<n>/heating-outages/
// Stránka se indexuje jen tam, kde pro danou službu máme záznamy.

import { slugify } from "./seo.js";
import { cached } from "./cache.js";
import { icon } from "./icons.js";
import { pageShell, esc } from "./shell.js";
import { fmtIso, plural } from "./i18n.js";
import { hubUrl } from "./places.js";
import { UTIL_PAGES, OUTAGE_COLS, split, list, listByDay, crumbs, searchForm } from "./towns.js";

export const DISTRICT_SERVICES = {
  elektrina: { cs: "vypadky-proudu", en: "power-outages" },
  teplo: { cs: "vypadky-tepla", en: "heating-outages" },
};
export const serviceUrl = (mcSlug, utility, lang = "cs") => `${hubUrl(mcSlug, lang)}${DISTRICT_SERVICES[utility][lang]}/`;
export const serviceOfPath = (segment, lang) => Object.keys(DISTRICT_SERVICES).find((u) => DISTRICT_SERVICES[u][lang] === segment) || null;

// Čtvrti podle správních obvodů Praha 1–22 (včetně malých městských částí, které pod ně patří).
const QUARTERS = {
  1: "Staré Město, Josefov, Malá Strana, Hradčany, Nové Město",
  2: "Vyšehrad, Nové Město, Vinohrady, Nusle",
  3: "Žižkov, Vinohrady",
  4: "Nusle, Podolí, Braník, Hodkovičky, Krč, Lhotka, Michle, Záběhlice, Kunratice",
  5: "Smíchov, Košíře, Motol, Radlice, Jinonice, Hlubočepy, Barrandov, Slivenec, Holyně",
  6: "Dejvice, Bubeneč, Břevnov, Střešovice, Vokovice, Veleslavín, Liboc, Ruzyně, Sedlec, Hradčany, Lysolaje, Nebušice, Přední Kopanina, Suchdol",
  7: "Holešovice, Bubeneč, Troja",
  8: "Karlín, Libeň, Kobylisy, Bohnice, Čimice, Střížkov, Troja, Ďáblice, Dolní Chabry, Březiněves",
  9: "Vysočany, Prosek, Libeň, Střížkov, Hrdlořezy, Hloubětín",
  10: "Vršovice, Strašnice, Vinohrady, Malešice, Záběhlice, Michle",
  11: "Chodov, Háje, Újezd, Újezd u Průhonic, Šeberov, Křeslice",
  12: "Modřany, Kamýk, Komořany, Cholupice, Točná, Libuš, Písnice",
  13: "Stodůlky, Třebonice, Řeporyje, Zadní Kopanina, Jinonice",
  14: "Kyje, Hloubětín, Hostavice, Černý Most, Dolní Počernice",
  15: "Horní Měcholupy, Hostivař, Dolní Měcholupy, Dubeč, Petrovice, Štěrboholy",
  16: "Radotín, Velká Chuchle, Malá Chuchle, Lochkov, Zbraslav, Lahovice, Lipence",
  17: "Řepy, Zličín, Sobín",
  18: "Letňany, Čakovice, Miškovice, Třeboradice",
  19: "Kbely, Satalice, Vinoř",
  20: "Horní Počernice",
  21: "Újezd nad Lesy, Běchovice, Klánovice, Koloděje",
  22: "Uhříněves, Hájek, Pitkovice, Benice, Kolovraty, Královice, Nedvězí",
};
// Starý (poštovní) obvod 1–10: PRE i lidé říkají Chodovu „Praha 4“, úředně je to Praha 11.
const POSTAL = { 11: 4, 12: 4, 13: 5, 14: 9, 15: 10, 16: 5, 17: 5, 18: 9, 19: 9, 20: 9, 21: 9, 22: 10 };
const POSTAL_BY_QUARTER = { repy: 6, kreslice: 10 };

const byQuarter = new Map();
for (const [n, names] of Object.entries(QUARTERS)) {
  for (const q of names.split(", ")) {
    const s = slugify(q);
    if (!byQuarter.has(s)) byQuarter.set(s, []);
    byQuarter.get(s).push(Number(n));
  }
}

/** „Braník, Hodkovičky“ -> ["branik", "hodkovicky"] (teplárny uvádějí i více čtvrtí). */
export const quarterSlugs = (r) => String(r.cast_obce || "").split(",").map((q) => slugify(q)).filter(Boolean);

/**
 * Městské části (slugy „praha-4“), na jejichž stránku výpadek patří: správní obvod podle čtvrti i starý obvod.
 * Obvod uvedený dodavatelem rozhodne u čtvrti rozdělené mezi více částí (Libeň: Praha 8 / Praha 9).
 */
export function districtsOf(r) {
  const given = Number(/^Praha (\d{1,2})$/.exec(r.mestska_cast || "")?.[1]) || null;
  const out = new Set(given ? [given] : []);
  for (const q of quarterSlugs(r)) {
    const own = byQuarter.get(q) || [];
    if (given && own.includes(given)) continue;
    for (const n of own) {
      out.add(n);
      if (!given && n > 10) out.add(POSTAL_BY_QUARTER[q] || POSTAL[n]);
    }
  }
  return [...out].sort((a, b) => a - b).map((n) => `praha-${n}`);
}

/** Výpadky proudu a tepla v Praze: probíhající, plánované a skončené za půl roku (cache 60 s). */
export async function pragueServiceRows(db) {
  if (!db) return [];
  const r = await cached("pragueServices", 60 * 1000, 10 * 60 * 1000, async () => {
    const since = new Date(Date.now() - 183 * 86400 * 1000).toISOString();
    const { results } = await db
      .prepare(`SELECT ${OUTAGE_COLS} FROM vypadky WHERE obec = 'Praha' AND utility IN ('elektrina', 'teplo') AND (status IN ('probiha', 'planovana') OR (status = 'ukoncena' AND ended_at > ?)) ORDER BY coalesce(start, substr(first_seen, 1, 16)) DESC LIMIT 1500`)
      .bind(since)
      .all();
    return results;
  });
  return r.value;
}

/** Kde má služba záznamy: {elektrina: ["praha-1", …], teplo: […]} – jen tam se stránky indexují a odkazují. */
export function serviceDistricts(rows) {
  const out = {};
  for (const u of Object.keys(DISTRICT_SERVICES)) {
    const have = new Set(rows.filter((r) => r.utility === u).flatMap(districtsOf));
    out[u] = Object.keys(QUARTERS).map((n) => `praha-${n}`).filter((s) => have.has(s));
  }
  return out;
}

const districtName = (slug, lang) => slug.replace(/^praha-/, lang === "en" ? "Prague " : "Praha ");

/** Odkazy „Praha 1 · Praha 2 …“ na stránky jedné služby. */
export const districtLinks = (slugs, utility, lang, current = null) =>
  (slugs || [])
    .filter((s) => s !== current)
    .map((s) => `<a href="${serviceUrl(s, utility, lang)}">${districtName(s, lang)}</a>`)
    .join(" · ");

/** /praha/praha-4/vypadky-proudu/ … ; rows = pragueServiceRows() */
export function districtServicePage({ origin, lang = "cs", slug, utility, rows }) {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const other = lang === "en" ? "cs" : "en";
  const power = utility === "elektrina";
  const name = districtName(slug, lang);
  const all = rows.filter((r) => r.utility === utility);
  const mine = all.filter((r) => districtsOf(r).includes(slug));
  // hlášený výpadek bez uvedené čtvrti nesmí zmizet: ukážeme ho zvlášť
  const nowhere = all.filter((r) => r.status !== "ukoncena" && !districtsOf(r).length);
  const { running, planned, ended } = split(mine);
  const what = power ? L("proudu", "power") : L("tepla nebo teplé vody", "heating or hot water");
  const title = power
    ? L(`Výpadky proudu ${name} – aktuální a plánované odstávky elektřiny`, `Power outages in ${name} – current and planned power cuts`)
    : L(`Výpadky teplé vody a tepla ${name} – aktuální poruchy a odstávky`, `Hot water and heating outages in ${name} – current and planned`);
  const desc = power
    ? L(`${name}: nejde proud? Přehled odstávek elektřiny podle ulic a dnů: kdy se vypíná, kdy to skončí a koho se to týká. Upozornění na vaši adresu zdarma.`, `${name}: no power? Power cuts by street and day: when they start, when they end and who is affected. Free alerts for your address.`)
    : L(`${name}: neteče teplá voda nebo netopí topení? Přehled poruch a odstávek tepláren podle ulic a předpokládaný konec. Upozornění na vaši adresu zdarma.`, `${name}: no hot water or heating? Faults and shutdowns of heating plants by street, with the estimated end. Free alerts for your address.`);
  const n = plural(lang, running.length, ["výpadek", "výpadky", "výpadků"], ["outage", "outages"]);
  const headline = running.length
    ? L(`${name}: teď ${n} ${what}`, `${name}: ${plural(lang, running.length, [], [`${what} outage`, `${what} outages`])} now`)
    : L(`${name}: teď žádný hlášený výpadek ${what}`, `${name}: no ${what} outage reported right now`);
  const path = serviceUrl(slug, utility, lang);
  const c = crumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: L("/", "/en/") },
    { name: L("Praha", "Prague"), url: L("/praha/", "/en/prague/") },
    { name, url: hubUrl(slug, lang) },
    { name: power ? L("Výpadky proudu", "Power outages") : L("Výpadky tepla", "Heating outages"), url: path },
  ]);
  const places = new Map();
  for (const r of mine) for (const q of String(r.cast_obce || "").split(",").map((x) => x.trim()).filter(Boolean)) {
    const k = slugify(q);
    places.set(k, { q: places.get(k)?.q || q, n: (places.get(k)?.n || 0) + 1 });
  }
  const top = [...places.values()].sort((a, b) => b.n - a.n || a.q.localeCompare(b.q, "cs"));
  const since = mine.reduce((m, r) => (r.first_seen && (!m || r.first_seen < m) ? r.first_seen : m), null);
  const have = serviceDistricts(rows);
  const second = power ? "teplo" : "elektrina";
  const guide = power ? L("/nejde-proud-co-delat", "/en/power-outage-what-to-do") : L("/netopi-teplo-co-delat", "/en/no-heating-what-to-do");
  const old = [...Object.values(POSTAL), ...Object.values(POSTAL_BY_QUARTER)].includes(Number(slug.slice(6))); // jen tyto obvody mají „poštovní“ čtvrti
  const body = `${c.html}
<section class="card place-status ${running.length ? "bad" : planned.length ? "plan" : "ok"}">
<div class="status-line"><span class="badge-ic">${icon(UTIL_PAGES[utility].icon)}</span><h1>${esc(headline)}</h1></div>
<p class="meta">${power
    ? L("Zdroj: PREdistribuce. Zveřejňuje hlavně plánované odstávky, náhlá porucha tu proto být nemusí.", "Source: PREdistribuce. It mostly publishes planned power cuts, so a sudden fault may be missing here.")
    : L("Zdroj: Pražská teplárenská a Veolia Energie. Porucha v domovní kotelně nebo rozvodech domu tu není.", "Source: Pražská teplárenská and Veolia Energie. Faults in a building's own boiler or pipes are not listed.")} <a href="${guide}">${L("Co dělat při výpadku", "What to do during an outage")} →</a></p>
${searchForm(lang)}
</section>
<section class="card"><h2>${L("Probíhá teď", "Ongoing now")}</h2>${list(lang, running, L(`Teď tu není hlášený žádný výpadek ${what}.`, `No ${what} outage is reported here right now.`))}${nowhere.length ? `<h3>${L("V Praze bez uvedené čtvrti", "In Prague, area not specified")}</h3>${list(lang, nowhere, "")}` : ""}</section>
<section class="card"><h2>${L("Plánované odstávky", "Planned shutdowns")} – ${name}</h2>${listByDay(lang, planned, L("Žádná plánovaná odstávka není ohlášená.", "No planned shutdown is announced."))}</section>
<section class="card"><h2>${L("Skončené výpadky", "Past outages")} – ${name}</h2>
${top.length ? `<p><strong>${L("Podle čtvrtí", "By neighbourhood")}:</strong> ${top.map((t) => `${esc(t.q)} (${t.n})`).join(", ")}</p>` : ""}
${list(lang, ended.slice(0, 30), L("Zatím tu žádný nemáme zaznamenaný.", "None recorded here yet."))}
${since ? `<p class="meta">${L(`Záznamy od ${fmtIso(lang, since, { time: false })}, nejvýš půl roku zpět.`, `Records since ${fmtIso(lang, since, { time: false })}, up to six months back.`)}</p>` : ""}</section>
<section class="card"><h2>${L("Co sem počítáme", "What is included")}</h2><p>${L(`Čtvrti: ${QUARTERS[slug.slice(6)]}.`, `Neighbourhoods: ${QUARTERS[slug.slice(6)]}.`)} ${old
    ? L("Přidáváme i čtvrti, které mají Prahu " + slug.slice(6) + " jen v poštovní adrese a úředně patří jinam.", `We also add neighbourhoods that only have Prague ${slug.slice(6)} in their postal address.`)
    : ""} ${L("Čtvrť rozdělenou mezi více městských částí ukazujeme u všech, pokud dodavatel část neuvede.", "A neighbourhood split between districts is shown in each of them unless the operator names the district.")}</p></section>
<section class="card"><h2>${L("Další výpadky", "Other outages")}</h2><p class="links"><a href="${hubUrl(slug, lang)}">${L(`Voda ${name}`, `Water in ${name}`)}</a>${have[second].includes(slug) ? ` · <a href="${serviceUrl(slug, second, lang)}">${power ? L(`Teplo a teplá voda ${name}`, `Heating and hot water in ${name}`) : L(`Proud ${name}`, `Power in ${name}`)}</a>` : ""} · <a href="${UTIL_PAGES[utility][lang]}">${L("Celé Česko", "All of Czechia")}</a></p>
<p class="links">${districtLinks(have[utility], utility, lang, slug)}</p></section>`;
  return pageShell({
    lang,
    origin,
    path,
    altPath: serviceUrl(slug, utility, other),
    title: `${title} | vypadlo.cz`,
    desc,
    body,
    nav: "praha",
    robots: mine.length ? "index, follow" : "noindex, follow",
    modified: new Date().toISOString(),
    ld: [c.ld, { "@type": "AdministrativeArea", name, containedInPlace: { "@type": "City", name: "Praha" } }],
  });
}
