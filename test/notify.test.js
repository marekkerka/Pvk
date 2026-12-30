import { test } from "node:test";
import assert from "node:assert/strict";
import { computeState, diffStates } from "../src/notify.js";

const sub = { id: "s1", nazev: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321, channel: "ntfy", topic: "t" };

const ev = (over = {}) => ({
  id: "e1",
  kind: "probiha",
  start: "2026-11-25T14:30",
  end: "2026-11-26T15:00",
  nzv: true,
  addresses: [{ adresa: "Bellušova 50, Praha", lat: 50.04107, lon: 14.32321 }],
  polygons: [],
  ...over,
});
const tanker = (over = {}) => ({ typ: "Rozvoz", adresa: "P5, Hábova 1518/26", instalovano: true, lat: 50.0467, lon: 14.3119, ...over });
const data = (events, cisterny = []) => ({ events, havarie: [{ adresa: "Jeremiášova / Lýskova", cisterny }] });

const titles = (msgs) => msgs.map((m) => m.title);

test("začátek výpadku s cisternou", () => {
  const prev = computeState(sub, data([]));
  const cur = computeState(sub, data([ev()], [tanker()]));
  const msgs = diffStates(sub, prev, cur);
  assert.equal(msgs.length, 2);
  assert.match(msgs[0].title, /Bez vody: Bellušova 50/);
  assert.match(msgs[0].message, /26\. 11\. 15:00/);
  assert.match(msgs[0].message, /Hábova 1518\/26/);
  assert.match(msgs[1].title, /Cisterna .* od vás/);
});

test("posun konce a konec výpadku", () => {
  const a = computeState(sub, data([ev()]));
  const b = computeState(sub, data([ev({ end: "2026-11-26T22:00" })]));
  assert.deepEqual(titles(diffStates(sub, a, b)), ["⏱️ Nový odhad konce výluky: Bellušova 50"]);
  const c = computeState(sub, data([]));
  assert.deepEqual(titles(diffStates(sub, b, c)), ["💧 Voda by měla téct: Bellušova 50"]);
});

test("cisterna přijela na místo a odjela", () => {
  const a = computeState(sub, data([ev()], [tanker({ instalovano: false })]));
  const b = computeState(sub, data([ev()], [tanker({ instalovano: true })]));
  assert.match(diffStates(sub, a, b)[0].title, /je na místě/);
  const c = computeState(sub, data([ev()], []));
  assert.match(diffStates(sub, b, c)[0].title, /odjela/);
});

test("cisterny bez výpadku na adrese se nehlásí, vzdálené se ignorují", () => {
  const a = computeState(sub, data([]));
  const b = computeState(sub, data([], [tanker()]));
  assert.equal(diffStates(sub, a, b).length, 0);
  const far = computeState(sub, data([ev()], [tanker({ lat: 50.1, lon: 14.5 })]));
  assert.equal(far.tankers.length, 0);
});

test("plánovaná výluka se hlásí jednou", () => {
  const a = computeState(sub, data([]));
  const b = computeState(sub, data([ev({ id: "p1", kind: "planovana", start: "2026-12-02T08:00", end: "2026-12-02T15:00" })]));
  assert.deepEqual(titles(diffStates(sub, a, b)), ["📅 Plánovaná výluka: Bellušova 50"]);
  assert.equal(diffStates(sub, b, b).length, 0);
});

test("neúplný seznam cisteren neposílá falešné „cisterna odjela“", async () => {
  const { runNotifications } = await import("../src/notify.js");
  const { memoryStore } = await import("../src/store.js");
  const store = memoryStore([{ ...sub, channel: "email", email: "t@example.cz", origin: "https://vypadlo.cz", confirmed: true }]);
  const sent = [];
  const env = { MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", EMAIL: { send: async (m) => (sent.push(m.subject), { messageId: "x" }) } };
  const mk = (cisterny, tankersComplete = true) => ({
    ...data([ev()], cisterny),
    sources: { events: { ok: true }, havarie: { ok: true, tankersComplete } },
  });
  try {
    await runNotifications(env, mk([tanker()]), console.log, store); // první běh jen uloží stav
    await runNotifications(env, mk([], false), console.log, store); // detail cisteren se nenačetl
    assert.deepEqual(sent, []);
    await runNotifications(env, mk([]), console.log, store); // cisterna opravdu odjela
    assert.deepEqual(sent, ["Cisterna odjela: Hábova 1518/26"]);
  } finally {
    /* nic */
  }
});

test("zákal není hlášen jako výpadek dodávky", () => {
  const prev = computeState(sub, data([]));
  const cur = computeState(sub, data([ev({ kind: "zakal" })]));
  assert.match(diffStates(sub, prev, cur)[0].title, /Zakalená voda/);
});

test("teplo a elektřina: shoda podle ulice a č. p., zprávy česky i anglicky", async () => {
  const { computeState, diffStates, hitsOutage, cpOf, streetOf } = await import("../src/notify.js");
  assert.equal(cpOf("Chorvatská 1398/15, Vinohrady, 10100 Praha 10"), "1398");
  assert.equal(streetOf("Chorvatská 1398/15, Vinohrady, 10100 Praha 10"), "Chorvatská");
  const sub = { id: "x", nazev: "Chorvatská 1398, Praha", plna: "Chorvatská 1398/15, Vinohrady, 10100 Praha 10", lat: 50.0751, lon: 14.4542 };
  const pre = { uid: "pre:1", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", castObce: "Vinohrady", lat: null, lon: null, start: "2026-12-01T08:00", endEst: "2026-12-01T16:00", addresses: [{ s: "Chorvatská", cp: "1398" }] };
  assert.equal(hitsOutage(pre, sub), true);
  assert.equal(hitsOutage({ ...pre, castObce: "Žižkov" }, sub), false);
  assert.equal(hitsOutage(pre, { ...sub, lat: 49.2, lon: 16.6 }), false); // Brno – mimo Prahu
  const data = (outs) => ({ events: [], havarie: [], extra: { outages: outs } });
  const s0 = computeState(sub, data([]));
  const s1 = computeState(sub, data([pre]));
  assert.deepEqual(diffStates(sub, { running: null, planned: [], tankers: [] }, s1), [], "první běh bez util jen uloží stav");
  assert.deepEqual(diffStates(sub, s0, s1).map((m) => m.title), ["📅 Plánovaná odstávka elektřiny: Chorvatská 1398"]);
  const en = { ...sub, lang: "en" };
  assert.deepEqual(diffStates(en, s0, s1).map((m) => m.title), ["📅 Planned power shutdown: Chorvatská 1398"]);
  const s2 = computeState(sub, data([{ ...pre, status: "probiha" }]));
  assert.deepEqual(diffStates(sub, s1, s2), [], "začátek ohlášené odstávky se znovu nehlásí");
  assert.deepEqual(diffStates(sub, s2, s0).map((m) => m.title), ["✅ Proud by měl být zpět: Chorvatská 1398"]);
  const heat = { uid: "vecr:1", provider: "ptas", utility: "teplo", subUtility: "tepla-voda", kind: "porucha", status: "probiha", lat: 50.0751, lon: 14.4542, endEst: "2026-12-01T16:00", addresses: [{ s: "Chorvatská", cp: "1398", lat: 50.07511, lon: 14.45421 }] };
  assert.deepEqual(diffStates(en, s0, computeState(en, data([heat]))).map((m) => m.title), ["🚿 No hot water: Chorvatská 1398"]);
  // vodárna s vlastním zdrojem (BVK) = voda
  const bvk = { uid: "bvk:H1", provider: "bvk", utility: "voda", kind: "porucha", status: "probiha", endEst: "2026-12-01T16:00", addresses: [{ lat: 50.0751, lon: 14.4542 }] };
  const w = diffStates(sub, s0, computeState(sub, data([bvk])));
  assert.equal(w[0].title, "🚱 Bez vody: Chorvatská 1398");
  assert.match(w[0].message, /^BVK hlásí/);
});

test("připomínka plánované odstávky večer předem (jen jednou)", async () => {
  const { computeState, diffStates, pragueToMs } = await import("../src/notify.js");
  const sub = { id: "r", nazev: "Chorvatská 1398, Praha", plna: "Chorvatská 1398/15, Vinohrady, 10100 Praha 10", lat: 50.0751, lon: 14.4542 };
  const pre = { uid: "pre:9", provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Praha", castObce: "Vinohrady", start: "2026-12-01T08:00", endEst: "2026-12-01T16:00", addresses: [{ s: "Chorvatská", cp: "1398" }] };
  const data = { events: [], havarie: [], extra: { outages: [pre] } };
  const s1 = computeState(sub, data);
  s1.util = s1.util; // už známá odstávka
  const day = pragueToMs("2026-11-30T12:00");
  assert.deepEqual(diffStates(sub, { ...s1, reminded: {} }, computeState(sub, data), day), [], "den předem v poledne ještě ne");
  const evening = pragueToMs("2026-11-30T18:30");
  const cur = computeState(sub, data);
  const msgs = diffStates(sub, s1, cur, evening);
  assert.deepEqual(msgs.map((m) => m.title), ["⏰ Zítra odstávka elektřiny: Chorvatská 1398"]);
  assert.match(msgs[0].message, /od 8:00 do 16:00/);
  assert.deepEqual(diffStates(sub, cur, computeState(sub, data), evening + 600000), [], "podruhé už ne");
  const en = diffStates({ ...sub, lang: "en" }, s1, computeState(sub, data), evening);
  assert.equal(en[0].title, "⏰ Power shutdown tomorrow: Chorvatská 1398");
});

test("zdroj bez čísel domů: shoda obce a ulice", async () => {
  const { computeState, diffStates, streetLevelHit } = await import("../src/notify.js");
  const sub = { id: "s", nazev: "Na Chalupách 12, Bohumín", plna: "Na Chalupách 12, Pudlov, 73551 Bohumín", lat: 49.903, lon: 18.346 };
  const o = { uid: "smvak:1", provider: "smvak", utility: "voda", kind: "planovana", status: "planovana", obec: "Bohumín", streets: ["Na Chalupách"], addresses: [], lat: 49.9035, lon: 18.3462, start: "2099-12-02T08:00", endEst: "2099-12-02T15:00" };
  assert.equal(streetLevelHit(o, sub), true);
  assert.equal(streetLevelHit({ ...o, obec: "Karviná" }, sub), false);
  assert.equal(streetLevelHit({ ...o, streets: ["Jiná"] }, sub), false);
  assert.equal(streetLevelHit({ ...o, lat: null, lon: null }, sub), false, "bez polohy výpadku ne");
  assert.equal(streetLevelHit({ ...o, castObce: "Záblatí" }, sub), false, "jiná část obce");
  assert.equal(streetLevelHit({ ...o, castObce: "Pudlov" }, sub), true);
  assert.equal(streetLevelHit({ ...o, lat: 49.95, lon: 18.346 }, sub), false, "5 km od přesné polohy ulice");
  assert.equal(streetLevelHit({ ...o, lat: 49.95, lon: 18.346, geoCoarse: true }, sub), true, "poloha jen obce – větší okruh");
  const data = (outs) => ({ events: [], havarie: [], extra: { outages: outs } });
  const msgs = diffStates(sub, computeState(sub, data([])), computeState(sub, data([o])));
  assert.equal(msgs.length, 1);
  assert.match(msgs[0].message, /SmVaK plánuje .*Týká se vaší ulice/);
});

test("výluka z mapy Veolie: nové ID téže hlášenky není nová výluka", () => {
  const p = (id) => ev({ id, hlasenka: 4711, kind: "planovana", start: "2099-12-02T08:00", end: "2099-12-02T15:00" });
  const a = computeState(sub, data([p("101")]));
  const b = computeState(sub, data([p("102")])); // mapa se přegenerovala
  assert.deepEqual(diffStates(sub, a, b), []);
  assert.equal(b.planned[0].id, "h4711");
});

// běh cronu nad pamětí: odběry jako e-mail (jediný kanál, ADR 0028), odchycené předměty a volitelně chyba odeslání
const asEmail = (s) => ({ ...s, channel: "email", email: "t@example.cz", origin: "https://vypadlo.cz", confirmed: true });
async function harness(subs, states = {}) {
  const { runNotifications } = await import("../src/notify.js");
  const { memoryStore } = await import("../src/store.js");
  const store = memoryStore(subs.map(asEmail), states);
  const sent = [];
  const mails = [];
  let fail = null;
  let attempts = 0;
  const env = {
    MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>",
    EMAIL: {
      send: async (m) => {
        attempts++;
        if (fail) throw new Error(fail);
        sent.push(m.subject);
        mails.push(m);
        return { messageId: "x" };
      },
    },
  };
  const run = (d, opts) => runNotifications(env, d, () => {}, store, opts);
  return { store, sent, mails, run, setFail: (f) => (fail = f), attempts: () => attempts };
}
const live = (events, extra = {}) => ({ ...data(events), sources: { events: { ok: true, ...extra }, havarie: { ok: true } } });

test("starý tvar stavu (bez verze): nový výchozí stav, žádné zprávy", async () => {
  const old = { running: null, planned: [{ id: "999", start: "x", end: "y" }], tankers: [], util: {} };
  const h = await harness([sub], { s1: old });
  const r = await h.run(live([ev({ id: "p1", hlasenka: 5, kind: "planovana", start: "2099-12-02T08:00", end: "2099-12-02T15:00" })]));
  assert.deepEqual(h.sent, []);
  assert.equal(r.wrote, 1);
  assert.equal(h.store._states.s1.v, (await import("../src/notify.js")).STATE_V);
});

test("rozpočet požadavků: co se nevejde, odejde v dalším běhu", async () => {
  const sub2 = { ...sub, id: "s2" };
  const h = await harness([sub, sub2]);
  await h.run(live([])); // výchozí stavy
  const d = live([ev()]);
  const r1 = await h.run(d, { budget: 1 });
  assert.equal(r1.sent, 1);
  assert.equal(r1.deferred, 1);
  const r2 = await h.run(d, { budget: 10 });
  assert.equal(r2.sent, 1, "druhý odběr dostane zprávu teď");
  assert.equal(r2.deferred, undefined);
  assert.deepEqual(h.sent, ["Bez vody: Bellušova 50", "Bez vody: Bellušova 50"]);
  const r3 = await h.run(d, { budget: 10 });
  assert.equal(r3.sent, 0, "nic dvakrát");
});

test("výpadek push služby: zpráva se zkusí znovu (nejvýš MAX_RETRY×)", async () => {
  const { MAX_RETRY } = await import("../src/notify.js");
  const h = await harness([sub]);
  await h.run(live([]));
  h.setFail("Email Service E_INTERNAL_SERVER_ERROR");
  const r = await h.run(live([ev()]));
  assert.equal(r.deferred, 1);
  assert.equal(h.store._states.s1.retry, 1);
  h.setFail(null);
  await h.run(live([ev()]));
  assert.deepEqual(h.sent, ["Bez vody: Bellušova 50"]);
  assert.equal(h.store._states.s1.retry, undefined);
  // trvalá chyba: po MAX_RETRY pokusech zprávu zahodíme a uložíme nový stav
  assert.equal(MAX_RETRY, 3);
  h.setFail("Email Service E_VALIDATION_ERROR");
  const before = h.attempts();
  const retries = [];
  for (let i = 0; i <= MAX_RETRY; i++) {
    const r = await h.run(live([]));
    retries.push([h.store._states.s1.retry, h.store._states.s1.running === null, r.deferred]);
  }
  assert.deepEqual(retries, [[1, false, 1], [2, false, 1], [3, false, 1], [undefined, true, undefined]], "3× znovu, pak zahodit a uložit nový stav");
  assert.equal(h.attempts() - before, MAX_RETRY + 1, "první pokus + MAX_RETRY opakování, pak už ne");
  // po zahození se stejná zpráva neposílá donekonečna
  await h.run(live([]));
  assert.equal(h.attempts() - before, MAX_RETRY + 1);
  assert.deepEqual(h.sent, ["Bez vody: Bellušova 50"]);
});

test("nenačtený dílčí zdroj (SčVK) neukončí výpadek ani neohlásí znovu výluku", async () => {
  const h = await harness([sub]);
  const scvk = ev({ zdroj: "SCVK", hlasenka: 77 });
  const plan = ev({ id: "p", zdroj: "SCVK", hlasenka: 78, kind: "planovana", start: "2099-12-02T08:00", end: "2099-12-02T15:00" });
  await h.run(live([]));
  await h.run(live([scvk, plan]));
  assert.equal(h.sent.length, 1, "výpadek i výluka v jednom e-mailu");
  await h.run(live([], { failed: ["SCVK"] })); // server SčVK neodpověděl
  await h.run(live([scvk, plan])); // je zpět
  assert.equal(h.sent.length, 1, "žádné „voda teče“ ani nová výluka");
  await h.run(live([]));
  assert.deepEqual(h.sent.slice(1), ["Voda by měla téct: Bellušova 50"]);
});

test("výpadek hlášený jen pro obec / část obce: možný výpadek", async () => {
  const { townLevelHit, computeState, diffStates } = await import("../src/notify.js");
  const vas = { uid: "vas:1", provider: "vas", utility: "voda", kind: "porucha", status: "probiha", place: "Dyje", obec: "Dyje", castObce: null, streets: [], addresses: [], lat: 48.852, lon: 16.103 };
  const dyje = { id: "d", nazev: "č.p. 41, 66902 Dyje", plna: "č.p. 41, 66902 Dyje", lat: 48.853, lon: 16.105 };
  assert.equal(townLevelHit(vas, dyje), true);
  assert.equal(townLevelHit({ ...vas, place: "Dyje – výtlak na vodojem" }, dyje), false, "popis místo obce");
  assert.equal(townLevelHit({ ...vas, utility: "teplo" }, dyje), false);
  assert.equal(townLevelHit(vas, { ...dyje, lat: 50.08, lon: 14.42 }), false, "stejnojmenná obec daleko");
  const opava = { ...vas, place: "Opava", obec: "Opava", lat: 49.938, lon: 17.902 };
  assert.equal(townLevelHit(opava, { nazev: "Masarykova třída 198/5, Město, 74601 Opava", plna: "Masarykova třída 198/5, Město, 74601 Opava", lat: 49.938, lon: 17.903 }), false, "adresa v jiné části obce");
  const obl = { ...vas, place: "Znojmo – Oblekovice", obec: "Znojmo", castObce: "Oblekovice", lat: 48.835, lon: 16.08 };
  const inObl = { nazev: "Evropská 7/20, Oblekovice, 67181 Znojmo", plna: "Evropská 7/20, Oblekovice, 67181 Znojmo", lat: 48.836, lon: 16.081 };
  assert.equal(townLevelHit(obl, inObl), true);
  assert.equal(townLevelHit({ ...obl, place: "Znojmo – město", castObce: null }, inObl), false);
  assert.equal(townLevelHit(obl, { ...inObl, plna: "Pražská 1, Přímětice, 66902 Znojmo" }), false);
  const d = (outs) => ({ events: [], havarie: [], extra: { outages: outs } });
  const msgs = diffStates(dyje, computeState(dyje, d([])), computeState(dyje, d([vas])));
  assert.equal(msgs[0].title, "⚠️ Možný výpadek vody: č.p. 41, 66902 Dyje");
  assert.match(msgs[0].message, /^VAS hlásí .*jen obec/);
});

test("pragueToMs: letní čas podle skutečných dat přechodu", async () => {
  const { pragueToMs } = await import("../src/notify.js");
  // 2026: letní čas od 29. 3., zimní od 25. 10.
  assert.equal(new Date(pragueToMs("2026-03-28T12:00")).toISOString(), "2026-03-28T11:00:00.000Z");
  assert.equal(new Date(pragueToMs("2026-03-30T12:00")).toISOString(), "2026-03-30T10:00:00.000Z");
  assert.equal(new Date(pragueToMs("2026-10-24T12:00")).toISOString(), "2026-10-24T10:00:00.000Z");
  assert.equal(new Date(pragueToMs("2026-10-26T12:00")).toISOString(), "2026-10-26T11:00:00.000Z");
});

test("výpadek obce s upřesněním v popisu: jen jmenované ulice a čísla domů", async () => {
  const { townLevelHit, descriptionAllows } = await import("../src/notify.js");
  const sl = { uid: "vas:2", utility: "voda", place: "Šlapanice", obec: "Šlapanice", streets: [], addresses: [], lat: 49.166, lon: 16.727, description: "Komenského ulice" };
  const at = (nazev) => ({ nazev, plna: nazev, lat: 49.167, lon: 16.728 });
  assert.equal(townLevelHit(sl, at("Komenského 12, 66451 Šlapanice")), true);
  assert.equal(townLevelHit(sl, at("Brněnská 5, 66451 Šlapanice")), false);
  const ch = "Dne 1.10.-30.11.2026 může dojít k výpadku dodávky vody pro část obce Chvalkovice (zejména čp 90, 47, 85, 48, 101)";
  assert.equal(descriptionAllows(ch, { nazev: "č.p. 47, 55204 Chvalkovice" }), true);
  assert.equal(descriptionAllows(ch, { nazev: "č.p. 4, 55204 Chvalkovice" }), false);
  assert.equal(descriptionAllows("Oblekovice Nová Oblekovická, Barevná", { nazev: "Evropská 7/20, Oblekovice, 67181 Znojmo" }), true, "bez značky ulice platí pro celou část obce");
  assert.equal(descriptionAllows("celá ul. Vinohrady, bytové domy na ul. Loucká", { nazev: "Loucká 3, 66902 Znojmo" }), true);
  assert.equal(descriptionAllows("", { nazev: "x" }), true);
});

test("ulice se zkratkou jména ze zdroje", async () => {
  const { sameStreetName } = await import("../src/notify.js");
  assert.equal(sameStreetName("M. Pujmanové", "marie pujmanové"), true);
  assert.equal(sameStreetName("B. Němcové", "boženy němcové"), true);
  assert.equal(sameStreetName("M. Pujmanové", "pujmanové"), false);
  assert.equal(sameStreetName("M. Pujmanové", "karla pujmanové"), false);
  assert.equal(sameStreetName("M. Pujmanové", "marie a jana pujmanové"), false);
  assert.equal(sameStreetName("nám. Míru", "náměstí míru"), true);
});

test("popis výpadku obce: adresa bez ulice, čísla „č. 26, 27“", async () => {
  const { descriptionAllows } = await import("../src/notify.js");
  const vp = "k výpadku dodávky vody pro část obce Velké Poříčí (ul. Na Ostrově a přilehlé čp).";
  assert.equal(descriptionAllows(vp, { nazev: "Velké Poříčí, 1" }, ["Velké Poříčí"]), false, "název obce není ulice");
  assert.equal(descriptionAllows(vp, { nazev: "Na Ostrově 5, 54932 Velké Poříčí" }, ["Velké Poříčí"]), true);
  assert.equal(descriptionAllows("Ždírec č. 26, 27, 28, 33", { nazev: "č.p. 27, 58263 Ždírec" }), true);
  assert.equal(descriptionAllows("Ždírec č. 26, 27, 28, 33", { nazev: "č.p. 2, 58263 Ždírec" }), false);
});

test("PRE: „Jižní Nám.“ = Jižní náměstí z RÚIAN", async () => {
  const { hitsOutage } = await import("../src/notify.js");
  const sub = { nazev: "Jižní náměstí 948/20, Praha", plna: "Jižní náměstí 948/20, Záběhlice, 14100 Praha 4", lat: 50.04, lon: 14.47 };
  const pre = { uid: "pre:x", utility: "elektrina", obec: "Praha", lat: null, lon: null, addresses: [{ s: "Jižní Nám.", cp: "948" }] };
  assert.equal(hitsOutage(pre, sub), true);
  const sub2 = { nazev: "náměstí Bratří Synků 3/7, Praha", plna: "náměstí Bratří Synků 3/7, Nusle, 14000 Praha 4", lat: 50.065, lon: 14.44 };
  assert.equal(hitsOutage({ ...pre, addresses: [{ s: "Nám. Bratří Synků", cp: "3" }] }, sub2), true);
});

test("body bez textové adresy (mapa Veolie) se párují podle vzdálenosti", async () => {
  const { parseEventFeatures } = await import("../src/wfs.js");
  const pt = (lat, lon, adresa = null) => ({ properties: { id: 9, hlasenka: 2600554, zdroj: "MOVO", typ: "Hav", format: "S", adresa, datum_zahajeni: "30.11.2026 14:45", datum_ukonceni: "30.11.2026 17:00" }, geometry: { type: "Point", coordinates: [lon, lat] } });
  const [ev] = parseEventFeatures([pt(49.6165, 17.3272), pt(49.6166, 17.3274), pt(49.6165, 17.3272)]);
  assert.equal(ev.addresses.length, 0);
  assert.equal(ev.points.length, 2);
  assert.ok(ev.centroid);
  const s = { id: "o", nazev: "Hany Kvapilové 200/1, Olomouc", lat: 49.61651, lon: 17.32721 };
  const st = computeState(s, { events: [ev], havarie: [] });
  assert.equal(st.running?.id, "h2600554");
  assert.equal(computeState({ ...s, lat: 49.62, lon: 17.33 }, { events: [ev], havarie: [] }).running, null);
});

test("odstávka ČEZ z úřední desky a pak z bezstavy.cz = jedno upozornění (i ze starého stavu)", async () => {
  const { computeState, diffStates, utilKey } = await import("../src/notify.js");
  assert.equal(utilKey("cezdesky:110061132665:hradec-kralove"), "cezd:110061132665");
  assert.equal(utilKey("cez:110061132665:569810"), "cezd:110061132665");
  assert.equal(utilKey("pre:1"), "pre:1");
  const sub = { id: "x", nazev: "Riegrovo náměstí 3, Hradec Králové", plna: "Riegrovo náměstí 1494/3, Pražské Předměstí, 50002 Hradec Králové", lat: 50.2133, lon: 15.8146 };
  const base = { provider: "cezd", utility: "elektrina", kind: "planovana", status: "planovana", obec: "Hradec Králové", lat: null, lon: null, start: "2026-12-11T04:30", endEst: "2026-12-11T06:30", addresses: [{ s: "Riegrovo náměstí", co: "3" }] };
  const desky = { ...base, uid: "cezdesky:110061132665:hradec-kralove", src: "desky" };
  const cez = { ...base, uid: "cez:110061132665:569810", src: "cez" };
  const data = (outs) => ({ events: [], havarie: [], extra: { outages: outs } });
  const now = Date.parse("2026-12-03T10:00:00Z");
  const s0 = computeState(sub, data([]));
  const s1 = computeState(sub, data([desky]));
  assert.equal(diffStates(sub, s0, s1, now).length, 1);
  const s2 = computeState(sub, data([cez]));
  assert.deepEqual(diffStates(sub, s1, s2, now), [], "tatáž odstávka z jiného zdroje se znovu nehlásí");
  // stav uložený před změnou (klíč = uid) -> po nasazení žádná nová zpráva
  const legacy = { ...s1, util: { "cez:110061132665:569810": s1.util["cezd:110061132665"] } };
  assert.deepEqual(diffStates(sub, legacy, s2, now), []);
});

test("e-mail: víc změn v jednom běhu = jeden e-mail, denní strop e-mailů na odběr", async () => {
  const { runNotifications, MAIL_DAY_CAP, mergeForEmail } = await import("../src/notify.js");
  const { memoryStore } = await import("../src/store.js");
  const mailSub = { ...sub, id: "m1", channel: "email", email: "a@example.cz", origin: "https://vypadlo.cz", confirmed: true };
  const store = memoryStore([mailSub]);
  const sent = [];
  const env = { MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", EMAIL: { send: async (m) => (sent.push(m), { messageId: "x" }) } };
  const mk = (evs, cisterny = []) => ({ ...data(evs, cisterny), sources: { events: { ok: true }, havarie: { ok: true, tankersComplete: true } } });
  await runNotifications(env, mk([]), console.log, store); // výchozí stav
  // začne výpadek a zároveň přijede cisterna -> jedna zpráva
  await runNotifications(env, mk([ev()], [tanker()]), console.log, store);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Cisterna/);
  assert.equal(store._states.m1.mail.n, 1);
  // vyčerpaný strop: další změna se nepošle, stav se posune
  store._states.m1.mail.n = MAIL_DAY_CAP;
  const r = await runNotifications(env, mk([]), console.log, store);
  assert.equal(sent.length, 1);
  assert.equal(r.capped, 1);
  assert.equal(store._states.m1.events?.length || 0, 0);
  // jedna zpráva zůstane beze změny
  assert.equal(mergeForEmail([{ title: "A", message: "x" }]).length, 1);
});

test("push a ntfy odběry cron nedoručuje (jen e-mail, ADR 0028)", async () => {
  const { runNotifications } = await import("../src/notify.js");
  const { memoryStore } = await import("../src/store.js");
  const store = memoryStore([{ ...sub, channel: "push", confirmed: true }, { ...sub, id: "s2", channel: "ntfy", confirmed: true }]);
  const orig = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => (calls++, { ok: true });
  try {
    const mk = (evs) => ({ ...data(evs), sources: { events: { ok: true }, havarie: { ok: true } } });
    await runNotifications({}, mk([]), () => {}, store);
    const r = await runNotifications({}, mk([ev()]), () => {}, store);
    assert.equal(r.sent, 0);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = orig;
  }
});

test("týdenní přehled: pojistka na shodu číslovky v textu z AI", async () => {
  const { czechCountsOk } = await import("../src/digest.js");
  assert.equal(czechCountsOk("V týdnu od 30. 11. do 6. 12. byly evidovány 236 výpadků, z nichž 139 elektřiny."), false);
  assert.equal(czechCountsOk("Zaznamenali jsme 7 výpadky vody."), false);
  assert.equal(czechCountsOk("V týdnu jsme evidovali 18 výpadků, z toho 17 výpadků vody a 1 výpadek tepla. Byly evidovány 3 výpadky tepla."), true);
});

test("hlídání zdrojů: e-mail provozovateli po 2 h výpadku zdroje, týž zdroj znovu nejdřív za 7 dní", async (t) => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const { runWatchdog, sourceProblems } = await import("../src/watchdog.js");
  const sent = [];
  const env = { DB: db, MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", MAIL_REPLY_TO: "soukromi@vypadlo.cz", EMAIL: { send: async (m) => (sent.push(m), { messageId: "x" }) } };
  const t0 = Date.parse("2026-12-03T10:00:00Z");
  const iso = (ms) => new Date(ms).toISOString();
  const snap = (now, smvakOk) => ({
    data: {
      sources: { events: { ok: true, fetchedAt: iso(now) }, havarie: { ok: true, fetchedAt: iso(now) }, planovane: { ok: true, fetchedAt: iso(now) } },
      extra: { meta: { smvak: smvakOk ? { ok: true, fetchedAt: iso(now) } : { ok: false, error: "HTTP 503 pro https://ps.smvak.cz/" }, bvk: { ok: true, fetchedAt: iso(now) } } },
    },
  });
  assert.deepEqual(sourceProblems(snap(t0, true).data, t0), []);
  assert.equal(sourceProblems(snap(t0, false).data, t0)[0].key, "smvak");
  await runWatchdog(env, t0, { snapshot: snap(t0, false) }); // problém začal
  await runWatchdog(env, t0 + 3600e3, { snapshot: snap(t0 + 3600e3, false) }); // 1 h – ještě nic
  assert.equal(sent.length, 0);
  const r = await runWatchdog(env, t0 + 2 * 3600e3, { snapshot: snap(t0 + 2 * 3600e3, false) }); // 2 h – e-mail
  assert.deepEqual(r.alerted, ["smvak"]);
  assert.deepEqual(sent[0].to, "soukromi@vypadlo.cz");
  assert.match(sent[0].subject, /Severomoravské|smvak|nejde/);
  await runWatchdog(env, t0 + 5 * 3600e3, { snapshot: snap(t0 + 5 * 3600e3, false) }); // za 24 h ne znovu
  assert.equal(sent.length, 1);
  await runWatchdog(env, t0 + 6 * 3600e3, { snapshot: snap(t0 + 6 * 3600e3, true) }); // zdroj zase jde – zůstane jen čas e-mailu
  assert.deepEqual(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'watchdog'").first()).v).smvak, { alertedAt: iso(t0 + 2 * 3600e3) });
  // za den znovu výpadek přes 2 h (střídavě dostupný zdroj, noční údržba) – bez e-mailu
  const t1 = t0 + 30 * 3600e3;
  await runWatchdog(env, t1, { snapshot: snap(t1, false) });
  await runWatchdog(env, t1 + 3 * 3600e3, { snapshot: snap(t1 + 3 * 3600e3, false) });
  assert.equal(sent.length, 1);
  // po 7 dnech od e-mailu trvající výpadek připomene
  const t2 = t0 + 2 * 3600e3 + 7 * 86400e3;
  assert.deepEqual((await runWatchdog(env, t2, { snapshot: snap(t2, false) })).alerted, ["smvak"]);
  // po týdnu bez problému se záznam smaže
  await runWatchdog(env, t2 + 3600e3, { snapshot: snap(t2 + 3600e3, true) });
  await runWatchdog(env, t2 + 8 * 86400e3, { snapshot: snap(t2 + 8 * 86400e3, true) });
  assert.equal(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'watchdog'").first()).v).smvak, undefined);
});

test("nedostupná mapa vodáren: voda zůstane podle minula, elektřina se ohlásí (review 14. 12.)", async () => {
  const h = await harness([{ ...sub, plna: "Bellušova 1805/50, Stodůlky, 15500 Praha 5" }]);
  const pre = { uid: "pre:x", provider: "pre", src: "pre", utility: "elektrina", kind: "planovana", status: "probiha", obec: "Praha", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", lat: 50.04107, lon: 14.32321, addresses: [{ s: "Bellušova", cp: "1805", lat: 50.04107, lon: 14.32321 }] };
  await h.run(live([ev()])); // výchozí stav: bez vody
  h.sent.length = 0;
  const down = { events: [], havarie: [], sources: { events: { ok: false }, havarie: { ok: false } }, extra: { outages: [pre], meta: { pre: { ok: true } } } };
  await h.run(down);
  assert.ok(!h.sent.some((s) => /teče|obnov/i.test(s)), `žádné falešné „voda teče“: ${h.sent}`);
  assert.ok(h.sent.some((s) => /proud|elektř/i.test(s)), `výpadek proudu se ohlásí: ${h.sent}`);
});

test("přejmenovaný výpadek tepla (nové uid, stejný začátek) nepošle „obnoveno“ ani nový výpadek", async () => {
  const h = await harness([{ ...sub, plna: "Bellušova 1805/50, Stodůlky, 15500 Praha 5" }]);
  const heat = (uid) => ({ uid, provider: "vecr", src: "vecr", utility: "teplo", kind: "porucha", status: "probiha", obec: "Praha", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", lat: 50.04107, lon: 14.32321, addresses: [{ s: "Bellušova", cp: "1805", lat: 50.04107, lon: 14.32321 }] });
  const d = (uid) => ({ ...live([]), extra: { outages: [heat(uid)], meta: { vecr: { ok: true } } } });
  await h.run(d("vecr:a"));
  await h.run(d("vecr:a"));
  h.sent.length = 0;
  await h.run(d("vecr:b"));
  assert.deepEqual(h.sent, []);
});

// ---------- přesnější scénáře (hranice a opačné případy) ----------
const ADDR = { ...sub, plna: "Bellušova 1805/50, Stodůlky, 15500 Praha 5" };
const heatOut = (uid, over = {}) => ({ uid, provider: "vecr", src: "vecr", utility: "teplo", kind: "porucha", status: "probiha", obec: "Praha", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", lat: 50.04107, lon: 14.32321, addresses: [{ s: "Bellušova", cp: "1805", lat: 50.04107, lon: 14.32321 }], ...over });
const withOutages = (...outs) => ({ ...live([]), extra: { outages: outs, meta: { vecr: { ok: true }, pre: { ok: true } } } });

test("přejmenovaný výpadek: jen když je nové uid jediný kandidát se stejným zdrojem, službou a začátkem", async () => {
  // výsledek: [došla zpráva o novém výpadku, došla zpráva, že starý skončil] (zprávy jednoho běhu jsou v jednom e-mailu)
  const scenario = async (before, after) => {
    const h = await harness([ADDR]);
    await h.run(withOutages(...before));
    await h.run(withOutages(...before));
    h.mails.length = 0;
    await h.run(withOutages(...after));
    const text = h.mails.map((m) => m.text).join("\n");
    return [/hlásí přerušení dodávky/.test(text), /Výpadek už není v přehledu/.test(text)];
  };
  assert.deepEqual(await scenario([heatOut("vecr:a")], [heatOut("vecr:b")]), [false, false], "stejný začátek = totéž");
  assert.deepEqual(await scenario([heatOut("vecr:a")], [heatOut("vecr:b", { start: "2026-12-15T08:00" })]), [true, true], "jiný začátek: starý skončil, nový začal");
  assert.deepEqual(await scenario([heatOut("vecr:a")], [heatOut("pte:b", { provider: "pte", src: "pte" })]), [true, true], "jiný zdroj se nepárují");
  assert.deepEqual(await scenario([heatOut("vecr:a")], [heatOut("pre:b", { provider: "pre", src: "pre", utility: "elektrina" })]), [true, true], "jiná služba");
  assert.deepEqual(await scenario([heatOut("vecr:a")], [heatOut("vecr:b", { utility: "elektrina" })]), [true, true], "stejný zdroj a začátek, ale jiná služba");
  assert.deepEqual(await scenario([heatOut("vecr:a"), heatOut("vecr:a2")], [heatOut("vecr:b")]), [true, true], "nejednoznačné = žádné spojování");
  assert.deepEqual(await scenario([heatOut("vecr:a", { start: null })], [heatOut("vecr:b", { start: null })]), [true, true], "bez začátku se nepáruje");
  assert.deepEqual(await scenario([heatOut("vecr:a")], [heatOut("vecr:a"), heatOut("vecr:b")]), [true, false], "první trvá, takže druhé uid je skutečně další výpadek");
  assert.deepEqual(await scenario([heatOut("vecr:a")], [heatOut("vecr:a"), heatOut("vecr:b", { start: "2026-12-14T09:00" })]), [true, false], "druhý výpadek s jiným začátkem se hlásí");
});

test("starý tvar stavu a nový odběr: jen uložit výchozí stav; nepotvrzené a smazané odběry se ze stavů uklidí", async () => {
  const { STATE_V } = await import("../src/notify.js");
  const p1 = ev({ id: "p1", hlasenka: 5, kind: "planovana", start: "2099-12-02T08:00", end: "2099-12-02T15:00" });
  for (const prev of [{ v: STATE_V - 1, running: null, planned: [], tankers: [], util: {} }, { running: null, planned: [], tankers: [], util: {} }, { v: undefined }, { v: "2" }]) {
    const h = await harness([sub], { s1: prev });
    const r = await h.run(live([p1, ev()]));
    assert.deepEqual(h.sent, [], JSON.stringify(prev));
    assert.equal(r.wrote, 1);
    assert.equal(h.store._states.s1.v, STATE_V);
    assert.ok(h.store._states.s1.running, "uložený je současný stav (výpadek už běží)");
    // a příští běh už se stavem pracuje: stejná data = nic, změna = zpráva
    await h.run(live([p1, ev()]));
    assert.deepEqual(h.sent, []);
    await h.run(live([p1]));
    assert.deepEqual(h.sent, ["Voda by měla téct: Bellušova 50"]);
  }
  // odběr bez stavu: výchozí stav, žádná zpráva
  const h2 = await harness([sub]);
  const r2 = await h2.run(live([ev()]));
  assert.deepEqual([h2.sent, r2.wrote, r2.sent], [[], 1, 0]);
  // nepotvrzený odběr a jiný kanál než e-mail se neřeší a jejich stavy se smažou
  const { memoryStore } = await import("../src/store.js");
  const { runNotifications } = await import("../src/notify.js");
  const store = memoryStore([asEmail({ ...sub, id: "ok" }), { ...asEmail({ ...sub, id: "nepot" }), confirmed: false }], { nepot: { v: STATE_V }, zrusen: { v: STATE_V } });
  const env = { MAIL_FROM: "a <a@b.cz>", EMAIL: { send: async () => ({}) } };
  const r = await runNotifications(env, live([]), () => {}, store);
  assert.deepEqual(Object.keys(store._states).sort(), ["ok"]);
  assert.equal(r.subs, 2);
  assert.equal(r.wrote, 1 + 2, "uložený nový stav + dva smazané");
});

test("rozpočet požadavků: přesné hranice a pořadí; nulový rozpočet neodešle nic, nic se neztratí", async () => {
  const subs = ["s1", "s2", "s3"].map((id) => ({ ...sub, id }));
  const mk = async () => {
    const h = await harness(subs);
    await h.run(live([]));
    return h;
  };
  const d = live([ev()]);
  const h0 = await mk();
  const r0 = await h0.run(d, { budget: 0 });
  assert.deepEqual([r0.sent, r0.deferred, h0.sent.length], [0, 3, 0]);
  assert.equal(r0.wrote, 0, "nic se neuložilo – zprávy zůstávají k odeslání");
  const h2 = await mk();
  const r2 = await h2.run(d, { budget: 2 });
  assert.deepEqual([r2.sent, r2.deferred, h2.sent.length], [2, 1, 2]);
  assert.deepEqual(Object.keys(h2.store._states).filter((id) => h2.store._states[id].running).sort(), ["s1", "s2"], "stav posunut jen odběrům, kterým zpráva odešla");
  const r2b = await h2.run(d, { budget: 1 });
  assert.deepEqual([r2b.sent, r2b.deferred], [1, undefined]);
  assert.equal(h2.sent.length, 3);
  const r2c = await h2.run(d, { budget: 5 });
  assert.deepEqual([r2c.sent, h2.sent.length], [0, 3]);
  const h3 = await mk();
  const r3 = await h3.run(d, { budget: 3 });
  assert.deepEqual([r3.sent, r3.deferred], [3, undefined], "rozpočet přesně na všechny");
  // odběr s dvěma zprávami (výpadek + cisterna) se do e-mailu sloučí, takže stojí jeden požadavek
  const h4 = await harness([sub]);
  await h4.run(live([]));
  const r4 = await h4.run({ ...data([ev()], [tanker()]), sources: { events: { ok: true }, havarie: { ok: true } } }, { budget: 1 });
  assert.deepEqual([r4.sent, r4.deferred, h4.sent.length], [1, undefined, 1]);
  assert.match(h4.mails[0].text, /Hábova 1518\/26/);
});

test("nenačtený dílčí zdroj: ukončení a nová hlášení se přebírají z minula jen pro ten zdroj", async () => {
  const mk = () => ({ scvk: ev({ id: "a", zdroj: "SCVK", hlasenka: 77 }), pvk: ev({ id: "b", hlasenka: 78 }), plan: ev({ id: "p", zdroj: "SCVK", hlasenka: 79, kind: "planovana", start: "2099-12-02T08:00", end: "2099-12-02T15:00" }) });
  // 1) SčVK nejde a výpadek skončil u PVK: „voda teče“ se neposílá jen pro SčVK; výpadek PVK skončil
  {
    const h = await harness([sub]);
    const { scvk, pvk } = mk();
    await h.run(live([]));
    await h.run(live([pvk]));
    h.sent.length = 0;
    await h.run(live([], { failed: ["SCVK"] }));
    assert.deepEqual(h.sent, ["Voda by měla téct: Bellušova 50"], "výpadek PVK skončil, SčVK se netýká");
    void scvk;
  }
  // 2) výpadek SčVK trvá a zdroj nejde: stav drží, žádná zpráva; teprve po jeho návratu bez výpadku „voda teče“
  {
    const h = await harness([sub]);
    const { scvk } = mk();
    await h.run(live([]));
    await h.run(live([scvk]));
    h.sent.length = 0;
    await h.run(live([], { failed: ["SCVK"] }));
    await h.run(live([], { failed: ["SCVK"] }));
    assert.deepEqual(h.sent, []);
    assert.ok(h.store._states.s1.running, "výpadek zůstává v uloženém stavu");
    await h.run(live([]));
    assert.deepEqual(h.sent, ["Voda by měla téct: Bellušova 50"]);
  }
  // 3) plánovaná výluka SčVK se při výpadku zdroje nezapomene a po návratu se neohlásí podruhé; zrušená se po návratu ztratí bez zprávy o výpadku
  {
    const h = await harness([sub]);
    const { plan } = mk();
    await h.run(live([]));
    await h.run(live([plan]));
    assert.equal(h.sent.length, 1);
    await h.run(live([], { failed: ["SCVK"] }));
    assert.equal(h.store._states.s1.planned.length, 1, "výluka zůstala ve stavu");
    await h.run(live([plan]));
    assert.equal(h.sent.length, 1, "nová výluka se nehlásí");
  }
  // 3b) plánovaná výluka PVK zmizela (zrušena), selhal jen SčVK: zrušená se nepřebírá; výluka přítomná v datech se nezdvojí
  {
    const h = await harness([sub]);
    const { plan } = mk();
    const pvkPlan = { ...plan, id: "pp", zdroj: undefined, hlasenka: 80 };
    await h.run(live([]));
    await h.run(live([plan, pvkPlan]));
    assert.equal(h.store._states.s1.planned.length, 2);
    await h.run(live([plan], { failed: ["SCVK"] })); // výluka PVK je pryč, SčVK nejde (ale jeho výluka je v datech převzatá)
    assert.deepEqual(h.store._states.s1.planned.map((x) => x.id), ["h79"], "ani ztracená PVK výluka, ani zdvojená SčVK");
    await h.run(live([], { failed: ["SCVK"] }));
    assert.deepEqual(h.store._states.s1.planned.map((x) => x.id), ["h79"], "výluka nenačteného zdroje zůstává");
    await h.run(live([]));
    assert.deepEqual(h.store._states.s1.planned, [], "po návratu zdroje bez výluky zmizí");
  }
  // 4) selhal jiný zdroj než ten, z něhož výpadek je: výpadek skončil doopravdy
  {
    const h = await harness([sub]);
    const { scvk } = mk();
    await h.run(live([]));
    await h.run(live([scvk]));
    h.sent.length = 0;
    await h.run(live([], { failed: ["VP"] }));
    assert.deepEqual(h.sent, ["Voda by měla téct: Bellušova 50"]);
  }
});

test("nedostupné zdroje: mapa vodáren zmrazí všechnu vodu, přehled PVK jen vodu PVK, elektřina a teplo se hlásí vždy", async () => {
  const pre = { uid: "pre:x", provider: "pre", src: "pre", utility: "elektrina", kind: "porucha", status: "probiha", obec: "Praha", start: "2026-12-14T08:00", endEst: "2099-12-14T14:00", lat: 50.04107, lon: 14.32321, addresses: [{ s: "Bellušova", cp: "1805", lat: 50.04107, lon: 14.32321 }] };
  const sources = (events, havarie) => ({ events, havarie });
  const noWater = (src, extra = {}) => ({ events: [], havarie: [], sources: src, extra: { outages: [], meta: {}, ...extra } });
  const mapDown = sources({ ok: false }, { ok: true });
  const pvkDown = sources({ ok: true }, { ok: false });
  const archived = sources({ ok: true, archived: true }, { ok: true });
  const allUp = sources({ ok: true }, { ok: true });
  const cases = [
    ["mapa vodáren nejde, PVK výpadek", mapDown, undefined, false],
    ["mapa vodáren nejde, výpadek jiné vodárny", mapDown, "SVAS", false],
    ["přehled PVK nejde, výpadek PVK", pvkDown, undefined, false],
    ["přehled PVK nejde, výpadek jiné vodárny (ten skončil doopravdy)", pvkDown, "SVAS", true],
    ["data jen ze zálohy (archived), výpadek PVK", archived, undefined, false],
    ["vše jde, výpadek skončil", allUp, undefined, true],
  ];
  for (const [name, src, zdroj, expectBack] of cases) {
    const h = await harness([ADDR]);
    await h.run(live([ev(zdroj ? { zdroj } : {})]));
    h.sent.length = 0;
    await h.run(noWater(src));
    assert.equal(h.sent.some((x) => /Voda by měla téct/.test(x)), expectBack, `${name}: ${h.sent}`);
  }
  // elektřina se ohlásí i bez vodních zdrojů a podruhé už ne
  const h = await harness([ADDR]);
  await h.run(noWater(mapDown, { outages: [], meta: { pre: { ok: true } } }));
  await h.run(noWater(mapDown, { outages: [pre], meta: { pre: { ok: true } } }));
  assert.equal(h.sent.length, 1);
  assert.match(h.sent[0], /Bez proudu: Bellušova 50/);
  await h.run(noWater(mapDown, { outages: [pre], meta: { pre: { ok: true } } }));
  assert.equal(h.sent.length, 1);
  // ukončení: zdroj elektřiny běží a výpadek v seznamu už není
  await h.run(noWater(mapDown, { outages: [], meta: { pre: { ok: true } } }));
  assert.equal(h.sent.length, 2);
  assert.match(h.sent[1], /Proud by měl být zpět/);
});
