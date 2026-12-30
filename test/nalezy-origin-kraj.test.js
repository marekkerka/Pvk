// Nálezy z mutačního testování: politika Origin veřejného MCP a přednost názvu obce před obdélníkem Prahy v krajOf.
import test from "node:test";
import assert from "node:assert/strict";
import { handleMcp } from "../src/agents.js";
import { krajOf } from "../src/kraje.js";

const ping = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" });
const call = async (origin) => handleMcp(new Request("https://vypadlo.cz/mcp", { method: "POST", headers: origin === undefined ? {} : { Origin: origin }, body: ping }));

test("MCP Origin: https a localhost projdou, http jinde, neplatný a cizí schéma ne, chybějící ano", async () => {
  for (const ok of ["https://claude.ai", "https://evil.example", "https://localhost", "http://localhost:3000", "http://127.0.0.1", "http://[::1]:8000", undefined]) {
    assert.equal((await call(ok)).status, 200, String(ok));
  }
  for (const bad of ["http://evil.example", "http://vypadlo.cz", "http://localhost.evil.example", "http://127.0.0.2", "null", "nejde-url", "ftp://evil.example", "javascript:alert(1)"]) {
    assert.equal((await call(bad)).status, 403, bad);
  }
});

test("MCP Origin: odmítnutí je JSON-RPC chyba s CORS a bez zpracování těla", async () => {
  const r = await call("http://evil.example");
  assert.equal(r.status, 403);
  assert.equal(r.headers.get("access-control-allow-origin"), "*");
  assert.equal((await r.json()).error.message, "Origin not allowed");
});

test("krajOf: obec mimo Prahu uvnitř obdélníku Prahy patří svému kraji", () => {
  const sc = "stredocesky-kraj";
  assert.equal(krajOf({ obec: "Černošice", lat: 49.9457, lon: 14.3195 }).slug, sc);
  assert.equal(krajOf({ obec: "Říčany", lat: 49.99, lon: 14.66 }).slug, sc);
  assert.equal(krajOf({ obec: "Klecany", lat: 50.174, lon: 14.41 }).slug, sc); // obec není sídlo ORP → nejbližší ORP
  assert.equal(krajOf({ obec: "Roztoky", lat: 50.16, lon: 14.4 }).slug, sc);
  assert.equal(krajOf({ obec: "Jesenice", lat: 49.96, lon: 14.51 }).slug, sc);
});

test("krajOf: Praha zůstává Prahou (název obce, městská část, souřadnice bez obce)", () => {
  assert.equal(krajOf({ obec: "Praha", lat: 50.08, lon: 14.43 }).slug, "praha");
  assert.equal(krajOf({ obec: "Praha", lat: null, lon: null }).slug, "praha");
  assert.equal(krajOf({ obec: "Praha 5", lat: 50.07, lon: 14.4 }).slug, "praha");
  assert.equal(krajOf({ obec: "Praha-Zbraslav" }).slug, "praha");
  assert.equal(krajOf({ obec: null, lat: 50.08, lon: 14.43 }).slug, "praha");
  assert.equal(krajOf({ obec: "", lat: 50.08, lon: 14.43 }).slug, "praha");
  assert.equal(krajOf({ lat: 50.08, lon: 14.43 }).slug, "praha");
});

test("krajOf: ostatní větve beze změny (ORP podle názvu, nejbližší ORP, mimo Česko, nic)", () => {
  assert.equal(krajOf({ obec: "Brno", lat: null, lon: null }).slug, "jihomoravsky-kraj");
  assert.equal(krajOf({ obec: "Neznámá Lhota", lat: 49.2, lon: 16.6 }).slug, "jihomoravsky-kraj");
  assert.equal(krajOf({ lat: 40, lon: 0 }), null);
  assert.equal(krajOf({ obec: "Neznámá Lhota" }), null);
});
