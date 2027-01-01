// Data z veřejného WFS za mapou havárií a výluk Veolie (mapy.veoliavoda.cz).
// Pozor: jejich WAF odmítá CQL_FILTER, standardní OGC <Filter> projde.

import { fetchJson } from "./http.js";

const WFS = "https://mapy.veoliavoda.cz/geom/wfs";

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
  const [, d, mo, y, h = "0", mi = "00"] = m;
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
export const eventsUrl = (zdroje = ZDROJE) => wfsUrl("ppu_pu_om", zdroje.length > 1 ? `<Or>${zdroje.map((z) => eq("zdroj", z)).join("")}</Or>` : eq("zdroj", zdroje[0]));

/**
 * relay: kopie odpovědi WFS z vlastního serveru (ADR 0040), použije se jen když přímé stažení selže
 * (mapa Veolie neodpovídá IP adresám Cloudflare). Starší než RELAY_FRESH = selhání jako dřív.
 */
export const RELAY_FRESH = 20 * 60 * 1000;
export async function viaRelay(direct, relay, key, now = Date.now(), field = "json") {
  try {
    return await direct();
  } catch (e) {
    const r = relay?.[key];
    if (!r?.[field] || !(now - Date.parse(r.at) <= RELAY_FRESH)) throw e;
    console.log(JSON.stringify({ relay: key, at: r.at, direct: String(e?.message || e) }));
    return r[field];
  }
}

function joinRelay(err, zdroje, relay, now = Date.now()) {
  const parts = zdroje.map((z) => relay?.[`wfs-${z.toLowerCase()}`]);
  if (!parts.every((r) => Array.isArray(r?.json?.features) && now - Date.parse(r.at) <= RELAY_FRESH)) throw err;
  console.log(JSON.stringify({ relay: "wfs-other", at: parts.map((r) => r.at).sort()[0], direct: String(err?.message || err) }));
  return { features: parts.flatMap((r) => r.json.features) };
}

export async function loadEvents(zdroje = ZDROJE, relay = null) {
  const direct = () => fetchJson(eventsUrl(zdroje), { timeoutMs: 25000 });
  // víc vodáren: z relay jen když jsou čerstvé všechny (chybějící vodárna by jinak vypadala, že nic nemá)
  const gj = zdroje.length === 1 ? await viaRelay(direct, relay, `wfs-${zdroje[0].toLowerCase()}`) : await direct().catch((e) => joinRelay(e, zdroje, relay));
  return parseEventFeatures(gj?.features || []);
}

export const extraWfsUrl = (x) => `${x.base}?${new URLSearchParams({ service: "WFS", version: "1.0.0", request: "GetFeature", typeName: x.typeName, outputFormat: "json" })}`;

/** Vodárny na vlastních serverech (SčVK, Vodárna Plzeň) – co jde stáhnout, to vrátí. */
export async function loadExtraEvents(relay = null) {
  const results = await Promise.allSettled(
    EXTRA_WFS.map(async (x) => {
      const gj = await viaRelay(() => fetchJson(extraWfsUrl(x), { timeoutMs: 20000 }), relay, `wfs-${x.zdroj.toLowerCase()}`);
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

function addrFromFeature(f) {
  const p = f.properties || {};
  const [lon, lat] = f.geometry.coordinates;
  return { nazev: p.nazev, cp: p.cp, co: p.co, kodUlice: p.kod_ulice, lat, lon };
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
