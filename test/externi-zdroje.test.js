// Klienti externích zdrojů dat (ENTSO-E, GIE AGSI+, OTE, ČHMÚ, RÚIAN): přesné URL a parametry, parsování, jednotky,
// zaokrouhlení, časová pásma, chybějící a částečná data, chyby HTTP, cache v meta. Vše offline (fetch nahrazen v každém testu).
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

const realFetch = globalThis.fetch;
const calls = [];
beforeEach(() => {
  calls.length = 0;
  globalThis.fetch = async () => new Response("{}", { status: 503 });
});
afterEach(() => {
  globalThis.fetch = realFetch;
});
/** Nahradí globální fetch: zaznamená (url, init) a vrátí odpověď z `reply(url)` (řetězec/objekt = 200, Response = jak je). */
const stubFetch = (reply) => {
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    const r = await reply(String(url), init);
    if (r instanceof Response) return r;
    return new Response(typeof r === "string" ? r : JSON.stringify(r), { status: 200 });
  };
};
const UA = "vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)";

/** Minimální D1: tabulka meta v paměti, zaznamenává klíče zápisů. */
const fakeDb = (init = {}) => {
  const m = new Map(Object.entries(init).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  const writes = [];
  return {
    m,
    writes,
    get: (k) => JSON.parse(m.get(k)),
    prepare: (sql) => ({
      first: async () => {
        const k = /k = '(\w+)'/.exec(sql)[1];
        return m.has(k) ? { v: m.get(k) } : null;
      },
      bind: (...a) => ({
        run: async () => {
          assert.match(sql, /^INSERT INTO meta \(k, v\) VALUES \('(\w+)', \?\) ON CONFLICT \(k\) DO UPDATE SET v = excluded\.v$/);
          const k = /VALUES \('(\w+)'/.exec(sql)[1];
          m.set(k, a[0]);
          writes.push(k);
        },
      }),
    }),
  };
};
const brokenDb = { prepare: () => ({ first: async () => { throw new Error("D1 down"); } }) };

// ===================================================== ENTSO-E =====================================================
const CZ = "10YCZ-CEPS-----N";
const per = (start, end, res, pts) => `<Period><timeInterval><start>${start}</start><end>${end}</end></timeInterval>${res ? `<resolution>${res}</resolution>` : ""}${pts.map(([p, q]) => `<Point><position>${p}</position><quantity>${q}</quantity></Point>`).join("")}</Period>`;
const ts = (inner) => `<TimeSeries>${inner}</TimeSeries>`;
const T0 = Date.parse("2026-12-11T08:00:00Z");
const Q = 15 * 60e3;

test("ENTSO-E parseEntsoe: rozlišení PT15M/PT30M/PT60M se rozloží do mřížky 15 minut, chybějící pozice bez A03 zůstanou prázdné", async () => {
  const { parseEntsoe } = await import("../src/entsoe.js");
  const [a] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT30M", [[1, 10], [2, 20]])}`));
  assert.deepEqual([...a.values], [[T0, 10], [T0 + Q, 10], [T0 + 2 * Q, 20], [T0 + 3 * Q, 20]]);
  const [b] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT15M", [[1, 5], [4, 8]])}`));
  assert.deepEqual([...b.values], [[T0, 5], [T0 + 3 * Q, 8]], "pozice 2 a 3 chybí a bez A03 se nedoplní");
  const [c] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT60M", [[1, 800], [2, 999]])}`));
  assert.equal(c.values.size, 4, "pozice 2 je mimo období (n = 1)");
  assert.deepEqual([...c.values.values()], [800, 800, 800, 800]);
  // počet pozic se zaokrouhluje: 08:00–08:50 po 15 min = round(3,33) = 3 pozice
  const [d] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2026-12-11T08:00Z", "2026-12-11T08:50Z", "PT15M", [[1, 1], [2, 2], [3, 3], [4, 4]])}`));
  assert.deepEqual([...d.values.values()], [1, 2, 3]);
});

test("ENTSO-E parseEntsoe: A03 doplní chybějící pozice předchozí hodnotou, ale ne před první, nečíselné hodnoty se ignorují", async () => {
  const { parseEntsoe } = await import("../src/entsoe.js");
  const [a] = parseEntsoe(ts(`<curveType>A03</curveType>${per("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT15M", [[2, 50], [4, 70]])}`));
  assert.deepEqual([...a.values], [[T0 + Q, 50], [T0 + 2 * Q, 50], [T0 + 3 * Q, 70]], "pozice 1 nemá předchůdce");
  const [b] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT15M", [[1, "abc"], [2, "12.5"], ["x", 3]])}`));
  assert.deepEqual([...b.values], [[T0 + Q, 12.5]]);
  const [c] = parseEntsoe(ts(`<curveType>A03</curveType>${per("2026-12-11T08:00Z", "2026-12-11T08:45Z", "PT15M", [[1, 0]])}`));
  assert.deepEqual([...c.values.values()], [0, 0, 0], "nula je platná hodnota, A03 ji opakuje");
});

test("ENTSO-E parseEntsoe: roční/denní období (A71) = jedna hodnota bez rozkládání; neplatné časy se přeskočí; více období se sčítá", async () => {
  const { parseEntsoe } = await import("../src/entsoe.js");
  const [a] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2025-12-31T23:00Z", "2026-12-31T23:00Z", "P1Y", [[1, 1086], [2, 5]])}`));
  assert.deepEqual([...a.values], [[Date.parse("2025-12-31T23:00Z"), 1086]]);
  const [b] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2025-12-31T23:00Z", "2026-12-31T23:00Z", "", [[1, "x"]])}`));
  assert.equal(b.values.size, 0, "nečíselná hodnota bez rozlišení se nebere");
  const [c] = parseEntsoe(ts(`<curveType>A01</curveType>${per("špatně", "2026-12-11T09:00Z", "PT15M", [[1, 1]])}${per("2026-12-11T08:00Z", "špatně", "PT15M", [[1, 2]])}${per("2026-12-11T08:00Z", "2026-12-11T08:15Z", "PT15M", [[1, 3]])}`));
  assert.deepEqual([...c.values], [[T0, 3]]);
  const [d] = parseEntsoe(ts(`<curveType>A01</curveType>${per("2026-12-11T08:00Z", "2026-12-11T08:15Z", "PT15M", [[1, 3]])}${per("2026-12-11T08:00Z", "2026-12-11T08:15Z", "PT15M", [[1, 4]])}`));
  assert.equal(d.values.get(T0), 7, "překrývající se období se sčítají");
  assert.deepEqual(parseEntsoe(""), []);
  assert.deepEqual(parseEntsoe(null), []);
  assert.deepEqual(parseEntsoe(undefined), []);
  assert.deepEqual(parseEntsoe("<GL_MarketDocument></GL_MarketDocument>"), []);
});

test("ENTSO-E parseEntsoe: psrType, domény (včetně in_Domain/out_Domain toků) a blok (A73/A71)", async () => {
  const { parseEntsoe } = await import("../src/entsoe.js");
  const p = per("2026-12-11T08:00Z", "2026-12-11T08:15Z", "PT15M", [[1, 1]]);
  const [gen] = parseEntsoe(ts(`<inBiddingZone_Domain.mRID codingScheme="A01">${CZ}</inBiddingZone_Domain.mRID><MktPSRType><psrType>B14</psrType></MktPSRType>${p}`));
  assert.deepEqual([gen.psr, gen.inDomain, gen.outDomain, gen.unit], ["B14", CZ, null, null]);
  const [cons] = parseEntsoe(ts(`<outBiddingZone_Domain.mRID>${CZ}</outBiddingZone_Domain.mRID>${p}`));
  assert.deepEqual([cons.psr, cons.inDomain, cons.outDomain], [null, null, CZ]);
  const [fl] = parseEntsoe(ts(`<in_Domain.mRID>A</in_Domain.mRID><out_Domain.mRID>B</out_Domain.mRID>${p}`));
  assert.deepEqual([fl.inDomain, fl.outDomain], ["A", "B"]);
  const [u] = parseEntsoe(ts(`<mRID>1</mRID><MktPSRType><psrType>B14</psrType><PowerSystemResources><mRID codingScheme="A01">27W-ETE-B1</mRID><name>ETE B1</name></PowerSystemResources></MktPSRType>${p}`));
  assert.deepEqual(u.unit, { id: "27W-ETE-B1", name: "ETE B1" });
  const [u2] = parseEntsoe(ts(`<registeredResource.mRID>27W-X</registeredResource.mRID><registeredResource.name>Blok X</registeredResource.name>${p}`));
  assert.deepEqual(u2.unit, { id: "27W-X", name: "Blok X" });
  const [u3] = parseEntsoe(ts(`<PowerSystemResources><mRID>27W-Y</mRID></PowerSystemResources>${p}`));
  assert.deepEqual(u3.unit, { id: "27W-Y", name: null }, "bez názvu name = null");
  const two = parseEntsoe(`<doc>${ts(`<psrType>B02</psrType>${p}`)}${ts(`<psrType>B05</psrType>${p}`)}</doc>`);
  assert.deepEqual(two.map((x) => x.psr), ["B02", "B05"]);
});

test("ENTSO-E groupOf a GROUPS: kódy psrType -> skupiny, neznámé = ostatní, pořadí vrstev", async () => {
  const { groupOf, GROUPS, NEIGHBOURS, STEP_MIN } = await import("../src/entsoe.js");
  const exp = { B14: "jadro", B02: "uhli", B03: "uhli", B05: "uhli", B10: "voda", B11: "voda", B12: "voda", B04: "plyn", B18: "vitr", B19: "vitr", B16: "slunce", B01: "bio", B15: "bio", B20: "ostatni", B06: "ostatni", B17: "ostatni", "": "ostatni" };
  for (const [psr, key] of Object.entries(exp)) assert.equal(groupOf(psr), key, psr);
  assert.equal(groupOf(undefined), "ostatni");
  assert.equal(groupOf(null), "ostatni");
  assert.deepEqual(GROUPS.map((g) => g.key), ["jadro", "uhli", "voda", "plyn", "vitr", "slunce", "ostatni", "bio"]);
  assert.deepEqual(GROUPS.filter((g) => g.clean).map((g) => g.key), ["jadro", "voda", "vitr", "slunce", "bio"]);
  assert.deepEqual(NEIGHBOURS.map((n) => [n.key, n.eic]), [["DE50", "10YDE-VE-------2"], ["DETT", "10YDE-EON------1"], ["PL", "10YPL-AREA-----S"], ["SK", "10YSK-SEPS-----K"], ["AT", "10YAT-APG------L"]]);
  assert.equal(STEP_MIN, 15);
});

test("ENTSO-E buildEntsoe: mřížka, součty řad, zaokrouhlení MW, chybějící = null, čerpání mimo výrobu", async () => {
  const { buildEntsoe } = await import("../src/entsoe.js");
  const m = (...v) => new Map(v.map((x, i) => [T0 + i * Q, x]).filter(([, x]) => x != null));
  const r = buildEntsoe({
    from: T0,
    n: 4,
    load: [{ values: m(7000.4, 7000.5, null, 7100) }, { values: m(0.2, 0.2, null, 0) }],
    gen: [
      { psr: "B02", inDomain: CZ, outDomain: null, values: m(100, 100, 100, null) },
      { psr: "B05", inDomain: CZ, outDomain: null, values: m(50.4, 50.4, null, null) },
      { psr: "B10", inDomain: CZ, outDomain: null, values: m(10, 10, 10, 10) },
      { psr: "B10", inDomain: null, outDomain: CZ, values: m(500, 500, 500, 500) }, // čerpání
      { psr: "B04", inDomain: CZ, outDomain: CZ, values: m(7, 7, 7, 7) }, // obě domény – výroba
      { psr: "B99", inDomain: null, outDomain: null, values: m(1, 1, 1, 1) }, // bez domén – výroba, ostatní
    ],
    flows: {
      PL: { exp: [{ values: m(300, 300, 300, 300) }, { values: m(50, 50, 50, 50) }], imp: [{ values: m(10.6, null, null, null) }] },
      XX: { exp: [{ values: m(1, 1, 1, 1) }], imp: [{ values: m(1, 1, 1, 1) }] },
      SK: { exp: [{ values: m(1, 1, 1, 1) }] },
    },
  });
  assert.equal(r.from, "2026-12-11T08:00:00.000Z");
  assert.equal(r.step, 15);
  assert.equal(r.n, 4);
  assert.deepEqual(r.load, [7001, 7001, null, 7100]);
  assert.deepEqual(r.gen, { uhli: [150, 150, 100, null], voda: [10, 10, 10, 10], plyn: [7, 7, 7, 7], ostatni: [1, 1, 1, 1] });
  assert.deepEqual(Object.keys(r.gen), ["uhli", "voda", "plyn", "ostatni"], "pořadí podle GROUPS");
  assert.deepEqual(r.flows, { PL: { exp: [350, 350, 350, 350], imp: [11, null, null, null] }, SK: { exp: [1, 1, 1, 1], imp: [null, null, null, null] } });
  const empty = buildEntsoe({ from: T0, n: 2 });
  assert.deepEqual(empty, { from: "2026-12-11T08:00:00.000Z", step: 15, n: 2, load: [null, null], gen: {}, flows: {} });
});

const mix = (over = {}) => ({ n: 4, from: "2026-12-11T08:00:00.000Z", load: [100, 200, 300, 400], gen: { jadro: [50, 60, 70, null], uhli: [50, 140, 230, null] }, flows: {}, ...over });

test("ENTSO-E latest: poslední čtvrthodina se spotřebou i výrobou, mix, bilance, podíl čisté výroby", async () => {
  const { latest } = await import("../src/entsoe.js");
  assert.equal(latest(null), null);
  assert.equal(latest(undefined), null);
  assert.equal(latest({ n: 0 }), null);
  assert.equal(latest(mix({ load: [null, null, null, null] })), null);
  assert.equal(latest(mix({ gen: {} })), null);
  const c = latest(mix());
  assert.equal(c.index, 2, "čtvrthodina 3 – ve čtvrté chybí výroba");
  assert.equal(c.at, Date.parse("2026-12-11T08:30:00Z"));
  assert.deepEqual([c.load, c.gen, c.balance], [300, 300, 0]);
  assert.deepEqual(c.mix, [{ key: "jadro", mw: 70 }, { key: "uhli", mw: 230 }]);
  assert.equal(c.cleanShare, 70 / 300);
  assert.deepEqual([c.borders, c.netFlows, c.netFlowsAt], [[], null, null]);
  const d = latest(mix({ load: [100, 200, 300, null] }));
  assert.equal(d.index, 2, "bez spotřeby se couvá");
  const nul = latest(mix({ gen: { jadro: [10, null, null, null] }, load: [5, 5, 5, 5] }));
  assert.equal(nul.index, 0);
  assert.equal(nul.balance, 5);
  const zero = latest({ n: 1, from: "2026-12-11T08:00:00.000Z", load: [0], gen: { uhli: [0] } });
  assert.deepEqual([zero.gen, zero.cleanShare, zero.balance], [0, null, 0], "nulová výroba je platná, podíl se nedělí nulou");
  const neg = latest(mix({ load: [100, 200, 300, 400], gen: { jadro: [1, 1, 1, 450] } }));
  assert.deepEqual([neg.index, neg.balance], [3, 50]);
  const clean = latest({ n: 1, from: "2026-12-11T08:00:00.000Z", load: [10], gen: { uhli: [30], vitr: [10], plyn: [60], bio: [100], slunce: [0], ostatni: [5] } });
  assert.equal(clean.cleanShare, 110 / 205);
});

test("ENTSO-E latest: toky po hranicích – společná čtvrthodina, jinak poslední každé hranice zvlášť, saldo jen se všemi sousedy", async () => {
  const { latest, NEIGHBOURS } = await import("../src/entsoe.js");
  const fl = (exp, imp) => ({ exp, imp });
  const all = Object.fromEntries(NEIGHBOURS.map((n, i) => [n.key, fl([10 * (i + 1), 10 * (i + 1), 10 * (i + 1), 10 * (i + 1)], [1, 2, 3, 4])]));
  const c = latest(mix({ flows: all }));
  assert.equal(c.netFlowsAt, Date.parse("2026-12-11T08:45:00Z"));
  assert.deepEqual(c.borders.map((b) => [b.key, b.exp, b.imp, b.net, b.at]), NEIGHBOURS.map((n, i) => [n.key, 10 * (i + 1), 4, 10 * (i + 1) - 4, Date.parse("2026-12-11T08:45:00Z")]));
  assert.equal(c.netFlows, 150 - 20);
  // jedna hranice má v poslední čtvrthodině jen export -> společná je předchozí
  const part = { ...all, PL: fl([30, 30, 30, 30], [1, 2, 3, null]) };
  const p = latest(mix({ flows: part }));
  assert.equal(p.netFlowsAt, Date.parse("2026-12-11T08:30:00Z"));
  assert.equal(p.borders.find((b) => b.key === "PL").net, 27);
  // chybí soused úplně: bez salda, ale každá hranice ze společné čtvrthodiny
  const { AT, ...four } = all;
  const f = latest(mix({ flows: four }));
  assert.deepEqual([f.netFlows, f.netFlowsAt], [null, null]);
  assert.equal(f.borders.length, 4);
  assert.ok(f.borders.every((b) => b.at === Date.parse("2026-12-11T08:45:00Z")));
  // žádná společná čtvrthodina: každá hranice vlastní poslední úplná
  const split = {
    DE50: fl([1, 1, null, null], [1, 1, null, null]),
    PL: fl([null, null, 5, null], [null, null, 2, null]),
  };
  const s = latest(mix({ flows: split }));
  assert.deepEqual(s.borders.map((b) => [b.key, b.at, b.net]), [["DE50", Date.parse("2026-12-11T08:15:00Z"), 0], ["PL", Date.parse("2026-12-11T08:30:00Z"), 3]]);
  assert.deepEqual([s.netFlows, s.netFlowsAt], [null, null]);
  // hranice bez jediné úplné hodnoty se vynechá
  const none = latest(mix({ flows: { PL: fl([1, null, null, null], [null, 1, null, null]) } }));
  assert.deepEqual(none.borders, []);
  assert.equal(none.netFlows, null);
});

test("ENTSO-E lastByUnit: poslední hodnota každého bloku, novější řada vyhrává, prázdné a bez id se vynechají", async () => {
  const { lastByUnit } = await import("../src/entsoe.js");
  const mk = (id, name, psr, vals) => ({ unit: id ? { id, name } : null, psr, values: new Map(vals) });
  const r = lastByUnit([
    mk("A", "Blok A", "B14", [[T0, 1000.4], [T0 + 2 * Q, 1055.5], [T0 + Q, 5]]),
    mk("B", "Blok B", "B10", []),
    mk(null, "bez id", "B10", [[T0, 1]]),
    mk("C", "C1", "B04", [[T0 + Q, 100]]),
    mk("C", "C2", "B04", [[T0, 200]]), // starší než předchozí řada – nepřepíše
    mk("D", "D1", "B04", [[T0, 10]]),
    mk("D", "D2", "B04", [[T0, 20]]), // stejný čas – novější řada v poli přepíše
  ]);
  assert.deepEqual(r, {
    A: { name: "Blok A", psr: "B14", mw: 1056, at: "2026-12-11T08:30:00.000Z" },
    C: { name: "C1", psr: "B04", mw: 100, at: "2026-12-11T08:15:00.000Z" },
    D: { name: "D2", psr: "B04", mw: 20, at: "2026-12-11T08:00:00.000Z" },
  });
  assert.deepEqual(lastByUnit(null), {});
  assert.deepEqual(lastByUnit([]), {});
});

const NOW = new Date("2026-12-11T08:50:00Z");
const ENV = { ENTSOE_TOKEN: "tajny-token-123" };
const doc = (psrBlocks) => `<GL_MarketDocument>${psrBlocks}</GL_MarketDocument>`;
const series = (psr, domain, pts, extra = "") => ts(`<${domain}_Domain.mRID>${CZ}</${domain}_Domain.mRID><curveType>A01</curveType>${psr ? `<MktPSRType><psrType>${psr}</psrType></MktPSRType>` : ""}${extra}${per("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT15M", pts)}`);
const LOAD = doc(series(null, "outBiddingZone", [[1, 7000], [2, 7100], [3, 7200], [4, 7300]]));
const GEN = doc(series("B14", "inBiddingZone", [[1, 4000], [2, 4000], [3, 4000], [4, 4000]]) + series("B02", "inBiddingZone", [[1, 3000], [2, 3000], [3, 3000], [4, 3000]]));
const unitSeries = (id, name, pts) => series("B14", "inBiddingZone", pts, "").replace("<MktPSRType><psrType>B14</psrType>", `<MktPSRType><psrType>B14</psrType><PowerSystemResources><mRID>${id}</mRID><name>${name}</name></PowerSystemResources>`);
const UNITS = doc(unitSeries("27W-ETE-B1", "ETE B1", [[1, 1050], [2, 1060]]));
const FLOW = `<Publication_MarketDocument>${ts(`<in_Domain.mRID>A</in_Domain.mRID><out_Domain.mRID>B</out_Domain.mRID><curveType>A01</curveType>${per("2026-12-11T08:00Z", "2026-12-11T09:00Z", "PT60M", [[1, 400]])}`)}</Publication_MarketDocument>`;
const ACK = "<Acknowledgement_MarketDocument><Reason><code>999</code></Reason></Acknowledgement_MarketDocument>";
const fullFetcher = (over = {}) => {
  const urls = [];
  const f = async (u, o) => {
    urls.push([u, o]);
    const q = new URL(u).searchParams;
    const dt = q.get("documentType");
    if (over[dt]) return over[dt](q, u);
    if (dt === "A65") return LOAD;
    if (dt === "A75") return GEN;
    if (dt === "A73") return UNITS;
    return FLOW;
  };
  f.urls = urls;
  return f;
};

test("ENTSO-E refreshEntsoe: přesné dotazy (URL, parametry, okno 25 h od celé hodiny, A73 24 h) a uložený tvar", async () => {
  const { refreshEntsoe } = await import("../src/entsoe.js");
  const db = fakeDb();
  const f = fullFetcher();
  const r = await refreshEntsoe({ DB: db, ...ENV }, NOW, f);
  const w = "periodStart=202612100800&periodEnd=202612110900";
  const base = `https://web-api.tp.entsoe.eu/api?securityToken=tajny-token-123&${w}`;
  const urls = f.urls.map(([u]) => u);
  assert.equal(urls.length, 13);
  assert.ok(urls.includes(`${base}&documentType=A65&processType=A16&outBiddingZone_Domain=${CZ}`));
  assert.ok(urls.includes(`${base}&documentType=A75&processType=A16&in_Domain=${CZ}`));
  assert.ok(urls.includes(`https://web-api.tp.entsoe.eu/api?securityToken=tajny-token-123&periodStart=202612100900&periodEnd=202612110900&documentType=A73&processType=A16&in_Domain=${CZ}`));
  for (const nb of ["10YDE-VE-------2", "10YDE-EON------1", "10YPL-AREA-----S", "10YSK-SEPS-----K", "10YAT-APG------L"]) {
    assert.ok(urls.includes(`${base}&documentType=A11&in_Domain=${nb}&out_Domain=${CZ}`), `vývoz ${nb}`);
    assert.ok(urls.includes(`${base}&documentType=A11&in_Domain=${CZ}&out_Domain=${nb}`), `dovoz ${nb}`);
  }
  assert.ok(f.urls.every(([, o]) => o.timeoutMs === 20000 && o.accept === "application/xml,text/xml"));
  assert.deepEqual(db.writes, ["entsoe"]);
  const d = db.get("entsoe");
  assert.equal(d.fetchedAt, "2026-12-11T08:50:00.000Z");
  assert.equal(d.from, "2026-12-10T08:00:00.000Z");
  assert.deepEqual([d.step, d.n, d.load.length], [15, 100, 100]);
  assert.deepEqual(d.load.slice(95), [null, 7000, 7100, 7200, 7300]);
  assert.deepEqual(d.gen.jadro.slice(96), [4000, 4000, 4000, 4000]);
  assert.deepEqual(Object.keys(d.flows), ["DE50", "DETT", "PL", "SK", "AT"]);
  assert.deepEqual(d.flows.PL.exp.slice(96), [400, 400, 400, 400]);
  assert.deepEqual(d.units, { "27W-ETE-B1": { name: "ETE B1", psr: "B14", mw: 1060, at: "2026-12-11T08:15:00.000Z" } });
  assert.equal(d.unitsDelayed, undefined);
  assert.deepEqual(r, { at: "2026-12-11T08:45:00.000Z", load: 7300, gen: 7000, borders: 5, units: 1, unitsAt: "2026-12-11T08:15:00.000Z", a73probe: undefined, errors: undefined });
});

test("ENTSO-E refreshEntsoe: okno se posouvá s hodinou (08:00:00 -> do 09:00, 08:59:59 -> do 09:00, 09:00:00 -> do 10:00)", async () => {
  const { refreshEntsoe } = await import("../src/entsoe.js");
  for (const [now, ps, pe] of [["2026-12-11T08:00:00Z", "202612100800", "202612110900"], ["2026-12-11T08:59:59Z", "202612100800", "202612110900"], ["2026-12-11T09:00:00Z", "202612100900", "202612111000"]]) {
    const f = fullFetcher();
    await refreshEntsoe({ DB: fakeDb(), ...ENV }, new Date(now), f);
    const q = new URL(f.urls.find(([u]) => u.includes("A65"))[0]).searchParams;
    assert.deepEqual([q.get("periodStart"), q.get("periodEnd")], [ps, pe], now);
  }
});

test("ENTSO-E refreshEntsoe: bez DB / bez tokenu se nic nestahuje", async () => {
  const { refreshEntsoe, refreshEntsoeUnits } = await import("../src/entsoe.js");
  const no = () => assert.fail("nemá se volat");
  assert.deepEqual(await refreshEntsoe({ ENTSOE_TOKEN: "x" }, NOW, no), { skipped: "bez DB" });
  assert.deepEqual(await refreshEntsoe({ DB: fakeDb() }, NOW, no), { skipped: "bez tokenu" });
  assert.deepEqual(await refreshEntsoeUnits({ ENTSOE_TOKEN: "x" }, NOW, no), { skipped: "bez DB nebo tokenu" });
  assert.deepEqual(await refreshEntsoeUnits({ DB: fakeDb() }, NOW, no), { skipped: "bez DB nebo tokenu" });
});

test("ENTSO-E refreshEntsoe: chyby HTTP – token a URL nikdy v chybě, text zkrácen na 80 znaků, stará data zůstanou", async () => {
  const { refreshEntsoe } = await import("../src/entsoe.js");
  stubFetch(() => new Response("x", { status: 503 }));
  const db = fakeDb({ entsoe: { stara: true } });
  const r = await refreshEntsoe({ DB: db, ...ENV }, NOW);
  assert.deepEqual(r, { error: "ENTSO-E A65: HTTP 503 pro" });
  assert.ok(!JSON.stringify(r).includes("tajny-token-123"));
  assert.deepEqual(db.writes, [], "stará data se nepřepíšou");
  assert.deepEqual(db.get("entsoe"), { stara: true });
  assert.equal(calls.length, 13);
  assert.ok(calls.every((c) => c.init.headers["User-Agent"] === UA && c.init.headers.Accept === "application/xml,text/xml"), "výchozí fetchText posílá UA a Accept");
  // dlouhá chyba s tokenem uprostřed: token -> ***, URL pryč, max 80 znaků
  const long = async () => { throw new Error(`${"x".repeat(60)} tajny-token-123 https://web-api.tp.entsoe.eu/api?securityToken=tajny-token-123 ${"y".repeat(100)}`); };
  const r2 = await refreshEntsoe({ DB: fakeDb(), ...ENV }, NOW, long);
  assert.equal(r2.error, `ENTSO-E A65: ${"x".repeat(60)} ***  ${"y".repeat(14)}`);
  assert.ok(!r2.error.includes("tajny"));
  assert.ok(!r2.error.includes("http"));
  assert.equal(r2.error.length, "ENTSO-E A65: ".length + 80);
});

test("ENTSO-E refreshEntsoe: Acknowledgement = bez dat; chybí-li spotřeba nebo výroba, nic se neuloží; chyby se hlásí nejvýš dvě", async () => {
  const { refreshEntsoe } = await import("../src/entsoe.js");
  const db = fakeDb();
  assert.deepEqual(await refreshEntsoe({ DB: db, ...ENV }, NOW, fullFetcher({ A65: () => ACK, A75: () => ACK })), { error: "ENTSO-E bez dat" });
  assert.deepEqual(db.writes, []);
  // jen výroba (spotřeba prázdná) -> není úplná čtvrthodina
  assert.deepEqual(await refreshEntsoe({ DB: db, ...ENV }, NOW, fullFetcher({ A65: () => ACK })), { error: "ENTSO-E bez úplné čtvrthodiny" });
  assert.deepEqual(await refreshEntsoe({ DB: db, ...ENV }, NOW, fullFetcher({ A75: () => ACK })), { error: "ENTSO-E bez úplné čtvrthodiny" });
  assert.deepEqual(db.writes, []);
  // spotřeba selže, výroba přijde -> chyba spotřeby je první
  const boom = (m) => () => { throw new Error(m); };
  const r = await refreshEntsoe({ DB: db, ...ENV }, NOW, fullFetcher({ A65: boom("A65 padla") }));
  assert.deepEqual(r, { error: "ENTSO-E A65: A65 padla" });
  // všechno OK, ale tři hranice selžou -> errors jen první dvě
  const r3 = await refreshEntsoe({ DB: db, ...ENV }, NOW, fullFetcher({ A11: (q) => { if (["10YDE-VE-------2", "10YDE-EON------1", "10YPL-AREA-----S"].includes(q.get("in_Domain"))) throw new Error("hranice padla"); return FLOW; } }));
  assert.equal(r3.errors.length, 2);
  assert.deepEqual(r3.errors, ["ENTSO-E A11: hranice padla", "ENTSO-E A11: hranice padla"]);
  assert.equal(r3.borders, 2, "u DE50, DETT a PL selhal vývoz – zbývají SK a AT");
});

test("ENTSO-E refreshEntsoe: hranice bez jednoho směru se vynechá", async () => {
  const { refreshEntsoe } = await import("../src/entsoe.js");
  const db = fakeDb();
  const f = fullFetcher({ A11: (q) => { if (q.get("in_Domain") === "10YSK-SEPS-----K") throw new Error("x"); return FLOW; } });
  const r = await refreshEntsoe({ DB: db, ...ENV }, NOW, f);
  assert.deepEqual(Object.keys(db.get("entsoe").flows), ["DE50", "DETT", "PL", "AT"]);
  assert.equal(r.borders, 4);
});

test("ENTSO-E refreshEntsoe: bloky A73 – bez zpoždění nejde sonda; prázdné bloky spustí sondu a vrátí zpožděná data", async () => {
  const { refreshEntsoe } = await import("../src/entsoe.js");
  // 1) A73 selže -> bloky prázdné, sonda jde, ale nic nenajde (6 dotazů)
  const db1 = fakeDb();
  const f1 = fullFetcher({ A73: () => ACK });
  const r1 = await refreshEntsoe({ DB: db1, ...ENV }, NOW, f1);
  const a73 = f1.urls.map(([u]) => new URL(u).searchParams).filter((q) => q.get("documentType") === "A73");
  assert.equal(a73.length, 7, "1 živý + 6 sondou");
  assert.deepEqual(a73.slice(1).map((q) => [q.get("periodStart"), q.get("periodEnd")]), [
    ["202612090900", "202612100900"], ["202612080900", "202612090900"], ["202612070900", "202612080900"],
    ["202612060900", "202612070900"], ["202612050900", "202612060900"], ["202612040900", "202612050900"],
  ]);
  assert.deepEqual(db1.get("entsoe").units, {});
  assert.equal(db1.get("entsoe").unitsDelayed, undefined);
  assert.equal(r1.units, 0);
  assert.equal(r1.unitsAt, undefined);
  assert.equal(r1.a73probe, undefined, "sonda nic nenašla");
  assert.deepEqual(db1.get("entsoeA73probe"), { fetchedAt: "2026-12-11T08:50:00.000Z", lag: null });
  // 2) blok se najde se zpožděním 2 dny
  const db2 = fakeDb();
  const f2 = fullFetcher({ A73: (q) => (q.get("periodEnd") === "202612090900" ? UNITS : ACK) });
  const r2 = await refreshEntsoe({ DB: db2, ...ENV }, NOW, f2);
  assert.equal(f2.urls.filter(([u]) => u.includes("A73")).length, 3, "živý + lag 1 + lag 2");
  const d2 = db2.get("entsoe");
  assert.equal(d2.unitsDelayed, true);
  assert.deepEqual(Object.keys(d2.units), ["27W-ETE-B1"]);
  assert.deepEqual(r2.a73probe, { fetchedAt: "2026-12-11T08:50:00.000Z", lag: 2, units: 1, lastAt: "2026-12-11T08:15:00.000Z", found: undefined });
  assert.deepEqual([r2.units, r2.unitsAt], [1, "2026-12-11T08:15:00.000Z"]);
  assert.deepEqual(db2.get("entsoeA73probe"), { fetchedAt: "2026-12-11T08:50:00.000Z", lag: 2, units: 1, lastAt: "2026-12-11T08:15:00.000Z" });
  // 3) sonda z paměti (dnes už hledáno, lag 2) -> jeden dotaz do okna lag 2
  const db3 = fakeDb({ entsoeA73probe: { fetchedAt: "2026-12-11T07:00:00.000Z", lag: 2, units: 1, lastAt: "x" } });
  const f3 = fullFetcher({ A73: (q) => (q.get("periodEnd") === "202612090900" ? UNITS : ACK) });
  const r3 = await refreshEntsoe({ DB: db3, ...ENV }, NOW, f3);
  assert.equal(f3.urls.filter(([u]) => u.includes("A73")).length, 2);
  assert.equal(db3.get("entsoe").unitsDelayed, true);
  assert.equal(r3.a73probe.lag, 2);
  // 4) totéž, ale dotaz na okno selže -> bloky prázdné, bez příznaku
  const db4 = fakeDb({ entsoeA73probe: { fetchedAt: "2026-12-11T07:00:00.000Z", lag: 2 } });
  await refreshEntsoe({ DB: db4, ...ENV }, NOW, fullFetcher({ A73: (q) => (q.get("periodEnd") === "202612090900" ? (() => { throw new Error("x"); })() : ACK) }));
  assert.deepEqual(db4.get("entsoe").units, {});
  assert.equal(db4.get("entsoe").unitsDelayed, undefined);
  // 5) chyba sondy (D1 padá) se vrátí zkrácená
  const bad = { ...fakeDb(), prepare: (sql) => (/entsoeA73probe/.test(sql) ? { first: async () => ({ v: "{nejson" }) } : fakeDb().prepare(sql)) };
  const r5 = await refreshEntsoe({ DB: bad, ...ENV }, NOW, fullFetcher({ A73: () => ACK }));
  assert.match(r5.a73probe.error, /JSON/);
  assert.ok(r5.a73probe.error.length <= 80);
});

test("ENTSO-E probeA73: jednou denně, nejmenší zpoždění, nejvýš 6 dotazů, výsledek bez nálezu se pamatuje (24 h)", async () => {
  const { probeA73 } = await import("../src/entsoe.js");
  const end = Date.parse("2026-12-11T09:00:00Z");
  const f = fullFetcher({ A73: (q) => (q.get("periodEnd") === "202612050900" ? UNITS : ACK) }); // lag 6
  const db = fakeDb();
  const r = await probeA73({ DB: db, ...ENV }, NOW, end, f);
  assert.equal(r.lag, 6);
  assert.equal(f.urls.length, 6);
  assert.deepEqual([r.units, r.lastAt, r.fetchedAt], [1, "2026-12-11T08:15:00.000Z", NOW.toISOString()]);
  assert.deepEqual(Object.keys(r.found), ["27W-ETE-B1"]);
  // lag 7 už se nehledá
  const f7 = fullFetcher({ A73: (q) => (q.get("periodEnd") === "202612040900" ? UNITS : ACK) });
  const db7 = fakeDb();
  assert.equal(await probeA73({ DB: db7, ...ENV }, NOW, end, f7), null);
  assert.equal(f7.urls.length, 6);
  assert.equal(db7.get("entsoeA73probe").lag, null);
  // do 24 h z paměti bez dotazů (nenalezeno = null), po 24 h znovu
  const no = () => assert.fail("nemá se volat");
  assert.equal(await probeA73({ DB: db7, ...ENV }, new Date(NOW.getTime() + 864e5 - 1), end, no), null);
  const again = fullFetcher({ A73: (q) => (q.get("periodEnd") === "202612100900" ? UNITS : ACK) });
  const r1 = await probeA73({ DB: db7, ...ENV }, new Date(NOW.getTime() + 864e5), end, again);
  assert.equal(r1.lag, 1);
  assert.equal(again.urls.length, 1);
  // nález z paměti se vrací bez `found`
  const mem = await probeA73({ DB: db7, ...ENV }, new Date(NOW.getTime() + 864e5 + 1000), end, no);
  assert.equal(mem.lag, 1);
  assert.equal(mem.found, undefined);
  // dotaz selže -> chyba se propaguje a nic se nezapíše
  const dbe = fakeDb();
  await assert.rejects(probeA73({ DB: dbe, ...ENV }, NOW, end, fullFetcher({ A73: () => { throw new Error("padl"); } })), /ENTSO-E A73: padl/);
  assert.deepEqual(dbe.writes, []);
});

test("ENTSO-E refreshEntsoeUnits: dotaz A71 na celý rok, maximum z hodnot, týdenní cache, bez bloků = chyba", async () => {
  const { refreshEntsoeUnits, loadEntsoeUnits } = await import("../src/entsoe.js");
  const cap = (id, name, vals) => unitSeries(id, name, []).replace(/<Period>[\s\S]*<\/Period>/, per("2025-12-31T23:00Z", "2026-12-31T23:00Z", "P1Y", vals));
  const A71 = doc(cap("27W-A", "Blok A", [[1, 1086.6]]) + cap("27W-B", "Blok B", [[1, 475]]) + series("B02", "inBiddingZone", [[1, 5]]));
  const urls = [];
  const f = async (u, o) => (urls.push([u, o]), A71);
  const db = fakeDb();
  const now = new Date("2026-12-11T09:13:00Z");
  assert.deepEqual(await refreshEntsoeUnits({ DB: db, ...ENV }, now, f), { units: 2 });
  assert.equal(urls[0][0], `https://web-api.tp.entsoe.eu/api?securityToken=tajny-token-123&documentType=A71&processType=A33&in_Domain=${CZ}&periodStart=202512312300&periodEnd=202612312300`);
  assert.deepEqual(urls[0][1], { timeoutMs: 20000, accept: "application/xml,text/xml" });
  assert.deepEqual(db.get("entsoeUnits"), { fetchedAt: "2026-12-11T09:13:00.000Z", year: 2026, units: [{ id: "27W-A", name: "Blok A", psr: "B14", mw: 1087 }, { id: "27W-B", name: "Blok B", psr: "B14", mw: 475 }] });
  assert.deepEqual((await loadEntsoeUnits(db)).units.length, 2);
  // 7 dní: 6 d 23 h 59 min ještě z paměti, přesně 7 d znovu
  assert.deepEqual(await refreshEntsoeUnits({ DB: db, ...ENV }, new Date(now.getTime() + 7 * 864e5 - 1), f), { unchanged: 2 });
  assert.equal(urls.length, 1);
  assert.deepEqual(await refreshEntsoeUnits({ DB: db, ...ENV }, new Date(now.getTime() + 7 * 864e5), f), { units: 2 });
  assert.equal(urls.length, 2);
  assert.equal(new URL(urls[1][0]).searchParams.get("periodStart"), "202512312300");
  // rok z data
  await refreshEntsoeUnits({ DB: fakeDb(), ...ENV }, new Date("2027-01-02T00:00:00Z"), f).then(() => {});
  assert.equal(new URL(urls[2][0]).searchParams.get("periodEnd"), "202712312300");
  // žádné bloky: chyba, nic se nezapíše
  const empty = fakeDb();
  assert.deepEqual(await refreshEntsoeUnits({ DB: empty, ...ENV }, now, async () => doc(series("B02", "inBiddingZone", [[1, 5]]))), { error: "A71 bez bloků" });
  assert.deepEqual(await refreshEntsoeUnits({ DB: empty, ...ENV }, now, async () => ACK), { error: "A71 bez bloků" });
  assert.deepEqual(empty.writes, []);
  // blok bez hodnot má výkon 0
  const zero = await refreshEntsoeUnits({ DB: empty, ...ENV }, now, async () => doc(unitSeries("27W-Z", "Z", []).replace(/<Period>[\s\S]*<\/Period>/, "")));
  assert.deepEqual(zero, { units: 1 });
  assert.equal(empty.get("entsoeUnits").units[0].mw, 0);
});

test("ENTSO-E loadEntsoe/loadEntsoeUnits: chybí řádek, poškozený JSON a chyba D1 = null", async () => {
  const { loadEntsoe, loadEntsoeUnits } = await import("../src/entsoe.js");
  assert.deepEqual(await loadEntsoe(fakeDb({ entsoe: { n: 3 } })), { n: 3 });
  assert.equal(await loadEntsoe(fakeDb()), null);
  assert.equal(await loadEntsoe(fakeDb({ entsoe: "{špatně" })), null);
  assert.equal(await loadEntsoe(brokenDb), null);
  assert.deepEqual(await loadEntsoeUnits(fakeDb({ entsoeUnits: { units: [] } })), { units: [] });
  assert.equal(await loadEntsoeUnits(fakeDb()), null);
  assert.equal(await loadEntsoeUnits(fakeDb({ entsoeUnits: "{" })), null);
  assert.equal(await loadEntsoeUnits(brokenDb), null);
});

// ======================================================== OTE ========================================================
const P24 = [182, 171, 166, 160, 160, 185, 295, 275, 246, 232, 216, 207, 210, 218, 222, 245, 264, 260, 230, 217, 205, 192, 218, 197];
const oteChart = (ys, title = "60min cena (EUR/MWh)") => ({ data: { dataLine: [{ title: "Množství (MWh)", point: ys.map((_, i) => ({ x: String(i + 1), y: 4000 })) }, { title, point: ys.map((y, i) => ({ x: String(i + 1), y })) }] } });

test("OTE: adresy, hoursInDay a pragueDay (letní/zimní čas, půlnoc, konec roku)", async () => {
  const { OTE_WEB, oteUrl, hoursInDay, pragueDay } = await import("../src/ote-prices.js");
  assert.equal(OTE_WEB, "https://www.ote-cr.cz/cs/kratkodobe-trhy/elektrina/denni-trh");
  assert.equal(oteUrl("2026-12-11"), "https://www.ote-cr.cz/pw-data/chart-data/01?report_date=2026-12-11&time_resolution=PT60M&language=cs");
  assert.deepEqual(["2026-03-28", "2026-03-29", "2026-03-30", "2026-10-24", "2026-10-25", "2026-10-26", "2027-03-28", "2027-10-31", "2026-07-01", "2026-12-31"].map(hoursInDay), [24, 23, 24, 24, 25, 24, 23, 25, 24, 24]);
  assert.equal(pragueDay(new Date("2026-12-31T23:30:00Z")), "2027-01-01", "po půlnoci pražského času");
  assert.equal(pragueDay(new Date("2026-12-31T22:59:00Z")), "2026-12-31");
  assert.equal(pragueDay(new Date("2026-07-01T22:30:00Z")), "2026-07-02", "letní čas +2");
  assert.equal(pragueDay(new Date("2026-07-01T21:59:00Z")), "2026-07-01");
  assert.equal(pragueDay(new Date("2026-12-31T12:00:00Z"), 1), "2027-01-01");
  assert.equal(pragueDay(new Date("2026-02-28T12:00:00Z"), 1), "2026-03-01");
  assert.equal(pragueDay(new Date("2026-12-10T12:00:00Z"), 2), "2026-12-12");
  assert.equal(pragueDay(new Date("2026-12-10T12:00:00Z"), 0), "2026-12-10");
  assert.equal(pragueDay(new Date("2026-03-28T12:00:00Z"), 1), "2026-03-29");
  assert.equal(pragueDay(new Date("2026-03-29T12:00:00Z"), 1), "2026-03-30");
});

test("OTE parseOteChart: výběr řady podle názvu, řazení, zaokrouhlení na centy, chybějící hodnoty a počet hodin", async () => {
  const { parseOteChart } = await import("../src/ote-prices.js");
  assert.deepEqual(parseOteChart(oteChart(P24)), P24);
  assert.deepEqual(parseOteChart(oteChart(P24, "CENA")), P24, "název bez ohledu na velikost písmen");
  const noPrice = { data: { dataLine: [{ title: "Množství (MWh)", point: P24.map((y, i) => ({ x: String(i + 1), y })) }] } };
  assert.equal(parseOteChart(noPrice), null, "řada množství se nebere");
  for (const bad of [null, undefined, {}, { data: {} }, { data: { dataLine: [] } }, { data: { dataLine: [{ title: "cena" }] } }, { data: { dataLine: [{ point: [] }] } }]) assert.equal(parseOteChart(bad), null);
  const ys = P24.map((y) => y + 0.456);
  assert.deepEqual(parseOteChart(oteChart(ys)), P24.map((y) => Math.round((y + 0.456) * 100) / 100));
  assert.equal(parseOteChart(oteChart([...P24.slice(0, 23), -0.014]))[23], -0.01);
  assert.equal(parseOteChart(oteChart([...P24.slice(0, 23), -12.5]))[23], -12.5, "záporná cena je platná");
  assert.equal(parseOteChart(oteChart([...P24.slice(0, 23), 0]))[23], 0);
  assert.equal(parseOteChart(oteChart([...P24.slice(0, 23), "0"]))[23], 0);
  assert.equal(parseOteChart(oteChart([...P24.slice(0, 23), "12.345"]))[23], 12.35);
  // řazení podle x
  const shuffled = { data: { dataLine: [{ title: "cena", point: [...P24.keys()].reverse().map((i) => ({ x: String(i + 1), y: P24[i] })) }] } };
  assert.deepEqual(parseOteChart(shuffled), P24);
  // chybějící/nečíselné body: null, "", undefined, "abc" se vynechají -> 23 bodů je ještě „den s 23 hodinami“
  for (const miss of [null, "", undefined, "abc"]) {
    const r = parseOteChart(oteChart([...P24.slice(0, 23), miss]));
    assert.equal(r.length, 23, String(miss));
    assert.ok(!r.includes(0));
  }
  const badX = { data: { dataLine: [{ title: "cena", point: [...P24.map((y, i) => ({ x: String(i + 1), y })), { x: "abc", y: 5 }] }] } };
  assert.equal(parseOteChart(badX).length, 24);
  assert.equal(parseOteChart(oteChart(P24.slice(0, 22))), null);
  assert.equal(parseOteChart(oteChart([...P24, 1])).length, 25);
  assert.equal(parseOteChart(oteChart([...P24, 1, 2])), null);
  assert.equal(parseOteChart(oteChart([...P24.slice(0, 23), 1, 2])).length, 25);
  assert.equal(parseOteChart(oteChart(P24.slice(0, 23))).length, 23);
  // duplicitní hodina = neúplná data
  const dup = { data: { dataLine: [{ title: "cena", point: P24.map((y, i) => ({ x: String(i === 23 ? 1 : i + 1), y })) }] } };
  assert.equal(parseOteChart(dup), null);
  // počet hodin podle dne
  assert.equal(parseOteChart(oteChart(P24), "2026-12-15").length, 24);
  assert.equal(parseOteChart(oteChart(P24), "2026-03-29"), null);
  assert.equal(parseOteChart(oteChart(P24), "2026-10-25"), null);
  assert.equal(parseOteChart(oteChart(P24.slice(0, 23)), "2026-12-15"), null);
  assert.equal(parseOteChart(oteChart(P24.slice(0, 23)), "2026-03-29").length, 23);
  assert.equal(parseOteChart(oteChart([...P24, 100]), "2026-10-25").length, 25);
  assert.equal(parseOteChart(oteChart([...P24, 100]), "2026-12-15"), null);
});

test("OTE cheapest: první nejnižší a první nejvyšší hodina, průměr na centy", async () => {
  const { cheapest } = await import("../src/ote-prices.js");
  assert.deepEqual(cheapest(P24), { lo: 3, hi: 6, min: 160, max: 295, avg: 215.54 });
  assert.deepEqual(cheapest([5, 1, 1, 9, 9]), { lo: 1, hi: 3, min: 1, max: 9, avg: 5 });
  assert.deepEqual(cheapest([7]), { lo: 0, hi: 0, min: 7, max: 7, avg: 7 });
  assert.deepEqual(cheapest([-5, 0, 10]), { lo: 0, hi: 2, min: -5, max: 10, avg: 1.67 });
  assert.deepEqual(cheapest([3, 2, 1]), { lo: 2, hi: 0, min: 1, max: 3, avg: 2 });
  assert.equal(cheapest([1, 2, 2]).avg, 1.67);
});

test("OTE hourLabels: 24 hodin, letní čas (chybí 2–3 h), zimní čas (2–3 h dvakrát)", async () => {
  const { hourLabels } = await import("../src/ote-prices.js");
  const l24 = hourLabels(24);
  assert.deepEqual([l24[0], l24[2], l24[23], l24.length], ["0–1 h", "2–3 h", "23–24 h", 24]);
  const l23 = hourLabels(23);
  assert.deepEqual(l23.slice(0, 4), ["0–1 h", "1–2 h", "3–4 h", "4–5 h"]);
  assert.equal(l23[22], "23–24 h");
  const l25 = hourLabels(25);
  assert.deepEqual(l25.slice(0, 6), ["0–1 h", "1–2 h", "2–3 h", "2–3 h (2.)", "3–4 h", "4–5 h"]);
  assert.equal(l25[24], "23–24 h");
  assert.equal(l25.length, 25);
  assert.deepEqual(hourLabels(0), []);
});

test("OTE refreshOtePrices: dnešek i zítřek se stahují, uložené dny se znovu nestahují, minulé dny se zahodí", async () => {
  const { refreshOtePrices, oteUrl } = await import("../src/ote-prices.js");
  assert.deepEqual(await refreshOtePrices({}, new Date(), () => assert.fail("nemá se volat")), { skipped: "bez DB" });
  const now = new Date("2026-12-10T14:05:00Z");
  const urls = [];
  const f = async (u, o) => (urls.push([u, o]), oteChart(u.includes("2026-12-11") ? P24 : P24.map((x) => x + 10)));
  const db = fakeDb();
  assert.deepEqual(await refreshOtePrices({ DB: db }, now, f), { days: ["2026-12-10", "2026-12-11"] });
  assert.deepEqual(urls.map(([u]) => u), [oteUrl("2026-12-10"), oteUrl("2026-12-11")]);
  assert.ok(urls.every(([, o]) => o.timeoutMs === 15000));
  const st = db.get("otePrices");
  assert.equal(st.fetchedAt, "2026-12-10T14:05:00.000Z");
  assert.deepEqual(st.days["2026-12-11"], P24);
  assert.deepEqual(st.days["2026-12-10"], P24.map((x) => x + 10));
  // zítřek máme -> nic se nestahuje ani nezapisuje
  assert.deepEqual(await refreshOtePrices({ DB: db }, now, () => assert.fail("nemá se volat")), { unchanged: "2026-12-11" });
  assert.equal(db.writes.length, 1);
  // zítřek chybí, dnešek je uložený -> stáhne se jen zítřek; včerejšek z uložených dat zmizí
  const db2 = fakeDb({ otePrices: { fetchedAt: "x", days: { "2026-12-09": P24, "2026-12-10": P24.map((x) => x + 1) } } });
  const u2 = [];
  assert.deepEqual(await refreshOtePrices({ DB: db2 }, now, async (u) => (u2.push(u), oteChart(P24))), { days: ["2026-12-10", "2026-12-11"] });
  assert.deepEqual(u2, [oteUrl("2026-12-11")]);
  assert.deepEqual(db2.get("otePrices").days["2026-12-10"], P24.map((x) => x + 1), "dnešek zůstal uložený");
  assert.equal(db2.get("otePrices").days["2026-12-09"], undefined);
});

test("OTE refreshOtePrices: zítřek ještě není (neúplná data / chyba) – uloží se jen dnešek; bez dat nic; den přechodu na letní čas má 23 cen", async () => {
  const { refreshOtePrices, oteUrl } = await import("../src/ote-prices.js");
  const now = new Date("2026-12-10T10:00:00Z");
  const db = fakeDb();
  const f = async (u) => { if (u.includes("2026-12-11")) throw new Error("HTTP 404"); return oteChart(P24); };
  assert.deepEqual(await refreshOtePrices({ DB: db }, now, f), { days: ["2026-12-10"] });
  assert.deepEqual(Object.keys(db.get("otePrices").days), ["2026-12-10"]);
  const db2 = fakeDb();
  assert.deepEqual(await refreshOtePrices({ DB: db2 }, now, async (u) => (u.includes("2026-12-11") ? { data: { dataLine: [] } } : oteChart(P24.slice(0, 23)))), { error: "OTE bez dat" }, "23 cen v běžný den = neúplné");
  assert.deepEqual(db2.writes, []);
  assert.deepEqual(await refreshOtePrices({ DB: db2 }, now, async () => null), { error: "OTE bez dat" });
  assert.deepEqual(await refreshOtePrices({ DB: db2 }, now, async () => { throw new Error("x"); }), { error: "OTE bez dat" });
  // 28. 3. 2026 večer: zítřek 29. 3. má 23 hodin
  const db3 = fakeDb();
  const r = await refreshOtePrices({ DB: db3 }, new Date("2026-03-28T10:00:00Z"), async (u) => oteChart(u.includes("2026-03-29") ? P24.slice(0, 23) : P24));
  assert.deepEqual(r, { days: ["2026-03-28", "2026-03-29"] });
  assert.equal(db3.get("otePrices").days["2026-03-29"].length, 23);
  // 24 cen na den s 23 hodinami = neúplné/chybné, neuloží se
  const db4 = fakeDb();
  assert.deepEqual(await refreshOtePrices({ DB: db4 }, new Date("2026-03-28T10:00:00Z"), async () => oteChart(P24)), { days: ["2026-03-28"] });
  // pražské datum: 23:30 UTC už je zítra
  const u5 = [];
  await refreshOtePrices({ DB: fakeDb() }, new Date("2026-12-10T23:30:00Z"), async (u) => (u5.push(u), oteChart(P24)));
  assert.deepEqual(u5, [oteUrl("2026-12-11"), oteUrl("2026-12-12")]);
});

test("OTE výchozí fetcher: dotaz přes fetch s UA, HTTP chyba = bez dat", async () => {
  const { refreshOtePrices, oteUrl } = await import("../src/ote-prices.js");
  stubFetch(() => oteChart(P24));
  const db = fakeDb();
  assert.deepEqual(await refreshOtePrices({ DB: db }, new Date("2026-12-10T14:05:00Z")), { days: ["2026-12-10", "2026-12-11"] });
  assert.deepEqual(calls.map((c) => c.url), [oteUrl("2026-12-10"), oteUrl("2026-12-11")]);
  assert.equal(calls[0].init.headers["User-Agent"], UA);
  assert.equal(calls[0].init.headers.Accept, "text/html,application/json;q=0.9,*/*;q=0.8");
  stubFetch(() => new Response("nic", { status: 500 }));
  assert.deepEqual(await refreshOtePrices({ DB: fakeDb() }, new Date("2026-12-10T14:05:00Z")), { error: "OTE bez dat" });
  stubFetch(() => "<html>není JSON</html>");
  assert.deepEqual(await refreshOtePrices({ DB: fakeDb() }, new Date("2026-12-10T14:05:00Z")), { error: "OTE bez dat" });
});

test("OTE pickDay a loadOtePrices: zítřek přednostně, dnešek jako záloha, pražský den, poškozená data", async () => {
  const { pickDay, loadOtePrices } = await import("../src/ote-prices.js");
  const ote = { days: { "2026-12-10": [1], "2026-12-11": [2] } };
  assert.deepEqual(pickDay(ote, new Date("2026-12-10T12:00:00Z")), { day: "2026-12-11", tomorrow: true, prices: [2] });
  assert.deepEqual(pickDay({ days: { "2026-12-10": [1] } }, new Date("2026-12-10T12:00:00Z")), { day: "2026-12-10", tomorrow: false, prices: [1] });
  assert.equal(pickDay({ days: { "2026-12-09": [1] } }, new Date("2026-12-10T12:00:00Z")), null);
  assert.deepEqual(pickDay(ote, new Date("2026-12-10T23:30:00Z")), { day: "2026-12-11", tomorrow: false, prices: [2] }, "po půlnoci v Praze je dnes už 11.");
  assert.equal(pickDay(null), null);
  assert.equal(pickDay({}, new Date()), null);
  assert.deepEqual(await loadOtePrices(fakeDb({ otePrices: ote })), ote);
  assert.equal(await loadOtePrices(fakeDb()), null);
  assert.equal(await loadOtePrices(fakeDb({ otePrices: "{" })), null);
  assert.equal(await loadOtePrices(brokenDb), null);
});

// ======================================================= GIE AGSI+ =================================================
const gday = (d, full, extra = {}) => ({ gasDayStart: d, full: String(full), trend: "-0.88", withdrawal: "419.1", injection: "12.33", gasInStorage: "25.98", workingGasVolume: "45.31", consumptionFull: "33.72", ...extra });

test("AGSI summarizeAgsi: pole souhrnu, převod řetězců na čísla, 0 je platné, „n/a“ a prázdné = null", async () => {
  const { summarizeAgsi } = await import("../src/gas-storage.js");
  const s = summarizeAgsi({ data: [gday("2026-12-08", "57.35")] }, null);
  assert.deepEqual(s, { date: "2026-12-08", full: 57.35, weekAgoFull: null, lastYearFull: null, trend: -0.88, withdrawal: 419.1, injection: 12.33, gasInStorageTWh: 25.98, capacityTWh: 45.31, consumptionFull: 33.72 });
  const z = summarizeAgsi({ data: [gday("2026-12-08", 0, { trend: 0, withdrawal: "0", injection: "n/a", gasInStorage: "", workingGasVolume: null, consumptionFull: undefined })] }, null);
  assert.deepEqual([z.full, z.trend, z.withdrawal, z.injection, z.gasInStorageTWh, z.capacityTWh, z.consumptionFull], [0, 0, 0, null, null, null, null]);
  assert.equal(summarizeAgsi(null, null), null);
  assert.equal(summarizeAgsi({}, null), null);
  assert.equal(summarizeAgsi({ data: [gday("2026-12-08", "n/a")] }, null), null);
  assert.equal(summarizeAgsi({ data: [gday("2026-12-08", "")] }, null), null);
  assert.equal(summarizeAgsi({ data: [gday("2026-12-08", null)] }, null), null);
  assert.equal(summarizeAgsi({ data: [gday("2026-12-08", 100.01)] }, null), null);
  assert.equal(summarizeAgsi({ data: [gday("2026-12-08", -0.1)] }, null), null);
  assert.equal(summarizeAgsi({ data: [gday("2026-12-08", 100)] }, null).full, 100);
});

test("AGSI summarizeAgsi: nejnovější den bez ohledu na pořadí, týden zpět = nejnovější den nejvýš 7 dní starý, loni jen přesné datum", async () => {
  const { summarizeAgsi } = await import("../src/gas-storage.js");
  const g = (d, f) => gday(d, f);
  const s = summarizeAgsi({ data: [g("2026-12-03", 53), g("2026-12-08", 58), g("2026-12-01", 51), g("2026-12-07", 57), g("2026-12-05", 55)] }, null);
  assert.equal(s.date, "2026-12-08");
  assert.equal(s.weekAgoFull, 51, "1. 12. je přesně 7 dní před 8. 12.");
  const s2 = summarizeAgsi({ data: [g("2026-12-08", 58), g("2026-12-07", 57), g("2026-11-30", 50), g("2026-11-29", 49), g("2026-12-02", 52)] }, null);
  assert.equal(s2.weekAgoFull, 50, "nejnovější den ≤ 1. 12. (ne nejstarší, 2. 12. je mladší než týden)");
  const s3 = summarizeAgsi({ data: [g("2026-12-08", 58), g("2026-12-02", 52)] }, null);
  assert.equal(s3.weekAgoFull, null, "2. 12. je mladší než týden");
  const s4 = summarizeAgsi({ data: [g("2026-12-08", 58), g("2026-12-01", "n/a"), g("2026-11-30", 50)] }, null);
  assert.equal(s4.weekAgoFull, 50, "neplatný řádek se přeskočí");
  assert.equal(summarizeAgsi({ data: [g("2026-12-08", 58), g("2026-12-01", 0)] }, null).weekAgoFull, 0);
  // měsíční hranice: 3. 3. − 7 d = 24. 2.
  assert.equal(summarizeAgsi({ data: [g("2026-03-03", 40), g("2026-02-24", 45), g("2026-02-25", 44)] }, null).weekAgoFull, 45);
  // loni
  const ly = { data: [g("2025-12-07", 70), g("2025-12-08", 74.6), g("2025-12-09", 73)] };
  assert.equal(summarizeAgsi({ data: [g("2026-12-08", 58)] }, ly, "2025-12-08").lastYearFull, 74.6);
  assert.equal(summarizeAgsi({ data: [g("2026-12-08", 58)] }, ly, "2025-12-10").lastYearFull, null);
  assert.equal(summarizeAgsi({ data: [g("2026-12-08", 58)] }, ly).lastYearFull, 70, "bez data se bere první platný");
  assert.equal(summarizeAgsi({ data: [g("2026-12-08", 58)] }, { data: [g("2025-12-08", "n/a")] }, "2025-12-08").lastYearFull, null);
  assert.equal(summarizeAgsi({ data: [g("2026-12-08", 58)] }, { data: [g("2025-12-08", 0)] }, "2025-12-08").lastYearFull, 0);
  assert.equal(summarizeAgsi({ data: [g("2026-12-08", 58)] }, {}, "2025-12-08").lastYearFull, null);
});

test("AGSI heatingSeason: říjen–duben (UTC)", async () => {
  const { heatingSeason } = await import("../src/gas-storage.js");
  const r = ["2026-09-30T23:59:59Z", "2026-10-01T00:00:00Z", "2026-12-31T12:00:00Z", "2026-01-01T00:00:00Z", "2026-04-30T23:59:59Z", "2026-05-01T00:00:00Z", "2026-07-15T12:00:00Z"].map((d) => heatingSeason(new Date(d)));
  assert.deepEqual(r, [false, true, true, true, true, false, false]);
  const mo = new Date().getUTCMonth() + 1;
  assert.equal(heatingSeason(), mo >= 10 || mo <= 4, "výchozí now = dnes");
});

test("AGSI mergeHistory: oprava GIE přepíše, neplatné řádky se přeskočí, výstup vzestupně", async () => {
  const { mergeHistory } = await import("../src/gas-storage.js");
  assert.deepEqual(mergeHistory(null, null), []);
  assert.deepEqual(mergeHistory(undefined, undefined), []);
  assert.deepEqual(mergeHistory([["2026-01-03", 10], ["2026-01-01", 5]], [{ gasDayStart: "2026-01-02", full: "7.5" }, { gasDayStart: "2026-01-03", full: "11" }]), [["2026-01-01", 5], ["2026-01-02", 7.5], ["2026-01-03", 11]]);
  assert.deepEqual(mergeHistory([["2026-01-01", 5]], [{ gasDayStart: "2026-01-01", full: "n/a" }, { full: "50" }, { gasDayStart: "", full: "50" }, { gasDayStart: "2026-01-04", full: "100" }, { gasDayStart: "2026-01-05", full: "100.5" }, { gasDayStart: "2026-01-06", full: "-1" }, { gasDayStart: "2026-01-07", full: "0" }, { gasDayStart: "2026-01-08", full: null }]), [["2026-01-01", 5], ["2026-01-04", 100], ["2026-01-07", 0]]);
});

test("AGSI refreshGasStorage: URL a hlavička klíče, dotaz na loňský den (±1 den), uložený tvar, chyby", async () => {
  const { refreshGasStorage, AGSI_URL } = await import("../src/gas-storage.js");
  assert.equal(AGSI_URL, "https://agsi.gie.eu/api");
  assert.deepEqual(await refreshGasStorage({ DB: fakeDb() }), { skipped: "bez klíče" });
  assert.deepEqual(await refreshGasStorage({ AGSI_API_KEY: "k" }), { skipped: "bez klíče" });
  const recent = { data: [gday("2026-12-08", 57.35), gday("2026-12-07", 58.2), gday("2026-12-01", 63.65)] };
  const seen = [];
  const f = async (u, o) => (seen.push([u, o]), u.includes("from=") ? { data: [gday("2025-12-09", 73.9), gday("2025-12-08", 74.6), gday("2025-12-07", 75.1)] } : recent);
  const db = fakeDb();
  const now = new Date("2026-12-10T19:03:00Z");
  assert.deepEqual(await refreshGasStorage({ DB: db, AGSI_API_KEY: "tajny" }, now, f), { date: "2026-12-08", full: 57.35 });
  assert.deepEqual(seen.map(([u]) => u), ["https://agsi.gie.eu/api?country=cz&size=8", "https://agsi.gie.eu/api?country=cz&from=2025-12-07&to=2025-12-09"]);
  assert.ok(seen.every(([, o]) => o.timeoutMs === 20000 && o.headers["x-key"] === "tajny" && Object.keys(o.headers).length === 1));
  assert.deepEqual(db.get("gasStorage"), { date: "2026-12-08", full: 57.35, weekAgoFull: 63.65, lastYearFull: 74.6, trend: -0.88, withdrawal: 419.1, injection: 12.33, gasInStorageTWh: 25.98, capacityTWh: 45.31, consumptionFull: 33.72, fetchedAt: "2026-12-10T19:03:00.000Z" });
  // přesun přes přelom roku: 2026-01-01 -> loni 2025-01-01, okno 2024-12-31 až 2025-01-02
  const s2 = [];
  await refreshGasStorage({ DB: fakeDb(), AGSI_API_KEY: "k" }, now, async (u) => (s2.push(u), { data: [gday("2026-01-01", 80)] }));
  assert.equal(s2[1], "https://agsi.gie.eu/api?country=cz&from=2024-12-31&to=2025-01-02");
});

test("AGSI refreshGasStorage: loňský den z uložené historie, jen když ho API nevrátilo; prázdná odpověď / chyba GIE nic nezapíše", async () => {
  const { refreshGasStorage } = await import("../src/gas-storage.js");
  const recent = { data: [gday("2026-12-08", 57.35)] };
  const now = new Date("2026-12-10T19:03:00Z");
  const hist = { days: [["2025-12-07", 1], ["2025-12-08", 80.62], ["2025-12-09", 2]] };
  const db = fakeDb({ gasHistory: hist });
  await refreshGasStorage({ DB: db, AGSI_API_KEY: "k" }, now, async (u) => (u.includes("from=") ? { data: [] } : recent));
  assert.equal(db.get("gasStorage").lastYearFull, 80.62);
  // loňsko z API má přednost před historií
  const db2 = fakeDb({ gasHistory: hist });
  await refreshGasStorage({ DB: db2, AGSI_API_KEY: "k" }, now, async (u) => (u.includes("from=") ? { data: [gday("2025-12-08", 74.6)] } : recent));
  assert.equal(db2.get("gasStorage").lastYearFull, 74.6);
  // dotaz na loňsko selže -> historie
  const db3 = fakeDb({ gasHistory: hist });
  await refreshGasStorage({ DB: db3, AGSI_API_KEY: "k" }, now, async (u) => { if (u.includes("from=")) throw new Error("HTTP 500"); return recent; });
  assert.equal(db3.get("gasStorage").lastYearFull, 80.62);
  // historie bez toho dne / bez historie -> null
  const db4 = fakeDb({ gasHistory: { days: [["2025-12-07", 1]] } });
  await refreshGasStorage({ DB: db4, AGSI_API_KEY: "k" }, now, async (u) => (u.includes("from=") ? { data: [] } : recent));
  assert.equal(db4.get("gasStorage").lastYearFull, null);
  const db5 = fakeDb();
  await refreshGasStorage({ DB: db5, AGSI_API_KEY: "k" }, now, async (u) => (u.includes("from=") ? { data: [] } : recent));
  assert.equal(db5.get("gasStorage").lastYearFull, null);
  // chyby
  const e = fakeDb();
  assert.deepEqual(await refreshGasStorage({ DB: e, AGSI_API_KEY: "k" }, now, async () => ({ message: "Invalid API key" })), { error: "Invalid API key" });
  assert.deepEqual(await refreshGasStorage({ DB: e, AGSI_API_KEY: "k" }, now, async () => ({ data: [] })), { error: "prázdná odpověď" });
  assert.deepEqual(await refreshGasStorage({ DB: e, AGSI_API_KEY: "k" }, now, async () => null), { error: "prázdná odpověď" });
  assert.deepEqual(await refreshGasStorage({ DB: e, AGSI_API_KEY: "k" }, now, async () => ({ data: [gday("2026-12-08", "n/a")] })), { error: "prázdná odpověď" });
  assert.deepEqual(e.writes, []);
  const calls2 = [];
  await refreshGasStorage({ DB: e, AGSI_API_KEY: "k" }, now, async (u) => (calls2.push(u), { data: [] }));
  assert.equal(calls2.length, 1, "bez posledního dne se na loňsko neptáme");
  await assert.rejects(refreshGasStorage({ DB: e, AGSI_API_KEY: "k" }, now, async () => { throw new Error("HTTP 503"); }), /HTTP 503/);
});

test("AGSI výchozí fetcher: hlavičky x-key, UA a odmítnutí HTTP chyby / ne-JSON", async () => {
  const { refreshGasStorage } = await import("../src/gas-storage.js");
  stubFetch((u) => (u.includes("from=") ? { data: [] } : { data: [gday("2026-12-08", 57.35)] }));
  const db = fakeDb();
  assert.deepEqual(await refreshGasStorage({ DB: db, AGSI_API_KEY: "tajny" }, new Date("2026-12-10T19:03:00Z")), { date: "2026-12-08", full: 57.35 });
  assert.equal(calls[0].url, "https://agsi.gie.eu/api?country=cz&size=8");
  assert.equal(calls[0].init.headers["x-key"], "tajny");
  assert.equal(calls[0].init.headers["User-Agent"], UA);
  stubFetch(() => new Response("Forbidden", { status: 403 }));
  await assert.rejects(refreshGasStorage({ DB: fakeDb(), AGSI_API_KEY: "k" }), /HTTP 403/);
  stubFetch(() => "<html>");
  await assert.rejects(refreshGasStorage({ DB: fakeDb(), AGSI_API_KEY: "k" }), /Neplatná JSON odpověď/);
});

test("AGSI refreshGasHistory: počáteční okno 3 roky, jinak týden zpět, stránkování (max 6), chyba GIE, uložený tvar", async () => {
  const { refreshGasHistory } = await import("../src/gas-storage.js");
  assert.deepEqual(await refreshGasHistory({ DB: fakeDb() }), { skipped: "bez klíče" });
  assert.deepEqual(await refreshGasHistory({ AGSI_API_KEY: "k" }), { skipped: "bez klíče" });
  const now = new Date("2026-12-10T19:03:00Z");
  const seen = [];
  const f = (lastPage, rowsPerPage = 1) => async (u, o) => {
    seen.push([u, o]);
    const page = Number(new URL(u).searchParams.get("page"));
    return { last_page: lastPage, data: Array.from({ length: rowsPerPage }, (_, i) => gday(`2026-01-${String(page * 2 + i).padStart(2, "0")}`, 10 + page)) };
  };
  const db = fakeDb();
  const r = await refreshGasHistory({ DB: db, AGSI_API_KEY: "tajny" }, now, f(3));
  assert.deepEqual(seen.map(([u]) => u), [1, 2, 3].map((p) => `https://agsi.gie.eu/api?country=cz&from=2023-01-01&to=2026-12-10&size=300&page=${p}`));
  assert.ok(seen.every(([, o]) => o.timeoutMs === 20000 && o.headers["x-key"] === "tajny"));
  assert.deepEqual(r, { days: 3, from: "2023-01-01", pages: 3 });
  const st = db.get("gasHistory");
  assert.equal(st.updatedAt, "2026-12-10T19:03:00.000Z");
  assert.deepEqual(st.days, [["2026-01-02", 11], ["2026-01-04", 12], ["2026-01-06", 13]]);
  // druhý běh: od posledního dne − 7
  seen.length = 0;
  const r2 = await refreshGasHistory({ DB: db, AGSI_API_KEY: "k" }, now, f(1));
  assert.equal(r2.from, "2025-12-30", "2026-01-06 − 7 dní");
  assert.equal(new URL(seen[0][0]).searchParams.get("from"), "2025-12-30");
  assert.deepEqual([seen.length, r2.pages], [1, 1]);
  // bez last_page jen jeden dotaz; strop 6 stránek
  seen.length = 0;
  assert.equal((await refreshGasHistory({ DB: fakeDb(), AGSI_API_KEY: "k" }, now, async (u) => (seen.push(u), { data: [gday("2026-12-01", 50)] }))).pages, 1);
  assert.equal(seen.length, 1);
  seen.length = 0;
  const cap = await refreshGasHistory({ DB: fakeDb(), AGSI_API_KEY: "k" }, now, f(10));
  assert.deepEqual([seen.length, cap.pages], [6, 6]);
  seen.length = 0;
  assert.equal((await refreshGasHistory({ DB: fakeDb(), AGSI_API_KEY: "k" }, now, f(6))).pages, 6);
  assert.equal(seen.length, 6);
  seen.length = 0;
  assert.equal((await refreshGasHistory({ DB: fakeDb(), AGSI_API_KEY: "k" }, now, f(2))).pages, 2);
  // chyba GIE
  const e = fakeDb();
  const longMsg = "x".repeat(200);
  assert.deepEqual(await refreshGasHistory({ DB: e, AGSI_API_KEY: "k" }, now, async () => ({ error: "bad", message: longMsg })), { error: "x".repeat(80) });
  assert.deepEqual(await refreshGasHistory({ DB: e, AGSI_API_KEY: "k" }, now, async () => ({ error: "403 Forbidden" })), { error: "403 Forbidden" });
  assert.deepEqual(e.writes, []);
  // prázdná odpověď (null) = 0 dní, ale zapíše se
  assert.deepEqual(await refreshGasHistory({ DB: e, AGSI_API_KEY: "k" }, now, async () => null), { days: 0, from: "2023-01-01", pages: 1 });
});

test("AGSI loadGasStorage/loadGasHistory: chybí řádek, poškozený JSON, chyba D1", async () => {
  const { loadGasStorage, loadGasHistory } = await import("../src/gas-storage.js");
  assert.deepEqual(await loadGasStorage(fakeDb({ gasStorage: { full: 5 } })), { full: 5 });
  assert.equal(await loadGasStorage(fakeDb()), null);
  assert.equal(await loadGasStorage(fakeDb({ gasStorage: "{" })), null);
  assert.equal(await loadGasStorage(brokenDb), null);
  assert.deepEqual(await loadGasHistory(fakeDb({ gasHistory: { days: [] } })), { days: [] });
  assert.equal(await loadGasHistory(fakeDb()), null);
  assert.equal(await loadGasHistory(fakeDb({ gasHistory: "{" })), null);
  assert.equal(await loadGasHistory(brokenDb), null);
});

// ======================================================== ČHMÚ ========================================================
const capInfo = ({ event = "Silný vítr", level = "yellow", onset = "2026-12-11T06:00:00+01:00", expires = "2026-12-11T14:00:00+01:00", areas = ["Plzeňský kraj"], lang = "cs", desc = "Silný vítr.", instr = "Zajistit okna.", lvlText = null } = {}) =>
  `<info><language>${lang}</language><event>${event}</event>${onset ? `<onset>${onset}</onset>` : ""}${expires ? `<expires>${expires}</expires>` : ""}<description>${desc}</description><instruction>${instr}</instruction><parameter><valueName>awareness_level</valueName><value>${lvlText ?? `2; ${level}; Moderate`}</value></parameter>${areas.map((a) => `<area><areaDesc>${a}</areaDesc></area>`).join("")}</info>`;
const cap = (...infos) => `<alert>${infos.join("")}</alert>`;
const CNOW = new Date("2026-12-10T15:00:00Z");

test("ČHMÚ latestCapFile: nejnovější podle času změny, všechny měsíce, jen alert_cap_50", async () => {
  const { latestCapFile, CAP_DIR, CHMU_WEB } = await import("../src/chmu-alerts.js");
  assert.equal(CAP_DIR, "https://opendata.chmi.cz/meteorology/weather/alerts/cap/");
  assert.equal(CHMU_WEB, "https://vystrahy-cr.chmi.cz/");
  const row = (n, d, m, y, t) => `<a href="alert_cap_50_${n}.xml">alert_cap_50_${n}.xml</a>      ${d}-${m}-${y} ${t}   100\n`;
  const mons = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  mons.forEach((m, i) => assert.deepEqual(latestCapFile(row("1", "05", m, "2026", "10:30")), { file: "alert_cap_50_1.xml", at: `2026-${String(i + 1).padStart(2, "0")}-05T10:30` }, m));
  // chronologicky (ne abecedně, ne podle názvu souboru)
  const l = row("999999", "09", "Dec", "2026", "12:00") + row("000001", "10", "Dec", "2026", "09:59") + row("500000", "10", "Dec", "2026", "10:00") + row("700000", "31", "Mar", "2027", "08:00") + row("800000", "31", "Dec", "2026", "23:59");
  assert.deepEqual(latestCapFile(l), { file: "alert_cap_50_700000.xml", at: "2027-03-31T08:00" });
  assert.deepEqual(latestCapFile(row("1", "10", "Dec", "2026", "10:00") + row("2", "10", "Dec", "2026", "10:00")), { file: "alert_cap_50_1.xml", at: "2026-12-10T10:00" }, "při shodě čas zůstane první");
  assert.equal(latestCapFile(row("1", "10", "Dec", "2026", "10:00").replace("cap_50", "cap_70")), null);
  assert.equal(latestCapFile(row("1", "10", "Dec", "2026", "10:00").replace("1.xml\">", "1.txt\">")), null);
  assert.equal(latestCapFile(""), null);
  assert.equal(latestCapFile(null), null);
  assert.equal(latestCapFile(undefined), null);
  assert.equal(latestCapFile("<a href=\"alert_cap_50_1.xml\">x</a> bez data"), null);
});

test("ČHMÚ parseCap: stupně, entity, popis jen první odstavec, zkrácení, jazyk, platnost, vynechané jevy", async () => {
  const { parseCap } = await import("../src/chmu-alerts.js");
  const r = parseCap(cap(
    capInfo({ event: "Silný vítr &amp; bouřky", level: "orange", desc: "První   odstavec\n s řádkem &lt;b&gt; &quot;x&quot; &apos;y&apos; &amp;amp.\n\nDruhý odstavec.", instr: "Zavřít\n okna &amp; dveře." }),
  ), CNOW);
  assert.deepEqual(r, [{ event: "Silný vítr & bouřky", level: "oranzova", onset: "2026-12-11T06:00:00+01:00", expires: "2026-12-11T14:00:00+01:00", areas: [{ kraj: "Plzeňský kraj", orp: null }], desc: "První odstavec s řádkem <b> \"x\" 'y' &amp.", instruction: "Zavřít okna & dveře." }]);
  assert.deepEqual(["yellow", "orange", "red", "ORANGE", "Red"].map((l) => parseCap(cap(capInfo({ level: l })), CNOW)[0].level), ["zluta", "oranzova", "cervena", "oranzova", "cervena"]);
  assert.deepEqual(parseCap(cap(capInfo({ level: "green" })), CNOW), []);
  assert.deepEqual(parseCap(cap(capInfo({ lvlText: "1; green; Minor" })), CNOW), []);
  assert.deepEqual(parseCap(cap(capInfo({ lang: "en" })), CNOW), []);
  assert.equal(parseCap(cap(capInfo({ event: "" })), CNOW).length, 0);
  for (const ev of ["Žádná výstraha", "Vysoké teploty ovlivňující zdraví člověka", "Ozón", "Prachová bouře", "Smog", "Špatná kvalita ovzduší", "Špatná kvalitou ovzduší"]) assert.deepEqual(parseCap(cap(capInfo({ event: ev })), CNOW), [], ev);
  assert.equal(parseCap(cap(capInfo({ event: "Silný vítr" }), capInfo({ event: "Dešťové srážky" })), CNOW).length, 2);
  // desc/instruction se zkracují na 300 znaků
  const long = parseCap(cap(capInfo({ desc: "a".repeat(400), instr: "b".repeat(400) })), CNOW)[0];
  assert.deepEqual([long.desc.length, long.instruction.length], [300, 300]);
  // platnost: expires v minulosti / přesně teď se vynechá, bez expires platí, budoucí platí
  assert.equal(parseCap(cap(capInfo({ expires: "2026-12-10T15:00:00Z" })), CNOW).length, 0);
  assert.equal(parseCap(cap(capInfo({ expires: "2026-12-10T15:00:01Z" })), CNOW).length, 1);
  assert.equal(parseCap(cap(capInfo({ expires: "2026-12-10T14:59:59Z" })), CNOW).length, 0);
  const noExp = parseCap(cap(capInfo({ expires: null, onset: null })), CNOW)[0];
  assert.deepEqual([noExp.onset, noExp.expires], [null, null]);
  assert.deepEqual(parseCap(null, CNOW), []);
  assert.deepEqual(parseCap("", CNOW), []);
  assert.deepEqual(parseCap(undefined, CNOW), []);
  // výchozí `now` – prošlé výstrahy z roku 2000 se nevrátí
  assert.deepEqual(parseCap(cap(capInfo({ expires: "2000-01-01T00:00:00Z" }))), []);
  assert.equal(parseCap(cap(capInfo({ expires: "2999-01-01T00:00:00Z" }))).length, 1);
});

test("ČHMÚ parseCap: oblasti (kraj, ORP, Praha), sloučení stejné výstrahy, řazení podle začátku", async () => {
  const { parseCap } = await import("../src/chmu-alerts.js");
  const r = parseCap(cap(capInfo({ areas: ["Hlavní město Praha", "Jihočeský kraj (Blatná,  České Budějovice ,Dačice, )", "Zlínský kraj"] })), CNOW);
  assert.deepEqual(r[0].areas, [{ kraj: "Praha", orp: null }, { kraj: "Jihočeský kraj", orp: ["Blatná", "České Budějovice", "Dačice"] }, { kraj: "Zlínský kraj", orp: null }]);
  assert.deepEqual(parseCap(cap(capInfo({ areas: ["Kraj Vysočina (Jihlava &amp; okolí)"] })), CNOW)[0].areas, [{ kraj: "Kraj Vysočina", orp: ["Jihlava & okolí"] }]);
  assert.deepEqual(parseCap(cap(capInfo({ areas: ["  Plzeňský kraj  "] })), CNOW)[0].areas, [{ kraj: "Plzeňský kraj", orp: null }]);
  // stejný jev + začátek + konec + stupeň = jeden záznam, oblasti se spojí
  const merged = parseCap(cap(capInfo({ areas: ["Plzeňský kraj"] }), capInfo({ areas: ["Zlínský kraj"] })), CNOW);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].areas.map((a) => a.kraj), ["Plzeňský kraj", "Zlínský kraj"]);
  // jiný stupeň / konec / začátek / jev = zvláštní záznamy
  assert.equal(parseCap(cap(capInfo(), capInfo({ level: "red" })), CNOW).length, 2);
  assert.equal(parseCap(cap(capInfo(), capInfo({ expires: "2026-12-11T15:00:00+01:00" })), CNOW).length, 2);
  assert.equal(parseCap(cap(capInfo(), capInfo({ onset: "2026-12-11T05:00:00+01:00" })), CNOW).length, 2);
  assert.equal(parseCap(cap(capInfo(), capInfo({ event: "Mráz" })), CNOW).length, 2);
  // řazení podle začátku
  const sorted = parseCap(cap(capInfo({ event: "C", onset: "2026-12-12T00:00:00+01:00" }), capInfo({ event: "A", onset: "2026-12-11T00:00:00+01:00" }), capInfo({ event: "B", onset: "2026-12-11T12:00:00+01:00" })), CNOW);
  assert.deepEqual(sorted.map((a) => a.event), ["A", "B", "C"]);
});

test("ČHMÚ alertsForKraj: výběr kraje, ORP seřazená česky bez duplicit, celý kraj má přednost, prošlé pryč", async () => {
  const { alertsForKraj } = await import("../src/chmu-alerts.js");
  const A = (o = {}) => ({ event: "Vítr", level: "zluta", onset: "2026-12-11T06:00:00+01:00", expires: "2026-12-11T14:00:00+01:00", desc: "d", instruction: "i", areas: [{ kraj: "X kraj", orp: ["Ústí", "Čáslav", "Brno", "Brno"] }], ...o });
  const r = alertsForKraj([A()], "X kraj", CNOW);
  assert.deepEqual(r, [{ event: "Vítr", level: "zluta", onset: "2026-12-11T06:00:00+01:00", expires: "2026-12-11T14:00:00+01:00", desc: "d", instruction: "i", orp: ["Brno", "Čáslav", "Ústí"] }]);
  assert.equal(r[0].areas, undefined);
  assert.deepEqual(alertsForKraj([A({ areas: [{ kraj: "X kraj", orp: ["B"] }, { kraj: "X kraj", orp: null }] })], "X kraj", CNOW)[0].orp, null);
  assert.deepEqual(alertsForKraj([A({ areas: [{ kraj: "X kraj", orp: ["B", "A"] }, { kraj: "Y kraj", orp: null }, { kraj: "X kraj", orp: ["C", "A"] }] })], "X kraj", CNOW)[0].orp, ["A", "B", "C"]);
  assert.deepEqual(alertsForKraj([A()], "Y kraj", CNOW), []);
  assert.deepEqual(alertsForKraj([A()], "", CNOW), []);
  assert.deepEqual(alertsForKraj([A()], null, CNOW), []);
  assert.deepEqual(alertsForKraj(null, "X kraj", CNOW), []);
  assert.deepEqual(alertsForKraj(undefined, "X kraj", CNOW), []);
  assert.deepEqual(alertsForKraj([A({ expires: "2026-12-10T15:00:00Z" })], "X kraj", CNOW), [], "konec přesně teď = prošlá");
  assert.equal(alertsForKraj([A({ expires: "2026-12-10T15:00:01Z" })], "X kraj", CNOW).length, 1);
  assert.equal(alertsForKraj([A({ expires: null })], "X kraj", CNOW).length, 1);
  assert.equal(alertsForKraj([A({ expires: "2000-01-01T00:00:00Z" })], "X kraj").length, 0, "výchozí now");
  assert.equal(alertsForKraj([A({ expires: "2999-01-01T00:00:00Z" })], "X kraj").length, 1);
});

test("ČHMÚ alertsForKraj: navazující intervaly téže výstrahy se slučují, jinak ne", async () => {
  const { alertsForKraj } = await import("../src/chmu-alerts.js");
  const A = (o = {}) => ({ event: "Vítr", level: "zluta", onset: "2026-12-11T06:00:00+01:00", expires: "2026-12-11T07:00:00+01:00", desc: "", instruction: "", areas: [{ kraj: "K", orp: ["A"] }], ...o });
  const run = (...l) => alertsForKraj(l, "K", CNOW);
  const touch = run(A(), A({ onset: "2026-12-11T07:00:00+01:00", expires: "2026-12-11T14:00:00+01:00" }));
  assert.deepEqual(touch.map((a) => [a.onset, a.expires]), [["2026-12-11T06:00:00+01:00", "2026-12-11T14:00:00+01:00"]]);
  assert.equal(run(A(), A({ onset: "2026-12-11T06:30:00+01:00", expires: "2026-12-11T14:00:00+01:00" }))[0].expires, "2026-12-11T14:00:00+01:00", "překryv");
  assert.equal(run(A(), A({ onset: "2026-12-11T06:30:00+01:00", expires: "2026-12-11T06:45:00+01:00" }))[0].expires, "2026-12-11T07:00:00+01:00", "kratší vnořený interval konec neposune");
  assert.equal(run(A(), A({ onset: "2026-12-11T07:00:01+01:00", expires: "2026-12-11T14:00:00+01:00" })).length, 2, "mezera");
  assert.equal(run(A(), A({ onset: "2026-12-11T07:00:00+01:00", level: "oranzova" })).length, 2);
  assert.equal(run(A(), A({ onset: "2026-12-11T07:00:00+01:00", event: "Mráz" })).length, 2);
  assert.equal(run(A(), A({ onset: "2026-12-11T07:00:00+01:00", areas: [{ kraj: "K", orp: ["B"] }] })).length, 2);
  assert.equal(run(A(), A({ onset: "2026-12-11T07:00:00+01:00", areas: [{ kraj: "K", orp: null }] })).length, 2, "ORP vs. celý kraj");
  assert.equal(run(A(), A({ onset: null })).length, 2, "bez začátku se neslučuje");
  const open = run(A(), A({ onset: "2026-12-11T07:00:00+01:00", expires: null }));
  assert.deepEqual(open.map((a) => a.expires), [null], "navazující bez konce = do odvolání");
  const closedFirst = run(A({ expires: null }), A({ onset: "2026-12-11T07:00:00+01:00" }));
  assert.equal(closedFirst.length, 2, "první bez konce nenavazuje");
  const input = A();
  alertsForKraj([input, A({ onset: "2026-12-11T07:00:00+01:00", expires: "2026-12-11T14:00:00+01:00" })], "K", CNOW);
  assert.equal(input.expires, "2026-12-11T07:00:00+01:00", "vstup se nemění");
});

const LISTING = `<a href="alert_cap_50_101004.xml">alert_cap_50_101004.xml</a>      10-Dec-2026 10:05   100\n<a href="alert_cap_50_091200.xml">alert_cap_50_091200.xml</a>      09-Dec-2026 12:00   100`;

test("ČHMÚ refreshChmuAlerts: dotazy na výpis a soubor, uložený tvar, stejný soubor se nestahuje, nový čas = nové stažení", async () => {
  const { refreshChmuAlerts } = await import("../src/chmu-alerts.js");
  assert.deepEqual(await refreshChmuAlerts({}, CNOW, () => assert.fail("nemá se volat")), { skipped: "bez DB" });
  const seen = [];
  const body = cap(capInfo({ areas: ["Plzeňský kraj"] }), capInfo({ level: "red", event: "Povodeň" }));
  const f = async (u, o) => (seen.push([u, o]), u.endsWith("/") ? LISTING : body);
  const db = fakeDb();
  assert.deepEqual(await refreshChmuAlerts({ DB: db }, CNOW, f), { file: "alert_cap_50_101004.xml", alerts: 2 });
  assert.deepEqual(seen[0], ["https://opendata.chmi.cz/meteorology/weather/alerts/cap/", { timeoutMs: 15000 }]);
  assert.deepEqual(seen[1], ["https://opendata.chmi.cz/meteorology/weather/alerts/cap/alert_cap_50_101004.xml", { timeoutMs: 25000, accept: "application/xml,text/xml" }]);
  const st = db.get("chmuAlerts");
  assert.deepEqual([st.file, st.fileAt, st.fetchedAt, st.alerts.length], ["alert_cap_50_101004.xml", "2026-12-10T10:05", "2026-12-10T15:00:00.000Z", 2]);
  assert.deepEqual(await refreshChmuAlerts({ DB: db }, CNOW, f), { file: "alert_cap_50_101004.xml", unchanged: true });
  assert.equal(seen.length, 3, "podruhé jen výpis");
  assert.equal(db.writes.length, 1);
  // stejný název, jiný čas změny -> znovu
  const db2 = fakeDb({ chmuAlerts: { file: "alert_cap_50_101004.xml", fileAt: "2026-12-10T10:04", alerts: [] } });
  assert.deepEqual(await refreshChmuAlerts({ DB: db2 }, CNOW, f), { file: "alert_cap_50_101004.xml", alerts: 2 });
  // stejný čas, jiný název -> znovu
  const db3 = fakeDb({ chmuAlerts: { file: "alert_cap_50_101003.xml", fileAt: "2026-12-10T10:05", alerts: [] } });
  assert.deepEqual(await refreshChmuAlerts({ DB: db3 }, CNOW, f), { file: "alert_cap_50_101004.xml", alerts: 2 });
  // bez souboru ve výpisu: chyba, soubor se nestahuje
  const s2 = [];
  assert.deepEqual(await refreshChmuAlerts({ DB: fakeDb() }, CNOW, async (u) => (s2.push(u), "<html>prázdný výpis</html>")), { error: "výpis bez souboru výstrah" });
  assert.equal(s2.length, 1);
  // prošlé výstrahy se do uložených nedostanou
  const db4 = fakeDb();
  assert.deepEqual(await refreshChmuAlerts({ DB: db4 }, CNOW, async (u) => (u.endsWith("/") ? LISTING : cap(capInfo({ expires: "2026-12-09T00:00:00Z" })))), { file: "alert_cap_50_101004.xml", alerts: 0 });
  assert.deepEqual(db4.get("chmuAlerts").alerts, []);
});

test("ČHMÚ výchozí fetcher: výpis i soubor přes fetch s UA a Accept; HTTP chyba se propaguje a nic nezapíše", async () => {
  const { refreshChmuAlerts } = await import("../src/chmu-alerts.js");
  stubFetch((u) => (u.endsWith("/") ? LISTING : cap(capInfo())));
  const db = fakeDb();
  assert.deepEqual(await refreshChmuAlerts({ DB: db }, CNOW), { file: "alert_cap_50_101004.xml", alerts: 1 });
  assert.deepEqual(calls.map((c) => c.url), ["https://opendata.chmi.cz/meteorology/weather/alerts/cap/", "https://opendata.chmi.cz/meteorology/weather/alerts/cap/alert_cap_50_101004.xml"]);
  assert.equal(calls[0].init.headers.Accept, "text/html,application/json;q=0.9,*/*;q=0.8");
  assert.equal(calls[1].init.headers.Accept, "application/xml,text/xml");
  assert.ok(calls.every((c) => c.init.headers["User-Agent"] === UA));
  const bad = fakeDb();
  stubFetch((u) => (u.endsWith("/") ? LISTING : new Response("x", { status: 500 })));
  await assert.rejects(refreshChmuAlerts({ DB: bad }, CNOW), /HTTP 500/);
  assert.deepEqual(bad.writes, []);
  stubFetch(() => new Response("x", { status: 503 }));
  await assert.rejects(refreshChmuAlerts({ DB: bad }, CNOW), /HTTP 503/);
});

test("ČHMÚ loadChmuAlerts: chybí řádek, poškozený JSON, chyba D1", async () => {
  const { loadChmuAlerts } = await import("../src/chmu-alerts.js");
  assert.deepEqual(await loadChmuAlerts(fakeDb({ chmuAlerts: { file: "x", alerts: [] } })), { file: "x", alerts: [] });
  assert.equal(await loadChmuAlerts(fakeDb()), null);
  assert.equal(await loadChmuAlerts(fakeDb({ chmuAlerts: "{" })), null);
  assert.equal(await loadChmuAlerts(brokenDb), null);
});

test("ČHMÚ alertsHtml: stupně, časy v pražském pásmu, „od“ jen pro budoucí začátek, do odvolání, celý kraj / ORP, escapování, angličtina", async () => {
  const { alertsHtml } = await import("../src/chmu-alerts.js");
  assert.equal(alertsHtml([], "cs"), "");
  assert.equal(alertsHtml(null, "cs"), "");
  assert.equal(alertsHtml(undefined), "");
  const a = { event: "Silný vítr", level: "zluta", onset: "2026-12-11T05:00:00Z", expires: "2026-12-11T13:00:00Z", orp: ["Dačice", "Jindřichův Hradec"], desc: "Nárazy 20 m/s." };
  const html = alertsHtml([a], "cs", "Jihočeský kraj", CNOW);
  assert.equal(html, `<section class="card chmu" aria-label="Výstrahy ČHMÚ"><h2>Výstraha ČHMÚ v kraji</h2><ul class="chmu-list"><li class="chmu-zluta"><strong>Silný vítr</strong> <span class="chmu-lvl">nízké nebezpečí</span> · od 11. 12. 06:00 do 11. 12. 14:00 · platí pro Dačice, Jindřichův Hradec<br><span class="meta">Nárazy 20 m/s.</span></li></ul><p class="meta">Počasí může způsobit výpadky proudu nebo poruchy vodovodu. Zdroj: <a href="https://vystrahy-cr.chmi.cz/" rel="noopener">ČHMÚ</a>.</p></section>`);
  const en = alertsHtml([a], "en", "Jihočeský kraj", CNOW);
  assert.match(en, /aria-label="CHMI weather warnings"><h2>CHMI weather warning in the region<\/h2>/);
  assert.match(en, /<span class="chmu-lvl">low danger<\/span> · from 11\/12 06:00 until 11\/12 14:00 · applies to Dačice, Jindřichův Hradec/);
  assert.match(en, /Weather may cause power or water outages\. Source: /);
  // začátek v minulosti: bez „od“; bez konce: do odvolání; celý kraj se jménem kraje
  const past = alertsHtml([{ ...a, onset: "2026-12-10T10:00:00Z", expires: null, orp: null, desc: "" }], "cs", "Jihočeský kraj", CNOW);
  assert.match(past, /<\/span> · do odvolání · celý kraj \(Jihočeský kraj\)<\/li>/);
  assert.doesNotMatch(past, /od 10|class="meta">[^<]*<\/span><\/li>/);
  assert.match(alertsHtml([{ ...a, onset: "2026-12-10T10:00:00Z", expires: null, orp: null }], "en", "", CNOW), /until further notice · whole region<br>/);
  assert.match(alertsHtml([{ ...a, onset: null, orp: null }], "cs", "", CNOW), /<\/span> · do 11\. 12\. 14:00 · celý kraj<br>/);
  // začátek přesně teď není „budoucí“
  assert.doesNotMatch(alertsHtml([{ ...a, onset: CNOW.toISOString() }], "cs", "", CNOW), / od /);
  assert.match(alertsHtml([{ ...a, onset: "2026-12-10T15:00:01Z" }], "cs", "", CNOW), / od 10\. 12\. 16:00 /);
  // letní čas (+2)
  assert.match(alertsHtml([{ ...a, onset: "2026-07-11T05:00:00Z", expires: "2026-07-11T13:00:00Z" }], "cs", "", new Date("2026-07-01T00:00:00Z")), /od 11\. 7\. 07:00 do 11\. 7\. 15:00/);
  // stupně
  assert.match(alertsHtml([{ ...a, level: "oranzova" }], "cs"), /class="chmu-oranzova">.*vysoké nebezpečí/);
  assert.match(alertsHtml([{ ...a, level: "cervena" }], "cs"), /class="chmu-cervena">.*extrémní nebezpečí/);
  assert.match(alertsHtml([{ ...a, level: "oranzova" }], "en"), /high danger/);
  assert.match(alertsHtml([{ ...a, level: "cervena" }], "en"), /extreme danger/);
  assert.match(alertsHtml([{ ...a, level: "neznama" }], "cs"), /<span class="chmu-lvl"><\/span>/);
  // escapování
  const x = alertsHtml([{ ...a, event: `<b>"A" & 'B'</b>`, desc: "<i>x</i>", orp: [`O<1>`] }], "cs");
  assert.match(x, /<strong>&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;\/b&gt;<\/strong>/);
  assert.match(x, /platí pro O&lt;1&gt;<br><span class="meta">&lt;i&gt;x&lt;\/i&gt;<\/span>/);
  // více výstrah
  assert.equal((alertsHtml([a, a, a], "cs", "", CNOW).match(/<li /g) || []).length, 3);
});

// ======================================================== RÚIAN ========================================================
const SOE = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer/exts/GeocodeSOE";
const ADR = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer/1/query";

test("RÚIAN houseNumbers: č. p. a č. o. jen z první části adresy", async () => {
  const { houseNumbers } = await import("../src/ruian.js");
  assert.deepEqual(houseNumbers("Dykova 959/2, Praha"), { cp: "959", co: "2" });
  assert.deepEqual(houseNumbers("č.p. 41, Obec"), { cp: "41", co: null });
  assert.deepEqual(houseNumbers("Nálepkova 70/71a, Praha 3"), { cp: "70", co: "71a" });
  assert.deepEqual(houseNumbers("Nálepkova 70/71B"), { cp: "70", co: "71B" });
  assert.deepEqual(houseNumbers("Dykova 10 , 12000 Praha 12"), { cp: "10", co: null }, "číslo za čárkou (PSČ) se nebere");
  assert.deepEqual(houseNumbers("Dykova 10   "), { cp: "10", co: null });
  assert.deepEqual(houseNumbers("Dykova, 12"), {});
  assert.deepEqual(houseNumbers("Dykova"), {});
  assert.deepEqual(houseNumbers(""), {});
  assert.deepEqual(houseNumbers(null), {});
  assert.deepEqual(houseNumbers("12 Dykova"), {});
});

test("RÚIAN shortLabel a kodFromKey", async () => {
  const { shortLabel, kodFromKey } = await import("../src/ruian.js");
  assert.equal(shortLabel("Bellušova 1867/50, Stodůlky, 15500 Praha 5"), "Bellušova 50, Praha 5");
  assert.equal(shortLabel("Bellušova 1867/50a, Stodůlky, 15500 Praha 5"), "Bellušova 50a, Praha 5");
  assert.equal(shortLabel("K Vodojemu 1130, 73553 Dolní Lutyně"), "K Vodojemu 1130, Dolní Lutyně");
  assert.equal(shortLabel("č.p. 41, 12345 Obec"), "č. p. 41, Obec");
  assert.equal(shortLabel("č.p. 41"), "č. p. 41");
  assert.equal(shortLabel("Dykova 10/2"), "Dykova 2");
  assert.equal(shortLabel("  Dykova 10  ,  Brno  "), "Dykova 10, Brno");
  assert.equal(shortLabel("Dykova 10, Brno-sever"), "Dykova 10, Brno-sever");
  assert.equal(shortLabel("č.p.41, 12345Obec"), "č. p. 41, Obec", "bez mezer za „č.p.“ a PSČ");
  assert.equal(shortLabel(null), "null");
  assert.equal(kodFromKey("1_21761507"), 21761507);
  assert.equal(kodFromKey("1_5"), 5);
  for (const bad of ["2_5", "1_", "x1_5", "1_5x", "", null, undefined, "1_0"]) assert.equal(kodFromKey(bad), null, String(bad));
});

test("RÚIAN rankByHouseNumber: č. o. (nebo samotné č. p.) před č. p. s jiným č. o., stabilní pořadí", async () => {
  const { rankByHouseNumber } = await import("../src/ruian.js");
  const L = (...n) => n.map((nazev, i) => ({ nazev, key: `1_${i}` }));
  const names = (l) => l.map((x) => x.nazev);
  const list = L("Nálepkova 70/71, Praha", "Nálepkova 71/72, Praha", "Nálepkova 69/70, Praha", "Nálepkova 70, Praha", "Nálepkova 5, Praha");
  assert.deepEqual(names(rankByHouseNumber(list, "Nálepkova 70")), ["Nálepkova 69/70, Praha", "Nálepkova 70, Praha", "Nálepkova 70/71, Praha", "Nálepkova 71/72, Praha", "Nálepkova 5, Praha"]);
  assert.deepEqual(rankByHouseNumber(list, "Nálepkova"), list, "bez čísla v dotazu beze změny");
  assert.deepEqual(rankByHouseNumber(list, ""), list);
  assert.deepEqual(rankByHouseNumber(list, null), list);
  assert.deepEqual(rankByHouseNumber(list, "Praha 3"), rankByHouseNumber(list, "Praha 3"));
  assert.deepEqual(names(rankByHouseNumber(L("X 12a/5, M", "X 5/12A, M"), "X 12a")), ["X 5/12A, M", "X 12a/5, M"], "písmeno bez ohledu na velikost; č. o. 12A před č. p. 12a");
  assert.deepEqual(names(rankByHouseNumber(L("Dlouhá 2, Brno", "Krátká 70, Brno"), "Krátká 70")), ["Krátká 70, Brno", "Dlouhá 2, Brno"]);
  assert.deepEqual(names(rankByHouseNumber(L("Bez čísla", "X 70"), "X 70")), ["X 70", "Bez čísla"]);
  assert.deepEqual(names(rankByHouseNumber(L("A 1/70, Z", "A 2/70, Z", "A 3/70, Z"), "A 70")), ["A 1/70, Z", "A 2/70, Z", "A 3/70, Z"], "shodný rank drží původní pořadí");
  assert.deepEqual(rankByHouseNumber([], "X 1"), []);
  const orig = [...list];
  rankByHouseNumber(list, "Nálepkova 70");
  assert.deepEqual(list, orig, "vstup se nemění");
});

test("RÚIAN suggestAddresses: URL a parametry, jen adresní místa s platným klíčem, řazení podle čísla, chyby", async () => {
  const { suggestAddresses } = await import("../src/ruian.js");
  const sug = (text, key, type = "AdresniMisto") => ({ text, magicKey: key, type });
  stubFetch(() => ({ suggestions: [sug("Nálepkova 70/71, Praha", "1_1"), sug("Nálepkova 69/70, Praha", "1_2"), sug("Nálepkova", "2_3", "Ulice"), sug("Nálepkova 5", "x1_4"), sug("Nálepkova 6", "1_x"), sug("Nálepkova 7", "1_9", "Ulice")] }));
  const r = await suggestAddresses("Nálepkova 70", 7);
  assert.deepEqual(r, [{ nazev: "Nálepkova 69/70, Praha", key: "1_2" }, { nazev: "Nálepkova 70/71, Praha", key: "1_1" }]);
  assert.equal(calls[0].url, `${SOE}/suggest?text=N%C3%A1lepkova+70&f=json&maxSuggestions=7`);
  assert.equal(calls[0].init.headers["User-Agent"], UA);
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  await suggestAddresses("Brno");
  assert.equal(new URL(calls[1].url).searchParams.get("maxSuggestions"), "10", "výchozí limit");
  stubFetch(() => ({}));
  assert.deepEqual(await suggestAddresses("x"), []);
  stubFetch(() => new Response("x", { status: 500 }));
  await assert.rejects(suggestAddresses("x"), /HTTP 500/);
});

test("RÚIAN resolveSuggestion: souřadnice (y = šířka, x = délka), kód, popisky, záložní text, neplatný klíč bez dotazu", async () => {
  const { resolveSuggestion } = await import("../src/ruian.js");
  const seen = [];
  const f = (reply) => async (u, o) => (seen.push([u, o]), reply);
  assert.equal(await resolveSuggestion("2_5", "x", () => assert.fail("nemá se volat")), null);
  assert.equal(await resolveSuggestion("1_", "x", () => assert.fail("nemá se volat")), null);
  assert.equal(await resolveSuggestion("1_5x", "x", () => assert.fail("nemá se volat")), null);
  assert.equal(await resolveSuggestion("x1_5", "x", () => assert.fail("nemá se volat")), null);
  const cand = { candidates: [{ address: "Bellušova 1867/50, Stodůlky, 15500 Praha 5", location: { x: 14.33, y: 50.05 } }] };
  const r = await resolveSuggestion("1_21761507", "Bellušova 50", f(cand));
  assert.deepEqual(r, { nazev: "Bellušova 1867/50, Stodůlky, 15500 Praha 5", label: "Bellušova 50, Praha 5", plna: "Bellušova 1867/50, Stodůlky, 15500 Praha 5", lat: 50.05, lon: 14.33, kod: 21761507 });
  assert.equal(seen[0][0], `${SOE}/findAddressCandidates?magicKey=1_21761507&SingleLine=Bellu%C5%A1ova+50&f=json&outSR=4326&maxLocations=1`);
  assert.equal(seen[0][1].timeoutMs, 6000);
  const fb = await resolveSuggestion("1_7", "K Vodojemu 5, Obec", f({ candidates: [{ location: { x: 1, y: 2 } }] }));
  assert.deepEqual([fb.nazev, fb.plna, fb.label], ["K Vodojemu 5, Obec", "K Vodojemu 5, Obec", "K Vodojemu 5, Obec"]);
  assert.equal(await resolveSuggestion("1_7", "x", f({ candidates: [] })), null);
  assert.equal(await resolveSuggestion("1_7", "x", f({})), null);
  await resolveSuggestion("1_7", undefined, f({ candidates: [] }));
  assert.equal(new URL(seen.at(-1)[0]).searchParams.get("SingleLine"), "");
  await assert.rejects(resolveSuggestion("1_7", "x", async () => { throw new Error("HTTP 504"); }), /HTTP 504/);
});

test("RÚIAN fullAddressNear: kandidát do 30 m od uložené polohy, ostatní se přeskočí, jen první dva návrhy", async () => {
  const { fullAddressNear } = await import("../src/ruian.js");
  const lat = 50.05;
  const lon = 14.4;
  const mLat = 1 / 111320;
  const mLon = 1 / (111320 * Math.cos((lat * Math.PI) / 180));
  const sug = (n, type = "AdresniMisto", key = `1_${n}`) => ({ text: `Návrh ${n}`, magicKey: key, type });
  const seen = [];
  const mk = (suggestions, cands = {}) => async (u, o) => {
    seen.push([u, o]);
    if (u.includes("/suggest?")) return { suggestions };
    return cands[new URL(u).searchParams.get("magicKey")] ?? { candidates: [] };
  };
  const at = (dN, dE, address) => ({ candidates: [{ address, location: { y: lat + dN * mLat, x: lon + dE * mLon } }] });
  const one = (c) => fullAddressNear("Dykova 10, Praha", lat, lon, mk([sug(1)], { "1_1": c }));
  assert.equal(await one(at(29, 0, "Sever")), "Sever");
  assert.equal(await one(at(0, -29, "Západ")), "Západ", "29 m – délkový stupeň se zkracuje kosinem šířky");
  assert.equal(await one(at(31, 0, "x")), null);
  assert.equal(await one(at(0, 31, "x")), null);
  assert.equal(await one(at(-31, 0, "x")), null);
  assert.equal(await one(at(21, 21, "Šikmo")), "Šikmo", "šikmo 29,7 m");
  assert.equal(await one(at(22, 22, "x")), null, "šikmo 31,1 m");
  assert.equal(await one({ candidates: [{ location: { y: lat, x: lon } }] }), "Návrh 1", "bez adresy se vrátí text návrhu");
  // dotazy
  assert.equal(seen[0][0], `${SOE}/suggest?text=Dykova+10+Praha&f=json&maxSuggestions=5`);
  assert.equal(seen[0][1].timeoutMs, 6000);
  assert.equal(seen[1][0], `${SOE}/findAddressCandidates?magicKey=1_1&SingleLine=N%C3%A1vrh+1&f=json&outSR=4326&maxLocations=1`);
  // jen „, Praha“ na konci se nahrazuje; text null
  const textOf = async (n) => (seen.length = 0, await fullAddressNear(n, lat, lon, mk([])), new URL(seen[0][0]).searchParams.get("text"));
  assert.equal(await textOf("Praha, Dykova 10"), "Praha, Dykova 10");
  assert.equal(await textOf("Dykova 10,Praha"), "Dykova 10 Praha", "i bez mezery za čárkou");
  assert.equal(await textOf("Dykova 10, Praha"), "Dykova 10 Praha");
  assert.equal(await textOf(null), "");
  // jen první dva platné návrhy; neplatné typy a klíče se vynechají; kandidát bez výsledku přeskočí na další
  seen.length = 0;
  const r = await fullAddressNear("X", lat, lon, mk([sug(1, "Ulice"), sug(2, "AdresniMisto", "2_2"), sug(3), sug(4), sug(5), sug(6)], { "1_3": { candidates: [] }, "1_4": at(0, 0, "Čtvrtá"), "1_5": at(0, 0, "Pátá") }));
  assert.equal(r, "Čtvrtá");
  assert.deepEqual(seen.slice(1).map(([u]) => new URL(u).searchParams.get("magicKey")), ["1_3", "1_4"]);
  seen.length = 0;
  assert.equal(await fullAddressNear("X", lat, lon, mk([sug(3), sug(4), sug(5)], { "1_5": at(0, 0, "Třetí – nesmí") })), null);
  assert.equal(seen.length, 3, "suggest + 2 kandidáti");
  assert.equal(await fullAddressNear("X", lat, lon, async () => ({})), null);
  await assert.rejects(fullAddressNear("X", lat, lon, async () => { throw new Error("HTTP 500"); }), /HTTP 500/);
});

test("RÚIAN ruianNearest: URL (obálka ±80 m), nejbližší bod do 80 m, přeskočení neúplných záznamů, chyba služby", async () => {
  const { ruianNearest } = await import("../src/ruian.js");
  const lat = 49.8888;
  const lon = 18.4093;
  const mLat = 1 / 111320;
  const mLon = 1 / (111320 * Math.cos((lat * Math.PI) / 180));
  const feat = (adresa, dN, dE, kod) => ({ attributes: { adresa, ...(kod === undefined ? {} : { kod }) }, geometry: { x: lon + dE * mLon, y: lat + dN * mLat } });
  const seen = [];
  const run = (features) => ruianNearest(lat, lon, async (u, o) => (seen.push([u, o]), { features }));
  const r = await run([feat("Daleko 1, Obec", 60, 0, 1), feat("Blízko 2, 12345 Obec", 10, 10, 22), feat("Střed 3, Obec", 40, 0, 3)]);
  assert.deepEqual([r.nazev, r.plna, r.label, r.kod, r.dist], ["Blízko 2, 12345 Obec", "Blízko 2, 12345 Obec", "Blízko 2, Obec", 22, 14]);
  assert.ok(Math.abs(r.lat - (lat + 10 * mLat)) < 1e-9 && Math.abs(r.lon - (lon + 10 * mLon)) < 1e-9);
  const [u, o] = seen[0];
  assert.equal(o.timeoutMs, 6000);
  assert.ok(u.startsWith(`${ADR}?`));
  const q = new URL(u).searchParams;
  assert.deepEqual([q.get("geometryType"), q.get("inSR"), q.get("outSR"), q.get("where"), q.get("outFields"), q.get("f")], ["esriGeometryEnvelope", "4326", "4326", "platido IS NULL", "kod,adresa", "json"]);
  const env = q.get("geometry").split(",").map(Number);
  assert.deepEqual(env.map((x, i) => Math.round((x - [lon, lat, lon, lat][i]) * 1e5)), [-112, -72, 112, 72], "lon−, lat−, lon+, lat+");
  // hranice 80 m
  assert.equal(await run([feat("Hranice", 79, 0, 1)]).then((x) => x.dist), 79);
  assert.equal(await run([feat("Za hranicí", 81, 0, 1)]), null);
  assert.equal(await run([feat("Za hranicí", 0, 81, 1)]), null);
  assert.equal(await run([feat("Za hranicí", 0, -79, 1)]).then((x) => x.dist), 79);
  // první nejbližší i při opačném pořadí; neúplné záznamy se přeskočí; kod chybí = null
  assert.equal((await run([feat("B", 30, 0, 2), feat("A", 20, 0, 1)])).nazev, "A");
  assert.equal((await run([feat("A", 20, 0, 1), feat("B", 30, 0, 2)])).nazev, "A");
  assert.equal((await run([feat("První", 20, 0, 1), feat("Druhý stejně", -20, 0, 2)])).nazev, "První", "při shodě zůstane první");
  assert.equal((await run([{ attributes: { adresa: "" }, geometry: { x: lon, y: lat } }, { attributes: { adresa: "Bez bodu" } }, { attributes: {}, geometry: { x: lon, y: lat } }, { geometry: { x: lon, y: lat } }, feat("OK", 70, 0)])).nazev, "OK");
  assert.equal((await run([feat("Bez kódu", 5, 0)])).kod, null);
  assert.equal((await run([feat("Nulový kód", 5, 0, 0)])).kod, null);
  assert.equal(await run([]), null);
  for (const bad of [{ error: { code: 500 } }, {}, null, { features: "x" }]) await assert.rejects(ruianNearest(lat, lon, async () => bad), /RÚIAN: adresní místa bez seznamu/);
  await assert.rejects(ruianNearest(lat, lon, async () => { throw new Error("HTTP 504"); }), /HTTP 504/);
});

test("RÚIAN addressAt a findAddress: výchozí RÚIAN dotaz, chyba = null, volný text -> první návrh -> souřadnice", async () => {
  const { addressAt, findAddress } = await import("../src/ruian.js");
  assert.equal(await addressAt(50, 14, { ruian: async () => undefined }), null);
  assert.equal(await addressAt(50, 14, { ruian: async () => null }), null);
  assert.deepEqual(await addressAt(50, 14, { ruian: async (la, lo) => ({ la, lo }) }), { la: 50, lo: 14 });
  // výchozí `ruian` = ruianNearest přes fetch
  stubFetch(() => ({ features: [{ attributes: { adresa: "Masarykova 12, 60200 Brno", kod: 7 }, geometry: { x: 16.6, y: 49.2 } }] }));
  assert.equal((await addressAt(49.2, 16.6)).kod, 7);
  assert.ok(calls[0].url.startsWith(ADR));
  stubFetch(() => new Response("x", { status: 500 }));
  assert.equal(await addressAt(49.2, 16.6), null);
  // findAddress
  stubFetch((u) => (u.includes("/suggest?")
    ? { suggestions: [{ text: "Masarykova 12/3, Brno", magicKey: "1_77", type: "AdresniMisto" }, { text: "Masarykova 12, Brno", magicKey: "1_78", type: "AdresniMisto" }] }
    : { candidates: [{ address: "Masarykova 12, 60200 Brno", location: { x: 16.6, y: 49.2 } }] }));
  calls.length = 0;
  const r = await findAddress("Masarykova 12 Brno");
  assert.equal(new URL(calls[0].url).searchParams.get("maxSuggestions"), "3");
  assert.equal(new URL(calls[0].url).searchParams.get("text"), "Masarykova 12 Brno");
  assert.equal(new URL(calls[1].url).searchParams.get("magicKey"), "1_78", "první po řazení: „12“ bez č. o. před „12/3“");
  assert.deepEqual([r.lat, r.lon, r.kod, r.label], [49.2, 16.6, 78, "Masarykova 12, Brno"]);
  assert.equal(new URL(calls[1].url).searchParams.get("SingleLine"), "Masarykova 12, Brno");
  stubFetch(() => ({ suggestions: [] }));
  assert.equal(await findAddress("nic"), null);
});

// hodnoty zeměpisné šířky/délky, které při lat = lon = 0 dávají přesně N metrů (N / 111320 stupně, bez chyby zaokrouhlení)
const EXACT = { 18: 0.00016169601149838305, 24: 0.00021559468199784405, 80: 0.0007186489399928135 };

test("RÚIAN hranice vzdálenosti: přesně 80 m od bodu ještě platí (ruianNearest), přesně 30 m už ne (fullAddressNear); shoda = první", async () => {
  const { ruianNearest, fullAddressNear } = await import("../src/ruian.js");
  assert.equal(EXACT[80] * 111320, 80);
  assert.equal(Math.hypot(EXACT[18] * 111320, EXACT[24] * 111320), 30);
  const feat = (adresa, y, x = 0) => ({ attributes: { adresa, kod: 1 }, geometry: { x, y } });
  assert.equal((await ruianNearest(0, 0, async () => ({ features: [feat("Přesně 80 m", EXACT[80])] }))).dist, 80);
  const tie = await ruianNearest(0, 0, async () => ({ features: [feat("První", EXACT[18]), feat("Druhý", EXACT[18])] }));
  assert.equal(tie.nazev, "První");
  const cand = (y, x) => async (u) => (u.includes("/suggest?") ? { suggestions: [{ text: "N", magicKey: "1_1", type: "AdresniMisto" }] } : { candidates: [{ address: "Plná", location: { y, x } }] });
  assert.equal(await fullAddressNear("N", 0, 0, cand(EXACT[18], EXACT[24])), null, "přesně 30 m už je mimo");
  assert.equal(await fullAddressNear("N", 0, 0, cand(EXACT[18], EXACT[18])), "Plná", "25,5 m");
});

test("ČHMÚ parseCap: skutečný zápis parametru (odřádkování, odsazení, bez mezery za středníkem) a oblast s odsazením", async () => {
  const { parseCap } = await import("../src/chmu-alerts.js");
  const xml = (value) => `<alert><info><language>cs</language><event>Silný vítr</event><onset>2026-12-11T06:00:00+01:00</onset><expires>2026-12-11T14:00:00+01:00</expires>
    <parameter>
      <valueName>awareness_level</valueName>
      <value>${value}</value>
    </parameter>
    <area><areaDesc>Plzeňský kraj</areaDesc></area></info></alert>`;
  assert.equal(parseCap(xml("2; orange; Moderate"), CNOW)[0].level, "oranzova");
  assert.equal(parseCap(xml("3;red;Severe"), CNOW)[0].level, "cervena");
  assert.equal(parseCap(xml("2;   yellow; Moderate"), CNOW)[0].level, "zluta");
  assert.deepEqual(parseCap(xml("1; green; Minor"), CNOW), []);
  assert.deepEqual(parseCap(xml("jen text yellow"), CNOW), [], "bez středníku před stupněm to není stupeň");
});

test("ČHMÚ: výpis bez mezery před datem není řádek souboru; kraj bez mezery před závorkou; stupeň bez ohledu na velikost písmen ve sloučení; shodný konec se nemění", async () => {
  const { latestCapFile, parseCap, alertsForKraj } = await import("../src/chmu-alerts.js");
  assert.equal(latestCapFile('<a href="alert_cap_50_1.xml">alert_cap_50_1.xml</a>10-Dec-2026 10:05'), null);
  assert.equal(latestCapFile('<a href="alert_cap_50_1.xml">alert_cap_50_1.xml</a> 10-Dec-202610:05'), null);
  assert.deepEqual(latestCapFile('<a href="alert_cap_50_1.xml">alert_cap_50_1.xml</a>\t\n 10-Dec-2026 10:05'), { file: "alert_cap_50_1.xml", at: "2026-12-10T10:05" });
  assert.deepEqual(parseCap(cap(capInfo({ areas: ["Jihočeský kraj(Dačice, Brno)"] })), CNOW)[0].areas, [{ kraj: "Jihočeský kraj", orp: ["Dačice", "Brno"] }]);
  assert.deepEqual(parseCap(cap(capInfo({ areas: ["Jihočeský kraj (Dačice)  "] })), CNOW)[0].areas, [{ kraj: "Jihočeský kraj", orp: ["Dačice"] }]);
  const merged = parseCap(cap(capInfo({ level: "yellow", areas: ["Plzeňský kraj"] }), capInfo({ level: "Yellow", areas: ["Zlínský kraj"] })), CNOW);
  assert.equal(merged.length, 1, "žlutá psaná různě je tentýž stupeň");
  assert.equal(merged[0].areas.length, 2);
  const A = (o) => ({ event: "Vítr", level: "zluta", desc: "", instruction: "", areas: [{ kraj: "K", orp: null }], ...o });
  const r = alertsForKraj([A({ onset: "2026-12-11T06:00:00+01:00", expires: "2026-12-11T07:00:00+01:00" }), A({ onset: "2026-12-11T06:30:00+01:00", expires: "2026-12-11T06:00:00Z" })], "K", CNOW);
  assert.equal(r.length, 1);
  assert.equal(r[0].expires, "2026-12-11T07:00:00+01:00", "stejný okamžik – ponechá se původní zápis");
});

test("ENTSO-E: neplatné období bez rozlišení se přeskočí; toky jen v nulté čtvrthodině; chyba sondy, která není Error", async () => {
  const { parseEntsoe, latest, NEIGHBOURS, refreshEntsoe } = await import("../src/entsoe.js");
  const one = (start, end) => parseEntsoe(ts(`<curveType>A01</curveType>${per(start, end, "", [[1, 5]])}`))[0].values;
  assert.equal(one("špatně", "2026-12-31T23:00Z").size, 0);
  assert.equal(one("2025-12-31T23:00Z", "špatně").size, 0);
  assert.equal(one("2025-12-31T23:00Z", "2026-12-31T23:00Z").size, 1);
  // všechny hranice mají úplná data jen ve čtvrthodině 0, DE50 i později: saldo a čas z čtvrthodiny 0, hranice z téže čtvrthodiny
  const flows = Object.fromEntries(NEIGHBOURS.map((n) => [n.key, { exp: [10, null, null, null], imp: [2, null, null, null] }]));
  flows.DE50 = { exp: [10, null, 99, null], imp: [2, null, 1, null] };
  const c = latest(mix({ flows }));
  assert.equal(c.netFlowsAt, Date.parse("2026-12-11T08:00:00Z"));
  assert.equal(c.netFlows, 5 * 8);
  assert.deepEqual(c.borders.map((b) => b.at), Array(5).fill(Date.parse("2026-12-11T08:00:00Z")));
  assert.equal(c.borders[0].exp, 10);
  // chyba sondy bez `message` (odmítnutí řetězcem) se vrátí jako text
  const db = fakeDb();
  const real = db.prepare;
  db.prepare = (sql) => {
    const st = real(sql);
    if (!/entsoeA73probe/.test(sql) || !/INSERT/.test(sql)) return st;
    return { bind: () => ({ run: async () => { throw "disk plný"; } }) };
  };
  const r = await refreshEntsoe({ DB: db, ...ENV }, NOW, fullFetcher({ A73: () => ACK }));
  assert.deepEqual(r.a73probe, { error: "disk plný", found: undefined });
  assert.deepEqual(db.writes, ["entsoe"], "hlavní data se přesto uloží");
});
