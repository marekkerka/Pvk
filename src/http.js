export const USER_AGENT =
  "vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)";

// Požadavky ven v rámci isolate (cron je nuluje na začátku běhu): free plán dovolí 50 na jeden běh,
// zbytek rozpočtu dostane rozesílání upozornění (ADR 0014).
let SUBREQ = 0;
export const subrequests = () => SUBREQ;
export const resetSubrequests = () => (SUBREQ = 0);

export async function fetchText(url, { timeoutMs = 15000, accept = "text/html,application/json;q=0.9,*/*;q=0.8" } = {}) {
  SUBREQ++;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: accept },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} pro ${url}`);
    return await res.text();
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
const DROP = new Set(["ruian", "geoQuery", "geoMiss", "sourceUrl", "reportedOn", "detailed", "qt"]);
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
    extra: data.extra && { ...data.extra, outages: (data.extra.outages || []).map(compactOutage) },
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
