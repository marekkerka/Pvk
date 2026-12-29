// Stav zdrojů dat na jednom místě (ADR 0049).
//
// Zdroje mají historicky tři jmenné prostory: kód mapy Veolie (`zdroj`: PVK, SVAS, SCVK…), poskytovatel ve výpadku
// (`provider`: veolia-svas, vakhod, cezd, ptas…) a klíč registru (`src` / klíč SOURCES: svash, hod, cez, vecr…).
// Web, API, upozornění i zdraví webu se dřív ptaly každé jinak – a u mapy Veolie podle jednoho souhrnného stavu
// `sources.events` pro celou ČR. Tady se vše převede na jeden klíč a stav se počítá stejně pro každý zdroj.

import { SOURCES } from "./sources.js";
import { ZDROJE, EXTRA_WFS } from "./wfs.js";

/** Kódy zdrojů mapy Veolie a vodáren se stejným serverem (SčVK, Vodárna Plzeň). */
export const WFS_KEYS = new Set([...ZDROJE, ...EXTRA_WFS.map((x) => x.zdroj)]);
const SOURCE_KEYS = new Set(SOURCES.map((s) => s.key));
// poskytovatel -> klíč zdroje (první vlastní zdroj; úřední desky jen jako poslední možnost, nesou výpadky mnoha poskytovatelů)
const BY_PROVIDER = new Map();
for (const s of [...SOURCES.filter((x) => x.key !== "desky"), ...SOURCES.filter((x) => x.key === "desky")])
  for (const p of s.providers || []) if (!BY_PROVIDER.has(p)) BY_PROVIDER.set(p, s.key);

/** Kód mapy Veolie, poskytovatel nebo klíč zdroje -> jeden klíč zdroje (kód mapy, nebo klíč SOURCES). */
export function sourceKey(x) {
  if (!x) return null;
  const s = String(x);
  if (WFS_KEYS.has(s)) return s;
  if (SOURCE_KEYS.has(s)) return s;
  // výpadky mapy Veolie v evidenci: provider „veolia-svas“ -> SVAS, „pvk“ -> PVK
  const up = s.replace(/^veolia-/, "").toUpperCase();
  if (WFS_KEYS.has(up) && (s.startsWith("veolia-") || s === "pvk")) return up;
  return BY_PROVIDER.get(s) || s;
}

/**
 * Stav jednoho zdroje: „aktualni“ (v tomto běhu načteno), „zastarala“ (nenačteno, ukazujeme poslední stav),
 * „nedostupna“ (nenačteno a nemáme nic), null = o zdroji nic nevíme (neznámý klíč).
 */
export function sourceState(data, key) {
  const k = sourceKey(key);
  if (!k) return null;
  if (WFS_KEYS.has(k)) {
    const ev = data?.sources?.events;
    if (!ev?.ok) return "nedostupna";
    if ((ev.failed || []).includes(k)) return (ev.carried || []).includes(k) ? "zastarala" : "nedostupna";
    return ev.archived || ev.stale ? "zastarala" : "aktualni";
  }
  const m = data?.extra?.meta?.[k];
  if (!m) return null;
  if (m.ok === false) return m.fetchedAt ? "zastarala" : "nedostupna";
  return "aktualni";
}

/** Zdroj teď neodpovídá (pro kartu adresy a zdraví webu): zastaralá nebo nedostupná data. */
export const sourceDown = (data, key) => {
  const st = sourceState(data, key);
  return st === "zastarala" || st === "nedostupna";
};
