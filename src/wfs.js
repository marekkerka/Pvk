// Data z veřejného WFS za mapou havárií a výluk Veolie (mapy.veoliavoda.cz).
// Pozor: jejich WAF odmítá CQL_FILTER, standardní OGC <Filter> projde.

import { fetchJson } from "./http.js";

const WFS = "https://mapy.veoliavoda.cz/geom/wfs";

/*
 * Jistič mapy Veolie pro požadavky návštěvníků (ADR 0046): výběr adresy, „Moje poloha“ a našeptávač na mapu
 * nesmějí čekat. Dotaz má krátký limit a po chybě se mapa v tomto isolate 5 minut vůbec neptá – při výpadku
 * od 22. 12. čekal každý výběr adresy 15 s (pak 4 s). Cron (stahování výpadků) jistič nepoužívá.
 */
export const VISITOR_TIMEOUT_MS = 1500;
const BREAK_MS = 5 * 60 * 1000;
let downUntil = 0;
/** Smí se teď návštěvnický požadavek ptát mapy Veolie? */
export const veoliaUp = (now = Date.now()) => now >= downUntil;
export function veoliaTrip(now = Date.now()) {
  downUntil = now + BREAK_MS;
}
export function veoliaReset() {
  downUntil = 0;
}
async function visitorFetch(url, timeoutMs = VISITOR_TIMEOUT_MS, fetcher = fetchJson) {
  if (!veoliaUp()) throw new Error("mapa Veolie: jistič (nedávno neodpověděla)");
  try {
    return await fetcher(url, { timeoutMs });
  } catch (err) {
    veoliaTrip();
    throw err;
  }
}

function xmlEscape(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Escapuje hodnotu pro PropertyIsLike (wildCard="*" singleChar="?" escape="!"). */
function likeEscape(s) {
  return String(s).replace(/[!*?]/g, (c) => "!" + c);
}

const eq = (prop, val) =>
  `<PropertyIsEqualTo><PropertyName>${prop}</PropertyName><Literal>${xmlEscape(val)}</Literal></PropertyIsEqualTo>`;
const like = (prop, pattern) =>
  `<PropertyIsLike wildCard="*" singleChar="?" escape="!"><PropertyName>${prop}</PropertyName><Literal>${xmlEscape(pattern)}</Literal></PropertyIsLike>`;

function wfsUrl(typeName, filter, maxFeatures) {
  const p = new URLSearchParams({
    service: "WFS",
    version: "1.0.0",
    request: "GetFeature",
    typeName,
    outputFormat: "json",
  });
  if (filter) p.set("FILTER", `<Filter>${filter}</Filter>`);
  if (maxFeatures) p.set("maxFeatures", String(maxFeatures));
  return `${WFS}?${p}`;
}

/**
 * Dotaz do vrstvy adres (Praha): všechny adresy daných ulic – pro seznam dotčených adres havárie PVK.
 * Čísla popisná do dotazu nedáváme (dlouhou URL odmítne WAF), vybírají se až z odpovědi.
 */
export function addressLayerUrl(streets) {
  const list = streets.slice(0, 12).map((x) => like("nazev", likeEscape(x) + " *, Praha"));
  return wfsUrl("c_adresa", list.length > 1 ? `<Or>${list.join("")}</Or>` : list[0], 4000);
}

/** "26.11.2026 22:00" -> ISO v pražském čase (bez převodu zón, jen normalizace). */
function parseCzDate(s) {
  if (!s) return null;
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s.trim());
  if (!m) return null;
  const [, d, mo, y, h = "0", mi = "0"] = m;
  return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}T${h.padStart(2, "0")}:${mi}`;
}

function eventKind(p) {
  if (p.typ_udalosti === "2010") return "zakal";
  if (p.typ_udalosti === "2020") return "nepitna";
  if (p.typ === "Prip") return "planovana";
  return "probiha";
}

/**
 * Provozovatelé, jejichž havárie a výluky jsou na mapě Veolie (pole `zdroj` ve WFS).
 * PVK = Pražské vodovody a kanalizace; ostatní kódy jsou další vodárny skupiny Veolia.
 */
export const ZDROJE = ["PVK", "SCV", "SVAS", "VODASOK", "PRIBRAM", "VZ", "VOSROK", "RAVOS", "MOVO", "KHP"];

/**
 * Vodárny s vlastním serverem stejného typu (schéma Veolie, názvy polí VELKÝMI písmeny).
 * Vrstva PPU_PU_OM jde stáhnout celá, bez filtru.
 */
export const EXTRA_WFS = [
  { zdroj: "SCVK", base: "https://uap.scvk.cz/geom/wfs", typeName: "PPU_PU_OM", web: "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/" },
  { zdroj: "VP", base: "https://mapy.vodarna.cz/geom/wfs", typeName: "PPU_PU_OM", web: "https://www.vodarna.cz/havarie/" },
];
/**
 * Stabilní klíč události: `id` ve WFS se při každém přegenerování mění (stejně jako hId na pvk.cz),
 * číslo hlášenky zůstává. Bez hlášenky (vzácně) záložně id.
 */
export const veoliaKey = (ev) => (ev.hlasenka ? `h${ev.hlasenka}` : `id${ev.id}`);
export const zdrojUrl = (z) => EXTRA_WFS.find((x) => x.zdroj === z)?.web || `https://mapy.veoliavoda.cz/udalosti/?branch=${encodeURIComponent(z)}`;

/**
 * Načte všechny aktuální i plánované události všech provozovatelů a seskupí je podle id.
 * Každá událost má centroid, případně polygon a seznam dotčených adres se souřadnicemi.
 */
export async function loadEvents(zdroje = ZDROJE) {
  const filter = zdroje.length > 1 ? `<Or>${zdroje.map((z) => eq("zdroj", z)).join("")}</Or>` : eq("zdroj", zdroje[0]);
  const gj = await fetchJson(wfsUrl("ppu_pu_om", filter), { timeoutMs: 25000 });
  return parseEventFeatures(gj.features || []);
}

/** Vodárny na vlastních serverech (SčVK, Vodárna Plzeň) – co jde stáhnout, to vrátí. */
export async function loadExtraEvents() {
  const results = await Promise.allSettled(
    EXTRA_WFS.map(async (x) => {
      const p = new URLSearchParams({ service: "WFS", version: "1.0.0", request: "GetFeature", typeName: x.typeName, outputFormat: "json" });
      const gj = await fetchJson(`${x.base}?${p}`, { timeoutMs: 20000 });
      if (!Array.isArray(gj?.features)) throw new Error("odpověď bez features"); // chyba serveru, ne prázdný seznam
      // názvy polí velkými písmeny -> malá (stejné schéma jako Veolie); zdroj doplníme, kdyby chyběl
      const feats = (gj.features || []).map((f) => ({
        ...f,
        properties: Object.fromEntries(Object.entries({ ZDROJ: x.zdroj, ...(f.properties || {}) }).map(([k, v]) => [k.toLowerCase(), v])),
      }));
      return parseEventFeatures(feats);
    }),
  );
  results.forEach((r, i) => r.status === "rejected" && console.log(JSON.stringify({ source: EXTRA_WFS[i].zdroj, error: String(r.reason?.message || r.reason) })));
  if (results.every((r) => r.status === "rejected")) throw results[0].reason;
  const list = results.filter((r) => r.status === "fulfilled").flatMap((r) => r.value);
  // které servery se nenačetly (upozornění pak jejich výpadky „neukončí“)
  list.failed = EXTRA_WFS.filter((_, i) => results[i].status === "rejected").map((x) => x.zdroj);
  return list;
}

// jeden collator pro všechna řazení (localeCompare s volbami ho vytváří při každém volání)
const COLLATOR = new Intl.Collator("cs", { numeric: true });

/** Featury vrstvy ppu_pu_om -> události seskupené podle id (centroid, polygony, adresy). */
export function parseEventFeatures(features) {
  const events = new Map();

  for (const f of features) {
    const p = f.properties || {};
    const id = String(p.id ?? p.hlasenka ?? f.id);
    let ev = events.get(id);
    if (!ev) {
      ev = {
        id,
        zdroj: p.zdroj || null,
        hlasenka: p.hlasenka || null,
        kind: eventKind(p),
        start: parseCzDate(p.datum_zahajeni),
        end: parseCzDate(p.datum_ukonceni),
        startText: p.datum_zahajeni_text || p.datum_zahajeni || null,
        endText: p.datum_ukonceni || null,
        nzv: p.nzasobovani === 1 || p.nzasobovani_text === "Ano",
        centroid: null,
        polygons: [],
        addresses: [],
      };
      events.set(id, ev);
    }

    const g = f.geometry;
    if (!g) continue;
    if (g.type === "Point") {
      const [lon, lat] = g.coordinates;
      if (p.format === "C") {
        ev.centroid = [lat, lon];
      } else if (p.adresa) {
        // množina místo hledání v poli – událost může mít přes tisíc adres
        const seen = (ev._seen ||= new Set());
        if (!seen.has(p.adresa)) {
          seen.add(p.adresa);
          ev.addresses.push({ adresa: p.adresa, lat, lon });
        }
      } else {
        // dotčený bod bez textové adresy (MOVO, VZ…): párujeme podle vzdálenosti (ev.points)
        const seen = (ev._seenPt ||= new Set());
        const k = `${lat},${lon}`;
        if (!seen.has(k)) {
          seen.add(k);
          (ev.points ||= []).push({ lat, lon });
        }
      }
    } else if (g.type === "Polygon") {
      ev.polygons.push(g.coordinates.map((ring) => ring.map(([lon, lat]) => [lat, lon])));
    } else if (g.type === "MultiPolygon") {
      for (const poly of g.coordinates) {
        ev.polygons.push(poly.map((ring) => ring.map(([lon, lat]) => [lat, lon])));
      }
    }
  }

  const list = [...events.values()];
  for (const ev of list) {
    const pts = ev.addresses.length ? ev.addresses : ev.points || [];
    if (!ev.centroid && pts.length) {
      const lat = pts.reduce((s, a) => s + a.lat, 0) / pts.length;
      const lon = pts.reduce((s, a) => s + a.lon, 0) / pts.length;
      ev.centroid = [lat, lon];
    }
    delete ev._seen;
    delete ev._seenPt;
    ev.addresses.sort((a, b) => COLLATOR.compare(a.adresa, b.adresa));
  }
  list.sort((a, b) => (a.kind === b.kind ? (a.start || "").localeCompare(b.start || "") : a.kind === "probiha" ? -1 : 1));
  return list;
}

/** Aktuální pražský čas ve tvaru "YYYY-MM-DDTHH:MM" (stejný formát jako start/end). */
let PRAGUE_FMT = null;
export function pragueNow(date = new Date()) {
  PRAGUE_FMT ||= new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(PRAGUE_FMT.formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/**
 * Vyřadí události, které už podle plánovaného konce dávno skončily
 * (WFS v nich občas nechává staré záznamy). graceHours = tolerance po konci.
 */
export function filterCurrentEvents(events, now = new Date(), graceHours = 3) {
  const limit = pragueNow(new Date(now.getTime() - graceHours * 3600 * 1000));
  // bez konce: jen do 21 dní od začátku (mapa Veolie drží i roky staré záznamy bez data ukončení)
  const staleNoEnd = pragueNow(new Date(now.getTime() - 21 * 86400 * 1000));
  // víceletý záznam (Příbram, Čs. armády: 14. 10. 2025 – 9. 11. 2028) není výpadek, spíš dlouhodobé omezení nebo neuzavřená
  // událost – začátek i konec víc než 90 dní od dneška = skrýt (ADR 0034)
  const longAgo = pragueNow(new Date(now.getTime() - 90 * 86400 * 1000));
  const farAhead = pragueNow(new Date(now.getTime() + 90 * 86400 * 1000));
  return events.filter((ev) => (ev.end ? ev.end >= limit && !(ev.start && ev.start < longAgo && ev.end > farAhead) : !ev.start || ev.start >= staleNoEnd));
}

const PRAHA = like("nazev", "*, Praha");

function addrFromFeature(f) {
  const p = f.properties || {};
  const [lon, lat] = f.geometry.coordinates;
  return { nazev: p.nazev, cp: p.cp, co: p.co, kodUlice: p.kod_ulice, lat, lon };
}

/**
 * Varianty dotazu s velkým i malým prvním písmenem u prvních dvou slov.
 * WFS porovnává citlivě na velikost písmen (matchCase nepodporuje) a názvy ulic
 * začínají velkým („Dykova“) i malým písmenem („nábřeží Edvarda Beneše“, „náměstí Míru“),
 * druhé slovo taky („U Santošky“ × „Na vršku“). Nejvýš 4 varianty – delší URL odmítá WAF.
 */
export function caseVariants(query) {
  const words = query.split(" ");
  const idx = words.map((w, i) => (/^\p{L}/u.test(w) ? i : -1)).filter((i) => i >= 0).slice(0, 2);
  const out = new Set();
  for (let mask = 0; mask < 1 << idx.length; mask++) {
    const w = [...words];
    idx.forEach((i, bit) => {
      const first = w[i].charAt(0);
      w[i] = (mask & (1 << bit) ? first.toUpperCase() : first.toLowerCase()) + w[i].slice(1);
    });
    out.add(w.join(" "));
  }
  return [...out];
}

/** „Dykova 1165/15“ (č.p./č.o. jako v tabulkách PVK) -> „Dykova 15“; názvy adres používají č.o. */
export function normalizeQuery(q) {
  return String(q || "")
    .trim()
    .replace(/,\s*Praha.*$/i, "")
    .replace(/\s+/g, " ")
    // „NÁBŘEŽÍ“ -> „nábřeží“ (varianty velikosti písmen řeší jen první písmeno)
    .replace(/\p{Lu}{2,}/gu, (w) => w.toLocaleLowerCase("cs"))
    .replace(/(\d+)\s*\/\s*(\d+[a-zA-Z]?)$/, "$2");
}

/**
 * Část dotazu pro WFS: od třetího slova s písmeny dál (např. „nábřeží edvarda | beneše 3“)
 * by velikost písmen neseděla, proto se useknou a dofiltrují až tady (bez ohledu na velikost).
 */
export function wfsPrefix(query) {
  const words = query.split(" ");
  let alpha = 0;
  for (let i = 0; i < words.length; i++) {
    if (/^\p{L}/u.test(words[i]) && ++alpha === 3) return { prefix: words.slice(0, i).join(" "), truncated: true };
  }
  return { prefix: query, truncated: false };
}

/**
 * Našeptávač adres. Dotaz "Bellušova 50" -> adresy začínající "Bellušova 50",
 * dotaz "belluš" -> adresy začínající "Belluš".
 */
export async function searchAddresses(q, limit = 15) {
  const query = normalizeQuery(q);
  if (query.length < 3) return [];
  const { prefix, truncated } = wfsPrefix(query);
  const variants = caseVariants(prefix).map((v) => like("nazev", likeEscape(v) + "*"));
  const nameFilter = variants.length > 1 ? `<Or>${variants.join("")}</Or>` : variants[0];
  // vrstva adres pokrývá celou Veolii v ČR (Brno, Plzeň…), proto jen Praha
  // náhrada našeptávače RÚIAN (návštěvník čeká) – krátký limit a jistič
  const gj = await visitorFetch(wfsUrl("c_adresa", `<And>${nameFilter}${PRAHA}</And>`, truncated ? 500 : limit * 4), 3000);
  const lower = query.toLocaleLowerCase("cs");
  const seen = new Set();
  const out = [];
  for (const f of gj.features || []) {
    const a = addrFromFeature(f);
    if (!a.nazev || seen.has(a.nazev)) continue;
    if (truncated && !a.nazev.toLocaleLowerCase("cs").startsWith(lower)) continue;
    seen.add(a.nazev);
    out.push(a);
  }
  out.sort((a, b) => a.nazev.localeCompare(b.nazev, "cs", { numeric: true }));
  return out.slice(0, limit);
}

/**
 * Najde souřadnice adresy z tabulky PVK, např. "P5, Hábova 1518/26", "Kejhova 2804/1"
 * nebo jen "Bellušova". Vrací null, když nic nenajde.
 */
export async function geocodePvkAddress(raw) {
  const s = String(raw || "")
    .replace(/^\s*(?:P|Praha)\s*\d+\s*,\s*/i, "")
    .replace(/,\s*Praha.*$/i, "")
    .trim();
  if (!s) return null;

  const m = /^(.+?)\s+(\d+)(?:\s*\/\s*(\d+[a-zA-Z]?))?$/.exec(s);
  let filter;
  if (m) {
    const [, street, cp, co] = m;
    filter = co
      ? `<And>${eq("cp", cp)}${like("nazev", likeEscape(street) + " " + likeEscape(co) + ", Praha")}</And>`
      : `<And>${eq("cp", cp)}${like("nazev", likeEscape(street) + " *, Praha")}</And>`;
  } else {
    filter = like("nazev", likeEscape(s) + " *, Praha");
  }

  const gj = await fetchJson(wfsUrl("c_adresa", filter, m ? 5 : 200));
  const feats = (gj.features || []).filter((f) => f.geometry && f.geometry.type === "Point");
  if (!feats.length) return null;
  if (m || feats.length === 1) {
    const a = addrFromFeature(feats[0]);
    return { lat: a.lat, lon: a.lon, exact: Boolean(m), matched: a.nazev };
  }
  // jen ulice -> střed všech jejích adres
  const pts = feats.map(addrFromFeature);
  return {
    lat: pts.reduce((x, a) => x + a.lat, 0) / pts.length,
    lon: pts.reduce((x, a) => x + a.lon, 0) / pts.length,
    exact: false,
    matched: s,
  };
}

/** Nejbližší adresa k poloze (do ~80 m) z adresní vrstvy Veolie, jinak null. */
export async function nearestAddress(lat, lon, fetcher) {
  const best = (await addressesNear(lat, lon, fetcher))[0];
  return best && best.dist <= 80 ? best : null;
}

/** Adresy z vrstvy Veolie v okolí bodu (~80 m), seřazené podle vzdálenosti. */
export async function addressesNear(lat, lon, fetcher = fetchJson) {
  const dLat = 0.0007;
  const dLon = 0.0011;
  const p = new URLSearchParams({
    service: "WFS",
    version: "1.0.0",
    request: "GetFeature",
    typeName: "c_adresa",
    outputFormat: "json",
    maxFeatures: "40",
    BBOX: `${lon - dLon},${lat - dLat},${lon + dLon},${lat + dLat}`,
  });
  // na odpověď čeká návštěvník (výběr adresy, „Moje poloha“) – krátký limit a jistič (ADR 0046)
  const gj = await visitorFetch(`${WFS}?${p}`, VISITOR_TIMEOUT_MS, fetcher);
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dist = (a) => {
    const x = rad(a.lon - lon) * Math.cos(rad((a.lat + lat) / 2));
    return Math.sqrt(x * x + rad(a.lat - lat) ** 2) * R;
  };
  return (gj.features || [])
    .filter((f) => f.geometry?.type === "Point")
    .map(addrFromFeature)
    .map((a) => ({ ...a, dist: dist(a) }))
    .sort((a, b) => a.dist - b.dist);
}
