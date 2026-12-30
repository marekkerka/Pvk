// Posílení testů po mutační kontrole (desky, ENTSO-E): přesné hodnoty, hranice a větve, které původní testy nehlídaly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { refreshDesky, loadDeskyOutages, deskyDue, DESKY_PER_RUN, PDF_PER_RUN, LLM_PER_RUN, SCAN_PER_RUN } from "../src/desky.js";
import { hashKey } from "../src/sources.js";

const fx = (f) => readFileSync(new URL(`./fixtures/desky/${f}`, import.meta.url), "utf8");
const NOW = new Date("2026-12-02T10:00:00Z");
const item = (title, url, vyveseno = "2026-11-20") => ({ název: { cs: title }, vyvěšení: { datum: vyveseno }, dokument: [{ url }] });
const boardJson = (...items) => JSON.stringify({ informace: items });
const EL = "Oznámení o přerušení dodávky elektrické energie";
async function kit() {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  assert.ok(db, "node:sqlite je k dispozici");
  return { db, env: { DB: db, AI: {} } };
}
const rows = async (db, where = "1=1") => (await db.prepare(`SELECT url, kind, data, note, at FROM desky WHERE ${where} ORDER BY url`).all()).results;

test("refreshDesky: bez DB nebo AI nic nedělá", async () => {
  const { db } = await kit();
  for (const env of [{}, { DB: db }, { AI: {} }]) assert.deepEqual(await refreshDesky(env, { now: NOW, boards: ["https://a.cz/d"], htmlBoards: [], fetcher: async () => assert.fail("bez stahování") }), { skipped: "bez DB nebo AI" });
});

test("refreshDesky: chyby desek, ZIP, prázdný export, limity stahování, stav pro /desky-stav", async () => {
  const { db, env } = await kit();
  const opts = {};
  const boards = ["https://ok.cz/d", "http://zip.cz/d", "https://empty.cz/d", "https://err.cz/d", "https://eud-vis.praha.eu/d", "https://err2.cz/d", "https://err3.cz/d", "https://err4.cz/d"];
  const fetcher = async (u, o) => {
    opts[u] = o;
    if (u === "https://ok.cz/d") return boardJson(item(EL, "https://ok.cz/a.pdf"));
    if (u === "http://zip.cz/d") return "PK\u0003\u0004zip";
    if (u === "https://empty.cz/d" || u.includes("praha")) return "  \n";
    throw new Error(`HTTP 500 ${"x".repeat(200)}`);
  };
  const r = await refreshDesky(env, { now: NOW, boards, htmlBoards: [], fetcher, text: async () => "" });
  assert.deepEqual([r.boards, r.boardErrors, r.htmlBoards, r.htmlErrors, r.notices, r.new], [8, 5, 0, 0, 1, 1]);
  assert.equal(r.errors.length, 3, "nejvýš 3 chyby ve výsledku");
  assert.equal(r.errors[0], "zip.cz: ZIP");
  assert.equal(r.errors[1], `err.cz: HTTP 500 ${"x".repeat(50 - "HTTP 500 ".length)}`, "chyba se zkrátí na 50 znaků");
  assert.equal(opts["https://eud-vis.praha.eu/d"].timeoutMs, 60000, "Praha má delší limit");
  assert.equal(opts["https://ok.cz/d"].timeoutMs, 20000);
  assert.match(opts["https://ok.cz/d"].accept, /json/);
  const stav = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'deskyStav'").first()).v);
  assert.deepEqual(stav["https://ok.cz/d"], { at: NOW.toISOString(), ok: 1, n: 1 });
  assert.deepEqual(stav["http://zip.cz/d"], { at: NOW.toISOString(), ok: 0, err: "ZIP" });
  assert.deepEqual(stav["https://err.cz/d"], { at: NOW.toISOString(), ok: 0, err: `HTTP 500 ${"x".repeat(111)}` }, "v stavu 120 znaků");
  assert.equal(stav["https://empty.cz/d"], undefined, "prázdný export není chyba a stav se nezapisuje");
  assert.equal(stav["https://eud-vis.praha.eu/d"], undefined);
  // desky, které nejsou v seznamech, se ze stavu při dalším zápisu zahodí (jen ta stažená v tomto běhu zůstane)
  await refreshDesky(env, { now: NOW, boards: ["https://ok.cz/d"], htmlBoards: [], fetcher, text: async () => "" });
  assert.deepEqual(Object.keys(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'deskyStav'").first()).v)), ["https://ok.cz/d"]);
});

test("refreshDesky: HTML desky – souběžně nejvýš 6, chyba desky se zapíše do stavu a počtu, stav nese počet oznámení", async () => {
  const { db, env } = await kit();
  const list = Array.from({ length: 8 }, (_, i) => ({ u: `https://o${i}.cz/ud`, obec: `O${i}` }));
  let running = 0;
  let peak = 0;
  const page = `<table><tr><td><a href="/d1">${EL} č. 1</a></td><td>Vyvěšeno: 20.11.2026</td></tr></table>`;
  const fetcher = async (u) => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, 15));
    running--;
    if (u.startsWith("https://o7.")) throw new Error("HTTP 403 zakázáno");
    return page;
  };
  const r = await refreshDesky(env, { now: NOW, boards: [], htmlBoards: list, fetcher, text: async () => "" });
  assert.equal(peak, 6, "HTML desky se stahují po 6");
  assert.deepEqual([r.htmlBoards, r.htmlErrors, r.boardErrors, r.errors], [8, 1, 0, ["o7.cz: HTTP 403 zakázáno"]]);
  const stav = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'deskyStav'").first()).v);
  assert.deepEqual(stav["https://o0.cz/ud"], { at: NOW.toISOString(), ok: 1, n: 1 });
  assert.deepEqual(stav["https://o7.cz/ud"], { at: NOW.toISOString(), ok: 0, err: "HTTP 403 zakázáno" });
  assert.equal((await db.prepare("SELECT COUNT(*) n FROM meta WHERE k LIKE 'deskyHtml:%'").first()).n, 7, "výchozí stav se pamatuje jen u desek, které se stáhly");
});

test("refreshDesky: nejvýš PDF_PER_RUN nových PDF za běh, nová oznámení před opakovanými, poznámky podle druhu textu", async () => {
  const { db, env } = await kit();
  const urls = (n) => Array.from({ length: n }, (_, i) => `https://o.cz/${i}.pdf`);
  const board = boardJson(...urls(5).map((u, i) => item(`${EL} č. ${i}`, u, "2026-11-20")));
  const called = [];
  const r = await refreshDesky(env, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => board, text: async (_e, u) => (called.push(u), "") });
  assert.equal(PDF_PER_RUN, 3);
  assert.deepEqual([r.notices, r.new, r.parsed, r.failed, called.length], [5, 5, 0, 0, 3]);
  assert.equal((await rows(db)).length, 3);
  assert.ok((await rows(db)).every((x) => x.note === "prázdný text (sken?)" && x.data === null && x.kind === "el"));
  // další běh: zbylé dvě
  called.length = 0;
  const r2 = await refreshDesky(env, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => board, text: async (_e, u) => (called.push(u), "") });
  assert.deepEqual([r2.new, called.length, (await rows(db)).length], [2, 2, 5]);
  // opakované (chyba) čekají za novými
  const { db: db2, env: env2 } = await kit();
  const old = urls(3);
  for (const u of old) await db2.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'b', ?, 't', 'v', 'el', NULL, 'chyba (1/3): x', '2026-12-01T00:00:00Z')").bind(hashKey(u), u).run();
  const fresh = "https://o.cz/nove.pdf";
  const seen = [];
  await refreshDesky(env2, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => boardJson(...old.map((u) => item(EL, u)), item(EL, fresh)), text: async (_e, u) => (seen.push(u), "") });
  assert.equal(seen.length, 3);
  assert.ok(seen.includes(fresh), "nové oznámení nesmí vypadnout za opakované");
  // řádek s daty a poznámkou „chyba“ se neopakuje
  const { db: db3, env: env3 } = await kit();
  await db3.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'b', 'https://o.cz/a.pdf', 't', 'v', 'el', '[]', 'chyba (1/3): x', '2026-12-01T00:00:00Z')").bind(hashKey("https://o.cz/a.pdf")).run();
  const r3 = await refreshDesky(env3, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => boardJson(item(EL, "https://o.cz/a.pdf")), text: async () => assert.fail("už má data") });
  assert.equal(r3.new, 0);
});

test("refreshDesky: plyn = jen vzorek textu bez e-mailů, nerozpoznaný text se uloží zkrácený, neúplné oznámení s číslem má „bez adres“", async () => {
  const { db, env } = await kit();
  env.AI = { run: async () => { throw new Error("model nedostupný"); } };
  const long = (s) => `${s} ${"slovo ".repeat(600)}`;
  const board = boardJson(
    item("Oznámení o přerušení dodávky plynu", "https://o.cz/plyn.pdf"),
    item(`${EL} A`, "https://o.cz/dlouhy.pdf"),
    item(`${EL} B`, "https://o.cz/kratky.pdf"),
  );
  const texts = {
    "https://o.cz/plyn.pdf": long("Kontakt: novak@example.cz tel. 777 123 456 plyn"),
    "https://o.cz/dlouhy.pdf": long("Nějaký dopis bez čísla odstávky"),
    "https://o.cz/kratky.pdf": "Krátký   text\n\n  bez čísla",
  };
  const r = await refreshDesky(env, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => board, text: async (_e, u) => texts[u] });
  assert.deepEqual([r.parsed, r.failed, r.llm], [0, 0, 1], "plyn není chyba; LLM jen u dlouhého textu (> 80 znaků), ne u krátkého ani u plynu");
  const by = Object.fromEntries((await rows(db)).map((x) => [x.url.slice("https://o.cz/".length), x]));
  assert.equal(by["plyn.pdf"].kind, "plyn");
  assert.equal(by["plyn.pdf"].data, null);
  assert.ok(by["plyn.pdf"].note.startsWith("plyn – vzorek: Kontakt:"));
  assert.ok(!/novak@|777 123/.test(by["plyn.pdf"].note), "bez e-mailu a telefonu");
  assert.ok(by["plyn.pdf"].note.length > 2300 && by["plyn.pdf"].note.length <= "plyn – vzorek: ".length + 2500, `vzorek nejvýš 2500 znaků (${by["plyn.pdf"].note.length})`);
  assert.equal(by["dlouhy.pdf"].note.length, 600, "nerozpoznaný text se uloží do 600 znaků");
  assert.ok(by["dlouhy.pdf"].note.startsWith("Nějaký dopis bez čísla odstávky slovo slovo"));
  assert.equal(by["kratky.pdf"].note, "Krátký text bez čísla", "bílé znaky se sloučí");
  // rozpoznané číslo a termín, ale bez adres: uloží se text pro ladění (do 2500 znaků)
  const { db: db2, env: env2 } = await kit();
  env2.AI = { run: async () => { throw new Error("model nedostupný"); } };
  const odd = `UPOZORNĚNÍ na odstávku elektřiny č. 110061131564\ndne 9. 12. 2026 od 7:30 do 14:30 hodin\n${"vata ".repeat(700)}`;
  const r2 = await refreshDesky(env2, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => boardJson(item(EL, "https://o.cz/x.pdf")), text: async () => odd });
  assert.deepEqual([r2.parsed, r2.llm], [1, 1]);
  const [x] = await rows(db2);
  assert.ok(x.data && JSON.parse(x.data)[0].id === "110061131564");
  assert.ok(x.note.startsWith("bez adres: UPOZORNĚNÍ na odstávku"));
  assert.equal(x.note.length, "bez adres: ".length + 2500);
});

test("refreshDesky: LLM se použije nejvýš LLM_PER_RUN× za běh, a ne u hotové šablony nebo oznámení se známým číslem", async () => {
  const { db, env } = await kit();
  let calls = 0;
  env.AI = { run: async () => { calls++; throw new Error("x"); } };
  const odd = (id) => `UPOZORNĚNÍ na odstávku elektřiny č. ${id}\ndne 9. 12. 2026 od 7:30 do 14:30 hodin\n${"vata ".repeat(40)}`;
  const mk = (n) => boardJson(...Array.from({ length: n }, (_, i) => item(`${EL} ${i}`, `https://o.cz/${i}.pdf`)));
  const r = await refreshDesky(env, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => mk(3), text: async (_e, u) => odd(`11006113${u.match(/(\d)\.pdf/)[1]}000`) });
  assert.equal(LLM_PER_RUN, 2);
  assert.deepEqual([r.llm, calls, r.parsed], [2, 2, 3]);
  // šablona ČEZ s adresami: LLM netřeba
  const { env: env2 } = await kit();
  let c2 = 0;
  env2.AI = { run: async () => { c2++; throw new Error("x"); } };
  const r2 = await refreshDesky(env2, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => mk(1), text: async () => fx("cez-usti.txt") });
  assert.deepEqual([r2.llm, c2, r2.parsed], [0, 0, 1]);
  // zrušení: hotové i bez adres
  const { db: db3, env: env3 } = await kit();
  let c3 = 0;
  env3.AI = { run: async () => { c3++; throw new Error("x"); } };
  const cancel = boardJson(item("Oznámení o zrušení plánovaného přerušení dodávky elektrické energie č. 110061117365", "https://o.cz/z.pdf"));
  const r3 = await refreshDesky(env3, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => cancel, text: async () => fx("cez-olomouc-zrusene.txt") });
  assert.equal(c3, 0);
  assert.equal(r3.parsed, 1);
  assert.equal((await rows(db3))[0].kind, "zruseni");
});

test("loadDeskyOutages: přesná podoba výpadku EG.D, ČEZ (víc obcí a částí) a vody z titulku", async () => {
  const { db } = await kit();
  const now = new Date("2026-12-14T10:00:00Z");
  const ins = (h, kind, data, at = now.toISOString(), url = "https://x.cz/a?x=1&amp;y=2", board = "https://b.cz/d") =>
    db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, 't', 'v', ?, ?, NULL, ?)").bind(h, board, url, kind, typeof data === "string" ? data : JSON.stringify(data), at).run();
  await ins("1", "el", [{ distributor: "egd", id: "E1", start: "2026-12-14T08:00", end: "2026-12-14T16:00", towns: ["Třeboň"], area: "Lesní a okolí", addresses: [{ obec: "Třeboň", c: "Třeboň II", s: "Lesní", cp: "1122" }, { obec: "Třeboň", c: "Třeboň II", s: "Lesní", cp: "1124" }, { obec: "Třeboň", c: "Třeboň II", s: "Polní", co: "5" }] }]);
  await ins("2", "el", [{ distributor: "cezd", id: "C1", start: "2026-12-20T08:00", end: "2026-12-20T16:00", towns: ["Ostrava", "Lhota"], addresses: [{ obec: "Ostrava", s: "Hlavní", cp: "1", c: "Poruba" }, { obec: "Ostrava", s: "Vedlejší", co: "2", c: "Hrabová" }, { obec: "Lhota", s: "", ce: "7" }] }]);
  await ins("3", "voda", [{ distributor: "voda", id: "V1", start: "2026-12-14T09:00", end: "2026-12-14T12:00", towns: ["Sušice"], part: "Volšovy", area: "Havárie vodovodu v Sušici", addresses: [] }, { distributor: "voda", id: "V2", start: "2026-12-15T09:00", end: "2026-12-15T12:00", towns: [], area: "x", addresses: [] }]);
  const out = await loadDeskyOutages(db, { now });
  const base = { src: "desky", mestskaCast: null, lat: null, lon: null, relief: null, sourceUrl: "https://x.cz/a?x=1&y=2" };
  assert.deepEqual(out, [
    { ...base, uid: "egd:E1:trebon", provider: "egd", utility: "elektrina", kind: "planovana", status: "probiha", place: "Lesní, Polní · Třeboň – Třeboň II", obec: "Třeboň", castObce: "Třeboň II", streets: ["Lesní", "Polní"], addressesCount: 3,
      addresses: [{ s: "Lesní", cp: "1122", t: "Lesní 1122" }, { s: "Lesní", cp: "1124", t: "Lesní 1124" }, { s: "Polní", co: "5", t: "Polní 5" }], start: "2026-12-14T08:00", endEst: "2026-12-14T16:00", description: "Lesní a okolí", company: "EG.D" },
    { ...base, uid: "cez:C1:554821", provider: "cezd", utility: "elektrina", kind: "planovana", status: "planovana", place: "Hlavní, Vedlejší · Ostrava", obec: "Ostrava", castObce: null, streets: ["Hlavní", "Vedlejší"], addressesCount: 2,
      addresses: [{ s: "Hlavní", cp: "1", t: "Hlavní 1", c: "Poruba" }, { s: "Vedlejší", co: "2", t: "Vedlejší 2", c: "Hrabová" }], start: "2026-12-20T08:00", endEst: "2026-12-20T16:00", description: null, company: "ČEZ Distribuce" },
    { ...base, uid: "cezdesky:C1:lhota", provider: "cezd", utility: "elektrina", kind: "planovana", status: "planovana", place: "Lhota", obec: "Lhota", castObce: null, streets: [], addressesCount: 1,
      addresses: [{ s: "", ce: "7", t: "Lhota 7" }], start: "2026-12-20T08:00", endEst: "2026-12-20T16:00", description: null, company: "ČEZ Distribuce" },
    { ...base, uid: "deskyvoda:V1:susice", provider: "desky", utility: "voda", kind: "porucha", status: "probiha", place: "Sušice – Volšovy", obec: "Sušice", castObce: "Volšovy", streets: [], addressesCount: 0, addresses: [],
      start: "2026-12-14T09:00", endEst: "2026-12-14T12:00", description: "Havárie vodovodu v Sušici", company: "oznámení na úřední desce obce" },
  ]);
});

test("loadDeskyOutages: filtry – skončené (hranice), starší 45 dní, vadný JSON, zrušené, duplicity, známé ČEZ, a víc než 3 ulice", async () => {
  const { db } = await kit();
  const now = new Date("2026-12-14T10:00:00Z"); // 11:00 místně
  let h = 0;
  const ins = (kind, data, at = now.toISOString(), url = "https://x.cz/a") => db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'b', ?, 't', 'v', ?, ?, NULL, ?)").bind(`h${++h}`, url, kind, typeof data === "string" ? data : JSON.stringify(data), at).run();
  const n = (id, o = {}) => ({ distributor: "egd", id, start: "2026-12-14T08:00", end: "2026-12-14T16:00", towns: ["Třeboň"], addresses: [{ obec: "Třeboň", s: "Lesní", cp: "1" }], ...o });
  await ins("el", [n("KONEC", { end: "2026-12-14T11:00" })]); // konec přesně teď = skončeno
  await ins("el", [n("PRED", { end: "2026-12-14T11:01" })]);
  const day45 = new Date(now.getTime() - 45 * 864e5).toISOString();
  await ins("el", [n("STARE45")], day45); // přesně 45 dní: ještě ano
  await ins("el", [n("STARE46")], new Date(now.getTime() - 45 * 864e5 - 1000).toISOString());
  await ins("el", "není json {");
  await ins("el", [n("ZRUSENO")]);
  await ins("zruseni", [{ distributor: "egd", id: "ZRUSENO" }]);
  await ins("el", [n("DUP", { area: "první" })], now.toISOString(), "https://x.cz/prvni");
  await ins("el", [n("DUP", { area: "druhé" })], now.toISOString(), "https://x.cz/druhe");
  await ins("el", [n("CEZ1", { distributor: "cezd", towns: ["Ostrava"], addresses: [{ obec: "Ostrava", s: "A", cp: "1" }] })]);
  const ids = async (opts) => (await loadDeskyOutages(db, { now, ...opts })).map((o) => o.uid.split(":")[1]).sort();
  assert.deepEqual(await ids(), ["CEZ1", "DUP", "PRED", "STARE45"]);
  const dup = (await loadDeskyOutages(db, { now })).find((o) => o.uid.includes("DUP"));
  assert.equal(dup.description, "první", "při shodě čísla platí první oznámení");
  assert.equal(dup.sourceUrl, "https://x.cz/prvni");
  // známé ČEZ: staré pole čísel se ignoruje, jakmile jsou k dispozici uid; EG.D se nevynechává
  assert.deepEqual(await ids({ knownCezIds: new Set(["CEZ1", "PRED"]) }), ["DUP", "PRED", "STARE45"]);
  assert.deepEqual(await ids({ knownCezIds: new Set(["CEZ1"]), knownCezUids: new Set() }), ["CEZ1", "DUP", "PRED", "STARE45"]);
  assert.deepEqual(await ids({ knownCezUids: new Set(["cez:CEZ1:554821"]) }), ["DUP", "PRED", "STARE45"]);
  assert.deepEqual(await ids({ knownCezUids: new Set(["cez:PRED:554821"]) }), ["CEZ1", "DUP", "PRED", "STARE45"], "EG.D se podle uid nevynechává");
  assert.deepEqual(await loadDeskyOutages(null, { now }), []);
  // víc než 3 ulice = „a další“
  const { db: db2 } = await kit();
  const streets = ["A", "B", "C", "D"].map((s, i) => ({ obec: "Třeboň", s, cp: String(i + 1) }));
  const ins2 = (list) => db2.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'b', 'u', 't', 'v', 'el', ?, NULL, ?)").bind(`k${list.length}`, JSON.stringify([n(`X${list.length}`, { addresses: list })]), now.toISOString()).run();
  await ins2(streets);
  await ins2(streets.slice(0, 3));
  const by = Object.fromEntries((await loadDeskyOutages(db2, { now })).map((o) => [o.uid.split(":")[1], o]));
  assert.equal(by.X4.place, "A, B, C a další · Třeboň");
  assert.equal(by.X3.place, "A, B, C · Třeboň");
});

test("loadDeskyOutages: odběratelská trafostanice – jen „maybe“, voda: druh podle popisu a hranice začátku", async () => {
  const { db } = await kit();
  const now = new Date("2026-12-14T10:00:00Z"); // 11:00 místně
  const w = (id, area, start, extra = {}) => ({ distributor: "voda", id, start, end: "2026-12-14T23:00", towns: ["Sušice"], area, addresses: [], ...extra });
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h', 'b', 'u', 't', 'v', 'voda', ?, NULL, ?)").bind(JSON.stringify([w("A", "Porucha potrubí", "2026-12-14T11:00"), w("B", "Plánovaná oprava", "2026-12-14T11:01"), w("C", "Poruch", "2026-12-14T10:59", { part: null })]), now.toISOString()).run();
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h2', 'b', 'u', 't', 'v', 'el', ?, NULL, ?)").bind(JSON.stringify([
    { distributor: "egd", id: "T1", start: "2026-12-14T08:00", end: "2026-12-14T16:00", towns: ["Boskovice"], area: "TS 1 – vypnutí se netýká domácností", addresses: [{ obec: "Boskovice", s: "X", cp: "1" }] },
    { distributor: "egd", id: "T2", start: "2026-12-14T08:00", end: "2026-12-14T16:00", towns: ["Boskovice"], area: "TS 1 – vypnutí se týká domácností", addresses: [{ obec: "Boskovice", s: "X", cp: "2" }] },
  ]), now.toISOString()).run();
  const by = Object.fromEntries((await loadDeskyOutages(db, { now })).map((o) => [o.uid.split(":")[1], o]));
  assert.deepEqual([by.A.kind, by.A.status, by.B.kind, by.B.status, by.C.kind, by.C.status], ["porucha", "probiha", "planovana", "planovana", "porucha", "probiha"], "začátek přesně teď = probíhá");
  assert.equal(by.C.place, "Sušice", "bez části obce jen obec");
  assert.equal(by.T1.maybe, true);
  assert.equal(by.T2.maybe, undefined);
});

test("deskyDue: po 5 deskách každých 10 minut, všechny se vystřídají", () => {
  const list = Array.from({ length: 12 }, (_, i) => `d${i}`);
  assert.equal(DESKY_PER_RUN, 5);
  const at = (min) => deskyDue(new Date(min * 60000), list, 5);
  assert.deepEqual(at(0), ["d0", "d1", "d2", "d3", "d4"]);
  assert.deepEqual(at(10), ["d5", "d6", "d7", "d8", "d9"]);
  assert.deepEqual(at(20), ["d10", "d11"], "poslední kolo kratší");
  assert.deepEqual(at(30), at(0), "dokola po třech kolech");
  assert.deepEqual(at(9), at(0), "kolo se mění po 10 minutách");
  assert.deepEqual(deskyDue(new Date(0), list), list.slice(0, 5));
});

test("plantsFrom: součty výkonu, nejvyšší řádek duplicity, záporný výkon (čerpání), zdroj podle největšího bloku, pořadí a neznámé bloky", async () => {
  const { plantsFrom, PLANTS } = await import("../src/power-plants.js");
  const u = (id, name, psr, mw) => ({ id, name, psr, mw });
  const units = [
    u("N1", "", "B01", 110), // bez názvu
    u("X1", "ZZZZ_______", "B16", 150),
    u("X2", "ZZZZ__", "B16", 120), // stejný kód bloku z názvu bez podtržítek
    u("D1", "EDAL_______", "B10", 240),
    u("D1", "EDAL_______", "B10", 480), // duplicita s vyšším výkonem vyhrává
    u("A1", "EPC1_______", "B02", 500),
    u("A2", "EPC2_______", "B04", 700), // největší blok Počerad určuje zdroj
    u("A2", "EPC2_______", "B04", 600), // duplicitní řádek s nižším výkonem se zahodí
  ];
  const live = { A1: { mw: 400 }, A2: { mw: -50 }, D1: { mw: -300 }, X1: { mw: 77 }, X2: { mw: NaN } };
  const p = plantsFrom(units, live);
  assert.deepEqual(p.map((x) => [x.key, x.cs, x.en, x.lat, x.lon, x.label, x.cap, x.now, x.psr]), [
    ["pocerady", "Počerady", "Počerady", 50.428, 13.675, "b", 1200, 400, "B04"],
    ["dalesice", "Dalešice", "Dalešice", 49.124, 16.126, null, 480, 0, "B10"],
    ["unit:ZZZZ", "ZZZZ", "ZZZZ", null, null, null, 270, 77, "B16"],
    ["unit:", "", "", null, null, null, 110, null, "B01"],
  ]);
  assert.deepEqual(p[0].units, [{ id: "A1", code: "EPC1", psr: "B02", cap: 500, now: 400 }, { id: "A2", code: "EPC2", psr: "B04", cap: 700, now: -50 }]);
  assert.deepEqual(p[2].units.map((x) => [x.id, x.now]), [["X1", 77], ["X2", null]], "neplatný výkon = null, do součtu nejde");
  assert.deepEqual(plantsFrom(undefined), []);
  assert.deepEqual(plantsFrom([], { A: { mw: 1 } }), []);
  const noLive = plantsFrom([u("T", "ETEM_______", "B14", 1000)]);
  assert.deepEqual([noLive[0].key, noLive[0].now], ["temelin", null], "bez živých dat výkon neznámý");
  assert.equal(plantsFrom([u("T", "ETEM_______", "B14", 1000)], null)[0].now, null);
  // každý blok každé známé elektrárny se přiřadí (kódy jsou 4 znaky a v seznamu jedinečné)
  const codes = PLANTS.flatMap((x) => x.codes);
  assert.equal(new Set(codes).size, codes.length);
  assert.ok(codes.every((c) => c.length === 4));
  assert.equal(PLANTS.length, 21);
  for (const pl of PLANTS) {
    const r = plantsFrom(pl.codes.map((c, i) => u(`${c}${i}`, `${c}_______`, "B04", 100)));
    assert.deepEqual([r.length, r[0].key, r[0].cap], [1, pl.key, 100 * pl.codes.length], pl.key);
  }
});

test("stránka elektráren: řádky tabulky přesně (zdroje, výkon, bez polohy), sloupec „Teď“ jen s živými daty, anglicky, zpožděný výkon", async () => {
  const { electricityPage } = await import("../src/electricity-page.js");
  const { buildEntsoe } = await import("../src/entsoe.js");
  const from = Date.parse("2026-12-11T08:00Z");
  const one = (v) => [{ values: new Map([[from, v]]) }];
  const units = [
    { id: "T1", name: "ETEM_______", psr: "B14", mw: 1000 },
    { id: "P1", name: "EPC1_______", psr: "B02", mw: 600 },
    { id: "P2", name: "EPC2_______", psr: "B04", mw: 300 },
    { id: "Q1", name: "EQQQ_______", psr: "B16", mw: 120 },
    { id: "P3", name: "EPC1_______", psr: "B02", mw: 100 }, // druhý blok stejného zdroje: ve sloupci Zdroj jen jednou
    { id: "L1", name: "ETPL_______", psr: "B04", mw: 110 },
  ];
  const base = buildEntsoe({ from, n: 1, load: one(9000), gen: [{ psr: "B02", inDomain: "CZ", values: new Map([[from, 9500]]) }], flows: {} });
  const rowsOf = (html) => [...html.matchAll(/<tr><th scope="row"><span class="el-sw" style="background:var\(--el-(\w+)\)"><\/span>([^<]*?)(?: <small class="meta">\(([^)]*)\)<\/small>)?<\/th><td class="el-kind">([^<]*)<\/td><td>([^<]*)<\/td>(?:<td>([^<]*)<\/td>)?<\/tr>/g)].map((m) => m.slice(1));
  const live = { T1: { mw: 980 }, P1: { mw: 100 }, P2: { mw: 0 } };
  const cs = await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data: { ...base, units: live }, units: { units } }).text();
  const nbsp = (s) => s.replace(/\s/g, " ");
  const r = rowsOf(cs).map((x) => x.map((c) => (c ? nbsp(c) : c)));
  assert.deepEqual(r.map((x) => [x[1], x[2], x[3], x[4], x[5]]), [
    ["Temelín", undefined, "jádro", "1 000 MW", "980 MW"],
    ["Počerady", undefined, "uhlí, plyn", "1 000 MW", "100 MW"],
    ["EQQQ", "bez polohy", "slunce", "120 MW", "–"],
    ["Plzeňská teplárenská", undefined, "plyn", "110 MW", "–"],
  ].map((x) => x.map((c) => (typeof c === "string" ? nbsp(c) : c))));
  assert.match(cs, /<th scope="col">Teď<\/th>/);
  assert.match(cs, /<th scope="col">Instalováno<\/th>/);
  assert.equal((cs.match(/class="el-pl-t"/g) || []).length >= 2, true, "popisky elektráren s polohou na mapě");
  const en = await electricityPage({ origin: "https://vypadlo.cz", lang: "en", data: { ...base, units: live }, units: { units } }).text();
  assert.match(en, /<h2>Large power plants<\/h2>/);
  assert.match(en, /<th scope="col">Now<\/th>/);
  assert.deepEqual(rowsOf(en).map((x) => [x[1], x[2], x[3]]), [["Temelín", undefined, "nuclear"], ["Počerady", undefined, "coal, gas"], ["EQQQ", "no location", "solar"], ["Plzeň heating plant", undefined, "gas"]]);
  const { groupOf } = await import("../src/entsoe.js");
  assert.deepEqual(rowsOf(cs).map((x) => x[0]), ["B14", "B02", "B16", "B04"].map((psr) => groupOf(psr)), "barva čtverečku podle zdroje největšího bloku");
  assert.equal(new Set(rowsOf(cs).map((x) => x[0])).size, 4);
  // bez živých dat: sloupec Teď vůbec není
  const dry = await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data: { ...base, units: {} }, units: { units } }).text();
  assert.doesNotMatch(dry, /<th scope="col">Teď<\/th>/);
  assert.deepEqual(rowsOf(dry).map((x) => x[5]), [undefined, undefined, undefined, undefined]);
  // zpožděný výkon: v hlavičce den a čas posledního údaje místo „Teď“
  const late = await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data: { ...base, units: { T1: { mw: 5, at: "2026-12-09T10:30:00Z" } }, unitsDelayed: true }, units: { units } }).text();
  assert.doesNotMatch(late, /<th scope="col">Teď<\/th>/);
  assert.match(late, /<th scope="col">Výkon [^<]*11:30<\/th>/);
  // bez seznamu bloků žádná sekce
  assert.doesNotMatch(await electricityPage({ origin: "https://vypadlo.cz", lang: "cs", data: { ...base, units: live }, units: { units: [] } }).text(), /Velké elektrárny/);
});

const PDF_BUF = () => new Uint8Array([37, 80, 68, 70, 45]).buffer;
const subq = (id, day, extra = {}) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ distributor: "egd", cislo: id, od: `${day}T07:30`, do: `${day}T14:00`, zruseno: false, mista: [{ obec: "Zlín", cast_obce: "Prštné", ulice: "Rybníky IV", cisla_popisna: ["326"], cisla_orientacni: [], ...extra }] }) } }] });
async function withFetch(fn, impl) {
  const orig = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    return await fn();
  } finally {
    globalThis.fetch = orig;
  }
}

test("refreshDesky: sken – nejvýš SCAN_PER_RUN za běh, bez klíče SubQ jen poznámka, chyba služby se zapíše jako důvod", async () => {
  const board = (n) => boardJson(...Array.from({ length: n }, (_, i) => item(EL, `https://www.zlin.eu/file/${i}.pdf`)));
  const mkText = () => async () => ({ text: "", buf: PDF_BUF() });
  assert.equal(SCAN_PER_RUN, 3);
  // PDF_PER_RUN je 3, ať je to jedno kolo: 3 stažená PDF – sken 3×; pak rescan ostatních v dalším běhu
  const { db, env } = await kit();
  env.SUBQ_API_KEY = "klic";
  const days = ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"];
  let n = 0;
  const impl = async () => new Response(JSON.stringify(subq(`26000000${n}`, days[n++])), { status: 200 });
  const opts = { now: NOW, boards: ["https://www.zlin.eu/deska.json"], htmlBoards: [], fetcher: async () => board(5), text: mkText() };
  const r = await withFetch(() => refreshDesky(env, opts), impl);
  assert.deepEqual([r.scans, r.parsed, r.new, (await rows(db)).length], [3, 3, 5, 3]);
  assert.equal(n, 3, "tři volání SubQ");
  // bez klíče: žádné volání, poznámka o prázdném textu
  const { db: db2, env: env2 } = await kit();
  const r2 = await withFetch(() => refreshDesky(env2, { ...opts, boards: ["https://www.zlin.eu/deska.json"] }), async () => assert.fail("bez klíče žádné volání"));
  assert.deepEqual([r2.scans, r2.parsed], [0, 0]);
  assert.ok((await rows(db2)).every((x) => x.note === "prázdný text (sken?)" && x.data === null));
  // služba vrátí chybu 400 / odpověď, která neprojde kontrolou: důvod v poznámce, žádný pokus znovu hned
  const { db: db3, env: env3 } = await kit();
  env3.SUBQ_API_KEY = "klic";
  await withFetch(() => refreshDesky(env3, { ...opts, fetcher: async () => board(1) }), async () => new Response(JSON.stringify({ error: { code: "bad_request" } }), { status: 400 }));
  assert.equal((await rows(db3))[0].note, "sken – SubQ 400 bad_request");
  const { db: db4, env: env4 } = await kit();
  env4.SUBQ_API_KEY = "klic";
  const bad = { choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ distributor: "egd", cislo: "1", od: "2026-12-08T07:30", mista: [] }) } }] };
  const r4 = await withFetch(() => refreshDesky(env4, { ...opts, fetcher: async () => board(1) }), async () => new Response(JSON.stringify(bad), { status: 200 }));
  assert.deepEqual([r4.scans, r4.parsed], [1, 0]);
  assert.equal((await rows(db4))[0].note, "sken – SubQ: neprošlo kontrolou");
});

test("refreshDesky: opakování – prázdný sken se zpracuje znovu jen s klíčem SubQ a jen jednou, plyn ne, chyba bez čísla pokusů = 1. pokus", async () => {
  const URL_A = "https://o.cz/a.pdf";
  const mkDb = async (note, kind = "el", data = null) => {
    const k = await kit();
    await k.db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'b', ?, 't', 'v', ?, ?, ?, '2026-12-01T00:00:00Z')").bind(hashKey(URL_A), URL_A, kind, data, note).run();
    return k;
  };
  const board = (title = EL) => boardJson(item(title, URL_A));
  const run = async ({ db, env }, { key = "k", fail = false, now = NOW, title } = {}) => {
    if (key) env.SUBQ_API_KEY = key;
    let called = 0;
    const r = await refreshDesky(env, { now, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => board(title), text: async () => { called++; if (fail) throw new Error("x"); return ""; } });
    return { r, called };
  };
  assert.equal((await run(await mkDb("prázdný text (sken?)"))).called, 1, "prázdný text + klíč = znovu");
  assert.equal((await run(await mkDb("prázdný text (sken?)"), { key: null })).called, 0, "bez klíče ne");
  assert.equal((await run(await mkDb(null))).called, 1, "bez poznámky + klíč = znovu");
  assert.equal((await run(await mkDb("   "))).called, 1);
  assert.equal((await run(await mkDb(null), { key: null })).called, 0);
  assert.equal((await run(await mkDb("jiná poznámka"))).called, 0, "jiná poznámka se neopakuje");
  assert.equal((await run(await mkDb("prázdný text (sken?)", "plyn"), { title: "Oznámení o přerušení dodávky plynu" })).called, 0, "plyn se nikdy znovu neskenuje");
  assert.equal((await run(await mkDb("prázdný text (sken?)", "el", "[]"))).called, 0, "řádek s daty se neopakuje");
  // „chyba:“ bez čísla = první pokus; druhá chyba je (2/3); po hodině se zkouší znovu, dřív ne
  const k = await mkDb("chyba: timeout");
  assert.equal((await run(k, { now: new Date("2026-12-01T00:59:59Z"), key: null })).called, 0);
  assert.equal((await run(k, { now: new Date("2026-12-01T01:00:01Z"), key: null, fail: true })).called, 1);
  const [x] = await rows(k.db);
  assert.match(x.note, /^chyba \(2\/3\): x$/);
  const k3 = await mkDb("chyba (2/3): x");
  await run(k3, { now: new Date("2026-12-01T02:00:00Z"), key: null, fail: true });
  assert.match((await rows(k3.db))[0].note, /^chyba \(3\/3\): x$/, "třetí pokus je poslední");
  assert.equal((await run(k3, { now: new Date("2026-12-01T05:00:00Z"), key: null })).called, 0);
});

// ---- desky-stav: souhrn oznámení, karty se součty, řazení, escapování a kontrola JWT ----
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
async function accessKit() {
  const gen = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const kp = await gen();
  const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
  const sign = async (claims, { kid = "k1", alg = "RS256", key = kp.privateKey } = {}) => {
    const hp = `${b64({ alg, kid })}.${b64(claims)}`;
    return `${hp}.${Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(hp))).toString("base64url")}`;
  };
  return { sign, getCerts: async () => [jwk] };
}

test("noticeSummary: tvary souhrnu (jednodenní, vícedenní, bez konce, bez adres, vadná data)", async () => {
  const { noticeSummary } = await import("../src/desky-stav.js");
  assert.equal(noticeSummary(JSON.stringify([{ distributor: "cezd", id: "1", start: "2026-12-11T08:00", end: "2026-12-12T14:00", towns: ["A", "B"], addresses: [] }])), "CEZD · č. 1 · 2026-12-11 08:00 – 2026-12-12 14:00 · A, B · bez adres");
  assert.equal(noticeSummary(JSON.stringify([{ distributor: "egd", start: "2026-12-11T08:00", end: "2026-12-11T14:00", addresses: [{}] }])), "EGD · 2026-12-11 08:00 – 14:00 · 1 adres");
  assert.equal(noticeSummary(JSON.stringify([{ id: "7", start: "2026-12-11T08:00", via: "pdf" }])), "č. 7 · 2026-12-11 08:00 · bez adres · (pdf)");
  assert.equal(noticeSummary(JSON.stringify([{ id: "7", end: "2026-12-11T08:00", part: "Střed" }])), "č. 7 · Střed · bez adres", "bez začátku se čas nezobrazí");
  assert.equal(noticeSummary(JSON.stringify([{ id: "1" }, { id: "2" }])), "č. 1 · bez adres | č. 2 · bez adres");
  assert.equal(noticeSummary("není json"), null);
  assert.equal(noticeSummary(JSON.stringify({ id: "1" })), "", "ne pole = prázdný souhrn");
  assert.equal(noticeSummary("[]"), "");
});

test("desky-stav: karty se součty, řazení desek (chyby první), řádky oznámení, escapování a skrytí kontaktů", async () => {
  const { handleDeskyStav } = await import("../src/desky-stav.js");
  const { DESKY_HTML } = await import("../src/desky-html-list.js");
  const { DESKY } = await import("../src/desky-list.js");
  const { saveDeskyStav } = await import("../src/desky.js");
  const { db } = await kit();
  const now = new Date("2026-12-22T12:00:00Z");
  const env = { DB: db, ACCESS_AUD: "aud", ACCESS_TEAM_DOMAIN: "https://tym.cloudflareaccess.com" };
  const { sign, getCerts } = await accessKit();
  const jwt = await sign({ aud: "aud", iss: env.ACCESS_TEAM_DOMAIN, exp: now.getTime() / 1000 + 60 });
  const get = async () => (await handleDeskyStav(new Request("https://vypadlo.cz/desky-stav", { headers: { "Cf-Access-Jwt-Assertion": jwt } }), env, now, { getCerts })).text();
  const [h0, h1, h2] = DESKY_HTML;
  await saveDeskyStav(db, { [h0.u]: { at: "2026-12-22T10:00:00Z", ok: 1, n: 3 }, [h1.u]: { at: "2026-12-22T10:00:00Z", ok: 0, err: "HTTP 403 <zakázáno>" }, [DESKY[0]]: { at: "2026-12-22T11:00:00Z", ok: 1, n: 0 } });
  const ins = (h, board, at, kind, data, note, title = "t", url = `https://x.cz/${h}`) => db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, ?, '2026-12-20', ?, ?, ?, ?)").bind(h, board, url, title, kind, data, note, at).run();
  await ins("a", h0.u, "2026-12-22T11:30:00Z", "el", JSON.stringify([{ distributor: "egd", towns: ["Troubsko"], addresses: [{}] }]), null, "EG.D & spol.");
  await ins("b", h0.u, "2026-12-22T11:00:00Z", "el", null, "Kontakt novak@example.cz tel. 777123456 " + "x".repeat(400));
  await ins("c", h1.u, "2026-12-10T11:00:00Z", "el", JSON.stringify([{ id: "1" }]), null);
  await ins("d", DESKY[0], "2026-12-01T11:00:00Z", "voda", null, null);
  const html = await get();
  const card = (label) => new RegExp(`<div class="card"><b[^>]*>(\\d+)</b>${label}`).exec(html)?.[1];
  assert.equal(card("desek \\(" + DESKY.length + " OFN, " + DESKY_HTML.length + " HTML\\)"), String(DESKY.length + DESKY_HTML.length));
  assert.equal(card("naposledy OK"), "2");
  assert.equal(card("naposledy s chybou"), "1");
  assert.equal(card("zatím nestaženo"), String(DESKY.length + DESKY_HTML.length - 3));
  assert.equal(card("oznámení za 24 h \\(1 přečteno\\)"), "2");
  assert.equal(card("oznámení za 7 dní \\(1 přečteno\\)"), "2");
  assert.equal(card("oznámení celkem \\(2 přečteno\\)"), "4");
  // první řádek tabulky desek = deska s chybou
  const body = html.slice(html.indexOf('<table id="desky">'), html.indexOf('<table id="oznameni">'));
  const first = /<tr data-typ="(\w+)" data-chyba="(\d)" data-ozn="(\d)">\s*<td>([^<]*)<\/td>/.exec(body);
  assert.deepEqual([first[1], first[2], first[3], first[4]], ["HTML", "1", "1", h1.obec]);
  assert.ok(body.includes("HTTP 403 &lt;zakázáno&gt;"), "chyba je escapovaná");
  assert.ok(body.includes("OK · 3 oznámení na desce"));
  assert.match(body, new RegExp(`<td>${h0.obec}</td><td>HTML</td><td>[^<]*22[^<]*</td>\\s*<td class="ok">OK · 3 oznámení na desce</td>\\s*<td>2 \\(1 přečteno\\)</td>`));
  assert.match(body, /<td>0<\/td><td>–<\/td>/, "deska bez oznámení");
  // oznámení: nejnovější první, řádek s daty ukazuje souhrn, bez dat důvod bez kontaktů a do 220 znaků
  const tbl = html.slice(html.indexOf('<table id="oznameni">'));
  const order = [...tbl.matchAll(/href="https:\/\/x\.cz\/(\w)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ["a", "b", "c", "d"]);
  assert.ok(tbl.includes("EG.D &amp; spol."));
  assert.ok(tbl.includes('<td class="ok">EGD · Troubsko · 1 adres</td>'));
  const why = /<td class="muted">(Kontakt[^<]*)<\/td>/.exec(tbl)[1];
  assert.ok(!/novak@|777123456/.test(why), why);
  assert.equal(why.length <= 220, true);
  assert.ok(why.length > 100);
  assert.match(tbl, /<td class="ok">č\. 1 · bez adres<\/td>/);
  assert.match(tbl, /data-typ="HTML" data-ok="1"/);
  assert.match(tbl, /data-typ="OFN" data-ok="0"/);
  assert.match(tbl, /<td class="muted">nerozpoznáno<\/td>/);
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
});

test("desky-stav: kontrola JWT – algoritmus, aud jako řetězec, chybějící klíč, hranice platnosti, bez hlavičky", async () => {
  const { accessOk } = await import("../src/desky-stav.js");
  const { sign, getCerts } = await accessKit();
  const env = { ACCESS_AUD: "aud", ACCESS_TEAM_DOMAIN: "https://tym.cloudflareaccess.com" };
  const now = 1_800_000_000_000;
  const claims = { aud: ["aud"], iss: env.ACCESS_TEAM_DOMAIN, exp: now / 1000 + 1 };
  const req = (jwt) => new Request("https://vypadlo.cz/desky-stav", { headers: jwt ? { "Cf-Access-Jwt-Assertion": jwt } : {} });
  const ok = (jwt, e = env, t = now) => accessOk(req(jwt), e, t, getCerts);
  assert.equal(await ok(await sign(claims)), true);
  assert.equal(await ok(await sign({ ...claims, aud: "aud" })), true, "aud jako řetězec");
  assert.equal(await ok(await sign({ ...claims, aud: ["x", "aud"] })), true);
  assert.equal(await ok(await sign(claims, { alg: "HS256" })), false, "jiný algoritmus");
  assert.equal(await ok(await sign(claims, { kid: "jiny" })), false, "neznámý klíč");
  assert.equal(await ok(await sign({ ...claims, exp: now / 1000 })), false, "platnost končí přesně teď");
  assert.equal(await ok(await sign(claims), env, now + 1000), false);
  assert.equal(await ok(await sign(claims), { ...env, ACCESS_AUD: undefined }), false);
  assert.equal(await ok(await sign(claims), { ...env, ACCESS_TEAM_DOMAIN: undefined }), false);
  assert.equal(await ok(null), false);
  assert.equal(await ok("a.b"), false);
  assert.equal(await ok("a.b.c.d"), false);
  assert.equal(await ok("x.y.z"), false, "nečitelný token");
  const t = await sign(claims);
  assert.equal(await ok(`${t.slice(0, -4)}AAAA`), false, "poškozený podpis");
});

test("loadDeskyOutages: začátek přesně teď, voda bez části a popisu, obec jen z „towns“, městské části, popis adresy, EG.D mezi známými ČEZ", async () => {
  const { db } = await kit();
  const now = new Date("2026-12-14T10:00:00Z"); // 11:00 místně
  const ins = (h, kind, list) => db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'b', 'u', 't', 'v', ?, ?, NULL, ?)").bind(h, kind, JSON.stringify(list), now.toISOString()).run();
  const base = { start: "2026-12-14T11:00", end: "2026-12-14T16:00" };
  await ins("1", "el", [
    { ...base, distributor: "egd", id: "START", towns: ["Boskovice"], addresses: [{ obec: "Boskovice", s: "A", cp: "1" }] },
    { ...base, distributor: "cezd", id: "TOWNS", towns: ["Brno"], addresses: [] },
    { ...base, distributor: "cezd", id: "MC2", towns: ["Ostrava"], addresses: [{ obec: "Ostrava", s: "A", cp: "1", m: "Poruba" }, { obec: "Ostrava", s: "B", cp: "2", m: "Hrabová" }] },
    { ...base, distributor: "cezd", id: "MC1", towns: ["Ostrava"], addresses: [{ obec: "Ostrava", s: "A", cp: "1", m: "Poruba" }, { obec: "Ostrava", s: "B", cp: "2", m: "Poruba" }] },
    { ...base, distributor: "cezd", id: "ADR", towns: ["Boskovice"], addresses: [{ obec: "Boskovice", c: "Lhotky", cp: "12", co: "3" }, { obec: "Boskovice", s: "", ce: "9" }, { obec: "Boskovice", s: "Dlouhá", co: "4", ce: "8" }, { obec: "Boskovice", s: "Krátká", cp: "5", co: "7" }] },
    { ...base, distributor: "egd", id: "EGDCEZ", towns: ["Ostrava"], addresses: [{ obec: "Ostrava", s: "A", cp: "1" }] },
  ]);
  await ins("2", "voda", [{ distributor: "voda", id: "V", ...base, towns: ["Sušice"], addresses: [] }]);
  const out = await loadDeskyOutages(db, { now, knownCezUids: new Set(["cez:EGDCEZ:554821", "cez:MC1:554821"]) });
  const by = Object.fromEntries(out.map((o) => [o.uid.split(":")[1], o]));
  assert.equal(by.START.status, "probiha", "začátek přesně teď");
  assert.deepEqual(Object.keys(by).sort(), ["ADR", "EGDCEZ", "MC2", "START", "TOWNS", "V"], "ČEZ z bezstavy (MC1) pryč, EG.D ne");
  assert.deepEqual([by.TOWNS.obec, by.TOWNS.streets, by.TOWNS.addressesCount, by.TOWNS.place], ["Brno", [], 0, "Brno"]);
  assert.equal(by.MC2.mestskaCast, null, "víc městských částí = žádná");
  assert.deepEqual(by.V.castObce, null);
  assert.equal(by.V.description, null);
  assert.deepEqual(by.ADR.addresses.map((a) => a.t), ["Lhotky 12", "Boskovice 9", "Dlouhá 4", "Krátká 5"], "popis adresy: ulice, část nebo obec + č. p. před č. o. před č. ev.");
  assert.equal(by.ADR.castObce, "Lhotky", "jediná část obce");
});

test("loadDeskyOutages: okres se hledá podle názvu z oznámení, i když se obec na vlastní desce doplní na celý název", async () => {
  const { db } = await kit();
  const data = [{ distributor: "egd", id: "260559982", start: "2027-01-07T08:00", end: "2027-01-07T12:00", towns: ["Ivanovice"], okresy: { Ivanovice: "Vyškov" }, addresses: [{ obec: "Ivanovice", s: "Osvoboditelů", cp: "1" }] }];
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h', 'https://www.ivanovicenahane.cz/mestsky-urad/uredni-deska/', 'u', 't', 'v', 'el', ?, NULL, '2026-12-22T11:03:28.000Z')").bind(JSON.stringify(data)).run();
  const [o] = await loadDeskyOutages(db, { now: new Date("2026-12-26T06:00:00Z") });
  assert.deepEqual([o.obec, o.okres, o.uid], ["Ivanovice na Hané", "Vyškov", "egd:260559982:ivanovice"]);
});

test("plantsFrom: kód bloku bez podtržítek, anglický název elektrárny", async () => {
  const { plantsFrom } = await import("../src/power-plants.js");
  const [a] = plantsFrom([{ id: "S", name: "AB______", psr: "B04", mw: 100 }]);
  assert.deepEqual([a.key, a.cs, a.en], ["unit:AB", "AB", "AB"], "podtržítka za kódem se odříznou");
  const [b] = plantsFrom([{ id: "P", name: "ETPL_______", psr: "B04", mw: 100 }]);
  assert.deepEqual([b.cs, b.en], ["Plzeňská teplárenská", "Plzeň heating plant"]);
});

test("refreshDesky: voda z titulku – bez PDF, mimo rozpočet PDF, popis do 300 znaků, nerozpoznaný titulek s důvodem", async () => {
  const { db, env } = await kit();
  const good = "Oznámení – o přerušení dodávky vody, v Sušici, místní část Volšovy, dne 28.12.2026, od 9:00 hod. do 12:00 hod." + " (dlouhý dovětek)".repeat(30);
  const bad = "Oznámení o přerušení dodávky pitné vody";
  const el = Array.from({ length: 3 }, (_, i) => item(`${EL} ${i}`, `https://o.cz/${i}.pdf`));
  const board = boardJson(item(good, "https://o.cz/v1.pdf"), item(bad, "https://o.cz/v2.pdf"), ...el);
  const texts = [];
  const r = await refreshDesky(env, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => board, text: async (_e, u) => (texts.push(u), "") });
  assert.deepEqual([r.notices, r.new, texts.length], [5, 3, 3], "voda se nestahuje a nezabírá místo v PDF_PER_RUN");
  const [v1] = await rows(db, "url = 'https://o.cz/v1.pdf'");
  const d = JSON.parse(v1.data)[0];
  assert.deepEqual([v1.kind, v1.note, d.distributor, d.towns, d.part, d.start, d.end, d.addresses, d.id], ["voda", null, "voda", ["Sušice"], "Volšovy", "2026-12-28T09:00", "2026-12-28T12:00", [], hashKey("https://o.cz/v1.pdf")]);
  assert.equal(d.area.length, 300);
  assert.ok(d.area.startsWith("Oznámení – o přerušení dodávky vody, v Sušici"));
  const [v2] = await rows(db, "url = 'https://o.cz/v2.pdf'");
  assert.deepEqual([v2.kind, v2.data, v2.note], ["voda", null, "voda – obec nebo čas z titulku nerozpoznány"]);
  // podruhé už se nic nezpracovává
  const r2 = await refreshDesky(env, { now: NOW, boards: ["https://o.cz/d"], htmlBoards: [], fetcher: async () => board, text: async () => "" });
  assert.equal(r2.new, 0);
});
