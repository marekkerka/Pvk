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

test("stav adresy: vodárna s vlastním zdrojem jako voda, teplo a proud v ostatniSluzby", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Chorvatská 1398, Praha", plna: "Chorvatská 1398/15, Vinohrady, 10100 Praha 10", lat: 50.0751, lon: 14.4542 };
  const data = {
    events: [],
    havarie: [],
    sources: {},
    extra: {
      outages: [
        { uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", castObce: "Vinohrady", start: "2099-01-01T08:00", endEst: "2099-01-01T16:00", addresses: [{ s: "Chorvatská", cp: "1398" }] },
        { uid: "bvk:1", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", endEst: "2099-01-01T16:00", addresses: [{ lat: 50.0751, lon: 14.4542 }] },
      ],
    },
  };
  const s = addressStatus(addr, data);
  assert.equal(s.teceVoda, false);
  assert.equal(s.vypadek.provozovatel, "bvk");
  assert.equal(s.ostatniSluzby.length, 1);
  assert.equal(s.ostatniSluzby[0].sluzba, "elektrina");
});

test("stav adresy: cisterny i mimo Prahu, ale jen do 5 km", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const tanker = (lat, lon) => ({ id: `t${lat}`, typ: "Cisterna", adresa: "Olomouc - Droždín", instalovano: true, lat, lon });
  const data = { events: [], havarie: [], extra: { outages: [], tankers: [tanker(49.6165, 17.3272), tanker(49.7, 17.5)] } };
  const near = addressStatus({ nazev: "Hany Kvapilové 200/1, Olomouc", lat: 49.6175, lon: 17.3275 }, data);
  assert.equal(near.nejblizsiCisterny.length, 1);
  const praha = addressStatus({ nazev: "Kladrubská 310, Praha", lat: 50.1397, lon: 14.511 }, data);
  assert.equal(praha.nejblizsiCisterny.length, 0);
});

test("stav adresy: bez dat o vodě není „voda teče“, ale „nevíme“ (review 14. 12.)", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Bellušova 50, Praha", lat: 50.04, lon: 14.32 };
  const down = addressStatus(addr, { events: [], havarie: [], sources: { events: { ok: false }, havarie: { ok: false } }, extra: { outages: [] } });
  assert.equal(down.stavDodavky, "nezname");
  assert.equal(down.teceVoda, null);
  const ok = addressStatus(addr, { events: [], havarie: [], sources: { events: { ok: true, stale: false, fetchedAt: "2026-12-14T10:00:00Z" } }, extra: { outages: [] } });
  assert.equal(ok.stavDodavky, "bez_hlaseneho_vypadku");
  assert.equal(ok.teceVoda, true);
  assert.equal(addressStatus({ ...addr, pokryti: false }, { events: [], havarie: [], sources: { events: { ok: true } }, extra: { outages: [] } }).stavDodavky, "nezname");
});

test("stav adresy: ulice bez čísel (PRE parcela) jako omezení v ulici, ne výpadek domu (review 14. 12.)", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Údolní 30, Praha", plna: "Údolní 30/51, Braník, 14700 Praha 4", lat: 50.03, lon: 14.41 };
  const pre = { uid: "pre:u", provider: "pre", src: "pre", utility: "elektrina", kind: "planovana", status: "probiha", obec: "Praha", castObce: "Braník", place: "Údolní · Praha 4 - Braník", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", streets: [], streetsPart: ["Údolní"], addresses: [] };
  const s = addressStatus(addr, { events: [], havarie: [], sources: { events: { ok: true } }, extra: { outages: [pre] } });
  assert.equal(s.ostatniSluzby.length, 0);
  assert.equal(s.omezeniVUlici.length, 1);
  assert.equal(s.omezeniVUlici[0].presnost, "ulice_bez_cisel");
  assert.equal(s.stavSluzeb.elektrina, "omezeni_v_ulici");
});
