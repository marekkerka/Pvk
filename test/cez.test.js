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
  for (let i = 0; i < Math.ceil(CEZ_TOWNS.length / 3); i++) for (const t of cezTownsDue(i * 120000)) seen.add(t[0]);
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
  const due = [0, 1, 2, 3].flatMap((i) => cezExtraDue(list, i * 120000));
  assert.deepEqual(due.map((t) => t[0]), [532053, 598291], "obě obce jednou za 4 běhy (8 min)");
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
