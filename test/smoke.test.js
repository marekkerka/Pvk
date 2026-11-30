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

test("GTM: značka jen s platným ID, Consent Mode odmítnuto", async () => {
  const { gtmSnippet } = await import("../src/index.js");
  assert.equal(gtmSnippet(""), "");
  assert.equal(gtmSnippet("GTM-X\"><script>"), "");
  const s = gtmSnippet("GTM-P3JMFGR9");
  assert.match(s, /analytics_storage:'denied'/);
  assert.ok(s.indexOf("consent") < s.indexOf("gtm.js"), "souhlas se nastaví dřív, než se GTM načte");
});
