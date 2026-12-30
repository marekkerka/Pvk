// Havárie PVK s omezením dodávky, které na mapě Veolie (WFS) chybí: náhradní událost ze seznamu
// dotčených adres na pvk.cz („Praha, Kladrubská 310“). Bez ní by adresy neměly výpadek na webu,
// v /api/status ani v upozorněních (kontrola 30. 11.: Letňany, 80 adres). ADR 0016.

import { cached } from "./cache.js";
import { fetchText, fetchJson } from "./http.js";
import { parseImpacts } from "./pvk.js";
import { pragueNow, addressLayerUrl } from "./wfs.js";

/** Nejvýš havárií na běh (každá = 2 požadavky ven, výsledek se drží 10 min). */
export const PVK_ONLY_MAX = 2;
const TTL = 10 * 60 * 1000;

/** „Praha, Dykova 1025/8“ / „P9, Březnická 179“ -> {street, cp, co}. */
export function parseImpactAddress(line) {
  const s = String(line || "").replace(/^\s*(?:P|Praha)\s*\d*\s*,\s*/i, "").trim();
  const m = /^(.+?)\s+(\d+)(?:\s*\/\s*(\d+[a-zA-Z]?))?$/.exec(s);
  return m ? { street: m[1], cp: m[2], co: m[3] || null } : null;
}

const streetOf = (adresa) => String(adresa || "").replace(/,.*$/, "").replace(/\s+\d+(\/\d+\w?)?\w?$/, "").trim().toLowerCase();

/** Konec z upřesnění „předpoklad do 17:00“ (dnes); prošlý nebo neuvedený -> null. */
export function endFromNote(note, nowLocal = pragueNow()) {
  const m = /do\s+(\d{1,2})[:.](\d{2})/.exec(String(note || ""));
  if (!m) return null;
  const end = `${nowLocal.slice(0, 10)}T${m[1].padStart(2, "0")}:${m[2]}`;
  return end > nowLocal ? end : null;
}

/** Havárie s odkazem na dotčené adresy, jejichž ulice nemá žádná událost PVK na mapě Veolie. */
export function havarieWithoutEvent(havarie, events) {
  const streets = new Set((events || []).filter((e) => (e.zdroj || "PVK") === "PVK").flatMap((e) => e.addresses.map((a) => streetOf(a.adresa))));
  // „opraveno – probíhá napouštění“: mapa Veolie událost ukončila, voda se vrací – náhradní událost ne
  // adresa havárie může jmenovat víc ulic („Mírového hnutí 2137/7 / Leopoldova“, „U Stavoservisu; Černokostelecká“)
  const hasEvent = (h) => String(h.adresa || "").split(/\s+\/\s+|;|,/).some((part) => streets.has(streetOf(part)));
  return (havarie || []).filter((h) => h.impactsUrl && !hasEvent(h) && !/opraveno|obnoveno|napouštění/i.test(h.upresneni || ""));
}

/**
 * Body adres ze seznamu PVK ve vrstvě adres Veolie (název ve tvaru jejich dat: „Dykova 8, Praha“).
 * Stejná ulice a č. p. může být ve dvou čtvrtích – necháme body do 3 km od mediánu.
 */
export function matchAddresses(parsed, features) {
  const want = new Map(parsed.map((p) => [`${p.street.toLowerCase()}|${p.cp}`, p]));
  const hits = [];
  for (const f of features || []) {
    const pr = f.properties || {};
    const street = String(pr.nazev || "").replace(/\s+\d+\w*,\s*Praha$/, "").toLowerCase();
    const p = want.get(`${street}|${pr.cp}`);
    if (!p || f.geometry?.type !== "Point") continue;
    if (p.co && pr.co && String(pr.co) !== p.co) continue;
    const [lon, lat] = f.geometry.coordinates;
    hits.push({ adresa: pr.nazev, lat, lon });
  }
  if (!hits.length) return [];
  const med = (k) => hits.map((h) => h[k]).sort((a, b) => a - b)[Math.floor(hits.length / 2)];
  const c = { lat: med("lat"), lon: med("lon") };
  const near = hits.filter((h) => Math.abs(h.lat - c.lat) < 0.027 && Math.abs(h.lon - c.lon) < 0.042);
  return [...new Map(near.map((h) => [h.adresa, h])).values()];
}

/** Náhradní událost pro jednu havárii (cache 10 min podle id havárie). */
async function eventFor(h) {
  const r = await cached(`pvkImpacts:${h.id}`, TTL, TTL, async () => {
    const parsed = parseImpacts(await fetchText(h.impactsUrl)).map(parseImpactAddress).filter(Boolean);
    if (!parsed.length) return [];
    const streets = [...new Set(parsed.map((p) => p.street))];
    const gj = await fetchJson(addressLayerUrl(streets), { timeoutMs: 15000 });
    return matchAddresses(parsed, gj.features);
  });
  const addresses = r.value;
  if (!addresses.length) return null;
  const lat = addresses.reduce((s, a) => s + a.lat, 0) / addresses.length;
  const lon = addresses.reduce((s, a) => s + a.lon, 0) / addresses.length;
  return {
    id: `pvk-${h.id}`,
    zdroj: "PVK",
    hlasenka: null,
    pvkOnly: true, // jen ze seznamu PVK – do evidence výpadků (články) nejde, havárie má vlastní stránku
    kind: "probiha",
    start: null,
    end: endFromNote(h.upresneni),
    startText: null,
    endText: h.upresneni || null,
    nzv: Boolean(h.supplyUrl),
    centroid: [lat, lon],
    polygons: [],
    addresses,
  };
}

/** Náhradní události pro havárie bez protějšku na mapě Veolie (nejvýš PVK_ONLY_MAX, chyby tiše přeskočí). */
export async function pvkOnlyEvents(havarie, events) {
  // souběžně: když mapa Veolie neodpovídá, čeká se na limit jednou, ne za každou havárii zvlášť (30. 12.: běh cronu až 86 s)
  const out = await Promise.all(
    havarieWithoutEvent(havarie, events).slice(0, PVK_ONLY_MAX).map(async (h) => {
      try {
        return await eventFor(h);
      } catch (err) {
        console.log(JSON.stringify({ source: "pvkImpacts", havarie: h.id, error: String(err.message || err) }));
        return null;
      }
    }),
  );
  return out.filter(Boolean);
}
