// ČEVAK – oznámení v záhlaví stránek obcí (ADR 0052): čtení záhlaví, čas a platnost, střídání obcí, loader.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cevakPerex, parseCevakNotice, cevakStatus, cevakDue, loadCevakWeb, townOfAddress, CEVAK_OBEC_URL, CEVAK_EVERY, SOURCES } from "../src/sources.js";
import { CEVAK_OBCE, CEVAK_VETSI } from "../src/cevak-obce.js";
import { AI_SOURCES } from "../src/ai-extract.js";

const fx = (n) => fs.readFileSync(new URL(`./fixtures/${n}.html`, import.meta.url), "utf8");
const VIMPERK = fx("cevak-vimperk");
const HDVORISTE = fx("cevak-hdvoriste");
const CB = fx("cevak-cb");
const perexPage = (inner) => `<html><h1 class="page-headline__title">X</h1><p class="page-headline__perex page-headline__perex--without-indent">${inner}</div>`;

test("cevakPerex: oznámení ze záhlaví, prázdné záhlaví = \"\", stránka bez záhlaví = null", () => {
  const v = cevakPerex(VIMPERK);
  assert.equal(v.title, "Upozornění pro obyvatele Mírové ulice ve Vimperku");
  assert.match(v.text, /^23\.12\. 8\.55 Upozornění pro obyvatele Mírové ulice ve Vimperku Vážení odběratelé, z důvodu opravy havárie/);
  assert.match(v.text, /č\.p\. 407 až 410 a také 421 až 429/);
  assert.ok(!/<|&nbsp;/.test(v.text));
  assert.deepEqual(cevakPerex(CB), { title: "", text: "" });
  assert.equal(cevakPerex("<html><h1>Změna webu</h1></html>"), null);
  assert.equal(cevakPerex(""), null);
});

test("Vimperk 23. 12.: porucha od zveřejnění, konec podle „nepotrvá déle než tři hodiny“, po konci nic", () => {
  const [o] = parseCevakNotice(VIMPERK, [404926, "Vimperk"], "2026-12-23T09:30");
  assert.equal(o.uid.startsWith("cevakweb:404926:"), true);
  assert.equal(o.provider, "cevak");
  assert.equal(o.src, "cevakweb");
  assert.equal(o.utility, "voda");
  assert.equal(o.kind, "porucha");
  assert.equal(o.status, "probiha");
  assert.equal(o.start, "2026-12-23T08:55");
  assert.equal(o.endEst, "2026-12-23T11:55");
  assert.equal(o.obec, "Vimperk");
  assert.equal(o.place, "Vimperk");
  assert.equal(o.sourceUrl, CEVAK_OBEC_URL(404926));
  assert.equal(o.geoQuery, "Vimperk");
  assert.equal(o.cevakId, 404926);
  assert.ok(o.description.length <= 701);
  assert.deepEqual(parseCevakNotice(VIMPERK, [404926, "Vimperk"], "2026-12-23T11:56"), []);
  assert.deepEqual(parseCevakNotice(VIMPERK, [404926, "Vimperk"], "2026-12-31T19:00"), []);
  // stejný text = stejné uid (oznámení se nezdvojí), jiný text = nové
  assert.equal(parseCevakNotice(VIMPERK, [404926, "Vimperk"], "2026-12-23T10:00")[0].uid, o.uid);
});

test("Horní Dvořiště: mangan = zákal, platí dokud visí (týdny), převzatý jen 7 h, starší než 60 dní ne", () => {
  const [o] = parseCevakNotice(HDVORISTE, [42901, "Horní Dvořiště"], "2026-12-31T19:00");
  assert.equal(o.kind, "zakal");
  assert.equal(o.status, "probiha");
  assert.equal(o.start, "2026-12-17T00:00");
  assert.equal(o.endEst, null);
  assert.equal(o.seenAt, "2026-12-31T19:00");
  assert.equal(cevakStatus(o, "2027-01-01T01:59"), "probiha");
  assert.equal(cevakStatus(o, "2027-01-01T02:00"), null, "7 h bez nového přečtení");
  assert.deepEqual(parseCevakNotice(HDVORISTE, [42901, "Horní Dvořiště"], "2027-02-16T00:00"), [], "60 dní od zveřejnění");
});

test("termín v textu: plánovaná odstávka s datem a časem, rok podle dneška, přes půlnoc", () => {
  const page = perexPage("<p>28.12. 10.15</p><p><strong>Odstávka vody v Lipce</strong></p><p>Z důvodu výměny šoupěte dojde dne 5. 1. 2027 od 8:00 do 14:00 hod. k přerušení dodávky vody v ulici Lesní.</p>");
  const [o] = parseCevakNotice(page, [65552, "Vimperk", "Lipka"], "2026-12-30T12:00");
  assert.equal(o.kind, "planovana");
  assert.equal(o.status, "planovana");
  assert.equal(o.start, "2027-01-05T08:00");
  assert.equal(o.endEst, "2027-01-05T14:00");
  assert.equal(o.place, "Vimperk – Lipka");
  assert.equal(o.obec, "Vimperk");
  assert.equal(o.published, "2026-12-28T10:15");
  assert.equal(parseCevakNotice(page, [1, "X"], "2027-01-05T09:00")[0].status, "probiha");
  assert.deepEqual(parseCevakNotice(page, [1, "X"], "2027-01-05T14:00"), []);
  // bez roku v termínu, přes půlnoc
  const night = perexPage("<p>2.1. 9.00</p><p>Plánovaná oprava řadu 7.1. v době od 22 do 4 hod., bez vody ulice Pražská.</p>");
  const [n] = parseCevakNotice(night, [1, "X"], "2027-01-02T10:00");
  assert.deepEqual([n.start, n.endEst, n.kind], ["2027-01-07T22:00", "2027-01-08T04:00", "planovana"]);
  // datum zveřejnění bez roku čtené v lednu: prosinec = loni
  const old = perexPage("<p>30.12. 7.40</p><p>Havárie vodovodu, přerušení dodávky vody, potrvá cca 4 hodiny.</p>");
  const [h] = parseCevakNotice(old, [1, "X"], "2026-12-30T09:00");
  assert.deepEqual([h.start, h.endEst, h.kind], ["2026-12-30T07:40", "2026-12-30T11:40", "porucha"]);
  assert.deepEqual(parseCevakNotice(old, [1, "X"], "2027-01-02T09:00"), [], "30. 12. z loňska, dávno skončilo");
});

test("porucha bez odhadu konce platí 12 h od zveřejnění; text bez výpadku a bez data se nebere; PII se skryje", () => {
  const p = perexPage("<p>30.12. 6.00</p><p>Havárie vodovodního řadu v Husově ulici, přerušení dodávky vody. Informace: tel. 777 123 456.</p>");
  const [o] = parseCevakNotice(p, [1, "X"], "2026-12-30T17:59");
  assert.equal(o.endEst, null);
  assert.equal(o.status, "probiha");
  assert.ok(!o.description.includes("777 123 456"));
  assert.deepEqual(parseCevakNotice(p, [1, "X"], "2026-12-30T18:00"), []);
  assert.deepEqual(parseCevakNotice(perexPage("<p>20.12.</p><p>Přejeme krásné Vánoce a šťastný nový rok.</p>"), [1, "X"], "2026-12-21T10:00"), []);
  assert.deepEqual(parseCevakNotice(perexPage("<p>Havárie vodovodu, přerušení dodávky vody.</p>"), [1, "X"], "2026-12-21T10:00"), [], "bez data nevíme, jestli platí");
  assert.equal(parseCevakNotice("<html></html>", [1, "X"], "2026-12-21T10:00"), null);
});

test("cevakDue: hlídané každý 3. běh, větší města za hodinu, ostatní za 6 h; každá obec v cyklu právě jednou", () => {
  const w = new Set(["Vimperk"]);
  const count = new Map();
  for (let s = 0; s < 60; s++) for (const e of cevakDue(s, w, CEVAK_OBCE, 99)) count.set(e[0], (count.get(e[0]) || 0) + 1);
  for (const [id, obec] of CEVAK_OBCE) {
    const want = obec === "Vimperk" ? 20 : CEVAK_VETSI.has(obec) ? 6 : 1;
    assert.equal(count.get(id), want, `${obec} ${id}`);
  }
  const perRun = Array.from({ length: 60 }, (_, s) => cevakDue(s).length);
  assert.ok(Math.max(...perRun) <= 14);
  assert.ok(perRun.reduce((a, b) => a + b) >= CEVAK_OBCE.length, "za 6 h se vystřídají všechny");
  assert.deepEqual(cevakDue(-1).length > 0, true, "záporný slot nespadne");
  assert.equal(CEVAK_EVERY, 6);
  const src = SOURCES.find((s) => s.key === "cevakweb");
  assert.equal(src.every, CEVAK_EVERY);
  assert.equal(src.offset % 2, 0, "cron běží v sudé minuty");
  assert.ok(AI_SOURCES.has("cevakweb"), "ulice z textu doplní AI");
  assert.ok(CEVAK_OBCE.some(([id, o]) => id === 404926 && o === "Vimperk"));
  assert.ok(CEVAK_OBCE.filter(([, o]) => o === "Prachatice").length >= 5, "obec bez vlastní stránky všemi částmi");
  assert.equal(new Set(CEVAK_OBCE.map((e) => e[0])).size, CEVAK_OBCE.length);
});

test("termín bez roku zveřejněný v prosinci patří do příštího roku", () => {
  const html = perexPage("Odstávka 28.12. 9.00 Dne 5.1. od 8 do 12 hod. bude plánovaně přerušena dodávka vody.");
  const [o] = parseCevakNotice(html, [1, "Obec"], "2026-12-28T10:00");
  assert.equal(o.start, "2027-01-05T08:00");
  assert.equal(o.endEst, "2027-01-05T12:00");
  assert.equal(o.status, "planovana");
  // totéž oznámení čtené už v lednu
  assert.equal(parseCevakNotice(html, [1, "Obec"], "2027-01-02T10:00")[0].start, "2027-01-05T08:00");
});

test("poloha oznámení: střed oblasti je [lat, lon], obec se najde v RÚIAN", async (t) => {
  const { locateByQuery } = await import("../src/sources.js");
  const list = parseCevakNotice(HDVORISTE, [42901, "Horní Dvořiště"], "2026-12-31T19:00");
  assert.deepEqual(list[0].geoNear, [49.1, 14.2]);
  const c = [{ address: "Horní Dvořiště", score: 100, location: { y: 48.605, x: 14.403 }, attributes: { Type: "Obec" } }];
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ candidates: c })));
  const [o] = await locateByQuery(list, [], 6);
  assert.deepEqual([o.lat, o.lon], [48.605, 14.403]);
  assert.ok(!o.geoMiss);
});

test("loadCevakWeb: čte jen začátek stránek obcí na řadě, převezme platná oznámení ostatních, celé selhání = chyba", async () => {
  const nowLocal = "2026-12-23T09:30";
  const slot = 6;
  const now = slot * CEVAK_EVERY * 60000 + 1000;
  const due = cevakDue(slot, new Set(["Vimperk"]));
  assert.ok(due.some((e) => e[1] === "Vimperk"));
  const calls = [];
  const fetcher = async (url, opts) => {
    calls.push({ url, opts });
    return url.endsWith("=404926") ? VIMPERK : CB;
  };
  const prevOk = { uid: "cevakweb:1:a", cevakId: 999999, kind: "porucha", start: "2026-12-23T07:00", endEst: null, status: "probiha", obec: "Jinde", lat: 49, lon: 14, geoQuery: "Jinde" };
  const prevOld = { ...prevOk, uid: "cevakweb:1:b", start: "2026-12-22T07:00" };
  const prevSame = { ...prevOk, uid: "cevakweb:404926:stare", cevakId: 404926 }; // obec přečtená teď – starý text se nepřevezme
  const ctx = { watchTowns: ["Vimperk"], prev: { cevakweb: [prevOk, prevOld, prevSame] }, geo: { left: 0 } };
  const list = await loadCevakWeb(ctx, { now, fetcher, nowLocal });
  assert.equal(calls.length, due.length);
  assert.ok(calls.every((c) => c.opts.maxBytes <= 96 * 1024 && c.opts.until.test('<p class="page-headline__perex">x</div>')));
  assert.deepEqual(list.map((o) => o.uid).sort(), ["cevakweb:1:a", parseCevakNotice(VIMPERK, [404926, "Vimperk"], nowLocal)[0].uid].sort());
  // část obcí nejde: ostatní stačí
  const half = await loadCevakWeb(ctx, { now, nowLocal, fetcher: async (url) => (url.endsWith("=404926") ? VIMPERK : Promise.reject(new Error("timeout"))) });
  assert.ok(half.some((o) => o.cevakId === 404926));
  // nejde nic / změna webu
  await assert.rejects(loadCevakWeb(ctx, { now, nowLocal, fetcher: async () => Promise.reject(new Error("HTTP 503")) }), /ČEVAK: HTTP 503/);
  await assert.rejects(loadCevakWeb(ctx, { now, nowLocal, fetcher: async () => "<html>nový web</html>" }), /bez záhlaví/);
});

test("townOfAddress: obec z plné adresy odběru", () => {
  assert.equal(townOfAddress("Mírová 407, Vimperk II, 38501 Vimperk"), "Vimperk");
  assert.equal(townOfAddress("Dykova 10, Praha"), "Praha");
  assert.equal(townOfAddress("Staré Splavy č.ev. 211, 47163 Doksy"), "Doksy");
  assert.equal(townOfAddress("Bellušova 1867/50, Stodůlky, 155 00 Praha 5"), "Praha");
  assert.equal(townOfAddress(""), null);
  assert.equal(townOfAddress(null), null);
});
