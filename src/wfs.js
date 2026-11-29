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
 * Načte všechny aktuální i plánované události PVK a seskupí je podle id.
 * Každá událost má centroid, případně polygon a seznam dotčených adres se souřadnicemi.
 */
export async function loadEvents() {
  const gj = await fetchJson(wfsUrl("ppu_pu_om", eq("zdroj", "PVK")), { timeoutMs: 20000 });
  const events = new Map();

  for (const f of gj.features || []) {
    const p = f.properties || {};
    const id = String(p.id ?? p.hlasenka ?? f.id);
    let ev = events.get(id);
    if (!ev) {
      ev = {
        id,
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
        if (!ev.addresses.some((a) => a.adresa === p.adresa)) {
          ev.addresses.push({ adresa: p.adresa, lat, lon });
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
    if (!ev.centroid && ev.addresses.length) {
      const lat = ev.addresses.reduce((s, a) => s + a.lat, 0) / ev.addresses.length;
      const lon = ev.addresses.reduce((s, a) => s + a.lon, 0) / ev.addresses.length;
      ev.centroid = [lat, lon];
    }
    ev.addresses.sort((a, b) => a.adresa.localeCompare(b.adresa, "cs", { numeric: true }));
  }
  list.sort((a, b) => (a.kind === b.kind ? (a.start || "").localeCompare(b.start || "") : a.kind === "probiha" ? -1 : 1));
  return list;
}

/** Aktuální pražský čas ve tvaru "YYYY-MM-DDTHH:MM" (stejný formát jako start/end). */
export function pragueNow(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Prague",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/**
 * Vyřadí události, které už podle plánovaného konce dávno skončily
 * (WFS v nich občas nechává staré záznamy). graceHours = tolerance po konci.
 */
export function filterCurrentEvents(events, now = new Date(), graceHours = 3) {
  const limit = pragueNow(new Date(now.getTime() - graceHours * 3600 * 1000));
  return events.filter((ev) => !ev.end || ev.end >= limit);
}

const PRAHA = like("nazev", "*, Praha");

function addrFromFeature(f) {
  const p = f.properties || {};
  const [lon, lat] = f.geometry.coordinates;
  return { nazev: p.nazev, cp: p.cp, co: p.co, kodUlice: p.kod_ulice, lat, lon };
}

/**
 * Našeptávač adres. Dotaz "Bellušova 50" -> adresy začínající "Bellušova 50",
 * dotaz "Belluš" -> adresy začínající "Belluš".
 */
export async function searchAddresses(q, limit = 15) {
  const query = q.trim().replace(/\s+/g, " ");
  if (query.length < 3) return [];
  // Hledáme v názvu "Ulice ČO, Praha". Porovnání je citlivé na velikost písmen,
  // proto první písmeno zvětšíme (názvy ulic začínají velkým).
  const pattern = query.charAt(0).toUpperCase() + query.slice(1);
  // vrstva adres pokrývá celou Veolii v ČR (Brno, Plzeň…), proto jen Praha
  const gj = await fetchJson(wfsUrl("c_adresa", `<And>${like("nazev", likeEscape(pattern) + "*")}${PRAHA}</And>`, limit * 4));
  const seen = new Set();
  const out = [];
  for (const f of gj.features || []) {
    const a = addrFromFeature(f);
    if (!a.nazev || seen.has(a.nazev)) continue;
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
