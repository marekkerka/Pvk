// Relay JSON zdrojů Veolie z domácího připojení (ADR 0040, doplněk 31. 12. 2026): plán, uložení, záloha při selhání
// přímého stažení, stáří. Bez sítě: fetch vrací chybu, pokud test neřekne jinak.
import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { handleRelay, loadRelay, JSON_KEYS } from "../src/relay.js";
import { viaRelay, RELAY_FRESH, loadEvents, loadExtraEvents, eventsUrl, parseEventFeatures } from "../src/wfs.js";
import { loadVecr, loadNzv, loadBvk, parseVecr, parseNzv, parseBvk, VECR_URL, NZV_URL, BVK_URL } from "../src/sources.js";

const realFetch = globalThis.fetch;
const down = async () => {
  throw new Error("The operation was aborted");
};
globalThis.fetch = down;
afterEach(() => {
  globalThis.fetch = down;
  mock.restoreAll();
});
test.after(() => {
  globalThis.fetch = realFetch;
});

const rq = (url, body, { token = "tajny", method = "POST" } = {}) =>
  new Request(`https://vypadlo.cz${url}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(method === "POST" ? { body } : {}) });
const j = async (r) => [r.status, await r.json()];
const fresh = (json, ageMs = 60_000) => ({ at: new Date(Date.now() - ageMs).toISOString(), json });
const pt = (props, lon = 14.42, lat = 50.08) => ({ id: `f${props.ID ?? props.id}`, properties: props, geometry: { type: "Point", coordinates: [lon, lat] } });

test("relay plán: jen GET s tokenem, vrací klíče a URL zdrojů Veolie (URL drží Worker)", async () => {
  const env = { RELAY_TOKEN: "tajny" };
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/plan", null, { method: "GET", token: "jiny" }), env, "plan")), [401, { error: "Neautorizováno" }]);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/plan", "x"), env, "plan")), [405, { error: "Jen GET" }]);
  const [st, body] = await j(await handleRelay(rq("/api/relay/plan", null, { method: "GET" }), env, "plan"));
  assert.equal(st, 200);
  assert.deepEqual(body.items.map((i) => i.key), ["wfs-pvk", "wfs-scvk", "nzv", "vecr", "bvk"]);
  const by = Object.fromEntries(body.items.map((i) => [i.key, i.url]));
  assert.equal(by["wfs-pvk"], eventsUrl(["PVK"]));
  assert.match(new URL(by["wfs-pvk"]).searchParams.get("FILTER"), /<Literal>PVK<\/Literal>/);
  assert.match(by["wfs-scvk"], /^https:\/\/uap\.scvk\.cz\/geom\/wfs\?.*typeName=PPU_PU_OM/);
  assert.equal(by.nzv, NZV_URL);
  assert.equal(by.vecr, VECR_URL);
  assert.equal(by.bvk, BVK_URL);
  assert.equal(Object.keys(JSON_KEYS).length, 5);
});

test("relay JSON: uloží rozparsované, ne-JSON a skalár odmítne (poslední dobrá data zůstanou), limit 1,5 MB", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db, RELAY_TOKEN: "tajny" };
  const at = new Date("2026-12-31T10:00:00Z");
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/nzv", '{"features":[1]}'), env, "nzv", at)), [200, { ok: true }]);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/nzv", "<html>504</html>"), env, "nzv")), [400, { error: "Tělo není JSON" }]);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/nzv", "42"), env, "nzv")), [400, { error: "Tělo není JSON" }]);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/nzv", "null"), env, "nzv")), [400, { error: "Tělo není JSON" }]);
  assert.equal((await handleRelay(rq("/api/relay/vecr", "x".repeat(1500 * 1024 + 1)), env, "vecr")).status, 413);
  const big = JSON.stringify({ features: [], pad: "x".repeat(1400 * 1024) });
  assert.equal((await handleRelay(rq("/api/relay/vecr", big), env, "vecr", at)).status, 200, "JSON nad 600 kB projde");
  assert.equal((await handleRelay(rq("/api/relay/chevak", "x".repeat(600 * 1024 + 1)), env, "chevak")).status, 413, "HTML limit beze změny");
  assert.equal((await handleRelay(rq("/api/relay/nzv", "{}", { token: "jiny" }), env, "nzv")).status, 401);
  const r = await loadRelay(db);
  assert.deepEqual(r.nzv, { at: "2026-12-31T10:00:00.000Z", json: { features: [1] } });
  assert.equal(r.vecr.json.pad.length, 1400 * 1024);
  assert.equal(r.vecr.at, "2026-12-31T10:00:00.000Z");
});

test("viaRelay: přímé stažení má přednost; při chybě čerstvý relay; starý nebo chybějící = původní chyba", async () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const ok = async () => ({ d: 1 });
  const bad = async () => {
    throw new Error("timeout");
  };
  const rel = (ageMs) => ({ k: { at: new Date(now - ageMs).toISOString(), json: { r: 1 } } });
  const logs = [];
  mock.method(console, "log", (s) => logs.push(JSON.parse(s)));
  assert.deepEqual(await viaRelay(ok, rel(0), "k", now), { d: 1 });
  assert.equal(logs.length, 0);
  assert.deepEqual(await viaRelay(bad, rel(RELAY_FRESH), "k", now), { r: 1 }, "přesně na hranici stáří ještě platí");
  assert.deepEqual(logs[0], { relay: "k", at: new Date(now - RELAY_FRESH).toISOString(), direct: "timeout" });
  await assert.rejects(viaRelay(bad, rel(RELAY_FRESH + 1), "k", now), /timeout/);
  await assert.rejects(viaRelay(bad, null, "k", now), /timeout/);
  await assert.rejects(viaRelay(bad, rel(0), "jiny", now), /timeout/);
  await assert.rejects(viaRelay(bad, { k: { at: "nesmysl", json: {} } }, "k", now), /timeout/, "neplatný čas = neplatná data");
  await assert.rejects(viaRelay(bad, { k: { at: new Date(now).toISOString() } }, "k", now), /timeout/, "bez json");
  assert.equal(RELAY_FRESH, 20 * 60 * 1000);
});

test("loadVecr / loadNzv: mapa Veolie z Workeru neodpovídá -> data z relay, parsovaná stejně", async () => {
  mock.method(console, "log", () => {});
  const vecr = {
    features: [
      { fid: "a", properties: { SPOLECNOST: "Veolia Energie ČR", OM_CISLO: "OM1", ULICE: "Rodimcevova", MESTO: "Ostrava", TYP: "Prob", OMEZENI: "Teplo", ZAHAJENI: "2026-12-31T11:00:00", UKONCENI: "2026-12-31T16:00:00", FORMAT: "C" }, geometry: { type: "Point", coordinates: [18.25, 49.79] } },
    ],
  };
  const nzv = { features: [{ properties: { adresa: "Náměstí 1, Kolín", instalovano: 1 }, geometry: { type: "Point", coordinates: [15.2, 50.03] } }] };
  const relay = { vecr: fresh(vecr), nzv: fresh(nzv) };
  const v = await loadVecr({ relay });
  assert.ok(v.length > 0);
  assert.deepEqual(v, parseVecr(vecr));
  assert.deepEqual(await loadNzv({ relay }), parseNzv(nzv));
  await assert.rejects(loadVecr({ relay: { vecr: fresh(vecr, RELAY_FRESH + 60_000) } }), /aborted/);
  await assert.rejects(loadNzv({}), /aborted/);
  await assert.rejects(loadNzv(), /aborted/);
});

test("loadEvents PVK: relay klíč wfs-pvk při chybě; ostatní vodárny (více kódů) relay nepoužijí", async () => {
  mock.method(console, "log", () => {});
  const gj = { features: [pt({ id: 7, hlasenka: "H7", zdroj: "PVK", typ: "Prob", format: "C" })] };
  const list = await loadEvents(["PVK"], { "wfs-pvk": fresh(gj) });
  assert.deepEqual(list, parseEventFeatures(gj.features));
  assert.equal(list[0].hlasenka, "H7");
  await assert.rejects(loadEvents(["SCV", "SVAS"], { "wfs-pvk": fresh(gj) }), /aborted/);
  await assert.rejects(loadEvents(["PVK"]), /aborted/);
  // přímé stažení funguje -> relay se nepoužije
  globalThis.fetch = async () => new Response(JSON.stringify({ features: [] }), { status: 200 });
  assert.deepEqual(await loadEvents(["PVK"], { "wfs-pvk": fresh(gj) }), []);
});

test("loadExtraEvents: SčVK z relay (pole na malá, zdroj doplněn), Plzeň bez relay selže -> failed jen VP", async () => {
  mock.method(console, "log", () => {});
  const gj = { features: [pt({ ID: 5, HLASENKA: "S1", FORMAT: "C", TYP_UDALOSTI: "2010", DATUM_ZAHAJENI: "1.12.2026 8:05" }, 14.0, 50.6)] };
  const list = await loadExtraEvents({ "wfs-scvk": fresh(gj) });
  assert.deepEqual(list.failed, ["VP"]);
  assert.equal(list.length, 1);
  assert.equal(list[0].zdroj, "SCVK");
  assert.equal(list[0].hlasenka, "S1");
  assert.equal(list[0].kind, "zakal");
  await assert.rejects(loadExtraEvents(), /aborted/);
});

test("loadBvk: z Workeru neodpovídá -> data z relay; staré nebo žádné = chyba zdroje", async () => {
  mock.method(console, "log", () => {});
  const gj = { features: [pt({ CISLO: "B1", TYP: "Havárie", ULICE: "Lidická", OBEC: "Brno", DATUM_ZAHAJENI: "2026-12-31T08:00:00", DATUM_UKONCENI: "2026-12-31T16:00:00" }, 16.6, 49.2)] };
  assert.deepEqual(await loadBvk({ relay: { bvk: fresh(gj) } }), parseBvk(gj));
  assert.deepEqual(await loadBvk({ relay: { bvk: fresh({ features: [] }) } }), [], "prázdný seznam = nic nehlásí");
  await assert.rejects(loadBvk({ relay: { bvk: fresh(gj, RELAY_FRESH + 60_000) } }), /aborted/);
  await assert.rejects(loadBvk(), /aborted/);
});
