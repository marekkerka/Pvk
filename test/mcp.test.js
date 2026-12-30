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

// ---------- přesné odpovědi protokolu ----------
const raw = async (body, headers = {}, init = {}) => {
  const res = await handleMcp(new Request("https://vypadlo.cz/mcp", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body), ...init }));
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
};

test("server/discover: přesný obsah (verze, schopnosti, serverInfo, instrukce, cache)", async () => {
  const d = await call({ jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: META } });
  assert.equal(d.body.id, 1);
  assert.equal(d.body.jsonrpc, "2.0");
  assert.deepEqual(d.body.result.supportedVersions, ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]);
  assert.deepEqual(d.body.result.capabilities, { tools: {} });
  assert.equal(d.body.result.ttlMs, 3600000);
  const info = d.body.result._meta["io.modelcontextprotocol/serverInfo"];
  assert.equal(info.name, "vypadlo");
  assert.equal(info.websiteUrl, "https://vypadlo.cz");
  assert.match(info.version, /^\d+\.\d+\.\d+$/);
  assert.match(d.body.result.instructions, /check_address/);
  assert.match(d.body.result.instructions, /stavDodavky/);
});

test("tools/list: tři nástroje se schématy, jen pro čtení", async () => {
  const l = await call({ jsonrpc: "2.0", id: 2, method: "tools/list", params: { _meta: META } });
  assert.equal(l.body.result.ttlMs, 3600000);
  assert.equal(l.body.result.cacheScope, "public");
  const tools = l.body.result.tools;
  assert.deepEqual(tools.map((t) => t.name), ["check_address", "list_water_tankers", "list_outages"]);
  for (const t of tools) {
    assert.deepEqual([t.annotations.readOnlyHint, t.annotations.destructiveHint, t.annotations.idempotentHint], [true, false, true], t.name);
    assert.equal(t.inputSchema.type, "object");
    assert.equal(t.inputSchema.additionalProperties, false);
    assert.equal(t.outputSchema.type, "object");
    assert.ok(t.description.length > 30 && t.title);
  }
  const check = tools[0];
  assert.deepEqual(check.inputSchema.required, ["adresa"]);
  assert.deepEqual(check.outputSchema.required, ["adresa", "pokryti", "teceVoda"]);
  assert.deepEqual(check.outputSchema.properties.stavDodavky.enum, ["hlasen_vypadek", "bez_hlaseneho_vypadku", "nezname"]);
  assert.deepEqual(tools[2].inputSchema.properties.sluzba.enum, ["voda", "elektrina", "teplo", "plyn"]);
});

test("ping a chyby: moderní ping má resultType, starý prázdný výsledek; neplatné žádosti", async () => {
  assert.deepEqual((await call({ jsonrpc: "2.0", id: 7, method: "ping", params: { _meta: META } })).body.result, { resultType: "complete" });
  assert.deepEqual((await call({ jsonrpc: "2.0", id: 8, method: "ping" })).body.result, {});
  // JSON-RPC verze 1.0 a chybějící metoda
  const a = await call({ jsonrpc: "1.0", id: 9, method: "ping" });
  assert.equal(a.status, 400);
  assert.equal(a.body.error.code, -32600);
  assert.equal(a.body.id, 9);
  const b = await call({ jsonrpc: "2.0", id: 10 });
  assert.equal(b.status, 400);
  assert.equal(b.body.error.code, -32600);
  // neplatné tělo
  const p = await raw("{nejson");
  assert.equal(p.status, 400);
  assert.deepEqual(p.body, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  for (const bad of ["42", "null", "\"x\""]) {
    const r = await raw(bad);
    assert.equal(r.status, 400, bad);
    assert.equal(r.body.error.code, -32600, bad);
    assert.equal(r.body.id, null);
  }
  // starý klient: neznámá metoda = JSON-RPC chyba s HTTP 200, moderní = 404
  const old = await call({ jsonrpc: "2.0", id: 11, method: "nic/neni" });
  assert.equal(old.status, 200);
  assert.equal(old.body.error.code, -32601);
});

test("moderní hlavičky: neshoda MCP-Protocol-Version, Mcp-Method a Mcp-Name je chyba -32020, shoda projde", async () => {
  const req = { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: META } };
  const okh = await call(req, { "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/list" });
  assert.equal(okh.status, 200);
  const m = await call(req, { "Mcp-Method": "ping" });
  assert.equal(m.status, 400);
  assert.equal(m.body.error.code, -32020);
  assert.match(m.body.error.message, /Mcp-Method/);
  const v = await call(req, { "MCP-Protocol-Version": "2025-06-18" });
  assert.match(v.body.error.message, /MCP-Protocol-Version/);
  const callReq = { jsonrpc: "2.0", id: 2, method: "tools/call", params: { _meta: META, name: "list_water_tankers", arguments: {} } };
  const n = await call(callReq, { "Mcp-Name": "check_address" });
  assert.equal(n.status, 400);
  assert.equal(n.body.error.code, -32020);
  assert.match(n.body.error.message, /Mcp-Name/);
  // chybějící schopnosti klienta: -32602 a text s názvem klíče
  const c = await call({ jsonrpc: "2.0", id: 3, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } } });
  assert.equal(c.status, 400);
  assert.match(c.body.error.message, /clientCapabilities/);
  // nepodporovaná verze vrací seznam podporovaných i požadovanou
  const u = await call({ jsonrpc: "2.0", id: 4, method: "tools/list", params: { _meta: { ...META, "io.modelcontextprotocol/protocolVersion": "2099-01-01" } } });
  assert.equal(u.body.error.data.requested, "2099-01-01");
  assert.deepEqual(u.body.error.data.supported, ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]);
});

test("starší klienti: initialize vrátí jejich verzi, neznámou nahradí nejnovější starou; hlavičky se u nich nekontrolují", async () => {
  const init = (v) => call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: v, capabilities: {} } });
  for (const v of ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]) assert.equal((await init(v)).body.result.protocolVersion, v);
  const unknown = await init("1999-01-01");
  assert.equal(unknown.body.result.protocolVersion, "2025-11-25");
  assert.deepEqual(unknown.body.result.capabilities, { tools: { listChanged: false } });
  assert.equal(unknown.body.result.serverInfo.name, "vypadlo");
  assert.match(unknown.body.result.instructions, /check_address/);
  // bez _meta se hlavička Mcp-Method neporovnává
  const l = await call({ jsonrpc: "2.0", id: 2, method: "tools/list" }, { "Mcp-Method": "jine" });
  assert.equal(l.status, 200);
  assert.deepEqual(l.body.result.tools.map((t) => t.name), ["check_address", "list_water_tankers", "list_outages"]);
  assert.equal(l.body.result.resultType, "complete");
});

test("dávka: odpovědi jen na požadavky s id, notifikace mlčí; samé notifikace = 202 bez těla", async () => {
  const r = await raw([{ jsonrpc: "2.0", id: 1, method: "ping" }, { jsonrpc: "2.0", method: "notifications/initialized" }, { jsonrpc: "2.0", id: 2, method: "nic" }]);
  assert.equal(r.status, 200);
  assert.equal(r.body.length, 2);
  assert.equal(r.body[0].id, 1);
  assert.deepEqual(r.body[0].result, {});
  assert.equal(r.body[1].error.code, -32601);
  const n = await raw([{ jsonrpc: "2.0", method: "notifications/initialized" }]);
  assert.equal(n.status, 202);
  assert.equal(n.body, null);
});

test("HTTP vrstva: OPTIONS, CORS, GET 405 s hlavičkou Allow, kontrola Origin", async () => {
  const o = await handleMcp(new Request("https://vypadlo.cz/mcp", { method: "OPTIONS" }));
  assert.equal(o.status, 204);
  assert.equal(o.headers.get("access-control-allow-origin"), "*");
  assert.match(o.headers.get("access-control-allow-headers"), /mcp-protocol-version/);
  assert.match(o.headers.get("access-control-allow-headers"), /mcp-name/);
  assert.equal(o.headers.get("access-control-allow-methods"), "POST, OPTIONS");
  const g = await handleMcp(new Request("https://vypadlo.cz/mcp"));
  assert.equal(g.status, 405);
  assert.equal(g.headers.get("allow"), "POST, OPTIONS");
  assert.equal(g.headers.get("access-control-allow-origin"), "*");
  for (const method of ["PUT", "DELETE"]) assert.equal((await handleMcp(new Request("https://vypadlo.cz/mcp", { method, body: "{}" }))).status, 405);
  const ping = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" });
  const status = async (origin, method = "POST") => (await handleMcp(new Request("https://vypadlo.cz/mcp", { method, headers: origin ? { Origin: origin } : {}, body: method === "POST" ? ping : undefined }))).status;
  for (const ok of ["https://claude.ai", "http://localhost:3000", "http://127.0.0.1:8080", "http://[::1]:8000", "https://localhost", "https://vypadlo.cz"]) assert.equal(await status(ok), 200, ok);
  for (const bad of ["http://evil.example", "http://vypadlo.cz", "null", "nejde-url", "ftp://evil.example"]) assert.equal(await status(bad), 403, bad);
  assert.equal(await status("http://evil.example", "GET"), 403, "Origin se kontroluje dřív než metoda");
  assert.equal(await status(null), 200);
  const forb = await handleMcp(new Request("https://vypadlo.cz/mcp", { method: "POST", headers: { Origin: "http://evil.example" }, body: ping }));
  assert.equal((await forb.json()).error.message, "Origin not allowed");
});

// ---------- volání nástrojů na podvržených datech ----------
const NOW = new Date().toISOString();
const SNAP = {
  generatedAt: NOW,
  events: [{ kind: "planovana", start: "2099-01-01T08:00", end: "2099-01-01T16:00", zdroj: "PVK", addresses: [{ adresa: "Ulice 1, Praha", lat: 50, lon: 14 }, { adresa: "Ulice 2, Praha", lat: 50, lon: 14 }] }],
  havarie: [
    { adresa: "Bellušova 1, Praha 13", castObce: "Stodůlky", mestskaCast: "Praha 13", upresneni: "úsek", impactsUrl: "https://example.test/dopad", cisterny: [{ adresa: "P13, Bellušova 5", typ: "Cisterna", instalovano: true, potvrzeno: "2026-12-30", lat: 50.04, lon: 14.32 }] },
    { adresa: "Jinde 9, Praha 4", castObce: "Braník", mestskaCast: "Praha 4", upresneni: null, impactsUrl: null, supplyUrl: null, cisterny: [] },
    { adresa: "Přívod 3, Praha 4", castObce: "Braník", mestskaCast: "Praha 4", upresneni: null, impactsUrl: null, supplyUrl: "https://example.test/privod", cisterny: [] },
  ],
  extra: {
    outages: [
      { uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", castObce: "Stodůlky", place: "Bellušova", start: "2099-01-02T08:00", endEst: "2099-01-02T12:00", addressesCount: 4, sourceUrl: "https://pre.example/1" },
      { uid: "tepl:1", provider: "veolia-energie", utility: "teplo", subUtility: "tepla-voda", kind: "porucha", status: "probiha", obec: "Brno", castObce: "Žabovřesky", place: "Údolní", start: "2099-01-01T01:00", endEst: "2099-01-03T12:00", addressesCount: 9, description: "Porucha rozvodu", sourceUrl: "https://teplo.example/1" },
      { uid: "bvk:1", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", obec: "Brno", castObce: "Líšeň", place: "Šrámkova", start: "2099-01-01T01:00", endEst: "2099-01-03T12:00", addressesCount: 2 },
    ],
    tankers: [{ typ: "Rozvoz", adresa: "Brno - Líšeň", instalovano: false, lat: 49.2, lon: 16.7 }],
  },
  sources: { events: { ok: true } },
};
const SNAP_HAVARIE = SNAP.havarie;
let snapReady = false;
const withSnap = async (fn) => {
  const { setArchiveLoader } = await import("../src/data.js");
  if (!snapReady) { setArchiveLoader(async () => ({ at: NOW, data: SNAP })); snapReady = true; }
  return fn();
};
const toolCall = (name, args, id = 1) => withSnap(() => call({ jsonrpc: "2.0", id, method: "tools/call", params: { _meta: META, name, arguments: args } }));

test("tools/call list_water_tankers: pražské i mimopražské cisterny, upravená adresa, čas aktualizace", () =>
  withSnap(async () => {
    const r = await toolCall("list_water_tankers", {});
    assert.equal(r.status, 200);
    assert.equal(r.body.result.resultType, "complete");
    const sc = r.body.result.structuredContent;
    assert.equal(sc.aktualizovano, NOW);
    assert.deepEqual(sc.cisterny.map((c) => [c.typ, c.adresa, c.instalovano]), [["Cisterna", "Bellušova 5", true], ["Rozvoz", "Brno - Líšeň", false]]);
    assert.equal(sc.cisterny[0].potvrzeno, "2026-12-30");
    assert.deepEqual(JSON.parse(r.body.result.content[0].text), sc);
    assert.equal(r.body.result.content[0].type, "text");
    assert.equal(r.body.result.isError, undefined);
  }));

test("tools/call list_outages: bez filtru vše, filtr oblasti a služby, vylukyPoznamka jen u oblasti", () =>
  withSnap(async () => {
    const all = (await toolCall("list_outages", {})).body.result.structuredContent;
    assert.deepEqual(all.havarie.map((h) => h.adresa), ["Bellušova 1, Praha 13", "Přívod 3, Praha 4"], "jen havárie s dopadem na dodávku");
    assert.deepEqual(all.havarie[0], { adresa: "Bellušova 1, Praha 13", castObce: "Stodůlky", mestskaCast: "Praha 13", upresneni: "úsek", pocetCisteren: 1, dotceneAdresy: "https://example.test/dopad" });
    assert.deepEqual(all.vyluky, [{ typ: "planovana", od: "2099-01-01T08:00", do: "2099-01-01T16:00", pocetAdres: 2, priklady: ["Ulice 1, Praha", "Ulice 2, Praha"] }]);
    assert.equal(all.vylukyPoznamka, undefined);
    assert.equal(all.ostatni.length, 3);
    assert.equal(all.aktualizovano, NOW);
    assert.deepEqual(all.ostatni.find((o) => o.sluzba === "elektrina"), { sluzba: "elektrina", typ: "planovana", stav: "planovana", provozovatel: "pre", misto: "Bellušova", obec: "Praha", od: "2099-01-02T08:00", do: "2099-01-02T12:00", pocetAdres: 4, popis: null, zdroj: "https://pre.example/1" });
    assert.equal(all.ostatni.find((o) => o.provozovatel === "veolia-energie").sluzba, "tepla-voda");
    assert.equal(all.ostatni.find((o) => o.provozovatel === "veolia-energie").popis, "Porucha rozvodu");

    const brno = (await toolCall("list_outages", { oblast: "Brno" })).body.result.structuredContent;
    assert.deepEqual(brno.ostatni.map((o) => o.provozovatel).sort(), ["bvk", "veolia-energie"]);
    assert.equal(brno.vyluky, undefined);
    assert.match(brno.vylukyPoznamka, /nejde filtrovat podle oblasti/);
    assert.deepEqual(brno.havarie, []);
    const cast = (await toolCall("list_outages", { oblast: "stodůlky" })).body.result.structuredContent;
    assert.deepEqual(cast.havarie.map((h) => h.adresa), ["Bellušova 1, Praha 13"], "část obce bez ohledu na velikost písmen a diakritiku");
    assert.deepEqual(cast.ostatni.map((o) => o.provozovatel), ["pre"]);
    const mc = (await toolCall("list_outages", { oblast: "Praha 13" })).body.result.structuredContent;
    assert.deepEqual(mc.havarie.map((h) => h.adresa), ["Bellušova 1, Praha 13"], "městská část");

    const el = (await toolCall("list_outages", { sluzba: "elektrina" })).body.result.structuredContent;
    assert.deepEqual(el.ostatni.map((o) => o.sluzba), ["elektrina"]);
    assert.deepEqual(el.havarie, [], "jiná služba než voda: žádné havárie vody");
    assert.equal(el.vyluky, undefined);
    assert.equal(el.vylukyPoznamka, undefined);
    const voda = (await toolCall("list_outages", { sluzba: "voda" })).body.result.structuredContent;
    assert.deepEqual(voda.ostatni.map((o) => o.provozovatel), ["bvk"]);
    assert.equal(voda.havarie.length, 2);
    assert.equal(voda.vyluky.length, 1);
    const vodaBrno = (await toolCall("list_outages", { sluzba: "voda", oblast: "Brno" })).body.result.structuredContent;
    assert.deepEqual(vodaBrno.ostatni.map((o) => o.provozovatel), ["bvk"]);
    assert.ok(vodaBrno.vylukyPoznamka);
    // neznámá služba = bez filtru služby
    assert.equal((await toolCall("list_outages", { sluzba: "kanalizace" })).body.result.structuredContent.ostatni.length, 3);
    for (const s of ["teplo", "plyn"]) assert.deepEqual((await toolCall("list_outages", { sluzba: s })).body.result.structuredContent.havarie, []);
    assert.equal((await toolCall("list_outages", { sluzba: "teplo" })).body.result.structuredContent.ostatni.length, 1);
    assert.equal((await toolCall("list_outages", { sluzba: "plyn" })).body.result.structuredContent.ostatni.length, 0);
  }));

test("tools/call: neznámý nástroj je chyba -32602, chyba nástroje isError s textem, bez parametrů projde", () =>
  withSnap(async () => {
    const u = await toolCall("smaz_vse", {});
    assert.equal(u.body.error.code, -32602);
    assert.match(u.body.error.message, /Neznámý nástroj: smaz_vse/);
    assert.equal(u.status, 200, "u modernějšího klienta bez hlavičky jen JSON-RPC chyba");
    const none = await withSnap(() => call({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { _meta: META, name: "list_water_tankers" } }));
    assert.equal(none.body.result.structuredContent.cisterny.length, 2);
    const noMeta = await call({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "list_outages" } }, { "Mcp-Name": "jiny" });
    assert.ok(noMeta.body.result.structuredContent, "starý klient: Mcp-Name se nekontroluje");
    // adresa nenalezena (příliš krátký dotaz) = isError, ne výjimka
    const short = await toolCall("check_address", { adresa: "ab" });
    assert.equal(short.body.result.isError, true);
    assert.equal(short.body.result.content[0].text, "Adresa nenalezena. Použijte tvar „Ulice číslo, obec“.");
    assert.equal(short.body.result.structuredContent, undefined);
    assert.equal(short.body.result.resultType, "complete");
  }));

test("tools/call check_address: celý tok RÚIAN -> stav adresy, a nedostupná adresní služba jako isError", () =>
  withSnap(async () => {
    const realFetch = globalThis.fetch;
    const urls = [];
    let down = false;
    globalThis.fetch = async (u) => {
      urls.push(String(u));
      if (down) throw new Error("síť");
      if (String(u).includes("/suggest")) return new Response(JSON.stringify({ suggestions: [{ text: "Bellušova 1867/50, Stodůlky, 15500 Praha 5", magicKey: "1_21761507", type: "AdresniMisto" }, { text: "Ulice", magicKey: "2_1", type: "Ulice" }] }));
      return new Response(JSON.stringify({ candidates: [{ address: "Bellušova 1867/50, Stodůlky, 15500 Praha 5", location: { x: 14.32, y: 50.04 } }] }));
    };
    try {
      const r = await toolCall("check_address", { adresa: "Bellušova 50 Praha" });
      const sc = r.body.result.structuredContent;
      assert.equal(r.body.result.isError, undefined);
      assert.equal(sc.adresa, "Bellušova 1867/50, Stodůlky, 15500 Praha 5");
      assert.equal(sc.pokryti, true);
      assert.equal(sc.teceVoda, true);
      assert.equal(sc.stavDodavky, "bez_hlaseneho_vypadku");
      assert.equal(sc.nejblizsiCisterny.length, 1);
      assert.equal(sc.nejblizsiCisterny[0].adresa, "Bellušova 5");
      assert.ok(sc.nejblizsiCisterny[0].vzdalenostM < 100);
      assert.ok(urls.every((u) => u.includes("cuzk.cz")), "jen ČÚZK");
      down = true;
      const e = await toolCall("check_address", { adresa: "Bellušova 51 Praha" });
      assert.equal(e.body.result.isError, true);
      assert.match(e.body.result.content[0].text, /Adresní služba ČÚZK teď neodpovídá/);
    } finally {
      globalThis.fetch = realFetch;
    }
  }));

// ---------- addressStatus: přesné hodnoty, hranice a zdroje dat ----------
test("stav adresy: voda z mapy Veolie (hlášenka), plánovaná výluka, zákal a nepitná; provozovatel a číslo hlášenky", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Bellušova 50, Praha", plna: "Bellušova 1805/50, Stodůlky, 15500 Praha 5", lat: 50.04107, lon: 14.32321, pokryti: true };
  const ev = (over) => ({ id: "e", kind: "probiha", start: "2026-12-30T08:00", end: "2099-01-01T16:00", nzv: false, zdroj: "PVK", addresses: [{ adresa: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321 }], polygons: [], ...over });
  const st = (events, extra = {}) => addressStatus(addr, { events, havarie: [], sources: { events: { ok: true, fetchedAt: "2026-12-30T10:00:00Z" } }, extra: { outages: [], ...extra } });

  const a = st([ev({ hlasenka: 4711, nzv: true, zdroj: "SVAS" })]);
  assert.equal(a.stavDodavky, "hlasen_vypadek");
  assert.equal(a.teceVoda, false);
  assert.deepEqual(a.vypadek, { typ: "přerušení dodávky", provozovatel: "SVAS", od: "2026-12-30T08:00", do: "2099-01-01T16:00", nahradniZasobovani: true, hlaseni: "4711" }, "číslo hlášenky mapy bez písmene h");
  assert.deepEqual(a.planovaneVyluky, []);

  const noRep = st([ev({ id: "7" })]);
  assert.equal(noRep.vypadek.hlaseni, undefined, "bez hlášenky se pole neuvádí");
  assert.equal(noRep.vypadek.nahradniZasobovani, false);
  assert.equal(noRep.vypadek.provozovatel, "PVK");

  const plan = st([ev({ hlasenka: 9, kind: "planovana", start: "2099-01-01T08:00" })]);
  assert.equal(plan.stavDodavky, "bez_hlaseneho_vypadku", "plánovaná výluka není výpadek");
  assert.equal(plan.teceVoda, true);
  assert.equal(plan.vypadek, null);
  assert.equal(plan.planovaneVyluky.length, 1);
  assert.equal(plan.planovaneVyluky[0].typ, "plánovaná výluka");
  assert.equal(plan.planovaneVyluky[0].hlaseni, "9");

  for (const [kind, typ] of [["zakal", "zákal vody"], ["nepitna", "nepitná voda"]]) {
    const q = st([ev({ kind })]);
    assert.equal(q.vypadek.typ, typ);
    assert.equal(q.stavDodavky, "bez_hlaseneho_vypadku", `${kind}: voda teče, jen není k pití`);
    assert.equal(q.teceVoda, true);
  }

  // voda z jiného zdroje než mapy Veolie (BVK): provozovatel = poskytovatel, hlášenka se neuvádí ani u uid začínajícího „h“
  const bvk = st([], { outages: [{ uid: "bvk:h5", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", start: "2026-12-30T08:00", endEst: "2099-01-01T16:00", addresses: [{ lat: 50.04107, lon: 14.32321 }] }] });
  assert.equal(bvk.vypadek.provozovatel, "bvk");
  assert.equal(bvk.vypadek.hlaseni, undefined);
  // uid mapy Veolie bez „h“ (id události) také bez hlášenky
  assert.equal(st([ev({ id: "12" })]).vypadek.hlaseni, undefined);
  // výpadek na jiné adrese se neukáže
  const far = st([ev({ addresses: [{ adresa: "Daleko 1, Praha", lat: 50.2, lon: 14.6 }] })]);
  assert.equal(far.vypadek, null);
  assert.equal(far.teceVoda, true);
});

test("stav adresy: další ulice bez vody do 2 km, ne plánované a ne stejná adresa", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321, pokryti: true };
  const mk = (kind, adresa, lat = 50.0415, lon = 14.3235) => ({ events: [{ id: "x", kind, start: "2026-12-30T08:00", end: "2099-01-01T00:00", addresses: [{ adresa, lat, lon }] }], havarie: [], sources: { events: { ok: true } }, extra: { outages: [] } });
  assert.equal(addressStatus(addr, mk("probiha", "Bellušova 52, Praha")).jineAdresyVUliciBezVody, true);
  assert.equal(addressStatus(addr, mk("planovana", "Bellušova 52, Praha")).jineAdresyVUliciBezVody, false, "plánovaná se nepočítá");
  assert.equal(addressStatus(addr, mk("probiha", "Bellušova 50, Praha")).jineAdresyVUliciBezVody, false, "stejná adresa není „jiná“");
  assert.equal(addressStatus(addr, mk("probiha", "Jiná 52, Praha")).jineAdresyVUliciBezVody, false, "jiná ulice");
  assert.equal(addressStatus(addr, mk("probiha", "Bellušova 52, Praha", 50.07, 14.32321)).jineAdresyVUliciBezVody, false, "dál než 2 km");
  assert.equal(addressStatus({ ...addr, nazev: "" }, mk("probiha", "Bellušova 52, Praha")).jineAdresyVUliciBezVody, false, "bez ulice");
});

test("stav adresy: stavDat a dataK podle zdroje vody adresy (mapa Veolie vs. vlastní zdroj vodárny)", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const base = { nazev: "Údolní 1, Brno", lat: 49.2, lon: 16.6 };
  const st = (sluzby, sources, extra = {}, pokryti) => addressStatus({ ...base, sluzby, ...(pokryti === undefined ? {} : { pokryti }) }, { events: [], havarie: [], sources, extra: { outages: [], ...extra } });
  const evOk = { events: { ok: true, fetchedAt: "2026-12-30T10:00:00Z" } };
  // bez informace o dodavateli: stav podle souhrnu mapy
  assert.deepEqual([st(null, evOk).stavDat, st(null, evOk).dataK, st(null, evOk).stavDodavky], ["aktualni", "2026-12-30T10:00:00Z", "bez_hlaseneho_vypadku"]);
  assert.equal(st(null, { events: { ok: true, stale: true } }).stavDat, "zastarala");
  assert.equal(st(null, { events: { ok: true, archived: true } }).stavDat, "zastarala");
  assert.equal(st(null, { events: { ok: false } }).stavDat, "nedostupna");
  assert.equal(st(null, {}).stavDat, "nedostupna");
  assert.equal(st(null, { events: { ok: false } }).dataK, null);
  // zdroj z mapy Veolie: rozhoduje jeho kód (failed/carried), ne souhrn
  const pvk = { voda: { zdroj: "PVK" } };
  assert.equal(st(pvk, evOk).stavDat, "aktualni");
  assert.equal(st(pvk, { events: { ok: true, failed: ["PVK"] } }).stavDat, "nedostupna");
  assert.equal(st(pvk, { events: { ok: true, failed: ["PVK"], carried: ["PVK"] } }).stavDat, "zastarala");
  assert.equal(st(pvk, { events: { ok: true, failed: ["SVAS"] } }).stavDat, "aktualni", "selhal jiný zdroj");
  assert.equal(st(pvk, { events: { ok: true, failed: ["PVK"] } }).stavDodavky, "nezname");
  assert.equal(st(pvk, { events: { ok: true, failed: ["PVK"] } }).teceVoda, null);
  // vlastní zdroj vodárny (BVK): stav z extra.meta, čas z něj, ne ze souhrnu mapy
  const bvk = { voda: { zdroj: "bvk" } };
  const meta = (m) => ({ meta: { bvk: m } });
  const ok = st(bvk, { events: { ok: false, fetchedAt: "2026-12-29T00:00:00Z" } }, meta({ ok: true, fetchedAt: "2026-12-30T11:00:00Z" }));
  assert.deepEqual([ok.stavDat, ok.dataK, ok.stavDodavky, ok.teceVoda], ["aktualni", "2026-12-30T11:00:00Z", "bez_hlaseneho_vypadku", true], "výpadek mapy Veolie se Brna netýká");
  const old = st(bvk, evOk, meta({ ok: false, fetchedAt: "2026-12-30T09:00:00Z" }));
  assert.deepEqual([old.stavDat, old.dataK, old.stavDodavky], ["zastarala", "2026-12-30T09:00:00Z", "bez_hlaseneho_vypadku"]);
  const gone = st(bvk, evOk, meta({ ok: false }));
  assert.deepEqual([gone.stavDat, gone.dataK, gone.stavDodavky, gone.teceVoda], ["nedostupna", null, "nezname", null]);
  // neznámý zdroj (bez meta): záloha = souhrn mapy
  assert.equal(st({ voda: { zdroj: "neznamy" } }, evOk).stavDat, "aktualni");
  // poskytovatel místo klíče zdroje: „veolia-svas“ = SVAS
  assert.equal(st({ voda: { zdroj: "veolia-svas" } }, { events: { ok: true, failed: ["SVAS"] } }).stavDat, "nedostupna");
  // adresa mimo pokrytí: stav neznáme, i když zdroj běží
  const out = st(pvk, evOk, {}, false);
  assert.deepEqual([out.pokryti, out.stavDodavky, out.teceVoda, out.stavDat], [false, "nezname", null, "aktualni"]);
  // hlášený výpadek platí vždy, i mimo pokrytí / bez dat
  const hit = addressStatus({ ...base, pokryti: false }, { events: [{ id: "1", kind: "probiha", start: "2026-12-30T08:00", end: "2099-01-01T00:00", addresses: [{ adresa: "Údolní 1, Brno", lat: 49.2, lon: 16.6 }] }], havarie: [], sources: { events: { ok: false } }, extra: { outages: [] } });
  assert.deepEqual([hit.stavDodavky, hit.teceVoda], ["hlasen_vypadek", false]);
});

test("stav adresy: adresa v odpovědi, zdroje a stavSluzeb po službách (plánovaná, probíhá, ulice, nic)", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Údolní 30, Praha", lat: 50.03, lon: 14.41, pokryti: true };
  const base = { events: [], havarie: [], sources: { events: { ok: true } } };
  const o = (over) => ({ uid: "x", provider: "pre", utility: "elektrina", kind: "porucha", status: "probiha", obec: "Praha", place: "Údolní", start: "2026-12-30T08:00", endEst: "2099-01-01T00:00", lat: 50.03, lon: 14.41, addresses: [{ lat: 50.03, lon: 14.41 }], sourceUrl: "https://z.example", ...over });
  const s0 = addressStatus(addr, { ...base, extra: { outages: [] } });
  assert.equal(s0.adresa, "Údolní 30, Praha", "bez plné adresy název");
  assert.equal(addressStatus({ ...addr, plna: "Údolní 30/51, Braník, 14700 Praha 4" }, { ...base, extra: { outages: [] } }).adresa, "Údolní 30/51, Braník, 14700 Praha 4");
  assert.deepEqual(s0.stavSluzeb, { elektrina: "bez_hlaseneho_vypadku", teplo: "bez_hlaseneho_vypadku" });
  assert.equal(s0.zdroje, base.sources);
  assert.match(s0.poznamka, /Neoficiální údaje/);
  assert.deepEqual([s0.pokryti, s0.lat, s0.lon], [true, 50.03, 14.41]);
  assert.equal(addressStatus({ ...addr, pokryti: undefined }, { ...base, extra: { outages: [] } }).pokryti, true, "neznámé pokrytí se nehlásí jako mimo pokrytí");
  const st = (...outs) => addressStatus(addr, { ...base, extra: { outages: outs } });
  assert.equal(st(o()).stavSluzeb.elektrina, "hlasen_vypadek");
  assert.equal(st(o({ status: "planovana", kind: "planovana" })).stavSluzeb.elektrina, "planovana_odstavka");
  assert.equal(st(o({ status: "planovana" }), o({ uid: "y" })).stavSluzeb.elektrina, "hlasen_vypadek", "probíhající má přednost před plánovanou");
  const teplo = st(o({ utility: "teplo", provider: "vecr" }));
  assert.deepEqual(teplo.stavSluzeb, { elektrina: "bez_hlaseneho_vypadku", teplo: "hlasen_vypadek" });
  assert.deepEqual(teplo.ostatniSluzby, [{ sluzba: "teplo", typ: "porucha", stav: "probiha", provozovatel: "vecr", od: "2026-12-30T08:00", do: "2099-01-01T00:00", popis: null, zdroj: "https://z.example" }]);
  const tv = st(o({ utility: "teplo", subUtility: "tepla-voda", description: "Teplá voda neteče" }));
  assert.equal(tv.ostatniSluzby[0].sluzba, "tepla-voda");
  assert.equal(tv.ostatniSluzby[0].popis, "Teplá voda neteče");
  assert.equal(tv.stavSluzeb.teplo, "hlasen_vypadek", "teplá voda počítá do tepla");
  assert.equal(st(o({ utility: "teplo", subUtility: "tepla-voda", status: "planovana" })).stavSluzeb.teplo, "planovana_odstavka");
  assert.equal(st(o({ utility: "plyn" })).ostatniSluzby.length, 1);
  assert.deepEqual(st(o({ utility: "plyn" })).stavSluzeb, { elektrina: "bez_hlaseneho_vypadku", teplo: "bez_hlaseneho_vypadku" });
});

test("stav adresy: omezení v ulici jen pro ulici adresy a ne u „možných“ omezení", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const addr = { nazev: "Údolní 30, Praha", plna: "Údolní 30/51, Braník, 14700 Praha 4", lat: 50.03, lon: 14.41, pokryti: true };
  const pre = (over) => ({ uid: "pre:u", provider: "pre", utility: "elektrina", kind: "planovana", status: "probiha", obec: "Praha", castObce: "Braník", place: "Údolní · Praha 4 - Braník", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", streets: [], streetsPart: ["Údolní"], addresses: [], sourceUrl: "https://pre.example/u", ...over });
  const st = (o, a = addr) => addressStatus(a, { events: [], havarie: [], sources: { events: { ok: true } }, extra: { outages: [o] } });
  const u = st(pre());
  assert.deepEqual(u.omezeniVUlici, [{ sluzba: "elektrina", typ: "planovana", stav: "probiha", provozovatel: "pre", misto: "Údolní · Praha 4 - Braník", od: "2026-12-14T08:00", do: "2099-12-14T14:00", presnost: "ulice_bez_cisel", zdroj: "https://pre.example/u" }]);
  assert.equal(st(pre({ maybe: true })).omezeniVUlici.length, 0, "možné omezení se do ulice nepřipočítá");
  assert.equal(st(pre({ streetsPart: ["Jiná"] })).omezeniVUlici.length, 0, "jiná ulice");
  assert.equal(st(pre(), { ...addr, nazev: "Jiná 30, Praha", plna: "Jiná 30/51, Braník, 14700 Praha 4" }).omezeniVUlici.length, 0);
  const tv = st(pre({ utility: "teplo", subUtility: "tepla-voda" }));
  assert.equal(tv.omezeniVUlici[0].sluzba, "tepla-voda");
  assert.equal(tv.stavSluzeb.elektrina, "bez_hlaseneho_vypadku");
  assert.equal(tv.ostatniSluzby.length, 0);
});

test("stav adresy: cisterny řazené podle vzdálenosti, limit, přesné pole a odkaz na navigaci", async () => {
  const { addressStatus } = await import("../src/agents.js");
  const here = { lat: 50.04, lon: 14.32 };
  const t = (n, dLat, over = {}) => ({ typ: "Cisterna", adresa: `A${n}`, instalovano: n % 2 === 0, lat: here.lat + dLat, lon: here.lon, ...over });
  const havarie = [{ adresa: "H", cisterny: [t(1, 0.01), t(2, 0.002), t(3, 0.02), t(4, 0.004, { lat: undefined, lon: undefined }), t(5, 0.03), t(6, 0.0001), t(7, 0.0305)], impactsUrl: "u" }];
  const data = { events: [], havarie, sources: { events: { ok: true } }, extra: { outages: [] } };
  const s = addressStatus({ nazev: "X 1, Praha", ...here }, data);
  assert.deepEqual(s.nejblizsiCisterny.map((c) => c.adresa), ["A6", "A2", "A1", "A3", "A5"], "řazeno od nejbližší, bez bodu pryč, nejvýš 5, A7 (3,4 km) až za limitem");
  assert.equal(addressStatus({ nazev: "X 1, Praha", ...here }, data, { tankerLimit: 2 }).nejblizsiCisterny.length, 2);
  const c = s.nejblizsiCisterny[0];
  assert.deepEqual(Object.keys(c).sort(), ["adresa", "lat", "lon", "naMiste", "navigace", "potvrzeno", "typ", "vzdalenostM"]);
  assert.equal(c.naMiste, true);
  assert.equal(c.vzdalenostM, 11);
  assert.equal(c.navigace, `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}&travelmode=walking`);
  // hranice 5 km: 0.045° ≈ 5 003 m je venku, 0.0448° ≈ 4 981 m uvnitř
  const edge = (d) => addressStatus({ nazev: "X 1, Praha", ...here }, { ...data, havarie: [{ adresa: "H", cisterny: [t(1, d)] }] }).nejblizsiCisterny.length;
  assert.equal(edge(0.0448), 1);
  assert.equal(edge(0.0453), 0);
  // přesně 5 000 m (po zaokrouhlení) ještě platí: vzdálenost najdeme prohledáním malého kroku
  const { distanceM } = await import("../src/notify.js");
  let d = 0.0448;
  while (Math.round(distanceM(here, { lat: here.lat + d, lon: here.lon })) < 5000) d += 0.0000005;
  assert.equal(Math.round(distanceM(here, { lat: here.lat + d, lon: here.lon })), 5000);
  assert.equal(edge(d), 1, "přesně 5 km ještě ano");
  assert.equal(edge(d + 0.00002), 0, "o 2 m dál už ne");
});

test("tools/call: chyba při zpracování dat se vrátí jako isError s textem, ne jako výjimka serveru", async () => {
  // snapshot je v paměti (30 s) a loader vrací odkaz na SNAP – chybu vyvoláme dočasnou úpravou SNAP
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(JSON.stringify(String(u).includes("/suggest") ? { suggestions: [{ text: "A 1, Praha", magicKey: "1_1", type: "AdresniMisto" }] } : { candidates: [{ address: "A 1, Praha", location: { x: 14, y: 50 } }] }));
  try {
    await withSnap(async () => {
      // stav bez pole `havarie` shodí výpočet cisteren – server to musí převést na isError
      SNAP.havarie = undefined;
      try {
        const r = await toolCall("check_address", { adresa: "A 1 Praha" });
        assert.equal(r.status, 200);
        assert.equal(r.body.result.isError, true);
        assert.match(r.body.result.content[0].text, /^Chyba: /);
        assert.equal(r.body.result.structuredContent, undefined);
        assert.equal(r.body.error, undefined);
      } finally {
        SNAP.havarie = SNAP_HAVARIE;
      }
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});
