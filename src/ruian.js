// Adresy z celé ČR: veřejná vyhledávací služba ČÚZK nad daty RÚIAN (ArcGIS GeocodeSOE).
// S daty Veolie adresu spárujeme podle polohy a čísla popisného: v okolí bodu z RÚIAN hledáme
// ve vrstvě c_adresa adresu se stejným č. p. – její název („Dykova 2, Praha“, „Lešetice, 41“)
// pak přesně odpovídá adresám v událostech WFS.

import { fetchJson } from "./http.js";
import { addressesNear } from "./wfs.js";

/** Číslo popisné a orientační z textu RÚIAN: „Dykova 959/2, …“ -> {cp:"959", co:"2"}, „č.p. 41, …“ -> {cp:"41"}. */
export function houseNumbers(text) {
  const first = String(text).split(",")[0];
  const m = /(\d+)(?:\/(\d+[a-zA-Z]?))?\s*$/.exec(first);
  return m ? { cp: m[1], co: m[2] || null } : {};
}

/** Adresa z vrstvy Veolie, která odpovídá adrese z RÚIAN (stejné č. p., do 40 m). */
export async function veoliaMatch(lat, lon, text) {
  const { cp, co } = houseNumbers(text);
  const near = await addressesNear(lat, lon);
  const same = near.find((a) => cp && String(a.cp) === cp && (!co || !a.co || String(a.co) === co) && a.dist <= 40);
  return { match: same || null, covered: near.some((a) => a.dist <= 80) };
}

const SOE = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer/exts/GeocodeSOE";

/** Našeptávač: [{nazev, key}] – jen adresní místa. */
export async function suggestAddresses(q, limit = 10) {
  const p = new URLSearchParams({ text: q, f: "json", maxSuggestions: String(limit) });
  const r = await fetchJson(`${SOE}/suggest?${p}`, { timeoutMs: 6000 });
  const list = (r.suggestions || []).filter((s) => s.type === "AdresniMisto" && /^1_\d+$/.test(s.magicKey)).map((s) => ({ nazev: s.text, key: s.magicKey }));
  return rankByHouseNumber(list, q);
}

/**
 * „Nálepkova 70“ myslí obvykle číslo orientační (na tabulce u dveří): adresy s č. o. 70
 * (nebo jen č. p. 70 bez č. o.) dáme před „Nálepkova 70/71“ (č. p. 70, č. o. 71).
 */
export function rankByHouseNumber(list, q) {
  const n = /\p{L}[\p{L}.\s-]*\s(\d+[a-zA-Z]?)\b/u.exec(String(q))?.[1]?.toLowerCase();
  if (!n) return list;
  const rank = (s) => {
    const m = /\s(\d+)(?:\/(\d+[a-zA-Z]?))?\s*(?:,|$)/.exec(String(s.nazev).split(",")[0] + ",");
    if (!m) return 2;
    const cp = m[1].toLowerCase();
    const co = m[2]?.toLowerCase();
    if (co === n || (!co && cp === n)) return 0;
    return cp === n ? 1 : 2;
  };
  return list
    .map((s, i) => ({ s, i, r: rank(s) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.s);
}

/** „Bellušova 1867/50, Stodůlky, 15500 Praha 5“ -> „Bellušova 50, Praha 5“ (kratší popisek). */
export function shortLabel(text) {
  const parts = String(text).split(",").map((s) => s.trim());
  const first = parts[0].replace(/(\d+)\/(\d+\w?)$/, "$2").replace(/^č\.p\.\s*/, "č. p. ");
  const city = (parts[parts.length - 1] || "").replace(/^\d{5}\s*/, "");
  return parts.length > 1 ? `${first}, ${city}` : first;
}

/**
 * Souřadnice adresy z našeptávače. Když adresa leží v oblasti, kterou pokrývá mapa Veolie,
 * vrací `nazev` ve tvaru jejich dat („Dykova 2, Praha“, „Lešetice, 41“).
 * -> {nazev, label, plna, lat, lon, veolia}
 */
export async function resolveSuggestion(key, text) {
  if (!/^1_\d+$/.test(key)) return null;
  const p = new URLSearchParams({ magicKey: key, SingleLine: text || "", f: "json", outSR: "4326", maxLocations: "1" });
  const r = await fetchJson(`${SOE}/findAddressCandidates?${p}`, { timeoutMs: 6000 });
  const c = (r.candidates || [])[0];
  if (!c) return null;
  const full = c.address || text;
  const lat = c.location.y;
  const lon = c.location.x;
  const v = await veoliaMatch(lat, lon, full).catch(() => ({ match: null, covered: false }));
  return {
    nazev: v.match?.nazev || full,
    label: shortLabel(full),
    plna: full,
    lat,
    lon,
    // pokrytí (máme pro oblast data?) doplní index.js podle historie událostí – vrstva adres sahá dál
    veolia: Boolean(v.match || v.covered),
  };
}

/** Volný text („Masarykova 12 Brno“) -> nejlepší adresa (pro API a agenty). */
export async function findAddress(q) {
  const s = (await suggestAddresses(q, 3))[0];
  return s ? resolveSuggestion(s.key, s.nazev) : null;
}
