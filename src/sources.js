// Další zdroje výpadků mimo vodu z mapy Veolie (teplo, elektřina, další vodárny…).
// Každý zdroj vrací pole Outage (viz src/outages.js) včetně `addresses` pro párování s adresou
// uživatele. Cron je stahuje podle rozvrhu (`every` minut, `offset`), mezitím je převezme
// z posledního uloženého stavu – kvůli limitu 50 požadavků ven a CPU na jeden běh Workeru.

import { fetchJson, fetchText, fetchCp1250, fetchHead, mapLimit } from "./http.js";
import { scrubPii } from "./privacy.js";
import { CEVAK_OBCE, CEVAK_VETSI } from "./cevak-obce.js";
import { pragueNow, viaRelay } from "./wfs.js";
import { loadCezTowns, CEZ_PLANNED_WEB, obecForPoint } from "./cez.js";
import { parseImpacts } from "./pvk.js";
import { CEZ_TOWNS_ALL } from "./cez-towns-all.js";
import { CEZ_TOWNS } from "./cez-towns.js";
import { ORP_NAMES } from "./kraje.js";
import { townFromLocative } from "./desky.js";

/** Krátký stabilní hash (FNV-1a) pro složené klíče. */
export function hashKey(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** „Choceradská, 3216/42, Záběhlice“ / „Janského 469/8“ -> {s: ulice, cp, co} */
export function parseHouse(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  let m = /^(.+?),?\s+(\d+)(?:\/(\d+[a-zA-Z]?))?(?:,.*)?$/.exec(t);
  if (!m) m = /^(.+?),\s*(\d+)(?:\/(\d+[a-zA-Z]?))?/.exec(t);
  return m ? { s: m[1].replace(/,$/, "").trim(), cp: m[2], co: m[3] || null } : { s: t || null, cp: null, co: null };
}

const centroidOf = (pts) =>
  pts.length ? [pts.reduce((a, p) => a + p.lat, 0) / pts.length, pts.reduce((a, p) => a + p.lon, 0) / pts.length] : [null, null];

/** Místní čas ze zdroje „2026-12-02T08:00:00“ -> „2026-12-02T08:00“. */
const localTime = (s) => (s ? String(s).slice(0, 16) : null);

// ---------- teplo: Veolia Energie (vč. Pražské teplárenské, OLTERM) ----------

export const VECR_URL = "https://udalosti.vecr.cz/udalosti/vyluky";
const VECR_WEB = "https://udalosti.vecr.cz/udalosti/";

/** GeoJSON Veolie Energie -> Outage[] (seskupeno podle události `fid`). */
export function parseVecr(gj) {
  const groups = new Map();
  for (const f of gj.features || []) {
    const fid = f.fid || f.id || f.properties?.ID;
    if (!fid) continue;
    if (!groups.has(fid)) groups.set(fid, []);
    groups.get(fid).push(f);
  }
  const out = [];
  const used = new Set();
  for (const feats of groups.values()) {
    const p = feats[0].properties || {};
    const addresses = [];
    let centroid = null;
    for (const f of feats) {
      const q = f.properties || {};
      const g = f.geometry;
      if (q.FORMAT === "C" && g?.type === "Point") centroid = [g.coordinates[1], g.coordinates[0]];
      if (q.FORMAT === "S") {
        const h = parseHouse(String(q.OM_ADRESY || q.ULICE || "").replace(/,?\s*9999\/\s*,?/, ", "));
        if (h.cp === "9999") h.cp = null;
        // 11. 12.: „Bryksova, 9999/ , Černý Most“ – bez čísla domu je ulice z pole ULICE (dřív „Bryksova, Černý Most“ jako ulice)
        const a = { t: q.OM_ADRESY || q.ULICE || "", s: (h.cp || h.co ? h.s : q.ULICE || h.s) || null, cp: h.cp, co: h.co };
        if (g?.type === "Point") Object.assign(a, { lat: g.coordinates[1], lon: g.coordinates[0] });
        if (!addresses.some((x) => x.t === a.t)) addresses.push(a);
      }
    }
    if (!centroid) centroid = centroidOf(addresses.filter((a) => typeof a.lat === "number"));
    const oms = feats.map((f) => f.properties?.OM_CISLO).filter(Boolean).sort();
    const porucha = /porucha|havári/i.test(p.TYP_UDALOSTI || "");
    // klíč: firma + první odběrné místo + den začátku (fid se může při přegenerování měnit)
    const key = hashKey(`${p.SPOLECNOST}|${oms[0] || p.ULICE}|${String(p.ZAHAJENI || "").slice(0, 10)}`);
    // „Pod višňovkou“ i „Pod Višňovkou“ u jedné události (15. 12.) – jedna ulice, platí varianta s víc velkými písmeny
    const byLower = new Map();
    for (const st of addresses.map((a) => a.s).filter(Boolean)) {
      const k = st.toLocaleLowerCase("cs");
      const caps = (x) => (x.match(/\p{Lu}/gu) || []).length;
      if (!byLower.has(k) || caps(st) > caps(byLower.get(k))) byLower.set(k, st);
    }
    const streets = [...byLower.values()];
    const town = p.MESTO || null;
    // dvě události na stejném místě a dni (Teplo / Teplá voda) – druhá dostane klíč i s omezením a časy
    const uid = used.has(key) ? hashKey(`${key}|${p.OMEZENI}|${p.ZAHAJENI}|${p.UKONCENI}`) : key;
    used.add(key);
    out.push({
      uid: `vecr:${uid}`,
      provider: /pražská teplárenská/i.test(p.SPOLECNOST || "") ? "ptas" : "vecr",
      src: "vecr",
      utility: "teplo",
      kind: porucha ? "porucha" : "planovana",
      status: p.TYP === "Prob" ? "probiha" : "planovana",
      place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), [town, p.LOKALITA].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
      obec: town,
      castObce: p.LOKALITA || null,
      mestskaCast: null,
      streets,
      addressesCount: addresses.length,
      addresses,
      lat: centroid[0],
      lon: centroid[1],
      start: localTime(p.ZAHAJENI),
      endEst: localTime(p.UKONCENI),
      relief: null,
      description: [p.OMEZENI, p.POPIS].filter((x) => x && String(x).trim() !== "null").join(" – ") || null, // zdroj posílá i text „null“
      subUtility: /teplá voda/i.test(p.OMEZENI || "") && !/teplo a/i.test(p.OMEZENI || "") ? "tepla-voda" : "teplo",
      company: p.SPOLECNOST || null,
      sourceUrl: VECR_WEB,
    });
  }
  // 8. 12. Kbely: stejná porucha dvakrát – Pražská teplárenská (104 míst) i Veolia Energie (8 týchž domů), stejné časy.
  // Událost, jejíž domy jsou všechny v jiné (větší, nebo stejně velké dřívější) se stejným začátkem a koncem, vynecháme.
  const houseKey = (a) => `${a.s}|${a.cp || ""}|${a.co || ""}`;
  return out.filter((o, k) => {
    if (!o.addresses.length) return true;
    const mine = o.addresses.map(houseKey);
    return !out.some((x, n) => {
      if (n === k || x.start !== o.start || x.endEst !== o.endEst || x.addresses.length < o.addresses.length) return false;
      if (x.addresses.length === o.addresses.length && n > k) return false;
      const theirs = new Set(x.addresses.map(houseKey));
      return mine.every((h) => theirs.has(h));
    });
  });
}

export async function loadVecr(ctx = {}) {
  return parseVecr(await viaRelay(() => fetchJson(VECR_URL, { timeoutMs: 15000 }), ctx.relay, "vecr"));
}


// ---------- elektřina: PREdistribuce (Praha a Roztoky) – plánovaná vypínání na 15 dní ----------
// Veřejná tabulka na webu PRE. Třetí sloupec (firma, jméno a telefon objednatele) záměrně
// vůbec nečteme – osobní údaje neukládáme ani nezobrazujeme.

export const PRE_URL = "https://www.predistribuce.cz/cs/distribucni-sit/stav-distribucni-site/";

const ENT = { aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", yacute: "ý", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Yacute: "Ý", ndash: "–", mdash: "—", bdquo: "„", ldquo: "“", rdquo: "”", hellip: "…", deg: "°", ouml: "ö", uuml: "ü", auml: "ä", scaron: "š", Scaron: "Š", zcaron: "ž", Zcaron: "Ž" };
export const decode = (s) =>
  String(s)
    .replace(/<[^>]+>/g, "")
    .replace(/&([a-zA-Z]+);/g, (m, n) => ENT[n] ?? m)
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/\s+/g, " ")
    .trim();

/** „30.11.2026, 8:00 - 16:00“ / „30.11.2026, 22:00 - 1.12.2026, 4:00“ -> {start, end} místního času. */
export function parsePreTerm(text) {
  const t = decode(text);
  const d = (dd, mm, yyyy) => `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  const hm = (h, m) => `${h.padStart(2, "0")}:${m}`;
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s*(\d{1,2}):(\d{2})\s*-\s*(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s*(\d{1,2}):(\d{2})/.exec(t);
  if (m) return { start: `${d(m[1], m[2], m[3])}T${hm(m[4], m[5])}`, end: `${d(m[6], m[7], m[8])}T${hm(m[9], m[10])}` };
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s*(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(t);
  if (m) return { start: `${d(m[1], m[2], m[3])}T${hm(m[4], m[5])}`, end: `${d(m[1], m[2], m[3])}T${hm(m[6], m[7])}` };
  return null;
}

const NUM = "\\d+(?:\\/\\d+[a-zA-Z]?)?[a-zA-Z]?";
const LINE_RE = new RegExp(`^(.+?)\\s+(${NUM}(?:\\s*,\\s*${NUM})*)\\s*,?\\s*(.*)$`);

/** Řádky lokality PRE -> adresy [{t, s, cp, co}] a poznámky (rozvaděče, parcely…). */
export function parsePreLines(lines) {
  const NUMS = /^(?:č\.\s?p\.\s?|čp\.\s?)?(\d+(?:\/\d+\w?)?\w?(?:[\s,]+\d+(?:\/\d+\w?)?\w?)*)/;
  const merged = [];
  for (const raw of lines) {
    const l = raw.trim();
    // pokračování seznamu čísel na dalším řádku („842, 968“, „2220, parc. č. …“, „čp. 3383“)
    const cont = /^(?:č\.\s?p\.\s?|čp\.\s?)?\d/.test(l) ? NUMS.exec(l) : null;
    // „…, ZNBO č.“ + další řádek „ZM 1265“ = číslo rozvaděče zalomené na nový řádek, ne ulice „ZM“
    if (merged.length && /(?:^|\s)č\.\s*$/.test(merged[merged.length - 1])) merged[merged.length - 1] += ` ${l}`;
    else if (cont && merged.length && !/^\d+\.\s/.test(l)) {
      const nums = cont[1];
      const rest = l.slice(cont[0].length).replace(/^[\s,]+/, "");
      merged[merged.length - 1] = merged[merged.length - 1].replace(/,?\s*$/, ", ") + nums + (rest ? `, ${rest}` : "");
    } else merged.push(l);
  }
  const addresses = [];
  const notes = [];
  const partStreets = [];
  // falešné „ulice“: technické poznámky, objekty, zastávky…
  const NOT_STREET = /\b(ZBVO|ZNBO|TS|SP\d*|parc|ID|zastávk\w*|objekt\w*|křižovatk\w*|garáž\w*|areál\w*)\b|\sx\s|^(č\.|ev\.)/i;
  for (const raw of merged) {
    let l = raw.replace(/,\s*$/, "").trim();
    // 28. 12.: „Na mokřině kat., 2279, 2280“ – zkratka katastru není součást ulice
    l = l.replace(/\s+kat\.(?=\s*,?\s*\d)/i, "");
    // „Werichova č.p.1184 (SP5 …)“ -> „Werichova 1184 (SP5 …)“
    l = l.replace(/\s+(?:č\.\s?p\.|čp\.)\s*(?=\d)/gi, " ");
    // „Františky Zelenkové objekt - A1, B1, C1, 3383“ -> ulice + čísla popisná na konci (označení objektů vynecháme)
    const obj = /^(.+?)\s+objekt\w*\b.*?((?:,\s*\d{2,5}(?:\/\d+\w?)?)+)\s*$/i.exec(l);
    if (obj && !/\d/.test(obj[1])) l = `${obj[1].trim()} ${obj[2].replace(/^,\s*/, "")}`;
    const m = /^(.+?)\s+(\d+(?:\/\d+[a-zA-Z]?)?[a-zA-Z]?(?:[\s,]+\d+(?:\/\d+[a-zA-Z]?)?[a-zA-Z]?)*)\s*,?\s*(.*)$/.exec(l);
    if (!m || /^(zbvo|znbo|sp\d|ts\b|parc|ev\.)/i.test(l) || /\d$/.test(m[1]) || NOT_STREET.test(m[1]) || /^0/.test(m[2])) {
      notes.push(l);
      // „Modřanská parc. č. 91/5 - …“, „Na Folimance ZBVO č. ZM 0087“ (29. 12.): ulice je jmenovaná, ale bez čísel domů -> jen „některá místa v ulici“
      const ps = /^(\p{Lu}[\p{L} .-]*?)\s*:?\s+(?:parc|ZBVO|ZNBO)\b/u.exec(l);
      if (ps && !NOT_STREET.test(ps[1]) && !partStreets.includes(ps[1].trim())) partStreets.push(ps[1].trim());
      continue;
    }
    const street = m[1].replace(/[,\s]+$/, "").trim();
    for (const n of m[2].split(/[\s,]+/).filter(Boolean)) {
      const [cp, co] = n.split("/");
      if (!addresses.some((a) => a.s === street && a.cp === cp && (a.co || null) === (co || null))) addresses.push({ t: `${street} ${n}`, s: street, cp, co: co || null });
    }
    // 29. 12.: „Silurská 1001/20 - plynová kotelna, 1008/10, 1009/12“ – za poznámkou za pomlčkou další čísla téže ulice jsou adresy
    let note = m[3];
    const ADR = "(?:\\d+\\/\\d+[a-zA-Z]?|\\d{3,5})";
    const tail = /^[-–]/.test(note) ? new RegExp(`,\\s*(${ADR}(?:\\s*,\\s*${ADR})*)\\s*$`).exec(note) : null;
    if (tail) {
      note = note.slice(0, tail.index).trim();
      for (const n of tail[1].split(/\s*,\s*/)) {
        const [cp, co] = n.split("/");
        if (!addresses.some((a) => a.s === street && a.cp === cp && (a.co || null) === (co || null))) addresses.push({ t: `${street} ${n}`, s: street, cp, co: co || null });
      }
    }
    if (note) notes.push(`${street}: ${note.replace(/^[-–]\s*/, "")}`);
  }
  return { addresses, notes, partStreets };
}

/** HTML stránky PRE -> Outage[] (bez souřadnic; ty doplní loadPre). */
export function parsePre(html) {
  const i = html.indexOf("<table");
  if (i < 0) {
    // 8. 12.: z Workeru opakovaně bez tabulky, odjinud s tabulkou – do chyby titulek a délku stránky, ať je vidět, co přišlo
    const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1];
    throw new Error(`PRE: tabulka nenalezena (${html.length} B${title ? `, „${decode(title).trim().slice(0, 60)}“` : ""})`);
  }
  const table = html.slice(i, html.indexOf("</table>", i));
  const out = [];
  for (const row of table.match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
    if (tds.length < 2) continue; // hlavička
    const term = parsePreTerm(tds[0]);
    const lines = tds[1].split(/<br\s*\/?>/i).map(decode).filter(Boolean);
    if (!term || !lines.length) continue;
    const [head, ...rest] = lines;
    const hm = /^(Praha\s*\d+|[^-]+?)\s*-\s*(.+)$/.exec(head);
    const mc = hm ? hm[1].trim() : head;
    const cast = hm ? hm[2].trim() : null;
    const { addresses, notes, partStreets } = parsePreLines(rest);
    const streets = [...new Set(addresses.map((a) => a.s))];
    // ulice jen s parcelou: do místa ano, do `streets` ne (podle `streets` se páruje celá ulice)
    const streetsPart = partStreets.filter((x) => !streets.includes(x));
    const shown = [...streets, ...streetsPart];
    const obec = /^Praha/.test(mc) ? "Praha" : mc;
    const key = hashKey(`${term.start}|${head}|${addresses[0]?.t || rest[0] || ""}`);
    out.push({
      uid: `pre:${key}`,
      provider: "pre",
      src: "pre",
      utility: "elektrina",
      kind: "planovana",
      status: "planovana",
      place: [shown.slice(0, 3).join(", ") + (shown.length > 3 ? " a další" : ""), head].filter(Boolean).join(" · "),
      obec,
      castObce: cast,
      mestskaCast: /^Praha\s*\d+$/.test(mc) ? mc.replace(/\s+/, " ") : null,
      streets,
      ...(streetsPart.length ? { streetsPart } : {}),
      addressesCount: addresses.length,
      addresses,
      lat: null,
      lon: null,
      start: term.start,
      endEst: term.end,
      relief: null,
      description: notes.length ? cutText(notes.join("; "), 400) : null,
      company: "PREdistribuce",
      sourceUrl: PRE_URL,
    });
  }
  // stejná odstávka bývá v tabulce víckrát (víc etap ve stejném termínu)
  const seen = new Set();
  return out.filter((o) => (seen.has(o.uid) ? false : seen.add(o.uid)));
}

/** Společný rozpočet dotazů na RÚIAN v jednom běhu cronu (limit 50 požadavků ven). */
const takeGeo = (geo) => !geo || geo.left-- > 0;

const GEOCODE = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer/exts/GeocodeSOE/findAddressCandidates";

/**
 * Kandidáti geokodéru ČÚZK se skóre ≥ 90 bez správních obvodů: na „Znojmo“, „Kladno“ vrací jako první
 * těžiště okresu, ORP a POÚ (u Kladna 6 km od obce, u menších obcí až desítky km) – ty nechceme.
 */
const ADMIN_AREA = /^(Okres|ObecSRozsirenouPusobnosti|ObecSPoverenymObecnimUradem|Vusc|Kraj|Region|RegionSoudrznosti|Stat)$/;
// 11. 12.: geokodér při výpadku vrací HTTP 200 s {"error": …} – to není „adresa neexistuje“ (dřív uložené jako trvalý
// neúspěch a výpadek ve Staňkovicích zmizel z mapy), ale chyba, po které se dotaz zkusí příště znovu
export const placeCandidates = (r) => {
  if (!Array.isArray(r?.candidates)) throw new Error(`geokodér bez kandidátů: ${JSON.stringify(r?.error || r).slice(0, 100)}`);
  return r.candidates.filter((x) => x.score >= 90 && !ADMIN_AREA.test(x.attributes?.Type || ""));
};

/** Adresa z RÚIAN („č.p. 33, 75124 Lhotka“) leží v dané obci („Praha 3“ = Praha, ale „Lhotka u Radnic“ ne). */
const inTown = (address, obec) => {
  const t = /,\s*\d{3}\s?\d{2}\s+(.+)$/.exec(String(address || ""))?.[1]?.trim().toLowerCase().replace(/\s+\d+$/, "");
  return t === String(obec).toLowerCase();
};

/** Poloha adresy z RÚIAN (volný text) -> {lat, lon} | null. S `obec` jen adresy v té obci. */
export async function geocodeText(text, obec = null) {
  const p = new URLSearchParams({ SingleLine: text, f: "json", outSR: "4326", maxLocations: "8" });
  const c = placeCandidates(await fetchJson(`${GEOCODE}?${p}`, { timeoutMs: 6000 })).find((x) => !obec || inTown(x.address, obec));
  return c ? { lat: c.location.y, lon: c.location.x } : null;
}

/**
 * Doplní výpadkům polohu (první adresa) – z minulého stavu podle uid, jinak z RÚIAN
 * s rozpočtem dotazů na jeden běh (limit požadavků ven).
 */
export async function locate(outages, prevList, budget = 15, geo = null) {
  // geoMiss: 2 = nenalezeno i novým postupem (starší „true“ zkusíme ještě jednou)
  // geoCoarseV: 2 = hrubá poloha s číslem Prahy (29. 12.); starší hrubé polohy se spočítají jednou znovu
  const known = new Map((prevList || []).filter((o) => (typeof o.lat === "number" && (!o.geoCoarse || o.geoCoarseV === 2)) || o.geoMiss === 2).map((o) => [o.uid, o]));
  for (const o of outages) {
    const k = known.get(o.uid);
    if (k?.geoMiss === 2) {
      o.geoMiss = true; // RÚIAN adresu nenašel – znovu se neptáme
      continue;
    }
    if (k) {
      o.lat = k.lat;
      o.lon = k.lon;
      if (k.geoCoarse) [o.geoCoarse, o.geoCoarseV] = [true, 2];
      const i = k.geoIdx ?? 0;
      if (o.addresses[i] && k.addresses?.[i]?.lat != null) Object.assign(o.addresses[i], { lat: k.addresses[i].lat, lon: k.addresses[i].lon });
      if (k.geoIdx != null) o.geoIdx = k.geoIdx;
      continue;
    }
    // pokusy: 1. a 2. adresa s částí obce i bez ní (PRE někdy uvádí jinou část obce), jinak jen část obce (hrubě)
    const tries = [];
    o.addresses.slice(0, 2).forEach((a, i) => {
      if (o.castObce) tries.push({ q: `${a.s} ${a.cp}, ${o.castObce}, ${o.obec}`, i });
      tries.push({ q: `${a.s} ${a.cp}, ${o.obec}`, i });
    });
    // 29. 12.: „Vinohrady, Praha“ našlo ulici Vinohrady v Radotíně (10 km vedle) – hledá se s číslem Prahy a nejdřív
    // ulice bez čísel domů („Na Folimance, Praha 2“)
    const town = o.mestskaCast || o.obec;
    if (o.streetsPart?.length) tries.push({ q: `${o.streetsPart[0]}, ${town}`, coarse: true });
    if (o.castObce) tries.push({ q: `${o.castObce}, ${town}`, coarse: true });
    let found = false;
    let failed = false;
    let asked = 0;
    for (const t of tries.slice(0, 3)) {
      if (budget <= 0 || !takeGeo(geo)) break;
      budget--;
      asked++;
      try {
        const g = await geocodeText(t.q);
        if (!g) continue;
        o.lat = g.lat;
        o.lon = g.lon;
        if (t.coarse) [o.geoCoarse, o.geoCoarseV] = [true, 2];
        else {
          o.geoIdx = t.i;
          Object.assign(o.addresses[t.i], { lat: g.lat, lon: g.lon });
        }
        found = true;
        break;
      } catch {
        failed = true; // chyba spojení – zkusíme příště
        break;
      }
    }
    if (!found && !failed && asked === Math.min(3, tries.length) && tries.length) o.geoMiss = 2;
  }
  return outages;
}

// středy městských částí (hrubě) pro poruchu PRE hlášenou jen po částech – bez dotazů na RÚIAN
const PRAHA_MC = { 1: [50.087, 14.421], 2: [50.075, 14.433], 3: [50.083, 14.457], 4: [50.04, 14.45], 5: [50.06, 14.385], 6: [50.095, 14.345], 7: [50.103, 14.435], 8: [50.115, 14.465], 9: [50.11, 14.505], 10: [50.07, 14.48], 11: [50.03, 14.505], 12: [50.0, 14.435], 13: [50.05, 14.33], 14: [50.1, 14.555], 15: [50.055, 14.535], 16: [49.99, 14.37], 17: [50.06, 14.29], 18: [50.14, 14.505], 19: [50.125, 14.56], 20: [50.105, 14.605], 21: [50.08, 14.65], 22: [50.03, 14.59] };

/**
 * Porucha většího rozsahu z banneru nad tabulkou („Momentálně evidujeme poruchu v oblasti: Praha 2, Praha 4.
 * Předpokládaný čas obnovení dodávky elektřiny je 02.06.2022 v 10:30.“; vzor z archivu 2. 6. 2022) -> výpadek
 * na každou městskou část. Bez ulic: upozornění se nepárují, jen mapa a seznam. Začátek a uid drží minulý stav.
 */
export function parsePreFault(html, nowLocal, prevList = []) {
  const h = String(html || "");
  const i = h.search(/class="icon ko\b/);
  if (i < 0) {
    // bez poruchy má stránka „icon ok“ a větu „neevidujeme žádnou poruchu“; když chybí obojí (změna webu), dřív
    // hlášenou poruchu nebereme za skončenou – necháme ji (review 14. 12.)
    if (/class="icon ok\b|neevidujeme žádnou poruchu/.test(h)) return [];
    return (prevList || []).filter((o) => o.preFault);
  }
  const box = h.slice(i, h.indexOf("</div>", i + 30) > 0 ? h.indexOf("</div>", i + 30) : i + 2000);
  const area = (/<b>([^<]+)<\/b>/.exec(box) || [])[1];
  if (!area) return [];
  const t = /<b>(\d{1,2})\.(\d{1,2})\.(\d{4})<\/b>[\s\S]{0,40}?<b>(\d{1,2}):(\d{2})<\/b>/.exec(box);
  const endEst = t ? `${t[3]}-${pad2(t[2])}-${pad2(t[1])}T${pad2(t[4])}:${t[5]}` : null;
  const prev = new Map((prevList || []).filter((o) => o.preFault).map((o) => [o.preFault, o]));
  const out = [];
  for (const raw of decode(area).split(/\s*,\s*/)) {
    const name = raw.replace(/\s+/g, " ").replace(/\.$/, "").trim();
    if (!name) continue;
    const mc = /^Praha (\d{1,2})$/.exec(name);
    const p = prev.get(name);
    const roztoky = /^Roztoky/.test(name);
    const pt = mc ? PRAHA_MC[mc[1]] : roztoky ? [50.158, 14.397] : null;
    // síť PRE je jen Praha a Roztoky – cokoli jiného („Písnice, Praha 4“, 25. 12.) je část Prahy, ne obec
    const cast = mc || roztoky ? null : name;
    out.push({
      uid: p?.uid || `pre:porucha:${hashKey(`${name}|${nowLocal}`)}`,
      preFault: name,
      provider: "pre",
      src: "pre",
      utility: "elektrina",
      kind: "porucha",
      status: "probiha",
      place: cast ? `Praha – ${cast}` : name,
      obec: roztoky ? name : "Praha",
      castObce: cast,
      mestskaCast: mc ? name : null,
      streets: [],
      addressesCount: 0,
      addresses: [],
      lat: pt ? pt[0] : null,
      lon: pt ? pt[1] : null,
      geoCoarse: true,
      ...(cast ? { geoQuery: cast, geoNear: [50.08, 14.43], geoMaxKm: 20 } : {}),
      start: p?.start || nowLocal,
      endEst,
      relief: null,
      description: `Porucha většího rozsahu v oblasti: ${decode(area).replace(/\s+/g, " ").trim()}${endEst ? `; předpokládané obnovení ${t[1]}. ${t[2]}. ${t[3]} v ${t[4]}:${t[5]}` : ""}`,
      company: "PREdistribuce",
      sourceUrl: PRE_URL,
    });
  }
  return out;
}

export async function loadPre(ctx = {}) {
  const html = await fetchText(PRE_URL, { timeoutMs: 15000 });
  const list = parsePre(html);
  // 14. 12.: poruchy elektřiny jinak nemáme (ČEZ za reCAPTCHA, EG.D robots) – PRE je ukazuje v banneru
  const faults = parsePreFault(html, pragueLocalNow(), ctx.prev?.pre);
  await locateByQuery(faults.filter((o) => o.geoQuery && typeof o.lat !== "number"), ctx.prev?.pre, 4, ctx.geo);
  return [...(await locate(list, ctx.prev?.pre, 15, ctx.geo)), ...faults];
}

// ---------- voda: Brněnské vodárny a kanalizace (BVK) ----------
// GeoJSON veřejné mapy havárií a odstávek. SEZNAM: 1 havárie, 2 probíhající odstávka,
// 3 připravovaná odstávka. FORMAT: S adresní bod, C středový bod, P polygon.

export const BVK_URL = "https://mapy.bvk.cz/vyluky";
const BVK_WEB = "https://mapy.bvk.cz/havarie-odstavky/";

/** „09.12.2026 08:00“ -> „2026-12-09T08:00“ */
export const czDateTime = (s) => {
  const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(String(s || ""));
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5]}` : null;
};
/** Text ze zdroje bez HTML, zalomení a poznámek v závorkách (mohou obsahovat jména). */
const cleanNote = (s) =>
  String(s || "")
    .replace(/<br\s*\/?>/gi, "; ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*[\r\n]+\s*/g, " ")
    .replace(/\s+/g, " ")
    .replace(/:\s*;/g, ":")
    .trim();

/** Ulice z upřesnění BVK: „Nálepkova, lichá č.59-139<br>Tyršovo návrší, celá ulice“ -> první část každého řádku. */
export const bvkStreets = (s) =>
  String(s || "")
    .split(/<br\s*\/?>|[\r\n]+/i)
    .map((l) => decode(l).split(/,|\s+č\.|\s+(?:lichá|sudá)(?=[\s,]|$)/)[0].replace(/\s*\([^)]*\)/g, "").trim())
    // ulice začíná velkým písmenem – „proti“ (protější strana, BVK 5. 12.) ani jiné upřesnění není ulice
    .filter((x) => x && x.length < 40 && /^\p{Lu}/u.test(x) && !/\d|:|bez vody|snížení|tlak/i.test(x));

export function parseBvk(gj) {
  // bez kolekce `features` to není prázdná mapa, ale jiná odpověď (review 14. 12.)
  if (!Array.isArray(gj?.features)) throw new Error("BVK: odpověď bez features");
  const groups = new Map();
  for (const f of gj.features || []) {
    const c = f.properties?.CISLO;
    if (!c) continue;
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(f);
  }
  const out = [];
  for (const [cislo, feats] of groups) {
    const p = feats[0].properties;
    // „Dodávka vody nepřerušena“ – práce bez výpadku vody, nehlásíme
    if (/nepřeru/i.test(p.VODA || "")) continue;
    const addresses = [];
    let centroid = null;
    const ring = [];
    for (const f of feats) {
      const q = f.properties;
      const g = f.geometry;
      if (q.FORMAT === "C" && g?.type === "Point") centroid = [g.coordinates[1], g.coordinates[0]];
      if (q.FORMAT === "P" && g?.coordinates) ring.push(...(g.type === "Polygon" ? g.coordinates[0] : g.coordinates.flat(1)[0] || []));
      if (q.FORMAT === "S" && g?.type === "Point") {
        const h = q.ADRESA ? parseHouse(q.ADRESA) : { s: q.ULICE, cp: null, co: q.CORIENT || null };
        addresses.push({ t: q.ADRESA || q.ULICE || "", s: h.s || q.ULICE || null, cp: h.cp, co: h.co, lat: g.coordinates[1], lon: g.coordinates[0] });
      }
    }
    if (!centroid && ring.length) centroid = [ring.reduce((a, c) => a + c[1], 0) / ring.length, ring.reduce((a, c) => a + c[0], 0) / ring.length];
    if (!centroid) centroid = centroidOf(addresses);
    const streets = [...new Set([p.ULICE, ...addresses.map((a) => a.s), ...bvkStreets(p.UPRESNENI)].filter(Boolean))];
    const sez = Number(p.SEZNAM);
    const cisterna = /cistern/i.test(p.NAHR_ZASOBOVANI || "") && !/připravuje/i.test(p.NAHR_ZASOBOVANI || "");
    out.push({
      uid: `bvk:${cislo}`,
      provider: "bvk",
      src: "bvk",
      utility: "voda",
      kind: sez === 1 ? "porucha" : "planovana",
      status: sez === 3 ? "planovana" : "probiha",
      place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), p.OBEC].filter(Boolean).join(" · "),
      obec: p.OBEC || "Brno",
      castObce: null,
      mestskaCast: null,
      streets,
      addressesCount: addresses.length,
      addresses,
      lat: centroid[0],
      lon: centroid[1],
      start: czDateTime(p.DATUM_ZAHAJENI),
      endEst: czDateTime(p.DATUM_UKONCENI),
      relief: cisterna ? { nahradniZasobovani: true } : null,
      description: cutText([cleanNote(p.UPRESNENI), cleanNote(p.POZNAMKA), /připravuje/i.test(p.NAHR_ZASOBOVANI || "") ? "Náhradní zásobování (cisterna) se připravuje." : ""].filter(Boolean).join(" – "), 500) || null,
      company: "Brněnské vodárny a kanalizace",
      sourceUrl: BVK_WEB,
    });
  }
  return out;
}

export async function loadBvk(ctx = {}) {
  return parseBvk(await viaRelay(() => fetchJson(BVK_URL, { timeoutMs: 15000 }), ctx.relay, "bvk"));
}

// ---------- voda: Ostravské vodárny a kanalizace (OVAK) ----------
// JSON veřejné mapy prací: havárie (accident) a plánované odstávky (plannedShutdown).
// subtitle: „Ostravská: 547/29, 368/31\r\nTomáškova: 367/3“, title = část obce.

export const OVAK_URL = "https://www.ovak.cz/api/work-map-data?t[]=accident&t[]=plannedShutdown";
const OVAK_WEB = "https://www.ovak.cz/";

/** „Ostravská: 547/29, 368/31“ řádky -> adresy [{t, s, cp, co}] */
export function parseStreetLines(text) {
  const addresses = [];
  for (const line of String(text || "").split(/[\r\n]+/)) {
    const m = /^\s*([^:]+):\s*(.+)$/.exec(line);
    if (!m) continue;
    const street = m[1].trim();
    for (const n of m[2].split(/\s*,\s*/)) {
      const mm = /^(\d+)(?:\/(\d+[a-zA-Z]?))?$/.exec(n.trim());
      if (mm) addresses.push({ t: `${street} ${n.trim()}`, s: street, cp: mm[1], co: mm[2] || null });
    }
  }
  return addresses;
}

export function parseOvak(list) {
  return (Array.isArray(list) ? list : []).map((x) => {
    const addresses = parseStreetLines(x.subtitle);
    const streets = [...new Set(addresses.map((a) => a.s))];
    const accident = x.type === "accident";
    const start = czDateTime(x.from);
    return {
      uid: `ovak:${hashKey(`${x.type}|${x.title}|${start}|${addresses[0]?.t || x.subtitle || ""}`)}`,
      provider: "ovak",
      src: "ovak",
      utility: "voda",
      kind: accident ? "porucha" : "planovana",
      status: accident || x.currentDateIsBetweenFromAndTo ? "probiha" : "planovana",
      // titulek bývá městský obvod „Ostrava - Jih“ – bez zdvojeného „Ostrava – Ostrava - Jih“ (kontrola 1. 12.)
      place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), ovakPart(x.title) ? `Ostrava – ${ovakPart(x.title)}` : "Ostrava"].filter(Boolean).join(" · "),
      obec: "Ostrava",
      castObce: ovakPart(x.title),
      mestskaCast: null,
      streets,
      addressesCount: addresses.length,
      addresses,
      ruian: Array.isArray(x.ruianCodes) ? x.ruianCodes.slice(0, 500) : [],
      lat: Array.isArray(x.gps) ? x.gps[0] : null,
      lon: Array.isArray(x.gps) ? x.gps[1] : null,
      start,
      endEst: czDateTime(x.to),
      relief: x.cisterns ? { nahradniZasobovani: true } : null,
      description: null,
      company: "Ostravské vodárny a kanalizace",
      sourceUrl: OVAK_WEB,
    };
  });
}

export async function loadOvak() {
  return parseOvak(await fetchJson(OVAK_URL, { timeoutMs: 15000 }));
}

// ---------- voda: Vodárenská akciová společnost (VAS) – Brno-venkov, Znojmo, Třebíč, Žďár… ----------
// JSON mapy odstávek a havárií: markery danger (havárie), warning (odstávka); info jsou hydranty.

export const VAS_URL = "https://www.vodarenska.cz/get-water-shutdown-map-data";
const VAS_ORIGIN = "https://www.vodarenska.cz";

/** „03.12.2026, 07:00“ -> „2026-12-03T07:00“ */
const czDateTimeComma = (s) => czDateTime(String(s || "").replace(",", ""));

/**
 * Ulice z titulku VAS, jen když je výslovně jmenuje: „Komenského ulice“, „celá ul. Vinohrady,
 * bytové domy na ul. Loucká“, „ul. Gagarinova“. Jinak [] (párování pak podle obce, ADR 0014).
 */
export function vasStreets(title) {
  const t = String(title || "");
  const out = [
    ...[...t.matchAll(/\bul\.\s*((?:\d+\.\s+)?[A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}.]*(?:\s+[A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}.]*){0,2})/gu)].map((x) => x[1]),
    ...[...t.matchAll(/((?:[A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]*\s+){0,2}[A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]+)\s+ulice\b/gu)].map((x) => x[1]),
  ];
  return [...new Set(out.map((x) => x.trim()))];
}

/**
 * Titulek VAS, který je jen výčtem ulic bez slova „ulice“: „K Háji ,Fibichova , Alšova“, „Na Skalce, Tuřanka“, „Okružní 898 - 902, 903“
 * (24. 12.; model z nich ztrácel předložky – „Na Skalce“ -> „Skalka“). Každá položka musí být název (nebo jen číslo domu), aspoň
 * jedna zjevně ulice (předložka, -ova, -ská, -cká) a žádná nesmí začínat názvem obce nebo její části. Jinak [].
 */
export function vasStreetList(title, places = []) {
  const items = String(title || "").split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const it of items) {
    if (/^\d+[a-z]?(?:\s*[-–]\s*\d+[a-z]?)?$/.test(it) && out.length) continue;
    const n = it.replace(/\s+\d+[a-z]?(?:\/\d+)?(?:\s*[-–]\s*\d+[a-z]?)?$/, "");
    if (!/^\p{Lu}\p{L}*(?:\s+\p{L}+){0,2}$/u.test(n) || /(?:^|\s)(?:ulice|část|celá|obec|lokalita|sídliště|osada|směr|firma)(?=\s|$)/i.test(n)) return [];
    if (places.some((p) => p && (n === p || n.startsWith(`${p} `)))) return [];
    out.push(n);
  }
  return out.some((n) => /^(?:Na|K|Ke|U|Nad|Pod|Za)\s|(?:ova|ská|cká)$/u.test(n)) ? [...new Set(out)] : [];
}

export function parseVas(data) {
  if (!Array.isArray(data?.markers)) throw new Error("VAS: odpověď bez markers");
  const out = [];
  for (const m of data?.markers || []) {
    if (m.type !== "danger" && m.type !== "warning") continue;
    const d = m.details || {};
    const id = (/~ws(\d+)/.exec(m.link || "") || [])[1];
    const misto = String(d["Místo"] || "").trim();
    const [obec, cast] = misto.split(/\s+-\s+/);
    const title = cleanNote(m.title);
    const start = czDateTimeComma(d["Začátek"]);
    const named = vasStreets(title);
    const listed = named.length ? [] : vasStreetList(title, [obec, cast]);
    const place = misto.replace(/\s+-\s+/, " – ") || title.slice(0, 90);
    out.push({
      uid: `vas:${id || hashKey(`${title}|${start}|${misto}`)}`,
      provider: "vas",
      src: "vas",
      utility: "voda",
      kind: m.type === "danger" ? "porucha" : "planovana",
      status: "probiha", // podle času upraví refreshStatus
      place: listed.length ? `${listed.slice(0, 3).join(", ")}${listed.length > 3 ? " a další" : ""} · ${place}` : place,
      ...(listed.length ? { placeSrc: place } : {}), // vstup modelu zůstává stejný (ai-extract.js)
      obec: obec || null,
      castObce: cast && cast !== "město" ? cast : null,
      mestskaCast: null,
      streets: named.length ? named : listed,
      addressesCount: 0,
      addresses: [],
      lat: Number(m.position?.[0]) || null,
      lon: Number(m.position?.[1]) || null,
      start,
      endEst: czDateTimeComma(d["Ukončení"]),
      relief: null,
      description: title || null,
      company: "Vodárenská akciová společnost",
      sourceUrl: m.link ? VAS_ORIGIN + m.link : VAS_ORIGIN + "/odstavky-a-havarie",
    });
  }
  return out;
}

export async function loadVas(ctx = {}) {
  const list = parseVas(await fetchJson(VAS_URL, { timeoutMs: 15000 }));
  // VAS někdy dá různým obcím stejný bod (Božice = Mramotice) – takovým určíme polohu podle obce
  const byPos = new Map();
  for (const o of list) if (o.lat != null) byPos.set(`${o.lat},${o.lon}`, [...(byPos.get(`${o.lat},${o.lon}`) || []), o]);
  for (const group of byPos.values()) {
    if (new Set(group.map((o) => `${o.obec}|${o.castObce}`)).size < 2) continue;
    for (const o of group) {
      o.lat = o.lon = null;
      o.geoQuery = o.castObce ? `${o.castObce}, ${o.obec}` : o.obec;
      o.geoNear = [49.0, 16.0];
      o.geoMaxKm = 90; // území VAS: Brno-venkov, Znojemsko, Třebíčsko, Žďársko
    }
  }
  return locateByQuery(list, ctx.prev?.vas, 4, ctx.geo);
}

// ---------- voda: Severomoravské vodovody a kanalizace (SmVaK) – Moravskoslezsko mimo Ostravu ----------
// HTML tabulky poruch a plánovaných odstávek. Polohu nemají – obec / ulici najdeme v RÚIAN
// (u stejnojmenných obcí bereme tu nejblíž středu oblasti SmVaK).

const SMVAK = "https://ps.smvak.cz/";
const SMVAK_OBLAST = {
  Karviná: [49.85, 18.54],
  "Frýdek-Místek": [49.68, 18.35],
  "Nový Jičín": [49.59, 18.01],
  Opava: [49.94, 17.9],
  Ostrava: [49.82, 18.26],
  Bruntál: [49.99, 17.46],
};

const cellText = (c) => decode(c.replace(/<br\s*\/?>/gi, " "));

/** Tabulka s danou hlavičkou -> [{sloupec: text}] + mapa obec -> oblast z rozbalovacího seznamu. */
export function parseSmvakTable(html, firstHeader) {
  const oblast = {};
  for (const m of html.matchAll(/<option[^>]*value="[^"]+"[^>]*>([^<]+)<\/option>/g)) {
    const t = decode(m[1]);
    const mm = /^(.*?)\s*\(Oblast ([^)]+)\)$/.exec(t);
    if (mm) oblast[mm[1]] = mm[2];
  }
  const rows = [];
  // 19. 12.: odstávky jedné obce stránka ukazuje bez sloupce „Obec“ – obec je v samostatné tabulce nad nimi
  // („<th>Obec</th><td>Opava, Vávrovice (Oblast Opava)</td>“); bez toho výpadek neměl obec
  let obecAbove = null;
  for (const table of html.match(/<table[\s\S]*?<\/table>/g) || []) {
    const trs = table.match(/<tr[\s\S]*?<\/tr>/g) || [];
    const ob = /<th[^>]*>\s*Obec\s*<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/.exec(trs[0] || "");
    if (ob) {
      const t = cellText(ob[1]);
      const mm = /^(.*?)\s*\(Oblast ([^)]+)\)$/.exec(t);
      obecAbove = mm ? mm[1] : t;
      if (mm) oblast[mm[1]] = mm[2];
      continue;
    }
    const hi = trs.findIndex((tr) => cellText(tr.match(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/)?.[1] || "") === firstHeader);
    if (hi < 0) continue;
    const head = [...trs[hi].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((x) => cellText(x[1]));
    for (const tr of trs.slice(hi + 1)) {
      const raw = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
      const cells = raw.map((c) => cellText(c).replace(/\s*⚠\s*/g, "").trim());
      if (cells.length !== head.length) continue;
      // „Sloupec#lines“ = text po řádcích (decode jinak řádky slije) – seznamy ulic v „Dotčené oblasti“
      const lines = raw.map((c) => c.replace(/<br\s*\/?>/gi, "\n").split(/\r?\n/).map((l) => decode(l)).filter(Boolean).join("\n"));
      const row = Object.fromEntries([...head.map((h, i) => [h, cells[i]]), ...head.map((h, i) => [`${h}#lines`, lines[i]])]);
      if (!head.includes("Obec") && obecAbove) row["Obec"] = obecAbove;
      rows.push(row);
    }
  }
  return { rows, oblast };
}

/** Ulice z „Předběžné lokalizace poruchy“: „Místek, Palackého, čp. 127 - porucha…“ -> „Palackého“. */
export function streetFromLocation(text, names = []) {
  // popis poruchy za pomlčkou nebo dvojtečkou („Berounská 353: neteče voda*“)
  // „Frýdek- Místek, 28. října 939 - vývěr vody“: pomlčka přilepená k jednomu slovu je spojovník v názvu obce, ne oddělovač popisu
  const head = String(text || "")
    .replace(/(\p{L})-\s+(?=\p{Lu})|(\p{L})\s+-(?=\p{Lu})/gu, "$1$2-")
    .split(/\s*[-–]\s+|\s*:\s*/)[0];
  const skip = new Set(names.filter(Boolean).map((x) => x.toLowerCase()));
  const parts = head.split(/\s*,\s*/);
  // část s „ul.“ má přednost („Budišov, ul. Berounská 353“)
  const ul = parts.findIndex((p) => /^ul\.\s*/i.test(p));
  if (ul > 0) parts.unshift(parts.splice(ul, 1)[0]);
  for (let part of parts) {
    part = part
      // 11. 12.: „u ulice Čs. legii“ – „u ulice“ je upřesnění místa, ne součást názvu
      .replace(/^(?:(?:u|v)\s+)?(?:ul\.|ulic[ei])\s*/i, "")
      // „u č. pop. 932“ (16. 12.), „Stonava, u č.p. 277“, „Cihelní naproti č.p. 1666“ (22. 12.)
      .replace(/(?:^|\s+)((?:u|naproti|vedle)\s+)?(č\.\s?p(?:op)?\.|čp\.|č\.)\s*\d.*$/i, "")
      // „Za Humny č.parc. 698/1“ (29. 12.) – číslo parcely, ne součást názvu ulice
      .replace(/\s+(?:č\.\s?parc\.|parc\.\s*č\.|parcela)\s*\d.*$/i, "")
      // „Obránců míru mezi 871/15 a 872/17“ (15. 12.)
      .replace(/\s+mezi\s+\d.*$/i, "")
      .replace(/\s+\d+(\/\d+\w?)?\w?$/, "")
      .trim();
    // 12. 12.: „Třinec Oldřichovice 858“ – obec a její část za sebou, žádná ulice
    const onlyNames = part.split(/\s+/).every((w) => [...skip].some((n) => n.split(/[\s-]+/).includes(w.toLowerCase())));
    // 14. 12.: „Vršovice, porucha na vodovodu“ – popis poruchy, ne ulice
    const desc = /^(?:porucha|havárie|únik|vývěr|oprava|výměna|skrytá)\b/iu.test(part);
    // 24. 12.: „Frenštát p. Radhoštěm, Školská Čtvrt 1382“ – zkrácený název obce, ne ulice
    if (skip.has(part.toLowerCase().replace(/\sp\.\s*/, " pod ").replace(/\sn\.\s*/, " nad "))) continue;
    // 30. 12.: „Havířov-Šumbark, Klimšova 660/5“ – obec a její část spojené pomlčkou, ne ulice
    const [obec, cast] = names.map((x) => String(x || "").toLowerCase());
    if (obec && cast && part.toLowerCase().replace(/\s*[-–]\s*/g, "-") === `${obec}-${cast}`) continue;
    // 26. 12.: „Dětmarovice č.1371, teče voda z hydrantu“ – víc slov bez velkého písmena je popis poruchy (jednoslovné
    // „nádražní 109/4“ a „ul. luční“ zdroj občas píše malým, to ulice jsou)
    if (/^[^\p{Lu}\d]+$/u.test(part) && part.split(/\s+/).length > 2) continue;
    // 22. 12.: „KA,Hraničářská 142/1“ – zkratka města (Karviná)
    if (!part || onlyNames || desc || /^\p{Lu}{2}$/u.test(part) || /^(č\.\s?p\.|čp\.)/i.test(part) || /^\d+[\w/]*$/.test(part) || skip.has(part.toLowerCase()) || [...skip].some((n) => n.startsWith(part.toLowerCase() + " "))) continue;
    return part;
  }
  return null;
}

/**
 * Ulice jmenované v textu oznámení: „ul. 9. května“, „v ulici Na Horecku“, „Sladovní ulice“, „v ulicích Polní,
 * Krátká a Na Výsluní“. Bez výslovného „ulice/ul.“ nic (nevíme, co je ulice). Rychnov (kontrola 30. 11.).
 */
export function streetsInText(text, skip = []) {
  const t = String(text || "");
  // „9. května“, „28. října“ (za číslem malé písmeno), jinak název s velkým písmenem
  const NAME = "(?:\\d+\\.\\s+\\p{L}+|\\p{Lu}[\\p{L}]*)(?:\\s+(?:\\p{Lu}[\\p{L}]*|nad|pod|na|u|v)){0,3}";
  const found = [
    ...[...t.matchAll(new RegExp(`\\bul\\.\\s*(${NAME})`, "gu"))].map((x) => x[1]),
    ...[...t.matchAll(new RegExp(`\\b(?:v\\s+ulici|ulice)\\s+(${NAME})`, "gu"))].map((x) => x[1]),
    ...[...t.matchAll(/(\p{Lu}[\p{L}]+)\s+ulic[ie]\b/gu)].map((x) => x[1]),
    ...[...t.matchAll(new RegExp(`\\bv\\s+ulicích\\s+((?:${NAME})(?:\\s*,\\s*(?:${NAME}))*(?:\\s+a\\s+(?:${NAME}))?)`, "gu"))].flatMap((x) => x[1].split(/\s*,\s*|\s+a\s+/)),
  ].map((x) => x.replace(/\s+(?:na|nad|pod|u|v)$/, "").trim());
  const no = new Set(skip.filter(Boolean).map((x) => x.toLowerCase()));
  return [...new Set(found)].filter((x) => x && !no.has(x.toLowerCase()) && !/^(V|Ve|Na|Z|Ze|Dne|Od|Do)$/.test(x));
}

/** Část Ostravy z titulku OVAK: „Ostrava - Jih“ -> „Jih“, „Ostrava“ -> null. */
export const ovakPart = (t) => String(t || "").replace(/^Ostrava\s*[-–]?\s*/i, "").trim() || null;

/** Seznam ulic ze zdroje: čárky, „a“ a pomlčky oddělují; „nám.“ = „náměstí“; „Mírová parcela 1531/1“ -> „Mírová“. */
export const splitStreets = (text) =>
  String(text || "")
    .split(/\s*,\s*|\s+a\s+|\s+[–-]\s+/)
    .map((x) => x.replace(/^ul\.\s*/i, "").replace(/\s+(?:parcel[ay]?|parc\.(?:\s*č\.)?|p\.\s*č\.)\s*\d[\d/\s]*$/i, "").trim())
    .filter((x) => x && !/^\d/.test(x) && !/^(parcel|parc\.|p\.\s*č\.)/i.test(x));

/**
 * Ulice z „Dotčené oblasti“ SmVaK, když je zdroj výslovně jmenuje („ul. Rychvaldská, Hraniční…“,
 * „ulice náměstí Sigmunda Freuda, Karla Čapka“, „části ulic: Ke Koryčce a Javorová“).
 * Bez slova „ulice/ul.“ (místní části, seznam bez čárek) nic – nevíme, co je ulice.
 */
export function smvakAreaStreets(area) {
  const head = String(area || "").split(/;|dle\s+(?:přiloženého\s+)?map|viz\s+map|\s-\s|nižší tlak/i)[0];
  const m = /\b(?:části\s+ulic|ulice|ulic|ul\.)\s*:?\s*/i.exec(head);
  if (!m) {
    // 11. 12.: „Nákladní 400, Pekařská 408, 387, 401, 167, 41“ – oblast je jen výčet adres (ulice s čísly, pak samotná čísla)
    const parts = head.split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
    const addr = /^(\p{Lu}[\p{L}.]*(?:\s+\p{L}[\p{L}.]*)*?)\s+\d+(?:\/\d+)?[a-z]?$/u;
    if (!parts.length || !addr.test(parts[0]) || !parts.every((x) => addr.test(x) || /^\d+(?:\/\d+)?[a-z]?$/.test(x))) return [];
    return [...new Set(parts.map((x) => addr.exec(x)?.[1]).filter(Boolean))];
  }
  // ulice s číslem domu před „ul.“: „Dostojevského 1646/7 a část ul. Tolstého“ (kontrola 4. 12.)
  const before = head
    .slice(0, m.index)
    .split(/\s*,\s*|\s+a\s+/)
    .filter((x) => /^\p{Lu}[\p{L}.\s]*?\s+\d+(?:\/\d+[a-z]?)?$/u.test(x.trim()));
  return [...before, ...head.slice(m.index + m[0].length).split(/\s*,\s*|\s+a\s+/)]
    // 11. 12.: „část ulice Suvorovova u TS“ – „u TS“ (trafostanice), „u č.p. 5“ upřesňují místo, nejsou součást názvu ulice
    .map((x) => x.replace(/^(?:část\s+)?ul\.\s*/i, "").replace(/\s+u\s+(?:\p{Lu}{2,5}\b|č\.\s*p\.|čp\.).*$/u, "").replace(/\s+(?:č\.\s*p\.|čp\.|č\.\s*parc\.)\s*\d.*$/i, "").replace(/\s+(?:č\.\s*p\.|čp\.|č\.)?\s*\d[\d\s,/a-z]*$/i, "").trim())
    .filter((x) => x && x.length < 40 && /^(\d+\.\s+\p{L}|[A-ZĚŠČŘŽÝÁÍÉÚŮ]|náměstí\s|nám\.\s|třída\s)/u.test(x) && !/^\d+$/.test(x) && !/\b(TESCO|Lidl|Lídl|Albert|Nemocnice)\b/.test(x));
}

/**
 * „Dotčená oblast“ jako seznam po řádcích („Ke Studánce⏎Rydultowská“), jehož první řádek je ulice ze sloupce
 * „Ulice“ = výčet ulic (kontrola 3. 12.). Bez té shody nevíme, jestli jde o ulice, nebo místní části.
 */
export function smvakAreaLines(area, ulice) {
  const lines = String(area || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  if (lines.length < 2 || !ulice || lines[0] !== String(ulice).trim()) return [];
  return lines.filter((x) => x.length < 40 && /^\p{Lu}/u.test(x) && !/\d/.test(x));
}

/**
 * Porucha: „Dolní Lutyně:⏎K Hájence⏎K Vodojemu⏎Orlovská;⏎Lutyně:⏎Klidná“ – když je ulice z lokalizace jedním z řádků,
 * jsou i ostatní řádky ulice (29. 12.; řádky s dvojtečkou jsou místní části). Text za středníkem je poznámka.
 */
export function smvakFaultLines(area, street, names = []) {
  const lines = String(area || "").split(/\r?\n/).map((x) => x.split(";")[0].trim()).filter(Boolean);
  if (lines.length < 2 || !street || !lines.includes(street)) return [];
  return lines.filter((x) => x.length < 40 && /^(?:\p{Lu}|\d+\.\s+\p{L})/u.test(x) && !/[:,\d]/.test(x.replace(/^\d+\.\s/, "")) && !names.includes(x));
}

export function smvakOutage(r, { kind, oblast }) {
  // 14. 12.: „Podhradí - Krásné Pole I. a II.větev KSV“ (Oblast OOV) je větev oblastního vodovodu, ne obec – obec je
  // na začátku lokalizace („Raduň, Gudrichova č.124 - vývěr vody“)
  const pipe = /větev|vodovod|\bKSV\b|\bOOV\b/i.test(r["Obec"] || "") ? /^\s*(\p{Lu}[\p{L} .-]*?)\s*,/u.exec(r["Předběžná lokalizace poruchy"] || "") : null;
  const [obec, cast] = pipe ? [pipe[1]] : String(r["Obec"] || "").split(/,\s*/);
  const own = kind === "porucha" ? [streetFromLocation(r["Předběžná lokalizace poruchy"], [obec, cast])].filter(Boolean) : splitStreets(r["Ulice"]);
  // jedna ulice jednou, i když ji zdroj napíše s jinou diakritikou („Bartoníčkova“ i „Bartoníčková“, kontrola 4. 12.)
  const seenStreet = new Set();
  const streetList = [...own, ...smvakAreaStreets(r["Dotčená oblast"]), ...(kind === "porucha" ? smvakFaultLines(r["Dotčená oblast#lines"], own[0], [obec, cast]) : smvakAreaLines(r["Dotčená oblast#lines"], r["Ulice"]))].filter((x) => {
    const k = x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return !seenStreet.has(k) && seenStreet.add(k);
  });
  const street = streetList[0] || null;
  // porucha na přípojce = jeden dům: párovat podle čísla domu, ne celé ulice („Palackého, čp. 127“, „Na Olšinách 365/4“)
  const loc = r["Předběžná lokalizace poruchy"] || "";
  let hn = kind === "porucha" && street && /přípoj/i.test(loc) ? /(?:čp\.|č\.\s?p\.)\s*(\d+)|\s(\d+)\/(\d+[a-z]?)\b/i.exec(loc) : null;
  // 29. 12.: „Sviadnov, Na drahách 434 – selhání funkce přípojkového uzávěru“ – číslo domu hned za ulicí, bez „čp.“
  if (!hn && kind === "porucha" && street && /přípoj/i.test(loc)) {
    const m = new RegExp(`${street.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+(\\d+[a-z]?)(?![\\w/])`, "i").exec(loc);
    if (m) hn = [m[0], m[1]];
  }
  const house = hn ? { t: `${street} ${hn[1] || `${hn[2]}/${hn[3]}`}`, s: street, cp: hn[1] || hn[2], co: hn[3] || null } : null;
  const nz = r["Způsob náhradního zásobování"] || "";
  const umisteni = r["Umístění náhradního zdroje pitné vody"] || "";
  const cisterna = /cistern/i.test(nz) || umisteni;
  const area = r["Dotčená oblast"] && !/^viz map/i.test(r["Dotčená oblast"]) ? r["Dotčená oblast"] : "";
  const start = kind === "porucha" ? czDateTime(`${r["Datum"]} 00:00`)?.slice(0, 10) + "T00:00" : czDateTime(r["Plánované zahájení"]);
  const castObce = cast && cast !== obec ? cast : null;
  return {
    uid: `smvak:${r["Číslo"]}`,
    provider: "smvak",
    src: "smvak",
    utility: "voda",
    kind,
    status: kind === "porucha" ? "probiha" : "planovana",
    place: [streetList.slice(0, 3).join(", "), [obec, castObce].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
    obec: obec || null,
    castObce,
    mestskaCast: null,
    streets: streetList,
    addressesCount: house ? 1 : 0,
    addresses: house ? [house] : [],
    lat: null,
    lon: null,
    start, // u poruchy den nahlášení (bez času)
    endEst: czDateTime(r["Plánované ukončení orientačně"] || r["Plánované ukončení"]),
    relief: cisterna ? { nahradniZasobovani: true, ...(umisteni ? { cisterny: [{ adresa: umisteni, naMiste: true }] } : {}) } : null,
    description: cutText([r["Předběžná lokalizace poruchy"], area, nz, r["Důvod odstávky"]].filter(Boolean).join(" – "), 500) || null,
    company: "Severomoravské vodovody a kanalizace",
    sourceUrl: SMVAK + (kind === "porucha" ? "TroubleView.aspx" : "PlannedShutdowns.aspx"),
    reportedOn: kind === "porucha" ? start?.slice(0, 10) : undefined,
    geoQuery: street ? `${street}, ${obec}` : castObce ? `${castObce}, ${obec}` : obec,
    geoNear: SMVAK_OBLAST[oblast[r["Obec"]] || oblast[obec]] || SMVAK_OBLAST.Ostrava,
  };
}

export function parseSmvak(troublesHtml, plannedHtml) {
  const t = parseSmvakTable(troublesHtml, "Datum");
  const p = parseSmvakTable(plannedHtml, "Číslo");
  return [
    // zkušební záznam provozovatele („Opava, test“, 9. 12.) – žádný výpadek
    ...t.rows.filter((r) => r["Číslo"] && !/^\s*test\w*\s*$/i.test(r["Předběžná lokalizace poruchy"] || "")).map((r) => smvakOutage(r, { kind: "porucha", oblast: t.oblast })),
    ...p.rows.filter((r) => r["Číslo"]).map((r) => smvakOutage(r, { kind: "planovana", oblast: p.oblast })),
  ];
}

/** Poloha z RÚIAN: kandidát nejblíž zadanému bodu (rozliší stejnojmenné obce). */
export async function geocodeNear(text, near, maxKm = null, obec = null) {
  // s omezením vzdálenosti víc kandidátů: blízká „Chrášťany“ (část Hulína) jsou až 13. za pěti obcemi jinde (19. 12.)
  const p = new URLSearchParams({ SingleLine: text, f: "json", outSR: "4326", maxLocations: maxKm ? "30" : "8" });
  let c = placeCandidates(await fetchJson(`${GEOCODE}?${p}`, { timeoutMs: 6000 }));
  // jen kandidáti v oblasti provozovatele: „Lhota“ u Vyškova nesmí skončit 42 km daleko (kontrola 1. 12.)
  const km = (x) => Math.hypot((x.location.y - near[0]) * 111, (x.location.x - near[1]) * 72);
  if (maxKm) c = c.filter((x) => km(x) <= maxKm);
  if (obec) c = c.filter((x) => inTown(x.address, obec));
  if (!c.length) return null;
  const d = (x) => (x.location.y - near[0]) ** 2 + ((x.location.x - near[1]) * 0.65) ** 2;
  // přesná shoda názvu má přednost před blízkostí („Návsí“ = obec, ne ulice „K Návsi, Ostrava“ blíž ke středu oblasti)
  const norm = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
  const exact = (x) => (norm(x.address) === norm(text) ? 0 : 1);
  const best = c.sort((a, b) => exact(a) - exact(b) || d(a) - d(b))[0];
  return { lat: best.location.y, lon: best.location.x };
}

/** Doplní polohu podle o.geoQuery (paměť z minulého stavu, rozpočet dotazů). */
/**
 * Zdroj uvádí jako obec část obce („Staměřice“ = část obce Dolní Újezd): RÚIAN nemá obec toho jména, jen
 * část obce a adresy „Staměřice 88, 75125 Dolní Újezd“ -> {obec: "Dolní Újezd", castObce: "Staměřice"}.
 * Výsledek se drží u výpadku (`obecFix`), dotaz jen u nového názvu. ČEZ a ČEZ Teplárenská mají obce z registru.
 */
const PART_FIX = new Map();
export async function fixPartsAsTowns(outages, prevList, geo = null, budget = 3) {
  const prev = new Map((prevList || []).filter((o) => o.obecFix).map((o) => [o.uid, o.obecFix]));
  for (const o of outages) {
    if (!o.obec || o.castObce || o.src === "cez" || o.src === "cezt") continue;
    let fix = prev.get(o.uid);
    const pk = `${o.obec}|${o.geoNear || ""}`;
    if (fix?.from !== o.obec) fix = PART_FIX.get(pk);
    if (fix === undefined) {
      if (budget-- <= 0 || !takeGeo(geo)) continue;
      try {
        const p = new URLSearchParams({ SingleLine: o.obec, f: "json", outSR: "4326", maxLocations: "30" });
        const c = (await fetchJson(`${GEOCODE}?${p}`, { timeoutMs: 6000 })).candidates || [];
        const name = (x) => String(x.address || "").toLowerCase();
        // 14. 12.: dva „Rychtářovy“ (u Vyškova a v Brlohu) – adresa musí být blízko oblasti zdroje (geoNear), jinak nic
        const nearKm = (x, km) => !o.geoNear || !x.location || km == null || Math.hypot((x.location.y - o.geoNear[0]) * 111, (x.location.x - o.geoNear[1]) * 71) <= km;
        // obec stejného jména jinde v ČR se nepočítá (19. 12.: VaK Kroměříž „Chrášťany“ = část Hulína, obcí Chrášťany je 5 v Čechách)
        const townKm = o.geoMaxKm ?? (!o.geoNear || GEO_WIDE.has(o.src) ? null : 40);
        const isTown = c.some((x) => x.attributes?.Type === "Obec" && name(x) === o.obec.toLowerCase() && nearKm(x, townKm));
        const part = c.find((x) => x.attributes?.Type === "CastObce" && name(x) === o.obec.toLowerCase() && nearKm(x, townKm));
        let parent = isTown || !part ? null : (/,\s*\d{3}\s?\d{2}\s+(.+)$/.exec(c.find((x) => x.attributes?.Type === "AdresniMisto" && nearKm(x, 40))?.address || "") || [])[1];
        // bez adresy mezi kandidáty: obec, ve které leží bod části obce (RÚIAN)
        if (!parent && !isTown && part?.location && o.geoNear) {
          if (!takeGeo(geo)) continue; // zkusí se v dalším běhu
          parent = (await obecForPoint(part.location.y, part.location.x))?.nazev; // chyba -> catch níž, bez zapamatování
        }
        fix = parent && parent !== o.obec ? { from: o.obec, to: parent } : null;
        PART_FIX.set(pk, fix);
      } catch {
        continue;
      }
    }
    if (!fix) continue;
    o.castObce = fix.from;
    o.obec = fix.to;
    o.obecFix = fix;
    if (o.place) o.place = o.place.replace(new RegExp(`(^|· )${fix.from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), `$1${fix.to} – ${fix.from}`);
  }
  return outages;
}

// verze geokódování: polohy z dřívější verze se spočítají znovu (4 = jen kandidáti v okruhu oblasti, 3. 12.)
const GEO_V = 4;
const GEO_WIDE = new Set(["cezt", "desky", "cez", "egd"]);
/**
 * Ulice ve 2./3. pádě z textu oznámení → 1. pád (Trutnov 10. 12.: „ul. Horské“ = Horská, „Svatojanského náměstí“ =
 * Svatojanské náměstí). Jen jednoslovný přívlastek (-ské/-cké/-ní se nemění) a „-ského/-ckého náměstí“; jinak null.
 */
const GEO_MISS_V = 4; // 3: 11. 12. – neúspěchy uložené z chybové odpovědi geokodéru se zkusí znovu; 4: 19. 12. – 30 kandidátů v okruhu zdroje
export function nominativeStreet(s) {
  const t = String(s || "").trim();
  let m = /^(\p{Lu}\p{Ll}+)(s|c)ké$/u.exec(t);
  if (m) return `${m[1]}${m[2]}ká`;
  m = /^(\p{Lu}\p{Ll}+)(s|c)kého\s+(náměstí|nábřeží)$/u.exec(t);
  if (m) return `${m[1]}${m[2]}ké ${m[3]}`;
  return null;
}

export async function locateByQuery(outages, prevList, budget = 12, geo = null) {
  await fixPartsAsTowns(outages, prevList, geo);
  // „bez polohy“ platí jen z verze hledání GEO_MISS_V – po vylepšení hledání (1. pád ulice, záloha přes obec) se staré
  // neúspěchy zkusí jednou znovu, ostatní polohy zůstávají
  const known = new Map((prevList || []).filter((o) => (typeof o.lat === "number" || (o.geoMiss && o.geoMissV === GEO_MISS_V)) && o.geoV === GEO_V).map((o) => [o.uid, o]));
  // poloha ze starší verze geokódování: drží se, dokud na přepočet nezbude rozpočet (jinak výpadek po zvýšení
  // GEO_V na hodiny zmizí z mapy – 3. 12. 34 odstávek ČEZ); geoV zůstává starý, takže se později přepočítá
  const older = new Map((prevList || []).filter((o) => typeof o.lat === "number" && o.geoV !== GEO_V).map((o) => [o.uid, o]));
  for (const o of outages) {
    const k = known.get(o.uid);
    // neúspěch s jiným dosahem hledání (geoMaxKm) se zkusí znovu – po rozšíření území zdroje (VODAKVA, Stříbro)
    if (k && k.geoQuery === o.geoQuery && !(k.geoMiss && (k.geoMaxKm ?? null) !== (o.geoMaxKm ?? null))) {
      if (k.geoMiss) [o.geoMiss, o.geoMissV] = [true, GEO_MISS_V];
      else {
        [o.lat, o.lon, o.geoCoarse] = [k.lat, k.lon, k.geoCoarse];
        if (k.streets && k.geoFixed) [o.streets, o.place, o.placeSrc] = [k.streets, k.place, k.placeSrc]; // ulice opravená do 1. pádu při hledání
      }
      o.geoV = GEO_V;
      continue;
    }
    if (!o.geoQuery) continue;
    if (budget-- <= 0 || !takeGeo(geo)) {
      const old = older.get(o.uid);
      if (old && old.geoQuery === o.geoQuery && typeof o.lat !== "number") [o.lat, o.lon, o.geoCoarse, o.geoV] = [old.lat, old.lon, old.geoCoarse, old.geoV];
      continue;
    }
    try {
      // zdroje s územím po celé ČR (ČEZ, desky, ČEZ Teplárenská) bez omezení, VAS má velké území, ostatní do 40 km
      const maxKm = o.geoMaxKm ?? (!o.geoNear || GEO_WIDE.has(o.src) ? null : 40);
      let g = await geocodeNear(o.geoQuery, o.geoNear || [49.8, 15.5], maxKm);
      // poloha jen obce / části obce (ne ulice) = hrubá – párování podle ulice pak počítá s větším okruhem
      let coarse = !(o.streets || []).length || !o.geoQuery.includes(o.streets[0]);
      // ulice ve 2. pádě („Horské, Trutnov“) – RÚIAN zná jen 1. pád; když ho najde, opraví se i ulice a místo
      const st = (o.streets || [])[0];
      const nom = !g && st && o.geoQuery.includes(st) ? nominativeStreet(st) : null;
      if (nom && budget-- > 0 && takeGeo(geo)) {
        g = await geocodeNear(o.geoQuery.replace(st, nom), o.geoNear || [49.8, 15.5], maxKm);
        if (g) {
          o.streets = o.streets.map((x) => (x === st ? nom : x));
          if (o.place) o.place = o.place.replace(st, nom);
          o.geoFixed = true;
        }
      }
      // „Mošnov PZ 2“ (průmyslová zóna) apod. -> zkusit samotnou obec
      const simpler = String(o.obec || "").replace(/\s+[A-ZÚŽ]{1,3}\s*\d*$/, "");
      let gaveUp = false;
      if (!g && simpler && simpler !== o.geoQuery) {
        if (budget-- > 0 && takeGeo(geo)) {
          g = await geocodeNear(simpler, o.geoNear || [49.8, 15.5], maxKm);
          coarse = true;
        } else gaveUp = true; // záloha přes obec se nezkusila (limit dotazů) – příště znovu, ne „bez polohy“ natrvalo
      }
      if (g) [o.lat, o.lon, o.geoCoarse] = [g.lat, g.lon, coarse || undefined];
      else if (!gaveUp) [o.geoMiss, o.geoMissV] = [true, GEO_MISS_V];
      o.geoV = GEO_V;
    } catch (err) {
      // příště; do logu cronu (SmVaK 3. 12. bez polohy u všech 29 výpadků, chyba se dřív ztrácela)
      if (geo) {
        geo.fail = (geo.fail || 0) + 1;
        geo.err ||= `${o.src || ""} ${String(err.message || err).slice(0, 120)}`;
      }
    }
  }
  for (const o of outages) {
    delete o.geoNear;
    delete o.geoMaxKm;
  }
  return outages;
}

/**
 * Ochrana webu SmVaK občas místo přehledu vrátí stránku „Neoprávněná aktivita“ se stavem 200. Bez kontroly vypadá jako
 * prázdný přehled a ukončí všechny výpadky (1. 1. 2027 05:08 UTC: 6 najednou). Je to chyba zdroje, minulá data zůstanou.
 */
export function assertSmvakPage(html, what) {
  if (/<title>\s*Neoprávněná aktivita|Zjištěná neoprávněná aktivita/i.test(String(html || ""))) throw new Error(`SmVaK: ${what} – web dotaz odmítl (Neoprávněná aktivita)`);
}

export const SMVAK_PAGES = { "smvak-poruchy": SMVAK + "TroubleView.aspx", "smvak-odstavky": SMVAK + "PlannedShutdowns.aspx" };

/** Stránka SmVaK, jak ji relay smí uložit: ne blokační stránka a s formulářem přehledu `page` (TroubleView, PlannedShutdowns). */
export function smvakPageOk(html, page) {
  try {
    assertSmvakPage(html, "");
  } catch {
    return false;
  }
  return String(html || "").includes(`action="./${page}.aspx"`);
}

// Od 1. 1. 2027 firewall SmVaK (Radware) odmítá IP adresy Cloudflare i Oracle, z domácího připojení stránky jdou:
// při selhání přímého stažení čerstvá kopie z relay (ADR 0040, doplněk 1. 1. 2027)
export async function loadSmvak(ctx = {}) {
  const page = (key, what) =>
    viaRelay(
      async () => {
        const html = await fetchText(SMVAK_PAGES[key], { timeoutMs: 15000 });
        assertSmvakPage(html, what);
        return html;
      },
      ctx.relay,
      key,
      Date.now(),
      "body",
    );
  const [t, p] = await Promise.all([page("smvak-poruchy", "poruchy"), page("smvak-odstavky", "odstávky")]);
  return locateByQuery(parseSmvak(t, p), ctx.prev?.smvak, 12, ctx.geo);
}

// ---------- teplo: Plzeňská teplárenská a EOP (Pardubice, Hradec Králové) ----------
// Obě stránky mají tabulku po adresách (adresa, od, do). Řádky se stejným termínem a popisem
// tvoří jeden výpadek; každou adresu najdeme v RÚIAN (paměť mezi běhy, rozpočet dotazů).

export const PLTEP_URL = "https://www.pltep.cz/odstavky/";
export const EOP_URL = "https://www.eop.cz/odstavky-a-poruchy";

/** „9. 12. 2026 04:00“ / „30.11. 2026 07:30“ -> „2026-12-09T04:00“ */
export const czLooseDateTime = (s) => {
  const m = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(\d{1,2}):(\d{2})/.exec(String(s || ""));
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5]}` : null;
};

/** „Macanova 2424-7“ -> čísla 2424…2427; „Lábkova 16“ -> [16] */
/**
 * „Ulice 12“, „Ulice 2424-7“, „Ulice 921/16“ → adresy. `orient`: samotné číslo pod 1000 je číslo orientační
 * (Plzeňská teplárenská, Teplárny Brno: „Lábkova 16“ = Lábkova 921/16) – jinak by se párovalo s č. p.
 */
export function expandHouse(text, { orient = false } = {}) {
  // 10. 12.: „Francouzská 70a“ – písmeno za číslem patří k číslu (dřív celé „Francouzská 70a“ jako ulice)
  const lt = /^(.*?)\s+(\d+)([a-z])$/.exec(String(text || "").trim());
  if (lt) return [{ t: `${lt[1]} ${lt[2]}${lt[3]}`, s: lt[1], cp: orient ? null : lt[2] + lt[3], co: orient ? lt[2] + lt[3] : null }];
  const m = /^(.*?)\s+(\d+)(?:\s*-\s*(\d+))?(?:\/(\d+\w?))?$/.exec(String(text || "").trim());
  if (!m) return [{ t: text, s: text, cp: null, co: null }];
  const from = Number(m[2]);
  let to = m[3] ? Number(m[3]) : from;
  if (m[3] && m[3].length < m[2].length) to = Number(m[2].slice(0, m[2].length - m[3].length) + m[3]); // 2424-7 -> 2427
  if (!(to >= from && to - from <= 30)) to = from;
  const out = [];
  for (let n = from; n <= to; n++) {
    const co = !m[4] && orient && n < 1000;
    out.push({ t: `${m[1]} ${n}${m[4] ? `/${m[4]}` : ""}`, s: m[1], cp: co ? null : String(n), co: co ? String(n) : m[4] || null });
  }
  return out;
}

const tableRows = (html) =>
  (html.match(/<tr[\s\S]*?<\/tr>/g) || []).map((tr) => [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => cellText(x[1])));

/** Seskupí řádky {addr, obec, start, end, info} do výpadků. */
function groupHeat(rows, { provider, company, sourceUrl, orient = false }) {
  const groups = new Map();
  for (const r of rows) {
    const key = [r.obec, r.start, r.end, r.info || ""].join("|");
    if (!groups.has(key)) groups.set(key, { ...r, addresses: [] });
    for (const a of expandHouse(r.addr.trim(), { orient })) {
      a.t = a.t.trim();
      a.s = a.s ? a.s.trim() : a.s;
      if (!groups.get(key).addresses.some((x) => x.t === a.t)) groups.get(key).addresses.push(a);
    }
  }
  return [...groups.values()].map((g) => {
    // ulice bez ohledu na velikost písmen („Na Dlouhých“ / „Na dlouhých“ v téže odstávce, Plzeň 22. 12.)
    const seenSt = new Map();
    for (const st of g.addresses.map((a) => a.s).filter(Boolean)) if (!seenSt.has(st.toLowerCase())) seenSt.set(st.toLowerCase(), st);
    const streets = [...seenSt.values()];
    const porucha = /havári|porucha|poruch/i.test(g.info || "");
    // teplárna rozvádí v areálech i pitnou vodu („Odstávka pitné vody“, Plzeňská teplárenská 7. 12.)
    const water = /pitné vody/i.test(g.info || "") && !/tepl/i.test(g.info || "");
    return {
      uid: `${provider}:${hashKey(`${g.obec}|${g.start}|${g.raw || g.addresses[0]?.t}`)}`,
      provider,
      src: provider,
      utility: water ? "voda" : "teplo",
      subUtility: water ? null : /teplé vody/i.test(g.info || "") && !/tepla a/i.test(g.info || "") ? "tepla-voda" : "teplo",
      kind: porucha ? "porucha" : "planovana",
      status: "planovana",
      place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), g.obec].filter(Boolean).join(" · "),
      obec: g.obec,
      castObce: null,
      mestskaCast: null,
      streets,
      addressesCount: g.addresses.length,
      addresses: g.addresses,
      lat: null,
      lon: null,
      start: g.start,
      endEst: g.end,
      relief: null,
      description: g.info ? cutText(g.info, 400) : null,
      company,
      sourceUrl,
    };
  });
}

export function parsePltep(html) {
  const rows = [];
  for (const tr of html.match(/<tr[^>]*shutdown__item[\s\S]*?<\/tr>/g) || []) {
    const c = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => cellText(x[1]));
    const start = czLooseDateTime(c[1]);
    // interní označení odběrných míst areálu („Tylova 1/57, NH1.5.1.1A“, „TylovabDEPOVS 1/57, b.116, DEPO VS3“, 7. 12.) -> „Tylova 1/57“
    const addr = (c[0] || "")
      .replace(/,\s*(?:NH\d|b\.\s*\d|DEPO\b).*$/u, "")
      // „Hřbitovní 3a, ZZS PK“ – název objektu za číslem není adresa; „NaTerasách 5“ -> „Na Terasách 5“
      .replace(/(\d[\w/]*)\s*,\s*[^\d,]+$/u, "$1")
      .replace(/^(Na|Nad|Pod|Za|U|Ke?|Ve?)(\p{Lu}\p{Ll})/u, "$1 $2")
      .replace(/^(\p{L}*?\p{Ll})b?\p{Lu}{2,}\p{L}*(?=\s)/u, "$1")
      // web lepí přídavné jméno k druhu ulice („Chodskénáměstí 2“, „Klatovskátřída 51“, 15. 12.)
      .replace(/([éáýíy])(náměstí|třída|nábřeží|sady|alej|stezka|cesta)(?=\s|\d|$)/u, "$1 $2")
      // 16. 12.: „Luční - tréninkový trávník“, „sady 5. května 21 - SPSŠ“ – poznámka za pomlčkou není adresa
      .replace(/\s+[-–]\s+(?!\d).*$/u, "")
      .trim();
    if (addr && start) rows.push({ addr, obec: "Plzeň", start, end: czLooseDateTime(c[2]), info: c[3] || "" });
  }
  return groupHeat(rows, { provider: "pltep", company: "Plzeňská teplárenská", sourceUrl: PLTEP_URL, orient: true });
}

export function parseEop(html) {
  const rows = [];
  // komentáře pryč (EOP má v řádku zakomentovanou buňku s obcí – nesmí na ní záviset počet sloupců)
  for (const c of tableRows(html.replace(/<!--[\s\S]*?-->/g, ""))) {
    if (c.length < 3) continue;
    const start = czLooseDateTime(c[c.length - 2]);
    if (!start) continue;
    const full = c[0].replace(/\s+,/g, ",").trim();
    const parts = full.split(/\s*,\s*/);
    const obec = parts.length > 1 ? parts[parts.length - 1] : "Pardubice";
    const addr = (parts.length > 1 ? parts.slice(0, -1).join(", ") : full).trim();
    rows.push({ addr, obec, start, end: czLooseDateTime(c[c.length - 1]), info: "" });
  }
  return groupHeat(rows, { provider: "eop", company: "Elektrárny Opatovice (EOP)", sourceUrl: EOP_URL });
}

// Tepelné hospodářství Hradec Králové (průzkum 3. 12.): seznam karet „4. 12. 2026 8:00 - 15:00“ s větou „V době od … do …
// bude přerušena dodávka (tepla i) teplé vody z předávací stanice B 01 v DPS Václavkova 1613-1614 / v ulicích Truhlářská,
// k Zastávce a K Sokolovně z důvodu …“. Robots nic nezakazuje, jeden požadavek.
export const THHK_URL = "https://www.thhk.cz/Odstavky.html";

/** Ulice nebo adresy z věty THHK: „v ulicích A, b a C“ -> ulice, jinak „Václavkova 1613-1614“ -> adresy. */
export function thhkPlaces(text) {
  const t = String(text || "").replace(/\s+/g, " ");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // tečka za iniciálou („E. Beneše“) větu nekončí
  const streets = /\b[vV]\s+ulic(?:i|ích)\s+(.+?)(?=\s+z\s+důvodu|;|(?<!(?:^|\s)[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ])\.|$)/u.exec(t);
  if (streets) return splitStreets(streets[1]).map(cap);
  // jen slova s malými písmeny („DPS“ a „B 01“ / „D 36“ = označení stanice nejsou ulice)
  // „V Lipkách 1609“ (předložka patří k ulici), „Farářství 1769, 1770“ = dvě adresy (rozsah „1374 - 1375“ rozloží groupHeat)
  return [...t.matchAll(/((?:(?:V|Ve|Na|U|K|Ke|Pod|Nad|Za|Před)\s+)?\p{Lu}\p{Ll}+(?:\s+\p{Lu}\p{Ll}+)?)\s+(\d{1,4}(?:\s*[-–,]\s*\d{1,4})*)(?![\d.:])/gu)].flatMap((x) =>
    x[2].replace(/\s+/g, "").split(",").map((n) => `${x[1]} ${n}`));
}

export function parseThhk(html) {
  const out = [];
  for (const card of String(html || "").split(/<div class="odstavka-cont">/).slice(1)) {
    const link = (/href="(\/id-\d+\/[^"]+)"/.exec(card) || [])[1];
    const text = cellText((/<div class="odstavka-text">([\s\S]*?)<\/div>/.exec(card) || [])[1] || "");
    const dt = "(\\d{1,2}\\.\\s*\\d{1,2}\\.\\s*\\d{4}\\s+\\d{1,2}:\\d{2})";
    const m = new RegExp(`od\\s+${dt}\\s+do\\s+${dt}`).exec(text);
    const start = m && czLooseDateTime(m[1]);
    const where = thhkPlaces(text);
    if (!start || !where.length) continue;
    const rows = where.map((addr) => ({ addr, obec: "Hradec Králové", start, end: czLooseDateTime(m[2]), info: text }));
    for (const o of groupHeat(rows, { provider: "thhk", company: "Tepelné hospodářství Hradec Králové", sourceUrl: link ? `https://www.thhk.cz${link}` : THHK_URL })) {
      // „dodávka tepla i teplé vody“ = teplo; jen „dodávka teplé vody“ = teplá voda
      o.subUtility = /dodávk\S*\s+tepla\b/i.test(text) ? "teplo" : "tepla-voda";
      // „přerušení dodávky elektrické energie dodavatelem“ není porucha teplárny
      o.kind = /havári|poruch/i.test(text) ? "porucha" : "planovana";
      // „v ulicích A, B a C“ = celé ulice, ne 3 adresy (článek by psal „Týká se 3 adres“); polohu dál hledá podle ulic
      if (!o.addresses.some((a) => a.cp || a.co)) o.addressesCount = 0;
      out.push(o);
    }
  }
  return out;
}

// Energetika Třinec (hlídání od 1. 12., první položka 3. 12.): odstávky se zatím objevují jen jako ručně vložená výstraha
// (`<div class="alert …">` nad prázdným seznamem `list-outages`) s větou „bude dne <b>4. 12. 2026</b> … přerušena dodávka
// tepla pro vytápění i pro ohřev teplé vody pro ulice <b>Frýdecká, Lesní, Rovná, Zelená</b>“. Výstraha visí i po termínu,
// proto se bere jen do konce dne. Seznam `list-outages` dál hlídá `src/probes.js` (formát položek zatím neznáme).
export const ETAS_URL = "https://etas.trz.cz/odstavky/";
export function parseEtas(html, nowLocal) {
  const out = [];
  const main = String(html || "").split(/<main\b/)[1] || "";
  for (const chunk of main.split(/<div class="alert\b/).slice(1)) {
    const box = chunk.split(/<div class="row list-outages"|<!--\s*\/DOČASNÁ/)[0];
    const head = cellText((/<h\d[^>]*>([\s\S]*?)<\/h\d>/.exec(box) || [])[1] || "");
    const text = [...box.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((x) => cellText(x[1])).join(" ").replace(/\s+/g, " ").trim();
    const all = `${head} ${text}`;
    const d = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(text);
    if (!d || !/přeruš|odstáv|omezen|havári|poruch/i.test(all)) continue;
    const day = `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}`;
    const tm = /od\s+(\d{1,2})[:.](\d{2})\s*(?:hod\.?\s*)?(?:do|-|–)\s*(\d{1,2})[:.](\d{2})/.exec(text);
    const hm = (h, m) => `${h.padStart(2, "0")}:${m}`;
    const start = `${day}T${tm ? hm(tm[1], tm[2]) : "00:00"}`;
    const end = `${day}T${tm ? hm(tm[3], tm[4]) : "23:59"}`;
    if (end <= nowLocal) continue;
    const sm = /\bulic(?:e|i|ích)\s+(.+?)(?=\s+z\s+důvodu|[.;]\s|\.$|$)/i.exec(text);
    const streets = sm ? splitStreets(sm[1]).filter((x) => /^\p{Lu}/u.test(x)) : [];
    const rows = (streets.length ? streets : [""]).map((addr) => ({ addr, obec: "Třinec", start, end, info: cutText(noContacts(text), 400) }));
    for (const o of groupHeat(rows.filter((r) => r.addr), { provider: "etas", company: "Energetika Třinec", sourceUrl: ETAS_URL })) {
      o.subUtility = /dodávk\S*\s+tepla\b/i.test(all) ? "teplo" : "tepla-voda";
      o.kind = /havári|poruch/i.test(all) ? "porucha" : "planovana";
      o.addressesCount = 0; // celé ulice, ne adresy
      out.push(o);
    }
  }
  return out;
}
export async function loadEtas(ctx = {}) {
  return locateAddresses(parseEtas(await fetchText(ETAS_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.etas, 6, ctx.geo);
}

/** Střed okresu z RÚIAN („Plzeň-jih“ -> {lat, lon}) – výchozí bod pro obce stejného jména (Lhota, Újezd). */
export async function okresPoint(name) {
  const p = new URLSearchParams({ SingleLine: name, f: "json", outSR: "4326", maxLocations: "8" });
  const r = await fetchJson(`${GEOCODE}?${p}`, { timeoutMs: 6000 });
  const c = (r?.candidates || []).find((x) => x.attributes?.Type === "Okres" && String(x.address).toLowerCase() === String(name).toLowerCase());
  return c ? { lat: c.location.y, lon: c.location.x } : null;
}

/** Poloha každé adresy z RÚIAN (paměť podle textu adresy z minulého stavu). U známého okresu (úřední desky)
 *  se hledá u jeho středu – „Lhota“ v okrese Kladno nesmí skončit u Zlína. */
export async function locateAddresses(outages, prevList, budget = 15, geo = null) {
  const known = new Map();
  // 28. 12.: dům ve vsi bez ulic („Lhotka 33“) má v RÚIAN tvar „č.p. 33, 75124 Lhotka“; dotaz „Lhotka 33, Lhotka“ vracel
  // Lhotku jako část jiné obce (Zlín, 29 km vedle) – proto dotaz s „č.p.“ a jen adresy v téže obci
  const plain = (o, a) => !a.s && (a.cp || a.ce) && a.t === `${o.obec} ${a.cp || a.ce}`;
  const tk = (o) => (o.okres ? `${o.obec}@${o.okres}` : o.obec); // stejný název obce v jiném okrese = jiné místo
  for (const o of prevList || []) {
    if (o.okres && o.okresNear) known.set(`okres|${o.okres}`, o.okresNear);
    // polohy domů bez ulice uložené starším postupem (bez `geoObec`) se zjistí znovu
    for (const a of o.addresses || []) if ((typeof a.lat === "number" || a.geoMiss) && (o.geoObec || !plain(o, a))) known.set(`${tk(o)}|${a.t}`, a);
    if (o.geoCoarse && typeof o.lat === "number") known.set(`${tk(o)}|`, { lat: o.lat, lon: o.lon });
    else if (o.geoTownMiss) known.set(`${tk(o)}|`, { geoMiss: true });
  }
  // doplní souřadnice adres výpadku, dotazem nejvýš u `max` nových
  const fill = async (o, max = Infinity) => {
    if (o.okres && !known.has(`okres|${o.okres}`) && budget-- > 0 && takeGeo(geo)) {
      try {
        const pt = await okresPoint(o.okres);
        known.set(`okres|${o.okres}`, pt ? [pt.lat, pt.lon] : null);
      } catch {
        /* příště */
      }
    }
    const near = o.okres ? known.get(`okres|${o.okres}`) : null;
    if (near) o.okresNear = near;
    const find = (q, obec = null) => (near ? geocodeNear(q, near, 60, obec) : geocodeText(q, obec));
    if (o.addresses.some((a) => plain(o, a))) o.geoObec = true;
    for (const a of o.addresses) {
      if (typeof a.lat === "number" || a.geoMiss) continue;
      const k = known.get(`${tk(o)}|${a.t}`);
      if (k) {
        if (k.geoMiss) a.geoMiss = true;
        else [a.lat, a.lon] = [k.lat, k.lon];
        continue;
      }
      if (max-- <= 0 || budget-- <= 0 || !takeGeo(geo)) continue;
      try {
        const g = plain(o, a) ? await find(`${a.cp ? "č.p." : "č.ev."} ${a.cp || a.ce}, ${o.obec}`, o.obec) : await find(`${a.t}, ${o.obec}`);
        if (g) [a.lat, a.lon] = [g.lat, g.lon];
        else a.geoMiss = true;
        known.set(`${tk(o)}|${a.t}`, a);
      } catch {
        /* příště */
      }
    }
    return find;
  };
  // nejdřív po jedné adrese výpadkům, které ještě žádnou polohu nemají: oznámení s 279 adresami (Přerov 22. 12.) jinak
  // vyčerpalo rozpočet na hodiny a menší za ním nebyla na mapě
  for (const o of outages) if (!o.addresses.some((a) => known.has(`${tk(o)}|${a.t}`))) await fill(o, 1);
  for (const o of outages) {
    const find = await fill(o);
    const pts = o.addresses.filter((a) => typeof a.lat === "number");
    if (pts.length) [o.lat, o.lon] = centroidOf(pts);
    else if (o.obec) {
      // žádná adresa nenalezena (např. „Fáblovka 400“) – aspoň poloha obce, hrubá (větší okruh párování)
      const k = known.get(`${tk(o)}|`);
      if (k) {
        if (!k.geoMiss) [o.lat, o.lon, o.geoCoarse] = [k.lat, k.lon, true];
        else o.geoTownMiss = true;
      } else if (budget-- > 0 && takeGeo(geo)) {
        try {
          const g = await find(o.obec);
          known.set(`${tk(o)}|`, g ? { lat: g.lat, lon: g.lon } : { geoMiss: true });
          if (g) [o.lat, o.lon, o.geoCoarse] = [g.lat, g.lon, true];
          else o.geoTownMiss = true;
        } catch {
          /* příště */
        }
      }
    }
  }
  return outages;
}

export async function loadPltep(ctx = {}) {
  return locateAddresses(parsePltep(await fetchText(PLTEP_URL, { timeoutMs: 15000 })), ctx.prev?.pltep, 15, ctx.geo);
}
export async function loadThhk(ctx = {}) {
  return locateAddresses(parseThhk(await fetchText(THHK_URL, { timeoutMs: 15000 })), ctx.prev?.thhk, 10, ctx.geo);
}

export async function loadEop(ctx = {}) {
  return locateAddresses(parseEop(await fetchText(EOP_URL, { timeoutMs: 15000 })), ctx.prev?.eop, 15, ctx.geo);
}

// ---------- teplo: Teplárny Brno ----------
// Seznam „Výkopy, odstávky a poruchy“ (kategorie Odstávky) – termín po dnech a adresa v titulku.
// Detail (text oznámení) stahujeme jen u nových položek: upřesní čas začátku a teplo × teplá voda.

export const TB_URL = "https://www.teplarny.cz/cs/odstavky-a-poruchy";
const CZ_MON = { led: 1, úno: 2, bře: 3, dub: 4, kvě: 5, čvn: 6, čvc: 7, srp: 8, zář: 9, říj: 10, lis: 11, pro: 12 };

/** „27. lis 2026 - 1. pro 2026“ -> {from: "2026-11-27", to: "2026-12-01"} */
export function parseCzRange(text) {
  const parts = [...String(text || "").matchAll(/(\d{1,2})\.\s*([a-záéíóúůýčďěňřšťž]{3})[a-záéíóúůýčďěňřšťž]*\s*(\d{4})?/gi)];
  if (!parts.length) return null;
  const year = parts.find((x) => x[3])?.[3];
  const d = (x) => {
    const m = CZ_MON[x[2].toLowerCase()];
    return m && (x[3] || year) ? `${x[3] || year}-${String(m).padStart(2, "0")}-${x[1].padStart(2, "0")}` : null;
  };
  return { from: d(parts[0]), to: d(parts[parts.length - 1]) };
}

export function parseTbList(html) {
  const out = [];
  for (const m of html.matchAll(/<a href="([^"]+)" class="news__item">([\s\S]*?)<\/a>/g)) {
    const body = m[2];
    const cat = cellText(/news__category">([\s\S]*?)<\/div>/.exec(body)?.[1] || "");
    if (!/odstávk|poruch|havári/i.test(cat)) continue;
    const title = cellText(/<h3>([\s\S]*?)<\/h3>/.exec(body)?.[1] || "");
    const range = parseCzRange(cellText(/news__date">([\s\S]*?)<\/div>/.exec(body)?.[1] || ""));
    if (!title || !range?.from) continue;
    // „Havarijní odstávka HB3 Galandauerova 17“ – „HB3“ je interní označení výměníku, ne součást adresy (8. 12.)
    const addr = title.replace(/^(havarijní|plánovaná|neplánovaná)?\s*(odstávka|porucha|havárie)\s*(tepla|teplé vody|TUV|ÚT|vytápění)?\s*[-–:,]?\s*/i, "")
      // 18. 12.: „Provozní manipulace na parovodu DN 100 Město (ul. Moravské nám.) - 18.12.2026“
      .replace(/^(?:provozní\s+)?manipulace\s+(?:na\s+)?/i, "").replace(/\s*[-–]\s*\d{1,2}\.\s?\d{1,2}\.\s?\d{4}$/, "")
      .replace(/^[A-Z]{1,3}\d{1,3}[a-z]?\s+(?=\p{Lu}\p{Ll})/u, "").trim();
    // 9. 12.: „Havarijní odstávka horkovodu DN 350 Líšeň (ul. Zikova, Synkova, Horníkova, Elplova)“ – část Brna a výčet ulic
    const area = /^(?:(?:horkovodu|teplovodu|parovodu|potrubí)\s+)?(?:DN\s*\d+\s+)?([^()]*?)\s*\(ul\.\s*([^)]+)\)\s*$/i.exec(addr);
    const areaStreets = area ? area[2].split(/\s*,\s*|\s+a\s+/).map((x) => x.trim()).filter((x) => /^\p{Lu}/u.test(x)) : [];
    // 10. 12.: „Francouzská 70a - Dvorní trakt“ – poznámka za pomlčkou není součást adresy
    const one = addr.replace(/\s+[-–]\s+(?!\d).*$/, "").replace(/[.,;]+$/, ""); // „Lišejníková 2, 4.“
    // 15. 12.: „Fryčajova 143, 145“ – víc domů v jedné ulici (dřív ulice „Fryčajova 143,“)
    const list = /^(\p{Lu}[^\d,]*?)\s+(\d+[a-z]?(?:\s*,\s*\d+[a-z]?)+)$/u.exec(one);
    const houses = !addr || areaStreets.length ? [] : list ? list[2].split(/\s*,\s*/).flatMap((n) => expandHouse(`${list[1]} ${n}`, { orient: true })) : expandHouse(one, { orient: true });
    const h = houses[0] || {};
    const cast = areaStreets.length && /^\p{Lu}/u.test(area[1]) ? area[1] : null;
    out.push({
      uid: `tb:${(/\/cs\/([a-z0-9-]+)/.exec(m[1]) || [])[1] || hashKey(title + range.from)}`,
      provider: "tb",
      src: "tb",
      utility: "teplo",
      subUtility: "teplo",
      kind: /havarijní|porucha|havári/i.test(title) ? "porucha" : "planovana",
      status: "planovana",
      place: areaStreets.length ? `${areaStreets.slice(0, 3).join(", ")}${areaStreets.length > 3 ? " a další" : ""} · Brno${cast ? ` – ${cast}` : ""}` : `${addr || title} · Brno`,
      obec: "Brno",
      castObce: cast,
      mestskaCast: null,
      streets: areaStreets.length ? areaStreets : h.s ? [h.s] : [],
      addressesCount: houses.length,
      addresses: houses.map((x) => ({ t: x.t, s: x.s, cp: x.cp, co: x.co })),
      lat: null,
      lon: null,
      start: `${range.from}T00:00`,
      endEst: `${range.to || range.from}T23:59`,
      relief: null,
      description: null,
      company: "Teplárny Brno",
      sourceUrl: m[1].startsWith("http") ? m[1] : `https://www.teplarny.cz${m[1]}`,
    });
  }
  return out;
}

/** Text oznámení -> upřesnění (čas začátku, teplá voda × teplo, popis). */
export function applyTbDetail(o, html) {
  const text = decode(html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<\/p>|<br\s*\/?>/gi, " "));
  const i = text.indexOf("Vážení");
  const body = (i >= 0 ? text.slice(i) : "").split(/Zákaznická\s+linka/)[0].replace(/^Vážení[^,]*,\s*/, "").trim();
  if (!body) return o;
  o.description = cutText((body.charAt(0).toUpperCase() + body.slice(1)), 400);
  // 10. 12.: i „ode dne 10.12.2026 od 20:00 hod.“
  // čas nepovinný: „je od 27.12.2026 přerušena dodávka“ (Svitavská 4a, 24. 12. – začátek zůstal z data zveřejnění)
  const st = /(?:\bod|\bdne)\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})(?:\s*(?:od\s*)?(\d{1,2}):(\d{2}))?/.exec(body);
  if (st) o.start = `${st[3]}-${st[2].padStart(2, "0")}-${st[1].padStart(2, "0")}T${st[4] ? `${st[4].padStart(2, "0")}:${st[5]}` : "00:00"}`;
  // 15. 12.: „dne 16.12.2026 od 7:30 do 18:00 hodin“ – jednodenní odstávka, rozsah v záhlaví (16.–18. 12.) je jen doba zveřejnění
  const one = /\bdne\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*od\s*(\d{1,2}):(\d{2})\s*(?:hod(?:in)?\.?\s*)?do\s*(\d{1,2}):(\d{2})/.exec(body);
  if (one && Number(one[6]) * 60 + Number(one[7]) > Number(one[4]) * 60 + Number(one[5])) o.endEst = `${one[3]}-${one[2].padStart(2, "0")}-${one[1].padStart(2, "0")}T${one[6].padStart(2, "0")}:${one[7]}`;
  if (tbHotWaterOnly(body)) o.subUtility = "tepla-voda";
  // 8. 12.: „Odběrná místa: B. Němcové 8,10,12,14 Bulharská 102“ – úplný seznam domů (titulek nese jen ulice)
  const om = /Odběrná místa:\s*(.+)$/i.exec(body);
  if (om) {
    const addrs = [];
    for (const m of om[1].matchAll(/(\p{Lu}[\p{L}.]*(?:\s+(?!\d)[\p{L}.]+)*?)\s+(\d+[a-z]?(?:\s*,\s*\d+[a-z]?)*)/gu)) {
      for (const n of m[2].split(/\s*,\s*/)) addrs.push({ t: `${m[1]} ${n}`, s: m[1], cp: null, co: n });
    }
    if (addrs.length) {
      o.addresses = addrs;
      o.addressesCount = addrs.length;
      o.streets = [...new Set(addrs.map((a) => a.s))];
    }
  }
  return o;
}
const tbHotWaterOnly = (t) => /teplé (užitkové )?vody|\bTUV\b/i.test(t) && !/vytápění|topení|ústřední|\bÚT\b|tepla a teplé/i.test(t);

export async function loadTb(ctx = {}) {
  const list = parseTbList(await fetchText(TB_URL, { timeoutMs: 15000 }));
  const prev = new Map((ctx.prev?.tb || []).map((o) => [o.uid, o]));
  let details = 3;
  for (const o of list) {
    const p = prev.get(o.uid);
    if (p?.detailed) {
      // druh (teplo / teplá voda) znovu z popisu – oprava pravidla se tak projeví i u starších výpadků
      Object.assign(o, { description: p.description, start: p.start, subUtility: tbHotWaterOnly(p.description || "") ? "tepla-voda" : o.subUtility, detailed: true });
      applyTbDetail(o, `Vážení, ${p.description || ""}`); // adresy z „Odběrná místa“ i u dříve stažených oznámení
      o.description = p.description;
      continue;
    }
    if (details-- <= 0) continue;
    try {
      applyTbDetail(o, await fetchText(o.sourceUrl, { timeoutMs: 10000 }));
      o.detailed = true;
    } catch {
      /* příště */
    }
  }
  return locateAddresses(list, ctx.prev?.tb, 5, ctx.geo);
}

// ---------- cisterny mimo Prahu: vrstva nzv_movo mapy Veolie (VZ a další) ----------

export const NZV_URL = "https://mapy.veoliavoda.cz/geom/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=nzv_movo&outputFormat=json";

export function parseNzv(gj) {
  return (gj.features || [])
    .filter((f) => f.geometry?.type === "Point")
    .map((f) => {
      const p = f.properties || {};
      return {
        id: `nzv:${p.id}`,
        zdroj: p.zdroj || null,
        typ: p.typ_nzv === "VOZ" ? "Cisterna" : p.typ_nzv || "Cisterna",
        adresa: p.adresa || p.dat_inst || p.nazev || "",
        instalovano: true,
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
      };
    });
}

export async function loadNzv(ctx = {}) {
  return parseNzv(await viaRelay(() => fetchJson(NZV_URL, { timeoutMs: 15000 }), ctx.relay, "nzv"));
}

// ---------- voda: Královéhradecká provozní (KHP) – Hradecko ----------
// Seznam „Aktuální havárie“ (krátké zprávy s datem v titulku). Bereme jen dnešní a ještě neskončené.

export const KHP_URL = "https://www.khp.cz/aktuality/aktualni-havarie/";

export const KHP_PLANNED_URL = "https://www.khp.cz/aktuality/planovane-vyluky/";

export function parseKhp(html, nowLocal, { planned = false } = {}) {
  const today = nowLocal.slice(0, 10);
  const out = [];
  for (const m of html.matchAll(/<a href="([^"]+)"[^>]*class="item">([\s\S]*?)<\/a>/g)) {
    const title = cellText(/<h2>([\s\S]*?)<\/h2>/.exec(m[2])?.[1] || "");
    const text = [...m[2].matchAll(/<p(?![^>]*class="date")[^>]*>([\s\S]*?)<\/p>/g)].map((x) => cellText(x[1])).join(" ");
    if (/zrušeno/i.test(title)) continue;
    let dm = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(.+?)\.?$/.exec(title);
    // titulek bez data („Třebechovice p/O, ul. Vitouškova“, 23. 12.) – den z textu „Dne 23.12.2026 došlo…“ (kontrola 29. 12.:
    // tři havárie se vůbec nepřevzaly)
    if (!dm) {
      const d2 = /\bDne\s+(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/i.exec(text);
      if (!d2) continue;
      dm = [null, d2[1], d2[2], d2[3], title.replace(/\.$/, "").trim()];
    }
    const day = `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
    // obec a ulice: „Hradec Králové, ul. Na Břehách, Hradecká“; bez „ul.“ jsou za čárkou další obce
    // („Lhota pod Libčany, Roudnice“) – ty do ulic nepatří
    const ulAt = dm[4].search(/,?\s*(?:[-–]\s*)?ul\.\s*/);
    const obec = (ulAt >= 0 ? dm[4].slice(0, ulAt) : dm[4].split(/\s+[-–]\s+|,\s*/)[0])
      .replace(/\bp\/O\b/, "pod Orebem")
      .replace(/\bn\.\s*(?=\p{Lu})/u, "nad ")
      .replace(/^(?:HK|H\.\s*Králové)$/, "Hradec Králové") // „3.12.2026 HK, ul. Vachkova…“
      .replace(/\s+(?:od\s+)?(?:č\.\s*p\.|čp\.)\s*\d.*$/i, "") // „Černilov čp.95“ -> Černilov (kontrola 7. 12.)
      .trim();
    // „ul. Brněnská pro čp. 1228 a 1264“ -> ulice Brněnská (čísla popisná nejsou součást názvu ulice)
    const streets = ulAt >= 0 ? splitStreets(dm[4].slice(ulAt).replace(/^,?\s*(?:[-–]\s*)?ul\.\s*/, "").replace(/\s+(?:pro\s+)?č\.\s*p\.[^,]*/gi, "").replace(/\s+(?:pro\s+)?čp\.[^,]*/gi, "")) : [];
    // 11. 12.: „Hradec Králové, Masarykovo náměstí“ – náměstí, třída či nábřeží za čárkou je místo v obci, ne další obec
    if (ulAt < 0) for (const x of dm[4].split(/,\s*/).slice(1)) if (/\b(?:náměstí|nám\.|třída|tř\.|nábřeží)(?:\s|$)/i.test(x)) streets.push(x.replace(/\s+(?:pro\s+)?(?:č\.\s*p\.|čp\.).*$/i, "").trim());
    const hm = (h, mi) => `${String(h).padStart(2, "0")}:${mi || "00"}`;
    // „od 8,00 do 15,00“, „od 8 - 12 hod.“, „od 8 do 15h“, „do 15:00“, „Odstávka 8,00 - 14,00 hod.“
    const range = /od\s*(\d{1,2})(?:[:,.](\d{2}))?\s*(?:-|do)\s*(\d{1,2})(?:[:,.](\d{2}))?/.exec(text) || /(?:Odstávka|Oprava)\s+(\d{1,2})[:,.](\d{2})\s*[-–]\s*(\d{1,2})[:,.](\d{2})/.exec(text);
    const from = range ? [null, range[1], range[2]] : null;
    // „Oprava do 20.12.2026 do 16:00 hod.“ – den i čas konce (dřív „do 20.12“ jako 20:12); „Oprava do 14h.“ bez minut
    const toDt = /(?:Oprava|Odstávka)\s+do\s+(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\s*(?:do\s+)?(\d{1,2})(?:[:,.](\d{2}))?\s*(?:h\b|hod)/i.exec(text);
    const to = toDt ? null : range ? [null, range[3], range[4]] : /do\s*(\d{1,2})[:,.](\d{2})(?![.\d])/.exec(text) || /do\s*(\d{1,2})()\s*(?:h\b|hod)/.exec(text);
    const toDay = /Oprava\s+(?:do\s+)?(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(text);
    const end = toDt
      ? `${toDt[3]}-${toDt[2].padStart(2, "0")}-${toDt[1].padStart(2, "0")}T${hm(toDt[4], toDt[5])}`
      : to ? `${day}T${hm(to[1], to[2])}` : toDay ? `${toDay[3]}-${toDay[2].padStart(2, "0")}-${toDay[1].padStart(2, "0")}T23:59` : `${day}T23:59`;
    if (end <= nowLocal || end.slice(0, 10) < today) continue; // starší zprávy už nejsou aktuální (vícedenní podle konce)
    out.push({
      uid: `khp:${(/\/([a-z0-9-]+)\/?$/.exec(m[1]) || [])[1] || hashKey(title)}`,
      provider: "khp",
      src: "khp",
      utility: "voda",
      kind: planned || (/dojde|proběhne/i.test(text) && !/havári/i.test(text)) ? "planovana" : "porucha",
      status: "probiha",
      place: [streets.slice(0, 3).join(", "), obec].filter(Boolean).join(" · "),
      obec: obec.trim(),
      castObce: null,
      mestskaCast: null,
      streets,
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start: from ? `${day}T${hm(from[1], from[2])}` : `${day}T00:00`,
      endEst: end,
      relief: /NZV|cistern|náhradní zásobování/i.test(text) ? { nahradniZasobovani: true } : null,
      description: cutText(text, 400) || null,
      company: "Královéhradecká provozní",
      sourceUrl: m[1].startsWith("http") ? m[1] : `https://www.khp.cz${m[1]}`,
      geoQuery: streets[0] ? `${streets[0]}, ${obec.trim()}` : obec.trim(),
      geoNear: [50.21, 15.83],
    });
  }
  return out;
}

export async function loadKhp(ctx = {}) {
  const now = pragueLocalNow();
  const [a, b] = await Promise.all([fetchText(KHP_URL, { timeoutMs: 15000 }), fetchText(KHP_PLANNED_URL, { timeoutMs: 15000 })]);
  const list = [...parseKhp(a, now), ...parseKhp(b, now, { planned: true })];
  const seen = new Set();
  return locateByQuery(list.filter((o) => (seen.has(o.uid) ? false : seen.add(o.uid))), ctx.prev?.khp, 6, ctx.geo);
}

// ---------- teplo: ČEZ Teplárenská (Chomutov, Ústí-Trmice, Hodonín, Mělník…) ----------
// Stránka „Odstávky a poruchy“: oddíl <h3>Obec</h3> s textem; dotčené objekty jen jako čísla popisná.

export const CEZT_URL = "https://www.cezteplarenska.cz/cs/podpora/poruchy";

/** „3916, 3917-18, 3910-12“ -> ["3916", "3917", "3918", "3910", "3911", "3912"] */
export function expandCpList(text) {
  const out = [];
  for (const part of String(text || "").split(/\s*,\s*/)) {
    const m = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part.trim());
    if (!m) continue;
    const from = Number(m[1]);
    let to = from;
    if (m[2]) to = m[2].length < m[1].length ? Number(m[1].slice(0, m[1].length - m[2].length) + m[2]) : Number(m[2]);
    if (!(to >= from && to - from <= 40)) to = from;
    for (let n = from; n <= to; n++) out.push(String(n));
  }
  return [...new Set(out)];
}

/** Seznam objektů z oznámení ČEZ Teplárenské -> [{s: ulice|null, cp}]. */
export function cezTeploObjects(text) {
  const seg = (/objektů:\s*([\s\S]*?)(?:Za vzniklé|V případě|Kontakt|$)/i.exec(text) || [])[1] || "";
  const out = [];
  let street = null;
  for (const part of seg.split(/\s*,\s*|\s+a\s+/)) {
    const m = /^(?:ul\.\s*)?(\D*?)\s*(\d[\d\s–-]*)\.?$/.exec(part.trim());
    if (!m) continue;
    if (m[1].trim()) street = m[1].trim();
    for (const cp of expandCpList(m[2])) out.push({ s: street, cp });
  }
  return out;
}

export function parseCezTeplo(html) {
  const out = [];
  const parts = html.split(/<h3[^>]*>/i).slice(1);
  for (const part of parts) {
    const [head, rest = ""] = part.split(/<\/h3>/i);
    const obec = decode(head).replace(/\s+$/, "");
    const text = decode(rest.split(/<h[1-3][\s>]/i)[0].slice(0, 6000).replace(/<\/p>|<br\s*\/?>/gi, " "));
    // „od 9:00 do 17:00“, „od 9:00 - 17:00 hod.“, „od 6:00 až 11.8.2026 do 18:00“ (stránka od léta 2026, kontrola 29. 12.)
    const dm = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*od\s*(\d{1,2})[:.](\d{2})\s*(?:hod\.?\s*)?(?:do|až|[-–—])\s*(?:(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*)?(?:do\s*)?(\d{1,2})[:.](\d{2})/.exec(text);
    if (!obec || !dm || obec.length > 40) continue;
    const day = `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
    const endDay = dm[8] ? `${dm[8]}-${dm[7].padStart(2, "0")}-${dm[6].padStart(2, "0")}` : day;
    // „objektů: 4187, 4188“ i „objektů: ul. Jiráskova 4187-93, 4206-11, Roosweltova 4194“ (ulice platí pro další čísla)
    const objs = cezTeploObjects(text);
    const vs = /napojených\s+z\s*(?:[A-ZÚ]{1,4}\s*\d*\s+)?([^,.]+),\s*([^.]+)\./.exec(text);
    const objStreets = [...new Set(objs.map((x) => x.s).filter(Boolean))];
    const street = objStreets[0] || (vs ? vs[1].trim() : null);
    const start = `${day}T${dm[4].padStart(2, "0")}:${dm[5]}`;
    const what = /teplé vody/i.test(text) && !/tepla a teplé/i.test(text) ? "tepla-voda" : "teplo";
    out.push({
      uid: `cezt:${hashKey(`${obec}|${start}|${objs[0]?.cp || street || ""}`)}`,
      provider: "cezt",
      src: "cezt",
      utility: "teplo",
      subUtility: what,
      kind: /poruch|havári/i.test(text) && !/odstávk/i.test(text) ? "porucha" : "planovana",
      status: "planovana",
      place: [street ? `okolí ulice ${street}` : null, obec].filter(Boolean).join(" · "),
      obec,
      castObce: null,
      mestskaCast: null,
      streets: objStreets.length ? objStreets : street ? [street] : [],
      addressesCount: objs.length,
      addresses: objs.map(({ s: st, cp }) => ({ t: st ? `${st} ${cp}` : `č. p. ${cp}`, s: st, cp, co: null })),
      lat: null,
      lon: null,
      start,
      endEst: `${endDay}T${dm[9].padStart(2, "0")}:${dm[10]}`,
      relief: null,
      // jen věta o odstávce, bez kontaktů
      description: cutText((text.split(/Za vzniklé|V případě dotazů|Kontakt/i)[0] || "").replace(/\s*Odstávka se týká objektů:.*$/i, "").trim(), 300) || null,
      company: "ČEZ Teplárenská",
      sourceUrl: CEZT_URL,
      geoQuery: street ? `${street}, ${obec}` : obec,
      geoNear: [50.0, 14.5],
    });
  }
  return out;
}

export async function loadCezTeplo(ctx = {}) {
  return locateByQuery(parseCezTeplo(await fetchText(CEZT_URL, { timeoutMs: 15000 })), ctx.prev?.cezt, 4, ctx.geo);
}

// ---------- voda: menší vodárny s veřejným přehledem (Vyškov, Rychnov n. Kn., Náchod) ----------

/** Z volného textu: první datum „25.11.2026“ a časy „od 8:00 do 13:00“ / „od 8 - 12 hod.“ / „do 14 hodin“. */
export function timesFromText(text) {
  const t = String(text || "").replace(/\.{2,}/g, "."); // překlep „3.12..2026“
  // přes dva dny: „29.12.2026 v čase od 18:00 do 30.12.2026 do 14:00 hodin“ (VHS Vrchlice-Maleč, kontrola 29. 12. – dřív
  // „od 18:00 do 30“ jako hodiny 18–30 a konec 23:59 téhož dne)
  const span = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\s+(?:v\s+čase\s+)?od\s*(\d{1,2})[:.](\d{2})\s*(?:hod\.?|hodin)?\s*(?:do|[-–])\s*(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\s*(?:do\s+|v\s+|od\s+)?(\d{1,2})[:.](\d{2})/.exec(t);
  if (span) {
    const iso = (d, m, y) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    const d1 = iso(span[1], span[2], span[3]);
    return { day: d1, start: `${d1}T${span[4].padStart(2, "0")}:${span[5]}`, end: `${iso(span[6], span[7], span[8])}T${span[9].padStart(2, "0")}:${span[10]}` };
  }
  // rozsah dní „15.10.-12.11.2026“
  const rg = /(\d{1,2})\.\s?(\d{1,2})\.\s*[-–]\s*(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/.exec(t);
  if (rg) {
    const d = (dd, mm, y = rg[5]) => `${y}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    // „28.12.-5.1.2027“: rok je u konce, začátek patří do předchozího roku (kontrola 1. 1. 2027)
    const day = d(rg[1], rg[2], Number(rg[2]) > Number(rg[4]) ? Number(rg[5]) - 1 : rg[5]);
    return { day, start: `${day}T00:00`, end: `${d(rg[3], rg[4])}T23:59` };
  }
  // rozsah dní v jednom měsíci „1.-2.12.2026“
  const sr = /(\d{1,2})\.\s*[-–]\s*(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/.exec(t);
  if (sr) {
    const d = (dd) => `${sr[4]}-${sr[3].padStart(2, "0")}-${dd.padStart(2, "0")}`;
    return { day: d(sr[1]), start: `${d(sr[1])}T00:00`, end: `${d(sr[2])}T23:59` };
  }
  const dm = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/.exec(t);
  if (!dm) return null;
  const day = `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
  const hm = (h, m) => `${String(h).padStart(2, "0")}:${m || "00"}`;
  // „od 7:30 do cca 11:00“ (VAK Jablonné 10. 12.) – „cca“ mezi „do“ a časem
  // „od 9.30 hod. – do 14. hod.“ (MěBP Kralupy 15. 12.) – pomlčka i „do“ najednou, tečka za hodinou
  // „v čase cca 9:30-13:30“ (MěVaK Dvůr Králové 9. 12.) – bez „od“
  const range = /(?:od\s*|v\s+čase\s+(?:cca\.?\s*)?)(\d{1,2})(?:[:.,](\d{2}))?\s*(?:hod\.?|hodin)?\s*(?:[-–]\s*(?:do\s+)?|do\s*)(?:cca\.?\s*)?(\d{1,2})(?:[:.,](\d{2}))?/.exec(t);
  const to = range ? null : /do\s*(?:cca\.?\s*)?(\d{1,2})[:.,](\d{2})/.exec(t) || /do\s*(?:cca\.?\s*)?(\d{1,2})\.?()\s*(?:hod|h\b)/.exec(t);
  // „po 8. hodině bude … přerušena“ (VaK Hodonín 23. 12.); ne „po 15. hodině bude dodávka obnovena“
  const from = range ? null : /od\s*(\d{1,2})[:.,](\d{2})/.exec(t) || /\bpo\s+(\d{1,2})()\.\s*hodině\s+(?:bude|dojde)\b(?=[^.]*přeruš)/.exec(t) ||
    /přerušena dodávka[^.]*?\sod\s+(\d{1,2})()\s*hod/.exec(t); // „bude … přerušena dodávka vody od 12 hodin“ (Náchod 21. 12.)
  // „… od 19:00 do 24:00 hod. a 10.12.2026 od 0:00 do 16:00 hod.“ (VaK Pardubice 9. 12.) – pokračuje přes půlnoc
  const next = range && /^\s*(?:hod\.?|hodin)?\s*a\s+(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\s+od\s*0?0[:.,]00\s*(?:hod\.?)?\s*(?:-|–|do)\s*(\d{1,2})(?:[:.,](\d{2}))?/.exec(t.slice(range.index + range[0].length));
  const endOf = (d, h, m) => (Number(h) >= 24 ? `${d}T23:59` : `${d}T${hm(h, m)}`); // „do 24:00“ = konec dne
  return {
    day,
    start: range ? `${day}T${hm(range[1], range[2])}` : from ? `${day}T${hm(from[1], from[2])}` : `${day}T00:00`,
    end: next
      ? endOf(`${next[3]}-${next[2].padStart(2, "0")}-${next[1].padStart(2, "0")}`, next[4], next[5])
      : range ? endOf(day, range[3], range[4]) : to ? endOf(day, to[1], to[2]) : `${day}T23:59`,
  };
}

/**
 * Text bez podpisu pracovníka na konci krátké zprávy („… Děkujeme. Ing. Jan Novák, vedoucí provozu“,
 * „S pozdravem …“) – jména pracovníků neukládáme (ADR 0003, kontrola 1. 12.).
 */
export const stripSignature = (t) =>
  String(t || "")
    .replace(/\s*(?:S\s+pozdravem|S\s+úctou)\b.*$/is, "")
    .replace(/\s*\b(?:Ing|Bc|Mgr|MUDr|JUDr|RNDr|PhDr)\.\s*(?:et\s+\p{L}+\.\s*)?\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+.*$/su, "")
    .replace(/\s*\b\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+,?\s+(?:vedoucí|ředitel(?:ka)?|mistr|dispečer(?:ka)?)(?=[\s,.]|$).*$/su, "")
    .trim();

/** Text bez telefonů a e-mailů (i „jmeno [at] firma.cz“) – kontakty pracovníků neukládáme (ADR 0003). */
export const noContacts = (t) =>
  String(t || "")
    .replace(/\S+\s*(?:@|\[at\])\s*\S+(?:\s*\([^)]*\[at\][^)]*\))?/gi, "")
    .replace(/(?:\+420\s?)?\d{3}\s?\d{3}\s?\d{3}/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const smallWater = (o) => ({ utility: "voda", status: "probiha", castObce: null, mestskaCast: null, addressesCount: 0, addresses: [], lat: null, lon: null, relief: null, ...o });

// VAK Vyškov: Drupal, <article class="event"> s titulkem „Obec, ulice - co“ a časy v <time datetime> (UTC)
export const VYSKOV_URL = "https://vakvyskov.cz/poruchy-a-planovane-odstavky";
export function parseVyskov(html, nowLocal) {
  const out = [];
  for (const m of html.matchAll(/<article[^>]*data-history-node-id="(\d+)"[^>]*class="event[^"]*"[^>]*>([\s\S]*?)<\/article>/g)) {
    const body = m[2];
    const href = (/<h2>\s*<a href="([^"]+)"/.exec(body) || [])[1] || "";
    // titulek článku občas chybí (30. 11.) – pak místo z názvu přílohy „Pustiměř - porucha 1.12.2026.png“
    const att = (/title="([^"]+?)\.(?:png|jpe?g|gif|pdf)"/i.exec(body) || [])[1] || "";
    const fromAtt = att.replace(/[\s_-]*\d{1,2}\.\s?\d{1,2}\.\s?\d{4}\s*$/, "").replace(/\s*[-–]\s*(?:porucha|odstávka|havárie)\s*$/i, "").trim(); // „Nemojany-porucha“
    const title = cellText((/<h2>([\s\S]*?)<\/h2>/.exec(body) || [])[1] || "") || (fromAtt && fromAtt.charAt(0).toUpperCase() + fromAtt.slice(1));
    const times = [...body.matchAll(/<time datetime="([^"]+)"/g)].map((x) => pragueNow(new Date(x[1])));
    if (!title || !times.length) continue;
    const start = times[0];
    const end = times[1] || `${start.slice(0, 10)}T23:59`;
    if (end <= nowLocal) continue;
    // 21. 12.: „Dnovice- porucha“ – pomlčka bez mezery na jedné straně (dřív obec „Dnovice- porucha“); „Brno-venkov“ bez mezer zůstává
    const [where, what = ""] = title.split(/\s+-\s*|\s*-\s+|:\s+/);
    // „Hlubočany, Terešov: odkalování“ = dvě obce, ne ulice
    const [obec, ...rest] = where.split(/\s*,\s*/);
    const streets = /odkalov/i.test(title) ? [] : rest;
    const text = cellText((/field--name-body[^>]*>([\s\S]*?)<\/div>/.exec(body) || [])[1] || "");
    const cat = (/^\/([^/]+)\//.exec(href) || [])[1] || "";
    // výměna vodoměrů (/vymeny-vodomeru/) není výpadek – a text má telefon a e-mail pracovnice (kontrola 3. 12.)
    if (/vodomer/.test(cat) || /vodoměr/i.test(title)) continue;
    out.push(
      smallWater({
        uid: `vyskov:${m[1]}`,
        provider: "vakvyskov",
        src: "vyskov",
        // odkalování (/odkalovani-site/) = voda teče, jen může být kalná nebo slabší tlak – kvalita, ne odstávka (kontrola 3. 12.)
        // kategorie v adrese je u všech „havarie-poruchy“ – druh podle titulku („Hamiltony: plánovaná odstávka vody“, 29. 12.)
        kind: /odkalov/.test(cat) || /odkalov/i.test(title) ? "kvalita" : /plánovan|odstávka vody/i.test(title) && !/porucha|havári/i.test(title) ? "planovana" : /porucha|havári|poruch/i.test(`${title} ${text}`) || /havari|porucha/.test(cat) ? "porucha" : "planovana",
        place: [streets.join(", "), obec].filter(Boolean).join(" · "),
        obec: obec.trim(),
        streets,
        start,
        endEst: end,
        description: cutText(noContacts([what, text.replace(/^[-–]\s*/, "").replace(/\s+-\s+/g, "; ")].filter(Boolean).join(" – ")), 400) || null,
        company: "Vodovody a kanalizace Vyškov",
        sourceUrl: href ? `https://vakvyskov.cz${href}` : VYSKOV_URL,
        geoQuery: streets[0] ? `${streets[0]}, ${obec.trim()}` : obec.trim(),
        geoNear: [49.28, 16.99],
      }),
    );
  }
  return out;
}

// VAK Rychnov nad Kněžnou: RSS (WordPress), obec v kategoriích, termín v textu
export const RYCHNOV_URL = "https://vakrk.cz/feed/";
const RK_SKIP_CAT = /^(havárie|omezení dodávek vody|nezařazené|skryte|aktuality|novinky)$/i;
export function parseRychnov(xml, nowLocal) {
  const out = [];
  const items = (xml.match(/<item>[\s\S]*?<\/item>/g) || []).map((it) => {
    const tag = (t) => decode(((new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(it) || [])[1] || "").replace(/<!\[CDATA\[|\]\]>/g, ""));
    const cats = [...it.matchAll(/<category><!\[CDATA\[(.*?)\]\]><\/category>/g)].map((x) => x[1]);
    return { it, tag, title: tag("title"), cats, obec: cats.find((c) => !RK_SKIP_CAT.test(c)) || "Rychnov nad Kněžnou", text: tag("description").replace(/Článek .* se nejdříve objevil.*$/, "").trim() };
  });
  // zprávy o odložení/zrušení: původní odstávku ve stejné obci a ve zmíněný den vynechat
  const called = items.filter((x) => /odklád|odlož|zruš/i.test(x.title + " " + x.text));
  const calledOff = (obec, day) => {
    const [, m, d] = day.split("-").map(Number);
    const re = new RegExp(`(^|\\D)${d}\\.\\s*${m}\\.`);
    return called.some((x) => x.obec === obec && re.test(x.title + " " + x.text));
  };
  for (const { it, tag, title, cats, obec, text } of items) {
    // „Omezení dodávky vody … může dojít ke snížení tlaku“ (8. 12.) = jen možné omezení (maybe, bez upozornění)
    const strong = /odstávk|havári|přerušen/i.test(title + " " + text);
    if ((!strong && !/omezení dodáv|snížení tlaku/i.test(title + " " + text)) || /odklád|odlož|zruš/i.test(title + " " + text)) continue;
    const tm = timesFromText(text);
    if (!tm || tm.end <= nowLocal || calledOff(obec, tm.day)) continue;
    let place = title.replace(/^(plánovaná\s+)?(odstávka|havárie)\s+(vodovodu|vodovod|vody)\s*/i, "").replace(/^[\s–-]+/, "").trim();
    if (/dodávk|vodovod|^vody?$/i.test(place)) place = "";
    out.push(
      smallWater({
        uid: `rychnov:${hashKey((/<guid[^>]*>([\s\S]*?)<\/guid>/.exec(it) || [])[1] || title + tm.day)}`,
        ...(strong ? {} : { maybe: true }),
        provider: "vakrk",
        src: "rychnov",
        kind: /havári/i.test(title + " " + cats.join(" ")) ? "porucha" : "planovana",
        place: [place, obec].filter(Boolean).join(" · "),
        obec,
        streets: streetsInText(`${title}. ${text}`, [obec]),
        start: tm.start,
        endEst: tm.end,
        relief: /cistern\S* s pitnou vodou (bude )?přistaven(?!a nebude)/i.test(text) && !/nebude/i.test(text) ? { nahradniZasobovani: true } : null,
        description: cutText(text, 400) || null,
        company: "Vodovody a kanalizace Rychnov nad Kněžnou",
        sourceUrl: tag("link") || "https://vakrk.cz/",
        geoQuery: place && place.length < 40 ? `${place}, ${obec}` : obec,
        geoNear: [50.16, 16.27],
      }),
    );
  }
  return out;
}

// VaK Náchod: <div id="aktualita_N" class="item">, titulek „Typ - 27.11.2026 - Obec, ulice - co“
export const NACHOD_URL = "https://vakna.cz/info-centrum/poruchy-odstavky.php";
export function parseNachod(html, nowLocal) {
  const out = [];
  const parts = html.split(/<div id="aktualita_(\d+)"/).slice(1);
  for (let i = 0; i < parts.length; i += 2) {
    const id = parts[i];
    const body = parts[i + 1].slice(0, 4000);
    const title = cellText((/<h3>([\s\S]*?)<\/h3>/.exec(body) || [])[1] || "");
    const text = cellText((/class="text">([\s\S]*?)<\/div>/.exec(body) || [])[1] || "").replace(/Vodárenský dispečink.*$/i, "").trim();
    // 5. 12.: chybějící pomlčka za datem („Havárie - 5.12.2026 Vernéřovice - Přerušení dodávky vody“)
    // 22. 12.: pomlčka za datem bez mezery („Havárie - 22.12.2026- Žďár nad Metují - …“, dřív obec „Přerušení Dodávky Vody“)
    // 28. 12.: „Havárie -27.12.2026 - …“ (bez mezery před datem) a „Havárie - 21.12.2026 ve Sněžném - …“ (6. pád)
    const tp = title.replace(/^([^-\d]+?)\s*-?\s*(\d[\d.\s-]*\d{4})\s*-?\s*/u, "$1 - $2 - ").split(/\s+-\s+/);
    if (tp.length < 3) continue;
    const loc = /^ve?\s+(\p{Lu}.*)$/u.exec(tp[2]);
    if (loc) tp[2] = townFromLocative(loc[1]) || loc[1];
    if (tp[3] && !/přerušení|odstávk|výpadek/i.test(tp[3])) continue; // „Dopravní omezení“ apod. není výpadek vody
    // „Velké poříčí“ -> „Velké Poříčí“ (předložky malými)
    tp[2] = tp[2].replace(/(^|[\s-])(\p{Ll})/gu, (m, a, c, i, str) => (/^(nad|pod|na|u|v|a)\b/.test(str.slice(i + a.length)) ? m : a + c.toUpperCase()));
    const tm = timesFromText(`${tp[1]} ${text}`);
    // „Obnovení dodávky vody 28.12.2026 v dopoledních hodinách“ – konec až další den (28. 12.: o půlnoci se ukončila)
    const ob = /obnovení dodávky(?:\s+pitné)?(?:\s+vody)?\s+(?:dne\s+)?(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})(\s+v\s+dopoledních)?/i.exec(text);
    if (tm && ob) {
      const end = `${ob[3]}-${pad2(ob[2])}-${pad2(ob[1])}T${ob[4] ? "12:00" : "23:59"}`;
      if (end > tm.end) tm.end = end;
    }
    if (!tm || tm.end <= nowLocal) continue;
    let [obce, ...streets] = tp[2].split(/\s*,\s*/);
    // „Hlavňov, Suchý Důl“ + „pro obec Suchý Důl“ – za čárkou je obec, ne ulice
    const town = streets.find((x) => text.includes(`pro obec ${x}`));
    if (town) [obce, streets] = [town, []];
    // 8. 12.: „Velké Petrovice-Petrovice a Police nad Metují“ – dvě obce, první s částí („Obec-Část“, vlevo víceslovný název)
    // 2. 12.: „Machov + Machovská Lhota“ – obce spojené „+“ (dřív jedna obec „Machov + Machovská Lhota“)
    obce.split(/\s+(?:a|\+)\s+(?=\p{Lu})/u).forEach((name, k) => {
    const oc = /^(\S+\s.+?)-(\p{Lu}[\p{L}]+)$/u.exec(name.trim());
    const obec = oc ? oc[1] : name;
    out.push(
      smallWater({
        uid: k ? `nachod:${id}:${k}` : `nachod:${id}`,
        provider: "vakna",
        src: "nachod",
        kind: /havári|porucha/i.test(tp[0]) ? "porucha" : "planovana",
        // „může dojít k omezení“, nižší tlak – možné omezení: ukázat, ale neupozorňovat
        ...(/může dojít|mohou nastat|může být|nižší tlak|snížení tlaku|kolísání tlaku/i.test(`${title} ${text}`) && !/bude přerušen|dojde k přerušení|přerušena dodávka|bez vody/i.test(`${title} ${text}`) ? { maybe: true } : {}),
        place: [streets.join(", "), oc ? `${obec} – ${oc[2]}` : obec].filter(Boolean).join(" · "),
        obec: obec.trim(),
        ...(oc ? { castObce: oc[2] } : {}),
        streets: splitStreets(streets.join(", ")),
        start: tm.start,
        endEst: tm.end,
        description: cutText(text, 400) || null,
        company: "Vodovody a kanalizace Náchod",
        sourceUrl: NACHOD_URL,
        geoQuery: streets[0] ? `${streets[0]}, ${obec.trim()}` : oc ? `${oc[2]}, ${obec.trim()}` : obec.trim(),
        geoNear: [50.42, 16.16],
      }),
    );
    });
  }
  return out;
}

// VaK Hodonín: Drupal, <article class="node-breakdown_downtime"> s titulkem, datem a začátkem textu
export const HOD_URL = "https://www.vak-hod.cz/pro-zakazniky/poruchy-odstavky";
export function parseHodonin(html, nowLocal) {
  const out = [];
  for (const m of html.matchAll(/<article data-history-node-id="(\d+)" class="node-breakdown_downtime[^"]*"[^>]*>([\s\S]*?)<\/article>/g)) {
    const body = m[2];
    const title = cellText((/<h3>([\s\S]*?)<\/h3>/.exec(body) || [])[1] || "");
    const raw = cellText(body.replace(/<h3>[\s\S]*?<\/h3>/, "").replace(/<a [^>]*class="link"[\s\S]*?<\/a>/, ""));
    const pub = (/^\d{1,2}\.\s?\d{1,2}\.\s?\d{4}/.exec(raw) || [])[0] || ""; // datum položky v přehledu
    const text = raw.slice(pub.length).trim().replace(/\.{3}$/, "…");
    if (!title || !/přeruš|odstávk|poruch|havári|výpadek/i.test(`${title} ${text}`)) continue;
    // od 3. 12. bývá titulek jen místo („Koryčany, Lískovec“) a datum je jen v přehledu
    const tm = timesFromText(`${title} ${text}`) || timesFromText(`${pub} ${text}`);
    if (!tm || tm.end <= nowLocal) continue;
    const href = (/<a href="([^"]+)" class="link"/.exec(body) || [])[1];
    // „Koryčany, Lískovec“ i „Sudoměřice - ul. Dolní konec a Zámostí“ (5. 12.)
    const titlePlace = /přeruš|odstávk|poruch|havári|výpadek|dodávk/i.test(title) ? null : title.split(/\s*,\s*|\s+[-–]\s+|\s+(?=ul(?:\.|ice)\s)/); // „Hodonín ul. Jižní“ bez čárky (14. 12.)
    // „v obci Rohatec“, „v části obce Koryčany - vše od…“ / „v Hodoníně“; ulice „na ulici Brandlova“, „v ulici …“
    const obec =
      (/\bv (?:části )?obc[ie]\s+([A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][\p{L} -]+?)(?=[,.]|\s+[-–]|\s+(?:na|v|ve|od|dne)\b|$)/u.exec(`${title} ${text}`) || [])[1] ||
      titlePlace?.[0] ||
      (/Hodonín/i.test(`${title} ${text}`) ? "Hodonín" : null);
    if (!obec) continue;
    let area = titlePlace && titlePlace[0] === obec ? titlePlace.slice(1).join(", ") : ""; // „Lískovec“ – lokalita, ne nutně ulice
    // „ul. Dolní konec a Zámostí“ v titulku = ulice
    let titleStreets = /^ul(?:\.|ice)\s*/i.test(area) ? area.replace(/^ul(?:\.|ice)\s*/i, "").split(/\s*,\s*|\s+a\s+/).filter(Boolean) : [];
    // 12. 12.: „Hodonín, část ulic Jižní, Očovská, Slunečná - porucha“ – výčet ulic v titulku (text v přehledu bývá zkrácený)
    const tu = titleStreets.length ? null : /\b(?:část\s+)?(?:ulic[eíi]?|ul\.)\s+(\p{Lu}.+?)(?=\s+[-–]\s+|$)/u.exec(title);
    if (tu) titleStreets = tu[1].split(/\s*,\s*|\s+a\s+/).map((x) => x.trim()).filter((x) => /^(\d+\.\s+\p{L}|\p{Lu})/u.test(x));
    if (titleStreets.length) area = "";
    const street = titleStreets.length ? titleStreets.join(", ") : (/\b(?:na|v)\s+ulic[iíe]\s+([A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][\p{L} .]+?)(?=[,.;]|\s+(?:a|od|dne|č\.)\b|$)/u.exec(text) || [])[1];
    out.push(
      smallWater({
        uid: `hod:${m[1]}`,
        provider: "vakhod",
        src: "hod",
        kind: /poruch|havári/i.test(`${title} ${text}`) ? "porucha" : "planovana",
        place: [street, area, obec].filter(Boolean).join(" · "),
        obec,
        streets: titleStreets.length ? titleStreets : street ? [street] : [],
        start: tm.start,
        endEst: tm.end,
        relief: /náhradní(ho)? zásobování|cistern/i.test(text) ? { nahradniZasobovani: true } : null,
        description: cutText(text, 400) || null,
        company: "Vodovody a kanalizace Hodonín",
        sourceUrl: href ? new URL(href, HOD_URL).href : HOD_URL,
        geoQuery: street ? `${titleStreets[0] || street}, ${obec}` : obec,
        geoNear: [48.85, 17.13],
      }),
    );
  }
  return out;
}
export async function loadHodonin(ctx = {}) {
  return locateByQuery(parseHodonin(await fetchText(HOD_URL, { timeoutMs: 15000, accept: "text/html" }), pragueLocalNow()), ctx.prev?.hod, 3, ctx.geo);
}

// VaK Bruntál: tabulka div.vak-table (Akce | Stav | Začátek | Konec | Dotčené lokality | Detail); obec tučně,
// za ní případně ulice. Detail neotevíráme (je v něm kontaktní osoba – ADR 0003).
export const VAKBR_URL = "https://vakbruntal.cz/prehled-odstavek-a-poruch/";
export function parseBruntal(html, nowLocal) {
  const out = [];
  const tbody = (/<div class="vak-table">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/.exec(html) || [])[1] || "";
  for (const row of tbody.match(/<tr>[\s\S]*?<\/tr>/g) || []) {
    const cell = (label) => (new RegExp(`<td data-label="${label}">([\\s\\S]*?)</td>`).exec(row) || [])[1] || "";
    const akce = cellText(cell("Akce"));
    const stav = cellText(cell("Stav"));
    const start = czDateTime(cellText(cell("Začátek")));
    const end = czDateTime(cellText(cell("Konec")));
    const lok = cell("Dotčené lokality");
    if (!start || (end && end <= nowLocal) || !/přeruš|odstáv|porucha|havári/i.test(`${akce} ${stav}`)) continue;
    const towns = [...lok.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((m) => cellText(m[1])).filter(Boolean);
    const rest = cellText(lok.replace(/<strong>[\s\S]*?<\/strong>/g, " ")).replace(/^[\s,:–-]+/, "");
    const streets = splitStreets(rest.replace(/\b(ulice|ul\.)\s*/gi, ""));
    const id = (/vak_detail=(\d+)/.exec(row) || [])[1] || hashKey(row);
    for (const obec of towns.length ? towns : []) {
      out.push(
        smallWater({
          uid: `vakbr:${id}:${hashKey(obec)}`,
          provider: "vakbr",
          src: "vakbr",
          kind: /porucha|havári/i.test(`${akce} ${stav}`) ? "porucha" : "planovana",
          place: [streets.slice(0, 3).join(", "), obec].filter(Boolean).join(" · "),
          obec,
          streets: towns.length === 1 ? streets : [],
          start,
          endEst: end,
          description: cutText([akce, rest].filter(Boolean).join(" – "), 300) || null,
          company: "Vodovody a kanalizace Bruntál",
          sourceUrl: VAKBR_URL,
          geoQuery: towns.length === 1 && streets[0] ? `${streets[0]}, ${obec}` : obec,
          geoNear: [50.0, 17.4],
        }),
      );
    }
  }
  return out;
}
export async function loadBruntal(ctx = {}) {
  return locateByQuery(parseBruntal(await fetchText(VAKBR_URL, { timeoutMs: 15000, accept: "text/html" }), pragueLocalNow()), ctx.prev?.vakbr, 3, ctx.geo);
}

export async function loadVyskov(ctx = {}) {
  return locateByQuery(parseVyskov(await fetchText(VYSKOV_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.vyskov, 4, ctx.geo);
}
export async function loadRychnov(ctx = {}) {
  return locateByQuery(parseRychnov(await fetchText(RYCHNOV_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.rychnov, 4, ctx.geo);
}
export async function loadNachod(ctx = {}) {
  return locateByQuery(parseNachod(await fetchText(NACHOD_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.nachod, 4, ctx.geo);
}

// VaK Přerov: jedna stránka s oznámeními oddělenými <hr>: „Přerov 26.11.2026“, tučný titulek, text.
// Podpisy (jména pracovníků) a telefonní čísla se neukládají.
export const PREROV_URL = "https://vakprerov.cz/aktualni-provozni-informace/";
export function parsePrerov(html, nowLocal) {
  const i = html.indexOf("entry-content");
  const body = i >= 0 ? html.slice(i, html.indexOf("</article", i) > 0 ? html.indexOf("</article", i) : undefined) : html;
  const out = [];
  for (const block of body.split(/<hr[^>]*>/i)) {
    const ps = [...block.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((x) => x[1]);
    // titulek je střídavě <p><strong> a <h2>/<h3>
    const heading = (/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i.exec(block) || [])[1];
    const titleP = heading || ps.find((p) => /^\s*<strong>/.test(p) && !/oznamují/i.test(p));
    const textP = ps.find((p) => /oznamují|bude přerušena|přerušena dodávka|dojde/i.test(p));
    if (!titleP || !textP) continue;
    const title = cellText(titleP);
    const text = stripSignature(cellText(textP).replace(/\s*Podrobnější informace[^.]*\.?/i, "").replace(/\d{3}\s?\d{3}\s?\d{3}/g, "")).trim();
    if (/nedojde\s+k\s+přerušení/i.test(text)) continue; // oprava bez omezení dodávky
    const tm = prerovTimes(text);
    if (!tm || tm.end <= nowLocal) continue;
    const rest = title
      .replace(/^aktualizace\s*[-–]\s*/i, "")
      // „Oznámení odběratelům – Přerušení dodávky pitné vody“ (10. 12.) – obecný titulek bez místa
      .replace(/^(oznámení(\s+odběratelům)?\s*[-–]?\s*)?((odstávka|havárie|porucha|přerušení)( dodávky)?( pitné)?( vody)?)?\s*[-–]?\s*/i, "");
    // ulice jen z titulku („ul. 9. května“, „v ulici Na Horecku“, „ulice Pod Bílým Kamenem“, „Sladovní ulice“)
    const streets = [...new Set([
      ...[...title.matchAll(/ul\.\s*([^,–-]+)/gi)].map((x) => x[1].trim()),
      ...[...title.matchAll(/(?:[vn]a? ulici|ulice)\s+((?:\d+\.\s+)?(?:(?:[Bb]ří|[Gg]en|[Nn]ám|[Dd]r|[Kk]pt|[Pp]lk|[Ss]v|[Pp]rof)\.?\s+)?[A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]*(?:\s+(?:[A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]*|nad|pod|na)){0,3})/gu)].map((x) => x[1].replace(/\s+(na|nad|pod)$/, "").trim()),
      ...[...title.matchAll(/([A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]+)\s+ulice\b/gu)].map((x) => x[1]),
    ])].filter((x) => x && !/^(Přerov|Kojetín|Hranice|Lipník|Vodovody)/.test(x));
    // víc obcí („v obcích Staměřice a Skoky“) = výpadek pro každou; první si nechá dosavadní uid
    const towns = prerovTowns(text);
    const list = towns.length > 1 ? towns : [prerovTown(rest, text)];
    list.forEach((where, ti) => out.push(
      smallWater({
        uid: `prerov:${hashKey(title + tm.day)}${ti ? `:${hashKey(where)}` : ""}`,
        provider: "vakprerov",
        src: "prerov",
        kind: /havári|porucha/i.test(title + " " + text.slice(0, 120)) ? "porucha" : "planovana",
        place: streets.length ? `${streets.join(", ")} · ${where}` : list.length > 1 ? where : rest && rest !== where ? (where === "Přerov" && /^[a-zěščřžýáíéůú]/.test(rest) ? `${rest} · ${where}` : rest) : where,
        obec: where,
        streets,
        start: tm.start,
        endEst: tm.end,
        // „Pokud to klimatické podmínky dovolí, budou přistaveny cisterny“ – podmíněné, ne jisté (kontrola 29. 12.)
        relief: /cistern/i.test(text) && /přistaven/i.test(text) && !/pokud[^.]{0,60}dovol/i.test(text) ? { nahradniZasobovani: true } : null,
        description: cutText(text, 400) || null,
        company: "Vodovody a kanalizace Přerov",
        sourceUrl: PREROV_URL,
        geoQuery: where ? (streets[0] ? `${streets[0]}, ${where}` : where) : `${rest}, okres Přerov`,
        geoNear: [49.45, 17.45],
      }),
    ));
  }
  return out;
}
/**
 * Časy oznámení VaK Přerov. Navíc proti timesFromText: „14.12.2026 bude ve 22:00 přerušena“ (začátek jen s jedním časem)
 * a „Havárie bude odstraněna v dopoledních hodinách v úterý 15.12.2026“ (konec dopoledne/odpoledne). Kontrola 14. 12.
 */
export function prerovTimes(text) {
  const tm = timesFromText(String(text).replace(/^.*?(?=dne\s+\d|\d{1,2}\.\s?\d{1,2}\.+\s?\d{4})/i, ""));
  if (!tm || !tm.start.endsWith("T00:00")) return tm;
  const iso = (d, m, y) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const at = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})[^.]{0,40}?\bve?\s+(\d{1,2})[:.](\d{2})/.exec(text);
  if (!at) return tm;
  const start = `${iso(at[1], at[2], at[3])}T${at[4].padStart(2, "0")}:${at[5]}`;
  const fix = /odstraněn\w*\s+v\s+(dopoledních|odpoledních|večerních)\s+hodinách[^.]*?(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/.exec(text);
  const end = fix ? `${iso(fix[2], fix[3], fix[4])}T${{ dopoledních: "12:00", odpoledních: "18:00", večerních: "22:00" }[fix[1]]}` : tm.end > start ? tm.end : `${start.slice(0, 10)}T23:59`;
  return { ...tm, start, end: end > start ? end : `${start.slice(0, 10)}T23:59` };
}

/** Text nejvýš n znaků, zkrácený na konci slova (popis se dřív usekl uprostřed slova: „Pokud to klimat“). */
export function cutText(text, n) {
  const t = String(text || "").trim();
  if (t.length <= n) return t;
  return t.slice(0, n).replace(/\s+\S*$/, "") + "…";
}

/** Všechny obce z „v obcích Staměřice a Skoky“ / „v obcích Bochoř, Věžky a Rokytnice“ (jinak []). */
export function prerovTowns(text) {
  const m = /v obcích\s+((?:[A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]+(?:\s+(?:nad|pod|na)\s+[\p{L}]+)?(?:\s*,\s*|\s+a\s+)?)+)/u.exec(String(text || ""));
  if (!m) {
    // „v Tovačově a v Anníně“ (kontrola 29. 12.: Annín se ztrácel) – víc známých obcí v 6. pádě
    const loc = [...new Set([...String(text || "").matchAll(/\bve?\s+([A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]+)/gu)].map((x) => PREROV_TOWNS[x[1]]).filter(Boolean))];
    return loc.length > 1 ? loc : [];
  }
  return m[1].split(/\s*,\s*|\s+a\s+/).map((x) => x.trim()).filter((x) => /^[A-ZĚŠČŘŽÝÁÍÉÚŮ]/.test(x));
}
// obce v oblasti VaK Přerov v 6. pádě („v Kojetíně“) -> 1. pád
const PREROV_TOWNS = { Přerově: "Přerov", Předmostí: "Přerov", Kojetíně: "Kojetín", Hranicích: "Hranice", Lipníku: "Lipník nad Bečvou", Lipník: "Lipník nad Bečvou", Staměřicích: "Staměřice", Tovačově: "Tovačov", Troubkách: "Troubky", Klenovicích: "Klenovice na Hané", Anníně: "Annín" };
/** Obec oznámení VaK Přerov: „v obcích X a Y“, „v Kojetíně“, začátek titulku („Tovačov a Annín“); jinak null. */
export function prerovTown(rest, text) {
  const v = /v obc(?:i|ích)\s+([A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]+(?:\s+(?:nad|pod|na)\s+[\p{L}]+)?)/u.exec(text);
  if (v) return v[1];
  const first = rest.split(/\s+[-–]\s+/)[0].split(/\s*,\s*|\s+a\s+/)[0].trim();
  if (first && /^[A-ZĚŠČŘŽÝÁÍÉÚŮ]/.test(first) && !/ul\.|ulic/i.test(first) && !/\s/.test(first)) return PREROV_TOWNS[first] || first;
  if (/^(Přerov|Kojetín|Tovačov|Hranice|Lipník nad Bečvou|Troubky)\b/.test(first)) return first.match(/^(Lipník nad Bečvou|\S+)/)[1];
  for (const m of `${rest} ${text}`.matchAll(/\bv[e]?\s+([A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]+)/gu)) if (PREROV_TOWNS[m[1]]) return PREROV_TOWNS[m[1]];
  // „výtlak na vodojem Polkovice“, „VDJ Polkovice“ – vodojem nese jméno obce, kterou zásobuje (kontrola 1. 12.)
  const vdj = /(?:vodojem|VDJ)\s+([A-ZĚŠČŘŽÝÁÍÉÚŮ][\p{L}]+)/u.exec(`${rest} ${text}`);
  if (vdj && !/^Přerov/.test(vdj[1])) return vdj[1];
  return null;
}
export async function loadPrerov(ctx = {}) {
  return locateByQuery(parsePrerov(await fetchText(PREROV_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.prerov, 4, ctx.geo);
}

// ---------- voda: menší vodárny z průzkumu 30. 11. (ŠPVS, VaK Kroměříž, VaK Mladá Boleslav) ----------

/** „2026-11-29 10:30:00“ -> „2026-11-29T10:30“ */
const sqlLocal = (s) => (s ? String(s).replace(" ", "T").slice(0, 16) : null);

// Šumperská provozní vodohospodářská: veřejné JSON API jejich webu (poruchy i odstávky, ulice bez čísel domů)
export const SPVS_URL = "https://www.spvs.cz/new/api/poruchy";
const SPVS_WEB = "https://www.spvs.cz/";
export function parseSpvs(list, nowLocal) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    const start = sqlLocal(x.start_at);
    const end = sqlLocal(x.estimated_end_at);
    if (end && end <= nowLocal) continue; // zdroj vrací i nedávno skončené
    const obec = String(x.obec_nazev || "").trim();
    if (!obec) continue;
    const streets = (x.ulice || []).map((u) => String(u.nazev || "").trim()).filter(Boolean);
    const notes = (x.ulice || []).filter((u) => u.cisla_poznamka).map((u) => `${u.nazev} (${u.cisla_poznamka})`);
    out.push(
      smallWater({
        uid: `spvs:${x.id}`,
        provider: "spvs",
        src: "spvs",
        kind: x.type === "odstavka" ? "planovana" : "porucha",
        place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), x.cast_obce_nazev, obec].filter(Boolean).join(" · "),
        obec,
        castObce: x.cast_obce_nazev || null,
        streets,
        start,
        endEst: end,
        relief: x.nahradni_zasobovani ? { nahradniZasobovani: true } : null,
        description: cutText([cleanNote(x.description || ""), notes.length ? `Upřesnění: ${notes.join(", ")}` : ""].filter(Boolean).join(" – "), 400) || null,
        company: "Šumperská provozní vodohospodářská",
        sourceUrl: SPVS_WEB,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: [49.97, 16.97],
      }),
    );
  }
  return out;
}

// VaK Kroměříž: HTML tabulka Datum | Místo | Odhadovaný čas | Důvod | Poznámka (zpětně ~3 týdny)
export const KM_URL = "https://www.vak-km.cz/havarie-a-odstavky-vody";
/** „27.11.2026“ + „7:30 - 11:00 hod.“ / „22:30 - 16.11.2026 15:00 hod.“ -> {start, end} */
export function kmTimes(day, text) {
  const d = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(day || "");
  if (!d) return null;
  const iso = (dd, mm, yy) => `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  const date = iso(d[1], d[2], d[3]);
  const hm = (h, m) => `${String(h).padStart(2, "0")}:${m}`;
  const m = /(\d{1,2})[:.](\d{2})\s*[-–]\s*(?:(\d{1,2})\.(\d{1,2})\.(\d{4})\s+)?(\d{1,2})[:.](\d{2})/.exec(text || "");
  if (!m) {
    const one = /(\d{1,2})[:.](\d{2})/.exec(text || "");
    return { start: `${date}T${one ? hm(one[1], one[2]) : "00:00"}`, end: `${date}T23:59` };
  }
  const endDate = m[5] ? iso(m[3], m[4], m[5]) : date;
  return { start: `${date}T${hm(m[1], m[2])}`, end: `${endDate}T${hm(m[6], m[7])}` };
}
export function parseKm(html, nowLocal) {
  const out = [];
  const i = html.indexOf("<table");
  if (i < 0) throw new Error("VaK Kroměříž: tabulka nenalezena");
  const table = html.slice(i, html.indexOf("</table>", i));
  for (const row of table.match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => cellText(c[1]));
    if (cells.length < 4) continue;
    const [day, place, time, reason, note = ""] = cells;
    const t = kmTimes(day, time);
    if (!t || t.end <= nowLocal) continue;
    // „Kroměříž, Havlíčkova 3931/116“, „Kroměříž, Kotojedy“ (místní část), „Podhradní Lhota 70“
    const [first, ...rest] = place.split(/\s*,\s*/);
    const second = rest.join(", ");
    const hasNo = /\s\d+[\w/]*$/.test(second);
    // „Prusinovice, Podzahradí“ + poznámka „v celé ulici Podzahradí“ = ulice, ne část obce (kontrola 29. 12.)
    const esc = second.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const noteStreet = !hasNo && second && new RegExp(`\\bul(?:ic\\p{L}*|\\.)\\s+${esc}(?![\\p{L}\\d])`, "iu").test(note);
    const street = hasNo ? second.replace(/\s+\d+[\w/]*$/, "").trim() : noteStreet ? second : "";
    const cast = !hasNo && !noteStreet && second ? second : null;
    // 19. 12.: „Chrášťany a Kurovice“ = dvě obce – každá vlastní výpadek (jinak obec „Chrášťany a Kurovice“ bez polohy)
    const towns = second ? [first] : first.split(/\s+a\s+(?=\p{Lu})/u);
    towns.forEach((town, k) => {
    const obec = town.replace(/\s+\d+[\w/]*$/, "").trim();
    out.push(
      smallWater({
        uid: `km:${hashKey(`${day}|${place}|${time}`)}${k ? `:${k}` : ""}`,
        provider: "vakkm",
        src: "km",
        kind: /porucha|havári/i.test(reason) ? "porucha" : "planovana",
        place: [street, cast, obec].filter(Boolean).join(" · "),
        obec,
        castObce: cast,
        streets: street ? [street] : [],
        start: t.start,
        endEst: t.end,
        description: cutText([reason, note].filter(Boolean).join(" – "), 400) || null,
        company: "Vodovody a kanalizace Kroměříž",
        sourceUrl: KM_URL,
        geoQuery: street ? `${street}, ${obec}` : cast ? `${cast}, ${obec}` : obec,
        geoNear: [49.3, 17.39],
      }),
    );
    });
  }
  return out;
}

// VaK Mladá Boleslav: karty havárií a plánovaných odstávek (stabilní číslo, náhradní zásobování)
export const MB_URL = "https://www.vakmb.cz/havarie-a-odstavky/";
export function parseMb(html, nowLocal) {
  const out = [];
  const cards = html.split(/<div class="c-Card c-Card--alt/).slice(1);
  for (const c of cards) {
    const field = (label) => cellText((new RegExp(`${label}:</(?:div|span)>[\\s\\S]*?<span class="h5[^"]*">([\\s\\S]*?)</span>`).exec(c) || [])[1] || "");
    const pill = cellText((/<span class="c-Pill[^>]*>\s*<span>([\s\S]*?)<\/span>/.exec(c) || [])[1] || "");
    const when = field("Datum a čas");
    const no = field("Číslo");
    const place = field("Místo");
    const reason = field("Důvod");
    const relief = /^ano/i.test(field("Náhradní zásobování"));
    const text = cellText((/<div class="c-Wysiwyg">([\s\S]*?)<\/div>/.exec(c) || [])[1] || "");
    // „02.12.2026 08:00-18:00“ nebo „02.12.2026 08:00 - 03.12.2026 12:00“
    const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})\s*[-–]\s*(?:(\d{1,2})\.(\d{1,2})\.(\d{4})\s+)?(\d{1,2}):(\d{2})/.exec(when);
    if (!m || !place) continue;
    const iso = (d, mo, y) => `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
    const start = `${iso(m[1], m[2], m[3])}T${m[4].padStart(2, "0")}:${m[5]}`;
    const end = `${m[6] ? iso(m[6], m[7], m[8]) : iso(m[1], m[2], m[3])}T${m[9].padStart(2, "0")}:${m[10]}`;
    if (end <= nowLocal) continue;
    const [obec, ...streets] = place.split(/\s*[,;]\s*/).map((x) => x.replace(/\s+\d+[\w/]*$/, "").trim()).filter(Boolean);
    out.push(
      smallWater({
        uid: `mb:${no || hashKey(when + place)}`,
        provider: "vakmb",
        src: "mb",
        kind: /havári|porucha/i.test(pill + " " + reason) ? "porucha" : "planovana",
        place: [streets.join(", "), obec].filter(Boolean).join(" · "),
        obec,
        streets,
        start,
        endEst: end,
        relief: relief ? { nahradniZasobovani: true } : null,
        description: cutText([reason, text].filter(Boolean).join(" – "), 400) || null,
        company: "Vodovody a kanalizace Mladá Boleslav",
        sourceUrl: MB_URL,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: [50.41, 14.9],
      }),
    );
  }
  return out;
}

// VAK Pardubice: seznam „Důležité aktuální info“ na stránce Havárie, oznámení v článku ustáleným textem
// („dne 30.11.2026, dojde k přerušení dodávky pitné vody v části ulic A, B a C. … od 9:00 do 17:00 hod.“)
export const PCE_URL = "https://www.vakpce.cz/havarie";
const PCE_BASE = "https://www.vakpce.cz";
/** Odkazy na články ze sekce aktuálních informací na stránce Havárie. */
export function pceLinks(html) {
  const i = html.indexOf('id="akthavarie"');
  const seg = i >= 0 ? html.slice(i, html.indexOf('id="nahlaseni"', i) > 0 ? html.indexOf('id="nahlaseni"', i) : i + 20000) : html;
  return [...new Set([...seg.matchAll(/href="(\/novinky\/[a-z0-9-]+)"/g)].map((m) => m[1]))];
}
/** Novinky (https://www.vakpce.cz/aktualne): havárie a odstávky podle titulku odkazu – ne všechny se dostanou do sekce
 *  aktuálních informací na stránce Havárie (29. 12.: „Havárie – vodovodní řad“ Nemošická jen v novinkách). */
export const PCE_NEWS_URL = "https://www.vakpce.cz/aktualne";
export function pceNewsLinks(html) {
  return [...new Set([...String(html || "").matchAll(/href="(\/novinky\/[a-z0-9-]+)"\s+title="([^"]*)"/g)].filter((m) => /havári|odstávk|přeruš/i.test(m[2])).map((m) => m[1]))].slice(0, 6);
}
/** Článek -> výpadek (nebo null, když nejde o přerušení dodávky). */
export function parsePceArticle(html, path, nowLocal) {
  const title = cellText((/<meta property="og:title" content="([^"]*)"/.exec(html) || [])[1] || "");
  const body = cellText(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " "));
  let i = body.search(/Oznamujeme|Upozorňujeme|Informujeme/);
  if (i < 0) i = body.search(/dojde k (přerušení|omezení)/i);
  if (i < 0) return null;
  const text = body.slice(i, i + 700).replace(/\s+Děkujeme za pochopení[\s\S]*$/, "").trim();
  // „dne 8. prosince 2026 od 8:00 do 15:00 hod.“ (8. 12.) – měsíc slovem převedeme na číslo
  const MES = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];
  const num = text.replace(/(\d{1,2})\.\s*(ledna|února|března|dubna|května|června|července|srpna|září|října|listopadu|prosince)\s+(\d{4})/g, (_, d, m, y) => `${d}.${MES.indexOf(m) + 1}.${y}`);
  // „dne 7. 12. došlo k havárii … odstávka … dne 8. 12. od 8:00“ – platí datum u časů, ne den havárie
  const at = num.search(/od\s*\d{1,2}[:.]\d{2}/);
  const from = at > 0 ? Math.max(0, num.lastIndexOf("dne", at)) : 0;
  const tm = timesFromText(num.slice(from)) || timesFromText(num);
  if (!tm || tm.end <= nowLocal) return null;
  const obec = (/(?:občanům|obyvatelům)\s+(?:města|obce)\s+([A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][^\s,.]+(?:\s+(?:nad|pod|u)\s+[^\s,.]+)?)/.exec(text) || [])[1] || "Pardubice";
  // ulice z věty o odstávce („Odstávka … bude probíhat v ulicích A, B a C dne …“), ne z místa havárie („v ulici X, došlo k havárii“)
  // závorky („Nemošická (od křižovatky s ulicí Mikulovická směr Nemošice) došlo k havárii“) pryč; věta končí i „došlo“
  const streetsText = ([...text.replace(/\s*\([^)]*\)/g, "").matchAll(/v\s+(?:části\s+)?ulic(?:ích|i|e|í)?\s+([^.]+?)(?=\s+dne\s|\s+došlo\b|\.|$)/g)].map((m) => m[1]).filter((x) => !/došlo/.test(x)).pop()) || "";
  const streets = streetsText
    .split(/\s*,\s*|\s+a\s+/)
    .map((x) => x.replace(/^(ul\.|ulice)\s*/i, "").trim())
    .filter((x) => x && x.length < 40 && /^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ0-9]/.test(x));
  return smallWater({
    uid: `pce:${path.split("/").pop()}`,
    provider: "vakpce",
    src: "pce",
    kind: /havári|porucha/i.test(title + " " + text.slice(0, 120)) ? "porucha" : "planovana",
    place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), obec].filter(Boolean).join(" · "),
    obec,
    streets,
    start: tm.start,
    endEst: tm.end,
    relief: /náhradní zásobování/i.test(text) && !/nebude\s+zajištěno|není\s+zajištěno/i.test(text) ? { nahradniZasobovani: true } : null,
    description: cutText(text, 400),
    company: "Vodovody a kanalizace Pardubice",
    sourceUrl: PCE_BASE + path,
    geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
    geoNear: [50.04, 15.78],
  });
}
const PCE_SKIP = new Set();
/** Detail článku stahujeme jen u nových odkazů (nejvýš 3 za běh); známé převezmeme z minulého stavu. */
export async function loadPce(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const prev = new Map((ctx.prev?.pce || []).map((o) => [o.sourceUrl, o]));
  const out = [];
  let fetched = 0;
  const [hav, news] = await Promise.allSettled([fetchText(PCE_URL, { timeoutMs: 15000 }), fetchText(PCE_NEWS_URL, { timeoutMs: 15000 })]);
  if (hav.status === "rejected" && news.status === "rejected") throw hav.reason;
  const paths = [...new Set([...(hav.status === "fulfilled" ? pceLinks(hav.value) : []), ...(news.status === "fulfilled" ? pceNewsLinks(news.value) : [])])];
  for (const path of paths) {
    const known = prev.get(PCE_BASE + path);
    // „T24:00“ uložilo starší čtení času (9. 12.) – takový článek načteme znovu
    if (known && !/T24:/.test(known.endEst || "")) {
      if (!known.endEst || known.endEst > nowLocal) out.push(known);
      continue;
    }
    if (PCE_SKIP.has(path) || fetched >= 3) continue;
    fetched++;
    const o = parsePceArticle(await fetchText(PCE_BASE + path, { timeoutMs: 15000 }), path, nowLocal);
    if (o) out.push(o);
    else PCE_SKIP.add(path); // článek bez přerušení dodávky (nebo už skončené) znovu nestahovat
  }
  return locateByQuery(out, ctx.prev?.pce, 3, ctx.geo);
}

// VaK Břeclav: příspěvky WordPressu (REST API); oznámení o přerušení s obcemi v titulku a termínem v textu
export const BV_URL = "https://www.vak-bv.cz/wp-json/wp/v2/posts?per_page=15&_fields=id,date,link,title,content";
export function parseBv(posts, nowLocal) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "");
    const text = cellText(p.content?.rendered || "");
    if (!/přeruš|odstávk|porucha|havári/i.test(title) || /akci[íi]|úpis|výkaz/i.test(title)) continue;
    const tm = timesFromText(text);
    if (!tm || tm.end <= nowLocal) continue;
    // „Oznámení o přerušení dodávky vody – Týnec, Tvrdonice, Kostice, Lanžhot“ / „Porucha v Břeclavi na ul. Na Pěšině“
    const after = (/[–-]\s*(.+)$/.exec(title) || [])[1] || "";
    const towns = after
      .split(/\s*,\s*|\s+a\s+/)
      .map((x) => x.trim())
      .filter((x) => /^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/.test(x) && x.length < 40);
    const ulRe = /\bul(?:ice|\.)\s+([A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][^,.\d]+?)(?=\s+(?:dne|došlo|od|v|ve)\b|[,.\d]|$)/;
    const street = (ulRe.exec(title) || ulRe.exec(text) || [])[1]?.trim();
    const list = towns.length ? towns : [/Břeclavi?/.test(title) ? "Břeclav" : null].filter(Boolean);
    for (const obec of list) {
      out.push(
        smallWater({
          uid: `bv:${p.id}:${hashKey(obec)}`,
          provider: "vakbv",
          src: "bv",
          kind: /porucha|havári/i.test(title) ? "porucha" : "planovana",
          place: [towns.length ? "" : street, obec].filter(Boolean).join(" · "),
          obec,
          streets: !towns.length && street ? [street] : [],
          start: tm.start,
          endEst: tm.end,
          description: cutText(text, 400) || null,
          company: "Vodovody a kanalizace Břeclav",
          sourceUrl: p.link || "https://www.vak-bv.cz/",
          geoQuery: !towns.length && street ? `${street}, ${obec}` : obec,
          geoNear: [48.76, 16.88],
        }),
      );
    }
  }
  return out;
}
// Krátkodobé odstávky a poruchy (jiný typ příspěvku, kontrola 29. 12.: porucha Valtice chyběla): seznam z REST API, text
// jen v HTML stránky („Důvod odstávky: … dne 29.12.2026 … ve Valticích na ul. Sadová … Doba odstávky: 9.20 - 13.oo hod.“)
export const BV_SHORT_URL = "https://www.vak-bv.cz/wp-json/wp/v2/kratkodobe_odstavky?per_page=10&_fields=id,date,link,title";
export function parseBvShort(html, { id, title, link }, nowLocal) {
  const raw = cellText(String(html || "")).replace(/\s+/g, " ");
  const text = (/Důvod odstávky:\s*([\s\S]*?)(?:\?>|Vodovody a kanalizace Břeclav|Hlášení poruch|$)/.exec(raw) || [])[1]?.trim() || "";
  const d = /\bdne\s+(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/.exec(text);
  if (!d) return null;
  const day = `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}`;
  const mm = (x) => (!x || /^o+$/i.test(x) ? "00" : x); // „13.oo“
  const t = /Doba odstávky:\s*(\d{1,2})[.:,](\d{2}|oo)\s*[-–]\s*(\d{1,2})(?:[.:,](\d{2}|oo))?/i.exec(text);
  const start = t ? `${day}T${t[1].padStart(2, "0")}:${mm(t[2])}` : `${day}T00:00`;
  const end = t ? `${day}T${t[3].padStart(2, "0")}:${mm(t[4])}` : `${day}T23:59`;
  if (end <= nowLocal) return null;
  const obec = decode(title || "").trim();
  const street = (/\bna\s+ul(?:\.|ici)\s+(\p{Lu}[^,.]*?)(?=\s+od\s+č|\s+v\s+úseku|,|\.|$)/u.exec(text) || [])[1]?.trim() || null;
  if (!obec) return null;
  return smallWater({
    uid: `bv:k${id}:${hashKey(obec)}`,
    provider: "vakbv",
    src: "bv",
    kind: /porucha|poruch|havári/i.test(text) ? "porucha" : "planovana",
    place: [street, obec].filter(Boolean).join(" · "),
    obec,
    streets: street ? [street] : [],
    start,
    endEst: end,
    description: cutText(text, 400) || null,
    company: "Vodovody a kanalizace Břeclav",
    sourceUrl: link || "https://www.vak-bv.cz/",
    geoQuery: street ? `${street}, ${obec}` : obec,
    geoNear: [48.76, 16.88],
  });
}
export async function loadBv(ctx = {}) {
  const now = pragueLocalNow();
  const [posts, short] = await Promise.allSettled([fetchJson(BV_URL, { timeoutMs: 15000 }), fetchJson(BV_SHORT_URL, { timeoutMs: 15000 })]);
  if (posts.status === "rejected" && short.status === "rejected") throw posts.reason;
  const out = posts.status === "fulfilled" ? parseBv(posts.value, now) : [];
  // detail krátkodobé odstávky jen pro nové (nejvýš 3 za běh), známé převzít z minula
  const prev = new Map((ctx.prev?.bv || []).filter((o) => /^bv:k/.test(o.uid)).map((o) => [o.sourceUrl, o]));
  let fetched = 0;
  for (const p of short.status === "fulfilled" && Array.isArray(short.value) ? short.value : []) {
    if (!p.link || Date.now() - Date.parse(p.date) > 14 * 864e5) continue;
    const known = prev.get(p.link);
    if (known) {
      if (!known.endEst || known.endEst > now) out.push(known);
      continue;
    }
    if (fetched >= 3) continue;
    fetched++;
    const o = parseBvShort(await fetchText(p.link, { timeoutMs: 15000 }).catch(() => ""), { id: p.id, title: p.title?.rendered, link: p.link }, now);
    if (o) out.push(o);
  }
  return locateByQuery(out, ctx.prev?.bv, 4, ctx.geo);
}

// DISTEP (Frýdek-Místek): teplo, teplá a pitná voda v domech na vlastních rozvodech. WordPress REST,
// oznámení „OZNÁMENÍ o přerušení dodávky …“: termín v prvním odstavci, nadpisy „… pro objekty:“ a pod nimi
// adresy „Sadová 2379, Frýdek, 738 01 Frýdek-Místek“ (č. p. ověřeno v RÚIAN). Oznámení bez adres (celé
// město – dubluje Veolia Energie) vynecháváme, ať se neupozorňuje celé město.
export const DISTEP_URL = "https://www.distep.cz/wp-json/wp/v2/posts?per_page=10&_fields=id,date,link,title,content";
export function parseDistep(posts, nowLocal) {
  const out = [];
  const pad = (n) => String(n).padStart(2, "0");
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "");
    if (!/přerušen|odstáv/i.test(title)) continue; // i „Oznámení o odstávce teplé vody“
    // řádky z HTML (decode slučuje bílé znaky, proto po řádcích)
    const raw = String(p.content?.rendered || "").replace(/<\/(p|h\d|tr|td|li|div)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").split(/\n/).map((l) => decode(l)).filter(Boolean);
    const text = raw.join(" ");
    const one = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}),?\s*od\s+(\d{1,2}):(\d{2})\s*do\s+(\d{1,2}):(\d{2})/i.exec(text);
    const span = /od\s+\D{0,12}(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\s+do\s+\D{0,12}(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/i.exec(text);
    let start, end;
    if (one) [start, end] = [`${one[3]}-${pad(one[2])}-${pad(one[1])}T${pad(one[4])}:${one[5]}`, `${one[3]}-${pad(one[2])}-${pad(one[1])}T${pad(one[6])}:${one[7]}`];
    else if (span) [start, end] = [`${span[3]}-${pad(span[2])}-${pad(span[1])}T00:00`, `${span[6]}-${pad(span[5])}-${pad(span[4])}T23:59`];
    else continue;
    if (end <= nowLocal) continue;
    const groups = { teplo: new Map(), voda: new Map() };
    let heatOnly = true; // jen teplá voda (bez vytápění)?
    let cur = null;
    for (const l of raw) {
      if (/pro\s+objekty\s*:?\s*$/i.test(l)) {
        const water = /PITN/i.test(l);
        const hot = /TEPL[ÉE]\s+VOD/i.test(l) || /teplé vody/i.test(l);
        const heat = /vytápění|tepla/i.test(l);
        cur = { voda: water, teplo: hot || heat };
        if (heat) heatOnly = false;
        continue;
      }
      // šablona od 12/2026: „… do objektů na ulicích:“ a pod tím řádky „Lískovecká 220-225, 294, 1290“,
      // nebo vše v jedné větě „… do objektu na ulici 17. listopadu č.p. 915 a č.p. 917.“
      const hdr = /do\s+objekt\S*\s+na\s+ulic(?:ích|i)\s*:?\s*(.*)$/i.exec(l);
      if (hdr) {
        const heat = /vytápění/i.test(l);
        cur = { voda: /PITN/i.test(l), teplo: /tepl/i.test(l), list: true };
        if (heat) heatOnly = false;
        const inl = /^(.+?)\s+č\.\s*p\.\s*(.+?)\.?$/i.exec(hdr[1].trim());
        if (inl) for (const cp of inl[2].match(/\d+/g) || []) for (const u of ["teplo", "voda"]) if (cur[u]) groups[u].set(`${inl[1]} ${cp}`, { t: `${inl[1]} ${cp}`, s: inl[1], cp, co: null, obec: "Frýdek-Místek" });
        continue;
      }
      if (cur?.list) {
        const m = /^(\p{Lu}[\p{L}.\s]*?\p{L})\s+(\d[\d\s,–-]*?),?\s*$/u.exec(l.trim());
        if (m) {
          for (const cp of expandCpList(m[2])) for (const u of ["teplo", "voda"]) if (cur[u]) groups[u].set(`${m[1]} ${cp}`, { t: `${m[1]} ${cp}`, s: m[1], cp, co: null, obec: "Frýdek-Místek" });
          continue;
        }
      }
      const a = /^(.+?)\s+(\d+[a-z]?),\s*([^,]+),\s*\d{3}\s?\d{2}\s+(.+)$/.exec(l);
      if (!a || !cur) continue;
      const addr = { t: `${a[1]} ${a[2]}`, s: a[1], cp: a[2], co: null, c: a[3] !== a[4] ? a[3] : undefined, obec: a[4] };
      for (const u of ["teplo", "voda"]) if (cur[u]) groups[u].set(addr.t, addr);
    }
    const intro = (raw.find((l) => /\d{4}/.test(l)) || "").slice(0, 300);
    for (const [utility, map] of Object.entries(groups)) {
      const addresses = [...map.values()];
      if (!addresses.length) continue;
      const obec = addresses[0].obec;
      const parts = [...new Set(addresses.map((a) => a.c).filter(Boolean))];
      const streets = [...new Set(addresses.map((a) => a.s))];
      out.push({
        uid: `distep:${p.id}:${utility}`,
        provider: "distep",
        src: "distep",
        utility,
        ...(utility === "teplo" ? { subUtility: heatOnly ? "tepla-voda" : "teplo" } : {}),
        // „opravy poruchy“, „havarijní poruchy“ (22. 12.) – i skloňované tvary
        kind: /poruch|havári|havarij/i.test(title + " " + intro) ? "porucha" : "planovana",
        status: "planovana",
        place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), [obec, parts.length === 1 ? parts[0] : null].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
        obec,
        castObce: parts.length === 1 ? parts[0] : null,
        mestskaCast: null,
        streets,
        addressesCount: addresses.length,
        addresses: addresses.map(({ obec: _o, c, ...x }) => (c && parts.length > 1 ? { ...x, c } : x)),
        lat: null,
        lon: null,
        start,
        endEst: end,
        relief: utility === "voda" && /cistern/i.test(text) ? { nahradniZasobovani: true } : null,
        description: intro || null,
        company: "DISTEP",
        sourceUrl: p.link || "https://www.distep.cz/aktuality",
      });
    }
  }
  return out;
}
export async function loadDistep(ctx = {}) {
  return locateAddresses(parseDistep(await fetchJson(DISTEP_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.distep, 10, ctx.geo);
}

// VaK Havlíčkův Brod: ručně psaná stránka (Joomla), bloky oddělené čarami „-----“
export const HB_URL = "https://www.vakhb.cz/index.php/uvod/doporuceni/odstavky";
// města VaK HB v 6. pádě („porucha v Chotěboři“) -> 1. pád
const HB_TOWNS = { "havlíčkově brodě": "Havlíčkův Brod", "chotěboři": "Chotěboř", "světlé nad sázavou": "Světlá nad Sázavou", "přibyslavi": "Přibyslav", "golčově jeníkově": "Golčův Jeníkov", "ždírci nad doubravou": "Ždírec nad Doubravou", "ledči nad sázavou": "Ledeč nad Sázavou", "habrech": "Habry", "krucemburku": "Krucemburk", "okrouhlici": "Okrouhlice", "lipnici nad sázavou": "Lipnice nad Sázavou", "šlapanově": "Šlapanov", "pohledu": "Pohled", "vilémově": "Vilémov", "štokách": "Štoky", "věžnici": "Věžnice" };
export function parseHb(html, nowLocal) {
  const out = [];
  const i = html.indexOf('class="item-page"');
  if (i < 0) throw new Error("VaK Havlíčkův Brod: obsah stránky nenalezen");
  const page = html.slice(i, html.indexOf("content-sidebar", i) > 0 ? html.indexOf("content-sidebar", i) : i + 30000).replace(/<span style="text-decoration: line-through;">[\s\S]*?<\/span>/g, "");
  for (const block of page.split(/-{10,}/)) {
    // 18. 12.: „<strong> <span>AKTUÁLNĚ 18.12.26 - PORUCHA V CHOTĚBOŘI UL. ŽELEZNOHORSKÁ</span></strong>“ – span uvnitř
    // dvoumístný rok „18.12.26“ -> 2026
    const year4 = (x) => x.replace(/\b(\d{1,2}\.\d{1,2}\.)(\d{2})(?![\d:.])/g, "$120$2");
    const heading = [...block.matchAll(/<strong>([\s\S]*?)<\/strong>/gi)].map((m) => year4(cellText(m[1]).replace(/\s+/g, " ").trim())).find((h) => /odstávk|porucha|havári|přeruš/i.test(h)) || "";
    const text = year4(cellText(block).replace(/\s+/g, " "));
    if (!heading || !/odstávk|porucha|havári|přeruš/i.test(text)) continue;
    const tm = timesFromText(text);
    if (!tm || tm.end <= nowLocal) continue;
    // „Odstávka pitné vody v obci  Novotnův Dvůr 1.12.2026“; celá věta tučně „… v části obce Rozsochatec(viz mapa) z důvodu …“ (24. 12.)
    let obec = ((/\bv\s+(?:části\s+obce|obci|obcích|městě|části)\s+(.+?)(?:\s+\d{1,2}\.\s?\d{1,2}\.|\s*\(|\s+z\s+důvodu|\s*$)/i.exec(heading) || [])[1] || "").replace(/\s+/g, " ").trim();
    // „PORUCHA V CHOTĚBOŘI UL. ŽELEZNOHORSKÁ“ – město v 6. pádě, jen známá města provozovatele
    const loc = obec ? null : /\b(?:porucha|havárie|odstávka)\s+(?:\S+\s+)?v[eo]?\s+(.+?)(?:\s+ul(?:\.|ice\b)\s*(.*))?$/i.exec(heading);
    if (loc) obec = HB_TOWNS[loc[1].toLowerCase().replace(/\s+/g, " ").trim()] || "";
    if (!obec) continue;
    const titleCase = (x) => x.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    const streets = loc?.[2] ? loc[2].split(/\s*,\s*|\s+a\s+/).map((x) => x.replace(/[.\s]+$/, "").trim()).filter(Boolean).map((x) => (x === x.toUpperCase() ? titleCase(x) : x)) : [];
    out.push(
      smallWater({
        uid: `hb:${hashKey(`${heading}|${tm.day}`)}`,
        provider: "vakhb",
        src: "hb",
        kind: /porucha|havári/i.test(heading) ? "porucha" : "planovana",
        place: [streets.join(", "), obec].filter(Boolean).join(" · "),
        obec,
        streets,
        start: tm.start,
        endEst: tm.end,
        description: cutText((text.slice(text.indexOf(heading) + heading.length).trim() || heading), 400),
        company: "Vodovody a kanalizace Havlíčkův Brod",
        sourceUrl: HB_URL,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: [49.61, 15.58],
      }),
    );
  }
  return out;
}
export async function loadHb(ctx = {}) {
  return locateByQuery(parseHb(await fetchText(HB_URL, { timeoutMs: 15000, accept: "text/html" }), pragueLocalNow()), ctx.prev?.hb, 3, ctx.geo);
}

// VODAKVA Karlovy Vary: strojový export z dispečinku (windows-1250), jeden odstavec na přerušení:
// „Dne <B>30.11.2026</B> v <B>18:00</B> bude přerušena dodávka pitné vody v lokalitě <B>Verušičky (…); </B>
//  z důvodu opravy havárie vodovodního potrubí. Předpokládané ukončení <B>30.11.2026</B> v <B>23:00</B>.“
export const KV_URL = "https://www.vodakva.cz/data/export.htm";
const KV_WEB = "https://www.vodakva.cz/cs/o-vode/preruseni-dodavky.html";
export function parseKv(html, nowLocal) {
  const out = [];
  const dt = (d, t) => {
    const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(d || "");
    const h = /(\d{1,2})[:.](\d{2})/.exec(t || "");
    return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${h ? `${h[1].padStart(2, "0")}:${h[2]}` : "00:00"}` : null;
  };
  for (const pm of html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const raw = pm[1];
    const text = cellText(raw);
    if (!/přerušena dodávka|omezena dodávka/i.test(text)) continue;
    const b = [...raw.matchAll(/<b>([\s\S]*?)<\/b>/gi)].map((x) => cellText(x[1]));
    // pořadí tučných částí: datum, čas, lokalita, [datum konce, čas konce]
    const start = dt(b[0], b[1]);
    const endEst = b.length >= 5 ? dt(b[3], b[4]) : null;
    if (!start) continue;
    const reasonM = /z důvodu\s+([^.]+)\./i.exec(text.replace(/\([^)]*\)/g, ""));
    const isFault = /havári|porucha/i.test(text);
    if (!isFault && endEst && endEst <= nowLocal) continue; // plánovaná po konci; poruchu necháme, dokud ji hlásí
    const locRaw = (b[2] || "").replace(/[;,]\s*$/, "").trim();
    const note = (/\(([^)]*)\)/.exec(locRaw) || [])[1] || "";
    const loc = locRaw.replace(/\s*\([^)]*\)\s*/g, " ").trim();
    // „Karlovy Vary, Stará Role, ul. Pražská“ / „Verušičky“
    // „Žlutice; ul. Čechova a části ul. Purkyňova“ – obec, pak ulice oddělené čárkou, středníkem nebo „a“
    // „…; ul. Strážská, v obci Nový Dvůr a Boječnice může být nízký tlak vody“ – vedlejší poznámka o tlaku, ne ulice
    const [obecRaw, ...rest] = loc.replace(/,?\s*v\s+obc[ií]\s.*?může\s+být.*$|\s+může\s+být.*$/i, "").split(/\s*[,;]\s*/);
    // 11. 12.: „K. Vary - Rybáře“ = obec Karlovy Vary, část Rybáře (dřív obec „K. Vary - Rybáře“ – bez stránky obce a párování)
    const obecFull = obecRaw.replace(/^K\.\s*Vary\b/, "Karlovy Vary");
    const partM = /^(.+?)\s+[-–]\s+(.+)$/.exec(obecFull);
    const obec = partM ? partM[1] : obecFull;
    const castObce = partM ? partM[2] : null;
    const streets = rest
      .flatMap((x) => x.split(/\s+a\s+/))
      .map((x) => x.replace(/^(?:části\s+|část\s+)?ul(?:ice|\.)?\s*/i, "").replace(/\s+(?:čp\.?\s*)?\d[\d\s/až,]*$/i, "").trim()) // „Bezručova čp. 23 až 31“, „Lidická 43 až 59“ -> bez čísel
      .filter((x) => /^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/.test(x));
    out.push(
      smallWater({
        uid: `kv:${hashKey(`${start}|${loc}`)}`,
        provider: "vodakva",
        src: "kv",
        kind: isFault ? "porucha" : "planovana",
        place: [streets.join(", "), castObce ? `${obec} – ${castObce}` : obec].filter(Boolean).join(" · "),
        obec,
        castObce,
        streets,
        start,
        endEst,
        description: cutText([reasonM ? `Důvod: ${reasonM[1].trim()}` : "", note].filter(Boolean).join(" – "), 400) || null,
        company: "Vodárny a kanalizace Karlovy Vary",
        sourceUrl: KV_WEB,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: [50.23, 12.87],
        geoMaxKm: 90, // VODAKVA zásobuje i Tachovsko a Stříbro (~55–70 km od Karlových Varů)
      }),
    );
  }
  return out;
}
export async function loadKv(ctx = {}) {
  return locateByQuery(parseKv(await fetchCp1250(KV_URL), pragueLocalNow()), ctx.prev?.kv, 3, ctx.geo);
}

export async function loadSpvs(ctx = {}) {
  return locateByQuery(parseSpvs(await fetchJson(SPVS_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.spvs, 4, ctx.geo);
}
export async function loadKm(ctx = {}) {
  return locateByQuery(parseKm(await fetchText(KM_URL, { timeoutMs: 15000, accept: "text/html" }), pragueLocalNow()), ctx.prev?.km, 4, ctx.geo);
}
export async function loadMb(ctx = {}) {
  return locateByQuery(parseMb(await fetchText(MB_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.mb, 4, ctx.geo);
}

// ---------- voda: platforma „ramjet“ (Energie AG) – ČEVAK, VAK Beroun, Energie AG Kolín ----------
// Každá stránka obce `…/qf/cs/ramjet/moje-obec/detail?localPartId=…` nese v <script data-fragment="Map.data">
// body mapy CELÉHO území provozovatele (průzkum 3. 12.). Havárie/uzavírky = type 6, odstávky 7 (probíhající)
// a 8 (plánované). Text: „Adresa: Kolín, Hlavní U č.p.447 Od: … Předpokládaná uzavírka vody cca
// od:25.11.2026 09:00 do:25.11.2026 15:00 Náhradní zásobování …“. Jeden marker může nést víc adres.
// ---------- voda: havárie vodáren Veolia mimo PVK (průzkum 8. 12.) ----------
// Mapa Veolie (WFS) nese u SVAS, SMV a Vodárny Zlín hlavně plánované výluky; havárie jsou jen na jejich webech.
// SVAS: tabulka z TIS jako u PVK (Obec · Část obce · Adresa · Vliv → odkaz na dotčené ulice · NZV · Upřesnění „Předpoklad do 14:00“).
// SMV a Vodárna Zlín: seznam článků (titulek = místo, text „Přibližně v 8:45 hod. došlo k přerušení … cca do 13:00 hod.“).
export const SVAS_HAV_URL = "https://www.svas.cz/aktuality/aktualni-havarie-vody/";
const CZ_MONTHS = { ledna: 1, leden: 1, února: 2, únor: 2, března: 3, březen: 3, dubna: 4, duben: 4, května: 5, květen: 5, června: 6, červen: 6, července: 7, červenec: 7, srpna: 8, srpen: 8, září: 9, října: 10, říjen: 10, listopadu: 11, listopad: 11, prosince: 12, prosinec: 12 };
const pad2 = (n) => String(n).padStart(2, "0");

/** Tabulka havárií SVAS -> [{hid, obec, cast, adresa, impactsUrl, until, day}] */
export function parseSvasHavarie(html, base = SVAS_HAV_URL) {
  const h = String(html || "");
  const snap = /Přehled řešených havárií k\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}),?\s*(\d{1,2}):(\d{2})/.exec(cellText(h));
  const day = snap ? `${snap[3]}-${pad2(snap[2])}-${pad2(snap[1])}` : null;
  const at = snap ? `${day}T${pad2(snap[4])}:${snap[5]}` : null;
  // jako PVK: bez nadpisu i tabulky je to jiná stránka, ne „žádné havárie“ (review 14. 12.)
  // prázdný stav webu (15. 12.): bez nadpisu i tabulky, jen „V tuto chvíli nejsou hlášeny žádné havárie.“
  if (!snap && h.indexOf('<div class="havarie') < 0 && /nejsou\s+hlášeny\s+žádné\s+havárie/i.test(cellText(h))) return [];
  if (!snap && h.indexOf('<div class="havarie') < 0) throw new Error(`SVAS: neznámý formát přehledu havárií (${h.length} B)`);
  const body = h.slice(Math.max(0, h.indexOf('<div class="havarie')));
  const out = [];
  for (const row of body.split(/<div class="hrow(?:\s[^"]*)?">/).slice(1)) {
    const cols = [...row.matchAll(/<div class="hcol[^"]*">([\s\S]*?)<\/div>/g)].map((m) => m[1]);
    if (cols.length < 5) continue;
    const txt = (c) => cellText(String(c || "").replace(/<(strong|span) class="hnoweb[^"]*">[\s\S]*?<\/\1>/g, "")).replace(/,\s*$/, "").trim();
    const [obec, cast, adresa] = cols.slice(0, 3).map(txt);
    if (!obec || obec === "Obec") continue;
    const link = (/href="([^"]*action=detail[^"]*show=impacts[^"]*)"/.exec(cols[3]) || [])[1];
    const hid = (/hId=(\d+)/.exec(link || "") || [])[1];
    // „Předpoklad do 14:00“, 1. SčV 20. 12.: „Do 21. 12. 2026, 12:00“ (konec jiný den)
    const until = (/\bdo\s+(?:(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}),?\s*)?(\d{1,2}):(\d{2})/i.exec(txt(cols[5] || "")) || []).slice(1);
    out.push({ hid: hid || hashKey(`${obec}|${cast}|${adresa}`), obec, cast: cast && cast !== obec ? cast : null, adresa, impactsUrl: link ? new URL(decode(link), base).toString() : null, until: until.length ? `${pad2(until[3])}:${until[4]}` : null, untilDay: until[2] ? `${until[2]}-${pad2(until[1])}-${pad2(until[0])}` : null, day, at });
  }
  return out;
}

/** Ulice z detailu „Oblast s omezením …“ („Jeneč, Jeneč, Příčná“ -> „Příčná“). */
// obec bez ulic: „Pečice, Pečice, E1“ = evidenční číslo, ne ulice
// „Obec, Obec, Fügnerova 678“ = ulice s číslem domu -> jen ulice (kontrola 29. 12.)
export const svasStreets = (lines) => [...new Set((lines || []).map((l) => l.split(/\s*,\s*/).pop().replace(/\s+(?:čp\.?\s*)?\d+[\w/]*$/i, "").trim()).filter((x) => x && /^\p{Lu}/u.test(x) && !/^E\s?\d+$/.test(x)))];

// území Středočeských vodáren sahá od Kladna po Mělnicko a Mladoboleslavsko – Nebužely jsou 44 km od středu (10. 12. bez polohy)
export const SVAS_GEO = { near: [50.15, 14.1], maxKm: 80 };

/**
 * Vodárny Veolia s tabulkou havárií z TIS (stejná šablona jako PVK): Středočeské vodárny a 1. SčV (Benešovsko,
 * Říčansko, Příbramsko, Kutnohorsko – průzkum 10. 12.: mapa Veolie u SCV nese jen plánované výluky, havárie jen web).
 */
export const TIS_HAVARIE = {
  svash: { provider: "veolia-svas", company: "Středočeské vodárny", url: SVAS_HAV_URL, near: SVAS_GEO.near, maxKm: SVAS_GEO.maxKm },
  scv1: { provider: "veolia-scv", company: "1. SčV", url: "https://www.1scv.cz/aktuality/havarie-vody/", near: [49.85, 14.6], maxKm: 80 },
};

export const loadSvasHavarie = (ctx = {}) => loadTisHavarie("svash", ctx);
export const loadScv1Havarie = (ctx = {}) => loadTisHavarie("scv1", ctx);

export async function loadTisHavarie(key, ctx = {}) {
  const cfg = TIS_HAVARIE[key];
  const nowLocal = pragueLocalNow();
  const prev = new Map((ctx.prev?.[key] || []).map((o) => [o.uid, o]));
  const out = [];
  let fetched = 0;
  for (const h of parseSvasHavarie(await fetchText(cfg.url, { timeoutMs: 15000 }), cfg.url)) {
    // hId z TIS se mění při každém obnovení stránky (8. 12.: 10735878 → 10736014 → …) – uid z místa, jako u PVK
    const uid = `${key}:${hashKey(`${h.obec}|${h.cast || ""}|${h.adresa}`)}`;
    const old = prev.get(uid);
    let streets = old?.streets || [];
    if (!old && h.impactsUrl && fetched < 3) {
      fetched++;
      streets = svasStreets(parseImpacts(await fetchText(h.impactsUrl, { timeoutMs: 15000 }).catch(() => "")));
    }
    const street = h.adresa ? h.adresa.replace(/\s+\d+[a-z]?(\/\d+[a-z]?)?$/i, "").trim() : null;
    if (!streets.length && street) streets = [street];
    const start = old?.start || h.at || `${nowLocal.slice(0, 10)}T00:00`;
    const day = h.untilDay || (h.day || start).slice(0, 10);
    out.push(
      smallWater({
        uid,
        provider: cfg.provider,
        src: key,
        kind: "porucha",
        place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), [h.obec, h.cast].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
        obec: h.obec,
        castObce: h.cast,
        streets,
        start,
        // „Předpoklad do 10:00“ u havárie, kterou poprvé vidíme v 10:45 – odhad už neplatí, konec neznámý
        endEst: h.until && `${day}T${h.until}` > start ? `${day}T${h.until}` : null,
        description: [h.adresa ? `Havárie: ${h.adresa}` : null, h.until ? `předpoklad do ${h.untilDay ? `${Number(h.untilDay.slice(8))}. ${Number(h.untilDay.slice(5, 7))}. ` : ""}${h.until}` : null].filter(Boolean).join(", ") || null,
        company: cfg.company,
        sourceUrl: cfg.url,
        geoQuery: streets[0] ? `${streets[0]}, ${h.obec}` : h.obec,
        geoNear: cfg.near,
        geoMaxKm: cfg.maxKm,
      }),
    );
  }
  return locateByQuery(out, ctx.prev?.[key], 4, ctx.geo);
}

/** Datum článku: <time datetime="2026-12-08"> nebo „7. prosinec 2026“. */
function articleDay(block) {
  const iso = /<time datetime="(\d{4}-\d{2}-\d{2})/.exec(block);
  if (iso) return iso[1];
  const m = /(\d{1,2})\.\s*(\p{L}+)\s+(\d{4})/u.exec(cellText(block));
  return m && CZ_MONTHS[m[2].toLowerCase()] ? `${m[3]}-${pad2(CZ_MONTHS[m[2].toLowerCase()])}-${pad2(m[1])}` : null;
}

/** Titulek „Zlín - Kostelec, ul. Jetelová, Pomněnková“ / „(OL) obec: Olomouc, ul. Želivského“ -> {obec, cast, streets}. */
export function veoliaPlace(title) {
  // „obec“, „město“ i „městys“ před názvem, i „celá obec Spytihněv.“ (24. 12.) („(ZL) město Zlín - Jižní Svahy ul. Luční“, 13. 12.)
  const t = String(title || "").replace(/^\([A-Z]+\)\s*/, "").replace(/^(?:celá\s+)?(?:obec|město|městys)(?::\s*|\s+)/i, "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  // 11. 12.: „(ZL) obec Zlín ulice Mostní a okolí.“ – „ulice“ bez čárky i bez zkratky
  const ul = t.search(/\bul(?:\.|ice\b|ic\b)\s*/i); // i „část ulic Středová, Křiby“ (29. 12.)
  const head = (ul >= 0 ? t.slice(0, ul) : t.split(",")[0]).replace(/[,\s]+$/, "").replace(/,?\s*část$/i, "").split(",")[0]
    // 17.–18. 12.: „Sehradice okolí č. 85.“, „Lhota část obce u čp. 271“ – upřesnění místa za názvem obce
    .replace(/\s+(?:(?:v\s+)?okolí|část\s+obce)(?=[\s.,]|$).*$/i, "")
    .replace(/\s+(?:u\s+)?(?:č\.\s*p\.|čp\.?|č\.)\s*\d.*$/i, "").replace(/(\p{Ll}{2})\.+$/u, "$1").trim();
  const tail = ul >= 0 ? t.slice(ul) : t.split(",").slice(1).join(",");
  let [obec, cast] = head.split(/\s*-\s*/).map((x) => x.trim()).filter(Boolean);
  // „(ZL) obec Zlín, místní část Maják“; „Věrovany - část Rakodav“ (29. 12.)
  const mc = /místní\s+část\s+([^,.(]+)/i.exec(t);
  if (mc && !cast) cast = mc[1].trim();
  if (cast) cast = cast.replace(/^část\s+/i, "").trim();
  // „(OL) obec: Samotišky, Tovéř, Droždín, Dolany“ – výčet obcí a částí bez „ul.“, ne ulice
  const placesOnly = ul < 0 && /^(?:\([A-Z]+\)\s*)?(?:celá\s+)?(?:obec|město|městys)\s*:/i.test(String(title || ""));
  // 12. 12.: „Štípa u Zlína“ = část obce Zlín (RÚIAN zná jen „Štípa“)
  const uTown = /^(.+?)\s+u\s+(Zlína|Olomouce)$/.exec(obec || "");
  // 28. 12.: „Bohuslavice u Zlína“ je samostatná obec, ne část Zlína
  if (uTown && !cast && uTown[1] !== "Bohuslavice") [obec, cast] = [{ Zlína: "Zlín", Olomouce: "Olomouc" }[uTown[2]], uTown[1]];
  // číslo domu i rozsah čísel na konci se odřízne („Kúty 1949-1963“, 14. 12.)
  const streets = [...new Set(tail.split(/\s*,\s*|\s+a\s+/)
    .map((x) => x.replace(/^(?:část\s+)?ul(?:\.|ice\b|ic\b)\s*/i, "").replace(/^část\s+/i, "").replace(/\s+(?:(?:-\s*)?u\s+čp|č\.?\s*p\.?|č\.(?=\s*\d)|od\s+čp|po\s+čp|snížení\s+tlaku|pokles\s+tlaku).*$/i, "").replace(/\s+\d+[a-z]?(\/\d+)?(?:\s*[-–]\s*\d+[a-z]?(\/\d+)?)?$/i, "").replace(/\s+[IVX]+\.\s*-\s*[IVX]+\.?$/, "").replace(/(\p{Ll})\.+$/u, "$1").trim()) // „U Rybníka.“ – tečka za větou (12. 12.), „Hradská II.“ zůstává
    .filter((x) => x && x.length < 40 && /^(?:\p{Lu}|\d{1,2}\.\s+\p{L})/u.test(x) && !/^(levá|pravá|strana)/i.test(x)))]; // i „3. května“
  return { obec: obec || head, cast: cast || null, streets: placesOnly ? [] : streets };
}

/** Seznam článků o haváriích (Vodárna Zlín, SMV) -> výpadky. */
export function parseVeoliaArticles(html, cfg, nowLocal) {
  const h = String(html || "");
  let blocks = [...h.matchAll(/<a href="([^"]+)"[^>]*class="item">([\s\S]*?)<\/a>/g)].map((m) => ({ href: m[1], body: m[2] }));
  if (!blocks.length) blocks = h.split(/<div class="col-xs-12 item">/).slice(1).map((b) => ({ href: (/<a href="([^"]+)"/.exec(b) || [])[1] || "", body: b.split(/Důležité odkazy/)[0] }));
  const out = [];
  const today = nowLocal.slice(0, 10);
  for (const { href, body } of blocks) {
    const title = cellText((/<h[23][^>]*>([\s\S]*?)<\/h[23]>/.exec(body) || [])[1] || "");
    const day = articleDay(body);
    if (!title || !day) continue;
    const text = cellText(body.replace(/<h[23][^>]*>[\s\S]*?<\/h[23]>/, "").replace(/<time[^>]*>[\s\S]*?<\/time>/, "").replace(/<p class="date">[\s\S]*?<\/p>/, "")).replace(/\s+/g, " ").trim();
    // „V cca 8:00 hod.“, „Přibližně v 7:40 hod.“, „Přibližně od 5:00 hod.“ (12. 12.)
    const st = /\b(?:ve?|od)\s+(?:cca\s+)?(\d{1,2})[:.](\d{2})\s*hod/i.exec(text);
    // „obnovena dnes v 13:00“, „obnovena cca v 11:45“, „ve 22.30“, „v 12 hod.“ (kontrola 29. 12. – dřív jen „obnovena v 13:00“)
    const done = /obnoven[aáo]\S*\s+(?:dnes\s+)?(?:cca\s+)?ve?\s+(\d{1,2})(?:[:.,](\d{2}))?\s*(?:hod|h\b|\.|,|$)/i.exec(text);
    // „Předpokládané obnovení dodávky vody dnes, do 13:00 hod.“ (Zlín 14. 12.)
    const until = /(?:do\s+cca|cca\s+do|dnes,?\s+do)\s+(\d{1,2})[:.,](\d{2})/i.exec(text);
    // „obnovení dodávky vody zítra 19.12. do 14:00“, „zítra 18/12/26, do 14:00“ (Sehradice, Slavičín – konec dřív 23:59 téhož dne)
    const tmr = /obnovení[^.]*?zítra,?\s+(?:\d{1,2}\s*[./]\s*\d{1,2}\.?(?:\s*[./]\s*\d{2,4})?,?\s+)?(?:cca\s+)?do\s+(\d{1,2})[:.,](\d{2})/i.exec(text);
    const multi = /obnovení\s+dodávky\s+vody\s+(?:\d{1,2}\s*[-–]\s*)?(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/i.exec(text);
    const start = `${day}T${st ? `${pad2(st[1])}:${st[2]}` : "00:00"}`;
    const nextDay = new Date(Date.parse(`${day}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
    const hhmm = (h, m) => (Number(h) >= 24 ? "23:59" : `${pad2(h)}:${m || "00"}`); // „do cca 24:00“
    const endEst = done ? `${day}T${hhmm(done[1], done[2])}` : tmr ? `${nextDay}T${hhmm(tmr[1], tmr[2])}` : until ? `${day}T${hhmm(until[1], until[2])}` : multi ? `${multi[3]}-${pad2(multi[2])}-${pad2(multi[1])}T23:59` : `${day}T23:59`;
    if (endEst <= nowLocal) continue;
    // bez výslovného konce a starší než 3 dny = už neplatí (archiv se na stránce drží týdny)
    if (!done && !until && !multi && !tmr && Date.parse(day) < Date.parse(today) - 3 * 86400000) continue;
    const { obec, cast, streets } = veoliaPlace(title);
    if (!obec) continue;
    out.push(
      smallWater({
        uid: `${cfg.src}:${hashKey(href || `${day}|${title}`)}`,
        provider: cfg.provider,
        src: cfg.src,
        kind: /výluk|plánovan/i.test(title + text.slice(0, 80)) ? "planovana" : "porucha",
        place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), [obec, cast].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
        obec,
        castObce: cast,
        streets,
        start,
        endEst,
        relief: /náhradní zásobování (?:zajišťujeme|zajištěno)/i.test(text) ? { nahradniZasobovani: true } : null,
        description: cutText(`${title}. ${text}`, 400),
        company: cfg.company,
        sourceUrl: href ? new URL(decode(href), cfg.url).toString() : cfg.url,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: cfg.near,
      }),
    );
  }
  return out;
}
export const VEOLIA_WEB = {
  vzh: { provider: "veolia-vz", src: "vzh", company: "Vodárna Zlín", url: "https://www.vodarnazlin.cz/aktuality/havarie-vody/", near: [49.22, 17.67] },
  smvh: { provider: "veolia-movo", src: "smvh", company: "Středomoravská vodárenská", url: "https://www.smv.cz/aktuality/havarie-vody/", near: [49.59, 17.25] },
};
const veoliaWebLoader = (key) => async (ctx = {}) => {
  const cfg = VEOLIA_WEB[key];
  return locateByQuery(parseVeoliaArticles(await fetchText(cfg.url, { timeoutMs: 15000 }), cfg, pragueLocalNow()), ctx.prev?.[key], 4, ctx.geo);
};

// ---------- voda: SčVK z webu – záloha za mapu uap.scvk.cz (kontrola 31. 12.) ----------
// Mapa SčVK (WFS) od 28. 12. neodpovídá, web www.scvk.cz má stejné havárie i odstávky: seznam „Okres X, obec Y, část obce Z“,
// „31.12.2026 08:00 - 31.12.2026 12:00“; detail přidává „Upřesnění místa: v ulici …“. Po návratu mapy se kopie z webu
// sloučí s její událostí (mergeDuplicates v data.js, DUP_OF_WFS) – na webu i v upozorněních jednou.
export const SCVK_WEB_URLS = [
  "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/havarie/",
  "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/planovane-odstavky/",
];
const SCVK_NEAR = [50.65, 14.3];
// střed okresu: obce stejného jména v jiném okrese (Malé Březno – okres Most i Ústí n. L.) se tak nespletou
const SCVK_OKRES = { "Česká Lípa": [50.68, 14.54], Děčín: [50.78, 14.21], Chomutov: [50.46, 13.42], "Jablonec nad Nisou": [50.72, 15.17], Liberec: [50.77, 15.05], Litoměřice: [50.53, 14.13], Louny: [50.35, 13.8], Most: [50.5, 13.64], Semily: [50.6, 15.33], Teplice: [50.64, 13.82], "Ústí nad Labem": [50.66, 14.03] };
/** „Okres Teplice, obec Teplice, část obce Teplice, Trnovany“ -> {obec, casti}. */
export function scvkPlace(label) {
  const m = /obec\s+(.+?)(?:,\s*část obce\s+(.+))?$/i.exec(String(label || "").trim());
  if (!m) return { obec: null, casti: [], okres: null };
  const okres = (/^Okres\s+(.+?),\s*obec\s/i.exec(String(label).trim()) || [])[1] || null;
  const obec = m[1].trim();
  const casti = (m[2] || "").split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
  // jediná část shodná s obcí = celá obec bez dalších částí
  return { obec, casti: casti.length === 1 && casti[0] === obec ? [] : casti, okres };
}
/** Ulice z detailu: „Upřesnění místa: v ulici Jiráskovo náměstí.“, „v ulicích Husova a Školní“. */
export function scvkStreets(html) {
  const text = cellText(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  const m = /Upřesnění místa:\s*(?:v\s+ulic(?:i|ích)\s+)?([^.]+?)\.(?:\s|$)/i.exec(text);
  return m ? splitStreets(m[1]).filter((x) => x.length > 2 && x.length < 60).slice(0, 12) : [];
}
export function parseScvkWeb(html, nowLocal, baseUrl = SCVK_WEB_URLS[0]) {
  const out = [];
  // úvodní stránka: <div class="component__item …"><a href=…>, plné seznamy: <a class="component__item …" href=…>
  for (const m of String(html || "").matchAll(/<a\b[^>]*\bhref="(\/udalosti\/(?:havarie|planovane-odstavky)\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const href = decode(m[1]);
    const body = m[2];
    const label = cellText((/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(body) || [])[1] || "").trim();
    const span = cellText((/<span>([\s\S]*?)<\/span>/.exec(body) || [])[1] || "");
    const [from, to] = span.split(/\s+-\s+/);
    const start = czDateTime(from);
    const endEst = czDateTime(to);
    if (!label || !start || (endEst && endEst <= nowLocal)) continue;
    const { obec, casti, okres } = scvkPlace(label);
    if (!obec) continue;
    const text = cellText((/<div class="is-text">([\s\S]*?)<\/div>/.exec(body) || [])[1] || "").replace(/\s+/g, " ").trim();
    const planned = /\/planovane-odstavky\//.test(href);
    const cast = casti.length ? casti.join(", ") : null;
    out.push(
      smallWater({
        uid: `scvkweb:${(/-(\d+)\/?$/.exec(href) || [])[1] || hashKey(`${label}|${start}`)}`,
        provider: "scvk",
        src: "scvkweb",
        kind: planned ? "planovana" : "porucha",
        status: start > nowLocal ? "planovana" : "probiha",
        place: [obec, cast].filter(Boolean).join(" – "),
        obec,
        // víc částí: místo „Obec – A, B“ – upozornění podle celé obce pak nevzniknou (nevíme, které části přesně)
        castObce: casti.length === 1 ? casti[0] : null,
        streets: [],
        start,
        endEst: endEst || null,
        description: cutText(text.replace(/…$/, ""), 400),
        company: "Severočeské vodovody a kanalizace",
        sourceUrl: new URL(href, baseUrl).toString(),
        geoQuery: casti.length === 1 ? `${casti[0]}, ${obec}` : obec,
        geoNear: SCVK_OKRES[okres] || SCVK_NEAR,
        geoMaxKm: SCVK_OKRES[okres] ? 30 : 90,
      }),
    );
  }
  return out;
}
/** Doplní ulice z detailu (jen nové položky, nejvýš `budget` detailů za běh; známé se převezmou z minula). */
export async function scvkDetails(list, prevList, budget = 4, fetcher = fetchText) {
  const prev = new Map((prevList || []).map((o) => [o.uid, o]));
  for (const o of list) {
    const p = prev.get(o.uid);
    if (p && p.detailDone) {
      Object.assign(o, { streets: p.streets || [], detailDone: true, ...(p.relief ? { relief: p.relief } : {}) });
    } else {
      if (budget-- <= 0) continue;
      let html;
      try {
        html = await fetcher(o.sourceUrl, { timeoutMs: 10000 });
      } catch {
        continue; // detail nevyšel – zkusí se příště, výpadek platí i bez ulic
      }
      o.streets = scvkStreets(html);
      o.detailDone = true;
      const t = cellText(String(html || "").replace(/<[^>]+>/g, " "));
      if (/náhradní zásobování\s+(?:bude|je)\s+zajištěno/i.test(t)) o.relief = { nahradniZasobovani: true };
    }
    if (o.streets.length) {
      o.place = [o.streets.slice(0, 3).join(", ") + (o.streets.length > 3 ? " a další" : ""), o.place].join(" · ");
      o.geoQuery = `${o.streets[0]}, ${o.obec}`;
    }
  }
  return list;
}
export async function loadScvkWeb(ctx = {}) {
  const now = pragueLocalNow();
  const pages = await Promise.all(SCVK_WEB_URLS.map((u) => fetchText(u, { timeoutMs: 15000 })));
  // stránka bez seznamu (změna webu) = chyba zdroje, ne „žádné výpadky“
  if (!pages.every((h) => /component__list|component--events/.test(h))) throw new Error("SčVK: stránka bez seznamu událostí");
  const seen = new Set();
  const list = pages.flatMap((h, i) => parseScvkWeb(h, now, SCVK_WEB_URLS[i])).filter((o) => !seen.has(o.uid) && seen.add(o.uid));
  return locateByQuery(await scvkDetails(list, ctx.prev?.scvkweb, 4), ctx.prev?.scvkweb, 6, ctx.geo);
}

// ---------- voda: ČEVAK – oznámení na stránkách obcí (ADR 0052) ----------
// Mapa ČEVAK (ramjet) uzavírky nenese; havárie a odstávky ČEVAK píše volným textem do záhlaví stránky obce
// („23.12. 8.55 Upozornění pro obyvatele Mírové ulice ve Vimperku … Odstávka se týká domů č.p. 407 až 410 …“).
// Stránka má ~740 kB (mapa), záhlaví je v prvních ~35 kB – čteme jen začátek (fetchHead). Obce se střídají:
// s hlídanou adresou každý 3. běh (18 min), větší města po hodině, ostatní po 6 h. Ulice a čísla doplní AI (AI_SOURCES).
export const CEVAK_OBEC_URL = (id) => `https://www.cevak.cz/qf/cs/ramjet/moje-obec/detail?localPartId=${id}`;
const CEVAK_NEAR = [49.1, 14.2]; // jižní Čechy a Pošumaví
export const CEVAK_EVERY = 6; // min (rozvrh zdroje) – na něm stojí střídání obcí
export const CEVAK_RUN_H = 12; // porucha bez odhadu konce: platí 12 h od zveřejnění
// zákal, mangan, nepitná voda: platí, dokud oznámení na stránce visí (bývá na týdny – „výměna filtru si vyžádá
// několik týdnů“); obec mimo běh se převezme, dokud ji střídání do 7 h znovu nepřečte; starší než 60 dní ne
export const CEVAK_QUALITY_SEEN_H = 7;
export const CEVAK_QUALITY_DAYS = 60;
const CEVAK_EVENT = /přeruš|odstáv|havári|poruch|bez vod|omezen|zabarv|mangan|zákal|nepitn|převař|tlak/i;
const CEVAK_QUALITY = /zabarv|mangan|zákal|nepitn|převař|kvalit/i;
const CZ_COUNT = { jednu: 1, jedna: 1, jedné: 1, dvě: 2, dva: 2, dvou: 2, tři: 3, tří: 3, čtyři: 4, čtyř: 4, pět: 5, pěti: 5, šest: 6, šesti: 6, sedm: 7, osm: 8, osmi: 8, deset: 10 };
const addH = (iso, h) => new Date(Date.parse(`${iso}:00Z`) + h * 3600000).toISOString().slice(0, 16);

/** Záhlaví stránky obce -> {title, text}; null = stránka bez záhlaví (změna webu), text "" = žádné oznámení. */
export function cevakPerex(html) {
  const m = /class="page-headline__perex[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(String(html || ""));
  if (!m) return null;
  const paras = m[1].split(/<\/p>|<br\s*\/?>/i).map((x) => cellText(x).replace(/\s+/g, " ").trim()).filter(Boolean);
  return { title: cellText((/<strong>([\s\S]*?)<\/strong>/i.exec(m[1]) || [])[1] || "").trim(), text: paras.join(" ").trim() };
}

/** Platí oznámení ještě (podle času, který v něm stojí, nebo stáří)? Vrací aktuální status, nebo null. */
export function cevakStatus(o, nowLocal) {
  if (o.kind === "zakal") return addH(o.seenAt || o.start, CEVAK_QUALITY_SEEN_H) > nowLocal && addH(o.start, 24 * CEVAK_QUALITY_DAYS) > nowLocal ? "probiha" : null;
  const end = o.endEst || (o.kind === "planovana" ? `${o.start.slice(0, 10)}T23:59` : addH(o.start, CEVAK_RUN_H));
  if (end <= nowLocal) return null;
  return o.start > nowLocal ? "planovana" : "probiha";
}

/** Oznámení ze stránky obce -> [Outage] (prázdné = nic platného); null = stránka bez záhlaví. */
export function parseCevakNotice(html, [id, obec, cast], nowLocal) {
  const p = cevakPerex(html);
  if (!p) return null;
  const text = scrubPii(p.text);
  if (!text || !CEVAK_EVENT.test(text)) return [];
  // zveřejnění: první datum na začátku („23.12. 8.55“, „17. 12. 2026“)
  const pm = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})?(?:\s*,?\s*(?:v\s*)?(\d{1,2})[.:](\d{2})(?!\d))?/.exec(text.slice(0, 120));
  if (!pm) return [];
  const year = (d, mo, y) => {
    if (y) return Number(y);
    const ny = Number(nowLocal.slice(0, 4));
    // bez roku: datum víc než měsíc v budoucnu patří loňsku (oznámení z prosince čtené v lednu)
    return `${ny}-${mo}-${d}` > addH(nowLocal, 24 * 31).slice(0, 10) ? ny - 1 : ny;
  };
  const iso = (d, mo, y, h = "0", mi = "00") => {
    const [dd, mm] = [String(d).padStart(2, "0"), String(mo).padStart(2, "0")];
    return `${year(dd, mm, y)}-${mm}-${dd}T${String(h).padStart(2, "0")}:${mi}`;
  };
  const pub = iso(pm[1], pm[2], pm[3], pm[4] ?? "0", pm[5] ?? "00");
  const body = text.slice(pm.index + pm[0].length);
  let kind;
  let start = pub;
  let endEst = null;
  // termín v textu: „dne 5. 1. 2027 od 8:00 do 14:00“, „7.1. v době od 8 do 12 hod.“
  const tm = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})?[^.\d]{0,40}?od\s+(\d{1,2})(?:[.:](\d{2}))?\s*(?:hod\.?|h)?\s*do\s+(\d{1,2})(?:[.:](\d{2}))?/.exec(body);
  if (tm) {
    start = iso(tm[1], tm[2], tm[3], tm[4], tm[5] ?? "00");
    // v prosinci zveřejněné „5.1. od 8 do 12 hod.“ bez roku je až příští rok
    if (!tm[3] && Date.parse(pub) - Date.parse(start) > 183 * 864e5) start = `${Number(start.slice(0, 4)) + 1}${start.slice(4)}`;
    endEst = `${start.slice(0, 10)}T${tm[6].padStart(2, "0")}:${tm[7] ?? "00"}`;
    if (endEst <= start) endEst = addH(endEst, 24);
    kind = /havári|poruch/i.test(text) && start <= pub.slice(0, 10) + "T23:59" ? "porucha" : "planovana";
  } else if (CEVAK_QUALITY.test(text) && !/přeruš|bez vod|odstáv/i.test(text)) {
    kind = "zakal";
  } else {
    kind = /plánovan/i.test(text) ? "planovana" : "porucha";
    // „nepotrvá déle než tři hodiny“, „potrvá cca 4 hodiny“
    const dm = /(?:nepotrvá|potrvá|trvat|trvá)[^.]{0,30}?(\d{1,2}|\p{L}+)\s+hodin/iu.exec(body);
    const n = dm ? Number(dm[1]) || CZ_COUNT[dm[1].toLowerCase()] : null;
    if (n) endEst = addH(pub, n);
  }
  const o = { kind, start, endEst, seenAt: nowLocal };
  const status = cevakStatus(o, nowLocal);
  if (!status) return [];
  return [
    smallWater({
      uid: `cevakweb:${id}:${hashKey(text)}`,
      provider: "cevak",
      src: "cevakweb",
      kind,
      status,
      place: cast ? `${obec} – ${cast}` : obec,
      obec,
      streets: [],
      start,
      endEst,
      description: cutText(text, 700),
      company: "ČEVAK",
      sourceUrl: CEVAK_OBEC_URL(id),
      geoQuery: obec,
      geoNear: CEVAK_NEAR,
      geoMaxKm: 120,
      cevakId: id,
      published: pub,
      ...(kind === "zakal" ? { seenAt: nowLocal } : {}),
    }),
  ];
}

/** Obec z plné adresy odběru („Mírová 407, Vimperk II, 38501 Vimperk“ -> „Vimperk“). */
export const townOfAddress = (a) => (String(a || "").split(",").pop() || "").replace(/^\s*\d{3}\s?\d{2}\s+/, "").replace(/\s+\d+$/, "").trim() || null;

/** Obce s hlídanou adresou (meta `watchTowns`, obnova po 30 min) – ČEVAK je čte častěji. */
export async function refreshWatchTowns(db) {
  const { results } = await db.prepare("SELECT json_extract(data, '$.plna') AS p, json_extract(data, '$.nazev') AS n FROM odbery WHERE confirmed = 1").all();
  const towns = [...new Set((results || []).map((r) => townOfAddress(r.p || r.n)).filter(Boolean))].sort();
  await db.prepare("INSERT INTO meta (k, v) VALUES ('watchTowns', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(towns)).run();
  return towns;
}

/** Obce na řadě v běhu `slot` (= číslo šestiminutovky): hlídané každý 3. běh, větší města po 10 bězích (1 h), ostatní po 60 (6 h). */
export function cevakDue(slot, watched = new Set(), list = CEVAK_OBCE, max = 14) {
  const w = list.filter((e) => watched.has(e[1]));
  const big = list.filter((e) => !watched.has(e[1]) && CEVAK_VETSI.has(e[1]));
  const rest = list.filter((e) => !watched.has(e[1]) && !CEVAK_VETSI.has(e[1]));
  const pick = (arr, every) => arr.filter((_, i) => i % every === ((slot % every) + every) % every);
  return [...pick(w, 3), ...pick(big, 10), ...pick(rest, 60)].slice(0, max);
}

export async function loadCevakWeb(ctx = {}, { now = Date.now(), fetcher = fetchHead, nowLocal = pragueLocalNow() } = {}) {
  const due = cevakDue(Math.floor(now / (CEVAK_EVERY * 60000)), new Set(ctx.watchTowns || []));
  const prev = ctx.prev?.cevakweb || [];
  const res = await mapLimit(due, 3, (e) =>
    fetcher(CEVAK_OBEC_URL(e[0]), { maxBytes: 96 * 1024, until: /page-headline__perex[\s\S]*?<\/div>/, timeoutMs: 12000 }).then(
      (html) => ({ html }),
      (err) => ({ err }),
    ),
  );
  const fresh = [];
  const done = new Set();
  let markup = 0;
  res.forEach((r, i) => {
    if (r.err) return;
    const list = parseCevakNotice(r.html, due[i], nowLocal);
    if (list === null) return void markup++;
    done.add(due[i][0]);
    fresh.push(...list);
  });
  // nic se nestáhlo nebo stránky nemají záhlaví = chyba zdroje (výpadky z minula zůstanou chráněné)
  if (due.length && !done.size) throw new Error(markup ? "ČEVAK: stránka obce bez záhlaví (změna webu?)" : `ČEVAK: ${String(res.find((r) => r.err)?.err?.message || "nic nestaženo")}`);
  // obce, které tentokrát na řadě nebyly (nebo se nestáhly): oznámení z minula, dokud podle času platí
  const carried = prev
    .filter((o) => !done.has(o.cevakId))
    .map((o) => ({ ...o, status: cevakStatus(o, nowLocal) }))
    .filter((o) => o.status);
  return locateByQuery([...fresh, ...carried], prev, 6, ctx.geo);
}

// ---------- teplo: Teplo Přerov (průzkum 8. 12.) ----------
// RSS systému IPO (jako Jihlavské kotelny): dueDate/endDate, v content:encoded čas („od 8:30 hodin“, „Obnovení …
// se předpokládá od 13:30 hodin“) a seznam adres v <li> („Velká Dlážka 9, 10, 11“, „Sokolská 2, 4, 6“).
export const TPREROV_URL = "https://www.teploprerov.cz/poruchy-a-odstavky?action=atom";
export function parseTprerov(xml, nowLocal) {
  const out = [];
  for (const m of String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const raw = (t) => ((new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(m[1]) || [])[1] || "").replace(/^<!\[CDATA\[|\]\]>$/g, "");
    const title = decode(raw("title")).trim();
    if (!/odstávk|přeruš|porucha|havári|omezen/i.test(title)) continue;
    const due = czDayTime(decode(raw("dueDate")));
    if (!due) continue;
    const day = due.slice(0, 10);
    const endDay = (czDayTime(decode(raw("endDate"))) || due).slice(0, 10);
    const html = raw("content:encoded") || decode(raw("description"));
    const text = cellText(html);
    const st = /\bod\s+(\d{1,2})[:.](\d{2})\s*hod/i.exec(text);
    const back = /obnoven\S*[^.]*?\b(?:od|v|do)\s+(\d{1,2})[:.](\d{2})/i.exec(text);
    const start = `${day}T${st ? `${pad2(st[1])}:${st[2]}` : "00:00"}`;
    const end = `${endDay}T${back ? `${pad2(back[1])}:${back[2]}` : "23:59"}`;
    if (end <= nowLocal) continue;
    const rows = [];
    for (const li of html.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
      const t = cellText(li[1]).replace(/\s+/g, " ").trim();
      // i „tř. 17. listopadu 4, 6, 8“ (číslo v názvu ulice, 18. 12. – celá ulice se ztrácela)
      const a = /^(\p{L}[\p{L}.\s]*?(?:\s\d{1,2}\.\s\p{L}+)?)\s+(\d[\d\s,–-]*)$/u.exec(t);
      if (!a) continue;
      const ulice = a[1].replace(/^tř\.\s*/i, "třída ");
      for (const n of expandCpList(a[2].replace(/,\s*$/, ""))) rows.push({ addr: `${ulice} ${n}`, obec: "Přerov", start, end, info: title });
    }
    if (!rows.length) continue; // bez adres (celé město) nepoužijeme – nevíme, koho se týká
    for (const o of groupHeat(rows, { provider: "tprerov", company: "Teplo Přerov", sourceUrl: decode(raw("link")).replace(/\?utm_[^]*$/, "") || TPREROV_URL, orient: true })) {
      o.subUtility = /užitkov\S*\s+vod|teplé vody|TUV/i.test(title) && !/vytápění|tepla\s+(?:a|i)/i.test(title) ? "tepla-voda" : "teplo";
      o.kind = /havári|poruch/i.test(title + " " + text.slice(0, 200)) ? "porucha" : "planovana";
      o.description = cutText(text.replace(/\s*V případě potřeby[\s\S]*$/, ""), 400);
      out.push(o);
    }
  }
  return out;
}
export async function loadTprerov(ctx = {}) {
  return locateAddresses(parseTprerov(await fetchText(TPREROV_URL, { timeoutMs: 15000, accept: "application/rss+xml" }), pragueLocalNow()), ctx.prev?.tprerov, 10, ctx.geo);
}

// ---------- teplo: Tepelné hospodářství města Ústí nad Labem (průzkum 8. 12.) ----------
// Tabulka plánovaných odstávek po adresách: „Resslova 11 · Přepojení VS · 09.12.2026 / 6:00 – 09.12.2026 / 16:00“
// (č. p. / č. e.; stránka neuvádí, zda jde jen o teplou vodu – bereme teplo i teplou vodu).
export const THMU_URL = "https://www.thmu.cz/planovane-odstavky";
export function parseThmu(html, nowLocal) {
  const body = (/<tbody>([\s\S]*?)<\/tbody>/.exec(String(html || "")) || [])[1] || "";
  const dt = (s) => {
    const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})\s*\/\s*(\d{1,2}):(\d{2})/.exec(s || "");
    return m ? `${m[3]}-${pad2(m[2])}-${pad2(m[1])}T${pad2(m[4])}:${m[5]}` : null;
  };
  const rows = [];
  for (const tr of body.match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const c = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
    if (c.length < 3) continue;
    const addr = cellText(c[0]).trim();
    const [from, to] = c[2].split(/<br\s*\/?>/i).map((x) => dt(cellText(x)));
    if (!addr || !from || (to || `${from.slice(0, 10)}T23:59`) <= nowLocal) continue;
    // 28. 12.: „Anežky České 27,29“, „Žežická 658/45,659/47“ – víc vchodů v jedné ulici (dřív celé jako název ulice);
    // `raw` drží uid stejné jako před opravou
    const list = /^(\p{Lu}.*?)\s+(\d+[a-z]?(?:\/\d+[a-z]?)?(?:\s*,\s*\d+[a-z]?(?:\/\d+[a-z]?)?)+)$/u.exec(addr);
    const base = { obec: "Ústí nad Labem", start: from, end: to || null, info: cellText(c[1]).trim() };
    if (list) for (const n of list[2].split(/\s*,\s*/)) rows.push({ ...base, addr: `${list[1]} ${n}`, raw: addr });
    else rows.push({ ...base, addr });
  }
  return groupHeat(rows, { provider: "thmu", company: "Tepelné hospodářství města Ústí nad Labem", sourceUrl: THMU_URL, orient: true });
}
export async function loadThmu(ctx = {}) {
  return locateAddresses(parseThmu(await fetchText(THMU_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.thmu, 10, ctx.geo);
}

// ---------- voda: VHS Vrchlice-Maleč (Kutnohorsko, Čáslavsko; průzkum 8. 12.) ----------
// RSS WordPressu (REST je zavřené – 401), pevná šablona: titulek „PŘERUŠENÍ (OMEZENÍ) DODÁVKY PITNÉ VODY – Čáslav – 8.12.2026“,
// text „dnes 8.12.2026 v čase od 7:00 do 15:00 bude z důvodu poruchy vodovodu přerušena … v Čáslavi, ulice Pod Nádražím.
// Dotčená č.p. 1, 3 …“. „ODKALOVÁNÍ – obec“ je jen pokles tlaku, ne výpadek – vynecháme. Telefon v textu je linka firmy.
export const VHSKH_URL = "https://vhskh.cz/feed/";
export function parseVhskh(xml, nowLocal) {
  const out = [];
  for (const m of String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const raw = (t) => ((new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(m[1]) || [])[1] || "").replace(/^<!\[CDATA\[|\]\]>$/g, "");
    const title = decode(raw("title")).trim();
    if (!/PŘERUŠENÍ|OMEZENÍ|ODSTÁVK/i.test(title) || /ODKALOV/i.test(title)) continue;
    const text = cellText(raw("content:encoded") || decode(raw("description"))).replace(/\s+/g, " ").replace(/\s*(?:Více informací|The post\b)[\s\S]*$/, "").trim();
    const tm = timesFromText(text);
    if (!tm || tm.end <= nowLocal) continue;
    const obec = (title.split(/\s+[–-]\s+/)[1] || "").trim();
    if (!obec) continue;
    // 9. 12. Sázava: „ulicích Luční, Na Poustevníku, Zahradní Dotčená č.p. …“ – výčet končí i bez tečky před „Dotčen…“
    const ul = /\bulic(?:e|i|ích)\s+(.+?)(?:\s+Dotčen|\.\s|\.$|$)/i.exec(text);
    const streets = ul ? ul[1].split(/\s*,\s*|\s+a\s+/).map((x) => x.trim()).filter((x) => /^\p{Lu}/u.test(x) && x.length < 40) : [];
    const cps = ((/Dotčená\s+č\.\s*p\.\s*([^.]+)/i.exec(text) || [])[1] || "").match(/\d+/g) || [];
    out.push(
      smallWater({
        uid: `vhskh:${hashKey(decode(raw("link")) || title)}`,
        provider: "vhskh",
        src: "vhskh",
        kind: /plánovan/i.test(text) ? "planovana" : "porucha",
        place: [streets.join(", "), obec].filter(Boolean).join(" · "),
        obec,
        streets,
        start: tm.start,
        endEst: tm.end,
        description: cutText((cps.length > 12 ? text.replace(/Dotčená\s+č\.\s*p\.[^.]+\./i, `Dotčeno ${cps.length} čísel popisných.`) : text), 400),
        company: "Vodohospodářská společnost Vrchlice-Maleč",
        sourceUrl: decode(raw("link")) || "https://vhskh.cz/",
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: [49.95, 15.27],
      }),
    );
  }
  return out;
}
export async function loadVhskh(ctx = {}) {
  return locateByQuery(parseVhskh(await fetchText(VHSKH_URL, { timeoutMs: 15000, accept: "application/rss+xml" }), pragueLocalNow()), ctx.prev?.vhskh, 4, ctx.geo);
}

// ---------- voda: Vodárenská společnost Táborsko (oznámení ČEVAK pro Tábor; průzkum 8. 12.) ----------
// Mapa ČEVAK (ramjet) uzavírky nenese; zákonná oznámení ČEVAK pro Tábor jsou na vstab.cz. Seznam: titulek
// „Oznámení o přerušení nebo omezení dodávky vody dne 2.12.2026 v Táboře v Klokotech“ (u položky je jméno
// pracovnice – NEUKLÁDAT, ADR 0003); detail: „… v Táboře – Klokotech, … ulici Jasmínová č.p. 433, 434, … Sasanková č.p. 432
// … dne 2. 12. 2026 přerušena dodávka pitné vody a to od 8:00 do 14:00 hodin“.
export const VSTAB_URL = "https://www.vstab.cz/cz/pro-zakazniky-a-verejnost/odstavky-a-havarie/planovane-odstavky";
const VSTAB_TOWNS = [[/Táboře|Tábor/, "Tábor"], [/Plané|Planá/, "Planá nad Lužnicí"], [/Sezimov/, "Sezimovo Ústí"], [/Chotovin/, "Chotoviny"], [/Měšic|Měšice/, "Měšice"]];
export function vstabList(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/<div class="article-list-description">\s*<a href="([^"]+)">[\s\S]*?<h3 class="article-caption">([\s\S]*?)<\/h3>/g)) {
    const title = cellText(m[2]).trim();
    const d = /dne\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(title);
    if (!d) continue;
    const where = title.slice(d.index + d[0].length).replace(/^\s*,?\s*v[e]?\s+/, "").trim();
    const obec = (VSTAB_TOWNS.find(([re]) => re.test(where)) || [, "Tábor"])[1];
    out.push({ url: new URL(decode(m[1]), VSTAB_URL).toString(), title, day: `${d[3]}-${pad2(d[2])}-${pad2(d[1])}`, obec, where });
  }
  return out;
}
export function parseVstabDetail(html, item) {
  const t = cellText(String(html || "").replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/g, " ")).replace(/\s+/g, " ");
  const i = t.indexOf("Vážený zákazníku");
  const text = (i >= 0 ? t.slice(i) : "").replace(/\s*(?:Případné nejasnosti|Děkujeme)[\s\S]*$/, "").trim();
  const tm = /od\s+(\d{1,2})[:.](\d{2})\s+do\s+(\d{1,2})[:.](\d{2})/.exec(text);
  // „ulici Jasmínová č.p. 433“, „, Kpt. Jaroše 2418, 369“, v titulku „v ulici Trnková a Šípková“
  const fromText = [...text.matchAll(/(?:ulici\s+|,\s*)(\p{Lu}[\p{L}.]*(?:\s+\p{Lu}[\p{L}.]+){0,2})\s+(?:č\.\s*p\.|\d{1,4}\b)/gu)].map((x) => x[1].trim());
  const fromTitle = ((/\bv\s+ulic(?:i|ích)\s+(.+)$/i.exec(item.where || "") || [])[1] || "").split(/\s*,\s*|\s+a\s+/);
  const streets = [...new Set([...fromText, ...fromTitle].filter((x) => x && /^\p{Lu}/u.test(x) && x.length < 40 && !/^(Tábo|Klokot|Plan)/.test(x)))];
  return {
    start: `${item.day}T${tm ? `${pad2(tm[1])}:${tm[2]}` : "00:00"}`,
    end: `${item.day}T${tm ? `${pad2(tm[3])}:${tm[4]}` : "23:59"}`,
    streets,
    kind: /poruch|havári/i.test(text) ? "porucha" : "planovana",
    text: text.slice(0, 400),
  };
}
export async function loadVstab(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const prev = new Map((ctx.prev?.vstab || []).map((o) => [o.sourceUrl, o]));
  const out = [];
  let fetched = 0;
  for (const it of vstabList(await fetchText(VSTAB_URL, { timeoutMs: 15000 }))) {
    if (it.day < nowLocal.slice(0, 10)) continue; // jen dnešní a budoucí
    const known = prev.get(it.url);
    if (known) {
      if ((known.endEst || "") > nowLocal) out.push(known);
      continue;
    }
    if (fetched >= 2) continue; // detail nejvýš 2 za běh (limit 50 požadavků)
    fetched++;
    const d = parseVstabDetail(await fetchText(it.url, { timeoutMs: 15000 }), it);
    if (d.end <= nowLocal) continue;
    out.push(
      smallWater({
        uid: `vstab:${hashKey(it.url)}`,
        provider: "cevak",
        src: "vstab",
        kind: d.kind,
        place: [d.streets.slice(0, 3).join(", ") + (d.streets.length > 3 ? " a další" : ""), it.obec].filter(Boolean).join(" · "),
        obec: it.obec,
        streets: d.streets,
        start: d.start,
        endEst: d.end,
        description: d.text,
        company: "ČEVAK (Vodárenská společnost Táborsko)",
        sourceUrl: it.url,
        geoQuery: d.streets[0] ? `${d.streets[0]}, ${it.obec}` : it.obec,
        geoNear: [49.41, 14.68],
      }),
    );
  }
  return locateByQuery(out, ctx.prev?.vstab, 3, ctx.geo);
}

// ---------- voda: Středočeská voda (Brandýs n. L., Lysá n. L. a obce severně od Prahy; průzkum 8. 12.) ----------
// Oznámení jsou WP typ „blue“, který REST nevystavuje – nové položky bereme ze sitemapy (lastmod do 7 dní, v adrese datum),
// detail: „Lysá nad Labem 30.11.2026 – z důvodu havárie bude cca od 20 hodin přerušena dodávka vody v ulici … Cisterna …“.
export const SCVODA_SITEMAP = "https://www.stredoceskavoda.cz/wp-sitemap-posts-blue-1.xml";
export function scvodaSitemap(xml, nowLocal) {
  const since = new Date(Date.parse(nowLocal.slice(0, 10)) - 7 * 86400000).toISOString().slice(0, 10);
  return [...String(xml || "").matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)]
    .filter(([, loc, lm]) => lm.slice(0, 10) >= since && /-\d{1,2}-\d{1,2}-20\d\d\/?$/.test(loc))
    .map(([, loc]) => loc);
}
export function parseScvodaDetail(html, url, nowLocal) {
  const h = String(html || "");
  const title = cellText((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h) || [])[1] || "").trim();
  const d = /^(.+?)\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(title);
  if (!d) return null;
  const obec = d[1].trim();
  const day = `${d[4]}-${pad2(d[3])}-${pad2(d[2])}`;
  const t = cellText(h.replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/g, " ")).replace(/\s+/g, " ");
  // „Horoměřice 16. 12. 2026 – …“, v textu i s čárkou „Horoměřice, 16. 12. 2026 – …“ (16. 12. se kvůli ní zahodilo)
  const head = new RegExp(`${obec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")},?\\s+${d[2]}\\.\\s*${d[3]}\\.\\s*${d[4]}\\s*[–-]\\s*`).exec(t);
  const text = (head ? t.slice(head.index + head[0].length) : "").replace(/\s*(?:Děkujeme|Aktuality a novinky)[\s\S]*$/, "").trim();
  if (!/přeruš|omez|odstáv/i.test(text)) return null;
  const from = /od\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:hod|h\b)/i.exec(text);
  const to = /do\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:hod|h\b)/i.exec(text);
  const start = `${day}T${from ? `${pad2(from[1])}:${from[2] || "00"}` : "00:00"}`;
  const endEst = `${day}T${to ? `${pad2(to[1])}:${to[2] || "00"}` : "23:59"}`;
  if (endEst <= nowLocal) return null;
  // „v ulici Jaromírovy sady a ul. Sadová.“ – tečka za „ul“ větu nekončí
  const ul = /\bv\s+ul(?:ici|icích)?\s+(.+?)(?:\.\s|\.$|$)/i.exec(text.replace(/\bul\.\s*/g, "ul "));
  const streets = ul ? ul[1].split(/\s*,\s*|\s+a\s+(?:ul\s+)?/).map((x) => x.replace(/^ul\s+/, "").trim()).filter((x) => /^\p{Lu}/u.test(x) && x.length < 40) : [];
  return smallWater({
    uid: `scvoda:${hashKey(url)}`,
    provider: "scvoda",
    src: "scvoda",
    kind: /havári|poruch/i.test(text) ? "porucha" : "planovana",
    place: [streets.join(", "), obec].filter(Boolean).join(" · "),
    obec,
    streets,
    start,
    endEst,
    relief: /cistern/i.test(text) ? { nahradniZasobovani: true } : null,
    description: cutText(text, 400),
    company: "Středočeská voda",
    sourceUrl: url,
    geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
    geoNear: [50.19, 14.66],
  });
}
export async function loadScvoda(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const prev = new Map((ctx.prev?.scvoda || []).map((o) => [o.sourceUrl, o]));
  const out = [];
  let fetched = 0;
  for (const url of scvodaSitemap(await fetchText(SCVODA_SITEMAP, { timeoutMs: 15000 }), nowLocal)) {
    const known = prev.get(url);
    if (known) {
      if ((known.endEst || "") > nowLocal) out.push(known);
      continue;
    }
    if (fetched >= 2) continue; // detail nejvýš 2 za běh (limit 50 požadavků)
    fetched++;
    const o = parseScvodaDetail(await fetchText(url, { timeoutMs: 15000 }), url, nowLocal);
    if (o) out.push(o);
  }
  return locateByQuery(out, ctx.prev?.scvoda, 3, ctx.geo);
}

// ---------- voda: Městské vodovody a kanalizace Dvůr Králové n. L. (průzkum 8. 12.) ----------
// Systém eBRÁNA: seznamy „Hlášené poruchy“ a „Aktuální informace“ (odkazy /hlasene-poruchy/<slug>, /aktualni-informace/<slug>),
// detail „Havárie vodovodního řadu Žireč – dnes dne 23.11.2026 došlo k havárii … Odstávka … od 10:30 do cca 12:30 hodin“.
export const MEVAKDK_BASE = "https://mevakdknl.cz";
export const MEVAKDK_LISTS = ["/hlasene-poruchy", "/aktualni-informace"];
export function mevakdkLinks(html, list) {
  return [...new Set([...String(html || "").matchAll(new RegExp(`<a\\s+href="(${list}/[a-z0-9-]+)"\\s+title="([^"]+)"`, "g"))].filter((m) => /havári|odstávk|přeruš|porucha/i.test(decode(m[2]))).map((m) => m[1]))].slice(0, 6);
}
export function parseMevakdk(html, path, nowLocal) {
  const h = String(html || "");
  const title = cellText((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h) || [])[1] || "").trim();
  const t = cellText(h.replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/g, " ")).replace(/\s+/g, " ");
  const i = t.indexOf("Vážení");
  const text = (i >= 0 ? t.slice(i) : "").replace(/\s*(?:Děkujeme|Tweet)[\s\S]*$/, "").trim();
  const tm = timesFromText(text.replace(/cca\s+/g, ""));
  if (!title || !tm || tm.end <= nowLocal) return null;
  // „… řadu ul. Rokycanova, Poděbradova“ = ulice; „… řadu Žireč“ / „Verdek - …“ = místní část
  // 29. 12.: „ul. Sadová, část R. A. Dvorského, Přímá - odstávka pitné vody“ -> bez „- odstávka …“ a bez předpony „část“
  const ul = /\bul\.\s*(.+)$/i.exec(title.replace(/\s+[-–]\s+(?:odstávka|přerušení|havárie|porucha)\b.*$/i, "")) || /\bv\s+ulic(?:i|ích)\s+(.+?)(?:\.(?=\s|$)|$)/i.exec(text);
  const streets = ul ? ul[1].split(/\s*,\s*|\s+a\s+/).map((x) => x.replace(/^(?:části\s+|část\s+)/i, "").trim()).filter((x) => /^\p{Lu}/u.test(x) && x.length < 40) : [];
  const part = !ul ? ((/řadu\s+(\p{Lu}[\p{L}]+)/u.exec(title) || /^(\p{Lu}[\p{L}]+)\s+-\s+/u.exec(title) || [])[1] || null) : null;
  const obec = "Dvůr Králové nad Labem";
  return smallWater({
    uid: `mevakdk:${path.split("/").pop()}`,
    provider: "mevakdk",
    src: "mevakdk",
    kind: /havári|poruch/i.test(title) ? "porucha" : "planovana",
    place: [streets.join(", "), [obec, part].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
    obec,
    castObce: part,
    streets,
    start: tm.start,
    endEst: tm.end,
    relief: /cistern/i.test(text) ? { nahradniZasobovani: true } : null,
    description: cutText(text, 400),
    company: "Městské vodovody a kanalizace Dvůr Králové nad Labem",
    sourceUrl: MEVAKDK_BASE + path,
    geoQuery: streets[0] ? `${streets[0]}, ${obec}` : part ? `${part}, ${obec}` : obec,
    geoNear: [50.43, 15.81],
  });
}
export async function loadMevakdk(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const prev = new Map((ctx.prev?.mevakdk || []).map((o) => [o.sourceUrl, o]));
  const out = [];
  let fetched = 0;
  for (const list of MEVAKDK_LISTS) {
    for (const path of mevakdkLinks(await fetchText(MEVAKDK_BASE + list, { timeoutMs: 15000 }), list)) {
      const known = prev.get(MEVAKDK_BASE + path);
      if (known) {
        if ((known.endEst || "") > nowLocal) out.push(known);
        continue;
      }
      if (fetched >= 2) continue; // detail nejvýš 2 za běh (limit 50 požadavků)
      fetched++;
      const o = parseMevakdk(await fetchText(MEVAKDK_BASE + path, { timeoutMs: 15000 }), path, nowLocal);
      if (o) out.push(o);
    }
  }
  return locateByQuery(out, ctx.prev?.mevakdk, 3, ctx.geo);
}

// ---------- voda: Pelhřimovská vodárenská (průzkum 8. 12.) ----------
// Úvodní stránka má karty <li><h3>titulek</h3><p>datum / podtitulek</p><a href="/slug/">; „Aktuality a havárie“ se načítá
// skriptem. Detail: „Havárie vodovodu- Ostrovec 10.11.2026 … v místní části Ostrovec bude přerušena dodávka pitné vody cca od
// 9:00 do 11:00 hodin“ (rozsah jen v plánku).
export const PELHR_BASE = "https://www.pelhrimovska.cz";
/** Odkazy z karet: úvodní stránka (`<h3>titulek</h3><p>datum</p><a href>`) i seznam /havarie/ (`<h2><span>titulek</span></h2><p>datum</p><a class="biglink">`). */
export function pelhrList(html) {
  return [...String(html || "").matchAll(/<h[23][^>]*>(?:<span[^>]*>)?([^<]*)(?:<\/span>)?<\/h[23]>\s*(?:<p[^>]*>([^<]*)<\/p>\s*)?<a href="(\/[a-z0-9-]+\/)"/g)]
    .filter((m) => /havári|přeruš|odstáv/i.test(cellText(m[1])))
    .map((m) => {
      const d = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(m[2] || "");
      return { path: m[3], title: cellText(m[1]).trim(), date: d ? `${d[3]}-${pad2(d[2])}-${pad2(d[1])}` : null };
    });
}
export const pelhrLinks = (html) => pelhrList(html).map((x) => x.path);
export function parsePelhr(html, path, nowLocal) {
  const h = String(html || "");
  const title = cellText((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h) || [])[1] || "").trim();
  const t = cellText(h.replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/g, " ")).replace(/\s+/g, " ");
  const i = t.indexOf("Vážení");
  const head = i >= 0 ? t.slice(Math.max(0, i - 40), i) : "";
  const text = (i >= 0 ? t.slice(i) : "").replace(/\s*(?:Děkujeme|Pelhřimovská vodárenská s\.r\.o\.)[\s\S]*$/, "").trim();
  const d = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(`${head} ${text}`);
  if (!title || !d) return null;
  const day = `${d[3]}-${pad2(d[2])}-${pad2(d[1])}`;
  const tm = /od\s+(\d{1,2})[:.](\d{2})\s+do\s+(?:cca\.?\s+)?(\d{1,2})[:.](\d{2})/.exec(text); // „od 13:15 do cca 16:00 hodin“ (16. 12.)
  const start = `${day}T${tm ? `${pad2(tm[1])}:${tm[2]}` : "00:00"}`;
  let endEst = `${day}T${tm ? `${pad2(tm[3])}:${tm[4]}` : "23:59"}`;
  // noční hledání úniku „od 21:00 do 6:45“ – konec až druhý den
  if (endEst <= start) endEst = `${new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10)}${endEst.slice(10)}`;
  if (endEst <= nowLocal || !/přeruš|odstáv|omez/i.test(text)) return null;
  // „Havárie vodovodu- Ostrovec“ / „v místní části Ostrovec“ -> místní část Pelhřimova; „v ulici X“ -> ulice
  const part = (/místní\s+části?\s+(\p{Lu}[\p{L}]+(?:\s+\p{Lu}[\p{L}]+)?)/u.exec(text) || /[-–]\s*(\p{Lu}[\p{L}]+(?:\s+\p{Lu}[\p{L}]+)?)\s*$/u.exec(title) || [])[1] || null;
  // tečka ukončuje větu jen před mezerou/koncem: „v ulici F.B.Vaňka bude“ (dřív „F“) -> „F. B. Vaňka“
  const ul = /\bv\s+ulic(?:i|ích)\s+(.+?)(?:\s+bude|\.(?=\s|$)|,\s+(?:bude|dojde)|$)/i.exec(text);
  const streets = ul ? ul[1].split(/\s*,\s*|\s+a\s+/).map((x) => x.replace(/(\p{Lu}\.)(?=\p{L})/gu, "$1 ").trim()).filter((x) => /^\p{Lu}/u.test(x)) : [];
  const obec = "Pelhřimov";
  return smallWater({
    uid: `pelhr:${path.replace(/\//g, "")}`,
    provider: "pelhr",
    src: "pelhr",
    kind: /havári|poruch/i.test(title + text) ? "porucha" : "planovana",
    place: [streets.join(", "), [obec, part].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
    obec,
    castObce: part,
    streets,
    start,
    endEst,
    description: cutText(text, 400),
    company: "Pelhřimovská vodárenská",
    sourceUrl: PELHR_BASE + path,
    geoQuery: streets[0] ? `${streets[0]}, ${obec}` : part ? `${part}, ${obec}` : obec,
    geoNear: [49.43, 15.22],
  });
}
export async function loadPelhr(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const prev = new Map((ctx.prev?.pelhr || []).map((o) => [o.sourceUrl, o]));
  const out = [];
  let fetched = 0;
  // úvodní stránka nese jen poslední příspěvky; úplný seznam havárií je /havarie/ (29. 12.) – z něj jen čerstvé (≤ 7 dní),
  // ať staré příspěvky nevyčerpají limit detailů
  const links = new Map();
  for (const x of pelhrList(await fetchText(`${PELHR_BASE}/`, { timeoutMs: 15000 }))) links.set(x.path, x);
  try {
    const week = new Date(Date.parse(`${nowLocal.slice(0, 10)}T00:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10);
    for (const x of pelhrList(await fetchText(`${PELHR_BASE}/havarie/`, { timeoutMs: 15000 }))) if (!links.has(x.path) && (!x.date || x.date >= week)) links.set(x.path, x);
  } catch {
    // seznam /havarie/ je doplněk – bez něj zůstává úvodní stránka
  }
  for (const path of links.keys()) {
    const known = prev.get(PELHR_BASE + path);
    if (known) {
      if ((known.endEst || "") > nowLocal) out.push(known);
      continue;
    }
    if (fetched >= 3) continue; // detail nejvýš 3 za běh (limit 50 požadavků)
    fetched++;
    const o = parsePelhr(await fetchText(PELHR_BASE + path, { timeoutMs: 15000 }), path, nowLocal);
    if (o) out.push(o);
  }
  return locateByQuery(out, ctx.prev?.pelhr, 3, ctx.geo);
}

// ---------- voda: VaK Trutnov (průzkum 8. 12.) ----------
// Stránka „Hlášené poruchy“ – karty příspěvků (Avada, REST je nevystavuje) s datem a textem podle šablony:
// „z důvodu havárie vodovodního řadu v ul. Kubelíkova, obec Trutnov, dojde v pátek 4.12.2026 od 7:30 do cca 12:00 hodin…“,
// „… v lokalitě pod hřbitovem, obec Mladé Buky … Předpokládané ukončení prací je 15. hod.“ Telefon na konci je linka firmy.
export const VAKTU_URL = "https://vaktu.cz/hlasene-poruchy/";
export function parseVaktu(html, nowLocal) {
  const out = [];
  for (const card of String(html || "").split(/<li class="[^"]*post-card/).slice(1)) {
    const date = cellText((/fusion-tb-published-date">([^<]+)</.exec(card) || [])[1] || "");
    const d = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(date);
    const body = (/fusion-content-tb[^>]*>([\s\S]*?)<\/div>/.exec(card) || [])[1] || "";
    const text = cellText(body).replace(/\s+/g, " ").replace(/\s*Omlouváme se[\s\S]*$/, "").trim();
    if (!d || !/přeruš|omez|odstáv|havári/i.test(text)) continue;
    const day = `${d[3]}-${pad2(d[2])}-${pad2(d[1])}`;
    const tm = timesFromText(text.replace(/cca\s+/g, ""));
    const endH = /ukončení prací je\s+(\d{1,2})(?:[:.](\d{2}))?\.?\s*hod/i.exec(text);
    // oznámení vydané předem („dojde ve středu 16.12.2026 od 7:00“, příspěvek z 15. 12.) – platí den z textu, nejvýš týden dopředu
    const known = tm && tm.day >= day && Date.parse(tm.day) - Date.parse(day) <= 7 * 864e5;
    const on = known ? tm.day : day;
    const start = known ? tm.start : `${day}T00:00`;
    const endEst = known && !tm.end.endsWith("T23:59") ? tm.end : endH ? `${on}T${pad2(endH[1])}:${endH[2] || "00"}` : `${on}T23:59`;
    if (endEst <= nowLocal) continue;
    const obec = (/\bobec\s+(\p{Lu}[\p{L}]+(?:\s+(?:nad|pod|u)\s+\p{Lu}[\p{L}]+|\s+\p{Lu}[\p{L}]+)?)/u.exec(text) || [, "Trutnov"])[1];
    const ul = /\bul\.\s*((?:\p{L}\.\s*)*[^,.]+?)(?:,|\s+obec|\.)/iu.exec(text); // i iniciály „ul. R. A. Dvorského“
    // „ul. Horské (pěší zóna) v Trutnově“ – bez poznámky v závorce a bez „v <obci>“; tvar v 1. pádě doplní AI (ai-extract)
    let streets = ul ? ul[1].replace(/\s*\([^)]*\)/g, "").replace(/\s+v\s+\p{Lu}[\p{L}]*\s*$/u, "").split(/\s+a\s+/).map((x) => x.trim()).filter((x) => /^\p{Lu}/u.test(x)) : [];
    // 29. 12.: „v lokalitě Pietteho náměstí, obec Svoboda nad Úpou“ – bez „ul.“, ale náměstí/třída je místo v obci
    if (!streets.length) {
      const lok = /\bv\s+lokalitě\s+(\p{Lu}[^,.]*?(?:náměstí|nám\.|třída|promenáda))(?=\s*(?:,|\.|\s+obec\b|$))/u.exec(text);
      if (lok) streets = [lok[1].trim()];
    }
    out.push(
      smallWater({
        uid: `vaktu:${hashKey(`${day}|${text.slice(0, 120)}`)}`,
        provider: "vaktu",
        src: "vaktu",
        kind: /havári|poruch/i.test(text) ? "porucha" : "planovana",
        place: [streets.join(", "), obec].filter(Boolean).join(" · "),
        obec,
        streets,
        start,
        endEst,
        description: cutText(text, 400),
        company: "Vodovody a kanalizace Trutnov",
        sourceUrl: VAKTU_URL,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: [50.56, 15.91],
      }),
    );
  }
  return out;
}
export async function loadVaktu(ctx = {}) {
  return locateByQuery(parseVaktu(await fetchText(VAKTU_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.vaktu, 3, ctx.geo);
}

// ---------- voda: VaK Jesenicka (průzkum 8. 12.) ----------
// Novinky s titulkem „OZNÁMENÍ O PŘERUŠENÍ DODÁVKY PITNÉ VODY 7. 12. 2026 JESENÍK LÁZNĚ“ (datum a místo i v adrese),
// detail „… bude 7.12. 2026 od 13 do 18 hodin … přerušena dodávka pitné vody. Jedná se o část ulice Kalvodova, V Aleji a Priessnitzova.“
export const VAKJES_URL = "https://vakjes.cz/novinky/";
export function vakjesLinks(html, nowLocal) {
  const today = nowLocal.slice(0, 10);
  return [...new Set([...String(html || "").matchAll(/href="(https:\/\/vakjes\.cz\/novinky\/\d+-[a-z0-9-]*(?:preruseni|odstavk|havari)[a-z0-9-]*-(\d{1,2})-(\d{1,2})-(\d{4})[a-z0-9-]*\.html)"/g)]
    .filter((m) => `${m[4]}-${pad2(m[3])}-${pad2(m[2])}` >= today)
    .map((m) => m[1]))];
}
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
export function parseVakjes(html, url, nowLocal) {
  const h = String(html || "");
  const title = cellText((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h) || [])[1] || "").trim();
  const d = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(.+)$/.exec(title);
  if (!d) return null;
  const day = `${d[3]}-${pad2(d[2])}-${pad2(d[1])}`;
  const [obec, ...part] = titleCase(d[4].trim()).split(/\s+[-–]\s+|\s+/);
  const t = cellText(h.replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/g, " ")).replace(/\s+/g, " ");
  const i = t.indexOf("Vážení odběratelé");
  const text = (i >= 0 ? t.slice(i) : "").replace(/\s*Omlouváme se[\s\S]*$/, "").trim();
  const tm = timesFromText(text);
  const start = tm && tm.day === day ? tm.start : `${day}T00:00`;
  const endEst = tm && tm.day === day ? tm.end : `${day}T23:59`;
  if (endEst <= nowLocal) return null;
  const ul = /\bulic(?:e|i|ích)\s+(.+?)\./i.exec(text);
  const streets = ul ? ul[1].split(/\s*,\s*|\s+a\s+/).map((x) => x.trim()).filter((x) => /^\p{Lu}/u.test(x) && x.length < 40) : [];
  const cast = part.join(" ") || null;
  return smallWater({
    uid: `vakjes:${hashKey(url)}`,
    provider: "vakjes",
    src: "vakjes",
    kind: /havári|poruch|opravou/i.test(text) ? "porucha" : "planovana",
    place: [streets.join(", "), [obec, cast].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
    obec,
    castObce: cast,
    streets,
    start,
    endEst,
    description: cutText(text, 400),
    company: "Vodovody a kanalizace Jesenicka",
    sourceUrl: url,
    geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
    geoNear: [50.23, 17.2],
  });
}
export async function loadVakjes(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const prev = new Map((ctx.prev?.vakjes || []).map((o) => [o.sourceUrl, o]));
  const out = [];
  let fetched = 0;
  for (const url of vakjesLinks(await fetchText(VAKJES_URL, { timeoutMs: 15000 }), nowLocal)) {
    const known = prev.get(url);
    if (known) {
      if ((known.endEst || "") > nowLocal) out.push(known);
      continue;
    }
    if (fetched >= 2) continue; // detail nejvýš 2 za běh (limit 50 požadavků)
    fetched++;
    const o = parseVakjes(await fetchText(url, { timeoutMs: 15000 }), url, nowLocal);
    if (o) out.push(o);
  }
  return locateByQuery(out, ctx.prev?.vakjes, 3, ctx.geo);
}

// ---------- voda: Aquaconsult (obce u Prahy: Dobřichovice, Černošice, Líšnice, Mořina…; průzkum 8. 12.) ----------
// WordPress REST; příspěvky „Oznámení o přerušení dodávky pitné vody v Líšnici 16.11. 2026“ (obce v 6. pádě – proto seznam
// obcí, které firma provozuje), text „… dne 16.11.2026 od 9:00 do 14:00 hodin … ul. Pod Nádražím ul. Všenorská …“.
export const AQUA_URL = "https://aquaconsult.cz/wp-json/wp/v2/posts?per_page=10&_fields=id,date,link,title,content";
const AQUA_TOWNS = [["Dobřichovic", "Dobřichovice"], ["Černošic", "Černošice"], ["Líšnic", "Líšnice"], ["Mořin", "Mořina"], ["Trněný Újezd", "Trněný Újezd"], ["Roblín", "Roblín"], ["Kuchařík", "Kuchařík"], ["Kuchař,", "Kuchař"], ["Kostomlat", "Kostomlaty nad Labem"], ["Hronětic", "Hronětice"], ["Lány", "Lány"], ["Rozkoš", "Rozkoš"], ["Vápensk", "Vápensko"], ["Všenory", "Všenory"], ["Všenorech", "Všenory"], ["Praha", "Praha"], ["Zličín", "Praha"]];
export function parseAquaconsult(posts, nowLocal) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "").trim();
    const text = cellText(p.content?.rendered || "").replace(/\s+/g, " ").replace(/\s*(?:Děkujeme|V případě dotazů)[\s\S]*$/, "").trim();
    // 29. 12.: „Oznámení o opravě poruchy na vodovodním řadu Karla Majera, Všenory“ („bude omezena dodávka pitné vody“)
    if (!/(?:přerušení|omezení) dodávky|oprav[aě] poruchy|havári|(?:přerušena|omezena) dodávka/i.test(`${title} ${text}`)) continue;
    // „vlivem poruchy je přerušena dodávka …“ bez data -> den zveřejnění
    const tm = timesFromText(text) || timesFromText(title) || (p.date ? { day: p.date.slice(0, 10), start: p.date.slice(0, 16), end: `${p.date.slice(0, 10)}T23:59` } : null);
    if (!tm) continue;
    const end = /do odstranění/i.test(text) ? `${tm.day}T23:59` : tm.end;
    if (end <= nowLocal) continue;
    const towns = [...new Set(AQUA_TOWNS.filter(([stem]) => `${title} ${text}`.includes(stem)).map(([, t]) => t))];
    // ulice jen z věty před „Mapový podklad … / Příloha …“ (jinak „Špačkova Mapový“); výčet „v ulici V Habřinách, Habrová a Nad Řekou v Černošicích.“
    const sText = text.replace(/\s*(?:Mapový podklad|Příloha)[\s\S]*$/, "");
    const list = [...sText.matchAll(/\bulic(?:i|ích)\s+(.+?)(?=\.(?:\s|$)|\s+v\s+\p{Lu}|$)/gu)].flatMap((m) => m[1].split(/\s*,\s*|\s+a\s+/)).map((x) => x.replace(/\s*\(.*$/, "").trim()).filter((x) => /^\p{Lu}/u.test(x) && x.length < 30);
    const streets = [...new Set([...[...sText.matchAll(/\bul(?:\.|ici|icích)\s+(\p{Lu}[\p{L}]*(?:\s+\p{Lu}[\p{L}]+)?)/gu)].map((m) => m[1].trim()), ...list])].filter((x) => !AQUA_TOWNS.some(([, t]) => t === x));
    for (const obec of towns.length ? towns : []) {
      const own = towns.length === 1 ? streets : [];
      out.push(
        smallWater({
          uid: `aqua:${p.id}:${hashKey(obec)}`,
          provider: "aquaconsult",
          src: "aqua",
          kind: /havári|poruch/i.test(title + text) ? "porucha" : "planovana",
          place: [own.slice(0, 3).join(", ") + (own.length > 3 ? " a další" : ""), obec].filter(Boolean).join(" · "),
          obec,
          streets: own,
          start: tm.start,
          endEst: end,
          relief: /náhradní zásobování (?:bude|je) zajištěno/i.test(text) && !/nebude zajištěno/i.test(text) ? { nahradniZasobovani: true } : null,
          description: cutText(text, 400),
          company: "Aquaconsult",
          sourceUrl: p.link || "https://aquaconsult.cz/aktuality/",
          geoQuery: own[0] ? `${own[0]}, ${obec}` : obec,
          // Kostomlaty n. L. a okolí jsou u Nymburka (Lány tam ≠ Lány u Kladna); ostatní obce západně od Prahy
          geoNear: /Kostomlaty|Hronětice|Lány|Rozkoš|Vápensko/.test(obec) ? [50.18, 14.96] : [49.93, 14.27],
        }),
      );
    }
  }
  return out;
}
export async function loadAquaconsult(ctx = {}) {
  return locateByQuery(parseAquaconsult(await fetchJson(AQUA_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.aqua, 3, ctx.geo);
}

// ---------- elektřina: ČEZ ESCO – odstávky lokálních distribučních soustav (průzkum 8. 12.) ----------
// Řádky „LDS_087 RP Kozomín - 03.09.2026 od 07:30 do 18:30“ (+ „ - Zrušeno“). Areály obchodní a průmyslové, ale i rezidence
// a rodinné domy; obec = konec názvu areálu podle seznamu obcí (jinak se místo hledá podle názvu areálu).
export const CEZLDS_URL = "https://www.cez.cz/cezes/cs/nase-sluzby/lokalni-distribucni-soustavy/odstavky-lds";
let ldsTowns = null;
const ldsTown = (name) => {
  if (!ldsTowns) ldsTowns = new Set([...[...CEZ_TOWNS, ...CEZ_TOWNS_ALL].map(([, n]) => n), ...ORP_NAMES]); // areály i mimo území ČEZ (Žďár nad Sázavou, 24. 12.)
  const w = name.replace(/Frýdek Místek/i, "Frýdek-Místek").replace(/Havlíčkův brod/i, "Havlíčkův Brod").split(/\s+/);
  for (let k = Math.min(3, w.length); k >= 1; k--) {
    const t = w.slice(-k).join(" ");
    if (ldsTowns.has(t)) return t;
  }
  return null;
};
export function parseCezLds(html, nowLocal) {
  const out = [];
  const seen = new Set();
  for (const m of String(html || "").replace(/<[^>]+>/g, "\n").matchAll(/LDS_(\d+)\s+(.+?)\s+-\s+(\d{2})\.(\d{2})\.(\d{4})\s+od\s+(\d{1,2}):(\d{2})\s+do\s+(\d{1,2}):(\d{2})([^\n]*)/g)) {
    const [, no, rawName, d, mo, y, h1, m1, h2, m2, rest] = m;
    const name = decode(rawName).trim();
    let day = `${y}-${mo}-${d}`;
    let start = `${day}T${pad2(h1)}:${m1}`;
    let endEst = `${day}T${pad2(h2)}:${m2}`;
    // překlep roku (29. 12.: „LDS_024 Velké Přítočno - 19.01.2026“ zveřejněno v prosinci 2026, PDF „…_2027_…“): termín v minulosti
    // v lednu/únoru aktuálního roku, který je s rokem +1 budoucí a do 3 měsíců = pravděpodobně příští rok (maybe)
    let maybe = false;
    if (endEst <= nowLocal && Number(mo) <= 2 && y === nowLocal.slice(0, 4)) {
      const nd = `${Number(y) + 1}-${mo}-${d}`;
      const horizon = new Date(`${nowLocal.slice(0, 10)}T00:00:00Z`);
      horizon.setUTCMonth(horizon.getUTCMonth() + 3);
      if (`${nd}T${pad2(h2)}:${m2}` > nowLocal && nd <= horizon.toISOString().slice(0, 10)) {
        day = nd;
        start = `${day}T${pad2(h1)}:${m1}`;
        endEst = `${day}T${pad2(h2)}:${m2}`;
        maybe = true;
      }
    }
    const uid = `cezlds:${no}:${day}`;
    if (endEst <= nowLocal || seen.has(uid)) continue;
    seen.add(uid);
    const obec = ldsTown(name);
    out.push({
      uid,
      provider: "cezlds",
      src: "cezlds",
      utility: "elektrina",
      kind: "planovana",
      status: /zrušen/i.test(rest) ? "zrusena" : start <= nowLocal ? "probiha" : "planovana",
      place: !obec || name.includes(obec) ? name : `${name} · ${obec}`,
      obec: obec || null,
      castObce: null,
      mestskaCast: null,
      streets: [],
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start,
      endEst,
      relief: null,
      ...(maybe ? { maybe: true } : {}),
      description: `Odstávka lokální distribuční soustavy ${name} (areál napájený přes ČEZ ESCO)${maybe ? " – na webu uveden rok " + y + ", zřejmě překlep" : ""}`,
      company: "ČEZ ESCO",
      sourceUrl: CEZLDS_URL,
      geoQuery: obec ? (name === obec ? obec : `${name.replace(/^(RP|OC|CTP|PZ|BD\+OC|RD|LDS|Rezidence)\s+/i, "")}`) : name.replace(/^(RP|OC|CTP|PZ|BD\+OC|RD|LDS|Rezidence)\s+/i, ""),
    });
  }
  return out;
}
export async function loadCezLds(ctx = {}) {
  return locateByQuery(parseCezLds(await fetchText(CEZLDS_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.cezlds, 3, ctx.geo);
}

// ---------- teplo: SATEZA (Šumperk, Jeseník; průzkum 8. 12.) ----------
// WP REST; „Oznámení o přerušení dodávky tepelné energie – K12 ČSA ve dne 10.11.2026!“, text „… tepelného zdroje K12 ČSA,
// Šumperk dojde dne 10.11.2026 v době od 07:00 do 13:00 hod. k přerušení dodávky TV a ÚT“. Týká se domů na okruhu kotelny
// (adresy nejsou) – místo = ulice kotelny. „Odvzdušnění topného systému“ není výpadek.
export const SATEZA_URL = "https://www.sateza.cz/wp-json/wp/v2/posts?per_page=10&_fields=id,date,link,title,content";
const SATEZA_STREETS = { ČSA: "Československé armády" };
export function parseSateza(posts, nowLocal) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "").trim();
    if (!/přerušení dodávky|odstávk/i.test(title)) continue;
    const text = cellText(p.content?.rendered || "").replace(/\s+/g, " ").replace(/\s*Za vzniklou[\s\S]*$/, "").trim();
    const tm = timesFromText(text.replace(/v době\s+/g, ""));
    if (!tm || tm.end <= nowLocal) continue;
    const src = /(?:zdroj\S*|kotelny?)\s+(K\d+)\s+([^,]+?),\s*(\p{Lu}[\p{L}]+)/u.exec(text) || /\b(K\d+)\s+(\p{Lu}[\p{L}]*(?:\s+\p{Lu}[\p{L}]+)?)/u.exec(title);
    const street = src ? SATEZA_STREETS[src[2].trim()] || src[2].trim() : null;
    const obec = (src && src[3]) || (/Jeseník/.test(text) ? "Jeseník" : "Šumperk");
    // „Jedná se o objekty na ulicích: 8. května, Jesenická“ (27. 12.) – dotčené ulice; kotelna je jen zdroj
    const listM = /objekty\s+na\s+ulic(?:ích|i)\s*:?\s*([\s\S]*?)(?:<\/p>|$)/i.exec(p.content?.rendered || "");
    const listed = listM ? listM[1].split(/<br\s*\/?>|,/i).map((x) => cellText(x).replace(/\s+/g, " ").trim()).filter((x) => x && x.length < 40) : [];
    const streets = listed.length ? listed : street ? [street] : [];
    const tv = /\bTV\b|teplé vody/.test(text);
    const ut = /\bÚT\b|vytápění/.test(text);
    out.push({
      uid: `sateza:${p.id}`,
      provider: "sateza",
      src: "sateza",
      utility: "teplo",
      subUtility: ut ? "teplo" : tv ? "tepla-voda" : "teplo",
      kind: /havári|poruch/i.test(text) ? "porucha" : "planovana",
      status: tm.start <= nowLocal ? "probiha" : "planovana",
      place: [listed.length ? listed.slice(0, 3).join(", ") + (listed.length > 3 ? " a další" : "") : street ? `okruh kotelny ${src[1]} (${street})` : null, obec].filter(Boolean).join(" · "),
      obec,
      castObce: null,
      mestskaCast: null,
      streets,
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start: tm.start,
      endEst: tm.end,
      relief: null,
      description: cutText(text, 400),
      company: "SATEZA",
      sourceUrl: p.link || "https://www.sateza.cz/aktuality/",
      geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
    });
  }
  return out;
}
export async function loadSateza(ctx = {}) {
  return locateByQuery(parseSateza(await fetchJson(SATEZA_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.sateza, 3, ctx.geo);
}

// ---------- teplo: TTS energo Třebíč (průzkum 8. 12.) ----------
// WP REST; „Oznámení o přerušení dodávky tepelné energie (teplé vody)“: „Od 15.10.2026 08:00 hodin do ukončení prací maximálně
// do 15.10.2026 18:00 hodin bude přerušena dodávka tepelné energie v ulici Plk. Bartejse Třebíč“ / „v ulicích Myslbekova, …“.
export const TTS_URL = "https://www.ttsenergo.cz/wp-json/wp/v2/posts?per_page=10&_fields=id,date,link,title,content";
export function parseTts(posts, nowLocal) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "").trim();
    if (!/přerušení dodávky|odstávk/i.test(title)) continue;
    const text = cellText(p.content?.rendered || "").replace(/\s+/g, " ").trim();
    const a = /[Oo]d\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(text);
    const b = /do\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(text);
    if (!a) continue;
    const start = `${a[3]}-${pad2(a[2])}-${pad2(a[1])}T${pad2(a[4])}:${a[5]}`;
    const endEst = b ? `${b[3]}-${pad2(b[2])}-${pad2(b[1])}T${pad2(b[4])}:${b[5]}` : `${start.slice(0, 10)}T23:59`;
    if (endEst <= nowLocal) continue;
    // „v ulici Plk. Bartejse Třebíč.“ – tečka za zkratkou („Plk.“) výčet nekončí, proto nejdřív až po „Třebíč“
    const ul = /v\s+ulic(?:i|ích)\s+(.+?)\s+Třebíč\b/.exec(text) || /v\s+ulic(?:i|ích)\s+(.+?)\.\s+(?=Důvod|Předpoklád|Děkujeme)/.exec(text);
    const streets = ul ? ul[1].replace(/\s+Třebíč$/, "").split(/\s*,\s*|\s+a\s+/).map((x) => x.trim()).filter((x) => /^\p{Lu}/u.test(x) && x.length < 40) : [];
    out.push({
      uid: `tts:${p.id}`,
      provider: "tts",
      src: "tts",
      utility: "teplo",
      subUtility: /teplé vody/i.test(title) && !/vytápění/i.test(text) ? "tepla-voda" : "teplo",
      kind: /havári|poruch/i.test(text) ? "porucha" : "planovana",
      status: start <= nowLocal ? "probiha" : "planovana",
      place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), "Třebíč"].filter(Boolean).join(" · "),
      obec: "Třebíč",
      castObce: null,
      mestskaCast: null,
      streets,
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start,
      endEst,
      relief: null,
      description: cutText(text, 400),
      company: "TTS energo",
      sourceUrl: p.link || "https://www.ttsenergo.cz/home/aktuality/",
      geoQuery: streets[0] ? `${streets[0]}, Třebíč` : "Třebíč",
    });
  }
  return out;
}
export async function loadTts(ctx = {}) {
  return locateByQuery(parseTts(await fetchJson(TTS_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.tts, 3, ctx.geo);
}

// ---------- teplo: Energo Příbram (průzkum 8. 12.) ----------
// WP REST, nepravidelné texty: „VS F přerušení dodávky UT+TV 13.4-14.4.2026“ (VS = výměníková stanice, okruh domů),
// „letní odstávka CZT … od 4. 7. 2026 od 0:00 hod. do 12. 7. 2026 do 24:00 hod.“, „Dne 4. 5. 2026 … do 12 hod.“ Adresy chybí –
// místo = okruh VS (nebo celé CZT), poloha jen obec. Zprávy „obnovení / ukončení opravy“ přeskočíme.
export const EPRIBRAM_URL = "https://energopribram.cz/wp-json/wp/v2/posts?per_page=10&_fields=id,date,link,title,content";
export function parseEnergoPribram(posts, nowLocal) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "").replace(/\s+/g, " ").trim();
    if (!/přeruš|odstáv|havári/i.test(title) || /obnoven|ukončení opravy/i.test(title)) continue;
    const text = cellText(p.content?.rendered || "").replace(/\s+/g, " ").replace(/\s*Omlouváme se[\s\S]*$/, "").trim();
    const year = (/(20\d\d)/.exec(`${title} ${text}`) || [])[1];
    const dates = [...`${text} ${title}`.matchAll(/(\d{1,2})\.\s*(\d{1,2})\.(?:\s*(20\d\d))?/g)].map((m) => `${m[3] || year}-${pad2(m[2])}-${pad2(m[1])}`);
    if (!year || !dates.length) continue;
    const from = /\bod\s+(\d{1,2})(?::(\d{2})|\s+(\d{2}))?\s*hod/i.exec(text);
    const to = /\bdo\s+(\d{1,2})(?::(\d{2})|\s+(\d{2}))?\s*hod/i.exec(text);
    const start = `${dates[0]}T${from ? `${pad2(from[1])}:${from[2] || from[3] || "00"}` : "00:00"}`;
    let endEst = `${dates[dates.length > 1 ? 1 : 0]}T${to ? `${pad2(Math.min(23, +to[1]))}:${+to[1] >= 24 ? "59" : to[2] || to[3] || "00"}` : "23:59"}`;
    if (endEst < start) endEst = `${start.slice(0, 10)}T23:59`;
    if (endEst <= nowLocal) continue;
    const vs = (/\b(VS\s+[A-Z0-9+]+(?:\s*,\s*VS\s*\d+)?)/.exec(title) || [])[1];
    const cast = (/Příbram\s+([IVX]+)\b/.exec(`${title} ${text}`) || [])[1];
    const tv = /\bTV\b|teplé vody/i.test(title);
    const ut = /\bUT\b|tepla/i.test(title);
    out.push({
      uid: `epribram:${p.id}`,
      provider: "epribram",
      src: "epribram",
      utility: "teplo",
      subUtility: tv && !ut ? "tepla-voda" : "teplo",
      kind: /havári|poruch/i.test(title + text) ? "porucha" : "planovana",
      status: start <= nowLocal ? "probiha" : "planovana",
      place: [vs ? `okruh ${vs.replace(/\s+/g, " ")}` : /CZT/.test(title) ? "celá soustava CZT" : null, cast ? `Příbram – Příbram ${cast}` : "Příbram"].filter(Boolean).join(" · "),
      obec: "Příbram",
      castObce: cast ? `Příbram ${cast}` : null,
      mestskaCast: null,
      streets: [],
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start,
      endEst,
      relief: null,
      description: cutText(text, 400),
      company: "Energo Příbram",
      sourceUrl: p.link || "https://energopribram.cz/rubrika/aktuality/",
      geoQuery: cast ? `Příbram ${cast}` : "Příbram",
    });
  }
  return out;
}
export async function loadEnergoPribram(ctx = {}) {
  return locateByQuery(parseEnergoPribram(await fetchJson(EPRIBRAM_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.epribram, 2, ctx.geo);
}

export const RAMJET = {
  cevak: { provider: "cevak", company: "ČEVAK", url: "https://www.cevak.cz/qf/cs/ramjet/moje-obec/detail?localPartId=35" },
  vakberoun: { provider: "vakberoun", company: "VAK Beroun", url: "https://www.vakberoun.cz/qf/cs/ramjet/moje-obec/detail?localPartId=401901" },
  energiekolin: { provider: "energiekolin", company: "Energie AG Kolín", url: "https://www.energiekolin.cz/qf/cs/ramjet/moje-obec/detail?localPartId=402095" },
  vschr: { provider: "vschrudim", company: "Vodárenská společnost Chrudim", url: "https://www.vschrudim.cz/qf/cs/ramjet/moje-obec/detail?localPartId=1597" },
  // VHOS (Moravská Třebová, Svitavsko) – průzkum 8. 12.: mapa nese celé území (ČOV i z jiných obcí), uzavírky zatím žádné
  vhos: { provider: "vhos", company: "VHOS", url: "https://www.vhos.cz/qf/cs/ramjet/moje-obec/detail?localPartId=850" },
  // AQUA SERVIS (Rychnov n. Kn., Dobruška, Kostelec n. O.) – 14. 12.: web aquark.cz je ramjet, mapa nese celé území
  aquaservis: { provider: "aquaservis", company: "AQUA SERVIS", url: "https://www.aquark.cz/qf/cs/ramjet/moje-obec/detail?localPartId=410705" },
};
const RAMJET_KIND = { 6: "porucha", 7: "planovana", 8: "planovana" };

export function parseRamjet(html, nowLocal, src) {
  const cfg = RAMJET[src];
  const m = String(html || "").match(/data-fragment="Map\.data">\s*(\{[\s\S]*?\})\s*<\/script>/);
  if (!m) throw new Error(`${src}: nenalezena data mapy`);
  const j = JSON.parse(m[1]);
  // mapa ramjet má vždy pole `data` (i infrastrukturu) – bez něj jde o jinou odpověď, ne „žádné poruchy“ (review 14. 12.)
  if (!Array.isArray(j?.data)) throw new Error(`${src}: data mapy bez pole data`);
  const markers = j.data.filter((x) => RAMJET_KIND[x.type]);
  const d = (dd, mm, yyyy, hh = "00", mi = "00") => `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}T${String(hh).padStart(2, "0")}:${mi}`;
  const out = [];
  const seen = new Set();
  // VAK Beroun píše u části bodů jen ulici („Adresa: ul. Steinerova“, kontrola 4. 12.): obec se vezme
  // z nejbližšího bodu se jménem obce do ~3 km, jinak se bod přeskočí.
  const named = markers
    .map((mk) => [mk, (/Adresa:\s*([^,<]+?)\s*,/.exec(cellText(String(mk.shortDescription || ""))) || [])[1]])
    .filter(([mk, o]) => o && !/^ul\./i.test(o) && typeof mk.lat === "number");
  const nearObec = (mk) => {
    let best = null;
    for (const [n, o] of named) {
      const dist = Math.hypot(n.lat - mk.lat, (n.lng - mk.lng) * 0.64);
      if (dist < 0.027 && (!best || dist < best[0])) best = [dist, o];
    }
    return best && best[1];
  };
  for (const mk of markers) {
    const text = cellText(String(mk.shortDescription || "")).replace(/\s+/g, " ").trim();
    for (const part of text.split(/(?=Adresa:)/).filter((x) => /^Adresa:/.test(x))) {
      const adr = (/^Adresa:\s*(.*?)\s+(?:Od:|Vyřizuje:|Předpokládan)/.exec(part) || [])[1] || "";
      // „od:10.12.2026 08:00 do:…“ i „Od: 14. 12. 2026 10:00 Do: 14. 12. 2026 16:00“ (VAK Beroun)
      const range = /od:\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(\d{1,2}):(\d{2})\s*do:\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(\d{1,2}):(\d{2})/i.exec(part);
      const from = /Od:\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(\d{1,2}):(\d{2})/.exec(part);
      const start = range ? d(range[1], range[2], range[3], range[4], range[5]) : from ? d(from[1], from[2], from[3], from[4], from[5]) : null;
      const end = range ? d(range[6], range[7], range[8], range[9], range[10]) : start ? `${start.slice(0, 10)}T23:59` : null;
      if (!adr || !start || end <= nowLocal) continue;
      // „Kolín, Hlavní U č.p.447“ -> obec Kolín, ulice Hlavní; „Kolín, areál Prameniště …“ -> jen obec
      let [obec, ...rest] = adr.split(/\s*,\s*/);
      if (/^ul\.\s*/i.test(obec) && !rest.length) {
        rest = [obec.replace(/^ul\.\s*/i, "")];
        // bez bodu s obcí poblíž: obec z textu („přerušení dodávky vody v Berouně v ulicích …“, 29. 12. – 3 plánované
        // odstávky se zahazovaly)
        const loc = /\bve?\s+(\p{Lu}\p{L}+)/u.exec(part.replace(/^Adresa:.*?(?=Předpokládan|Náhradní|NZV|Z důvodu|$)/, ""));
        obec = nearObec(mk) || (loc && townFromLocative(loc[1]));
        if (!obec) continue;
      }
      const where = rest.join(", ").replace(/\s+(?:u|U)?\s*č\.\s*p\.?\s*\d+.*$/, "").trim();
      const street = where && !/^(areál|lokalita|oblast|obec|část)\b/i.test(where) ? where : null;
      const key = hashKey(`${src}|${adr}|${start}`);
      if (seen.has(key)) continue;
      seen.add(key);
      const note = part.replace(/^Adresa:.*?(?=Předpokládan|Náhradní|NZV|$)/, "").replace(/Vyřizuje:.*?(?=Předpokládan|Náhradní|NZV|$)/, "");
      out.push(
        smallWater({
          uid: `${src}:${key}`,
          provider: cfg.provider,
          src,
          kind: RAMJET_KIND[mk.type],
          place: [street, obec].filter(Boolean).join(" · "),
          obec: obec.trim(),
          streets: street ? [street] : [],
          start,
          endEst: end,
          lat: typeof mk.lat === "number" ? mk.lat : null,
          lon: typeof mk.lng === "number" ? mk.lng : null,
          relief: /náhradní zásobování/i.test(part) && !/náhradní zásobování (?:nebude|není)/i.test(part) ? { nahradniZasobovani: true } : null,
          description: cutText(noContacts(note), 400) || null,
          company: cfg.company,
          sourceUrl: cfg.url,
        }),
      );
    }
  }
  return out;
}
const ramjetLoader = (src) => async () => parseRamjet(await fetchText(RAMJET[src].url, { timeoutMs: 20000, accept: "text/html" }), pragueLocalNow(), src);

// ---------- průzkum 7. 12.: CHEVAK, VaK Nymburk, Jihlavské kotelny, Pražská plynárenská Distribuce ----------

/** „7.12.2026 1:30:00“ / „5. 12. 2026“ -> „2026-12-07T01:30“ (bez času 00:00). */
const czDayTime = (s) => {
  const m = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(s || ""));
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${(m[4] || "0").padStart(2, "0")}:${m[5] || "00"}` : null;
};

// CHEVAK Cheb: tabulka <table class="aktualni-poruchy"> „Datum hlášení | Datum opravy do | Obec | Ulice | Druh hlášení“
// (7. 12.: „7.12.2026 1:30:00 | 7.12.2026 14:00:00 | Cheb | U Stadionu | havárie“). Plánované opravy jsou příspěvky
// v kódu stránkového editoru (Divi) – zatím ne.
export const CHEVAK_URL = "https://www.chevak.cz/zakaznik/havarie-a-odstavky/";
export function parseChevak(html, nowLocal) {
  const table = (/<table class="aktualni-poruchy[^"]*">([\s\S]*?)<\/table>/.exec(String(html || "")) || [])[1];
  // prázdný stav (16. 12.): bez tabulky, jen „Aktuálně nejsou žádné poruchy ani plánované odstávky.“
  if (table == null && /nejsou\s+žádné\s+poruchy/i.test(cellText(String(html || "")))) return [];
  if (table == null) throw new Error("chevak: nenalezena tabulka aktualni-poruchy");
  const out = [];
  for (const r of table.replace(/<thead>[\s\S]*?<\/thead>/, "").matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const [from, to, obec, ulice, druh = ""] = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => cellText(x[1]).replace(/\s+/g, " ").trim());
    const start = czDayTime(from);
    const end = czDayTime(to);
    if (!start || !obec || (end && end <= nowLocal)) continue;
    // čísla domů pryč dřív než dělení: „Husova 12 a 14“ (dřív „Husova 12“ + „14“), „17. listopadu 12 a 14“ (29. 12.)
    const streets = String(ulice || "")
      .replace(/\s+(?:č\.\s*p\.\s*|čp\.\s*)?\d+[\p{L}\d/]*(?:\s*(?:,|a|-|–)\s*\d+[\p{L}\d/]*)*(?=\s*,|\s+a\s+|$)/gu, "") // i „čp. 5“
      .split(/\s*,\s*|\s+a\s+/)
      .map((s) => s.replace(/\s+(?:č\.\s*p\.\s*|čp\.\s*)?\d+[\p{L}\d/]*$/u, "").trim()) // „Petra Bezruče 31“ (7. 12.), „Aš čp. 5“
      .filter((s) => /^(?:\d+\.\s*\p{L}|\p{Lu})/u.test(s)); // „17. listopadu“ – za číslem malé písmeno
    out.push(
      smallWater({
        uid: `chevak:${hashKey(`${obec}|${ulice}|${start.slice(0, 10)}`)}`,
        provider: "chevak",
        src: "chevak",
        kind: /havári|poruch/i.test(druh) || !druh ? "porucha" : "planovana",
        place: [streets.join(", "), obec].filter(Boolean).join(" · "),
        obec,
        streets,
        start,
        endEst: end,
        description: druh ? `Druh hlášení: ${druh}` : null,
        company: "CHEVAK Cheb",
        sourceUrl: CHEVAK_URL,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : obec,
        geoNear: [50.08, 12.37],
      }),
    );
  }
  return out;
}
// Weby, které neodpovídají sdíleným IP adresám Cloudflare (CHEVAK 429/403, PPD timeout – 7.–14. 12.), čteme
// z vlastního serveru provozovatele vypadlo.cz: ten stránku stáhne se stejným User-Agentem a pošle ji na
// /api/relay/<klíč>; cron ji předá v ctx.relay (ADR 0040). Starší než RELAY_MAX_AGE = chyba zdroje.
export const RELAY_MAX_AGE = 3 * 3600 * 1000;
export function relayPage(ctx, key, now = Date.now()) {
  const r = ctx.relay?.[key];
  if (!r?.body) throw new Error(`${key}: z vlastního serveru zatím nic nepřišlo`);
  if (now - Date.parse(r.at) > RELAY_MAX_AGE) throw new Error(`${key}: data z vlastního serveru jsou starší než 3 h`);
  return r.body;
}

export async function loadChevak(ctx = {}) {
  return locateByQuery(parseChevak(relayPage(ctx, "chevak"), pragueLocalNow()), ctx.prev?.chevak, 4, ctx.geo);
}

// VaK Nymburk: ručně upravované stránky; přehled `havarie-a-odstavky` má u každé úvod („… dne 5. 12. 2026 od 09:00
// do 15:00 hodin. bude přerušena dodávka pitné vody v těchto obcích: Dlouhopolsko, …“ – výpis obcí je zkrácený),
// detail má celý výčet obcí. Detail stahujeme jen u stránek s termínem, který ještě neskončil.
export const VAKNB_URL = "https://www.vak-nymburk.cz/havarie-a-odstavky";
export function parseVaknbList(html, nowLocal) {
  const out = [];
  for (const m of String(html || "").matchAll(/<div class="articleList"><a href="\.\/([^"]*)"><\/a><a href="\.\/[^"]*"><h5>([\s\S]*?)<\/h5><\/a><div class="summary"[^>]*>([\s\S]*?)<\/div>/g)) {
    const summary = cellText(m[3]).replace(/\s+/g, " ").trim();
    const tm = summary && timesFromText(summary);
    if (!tm || tm.end <= nowLocal || out.some((x) => x.slug === m[1])) continue;
    out.push({ slug: m[1], title: cellText(m[2]).trim(), url: new URL(m[1], "https://www.vak-nymburk.cz/").href });
  }
  return out;
}
export function parseVaknbDetail(html, item, nowLocal) {
  const body = (/<div class="articleDetailContent">([\s\S]*?)<\/div>\s*<\/div>/.exec(String(html || "")) || [])[1] || "";
  const text = cellText(body.replace(/<\/p>/g, " ")).replace(/\s+/g, " ").trim();
  const tm = timesFromText(text);
  if (!tm || tm.end <= nowLocal) return [];
  // „v těchto obcích: A, B, C“ (do konce odstavce / věty), jinak „v obci X“
  const list = (/v\s+(?:těchto\s+)?obc(?:ích|i)\s*:?\s*([^.]+?)(?:\.|\s+Vodovody a kanalizace|$)/i.exec(text) || [])[1] || "";
  const towns = list
    .split(/\s*,\s*|\s+a\s+/)
    .map((s) => s.trim())
    .filter((s) => /^\p{Lu}/u.test(s) && s.length < 40);
  const kind = /^odstávk/i.test(item.title) || /plánovan/i.test(text) ? "planovana" : "porucha";
  return towns.map((obec) =>
    smallWater({
      uid: `vaknb:${hashKey(`${item.slug}|${obec}|${tm.day}`)}`,
      provider: "vaknb",
      src: "vaknb",
      kind,
      place: obec,
      obec,
      streets: [],
      start: tm.start,
      endEst: tm.end,
      description: cutText(stripSignature(text.replace(/Vodovody a kanalizace Nymburk, a\.\s?s\.\s*$/, "")), 400) || null,
      company: "Vodovody a kanalizace Nymburk",
      sourceUrl: item.url,
      geoQuery: obec,
      geoNear: [50.19, 15.04],
    }),
  );
}
export async function loadVaknb(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const items = parseVaknbList(await fetchText(VAKNB_URL, { timeoutMs: 15000, accept: "text/html" }), nowLocal).slice(0, 3);
  const out = [];
  for (const it of items) out.push(...parseVaknbDetail(await fetchText(it.url, { timeoutMs: 15000, accept: "text/html" }), it, nowLocal));
  return locateByQuery(out, ctx.prev?.vaknb, 6, ctx.geo);
}

// Jihlavské kotelny: RSS odstávek – titulek „Upozornění - přerušení dodávky teplé vody na Březinkách dne 6. 8. 2026
// od 6 do 18 hod.“ / „… tepla a teplé vody v ul. Telečská-Zahradní“, dny v <dueDate>/<endDate>; adresy jen v PDF.
export const JKOT_URL = "https://www.jihlavskekotelny.cz/odstavky?action=atom";
// část oznámení (Třešť 3. 9. 2026) vychází jen v aktualitách, bez <dueDate> – den a čas z titulku (kontrola 29. 12.)
export const JKOT_NEWS_URL = "https://www.jihlavskekotelny.cz/aktuality?action=atom";
const JKOT_TOWNS = { Třešti: "Třešť", Telči: "Telč", Polné: "Polná", Brtnici: "Brtnice" };
export function parseJkot(xml, nowLocal) {
  const out = [];
  for (const m of String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const tag = (t) => decode(((new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(m[1]) || [])[1] || "").replace(/^<!\[CDATA\[|\]\]>$/g, "")).trim();
    const title = tag("title");
    if (!/přeruš|odstávk|omezen/i.test(title)) continue;
    // „Přerušení vytápění … vzhledem k vysokým venkovním teplotám“ není výpadek
    if (/venkovní|teplot|topné sezón/i.test(title)) continue;
    const due = czDayTime(tag("dueDate")) || timesFromText(title)?.start || null;
    if (!due) continue;
    const endDay = (czDayTime(tag("endDate")) || due).slice(0, 10);
    const tm = timesFromText(`${title} ${tag("dueDate")}`);
    const start = tm && tm.day === due.slice(0, 10) ? tm.start : due;
    const end = tm && tm.day === endDay && !tm.end.endsWith("T23:59") ? tm.end : `${endDay}T23:59`;
    if (end <= nowLocal) continue;
    // „v ul. Telečská-Zahradní“ -> ulice; „na Březinkách“ / „- Nad Plovárnou“ -> lokalita
    const ul = (/\bv\s+ul(?:\.|ici)\s*(.+?)(?:\s+dne\b|$)/i.exec(title) || [])[1];
    const streets = ul ? ul.split(/\s*[-–,]\s*|\s+a\s+/).filter((s) => /^\p{Lu}/u.test(s)) : [];
    const na = ul ? null : /\bna\s+(\p{Lu}[\p{L} ]+?)(?:\s+dne\b|$)/u.exec(title);
    const area = ul ? null : na ? `na ${na[1]}` : (/\s[-–]\s+(\p{Lu}[\p{L} ]+)$/u.exec(title) || [])[1] || null;
    const heat = /tepla\s+(?:a|i)\s+tepl|ÚT/i.test(`${title} ${tag("description")}`);
    // „v Třešti dne …“ -> jiná obec než Jihlava
    const town = JKOT_TOWNS[(/\bv\s+(\p{Lu}\p{L}+)\s+dne\b/u.exec(title) || [])[1]] || "Jihlava";
    out.push({
      // klíč z titulku a dne: totéž oznámení bývá v odstávkách i v aktualitách (jiný odkaz)
      uid: `jkot:${hashKey(`${title.toLowerCase().replace(/\s+/g, " ")}|${due.slice(0, 10)}`)}`,
      provider: "jkot",
      src: "jkot",
      utility: "teplo",
      subUtility: heat ? "teplo" : "tepla-voda",
      kind: /havári|poruch/i.test(title) ? "porucha" : "planovana",
      status: "planovana",
      place: [streets.join(", ") || area, town].filter(Boolean).join(" · "),
      obec: town,
      castObce: null,
      mestskaCast: null,
      streets,
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start,
      endEst: end,
      relief: null,
      description: cutText(title.replace(/^Upozornění\s*[-–]\s*/i, ""), 400),
      company: "Jihlavské kotelny",
      sourceUrl: tag("link").replace(/\?utm_[^]*$/, "") || "https://www.jihlavskekotelny.cz/odstavky",
      geoQuery: streets[0] ? `${streets[0]}, ${town}` : town,
      geoNear: [49.4, 15.59],
    });
  }
  return out;
}
export async function loadJkot(ctx = {}) {
  const now = pragueLocalNow();
  const opts = { timeoutMs: 15000, accept: "application/rss+xml, text/xml" };
  const [main, news] = await Promise.allSettled([fetchText(JKOT_URL, opts), fetchText(JKOT_NEWS_URL, opts)]);
  if (main.status === "rejected") throw main.reason; // bez hlavního feedu nevíme nic (aktuality jsou jen doplněk)
  const list = [...parseJkot(main.value, now), ...(news.status === "fulfilled" ? parseJkot(news.value, now) : [])];
  return locateByQuery(dedupeByUid(list), ctx.prev?.jkot, 3, ctx.geo);
}

// Pražská plynárenská Distribuce (plyn, Praha): karty `odstavka-item` na stránce plánovaných odstávek – stav
// „Vyřešeno“, datum, titulek, úvod; detail článku: „došlo k přerušení dodávek plynu 671 odběratelům Prahy 5.
// Dotčeny jsou ulice: Bedrnova, Brdlíkova, …“ a průběžné „=> 17:40 zahajujeme obnovení …“. Většina karet jsou
// stavby a havarijní opravy s omezením dopravy (bez výpadku plynu) – bereme jen přerušení dodávky plynu.
export const PPD_URL = "https://www.ppdistribuce.cz/cs/zakaznik/planovane-odstavky";
const PPD_BASE = "https://www.ppdistribuce.cz";
export function parsePpdList(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/<div class="odstavka-item">([\s\S]*?)<\/a>/g)) {
    const b = m[1];
    const href = (/<a href="([^"]+)"/.exec(b) || [])[1];
    const date = czDayTime(cellText((/<span class="odstavka-date">([\s\S]*?)<\/span>/.exec(b) || [])[1] || ""));
    const title = cellText((/<h4>([\s\S]*?)<\/h4>/.exec(b) || [])[1] || "").trim();
    const lead = cellText((/<p>([\s\S]*?)<\/p>/.exec(b) || [])[1] || "").trim();
    if (!href || !title) continue;
    out.push({ url: new URL(href, PPD_BASE).href, date: date && date.slice(0, 10), title, lead, resolved: /mini-resolved/.test(b) || /^(?:OPRAVENO|VYŘEŠENO|OBNOVENO)\b/i.test(title) });
  }
  return out;
}
/** Kandidáti na výpadek: nevyřešené karty z posledních `days` dní. */
export const ppdCandidates = (cards, nowLocal, days = 7) => {
  const from = new Date(Date.parse(`${nowLocal.slice(0, 10)}T00:00Z`) - days * 864e5).toISOString().slice(0, 10);
  return cards.filter((c) => !c.resolved && c.date && c.date >= from);
};
const PPD_GAS_OFF = /přeruš\p{L}*\s+(?:dod[aá]v\p{L}*\s+)?plynu|bez\s+(?:dodávky\s+|dodávek\s+)?plynu|odstávk\p{L}*\s+(?:dod[aá]v\p{L}*\s+)?plynu/iu;
export function parsePpdDetail(html, card, nowLocal) {
  const body = (/<section class="detail-text[^"]*">([\s\S]*?)<\/section>/.exec(String(html || "")) || [])[1] || "";
  const text = cellText(body.replace(/<\/p>/g, " ")).replace(/\s+/g, " ").trim();
  const all = `${card.title} ${card.lead} ${text}`;
  if (!PPD_GAS_OFF.test(all)) return null;
  // průběžné aktualizace „=> 23:13 obnovení dodávek plynu zajištěno“ / „obnovení dodávek plynu všem odběratelům“
  if (/obnoven\p{L}*\s+dod[aá]v\p{L}*\s+plynu\s+(?:zajištěno|všem)/iu.test(text)) return null;
  const main = text.split(/=>|=&gt;/)[0];
  const ul = (/(?:Dotčen[éay]\s+(?:jsou\s+)?ulice|v\s+ulicích|ulice)\s*:\s*([^.]+)\./i.exec(main) || [])[1] || "";
  const streets = ul
    .split(/\s*,\s*|\s+a\s+/)
    .map((s) => s.replace(/\s+\d+[\d/]*$/, "").trim())
    .filter((s) => /^\p{Lu}/u.test(s) && s.length < 40);
  const part = (/Praha\s?(\d{1,2})\b/.exec(card.title) || /Pra(?:ha|hy|ze|hu)\s?(\d{1,2})\b/.exec(main) || [])[1]; // i „v Praze 7“
  const tm = timesFromText(main);
  const porucha = /porucha|havári|závad|poškozen|naruš|únik/i.test(`${card.title} ${main}`);
  const start = tm ? tm.start : `${card.date}T00:00`;
  const endEst = tm && (!porucha || /do\s*\d{1,2}[:.]\d{2}/.test(main)) && !tm.end.endsWith("T23:59") ? tm.end : null;
  if (endEst && endEst <= nowLocal) return null;
  return {
    uid: `ppd:${hashKey(card.url)}`,
    provider: "ppd",
    src: "ppd",
    utility: "plyn",
    kind: porucha ? "porucha" : "planovana",
    status: "probiha",
    place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), part ? `Praha ${part}` : "Praha"].filter(Boolean).join(" · "),
    obec: "Praha",
    castObce: null,
    mestskaCast: part ? `Praha ${part}` : null,
    streets,
    addressesCount: 0,
    addresses: [],
    lat: null,
    lon: null,
    start,
    endEst,
    relief: null,
    description: cutText(noContacts(main).replace(/\s*(?:V případě potřeby kontaktujte náš\s*)?Pohotovostní dispečink na lince\s*\d+\.?/gi, ""), 400) || null, // linka firmy není obsah oznámení (29. 12.)
    company: "Pražská plynárenská Distribuce",
    sourceUrl: card.url,
    geoQuery: streets[0] ? `${streets[0]}, Praha${part ? ` ${part}` : ""}` : part ? `Praha ${part}` : null,
    geoNear: [50.08, 14.43],
  };
}
/** Detaily PPD, které má vlastní server stáhnout (stejný výběr jako loadPpd). */
export const ppdWanted = (listHtml, nowLocal = pragueLocalNow()) => ppdCandidates(parsePpdList(listHtml), nowLocal).slice(0, 3).map((c) => c.url);

export async function loadPpd(ctx = {}) {
  const nowLocal = pragueLocalNow();
  const cards = ppdCandidates(parsePpdList(relayPage(ctx, "ppd")), nowLocal).slice(0, 3);
  const out = [];
  for (const c of cards) {
    const body = ctx.relay?.ppdDetails?.[c.url];
    if (!body) {
      // detail ještě nedorazil – minulý stav téže odstávky ponechat (jinak by ji evidence ukončila)
      out.push(...(ctx.prev?.ppd || []).filter((o) => o.sourceUrl === c.url));
      continue;
    }
    const o = parsePpdDetail(body, c, nowLocal);
    if (o) out.push(o);
  }
  return locateByQuery(out, ctx.prev?.ppd, 3, ctx.geo);
}

// ---------- voda: Slovácké vodárny a kanalizace (Uherské Hradiště) ----------
// Stránka svkuh.cz/havarie-a-odstavky.htm vkládá GIS aplikaci gis.svkuh.cz:8444/psx/app/publication.html, ta
// si data bere POSTem na framework/AsyncJSON.ashx s pojmenovanými dotazy rsPublicationActual (havárie)
// a rsPublicationPlan (plánované) – {columns:[zacatek,konec,lokalita,popis], rows:[…]} (průzkum 3. 12.).
export const SVKUH_API = "https://gis.svkuh.cz:8444/psx/app/framework/AsyncJSON.ashx";
export const SVKUH_WEB = "https://www.svkuh.cz/havarie-a-odstavky.htm";

/** „ul. Údolní a ul. Dolní“, „ulice Dědina, Polní“ -> ["Údolní", "Dolní"] (jen názvy s velkým písmenem). */
export function svkuhStreets(popis) {
  const out = [];
  for (const m of String(popis || "").matchAll(/\bul(?:\.|ice)\s*([^;–]+?)(?=\s*(?:;|–|\s(?:od|do|č\.|po)\s|\bul(?:\.|ice)|$))/gu)) {
    for (const x of m[1].split(/\s*,\s*|\s+a\s+/)) {
      const n = x.replace(/\s+\d.*$|\s+a$/, "").replace(/(\p{Ll}{2})\.$/u, "$1").trim(); // „U Řeky.“ na konci věty
      if (/^\p{Lu}/u.test(n) && n.length < 40 && !out.includes(n)) out.push(n);
    }
  }
  return out;
}

export function parseSvkuh(actual, planned, nowLocal) {
  const out = [];
  const t = (x) => {
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(x || "").trim());
    return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${(m[4] || "00").padStart(2, "0")}:${m[5] || "00"}` : null;
  };
  for (const [res, kind] of [[actual, "porucha"], [planned, "planovana"]]) {
    const cols = res?.data?.columns || [];
    const ix = (n) => cols.indexOf(n);
    for (const r of res?.data?.rows || []) {
      const lokalita = String(r[ix("lokalita")] || "").replace(/\s+/g, " ").trim();
      const start = t(r[ix("zacatek")]);
      const end = t(r[ix("konec")]) || (start ? `${start.slice(0, 10)}T23:59` : null);
      if (!lokalita || !start || end <= nowLocal) continue;
      // „Ostrožská Nová Ves, Chylice Chříb 226“: obec, za čárkou část obce / ulice s č. p. (nerozlišujeme)
      const [obec, ...rest] = lokalita.split(/\s*,\s*/);
      // „Ostrožská Nová Ves, Ostrožská Nová Ves Dědina 161“ = část obce stejného jména + ulice Dědina (kontrola 5. 12.)
      // 24. 12.: „Rychtalíkova č. p. 1817, 1818, 1819. Náhradní zásobování vodou ul Partizánů 1822“ – cisterna stojí jinde
      const popis = String(r[ix("popis")] || "").replace(/[.,;\s]*Náhradní\s+zásobování[\s\S]*$/i, "");
      let detail = rest.join(", ").replace(/[.,;\s]*Náhradní\s+zásobování[\s\S]*$/i, "").replace(/(\d[\w/]*)(?:\s*(?:,|a)\s*\d+[\w/]*)+\s*$/, "$1").replace(/\s+(?:č\.\s*p\.\s*)?\d+[\w/]*\s*$/, "").trim(); // „Rychtalíkova č. p. 1819“ (24. 12.)
      const sameNamePart = detail.startsWith(`${obec} `);
      if (sameNamePart) detail = detail.slice(obec.length + 1).trim();
      // ulice z popisu: „ul. Údolní a ul. Dolní“, „ulice Dědina“ (kontrola 7. 12. – bez nich se adresy nepárovaly)
      const streets = svkuhStreets(popis);
      // 11. 12.: „Dolní Němčí, Dolní Němčí Hlucká 148“ bez „ul.“ v popisu – ulice je ta za názvem obce (dřív jen v místě)
      if (sameNamePart && /^\p{Lu}/u.test(detail) && !streets.includes(detail)) streets.unshift(detail);
      // 14. 12.: „Kunovice, Novoveská“ s popisem „Novoveská č. p. 1390“ – název s číslem domu v popisu je ulice
      const esc = detail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (!sameNamePart && detail && /^\p{Lu}/u.test(detail) && !streets.includes(detail) && new RegExp(`^${esc}\\s+(?:č\\.\\s*p\\.\\s*)?\\d`, "u").test(popis.trim())) streets.unshift(detail);
      out.push(
        smallWater({
          // bez ID ve zdroji; jen datum začátku – úprava času („01:49“ -> „02:00“, 7. 12.) nesmí založit nový výpadek
          uid: `svkuh:${hashKey(`${lokalita}|${start.slice(0, 10)}`)}`,
          provider: "svkuh",
          src: "svkuh",
          kind,
          status: kind === "porucha" ? "probiha" : "planovana",
          place: detail && detail !== obec ? `${detail} · ${obec}` : obec,
          obec,
          streets,
          start,
          endEst: end,
          description: cutText(noContacts([lokalita, lokalita.endsWith(r[ix("popis")] || "") ? null : r[ix("popis")]].filter(Boolean).join(" – ")), 400) || null,
          company: "Slovácké vodárny a kanalizace",
          sourceUrl: SVKUH_WEB,
          geoQuery: detail && detail !== obec ? `${detail}, ${obec}` : obec,
          geoNear: [49.07, 17.46],
        }),
      );
    }
  }
  return out;
}
const svkuhQuery = (rs) =>
  fetchJson(SVKUH_API, {
    method: "POST",
    timeoutMs: 15000,
    accept: "application/json",
    headers: { "Content-Type": "application/json; charset=utf-8", Referer: "https://gis.svkuh.cz:8444/psx/app/publication.html" },
    body: JSON.stringify({ action: "getSqlRows", url: "framework/AsyncJSON.ashx", user_seat: null, user_role: null, folder_id: null, parameters: [{ name: "rows", value: 1000 }, { name: "sql", value: rs }] }),
  });
/**
 * 19. 12.: GIS server gis.svkuh.cz:8444 od 15. 12. neodpovídá a stránka už aplikaci nevkládá – bez výpadků píše
 * „Momentálně nejsou zveřejněny žádné havárie ani odstávky“. Ta věta = prázdný seznam (ne chyba zdroje, jinak by
 * visely staré odstávky); jakýkoli jiný obsah bez GIS = neznámý formát, ať ho hlídač ohlásí.
 */
export const svkuhWebEmpty = (html) => /nejsou\s+zveřejněny\s+žádné\s+havárie\s+ani\s+odstávky/i.test(cellText(html));
/**
 * 24. 12.: výpadky jsou přímo v tabulce stránky (Začátek | Předpokládaný konec | Lokalita „Uherský Brod, Rychtalíkova č. p. 1819“).
 * Tabulka neříká, jestli jde o havárii, nebo plánovanou odstávku: co už při prvním načtení běží, je porucha, co teprve
 * začne, plánovaná; druh se pak u téhož výpadku drží (`prev`). Bez tabulky vrací null.
 */
export function parseSvkuhWeb(html, nowLocal, prev = []) {
  const table = /<table[^>]*aria-label="Havárie a odstávky"[^>]*>([\s\S]*?)<\/table>/i.exec(String(html || ""));
  if (!table) return null;
  const rows = [];
  let bad = 0;
  for (const tr of table[1].match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    const c = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => cellText(x[1].replace(/<span class="svk-label"[\s\S]*?<\/span>/gi, "").replace(/></g, "> <")).replace(/\s+/g, " ").trim());
    if (!c.length) continue; // hlavička
    const day = (x) => (x || "").replace(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/, "$1.$2.$3");
    if (c.length !== 3 || !/^\d{1,2}\.\d{1,2}\.\d{4}/.test(day(c[0])) || !c[2]) bad++;
    else rows.push([day(c[0]), day(c[1]), c[2], c[2].split(/\s*,\s*/).slice(1).join(", ")]);
  }
  if (bad) throw new Error(`svkuh: tabulka odstávek má ${bad} řádků v neznámém formátu`);
  const kinds = new Map(prev.map((o) => [o.uid, o.kind]));
  return parseSvkuh({ data: { columns: ["zacatek", "konec", "lokalita", "popis"], rows } }, null, nowLocal).map((o) => {
    const kind = kinds.get(o.uid) || (o.start > nowLocal ? "planovana" : "porucha");
    return { ...o, kind, status: o.start > nowLocal ? "planovana" : "probiha" };
  });
}
export async function loadSvkuh(ctx = {}) {
  const web = await fetchText(SVKUH_WEB, { timeoutMs: 10000, accept: "text/html" });
  if (svkuhWebEmpty(web)) return [];
  const list = parseSvkuhWeb(web, pragueLocalNow(), ctx.prev?.svkuh);
  if (list) return locateByQuery(list, ctx.prev?.svkuh, 4, ctx.geo);
  if (!/gis\.svkuh\.cz[^"']*\/psx\//.test(web)) throw new Error("svkuh: stránka hlásí výpadky v neznámém formátu (bez GIS aplikace)");
  const [a, p] = await Promise.all([svkuhQuery("rsPublicationActual"), svkuhQuery("rsPublicationPlan")]);
  if (a?.state !== 1 || p?.state !== 1) throw new Error(`svkuh: neočekávaná odpověď (${a?.state}/${p?.state})`);
  return locateByQuery(parseSvkuh(a, p, pragueLocalNow()), ctx.prev?.svkuh, 4, ctx.geo);
}

// ---------- elektřina: ČEZ Distribuce (src/cez.js, ADR 0012) ----------

export async function loadCez(ctx = {}) {
  const prev = ctx.prev?.cez || [];
  return locateByQuery(await loadCezTowns({ prev, extra: ctx.cezExtra || [] }), prev, 4, ctx.geo);
}

// ---------- voda: VAK Jablonné nad Orlicí (Orlickoústecko; sonda od 3. 12., první položka 10. 12.) ----------
// Rozbalovací položky: titulek „LETOHRAD - ČERVENÁ - JANKOVICE, 10.12.2026“ (obec – části, datum), text „dne 10.12.2026 od 7:30
// do cca 11:00 hodin nepoteče pitná voda z důvodu opravy havárie vodovodu v Letohradě - Červené a v části Jankovic.“
export const VAKJNO_URL = "https://www.vak.cz/havarie-a-odstavky";
const townCase = (x) => x.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(Nad|Pod|U|V|Ve)\b/g, (w) => w.toLowerCase());
export function parseVakJno(html, nowLocal) {
  const out = [];
  for (const m of String(html || "").matchAll(/class="collapsible-item-title-link"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="panel-body collapsible-item-body">([\s\S]*?)<\/div>/g)) {
    const title = cellText(m[1]).replace(/\s+/g, " ").trim();
    const text = cellText(m[2]).replace(/\s+/g, " ").trim();
    const tm = timesFromText(text) || timesFromText(title);
    if (!tm || tm.end <= nowLocal) continue;
    const parts = title.replace(/,?\s*\d{1,2}\.\s?\d{1,2}\.\s?\d{4}.*$/, "").split(/\s+[-–]\s+/).map((x) => townCase(x.trim())).filter(Boolean);
    if (!parts.length) continue;
    const [obec, ...casti] = parts;
    // 24. 12.: „havárie vodovodu v ulici Komenského a Na Stráni v Letohradě.“
    const ul = /\bv\s+ulic(?:i|ích)\s+((?:\d+\.\s|[^.;(])+?)(?=\s+v\s+\p{Lu}|[.;(]|$)/u.exec(text);
    const streets = ul ? splitStreets(ul[1]).filter((x) => /^\p{Lu}/u.test(x) && x.length < 40) : [];
    const town = casti.length ? `${obec} – ${casti.join(", ")}` : obec;
    out.push({
      uid: `vakjno:${hashKey(`${title}|${tm.start}`)}`,
      provider: "vakjno",
      src: "vakjno",
      utility: "voda",
      kind: /havári|poruch/i.test(text) ? "porucha" : "planovana",
      status: tm.start <= nowLocal ? "probiha" : "planovana",
      place: streets.length ? `${streets.slice(0, 3).join(", ")}${streets.length > 3 ? " a další" : ""} · ${town}` : town,
      obec,
      castObce: casti[0] || null,
      mestskaCast: null,
      streets,
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start: tm.start,
      endEst: tm.end,
      relief: null,
      description: cutText(text.replace(/^Vážení odběratelé,?\s*/i, ""), 400),
      company: "VAK Jablonné nad Orlicí",
      sourceUrl: VAKJNO_URL,
      geoQuery: streets[0] ? `${streets[0]}, ${obec}` : casti[0] ? `${casti[0]}, ${obec}` : obec,
      geoNear: [50.05, 16.55],
    });
  }
  return out;
}
export async function loadVakJno(ctx = {}) {
  return locateByQuery(parseVakJno(await fetchText(VAKJNO_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.vakjno, 3, ctx.geo);
}

// ---------- voda: TSDB (Dolní Břežany, Vestec, Zvole, Vrané n. Vlt., Psáry… jižně od Prahy; průzkum 8. a 10. 12.) ----------
// Jeden článek, ručně psané bloky oddělené „___“: „Obec Dolní Břežany- Zálepy, Obec Ohrobec- Károv“ / „27.10.2026  9:00-12:00
// Možný pokles tlaku, možná krátkodobá odstávka vody- …“ / „Lokalita: Zálepy- ul. Polní, Ke Lhotě, Spojovací a související ulice“.
// Jen „pokles tlaku“ bez odstávky není výpadek (stejně jako u VaK Rychnov).
export const TSDB_URL = "https://www.tsdb.cz/odstavky-vodovody-a-kanalizace/";
export function parseTsdb(html, nowLocal) {
  const h = String(html || "");
  const i = h.indexOf('class="entry-inner"');
  const body = (i >= 0 ? h.slice(i) : h).split(/<div class="(?:sharrre|post-tags|clear)|<\/article>/)[0].replace(/<\/strong>\s*<strong>/g, "");
  const lines = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => cellText(m[1]).replace(/\s+/g, " ").trim());
  const blocks = [];
  let cur = [];
  for (const l of lines) {
    if (/^_{2,}$/.test(l)) (cur.length && blocks.push(cur), (cur = []));
    else if (l) cur.push(l);
  }
  if (cur.length) blocks.push(cur);
  const out = [];
  for (const b of blocks) {
    const head = b.find((l) => /^Obec\b/i.test(l));
    const when = b.find((l) => /^\d{1,2}\.\s?\d{1,2}\.\s?\d{4}/.test(l));
    if (!head || !when) continue;
    const what = when.replace(/^[\d.\s:–-]+/, "").replace(/^[–-]\s*/, "").trim();
    if (!/odstáv|přeruš|bez vody|havári|omezení dodávky|uzavírk/i.test(what)) continue;
    const tm = timesFromText(when.replace(/(\d{4})\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/, "$1 od $2 do $3"));
    if (!tm || tm.end <= nowLocal) continue;
    // „Obec Zvole, Ohrobec, Březová-Oleško, Vrané nad Vltavou-část nad vodojemem“, „Obec Zvole a Ohrobec“,
    // „Obec Dolní Břežany- Zálepy, Obec Ohrobec- Károv“ -> jedna obec = jeden výpadek (kontrola 29. 12.)
    const towns = head.replace(/^Obec\s*[–-]?\s*/, "").split(/\s*,\s*(?:Obec\s+)?|\s+a\s+(?=\p{Lu})/u).map((x) => x.trim()).filter(Boolean);
    const townCast = (t) => {
      const m = /^(.+?)(?:\s+-\s*|-\s+|-(?=\p{Ll}))(.+)$/u.exec(t); // „Zálepy“; „-část nad vodojemem“ není část obce
      return m ? [m[1].trim(), /^část\b/i.test(m[2].trim()) ? null : m[2].trim()] : [t, null];
    };
    const lok = (b.find((l) => /^Lokalita:/i.test(l)) || "").replace(/^Lokalita:\s*/i, "").trim();
    // havárie: „Omezení dodávky vody: ul. Šumavská, Průběžná, Duhová, Nad Lesem“
    const om = (b.find((l) => /^Omezení dodávky vody:/i.test(l)) || "").replace(/^Omezení dodávky vody:\s*/i, "").trim();
    const streetsOf = (txt0) => { const txt = txt0.replace(/\s+a\s+(?=ul\.)/g, ", "); return [...txt.matchAll(/ul\.\s*([^,]+)/g)].flatMap((m) => [m[1], ...txt.slice(m.index + m[0].length).split(/\s*,\s*/).slice(1)]).map((x) => x.replace(/\s+a\s+(?:souvisej|všechny|navazuj).*$/i, "").replace(/^ul\.\s*/, "").replace(/\s+(?:u\s+)?č\.\s?p\..*$/i, "").trim()).filter((x) => /^\p{Lu}/u.test(x) && x.length < 30 && !/^(VDJ|MŠ)\b/.test(x)); };
    const streets = [...new Set([...streetsOf(lok), ...streetsOf(om)])];
    towns.forEach((town, k) => {
      const [obec, cast] = townCast(town);
      out.push({
        uid: `tsdb:${hashKey(`${head}|${tm.start}`)}${k ? `:${k}` : ""}`,
        provider: "tsdb",
        src: "tsdb",
        utility: "voda",
        kind: /poruch|havári/i.test(what) ? "porucha" : "planovana",
        status: tm.start <= nowLocal ? "probiha" : "planovana",
        place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), cast ? `${obec} – ${cast}` : obec].filter(Boolean).join(" · "),
        obec,
        castObce: cast || null,
        mestskaCast: null,
        streets,
        addressesCount: 0,
        addresses: [],
        lat: null,
        lon: null,
        start: tm.start,
        endEst: tm.end,
        relief: null,
        description: cutText([what, om ? `Omezení dodávky vody: ${om}` : null, lok ? `Lokalita: ${lok}` : null].filter(Boolean).join(" – "), 400),
        company: "TSDB",
        sourceUrl: TSDB_URL,
        geoQuery: streets[0] ? `${streets[0]}, ${obec}` : cast ? `${cast}, ${obec}` : obec,
        geoNear: [49.95, 14.45],
      });
    });
  }
  return out;
}
export async function loadTsdb(ctx = {}) {
  return locateByQuery(parseTsdb(await fetchText(TSDB_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.tsdb, 3, ctx.geo);
}

// ---------- teplo: TEPLO Kopřivnice (průzkum 8. a 10. 12.) ----------
// WP REST; přerušení dodávky tepla pro celé město: „Havárie přívodního potrubí pro město Kopřivnice“ – „dnes ve čtvrtek 12.11.2026
// od 7:45 hod. přerušena dodávka tepla. Předpokládané obnovení … okolo 12:00 hod.“, letní odstávka „od čtvrtka dne 23.7.2026 …
// Obnovení … v neděli dne 26.7.2026“. Text končí podpisem technika – do popisu jen věty před „Tímto se Vám omlouváme“ (ADR 0003).
export const TKOPR_URL = "https://www.teplokoprivnice.cz/wp-json/wp/v2/posts?per_page=10&_fields=id,date,link,title,content";
export function parseTeploKoprivnice(posts, nowLocal) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "").replace(/\s+/g, " ").trim();
    if (!/havári|přerušení dodávky|odstávk/i.test(title)) continue;
    const text = cellText(p.content?.rendered || "").replace(/\s+/g, " ").replace(/\s*(?:Tímto se Vám omlouváme|S pozdravem)[\s\S]*$/i, "").replace(/^Dobrý den,?\s*/i, "").trim();
    const dates = [...text.matchAll(/(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d\d)/g)].map((m) => `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`);
    if (!dates.length) continue;
    const from = /\bod\s+(\d{1,2})[:.](\d{2})/.exec(text);
    const to = /obnoven[\s\S]*?(?:okolo|do|cca|v)\s+(\d{1,2})[:.](\d{2})/i.exec(text);
    const start = `${dates[0]}T${from ? `${pad2(from[1])}:${from[2]}` : "00:00"}`;
    const endDay = dates[dates.length - 1];
    let endEst = `${endDay}T${to ? `${pad2(to[1])}:${to[2]}` : "23:59"}`;
    if (endEst <= start) endEst = `${endDay}T23:59`;
    if (endEst <= nowLocal) continue;
    out.push({
      uid: `tkopr:${p.id}`,
      provider: "tkopr",
      src: "tkopr",
      utility: "teplo",
      subUtility: "teplo",
      kind: /havári|poruch/i.test(title + text) ? "porucha" : "planovana",
      status: start <= nowLocal ? "probiha" : "planovana",
      place: "celé město (soustava CZT) · Kopřivnice",
      obec: "Kopřivnice",
      castObce: null,
      mestskaCast: null,
      streets: [],
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start,
      endEst,
      relief: null,
      description: cutText(text, 400),
      company: "TEPLO Kopřivnice",
      sourceUrl: p.link || "https://www.teplokoprivnice.cz/",
      geoQuery: "Kopřivnice",
    });
  }
  return out;
}
export async function loadTeploKoprivnice(ctx = {}) {
  return locateByQuery(parseTeploKoprivnice(await fetchJson(TKOPR_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.tkopr, 1, ctx.geo);
}

// ---------- teplo: Městský bytový podnik Kralupy n. Vlt. (sídliště U Cukrovaru a Lobeček; průzkum 8. a 10. 12.) ----------
// Aktuality `<li id="aktNNN"><span>10.06.2026 Přerušení dodávek TUV</span><div>…</div>`; text „bude dnes 10.6.2026 do 15 hodin
// na celém sídlišti U Cukrovaru přerušena dodávka teplé vody“, „ve středu 24. 9. 2025 v čase od 8 -12 hod.“. Ceny tepla přeskočíme.
export const MBPK_URL = "https://www.mbpkralupy.cz/home/aktuality.aspx";
export function parseMbpKralupy(html, nowLocal) {
  const out = [];
  for (const m of String(html || "").matchAll(/<li id="akt(\d+)"><span[^>]*>\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s+([\s\S]*?)<\/span>\s*<div>([\s\S]*?)<\/div>/g)) {
    const [, id, d, mo, y, rawTitle, rawText] = m;
    const title = decode(cellText(rawTitle)).replace(/\s+/g, " ").trim();
    if (!/přeruš|odstáv|havári/i.test(title) || /cena|informace k|vodovod/i.test(title)) continue;
    const text = decode(cellText(rawText)).replace(/\s+/g, " ").replace(/\s*(?:Za vznikl|Děkujeme)[\s\S]*$/i, "").trim();
    const posted = `${y}-${pad2(mo)}-${pad2(d)}`;
    // „24. 9. 2025“ -> „24.9.2025“, „od 8 -12 hod.“ -> „od 8 do 12 hod.“, „od 8.00 hod. - 17.00“ -> „od 8:00 do 17:00“
    const norm = text.replace(/(\d{1,2})\.\s+(\d{1,2})\.\s+(\d{4})/g, "$1.$2.$3").replace(/(\d{1,2})\.(\d{2})\s*hod\.?/g, "$1:$2").replace(/od\s+(\d{1,2}(?::\d{2})?)\s*(?:hod\.?)?\s*-\s*(\d{1,2})/g, "od $1 do $2");
    let tm = timesFromText(norm) || { start: `${posted}T00:00`, end: `${posted}T23:59` };
    // „K obnovení dodávky dojde nejdříve ve středu 14. 5. 2025“ – datum v textu je konec, začátek = den oznámení
    const firstDate = norm.search(/\d{1,2}\.\d{1,2}\.\d{4}/);
    if (firstDate > 0 && /obnoven/i.test(norm.slice(0, firstDate))) tm = { start: `${posted}T00:00`, end: tm.end };
    const end = tm.end;
    if (end <= nowLocal) continue;
    const where = /Lobeč/i.test(title + text) ? "Lobeček" : /Cukrovar/i.test(title + text) ? "sídliště U Cukrovaru" : null;
    out.push({
      uid: `mbpk:${id}`,
      provider: "mbpk",
      src: "mbpk",
      utility: "teplo",
      subUtility: /TUV|teplé vody/i.test(title + text) && !/vytápění|tepelné energie/i.test(text) ? "tepla-voda" : "teplo",
      kind: /havári|poruch/i.test(title + text) ? "porucha" : "planovana",
      status: tm.start <= nowLocal ? "probiha" : "planovana",
      place: [where, "Kralupy nad Vltavou"].filter(Boolean).join(" · "),
      obec: "Kralupy nad Vltavou",
      castObce: where === "Lobeček" ? "Lobeček" : null,
      mestskaCast: null,
      streets: [],
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start: tm.start,
      endEst: end,
      relief: null,
      description: cutText([title, text].join(" – "), 400),
      company: "Městský bytový podnik Kralupy",
      sourceUrl: MBPK_URL,
      geoQuery: where === "Lobeček" ? "Lobeček, Kralupy nad Vltavou" : "Kralupy nad Vltavou",
    });
  }
  return out;
}
export async function loadMbpKralupy(ctx = {}) {
  return locateByQuery(parseMbpKralupy(await fetchText(MBPK_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.mbpk, 1, ctx.geo);
}

// ---------- teplo: C-Energy Planá (Tábor, Sezimovo Ústí, Planá n. L.; průzkum 8. a 10. 12.) ----------
// Blok „Odstávky“ na stránce Teplo: <h4>Plánovaná odstávka dodávek tepla a teplé vody</h4><p>19. 7. (od 20.00 hod.) - 22. 7. 2026
// (do 14. 00 hod.)</p> a popis „… v lokalitách - Tábor, Sezimovo Ústí a Planá nad Lužnicí“. Jeden výpadek na každé město.
export const CENERGY_URL = "https://www.c-energy.cz/teplo";
export function parseCEnergy(html, nowLocal) {
  const h = String(html || "");
  const i = h.indexOf("<h2>Odstávky</h2>");
  if (i < 0) return [];
  const block = h.slice(i, h.indexOf("<h2>", i + 10) > 0 ? h.indexOf("<h2>", i + 10) : i + 6000);
  const out = [];
  for (const m of block.matchAll(/<h4>([\s\S]*?)<\/h4>\s*<p>([\s\S]*?)<\/p>/g)) {
    const title = cellText(m[1]).replace(/\s+/g, " ").trim();
    const when = cellText(m[2]).replace(/\s+/g, " ").replace(/(\d{1,2})\.\s+(\d{2})\s*hod/g, "$1.$2 hod").trim();
    // „19. 7. (od 20.00 hod.) - 22. 7. 2026 (do 14.00 hod.)“
    const r = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})?\s*(?:\(od\s*(\d{1,2})[.:](\d{2})\s*hod\.?\))?\s*[-–]\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*(?:\(do\s*(\d{1,2})[.:](\d{2})\s*hod\.?\))?/.exec(when);
    if (!r) continue;
    const y2 = r[8];
    const y1 = r[3] || y2;
    const start = `${y1}-${pad2(r[2])}-${pad2(r[1])}T${r[4] ? `${pad2(r[4])}:${r[5]}` : "00:00"}`;
    const endEst = `${y2}-${pad2(r[7])}-${pad2(r[6])}T${r[9] ? `${pad2(r[9])}:${r[10]}` : "23:59"}`;
    if (endEst <= nowLocal) continue;
    const desc = cellText((/<p class="cFiles__desc">([\s\S]*?)<\/p>/.exec(block.slice(m.index)) || [])[1] || "").replace(/\s+/g, " ").trim();
    const lok = (/lokalit\S*\s*[-–:]?\s*(.+?)\.?$/.exec(desc) || [])[1] || "Tábor";
    const towns = lok.split(/\s*,\s*|\s+a\s+/).map((x) => x.trim()).filter((x) => /^\p{Lu}/u.test(x));
    for (const obec of towns) {
      out.push({
        uid: `cenergy:${start.slice(0, 10)}:${hashKey(obec)}`,
        provider: "cenergy",
        src: "cenergy",
        utility: "teplo",
        subUtility: "teplo",
        kind: /havári|poruch/i.test(title) ? "porucha" : "planovana",
        status: start <= nowLocal ? "probiha" : "planovana",
        place: `celá soustava CZT · ${obec}`,
        obec,
        castObce: null,
        mestskaCast: null,
        streets: [],
        addressesCount: 0,
        addresses: [],
        lat: null,
        lon: null,
        start,
        endEst,
        relief: null,
        description: cutText([title, when, desc].filter(Boolean).join(" – "), 400),
        company: "C-Energy Planá",
        sourceUrl: CENERGY_URL,
        geoQuery: obec,
        geoNear: [49.38, 14.68],
      });
    }
  }
  return out;
}
export async function loadCEnergy(ctx = {}) {
  return locateByQuery(parseCEnergy(await fetchText(CENERGY_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.cenergy, 3, ctx.geo);
}

// ---------- teplo: Teplárna Otrokovice (Otrokovice, Zlín-Malenovice, Napajedla; průzkum 8. a 10. 12.) ----------
// WP REST, hlavně novinky; oznámení „Odstávka dodávky tepla v Otrokovicích – střed“: „Odstávka proběhne od středy 21.10.2026,
// 21:00 hodin, do čtvrtka 22.10.2026, 6:00 hodin.“ Seznam odběrných míst je jen v příloze. Text od „V případě Vašich dotazů“
// obsahuje kontakty zaměstnanců – neukládáme (ADR 0003). Zprávy o údržbě, kdy „dodávky … zůstanou zachovány“, nejsou výpadek.
export const TOT_URL = "https://www.tot.cz/wp-json/wp/v2/posts?per_page=10&_fields=id,date,link,title,content";
export function parseTot(posts, nowLocal) {
  const out = [];
  for (const p of Array.isArray(posts) ? posts : []) {
    const title = decode(p.title?.rendered || "").replace(/\s+/g, " ").trim();
    if (!/odstávk|přerušení dodáv|havári/i.test(title)) continue;
    const text = cellText(p.content?.rendered || "").replace(/\s+/g, " ").replace(/\s*V případě Vašich dotazů[\s\S]*$/i, "").trim();
    if (/zůstanou zachovány|nepocítí/i.test(text)) continue;
    const a = /\bod\s+(?:\p{L}+\s+)?(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}),?\s*(?:od\s*)?(\d{1,2})[:.](\d{2})/u.exec(text);
    const b = /\bdo\s+(?:\p{L}+\s+)?(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}),?\s*(?:do\s*)?(\d{1,2})[:.](\d{2})/u.exec(text);
    if (!a || !b) continue;
    const start = `${a[3]}-${pad2(a[2])}-${pad2(a[1])}T${pad2(a[4])}:${a[5]}`;
    const endEst = `${b[3]}-${pad2(b[2])}-${pad2(b[1])}T${pad2(b[4])}:${b[5]}`;
    if (endEst <= nowLocal || endEst <= start) continue;
    const part = (/v\s+Otrokovicích\s*[–-]\s*(.+)$/i.exec(title) || [])[1];
    out.push({
      uid: `tot:${p.id}`,
      provider: "tot",
      src: "tot",
      utility: "teplo",
      subUtility: /teplé vody/i.test(title) && !/tepla\b/i.test(title) ? "tepla-voda" : "teplo",
      kind: /havári|poruch/i.test(title) ? "porucha" : "planovana",
      status: start <= nowLocal ? "probiha" : "planovana",
      place: part ? `Otrokovice – ${part}` : "Otrokovice",
      obec: "Otrokovice",
      castObce: null,
      mestskaCast: null,
      streets: [],
      addressesCount: 0,
      addresses: [],
      lat: null,
      lon: null,
      start,
      endEst,
      relief: null,
      description: cutText(text.replace(/^Vážení zákazníci,?\s*/i, ""), 400),
      company: "Teplárna Otrokovice",
      sourceUrl: p.link || "https://www.tot.cz/aktuality/",
      geoQuery: "Otrokovice",
    });
  }
  return out;
}
export async function loadTot(ctx = {}) {
  return locateByQuery(parseTot(await fetchJson(TOT_URL, { timeoutMs: 15000 }), pragueLocalNow()), ctx.prev?.tot, 1, ctx.geo);
}

// ---------- registr zdrojů ----------

/**
 * Zdroje mimo mapu Veolie. every/offset v minutách (cron běží každé 2 minuty, takže
 * offset musí být sudý). load(ctx) -> Outage[].
 */
export const SOURCES = [
  { key: "vecr", name: "Veolia Energie (teplo)", nameEn: "Veolia Energie (heating)", utility: "teplo", providers: ["vecr", "ptas"], every: 10, offset: 2, load: loadVecr, url: VECR_WEB },
  { key: "bvk", name: "Brněnské vodárny a kanalizace", nameEn: "Brno water company (BVK)", utility: "voda", providers: ["bvk"], every: 6, offset: 2, load: loadBvk, url: BVK_WEB },
  { key: "ovak", name: "Ostravské vodárny a kanalizace", nameEn: "Ostrava water company (OVAK)", utility: "voda", providers: ["ovak"], every: 6, offset: 4, load: loadOvak, url: OVAK_WEB },
  { key: "vas", name: "Vodárenská akciová společnost", nameEn: "Vodárenská akciová společnost (VAS, water)", utility: "voda", providers: ["vas"], every: 10, offset: 6, load: loadVas, url: VAS_ORIGIN + "/odstavky-a-havarie" },
  { key: "smvak", name: "Severomoravské vodovody a kanalizace", nameEn: "North Moravian water company (SmVaK)", utility: "voda", providers: ["smvak"], every: 10, offset: 8, load: loadSmvak, url: SMVAK + "TroubleView.aspx" },
  { key: "pltep", name: "Plzeňská teplárenská", nameEn: "Plzeňská teplárenská (Pilsen heating)", utility: "teplo", providers: ["pltep"], every: 30, offset: 12, load: loadPltep, url: PLTEP_URL },
  { key: "distep", name: "DISTEP Frýdek-Místek (teplo a voda)", nameEn: "DISTEP Frýdek-Místek (heating and water)", utility: "teplo", providers: ["distep"], every: 30, offset: 0, load: loadDistep, url: "https://www.distep.cz/aktuality" },
  { key: "eop", name: "Elektrárny Opatovice (teplo)", nameEn: "EOP (Pardubice and Hradec Králové heating)", utility: "teplo", providers: ["eop"], every: 30, offset: 16, load: loadEop, url: EOP_URL },
  { key: "thhk", name: "Tepelné hospodářství Hradec Králové", nameEn: "THHK (Hradec Králové district heating)", utility: "teplo", providers: ["thhk"], every: 30, offset: 26, load: loadThhk, url: THHK_URL },
  { key: "etas", name: "Energetika Třinec (teplo)", nameEn: "Energetika Třinec (heating)", utility: "teplo", providers: ["etas"], every: 30, offset: 18, load: loadEtas, url: ETAS_URL },
  { key: "tb", name: "Teplárny Brno", nameEn: "Teplárny Brno (Brno heating)", utility: "teplo", providers: ["tb"], every: 30, offset: 20, load: loadTb, url: TB_URL },
  { key: "nzv", name: "Cisterny vodáren Veolie mimo Prahu", nameEn: "Veolia water tankers outside Prague", utility: "voda", providers: [], tankers: true, every: 6, offset: 2, load: loadNzv, url: "https://mapy.veoliavoda.cz/udalosti/" },
  { key: "khp", name: "Královéhradecká provozní", nameEn: "Hradec Králové water company (KHP)", utility: "voda", providers: ["khp"], every: 10, offset: 4, load: loadKhp, url: KHP_URL },
  { key: "cezt", name: "ČEZ Teplárenská", nameEn: "ČEZ Teplárenská (heating)", utility: "teplo", providers: ["cezt"], every: 30, offset: 24, load: loadCezTeplo, url: CEZT_URL },
  { key: "vyskov", name: "Vodovody a kanalizace Vyškov", nameEn: "Vyškov water company", utility: "voda", providers: ["vakvyskov"], every: 10, offset: 2, load: loadVyskov, url: VYSKOV_URL },
  { key: "rychnov", name: "Vodovody a kanalizace Rychnov nad Kněžnou", nameEn: "Rychnov nad Kněžnou water company", utility: "voda", providers: ["vakrk"], every: 20, offset: 8, load: loadRychnov, url: "https://vakrk.cz/" },
  { key: "nachod", name: "Vodovody a kanalizace Náchod", nameEn: "Náchod water company", utility: "voda", providers: ["vakna"], every: 10, offset: 6, load: loadNachod, url: NACHOD_URL },
  { key: "prerov", name: "Vodovody a kanalizace Přerov", nameEn: "Přerov water company", utility: "voda", providers: ["vakprerov"], every: 20, offset: 14, load: loadPrerov, url: PREROV_URL },
  { key: "kv", name: "Vodárny a kanalizace Karlovy Vary (VODAKVA)", nameEn: "Karlovy Vary water company (VODAKVA)", utility: "voda", providers: ["vodakva"], every: 10, offset: 6, load: loadKv, url: KV_WEB },
  { key: "hb", name: "Vodovody a kanalizace Havlíčkův Brod", nameEn: "Havlíčkův Brod water company", utility: "voda", providers: ["vakhb"], every: 20, offset: 16, load: loadHb, url: HB_URL },
  { key: "hod", name: "Vodovody a kanalizace Hodonín", nameEn: "Hodonín water company", utility: "voda", providers: ["vakhod"], every: 20, offset: 4, load: loadHodonin, url: HOD_URL },
  { key: "vakbr", name: "Vodovody a kanalizace Bruntál", nameEn: "Bruntál water company", utility: "voda", providers: ["vakbr"], every: 20, offset: 12, load: loadBruntal, url: VAKBR_URL },
  { key: "desky", name: "Úřední desky obcí (oznámení EG.D a ČEZ)", nameEn: "Municipal notice boards (EG.D and ČEZ notices)", utility: "elektrina", providers: ["egd"], every: 10, offset: 0, load: (ctx) => (ctx.desky ? locateAddresses(ctx.desky, ctx.prev?.desky, 10, ctx.geo) : ctx.prev?.desky || []), url: "https://data.gov.cz/datové-sady?typ=úřední-deska" },
  { key: "bv", name: "Vodovody a kanalizace Břeclav", nameEn: "Břeclav water company", utility: "voda", providers: ["vakbv"], every: 20, offset: 6, load: loadBv, url: "https://www.vak-bv.cz/" },
  { key: "pce", name: "Vodovody a kanalizace Pardubice", nameEn: "Pardubice water company", utility: "voda", providers: ["vakpce"], every: 10, offset: 2, load: loadPce, url: PCE_URL },
  { key: "spvs", name: "Šumperská provozní vodohospodářská", nameEn: "Šumperk water company (ŠPVS)", utility: "voda", providers: ["spvs"], every: 10, offset: 4, load: loadSpvs, url: SPVS_WEB },
  { key: "km", name: "Vodovody a kanalizace Kroměříž", nameEn: "Kroměříž water company", utility: "voda", providers: ["vakkm"], every: 10, offset: 8, load: loadKm, url: KM_URL },
  { key: "mb", name: "Vodovody a kanalizace Mladá Boleslav", nameEn: "Mladá Boleslav water company", utility: "voda", providers: ["vakmb"], every: 10, offset: 0, load: loadMb, url: MB_URL },
  // platforma „ramjet“ (Energie AG): data celého území na jedné stránce (průzkum 3. 12.)
  { key: "cevak", name: "ČEVAK (jižní Čechy)", nameEn: "ČEVAK (South Bohemia water)", utility: "voda", providers: ["cevak"], every: 20, offset: 10, load: ramjetLoader("cevak"), url: "https://www.cevak.cz/" },
  { key: "vakberoun", name: "VAK Beroun", nameEn: "Beroun water company", utility: "voda", providers: ["vakberoun"], every: 20, offset: 18, load: ramjetLoader("vakberoun"), url: "https://www.vakberoun.cz/" },
  { key: "svkuh", name: "Slovácké vodárny a kanalizace", nameEn: "Slovácko water company (Uherské Hradiště)", utility: "voda", providers: ["svkuh"], every: 20, offset: 0, load: loadSvkuh, url: SVKUH_WEB },
  { key: "energiekolin", name: "Energie AG Kolín (voda)", nameEn: "Energie AG Kolín (water)", utility: "voda", providers: ["energiekolin"], every: 30, offset: 8, load: ramjetLoader("energiekolin"), url: "https://www.energiekolin.cz/" },
  { key: "vschr", name: "Vodárenská společnost Chrudim", nameEn: "Chrudim water company", utility: "voda", providers: ["vschrudim"], every: 30, offset: 14, load: ramjetLoader("vschr"), url: "https://www.vschrudim.cz/" },
  { key: "aquaservis", name: "AQUA SERVIS (Rychnovsko, Dobrušsko)", nameEn: "AQUA SERVIS (Rychnov and Dobruška area water)", utility: "voda", providers: ["aquaservis"], every: 30, offset: 2, load: ramjetLoader("aquaservis"), url: "https://www.aquark.cz/" },
  { key: "vhos", name: "VHOS Moravská Třebová", nameEn: "VHOS Moravská Třebová water company", utility: "voda", providers: ["vhos"], every: 30, offset: 0, load: ramjetLoader("vhos"), url: "https://www.vhos.cz/" },
  // havárie vodáren Veolia mimo PVK – ve WFS nejsou (průzkum 8. 12.); plánované výluky dál z WFS
  { key: "svash", name: "Středočeské vodárny – havárie", nameEn: "Středočeské vodárny – water main failures", utility: "voda", providers: ["veolia-svas"], every: 10, offset: 0, load: loadSvasHavarie, url: SVAS_HAV_URL },
  { key: "vakjno", name: "VAK Jablonné nad Orlicí", nameEn: "VAK Jablonné nad Orlicí (water)", utility: "voda", providers: ["vakjno"], every: 20, offset: 4, load: loadVakJno, url: VAKJNO_URL },
  { key: "tsdb", name: "TSDB (vodovody jižně od Prahy)", nameEn: "TSDB (water, south of Prague)", utility: "voda", providers: ["tsdb"], every: 60, offset: 6, load: loadTsdb, url: TSDB_URL },
  { key: "tkopr", name: "TEPLO Kopřivnice", nameEn: "TEPLO Kopřivnice (heating)", utility: "teplo", providers: ["tkopr"], every: 60, offset: 48, load: loadTeploKoprivnice, url: "https://www.teplokoprivnice.cz/" },
  { key: "mbpk", name: "MěBP Kralupy n. Vlt. (teplo)", nameEn: "MěBP Kralupy nad Vltavou (heating)", utility: "teplo", providers: ["mbpk"], every: 60, offset: 54, load: loadMbpKralupy, url: MBPK_URL },
  { key: "cenergy", name: "C-Energy Planá (teplo Tábor)", nameEn: "C-Energy Planá (heating, Tábor)", utility: "teplo", providers: ["cenergy"], every: 60, offset: 28, load: loadCEnergy, url: CENERGY_URL },
  { key: "tot", name: "Teplárna Otrokovice", nameEn: "Teplárna Otrokovice (heating)", utility: "teplo", providers: ["tot"], every: 60, offset: 34, load: loadTot, url: "https://www.tot.cz/aktuality/" },
  { key: "scv1", name: "1. SčV – havárie", nameEn: "1. SčV – water main failures", utility: "voda", providers: ["veolia-scv"], every: 20, offset: 2, load: loadScv1Havarie, url: TIS_HAVARIE.scv1.url },
  { key: "vzh", name: "Vodárna Zlín – havárie", nameEn: "Vodárna Zlín – water main failures", utility: "voda", providers: ["veolia-vz"], every: 10, offset: 8, load: veoliaWebLoader("vzh"), url: VEOLIA_WEB.vzh.url },
  { key: "cevakweb", name: "ČEVAK – oznámení na stránkách obcí", nameEn: "ČEVAK – notices on municipality pages", utility: "voda", providers: ["cevak"], every: CEVAK_EVERY, offset: 4, load: loadCevakWeb, url: "https://www.cevak.cz/qf/cs/ramjet/moje-obec/seznam" },
  { key: "scvkweb", name: "SčVK – havárie a odstávky (web)", nameEn: "SčVK – failures and planned shutdowns (website)", utility: "voda", providers: ["scvk"], every: 10, offset: 6, load: loadScvkWeb, url: "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/" },
  { key: "smvh", name: "Středomoravská vodárenská – havárie", nameEn: "Středomoravská vodárenská – water main failures", utility: "voda", providers: ["veolia-movo"], every: 10, offset: 2, load: veoliaWebLoader("smvh"), url: VEOLIA_WEB.smvh.url },
  { key: "tprerov", name: "Teplo Přerov", nameEn: "Teplo Přerov (heating)", utility: "teplo", providers: ["tprerov"], every: 30, offset: 6, load: loadTprerov, url: "https://www.teploprerov.cz/poruchy-a-odstavky" },
  { key: "thmu", name: "Tepelné hospodářství města Ústí nad Labem", nameEn: "Ústí nad Labem district heating (THMÚ)", utility: "teplo", providers: ["thmu"], every: 30, offset: 0, load: loadThmu, url: THMU_URL },
  { key: "vhskh", name: "VHS Vrchlice-Maleč (Kutnohorsko)", nameEn: "Vrchlice-Maleč water company (Kutná Hora)", utility: "voda", providers: ["vhskh"], every: 20, offset: 4, load: loadVhskh, url: "https://vhskh.cz/" },
  { key: "vstab", name: "Vodárenská společnost Táborsko (oznámení ČEVAK)", nameEn: "Tábor water notices (ČEVAK)", utility: "voda", providers: ["cevak"], every: 30, offset: 6, load: loadVstab, url: VSTAB_URL },
  { key: "scvoda", name: "Středočeská voda (Brandýs, Lysá)", nameEn: "Středočeská voda (Brandýs, Lysá)", utility: "voda", providers: ["scvoda"], every: 30, offset: 10, load: loadScvoda, url: "https://www.stredoceskavoda.cz/" },
  { key: "mevakdk", name: "MěVaK Dvůr Králové nad Labem", nameEn: "Dvůr Králové water company", utility: "voda", providers: ["mevakdk"], every: 30, offset: 18, load: loadMevakdk, url: MEVAKDK_BASE },
  { key: "pelhr", name: "Pelhřimovská vodárenská", nameEn: "Pelhřimov water company", utility: "voda", providers: ["pelhr"], every: 30, offset: 24, load: loadPelhr, url: PELHR_BASE },
  { key: "vaktu", name: "Vodovody a kanalizace Trutnov", nameEn: "Trutnov water company", utility: "voda", providers: ["vaktu"], every: 20, offset: 14, load: loadVaktu, url: VAKTU_URL },
  { key: "vakjes", name: "Vodovody a kanalizace Jesenicka", nameEn: "Jeseník water company", utility: "voda", providers: ["vakjes"], every: 30, offset: 28, load: loadVakjes, url: VAKJES_URL },
  { key: "aqua", name: "Aquaconsult (obce u Prahy)", nameEn: "Aquaconsult (villages near Prague)", utility: "voda", providers: ["aquaconsult"], every: 30, offset: 12, load: loadAquaconsult, url: "https://aquaconsult.cz/aktuality/" },
  { key: "cezlds", name: "ČEZ ESCO – lokální distribuční soustavy", nameEn: "ČEZ ESCO – local distribution systems", utility: "elektrina", providers: ["cezlds"], every: 60, offset: 32, load: loadCezLds, url: CEZLDS_URL },
  { key: "sateza", name: "SATEZA (teplo Šumperk, Jeseník)", nameEn: "SATEZA (heating, Šumperk and Jeseník)", utility: "teplo", providers: ["sateza"], every: 60, offset: 46, load: loadSateza, url: "https://www.sateza.cz/aktuality/" },
  { key: "tts", name: "TTS energo Třebíč", nameEn: "TTS energo Třebíč (heating)", utility: "teplo", providers: ["tts"], every: 60, offset: 16, load: loadTts, url: "https://www.ttsenergo.cz/home/aktuality/" },
  { key: "epribram", name: "Energo Příbram (teplo)", nameEn: "Energo Příbram (heating)", utility: "teplo", providers: ["epribram"], every: 60, offset: 38, load: loadEnergoPribram, url: "https://energopribram.cz/rubrika/aktuality/" },
  // průzkum 7. 12. (docs/zdroje.md)
  // CHEVAK (voda, Cheb): web neodpovídá IP adresám Cloudflare (429/403) – stránku posílá vlastní server (relay, ADR 0040)
  { key: "chevak", name: "CHEVAK Cheb", nameEn: "CHEVAK Cheb (water)", utility: "voda", providers: ["chevak"], every: 10, offset: 4, load: loadChevak, url: CHEVAK_URL },
  { key: "vaknb", name: "Vodovody a kanalizace Nymburk", nameEn: "Nymburk water company", utility: "voda", providers: ["vaknb"], every: 30, offset: 22, load: loadVaknb, url: VAKNB_URL },
  { key: "jkot", name: "Jihlavské kotelny (teplo)", nameEn: "Jihlavské kotelny (heating)", utility: "teplo", providers: ["jkot"], every: 60, offset: 26, load: loadJkot, url: "https://www.jihlavskekotelny.cz/odstavky" },
  // PPD (plyn, Praha): z Workeru požadavky visí do timeoutu – seznam a detaily posílá vlastní server (relay, ADR 0040)
  { key: "ppd", name: "Pražská plynárenská Distribuce (plyn)", nameEn: "Pražská plynárenská Distribuce (gas, Prague)", utility: "plyn", providers: ["ppd"], every: 10, offset: 6, load: loadPpd, url: PPD_URL },
  { key: "cez", name: "ČEZ Distribuce (elektřina)", nameEn: "ČEZ Distribuce (power)", utility: "elektrina", providers: ["cezd"], every: 2, offset: 0, load: loadCez, url: CEZ_PLANNED_WEB },
  { key: "pre", name: "PREdistribuce (elektřina)", nameEn: "PREdistribuce (power, Prague)", utility: "elektrina", providers: ["pre"], every: 30, offset: 4, load: loadPre, url: PRE_URL },
];

/** Plánované odstávky: po konci zmizí (zdroj je maže se zpožděním), po začátku „probíhá“. */
export function refreshStatus(list, nowLocal) {
  return list.filter((o) => {
    if (!o.start) return true;
    if (o.kind !== "planovana") {
      // havárie ohlášená dopředu (VAS) je do začátku „plánovaná“, pak probíhá až do zmizení
      if (o.start > nowLocal) o.status = "planovana";
      else if (o.status === "planovana") o.status = "probiha";
      return true;
    }
    if (o.endEst && o.endEst <= nowLocal) return false;
    o.status = o.start <= nowLocal ? "probiha" : "planovana";
    return true;
  });
}

const pragueLocalNow = () => pragueNow(new Date());

/** Má se zdroj v tomto běhu cronu stáhnout? */
export const CATCHUP_PER_RUN = 8;
/** Zdroje mimo svůj rozvrh, které je potřeba dohnat, a ty z nich, které smí běžet v tomto běhu. */
export function catchUpPlan(minute, prev, sources = SOURCES) {
  const regular = (src) => minute % src.every === src.offset % src.every;
  const behind = sources.filter((src) => !regular(src) && isDue(src, minute, prev?.meta?.[src.key]) && !(prev?.meta?.[src.key] && !prev.meta[src.key].ok));
  const start = behind.length ? (Math.floor(minute / 2) * CATCHUP_PER_RUN) % behind.length : 0;
  const allowed = new Set([...behind, ...behind].slice(start, start + Math.min(CATCHUP_PER_RUN, behind.length)).map((x) => x.key));
  return { behind, allowed };
}
export function isDue(src, minute, prevMeta, now = Date.now()) {
  if (!prevMeta?.fetchedAt) return true;
  if (now - Date.parse(prevMeta.fetchedAt) > src.every * 2 * 60 * 1000) return true; // dlouho nestaženo
  return minute % src.every === src.offset % src.every;
}

/**
 * Stáhne zdroje, které jsou na řadě; ostatní převezme z minulého stavu (prev = data.extra ze snapshotu).
 * Vrací {outages, meta: {[key]: {ok, fetchedAt, count, error?, reused?}}}.
 */
export async function loadSources({ minute = new Date().getUTCMinutes(), prev = null, force = false, ctx = {}, geoBudget = 12 } = {}) {
  ctx = { geo: { left: geoBudget }, ...ctx };
  const meta = {};
  const outages = [];
  const tankers = [];
  const nowLocal = pragueLocalNow();
  // dohánění (bez minulého stavu nebo dlouho nestaženo): nejvýš CATCHUP_PER_RUN zdrojů mimo jejich rozvrh za běh, střídavě
  // podle minuty – po ztrátě snapshotu by jinak byly na řadě všechny (63) najednou (review 14. 12.)
  const { behind, allowed } = force ? { behind: [], allowed: new Set() } : catchUpPlan(minute, prev);
  await Promise.all(
    SOURCES.map(async (src) => {
      const prevMeta = prev?.meta?.[src.key];
      if (behind.includes(src) && !allowed.has(src.key)) {
        const prevList0 = ((src.tankers ? prev?.tankers : [...(prev?.outages || []), ...(prev?.merged || [])]) || []).filter((o) => o.src === src.key);
        meta[src.key] = prevMeta ? { ...prevMeta, reused: true, deferred: true } : { ok: false, pending: true, error: "čeká na první načtení", name: src.name, url: src.url };
        (src.tankers ? tankers : outages).push(...(src.tankers ? prevList0 : refreshStatus(prevList0, nowLocal)));
        return;
      }
      // merged = položky skryté jako kopie mapy Veolie (mergeDuplicates v data.js) – pořád patří ke zdroji
      const prevList = ((src.tankers ? prev?.tankers : [...(prev?.outages || []), ...(prev?.merged || [])]) || []).filter((o) => o.src === src.key);
      const target = src.tankers ? tankers : outages;
      const fix = (list) => (src.tankers ? list : refreshStatus(list, nowLocal));
      if (!force && prevMeta?.ok && !isDue(src, minute, prevMeta)) {
        meta[src.key] = { ...prevMeta, reused: true };
        target.push(...fix(prevList));
        return;
      }
      // po chybě (timeout, 429) zkusit znovu až po intervalu zdroje, ne v každém běhu – jinak cron čeká na timeout
      // a provozovatele zahlcujeme (7. 12.: PPD +15 s na běh, CHEVAK 429)
      if (!force && prevMeta && !prevMeta.ok && prevMeta.triedAt && Date.now() - Date.parse(prevMeta.triedAt) < Math.max(src.every, 10) * 60000) {
        meta[src.key] = { ...prevMeta, reused: true };
        target.push(...fix(prevList));
        return;
      }
      try {
        const list = fix(await src.load({ ...ctx, prev: { [src.key]: prevList } }));
        list.forEach((o) => (o.src = src.key));
        const at = new Date().toISOString();
        // kdy zdroj naposledy něco hlásil – tichý rozbitý parser (stále 0) je pak vidět na /zdroje a v /api/health
        meta[src.key] = { ok: true, fetchedAt: at, count: list.length, name: src.name, url: src.url, lastNonEmpty: list.length ? at : prevMeta?.lastNonEmpty || null };
        target.push(...list);
      } catch (err) {
        // nepovedlo se – necháme minulá data (pokud jsou), ať výpadky „neskončí“ kvůli chybě zdroje
        meta[src.key] = { ok: false, error: String(err.message || err), name: src.name, url: src.url, triedAt: new Date().toISOString(), fetchedAt: prevMeta?.fetchedAt || null, lastNonEmpty: prevMeta?.lastNonEmpty || null };
        target.push(...prevList);
        console.log(JSON.stringify({ source: src.key, error: meta[src.key].error }));
      }
    }),
  );
  const g = ctx.geo;
  if (g?.fail || g?.left < 0) console.log(JSON.stringify({ geo: { budget: geoBudget, left: Math.max(0, g.left), fail: g.fail || 0, err: g.err } }));
  return { outages: dedupeByUid(outages), tankers, meta };
}

/** Stejný výpadek ze dvou zdrojů (odstávka ČEZ z úřední desky i z bezstavy.cz má stejné uid) jen jednou –
 *  přednost má zdroj s přesnými adresami, úřední deska je až poslední možnost. */
export function dedupeByUid(list) {
  const best = new Map();
  for (const o of list) {
    if (!o.uid) continue;
    const had = best.get(o.uid);
    if (!had || (had.src === "desky" && o.src !== "desky")) best.set(o.uid, o);
  }
  return list.filter((o) => !o.uid || best.get(o.uid) === o);
}
