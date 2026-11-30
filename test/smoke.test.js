// Kouřový test obsluhy webu: hlavní stránky a API nesmí spadnout (500) ani bez sítě a databáze.
import { test } from "node:test";
import assert from "node:assert/strict";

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
