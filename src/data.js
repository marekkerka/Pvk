import { cached, runInBackground } from "./cache.js";
import { loadEvents, loadExtraEvents, geocodePvkAddress, filterCurrentEvents, pragueNow, ZDROJE, EXTRA_WFS, veoliaKey } from "./wfs.js";
import { loadHavarie, loadPlanned, PVK_HAVARIE, PVK_PLANOVANE } from "./pvk.js";
import { mapLimit } from "./http.js";
import { loadSources } from "./sources.js";
import { pvkOnlyEvents } from "./pvk-impacts.js";
import { obecForPoint } from "./cez.js";
import { findAddress } from "./ruian.js";

/**
 * Události mapy Veolie bez adres (jen polygon, např. Vodárna Zlín) by se ukázaly jako „Místo neuvedeno“ –
 * obec doplníme podle polohy z RÚIAN (nejvýš 3 dotazy na běh, výsledek v paměti na týden).
 */
export async function nameUnaddressedEvents(events, { max = 3, lookup = obecForPoint } = {}) {
  let left = max;
  for (const ev of events || []) {
    if (ev.place || (ev.addresses || []).length || !ev.centroid) continue;
    const [lat, lon] = ev.centroid;
    const key = `obecpt:${lat.toFixed(3)},${lon.toFixed(3)}`;
    const hit = await cached(key, 7 * 864e5, 7 * 864e5, async () => {
      if (left-- <= 0) throw new Error("rozpočet");
      return (await lookup(lat, lon))?.nazev || "";
    }).catch(() => null);
    if (hit?.value) ev.place = ev.obec = hit.value;
  }
}

const DATA_TTL = 60 * 1000; // jak často se nejvýš ptáme zdrojů
const DATA_STALE = 30 * 60 * 1000; // jak dlouho smíme ukazovat stará data, když zdroj nejde
const DATA_SWR = 3 * 60 * 1000; // do 3 min stáří odpověz hned a obnov na pozadí
const GEOCODE_TTL = 24 * 60 * 60 * 1000;
const PLANNED_TTL = 10 * 60 * 1000; // oznámení plánovaných výluk se mění zřídka
const OTHER_TTL = 5 * 60 * 1000; // vodárny mimo Prahu: velká data (~1,5 MB), stačí po 5 minutách
const OTHER_ZDROJE = ZDROJE.filter((z) => z !== "PVK");

/**
 * PVK každou minutu, ostatní vodárny po 5 minutách – dohromady jeden seznam událostí.
 * reuseOther: události ostatních vodáren z minulého stavu (cron je mezi staženími nepřepočítává –
 * data mají ~1,5 MB a jejich zpracování je na procesor nejdražší část).
 */
async function loadAllEvents(opts, reuseOther = null, strict = false, relay = null) {
  const otherLoad = reuseOther
    ? Promise.resolve({ value: { value: Object.assign(reuseOther.events, { failed: reuseOther.failed || [] }), loadMs: 0 }, fetchedAt: reuseOther.fetchedAt, stale: false })
    : cached(
        "events:other",
        OTHER_TTL,
        DATA_STALE,
        timed(async () => {
          // ostatní vodárny na mapě Veolie + vodárny s vlastním serverem (SčVK, Plzeň); výpadek jednoho nevadí
          const [veolia, extra] = await Promise.allSettled([loadEvents(OTHER_ZDROJE, relay), loadExtraEvents(relay)]);
          if (veolia.status === "rejected" && extra.status === "rejected") throw veolia.reason;
          const list = [...(veolia.status === "fulfilled" ? veolia.value : []), ...(extra.status === "fulfilled" ? extra.value : [])];
          // nenačtené dílčí zdroje (pro upozornění: jejich výpadky nekončí, jen chybí data)
          list.failed = [
            ...(veolia.status === "rejected" ? OTHER_ZDROJE : []),
            ...(extra.status === "rejected" ? EXTRA_WFS.map((x) => x.zdroj) : extra.value.failed || []),
          ];
          return list;
        }),
        // cron (fresh) čeká na čerstvá data – se SWR by uložil i 6–12 min stará (obnova jen na pozadí)
        opts.swrMs ? { swrMs: DATA_STALE } : {},
      );
  const [pvk, other] = await Promise.allSettled([
    cached("events:pvk", DATA_TTL, DATA_STALE, timed(() => loadEvents(["PVK"], relay)), opts),
    otherLoad,
  ]);
  // cron (strict): stará hodnota z paměti isolate (stažení selhalo, cache vrátila až 30 min starou) je selhání, ne
  // čerstvá data – jinak se chování lišilo podle isolate (ADR 0049); výpadky té části se převezmou z posledního stavu
  if (strict) {
    if (pvk.status === "fulfilled" && pvk.value.stale) Object.assign(pvk, { status: "rejected", reason: new Error("PVK: jen stará data v paměti") });
    if (other.status === "fulfilled" && other.value.stale) Object.assign(other, { status: "rejected", reason: new Error("vodárny: jen stará data v paměti") });
  }
  if (pvk.status === "rejected" && other.status === "rejected") throw pvk.reason;
  const parts = [pvk, other].filter((x) => x.status === "fulfilled").map((x) => x.value);
  const otherFailed = other.status === "fulfilled" ? other.value.value.value.failed || [] : [...OTHER_ZDROJE, ...EXTRA_WFS.map((x) => x.zdroj)];
  return {
    failed: [...(pvk.status === "rejected" ? ["PVK"] : []), ...otherFailed],
    otherFailed,
    value: { value: parts.flatMap((p) => p.value.value), loadMs: Math.max(...parts.map((p) => p.value.loadMs)) },
    fetchedAt: Math.min(...parts.map((p) => p.fetchedAt)),
    pvkFetchedAt: pvk.status === "fulfilled" ? pvk.value.fetchedAt : null,
    otherFetchedAt: other.status === "fulfilled" ? other.value.fetchedAt : null,
    stale: parts.some((p) => p.stale) || pvk.status === "rejected" || other.status === "rejected",
    // jen část nepřišla (viz failed), ale to, co přišlo, je čerstvé – evidence a historie ho smějí zapsat
    partial: !parts.some((p) => p.stale) && parts.length < 2,
  };
}
const PLANNED_STALE = 12 * 60 * 60 * 1000;

/** Souřadnice adresy cisterny. „Nenalezeno“ se cachuje, chyba spojení ne (vrací {error}). */
async function geocodeCached(address) {
  try {
    const r = await cached(`geo:${address}`, GEOCODE_TTL, GEOCODE_TTL, async () => (await geocodePvkAddress(address)) ?? false);
    return r.value || null;
  } catch {
    // adresní vrstva mapy Veolie nejde (29. 12.: cisterny PVK pak na mapě chyběly) – adresa z RÚIAN (ADR 0047, 0049)
    try {
      const q = String(address || "").replace(/^\s*(?:P|Praha)\s*\d+\s*,\s*/i, "").replace(/,\s*Praha.*$/i, "").trim();
      if (!/\d/.test(q)) return { error: true }; // jen ulice – bez mapy Veolie střed ulice neumíme
      const r = await cached(`geoR:${q}`, GEOCODE_TTL, GEOCODE_TTL, async () => {
        const a = await findAddress(`${q}, Praha`);
        return a && /Praha/.test(a.nazev || "") ? { lat: a.lat, lon: a.lon, exact: true, matched: a.nazev } : false;
      });
      return r.value || { error: true };
    } catch {
      return { error: true };
    }
  }
}

// Záloha z D1 (poslední uložený stav), když zdroj nejde a v paměti nic není.
let archiveLoader = null;
/** index.js nastaví funkci, která vrátí {at, data} z D1. */
export function setArchiveLoader(fn) {
  archiveLoader = fn;
}
async function archived() {
  if (!archiveLoader) return null;
  try {
    const r = await cached("archive", 60 * 1000, 60 * 1000, archiveLoader);
    return r.value;
  } catch {
    return null;
  }
}

/** Obalí loader měřením doby stažení (uloží se k hodnotě v cache). */
function timed(loader) {
  return async () => {
    const t0 = Date.now();
    const value = await loader();
    return { value, loadMs: Date.now() - t0 };
  };
}

async function loadHavarieWithCoords() {
  const data = await loadHavarie();
  const all = data.havarie.flatMap((h) => h.cisterny);
  await mapLimit(all, 4, async (c) => {
    const g = await geocodeCached(c.adresa);
    if (g?.error) c.geoError = true;
    else if (g) {
      c.lat = g.lat;
      c.lon = g.lon;
      c.presnaPoloha = g.exact;
    }
  });
  return data;
}

/**
 * Sloučená data pro web, API i notifikace.
 * timing: {eventsMs, havarieMs, totalMs, eventsCached, havarieCached}
 */
export async function buildData({ fresh = false, reuseOther = null, extraPrev = null, minute, cezExtra = [], desky = null, relay = null, watchTowns = [] } = {}) {
  const t0 = Date.now();
  const opts = fresh ? {} : { swrMs: DATA_SWR };
  // další zdroje (teplo, elektřina…): cron podle rozvrhu, návštěvy (záloha) z cache po 10 minutách
  const extraLoad = fresh
    ? loadSources({ minute, prev: extraPrev, geoBudget: minute % 6 === 0 ? 5 : 12, ctx: { cezExtra, desky, relay, watchTowns } }) // v těžkém běhu (vodárny Veolie) méně geokódování
    : cached("extra", OTHER_TTL * 2, DATA_STALE, () => loadSources({ prev: extraPrev }), { swrMs: DATA_STALE }).then((r) => r.value);
  const [eventsRes, havRes, planRes, extraRes] = await Promise.allSettled([
    loadAllEvents(opts, reuseOther, fresh, relay),
    cached("havarie", DATA_TTL, DATA_STALE, timed(loadHavarieWithCoords), opts),
    cached("planovane", PLANNED_TTL, PLANNED_STALE, timed(loadPlanned), { swrMs: PLANNED_STALE }),
    extraLoad,
  ]);

  const sources = {};
  const timing = { totalMs: 0 };
  const out = { generatedAt: new Date().toISOString(), sources, timing };

  if (eventsRes.status === "fulfilled") {
    const r = eventsRes.value;
    out.events = filterCurrentEvents(r.value.value);
    // všechny události z WFS (i starší) pro historii; v JSON odpovědích se neposílají
    Object.defineProperty(out, "rawEvents", { value: r.value.value, enumerable: false });
    sources.events = {
      ok: true,
      fetchedAt: new Date(r.fetchedAt).toISOString(),
      otherFetchedAt: r.otherFetchedAt ? new Date(r.otherFetchedAt).toISOString() : null,
      pvkFetchedAt: r.pvkFetchedAt ? new Date(r.pvkFetchedAt).toISOString() : null,
      ageS: Math.round((Date.now() - r.fetchedAt) / 1000),
      loadMs: r.value.loadMs,
      stale: r.stale,
      partial: r.partial || undefined,
      // dílčí zdroje, které se nenačetly (PVK, vodárny mapy Veolie, SčVK, VP) – viz carryOver v notify.js
      failed: r.failed.length ? r.failed : undefined,
      otherFailed: r.otherFailed.length ? r.otherFailed : undefined,
      url: "https://mapy.veoliavoda.cz/udalosti/",
    };
  } else {
    out.events = [];
    sources.events = { ok: false, error: String(eventsRes.reason?.message || eventsRes.reason) };
  }

  if (havRes.status === "fulfilled") {
    const r = havRes.value;
    out.havarie = r.value.value.havarie;
    sources.havarie = {
      ok: true,
      fetchedAt: new Date(r.fetchedAt).toISOString(),
      ageS: Math.round((Date.now() - r.fetchedAt) / 1000),
      loadMs: r.value.loadMs,
      stale: r.stale,
      snapshot: r.value.value.snapshot,
      // false = některý detail cisteren nebo jejich poloha se nenačetl (seznam cisteren může být neúplný)
      tankersComplete: !out.havarie.some((h) => h.supplyError || h.cisterny.some((c) => c.geoError)),
      url: PVK_HAVARIE,
    };
  } else {
    out.havarie = [];
    sources.havarie = { ok: false, error: String(havRes.reason?.message || havRes.reason), url: PVK_HAVARIE };
  }

  // plánované výluky (oznámení PVK): jen dnešní a budoucí
  if (planRes.status === "fulfilled") {
    const r = planRes.value;
    const today = pragueNow().slice(0, 10);
    out.planovane = r.value.value.filter((p) => p.datum >= today).sort((a, b) => (a.datum + a.od).localeCompare(b.datum + b.od));
    sources.planovane = { ok: true, fetchedAt: new Date(r.fetchedAt).toISOString(), ageS: Math.round((Date.now() - r.fetchedAt) / 1000), loadMs: r.value.loadMs, stale: r.stale, url: PVK_PLANOVANE };
  } else {
    out.planovane = [];
    sources.planovane = { ok: false, error: String(planRes.reason?.message || planRes.reason), url: PVK_PLANOVANE };
  }

  // vodárny mapy Veolie, které se v tomto běhu nenačetly (failed): jejich výpadky z posledního stavu – jako u všech
  // ostatních zdrojů (loadSources převezme prevList). Dřív z webu zmizely, i když výpadek trval (ADR 0049).
  if (sources.events.ok && sources.events.failed?.length) {
    const arch = await archived();
    // PVK: přehled havárií (pvk.cz) běží -> převzít jen výpadky, jejichž ulici PVK pořád hlásí (29. 12.: Kloboučnická
    // „probíhala“ dál, i když ji PVK už neuváděl; událost bez konce by se jinak držela až 21 dní)
    const pvkCheck = sources.havarie?.ok && !sources.havarie.archived && !sources.havarie.stale ? havarieStreets(out.havarie) : null;
    out.events.push(...carryFailedEvents(out.events, sources.events.failed, arch?.data?.events, pvkCheck));
    // kód je „převzatý“, i když minule neměl žádný výpadek – stav je pak „zastaralá data“, ne „nedostupná“
    if (arch?.data) sources.events.carried = [...sources.events.failed];
  }

  // zdroj nejde a v paměti nic není -> poslední uložený stav z D1
  if (!sources.events.ok || !sources.havarie.ok || !sources.planovane.ok) {
    const arch = await archived();
    if (arch?.data) {
      for (const key of ["events", "havarie", "planovane"]) {
        if (sources[key].ok || !arch.data[key]) continue;
        out[key] = key === "events" ? filterCurrentEvents(arch.data.events) : arch.data[key];
        // snapshot se zapisuje i při výpadku jednoho zdroje – čas načtení zůstává původní, ne čas snapshotu
        const fetchedAt = arch.data.sources?.[key]?.fetchedAt || arch.at;
        const ageS = Math.round((Date.now() - Date.parse(fetchedAt)) / 1000);
        sources[key] = { ...(arch.data.sources?.[key] || {}), ok: true, stale: true, archived: true, fetchedAt, ageS, error: sources[key].error };
      }
    }
  }

  // havárie PVK s omezením dodávky, které na mapě Veolie chybí -> náhradní událost ze seznamu adres (ADR 0016)
  if (fresh && sources.events.ok && !sources.events.archived && sources.havarie.ok && !sources.havarie.archived) {
    out.events.push(...(await pvkOnlyEvents(out.havarie, out.events)));
  }

  if (fresh) await nameUnaddressedEvents(out.events);
  out.extra = mergeDuplicates(extraRes.status === "fulfilled" ? extraRes.value : extraPrev || { outages: [], meta: {} }, out.events);

  timing.totalMs = Date.now() - t0;
  return out;
}

/** Výpadky nenačtených vodáren mapy Veolie (failed) z posledního stavu – jen ty, které v datech nejsou a ještě platí. */
export function carryFailedEvents(events, failed, prevEvents, pvkStreets = null) {
  const failedSet = new Set(failed || []);
  const have = new Set((events || []).map((e) => `${e.zdroj}:${veoliaKey(e)}`));
  const pvkOk = (e) => !pvkStreets || (e.zdroj || "PVK") !== "PVK" || e.kind === "planovana" || (e.addresses || []).some((a) => pvkStreets.has(streetKey(a.adresa)));
  return filterCurrentEvents((prevEvents || []).filter((e) => failedSet.has(e.zdroj) && !e.pvkOnly && !have.has(`${e.zdroj}:${veoliaKey(e)}`) && pvkOk(e))).map((e) => ({ ...e, carried: true }));
}
/** „Kloboučnická 2, Praha“ / „Opočenská 12/3“ -> „kloboučnická“ (porovnání ulic mapy Veolie a přehledu PVK). */
const streetKey = (a) => String(a || "").split(",")[0].replace(/\s+\d+[\w/]*$/, "").trim().toLowerCase();
/** Ulice havárií z přehledu PVK („Opočenská / Beranových“, „U Stavoservisu; Černokostelecká“). */
export function havarieStreets(havarie) {
  const out = new Set();
  for (const h of havarie || []) for (const part of String(h.adresa || "").split(/;| \/ /)) if (streetKey(part)) out.add(streetKey(part));
  return out;
}

/** Zdroje, které vodárna zveřejňuje i na mapě Veolie (zdroj WFS) – tam jsou přesné adresy, kopie se skryje. */
const DUP_OF_WFS = { khp: "KHP", svash: "SVAS", scv1: "SCV", vzh: "VZ", smvh: "MOVO", scvkweb: "SCVK" };
/** SčVK web je záloha za vlastní mapu SčVK (stejný systém): stejný den začátku a do 3 km, havárie i odstávky. */
const DAY_DUP = new Set(["scvkweb"]);
/** Havárie z webů vodáren Veolia (8. 12.): čas začátku se s mapou neshoduje (web „v 18:30“, mapa 11:52) – stačí stejný den a blízko. */
const LOOSE_DUP = new Set(["svash", "scv1", "vzh", "smvh"]);
const near = (a, b, km) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 71) <= km;

/**
 * Odstávka ze stránek vodárny, která je i na mapě Veolie (stejný začátek a konec, do 3 km): na webu jen
 * jednou. Kopie se přesune do `extra.merged` – další běh ji tak má jako předchozí stav zdroje a zápis
 * do D1 ji neoznačí jako zrušenou (sloučení není zrušení). Kontrola dat 1. 12.: KHP dvakrát. Začátek 00:00 = zdroj
 * uvádí jen den – pak stačí stejný den.
 */
export function mergeDuplicates(extra, events = []) {
  const all = [...(extra.outages || []), ...(extra.merged || [])];
  const dist = (e, o) => Math.hypot((e.centroid[0] - o.lat) * 111, (e.centroid[1] - o.lon) * 71);
  const twinOf = (o) => {
    const zdroj = DUP_OF_WFS[o.src];
    if (!zdroj || typeof o.lat !== "number" || !o.start) return null;
    // khp.cz u poruchy často uvádí jen den („3.12.2026 … do 17,00“ -> start 00:00), mapa Veolie přesný čas
    const sameStart = (e) => e.start === o.start || (o.start.endsWith("T00:00") && e.start?.slice(0, 10) === o.start.slice(0, 10));
    // 13. 12.: konec jen dnem („Oprava 14.12.2026“ -> 23:59), mapa s časem (15:00) – stačí stejný den
    const sameEnd = (e) => (e.end || null) === (o.endEst || null) || (Boolean(o.endEst?.endsWith("T23:59")) && e.end?.slice(0, 10) === o.endEst.slice(0, 10));
    const c = DAY_DUP.has(o.src)
      ? events.filter((e) => e.zdroj === zdroj && e.start?.slice(0, 10) === o.start.slice(0, 10) && e.centroid && near(e.centroid, [o.lat, o.lon], 3))
      : LOOSE_DUP.has(o.src)
      ? events.filter((e) => e.zdroj === zdroj && e.kind !== "planovana" && e.start?.slice(0, 10) === o.start.slice(0, 10) && e.centroid && near(e.centroid, [o.lat, o.lon], 1.5))
      : events.filter((e) => e.zdroj === zdroj && sameStart(e) && sameEnd(e) && e.centroid && near(e.centroid, [o.lat, o.lon], 3));
    return c.sort((a, b) => dist(a, o) - dist(b, o))[0] || null;
  };
  // jedna událost mapy = jedna kopie z webu (nejbližší): Zlín 10. 12. – ranní havárie Příkrá a polední Ronzovy Paseky
  // se obě vešly do 1,5 km od polední události; Příkrá se skryla, i když její vlastní událost už z mapy zmizela
  const best = new Map();
  for (const o of all) {
    const e = twinOf(o);
    if (e && (!best.has(e) || dist(e, o) < dist(e, best.get(e)))) best.set(e, o);
  }
  // kopie si pamatuje hlavní záznam (výpadek z mapy Veolie) – D1 ji označí „sloucena“ a článek přesměruje
  const merged = [];
  for (const [e, o] of best) {
    // událost mapy bez adres by se ukázala jen jako „Zlín“ – místo s ulicemi převezme z webu vodárny
    if (!(e.addresses || []).length && (o.streets || []).length && o.place) Object.assign(e, { place: o.place, webStreets: o.streets });
    merged.push({ ...o, mergedInto: `veolia:${veoliaKey(e)}` });
  }
  const mergedUids = new Set(merged.map((o) => o.uid));
  if (!merged.length && !extra.merged?.length) return extra;
  return { ...extra, outages: all.filter((o) => !mergedUids.has(o.uid)), merged };
}

const SNAPSHOT_TTL = 30 * 1000; // jak dlouho držet načtený stav z D1 v paměti
const SNAPSHOT_MAX_AGE = 15 * 60 * 1000; // starší stav = cron asi neběží, stáhneme živě

/** Jak dlouho smí návštěva čekat na živé stažení, když je stav z cronu starý (ADR 0046). */
const LIVE_BUDGET_MS = 3000;
let liveLoad = null;

/**
 * Data pro návštěvy webu a API: poslední stav, který uložil cron do D1 (každé 2 minuty).
 * Návštěvy tak zdroje vůbec nestahují (rychlé a levné na procesor). Když je stav starý (cron neběží
 * nebo nejdou hlavní zdroje), stáhnou se data živě – návštěva na ně ale čeká nejvýš budgetMs, pak
 * dostane starý stav (stáří zdrojů v něm je vidět) a stahování doběhne na pozadí. budgetMs: 0 = jen
 * uložený stav, bez něj null. Bez uloženého stavu (lokálně, testy) se čeká na živá data.
 */
export async function getData({ budgetMs = LIVE_BUDGET_MS } = {}) {
  let old = null;
  if (archiveLoader) {
    try {
      const r = await cached("snapshot", SNAPSHOT_TTL, SNAPSHOT_TTL, archiveLoader);
      const snap = r.value;
      if (snap?.data) {
        if (Date.now() - Date.parse(snap.at) < SNAPSHOT_MAX_AGE) return fromSnapshot(snap);
        old = snap;
      }
    } catch {
      /* zkusíme živě */
    }
  }
  if (!old) return budgetMs === 0 && archiveLoader ? null : buildData();
  if (budgetMs === 0) return fromSnapshot(old);
  // jedno živé stažení na isolate; opuštěné (požadavek, který ho založil, skončil) po 3 min nahradíme.
  // Další zdroje vycházejí ze starého stavu (extraPrev): bez něj by se stáhla jen menšina zdrojů podle rozvrhu
  // a web by ukázal méně výpadků než starý stav (ADR 0049)
  if (!liveLoad || Date.now() - liveLoad.startedAt > 3 * 60 * 1000) {
    const p = buildData({ extraPrev: old.data.extra || null }).finally(() => liveLoad?.promise === p && (liveLoad = null));
    liveLoad = { promise: p, startedAt: Date.now() };
    runInBackground(p);
  }
  const live = await Promise.race([liveLoad.promise.catch(() => null), new Promise((res) => setTimeout(() => res(null), budgetMs))]);
  return live || fromSnapshot(old);
}

function fromSnapshot(snap) {
  const data = { ...snap.data, timing: { totalMs: 0, fromSnapshot: true } };
  for (const s of Object.values(data.sources || {})) {
    if (s.fetchedAt) s.ageS = Math.round((Date.now() - Date.parse(s.fetchedAt)) / 1000);
  }
  // stav uložený cronem je „živý“ – i odpovědi zálohy z buildData mají vlastní příznak archived
  data.events = filterCurrentEvents(data.events || []);
  return data;
}

/** Hlavička Server-Timing pro měření v prohlížeči / curl. */
export function serverTiming(data) {
  const parts = [`total;dur=${data.timing.totalMs}`];
  for (const [k, s] of Object.entries(data.sources)) {
    if (!s.ok) continue;
    // loadMs = jak dlouho trvalo poslední stažení; age = stáří dat v cache
    parts.push(`${k};dur=${s.loadMs};desc="load"`, `${k}-age;dur=${s.ageS * 1000};desc="age"`);
  }
  return parts.join(", ");
}

/** Všechny cisterny jako plochý seznam (PVK z havárií + vodárny mimo Prahu z extra.tankers). */
export function allTankers(data) {
  const other = (data.extra?.tankers || []).map((c) => ({
    typ: c.typ,
    adresa: String(c.adresa || ""),
    instalovano: !!c.instalovano,
    potvrzeno: null,
    lat: c.lat ?? null,
    lon: c.lon ?? null,
    havarie: { adresa: null, castObce: null, mestskaCast: null, upresneni: null },
  }));
  return data.havarie.flatMap((h) =>
    h.cisterny.map((c) => ({
      typ: c.typ,
      adresa: String(c.adresa || "").replace(/^P\d+,\s*/, ""),
      instalovano: !!c.instalovano,
      potvrzeno: c.potvrzeno,
      lat: c.lat ?? null,
      lon: c.lon ?? null,
      havarie: { adresa: h.adresa, castObce: h.castObce, mestskaCast: h.mestskaCast, upresneni: h.upresneni },
    })),
  ).concat(other);
}
