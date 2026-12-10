// Hodinové ceny elektřiny z denního trhu OTE (Operátor trhu s elektřinou) pro kartu „Kdy zítra nejlevněji“ ve Statistikách
// (průzkum 10. 12. 2026, docs/zdroje.md, ADR 0037). OTE zveřejňuje výsledky denního trhu kolem 13:00 na další den; JSON grafu
// `pw-data/chart-data/01` bez klíče, robots.txt povoluje. Podmínka: uvést zdroj „OTE, a.s.“.

import { fetchJson } from "./http.js";

export const OTE_WEB = "https://www.ote-cr.cz/cs/kratkodobe-trhy/elektrina/denni-trh";
export const oteUrl = (day) => `https://www.ote-cr.cz/pw-data/chart-data/01?report_date=${day}&time_resolution=PT60M&language=cs`;

/** JSON grafu OTE -> [24 cen v EUR/MWh] nebo null (den ještě není zveřejněný). */
export function parseOteChart(j) {
  const line = (j?.data?.dataLine || []).find((l) => /cena/i.test(l.title || ""));
  const pts = (line?.point || []).map((p) => [Number(p.x), Number(p.y)]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pts.length < 23) return null; // přechod na letní čas má 23 hodin, na zimní 25
  return pts.sort((a, b) => a[0] - b[0]).map(([, y]) => Math.round(y * 100) / 100);
}

/** Nejlevnější a nejdražší hodina („3–4 h“ = index 3). */
export function cheapest(prices) {
  let lo = 0;
  let hi = 0;
  prices.forEach((p, i) => {
    if (p < prices[lo]) lo = i;
    if (p > prices[hi]) hi = i;
  });
  return { lo, hi, min: prices[lo], max: prices[hi], avg: Math.round((prices.reduce((s, p) => s + p, 0) / prices.length) * 100) / 100 };
}

const pragueDay = (d, plus = 0) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date(d.getTime() + plus * 864e5));

/** AI cron: zítřejší ceny (po zveřejnění), dokud je nemáme; dnešní jako záloha. */
export async function refreshOtePrices(env, now = new Date(), fetcher = fetchJson) {
  if (!env.DB) return { skipped: "bez DB" };
  const old = await loadOtePrices(env.DB);
  const tomorrow = pragueDay(now, 1);
  if (old?.days?.[tomorrow]) return { unchanged: tomorrow };
  const days = {};
  for (const day of [pragueDay(now), tomorrow]) {
    if (old?.days?.[day]) {
      days[day] = old.days[day];
      continue;
    }
    const prices = parseOteChart(await fetcher(oteUrl(day), { timeoutMs: 15000 }).catch(() => null));
    if (prices) days[day] = prices;
  }
  if (!Object.keys(days).length) return { error: "OTE bez dat" };
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('otePrices', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v")
    .bind(JSON.stringify({ fetchedAt: now.toISOString(), days }))
    .run();
  return { days: Object.keys(days) };
}

export async function loadOtePrices(db) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'otePrices'").first().catch(() => null);
  try {
    return row ? JSON.parse(row.v) : null;
  } catch {
    return null;
  }
}

/** Den k zobrazení: zítřek, je-li zveřejněný, jinak dnešek. */
export function pickDay(ote, now = new Date()) {
  const t = pragueDay(now, 1);
  const d = pragueDay(now);
  if (ote?.days?.[t]) return { day: t, tomorrow: true, prices: ote.days[t] };
  if (ote?.days?.[d]) return { day: d, tomorrow: false, prices: ote.days[d] };
  return null;
}
