// Kouřový test obsluhy webu: hlavní stránky a API nesmí spadnout (500) ani bez sítě a databáze.
import { test } from "node:test";
import assert from "node:assert/strict";

// testy nesmí sahat na síť (dřív test objevení pro agenty stahoval živá data od dodavatelů – 11 s a zátěž cizích serverů)
const offlineFetch = async () => new Response("{}", { status: 503 });
globalThis.fetch = offlineFetch;

test("obsluha webu: stránky a API odpoví bez chyby 500", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 503 }); // žádná síť
  globalThis.caches ||= { default: { match: async () => undefined, put: async () => {} } };
  try {
    const worker = (await import("../src/index.js")).default;
    const env = { ASSETS: { fetch: async () => new Response("<!doctype html><html><head><title>t</title></head><body><div id=\"hdr\"></div><div id=\"ftr\"></div></body></html>", { headers: { "content-type": "text/html" } }) } };
    const ctx = { waitUntil() {}, passThroughOnException() {} };
    for (const path of ["/robots.txt", "/api/health", "/api/cez?lat=50.1&lon=14.1", "/zdroje", "/llms.txt"]) {
      const res = await worker.fetch(new Request("https://vypadlo.cz" + path), env, ctx);
      assert.notEqual(res.status, 500, `${path} -> 500 ${await res.text().catch(() => "")}`);
    }
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("objevení pro agenty: Content Signals, API katalog, MCP Server Card, hlavička Link (ADR 0029)", async () => {
  globalThis.caches ||= { default: { match: async () => undefined, put: async () => {} } };
  const worker = (await import("../src/index.js")).default;
  const env = { ASSETS: { fetch: async () => new Response("<!doctype html><html><head></head><body></body></html>", { headers: { "content-type": "text/html" } }) } };
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const get = (p) => worker.fetch(new Request("https://vypadlo.cz" + p), env, ctx);
  const robots = await (await get("/robots.txt")).text();
  assert.match(robots, /^User-agent: \*\nContent-Signal: search=yes, ai-input=yes, ai-train=no$/m, "trénování AI zakázané");
  const cat = await get("/.well-known/api-catalog");
  assert.equal(cat.status, 200);
  assert.match(cat.headers.get("Content-Type"), /application\/linkset\+json/);
  const ls = (await cat.json()).linkset[0];
  assert.equal(ls.anchor, "https://vypadlo.cz/mcp");
  assert.doesNotMatch(JSON.stringify(ls), /openapi|api\/data/, "REST API se agentům neinzeruje (ADR 0023)");
  for (const p of ["/.well-known/mcp/server-card.json", "/.well-known/mcp.json"]) {
    const card = await (await get(p)).json();
    assert.equal(card.transport.endpoint, "https://vypadlo.cz/mcp");
    assert.deepEqual(card.tools.map((t) => t.name), ["check_address", "list_water_tankers", "list_outages"]);
  }
  const link = (await get("/zdroje")).headers.get("Link") || "";
  assert.match(link, /<\/\.well-known\/api-catalog>; rel="api-catalog"/);
  assert.match(link, /rel="mcp-server-card"/);
  assert.equal((await get("/llms.txt")).headers.get("Link"), null, "jen HTML stránky");
});

test("/api/data: jen pro vlastní web (ADR 0023)", async () => {
  const { isOwnSiteRequest } = await import("../src/index.js");
  const r = (h) => new Request("https://vypadlo.cz/api/data?compact=1", { headers: h });
  assert.equal(isOwnSiteRequest(r({ "Sec-Fetch-Site": "same-origin" })), true);
  assert.equal(isOwnSiteRequest(r({ "Sec-Fetch-Site": "cross-site", Referer: "https://vypadlo.cz/" })), false);
  assert.equal(isOwnSiteRequest(r({ "Sec-Fetch-Site": "none" })), false, "adresa zadaná přímo do prohlížeče");
  assert.equal(isOwnSiteRequest(r({ Referer: "https://vypadlo.cz/obec/plzen" })), true);
  assert.equal(isOwnSiteRequest(r({ Origin: "https://example.com" })), false);
  assert.equal(isOwnSiteRequest(r({})), false, "curl bez hlaviček");
  const { llmsTxt } = await import("../src/agents.js");
  const txt = await llmsTxt("https://vypadlo.cz").text();
  assert.doesNotMatch(txt, /api\/data|openapi|CC BY/);
  assert.match(txt, /\/mcp/);
});

test("analytika: GA bez cookies, jen s platným ID", async () => {
  const { analyticsSnippet } = await import("../src/index.js");
  assert.equal(analyticsSnippet({}), "");
  assert.equal(analyticsSnippet({ GA_ID: "G-X\"><script>" }), "");
  const s = analyticsSnippet({ GA_ID: "G-486YDWRGQS" });
  assert.match(s, /client_storage:'none'/);
  assert.match(s, /analytics_storage:'denied'/, "GA4 client_storage nerespektuje – bez souhlasu jen odmítnuto");
  assert.match(s, /gtag\/js\?id=G-486YDWRGQS/);
  assert.doesNotMatch(s, /gtm\.js/);
  assert.ok(s.indexOf("consent") < s.indexOf("gtag/js"), "souhlas a konfigurace před načtením gtag.js");
});

test("analytika: Cloudflare Web Analytics jen s platným tokenem", async () => {
  const { analyticsSnippet } = await import("../src/index.js");
  const tok = "d0d324299e5f4eedbab24820656814ca";
  const s = analyticsSnippet({ CF_BEACON_TOKEN: tok, GA_ID: "" });
  assert.match(s, /static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(s, new RegExp(`"token":"${tok}"`));
  assert.doesNotMatch(s, /gtag/);
  assert.equal(analyticsSnippet({ CF_BEACON_TOKEN: "x'><script>" }), "");
  assert.match(analyticsSnippet({ CF_BEACON_TOKEN: tok, GA_ID: "G-486YDWRGQS" }), /cloudflareinsights[\s\S]*gtag\/js/);
});
