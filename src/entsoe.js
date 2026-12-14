// Elektřina v Česku teď: spotřeba, výroba podle zdrojů a fyzické toky přes hranice z ENTSO-E Transparency Platform
// (ADR 0039). REST API s tokenem (secret `ENTSOE_TOKEN`), XML IEC 62325; AI cron stahuje jednou za 30 minut posledních ~25 h
// v mřížce po 15 minutách a ukládá do D1 meta `entsoe`. Token je v URL dotazu – do logů a chyb se nesmí dostat.

import { fetchText } from "./http.js";

const API = "https://web-api.tp.entsoe.eu/api";
export const CZ = "10YCZ-CEPS-----N";
/** Sousední soustavy na hranicích ČR (fyzické toky se vykazují po regulačních oblastech). */
export const NEIGHBOURS = [
  { key: "DE50", eic: "10YDE-VE-------2", cs: "Německo (50Hertz)", en: "Germany (50Hertz)" },
  { key: "DETT", eic: "10YDE-EON------1", cs: "Německo (TenneT)", en: "Germany (TenneT)" },
  { key: "PL", eic: "10YPL-AREA-----S", cs: "Polsko", en: "Poland" },
  { key: "SK", eic: "10YSK-SEPS-----K", cs: "Slovensko", en: "Slovakia" },
  { key: "AT", eic: "10YAT-APG------L", cs: "Rakousko", en: "Austria" },
];

/** Skupiny zdrojů (kódy psrType ENTSO-E) v pořadí vrstev grafu – pořadí drží barvy rozlišitelné (ADR 0039). */
export const GROUPS = [
  { key: "jadro", cs: "Jádro", en: "Nuclear", psr: ["B14"], clean: true },
  { key: "uhli", cs: "Uhlí", en: "Coal", psr: ["B02", "B03", "B05"] },
  { key: "voda", cs: "Voda", en: "Hydro", psr: ["B10", "B11", "B12"], clean: true },
  { key: "plyn", cs: "Plyn", en: "Gas", psr: ["B04"] },
  { key: "vitr", cs: "Vítr", en: "Wind", psr: ["B18", "B19"], clean: true },
  { key: "slunce", cs: "Slunce", en: "Solar", psr: ["B16"], clean: true },
  { key: "ostatni", cs: "Ostatní", en: "Other", psr: [] },
  { key: "bio", cs: "Biomasa a bioplyn", en: "Biomass and biogas", psr: ["B01", "B15"], clean: true },
];
export const groupOf = (psr) => (GROUPS.find((g) => g.psr.includes(psr)) || GROUPS.find((g) => g.key === "ostatni")).key;

export const STEP_MIN = 15;
const STEP_MS = STEP_MIN * 60e3;
const tag = (s, name) => (new RegExp(`<${name}[^>]*>([^<]*)</${name}>`).exec(s) || [])[1] ?? null;
const ymdhm = (ms) => new Date(ms).toISOString().replace(/[-:T]/g, "").slice(0, 12);

/**
 * XML dokumentu ENTSO-E -> [{psr, inDomain, outDomain, values: Map(časMs -> MW)}] v mřížce 15 minut.
 * Hodinové body se rozloží do čtyř čtvrthodin; křivka A03 vynechává opakované hodnoty – chybějící pozice dostanou
 * předchozí hodnotu. Dokument „Acknowledgement“ (žádná data) = [].
 */
export function parseEntsoe(xml) {
  const out = [];
  for (const ts of String(xml || "").match(/<TimeSeries>[\s\S]*?<\/TimeSeries>/g) || []) {
    const values = new Map();
    for (const per of ts.match(/<Period>[\s\S]*?<\/Period>/g) || []) {
      const start = Date.parse(tag(per, "start"));
      const end = Date.parse(tag(per, "end"));
      const res = /PT(\d+)M/.exec(tag(per, "resolution") || "");
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      if (!res) {
        // P1Y / P1D (instalovaný výkon A71): jedna hodnota za celé období, nerozkládá se
        const q = Number(tag(per.match(/<Point>[\s\S]*?<\/Point>/)?.[0] || "", "quantity"));
        if (Number.isFinite(q)) values.set(start, q);
        continue;
      }
      const stepMs = Number(res[1]) * 60e3;
      const n = Math.round((end - start) / stepMs);
      const pts = new Map();
      for (const p of per.match(/<Point>[\s\S]*?<\/Point>/g) || []) {
        const pos = Number(tag(p, "position"));
        const q = Number(tag(p, "quantity"));
        if (Number.isFinite(pos) && Number.isFinite(q)) pts.set(pos, q);
      }
      const a03 = /A03/.test(tag(ts, "curveType") || "");
      let last = null;
      for (let pos = 1; pos <= n; pos++) {
        let q = pts.get(pos);
        if (q == null && a03) q = last;
        if (q == null) continue;
        last = q;
        const t0 = start + (pos - 1) * stepMs;
        for (let t = t0; t < t0 + stepMs; t += STEP_MS) values.set(t, (values.get(t) || 0) + q);
      }
    }
    const psrRes = /<PowerSystemResources>([\s\S]*?)<\/PowerSystemResources>/.exec(ts)?.[1] || "";
    const unitId = tag(psrRes, "mRID") || tag(ts, "registeredResource.mRID");
    out.push({ psr: tag(ts, "psrType"), unit: unitId ? { id: unitId, name: tag(psrRes, "name") || tag(ts, "registeredResource.name") || null } : null, inDomain: tag(ts, "inBiddingZone_Domain.mRID") || tag(ts, "in_Domain.mRID"), outDomain: tag(ts, "outBiddingZone_Domain.mRID") || tag(ts, "out_Domain.mRID"), values });
  }
  return out;
}

/** Řada v mřížce [from, from + n·15 min) z mapy časů; chybějící = null, MW na celá čísla. */
const onGrid = (map, from, n) => Array.from({ length: n }, (_, i) => (map.has(from + i * STEP_MS) ? Math.round(map.get(from + i * STEP_MS)) : null));
const sumMaps = (maps) => {
  const m = new Map();
  for (const x of maps) for (const [t, v] of x) m.set(t, (m.get(t) || 0) + v);
  return m;
};

/** Výsledky dotazů -> uložený tvar {from, step, n, load, gen: {skupina: [...]}, flows: {soused: {exp, imp}}}. */
export function buildEntsoe({ from, n, load, gen, flows }) {
  const genBy = {};
  for (const s of gen || []) {
    // řady spotřeby (přečerpávací elektrárny při čerpání) mají jen outBiddingZone – do výroby nepatří
    if (s.outDomain && !s.inDomain) continue;
    const g = groupOf(s.psr);
    (genBy[g] ||= []).push(s.values);
  }
  const out = { from: new Date(from).toISOString(), step: STEP_MIN, n, load: onGrid(sumMaps((load || []).map((s) => s.values)), from, n), gen: {}, flows: {} };
  for (const g of GROUPS) if (genBy[g.key]) out.gen[g.key] = onGrid(sumMaps(genBy[g.key]), from, n);
  for (const nb of NEIGHBOURS) {
    const f = flows?.[nb.key];
    if (!f) continue;
    out.flows[nb.key] = { exp: onGrid(sumMaps((f.exp || []).map((s) => s.values)), from, n), imp: onGrid(sumMaps((f.imp || []).map((s) => s.values)), from, n) };
  }
  return out;
}

/** Poslední čtvrthodina, kde je spotřeba i výroba (výroba chodí se zpožděním), a poslední hodnota toků po hranicích. */
export function latest(d) {
  if (!d?.n) return null;
  const genTotal = (i) => {
    let s = 0;
    let any = false;
    for (const v of Object.values(d.gen || {})) if (v[i] != null) [s, any] = [s + v[i], true];
    return any ? s : null;
  };
  let i = d.n - 1;
  while (i >= 0 && (d.load?.[i] == null || genTotal(i) == null)) i--;
  if (i < 0) return null;
  const mix = GROUPS.filter((g) => d.gen?.[g.key]?.[i] != null).map((g) => ({ key: g.key, mw: d.gen[g.key][i] }));
  const gen = genTotal(i);
  const clean = mix.filter((m) => GROUPS.find((g) => g.key === m.key).clean).reduce((s, m) => s + m.mw, 0);
  // toky po hranicích: přednostně poslední čtvrthodina společná všem hranicím s daty (jeden okamžik); souhrnné
  // saldo jen z ní a jen se všemi sousedy – součet hodnot z různých čtvrthodin neodpovídá žádnému okamžiku (review 14. 12.)
  const have = NEIGHBOURS.map((nb) => [nb.key, d.flows?.[nb.key]]).filter(([, f]) => f);
  const ok = (f, j) => f.exp[j] != null && f.imp[j] != null;
  let common = d.n - 1;
  while (common >= 0 && !(have.length && have.every(([, f]) => ok(f, common)))) common--;
  const borders = [];
  for (const [key, f] of have) {
    let j = common;
    if (j < 0) for (j = d.n - 1; j >= 0 && !ok(f, j); j--);
    if (j >= 0) borders.push({ key, at: Date.parse(d.from) + j * STEP_MS, exp: f.exp[j], imp: f.imp[j], net: f.exp[j] - f.imp[j] });
  }
  const netFlows = common >= 0 && have.length === NEIGHBOURS.length ? borders.reduce((s, b) => s + b.net, 0) : null;
  return { at: Date.parse(d.from) + i * STEP_MS, index: i, load: d.load[i], gen, balance: gen - d.load[i], mix, cleanShare: gen ? clean / gen : null, borders, netFlows, netFlowsAt: netFlows == null ? null : Date.parse(d.from) + common * STEP_MS };
}

/** Řady A73 -> {idBloku: {name, psr, mw, at}} s poslední hodnotou každého bloku. */
export function lastByUnit(series) {
  const out = {};
  for (const s of series || []) {
    if (!s.unit?.id || !s.values.size) continue;
    const t = Math.max(...s.values.keys());
    const prev = out[s.unit.id];
    if (!prev || Date.parse(prev.at) <= t) out[s.unit.id] = { name: s.unit.name, psr: s.psr, mw: Math.round(s.values.get(t)), at: new Date(t).toISOString() };
  }
  return out;
}

/**
 * Seznam výrobních bloků nad 100 MW s instalovaným výkonem (A71, ročně) – jednou za týden do meta `entsoeUnits`.
 * Ze seznamu se skládá mapa elektráren (polohy v src/power-plants.js).
 */
export async function refreshEntsoeUnits(env, now = new Date(), fetcher = fetchText) {
  if (!env.DB || !env.ENTSOE_TOKEN) return { skipped: "bez DB nebo tokenu" };
  const old = await env.DB.prepare("SELECT v FROM meta WHERE k = 'entsoeUnits'").first().catch(() => null);
  const prev = old ? JSON.parse(old.v) : null;
  if (prev && now.getTime() - Date.parse(prev.fetchedAt) < 7 * 864e5) return { unchanged: prev.units.length };
  const y = now.getUTCFullYear();
  const series = await query(env, { documentType: "A71", processType: "A33", in_Domain: CZ, periodStart: `${y - 1}12312300`, periodEnd: `${y}12312300` }, fetcher);
  const units = series.filter((s) => s.unit?.id).map((s) => ({ id: s.unit.id, name: s.unit.name, psr: s.psr, mw: Math.round(Math.max(...s.values.values(), 0)) }));
  if (!units.length) return { error: "A71 bez bloků" };
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('entsoeUnits', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify({ fetchedAt: now.toISOString(), year: y, units })).run();
  return { units: units.length };
}

export async function loadEntsoeUnits(db) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'entsoeUnits'").first().catch(() => null);
  try {
    return row ? JSON.parse(row.v) : null;
  } catch {
    return null;
  }
}

/** Jeden dotaz na API; chyba bez URL (token) – jen typ dokumentu a důvod. */
async function query(env, params, fetcher) {
  const qs = new URLSearchParams({ securityToken: env.ENTSOE_TOKEN, ...params });
  try {
    const xml = await fetcher(`${API}?${qs}`, { timeoutMs: 20000, accept: "application/xml,text/xml" });
    if (/Acknowledgement_MarketDocument/.test(xml)) return [];
    return parseEntsoe(xml);
  } catch (err) {
    throw new Error(`ENTSO-E ${params.documentType}: ${String(err.message || err).split(env.ENTSOE_TOKEN).join("***").replace(/https?:\/\/\S+/g, "").trim().slice(0, 80)}`);
  }
}

/** AI cron: posledních 25 h (od celé hodiny) po 15 minutách – spotřeba, výroba podle zdrojů, toky na 5 hranicích. */
export async function refreshEntsoe(env, now = new Date(), fetcher = fetchText) {
  if (!env.DB) return { skipped: "bez DB" };
  if (!env.ENTSOE_TOKEN) return { skipped: "bez tokenu" };
  const end = Math.floor(now.getTime() / 3600e3) * 3600e3 + 3600e3;
  const from = end - 25 * 3600e3;
  const n = (end - from) / STEP_MS;
  const period = { periodStart: ymdhm(from), periodEnd: ymdhm(end) };
  const errors = [];
  const safe = (p) => query(env, { ...period, ...p }, fetcher).catch((err) => (errors.push(err.message), null));
  const [load, gen] = await Promise.all([
    safe({ documentType: "A65", processType: "A16", outBiddingZone_Domain: CZ }),
    safe({ documentType: "A75", processType: "A16", in_Domain: CZ }),
  ]);
  // výkon jednotlivých bloků nad 100 MW (A73) – posledních 24 h (víc než den API odmítne s HTTP 400), z každého bloku
  // poslední hodnota (11. 12.: za poslední 3 h ENTSO-E pro ČR nevrátilo nic – bloky se zveřejňují se zpožděním)
  const unitsLive = safe({ documentType: "A73", processType: "A16", in_Domain: CZ, periodStart: ymdhm(end - 24 * 3600e3), periodEnd: ymdhm(end) });
  const flows = {};
  await Promise.all(
    NEIGHBOURS.map(async (nb) => {
      const [exp, imp] = await Promise.all([safe({ documentType: "A11", in_Domain: nb.eic, out_Domain: CZ }), safe({ documentType: "A11", in_Domain: CZ, out_Domain: nb.eic })]);
      if (exp && imp) flows[nb.key] = { exp, imp };
    }),
  );
  if (!load?.length && !gen?.length) return { error: errors[0] || "ENTSO-E bez dat" };
  const data = buildEntsoe({ from, n, load, gen, flows });
  data.units = lastByUnit(await unitsLive);
  let probe;
  if (!Object.keys(data.units).length) {
    // výkon bloků se zpožděním: poslední den, který ENTSO-E pro ČR už má (stránka ukáže datum místo „teď“)
    probe = await probeA73(env, now, end, fetcher).catch((err) => ({ error: String(err.message || err).slice(0, 80) }));
    if (probe?.lag) {
      data.units = probe.found || lastByUnit(await query(env, a73Window(end, probe.lag), fetcher).catch(() => []));
      if (Object.keys(data.units).length) data.unitsDelayed = true;
    }
  }
  // stará data se nepřepíšou horšími: když dnes spotřeba nebo výroba chybí, necháme poslední úplný stav
  const fresh = latest(data);
  if (!fresh) return { error: errors[0] || "ENTSO-E bez úplné čtvrthodiny" };
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('entsoe', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v")
    .bind(JSON.stringify({ fetchedAt: now.toISOString(), ...data }))
    .run();
  return { at: new Date(fresh.at).toISOString(), load: fresh.load, gen: fresh.gen, borders: fresh.borders.length, units: Object.keys(data.units).length, unitsAt: Object.values(data.units).map((u) => u.at).sort().pop(), a73probe: probe ? { ...probe, found: undefined } : undefined, errors: errors.length ? errors.slice(0, 2) : undefined };
}

/**
 * Bloky (A73) za posledních 24 h pro ČR chodí prázdné, starší dny ano (14. 12.: 7. 12. = 39 bloků) – ČEPS je
 * posílá se zpožděním. Jednou denně najít nejmenší zpoždění `lag` (dny: okno [end − (lag+1) d, end − lag d]),
 * nejvýš 6 dotazů; výsledek v meta `entsoeA73probe`. Vrací {lag, …} nebo null (dnes už hledáno / nic).
 */
export async function probeA73(env, now, end, fetcher) {
  const old = await env.DB.prepare("SELECT v FROM meta WHERE k = 'entsoeA73probe'").first().catch(() => null);
  const prev = old ? JSON.parse(old.v) : null;
  if (prev && now.getTime() - Date.parse(prev.fetchedAt) < 864e5) return prev.lag ? prev : null;
  let rec = { fetchedAt: now.toISOString(), lag: null };
  let found = null;
  for (let lag = 1; lag <= 6; lag++) {
    const units = lastByUnit(await query(env, a73Window(end, lag), fetcher));
    if (!Object.keys(units).length) continue;
    rec = { fetchedAt: now.toISOString(), lag, units: Object.keys(units).length, lastAt: Object.values(units).map((u) => u.at).sort().pop() };
    found = units;
    break;
  }
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('entsoeA73probe', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(rec)).run();
  // bloky z nalezeného dne rovnou vrátit – druhý stejný dotaz v témže běhu 14. 12. nevrátil nic (limit API?)
  return rec.lag ? { ...rec, found } : null;
}
const a73Window = (end, lag) => ({ documentType: "A73", processType: "A16", in_Domain: CZ, periodStart: ymdhm(end - (lag + 1) * 864e5), periodEnd: ymdhm(end - lag * 864e5) });

export async function loadEntsoe(db) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'entsoe'").first().catch(() => null);
  try {
    return row ? JSON.parse(row.v) : null;
  } catch {
    return null;
  }
}
