// Přesné chování src/wfs.js (klient WFS mapy Veolie/PVK) a src/store.js (D1 úložiště odběrů).
// Žádná síť: fetch je nahrazený a po každém testu vrácen.
import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  addressLayerUrl,
  loadEvents,
  loadExtraEvents,
  parseEventFeatures,
  pragueNow,
  filterCurrentEvents,
  normalizeQuery,
  geocodePvkAddress,
  veoliaKey,
  zdrojUrl,
  ZDROJE,
  EXTRA_WFS,
} from "../src/wfs.js";
import { d1Store, memoryStore, storeFor } from "../src/store.js";
import { memoryD1 } from "./d1.js";

const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("{}", { status: 503 });
afterEach(() => {
  globalThis.fetch = async () => new Response("{}", { status: 503 });
  mock.timers.reset();
});

/** Nahradí fetch: handler(url, init) -> objekt (JSON) nebo Response. Vrací seznam volání. */
function stubFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    const r = await handler(String(url), init, calls.length - 1);
    return r instanceof Response ? r : new Response(JSON.stringify(r), { status: 200 });
  };
  return calls;
}
const q = (url) => new URL(url).searchParams;

const pt = (props, lon, lat) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: [lon, lat] } });

// ---------- addressLayerUrl ----------

test("addressLayerUrl: jedna ulice -> jeden PropertyIsLike bez <Or>, maxFeatures 4000", () => {
  const u = new URL(addressLayerUrl(["Hábova"]));
  assert.equal(u.origin + u.pathname, "https://mapy.veoliavoda.cz/geom/wfs");
  const p = u.searchParams;
  assert.equal(p.get("service"), "WFS");
  assert.equal(p.get("version"), "1.0.0");
  assert.equal(p.get("request"), "GetFeature");
  assert.equal(p.get("typeName"), "c_adresa");
  assert.equal(p.get("outputFormat"), "json");
  assert.equal(p.get("maxFeatures"), "4000");
  assert.equal(
    p.get("FILTER"),
    '<Filter><PropertyIsLike wildCard="*" singleChar="?" escape="!"><PropertyName>nazev</PropertyName><Literal>Hábova *, Praha</Literal></PropertyIsLike></Filter>',
  );
});

test("addressLayerUrl: více ulic -> <Or>, nejvýše 12, v pořadí; speciální znaky se escapují", () => {
  const streets = Array.from({ length: 15 }, (_, i) => `Ulice${i}`);
  const f = q(addressLayerUrl(streets)).get("FILTER");
  assert.ok(f.startsWith("<Filter><Or><PropertyIsLike"));
  assert.ok(f.endsWith("</PropertyIsLike></Or></Filter>"));
  assert.equal((f.match(/<PropertyIsLike /g) || []).length, 12);
  assert.ok(f.includes("<Literal>Ulice0 *, Praha</Literal>"));
  assert.ok(f.includes("<Literal>Ulice11 *, Praha</Literal>"));
  assert.ok(!f.includes("Ulice12"));
  assert.ok(f.indexOf("Ulice1 ") < f.indexOf("Ulice2 "));

  const esc = q(addressLayerUrl(['A*B?C!D & <E> "F"'])).get("FILTER");
  assert.ok(esc.includes("<Literal>A!*B!?C!!D &amp; &lt;E&gt; &quot;F&quot; *, Praha</Literal>"));
});

test("addressLayerUrl: dvě ulice už jsou <Or>", () => {
  const f = q(addressLayerUrl(["A", "B"])).get("FILTER");
  assert.ok(f.startsWith("<Filter><Or>"));
  assert.equal((f.match(/<PropertyIsLike /g) || []).length, 2);
});

// ---------- veoliaKey, zdrojUrl, konstanty ----------

test("veoliaKey: hlášenka má přednost před id", () => {
  assert.equal(veoliaKey({ hlasenka: "2026/123", id: "9" }), "h2026/123");
  assert.equal(veoliaKey({ hlasenka: null, id: "9" }), "id9");
  assert.equal(veoliaKey({ id: 0 }), "id0");
});

test("zdrojUrl: vlastní weby extra serverů, jinak mapa Veolie s kódovaným branch", () => {
  assert.equal(zdrojUrl("SCVK"), "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/");
  assert.equal(zdrojUrl("VP"), "https://www.vodarna.cz/havarie/");
  assert.equal(zdrojUrl("PVK"), "https://mapy.veoliavoda.cz/udalosti/?branch=PVK");
  assert.equal(zdrojUrl("A B&C"), "https://mapy.veoliavoda.cz/udalosti/?branch=A%20B%26C");
});

test("ZDROJE a EXTRA_WFS: pevný seznam provozovatelů", () => {
  assert.deepEqual(ZDROJE, ["PVK", "SCV", "SVAS", "VODASOK", "PRIBRAM", "VZ", "VOSROK", "RAVOS", "MOVO", "KHP"]);
  assert.deepEqual(
    EXTRA_WFS.map((x) => [x.zdroj, x.base, x.typeName]),
    [
      ["SCVK", "https://uap.scvk.cz/geom/wfs", "PPU_PU_OM"],
      ["VP", "https://mapy.vodarna.cz/geom/wfs", "PPU_PU_OM"],
    ],
  );
});

// ---------- loadEvents ----------

const SAMPLE = {
  type: "FeatureCollection",
  features: [
    pt({ id: 1, zdroj: "PVK", hlasenka: "2026/7", typ: "Hav", format: "C", datum_zahajeni: "26.11.2026 22:00", datum_ukonceni: "27.11.2026 6:30", nzasobovani: 1 }, 14.4, 50.1),
    pt({ id: 1, zdroj: "PVK", hlasenka: "2026/7", format: "A", adresa: "Hábova 1518/26, Praha 5" }, 14.3, 50.05),
  ],
};

test("loadEvents: výchozí dotaz = všichni provozovatelé v <Or>, vrstva ppu_pu_om, UA hlavička", async () => {
  const calls = stubFetch(() => SAMPLE);
  const list = await loadEvents();
  assert.equal(calls.length, 1);
  const p = q(calls[0].url);
  assert.equal(calls[0].url.split("?")[0], "https://mapy.veoliavoda.cz/geom/wfs");
  assert.equal(p.get("typeName"), "ppu_pu_om");
  assert.equal(p.get("outputFormat"), "json");
  assert.equal(p.get("maxFeatures"), null);
  const expected = "<Filter><Or>" + ZDROJE.map((z) => `<PropertyIsEqualTo><PropertyName>zdroj</PropertyName><Literal>${z}</Literal></PropertyIsEqualTo>`).join("") + "</Or></Filter>";
  assert.equal(p.get("FILTER"), expected);
  assert.match(calls[0].init.headers["User-Agent"], /^vypadlo\.cz\/1\.0/);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, "1");
  assert.deepEqual(list[0].centroid, [50.1, 14.4]);
  assert.deepEqual(list[0].addresses, [{ adresa: "Hábova 1518/26, Praha 5", lat: 50.05, lon: 14.3 }]);
});

test("loadEvents: jeden zdroj bez <Or>, escapuje se; chybějící features -> []", async () => {
  const calls = stubFetch(() => ({}));
  assert.deepEqual(await loadEvents(["A&B"]), []);
  assert.equal(q(calls[0].url).get("FILTER"), "<Filter><PropertyIsEqualTo><PropertyName>zdroj</PropertyName><Literal>A&amp;B</Literal></PropertyIsEqualTo></Filter>");
});

test("loadEvents: HTTP chyba a neplatný JSON vyhodí výjimku s URL", async () => {
  stubFetch(() => new Response("nic", { status: 502 }));
  await assert.rejects(loadEvents(["PVK"]), /HTTP 502 pro https:\/\/mapy\.veoliavoda\.cz\/geom\/wfs\?/);
  stubFetch(() => new Response("<html>WAF block page</html>", { status: 200 }));
  await assert.rejects(loadEvents(["PVK"]), /Neplatná JSON odpověď z https:\/\/mapy\.veoliavoda\.cz.*<html>WAF block page<\/html>/);
});

test("loadEvents: timeout 25 s (přesně) přeruší požadavek", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let signal;
  stubFetch((url, init) => {
    signal = init.signal;
    return new Promise(() => {});
  });
  loadEvents(["PVK"]).catch(() => {});
  await new Promise((r) => setImmediate(r));
  mock.timers.tick(24999);
  assert.equal(signal.aborted, false);
  mock.timers.tick(1);
  assert.equal(signal.aborted, true);
});

// ---------- loadExtraEvents ----------

test("loadExtraEvents: stahuje oba servery celé, názvy polí převede na malá a doplní zdroj", async () => {
  const calls = stubFetch((url) =>
    url.startsWith("https://uap.scvk.cz")
      ? { features: [pt({ ID: 5, HLASENKA: "S1", FORMAT: "C", TYP_UDALOSTI: "2010", DATUM_ZAHAJENI: "1.2.2026 8:05" }, 14.5, 50.0)] }
      : { features: [pt({ ID: 6, ZDROJ: "VPX", TYP: "Prip", FORMAT: "C" }, 13.4, 49.7)] },
  );
  const list = await loadExtraEvents();
  assert.equal(calls.length, 2);
  const c0 = new URL(calls[0].url);
  assert.equal(c0.origin + c0.pathname, "https://uap.scvk.cz/geom/wfs");
  assert.equal(c0.searchParams.get("typeName"), "PPU_PU_OM");
  assert.equal(c0.searchParams.get("outputFormat"), "json");
  assert.equal(c0.searchParams.get("request"), "GetFeature");
  assert.equal(c0.searchParams.get("version"), "1.0.0");
  assert.equal(c0.searchParams.get("FILTER"), null);
  assert.equal(calls[1].url.split("?")[0], "https://mapy.vodarna.cz/geom/wfs");
  assert.deepEqual(list.failed, []);
  const by = Object.fromEntries(list.map((e) => [e.id, e]));
  assert.equal(by["5"].zdroj, "SCVK");
  assert.equal(by["5"].hlasenka, "S1");
  assert.equal(by["5"].kind, "zakal");
  assert.equal(by["5"].start, "2026-02-01T08:05");
  assert.equal(by["6"].zdroj, "VPX"); // zdroj z dat má přednost
  assert.equal(by["6"].kind, "planovana");
  assert.deepEqual(list.map((e) => e.id), ["5", "6"]); // záškodnický kind „zakal“ ≠ probiha: pořadí dává řazení podle začátku
});

test("loadExtraEvents: chybějící properties -> zdroj z konfigurace; jeden server spadne -> failed + log", async () => {
  const logs = [];
  mock.method(console, "log", (s) => logs.push(s));
  try {
    stubFetch((url) => (url.includes("scvk") ? new Response("x", { status: 500 }) : { features: [{ id: "f1", geometry: { type: "Point", coordinates: [14, 50] } }] }));
    const list = await loadExtraEvents();
    assert.deepEqual(list.failed, ["SCVK"]);
    assert.equal(list.length, 1);
    assert.equal(list[0].zdroj, "VP");
    assert.equal(list[0].id, "f1");
    assert.equal(logs.length, 1);
    const l = JSON.parse(logs[0]);
    assert.equal(l.source, "SCVK");
    assert.match(l.error, /^HTTP 500 pro https:\/\/uap\.scvk\.cz\/geom\/wfs\?/);
  } finally {
    mock.restoreAll();
  }
});

test("loadExtraEvents: druhý server spadne -> failed obsahuje VP", async () => {
  mock.method(console, "log", () => {});
  try {
    stubFetch((url) => (url.includes("vodarna") ? new Response("x", { status: 500 }) : { features: [] }));
    const list = await loadExtraEvents();
    assert.equal(list.length, 0);
    assert.deepEqual(list.failed, ["VP"]);
  } finally {
    mock.restoreAll();
  }
});

test("loadExtraEvents: odpověď bez pole features = chyba serveru; všechny selžou -> výjimka první chyby", async () => {
  mock.method(console, "log", () => {});
  try {
    stubFetch(() => ({ exception: "boom" }));
    await assert.rejects(loadExtraEvents(), /odpověď bez features/);
    stubFetch((url) => new Response("x", { status: url.includes("scvk") ? 504 : 500 }));
    await assert.rejects(loadExtraEvents(), /HTTP 504 pro https:\/\/uap\.scvk/);
    stubFetch(() => ({ features: null }));
    await assert.rejects(loadExtraEvents(), /odpověď bez features/);
  } finally {
    mock.restoreAll();
  }
});

test("loadExtraEvents: prázdné features jsou v pořádku (není chyba)", async () => {
  stubFetch(() => ({ features: [] }));
  const list = await loadExtraEvents();
  assert.equal(list.length, 0);
  assert.deepEqual(list.failed, []);
});

test("loadExtraEvents: timeout 20 s", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const signals = [];
  stubFetch((url, init) => {
    signals.push(init.signal);
    return new Promise(() => {});
  });
  loadExtraEvents().catch(() => {});
  await new Promise((r) => setImmediate(r));
  assert.equal(signals.length, 2);
  mock.timers.tick(19999);
  assert.deepEqual(signals.map((s) => s.aborted), [false, false]);
  mock.timers.tick(1);
  assert.deepEqual(signals.map((s) => s.aborted), [true, true]);
});

// ---------- parseEventFeatures ----------

test("parseEventFeatures: pole události – typy, datumy, texty, nzv", () => {
  const [e] = parseEventFeatures([
    pt({ id: 10, zdroj: "PVK", hlasenka: "H1", typ_udalosti: "2020", datum_zahajeni: "5.1.2026 7:08", datum_zahajeni_text: "dnes ráno", datum_ukonceni: "5.1.2026 18:00", nzasobovani_text: "Ano", format: "C" }, 14, 50),
  ]);
  assert.deepEqual(e, {
    id: "10",
    zdroj: "PVK",
    hlasenka: "H1",
    kind: "nepitna",
    start: "2026-01-05T07:08",
    end: "2026-01-05T18:00",
    startText: "dnes ráno",
    endText: "5.1.2026 18:00",
    nzv: true,
    centroid: [50, 14],
    polygons: [],
    addresses: [],
  });
});

test("parseEventFeatures: výchozí hodnoty, id z hlasenka / f.id, kinds", () => {
  const out = parseEventFeatures([
    { id: "feat.1", properties: { typ_udalosti: "2010" } },
    { properties: { hlasenka: "HH", typ: "Prip", nzasobovani: 0, datum_zahajeni: "garbage" } },
    { id: "feat.3", properties: { typ: "Hav", nzasobovani_text: "Ne", datum_zahajeni: "31.12.2026" } },
    { id: "feat.4" },
  ]);
  const by = Object.fromEntries(out.map((e) => [e.id, e]));
  assert.deepEqual(Object.keys(by).sort(), ["HH", "feat.1", "feat.3", "feat.4"]);
  assert.deepEqual(by["feat.1"], { id: "feat.1", zdroj: null, hlasenka: null, kind: "zakal", start: null, end: null, startText: null, endText: null, nzv: false, centroid: null, polygons: [], addresses: [] });
  assert.equal(by.HH.kind, "planovana");
  assert.equal(by.HH.hlasenka, "HH");
  assert.equal(by.HH.nzv, false);
  assert.equal(by.HH.start, null);
  assert.equal(by.HH.startText, "garbage");
  assert.equal(by["feat.3"].kind, "probiha");
  assert.equal(by["feat.3"].start, "2026-12-31T00:00");
  assert.equal(by["feat.3"].startText, "31.12.2026");
  assert.equal(by["feat.3"].nzv, false);
  assert.equal(by["feat.4"].kind, "probiha");
});

test("parseEventFeatures: id 0 se nenahrazuje hlášenkou (??), prázdné datum -> null", () => {
  const [e] = parseEventFeatures([{ id: "f", properties: { id: 0, hlasenka: "X", datum_zahajeni: "", datum_ukonceni: "  " } }]);
  assert.equal(e.id, "0");
  assert.equal(e.start, null);
  assert.equal(e.end, null);
});

test("parseEventFeatures: formáty datumu (mezery, jednociferné části, bez času)", () => {
  const d = (s) => parseEventFeatures([{ properties: { id: 1, datum_zahajeni: s } }])[0].start;
  assert.equal(d("  3.2.2026 4:05  "), "2026-02-03T04:05");
  assert.equal(d("26.11.2026   22:00"), "2026-11-26T22:00");
  assert.equal(d("26.11.2026 22:00:59 CET"), "2026-11-26T22:00");
  assert.equal(d("26.11.2026"), "2026-11-26T00:00");
  assert.equal(d("1.1.2027 0:00"), "2027-01-01T00:00");
  assert.equal(d("x26.11.2026"), null);
  assert.equal(d("26-11-2026"), null);
  assert.equal(d("123.11.2026"), null);
});

test("parseEventFeatures: seskupení podle id, centroid z formátu C má přednost, adresy deduplikované a řazené česky/numericky", () => {
  const out = parseEventFeatures([
    pt({ id: 1, format: "A", adresa: "Hábova 10" }, 14.0, 50.0),
    pt({ id: 1, format: "A", adresa: "Hábova 9" }, 14.2, 50.2),
    pt({ id: 1, format: "A", adresa: "Hábova 10" }, 14.9, 50.9), // duplicita
    pt({ id: 1, format: "A", adresa: "Čapkova 1" }, 14.1, 50.1),
    pt({ id: 1, format: "C", zdroj: "PVK" }, 15, 51),
    pt({ id: 2, format: "A", adresa: "Zelená 1" }, 10, 20),
  ]);
  const e1 = out.find((e) => e.id === "1");
  assert.deepEqual(e1.centroid, [51, 15]);
  assert.deepEqual(e1.addresses.map((a) => a.adresa), ["Čapkova 1", "Hábova 9", "Hábova 10"]);
  assert.deepEqual(e1.addresses[2], { adresa: "Hábova 10", lat: 50.0, lon: 14.0 });
  assert.equal(e1.zdroj, null); // zdroj se bere z první featury události
  assert.ok(!("_seen" in e1));
  assert.ok(!("_seenPt" in e1));
  assert.equal(out.length, 2);
});

test("parseEventFeatures: bez centroidu je to průměr adres; jinak průměr bodů bez adresy (deduplikovaných)", () => {
  const [a] = parseEventFeatures([pt({ id: 1, adresa: "A" }, 14, 50), pt({ id: 1, adresa: "B" }, 16, 52)]);
  assert.deepEqual(a.centroid, [51, 15]);
  assert.equal(a.points, undefined);

  const [b] = parseEventFeatures([pt({ id: 2 }, 10, 20), pt({ id: 2 }, 10, 20), pt({ id: 2 }, 14, 30)]);
  assert.deepEqual(b.points, [{ lat: 20, lon: 10 }, { lat: 30, lon: 14 }]);
  assert.deepEqual(b.centroid, [25, 12]);
  assert.deepEqual(b.addresses, []);

  // adresy mají přednost před body bez adresy při výpočtu centroidu
  const [c] = parseEventFeatures([pt({ id: 3 }, 0, 0), pt({ id: 3, adresa: "X" }, 14, 50)]);
  assert.deepEqual(c.centroid, [50, 14]);

  const [d] = parseEventFeatures([{ properties: { id: 4 } }]);
  assert.equal(d.centroid, null);
});

test("parseEventFeatures: Polygon a MultiPolygon převádí [lon,lat] -> [lat,lon]", () => {
  const ring = [[14, 50], [14.1, 50], [14.1, 50.1], [14, 50]];
  const [e] = parseEventFeatures([
    { properties: { id: 1 }, geometry: { type: "Polygon", coordinates: [ring] } },
    { properties: { id: 1 }, geometry: { type: "MultiPolygon", coordinates: [[ring], [ring.slice(0, 3)]] } },
    { properties: { id: 1 }, geometry: { type: "LineString", coordinates: [[1, 2]] } },
  ]);
  const flip = [[50, 14], [50, 14.1], [50.1, 14.1], [50, 14]];
  assert.deepEqual(e.polygons, [[flip], [flip], [flip.slice(0, 3)]]);
  assert.equal(e.centroid, null);
});

test("parseEventFeatures: řazení – probíhající první, uvnitř druhu podle začátku; prázdný vstup", () => {
  const f = (id, typ, start) => ({ properties: { id, typ, datum_zahajeni: start } });
  const out = parseEventFeatures([f("a", "Prip", "1.1.2026 1:00"), f("b", "Hav", "5.1.2026 1:00"), f("c", "Hav", "2.1.2026 1:00"), f("d", "Prip", "1.1.2025 1:00"), f("e", "Hav", null)]);
  assert.deepEqual(out.map((e) => e.id), ["e", "c", "b", "d", "a"]);
  assert.deepEqual(parseEventFeatures([]), []);
});

// ---------- pragueNow ----------

test("pragueNow: zimní/letní čas, půlnoc a přelom roku, formát s nulami", () => {
  assert.equal(pragueNow(new Date("2026-01-05T07:08:59Z")), "2026-01-05T08:08");
  assert.equal(pragueNow(new Date("2026-07-05T07:08:00Z")), "2026-07-05T09:08");
  assert.equal(pragueNow(new Date("2026-12-31T23:30:00Z")), "2027-01-01T00:30");
  assert.equal(pragueNow(new Date("2026-06-30T22:00:00Z")), "2026-07-01T00:00");
  assert.equal(pragueNow(new Date("2026-03-29T00:59:00Z")), "2026-03-29T01:59");
  assert.equal(pragueNow(new Date("2026-03-29T01:00:00Z")), "2026-03-29T03:00");
  assert.equal(pragueNow(new Date("2026-10-25T01:00:00Z")), "2026-10-25T02:00");
});

test("pragueNow: bez argumentu používá aktuální čas", () => {
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-02-03T10:20:00Z") });
  assert.equal(pragueNow(), "2026-02-03T11:20");
});

// ---------- filterCurrentEvents ----------

test("filterCurrentEvents: konec + tolerance 3 h, hranice včetně", () => {
  const now = new Date("2026-06-10T10:00:00Z"); // Praha 12:00
  const ev = (end) => ({ id: end, start: "2026-06-10T00:00", end });
  const ids = (list) => filterCurrentEvents(list, now).map((e) => e.id);
  // limit = 09:00 praž. času po odečtu 3 h (UTC 07:00 -> Praha 09:00)
  assert.deepEqual(ids([ev("2026-06-10T09:00"), ev("2026-06-10T08:59"), ev("2026-06-10T18:00")]), ["2026-06-10T09:00", "2026-06-10T18:00"]);
  assert.deepEqual(filterCurrentEvents([ev("2026-06-10T11:00")], now, 1).map((e) => e.id), ["2026-06-10T11:00"]);
  assert.deepEqual(filterCurrentEvents([ev("2026-06-10T10:59")], now, 1).map((e) => e.id), []);
  assert.deepEqual(filterCurrentEvents([ev("2026-06-10T11:00")], now, 0).map((e) => e.id), []);
});

test("filterCurrentEvents: bez konce jen 21 dní od začátku (nebo bez začátku)", () => {
  const now = new Date("2026-06-22T10:00:00Z"); // Praha 12:00
  const ev = (id, start) => ({ id, start, end: null });
  const out = filterCurrentEvents([ev("hranice", "2026-06-01T12:00"), ev("pozdeji", "2026-06-01T12:01"), ev("stare", "2026-06-01T11:59"), ev("nic", null), ev("budoucí", "2026-09-01T00:00")], now);
  assert.deepEqual(out.map((e) => e.id), ["hranice", "pozdeji", "nic", "budoucí"]);
});

test("filterCurrentEvents: víceletý záznam (začátek > 90 dní zpět a konec > 90 dní dopředu) se skrývá", () => {
  const now = new Date("2026-06-10T10:00:00Z"); // Praha 12:00
  // 90 dní zpět = 2026-03-12T11:00 (CET), dopředu = 2026-09-08T12:00 (CEST)
  const ev = (id, start, end) => ({ id, start, end });
  const out = filterCurrentEvents(
    [
      ev("dlouhy", "2026-03-12T10:59", "2026-09-08T12:01"),
      ev("start-hranice", "2026-03-12T11:00", "2026-09-08T12:01"),
      ev("end-hranice", "2026-03-12T10:59", "2026-09-08T12:00"),
      ev("bez-startu", null, "2027-01-01T00:00"),
      ev("kratky", "2026-06-09T00:00", "2026-06-11T00:00"),
    ],
    now,
  );
  assert.deepEqual(out.map((e) => e.id), ["start-hranice", "end-hranice", "bez-startu", "kratky"]);
});

test("filterCurrentEvents: výchozí now = aktuální čas, vstup se nemění", () => {
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-06-10T10:00:00Z") });
  const input = [{ id: 1, start: null, end: "2026-06-10T08:00" }, { id: 2, start: null, end: "2026-06-10T09:00" }];
  assert.deepEqual(filterCurrentEvents(input).map((e) => e.id), [2]);
  assert.equal(input.length, 2);
});

// ---------- normalizeQuery ----------

test("normalizeQuery: č.p./č.o., Praha, mezery, VERZÁLKY", () => {
  assert.equal(normalizeQuery("Dykova 1165/15"), "Dykova 15");
  assert.equal(normalizeQuery("Dykova 1165 / 15a"), "Dykova 15a");
  assert.equal(normalizeQuery("  Dykova   1165/15, Praha 10 "), "Dykova 15");
  assert.equal(normalizeQuery("Dykova 15, praha"), "Dykova 15");
  assert.equal(normalizeQuery("NÁBŘEŽÍ Kapitána Jaroše 5"), "nábřeží Kapitána Jaroše 5");
  assert.equal(normalizeQuery("Dykova 15,Praha"), "Dykova 15");
  assert.equal(normalizeQuery("Ab"), "Ab");
  assert.equal(normalizeQuery("AB"), "ab");
  assert.equal(normalizeQuery("Bellušova"), "Bellušova");
  assert.equal(normalizeQuery("Hábova 1518/26 5"), "Hábova 1518/26 5");
  assert.equal(normalizeQuery("1165/15 Dykova"), "1165/15 Dykova");
  assert.equal(normalizeQuery(null), "");
  assert.equal(normalizeQuery(undefined), "");
  assert.equal(normalizeQuery(42), "42");
});

// ---------- geocodePvkAddress ----------

const addr = (nazev, cp, co, lon, lat, extra = {}) => ({ type: "Feature", properties: { nazev, cp, co, kod_ulice: 1, ...extra }, geometry: { type: "Point", coordinates: [lon, lat] } });

test("geocodePvkAddress: č.p./č.o. -> filtr cp + nazev ‚Ulice co, Praha‘, maxFeatures 5, exact", async () => {
  const calls = stubFetch(() => ({ features: [addr("Hábova 26, Praha", 1518, "26", 14.3, 50.05), addr("jiná 1", 1, "1", 1, 1)] }));
  const r = await geocodePvkAddress("P5, Hábova 1518/26");
  assert.deepEqual(r, { lat: 50.05, lon: 14.3, exact: true, matched: "Hábova 26, Praha" });
  const p = q(calls[0].url);
  assert.equal(p.get("typeName"), "c_adresa");
  assert.equal(p.get("maxFeatures"), "5");
  assert.equal(
    p.get("FILTER"),
    '<Filter><And><PropertyIsEqualTo><PropertyName>cp</PropertyName><Literal>1518</Literal></PropertyIsEqualTo><PropertyIsLike wildCard="*" singleChar="?" escape="!"><PropertyName>nazev</PropertyName><Literal>Hábova 26, Praha</Literal></PropertyIsLike></And></Filter>',
  );
  assert.equal(calls[0].init.headers["User-Agent"].slice(0, 9), "vypadlo.c");
});

test("geocodePvkAddress: jen č.p. -> ‚Ulice *, Praha‘; předpona Praha N, a ‚, Praha‘ za adresou se odstraní", async () => {
  const calls = stubFetch(() => ({ features: [addr("Kejhova 1, Praha", 2804, "1", 14.5, 50.1)] }));
  const r = await geocodePvkAddress("Praha 4, Kejhova 2804, Praha 4 - Chodov");
  assert.deepEqual(r, { lat: 50.1, lon: 14.5, exact: true, matched: "Kejhova 1, Praha" });
  const f = q(calls[0].url).get("FILTER");
  assert.ok(f.startsWith("<Filter><And><PropertyIsEqualTo><PropertyName>cp</PropertyName><Literal>2804</Literal>"));
  assert.ok(f.includes("<Literal>Kejhova *, Praha</Literal>"));
  assert.equal(q(calls[0].url).get("maxFeatures"), "5");
});

test("geocodePvkAddress: písmeno v č.o., vícslovná ulice a escapování", async () => {
  const calls = stubFetch(() => ({ features: [addr("x", 1, "1", 1, 2)] }));
  await geocodePvkAddress("Na Příkopě 12/3a");
  assert.ok(q(calls[0].url).get("FILTER").includes("<Literal>Na Příkopě 3a, Praha</Literal>"));
  assert.ok(q(calls[0].url).get("FILTER").includes("<Literal>12</Literal>"));
  await geocodePvkAddress("A*B? 5/6");
  assert.ok(q(calls[1].url).get("FILTER").includes("<Literal>A!*B!? 6, Praha</Literal>"));
});

test("geocodePvkAddress: jen ulice -> střed všech adres (maxFeatures 200), jedna adresa -> přesná souřadnice", async () => {
  const calls = stubFetch(() => ({ features: [addr("B 1, Praha", 1, "1", 14, 50), addr("B 2, Praha", 2, "2", 16, 52), { type: "Feature", properties: {}, geometry: null }, { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [] } }] }));
  const r = await geocodePvkAddress("Bellušova");
  assert.deepEqual(r, { lat: 51, lon: 15, exact: false, matched: "Bellušova" });
  const p = q(calls[0].url);
  assert.equal(p.get("maxFeatures"), "200");
  assert.equal(p.get("FILTER"), '<Filter><PropertyIsLike wildCard="*" singleChar="?" escape="!"><PropertyName>nazev</PropertyName><Literal>Bellušova *, Praha</Literal></PropertyIsLike></Filter>');

  stubFetch(() => ({ features: [addr("Bellušova 3, Praha", 3, "3", 14.1, 50.2)] }));
  assert.deepEqual(await geocodePvkAddress("Bellušova"), { lat: 50.2, lon: 14.1, exact: false, matched: "Bellušova 3, Praha" });
});

test("geocodePvkAddress: prázdný vstup nevolá síť; nic nenalezeno -> null; chyba sítě se propaguje", async () => {
  const calls = stubFetch(() => ({ features: [] }));
  assert.equal(await geocodePvkAddress(""), null);
  assert.equal(await geocodePvkAddress(null), null);
  assert.equal(await geocodePvkAddress("   "), null);
  assert.equal(await geocodePvkAddress("P5, "), null);
  assert.equal(calls.length, 0);
  assert.equal(await geocodePvkAddress("Neexistující 1/2"), null);
  assert.equal(calls.length, 1);
  stubFetch(() => ({}));
  assert.equal(await geocodePvkAddress("Neexistující"), null);
  stubFetch(() => ({ features: [{ type: "Feature", properties: {}, geometry: null }] }));
  assert.equal(await geocodePvkAddress("Neexistující"), null);
  stubFetch(() => new Response("x", { status: 500 }));
  await assert.rejects(geocodePvkAddress("Hábova 1"), /HTTP 500/);
});

test("geocodePvkAddress: tolerantní k mezerám (P5,Ulice; Ulice 1,Praha; 1518 / 26; Praha5 ,)", async () => {
  const calls = stubFetch(() => ({ features: [addr("x", 1, "1", 1, 2)] }));
  const lit = (i) => [...q(calls[i].url).get("FILTER").matchAll(/<Literal>([^<]*)<\/Literal>/g)].map((m) => m[1]);
  const inputs = ["P5,Hábova 1518/26", "Praha5 , Hábova 1518/26", "P 5,  Hábova 1518/26", "Hábova 1518/26,Praha 5", "Hábova 1518/26 ,Praha", "Hábova 1518 / 26", "Hábova 1518 /26", "Hábova 1518/ 26", "  Hábova 1518/26  ", "Hábova  1518/26", "Hábova\t1518/26"];
  for (const [i, s] of inputs.entries()) {
    await geocodePvkAddress(s);
    assert.deepEqual(lit(i), ["1518", "Hábova 26, Praha"], s);
  }
});


// ---------- store.js ----------

const db = await memoryD1();
const sub = (over = {}) => ({
  id: "s1",
  token: "tok1",
  channel: "push",
  confirmed: true,
  created: "2026-12-01T10:00:00.000Z",
  nazev: "Hábova 1",
  lat: 50.05,
  lon: 14.3,
  subscription: { endpoint: "https://push.example/abc", keys: { p256dh: "k", auth: "a" } },
  ...over,
});

test("storeFor: bez DB null, s DB d1Store", async () => {
  assert.equal(storeFor({}), null);
  assert.equal(storeFor({ DB: null }), null);
  if (!db) return;
  const st = storeFor({ DB: db });
  assert.deepEqual(await st.listSubs(), []);
});

test("d1Store: saveSub/getSub/listSubs – řádek v tabulce a vrácený odběr", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  await st.saveSub(sub());
  const row = db.raw.prepare("SELECT * FROM odbery WHERE id = 's1'").get();
  assert.deepEqual({ ...row }, {
    id: "s1",
    token: "tok1",
    channel: "push",
    endpoint: "https://push.example/abc",
    confirmed: 1,
    created: "2026-12-01T10:00:00.000Z",
    data: JSON.stringify({ nazev: "Hábova 1", lat: 50.05, lon: 14.3, subscription: sub().subscription }),
  });
  assert.deepEqual(await st.getSub("s1"), sub());
  assert.deepEqual(await st.listSubs(), [sub()]);
  assert.equal(await st.getSub("nope"), null);
  await st.saveSub(sub({ id: "s2", token: "t2", channel: "ntfy", confirmed: false, subscription: undefined, topic: "vypadlo-x" }));
  const r2 = await st.getSub("s2");
  assert.equal(r2.confirmed, false);
  assert.equal(r2.topic, "vypadlo-x");
  assert.equal(r2.channel, "ntfy");
  assert.equal(db.raw.prepare("SELECT endpoint, confirmed FROM odbery WHERE id = 's2'").get().endpoint, null);
  assert.equal(db.raw.prepare("SELECT confirmed FROM odbery WHERE id = 's2'").get().confirmed, 0);
  assert.equal((await st.listSubs()).length, 2);
});

test("d1Store: saveSub na existující id aktualizuje token, kanál, endpoint, potvrzení a data, created zůstane", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  await st.saveSub(sub({ confirmed: false }));
  await st.saveSub(sub({ token: "tok2", channel: "email", confirmed: true, created: "2030-01-01T00:00:00.000Z", subscription: { endpoint: "https://push.example/new" }, nazev: "Jinde" }));
  const row = db.raw.prepare("SELECT * FROM odbery").all();
  assert.equal(row.length, 1);
  assert.equal(row[0].token, "tok2");
  assert.equal(row[0].channel, "email");
  assert.equal(row[0].endpoint, "https://push.example/new");
  assert.equal(row[0].confirmed, 1);
  assert.equal(row[0].created, "2026-12-01T10:00:00.000Z");
  assert.equal(JSON.parse(row[0].data).nazev, "Jinde");
  const got = await st.getSub("s1");
  assert.equal(got.created, "2026-12-01T10:00:00.000Z");
  assert.equal(got.token, "tok2");
});

test("d1Store: findByEndpoint", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  await st.saveSub(sub());
  await st.saveSub(sub({ id: "s2", subscription: { endpoint: "https://push.example/other" } }));
  await st.saveSub(sub({ id: "s3", channel: "ntfy", subscription: undefined }));
  assert.deepEqual((await st.findByEndpoint("https://push.example/abc")).map((s) => s.id), ["s1"]);
  assert.deepEqual(await st.findByEndpoint("https://push.example/zzz"), []);
  assert.deepEqual(await st.findByEndpoint(null), []); // NULL endpoint se nepáruje
});

test("d1Store: findByEmail – podle e-mailu nebo hashe, jen kanál email", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  await st.saveSub(sub({ id: "e1", channel: "email", subscription: undefined, email: "a@b.cz" }));
  await st.saveSub(sub({ id: "e2", channel: "email", subscription: undefined, emailHash: "HASH2" }));
  await st.saveSub(sub({ id: "e3", channel: "email", subscription: undefined, email: "c@d.cz", emailHash: "HASH3" }));
  await st.saveSub(sub({ id: "p1", channel: "push", email: "a@b.cz", emailHash: "HASH2" })); // jiný kanál
  assert.deepEqual((await st.findByEmail("a@b.cz")).map((s) => s.id), ["e1"]);
  assert.deepEqual((await st.findByEmail("zzz@b.cz", "HASH2")).map((s) => s.id), ["e2"]);
  assert.deepEqual((await st.findByEmail("a@b.cz", "HASH3")).map((s) => s.id).sort(), ["e1", "e3"]);
  assert.deepEqual(await st.findByEmail("zzz@b.cz"), []);
  assert.deepEqual(await st.findByEmail("zzz@b.cz", null), []);
  assert.deepEqual(await st.findByEmail("", ""), []); // prázdný hash nesmí párovat vše
});

test("d1Store: count – celkem a potvrzené (prázdná tabulka = 0/0)", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  assert.deepEqual(await st.count(), { total: 0, confirmed: 0 });
  await st.saveSub(sub({ id: "a", confirmed: true }));
  await st.saveSub(sub({ id: "b", confirmed: true }));
  await st.saveSub(sub({ id: "c", confirmed: false }));
  assert.deepEqual(await st.count(), { total: 3, confirmed: 2 });
});

test("d1Store: deleteSub smaže odběr i jeho stav, jiné nechá", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  await st.saveSub(sub({ id: "a" }));
  await st.saveSub(sub({ id: "b" }));
  await st.saveStates({ a: { x: 1 }, b: { x: 2 } });
  await st.deleteSub("a");
  assert.deepEqual((await st.listSubs()).map((s) => s.id), ["b"]);
  assert.deepEqual(await st.loadStates(), { b: { x: 2 } });
  await st.deleteSub("neexistuje");
  assert.equal((await st.listSubs()).length, 1);
});

test("d1Store: prunePending maže jen nepotvrzené starší než 48 h", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  const now = Date.parse("2026-12-10T12:00:00.000Z");
  const at = (ms) => new Date(now - ms).toISOString();
  const H = 3600 * 1000;
  await st.saveSub(sub({ id: "stary-nepotvrzeny", confirmed: false, created: at(48 * H + 1000) }));
  await st.saveSub(sub({ id: "hranice", confirmed: false, created: at(48 * H) }));
  await st.saveSub(sub({ id: "cerstvy", confirmed: false, created: at(47 * H) }));
  await st.saveSub(sub({ id: "stary-potvrzeny", confirmed: true, created: at(500 * H) }));
  await st.prunePending(now);
  assert.deepEqual((await st.listSubs()).map((s) => s.id).sort(), ["cerstvy", "hranice", "stary-potvrzeny"]);
});

test("d1Store: prunePending bez argumentu bere aktuální čas", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  await st.saveSub(sub({ id: "old", confirmed: false, created: new Date(Date.now() - 49 * 3600 * 1000).toISOString() }));
  await st.saveSub(sub({ id: "new", confirmed: false, created: new Date(Date.now() - 47 * 3600 * 1000).toISOString() }));
  await st.prunePending();
  assert.deepEqual((await st.listSubs()).map((s) => s.id), ["new"]);
});

test("d1Store: saveStates/loadStates – upsert, mazání, prázdná dávka nevolá batch", { skip: !db }, async () => {
  db.raw.exec("DELETE FROM odbery; DELETE FROM stavy;");
  const st = d1Store(db);
  assert.deepEqual(await st.loadStates(), {});
  await st.saveStates({ a: { n: 1, list: [1, 2] }, b: { n: 2 } });
  assert.deepEqual(await st.loadStates(), { a: { n: 1, list: [1, 2] }, b: { n: 2 } });
  const row = db.raw.prepare("SELECT * FROM stavy WHERE id = 'a'").get();
  assert.equal(row.data, '{"n":1,"list":[1,2]}');
  assert.match(row.updated, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  assert.ok(Math.abs(Date.parse(row.updated) - Date.now()) < 60000);
  await st.saveStates({ a: { n: 10 } }, ["b"]);
  assert.deepEqual(await st.loadStates(), { a: { n: 10 } });
  assert.equal(db.raw.prepare("SELECT count(*) AS c FROM stavy").get().c, 1);
  await st.saveStates({}, ["a"]);
  assert.deepEqual(await st.loadStates(), {});

  let batches = 0;
  const spy = { prepare: db.prepare, batch: async (l) => (batches++, db.batch(l)) };
  await d1Store(spy).saveStates({});
  await d1Store(spy).saveStates({}, []);
  assert.equal(batches, 0);
  await d1Store(spy).saveStates({}, ["x"]);
  assert.equal(batches, 1);
});

test("d1Store: saveSub posílá jeden příkaz s 7 parametry v pořadí sloupců", async () => {
  const seen = [];
  const fake = { prepare: (sql) => ({ bind: (...a) => ({ run: async () => seen.push({ sql, a }) }) }) };
  await d1Store(fake).saveSub({ id: "i", token: "t", channel: "c", confirmed: 0, created: "cr", subscription: { endpoint: "E" }, k: 1 });
  assert.equal(seen.length, 1);
  assert.match(seen[0].sql, /INSERT INTO odbery/);
  assert.deepEqual(seen[0].a, ["i", "t", "c", "E", 0, "cr", '{"subscription":{"endpoint":"E"},"k":1}']);
});

// ---------- memoryStore ----------

test("memoryStore: stejné chování jako D1 (CRUD, hledání, počty, stavy)", async () => {
  const a = sub({ id: "a" });
  const st = memoryStore([a, sub({ id: "e", channel: "email", subscription: undefined, email: "x@y.cz", emailHash: "H" }), sub({ id: "u", confirmed: false, subscription: { endpoint: "https://u" } })], { a: { v: 1 } });
  assert.deepEqual((await st.listSubs()).map((s) => s.id), ["a", "e", "u"]);
  assert.deepEqual(await st.getSub("a"), a);
  assert.notEqual(await st.getSub("a"), a); // kopie
  assert.equal(await st.getSub("zz"), null);
  assert.deepEqual((await st.findByEndpoint("https://push.example/abc")).map((s) => s.id), ["a"]);
  assert.deepEqual((await st.findByEndpoint("https://u")).map((s) => s.id), ["u"]);
  assert.deepEqual(await st.findByEndpoint("nic"), []);
  assert.deepEqual((await st.findByEmail("x@y.cz")).map((s) => s.id), ["e"]);
  assert.deepEqual((await st.findByEmail("jiny", "H")).map((s) => s.id), ["e"]);
  assert.deepEqual(await st.findByEmail("jiny", "X"), []);
  assert.deepEqual(await st.findByEmail("jiny"), []);
  assert.deepEqual(await st.count(), { total: 3, confirmed: 2 });
  await st.saveSub({ id: "n", confirmed: false });
  assert.deepEqual(await st.count(), { total: 4, confirmed: 2 });
  assert.deepEqual(await st.getSub("n"), { id: "n", confirmed: false });
  assert.deepEqual(await st.loadStates(), { a: { v: 1 } });
  const loaded = await st.loadStates();
  loaded.zzz = 1;
  assert.deepEqual(await st.loadStates(), { a: { v: 1 } }); // kopie
  await st.saveStates({ b: { v: 2 }, a: { v: 3 } }, ["zzz"]);
  assert.deepEqual(await st.loadStates(), { a: { v: 3 }, b: { v: 2 } });
  await st.saveStates({}, ["b"]);
  assert.deepEqual(await st.loadStates(), { a: { v: 3 } });
  await st.deleteSub("a");
  assert.equal(await st.getSub("a"), null);
  assert.deepEqual(await st.loadStates(), {});
  assert.equal(await st.prunePending(), undefined);
  assert.equal(st._subs.size, 3);
  assert.deepEqual(st._states, {});
});

test("memoryStore: výchozí argumenty = prázdné úložiště; vstup se nekopíruje odkazem", async () => {
  const st = memoryStore();
  assert.deepEqual(await st.listSubs(), []);
  assert.deepEqual(await st.count(), { total: 0, confirmed: 0 });
  const states = { q: 1 };
  const s2 = memoryStore([], states);
  states.q = 2;
  assert.deepEqual(await s2.loadStates(), { q: 1 });
  const input = { id: "i", confirmed: true };
  const s3 = memoryStore([input]);
  input.confirmed = false;
  assert.equal((await s3.getSub("i")).confirmed, true);
});

globalThis.fetch = realFetch;
