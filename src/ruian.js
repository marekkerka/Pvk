// Adresy z celé ČR: veřejná vyhledávací služba ČÚZK nad daty RÚIAN (ArcGIS GeocodeSOE).
// Adresa je jen z RÚIAN (kód adresního místa, plná adresa, poloha) a na dodavatelích dat nezávisí (ADR 0047):
// s jejich výpadky se páruje až při porovnání (poloha, číslo domu, ulice – src/notify.js), takže zdroj
// jde přidat nebo vyměnit bez změny uložených adres a odběrů.

import { fetchJson } from "./http.js";

/** Číslo popisné a orientační z textu RÚIAN: „Dykova 959/2, …“ -> {cp:"959", co:"2"}, „č.p. 41, …“ -> {cp:"41"}. */
export function houseNumbers(text) {
  const first = String(text).split(",")[0];
  const m = /(\d+)(?:\/(\d+[a-zA-Z]?))?\s*$/.exec(first);
  return m ? { cp: m[1], co: m[2] || null } : {};
}

const SOE = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer/exts/GeocodeSOE";

/** Našeptávač: [{nazev, key}] – jen adresní místa. */
export async function suggestAddresses(q, limit = 10, fetcher = fetchJson) {
  return (await suggestAll(q, limit, fetcher)).filter((x) => !x.typ);
}

/** RÚIAN typy míst, které našeptávač nabízí kromě adres (obec, část obce): magicKey 12_… a 11_… */
const PLACE = { Obec: "obec", CastObce: "cast" };
export const isPlaceKey = (key) => /^1[12]_\d+$/.test(String(key || ""));

/**
 * Adresy a (s `places`) i obce a části obcí – „Vimperk“ bez ulice dřív nenašel nic. Místa jsou první, nejvýš 4,
 * a jen v dotazu bez čísla (s číslem domu jde o adresu). -> [{nazev, key, typ?: "obec"|"cast"}]
 */
export async function suggestAll(q, limit = 10, fetcher = fetchJson, { places = false } = {}) {
  const p = new URLSearchParams({ text: q, f: "json", maxSuggestions: String(limit) });
  const r = await fetcher(`${SOE}/suggest?${p}`, { timeoutMs: 6000 });
  const sug = r.suggestions || [];
  const list = sug.filter((s) => s.type === "AdresniMisto" && /^1_\d+$/.test(s.magicKey)).map((s) => ({ nazev: s.text, key: s.magicKey }));
  const addrs = rankByHouseNumber(list, q);
  if (!places || /\d/.test(q)) return addrs;
  const seen = new Set();
  const pl = sug
    .filter((s) => PLACE[s.type] && isPlaceKey(s.magicKey) && !seen.has(s.text) && seen.add(s.text))
    .slice(0, 4)
    .map((s) => ({ nazev: s.text, key: s.magicKey, typ: PLACE[s.type] }));
  return [...pl, ...addrs].slice(0, limit);
}

/** Obec / část obce z našeptávače -> {nazev, typ, lat, lon} (střed podle RÚIAN), jinak null. */
export async function resolvePlace(key, text, fetcher = fetchJson) {
  if (!isPlaceKey(key)) return null;
  const p = new URLSearchParams({ magicKey: key, SingleLine: text || "", f: "json", outSR: "4326", maxLocations: "1" });
  const c = ((await fetcher(`${SOE}/findAddressCandidates?${p}`, { timeoutMs: 6000 })).candidates || [])[0];
  if (!c || !Number.isFinite(c.location?.y) || !Number.isFinite(c.location?.x)) return null;
  return { nazev: c.address || String(text || "").replace(/\s*\([^)]*\)$/, ""), typ: key.startsWith("12_") ? "obec" : "cast", lat: c.location.y, lon: c.location.x };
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

/** Kód adresního místa RÚIAN z klíče našeptávače („1_21761507“ -> 21761507). */
export const kodFromKey = (key) => (/^1_(\d+)$/.exec(String(key || "")) || [])[1] * 1 || null;

/** Souřadnice adresy z našeptávače -> {nazev, label, plna, lat, lon, kod}. Jen RÚIAN (ADR 0047). */
export async function resolveSuggestion(key, text, fetcher = fetchJson) {
  if (!/^1_\d+$/.test(key)) return null;
  const p = new URLSearchParams({ magicKey: key, SingleLine: text || "", f: "json", outSR: "4326", maxLocations: "1" });
  const r = await fetcher(`${SOE}/findAddressCandidates?${p}`, { timeoutMs: 6000 });
  const c = (r.candidates || [])[0];
  if (!c) return null;
  const full = c.address || text;
  return { nazev: full, label: shortLabel(full), plna: full, lat: c.location.y, lon: c.location.x, kod: kodFromKey(key) };
}

/**
 * Plná adresa z RÚIAN pro starší odběr, který ji nemá (jen název ve tvaru Veolie „Dykova 10, Praha“
 * s č. o.): kandidát z našeptávače, jehož bod leží do 30 m od uložené polohy. -> text nebo null.
 */
export async function fullAddressNear(nazev, lat, lon, fetcher = fetchJson) {
  const q = String(nazev || "").replace(/,\s*Praha$/, " Praha");
  const p = new URLSearchParams({ text: q, f: "json", maxSuggestions: "5" });
  const s = await fetcher(`${SOE}/suggest?${p}`, { timeoutMs: 6000 });
  const list = (s.suggestions || []).filter((x) => x.type === "AdresniMisto" && /^1_\d+$/.test(x.magicKey)).slice(0, 2);
  for (const x of list) {
    const c = await fetcher(`${SOE}/findAddressCandidates?${new URLSearchParams({ magicKey: x.magicKey, SingleLine: x.text, f: "json", outSR: "4326", maxLocations: "1" })}`, { timeoutMs: 6000 });
    const cand = (c.candidates || [])[0];
    if (!cand) continue;
    const dLat = (cand.location.y - lat) * 111320;
    const dLon = (cand.location.x - lon) * 111320 * Math.cos((lat * Math.PI) / 180);
    if (Math.hypot(dLat, dLon) < 30) return cand.address || x.text;
  }
  return null;
}

const ADRESNI_MISTA = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer/1/query";

/** Nejbližší adresní místo RÚIAN k bodu (do 80 m), jinak null. */
export async function ruianNearest(lat, lon, fetcher = fetchJson) {
  const dLat = 0.00072;
  const dLon = 0.00112;
  const p = new URLSearchParams({
    geometry: [lon - dLon, lat - dLat, lon + dLon, lat + dLat].join(","),
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    outSR: "4326",
    where: "platido IS NULL",
    outFields: "kod,adresa",
    f: "json",
  });
  const r = await fetcher(`${ADRESNI_MISTA}?${p}`, { timeoutMs: 6000 });
  if (!Array.isArray(r?.features)) throw new Error("RÚIAN: adresní místa bez seznamu");
  let best = null;
  for (const f of r.features) {
    const nazev = f.attributes?.adresa;
    if (!nazev || !f.geometry) continue;
    const { x, y } = f.geometry;
    const dist = Math.hypot((y - lat) * 111320, (x - lon) * 111320 * Math.cos((lat * Math.PI) / 180));
    if (dist <= 80 && (!best || dist < best.dist)) best = { nazev, label: shortLabel(nazev), plna: nazev, lat: y, lon: x, kod: f.attributes.kod || null, dist: Math.round(dist) };
  }
  return best;
}

/** „Moje poloha“: nejbližší adresa z RÚIAN (do 80 m), jinak null – stránka pak páruje podle polohy. */
export async function addressAt(lat, lon, { ruian = ruianNearest } = {}) {
  return (await ruian(lat, lon).catch(() => null)) || null;
}

/** Volný text („Masarykova 12 Brno“) -> nejlepší adresa (pro API a agenty). */
export async function findAddress(q) {
  const s = (await suggestAddresses(q, 3))[0];
  return s ? resolveSuggestion(s.key, s.nazev) : null;
}
