// Elektrárny nad 100 MW pro mapu na stránce /elektrina (ADR 0039). Bloky a instalovaný výkon jsou z ENTSO-E (A71, meta
// `entsoeUnits`), výkon teď z A73; tady je jen přiřazení kódu bloku k elektrárně a její poloha. Polohy z OpenStreetMap
// (© přispěvatelé OpenStreetMap, ODbL), ověřené 11. 12. 2026 proti výpisu power=plant v ČR. Kód bloku = první 4 znaky
// názvu z ENTSO-E („ETEM_______“ -> ETEM). Bloky bez ověřené polohy (EPLE, EPRJ) jsou jen v tabulce.

export const PLANTS = [
  { key: "temelin", cs: "Temelín", en: "Temelín", codes: ["ETEM"], lat: 49.18, lon: 14.377, label: "r" },
  { key: "dukovany", cs: "Dukovany", en: "Dukovany", codes: ["EDUK"], lat: 49.084, lon: 16.148, label: "b" },
  { key: "pocerady", cs: "Počerady", en: "Počerady", codes: ["EPC1", "EPC2"], lat: 50.428, lon: 13.675, label: "b" },
  { key: "chvaletice", cs: "Chvaletice", en: "Chvaletice", codes: ["ECHV"], lat: 50.028, lon: 15.453, label: "r" },
  { key: "tusimice", cs: "Tušimice", en: "Tušimice", codes: ["ETU2"], lat: 50.385, lon: 13.34 },
  { key: "ledvice", cs: "Ledvice", en: "Ledvice", codes: ["ELED"], lat: 50.575, lon: 13.779, label: "t" },
  { key: "prunerov", cs: "Prunéřov", en: "Prunéřov", codes: ["EPR2"], lat: 50.417, lon: 13.26, label: "l" },
  { key: "dlouhe-strane", cs: "Dlouhé stráně", en: "Dlouhé stráně", codes: ["EDST"], lat: 50.084, lon: 17.177, label: "r" },
  { key: "kladno", cs: "Kladno", en: "Kladno", codes: ["EECK"], lat: 50.154, lon: 14.129, label: "r" },
  { key: "dalesice", cs: "Dalešice", en: "Dalešice", codes: ["EDAL"], lat: 49.124, lon: 16.126 },
  { key: "vresova", cs: "Vřesová", en: "Vřesová", codes: ["EPVR", "EVRE"], lat: 50.257, lon: 12.695, label: "b" },
  { key: "opatovice", cs: "Opatovice", en: "Opatovice", codes: ["EOPA"], lat: 50.125, lon: 15.792 },
  { key: "orlik", cs: "Orlík", en: "Orlík", codes: ["EORK"], lat: 49.607, lon: 14.181 },
  { key: "melnik", cs: "Mělník", en: "Mělník", codes: ["EME1", "EME2"], lat: 50.413, lon: 14.412, label: "r" },
  { key: "komorany", cs: "Komořany", en: "Komořany", codes: ["EKOM"], lat: 50.519, lon: 13.578 },
  { key: "trebovice", cs: "Třebovice (Ostrava)", en: "Třebovice (Ostrava)", codes: ["ETBE"], lat: 49.831, lon: 18.21 },
  { key: "porici", cs: "Poříčí", en: "Poříčí", codes: ["EPOR"], lat: 50.57, lon: 15.965 },
  { key: "plzen", cs: "Plzeňská teplárenská", en: "Plzeň heating plant", codes: ["ETPL"], lat: 49.755, lon: 13.397 },
  { key: "slapy", cs: "Slapy", en: "Slapy", codes: ["ESLA"], lat: 49.824, lon: 14.435 },
  { key: "lipno", cs: "Lipno", en: "Lipno", codes: ["ELI1"], lat: 48.633, lon: 14.261 },
  { key: "tisova", cs: "Tisová", en: "Tisová", codes: ["ETI2"], lat: 50.15, lon: 12.611 },
];

const unitCode = (u) => String(u.name || "").replace(/_+$/, "").slice(0, 4);

/**
 * Bloky z A71 (+ výkon teď z A73) -> elektrárny [{key, cs, en, lat, lon, psr, cap, now, units}] seřazené podle výkonu;
 * bloky, které neznáme, jako elektrárny bez polohy (lat null). Duplicitní řádky A71 (stejný blok dvakrát) se slučují.
 */
export function plantsFrom(unitList, live = {}) {
  const seen = new Map();
  for (const u of unitList || []) if (!seen.has(u.id) || seen.get(u.id).mw < u.mw) seen.set(u.id, u);
  const out = new Map();
  for (const u of seen.values()) {
    const code = unitCode(u);
    const p = PLANTS.find((x) => x.codes.includes(code));
    const key = p ? p.key : `unit:${code}`;
    if (!out.has(key)) out.set(key, { key, cs: p?.cs || code, en: p?.en || code, lat: p?.lat ?? null, lon: p?.lon ?? null, label: p?.label || null, cap: 0, now: null, units: [] });
    const pl = out.get(key);
    const mwNow = live?.[u.id]?.mw;
    pl.cap += u.mw;
    if (Number.isFinite(mwNow)) pl.now = (pl.now || 0) + Math.max(0, mwNow);
    pl.units.push({ id: u.id, code, psr: u.psr, cap: u.mw, now: Number.isFinite(mwNow) ? mwNow : null });
  }
  for (const pl of out.values()) pl.psr = [...pl.units].sort((a, b) => b.cap - a.cap)[0].psr;
  return [...out.values()].sort((a, b) => b.cap - a.cap);
}
