import { cached, drainBackground } from "./cache.js";
import { buildData, serverTiming } from "./data.js";
import { searchAddresses } from "./wfs.js";
import { runNotifications, readJson } from "./notify.js";
import { handleSubscribe, handleConfirm, handleUnsubscribe } from "./subscribe.js";
import { enhanceIndex, areaPage, robotsTxt, sitemapXml, areasFromData, slugify } from "./seo.js";
import { llmsTxt, openApi, handleStatus, handleMcp } from "./agents.js";
import { emailEnabled } from "./email.js";

const SEARCH_TTL = 60 * 60 * 1000;

function json(body, { status = 200, maxAge = 30, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${maxAge}`,
      "Access-Control-Allow-Origin": "*",
      ...headers,
    },
  });
}

/** Uloží nově viděné oblasti (pro sitemap). Zapisuje jen při změně. */
async function rememberAreas(env, data) {
  if (!env.KV) return;
  const known = new Set((await env.KV.get("areas", "json")) || []);
  const before = known.size;
  for (const a of areasFromData(data)) if (a) known.add(a);
  if (known.size !== before) await env.KV.put("areas", JSON.stringify([...known]));
}

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/api/data") {
    const data = await buildData();
    return json(data, { maxAge: 30, headers: { "Server-Timing": serverTiming(data) } });
  }

  if (path === "/api/search") {
    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    if (q.length < 3) return json({ results: [] });
    const t0 = Date.now();
    const r = await cached(`search:${q.toLowerCase()}`, SEARCH_TTL, SEARCH_TTL, () => searchAddresses(q));
    return json({ results: r.value }, { maxAge: 3600, headers: { "Server-Timing": `search;dur=${Date.now() - t0}` } });
  }

  if (path === "/api/status") return handleStatus(url);
  if (path === "/api/subscribe") return handleSubscribe(request, env, url);
  if (path === "/api/confirm") return handleConfirm(request, env, url);
  if (path === "/api/unsubscribe") return handleUnsubscribe(request, env, url);

  if (path === "/api/health") {
    const data = await buildData();
    const subs = env.KV ? Object.values(await readJson(env.KV, "subs")) : [];
    return json(
      {
        ok: Object.values(data.sources).every((s) => s.ok),
        sources: data.sources,
        timing: data.timing,
        counts: { events: data.events.length, havarie: data.havarie.length, cisterny: data.havarie.reduce((n, h) => n + h.cisterny.length, 0) },
        notifications: {
          email: emailEnabled(env),
          subscribers: subs.filter((s) => s.confirmed).length,
          pending: subs.filter((s) => !s.confirmed).length,
          lastCron: env.KV ? await env.KV.get("lastCron", "json") : null,
        },
      },
      { maxAge: 0, headers: { "Server-Timing": serverTiming(data) } },
    );
  }

  if (path === "/api/config") {
    return json({ email: emailEnabled(env), ntfy: Boolean(env.KV) }, { maxAge: 300 });
  }

  if (path.startsWith("/api/")) return json({ error: "Nenalezeno" }, { status: 404, maxAge: 0 });

  if (path === "/mcp") return handleMcp(request);
  if (path === "/llms.txt") return llmsTxt(url.origin);
  if (path === "/openapi.json" || path === "/.well-known/openapi.json") return openApi(url.origin);
  if (path === "/robots.txt") return robotsTxt(url.origin);

  if (path === "/sitemap.xml") {
    const areas = new Set(env.KV ? (await env.KV.get("areas", "json")) || [] : []);
    try {
      for (const a of areasFromData(await buildData())) areas.add(a);
    } catch {
      /* sitemap i bez aktuálních dat */
    }
    return sitemapXml(url.origin, areas, new Date().toISOString().slice(0, 10));
  }

  const area = /^\/oblast\/([a-z0-9-]{2,60})\/?$/.exec(path);
  if (area) {
    const slug = slugify(area[1]);
    const data = await buildData();
    ctx.waitUntil(rememberAreas(env, data).catch(() => {}));
    return areaPage({ origin: url.origin, slug, data });
  }

  if (path === "/") {
    // assets servírují index.html na "/" (cesta /index.html přesměrovává)
    const assetRes = await env.ASSETS.fetch(new Request(new URL("/", url), { headers: request.headers }));
    // Když jsou data v cache, vložíme je do HTML. Když ne, nečekáme na zdroje
    // (až ~1,5 s) a stránka si je stáhne sama – první vykreslení je pak rychlé vždy.
    let data = null;
    const pending = buildData().catch(() => null);
    ctx.waitUntil(pending);
    data = await Promise.race([pending, new Promise((r) => setTimeout(() => r(null), 300))]);
    return enhanceIndex(assetRes, { origin: url.origin, data, env });
  }

  return env.ASSETS.fetch(request);
}

export default {
  async scheduled(controller, env, ctx) {
    const t0 = Date.now();
    const data = await buildData({ fresh: true }); // notifikace vždy z čerstvých dat
    const result = await runNotifications(env, data);
    await rememberAreas(env, data).catch(() => {});
    const summary = { at: new Date().toISOString(), ms: Date.now() - t0, timing: data.timing, ...result };
    console.log("cron", JSON.stringify(summary));
    // lastCron zapisujeme jen jednou za ~hodinu (limit zápisů do KV na free plánu)
    if (env.KV) {
      const last = await env.KV.get("lastCron", "json");
      if (!last || Date.now() - Date.parse(last.at) > 55 * 60 * 1000 || result.sent) {
        await env.KV.put("lastCron", JSON.stringify(summary));
      }
    }
  },

  async fetch(request, env, ctx) {
    const t0 = Date.now();
    const u = new URL(request.url);
    if (u.hostname.startsWith("www.")) {
      u.hostname = u.hostname.slice(4);
      return Response.redirect(u.toString(), 301);
    }
    try {
      const res = await route(request, env, ctx);
      const bg = drainBackground();
      if (bg.length) ctx.waitUntil(Promise.allSettled(bg));
      const path = new URL(request.url).pathname;
      if (path.startsWith("/api/") || path === "/" || path === "/mcp") {
        console.log(JSON.stringify({ path, status: res.status, ms: Date.now() - t0 }));
      }
      return res;
    } catch (err) {
      console.log(JSON.stringify({ error: String(err.message || err), url: request.url }));
      return json({ error: String(err.message || err) }, { status: 500, maxAge: 0 });
    }
  },
};
