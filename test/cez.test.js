import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCez, cezTownsDue, loadCezTowns, inCezWindow, CEZ_API } from "../src/cez.js";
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

// ---- posílení (mutační kontrola): sloučení výpadků, omezení rychlosti, výběr obcí, hlídané adresy ----

const okEmpty = { outages: null, outages_in_town: [] };
const NOW_MS = Date.parse("2026-11-30T11:00:00Z");

test("ČEZ: sloučení – poruchy po odhadu konce víc než 6 h / bez konce starší 48 h zmizí, plánované a čerstvé zůstanou", async () => {
  // OSTRAVA (554821) i OLOMOUC (500496) jsou ve výchozím seznamu; dotazuje se jen na 554821
  const base = { qt: 500496, status: "probiha", streets: [], addresses: [], lat: 50, lon: 15 };
  const prev = [
    { ...base, uid: "cez:a:500496", kind: "porucha", start: "2026-11-30T08:00", endEst: "2026-11-30T05:00" }, // konec před 6 h (12:00 místně - 6 h = 06:00): 05:00 < 06:00 -> pryč
    { ...base, uid: "cez:b:500496", kind: "porucha", start: "2026-11-30T08:00", endEst: "2026-11-30T06:00" }, // přesně 6 h: zůstane
    { ...base, uid: "cez:c:500496", kind: "porucha", start: "2026-11-30T08:00", endEst: "2026-11-30T07:00" }, // zůstane
    { ...base, uid: "cez:d:500496", kind: "porucha", start: "2026-11-27T11:59" }, // bez konce, začátek před > 48 h: pryč
    { ...base, uid: "cez:e:500496", kind: "porucha", start: "2026-11-28T12:00" }, // přesně 48 h: zůstane
    { ...base, uid: "cez:f:500496", kind: "porucha" }, // bez konce i začátku: zůstane
    { ...base, uid: "cez:g:500496", kind: "planovana", start: "2026-10-01T08:00", endEst: "2026-10-01T09:00" }, // plán se starším datem tu nezahazuje
  ];
  const list = await loadCezTowns({ prev, now: NOW_MS, towns: [[554821]], fetcher: async () => okEmpty, gapMs: 0 });
  assert.deepEqual(list.map((o) => o.uid).sort(), ["cez:b:500496", "cez:c:500496", "cez:e:500496", "cez:f:500496", "cez:g:500496"]);
});

test("ČEZ: sloučení – výpadek bez polohy dostane geoNear z obce dotazu, s polohou nebo po neúspěšném geokódování ne; obec jen z hlídaných zůstane", async () => {
  const p = { qt: 500496, kind: "planovana", status: "planovana", start: "2026-12-01T08:00", streets: [], addresses: [] };
  const prev = [
    { ...p, uid: "cez:a:500496", lat: null, lon: null }, // geokódovat poblíž Olomouce (49.599, 17.281)
    { ...p, uid: "cez:b:500496", lat: null, lon: null, geoMiss: true }, // už se zkoušelo
    { ...p, uid: "cez:c:500496", lat: 49.6, lon: 17.3 }, // poloha známa
    { ...p, uid: "cez:d:777777", qt: 777777, lat: null, lon: null }, // jen z hlídaných adres, není v žádném seznamu
  ];
  const list = await loadCezTowns({ prev, now: NOW_MS, towns: [[554821]], extra: [[777777, "Hlídaná", 50.5, 15.5]], fetcher: async () => okEmpty, gapMs: 0 });
  const by = Object.fromEntries(list.map((o) => [o.uid, o]));
  assert.deepEqual(by["cez:a:500496"].geoNear, [49.599, 17.281]);
  assert.equal(by["cez:b:500496"].geoNear, undefined);
  assert.equal(by["cez:c:500496"].geoNear, undefined);
  assert.ok(by["cez:d:777777"], "obec z hlídaných adres je známá");
  assert.equal(by["cez:d:777777"].geoNear, undefined, "obec mimo seznam měst nemá souřadnice k doplnění");
});

test("ČEZ: čerstvé výpadky – jen v okně 72 h, hlídaná obec doplní geoNear, všechny dotazy selhaly = chyba, část selhala = ne", async () => {
  const mk = (id, start, end) => ({ id, opened_at: start, fix_expected_at: end, addresses: { towns: [{ name: "Ostrava", code: 554821, town_districts: [{ town_parts: [{ name: "Ostrava", streets: [{ name: "Hlavní", house_nums: "1", ev_nums: "", street_nums: "" }] }] }] }] } });
  const json = { outages: null, outages_in_town: [mk("1", "2026-12-03T10:59:00Z", "2026-12-03T12:00:00Z"), mk("2", "2026-12-03T11:01:00Z", "2026-12-03T12:00:00Z"), mk("3", "2026-11-30T09:00:00Z", "2026-11-30T14:00:00Z")] };
  // now = 30. 11. 12:00 místně, okno do 3. 12. 12:00 místně (11:00 UTC): start 11:59 místně ještě ano, 12:01 už ne
  const list = await loadCezTowns({ now: NOW_MS, towns: [[554821]], extra: [[554821, "Ostrava", 11.1, 22.2]], fetcher: async () => json, gapMs: 0 });
  assert.deepEqual(list.map((o) => o.uid).sort(), ["cez:1:554821", "cez:3:554821"]);
  const by = Object.fromEntries(list.map((o) => [o.uid, o]));
  assert.equal(by["cez:3:554821"].status, "probiha");
  // geoNear z parseCez (poloha obce) zůstane; doplní se jen tam, kde chybí
  assert.deepEqual(by["cez:1:554821"].geoNear, [49.816, 18.237]);
  const json2 = { outages: null, outages_in_town: [{ ...mk("9", "2026-12-01T10:00:00Z", "2026-12-01T12:00:00Z"), addresses: { towns: [{ name: "Neznámá", code: 1, town_districts: [{ town_parts: [{ name: "Neznámá", streets: [{ name: "X", house_nums: "1", ev_nums: "", street_nums: "" }] }] }] }] } }] };
  const l2 = await loadCezTowns({ now: NOW_MS, towns: [[555555]], extra: [[555555, "Hlídaná", 11.1, 22.2]], fetcher: async () => json2, gapMs: 0 });
  assert.deepEqual(l2.map((o) => o.geoNear), [[11.1, 22.2]], "obec mimo seznam měst: poloha hlídané obce");
  const l3 = await loadCezTowns({ now: NOW_MS, towns: [[555555]], fetcher: async () => json2, gapMs: 0 });
  assert.deepEqual(l3.map((o) => o.geoNear), [null]);
  // všechny dotazy selhaly -> chyba s počtem; aspoň jeden uspěl -> bez chyby
  await assert.rejects(loadCezTowns({ now: NOW_MS, towns: [[1], [2]], fetcher: async () => { throw new Error("x"); }, gapMs: 0 }), /ČEZ: nepodařilo se načíst 2 obce/);
  const part = await loadCezTowns({ now: NOW_MS, towns: [[1], [2]], fetcher: async (u) => { if (u.endsWith("/1")) throw new Error("x"); return okEmpty; }, gapMs: 0 });
  assert.deepEqual(part, []);
  // jedna obec dvakrát v seznamu = jeden dotaz
  const urls = [];
  await loadCezTowns({ now: NOW_MS, towns: [[554821], [500496], [554821]], fetcher: async (u) => (urls.push(u), okEmpty), gapMs: 0 });
  assert.deepEqual(urls, [CEZ_API + "554821", CEZ_API + "500496"]);
});

test("ČEZ: omezení rychlosti – jedno 429 nezastaví nic, jiné chyby se nepočítají, druhé 429 zastaví zbytek", async () => {
  const towns = [1, 2, 3, 4, 5, 6].map((c) => [c, `o${c}`, 50, 15]);
  const run = async (failAt, msg) => {
    const calls = [];
    await loadCezTowns({ prev: [], towns, gapMs: 0, fetcher: async (u) => { calls.push(u); if (failAt.includes(calls.length)) throw new Error(msg(u)); return okEmpty; } });
    return calls.map((u) => u.slice(CEZ_API.length));
  };
  assert.deepEqual(await run([2], (u) => `HTTP 429 pro ${u}`), ["1", "2", "3", "4", "5", "6"], "jedno 429 – všechny obce se zkusí");
  assert.deepEqual(await run([2, 3, 4], (u) => `HTTP 404 pro ${u}`), ["1", "2", "3", "4", "5", "6"], "jiné chyby (i HTTP 4xx) limit nespouštějí");
  assert.deepEqual(await run([1, 4], (u) => `HTTP 429 pro ${u}`), ["1", "2", "3", "4"], "dvě 429 s odstupem – zbytek až příště");
  // obec přeskočená kvůli limitu nezahodí svůj minulý výpadek
  const prev = [{ uid: "cez:1:6", qt: 6, kind: "planovana", status: "planovana", start: "2026-12-01T08:00", streets: [], addresses: [], lat: 50, lon: 15 }];
  const t6 = [[9], [1], [2], [6]].map((t) => [t[0], "x", 50, 15]);
  const l = await loadCezTowns({ prev, now: NOW_MS, towns: t6, gapMs: 0, extra: [[6, "x", 50, 15]], fetcher: async (u) => { if (u.endsWith("/1") || u.endsWith("/2")) throw new Error("HTTP 429"); return okEmpty; } });
  assert.deepEqual(l.map((o) => o.uid), ["cez:1:6"]);
});

test("ČEZ: po 429 se čeká (1,5 s, pak zdvojený rozestup), po druhém už ne; první obec bez čekání", async () => {
  const t0 = Date.now();
  await loadCezTowns({ now: NOW_MS, towns: [[554821]], gapMs: 300, fetcher: async () => okEmpty });
  assert.ok(Date.now() - t0 < 200, "před první obcí se nečeká");
  const t1 = Date.now();
  let n = 0;
  await loadCezTowns({ now: NOW_MS, towns: [[1], [2], [3], [554821]].map((t) => [t[0], "x", 50, 15]), gapMs: 1, fetcher: async () => { n++; if (n <= 2) throw new Error("HTTP 429"); return okEmpty; } }).catch(() => {});
  const took = Date.now() - t1;
  assert.equal(n, 2, "po druhém 429 se přestane");
  assert.ok(took >= 2000 && took < 3000, `1,5 s po prvním 429 + rozestup 600 ms, po druhém bez čekání (${took} ms)`);
});

test("ČEZ: výpadek přinesený dotazem na obec, která je teď obnovená, ale už ho nehlásí, zmizí (i když patří jiné obci)", async () => {
  const prev = [{ uid: "cez:7:598291", qt: 554821, kind: "planovana", status: "planovana", start: "2026-12-01T08:00", streets: [], addresses: [], lat: 50, lon: 15 }];
  const list = await loadCezTowns({ prev, now: NOW_MS, towns: [[554821]], fetcher: async () => okEmpty, gapMs: 0 });
  assert.deepEqual(list, []);
});

test("ČEZ: výchozí výběr obcí v běhu – hlídané, horké, ORP a ostatní bez opakování, v tomto pořadí", async () => {
  const { cezExtraDue, cezHotDue, CEZ_PER_RUN, CEZ_ALL_PER_RUN } = await import("../src/cez.js");
  const { CEZ_TOWNS_ALL } = await import("../src/cez-towns-all.js");
  const now = 5 * 120000;
  const extra = [[CEZ_TOWNS[0][0], "x", 1, 2], [777001, "y", 3, 4], [777002, "z", 5, 6]];
  const prev = [{ uid: "cez:1:777003", qt: 777003, kind: "porucha" }, { uid: "cez:2:777004", qt: 777004, kind: "planovana" }];
  const asked = [];
  await loadCezTowns({ now, extra, prev, gapMs: 0, fetcher: async (u) => (asked.push(Number(u.slice(CEZ_API.length))), okEmpty) });
  const expected = [...cezExtraDue(extra, now), ...cezHotDue(prev, now), ...cezTownsDue(now), ...cezTownsDue(now, CEZ_ALL_PER_RUN, CEZ_TOWNS_ALL)].map((t) => t[0]);
  assert.deepEqual(asked, [...new Set(expected)]);
  assert.equal(new Set(asked).size, asked.length);
  assert.ok(asked.includes(777003), "obec s poruchou se dotazuje opakovaně");
  assert.ok(!asked.includes(777004), "obec jen s plánem ne");
  assert.equal(asked.length, new Set(expected).size);
});

test("ČEZ: výběr obcí – přesné řezy (extra po dvou, horké po dvou bez duplicit, ORP po 4)", async () => {
  const { cezExtraDue, cezHotDue, CEZ_EXTRA_MAX } = await import("../src/cez.js");
  const ex = [[1], [2], [3], [4], [5]];
  assert.deepEqual([0, 1, 2, 3].map((i) => cezExtraDue(ex, i * 120000).map((t) => t[0])), [[1, 2], [3, 4], [5], [1, 2]]);
  assert.deepEqual(cezExtraDue([[1]], 0), [[1]]);
  assert.deepEqual(cezExtraDue([[1]], 120000), [], "jediná hlídaná obec: nejvýš jednou za 2 běhy (4 minuty)");
  assert.deepEqual(cezExtraDue([[1]], 240000), [[1]]);
  assert.deepEqual(cezExtraDue([], 0), []);
  assert.deepEqual(cezExtraDue(undefined, 0), []);
  assert.equal(CEZ_EXTRA_MAX, 40);
  const C = await import("../src/cez.js");
  assert.deepEqual([C.CEZ_PER_RUN, C.CEZ_ALL_PER_RUN, C.CEZ_HOT_PER_RUN, C.CEZ_AHEAD_H], [4, 8, 2, 72], "limity dotazů na běh a okno dopředu");
  const hot = [{ qt: 30, kind: "porucha" }, { qt: 10, kind: "porucha" }, { qt: 10, kind: "porucha" }, { qt: 20, kind: "porucha" }, { qt: 40, kind: "planovana" }, { kind: "porucha" }];
  assert.deepEqual(cezHotDue(hot, 0), [[10], [20]], "seřazené, bez duplicit, bez plánů a bez kódu");
  assert.deepEqual(cezHotDue(hot, 120000), [[30]]);
  assert.deepEqual(cezHotDue(hot, 240000), [[10], [20]]);
  assert.deepEqual(cezHotDue(undefined, 0), []);
  assert.deepEqual(cezTownsDue(0).map((t) => t[0]), CEZ_TOWNS.slice(0, 4).map((t) => t[0]));
  assert.deepEqual(cezTownsDue(120000).map((t) => t[0]), CEZ_TOWNS.slice(4, 8).map((t) => t[0]));
  assert.deepEqual(cezTownsDue(0, 3, [[1], [2], [3], [4], [5]]), [[1], [2], [3]]);
  assert.deepEqual(cezTownsDue(120000, 3, [[1], [2], [3], [4], [5]]), [[4], [5]]);
  assert.deepEqual(cezTownsDue(240000, 3, [[1], [2], [3], [4], [5]]), [[1], [2], [3]], "po posledním kole zase od začátku");
  assert.deepEqual(cezTownsDue(119999, 3, [[1], [2], [3], [4], [5]]), [[1], [2], [3]], "kolo se mění po 2 minutách");
});

test("ČEZ: okno plánovaných vypnutí – přesně 72 h dopředu, probíhající a bez začátku vždy", () => {
  const now = new Date("2026-11-30T11:00:00Z"); // 12:00 místně
  assert.equal(inCezWindow({ status: "planovana", start: "2026-12-03T12:00" }, now), true, "přesně 72 h");
  assert.equal(inCezWindow({ status: "planovana", start: "2026-12-03T12:01" }, now), false);
  assert.equal(inCezWindow({ status: "probiha", start: "2027-01-01T00:00" }, now), true);
  assert.equal(inCezWindow({ status: "planovana" }, now), true);
  assert.equal(inCezWindow({ status: "planovana", start: "2026-11-01T00:00" }, now), true, "minulý začátek");
});

test("ČEZ: hlídané obce z adres – obce mimo ČEZ a bez polohy se vynechají, RÚIAN se ptá jen 3× za běh, poloha obce ze seznamu města", async () => {
  const { refreshCezExtra, obecForPoint, CEZ_EXTRA_MAX } = await import("../src/cez.js");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  assert.ok(db, "node:sqlite je k dispozici");
  const ins = (id, d, conf = 1) => db.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES (?, 't', 'push', ?, 'x', ?)").bind(id, conf, JSON.stringify(d)).run();
  await ins("a", { nazev: "A", lat: 50.0, lon: 14.0, plna: "A 1, Praha" });
  await ins("b", { nazev: "B", lat: 50.1, lon: 14.1, plna: "B 1", obec: { kod: 554821, nazev: "Ostrava", cez: true } });
  await ins("c", { nazev: "C", lat: 50.2, lon: 14.2, plna: "C", obec: { kod: 111, nazev: "Mimo", cez: false } });
  await ins("d", { nazev: "D", plna: "D", obec: { kod: 222, nazev: "Bez polohy", cez: true } });
  await ins("e", { nazev: "E", lat: 50.3, lon: 14.3, plna: "E", obec: { kod: 888001, nazev: "Mimo seznam", cez: true } });
  await ins("f", { nazev: "F", lat: 50.4, lon: 14.4, plna: "F", obec: { kod: 554821, nazev: "Ostrava", cez: true } }, 0); // nepotvrzený odběr
  await ins("g", { nazev: "G", lat: 50.5, lon: 14.5, plna: "G", obec: { kod: 554821, nazev: "Ostrava", cez: true } });
  await db.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES ('h', 't', 'push', 1, 'x', 'není json')").run();
  let asked = 0;
  const fetcher = async () => (asked++, { features: [{ attributes: { kod: 598291, nazev: "Vratimov", okres: 3806 } }] });
  const list = await refreshCezExtra(db, { fetcher });
  assert.equal(asked, 1, "jen odběr „a“ nemá obec");
  assert.deepEqual(list, [[554821, "Ostrava", 49.816, 18.237], [598291, "Čakovičky", 50.2334, 14.529], [888001, "Mimo seznam", 50.3, 14.3]]);
  assert.deepEqual(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'cezExtra'").first()).v), list, "uloženo do meta");
  const a = JSON.parse((await db.prepare("SELECT data FROM odbery WHERE id = 'a'").first()).data);
  assert.deepEqual(a.obec, { kod: 598291, nazev: "Vratimov", cez: true });
  // obecForPoint: bez nálezu = null; okres mimo kraje ČEZ = cez false
  assert.equal(await obecForPoint(50, 14, async () => ({ features: [] })), null);
  assert.deepEqual(await obecForPoint(50, 14, async () => ({ features: [{ attributes: { kod: 1, nazev: "X", okres: 3702 } }] })), { kod: 1, nazev: "X", cez: false });
  assert.equal(CEZ_EXTRA_MAX, 40);
  // rozpočet dotazů na obce: 3 za běh
  const db2 = await memoryD1();
  for (let i = 0; i < 5; i++) await db2.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES (?, 't', 'push', 1, 'x', ?)").bind(`z${i}`, JSON.stringify({ nazev: `N${i}`, lat: 50 + i / 10, lon: 14, plna: "x" })).run();
  let n = 0;
  await refreshCezExtra(db2, { fetcher: async () => (n++, { features: [] }) });
  assert.equal(n, 3);
  await refreshCezExtra(db2, { budget: 1, fetcher: async () => (n++, { features: [] }) });
  assert.equal(n, 4, "po neúspěšném nálezu (obec: null) se příště neptá, ale další odběr ano");
  // při selhání RÚIAN se do příštího běhu nic nezapíše
  const db3 = await memoryD1();
  await db3.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES ('q', 't', 'push', 1, 'x', ?)").bind(JSON.stringify({ nazev: "Q", lat: 50, lon: 14, plna: "x" })).run();
  assert.deepEqual(await refreshCezExtra(db3, { fetcher: async () => { throw new Error("RÚIAN neodpovídá"); } }), []);
  assert.equal(JSON.parse((await db3.prepare("SELECT data FROM odbery WHERE id = 'q'").first()).data).obec, undefined);
  // víc než CEZ_EXTRA_MAX obcí: seřazeno podle kódu, oříznuto
  const db4 = await memoryD1();
  for (let i = 0; i < 45; i++) await db4.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES (?, 't', 'push', 1, 'x', ?)").bind(`m${i}`, JSON.stringify({ nazev: `M${i}`, lat: 50, lon: 14, plna: "x", obec: { kod: 900000 - i, nazev: `M${i}`, cez: true } })).run();
  const cut = await refreshCezExtra(db4, { fetcher: async () => ({ features: [] }) });
  assert.equal(cut.length, 40);
  assert.deepEqual(cut.map((t) => t[0]).slice(0, 2), [899956, 899957]);
});

test("ČEZ: starší odběr bez plné adresy – doplní se jen jeden a jen v běhu bez dotazů na obce; nenalezená se příště nezkouší", async () => {
  const { refreshCezExtra } = await import("../src/cez.js");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  const ins = (id, d) => db.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES (?, 't', 'push', 1, 'x', ?)").bind(id, JSON.stringify(d)).run();
  const get = async (id) => JSON.parse((await db.prepare("SELECT data FROM odbery WHERE id = ?").bind(id).first()).data);
  const obec = { kod: 1, nazev: "X", cez: false };
  await ins("m", { nazev: "Moje poloha", lat: 50, lon: 14, obec }); // sdílená poloha – bez RÚIAN
  await ins("t", { nazev: "Dykova 10, Praha", lat: 50.0755, lon: 14.4489, obec, plnaTried: true }); // už se zkoušelo
  await ins("p", { nazev: "Dykova 10, Praha", lat: 50.0755, lon: 14.4489, obec });
  await ins("q", { nazev: "Jiná 1, Praha", lat: 50.1, lon: 14.5, obec }); // druhý v řadě – další běh
  const asked = [];
  const fetcher = async (url) => {
    asked.push(url);
    if (url.includes("/suggest")) return { suggestions: [{ type: "AdresniMisto", magicKey: "1_1", text: "Dykova 53/10, Vinohrady, 10100 Praha 10" }, { type: "Ulice", magicKey: "2_2", text: "x" }] };
    return { candidates: [{ address: "Dykova 53/10, Vinohrady, 10100 Praha 10", location: { x: 14.44892, y: 50.07551 } }] };
  };
  await refreshCezExtra(db, { fetcher });
  assert.equal((await get("p")).plna, "Dykova 53/10, Vinohrady, 10100 Praha 10");
  assert.equal((await get("m")).plna, undefined, "„Moje poloha“ se nedoplňuje");
  assert.equal((await get("t")).plna, undefined);
  assert.equal((await get("q")).plna, undefined, "jen jeden odběr za běh");
  assert.equal(asked.filter((u) => u.includes("/suggest")).length, 1);
  // nic nenalezeno -> plnaTried, příště se neptá
  const none = async () => ({ suggestions: [] });
  await refreshCezExtra(db, { fetcher: none });
  assert.equal((await get("q")).plnaTried, true);
  assert.equal((await get("q")).plna, undefined);
  let calls = 0;
  await refreshCezExtra(db, { fetcher: async (...a) => (calls++, none(...a)) });
  assert.equal(calls, 0, "vše vyřízeno");
  // v běhu, který se ptal RÚIAN na obec, se plná adresa nedoplňuje
  const db2 = await memoryD1();
  await db2.prepare("INSERT INTO odbery (id, token, channel, confirmed, created, data) VALUES ('r', 't', 'push', 1, 'x', ?)").bind(JSON.stringify({ nazev: "Dykova 10, Praha", lat: 50.0755, lon: 14.4489 })).run();
  const urls = [];
  await refreshCezExtra(db2, { fetcher: async (u) => (urls.push(u), { features: [] }) });
  assert.equal(urls.length, 1);
  assert.ok(!urls[0].includes("/suggest"), "v tomto běhu jen dotaz na obec");
  assert.equal(JSON.parse((await db2.prepare("SELECT data FROM odbery WHERE id = 'r'").first()).data).plna, undefined);
});
