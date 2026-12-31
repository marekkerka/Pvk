import { refreshDesky, loadDeskyOutages } from "./desky.js";
import { probeDue, runProbe } from "./probes.js";
import { refreshGasStorage, loadGasStorage, heatingSeason, refreshGasHistory, loadGasHistory } from "./gas-storage.js";
import { gasHistoryPage } from "./gas-page.js";
import { tariffPage, tariffStatus } from "./tariff-page.js";
import { handleRelay, loadRelay } from "./relay.js";
import { handleKontrola } from "./kontrola.js";
import { handleDeskyStav } from "./desky-stav.js";
import { refreshChmuAlerts, loadChmuAlerts, alertsForKraj } from "./chmu-alerts.js";
import { refreshOtePrices, loadOtePrices, pickDay } from "./ote-prices.js";
import { refreshEntsoe, refreshEntsoeUnits, loadEntsoe, loadEntsoeUnits, latest } from "./entsoe.js";
import { electricityPage } from "./electricity-page.js";
import { pruneDebugData } from "./privacy.js";
import { cached, drainBackground, breaker } from "./cache.js";
import { buildData, getData, serverTiming, setArchiveLoader } from "./data.js";
import { slimStringify, compactForClient, fetchJson, subrequests, resetSubrequests } from "./http.js";
import { hashKey, refreshWatchTowns } from "./sources.js";
import { CEVAK_OBCE } from "./cevak-obce.js";
const CEVAK_OBEC_NAMES = new Set(CEVAK_OBCE.map((e) => e[1]));
import { refreshCezExtra, obecForPoint, parseCez, CEZ_API } from "./cez.js";
import { applyAiExtract, refreshAiExtract } from "./ai-extract.js";
import { recordHistory, loadSnapshot, loadStats } from "./history.js";
import { statsPage } from "./stats-page.js";
import { veoliaKey } from "./wfs.js";
import { suggestAll, resolveSuggestion, resolvePlace, isPlaceKey, addressAt } from "./ruian.js";
import { runNotifications, who, allOutages } from "./notify.js";
import { handleSubscribe, handleConfirm, handleUnsubscribe, handleReconfirm, handleTestPush, pushEnabled } from "./subscribe.js";
import { runReconfirm } from "./reconfirm.js";
import { runWatchdog, sourceProblems } from "./watchdog.js";
import { runSelfTest, selfTestProblems } from "./selftest.js";
import { storeFor } from "./store.js";
import { enhanceIndex, robotsTxt, sitemapXml, slugify } from "./seo.js";
import { loadIndex, eventLinks, eventUrl, hubUrl, castUrl } from "./places.js";
import { DISTRICT_SERVICES, pragueServiceRows, serviceDistricts, serviceOfPath, serviceUrl, districtServicePage, districtLinks, districtsOf, quarterSlugs } from "./prague-services.js";
import { placePage, prahaPage, eventPage, guidePage } from "./pages.js";
import { collectOutages, recordOutages, pragueLocal, withoutBlips } from "./outages.js";
import { articleUrl, articlePage } from "./articles.js";
import { GUIDES, utilityGuidePage } from "./guides.js";
import { sourcesPage } from "./sources-page.js";
import { privacyPage } from "./privacy-page.js";
import { feedRows, atomFeed } from "./feed.js";
import { loadTowns, townRows, utilityRows, townPage, utilityPage, townsPage, townUrl, townsUrl, townWidget, UTIL_PAGES, regionRows, regionPage, regionsPage } from "./towns.js";
import { KRAJE, KRAJ_BY_SLUG, krajOf, krajUrl, krajeUrl } from "./kraje.js";
import { EDITORIAL, editorialPage, editorialsPage, editorialUrl, findEditorial } from "./editorial.js";
import { findRada, radaPage, radyEnPage, radyHome, publishedRady, radaUrl } from "./rady.js";
import { digestPage, digestsPage, digestWeeks, weekRows, weekRange, parseDigestSlug, digestSlug, digestUrl, digestsUrl, digestFacts, loadDigestAi, refreshDigestAi, comparableWeek } from "./digest.js";
import { sourceKey, sourceState, WFS_KEYS } from "./source-state.js";
import { loadSourceState, saveSourceState } from "./source-store.js";
import { llmsTxt, openApi, handleStatus, handleMcp, setCoverage, apiCatalog, mcpServerCard, AGENT_LINK_HEADER } from "./agents.js";
import { emailEnabled, emailPublic } from "./email.js";

const SEARCH_TTL = 60 * 60 * 1000;
/** Cron pro texty z Workers AI (wrangler.jsonc triggers). */
const AI_CRON = "3-59/10 * * * *";
const STATS_TTL = 5 * 60 * 1000;

function json(body, { status = 200, maxAge = 30, headers = {}, slim = false } = {}) {
  return new Response(slim ? slimStringify(body) : JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${maxAge}`,
      "Access-Control-Allow-Origin": "*",
      ...headers,
    },
  });
}

/**
 * Data pro vlastní web (ADR 0023): /api/data není veřejné API – odpoví jen stránkám z téhož webu
 * (prohlížeč posílá Sec-Fetch-Site, starší Origin/Referer). Cizí weby a skripty dostanou 404.
 * Odhodlaného scrapera to nezastaví (data jsou i v HTML), jen přestáváme data rozdávat.
 */
export function isOwnSiteRequest(request) {
  const own = new URL(request.url).origin;
  const site = request.headers.get("Sec-Fetch-Site");
  if (site) return site === "same-origin";
  const from = request.headers.get("Origin") || request.headers.get("Referer");
  try {
    return Boolean(from) && new URL(from).origin === own;
  } catch {
    return false;
  }
}

function notFound(env, url) {
  return env.ASSETS.fetch(new Request(new URL("/404.html", url))).then(
    (page) => new Response(page.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } }),
  );
}

/** Odkazy na články k výpadkům podle uid (cache 60 s). */
async function articleLinks(db) {
  if (!db) return new Map();
  const r = await cached("articleLinks", 60 * 1000, 10 * 60 * 1000, async () => {
    const { results } = await db.prepare("SELECT id, uid, place, obec FROM vypadky WHERE status IN ('probiha', 'planovana')").all();
    return results;
  });
  return new Map(r.value.map((x) => [x.uid, x]));
}

/** Data s odkazy na trvalé stránky havárií (h.udalost) a články k výpadkům (ev.clanek, ev.clanekEn). */
async function dataWithLinks(env, data, lang = "cs") {
  const links = await eventLinks(env.DB, lang).catch(() => new Map());
  const arts = await articleLinks(env.DB).catch(() => new Map());
  const events = (data.events || []).map((ev) => {
    const a = arts.get(`veolia:${veoliaKey(ev)}`);
    return a ? { ...ev, clanek: articleUrl(a, "cs"), clanekEn: articleUrl(a, "en") } : ev;
  });
  const extra = data.extra
    ? {
        ...data.extra,
        outages: (data.extra.outages || []).map((o) => {
          const a = arts.get(o.uid);
          return a ? { ...o, clanek: articleUrl(a, "cs"), clanekEn: articleUrl(a, "en") } : o;
        }),
      }
    : data.extra;
  return { data: { ...data, events, extra, havarie: data.havarie.map((h) => (links.has(h.id) ? { ...h, udalost: links.get(h.id) } : h)) }, links };
}

async function townsCached(db) {
  const r = await cached("towns", 5 * 60 * 1000, 60 * 60 * 1000, () => loadTowns(db));
  return r.value;
}

async function sbiraniOd(db) {
  const r = await cached("sbiraniOd", 3600 * 1000, 3600 * 1000, async () => (await db.prepare("SELECT v FROM meta WHERE k = 'sbirani_od'").first())?.v || null);
  return r.value;
}

/**
 * Máme pro adresu data? Praha (PVK) ano; jinde jen tam, kde se do ~10 km objevila událost
 * sledovaných vodáren (aktuálně nebo v historii). Adresní vrstva Veolie sahá i do oblastí bez dat (Brno).
 */
export async function coverage(env, a) {
  if (a.lat > 49.94 && a.lat < 50.18 && a.lon > 14.22 && a.lon < 14.71) return true;
  const dLat = 0.09;
  const dLon = 0.14;
  const near = (lat, lon) => Math.abs(lat - a.lat) < dLat && Math.abs(lon - a.lon) < dLon;
  try {
    const data = await getData();
    // výpadek kteréhokoli zdroje v okolí (jeden seznam, ADR 0049) – pro adresu pak něco sledujeme
    if (allOutages(data).some((o) => typeof o.lat === "number" && near(o.lat, o.lon))) return true;
  } catch {
    /* zkusíme historii */
  }
  if (!env.DB) return false;
  const row = await env.DB.prepare("SELECT 1 AS x FROM vypadky WHERE utility = 'voda' AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? LIMIT 1")
    .bind(a.lat - dLat, a.lat + dLat, a.lon - dLon, a.lon + dLon)
    .first();
  if (row) return true;
  const row2 = await env.DB.prepare("SELECT 1 AS x FROM vypadky WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? LIMIT 1")
    .bind(a.lat - dLat, a.lat + dLat, a.lon - dLon, a.lon + dLon)
    .first();
  return Boolean(row2);
}

setCoverage(coverage, coverageBy);

/**
 * Pokrytí adresy po službách – co tu hlídáme a odkud: {voda, elektrina, teplo, plyn} = {kdo, castecne?} | null.
 * Voda a teplo podle výpadků v okolí (teď i v historii), elektřina podle distributora (PRE v Praze,
 * ČEZ podle okresu z RÚIAN, jinde EG.D – jen oznámení z úředních desek některých obcí, ADR 0026).
 */
export async function coverageBy(env, a) {
  const prague = a.lat > 49.94 && a.lat < 50.18 && a.lon > 14.22 && a.lon < 14.71;
  const label = (p) => {
    const w = p ? who(p) : null;
    return w && w !== "Vodárna" ? w : null;
  };
  const nearOf = (dLat, dLon) => (lat, lon) => typeof lat === "number" && Math.abs(lat - a.lat) < dLat && Math.abs(lon - a.lon) < dLon;
  const nearW = nearOf(0.09, 0.14); // ~10 km – vodárna pokrývá okolí
  const nearT = nearOf(0.05, 0.075); // ~5 km – teplárna jen ve městě
  // zdroj: klíč zdroje (kód mapy Veolie nebo klíč v data.extra.meta) – web podle něj pozná, že zdroj teď nejde (ADR 0046)
  const out = { voda: prague ? { kdo: "PVK", zdroj: "PVK" } : null, elektrina: prague ? { kdo: "PREdistribuce", zdroj: "pre" } : null, teplo: null, plyn: prague ? { kdo: "PPD", zdroj: "ppd" } : null };
  try {
    const data = await getData();
    // jeden seznam výpadků (mapa Veolie první – přesné adresy), zdroj = klíč zdroje (ADR 0049)
    const all = allOutages(data);
    if (!out.voda) {
      const o = all.find((x) => x.utility === "voda" && nearW(x.lat, x.lon));
      if (o) out.voda = { kdo: label(WFS_KEYS.has(o.src) ? o.src : o.provider), zdroj: sourceKey(o.src || o.provider) || undefined };
    }
    const t = all.find((x) => x.utility === "teplo" && nearT(x.lat, x.lon));
    if (t) out.teplo = { kdo: label(t.provider), zdroj: t.src || undefined };
  } catch {
    /* jen historie */
  }
  if (env.DB && (!out.voda || !out.teplo)) {
    const q = (util, d1, d2) =>
      env.DB.prepare("SELECT provider FROM vypadky WHERE utility = ? AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? LIMIT 1").bind(util, a.lat - d1, a.lat + d1, a.lon - d2, a.lon + d2).first().catch(() => null);
    if (!out.voda) {
      const r = await q("voda", 0.09, 0.14);
      // historie: provider -> klíč zdroje („veolia-vodasok“ -> VODASOK, „vakhod“ -> hod), podle něj web pozná, že zdroj
      // teď nejde (ADR 0049: dřív se vracel poskytovatel a u ~20 zdrojů se stav nenašel)
      const z = r?.provider ? sourceKey(r.provider) : undefined;
      if (r) out.voda = { kdo: label(r.provider) || label(z), zdroj: z };
    }
    if (!out.teplo) {
      const r = await q("teplo", 0.05, 0.075);
      if (r) out.teplo = { kdo: label(r.provider), zdroj: sourceKey(r.provider) || undefined };
    }
  }
  if (!out.elektrina || !out.voda) {
    const obec = await cached(`obec:${a.lat.toFixed(3)},${a.lon.toFixed(3)}`, 7 * 864e5, 7 * 864e5, async () => (await obecForPoint(a.lat, a.lon)) || false).catch(() => null);
    if (obec?.value && !out.elektrina) out.elektrina = obec.value.cez ? { kdo: "ČEZ Distribuce" } : { kdo: "EG.D", castecne: true };
    // obce ČEVAK: oznámení čteme ze stránek obcí (ADR 0052), i když v okolí zatím žádný výpadek nebyl
    // (jen jižní Čechy a Pošumaví – Nových Vsí je v Česku desítky)
    if (obec?.value && !out.voda && CEVAK_OBEC_NAMES.has(obec.value.nazev) && a.lat < 49.65 && a.lon > 13.0 && a.lon < 15.6) out.voda = { kdo: "ČEVAK", zdroj: "cevakweb" };
  }
  return out;
}

const HAV_COLS = "id, hkey, adresa, ulice, cast_obce, mestska_cast, upresneni, omezeni, nzv, max_cisteren, lat, lon, first_seen, last_seen, vypadek_id";

// style.css vložený přímo do HTML úvodní stránky (o jeden blokující požadavek méně – PageSpeed)
let CSS_CACHE = null;
async function inlineCss(env, url) {
  if (CSS_CACHE && Date.now() - CSS_CACHE.at < 10 * 60 * 1000) return CSS_CACHE.css;
  try {
    const r = await env.ASSETS.fetch(new Request(new URL("/style.css", url)));
    const css = r.ok ? await r.text() : null;
    // jen rozumně malý soubor a bez ukončení <style>
    CSS_CACHE = { at: Date.now(), css: css && css.length < 40000 && !/<\/style/i.test(css) ? css : null };
  } catch {
    CSS_CACHE = { at: Date.now(), css: null };
  }
  return CSS_CACHE.css;
}

/** IndexNow (Seznam, Bing a další): oznámí nové a změněné stránky. */
export async function pingIndexNow(env, urls) {
  if (!env.INDEXNOW_KEY || !env.CANONICAL_ORIGIN || !urls.length) return;
  const host = new URL(env.CANONICAL_ORIGIN).host;
  await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: env.INDEXNOW_KEY, keyLocation: `${env.CANONICAL_ORIGIN}/${env.INDEXNOW_KEY}.txt`, urlList: [...new Set(urls)].slice(0, 10000) }),
  });
}

/** URL k oznámení pro nové havárie: stránka havárie (s omezením dodávky), městská část a čtvrť. */
export function urlsForNew(env, rows) {
  const o = env.CANONICAL_ORIGIN;
  const out = [`${o}/`, `${o}/praha/`];
  for (const r of rows) {
    const mc = slugify(r.mestska_cast || "");
    if (r.omezeni) out.push(o + eventUrl(r));
    if (mc) out.push(o + hubUrl(mc));
    if (mc && r.cast_obce) out.push(o + castUrl(mc, slugify(r.cast_obce)));
  }
  return out;
}

/** Adresa webu pro odkazy: CANONICAL_ORIGIN (vypadlo.cz), lokálně adresa požadavku. */
function siteOrigin(env, url) {
  const local = /^(localhost|127\.|\[::1\])/.test(url.hostname);
  return env.CANONICAL_ORIGIN && !local ? env.CANONICAL_ORIGIN : url.origin;
}

/** API ČEZ pro výpadky v obci adresy (/api/cez): po chybě 5 minut nečekat. */
const cezBreaker = breaker();

/** Nenalezená adresa (nebo RÚIAN neodpověděl): v paměti jen 5 minut. */
const addrTtl = (v) => (v ? SEARCH_TTL : 5 * 60 * 1000);

/** Výběr adresy z našeptávače (/api/address, hodinový test rychlosti) – jen RÚIAN (ADR 0047). */
export async function lookupAddress(key, text) {
  return (await resolveSuggestion(key, text)) || false;
}
/** „Moje poloha“ (/api/reverse, hodinový test rychlosti) – jen RÚIAN. */
export async function lookupPosition(lat, lon) {
  return (await addressAt(lat, lon)) || false;
}

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const origin = siteOrigin(env, url);

  // data pro vlastní web (obnova mapy a seznamů každou minutu) – ne veřejné API (ADR 0023)
  if (path === "/api/data") {
    if (url.searchParams.get("compact") !== "1" || !isOwnSiteRequest(request)) return json({ error: "Not found" }, { status: 404, maxAge: 300 });
    const raw = await getData();
    // hotový JSON pro daný stav dat (mění se po 2 min) – sestavení stojí přes 10 ms CPU a free plán
    // ho 1. 12. při častém obnovování ukončil (503 exceededResources)
    const body = await clientJson(env, raw);
    return new Response(body, { headers: { "Content-Type": "application/json; charset=utf-8", "Server-Timing": serverTiming(raw), "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
  }

  if (path === "/api/search") {
    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    if (q.length < 3) return json({ results: [] });
    const t0 = Date.now();
    // celá ČR přes RÚIAN (výsledky bez souřadnic, doplní /api/address); adresy nezávisí na dodavatelích dat (ADR 0047)
    try {
      // ?obce=1 (web): i obce a části obcí; bez parametru jen adresy jako dřív (API, agenti)
      const places = url.searchParams.get("obce") === "1";
      const r = await cached(`search:${places ? "o:" : ""}${q.toLowerCase()}`, SEARCH_TTL, SEARCH_TTL, () => suggestAll(q, 10, undefined, { places }));
      return json({ results: r.value }, { maxAge: 3600, headers: { "Server-Timing": `search;dur=${Date.now() - t0}` } });
    } catch {
      return json({ results: [], nedostupne: true }, { status: 503, maxAge: 0 });
    }
  }

  // výpadky ČEZ v obci adresy (dohledání hned po výběru adresy; obec max. 1× za 15 min, ADR 0012)
  if (path === "/api/cez") {
    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    if (!(lat > 48.5 && lat < 51.1 && lon > 12 && lon < 18.9)) return json({ outages: [] }, { maxAge: 3600 });
    let obec = null;
    try {
      obec = (await cached(`obec:${lat.toFixed(3)},${lon.toFixed(3)}`, 7 * 24 * 3600 * 1000, 7 * 24 * 3600 * 1000, async () => (await obecForPoint(lat, lon)) || false)).value || null;
      if (!obec?.cez) return json({ outages: [], obec }, { maxAge: 3600 });
      // ČEZ: krátký limit a jistič (ADR 0046) – při jeho výpadku stránka napíše „zdroj teď neodpovídá“, ne „nic nehlášeno“
      const r = await cached(`cezTown:${obec.kod}`, 5 * 60 * 1000, 15 * 60 * 1000, () => cezBreaker.run(async () => parseCez(await fetchJson(CEZ_API + obec.kod, { timeoutMs: 4000 }), obec.kod)));
      return json({ outages: r.value.map(({ geoQuery, geoNear, qt, ...o }) => o), obec, ...(r.stale ? { nedostupne: true } : {}) }, { maxAge: r.stale ? 60 : 600, slim: true });
    } catch {
      return json({ outages: [], obec, nedostupne: Boolean(obec?.cez) }, { maxAge: 60 });
    }
  }

  if (path === "/api/address") {
    const key = url.searchParams.get("key") || "";
    const text = (url.searchParams.get("text") || "").slice(0, 200);
    if (isPlaceKey(key)) {
      // obec nebo část obce: jen střed pro mapu (hlídat jde jen adresu)
      const p = await cached(`place:${key}`, SEARCH_TTL, SEARCH_TTL, async () => (await resolvePlace(key, text)) || false, { ttlOf: addrTtl }).catch(() => null);
      if (!p) return json({ error: "Adresní služba ČÚZK teď neodpovídá" }, { status: 503, maxAge: 0 });
      if (!p.value) return json({ error: "Místo nenalezeno" }, { status: 404, maxAge: 0 });
      const v = p.value;
      // obec (u části obce podle středu z RÚIAN), kdo ji pokrývá a stránka obce, pokud o ní něco evidujeme
      const obecR = v.typ === "obec" ? null : await cached(`obec:${v.lat.toFixed(3)},${v.lon.toFixed(3)}`, 7 * 864e5, 7 * 864e5, async () => (await obecForPoint(v.lat, v.lon)) || false).catch(() => null);
      const obec = v.typ === "obec" ? v.nazev : obecR?.value?.nazev || null;
      const [sluzby, towns] = await Promise.all([coverageBy(env, v).catch(() => null), env.DB ? townsCached(env.DB).catch(() => []) : []]);
      const town = obec ? towns.find((t) => t.slug === slugify(obec)) : null;
      return json({ ...v, obec, sluzby, stranka: town ? townUrl(town.slug) : null }, { maxAge: 600 });
    }
    const r = await cached(`addr:${key}`, SEARCH_TTL, SEARCH_TTL, () => lookupAddress(key, text), { ttlOf: addrTtl }).catch(() => null);
    if (!r) return json({ error: "Adresní služba ČÚZK teď neodpovídá" }, { status: 503, maxAge: 0 });
    if (!r.value) return json({ error: "Adresa nenalezena" }, { status: 404, maxAge: 0 });
    const [pokryti, sluzby] = await Promise.all([coverage(env, r.value), coverageBy(env, r.value).catch(() => null)]);
    return json({ ...r.value, pokryti, sluzby }, { maxAge: 3600 });
  }

  if (path === "/api/reverse") {
    // chybějící (nebo prázdný) parametr nesmí dát 0 (Number(null) === 0) a hledat adresu na nule
    const latS = url.searchParams.get("lat");
    const lonS = url.searchParams.get("lon");
    const lat = latS ? Number(latS) : NaN;
    const lon = lonS ? Number(lonS) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return json({ error: "Chybí lat a lon" }, { status: 400, maxAge: 0 });
    const key = `rev:${lat.toFixed(4)},${lon.toFixed(4)}`;
    const r = await cached(key, SEARCH_TTL, SEARCH_TTL, () => lookupPosition(lat, lon), { ttlOf: addrTtl });
    return json({ adresa: r.value || null }, { maxAge: r.value ? 3600 : 300 });
  }

  if (path === "/api/status") return handleStatus(url, env);
  if (path === "/api/subscribe") return handleSubscribe(request, env, url, origin);
  if (path === "/api/confirm") return handleConfirm(request, env, url);
  if (path === "/api/test-push") return handleTestPush(request, env, url);
  if (path === "/api/unsubscribe") return handleUnsubscribe(request, env, url);
  if (path === "/api/reconfirm") return handleReconfirm(request, env, url);

  if (path === "/api/health") {
    const data = await getData();
    const store = storeFor(env);
    const counts = store ? await store.count() : { total: 0, confirmed: 0 };
    const lastCron = env.DB ? await env.DB.prepare("SELECT v FROM meta WHERE k = 'lastCron'").first() : null;
    const rychlostRow = env.DB ? await env.DB.prepare("SELECT v FROM meta WHERE k = 'rychlost'").first().catch(() => null) : null;
    const rychlost = rychlostRow ? JSON.parse(rychlostRow.v) : null;
    // ok = web plní základní funkce (ADR 0049): data z cronu nejsou starší než 15 min a výběr adresy v hodinovém
    // testu funguje. Žádný jednotlivý zdroj – ani mapa Veolie nebo pvk.cz – web „neshodí“: nejde-li, je to „degraded“
    // se seznamem problémů, stejně pro všechny zdroje. Dřív stačila nefunkční stránka plánovaných výluk PVK na „down“.
    const dataAgeS = Math.round((Date.now() - Date.parse(data.generatedAt)) / 1000);
    const web = selfTestProblems(rychlost);
    const lookupBroken = Boolean(rychlost?.at) && Date.now() - Date.parse(rychlost.at) < 3 * 3600 * 1000 && ["adresa", "poloha"].every((k) => rychlost[k] && !rychlost[k].ok);
    const ok = dataAgeS < 15 * 60 && !lookupBroken;
    const problemy = [...(dataAgeS >= 15 * 60 ? [{ zdroj: "cron", proc: `data jsou ${Math.round(dataAgeS / 60)} min stará` }] : []), ...sourceProblems(data).map((p) => ({ zdroj: p.key, proc: p.why })), ...web];
    return json(
      {
        ok,
        stav: !ok ? "down" : problemy.length ? "degraded" : "ok",
        dataAgeS,
        problemy,
        // hodinový test výběru adresy a „Moje poloha“ (src/selftest.js)
        rychlost,
        sources: data.sources,
        // další zdroje (teplo, elektřina, vodárny s vlastním zdrojem): ok, stáří a počet výpadků
        extra: Object.fromEntries(
          Object.entries(data.extra?.meta || {}).map(([k, m]) => [k, { ok: m.ok, count: m.count ?? null, ageS: m.fetchedAt ? Math.round((Date.now() - Date.parse(m.fetchedAt)) / 1000) : null, lastNonEmptyDays: m.lastNonEmpty ? Math.floor((Date.now() - Date.parse(m.lastNonEmpty)) / 86400000) : null, error: m.error || undefined }]),
        ),
        timing: data.timing,
        counts: {
          events: data.events.length,
          havarie: data.havarie.length,
          cisterny: data.havarie.reduce((n, h) => n + h.cisterny.length, 0) + (data.extra?.tankers?.length || 0),
          dalsiVypadky: data.extra?.outages?.length || 0,
        },
        notifications: {
          push: pushEnabled(env),
          email: emailEnabled(env),
          subscribers: counts.confirmed,
          pending: counts.total - counts.confirmed,
          lastCron: lastCron ? JSON.parse(lastCron.v) : null,
        },
      },
      { maxAge: 0, headers: { "Server-Timing": serverTiming(data) } },
    );
  }

  if (path === "/api/vystrahy") {
    // výstrahy ČHMÚ pro kraj adresy (karta adresy) – kraj podle obce, případně polohy
    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    const obec = String(url.searchParams.get("obec") || "").slice(0, 80);
    const kraj = krajOf({ obec, lat: Number.isFinite(lat) ? lat : null, lon: Number.isFinite(lon) ? lon : null });
    const all = env.DB ? (await cached("chmuAlerts", 60 * 1000, 10 * 60 * 1000, () => loadChmuAlerts(env.DB)).catch(() => null))?.value : null;
    return json({ kraj: kraj?.cs || null, vystrahy: alertsForKraj(all?.alerts, kraj?.cs), zdroj: "ČHMÚ" }, { maxAge: 120 });
  }

  if ((path === "/elektrina" || path === "/en/electricity") && env.DB) {
    const data = (await cached("entsoe", STATS_TTL, STATS_TTL, () => loadEntsoe(env.DB)).catch(() => null))?.value;
    const units = (await cached("entsoeUnits", STATS_TTL, STATS_TTL, () => loadEntsoeUnits(env.DB)).catch(() => null))?.value;
    return electricityPage({ origin, lang: path.startsWith("/en/") ? "en" : "cs", data, units });
  }

  if (path.startsWith("/api/relay/")) return handleRelay(request, env, path.slice("/api/relay/".length));
  if (path === "/api/kontrola") return handleKontrola(request, env);
  if (path === "/desky-stav") return handleDeskyStav(request, env); // neveřejné, ADR 0043

  if (path === "/api/tarif") {
    // stav nízkého tarifu pro uložený kód (karta adresy, /nizky-tarif) – bez D1, počítá se z dat v kódu
    return json(tariffStatus(String(url.searchParams.get("kod") || "").slice(0, 20), url.searchParams.get("lang") === "en" ? "en" : "cs"), { maxAge: 30 });
  }

  if (path === "/nizky-tarif" || path === "/en/low-tariff") {
    return tariffPage({ origin, lang: path.startsWith("/en/") ? "en" : "cs", q: String(url.searchParams.get("kod") || "").slice(0, 20) });
  }

  if ((path === "/statistiky/zasobniky-plynu" || path === "/en/statistics/gas-storage") && env.DB) {
    const history = (await cached("gasHistory", STATS_TTL, STATS_TTL, () => loadGasHistory(env.DB)).catch(() => null))?.value;
    return gasHistoryPage({ origin, lang: path.startsWith("/en/") ? "en" : "cs", history });
  }

  if (path === "/api/stats" || path === "/statistiky" || path === "/en/statistics") {
    if (!env.DB) return json({ error: "Statistiky nejsou na tomto serveru zapnuté." }, { status: 501, maxAge: 0 });
    const dni = [7, 30, 90, 365, 3650].includes(Number(url.searchParams.get("dni"))) ? Number(url.searchParams.get("dni")) : 90;
    const r = await cached(`stats:${dni}`, STATS_TTL, STATS_TTL, () => loadStats(env.DB, dni));
    if (path === "/api/stats") return json(r.value, { maxAge: 300 });
    const gas = await cached("gasStorage", STATS_TTL, STATS_TTL, () => loadGasStorage(env.DB)).catch(() => null);
    const ote = await cached("otePrices", STATS_TTL, STATS_TTL, () => loadOtePrices(env.DB)).catch(() => null);
    const el = await cached("entsoe", STATS_TTL, STATS_TTL, () => loadEntsoe(env.DB)).catch(() => null);
    return statsPage({ origin, stats: r.value, gas: heatingSeason() ? gas?.value : null, ote: pickDay(ote?.value), el: latest(el?.value), lang: path.startsWith("/en/") ? "en" : "cs" });
  }

  if (path === "/api/config") {
    return json({ push: pushEnabled(env), vapidPublicKey: env.VAPID_PUBLIC_KEY || null, email: emailPublic(env), turnstileSiteKey: env.TURNSTILE_SECRET ? env.TURNSTILE_SITE_KEY || null : null, ntfy: Boolean(env.DB) }, { maxAge: 300 });
  }

  if (path.startsWith("/api/")) return json({ error: "Nenalezeno" }, { status: 404, maxAge: 0 });

  if (path === "/mcp") return handleMcp(request, env);
  if (path === "/llms.txt") return llmsTxt(origin);
  if (path === "/.well-known/api-catalog") return apiCatalog(origin);
  if (path === "/.well-known/mcp/server-card.json" || path === "/.well-known/mcp.json") return mcpServerCard(origin);
  if (path === "/openapi.json" || path === "/.well-known/openapi.json") return openApi(origin);
  if (path === "/robots.txt") return robotsTxt(origin);
  // ověřovací soubory vyhledávačů (kód v proměnné Workeru)
  if (env.SEZNAM_WMT && path === `/seznam-wmt-${env.SEZNAM_WMT}.txt`) return new Response(env.SEZNAM_WMT, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (env.GOOGLE_SITE_FILE && path === `/${env.GOOGLE_SITE_FILE}.html`) return new Response(`google-site-verification: ${env.GOOGLE_SITE_FILE}.html`, { headers: { "Content-Type": "text/html; charset=utf-8" } });

  if (env.INDEXNOW_KEY && path === `/${env.INDEXNOW_KEY}.txt`) {
    return new Response(env.INDEXNOW_KEY, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  if (path === "/sitemap.xml") {
    const today = new Date().toISOString().slice(0, 10);
    let data = { havarie: [] };
    try {
      data = await getData();
    } catch {
      /* sitemap i bez aktuálních dat */
    }
    const index = await loadIndex(env.DB, data.havarie).catch(() => loadIndex(null, data.havarie));
    const urls = [
      { loc: `${origin}/`, lastmod: today, changefreq: "always", priority: "1.0" },
      { loc: `${origin}/praha/`, lastmod: today, changefreq: "hourly", priority: "0.9" },
      { loc: `${origin}/netece-voda-co-delat`, changefreq: "weekly", priority: "0.8" },
      { loc: `${origin}/statistiky`, lastmod: today, changefreq: "daily", priority: "0.7" },
      { loc: `${origin}/statistiky/zasobniky-plynu`, lastmod: today, changefreq: "daily", priority: "0.5" },
      { loc: `${origin}/elektrina`, lastmod: today, changefreq: "hourly", priority: "0.6" },
      { loc: `${origin}/nizky-tarif`, changefreq: "weekly", priority: "0.6" },
      { loc: `${origin}/en/low-tariff`, changefreq: "weekly", priority: "0.4" },
      { loc: `${origin}/en/`, lastmod: today, changefreq: "always", priority: "0.8" },
      { loc: `${origin}/en/prague/`, lastmod: today, changefreq: "hourly", priority: "0.6" },
      { loc: `${origin}/en/no-water-what-to-do`, changefreq: "weekly", priority: "0.6" },
      { loc: `${origin}/en/statistics`, lastmod: today, changefreq: "daily", priority: "0.5" },
      { loc: `${origin}/en/statistics/gas-storage`, lastmod: today, changefreq: "daily", priority: "0.4" },
      { loc: `${origin}/en/electricity`, lastmod: today, changefreq: "hourly", priority: "0.4" },
    ];
    for (const h of index.sorted()) {
      urls.push({ loc: origin + hubUrl(h.slug), lastmod: today, changefreq: "hourly", priority: "0.8" });
      urls.push({ loc: origin + hubUrl(h.slug, "en"), lastmod: today, changefreq: "hourly", priority: "0.5" });
      for (const c of h.casti.values()) urls.push({ loc: origin + castUrl(h.slug, c.slug), lastmod: (c.last || today).slice(0, 10), changefreq: "daily", priority: "0.6" });
    }
    for (const [u, slugs] of Object.entries(serviceDistricts(await pragueServiceRows(env.DB).catch(() => [])))) {
      for (const s of slugs) urls.push({ loc: origin + serviceUrl(s, u), lastmod: today, changefreq: "daily", priority: "0.7" }, { loc: origin + serviceUrl(s, u, "en"), lastmod: today, changefreq: "daily", priority: "0.4" });
    }
    if (env.DB) {
      // havárie navázané na výpadek mají stránku článku (ADR 0049) – v mapě webu jen ty ostatní
      const { results } = await env.DB.prepare("SELECT id, adresa, mestska_cast, cast_obce, last_seen FROM havarie WHERE omezeni = 1 AND vypadek_id IS NULL ORDER BY id DESC LIMIT 5000").all();
      for (const r of results) urls.push({ loc: origin + eventUrl(r), lastmod: r.last_seen.slice(0, 10), priority: "0.5" });
    }
    if (env.DB) {
      const { results } = await env.DB.prepare("SELECT id, place, obec, updated_at FROM vypadky WHERE (addresses_count > 0 OR (obec IS NOT NULL AND (streets != '[]' OR description IS NOT NULL))) AND status NOT IN ('zrusena', 'sloucena') ORDER BY id DESC LIMIT 20000").all();
      for (const r of results) {
        urls.push({ loc: origin + articleUrl(r, "cs"), lastmod: r.updated_at.slice(0, 10), priority: "0.6" });
        urls.push({ loc: origin + articleUrl(r, "en"), lastmod: r.updated_at.slice(0, 10), priority: "0.4" });
      }
    }
    urls.push({ loc: `${origin}/zdroje`, changefreq: "daily", priority: "0.5" }, { loc: `${origin}/en/sources`, changefreq: "daily", priority: "0.3" });
    for (const g of Object.values(GUIDES)) urls.push({ loc: origin + g.cs, changefreq: "weekly", priority: "0.8" }, { loc: origin + g.en, changefreq: "weekly", priority: "0.5" });
    // přehledy podle služby a obce
    for (const u of Object.values(UTIL_PAGES)) {
      urls.push({ loc: origin + u.cs, lastmod: today, changefreq: "hourly", priority: "0.9" });
      urls.push({ loc: origin + u.en, lastmod: today, changefreq: "hourly", priority: "0.6" });
    }
    if (env.DB) {
      urls.push({ loc: origin + townsUrl("cs"), lastmod: today, changefreq: "daily", priority: "0.7" }, { loc: origin + townsUrl("en"), lastmod: today, changefreq: "daily", priority: "0.4" });
      urls.push({ loc: origin + krajeUrl("cs"), lastmod: today, changefreq: "daily", priority: "0.7" }, { loc: origin + krajeUrl("en"), lastmod: today, changefreq: "daily", priority: "0.4" });
      for (const k of KRAJE) urls.push({ loc: origin + krajUrl(k.slug), lastmod: today, changefreq: "hourly", priority: "0.8" }, { loc: origin + krajUrl(k.slug, "en"), lastmod: today, changefreq: "daily", priority: "0.4" });
      urls.push({ loc: `${origin}/clanky`, lastmod: today, changefreq: "weekly", priority: "0.7" });
      for (const e of EDITORIAL) urls.push({ loc: origin + editorialUrl(e.slug), lastmod: e.date, changefreq: "monthly", priority: "0.8" });
      urls.push({ loc: `${origin}/en/articles`, lastmod: today, changefreq: "weekly", priority: "0.4" });
      for (const r of publishedRady()) urls.push({ loc: origin + radaUrl(r, "cs"), lastmod: r.modified.slice(0, 10), changefreq: "monthly", priority: "0.8" }, { loc: origin + radaUrl(r, "en"), lastmod: r.modified.slice(0, 10), changefreq: "monthly", priority: "0.5" });
      urls.push({ loc: origin + digestsUrl("cs"), lastmod: today, changefreq: "weekly", priority: "0.6" }, { loc: origin + digestsUrl("en"), lastmod: today, changefreq: "weekly", priority: "0.3" });
      for (const w of await digestWeeks(env.DB).catch(() => [])) urls.push({ loc: origin + digestUrl(w.year, w.week), changefreq: "weekly", priority: "0.6" }, { loc: origin + digestUrl(w.year, w.week, "en"), changefreq: "weekly", priority: "0.3" });
      for (const t of await townsCached(env.DB).catch(() => [])) {
        urls.push({ loc: origin + townUrl(t.slug), lastmod: today, changefreq: t.active ? "hourly" : "daily", priority: t.active ? "0.8" : "0.6" });
        urls.push({ loc: origin + townUrl(t.slug, "en"), lastmod: today, changefreq: "daily", priority: "0.4" });
      }
    }
    return sitemapXml(urls);
  }

  // staré adresy oblastí -> nové stránky městských částí a čtvrtí
  const area = /^\/oblast\/([a-z0-9-]{2,60})\/?$/.exec(path);
  if (area) {
    const slug = slugify(area[1]);
    const data = await getData().catch(() => ({ havarie: [] }));
    const index = await loadIndex(env.DB, data.havarie);
    if (index.hubs.has(slug)) return Response.redirect(origin + hubUrl(slug), 301);
    if (index.castToHub.has(slug)) return Response.redirect(origin + castUrl(index.castToHub.get(slug), slug), 301);
    return notFound(env, url);
  }

  if (/^\/(?:praha|en\/prague)(?:\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(path)) return Response.redirect(origin + path + "/", 301);
  const place = /^\/(praha|en\/prague)\/(?:([a-z0-9-]{2,60})\/(?:([a-z0-9-]{2,60})\/)?)?$/.exec(path);
  if (place) {
    const lang = place[1] === "praha" ? "cs" : "en";
    place.splice(1, 1); // place[1] = městská část, place[2] = čtvrť
    const { data, links } = await dataWithLinks(env, await getData(), lang);
    const index = await loadIndex(env.DB, data.havarie);
    const svcRows = await pragueServiceRows(env.DB).catch(() => []);
    const services = serviceDistricts(svcRows);
    if (!place[1]) return prahaPage({ origin, index, data, links, lang, services });
    const hub = index.hubs.get(place[1]);
    if (!hub) return notFound(env, url);
    const service = place[2] && /^praha-\d+$/.test(hub.slug) ? serviceOfPath(place[2], lang) : null;
    if (service) return districtServicePage({ origin, lang, slug: hub.slug, utility: service, rows: await pragueServiceRows(env.DB) });
    const cast = place[2] ? hub.casti.get(place[2]) : null;
    if (place[2] && !cast) return notFound(env, url);
    let rows = [];
    let since = null;
    let otherRows = [];
    if (env.DB) {
      const q = cast
        ? env.DB.prepare(`SELECT ${HAV_COLS} FROM havarie WHERE mestska_cast = ? AND cast_obce = ? ORDER BY first_seen DESC LIMIT 300`).bind(hub.name, cast.name)
        : env.DB.prepare(`SELECT ${HAV_COLS} FROM havarie WHERE mestska_cast = ? ORDER BY first_seen DESC LIMIT 300`).bind(hub.name);
      rows = (await q.all()).results;
      since = await sbiraniOd(env.DB);
      // proud a teplo: městská část podle čtvrti i starého obvodu (ADR 0051), čtvrť podle názvu
      const quarters = new Set(cast ? [cast.slug] : [...hub.casti.keys()]);
      const inHub = /^praha-\d+$/.test(hub.slug) && !cast ? (r) => districtsOf(r).includes(hub.slug) : (r) => quarterSlugs(r).some((q) => quarters.has(q));
      otherRows = svcRows.filter((r) => r.status !== "ukoncena" && inHub(r)).sort((a, b) => String(a.start || "").localeCompare(String(b.start || ""))).slice(0, 40);
    }
    return placePage({ origin, hub, cast, index, data, rows, sbiraniOd: since, links, lang, otherRows, services });
  }

  const ev = /^\/(?:udalost|en\/incident)\/(\d{1,9})(?:-[a-z0-9-]*)?$/.exec(path);
  if (ev) {
    if (!env.DB) return notFound(env, url);
    const lang = path.startsWith("/en/") ? "en" : "cs";
    const row = await env.DB.prepare(`SELECT ${HAV_COLS} FROM havarie WHERE id = ?`).bind(Number(ev[1])).first();
    if (!row) return notFound(env, url);
    // havárie navázaná na výpadek: jedna událost = jedna stránka, článek výpadku (ADR 0049)
    if (row.vypadek_id) {
      const v = await env.DB.prepare("SELECT * FROM vypadky WHERE id = ?").bind(row.vypadek_id).first();
      if (v) return Response.redirect(origin + articleUrl(v, lang), 301);
    }
    if (path !== eventUrl(row, lang)) return Response.redirect(origin + eventUrl(row, lang), 301);
    const [{ results: log }, { results: related }] = await env.DB.batch([
      env.DB.prepare("SELECT at, typ, text FROM udalosti_log WHERE havarie_id = ? ORDER BY at, id").bind(row.id),
      row.cast_obce
        ? env.DB.prepare(`SELECT ${HAV_COLS} FROM havarie WHERE cast_obce = ? AND id != ? ORDER BY first_seen DESC LIMIT 8`).bind(row.cast_obce, row.id)
        : env.DB.prepare(`SELECT ${HAV_COLS} FROM havarie WHERE mestska_cast = ? AND id != ? ORDER BY first_seen DESC LIMIT 8`).bind(row.mestska_cast, row.id),
    ]);
    const { data, links } = await dataWithLinks(env, await getData(), lang);
    return eventPage({ origin, row, log, data, related, links, lang });
  }

  // datové články k výpadkům: /vypadek/<id>-<slug> (cs), /en/outage/<id>-<slug> (en)
  const art = /^\/(?:vypadek|en\/outage)\/(\d{1,9})(?:-[a-z0-9-]*)?$/.exec(path);
  if (art) {
    if (!env.DB) return notFound(env, url);
    const lang = path.startsWith("/en/") ? "en" : "cs";
    const row = await env.DB.prepare("SELECT * FROM vypadky WHERE id = ?").bind(Number(art[1])).first();
    if (!row) return notFound(env, url);
    // sloučená kopie (KHP z khp.cz i z mapy Veolie) -> článek hlavního záznamu
    if (row.status === "sloucena") {
      const lg = await env.DB.prepare("SELECT data FROM vypadky_log WHERE vypadek_id = ? AND typ = 'sloucena' ORDER BY id DESC LIMIT 1").bind(row.id).first();
      const into = lg ? JSON.parse(lg.data || "{}").into : null;
      const main = into ? await env.DB.prepare("SELECT * FROM vypadky WHERE uid = ?").bind(into).first() : null;
      if (main) return Response.redirect(origin + articleUrl(main, lang), 301);
    }
    if (path !== articleUrl(row, lang)) return Response.redirect(origin + articleUrl(row, lang), 301);
    const street = (() => {
      try {
        return JSON.parse(row.streets || "[]")[0] || null;
      } catch {
        return null;
      }
    })();
    const [logs, obecCount, streetCount, avg, related] = await env.DB.batch([
      env.DB.prepare("SELECT at, typ, data FROM vypadky_log WHERE vypadek_id = ? ORDER BY at, id").bind(row.id),
      env.DB.prepare("SELECT count(*) + 1 AS n FROM vypadky WHERE obec = ? AND utility = ? AND first_seen < ? AND status != 'sloucena'").bind(row.obec, row.utility, row.first_seen),
      env.DB.prepare("SELECT count(*) + 1 AS n FROM vypadky WHERE obec = ? AND utility = ? AND first_seen < ? AND status != 'sloucena' AND EXISTS (SELECT 1 FROM json_each(vypadky.streets) WHERE json_each.value = ?)").bind(row.obec, row.utility, row.first_seen, street),
      env.DB.prepare("SELECT avg((julianday(ended_at) - julianday(first_seen)) * 24) AS h FROM vypadky WHERE obec = ? AND utility = ? AND status = 'ukoncena' AND kind != 'planovana'").bind(row.obec, row.utility),
      env.DB.prepare("SELECT id, place, obec, utility, kind, status, start, first_seen FROM vypadky WHERE id != ? AND obec = ? AND status != 'sloucena' ORDER BY first_seen DESC LIMIT 6").bind(row.id, row.obec),
    ]);
    const ctx = {
      sbiraniOd: await sbiraniOd(env.DB),
      stats: { inObec: obecCount.results[0]?.n || 0, inStreet: street ? streetCount.results[0]?.n || 0 : 0, street, avgHoursObec: avg.results[0]?.h || null },
      related: related.results,
    };
    return articlePage({ origin, row, logs: withoutBlips(logs.results), ctx, lang });
  }

  // obce a přehledy podle služby (jednotný model výpadků)
  if (env.DB && (path === "/obce" || path === "/en/towns")) {
    const lang = path === "/obce" ? "cs" : "en";
    return townsPage({ origin, lang, towns: await townsCached(env.DB) });
  }
  const townM = /^\/(obec|en\/town)\/([a-z0-9-]{1,80})\/?$/.exec(path);
  if (env.DB && townM) {
    const lang = townM[1] === "obec" ? "cs" : "en";
    let towns = await townsCached(env.DB);
    let town = towns.find((t) => t.slug === townM[2]);
    if (!town) {
      // obec mohla přibýt po načtení seznamu (cache 5 min) – zkusit čerstvý seznam
      towns = (await cached("towns-fresh", 60 * 1000, 60 * 1000, () => loadTowns(env.DB))).value; // nejvýš 1× za minutu (ochrana před náhodnými adresami)
      town = towns.find((t) => t.slug === townM[2]);
    }
    if (!town) return notFound(env, url);
    if (path.endsWith("/")) return Response.redirect(origin + townUrl(town.slug, lang), 301);
    const chmu = (await cached("chmuAlerts", 60 * 1000, 10 * 60 * 1000, () => loadChmuAlerts(env.DB)).catch(() => null))?.value;
    return townPage({ origin, lang, town, rows: await townRows(env.DB, town.obec), towns, chmu: chmu?.alerts || null });
  }
  // widget pro weby obcí: /widget/obec/<slug>
  const widgetM = /^\/widget\/obec\/([a-z0-9-]{1,80})$/.exec(path);
  if (env.DB && widgetM) {
    const towns = await townsCached(env.DB);
    const town = towns.find((t) => t.slug === widgetM[1]);
    if (!town) return notFound(env, url);
    const r = await cached(`widget:${town.slug}`, 60 * 1000, 10 * 60 * 1000, () => townRows(env.DB, town.obec));
    return townWidget({ origin, town, rows: r.value, lang: url.searchParams.get("lang") === "en" ? "en" : "cs" });
  }
  // redakční články: /clanky, /clanky/<slug>
  if (path === "/clanky") return editorialsPage({ origin });
  if (path === "/en/articles") return radyEnPage({ origin });
  const edM = /^\/clanky\/([a-z0-9-]{3,100})$/.exec(path);
  if (edM) {
    const article = findEditorial(edM[1]);
    if (article) return editorialPage({ origin, article });
    const rada = findRada(edM[1], "cs");
    return rada ? radaPage({ origin, rada, lang: "cs" }) : notFound(env, url);
  }
  const enArtM = /^\/en\/articles\/([a-z0-9-]{3,100})$/.exec(path);
  if (enArtM) {
    const rada = findRada(enArtM[1], "en");
    return rada ? radaPage({ origin, rada, lang: "en" }) : notFound(env, url);
  }
  // týdenní přehledy „co se dělo“: /prehledy, /prehled/2026-t49 (+ /en/summaries, /en/summary/2026-w49)
  if (env.DB && (path === "/prehledy" || path === "/en/summaries")) {
    const weeks = (await cached("digestWeeks", 10 * 60 * 1000, 60 * 60 * 1000, () => digestWeeks(env.DB))).value;
    return digestsPage({ origin, lang: path === "/prehledy" ? "cs" : "en", weeks });
  }
  const digM = /^\/(prehled|en\/summary)\/(\d{4}-[tw]\d{1,2})$/.exec(path);
  if (env.DB && digM) {
    const w = parseDigestSlug(digM[2]);
    const lang = digM[1] === "prehled" ? "cs" : "en";
    const weeks = w && (await cached("digestWeeks", 10 * 60 * 1000, 60 * 60 * 1000, () => digestWeeks(env.DB))).value;
    if (!w || !weeks.some((x) => x.year === w.year && x.week === w.week)) return notFound(env, url);
    if (digM[2] !== digestSlug(w.year, w.week, lang)) return Response.redirect(origin + digestUrl(w.year, w.week, lang), 301);
    const i = weeks.findIndex((x) => x.year === w.year && x.week === w.week);
    // srovnání jen s týdnem, který byl celý sledovaný (první týdny sběru jsou neúplné)
    const prevW = comparableWeek(weeks, i);
    const rows = (await cached(`digest:${w.year}-${w.week}`, 5 * 60 * 1000, 60 * 60 * 1000, () => weekRows(env.DB, w.year, w.week))).value;
    const prevRows = prevW ? (await cached(`digest:${prevW.year}-${prevW.week}`, 5 * 60 * 1000, 60 * 60 * 1000, () => weekRows(env.DB, prevW.year, prevW.week))).value : null;
    // úvod z Workers AI (jen česky a jen když sedí na aktuální data – jinak šablona)
    let aiText = null;
    if (lang === "cs") {
      const ongoing = pragueLocal(new Date()).slice(0, 10) <= weekRange(w.year, w.week).to;
      const facts = digestFacts("cs", w.year, w.week, rows, prevRows, ongoing);
      aiText = (await cached(`digestAiText:${w.year}-${w.week}:${hashKey(facts)}`, 10 * 60 * 1000, 10 * 60 * 1000, async () => (await loadDigestAi(env.DB, w.year, w.week, facts))?.text || false)).value || null;
    }
    // první přehled nemá předchozí týden (odkaz by vedl na 404)
    return digestPage({ origin, lang, year: w.year, week: w.week, rows, prevRows, aiText, hasPrev: i < weeks.length - 1 });
  }
  // kraje: /kraje, /kraj/<slug> (+ /en/regions, /en/region/<slug>)
  if (env.DB && (path === "/kraje" || path === "/en/regions")) {
    const r = await cached("regions", 60 * 1000, 10 * 60 * 1000, () => regionRows(env.DB));
    return regionsPage({ origin, lang: path === "/kraje" ? "cs" : "en", rows: r.value });
  }
  const krajM = /^\/(kraj|en\/region)\/([a-z-]{3,40})$/.exec(path);
  if (env.DB && krajM) {
    const kraj = KRAJ_BY_SLUG.get(krajM[2]);
    if (!kraj) return notFound(env, url);
    const r = await cached("regions", 60 * 1000, 10 * 60 * 1000, () => regionRows(env.DB));
    return regionPage({ origin, lang: krajM[1] === "kraj" ? "cs" : "en", kraj, rows: r.value });
  }
  const utilKey = Object.keys(UTIL_PAGES).find((k) => UTIL_PAGES[k].cs === path || UTIL_PAGES[k].en === path);
  if (env.DB && utilKey) {
    const lang = path.startsWith("/en/") ? "en" : "cs";
    const r = await cached(`util:${utilKey}`, 60 * 1000, 10 * 60 * 1000, () => utilityRows(env.DB, utilKey));
    const districts = DISTRICT_SERVICES[utilKey] ? districtLinks(serviceDistricts(await pragueServiceRows(env.DB).catch(() => []))[utilKey], utilKey, lang) : "";
    return utilityPage({ origin, lang, utility: utilKey, rows: r.value, districts });
  }

  if (env.DB && (path === "/feed.xml" || path === "/en/feed.xml")) {
    const lang = path === "/feed.xml" ? "cs" : "en";
    const r = await cached(`feed:${lang}`, 60 * 1000, 10 * 60 * 1000, () => feedRows(env.DB));
    return atomFeed({ origin, rows: r.value, lang, title: lang === "en" ? "vypadlo.cz – new outages in Czechia" : "vypadlo.cz – nové výpadky a odstávky v Česku", selfPath: path, htmlPath: lang === "en" ? "/en/" : "/" });
  }
  const feedM = /^\/(obec|en\/town)\/([a-z0-9-]{1,80})\/feed\.xml$/.exec(path);
  if (env.DB && feedM) {
    const lang = feedM[1] === "obec" ? "cs" : "en";
    const town = (await townsCached(env.DB)).find((t) => t.slug === feedM[2]);
    if (!town) return notFound(env, url);
    const rows = await feedRows(env.DB, { obec: town.obec, limit: 30 });
    return atomFeed({ origin, rows, lang, title: lang === "en" ? `vypadlo.cz – outages in ${town.obec}` : `vypadlo.cz – výpadky v obci ${town.obec}`, selfPath: path, htmlPath: townUrl(town.slug, lang) });
  }

  if (path === "/zdroje" || path === "/en/sources") return sourcesPage({ origin, data: await getData(), lang: path === "/zdroje" ? "cs" : "en" });

  const guideKey = Object.keys(GUIDES).find((k) => GUIDES[k].cs === path || GUIDES[k].en === path);
  if (guideKey) {
    const lang = path.startsWith("/en/") ? "en" : "cs";
    const rows = env.DB ? (await cached(`util:${guideKey}`, 60 * 1000, 10 * 60 * 1000, () => utilityRows(env.DB, guideKey))).value : [];
    return utilityGuidePage({ origin, utility: guideKey, lang, rows });
  }

  if (path === "/netece-voda-co-delat" || path === "/en/no-water-what-to-do") {
    const lang = path.startsWith("/en/") ? "en" : "cs";
    const { data, links } = await dataWithLinks(env, await getData(), lang);
    return guidePage({ origin, data, links, lang });
  }

  if (path === "/soukromi" || path === "/en/privacy") return privacyPage({ origin, lang: path === "/soukromi" ? "cs" : "en" });

  if (path === "/en") return Response.redirect(origin + "/en/", 301);
  if (path === "/" || path === "/en/") {
    const lang = path === "/en/" ? "en" : "cs";
    // assets servírují index.html na "/" (cesta /index.html přesměrovává)
    const assetRes = await env.ASSETS.fetch(new Request(new URL("/", url), { headers: request.headers }));
    // Když jsou data v cache, vložíme je do HTML. Když ne, nečekáme na zdroje
    // (až ~1,5 s) a stránka si je stáhne sama – první vykreslení je pak rychlé vždy.
    let data = null;
    const pending = getData().catch(() => null);
    ctx.waitUntil(pending);
    // stav z D1 je rychlý; živé stažení (když chybí) nečekáme déle než 1,5 s
    data = await Promise.race([pending, new Promise((r) => setTimeout(() => r(null), 1500))]);
    // studený start: poslední uložený stav z D1 (pár minut starý), aby stránka měla obsah vždy
    if (!data && env.DB) {
      const snap = await loadSnapshot(env.DB).catch(() => null);
      if (snap?.data) {
        const ageS = Math.round((Date.now() - Date.parse(snap.at)) / 1000);
        for (const s of Object.values(snap.data.sources || {})) Object.assign(s, { ageS, archived: true });
        data = { ...snap.data, timing: { totalMs: 0 } };
      }
    }
    const initialJson = data ? await clientJson(env, data) : null;
    if (data) data = (await dataWithLinks(env, data)).data;
    const towns = env.DB ? await townsCached(env.DB).catch(() => []) : [];
    const css = await inlineCss(env, url);
    return enhanceIndex(assetRes, { origin, data, env, lang, towns, css, initialJson, articles: radyHome(lang) });
  }

  return env.ASSETS.fetch(request);
}

/** Data pro prohlížeč jako hotový JSON, jednou na stav dat (`generatedAt`) a izolát (drží se jen poslední). */
let CLIENT_JSON = { key: null, value: null };
async function clientJson(env, raw) {
  const key = `${raw.generatedAt || ""}:${raw.timing?.fromSnapshot ? 1 : 0}`;
  if (CLIENT_JSON.key === key && CLIENT_JSON.value) return CLIENT_JSON.value;
  const value = slimStringify(compactForClient((await dataWithLinks(env, raw)).data));
  CLIENT_JSON = { key, value };
  return value;
}

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
};

/**
 * Analytika (ADR 0021): Cloudflare Web Analytics (CF_BEACON_TOKEN) – bez cookies a bez ukládání do
 * prohlížeče, proto bez cookie lišty. GA4 (GA_ID) je volitelné a vypnuté: bez souhlasu měří jen
 * v režimu „odmítnuto“, jehož data GA neukazuje (ADR 0017). GTM (GTM_ID) jen bez GA v kontejneru.
 */
export function analyticsSnippet({ GA_ID, GTM_ID, CF_BEACON_TOKEN } = {}) {
  const ga = /^G-[A-Z0-9]{4,14}$/.test(String(GA_ID || "")) ? GA_ID : null;
  const gtm = /^GTM-[A-Z0-9]{4,12}$/.test(String(GTM_ID || "")) ? GTM_ID : null;
  const cf = /^[a-f0-9]{32}$/.test(String(CF_BEACON_TOKEN || "")) ? CF_BEACON_TOKEN : null;
  const beacon = cf ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${cf}"}'></script>` : "";
  if (!ga && !gtm) return beacon;
  return `${beacon}<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'denied',personalization_storage:'denied',security_storage:'granted'});
gtag('set','ads_data_redaction',true);gtag('js',new Date());${ga ? `
gtag('config','${ga}',{client_storage:'none',allow_google_signals:false,allow_ad_personalization_signals:false});` : ""}</script>
${ga ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script>` : ""}${gtm ? `<script async src="https://www.googletagmanager.com/gtm.js?id=${gtm}"></script>` : ""}`;
}

/** Bezpečnostní hlavičky pro HTML odpovědi. */
function withSecurityHeaders(res, env = {}) {
  if (!(res.headers.get("Content-Type") || "").includes("text/html")) return res;
  // analytika hned za <head> – ne u widgetu vkládaného do cizích webů
  // bez analytiky: widget pro cizí weby a neveřejné stránky provozovatele (X-No-Analytics)
  const tag = res.headers.get("X-Embeddable") === "1" || res.headers.get("X-No-Analytics") === "1" ? "" : analyticsSnippet(env);
  const body = tag ? new HTMLRewriter().on("head", { element: (el) => el.prepend(tag, { html: true }) }).transform(res) : res;
  const out = new Response(body.body, body); // hlavičky z přepsané odpovědi (bez původní Content-Length)
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  out.headers.delete("X-No-Analytics");
  out.headers.set("Link", AGENT_LINK_HEADER); // objevení MCP pro agenty (ADR 0029)
  // widget pro weby obcí se smí vložit do cizí stránky (iframe)
  if (res.headers.get("X-Embeddable") === "1") {
    out.headers.delete("X-Frame-Options");
    out.headers.delete("X-Embeddable");
    out.headers.set("Content-Security-Policy", "frame-ancestors *");
  }
  return out;
}

/**
 * Otisk dat, na kterých závisí upozornění (výpadky, konce, cisterny, stav zdrojů).
 * Skládá se z částí podle druhu dat a zdroje ("E:…|Xpre:…|…"), aby šlo v logu poznat, co se změnilo.
 */
export function notifyFingerprint(data) {
  // všechna pole, podle kterých se páruje (č. p., č. o., č. ev., část obce, poloha); pořadí adres nehraje roli (review 14. 12.)
  const addrs = (list) => (list || []).map((a) => `${a.adresa ?? a.t ?? ""}@${a.s ?? ""}@${a.cp ?? ""}@${a.co ?? ""}@${a.ce ?? ""}@${a.c ?? ""}@${a.lat ?? ""}@${a.lon ?? ""}`).sort().join(";");
  const pts = (list) => (list || []).map((p) => `${p.lat ?? ""},${p.lon ?? ""}`).sort().join(";");
  const groups = {};
  const add = (g, s) => (groups[g] ||= []).push(s);
  // bez ID události: mapa Veolie (SčVK, VZ…) přiděluje při přegenerování nová ID téže události
  for (const e of data.events || []) add("E" + (e.zdroj || ""), `${e.kind}|${e.start}|${e.end}|${e.nzv ? 1 : 0}|${hashKey(addrs(e.addresses))}|${(e.polygons || []).length}|${hashKey(pts(e.points))}`);
  for (const o of data.extra?.outages || [])
    add("X" + (o.src || o.provider || ""), `${o.uid}|${o.status}|${o.start}|${o.endEst}|${o.lat ?? ""}|${o.lon ?? ""}|${(o.streets || []).join(",")}|${(o.streetsPart || []).join(",")}|${hashKey(addrs(o.addresses))}|${o.relief?.nahradniZasobovani ? 1 : 0}|${o.place}|${hashKey(o.description || "")}`);
  // PVK havárie (doplňují výpadkům městskou část, upřesnění a cisterny)
  for (const h of data.havarie || []) {
    add("H", `${h.id}|${h.impactsUrl ? 1 : 0}|${h.supplyUrl ? 1 : 0}|${hashKey(h.upresneni || "")}`);
    for (const c of h.cisterny || []) add("C", `${c.adresa}|${c.typ}|${c.instalovano ? 1 : 0}|${c.lat ?? ""}`);
  }
  for (const t of data.extra?.tankers || []) add("T", `${t.id}|${t.lat}|${t.lon}|${t.instalovano ? 1 : 0}`);
  for (const [k, v] of Object.entries(data.sources || {})) add("S", `${k}:${v.ok && !v.archived ? 1 : 0}:${v.tankersComplete === false ? 0 : 1}:${(v.failed || []).join(",")}`);
  return Object.keys(groups)
    .sort()
    .map((g) => `${g}:${hashKey(groups[g].sort().join("\n"))}`)
    .join("|");
}

/** Názvy částí otisku, které se mezi dvěma otisky liší (pro log). */
export function fingerprintDiff(a, b) {
  const map = (fp) => new Map((fp || "").split("|").filter(Boolean).map((p) => [p.slice(0, p.lastIndexOf(":")), p]));
  const A = map(a), B = map(b);
  return [...new Set([...A.keys(), ...B.keys()])].filter((k) => A.get(k) !== B.get(k));
}

export default {
  async scheduled(controller, env, ctx) {
    // samostatný cron pro texty z Workers AI (vlastní limity požadavků, nezdržuje sběr dat)
    if (controller.cron === AI_CRON) {
      const when = new Date(controller.scheduledTime || Date.now());
      const r = {};
      // ulice z popisů výpadků (Mistral Small 3.1, ADR 0019) – jen nové texty, nejvýš AI_PER_RUN
      const snap = env.DB ? await loadSnapshot(env.DB).catch(() => null) : null;
      if (snap?.data?.extra?.outages) r.extract = await refreshAiExtract(env, snap.data.extra.outages).catch((err) => ({ error: String(err.message || err) }));
      // úvody týdenních přehledů (Gemma 4, ADR 0018) – jednou za 6 hodin
      if (when.getUTCHours() % 6 === 0 && when.getUTCMinutes() < 10) r.digest = await refreshDigestAi(env).catch((err) => ({ error: String(err.message || err) }));
      // úřední desky obcí: nová oznámení distributorů z PDF (ADR 0026)
      r.desky = await refreshDesky(env, { now: when }).catch((err) => ({ error: String(err.message || err).slice(0, 160) }));
      // slibné, zatím prázdné zdroje: vzorek stránky, až se na ní něco objeví (src/probes.js)
      const probe = probeDue(when);
      if (probe) r.probe = await runProbe(env, probe, { now: when }).catch((err) => ({ key: probe.key, error: String(err.message || err).slice(0, 120) }));
      // ladicí data (poznámky z desek, vzorky zdrojů) po 14 dnech pryč – jednou denně
      if (when.getUTCHours() === 3 && when.getUTCMinutes() < 10) r.prune = await pruneDebugData(env.DB, when).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // hlídání zdrojů: e-mail provozovateli, když zdroj nejde přes 2 h (src/watchdog.js) – jednou za hodinu
      if (when.getUTCMinutes() < 10) r.watchdog = await runWatchdog(env, when.getTime(), { snapshot: snap }).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // rychlost výběru adresy a „Moje poloha“ (ADR 0046) – jednou za hodinu, výsledek v /api/health
      if (when.getUTCMinutes() < 10) r.rychlost = await runSelfTest(env, { lookupAddress, lookupPosition, now: when.getTime() }).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // roční ověření zájmu o e-mailová upozornění (ADR 0027) – jednou za hodinu
      if (when.getUTCMinutes() < 10) r.reconfirm = await runReconfirm(env, storeFor(env), when.getTime()).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // výstrahy ČHMÚ (CAP) – každých 30 minut, stahuje se jen nový soubor (ADR 0036)
      if (when.getUTCMinutes() % 30 < 10) r.chmu = await refreshChmuAlerts(env, when).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // ceny elektřiny z denního trhu OTE – každou hodinu, dokud nejsou zítřejší (zveřejnění ~13:00), pak nic (ADR 0037)
      if (when.getUTCMinutes() < 10) r.ote = await refreshOtePrices(env, when).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // elektřina v Česku teď (ENTSO-E): spotřeba, výroba podle zdrojů, toky přes hranice – každých 30 minut (ADR 0039)
      if (when.getUTCMinutes() % 30 >= 10 && when.getUTCMinutes() % 30 < 20) r.entsoe = await refreshEntsoe(env, when).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // seznam bloků nad 100 MW s instalovaným výkonem (pro mapu elektráren) – jednou za týden, v běhu :13
      if (when.getUTCMinutes() >= 10 && when.getUTCMinutes() < 20) r.entsoeUnits = await refreshEntsoeUnits(env, when).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // zásobníky plynu v ČR (GIE AGSI+) – dvakrát denně: večer nová data, ráno revize
      if ((when.getUTCHours() === 6 || when.getUTCHours() === 19) && when.getUTCMinutes() < 10) r.gas = await refreshGasStorage(env, when).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      // historie naplnění: se stejným denním stažením, a hned, když v D1 ještě není (první doplnění 3 roky zpět)
      const gasHistMissing = env.DB ? !(await env.DB.prepare("SELECT 1 AS x FROM meta WHERE k = 'gasHistory'").first().catch(() => ({ x: 1 }))) : false;
      if (gasHistMissing || ((when.getUTCHours() === 6 || when.getUTCHours() === 19) && when.getUTCMinutes() < 10)) r.gasHistory = await refreshGasHistory(env, when).catch((err) => ({ error: String(err.message || err).slice(0, 120) }));
      console.log("ai-cron", JSON.stringify(r));
      return;
    }
    const t0 = Date.now();
    resetSubrequests();
    if (env.DB) setArchiveLoader(() => loadSnapshot(env.DB));
    // ostatní vodárny (velká data) stahujeme jen každých 6 minut, mezitím je převezmeme z minulého stavu;
    // další zdroje (teplo, elektřina) mají vlastní rozvrh a mezi staženími se berou ze stavu taky
    let reuseOther = null;
    let extraPrev = null;
    let sourceState = null;
    const minute = new Date(controller.scheduledTime || Date.now()).getUTCMinutes();
    if (env.DB) {
      // minulý stav zdrojů z tabulky source_state (ADR 0049); snapshot jen při prvním spuštění, než se naplní
      sourceState = await loadSourceState(env.DB).catch((err) => (console.log(JSON.stringify({ sourceState: String(err.message || err) })), null));
      if (sourceState) {
        extraPrev = sourceState.extra;
        const o = sourceState.other;
        // ostatní vodárny mapy (velká data) mezi staženími po 6 min převzít ze stavu
        if (minute % 6 !== 0 && o?.fetchedAt && Date.now() - o.fetchedAt < 15 * 60 * 1000) reuseOther = { events: o.events, fetchedAt: o.fetchedAt, failed: o.failed };
      } else {
        const snap = await loadSnapshot(env.DB).catch(() => null);
        if (snap?.data?.extra) extraPrev = snap.data.extra;
      }
    }
    // obce ČEZ mimo základní seznam (podle hlídaných adres), viz src/cez.js
    let cezExtra = [];
    let watchTowns = []; // obce s hlídanou adresou (ČEVAK je čte častěji, ADR 0052)
    if (env.DB) {
      const { results: metaRows } = await env.DB.prepare("SELECT k, v FROM meta WHERE k IN ('cezExtra', 'watchTowns')").all().catch(() => ({ results: [] }));
      for (const row of metaRows || []) {
        try {
          if (row.k === "cezExtra") cezExtra = JSON.parse(row.v) || [];
          else watchTowns = JSON.parse(row.v) || [];
        } catch {
          /* nic */
        }
      }
    }
    // úřední desky (ADR 0026): rozpoznaná oznámení z D1; vypnutí ČEZ, která už máme z bezstavy.cz, vynechat
    const knownCezUids = new Set((extraPrev?.outages || []).filter((o) => o.src === "cez").map((o) => o.uid));
    const desky = env.DB ? await loadDeskyOutages(env.DB, { knownCezUids }).catch((err) => (console.log(JSON.stringify({ desky: String(err.message || err) })), null)) : null;
    // stránky, které posílá vlastní server (CHEVAK, PPD – ADR 0040): jedno čtení D1
    const relay = env.DB ? await loadRelay(env.DB).catch(() => null) : null;
    const data = await buildData({ fresh: true, reuseOther, extraPrev, minute, cezExtra, desky, relay, watchTowns }); // notifikace vždy z čerstvých dat
    // ulice z popisů přečtené AI cronem (jedno čtení D1; ADR 0019)
    if (env.DB) await applyAiExtract(env.DB, data.extra?.outages).catch(() => 0);
    // upozornění přepočítáme jen při změně dat (otisk v D1) nebo každých 10 minut (připomínky podle času)
    let result = { skipped: "beze změny" };
    const fp = notifyFingerprint(data);
    const lastFp = env.DB ? await env.DB.prepare("SELECT v FROM meta WHERE k = 'notifyFp'").first().catch(() => null) : null;
    const fpChanged = lastFp && lastFp.v !== fp ? fingerprintDiff(lastFp.v, fp) : [];
    // beze změny dat (a mimo desetiminutovou kontrolu) přeskočíme i evidenci výpadků – šetří CPU i D1
    const unchanged = lastFp && lastFp.v === fp && minute % 10 !== 0;
    if (!unchanged) {
      // rozpočet požadavků ven na rozesílání: limit běhu minus stažení zdrojů a rezerva na IndexNow a RÚIAN (ADR 0014)
      const budget = Math.max(0, (Number(env.SUBREQUEST_LIMIT) || 50) - subrequests() - 6);
      result = await runNotifications(env, data, console.log, undefined, { budget });
      result.subreq = subrequests();
      // odložené zprávy (nezbyl rozpočet): otisk neukládat, ať další běh nepřeskočí
      if (env.DB && !result.deferred && (!lastFp || lastFp.v !== fp)) await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('notifyFp', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(fp).run().catch(() => {});
    }
    // historie pro statistiky + poslední stav dat jako záloha
    let history;
    try {
      history = await recordHistory(env.DB, data);
      // stav zdrojů (jen změněné řádky) – nezávisle na tom, jestli se zapsal snapshot pro web
      if (env.DB) history.zdroje = await saveSourceState(env.DB, data, sourceState).catch((err) => String(err.message || err));
    } catch (err) {
      history = { error: String(err.message || err) };
    }
    // jednotný model výpadků (podklad pro články)
    let outages = { skipped: "beze změny" };
    if (!unchanged) {
      try {
        const { outages: list, providers, channels, keepStreets, keepUids, mergedInto, protectUids, wfsFed } = collectOutages(data);
        outages = await recordOutages(env.DB, list, { providers, channels, keepStreets, keepUids, mergedInto, protectUids, wfsFed });
      } catch (err) {
        outages = { error: String(err.message || err) };
        // evidence se nezapsala: otisk zneplatnit, ať ji další běh zopakuje (upozornění se znovu neodešlou – stav je v odběrech)
        if (env.DB) await env.DB.prepare("UPDATE meta SET v = 'retry' WHERE k = 'notifyFp'").run().catch(() => {});
      }
    }
    // IndexNow: nové havárie, nové a ukončené výpadky (články) a jejich místa (Seznam předá i Bingu)
    const ping = [];
    if (history?.nove?.length) ping.push(...urlsForNew(env, history.nove));
    for (const r of [...(outages?.nove || []), ...(outages?.ukoncene || [])]) {
      ping.push(env.CANONICAL_ORIGIN + articleUrl(r), env.CANONICAL_ORIGIN + articleUrl(r, "en"));
      // změnila se i stránka obce a přehled služby
      if (r.obec) ping.push(env.CANONICAL_ORIGIN + townUrl(slugify(r.obec)));
      const kraj = krajOf(r);
      if (kraj) ping.push(env.CANONICAL_ORIGIN + krajUrl(kraj.slug));
      if (r.utility && UTIL_PAGES[r.utility]) ping.push(env.CANONICAL_ORIGIN + UTIL_PAGES[r.utility].cs);
    }
    if (ping.length && env.CANONICAL_ORIGIN) ctx.waitUntil(pingIndexNow(env, ping).catch(() => {}));
    // jednou za 30 minut doplnit hlídaným adresám obec (pro ČEZ mimo základní seznam obcí)
    if (env.DB && minute % 30 === 8) ctx.waitUntil(refreshCezExtra(env.DB).catch((err) => console.log(JSON.stringify({ cezExtra: String(err.message || err) }))));
    if (env.DB && minute % 30 === 8) ctx.waitUntil(refreshWatchTowns(env.DB).catch((err) => console.log(JSON.stringify({ watchTowns: String(err.message || err) }))));
    const bg = drainBackground();
    if (bg.length) ctx.waitUntil(Promise.allSettled(bg));
    const summary = { at: new Date().toISOString(), ms: Date.now() - t0, timing: data.timing, ...result, zmena: fpChanged.length ? fpChanged : undefined, history: history && { ...history, nove: history.nove?.length }, outages: outages && { ...outages, nove: outages.nove?.length, ukoncene: outages.ukoncene?.length } };
    console.log("cron", JSON.stringify(summary));
    // lastCron zapisujeme jen jednou za ~hodinu (a při odeslání zprávy)
    if (env.DB) {
      const last = await env.DB.prepare("SELECT v FROM meta WHERE k = 'lastCron'").first();
      const at = last ? Date.parse(JSON.parse(last.v).at) : 0;
      if (Date.now() - at > 55 * 60 * 1000 || result.sent) {
        await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('lastCron', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(summary)).run();
      }
    }
  },

  async fetch(request, env, ctx) {
    const t0 = Date.now();
    if (env.DB) setArchiveLoader(() => loadSnapshot(env.DB));
    const u = new URL(request.url);
    if (u.hostname.startsWith("www.")) {
      u.hostname = u.hostname.slice(4);
      return Response.redirect(u.toString(), 301);
    }
    // *.workers.dev -> hlavní doména (stránky; API a MCP zůstávají kvůli starým odkazům a integracím)
    if (env.CANONICAL_ORIGIN && u.hostname.endsWith(".workers.dev") && request.method === "GET" && !u.pathname.startsWith("/api/") && u.pathname !== "/mcp") {
      return Response.redirect(env.CANONICAL_ORIGIN + u.pathname + u.search, 301);
    }
    try {
      const res = withSecurityHeaders(await route(request, env, ctx), env);
      const bg = drainBackground();
      if (bg.length) ctx.waitUntil(Promise.allSettled(bg));
      const path = new URL(request.url).pathname;
      if (path.startsWith("/api/") || path === "/" || path === "/mcp") {
        console.log(JSON.stringify({ path, status: res.status, ms: Date.now() - t0 }));
      }
      return res;
    } catch (err) {
      console.log(JSON.stringify({ error: String(err.message || err), url: request.url }));
      return json({ error: String(err.message || err) }, { status: 500, maxAge: 0 });
    }
  },
};
