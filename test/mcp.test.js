import { test } from "node:test";
import assert from "node:assert/strict";
import { handleMcp } from "../src/agents.js";

const META = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
const call = async (body, headers = {}) => {
  const res = await handleMcp(new Request("https://vypadlo.cz/mcp", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
};

test("2026-07-28: server/discover a tools/list", async () => {
  const d = await call({ jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: META } }, { "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "server/discover" });
  assert.equal(d.status, 200);
  assert.equal(d.body.result.resultType, "complete");
  assert.ok(d.body.result.supportedVersions.includes("2026-07-28"));
  assert.equal(d.body.result.cacheScope, "public");
  assert.equal(d.body.result._meta["io.modelcontextprotocol/serverInfo"].name, "vypadlo");
  const l = await call({ jsonrpc: "2.0", id: 2, method: "tools/list", params: { _meta: META } });
  assert.equal(l.body.result.resultType, "complete");
  assert.ok(l.body.result.ttlMs > 0);
  const t = l.body.result.tools.find((x) => x.name === "check_address");
  assert.equal(t.annotations.readOnlyHint, true);
  assert.ok(t.outputSchema);
});

test("2026-07-28: chyby verze a hlaviček", async () => {
  const v = await call({ jsonrpc: "2.0", id: 3, method: "tools/list", params: { _meta: { ...META, "io.modelcontextprotocol/protocolVersion": "2099-01-01" } } });
  assert.equal(v.status, 400);
  assert.equal(v.body.error.code, -32022);
  assert.ok(v.body.error.data.supported.includes("2026-07-28"));
  const h = await call({ jsonrpc: "2.0", id: 4, method: "tools/list", params: { _meta: META } }, { "MCP-Protocol-Version": "2025-06-18" });
  assert.equal(h.status, 400);
  assert.equal(h.body.error.code, -32020);
  const c = await call({ jsonrpc: "2.0", id: 5, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } } });
  assert.equal(c.body.error.code, -32602);
  const u = await call({ jsonrpc: "2.0", id: 6, method: "nic/neni", params: { _meta: META } });
  assert.equal(u.status, 404);
  assert.equal(u.body.error.code, -32601);
});

test("starší klienti: initialize a notifikace", async () => {
  const i = await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
  assert.equal(i.body.result.protocolVersion, "2025-06-18");
  assert.ok(i.body.result.capabilities.tools);
  const n = await call({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(n.status, 202);
  const l = await call({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal(l.body.result.tools.length, 3);
});

test("GET 405, cizí http Origin 403", async () => {
  const g = await handleMcp(new Request("https://vypadlo.cz/mcp"));
  assert.equal(g.status, 405);
  const o = await handleMcp(new Request("https://vypadlo.cz/mcp", { method: "POST", headers: { Origin: "http://evil.example" }, body: "{}" }));
  assert.equal(o.status, 403);
});
