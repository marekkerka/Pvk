import { cached, drainBackground } from "./cache.js";
import { buildData, serverTiming, setArchiveLoader } from "./data.js";
import { recordHistory, loadSnapshot, loadStats } from "./history.js";
import { statsPage } from "./stats-page.js";
import { searchAddresses } from "./wfs.js";
import { runNotifications, readJson } from "./notify.js";
import { handleSubscribe, handleConfirm, handleUnsubscribe } from "./subscribe.js";
import { enhanceIndex, areaPage, robotsTxt, sitemapXml, areasFromData, slugify } from "./seo.js";
import { llmsTxt, openApi, handleStatus, handleMcp } from "./agents.js";
import { emailEnabled } from "./email.js";

const SEARCH_TTL = 60 * 60 * 1000;
const STATS_TTL = 5 * 60 * 1000;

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

/** Adresa webu pro odkazy: CANONICAL_ORIGIN (vypadlo.cz), lokálně adresa požadavku. */
function siteOrigin(env, url) {
  const local = /^(localhost|127\.|\[::1\])/.test(url.hostname);
  return env.CANONICAL_ORIGIN && !local ? env.CANONICAL_ORIGIN : url.origin;
}

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const origin = siteOrigin(env, url);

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
  if (path === "/api/subscribe") return handleSubscribe(request, env, url, origin);
  if (path === "/api/confirm") return handleConfirm(request, env, url);
  if (path === "/api/unsubscribe") return handleUnsubscribe(request, env, url);

  if (path === "/api/health") {
    const data = await buildData();
    const subs = env.KV ? Object.values(await readJson(env.KV, "subs")) : [];
    return json(
      {
        ok: Object.values(data.sources).every((s) => s.ok && !s.archived),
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

  if (path === "/api/stats" || path === "/statistiky") {
    if (!env.DB) return json({ error: "Statistiky nejsou na tomto serveru zapnuté." }, { status: 501, maxAge: 0 });
    const dni = [7, 30, 90, 365, 3650].includes(Number(url.searchParams.get("dni"))) ? Number(url.searchParams.get("dni")) : 90;
    const r = await cached(`stats:${dni}`, STATS_TTL, STATS_TTL, () => loadStats(env.DB, dni));
    if (path === "/api/stats") return json(r.value, { maxAge: 300 });
    return statsPage({ origin, stats: r.value });
  }

  if (path === "/api/config") {
    return json({ email: emailEnabled(env), ntfy: Boolean(env.KV) }, { maxAge: 300 });
  }

  if (path.startsWith("/api/")) return json({ error: "Nenalezeno" }, { status: 404, maxAge: 0 });

  if (path === "/mcp") return handleMcp(request);
  if (path === "/llms.txt") return llmsTxt(origin);
  if (path === "/openapi.json" || path === "/.well-known/openapi.json") return openApi(origin);
  if (path === "/robots.txt") return robotsTxt(origin);

  if (path === "/sitemap.xml") {
    const areas = new Set(env.KV ? (await env.KV.get("areas", "json")) || [] : []);
    try {
      for (const a of areasFromData(await buildData())) areas.add(a);
    } catch {
      /* sitemap i bez aktuálních dat */
    }
    return sitemapXml(origin, areas, new Date().toISOString().slice(0, 10));
  }

  const area = /^\/oblast\/([a-z0-9-]{2,60})\/?$/.exec(path);
  if (area) {
    const slug = slugify(area[1]);
    const data = await buildData();
    ctx.waitUntil(rememberAreas(env, data).catch(() => {}));
    // jen oblasti, které někdy měly havárii – jinak 404 (žádné stránky pro libovolný text v URL)
    const known = areasFromData(data);
    if (!known.has(slug) && env.KV) for (const a of (await env.KV.get("areas", "json")) || []) known.add(a);
    if (!known.has(slug)) {
      const page = await env.ASSETS.fetch(new Request(new URL("/404.html", url)));
      return new Response(page.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
    }
    return areaPage({ origin, slug, data });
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
    // studený start: poslední uložený stav z D1 (pár minut starý), aby stránka měla obsah vždy
    if (!data && env.DB) {
      const snap = await loadSnapshot(env.DB).catch(() => null);
      if (snap?.data) {
        const ageS = Math.round((Date.now() - Date.parse(snap.at)) / 1000);
        for (const s of Object.values(snap.data.sources || {})) Object.assign(s, { ageS, archived: true });
        data = { ...snap.data, timing: { totalMs: 0 } };
      }
    }
    return enhanceIndex(assetRes, { origin, data, env });
  }

  return env.ASSETS.fetch(request);
}

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
};

/** Bezpečnostní hlavičky pro HTML odpovědi. */
function withSecurityHeaders(res) {
  if (!(res.headers.get("Content-Type") || "").includes("text/html")) return res;
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  return out;
}

export default {
  async scheduled(controller, env, ctx) {
    const t0 = Date.now();
    if (env.DB) setArchiveLoader(() => loadSnapshot(env.DB));
    const data = await buildData({ fresh: true }); // notifikace vždy z čerstvých dat
    const result = await runNotifications(env, data);
    await rememberAreas(env, data).catch(() => {});
    // historie pro statistiky + poslední stav dat jako záloha
    let history;
    try {
      history = await recordHistory(env.DB, data);
    } catch (err) {
      history = { error: String(err.message || err) };
    }
    const summary = { at: new Date().toISOString(), ms: Date.now() - t0, timing: data.timing, ...result, history };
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
    if (env.DB) setArchiveLoader(() => loadSnapshot(env.DB));
    const u = new URL(request.url);
    if (u.hostname.startsWith("www.")) {
      u.hostname = u.hostname.slice(4);
      return Response.redirect(u.toString(), 301);
    }
    // *.workers.dev -> hlavní doména (stránky; API a MCP zůstávají kvůli starým odkazům a integracím)
    if (env.CANONICAL_ORIGIN && u.hostname.endsWith(".workers.dev") && request.method === "GET" && !u.pathname.startsWith("/api/") && u.pathname !== "/mcp") {
      return Response.redirect(env.CANONICAL_ORIGIN + u.pathname + u.search, 301);
    }
    try {
      const res = withSecurityHeaders(await route(request, env, ctx));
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
