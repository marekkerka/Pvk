// Další zdroje výpadků mimo vodu z mapy Veolie (teplo, elektřina, další vodárny…).
// Každý zdroj vrací pole Outage (viz src/outages.js) včetně `addresses` pro párování s adresou
// uživatele. Cron je stahuje podle rozvrhu (`every` minut, `offset`), mezitím je převezme
// z posledního uloženého stavu – kvůli limitu 50 požadavků ven a CPU na jeden běh Workeru.

import { fetchJson } from "./http.js";

/** Krátký stabilní hash (FNV-1a) pro složené klíče. */
export function hashKey(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** „Choceradská, 3216/42, Záběhlice“ / „Janského 469/8“ -> {s: ulice, cp, co} */
export function parseHouse(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  let m = /^(.+?),?\s+(\d+)(?:\/(\d+[a-zA-Z]?))?(?:,.*)?$/.exec(t);
  if (!m) m = /^(.+?),\s*(\d+)(?:\/(\d+[a-zA-Z]?))?/.exec(t);
  return m ? { s: m[1].replace(/,$/, "").trim(), cp: m[2], co: m[3] || null } : { s: t || null, cp: null, co: null };
}

const centroidOf = (pts) =>
  pts.length ? [pts.reduce((a, p) => a + p.lat, 0) / pts.length, pts.reduce((a, p) => a + p.lon, 0) / pts.length] : [null, null];

/** Místní čas ze zdroje „2026-12-02T08:00:00“ -> „2026-12-02T08:00“. */
const localTime = (s) => (s ? String(s).slice(0, 16) : null);

// ---------- teplo: Veolia Energie (vč. Pražské teplárenské, OLTERM) ----------

export const VECR_URL = "https://udalosti.vecr.cz/udalosti/vyluky";
const VECR_WEB = "https://udalosti.vecr.cz/udalosti/";

/** GeoJSON Veolie Energie -> Outage[] (seskupeno podle události `fid`). */
export function parseVecr(gj) {
  const groups = new Map();
  for (const f of gj.features || []) {
    const fid = f.fid || f.id || f.properties?.ID;
    if (!fid) continue;
    if (!groups.has(fid)) groups.set(fid, []);
    groups.get(fid).push(f);
  }
  const out = [];
  for (const feats of groups.values()) {
    const p = feats[0].properties || {};
    const addresses = [];
    let centroid = null;
    for (const f of feats) {
      const q = f.properties || {};
      const g = f.geometry;
      if (q.FORMAT === "C" && g?.type === "Point") centroid = [g.coordinates[1], g.coordinates[0]];
      if (q.FORMAT === "S") {
        const h = parseHouse(q.OM_ADRESY || q.ULICE);
        const a = { t: q.OM_ADRESY || q.ULICE || "", s: h.s || q.ULICE || null, cp: h.cp, co: h.co };
        if (g?.type === "Point") Object.assign(a, { lat: g.coordinates[1], lon: g.coordinates[0] });
        if (!addresses.some((x) => x.t === a.t)) addresses.push(a);
      }
    }
    if (!centroid) centroid = centroidOf(addresses.filter((a) => typeof a.lat === "number"));
    const oms = feats.map((f) => f.properties?.OM_CISLO).filter(Boolean).sort();
    const porucha = /porucha|havári/i.test(p.TYP_UDALOSTI || "");
    // klíč: firma + první odběrné místo + den začátku (fid se může při přegenerování měnit)
    const key = hashKey(`${p.SPOLECNOST}|${oms[0] || p.ULICE}|${String(p.ZAHAJENI || "").slice(0, 10)}`);
    const streets = [...new Set(addresses.map((a) => a.s).filter(Boolean))];
    const town = p.MESTO || null;
    out.push({
      uid: `vecr:${key}`,
      provider: /pražská teplárenská/i.test(p.SPOLECNOST || "") ? "ptas" : "vecr",
      src: "vecr",
      utility: "teplo",
      kind: porucha ? "porucha" : "planovana",
      status: p.TYP === "Prob" ? "probiha" : "planovana",
      place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), [town, p.LOKALITA].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
      obec: town,
      castObce: p.LOKALITA || null,
      mestskaCast: null,
      streets,
      addressesCount: addresses.length,
      addresses,
      lat: centroid[0],
      lon: centroid[1],
      start: localTime(p.ZAHAJENI),
      endEst: localTime(p.UKONCENI),
      relief: null,
      description: [p.OMEZENI, p.POPIS].filter(Boolean).join(" – ") || null,
      subUtility: /teplá voda/i.test(p.OMEZENI || "") && !/teplo a/i.test(p.OMEZENI || "") ? "tepla-voda" : "teplo",
      company: p.SPOLECNOST || null,
      sourceUrl: VECR_WEB,
    });
  }
  return out;
}

export async function loadVecr() {
  return parseVecr(await fetchJson(VECR_URL, { timeoutMs: 15000 }));
}

// ---------- registr zdrojů ----------

/**
 * Zdroje mimo mapu Veolie. every/offset v minutách (cron běží každé 2 minuty, takže
 * offset musí být sudý). load(ctx) -> Outage[].
 */
export const SOURCES = [
  { key: "vecr", name: "Veolia Energie (teplo)", utility: "teplo", providers: ["vecr", "ptas"], every: 10, offset: 2, load: loadVecr, url: VECR_WEB },
];

/** Má se zdroj v tomto běhu cronu stáhnout? */
export function isDue(src, minute, prevMeta, now = Date.now()) {
  if (!prevMeta?.fetchedAt) return true;
  if (now - Date.parse(prevMeta.fetchedAt) > src.every * 2 * 60 * 1000) return true; // dlouho nestaženo
  return minute % src.every === src.offset % src.every;
}

/**
 * Stáhne zdroje, které jsou na řadě; ostatní převezme z minulého stavu (prev = data.extra ze snapshotu).
 * Vrací {outages, meta: {[key]: {ok, fetchedAt, count, error?, reused?}}}.
 */
export async function loadSources({ minute = new Date().getUTCMinutes(), prev = null, force = false, ctx = {} } = {}) {
  const meta = {};
  const outages = [];
  await Promise.all(
    SOURCES.map(async (src) => {
      const prevMeta = prev?.meta?.[src.key];
      const prevList = (prev?.outages || []).filter((o) => o.src === src.key);
      if (!force && prevMeta?.ok && !isDue(src, minute, prevMeta)) {
        meta[src.key] = { ...prevMeta, reused: true };
        outages.push(...prevList);
        return;
      }
      try {
        const list = await src.load(ctx);
        list.forEach((o) => (o.src = src.key));
        meta[src.key] = { ok: true, fetchedAt: new Date().toISOString(), count: list.length, name: src.name, url: src.url };
        outages.push(...list);
      } catch (err) {
        // nepovedlo se – necháme minulá data (pokud jsou), ať výpadky „neskončí“ kvůli chybě zdroje
        meta[src.key] = { ok: false, error: String(err.message || err), name: src.name, url: src.url, fetchedAt: prevMeta?.fetchedAt || null };
        outages.push(...prevList);
        console.log(JSON.stringify({ source: src.key, error: meta[src.key].error }));
      }
    }),
  );
  return { outages, meta };
}
