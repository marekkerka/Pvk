// Naplnění zásobníků plynu v ČR z GIE AGSI+ (průzkum 10. 12. 2026, docs/zdroje.md). Data jsou za plynárenský den
// a GIE je zveřejňuje večer, revize ráno – stahujeme dvakrát denně v AI cronu (3 požadavky), výsledek v meta `gasStorage`.
// Podmínka GIE: uvést zdroj („GIE AGSI+“), jinak může klíč zablokovat. Klíč je v secretu AGSI_API_KEY.

import { fetchJson } from "./http.js";

export const AGSI_URL = "https://agsi.gie.eu/api";
// nečíselná hodnota („n/a“) není měření (review 14. 12.: NaN prošlo filtrem `!= null`); 0 je platná hodnota
const num = (x) => {
  if (x == null || x === "") return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
const pct = (x) => {
  const n = num(x);
  return n != null && n >= 0 && n <= 100 ? n : null;
};
const dayShift = (iso, days) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 864e5).toISOString().slice(0, 10);

/** Odpovědi AGSI (posledních 8 dní a stejný den loni) -> {date, full, weekAgoFull, lastYearFull, trend, withdrawal, injection, consumptionFull} */
export function summarizeAgsi(recent, lastYear, lyDate = null) {
  const rows = (recent?.data || []).filter((r) => pct(r.full) != null).sort((a, b) => b.gasDayStart.localeCompare(a.gasDayStart));
  const d = rows[0];
  if (!d) return null;
  const week = rows.find((r) => r.gasDayStart <= dayShift(d.gasDayStart, -7));
  // jen záznam přesně za loňské datum – dotaz „date=“ vracel o den posunutý údaj (80,4 % místo 80,6 % pro 8. 12. 2025)
  const ly = (lastYear?.data || []).find((r) => pct(r.full) != null && (!lyDate || r.gasDayStart === lyDate));
  return {
    date: d.gasDayStart,
    full: num(d.full),
    weekAgoFull: week ? num(week.full) : null,
    lastYearFull: ly ? num(ly.full) : null,
    trend: num(d.trend), // změna naplnění za den v procentních bodech
    withdrawal: num(d.withdrawal), // GWh/den
    injection: num(d.injection),
    gasInStorageTWh: num(d.gasInStorage),
    capacityTWh: num(d.workingGasVolume),
    consumptionFull: num(d.consumptionFull), // zásoba v % roční spotřeby ČR
  };
}

export async function refreshGasStorage(env, now = new Date(), fetcher = fetchJson) {
  if (!env.AGSI_API_KEY || !env.DB) return { skipped: "bez klíče" };
  const opts = { timeoutMs: 20000, headers: { "x-key": env.AGSI_API_KEY } };
  const recent = await fetcher(`${AGSI_URL}?country=cz&size=8`, opts);
  const last = recent?.data?.[0]?.gasDayStart;
  // stejné kalendářní datum loni (jako podstránka historie)
  const lyDate = last ? `${Number(last.slice(0, 4)) - 1}${last.slice(4)}` : null;
  const lastYear = lyDate ? await fetcher(`${AGSI_URL}?country=cz&from=${dayShift(lyDate, -1)}&to=${dayShift(lyDate, 1)}`, opts).catch(() => null) : null;
  const s = summarizeAgsi(recent, lastYear, lyDate);
  if (!s) return { error: recent?.message || "prázdná odpověď" };
  // loňský den z uložené historie (stejná data GIE) – dotaz from/to na jeden den vrátil 10. 12. prázdno a stránka přišla o „loni“
  if (s.lastYearFull == null && lyDate) {
    const hist = await loadGasHistory(env.DB);
    const hit = (hist?.days || []).find(([d]) => d === lyDate);
    if (hit) s.lastYearFull = hit[1];
  }
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('gasStorage', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v")
    .bind(JSON.stringify({ ...s, fetchedAt: now.toISOString() }))
    .run();
  return { date: s.date, full: s.full };
}

export async function loadGasStorage(db) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'gasStorage'").first().catch(() => null);
  try {
    return row ? JSON.parse(row.v) : null;
  } catch {
    return null;
  }
}

/** Topná sezóna (říjen–duben): jen tehdy má číslo pro lidi smysl. */
export const heatingSeason = (now = new Date()) => {
  const m = now.getUTCMonth() + 1;
  return m >= 10 || m <= 4;
};

// ---------- historie naplnění (podstránka /statistiky/zasobniky-plynu) ----------
// meta `gasHistory` = {updatedAt, days: [["YYYY-MM-DD", full %], …]} vzestupně. Poprvé se doplní 3 roky zpět (stránky po 300
// dnech, nejvýš 6 požadavků), potom jen posledních pár dní (opravy GIE) při každém denním stažení.
const HISTORY_YEARS = 3;
const HISTORY_PAGES = 6;

export function mergeHistory(old, rows) {
  const map = new Map((old || []).map(([d, f]) => [d, f]));
  for (const r of rows || []) {
    const f = pct(r.full);
    if (r.gasDayStart && f != null) map.set(r.gasDayStart, f);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

export async function refreshGasHistory(env, now = new Date(), fetcher = fetchJson) {
  if (!env.AGSI_API_KEY || !env.DB) return { skipped: "bez klíče" };
  const old = await loadGasHistory(env.DB);
  const today = now.toISOString().slice(0, 10);
  const last = old?.days?.length ? old.days[old.days.length - 1][0] : null;
  const from = last ? dayShift(last, -7) : `${now.getUTCFullYear() - HISTORY_YEARS}-01-01`;
  const opts = { timeoutMs: 20000, headers: { "x-key": env.AGSI_API_KEY } };
  let rows = [];
  let page = 1;
  for (; page <= HISTORY_PAGES; page++) {
    const r = await fetcher(`${AGSI_URL}?country=cz&from=${from}&to=${today}&size=300&page=${page}`, opts);
    if (r?.error) return { error: String(r.message || r.error).slice(0, 80) };
    rows = rows.concat(r?.data || []);
    if (!r?.last_page || page >= r.last_page) break;
  }
  const days = mergeHistory(old?.days, rows);
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('gasHistory', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v")
    .bind(JSON.stringify({ updatedAt: now.toISOString(), days }))
    .run();
  return { days: days.length, from, pages: Math.min(page, HISTORY_PAGES) };
}

export async function loadGasHistory(db) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'gasHistory'").first().catch(() => null);
  try {
    return row ? JSON.parse(row.v) : null;
  } catch {
    return null;
  }
}
