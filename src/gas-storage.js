// Naplnění zásobníků plynu v ČR z GIE AGSI+ (průzkum 10. 12. 2026, docs/zdroje.md). Data jsou za plynárenský den
// a GIE je zveřejňuje večer, revize ráno – stahujeme dvakrát denně v AI cronu (3 požadavky), výsledek v meta `gasStorage`.
// Podmínka GIE: uvést zdroj („GIE AGSI+“), jinak může klíč zablokovat. Klíč je v secretu AGSI_API_KEY.

import { fetchJson } from "./http.js";

export const AGSI_URL = "https://agsi.gie.eu/api";
const num = (x) => (x == null || x === "" || x === "-" ? null : Number(x));
const dayShift = (iso, days) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 864e5).toISOString().slice(0, 10);

/** Odpovědi AGSI (posledních 8 dní a stejný den loni) -> {date, full, weekAgoFull, lastYearFull, trend, withdrawal, injection, consumptionFull} */
export function summarizeAgsi(recent, lastYear) {
  const rows = (recent?.data || []).filter((r) => num(r.full) != null).sort((a, b) => b.gasDayStart.localeCompare(a.gasDayStart));
  const d = rows[0];
  if (!d) return null;
  const week = rows.find((r) => r.gasDayStart <= dayShift(d.gasDayStart, -7));
  const ly = (lastYear?.data || []).find((r) => num(r.full) != null);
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
  const lastYear = last ? await fetcher(`${AGSI_URL}?country=cz&date=${dayShift(last, -364)}`, opts).catch(() => null) : null;
  const s = summarizeAgsi(recent, lastYear);
  if (!s) return { error: recent?.message || "prázdná odpověď" };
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
