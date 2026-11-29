import { cached } from "./cache.js";
import { loadEvents, searchAddresses, geocodePvkAddress, filterCurrentEvents } from "./wfs.js";
import { loadHavarie, PVK_HAVARIE } from "./pvk.js";
import { mapLimit } from "./http.js";

const DATA_TTL = 60 * 1000; // jak často se nejvýš ptáme zdrojů
const DATA_STALE = 30 * 60 * 1000; // jak dlouho smíme ukazovat stará data, když zdroj nejde
const GEOCODE_TTL = 24 * 60 * 60 * 1000;
const SEARCH_TTL = 60 * 60 * 1000;

function json(body, { status = 200, maxAge = 30 } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${maxAge}`,
      "Access-Control-Allow-Origin": "*",
    },
  });
}

async function geocodeCached(address) {
  try {
    const r = await cached(`geo:${address}`, GEOCODE_TTL, GEOCODE_TTL, async () => (await geocodePvkAddress(address)) ?? false);
    return r.value || null;
  } catch {
    return null;
  }
}

async function buildData() {
  const [eventsRes, havRes] = await Promise.allSettled([
    cached("events", DATA_TTL, DATA_STALE, loadEvents),
    cached("havarie", DATA_TTL, DATA_STALE, async () => {
      const data = await loadHavarie();
      // souřadnice cisteren
      const all = data.havarie.flatMap((h) => h.cisterny);
      await mapLimit(all, 4, async (c) => {
        const g = await geocodeCached(c.adresa);
        if (g) {
          c.lat = g.lat;
          c.lon = g.lon;
          c.presnaPoloha = g.exact;
        }
      });
      return data;
    }),
  ]);

  const sources = {};
  const out = { generatedAt: new Date().toISOString(), sources };

  if (eventsRes.status === "fulfilled") {
    out.events = filterCurrentEvents(eventsRes.value.value);
    sources.events = {
      ok: true,
      fetchedAt: new Date(eventsRes.value.fetchedAt).toISOString(),
      stale: eventsRes.value.stale,
    };
  } else {
    out.events = [];
    sources.events = { ok: false, error: String(eventsRes.reason?.message || eventsRes.reason) };
  }

  if (havRes.status === "fulfilled") {
    out.havarie = havRes.value.value.havarie;
    sources.havarie = {
      ok: true,
      fetchedAt: new Date(havRes.value.fetchedAt).toISOString(),
      stale: havRes.value.stale,
      snapshot: havRes.value.value.snapshot,
      url: PVK_HAVARIE,
    };
  } else {
    out.havarie = [];
    sources.havarie = { ok: false, error: String(havRes.reason?.message || havRes.reason), url: PVK_HAVARIE };
  }

  return out;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/data") {
      try {
        return json(await buildData(), { maxAge: 30 });
      } catch (err) {
        return json({ error: String(err.message || err) }, { status: 502, maxAge: 0 });
      }
    }

    if (url.pathname === "/api/search") {
      const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
      if (q.length < 3) return json({ results: [] });
      try {
        const r = await cached(`search:${q.toLowerCase()}`, SEARCH_TTL, SEARCH_TTL, () => searchAddresses(q));
        return json({ results: r.value }, { maxAge: 3600 });
      } catch (err) {
        return json({ results: [], error: String(err.message || err) }, { status: 502, maxAge: 0 });
      }
    }

    if (url.pathname === "/api/health") return json({ ok: true }, { maxAge: 0 });

    if (url.pathname.startsWith("/api/")) return json({ error: "Nenalezeno" }, { status: 404, maxAge: 0 });

    return env.ASSETS.fetch(request);
  },
};
