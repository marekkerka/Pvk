import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCez, cezTownsDue, loadCezTowns, inCezWindow } from "../src/cez.js";
import { hitsOutage } from "../src/notify.js";
import { CEZ_TOWNS } from "../src/cez-towns.js";

const SAMPLE = {
  outages: null,
  outages_in_town: [
    {
      id: "110061129950",
      announcement_key: "pdf/x.pdf",
      opened_at: "2026-12-09T06:30:00Z",
      fix_expected_at: "2026-12-09T14:00:00Z",
      addresses: {
        towns: [
          {
            name: "Kladno",
            code: 532053,
            town_districts: [{ name: "", code: 0, town_parts: [{ name: "Kročehlavy", streets: [{ name: "Wolkerova", house_nums: "2771", ev_nums: "", street_nums: "" }] }] }],
          },
        ],
      },
    },
    {
      id: "2",
      opened_at: "2026-12-01T07:00:00Z",
      fix_expected_at: "2026-12-01T13:00:00Z",
      addresses: {
        towns: [
          {
            name: "Ostrava",
            code: 554821,
            town_districts: [{ name: "Slezská Ostrava", town_parts: [{ name: "Kunčice", streets: [{ name: "Frýdecká", house_nums: "", ev_nums: "", street_nums: "267b, 269, 271" }] }] }],
          },
          {
            name: "Vratimov",
            code: 598291,
            town_districts: [{ name: "", town_parts: [{ name: "Horní Datyně", streets: [{ name: "", house_nums: "12, 14", ev_nums: "", street_nums: "" }] }] }],
          },
        ],
      },
    },
    { id: "3", cancelled_at: "2026-11-29T10:00:00Z", opened_at: "2026-12-02T07:00:00Z", fix_expected_at: "2026-12-02T13:00:00Z", addresses: { towns: [] } },
  ],
};

test("ČEZ: plánovaná vypnutí -> výpadky po obcích, č. p. / č. o., zrušené vynechá", () => {
  const list = parseCez(SAMPLE, 554821, "2026-11-30T12:00");
  assert.equal(list.length, 3);
  const kl = list.find((o) => o.obec === "Kladno");
  assert.equal(kl.start, "2026-12-09T07:30"); // UTC -> Praha
  assert.equal(kl.endEst, "2026-12-09T15:00");
  assert.equal(kl.status, "planovana");
  assert.equal(kl.castObce, "Kročehlavy");
  assert.deepEqual(kl.addresses[0], { s: "Wolkerova", cp: "2771" });
  const os = list.find((o) => o.obec === "Ostrava");
  assert.deepEqual(os.addresses.map((a) => a.co), ["267b", "269", "271"]);
  assert.equal(os.uid, "cez:2:554821");
  const vr = list.find((o) => o.obec === "Vratimov");
  assert.equal(vr.addresses[0].s, null);
  assert.equal(vr.addresses[0].cp, "12");
  assert.equal(vr.qt, 554821);
});

test("ČEZ: obměna obcí pokryje všechny a okno 72 h", () => {
  const seen = new Set();
  for (let i = 0; i < Math.ceil(CEZ_TOWNS.length / 4); i++) for (const t of cezTownsDue(i * 120000)) seen.add(t[0]);
  assert.equal(seen.size, CEZ_TOWNS.length);
  const now = new Date("2026-11-30T11:00:00Z");
  assert.equal(inCezWindow({ status: "planovana", start: "2026-12-02T08:00" }, now), true);
  assert.equal(inCezWindow({ status: "planovana", start: "2026-12-09T08:00" }, now), false);
});

test("ČEZ: obnovená obec nahradí svoje výpadky, ostatní zůstanou", async () => {
  const prev = [
    { uid: "cez:old:554821", qt: 554821, status: "planovana", start: "2026-12-01T08:00" },
    { uid: "cez:keep:500496", qt: 500496, status: "planovana", start: "2026-12-01T08:00" },
  ];
  const now = Date.parse("2026-11-30T11:00:00Z");
  const list = await loadCezTowns({ prev, now, towns: [[554821]], fetcher: async () => SAMPLE });
  const uids = list.map((o) => o.uid).sort();
  assert.deepEqual(uids, ["cez:2:554821", "cez:2:598291", "cez:keep:500496"]); // Kladno 9. 12. je mimo okno
});

test("ČEZ: párování podle č. o., části obce a obce", () => {
  const [, os, vr] = parseCez(SAMPLE, 554821, "2026-11-30T12:00");
  const sub = (plna, lat = 49.8, lon = 18.3) => ({ nazev: plna, plna, lat, lon });
  assert.equal(hitsOutage(os, sub("Frýdecká 289/269, Kunčice, 71900 Ostrava")), true);
  assert.equal(hitsOutage(os, sub("Frýdecká 290/270, Kunčice, 71900 Ostrava")), false);
  assert.equal(hitsOutage(os, sub("Frýdecká 289/269, Kunčice, 73801 Frýdek-Místek")), false);
  assert.equal(hitsOutage(vr, sub("Horní Datyně 12, 73932 Vratimov")), true);
  assert.equal(hitsOutage(vr, sub("Datyňská 12, Vratimov, 73932 Vratimov")), false);
});

test("ČEZ: obce navíc podle hlídaných adres", async () => {
  const { refreshCezExtra, cezExtraDue } = await import("../src/cez.js");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const ins = (id, d) => db.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES (?, 't', 'push', 1, 'x', ?)").bind(id, JSON.stringify(d)).run();
  await ins("a", { nazev: "Horní Datyně 12, 73932 Vratimov", lat: 49.77, lon: 18.31 });
  await ins("b", { nazev: "Masarykova 1, Kladno", lat: 50.14, lon: 14.1 });
  const fetcher = async (url) => ({ features: [{ attributes: url.includes("18.31") ? { kod: 598291, nazev: "Vratimov", okres: 3806 } : { kod: 532053, nazev: "Kladno", okres: 3203 } }] });
  const list = await refreshCezExtra(db, { fetcher });
  // i Kladno ze základního seznamu: ten se obmění jen jednou za ~100 min, hlídaná obec častěji
  assert.deepEqual(list.map((t) => t[0]), [532053, 598291]);
  const due = [0, 1].flatMap((i) => cezExtraDue(list, i * 120000));
  assert.deepEqual(due.map((t) => t[0]), [532053, 598291], "obě obce jednou za 2 běhy (4 min)");
  // víc obcí: vystřídají se všechny, po dvou za běh
  const many = Array.from({ length: 30 }, (_, i) => [i + 1, `O${i}`, 50, 15]);
  const seen = new Set(Array.from({ length: 15 }, (_, i) => cezExtraDue(many, i * 120000)).flat().map((t) => t[0]));
  assert.equal(seen.size, 30);
  assert.ok(Array.from({ length: 15 }, (_, i) => cezExtraDue(many, i * 120000)).every((x) => x.length === 2));
});

test("starší odběr bez plné adresy: doplní se z RÚIAN podle polohy", async () => {
  const { refreshCezExtra } = await import("../src/cez.js");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  await db.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES ('p', 't', 'push', 1, 'x', ?)").bind(JSON.stringify({ nazev: "Dykova 10, Praha", lat: 50.0755, lon: 14.4489, obec: { kod: 554782, nazev: "Praha", cez: false } })).run();
  const fetcher = async (url) => {
    if (url.includes("/suggest")) return { suggestions: [{ type: "AdresniMisto", magicKey: "1_1", text: "Dykova 53/10, Vinohrady, 10100 Praha 10" }] };
    if (url.includes("findAddressCandidates")) return { candidates: [{ address: "Dykova 53/10, Vinohrady, 10100 Praha 10", location: { x: 14.44892, y: 50.07551 } }] };
    throw new Error("neočekávaný dotaz " + url);
  };
  await refreshCezExtra(db, { fetcher });
  const d = JSON.parse((await db.prepare("SELECT data FROM odbery WHERE id = 'p'").first()).data);
  assert.equal(d.plna, "Dykova 53/10, Vinohrady, 10100 Praha 10");
});

test("ČEZ: rozsahy čísel domů se rozvinou", async () => {
  const { nums } = await import("../src/cez.js");
  assert.deepEqual(nums("3, 5-9, 11a"), ["3", "5", "6", "7", "8", "9", "11a"]);
  assert.deepEqual(nums("23-40").length, 18);
  assert.deepEqual(nums("9-5, 1-500"), [], "obrácený nebo nesmyslně dlouhý rozsah ne");
});

test("ČEZ: výpadek hlavní části a jiné části obce – adresy hlavní části se párují (castObce jen u jedné části)", () => {
  const json = { outages_in_town: [{ id: "9", opened_at: "2026-12-01T07:00:00Z", fix_expected_at: "2026-12-01T13:00:00Z", addresses: { towns: [{ name: "Vratimov", code: 598291, town_districts: [{ town_parts: [
    { name: "Vratimov", streets: [{ name: "Pražská", house_nums: "5", ev_nums: "", street_nums: "" }] },
    { name: "Horní Datyně", streets: [{ name: "", house_nums: "12", ev_nums: "", street_nums: "" }] },
  ] }] }] } }] };
  const [o] = parseCez(json, 598291, "2026-11-30T12:00");
  assert.equal(o.castObce, null);
  const sub = (plna) => ({ nazev: plna, plna, lat: 49.77, lon: 18.31 });
  assert.equal(hitsOutage(o, sub("Pražská 5, Vratimov, 73932 Vratimov")), true);
  assert.equal(hitsOutage(o, sub("Horní Datyně 12, 73932 Vratimov")), true);
});

test("ČEZ: část obce se porovnává celá, ne jako podřetězec názvu obce", () => {
  const json = { outages_in_town: [{ id: "10", opened_at: "2026-12-01T07:00:00Z", fix_expected_at: "2026-12-01T13:00:00Z", addresses: { towns: [{ name: "Frýdlant nad Ostravicí", code: 598470, town_districts: [{ town_parts: [
    { name: "Frýdlant", streets: [{ name: "", house_nums: "12", ev_nums: "", street_nums: "" }] },
  ] }] }] } }] };
  const [o] = parseCez(json, 598470, "2026-11-30T12:00");
  const sub = (plna) => ({ nazev: plna, plna, lat: 49.59, lon: 18.36 });
  assert.equal(hitsOutage(o, sub("Lubno 12, 73911 Frýdlant nad Ostravicí")), false);
  assert.equal(hitsOutage(o, sub("Frýdlant 12, 73911 Frýdlant nad Ostravicí")), true);
});

test("ČEZ: sloučení zahodí výpadky obnovené obce i z jiného dotazu, neznámé obce a staré poruchy", async () => {
  const now = Date.parse("2026-11-30T11:00:00Z");
  const prev = [
    { uid: "cez:3:554821", qt: 598291, kind: "planovana", status: "planovana", start: "2026-12-01T08:00" }, // Ostrava přes dotaz na Vratimov
    { uid: "cez:4:999999", qt: 999999, kind: "planovana", status: "planovana", start: "2026-12-01T08:00" }, // obec už v žádném seznamu
    { uid: "cez:5:500496", qt: 500496, kind: "porucha", status: "probiha", start: "2026-11-29T08:00", endEst: "2026-11-29T12:00" }, // stará porucha
    { uid: "cez:6:500496", qt: 500496, kind: "planovana", status: "planovana", start: "2026-12-01T08:00" },
  ];
  const list = await loadCezTowns({ prev, now, towns: [[554821]], extra: [[598291, "Vratimov", 49.77, 18.31]], fetcher: async () => ({ outages: null, outages_in_town: [] }) });
  assert.deepEqual(list.map((o) => o.uid), ["cez:6:500496"]);
});

test("ČEZ: čísla evidenční (chaty) se párují jen s č. ev., ne s č. p.", () => {
  const s = structuredClone(SAMPLE);
  const st = s.data?.[0]?.addresses?.towns?.[0]?.town_districts?.[0]?.town_parts?.[0]?.streets?.[0] ?? findStreet(s);
  st.ev_nums = "211";
  const parsed = parseCez(s, 554821, "2026-11-30T12:00");
  assert.ok(parsed.some((o) => o.addresses.some((a) => a.ce === "211")), "č. ev. z ev_nums");
  const o = { obec: "Doksy", castObce: null, addresses: [{ s: null, c: "Staré Splavy", ce: "211" }, { s: null, c: "Staré Splavy", cp: "212" }] };
  const sub = (plna) => ({ nazev: plna, plna, lat: 50.56, lon: 14.68 });
  assert.equal(hitsOutage(o, sub("Staré Splavy č.ev. 211, 47163 Doksy")), true);
  assert.equal(hitsOutage(o, sub("Staré Splavy 211, 47163 Doksy")), false); // č. p. 211 je jiný dům
  assert.equal(hitsOutage(o, sub("Staré Splavy č.ev. 212, 47163 Doksy")), false); // č. ev. 212 ≠ č. p. 212
  assert.equal(hitsOutage(o, sub("Staré Splavy 212, 47163 Doksy")), true);
});

function findStreet(x) {
  if (x && typeof x === "object") {
    if (Array.isArray(x.streets) && x.streets.length) return x.streets[0];
    for (const v of Object.values(x)) {
      const r = findStreet(v);
      if (r) return r;
    }
  }
  return null;
}

test("ČEZ: všechny obce území (ADR 0024) se vystřídají, na běh 3 ORP + 8 dalších", async () => {
  const { CEZ_TOWNS_ALL } = await import("../src/cez-towns-all.js");
  const { CEZ_ALL_PER_RUN, CEZ_PER_RUN, cezHotDue } = await import("../src/cez.js");
  assert.ok(CEZ_TOWNS_ALL.length > 4000);
  const seen = new Set();
  const rounds = Math.ceil(CEZ_TOWNS_ALL.length / CEZ_ALL_PER_RUN);
  for (let i = 0; i < rounds; i++) for (const t of cezTownsDue(i * 120000, CEZ_ALL_PER_RUN, CEZ_TOWNS_ALL)) seen.add(t[0]);
  assert.equal(seen.size, CEZ_TOWNS_ALL.length);
  assert.ok((rounds * 2) / 60 < 18, "celé kolo do 18 h");
  const asked = [];
  await loadCezTowns({ now: 0, gapMs: 0, fetcher: async (u) => (asked.push(u), { outages: [], outages_in_town: [] }) });
  assert.equal(asked.length, CEZ_PER_RUN + CEZ_ALL_PER_RUN);
  // obce s poruchou („horké“) navíc, dokola po dvou
  const prev = [{ uid: "cez:1:111", qt: 111, kind: "porucha" }, { uid: "cez:2:222", qt: 222, kind: "porucha" }, { uid: "cez:3:333", qt: 333, kind: "porucha" }, { uid: "cez:4:444", qt: 444, kind: "planovana" }];
  assert.deepEqual(cezHotDue(prev, 0), [[111], [222]]);
  assert.deepEqual(cezHotDue(prev, 120000), [[333]]);
  assert.deepEqual(cezHotDue([], 0), []);
});

test("ČEZ: po druhém 429 v běhu zbytek obcí až příště (omezení rychlosti, kontrola 3. 12.)", async () => {
  const { loadCezTowns } = await import("../src/cez.js");
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    if (calls.length === 2 || calls.length === 3) throw new Error(`HTTP 429 pro ${url}`);
    return { outages: [], outages_in_town: [] };
  };
  const towns = [[1], [2], [3], [4], [5], [6]].map((t) => [t[0], `obec ${t[0]}`, 50, 15]);
  await loadCezTowns({ prev: [], towns, fetcher, gapMs: 0 });
  assert.equal(calls.length, 3, "po dvou 429 se dál nedotazuje");
});

test("ČEZ: ulice bez čísel (nebo s nečitelnými) zůstane v místě jako „některá místa“, nepáruje se jako celá ulice", () => {
  const json = { outages_in_town: [{ id: "11", opened_at: "2026-12-01T07:00:00Z", fix_expected_at: "2026-12-01T13:00:00Z", addresses: { towns: [{ name: "Pardubice", code: 555134, town_districts: [{ town_parts: [
    { name: "Pardubice", streets: [{ name: "Ke Zdymadlu", house_nums: "17, 46", ev_nums: "", street_nums: "" }, { name: "Labská", house_nums: "", ev_nums: "", street_nums: "" }, { name: "Pod Vinicí", house_nums: "u trafostanice", ev_nums: "", street_nums: "" }] },
  ] }] }] } }] };
  const [o] = parseCez(json, 555134, "2026-11-30T12:00");
  assert.deepEqual(o.streets, ["Ke Zdymadlu"]);
  assert.deepEqual(o.streetsPart, ["Labská", "Pod Vinicí"]);
  assert.equal(o.place, "Ke Zdymadlu, Labská, Pod Vinicí · Pardubice");
  const sub = (plna) => ({ nazev: plna, plna, lat: 50.03, lon: 15.78 });
  assert.equal(hitsOutage(o, sub("Labská 3, 53002 Pardubice")), false, "bez čísel domů žádné upozornění");
  assert.equal(hitsOutage(o, sub("Ke Zdymadlu 17, 53002 Pardubice")), true);
});

test("ČEZ: neznámý tvar odpovědi obec neobnoví – minulý výpadek zůstane (review 14. 12.)", async () => {
  assert.throws(() => parseCez({ error: "maintenance" }, 554821), /neznámý tvar/);
  assert.throws(() => parseCez({ outages: "x", outages_in_town: [] }, 554821), /neznámý tvar/);
  assert.deepEqual(parseCez({ outages: null, outages_in_town: [] }, 554821), []);
  const prev = [{ uid: "cez:1:554821", qt: 554821, kind: "planovana", status: "probiha", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", streets: [], addresses: [], lat: 50, lon: 15 }];
  const list = await loadCezTowns({ prev, now: Date.parse("2026-12-14T10:00:00Z"), towns: [[554821], [598291]], fetcher: async (url) => (url.endsWith("554821") ? { message: "Service Unavailable" } : { outages: null, outages_in_town: [] }), gapMs: 0 });
  assert.ok(list.some((o) => o.uid === "cez:1:554821"));
});

test("ČEZ: výpadek obce A (přinesený dotazem na B) zůstane, když dotaz na A selže a B je prázdná (review 14. 12.)", async () => {
  const A = 554821;
  const B = 598291;
  const prev = [{ uid: `cez:7:${A}`, qt: B, kind: "planovana", status: "probiha", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", streets: [], addresses: [], lat: 50, lon: 15 }];
  const now = Date.parse("2026-12-14T10:00:00Z");
  const fetcher = (failA) => async (url) => {
    if (url.endsWith(String(A)) && failA) throw new Error("The operation was aborted");
    return { outages: null, outages_in_town: [] };
  };
  const kept = await loadCezTowns({ prev, now, towns: [[A], [B]], fetcher: fetcher(true), gapMs: 0 });
  assert.ok(kept.some((o) => o.uid === `cez:7:${A}`));
  const gone = await loadCezTowns({ prev, now, towns: [[A], [B]], fetcher: fetcher(false), gapMs: 0 });
  assert.ok(!gone.some((o) => o.uid === `cez:7:${A}`), "po platné prázdné odpovědi za A zmizí");
});
