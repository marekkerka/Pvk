// Hodinový test rychlosti základních funkcí webu (ADR 0046): našeptávač, výběr adresy a „Moje poloha“
// stejnou cestou jako návštěvník (bez paměťové cache). Hlídač zdrojů ví, že nejde dodavatel – tenhle test
// pozná, že na něj čeká web (29. 12.: výběr adresy 15 s při výpadku mapy Veolie, zjištěno náhodou).
// Výsledek v D1 meta „rychlost“; /api/health ho ukazuje a nad limitem hlásí problém „web“.

import { suggestAddresses } from "./ruian.js";

/** Nad tímto časem (ms) je funkce pro návštěvníka pomalá. */
export const SLOW_MS = 2000;
/** Starší výsledek testu se už nehlásí (cron možná neběží – to hlídá lastCron). */
export const RESULT_MAX_AGE = 3 * 3600 * 1000;

// pevné body: adresa v Praze (pokrývá ji mapa Veolie i RÚIAN)
const DOTAZ = "Dykova 10, Praha";
const BOD = { lat: 50.07612, lon: 14.452 };

async function timed(fn) {
  const t0 = Date.now();
  try {
    const v = await fn();
    return { ms: Date.now() - t0, ok: Boolean(v) };
  } catch (err) {
    return { ms: Date.now() - t0, ok: false, error: String(err?.message || err).slice(0, 120) };
  }
}

/** -> {at, hledani, adresa, poloha}; každá položka {ms, ok, error?}. */
export async function runSelfTest(env, { lookupAddress, lookupPosition, suggest = suggestAddresses, now = Date.now() } = {}) {
  let first = null;
  const hledani = await timed(async () => (first = (await suggest(DOTAZ, 3))[0]));
  const adresa = first ? await timed(() => lookupAddress(first.key, first.nazev)) : { ms: 0, ok: false, error: "bez výsledku hledání" };
  const poloha = await timed(() => lookupPosition(BOD.lat, BOD.lon));
  const r = { at: new Date(now).toISOString(), hledani, adresa, poloha };
  if (env?.DB) await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('rychlost', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(r)).run();
  return r;
}

const sec = (ms) => (ms / 1000).toFixed(1).replace(".", ",");

/** Problémy z posledního testu pro /api/health: [{zdroj: "web", proc}]. */
export function selfTestProblems(r, now = Date.now()) {
  if (!r?.at || now - Date.parse(r.at) > RESULT_MAX_AGE) return [];
  const names = { hledani: "hledání adresy", adresa: "výběr adresy", poloha: "„Moje poloha“" };
  const out = [];
  for (const [k, name] of Object.entries(names)) {
    const x = r[k];
    if (!x) continue;
    if (!x.ok) out.push({ zdroj: "web", proc: `${name}: ${x.error || "bez výsledku"} (${sec(x.ms)} s)` });
    else if (x.ms > SLOW_MS) out.push({ zdroj: "web", proc: `${name} trvá ${sec(x.ms)} s` });
  }
  return out;
}
