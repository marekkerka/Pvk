export const USER_AGENT =
  "vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)";

// Požadavky ven v rámci isolate (cron je nuluje na začátku běhu): free plán dovolí 50 na jeden běh,
// zbytek rozpočtu dostane rozesílání upozornění (ADR 0014).
let SUBREQ = 0;
export const subrequests = () => SUBREQ;
export const resetSubrequests = () => (SUBREQ = 0);

/** finalUrl(u): adresa po přesměrování (HTML desky – relativní odkazy se skládají k ní, ne k původní adrese). */
export async function fetchText(url, { timeoutMs = 15000, accept = "text/html,application/json;q=0.9,*/*;q=0.8", headers = {}, method = "GET", body = undefined, finalUrl = null } = {}) {
  SUBREQ++;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      body,
      headers: { ...headers, "User-Agent": USER_AGENT, Accept: accept },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} pro ${url}`);
    if (finalUrl && res.url) finalUrl(res.url);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

// windows-1250 (starší české weby): bajty 0x80–0xFF -> Unicode (TextDecoder ho ve Workers nemusí umět)
const CP1250 = [8364,65533,8218,65533,8222,8230,8224,8225,65533,8240,352,8249,346,356,381,377,65533,8216,8217,8220,8221,8226,8211,8212,65533,8482,353,8250,347,357,382,378,160,711,728,321,164,260,166,167,168,169,350,171,172,173,174,379,176,177,731,322,180,181,182,183,184,261,351,187,317,733,318,380,340,193,194,258,196,313,262,199,268,201,280,203,282,205,206,270,272,323,327,211,212,336,214,215,344,366,218,368,220,221,354,223,341,225,226,259,228,314,263,231,269,233,281,235,283,237,238,271,273,324,328,243,244,337,246,247,345,367,250,369,252,253,355,729];
export function decodeCp1250(bytes) {
  let out = "";
  for (const b of new Uint8Array(bytes)) out += String.fromCharCode(b < 0x80 ? b : CP1250[b - 0x80]);
  return out;
}
/** Stránka v kódování windows-1250. */
export async function fetchCp1250(url, { timeoutMs = 15000 } = {}) {
  SUBREQ++;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    // gzip: VODAKVA (server ATS) nekomprimovanou odpověď nedokončí a spojení visí
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html", "Accept-Encoding": "gzip" }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} pro ${url}`);
    return decodeCp1250(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson(url, opts) {
  const text = await fetchText(url, opts);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Neplatná JSON odpověď z ${url}: ${text.slice(0, 120)}`);
  }
}

/** Spustí async funkce s omezenou souběžností a vrátí výsledky ve stejném pořadí. */
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}

// Pole, která prohlížeč nepotřebuje (zbytečně by zvětšovala data úvodní stránky a /api/data).
const DROP = new Set(["ruian", "geoQuery", "geoMiss", "geoV", "obecFix", "sourceUrl", "reportedOn", "detailed", "qt"]);
/** JSON pro prohlížeč: souřadnice a desetinná čísla na 5 míst (~1 m), bez interních polí. */
export function slimStringify(data) {
  return JSON.stringify(data, (k, v) => {
    if (DROP.has(k) && k !== "") return undefined;
    return typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1e5) / 1e5 : v;
  });
}

/**
 * Kompaktní tvar pro vlastní web (/api/data?compact=1 a data v HTML): adresy událostí jako
 * pole [adresa, lat, lon] místo objektů. Veřejné /api/data zůstává beze změny.
 */
export function compactForClient(data) {
  return {
    ...data,
    events: (data.events || []).map(({ addresses, ...ev }) => ({ ...ev, a: (addresses || []).map((x) => [x.adresa, x.lat, x.lon]) })),
    // ulice potřebuje web jen u výpadků bez seznamu adres (párování podle ulice)
    extra: data.extra && { ...data.extra, merged: undefined, outages: (data.extra.outages || []).map(compactOutage) },
  };
}

/** Výpadek pro web bez prázdných polí; text adresy jen když se liší od „ulice číslo“ (web si ho složí). */
function compactOutage(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined && !(k === "streets" && o.addresses?.length)) out[k] = v;
  if (o.addresses?.length)
    out.addresses = o.addresses.map((a) => {
      const x = {};
      for (const [k, v] of Object.entries(a)) if (v !== null && v !== undefined) x[k] = v;
      if (x.t && x.t === [a.s, a.cp || a.co].filter(Boolean).join(" ")) delete x.t;
      return x;
    });
  return out;
}

/**
 * Jen začátek stránky: čte proud, dokud se neobjeví `until` (regex nad dosud přečteným textem) nebo `maxBytes`,
 * pak stahování ukončí. Stránky obcí ČEVAK mají ~740 kB (mapa), oznámení je v prvních ~35 kB (ADR 0052).
 */
export async function fetchHead(url, { maxBytes = 64 * 1024, until = null, timeoutMs = 15000 } = {}) {
  SUBREQ++;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} pro ${url}`);
    if (!res.body) return (await res.text()).slice(0, maxBytes);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let text = "";
    let bytes = 0;
    try {
      while (bytes < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        text += dec.decode(value, { stream: true });
        if (until && until.test(text)) break;
      }
    } finally {
      reader.cancel().catch(() => {});
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}
