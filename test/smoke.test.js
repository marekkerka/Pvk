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
    // [cesta, stav, typ obsahu, co musí být v těle] – žádná síť: zdroje hlásí 503, stránky se přesto obslouží
    const expected = [
      ["/robots.txt", 200, /^text\/plain/, /Sitemap: https:\/\/vypadlo\.cz\/sitemap\.xml/],
      ["/api/health", 200, /^application\/json/, /"ok":true,"stav":"degraded"/],
      ["/api/cez?lat=50.1&lon=14.1", 200, /^application\/json/, /^\{"outages":\[\],"obec":null,"nedostupne":false\}$/],
      ["/zdroje", 200, /^text\/html/, /<title>Zdroje dat o výpadcích vody, proudu a tepla \| vypadlo\.cz<\/title>/],
      ["/en/sources", 200, /^text\/html/, /<html lang="en">/],
      ["/llms.txt", 200, /^text\/markdown/, /^# vypadlo\.cz/],
      ["/sitemap.xml", 200, /^application\/xml/, /<loc>https:\/\/vypadlo\.cz\/<\/loc>/],
      ["/openapi.json", 200, /^application\/json/, /"openapi": "3\.1\.0"/],
      ["/api/search?q=ab", 200, /^application\/json/, /^\{"results":\[\]\}$/],
      ["/api/status?adresa=ab", 404, /^application\/json/, /Adresa nenalezena/],
      ["/api/data", 404, /^application\/json/, /"error":"Not found"/],
      ["/mcp", 405, /^text\/plain/, /použijte POST/],
    ];
    for (const [path, status, type, body] of expected) {
      const res = await worker.fetch(new Request("https://vypadlo.cz" + path), env, ctx);
      const text = await res.text();
      assert.equal(res.status, status, `${path} -> ${res.status} ${text.slice(0, 200)}`);
      assert.match(res.headers.get("content-type") || "", type, path);
      assert.match(text, body, path);
    }
    // HTML stránky dostanou bezpečnostní hlavičky a odkaz pro agenty, ostatní odpovědi ne
    const html = await worker.fetch(new Request("https://vypadlo.cz/zdroje"), env, ctx);
    assert.equal(html.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(html.headers.get("X-Frame-Options"), "DENY");
    assert.equal(html.headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
    assert.match(html.headers.get("Link"), /api-catalog/);
    const txt = await worker.fetch(new Request("https://vypadlo.cz/robots.txt"), env, ctx);
    assert.equal(txt.headers.get("X-Frame-Options"), null);
    assert.equal(txt.headers.get("Link"), null);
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
  // přesný tvar hlavičky Link (RFC 8288) a katalogu (RFC 9727)
  assert.equal(link, '</.well-known/api-catalog>; rel="api-catalog", </.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json", </llms.txt>; rel="describedby"; type="text/markdown"');
  assert.deepEqual(ls, {
    anchor: "https://vypadlo.cz/mcp",
    "service-desc": [{ href: "https://vypadlo.cz/.well-known/mcp/server-card.json", type: "application/json" }],
    "service-doc": [{ href: "https://vypadlo.cz/llms.txt", type: "text/markdown" }],
  });
  assert.equal(cat.headers.get("Access-Control-Allow-Origin"), "*");
  // karta: verze protokolu, bez přihlášení, nástroje s popisem, schématem a anotacemi
  const card = await (await get("/.well-known/mcp/server-card.json")).json();
  assert.equal(card.protocolVersion, "2026-07-28");
  assert.equal(card.transport.type, "streamable-http");
  assert.deepEqual(card.authentication, { required: false });
  assert.deepEqual(card.capabilities, { tools: { listChanged: false } });
  assert.equal(card.documentationUrl, "https://vypadlo.cz/llms.txt");
  assert.equal(card.serverInfo.name, "vypadlo");
  for (const t of card.tools) {
    assert.ok(t.description && t.title && t.inputSchema.type === "object", t.name);
    assert.equal(t.annotations.readOnlyHint, true, t.name);
    assert.equal(t.outputSchema, undefined, "karta schémata výstupu nenese");
  }
  assert.equal((await get("/.well-known/mcp/server-card.json")).headers.get("Access-Control-Allow-Origin"), "*");
  // pravidla pro roboty: stránky ano, API pro odběry a potvrzení ne, mapa webu uvedená
  assert.match(robots, /^Allow: \/$/m);
  for (const p of ["/api/confirm", "/api/unsubscribe", "/api/subscribe", "/api/data"]) assert.match(robots, new RegExp(`^Disallow: ${p}$`, "m"), p);
  assert.match(robots, /^Sitemap: https:\/\/vypadlo\.cz\/sitemap\.xml$/m);
  // adresa MCP v katalogu se řídí původem požadavku (ne napevno)
  const other = await (await worker.fetch(new Request("https://test.example/.well-known/api-catalog"), env, ctx)).json();
  assert.equal(other.linkset[0].anchor, "https://test.example/mcp");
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
  assert.match(s, /gtag\('config','G-486YDWRGQS',\{client_storage:'none',allow_google_signals:false,allow_ad_personalization_signals:false\}\)/);
  assert.match(s, /ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'/);
  assert.match(s, /gtag\('set','ads_data_redaction',true\)/);
  assert.doesNotMatch(s, /cloudflareinsights/, "bez tokenu žádný beacon Cloudflare");
  // tvar ID: G- + 4 až 14 velkých písmen/číslic
  for (const ok of ["G-ABCD", "G-ABCDEFGHIJKLMN", "G-1234567890"]) assert.match(analyticsSnippet({ GA_ID: ok }), new RegExp(`gtag/js\\?id=${ok}`), ok);
  for (const bad of ["G-ABC", "G-ABCDEFGHIJKLMNO", "g-ABCD", "G-abcd", "X-ABCD", "G-ABCD ", "ABCD", "G-AB CD"]) assert.equal(analyticsSnippet({ GA_ID: bad }), "", bad);
  assert.equal(analyticsSnippet(), "");
});

test("analytika: Google Tag Manager jen s platným ID a bez GA ve stránce", async () => {
  const { analyticsSnippet } = await import("../src/index.js");
  const g = analyticsSnippet({ GTM_ID: "GTM-ABCD12" });
  assert.match(g, /googletagmanager\.com\/gtm\.js\?id=GTM-ABCD12/);
  assert.doesNotMatch(g, /gtag\/js/);
  assert.doesNotMatch(g, /gtag\('config'/, "kontejner si GA nastaví sám");
  assert.match(g, /analytics_storage:'denied'/);
  for (const ok of ["GTM-ABCD", "GTM-ABCDEFGHIJKL"]) assert.match(analyticsSnippet({ GTM_ID: ok }), /gtm\.js/, ok);
  for (const bad of ["GTM-ABC", "GTM-ABCDEFGHIJKLM", "gtm-ABCD12", "GTM-abcd12", "G-ABCD12"]) assert.equal(analyticsSnippet({ GTM_ID: bad }), "", bad);
  const both = analyticsSnippet({ GA_ID: "G-ABCD12", GTM_ID: "GTM-ABCD12" });
  assert.match(both, /gtag\/js\?id=G-ABCD12/);
  assert.match(both, /gtm\.js\?id=GTM-ABCD12/);
});

test("analytika: Cloudflare Web Analytics jen s platným tokenem", async () => {
  const { analyticsSnippet } = await import("../src/index.js");
  const tok = "d0d324299e5f4eedbab24820656814ca";
  const s = analyticsSnippet({ CF_BEACON_TOKEN: tok, GA_ID: "" });
  assert.match(s, /static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(s, new RegExp(`"token":"${tok}"`));
  assert.doesNotMatch(s, /gtag/);
  assert.equal(analyticsSnippet({ CF_BEACON_TOKEN: "x'><script>" }), "");
  assert.match(s, /^<script defer src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js" data-cf-beacon='\{"token":"d0d324299e5f4eedbab24820656814ca"\}'><\/script>$/, "samotný beacon, nic dalšího");
  // token: přesně 32 malých hex znaků
  for (const bad of [tok.slice(1), tok + "a", tok.toUpperCase(), tok.slice(0, 31) + "g", ` ${tok}`, ""]) assert.equal(analyticsSnippet({ CF_BEACON_TOKEN: bad }), "", JSON.stringify(bad));
  assert.match(analyticsSnippet({ CF_BEACON_TOKEN: tok, GA_ID: "G-486YDWRGQS" }), /cloudflareinsights[\s\S]*gtag\/js/);
});
