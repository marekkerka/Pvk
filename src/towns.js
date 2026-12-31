// SEO stránky podle obce a podle služby – z jednotného modelu výpadků (tabulka vypadky):
//   /obce · /obec/<slug> · /odstavky-vody · /vypadky-proudu · /vypadky-tepla
//   /en/towns · /en/town/<slug> · /en/water-outages · /en/power-outages · /en/heating-outages
// Obsah je vždy z dat: probíhající, plánované a nedávno skončené výpadky s odkazy na články.

import { slugify } from "./seo.js";
import { icon } from "./icons.js";
import { pageShell, esc } from "./shell.js";
import { fmtIso, fmtLocal, nf, plural } from "./i18n.js";
import { articleUrl, articleTitle } from "./articles.js";
import { pragueLocal } from "./outages.js";
import { KRAJE, krajOf, krajUrl, krajeUrl } from "./kraje.js";
import { alertsForKraj, alertsHtml } from "./chmu-alerts.js";

export const UTIL_PAGES = {
  voda: { cs: "/odstavky-vody", en: "/en/water-outages", icon: "drop-off", name: ["Voda", "Water"], gen: ["vody", "water"] },
  elektrina: { cs: "/vypadky-proudu", en: "/en/power-outages", icon: "bolt", name: ["Elektřina", "Power"], gen: ["proudu", "power"] },
  teplo: { cs: "/vypadky-tepla", en: "/en/heating-outages", icon: "flame", name: ["Teplo", "Heating"], gen: ["tepla", "heating"] },
};
export const townUrl = (slug, lang = "cs") => (lang === "en" ? `/en/town/${slug}` : `/obec/${slug}`);
export const townsUrl = (lang = "cs") => (lang === "en" ? "/en/towns" : "/obce");
const mkL = (lang) => (cs, en) => (lang === "en" ? en : cs);
const HOME = (lang) => (lang === "en" ? "/en/" : "/");
export const OUTAGE_COLS = "id, uid, provider, utility, kind, status, place, obec, cast_obce, mestska_cast, start, end_est, ended_at, first_seen, addresses_count, streets, lat, lon";
const ACTIVE = "status IN ('probiha', 'planovana')";

/** Seznam obcí s počty výpadků: [{obec, slug, n, active, util: {voda: n…}}] */
export async function loadTowns(db) {
  const { results } = await db
    .prepare(`SELECT obec, utility, count(*) AS n, sum(CASE WHEN ${ACTIVE} THEN 1 ELSE 0 END) AS active FROM vypadky WHERE obec IS NOT NULL AND status NOT IN ('zrusena', 'sloucena') GROUP BY obec, utility`)
    .all();
  const map = new Map();
  for (const r of results) {
    const slug = slugify(r.obec);
    if (!slug) continue;
    const t = map.get(slug) || { obec: r.obec, slug, n: 0, active: 0, util: {} };
    t.n += r.n;
    t.active += r.active;
    t.util[r.utility] = (t.util[r.utility] || 0) + r.n;
    map.set(slug, t);
  }
  return [...map.values()].sort((a, b) => b.active - a.active || b.n - a.n || a.obec.localeCompare(b.obec, "cs"));
}

export async function townRows(db, obec) {
  const { results } = await db
    .prepare(`SELECT ${OUTAGE_COLS} FROM vypadky WHERE obec = ? AND status NOT IN ('zrusena', 'sloucena') ORDER BY coalesce(start, substr(first_seen, 1, 16)) DESC LIMIT 300`)
    .bind(obec)
    .all();
  return results;
}

export async function utilityRows(db, utility, now = new Date()) {
  const since = new Date(now - 30 * 86400 * 1000).toISOString();
  const { results } = await db
    .prepare(`SELECT ${OUTAGE_COLS} FROM vypadky WHERE utility = ? AND (${ACTIVE} OR (status = 'ukoncena' AND ended_at > ?)) ORDER BY coalesce(start, substr(first_seen, 1, 16)) DESC LIMIT 600`)
    .bind(utility, since)
    .all();
  return results;
}

/** Rozdělí řádky: probíhá / plánováno / skončilo. */
export function split(rows) {
  const running = rows.filter((r) => r.status === "probiha").sort((a, b) => String(b.start || b.first_seen).localeCompare(String(a.start || a.first_seen)));
  const planned = rows.filter((r) => r.status === "planovana").sort((a, b) => String(a.start || "").localeCompare(String(b.start || "")));
  const ended = rows.filter((r) => r.status === "ukoncena").sort((a, b) => String(b.ended_at || "").localeCompare(String(a.ended_at || "")));
  return { running, planned, ended };
}

/** Titulek do seznamu: bez data a stavu v závorce (ty jsou v řádku pod ním), na stránce obce i bez názvu obce. */
function shortTitle(r, lang, showTown) {
  let t = articleTitle(r, lang).replace(/\s*\([^()]*\d{4}\)(?:\s*[–-].*)?$/, "");
  if (!showTown && r.obec) t = t.replace(new RegExp(`\\s*·\\s*${r.obec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "");
  return t;
}

function rowItem(lang, r, { showTown = false } = {}) {
  const L = mkL(lang);
  const u = UTIL_PAGES[r.utility] || UTIL_PAGES.voda;
  const when =
    r.status === "ukoncena"
      ? `${L("skončilo", "ended")} ${fmtIso(lang, r.ended_at)}`
      : r.status === "planovana"
        ? `${fmtLocal(lang, r.start) || "?"} – ${fmtLocal(lang, r.end_est) || "?"}`
        : `${r.start ? `${L("od", "since")} ${fmtLocal(lang, r.start)}` : L("probíhá", "ongoing")}${r.end_est ? ` · ${L("konec", "end")} ${fmtLocal(lang, r.end_est)}` : ""}`;
  const n = r.addresses_count ? ` · ${plural(lang, r.addresses_count, ["adresa", "adresy", "adres"], ["address", "addresses"])}` : "";
  return `<li class="row ${r.status === "probiha" ? "out" : r.status === "planovana" ? "plan" : ""}"><span class="badge-ic">${icon(u.icon)}</span><div class="row-main">
<div class="row-title"><a href="${esc(articleUrl(r, lang))}">${esc(shortTitle(r, lang, showTown))}</a></div>
<div class="row-when meta">${esc(when)}${n}${showTown && r.obec ? ` · <a href="${esc(townUrl(slugify(r.obec), lang))}">${esc(r.obec)}</a>` : ""}</div></div></li>`;
}

export const list = (lang, rows, empty, opts) => (rows.length ? `<ul class="rows">${rows.map((r) => rowItem(lang, r, opts)).join("")}</ul>` : `<p class="muted">${empty}</p>`);

let DAY_FMT = {};
/** Plánované odstávky po dnech: „Dnes“, „Zítra“, „středa 2. 12.“ (lidé hledají „odstávka … zítra“). */
export function listByDay(lang, rows, empty, opts) {
  if (!rows.length) return `<p class="muted">${empty}</p>`;
  const L = mkL(lang);
  const today = pragueLocal().slice(0, 10);
  const tomorrow = pragueLocal(new Date(Date.now() + 86400 * 1000)).slice(0, 10);
  DAY_FMT[lang] ||= new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "cs-CZ", { timeZone: "UTC", weekday: "long", day: "numeric", month: lang === "en" ? "short" : "numeric" });
  const head = (d) => (d === today ? L("Dnes", "Today") : d === tomorrow ? L("Zítra", "Tomorrow") : d ? DAY_FMT[lang].format(new Date(`${d}T12:00:00Z`)) : L("Bez data", "No date"));
  const groups = new Map();
  for (const r of rows) {
    const d = String(r.start || "").slice(0, 10);
    if (!groups.has(d)) groups.set(d, []);
    groups.get(d).push(r);
  }
  return [...groups.entries()]
    .map(([d, list]) => `<h3 class="dayhead">${esc(head(d))} <span class="muted">(${list.length})</span></h3><ul class="rows">${list.map((r) => rowItem(lang, r, opts)).join("")}</ul>`)
    .join("");
}

export function crumbs(origin, lang, items) {
  return {
    html: `<nav class="crumbs" aria-label="${lang === "en" ? "Breadcrumb" : "Drobečková navigace"}">${items
      .map((it, i) => (i < items.length - 1 ? `<a href="${esc(it.url)}">${esc(it.name)}</a>` : `<span aria-current="page">${esc(it.name)}</span>`))
      .join(" › ")}</nav>`,
    ld: { "@type": "BreadcrumbList", itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: origin + it.url })) },
  };
}

export const searchForm = (lang) => {
  const L = mkL(lang);
  return `<form class="search-mini" action="${HOME(lang)}" method="get" role="search"><label for="q2" class="visually-hidden">${L("Adresa", "Address")}</label>
<input id="q2" name="q" type="search" placeholder="${L("Ulice a číslo, obec", "Street and number, town")}" autocomplete="off" required>
<button class="btn" type="submit">${L("Zkontrolovat adresu", "Check address")}</button></form>`;
};

function utilLinks(lang) {
  const L = mkL(lang);
  return `<p class="links">${Object.values(UTIL_PAGES)
    .map((u) => `<a href="${u[lang]}">${icon(u.icon)} ${L(`Výpadky ${u.gen[0]}`, `${u.name[1]} outages`)}</a>`)
    .join(" · ")} · <a href="${townsUrl(lang)}">${L("Všechny obce", "All towns")}</a> · <a href="${krajeUrl(lang)}">${L("Kraje", "Regions")}</a> · <a href="${lang === "en" ? "/en/summaries" : "/prehledy"}">${L("Týdenní přehledy", "Weekly summaries")}</a></p>`;
}

/** Věta pod nadpisem obce: co teď nejde (po službách) a kolik je ohlášených odstávek – jen z dat. */
function townLead(lang, running, planned) {
  const L = mkL(lang);
  const by = (u) => running.filter((r) => (r.utility || "voda") === u).length;
  const NAMES = { voda: ["voda", "water"], elektrina: ["elektřina", "power"], teplo: ["teplo", "heating"] };
  const now = Object.keys(NAMES).filter((u) => by(u)).map((u) => `${NAMES[u][lang === "en" ? 1 : 0]} (${by(u)})`);
  const first = now.length ? L(`Teď je hlášený výpadek: ${now.join(", ")}.`, `Outages reported now: ${now.join(", ")}.`) : L("Teď tu žádný výpadek hlášený není.", "No outage is reported here right now.");
  const second = planned.length ? L(` Ohlášených odstávek: ${planned.length}.`, ` Announced shutdowns: ${planned.length}.`) : "";
  return first + second;
}

const UTIL_ASK = { voda: ["neteče voda", "no water"], elektrina: ["nejde proud", "no power"], teplo: ["netopí topení", "no heating"] };
const joinList = (a, last) => (a.length > 1 ? a.slice(0, -1).join(", ") + last + a[a.length - 1] : a[0] || "");

/** Titulek stránky obce slovy, která lidé hledají („aktuální havárie vody Kladno“, „výpadek proudu Milovice“). */
function townTitle(name, utils, lang) {
  if (lang === "en") {
    const w = joinList((utils.length ? utils : ["voda"]).map((u) => UTIL_PAGES[u].gen[1]), " and ");
    return `${w[0].toUpperCase()}${w.slice(1)} outages in ${name} – current and planned`;
  }
  const rest = joinList(utils.filter((u) => u !== "voda").map((u) => UTIL_PAGES[u].gen[0]), " a ");
  if (!utils.length || (utils.includes("voda") && !rest)) return `Aktuální havárie a odstávky vody ${name}`;
  if (utils.includes("voda")) return `Aktuální havárie vody${utils.length > 2 ? "," : " a"} výpadky ${rest} ${name}`;
  if (rest === "proudu") return `Výpadky proudu ${name} – aktuální a plánované odstávky elektřiny`;
  return `Výpadky ${rest} ${name} – aktuální poruchy a odstávky`;
}

/** /obec/<slug> */
export function townPage({ origin, lang = "cs", town, rows, towns = [], chmu = null }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const { running, planned, ended } = split(rows);
  const name = lang === "en" ? town.obec.replace(/^Praha$/, "Prague") : town.obec;
  // stálé pořadí služeb (ne podle posledního výpadku) a žádný okamžitý stav v titulku (ADR 0050)
  const utils = Object.keys(UTIL_PAGES).filter((u) => rows.some((r) => r.utility === u));
  const title = `${townTitle(name, utils, lang)} | vypadlo.cz`;
  const nRun = plural(lang, running.length, ["výpadek", "výpadky", "výpadků"], ["outage", "outages"]);
  const headline = running.length ? L(`${name}: právě teď ${nRun}`, `${name}: ${nRun} right now`) : L(`${name}: teď žádný hlášený výpadek`, `${name}: no outage reported right now`);
  const ask = (utils.length ? utils : ["voda"]).map((u) => UTIL_ASK[u][lang === "en" ? 1 : 0]);
  const desc = L(
    `${name}: ${joinList(ask, " nebo ")}? Zjistěte, kterých ulic se výpadek týká, kdy skončí a jaké odstávky jsou v plánu. Upozornění na vaši adresu zdarma.`,
    `${name}: ${joinList(ask, " or ")}? See which streets are affected, when the outage ends and which shutdowns are planned. Free alerts for your address.`,
  );
  const path = townUrl(town.slug, lang);
  // kraj obce (podle názvu sídla ORP nebo polohy výpadku) – drobečková navigace Mapa › Kraj › Obec
  const kraj = town.obec === "Praha" ? null : krajOf({ obec: town.obec, ...(rows.find((r) => typeof r.lat === "number") || {}) });
  const c = crumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    kraj ? { name: lang === "en" ? kraj.en : kraj.cs, url: krajUrl(kraj.slug, lang) } : { name: L("Obce", "Towns"), url: townsUrl(lang) },
    { name, url: path },
  ]);
  const prague = town.slug === "praha" ? `<p><a href="${lang === "en" ? "/en/prague/" : "/praha/"}">${L("Voda v Praze podle městských částí – havárie PVK a cisterny", "Water in Prague by district – PVK incidents and tankers")} →</a></p>` : "";
  const nearby = towns
    .filter((t) => t.slug !== town.slug)
    .slice(0, 30)
    .map((t) => `<a href="${esc(townUrl(t.slug, lang))}">${esc(t.obec)}</a>`)
    .join(" · ");
  const modified = rows.reduce((m, r) => (String(r.first_seen) > m ? String(r.first_seen) : m), "") || null;
  const body = `${c.html}
<header class="pg-head">
<p class="status-pill ${running.length ? "bad" : planned.length ? "plan" : "ok"}">${esc(running.length ? L("Teď hlášené výpadky", "Outages reported now") : planned.length ? L("Ohlášené odstávky", "Shutdowns announced") : L("Bez hlášeného výpadku", "No outage reported"))}</p>
<h1>${esc(headline)}</h1>
<p class="lead">${esc(townLead(lang, running, planned))}</p>
${searchForm(lang)}
${prague}
</header>
${alertsHtml(alertsForKraj(chmu, town.obec === "Praha" ? "Praha" : kraj?.cs), lang, kraj ? (lang === "en" ? kraj.en : kraj.cs) : "")}
<section class="card"><h2>${L("Probíhá teď", "Ongoing now")} – ${esc(name)}</h2>${list(lang, running, L("Teď tu žádný výpadek hlášený není.", "No outage is reported here right now."))}</section>
<section class="card"><h2>${L("Plánované odstávky", "Planned shutdowns")} – ${esc(name)}</h2>${listByDay(lang, planned, L("Žádná plánovaná odstávka není ohlášená.", "No planned shutdown is announced."))}</section>
<section class="card"><h2>${L("Nedávno skončené", "Recently ended")} – ${esc(name)}</h2>${list(lang, ended.slice(0, 6), L("Zatím tu nemáme zaznamenaný žádný skončený výpadek.", "No ended outage recorded here yet."))}
${ended.length > 6 ? `<details class="more-ended"><summary>${L(`Starší skončené (${Math.min(ended.length, 40) - 6})`, `Older ended (${Math.min(ended.length, 40) - 6})`)}</summary>${list(lang, ended.slice(6, 40), "")}</details>` : ""}
<p class="meta"><a href="${townUrl(town.slug, lang)}/feed.xml">${L("Odběr novinek (RSS/Atom)", "Subscribe (RSS/Atom)")}</a> · ${L("Celkem evidujeme", "In total we have recorded")} ${plural(lang, rows.length, ["výpadek nebo odstávku", "výpadky a odstávky", "výpadků a odstávek"], ["outage or shutdown", "outages and shutdowns"])} ${L("v této obci.", "in this town.")}</p></section>
<section class="card"><h2>${L("Další obce a služby", "Other towns and services")}</h2>${utilLinks(lang)}${nearby ? `<p class="links">${nearby}</p>` : ""}</section>
<section class="card"><h2>${L("Přehled na web obce", "Embed on a town website")}</h2>
<p class="meta">${L("Obec, spolek nebo správce domu si může aktuální výpadky vložit na svůj web – zdarma, obnovuje se samo:", "Towns, associations or building managers can embed current outages on their website – free and always up to date:")}</p>
<pre class="embed"><code>${esc(`<iframe src="${origin}/widget/obec/${town.slug}${lang === "en" ? "?lang=en" : ""}" title="${L("Výpadky", "Outages")} – ${town.obec}" width="100%" height="320" style="border:1px solid #dbe2ea;border-radius:8px" loading="lazy"></iframe>`)}</code></pre></section>`;
  return pageShell({
    lang,
    origin,
    path,
    altPath: townUrl(town.slug, other),
    title,
    desc,
    body,
    nav: "obce",
    modified,
    ld: [c.ld, { "@type": "City", name: town.obec, containedInPlace: { "@type": "Country", name: "Česko" } }],
  });
}

/** /odstavky-vody, /vypadky-proudu, /vypadky-tepla */
export function utilityPage({ origin, lang = "cs", utility, rows, districts = "" }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const u = UTIL_PAGES[utility];
  const { running, planned, ended } = split(rows);
  const today = pragueLocal().slice(0, 10);
  const todayPlanned = planned.filter((r) => String(r.start || "").startsWith(today));
  const g = u.gen[lang === "en" ? 1 : 0];
  const title = L(
    { voda: "Aktuální havárie a odstávky vody dnes – celé Česko", elektrina: "Výpadky proudu dnes – aktuální a plánované odstávky elektřiny", teplo: "Odstávky teplé vody a výpadky tepla – aktuální poruchy" }[utility],
    { voda: "Water outages today – current and planned shutdowns in Czechia", elektrina: "Power outages today – current and planned power cuts in Czechia", teplo: "Heating and hot water outages – current faults and shutdowns" }[utility],
  ) + " | vypadlo.cz";
  const headline = L(`Výpadky ${g}: teď ${running.length}, plánováno ${planned.length}`, `${u.name[1]} outages: ${running.length} now, ${planned.length} planned`);
  const desc = L(
    {
      voda: "Neteče voda? Přehled havárií a plánovaných odstávek vody v Česku: dotčené ulice, předpokládaný konec a cisterny. Zadejte adresu a zapněte si upozornění.",
      elektrina: "Nejde proud? Přehled odstávek elektřiny podle obcí a ulic: kdy se vypíná, kdy to skončí a koho se to týká. Zadejte adresu a zapněte si upozornění.",
      teplo: "Neteče teplá voda nebo netopí topení? Přehled poruch a odstávek tepláren: dotčené domy a předpokládaný konec. Zadejte adresu a zapněte si upozornění.",
    }[utility],
    {
      voda: "No water? Water incidents and planned shutdowns in Czechia: affected streets, estimated end and tankers. Check your address and turn on alerts.",
      elektrina: "No power? Power cuts in Czechia by town and street: when they start, when they end and who is affected. Check your address and turn on alerts.",
      teplo: "No hot water or heating? Faults and shutdowns of Czech heating plants: affected buildings and estimated end. Check your address and turn on alerts.",
    }[utility],
  );
  const byTown = new Map();
  for (const r of [...running, ...planned]) if (r.obec) byTown.set(r.obec, (byTown.get(r.obec) || 0) + 1);
  const towns = [...byTown.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "cs"));
  const path = u[lang];
  const c = crumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L(`Výpadky ${g}`, `${u.name[1]} outages`), url: path },
  ]);
  const sources = {
    voda: L("PVK, mapa vodáren skupiny Veolia, SčVK, Vodárna Plzeň, BVK, OVAK, SmVaK, VAS, KHP, ŠPVS a VaK Vyškov, Přerov, Náchod, Rychnov, Kroměříž, Mladá Boleslav, Pardubice, Břeclav, Havlíčkův Brod, VODAKVA Karlovy Vary", "PVK, the Veolia water map, SčVK, Vodárna Plzeň, BVK, OVAK, SmVaK, VAS, KHP, ŠPVS and the Vyškov, Přerov, Náchod, Rychnov, Kroměříž, Mladá Boleslav, Pardubice, Břeclav, Havlíčkův Brod and Karlovy Vary (VODAKVA) water companies"),
    elektrina: L("PREdistribuce (Praha), ČEZ Distribuce (větší města v 10 krajích) a EG.D (plánované odstávky z úředních desek obcí)", "PREdistribuce (Prague), ČEZ Distribuce (larger towns in 10 regions) and EG.D (planned shutdowns from municipal notice boards)"),
    teplo: L("Veolia Energie (vč. Pražské teplárenské a OLTERM), Plzeňská teplárenská, Teplárny Brno, EOP (Pardubice, Hradec Králové), ČEZ Teplárenská", "Veolia Energie (incl. Pražská teplárenská and OLTERM), Plzeňská teplárenská, Teplárny Brno, EOP (Pardubice, Hradec Králové), ČEZ Teplárenská"),
  }[utility];
  const body = `${c.html}
<section class="card place-status ${running.length ? "bad" : planned.length ? "plan" : "ok"}">
<div class="status-line"><span class="badge-ic">${icon(u.icon)}</span><h1>${esc(headline)}</h1></div>
<p class="meta">${L("Zdroje", "Sources")}: ${esc(sources)}. ${L("Kontrolujeme průběžně, neoficiální přehled.", "Checked continuously; unofficial overview.")}</p>
<p class="meta"><a href="${{ voda: L("/netece-voda-co-delat", "/en/no-water-what-to-do"), elektrina: L("/nejde-proud-co-delat", "/en/power-outage-what-to-do"), teplo: L("/netopi-teplo-co-delat", "/en/no-heating-what-to-do") }[utility]}">${L("Co dělat při výpadku", "What to do during an outage")} →</a></p>
${searchForm(lang)}
${towns.length ? `<p class="links">${towns.slice(0, 40).map(([t, n]) => `<a href="${esc(townUrl(slugify(t), lang))}">${esc(t)}</a> <span class="muted">(${n})</span>`).join(" · ")}</p>` : ""}
</section>
<section class="card"><h2>${L("Probíhá teď", "Ongoing now")}</h2>${list(lang, running, L(`Teď není hlášený žádný výpadek ${g}.`, `No ${g} outage is reported right now.`), { showTown: true })}</section>
<section class="card"><h2>${L("Plánované odstávky", "Planned shutdowns")}${todayPlanned.length ? ` <span class="muted">(${L("dnes", "today")} ${todayPlanned.length})</span>` : ""}</h2>${listByDay(lang, planned.slice(0, 150), L("Žádná plánovaná odstávka není ohlášená.", "No planned shutdown is announced."), { showTown: true })}</section>
<section class="card"><h2>${L("Skončilo za posledních 30 dní", "Ended in the last 30 days")}</h2>${list(lang, ended.slice(0, 60), L("Zatím nic.", "Nothing yet."), { showTown: true })}</section>
${districts ? `<section class="card"><h2>${L("Praha podle městských částí", "Prague by district")}</h2><p class="links">${districts}</p></section>
` : ""}<section class="card"><h2>${L("Další služby", "Other services")}</h2>${utilLinks(lang)}</section>`;
  return pageShell({ lang, origin, path, altPath: u[other], title, desc, body, nav: "", modified: new Date().toISOString(), ld: [c.ld] });
}

/** /obce */
export function townsPage({ origin, lang = "cs", towns }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const path = townsUrl(lang);
  const c = crumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L("Obce", "Towns"), url: path },
  ]);
  const active = towns.filter((t) => t.active);
  const body = `${c.html}
<section class="card"><h1>${L("Výpadky vody, proudu a tepla podle obcí", "Water, power and heating outages by town")}</h1>
<p class="meta">${L(`Obce, kde evidujeme výpadky nebo odstávky (${towns.length}). Teď je něco hlášeno v ${active.length} obcích.`, `Towns where we have recorded outages or shutdowns (${towns.length}). Something is reported in ${active.length} towns right now.`)}</p>
${searchForm(lang)}${utilLinks(lang)}
<p class="links">${L("Podle krajů", "By region")}: ${KRAJE.map((k) => `<a href="${krajUrl(k.slug, lang)}">${esc(lang === "en" ? k.en : k.cs)}</a>`).join(" · ")}</p></section>
<section class="card"><h2>${L("Teď hlášeno", "Reported now")}</h2>${active.length ? `<p class="links">${active.map((t) => `<a href="${esc(townUrl(t.slug, lang))}">${esc(t.obec)}</a> <span class="muted">(${t.active})</span>`).join(" · ")}</p>` : `<p class="muted">${L("Nic.", "Nothing.")}</p>`}</section>
<section class="card"><h2>${L("Všechny obce", "All towns")}</h2><p class="links">${[...towns]
    .sort((a, b) => a.obec.localeCompare(b.obec, "cs"))
    .map((t) => `<a href="${esc(townUrl(t.slug, lang))}">${esc(t.obec)}</a>`)
    .join(" · ")}</p></section>`;
  return pageShell({
    lang,
    origin,
    path,
    altPath: townsUrl(other),
    title: L("Výpadky a odstávky podle obcí – voda, proud, teplo | vypadlo.cz", "Outages and shutdowns by town – water, power, heating | vypadlo.cz"),
    nav: "obce",
    desc: L(`Přehled obcí s výpadky vody, elektřiny a tepla. Teď hlášeno v ${active.length} obcích.`, `Towns with water, power and heating outages. Reported in ${active.length} towns right now.`),
    body,
    ld: [c.ld],
  });
}

/** Vložitelný widget pro web obce (iframe): probíhající a nejbližší plánované výpadky. */
export function townWidget({ origin, town, rows, lang = "cs" }) {
  const L = mkL(lang);
  const { running, planned } = split(rows);
  const items = [...running, ...planned].slice(0, 6);
  const url = origin + townUrl(town.slug, lang);
  const li = (r) => {
    const u = UTIL_PAGES[r.utility] || UTIL_PAGES.voda;
    const when = r.status === "probiha" ? L("probíhá", "ongoing") + (r.end_est ? ` · ${L("konec", "end")} ${fmtLocal(lang, r.end_est)}` : "") : `${fmtLocal(lang, r.start) || "?"} – ${fmtLocal(lang, r.end_est) || "?"}`;
    return `<li class="${r.status === "probiha" ? "out" : "plan"}"><span class="u">${esc(u.name[lang === "en" ? 1 : 0])}</span><a href="${esc(origin + articleUrl(r, lang))}" target="_blank" rel="noopener">${esc(r.place || town.obec)}</a><small>${esc(when)}</small></li>`;
  };
  const body = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(L(`Výpadky – ${town.obec}`, `Outages – ${town.obec}`))}</title>
<style>
:root{color-scheme:light dark;--ink:#102335;--muted:#586a7d;--line:#dbe2ea;--out:#c4352b;--plan:#a35c00;--bg:#fff;--a:#0868a8}
@media (prefers-color-scheme:dark){:root{--ink:#e5edf5;--muted:#95a7b9;--line:#233649;--out:#ff7466;--plan:#f0a845;--bg:#121e2b;--a:#5ab4f0}}
body{margin:0;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg)}
.w{padding:12px 14px}h1{font-size:15px;margin:0 0 8px}ul{list-style:none;margin:0;padding:0}
li{display:grid;gap:1px;padding:7px 0 7px 10px;border-left:3px solid var(--line);margin:0 0 6px}li.out{border-color:var(--out)}li.plan{border-color:var(--plan)}
.u{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}a{color:var(--a)}small{color:var(--muted)}
.empty{color:var(--muted);margin:0 0 6px}.f{margin-top:8px;font-size:12px;color:var(--muted)}
</style></head><body><div class="w">
<h1>${esc(L(`Výpadky vody, proudu a tepla – ${town.obec}`, `Water, power and heating outages – ${town.obec}`))}</h1>
${items.length ? `<ul>${items.map(li).join("")}</ul>` : `<p class="empty">${L("Teď není hlášený žádný výpadek ani plánovaná odstávka.", "No outage or planned shutdown is reported right now.")}</p>`}
<p class="f"><a href="${esc(url)}" target="_blank" rel="noopener">${L("Všechny výpadky a upozornění na vaši adresu", "All outages and alerts for your address")}</a> · vypadlo.cz</p>
</div></body></html>`;
  return new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=120", "X-Embeddable": "1" } });
}

// ---------- kraje ----------

/** Výpadky pro stránky krajů: aktivní a skončené za 30 dní, s polohou (kraj se určí v kódu). */
export async function regionRows(db, now = new Date()) {
  const since = new Date(now - 30 * 86400 * 1000).toISOString();
  const { results } = await db
    .prepare(`SELECT ${OUTAGE_COLS} FROM vypadky WHERE ${ACTIVE} OR (status = 'ukoncena' AND ended_at > ?) ORDER BY coalesce(start, substr(first_seen, 1, 16)) DESC LIMIT 3000`)
    .bind(since)
    .all();
  for (const r of results) r.kraj = krajOf(r)?.slug || null;
  return results;
}

/** /kraj/<slug> */
export function regionPage({ origin, lang = "cs", kraj, rows }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const mine = rows.filter((r) => r.kraj === kraj.slug);
  const { running, planned, ended } = split(mine);
  const name = lang === "en" ? kraj.en : kraj.cs;
  const loc = lang === "en" ? kraj.locEn : kraj.loc;
  const byUtil = (list) => Object.keys(UTIL_PAGES).map((u) => [u, list.filter((r) => r.utility === u).length]).filter(([, n]) => n);
  const utilText = (list) => byUtil(list).map(([u, n]) => `${UTIL_PAGES[u].name[lang === "en" ? 1 : 0].toLowerCase()} ${n}`).join(", ");
  const title = L(`Aktuální výpadky vody, proudu a tepla ${loc} | vypadlo.cz`, `Water, power and heating outages ${loc} – current and planned | vypadlo.cz`);
  const desc = L(
    `Kde ${loc} neteče voda, nejde proud nebo netopí topení: aktuální havárie a plánované odstávky, předpokládaný konec, mapa a upozornění na vaši adresu zdarma.`,
    `Where the water, power or heating is off ${loc}: current faults and planned shutdowns, estimated end, map and free alerts for your address.`,
  );
  const byTown = new Map();
  for (const r of [...running, ...planned]) if (r.obec) byTown.set(r.obec, (byTown.get(r.obec) || 0) + 1);
  const towns = [...byTown.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "cs"));
  const path = krajUrl(kraj.slug, lang);
  const c = crumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L("Kraje", "Regions"), url: krajeUrl(lang) },
    { name, url: path },
  ]);
  const headline = running.length ? L(`${name}: teď ${plural(lang, running.length, ["výpadek", "výpadky", "výpadků"], [])}`, `${name}: ${plural(lang, running.length, [], ["outage", "outages"])} now`) : L(`${name}: teď žádný hlášený výpadek`, `${name}: no outage reported right now`);
  const body = `${c.html}
<section class="card place-status ${running.length ? "bad" : planned.length ? "plan" : "ok"}">
<h1>${esc(headline)}</h1>
<p class="meta">${esc(L(`Plánováno: ${planned.length}${planned.length ? ` (${utilText(planned)})` : ""}. Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku.`, `Planned: ${planned.length}. Unofficial overview from operators' data; the region is derived from the outage location.`))}</p>
${searchForm(lang)}
${towns.length ? `<p class="links">${towns.slice(0, 60).map(([t, n]) => `<a href="${esc(townUrl(slugify(t), lang))}">${esc(t)}</a> <span class="muted">(${n})</span>`).join(" · ")}</p>` : ""}
</section>
<section class="card"><h2>${L("Probíhá teď", "Ongoing now")}</h2>${list(lang, running, L("Teď není hlášený žádný výpadek.", "No outage is reported right now."), { showTown: true })}</section>
<section class="card"><h2>${L("Plánované odstávky", "Planned shutdowns")}</h2>${listByDay(lang, planned.slice(0, 150), L("Žádná plánovaná odstávka není ohlášená.", "No planned shutdown is announced."), { showTown: true })}</section>
<section class="card"><h2>${L("Skončilo za posledních 30 dní", "Ended in the last 30 days")}</h2>${list(lang, ended.slice(0, 40), L("Zatím nic.", "Nothing yet."), { showTown: true })}</section>
<section class="card"><h2>${L("Další kraje", "Other regions")}</h2><p class="links">${KRAJE.filter((k) => k.slug !== kraj.slug).map((k) => `<a href="${krajUrl(k.slug, lang)}">${esc(lang === "en" ? k.en : k.cs)}</a>`).join(" · ")}</p>${utilLinks(lang)}</section>`;
  return pageShell({ lang, origin, path, altPath: krajUrl(kraj.slug, other), title, desc, body, nav: "obce", modified: new Date().toISOString(), ld: [c.ld, { "@type": "AdministrativeArea", name: kraj.cs, containedInPlace: { "@type": "Country", name: "Česko" } }] });
}

/** /kraje */
export function regionsPage({ origin, lang = "cs", rows }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const path = krajeUrl(lang);
  const c = crumbs(origin, lang, [
    { name: L("Mapa", "Map"), url: HOME(lang) },
    { name: L("Kraje", "Regions"), url: path },
  ]);
  const count = (slug, st) => rows.filter((r) => r.kraj === slug && r.status === st).length;
  const items = KRAJE.map((k) => `<li class="row"><div class="row-main"><div class="row-title"><a href="${krajUrl(k.slug, lang)}">${esc(lang === "en" ? k.en : k.cs)}</a></div><div class="row-when meta">${esc(L(`teď ${count(k.slug, "probiha")} · plánováno ${count(k.slug, "planovana")}`, `${count(k.slug, "probiha")} now · ${count(k.slug, "planovana")} planned`))}</div></div></li>`).join("");
  const body = `${c.html}
<section class="card"><h1>${L("Výpadky vody, proudu a tepla podle krajů", "Water, power and heating outages by region")}</h1>
<p class="meta">${L("Havárie, poruchy a plánované odstávky ve všech 14 krajích. Podrobnosti podle obcí jsou na stránce kraje.", "Faults and planned shutdowns in all 14 regions. Town details are on each region page.")}</p>
${searchForm(lang)}<ul class="rows">${items}</ul></section>
<section class="card">${utilLinks(lang)}<p class="meta"><a href="${townsUrl(lang)}">${L("Všechny obce", "All towns")} →</a></p></section>`;
  return pageShell({
    lang,
    origin,
    path,
    altPath: krajeUrl(other),
    title: L("Výpadky a odstávky podle krajů – voda, proud, teplo | vypadlo.cz", "Outages and shutdowns by region – water, power, heating | vypadlo.cz"),
    desc: L("Přehled havárií, poruch a plánovaných odstávek vody, elektřiny a tepla ve všech krajích Česka.", "Faults and planned shutdowns of water, power and heating in all Czech regions."),
    body,
    nav: "obce",
    ld: [c.ld],
  });
}
