// Týdenní přehledy „Co se dělo“ (/prehled/2026-t48, /en/summary/2026-w48) a rozcestník /prehledy.
// Text se skládá ze šablon a dat v D1 (tabulka vypadky) – unikátní čísla pro vyhledávače, bez LLM.

import { pageShell, esc } from "./shell.js";
import { fmtLocal, nf, plural } from "./i18n.js";
import { articleUrl, articleTitle } from "./articles.js";
import { townUrl, UTIL_PAGES } from "./towns.js";
import { slugify } from "./seo.js";
import { krajOf, krajUrl, KRAJ_BY_SLUG } from "./kraje.js";
import { pragueLocal } from "./outages.js";
import { aiRewriteWithModel, textModel } from "./ai-text.js";
import { hashKey } from "./sources.js";

const COLS = "id, uid, provider, utility, kind, status, place, obec, cast_obce, mestska_cast, start, end_est, ended_at, first_seen, addresses_count, streets, lat, lon";
const mkL = (lang) => (cs, en) => (lang === "en" ? en : cs);

// ---------- ISO týdny ----------

/** ISO týden pro datum „YYYY-MM-DD“ -> {year, week}. */
export function isoWeek(day) {
  const d = new Date(`${day}T12:00:00Z`);
  const thu = new Date(d);
  thu.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3); // čtvrtek téhož týdne určuje rok
  const year = thu.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4, 12));
  const week1Mon = new Date(jan4);
  week1Mon.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7));
  const mon = new Date(thu);
  mon.setUTCDate(thu.getUTCDate() - 3);
  return { year, week: 1 + Math.round((mon - week1Mon) / (7 * 86400000)) };
}
/** Pondělí a neděle ISO týdne -> {from: "YYYY-MM-DD", to: "YYYY-MM-DD"}. */
export function weekRange(year, week) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const mon = new Date(jan4);
  mon.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (week - 1) * 7);
  const sun = new Date(mon);
  sun.setUTCDate(mon.getUTCDate() + 6);
  return { from: mon.toISOString().slice(0, 10), to: sun.toISOString().slice(0, 10) };
}
const shift = (year, week, by) => {
  const { from } = weekRange(year, week);
  const d = new Date(`${from}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by * 7);
  return isoWeek(d.toISOString().slice(0, 10));
};
export const digestSlug = (year, week, lang = "cs") => `${year}-${lang === "en" ? "w" : "t"}${String(week).padStart(2, "0")}`;
export const digestUrl = (year, week, lang = "cs") => (lang === "en" ? `/en/summary/${digestSlug(year, week, "en")}` : `/prehled/${digestSlug(year, week)}`);
export const digestsUrl = (lang = "cs") => (lang === "en" ? "/en/summaries" : "/prehledy");
/** „2026-t48“ / „2026-w48“ -> {year, week} nebo null. */
export function parseDigestSlug(s) {
  const m = /^(\d{4})-[tw](\d{1,2})$/.exec(s || "");
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  return week >= 1 && week <= 53 ? { year, week } : null;
}

// ---------- data ----------

/** Výpadky, které v daném týdnu začaly (nebo byly poprvé zaznamenány), bez zrušených. */
export async function weekRows(db, year, week) {
  const { from, to } = weekRange(year, week);
  const { results } = await db
    .prepare(`SELECT ${COLS} FROM vypadky WHERE status NOT IN ('zrusena', 'sloucena') AND coalesce(start, substr(first_seen, 1, 16)) BETWEEN ? AND ? ORDER BY coalesce(start, substr(first_seen, 1, 16)) LIMIT 5000`)
    .bind(`${from}T00:00`, `${to}T23:59`)
    .all();
  return results;
}

/** Délka výpadku v hodinách (začátek místní čas, konec ended_at UTC, jinak odhad konce) nebo null. */
function hours(r) {
  if (!r.start) return null;
  const end = r.ended_at ? pragueLocal(new Date(r.ended_at)) : r.status === "ukoncena" ? r.end_est : null;
  if (!end) return null;
  const h = (Date.parse(`${end}:00Z`) - Date.parse(`${r.start}:00Z`)) / 3600000;
  return h > 0 && h < 24 * 60 ? h : null;
}

/** Souhrn týdne pro text i tabulky (čistá funkce – testovatelná). */
export function summarize(rows) {
  const by = (key) => {
    const m = new Map();
    for (const r of rows) {
      const k = key(r);
      if (k) m.set(k, (m.get(k) || 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), "cs"));
  };
  const util = Object.fromEntries(Object.keys(UTIL_PAGES).map((u) => [u, rows.filter((r) => r.utility === u)]));
  const unplanned = rows.filter((r) => r.kind !== "planovana");
  const longest = rows
    .map((r) => ({ r, h: hours(r) }))
    .filter((x) => x.h != null && x.r.kind !== "planovana")
    .sort((a, b) => b.h - a.h)
    .slice(0, 8);
  const durations = unplanned.map(hours).filter((h) => h != null).sort((a, b) => a - b);
  return {
    total: rows.length,
    unplanned: unplanned.length,
    planned: rows.length - unplanned.length,
    util: Object.fromEntries(Object.entries(util).map(([u, list]) => [u, { total: list.length, unplanned: list.filter((r) => r.kind !== "planovana").length }])),
    towns: by((r) => r.obec),
    kraje: by((r) => krajOf(r)?.slug),
    longest,
    medianH: durations.length ? durations[Math.floor(durations.length / 2)] : null,
    addresses: rows.reduce((a, r) => a + (r.addresses_count || 0), 0),
  };
}

// ---------- stránky ----------

// nom: 1. pád pro seznam („· 3 dny“), jinak 2. pád po „do“ („do 3 dní“)
const fmtH = (lang, h, nom = false) => {
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 48) return `${nf(lang, Math.round(h * 10) / 10)} h`;
  const d = Math.round(h / 24);
  return lang === "en" ? `${d} days` : `${d} ${nom && d < 5 ? "dny" : "dní"}`;
};
const delta = (lang, now, prev) => {
  if (prev == null) return "";
  if (!prev) return now ? mkL(lang)(" (minulý týden žádný)", " (none the week before)") : "";
  const p = Math.round(((now - prev) / prev) * 100);
  return p === 0 ? mkL(lang)(" (stejně jako minulý týden)", " (same as the week before)") : mkL(lang)(` (${p > 0 ? "+" : ""}${p} % proti minulému týdnu)`, ` (${p > 0 ? "+" : ""}${p}% on the week before)`);
};

/** Úvodní odstavec ze šablony. */
export function digestLead(lang, s, prev, range) {
  const L = mkL(lang);
  const dr = `${fmtLocal(lang, range.from, { year: true })} – ${fmtLocal(lang, range.to, { year: true })}`;
  if (!s.total) return L(`V týdnu ${dr} jsme neevidovali žádný výpadek vody, elektřiny ani tepla.`, `We recorded no water, power or heating outage in the week of ${dr}.`);
  const parts = Object.entries(s.util)
    .filter(([, v]) => v.total)
    .map(([u, v]) => `${L(UTIL_PAGES[u].name[0].toLowerCase(), UTIL_PAGES[u].name[1].toLowerCase())} ${nf(lang, v.total)}`);
  const topTowns = s.towns.slice(0, 3).map(([t, n]) => `${t} (${nf(lang, n)})`);
  const topKraj = s.kraje[0];
  return [
    L(
      `V týdnu ${dr} jsme evidovali ${plural(lang, s.total, ["výpadek", "výpadky", "výpadků"], [])}${delta(lang, s.total, prev?.total)}: ${parts.join(", ")}.`,
      `In the week of ${dr} we recorded ${plural(lang, s.total, [], ["outage", "outages"])}${delta(lang, s.total, prev?.total)}: ${parts.join(", ")}.`,
    ),
    L(
      `Neplánovaných poruch a havárií bylo ${nf(lang, s.unplanned)}, ohlášených plánovaných odstávek ${nf(lang, s.planned)}.`,
      `There were ${nf(lang, s.unplanned)} unplanned faults and ${nf(lang, s.planned)} announced planned shutdowns.`,
    ),
    topTowns.length ? L(`Nejvíc jich bylo v obcích ${topTowns.join(", ")}`, `Most were in ${topTowns.join(", ")}`) + (topKraj ? L(`, z krajů nejvíc ${krajName(lang, topKraj[0], "loc")}.`, `; by region, most ${krajName(lang, topKraj[0], "loc")}.`) : ".") : "",
    s.medianH != null ? L(`Polovina neplánovaných výpadků s ohlášeným koncem skončila do ${fmtH(lang, s.medianH)}.`, `Half of the unplanned outages with a known end were over within ${fmtH(lang, s.medianH)}.`) : "",
  ]
    .filter(Boolean)
    .join(" ");
}
const krajName = (lang, slug, form = "name") => {
  const k = KRAJ_BY_SLUG.get(slug);
  if (!k) return slug;
  return form === "loc" ? (lang === "en" ? k.locEn : k.loc) : lang === "en" ? k.en : k.cs;
};

// titulek bez „(30. 11. 2026) – obnoveno“: datum a délka jsou v řádku pod ním
const rowLink = (lang, r) => `<a href="${esc(articleUrl(r, lang))}">${esc(articleTitle(r, lang).replace(/\s*\([^()]*\d{4}\)(?:\s*[–-].*)?$/, ""))}</a>`;

/** /prehled/2026-t48 */
export function digestPage({ origin, lang = "cs", year, week, rows, prevRows = [], now = new Date(), aiText = null, hasPrev = true }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const range = weekRange(year, week);
  const s = summarize(rows);
  const prev = prevRows ? summarize(prevRows) : null;
  const today = pragueLocal(now).slice(0, 10);
  const ongoing = today <= range.to;
  const dr = `${fmtLocal(lang, range.from, { year: true })} – ${fmtLocal(lang, range.to, { year: true })}`;
  const title = L(`Výpadky vody, proudu a tepla ${dr}: ${plural(lang, s.total, ["výpadek", "výpadky", "výpadků"], [])} | vypadlo.cz`, `Water, power and heating outages ${dr}: ${plural(lang, s.total, [], ["outage", "outages"])} | vypadlo.cz`);
  const lead = digestLead(lang, s, ongoing ? null : prev, range); // neuzavřený týden se se starým nesrovnává
  const path = digestUrl(year, week, lang);
  const p = shift(year, week, -1);
  const n = shift(year, week, 1);
  const utilRows = Object.entries(s.util)
    .filter(([, v]) => v.total)
    .map(([u, v]) => `<li class="row"><div class="row-main"><div class="row-title"><a href="${UTIL_PAGES[u][lang]}">${esc(L(`Výpadky ${UTIL_PAGES[u].gen[0]}`, `${UTIL_PAGES[u].name[1]} outages`))}</a></div><div class="row-when meta">${esc(L(`celkem ${nf(lang, v.total)} · neplánované ${nf(lang, v.unplanned)} · plánované ${nf(lang, v.total - v.unplanned)}`, `${nf(lang, v.total)} total · ${nf(lang, v.unplanned)} unplanned · ${nf(lang, v.total - v.unplanned)} planned`))}</div></div></li>`)
    .join("");
  const crumbs = `<nav class="crumbs" aria-label="${L("Drobečková navigace", "Breadcrumb")}"><a href="${lang === "en" ? "/en/" : "/"}">${L("Mapa", "Map")}</a> › <a href="${digestsUrl(lang)}">${L("Přehledy", "Summaries")}</a> › <span aria-current="page">${esc(dr)}</span></nav>`;
  const body = `${crumbs}
<section class="card"><h1>${esc(L(`Výpadky vody, proudu a tepla: ${dr}`, `Water, power and heating outages: ${dr}`)).replace(/(\d{1,2}\.) (?=\d)/g, "$1&nbsp;")}</h1>
${ongoing ? `<p class="meta">${L("Týden ještě probíhá – přehled se průběžně doplňuje.", "The week is still in progress – the summary is updated continuously.")}</p>` : ""}
${lang === "cs" && aiText ? `<p>${esc(aiText)}</p><p class="meta">${esc(lead.replace(/^.*?\.\s(?=\p{Lu})/u, ""))}</p><p class="meta">Úvodní odstavec připravila automaticky jazyková AI jen z čísel výše; každé číslo kontrolujeme proti datům.</p>` : `<p>${esc(lead)}</p>`}
<p class="links">${hasPrev ? `<a href="${digestUrl(p.year, p.week, lang)}">← ${L("předchozí týden", "previous week")}</a> · ` : ""}${ongoing ? "" : `<a href="${digestUrl(n.year, n.week, lang)}">${L("další týden", "next week")} →</a> · `}<a href="${digestsUrl(lang)}">${L("všechny přehledy", "all summaries")}</a></p></section>
${utilRows ? `<section class="card"><h2>${L("Podle služby", "By service")}</h2><ul class="rows">${utilRows}</ul></section>` : ""}
${s.kraje.length ? `<section class="card"><h2>${L("Podle krajů", "By region")}</h2><p class="links">${s.kraje.map(([k, c]) => `<a href="${krajUrl(k, lang)}">${esc(krajName(lang, k))}</a> <span class="muted">(${nf(lang, c)})</span>`).join(" · ")}</p></section>` : ""}
${s.towns.length ? `<section class="card"><h2>${L("Obce s nejvíce výpadky", "Towns with the most outages")}</h2><p class="links">${s.towns.slice(0, 30).map(([t, c]) => `<a href="${esc(townUrl(slugify(t), lang))}">${esc(t)}</a> <span class="muted">(${nf(lang, c)})</span>`).join(" · ")}</p></section>` : ""}
${s.longest.length ? `<section class="card"><h2>${L("Nejdelší neplánované výpadky", "Longest unplanned outages")}</h2><ul class="rows">${s.longest.map(({ r, h }) => `<li class="row"><div class="row-main"><div class="row-title">${rowLink(lang, r)}</div><div class="row-when meta">${esc(`${fmtLocal(lang, r.start)} · ${fmtH(lang, h, true)}`)}</div></div></li>`).join("")}</ul></section>` : ""}
<section class="card"><p class="meta">${L("Neoficiální přehled z veřejných dat provozovatelů (vodárny, distributoři elektřiny, teplárny). Výpadek se počítá do týdne, kdy začal. Závazné jsou vždy informace provozovatele.", "Unofficial summary from operators' public data (water companies, power distributors, heating plants). An outage counts in the week it started. The operator's information is always authoritative.")}</p></section>`;
  return pageShell({
    lang,
    origin,
    path,
    altPath: digestUrl(year, week, other),
    title,
    desc: lead.slice(0, 300),
    body,
    nav: "",
    modified: now.toISOString(),
    robots: s.total ? "index, follow" : "noindex, follow",
    ld: [{ "@type": "Article", headline: title.replace(/ \| vypadlo\.cz$/, ""), inLanguage: lang, datePublished: `${range.to}T23:59:00+01:00`, author: { "@type": "Organization", name: "vypadlo.cz" } }],
  });
}

/** Týdny od prvního záznamu do teď (nejnovější první). */
export async function digestWeeks(db, now = new Date()) {
  const row = await db.prepare("SELECT min(coalesce(start, substr(first_seen, 1, 16))) AS m, min(first_seen) AS tracked FROM vypadky WHERE status NOT IN ('zrusena', 'sloucena')").first();
  const cur = isoWeek(pragueLocal(now).slice(0, 10));
  // celý týden sledovaný = začal v den začátku sběru nebo později (starší týdny mají jen to, co zdroje
  // ještě ukazovaly – srovnání s nimi by bylo zavádějící, např. „+1500 %“)
  const tracked = row?.tracked ? pragueLocal(new Date(row.tracked)).slice(0, 10) : null;
  // přehledy nejvýš od týdne před začátkem sběru – starší týdny by měly jen jednotlivé dlouhodobé
  // výpadky (zdroje ukazují události od roku 2023) = prázdné stránky ve vyhledávačích
  let first = row?.m ? isoWeek(String(row.m).slice(0, 10)) : cur;
  if (tracked) {
    const floor = shift(isoWeek(tracked).year, isoWeek(tracked).week, -1);
    if (first.year < floor.year || (first.year === floor.year && first.week < floor.week)) first = floor;
  }
  const out = [];
  let w = cur;
  for (let i = 0; i < 260; i++) {
    out.push({ ...w, full: !!tracked && weekRange(w.year, w.week).from >= tracked });
    if (w.year === first.year && w.week === first.week) break;
    w = shift(w.year, w.week, -1);
  }
  return out;
}

/** /prehledy */
export function digestsPage({ origin, lang = "cs", weeks }) {
  const L = mkL(lang);
  const other = lang === "en" ? "cs" : "en";
  const items = weeks
    .map((w) => {
      const r = weekRange(w.year, w.week);
      return `<li class="row"><div class="row-main"><div class="row-title"><a href="${digestUrl(w.year, w.week, lang)}">${esc(`${fmtLocal(lang, r.from, { year: true })} – ${fmtLocal(lang, r.to, { year: true })}`)}</a></div><div class="row-when meta">${esc(L(`${w.week}. týden ${w.year}`, `week ${w.week}, ${w.year}`))}</div></div></li>`;
    })
    .join("");
  const body = `<nav class="crumbs" aria-label="${L("Drobečková navigace", "Breadcrumb")}"><a href="${lang === "en" ? "/en/" : "/"}">${L("Mapa", "Map")}</a> › <span aria-current="page">${L("Přehledy", "Summaries")}</span></nav>
<section class="card"><h1>${L("Týdenní přehledy výpadků vody, proudu a tepla", "Weekly summaries of water, power and heating outages")}</h1>
<p class="meta">${L("Co se dělo: počty výpadků podle služeb, krajů a obcí, nejdelší poruchy a srovnání s předchozím týdnem.", "What happened: outage counts by service, region and town, the longest faults and a comparison with the previous week.")}</p>
<ul class="rows">${items}</ul></section>`;
  return pageShell({
    lang,
    origin,
    path: digestsUrl(lang),
    altPath: digestsUrl(other),
    title: L("Týdenní přehledy výpadků vody, proudu a tepla | vypadlo.cz", "Weekly outage summaries – water, power, heating | vypadlo.cz"),
    desc: L("Týdenní přehledy výpadků vody, elektřiny a tepla v Česku: počty, kraje, obce, nejdelší poruchy.", "Weekly summaries of water, power and heating outages in Czechia: counts, regions, towns, longest faults."),
    body,
    nav: "",
  });
}

// ---------- úvod z Workers AI (ADR 0018) ----------

/** Podklady pro model: šablonový úvod + seznamy (všechna čísla, která smí použít). */
/** Místo pro podklady AI: obec (– část obce / městská část), ne výčet ulic („Dykova · Praha“). */
const placeLabel = (r) => (r.obec ? [r.obec, r.cast_obce || r.mestska_cast].filter(Boolean).join(" – ") : r.place || "?");

export function digestFacts(lang, year, week, rows, prevRows, ongoing) {
  const range = weekRange(year, week);
  const s = summarize(rows);
  const prev = prevRows ? summarize(prevRows) : null;
  const lines = [
    digestLead(lang, s, ongoing ? null : prev, range),
    ongoing ? "Týden ještě probíhá, čísla se průběžně doplňují." : "",
    s.kraje.length ? `Kraje: ${s.kraje.slice(0, 6).map(([k, n]) => `${krajName(lang, k)} ${n}`).join(", ")}.` : "",
    s.longest.length ? `Nejdelší neplánované výpadky: ${s.longest.slice(0, 4).map(({ r, h }) => `${placeLabel(r)} (${fmtH(lang, h, true)})`).join("; ")}.` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

// Ověřeno 1. 12. na Gemma 4 i Mistral Small 3.1: bez pravidel Gemma psala „byly evidovány 236 výpadků“,
// „1 výpadku tepla“, „nejvíce výpadků zaznamenali Moravskoslezský kraj, Praha…“. Se vzory vět (bez konkrétních
// názvů – jinak je model opisuje) 4/4 správně. Mistral v próze chyboval víc („Všechna 16 výpadků“).
export const DIGEST_INSTRUCTION = `Napiš úvodní odstavec k týdennímu přehledu výpadků vody, elektřiny a tepla v Česku: 3 až 4 celé věty (každá se slovesem), nejvýš 600 znaků. Začni celkovým počtem a rozdělením podle služeb, pak nejpostiženější kraje nebo obce, nakonec nejdelší neplánovaný výpadek. Nulové údaje vynech. Nepiš oslovení ani závěrečné fráze.
Čeština: číslovka a podstatné jméno ve shodě (1 výpadek, 2–4 výpadky, 5 a více výpadků). Vzory vět (hodnoty v <> nahraď údaji z podkladů):
„V týdnu <od> – <do> jsme evidovali <N> výpadků, z toho <n> výpadků vody, <n> výpadků elektřiny a <n> výpadků tepla.“
„Nejvíce výpadků bylo v <kraji v 6. pádě> (<počet>) a v <dalším kraji nebo obci v 6. pádě> (<počet>).“ Každé místo jmenuj jen jednou (Praha je kraj i obec).
„Nejdéle trval výpadek v obci <název> (<délka>).“ Místo s pomlčkou opiš beze změny.`;

/**
 * Pojistka na shodu číslovky (model občas píše „byly evidovány 236 výpadků“, „5 výpadky“): od 5 výše
 * sloveso v jednotném čísle středního rodu a „výpadků“. Chybný text se zahodí (zůstane šablona).
 */
export function czechCountsOk(text) {
  const t = String(text || "");
  for (const m of t.matchAll(/\b(byly|jsou|byli)\s+\p{L}+\s+(\d+)\s+výpadk/gu)) if (+m[2] >= 5) return false;
  for (const m of t.matchAll(/(?<![\d.,])(\d+)\s+výpadky\b/g)) if (+m[1] >= 5 || +m[1] === 0) return false;
  return true;
}

/** Předchozí týden pro srovnání, jen když byl celý sledovaný (`full` z digestWeeks). */
export const comparableWeek = (weeks, i) => (weeks[i + 1]?.full ? weeks[i + 1] : null);

/** Vygeneruje a uloží úvody pro aktuální a minulý týden (samostatný cron, nejvýš 2 volání modelu). */
export async function refreshDigestAi(env, now = new Date()) {
  if (!env.DB || !env.AI) return { skipped: "bez DB nebo AI" };
  const weeks = await digestWeeks(env.DB, now);
  const out = [];
  for (const [i, w] of weeks.slice(0, 3).entries()) {
    const key = `digestAi:${w.year}-${w.week}`;
    // jen uzavřené týdny – u probíhajícího se čísla mění každou chvíli a text by hned zastaral
    if (pragueLocal(now).slice(0, 10) <= weekRange(w.year, w.week).to) continue;
    const prevW = comparableWeek(weeks, i);
    const rows = await weekRows(env.DB, w.year, w.week);
    if (!rows.length) continue;
    const prevRows = prevW ? await weekRows(env.DB, prevW.year, prevW.week) : null;
    const ongoing = false;
    const facts = digestFacts("cs", w.year, w.week, rows, prevRows, ongoing);
    const fh = hashKey(facts);
    const old = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind(key).first().catch(() => null);
    const prevState = old ? JSON.parse(old.v) : null;
    // beze změny dat a od stejného modelu nic nevoláme (po zapnutí placeného modelu se texty přepíší)
    if (prevState?.factsHash === fh && prevState?.model === textModel(env)) {
      out.push({ week: w.week, skipped: "beze změny" });
      continue;
    }
    const res = await aiRewriteWithModel(env, facts, DIGEST_INSTRUCTION, { maxChars: 700 });
    const text = res?.text && czechCountsOk(res.text) ? res.text : null;
    if (!text) {
      out.push({ week: w.week, rejected: true });
      continue;
    }
    await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v")
      .bind(key, JSON.stringify({ text, factsHash: fh, model: res.model, at: now.toISOString() }))
      .run();
    out.push({ week: w.week, ok: true });
  }
  return { digestAi: out };
}

/** Uložený úvod z AI pro týden, jen když odpovídá aktuálním datům (jinak null → šablona). */
export async function loadDigestAi(db, year, week, facts) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = ?").bind(`digestAi:${year}-${week}`).first().catch(() => null);
  if (!row) return null;
  try {
    const st = JSON.parse(row.v);
    return st.factsHash === hashKey(facts) ? st : null;
  } catch {
    return null;
  }
}
