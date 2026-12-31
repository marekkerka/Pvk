// Provozní moduly (kontrola, ai-text, reconfirm, probes, selftest, relay): přesné chování – prahy, co se ukládá,
// co se odešle, jak se sestaví požadavek. Bez sítě, pevné hodiny, falešné klíče.
import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { kontrolaEmail, handleKontrola } from "../src/kontrola.js";
import { numbersIn, validateAiText, textModel, aiRewriteWithModel, aiRewrite, AI_MODEL } from "../src/ai-text.js";
import { runReconfirm, reconfirmLink, reconfirmSig, RECONFIRM_AFTER, RECONFIRM_GRACE } from "../src/reconfirm.js";
import { PROBES, probeDue, cleanSample, storedSample, runProbe } from "../src/probes.js";
import { runSelfTest, selfTestProblems, SLOW_MS, RESULT_MAX_AGE } from "../src/selftest.js";
import { handleRelay, loadRelay, tokenOk } from "../src/relay.js";
import { hashKey, CHEVAK_URL } from "../src/sources.js";
import { hmac } from "../src/crypto.js";

const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("{}", { status: 503 });
test.after(() => {
  globalThis.fetch = realFetch;
});

const DAY = 24 * 3600 * 1000;
const NOW = Date.parse("2026-12-31T10:00:00Z");

/** console.log zachycený do pole JSON objektů. */
function captureLog(t) {
  const lines = [];
  t.mock.method(console, "log", (s) => lines.push(JSON.parse(s)));
  return lines;
}

// ---------------------------------------------------------------- kontrola

test("kontrola: Markdown -> HTML po prvcích (nadpisy, seznamy do 3 úrovní, tabulka, tučně, kód, patička)", () => {
  const md = ["# Titulek **x**", "", "Odstavec s **tučně** a `kód` <b>", "## Sekce", "### Podsekce", "- a", "  - b", "    - c", "      - d", "* e", "1. f", "| t | u |", "#### čtyři", "exit=1", "  exit=22  "].join("\r\n");
  const e = kontrolaEmail(md);
  const li = (s) => `<li style="margin:0 0 4px">${s}`; // zavírá se až po vnořeném seznamu
  const ul = '<ul style="margin:0 0 10px;padding-left:20px">';
  const codeStyle = 'style="background:#f1f3f6;padding:0 3px;border-radius:3px"';
  const expected = [
    '<h1 style="font-size:20px;margin:0 0 14px">Titulek <strong>x</strong></h1>',
    '<p style="margin:0 0 12px">Odstavec s <strong>tučně</strong> a <code ' + codeStyle + ">kód</code> &lt;b&gt;</p>",
    '<h2 style="font-size:17px;margin:18px 0 8px">Sekce</h2>',
    '<h2 style="font-size:17px;margin:18px 0 8px">Podsekce</h2>',
    ul,
    li("a"),
    ul, // vnořený seznam uvnitř položky „a“ (platné HTML)
    li("b"),
    ul,
    li("c"),
    "</li>",
    li("d"), // hloubka je omezena na 3
    "</li>",
    "</ul>",
    "</li>",
    "</ul>",
    "</li>",
    li("e"),
    "</li>",
    li("f"),
    "</li>",
    "</ul>",
    '<pre style="margin:0;font-size:12px">| t | u |</pre>',
    '<p style="margin:0 0 12px">#### čtyři</p>',
  ].join("\n");
  assert.ok(e.html.includes(`\n${expected}\n<p style="margin:18px 0 0;font-size:12px;color:#667085">Automatická zpráva denní kontroly vypadlo.cz (ADR 0041).</p></div></body></html>`), e.html);
  assert.ok(e.html.startsWith('<!doctype html><html lang="cs"><head><meta charset="utf-8">'));
  assert.ok(e.html.includes('<body style="margin:0;padding:16px;background:#f4f6f9"><div style="max-width:720px;margin:0 auto;background:#fff;'));
  assert.equal(e.text, "# Titulek **x**\n\nOdstavec s **tučně** a `kód` <b>\n## Sekce\n### Podsekce\n- a\n  - b\n    - c\n      - d\n* e\n1. f\n| t | u |\n#### čtyři");
  assert.ok(!e.text.includes("\r") && !e.text.includes("exit="));
});

test("kontrola: předmět – výchozí titulek, stav bez tečky a hvězdiček, ořez na 200 znaků, bez konců řádků", () => {
  assert.equal(kontrolaEmail("jen text").subject, "Kontrola vypadlo.cz");
  assert.equal(kontrolaEmail("## nadpis druhé úrovně\ntext").subject, "Kontrola vypadlo.cz");
  assert.equal(kontrolaEmail("# T\nCelkový stav: **vše v pořádku**. Dál text").subject, "T – vše v pořádku");
  assert.equal(kontrolaEmail("# T\ncelkový stav:   závažné\nDál").subject, "T – závažné");
  assert.equal(kontrolaEmail("# T\nCelkový stav: .").subject, "T");
  assert.equal(kontrolaEmail("#   Mezery  \n").subject, "Mezery");
  const long = kontrolaEmail(`# ${"x".repeat(250)}`).subject;
  assert.equal(long.length, 200);
  assert.equal(kontrolaEmail("# A\u2028B\nCelkový stav: ok").subject.includes("\n"), false);
  // titulek je první řádek s „# “, ne jen „#“
  assert.equal(kontrolaEmail("#bez mezery\n# Správný").subject, "Správný");
});

test("kontrola: escapování všech pěti znaků a prázdné řádky se v HTML nevypisují", () => {
  const e = kontrolaEmail(`# a\n\n\n- <&>"'\n\nx`);
  assert.ok(e.html.includes('<li style="margin:0 0 4px">&lt;&amp;&gt;&quot;&#39;\n</li>'));
  assert.ok(!e.html.includes("<p style=\"margin:0 0 12px\"></p>"));
  assert.equal(e.html.match(/<p style="margin:0 0 12px">/g).length, 1);
  assert.ok(kontrolaEmail('| <a href="x">').html.includes('<pre style="margin:0;font-size:12px">| &lt;a href=&quot;x&quot;&gt;</pre>'));
  assert.equal(kontrolaEmail("# t\n  \n").text, "# t");
  assert.equal(kontrolaEmail("# t\n   \nx").html.match(/<p style="margin:0 0 12px">/g).length, 1, "řádek jen z mezer není odstavec");
  assert.equal(kontrolaEmail(undefined).text, "undefined");
});

test("kontrola: handleKontrola – stavové kódy, hranice těla 100 kB, odeslání s hlavičkami", async () => {
  const sent = [];
  const env = { KONTROLA_TOKEN: "tajne", MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", MAIL_REPLY_TO: "soukromi@vypadlo.cz", EMAIL: { send: async (m) => sent.push(m) } };
  const call = (e, body, { token = "tajne", method = "POST" } = {}) => handleKontrola(new Request("https://vypadlo.cz/api/kontrola", { method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(method === "POST" ? { body } : {}) }), e);
  const r405 = await call(env, "x", { method: "PUT" });
  assert.equal(r405.status, 405);
  assert.deepEqual(await r405.json(), { error: "Jen POST" });
  assert.equal(r405.headers.get("Cache-Control"), "no-store");
  assert.equal(r405.headers.get("Content-Type"), "application/json; charset=utf-8");
  const r401 = await call(env, "x", { token: "spatne" });
  assert.deepEqual([r401.status, await r401.json()], [401, { error: "Neautorizováno" }]);
  const r500 = await call({ ...env, MAIL_REPLY_TO: "" }, "x");
  assert.deepEqual([r500.status, await r500.json()], [500, { error: "Chybí MAIL_REPLY_TO" }]);
  const r413 = await call(env, "");
  assert.deepEqual([r413.status, await r413.json()], [413, { error: "Prázdné nebo příliš velké tělo" }]);
  assert.equal((await call(env, "x".repeat(100 * 1024 + 1))).status, 413);
  assert.equal(sent.length, 0);
  assert.equal((await call(env, "x".repeat(100 * 1024))).status, 200, "přesně 100 kB projde");
  sent.length = 0;
  const ok = await call(env, "# Den\nCelkový stav: ok.");
  assert.deepEqual([ok.status, await ok.json()], [200, { ok: true }]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "soukromi@vypadlo.cz");
  assert.equal(sent[0].subject, "Den – ok");
  assert.deepEqual(sent[0].from, { email: "upozorneni@vypadlo.cz", name: "vypadlo.cz" });
  assert.equal(sent[0].replyTo, "soukromi@vypadlo.cz");
  assert.equal(sent[0].text, "# Den\nCelkový stav: ok.");
  assert.deepEqual(sent[0].headers, { "Auto-Submitted": "auto-generated" });
  // chyba odeslání -> 502 s uříznutou zprávou
  const bad = await call({ ...env, EMAIL: { send: async () => { throw new Error("E".repeat(300)); } } }, "# x");
  assert.equal(bad.status, 502);
  assert.equal((await bad.json()).error, `Email Service : ${"E".repeat(185)}`.slice(0, 200));
  const noMail = await call({ KONTROLA_TOKEN: "tajne", MAIL_REPLY_TO: "a@b.cz" }, "# x");
  assert.deepEqual([noMail.status, await noMail.json()], [502, { error: "E-mail není nastavený (EMAIL nebo RESEND_API_KEY, MAIL_FROM)" }]);
});

// ---------------------------------------------------------------- relay

test("relay: tokenOk – správný token, Bearer bez ohledu na velikost, prázdné hodnoty, jiný název secretu", async () => {
  const env = { RELAY_TOKEN: "abc", KONTROLA_TOKEN: "xyz" };
  assert.equal(await tokenOk(env, "Bearer abc"), true);
  assert.equal(await tokenOk(env, "bearer abc"), true);
  assert.equal(await tokenOk(env, "abc"), true);
  assert.equal(await tokenOk(env, "Bearer abd"), false);
  assert.equal(await tokenOk(env, "Bearer abcd"), false);
  assert.equal(await tokenOk(env, "Bearer "), false);
  assert.equal(await tokenOk(env, null), false);
  assert.equal(await tokenOk({}, "Bearer abc"), false);
  assert.equal(await tokenOk(env, "Bearer    abc"), true, "více mezer za Bearer");
  assert.equal(await tokenOk({}, "Bearer undefined"), false, "chybějící secret nesmí vyhovět řetězci „undefined“");
  assert.equal(await tokenOk({ RELAY_TOKEN: "" }, "Bearer "), false);
  assert.equal(await tokenOk({ RELAY_TOKEN: "" }, "Bearer "), false);
  assert.equal(await tokenOk(env, "Bearer xyz"), false);
  assert.equal(await tokenOk(env, "Bearer xyz", "KONTROLA_TOKEN"), true);
  assert.equal(await tokenOk(env, "Bearer abc", "KONTROLA_TOKEN"), false);
  // rozdíl jen v posledním bajtu hashe se neztratí: různé délky/obsah
  assert.equal(await tokenOk({ RELAY_TOKEN: "a" }, "Bearer b"), false);
});

const rq = (url, body, { token = "tajny", method = "POST" } = {}) => new Request(`https://vypadlo.cz${url}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(method === "POST" ? { body } : {}) });

test("relay: stavové kódy a pořadí kontrol, nic se při odmítnutí neuloží", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db, RELAY_TOKEN: "tajny" };
  const metaCount = async () => (await db.prepare("SELECT COUNT(*) AS n FROM meta WHERE k LIKE 'relay:%'").first()).n;
  const j = async (r) => [r.status, await r.json()];
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/chevak", "x", { method: "GET" }), env, "chevak")), [405, { error: "Jen POST" }]);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/x", "x"), env, "x")), [404, { error: "Neznámý zdroj" }]);
  // názvy z prototypu objektu nejsou zdroje (dřív `key in KEYS` pustilo „toString“ a uložilo relay:toString)
  for (const k of ["toString", "constructor", "__proto__", "hasOwnProperty"]) assert.deepEqual(await j(await handleRelay(rq(`/api/relay/${k}`, "x"), env, k)), [404, { error: "Neznámý zdroj" }], k);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/chevak", "x", { token: "jiny" }), env, "chevak")), [401, { error: "Neautorizováno" }]);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/chevak", "x", { token: null }), env, "chevak")), [401, { error: "Neautorizováno" }]);
  assert.deepEqual(await j(await handleRelay(rq("/api/relay/chevak", "x"), { RELAY_TOKEN: "tajny" }, "chevak")), [401, { error: "Neautorizováno" }]);
  const r413 = await handleRelay(rq("/api/relay/chevak", ""), env, "chevak");
  assert.deepEqual(await j(r413), [413, { error: "Prázdné nebo příliš velké tělo" }]);
  assert.equal((await handleRelay(rq("/api/relay/chevak", "x".repeat(600 * 1024 + 1)), env, "chevak")).status, 413);
  assert.equal(await metaCount(), 0);
  const okR = await handleRelay(rq("/api/relay/chevak", "x".repeat(600 * 1024)), env, "chevak");
  assert.equal(okR.status, 200);
  assert.equal(okR.headers.get("Cache-Control"), "no-store");
  assert.equal(okR.headers.get("Content-Type"), "application/json; charset=utf-8");
});

test("relay: CHEVAK se uloží do meta relay:chevak s časem, druhý zápis přepíše", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db, RELAY_TOKEN: "tajny" };
  const at = new Date("2026-12-31T08:00:00Z");
  assert.deepEqual(await (await handleRelay(rq("/api/relay/chevak", "<p>1</p>"), env, "chevak", at)).json(), { ok: true });
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'relay:chevak'").first();
  assert.deepEqual(JSON.parse(row.v), { at: "2026-12-31T08:00:00.000Z", body: "<p>1</p>" });
  await handleRelay(rq("/api/relay/chevak", "<p>2</p>"), env, "chevak", new Date("2026-12-31T09:00:00Z"));
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM meta WHERE k = 'relay:chevak'").first()).n, 1);
  assert.deepEqual(await loadRelay(db), { ppdDetails: {}, chevak: { at: "2026-12-31T09:00:00.000Z", body: "<p>2</p>" } });
  assert.ok(CHEVAK_URL.startsWith("https://"));
});

test("relay: PPD – seznam určí detaily ke stažení (max 3), uloží want, uklidí staré detaily, detail jen z want", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db, RELAY_TOKEN: "tajny" };
  const today = new Date().toISOString().slice(0, 10);
  const [y, m, d] = today.split("-");
  const card = (n, extra = "") => `<div class="odstavka-item"><a href="/cs/aktuality/k${n}"><span class="odstavka-date">${Number(d)}. ${Number(m)}. ${y} 8:00</span><h4>${extra}Porucha ${n}</h4><p>Úvod ${n}</p></a>`;
  const list = [1, 2, 3, 4].map((n) => card(n)).join("") + card(5, "OPRAVENO / ");
  const at = new Date("2026-12-31T07:00:00Z");
  const wantUrls = [1, 2, 3].map((n) => `https://www.ppdistribuce.cz/cs/aktuality/k${n}`);
  // starý detail, který už není na seznamu, se smaže; ten, který zůstal, se nechá
  await db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").bind(`relay:ppd:d:${hashKey("https://old.example/x")}`, JSON.stringify({ at: "x", url: "https://old.example/x", body: "stary" })).run();
  await db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").bind(`relay:ppd:d:${hashKey(wantUrls[0])}`, JSON.stringify({ at: "x", url: wantUrls[0], body: "nechat" })).run();
  await db.prepare("INSERT INTO meta (k, v) VALUES ('relay:jine', '1')").run();
  const r = await handleRelay(rq("/api/relay/ppd", list), env, "ppd", at);
  assert.deepEqual(await r.json(), { ok: true, want: wantUrls });
  assert.deepEqual(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'relay:ppd:want'").first()).v), { at: "2026-12-31T07:00:00.000Z", urls: wantUrls });
  assert.deepEqual(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'relay:ppd'").first()).v), { at: "2026-12-31T07:00:00.000Z", body: list });
  const keys = (await db.prepare("SELECT k FROM meta WHERE k LIKE 'relay:ppd:d:%'").all()).results.map((x) => x.k);
  assert.deepEqual(keys, [`relay:ppd:d:${hashKey(wantUrls[0])}`]);
  assert.ok(await db.prepare("SELECT k FROM meta WHERE k = 'relay:jine'").first(), "cizí klíče se nemažou");
  // detail
  const detUrl = (u) => `/api/relay/ppd-detail?url=${encodeURIComponent(u)}`;
  const det = await handleRelay(rq(detUrl(wantUrls[1]), "<p>detail 2</p>"), env, "ppd-detail", new Date("2026-12-31T07:05:00Z"));
  assert.deepEqual(await det.json(), { ok: true });
  assert.deepEqual(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = ?").bind(`relay:ppd:d:${hashKey(wantUrls[1])}`).first()).v), { at: "2026-12-31T07:05:00.000Z", url: wantUrls[1], body: "<p>detail 2</p>" });
  const bad = await handleRelay(rq(detUrl("https://www.ppdistribuce.cz/cs/aktuality/k4"), "x"), env, "ppd-detail");
  assert.deepEqual([bad.status, await bad.json()], [400, { error: "Detail, o který jsme nežádali" }]);
  assert.equal((await handleRelay(rq("/api/relay/ppd-detail", "x"), env, "ppd-detail")).status, 400, "bez url");
  // loadRelay
  const relay = await loadRelay(db);
  assert.deepEqual(relay, { ppdDetails: { [wantUrls[0]]: "nechat", [wantUrls[1]]: "<p>detail 2</p>" }, ppd: { at: "2026-12-31T07:00:00.000Z", body: list } });
  // detail bez předchozího want -> 400
  const db2 = await memoryD1();
  assert.equal((await handleRelay(rq(detUrl(wantUrls[0]), "x"), { DB: db2, RELAY_TOKEN: "tajny" }, "ppd-detail")).status, 400);
  // bez DB -> 401
  assert.equal((await handleRelay(rq("/api/relay/ppd", list), { RELAY_TOKEN: "tajny" }, "ppd")).status, 401);
});

test("relay: loadRelay přeskočí nečitelné řádky a cizí klíče", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  assert.deepEqual(await loadRelay(db), { ppdDetails: {} });
  const ins = (k, v) => db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").bind(k, v).run();
  await ins("relay:chevak", "{rozbité");
  await ins("relay:ppd", JSON.stringify({ at: "a", body: "b" }));
  await ins("relay:ppd:want", JSON.stringify({ urls: ["u"] }));
  await ins("relay:neznamy", JSON.stringify({ at: "a", body: "b" }));
  await ins("relay:ppd:d:1", JSON.stringify({ url: "https://x/1", body: "B1" }));
  await ins("relay:ppd:d:2", "nejson");
  await ins("jine", JSON.stringify({ at: "a", body: "b" }));
  assert.deepEqual(await loadRelay(db), { ppdDetails: { "https://x/1": "B1" }, ppd: { at: "a", body: "b" } });
});

// ---------------------------------------------------------------- ai-text

const FACTS = "Porucha vodovodu v ulici Dlouhá 12 začala 23. 12. v 8:30 a potrvá do 16:00. Bez vody je 1 736 domácností, tlak klesl o 7,5 %.";
const GOOD = "Porucha vodovodu v ulici Dlouhá 12 začala 23. 12. v 8:30 a potrvá podle odhadu do 16:00. Bez vody je 1 736 domácností a tlak v síti klesl o 7,5 %. Opravu provádí dodavatel.";

test("ai-text: numbersIn normalizuje čísla (mezery, čárka, koncová tečka)", () => {
  assert.deepEqual(numbersIn("o 7,5 % a 1 736 domů, 23. 12. v 8:30"), ["7.5", "1736", "23", "12", "8", "30"]);
  assert.deepEqual(numbersIn("1\u00a0736 a 2\u202f000"), ["1736", "2000"]);
  assert.deepEqual(numbersIn("bez čísel"), []);
  assert.deepEqual(numbersIn(null), []);
  assert.deepEqual(numbersIn("číslo 12."), ["12"]);
  assert.deepEqual(numbersIn("3.14 a 0,5"), ["3.14", "0.5"]);
});

test("ai-text: validateAiText – délka (hranice 120 a 900), custom meze, vyčištění mezer", () => {
  const czech = (n, f = "") => ("příliš žluťoučký kůň " .repeat(60) + f).slice(0, n);
  assert.equal(validateAiText(czech(119), ""), null);
  assert.equal(validateAiText(czech(120), "")?.length, 120);
  assert.equal(validateAiText(czech(900), "")?.length, 900);
  assert.equal(validateAiText(czech(901), ""), null);
  assert.equal(validateAiText(czech(50), "", { minChars: 50 })?.length, 50);
  assert.equal(validateAiText(czech(49), "", { minChars: 50 }), null);
  assert.equal(validateAiText(czech(300), "", { maxChars: 299 }), null);
  assert.equal(validateAiText(czech(300), "", { maxChars: 300 })?.length, 300);
  assert.equal(validateAiText(null, ""), null);
  assert.equal(validateAiText(GOOD, FACTS), GOOD);
  assert.equal(validateAiText(`  ${GOOD.replace(/ /g, "  \n ")}\n`, FACTS), GOOD);
});

test("ai-text: validateAiText – zakázané vzory, jiná písma, čeština, čísla z podkladů", () => {
  const ok = (s) => validateAiText(s, FACTS);
  assert.equal(ok(GOOD), GOOD);
  for (const bad of ["https://x.cz", "http://x.cz", "www.x.cz", "#", "*", "_", "`", ">", "|"]) assert.equal(ok(`${GOOD} ${bad}`), null, bad);
  assert.equal(ok(`${GOOD} As an AI, I`), null);
  assert.equal(ok(`${GOOD} Jako AI`), null);
  assert.equal(ok(`${GOOD} jako ai`), null, "bez ohledu na velikost písmen");
  assert.equal(ok(`${GOOD} a ověřit`), `${GOOD} a ověřit`);
  assert.equal(ok(`${GOOD} s开始`), null);
  assert.equal(ok(`${GOOD} Привет`), null);
  assert.equal(ok(`${GOOD} مرحبا`), null);
  assert.equal(ok(`${GOOD} ひらがな`), null);
  assert.equal(ok(`${GOOD} 한국어`), null);
  assert.equal(ok(`${GOOD} 99`), null, "číslo mimo podklady");
  assert.equal(ok(GOOD.replace("7,5", "7,6")), null);
  assert.equal(ok(GOOD.replace("1 736", "1 737")), null);
  assert.equal(ok(GOOD.replace("1 736", "1736")), GOOD.replace("1 736", "1736"), "mezery v tisících nevadí");
  assert.equal(validateAiText("The water supply was interrupted on the street today and it will take several hours to repair the broken pipe by the utility company workers. More".repeat(1), ""), null, "bez české diakritiky");
  assert.equal(validateAiText("The water supply was interrupted on the street today and it will take several hours to repair the broken pipe by the utility company ž workers.", ""), "The water supply was interrupted on the street today and it will take several hours to repair the broken pipe by the utility company ž workers.");
});

test("ai-text: textModel – placený model jen s klíčem i modelem", () => {
  assert.equal(textModel({}), AI_MODEL);
  assert.equal(textModel(undefined), AI_MODEL);
  assert.equal(textModel({ OPENROUTER_API_KEY: "k" }), AI_MODEL);
  assert.equal(textModel({ TEXT_MODEL: "m/x" }), AI_MODEL);
  assert.equal(textModel({ OPENROUTER_API_KEY: "k", TEXT_MODEL: "m/x" }), "m/x");
  assert.equal(AI_MODEL, "@cf/google/gemma-4-26b-a4b-it");
});

test("ai-text: Workers AI – sestavení požadavku, tvary odpovědi, zamítnutí kontrolou, výjimka", async (t) => {
  const log = captureLog(t);
  const calls = [];
  const mk = (resp) => ({ AI: { run: async (model, args) => (calls.push({ model, args }), typeof resp === "function" ? resp() : resp) } });
  const r = await aiRewriteWithModel(mk({ response: GOOD }), FACTS, "Přepiš.");
  assert.deepEqual(r, { text: GOOD, model: AI_MODEL });
  assert.equal(calls[0].model, AI_MODEL);
  assert.equal(calls[0].args.max_tokens, 600);
  assert.equal(calls[0].args.temperature, 0.3);
  assert.deepEqual(calls[0].args.chat_template_kwargs, { enable_thinking: false });
  assert.equal(calls[0].args.messages.length, 2);
  assert.equal(calls[0].args.messages[0].role, "system");
  assert.match(calls[0].args.messages[0].content, /^Jsi redaktor českého zpravodajského webu o výpadcích vody, elektřiny a tepla\. Píšeš věcně/);
  assert.match(calls[0].args.messages[0].content, /Používej POUZE fakta a čísla z podkladů\. .*Každé číslo opiš přesně tak, jak je v podkladech\.$/);
  assert.deepEqual(calls[0].args.messages[1], { role: "user", content: `Přepiš.\n\nPodklady:\n${FACTS}` });
  await aiRewriteWithModel(mk({ response: GOOD }), FACTS, "x", { maxTokens: 77 });
  assert.equal(calls[1].args.max_tokens, 77);
  // jiné tvary odpovědi
  assert.equal((await aiRewriteWithModel(mk(GOOD), FACTS, "x"))?.text, GOOD);
  assert.equal((await aiRewriteWithModel(mk({ choices: [{ message: { content: GOOD } }] }), FACTS, "x"))?.text, GOOD);
  assert.equal(await aiRewriteWithModel(mk({}), FACTS, "x"), null);
  assert.equal(await aiRewriteWithModel(mk(null), FACTS, "x"), null);
  assert.equal(await aiRewrite(mk({ response: GOOD }), FACTS, "x"), GOOD);
  assert.equal(await aiRewrite(mk({}), FACTS, "x"), null);
  // vlastní meze se předávají validaci
  assert.equal(await aiRewrite(mk({ response: GOOD }), FACTS, "x", { maxChars: 100 }), null);
  // log
  log.length = 0;
  assert.equal(await aiRewriteWithModel(mk({ response: "krátké" }), FACTS, "x"), null);
  assert.deepEqual(log, [{ ai: "zamítnuto kontrolou", model: AI_MODEL }]);
  log.length = 0;
  assert.equal(await aiRewriteWithModel(mk(() => { throw new Error("kvóta vyčerpána"); }), FACTS, "x"), null);
  assert.deepEqual(log, [{ ai: "kvóta vyčerpána", model: AI_MODEL }]);
  log.length = 0;
  await aiRewriteWithModel(mk(() => { throw new Error("y".repeat(300)); }), FACTS, "x");
  assert.equal(log[0].ai.length, 200);
  log.length = 0;
  await aiRewriteWithModel(mk(() => { throw "řetězec"; }), FACTS, "x");
  assert.deepEqual(log, [{ ai: "řetězec", model: AI_MODEL }]);
  // bez AI vazby a bez klíče nic nevolá
  assert.equal(await aiRewriteWithModel({}, FACTS, "x"), null);
  assert.equal(await aiRewriteWithModel(undefined, FACTS, "x"), null);
});

test("ai-text: OpenRouter – požadavek, přednost před Gemmou, záložní Gemma při selhání", async (t) => {
  const log = captureLog(t);
  const seen = [];
  let reply = () => new Response(JSON.stringify({ choices: [{ message: { content: GOOD } }] }), { status: 200 });
  globalThis.fetch = async (url, init) => (seen.push({ url, init }), reply());
  t.after(() => {
    globalThis.fetch = async () => new Response("{}", { status: 503 });
  });
  const aiCalls = [];
  const env = { OPENROUTER_API_KEY: "klic-test", TEXT_MODEL: "vendor/model-x", AI: { run: async () => (aiCalls.push(1), { response: GOOD }) } };
  const r = await aiRewriteWithModel(env, FACTS, "Přepiš.");
  assert.deepEqual(r, { text: GOOD, model: "vendor/model-x" });
  assert.equal(aiCalls.length, 0, "Gemma se nevolá, když placený model uspěl");
  assert.equal(seen[0].url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(seen[0].init.method, "POST");
  assert.deepEqual(seen[0].init.headers, { Authorization: "Bearer klic-test", "Content-Type": "application/json", "HTTP-Referer": "https://vypadlo.cz", "X-Title": "vypadlo.cz" });
  const body = JSON.parse(seen[0].init.body);
  assert.equal(body.model, "vendor/model-x");
  assert.equal(body.max_tokens, 1500);
  assert.equal(body.temperature, 0.3);
  assert.deepEqual(body.reasoning, { effort: "low", exclude: true });
  assert.equal(body.messages[0].role, "system");
  assert.deepEqual(body.messages[1], { role: "user", content: `Přepiš.\n\nPodklady:\n${FACTS}` });
  assert.ok(seen[0].init.signal instanceof AbortSignal);
  await aiRewriteWithModel(env, FACTS, "x", { maxTokens: 321 });
  assert.equal(JSON.parse(seen[1].init.body).max_tokens, 321);
  // HTTP chyba -> Gemma
  reply = () => new Response(JSON.stringify({ error: { message: "rate" } }), { status: 429 });
  const r2 = await aiRewriteWithModel(env, FACTS, "x");
  assert.deepEqual(r2, { text: GOOD, model: AI_MODEL });
  assert.equal(log.find((l) => l.model === "vendor/model-x").ai, 'OpenRouter 429 {"message":"rate"}');
  // 200 s polem error
  log.length = 0;
  reply = () => new Response(JSON.stringify({ error: { message: "x".repeat(300) } }), { status: 200 });
  await aiRewriteWithModel(env, FACTS, "x");
  assert.equal(log[0].ai, `OpenRouter 200 ${JSON.stringify({ message: "x".repeat(300) }).slice(0, 120)}`);
  // nečitelné tělo s chybou
  log.length = 0;
  reply = () => new Response("<html>", { status: 502 });
  await aiRewriteWithModel(env, FACTS, "x");
  assert.equal(log[0].ai, 'OpenRouter 502 ""');
  // prázdná odpověď -> zamítnuto a Gemma
  log.length = 0;
  reply = () => new Response(JSON.stringify({ choices: [] }), { status: 200 });
  assert.equal((await aiRewriteWithModel(env, FACTS, "x")).model, AI_MODEL);
  assert.deepEqual(log[0], { ai: "zamítnuto kontrolou", model: "vendor/model-x" });
  // placený model neprojde kontrolou čísel a Gemma také ne -> null, obě zamítnutí zalogována
  log.length = 0;
  reply = () => new Response(JSON.stringify({ choices: [{ message: { content: `${GOOD} 4242` } }] }), { status: 200 });
  const envBad = { ...env, AI: { run: async () => ({ response: `${GOOD} 999` }) } };
  assert.equal(await aiRewriteWithModel(envBad, FACTS, "x"), null);
  assert.deepEqual(log, [{ ai: "zamítnuto kontrolou", model: "vendor/model-x" }, { ai: "zamítnuto kontrolou", model: AI_MODEL }]);
  // bez AI vazby jen placený model
  reply = () => new Response(JSON.stringify({ choices: [{ message: { content: GOOD } }] }), { status: 200 });
  assert.deepEqual(await aiRewriteWithModel({ OPENROUTER_API_KEY: "k", TEXT_MODEL: "m" }, FACTS, "x"), { text: GOOD, model: "m" });
});

// ---------------------------------------------------------------- reconfirm

const KEYS = { UNSUB_KEY: "unsub-test-klic", MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>" };
function reconfirmCtx(subs) {
  const sent = [];
  const saved = [];
  const deleted = [];
  const store = {
    listSubs: async () => subs,
    saveSub: async (s) => saved.push(JSON.parse(JSON.stringify(s))),
    deleteSub: async (id) => deleted.push(id),
  };
  const env = { ...KEYS, EMAIL: { send: async (m) => sent.push(m) } };
  return { store, env, sent, saved, deleted };
}
const mkSub = (id, extra = {}) => ({ id: `s${id}`, channel: "email", confirmed: true, email: `u${id}@example.cz`, nazev: "Dlouhá 1, Praha", origin: "https://vypadlo.cz", token: "t", created: new Date(NOW - 400 * DAY).toISOString(), ...extra });

test("reconfirm: konstanty a podpis/odkaz", async () => {
  assert.equal(RECONFIRM_AFTER, 365 * DAY);
  assert.equal(RECONFIRM_GRACE, 30 * DAY);
  const env = { UNSUB_KEY: "k" };
  assert.equal(await reconfirmSig(env, "abc"), await hmac("k", "reconfirm:abc"));
  assert.notEqual(await reconfirmSig(env, "abc"), await reconfirmSig(env, "abd"));
  assert.equal(await reconfirmLink(env, { origin: "https://vypadlo.cz", id: "abc" }), `https://vypadlo.cz/api/reconfirm?id=abc&sig=${await hmac("k", "reconfirm:abc")}`);
});

test("reconfirm: bez DB nebo UNSUB_KEY se přeskočí", async () => {
  const { env } = reconfirmCtx([]);
  assert.deepEqual(await runReconfirm(env, null, NOW), { skipped: "bez DB nebo UNSUB_KEY" });
  assert.deepEqual(await runReconfirm({ ...env, UNSUB_KEY: "" }, reconfirmCtx([]).store, NOW), { skipped: "bez DB nebo UNSUB_KEY" });
});

test("reconfirm: dotaz přesně po roce, základ = reconfirmedAt > confirmedAt > created, jen potvrzené e-maily", async () => {
  const iso = (ms) => new Date(ms).toISOString();
  const subs = [
    mkSub(1, { confirmedAt: iso(NOW - RECONFIRM_AFTER) }), // přesně rok: ještě ne
    mkSub(2, { confirmedAt: iso(NOW - RECONFIRM_AFTER - 1) }), // o ms víc: ano
    mkSub(3, { confirmedAt: iso(NOW - 10 * DAY), created: iso(NOW - 500 * DAY) }), // confirmedAt přednost před created
    mkSub(4, { reconfirmedAt: iso(NOW - 10 * DAY), confirmedAt: iso(NOW - 500 * DAY) }), // reconfirmedAt přednost
    mkSub(5, { created: iso(NOW - 366 * DAY) }), // jen created
    mkSub(6, { confirmedAt: iso(NOW - 500 * DAY), confirmed: false }),
    mkSub(7, { confirmedAt: iso(NOW - 500 * DAY), channel: "push" }),
    mkSub(8, { created: "nesmysl" }), // NaN se nesmí chovat jako „po roce“
  ];
  const { env, store, sent, saved, deleted } = reconfirmCtx(subs);
  const r = await runReconfirm(env, store, NOW);
  assert.deepEqual(r, { asked: 2, removed: 0 });
  assert.deepEqual(saved.map((s) => s.id), ["s2", "s5"]);
  assert.ok(saved.every((s) => s.reconfirmAskedAt === iso(NOW)));
  assert.deepEqual(deleted, []);
  assert.deepEqual(sent.map((m) => m.to), ["u2@example.cz", "u5@example.cz"]);
});

test("reconfirm: odeslaný e-mail – předmět, odkazy, hlavičky", async () => {
  const sub = mkSub(1, { id: "abc123", nazev: "Dlouhá 1, Praha", confirmedAt: new Date(NOW - 400 * DAY).toISOString() });
  const { env, store, sent } = reconfirmCtx([sub]);
  await runReconfirm(env, store, NOW);
  assert.equal(sent.length, 1);
  const m = sent[0];
  const sig = await hmac(KEYS.UNSUB_KEY, "reconfirm:abc123");
  const unsubSig = await hmac(KEYS.UNSUB_KEY, "unsub:abc123");
  assert.equal(m.to, "u1@example.cz");
  assert.equal(m.subject, "Chcete dál dostávat upozornění pro Dlouhá 1?");
  assert.deepEqual(m.from, { email: "upozorneni@vypadlo.cz", name: "vypadlo.cz" });
  assert.ok(m.html.includes(`href="https://vypadlo.cz/api/reconfirm?id=abc123&amp;sig=${sig}"`) || m.html.includes(`https://vypadlo.cz/api/reconfirm?id=abc123&sig=${sig}`), "odkaz na potvrzení");
  assert.ok(m.html.includes(`https://vypadlo.cz/api/unsubscribe?id=abc123&amp;sig=${unsubSig}`) || m.html.includes(`https://vypadlo.cz/api/unsubscribe?id=abc123&sig=${unsubSig}`), "odkaz na odhlášení");
  assert.equal(m.headers["List-Unsubscribe"], `<https://vypadlo.cz/api/unsubscribe?id=abc123&sig=${unsubSig}>`);
  assert.equal(m.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

test("reconfirm: výpis dotazů je omezen na 5 za běh; po 30 dnech bez odezvy smazat (hranice), jinak ponechat", async () => {
  const iso = (ms) => new Date(ms).toISOString();
  const many = () => Array.from({ length: 8 }, (_, i) => mkSub(i + 1, { confirmedAt: iso(NOW - 400 * DAY) }));
  const a = reconfirmCtx(many());
  assert.deepEqual(await runReconfirm(a.env, a.store, NOW), { asked: 5, removed: 0 });
  assert.deepEqual(a.sent.map((m) => m.to), ["u1", "u2", "u3", "u4", "u5"].map((u) => `${u}@example.cz`));
  assert.deepEqual(a.saved.map((s) => s.id), ["s1", "s2", "s3", "s4", "s5"]);
  // grace: přesně 30 dní ještě ne, o ms víc smazat; dotazovaní se znovu nikdy neptají
  const asked = (ms) => mkSub(1, { confirmedAt: iso(NOW - 400 * DAY), reconfirmAskedAt: iso(NOW - ms) });
  const b = reconfirmCtx([{ ...asked(RECONFIRM_GRACE), id: "hranice" }, { ...asked(RECONFIRM_GRACE + 1), id: "po" }, { ...asked(DAY), id: "cerstvy" }]);
  assert.deepEqual(await runReconfirm(b.env, b.store, NOW), { asked: 0, removed: 1 });
  assert.deepEqual(b.deleted, ["po"]);
  assert.equal(b.sent.length, 0);
  assert.equal(b.saved.length, 0);
  // smazání nezabírá místo v limitu dotazů
  const c = reconfirmCtx([...Array.from({ length: 3 }, (_, i) => ({ ...asked(40 * DAY), id: `x${i}` })), ...many()]);
  assert.deepEqual(await runReconfirm(c.env, c.store, NOW), { asked: 5, removed: 3 });
});

test("reconfirm: chyba odeslání – odběr zůstane a nic se neuloží; potlačená adresa odběr smaže; chybějící adresa se přeskočí", async () => {
  const iso = (ms) => new Date(ms).toISOString();
  const old = { confirmedAt: iso(NOW - 400 * DAY) };
  const gone = Object.assign(new Error("suppressed"), { code: "E_RECIPIENT_SUPPRESSED" });
  const sent = [];
  const saved = [];
  const deleted = [];
  const store = { listSubs: async () => [mkSub(1, old), mkSub(2, old), mkSub(4, old)], saveSub: async (s) => saved.push(s.id), deleteSub: async (id) => deleted.push(id) };
  const env = {
    ...KEYS,
    EMAIL: {
      send: async (m) => {
        if (m.to === "u1@example.cz") throw new Error("dočasná chyba");
        if (m.to === "u2@example.cz") throw gone;
        sent.push(m.to);
      },
    },
  };
  assert.deepEqual(await runReconfirm(env, store, NOW), { asked: 1, removed: 1 });
  assert.deepEqual(sent, ["u4@example.cz"]);
  assert.deepEqual(saved, ["s4"]);
  assert.deepEqual(deleted, ["s2"]);
});

// ---------------------------------------------------------------- selftest

test("selftest: výsledky, časy v ms, zápis do meta, volání s pevným dotazem a bodem", async (t) => {
  let clock = 1000;
  t.mock.method(Date, "now", () => (clock += 250));
  const calls = [];
  const r = await runSelfTest(null, {
    now: NOW,
    suggest: async (q, n) => (calls.push(["suggest", q, n]), [{ key: "k1", nazev: "Dykova 10, Praha" }, { key: "k2", nazev: "jiná" }]),
    lookupAddress: async (key, nazev) => (calls.push(["adresa", key, nazev]), { ok: 1 }),
    lookupPosition: async (lat, lon) => (calls.push(["poloha", lat, lon]), [1]),
  });
  assert.deepEqual(calls, [["suggest", "Dykova 10, Praha", 3], ["adresa", "k1", "Dykova 10, Praha"], ["poloha", 50.07612, 14.452]]);
  assert.deepEqual(r, { at: "2026-12-31T10:00:00.000Z", hledani: { ms: 250, ok: true }, adresa: { ms: 250, ok: true }, poloha: { ms: 250, ok: true } });
});

test("selftest: neúspěchy – bez výsledku hledání, výjimka (ořez chyby na 120), falešný výsledek; zápis do D1 meta", async (t) => {
  const db = await memoryD1();
  const env = db ? { DB: db } : null;
  t.mock.method(Date, "now", () => 5000);
  const r = await runSelfTest(env, {
    now: NOW,
    suggest: async () => [],
    lookupAddress: async () => assert.fail("nemá se volat"),
    lookupPosition: async () => {
      throw new Error("x".repeat(200));
    },
  });
  assert.deepEqual(r.hledani, { ms: 0, ok: false });
  assert.deepEqual(r.adresa, { ms: 0, ok: false, error: "bez výsledku hledání" });
  assert.deepEqual(r.poloha, { ms: 0, ok: false, error: "x".repeat(120) });
  const r2 = await runSelfTest(env, { now: NOW, suggest: async () => { throw "plain"; }, lookupAddress: async () => null, lookupPosition: async () => 0 });
  assert.deepEqual(r2.hledani, { ms: 0, ok: false, error: "plain" });
  assert.deepEqual(r2.poloha, { ms: 0, ok: false });
  assert.equal(r2.adresa.error, "bez výsledku hledání");
  const r3 = await runSelfTest(env, { now: NOW, suggest: async () => [{ key: "k", nazev: "n" }], lookupAddress: async () => null, lookupPosition: async () => 1 });
  assert.deepEqual(r3.adresa, { ms: 0, ok: false });
  if (db) {
    const row = await db.prepare("SELECT v FROM meta WHERE k = 'rychlost'").first();
    assert.deepEqual(JSON.parse(row.v), r3, "poslední výsledek přepsal předchozí");
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM meta WHERE k = 'rychlost'").first()).n, 1);
  }
});

test("selftest: selfTestProblems – prahy (2 s, 3 h), formát, pořadí a texty", () => {
  assert.equal(SLOW_MS, 2000);
  assert.equal(RESULT_MAX_AGE, 3 * 3600 * 1000);
  const at = new Date(NOW).toISOString();
  const ok = { ms: 100, ok: true };
  assert.deepEqual(selfTestProblems({ at, hledani: { ms: 2000, ok: true }, adresa: ok, poloha: ok }, NOW), [], "přesně 2 s ještě není pomalé");
  assert.deepEqual(selfTestProblems({ at, hledani: { ms: 2001, ok: true }, adresa: ok, poloha: ok }, NOW), [{ zdroj: "web", proc: "hledání adresy trvá 2,0 s" }]);
  assert.deepEqual(selfTestProblems({ at, hledani: { ms: 1500, ok: false }, adresa: { ms: 0, ok: false, error: "bez výsledku hledání" }, poloha: { ms: 12345, ok: false, error: "HTTP 500" } }, NOW), [
    { zdroj: "web", proc: "hledání adresy: bez výsledku (1,5 s)" },
    { zdroj: "web", proc: "výběr adresy: bez výsledku hledání (0,0 s)" },
    { zdroj: "web", proc: "„Moje poloha“: HTTP 500 (12,3 s)" },
  ]);
  // pomalé a zároveň neúspěšné = jen chyba; chybějící položka se přeskočí
  assert.deepEqual(selfTestProblems({ at, adresa: { ms: 9000, ok: false } }, NOW), [{ zdroj: "web", proc: "výběr adresy: bez výsledku (9,0 s)" }]);
  // stáří výsledku
  const slow = { adresa: { ms: 5000, ok: true } };
  assert.equal(selfTestProblems({ at: new Date(NOW - RESULT_MAX_AGE).toISOString(), ...slow }, NOW).length, 1, "přesně 3 h se ještě hlásí");
  assert.deepEqual(selfTestProblems({ at: new Date(NOW - RESULT_MAX_AGE - 1).toISOString(), ...slow }, NOW), []);
  assert.deepEqual(selfTestProblems(null, NOW), []);
  assert.deepEqual(selfTestProblems({ ...slow }, NOW), []);
});

// ---------------------------------------------------------------- probes

test("probes: probeDue – 36 slotů po 10 minutách, krok podle počtu sond, vzorek mimo rozvrh = null", () => {
  assert.equal(PROBES.length, 13);
  const at = (slot) => new Date(Date.parse("2026-12-01T00:00:00Z") + slot * 600000 + 5000);
  const list = [{ key: "a" }, { key: "b" }, { key: "c" }];
  // 3 sondy: 36 slotů, krok 12: sloty 0, 12, 24
  const slotOf = (ms) => Math.floor(ms / 600000) % 36;
  const sched = [];
  for (let i = 0; i < 36; i++) sched.push(probeDue(at(i), list)?.key ?? null);
  const byslot = new Map(sched.map((k, i) => [slotOf(at(i).getTime()), k]));
  assert.deepEqual([...byslot.entries()].filter(([, k]) => k).sort((x, y) => x[0] - y[0]), [[0, "a"], [12, "b"], [24, "c"]]);
  // výchozí PROBES (13): krok 2, sloty 0,2,…,24 -> probes[0..12], dál nic
  const real = new Map();
  for (let i = 0; i < 36; i++) {
    const p = probeDue(at(i));
    real.set(slotOf(at(i).getTime()), p?.key ?? null);
  }
  for (let s = 0; s < 36; s++) assert.equal(real.get(s), s % 2 === 0 && s / 2 < PROBES.length ? PROBES[s / 2].key : null, `slot ${s}`);
  // jediná sonda: krok 36, jen slot 0
  const one = [{ key: "x" }];
  assert.equal(probeDue(new Date(0), one).key, "x");
  assert.equal(probeDue(new Date(600000), one), null);
  assert.equal(probeDue(new Date(36 * 600000), one).key, "x");
  // sond je víc než sloty: krok 1
  const lots = Array.from({ length: 40 }, (_, i) => ({ key: `p${i}` }));
  assert.equal(probeDue(new Date(5 * 600000), lots).key, "p5");
  assert.equal(probeDue(new Date(35 * 600000), lots).key, "p35");
  // uvnitř slotu je čas jedno, další slot jiný
  assert.equal(probeDue(new Date(0 + 599999), list).key, "a");
  assert.equal(probeDue(new Date(600000), list), null);
});

test("probes: cleanSample, storedSample (PII) a pick funkce vybraných sond", () => {
  assert.equal(cleanSample("<p>a</p>\n\n   <script>x()</script><STYLE>.a{}</STYLE><svg><g/></svg><!-- c -->  b"), "<p>a</p> b");
  assert.equal(cleanSample("a    b\t\tc"), "a b c");
  assert.equal(cleanSample("x".repeat(100), 10), "x".repeat(10));
  assert.equal(cleanSample("x".repeat(70000)).length, 60000);
  assert.equal(cleanSample(null), "");
  assert.equal(cleanSample(undefined, 5), "");
  assert.equal(storedSample("<p>Kontakt: jan.novak@example.cz, tel. +420 777 123 456</p><script>1</script>").includes("jan.novak@example.cz"), false);
  assert.equal(storedSample("<p>Kontakt: jan.novak@example.cz</p><script>1</script>").includes("script"), false);
  const by = (k) => PROBES.find((p) => p.key === k);
  // GasNet: html od id="main", SVG atributy zvlášť
  const gn = by("gasnet").pick('<nav>menu</nav><div class="x"><div id="main"><h2>Odstávka</h2><svg><path data-region="Brno" id="r1" title="Jihomoravský"/></svg></div>');
  assert.ok(gn.startsWith('<div id="main"><h2>Odstávka</h2>'));
  assert.ok(!gn.slice(0, gn.indexOf("\nSVG:")).includes("path"));
  assert.ok(gn.endsWith('\nSVG: data-region="Brno" id="r1" title="Jihomoravský"'));
  assert.ok(!by("gasnet").pick('id="main">abc').startsWith("bez id=main"), "id=main na samém začátku se pozná");
  assert.equal(by("gasnet").pick("<p>x</p>"), "bez id=main, konec stránky: <p>x</p>");
  assert.equal(by("gasnet").pick('<div id="main">a</div><svg><x id="q"/></svg><svg><y id="q"/></svg>').endsWith('\nSVG: id="q"'), true, "duplicitní atributy jen jednou");
  assert.equal(by("gasnet").pick("x".repeat(100000)).length, "bez id=main, konec stránky: ".length + 30000);
  // ETAS
  assert.equal(by("etas").pick('<main><div class="row list-outages"> A </div></div></div></main>'), "A");
  assert.equal(by("etas").pick("<main>nic</main>"), "nečekaný tvar stránky: bez list-outages");
  assert.equal(by("etas").pick("a list-outages b").startsWith("nečekaný tvar stránky:  b"), true);
  assert.equal(by("etas").pick(null), "nečekaný tvar stránky: bez list-outages");
  assert.ok(by("etas").empty.test("") && by("etas").empty.test("  ") && !by("etas").empty.test("x"));
  // TCB
  assert.equal(by("tcb").pick('<a href="omezeni-dodavek/?fid=1">x</a><a href="omezeni-dodavek/?fid=1">y</a><a href="omezeni-dodavek/?fid=22">z</a>'), '["omezeni-dodavek/?fid=1","omezeni-dodavek/?fid=22"]');
  assert.equal(by("tcb").pick(null), "[]");
  // CTZ
  assert.equal(by("ctz").pick("<p>úvod</p><h3>ODSTÁVKA TEPLA</h3><p>2. 12. Mařatice</p>"), "ODSTÁVKA TEPLA 2. 12. Mařatice");
  assert.equal(by("ctz").pick("<p>nic</p>"), "nečekaný tvar stránky (3 znaků): nic");
  assert.equal(by("ctz").pick("<p>HAVÁRIE</p>"), "HAVÁRIE");
  assert.equal(by("ctz").pick("<p>x</p><i>HAVÁRIE</i>" + "y".repeat(4000)).length, 3000);
  // Teplo Zlín
  const tz = by("teplozlin").pick("<tr><td>A 1. 2.</td></tr><tr><td>Všichni odběratelé 1. 2.</td></tr><tr><td>Aktuální informace 3. 4.</td></tr><tr><td>bez data</td></tr><tr><td>B 12.  3. 2026</td></tr>");
  assert.equal(tz, "A 1. 2.\nB 12. 3. 2026");
  assert.equal(by("teplozlin").pick(null), "");
  // regulární výrazy „prázdno“
  assert.ok(by("cezd").empty.test("[]") && by("cezd").empty.test(" null ") && by("cezd").empty.test("") && !by("cezd").empty.test('[{"a":1}]'));
  assert.ok(by("vakvs").empty.test('{"list":[],"feed":[]}') && !by("vakvs").empty.test('{"list":[1],"feed":[]}'));
  assert.ok(by("setep").empty.test("Neevidujeme žádné odstávky") && !by("setep").empty.test("Odstávka"));
  assert.ok(by("tstrak").empty.test("bez hlášených poruch") && by("tpi").empty.test("neprobíhá žádná odstávka"));
});

test("probes: runProbe – požadavek, uložený řádek, hash, příznak změny, historie a první neprázdný vzorek", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const log = captureLog(t);
  const env = { DB: db };
  const get = async (k) => {
    const r = await db.prepare("SELECT v FROM meta WHERE k = ?").bind(k).first();
    return r ? JSON.parse(r.v) : null;
  };
  const probe = { key: "tst", url: "https://example.cz/p", empty: /nic tu není/ };
  assert.equal(await runProbe({}, probe, {}), null);
  assert.equal(await runProbe(env, null, {}), null);
  const fetched = [];
  let page = "<p>nic tu není</p><script>1</script>";
  const fetcher = async (url, opts) => (fetched.push([url, opts]), page);
  const t1 = new Date("2026-12-31T06:00:00Z");
  assert.deepEqual(await runProbe(env, probe, { now: t1, fetcher }), { key: "tst", empty: true, changed: true });
  assert.deepEqual(fetched[0], ["https://example.cz/p", { timeoutMs: 15000 }]);
  const row1 = await get("probe:tst");
  assert.deepEqual(row1, { url: "https://example.cz/p", at: t1.toISOString(), hash: hashKey("nic tu není"), empty: true, sample: "<p>nic tu není</p>", since: t1.toISOString() });
  assert.equal(await get("probe:tst:prvni"), null);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM meta WHERE k LIKE 'probe:tst:v:%'").first()).n, 0);
  assert.equal(log.length, 0);
  // beze změny: sample a since se drží, at se posune
  const t2 = new Date("2026-12-31T12:00:00Z");
  page = "<p>nic   tu není</p><!-- jiný komentář -->";
  assert.deepEqual(await runProbe(env, probe, { now: t2, fetcher }), { key: "tst", empty: true, changed: false });
  assert.deepEqual(await get("probe:tst"), { ...row1, at: t2.toISOString() });
  // změna na neprázdnou
  const t3 = new Date("2026-12-31T18:00:00Z");
  page = "<p>Odstávka Dlouhá 1</p> nonce123 token=abc <style>x{}</style>";
  assert.deepEqual(await runProbe(env, probe, { now: t3, fetcher }), { key: "tst", empty: false, changed: true });
  const row3 = await get("probe:tst");
  assert.equal(row3.empty, false);
  assert.equal(row3.hash, hashKey("Odstávka Dlouhá 1"), "nonce/token se do otisku nezahrnují");
  assert.equal(row3.since, t3.toISOString());
  assert.equal(row3.sample, "<p>Odstávka Dlouhá 1</p> nonce123 token=abc ");
  assert.deepEqual(await get("probe:tst:prvni"), { url: "https://example.cz/p", at: t3.toISOString(), sample: row3.sample });
  assert.deepEqual(await get(`probe:tst:v:${t3.toISOString()}`), { url: "https://example.cz/p", at: t3.toISOString(), sample: row3.sample });
  assert.deepEqual(log, [{ probe: "tst", empty: false, note: "zdroj má položku – napsat parser podle vzorku v meta" }]);
  // stejná neprázdná stránka později: žádná nová historie, první vzorek zůstává, since se drží
  const t4 = new Date("2026-12-31T19:00:00Z");
  assert.deepEqual(await runProbe(env, probe, { now: t4, fetcher }), { key: "tst", empty: false, changed: false });
  assert.equal((await get("probe:tst")).since, t3.toISOString());
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM meta WHERE k LIKE 'probe:tst:v:%'").first()).n, 1);
  // jiná neprázdná: první vzorek se nepřepíše, historie přibude
  page = "<p>Jiná odstávka</p>";
  await runProbe(env, probe, { now: new Date("2026-12-31T20:00:00Z"), fetcher });
  assert.equal((await get("probe:tst:prvni")).at, t3.toISOString());
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM meta WHERE k LIKE 'probe:tst:v:%'").first()).n, 2);
  assert.equal(log.length, 3);
});

test("probes: runProbe – historie se ořezává na 20 nejnovějších, jen vlastní sondy", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  captureLog(t);
  const env = { DB: db };
  const probe = { key: "h", url: "https://example.cz/h", empty: /^$/ };
  await db.prepare("INSERT INTO meta (k, v) VALUES ('probe:hh:v:2020', '1')").run();
  let n = 0;
  for (let i = 0; i < 23; i++) await runProbe(env, probe, { now: new Date(Date.parse("2026-12-31T00:00:00Z") + i * 60000), fetcher: async () => `<p>stav ${++n}</p>` });
  const ks = (await db.prepare("SELECT k FROM meta WHERE k LIKE 'probe:h:v:%' ORDER BY k").all()).results.map((r) => r.k);
  assert.equal(ks.length, 20);
  assert.equal(ks[0], `probe:h:v:${new Date(Date.parse("2026-12-31T00:00:00Z") + 3 * 60000).toISOString()}`);
  assert.equal(ks.at(-1), `probe:h:v:${new Date(Date.parse("2026-12-31T00:00:00Z") + 22 * 60000).toISOString()}`);
  assert.ok(await db.prepare("SELECT k FROM meta WHERE k = 'probe:hh:v:2020'").first(), "jiná sonda se nemaže");
});

test("probes: runProbe – hlavičky a Accept podle sondy, pick a test prázdnosti nad správným vstupem", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  captureLog(t);
  const env = { DB: db };
  const seen = [];
  const fetcher = (body) => async (url, opts) => (seen.push(opts), body);
  const r1 = await runProbe(env, { key: "j", url: "https://e.cz/j", empty: /^\s*\[\s*\]\s*$/, accept: "application/json", headers: true }, { fetcher: fetcher("[]") });
  assert.deepEqual(seen[0], { timeoutMs: 15000, accept: "application/json", headers: { "X-Requested-With": "xmlhttprequest" } });
  assert.equal(r1.empty, true, "u JSON se prázdnost testuje na surovém textu (ne na otisku bez značek)");
  const r2 = await runProbe(env, { key: "j2", url: "https://e.cz/j2", empty: /^\[\]$/, accept: "application/json" }, { fetcher: fetcher("[]") });
  assert.equal(r2.empty, true);
  assert.deepEqual(seen[1], { timeoutMs: 15000, accept: "application/json" });
  // pick: stránka se zúží a prázdnost se testuje na výsledku pick
  const pick = (h) => h.replace(/^.*MAIN:/s, "");
  const r3 = await runProbe(env, { key: "p", url: "https://e.cz/p", empty: /^<b>x<\/b>$/, pick }, { fetcher: fetcher("šum MAIN:<b>x</b>") });
  assert.equal(r3.empty, true);
  assert.equal(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:p'").first()).v).sample, "<b>x</b>");
  assert.deepEqual(seen[2], { timeoutMs: 15000 });
  // bez accept/pick se test provádí na textu bez značek
  const r4 = await runProbe(env, { key: "t", url: "https://e.cz/t", empty: /^ahoj$/ }, { fetcher: fetcher("<p>ahoj</p>") });
  assert.equal(r4.empty, true);
  const r5 = await runProbe(env, { key: "t2", url: "https://e.cz/t2", empty: /<p>/ }, { fetcher: fetcher("<p>ahoj</p>") });
  assert.equal(r5.empty, false);
});

test("probes: runProbe – chyba stažení se zapíše k vzorku (ořez 200), původní data zůstanou, výjimka se předá dál", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db };
  const probe = { key: "e", url: "https://e.cz/e", empty: /nic/ };
  const get = async () => JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:e'").first()).v);
  const e1 = new Date("2026-12-31T05:00:00Z");
  await assert.rejects(runProbe(env, probe, { now: e1, fetcher: async () => { throw new Error("HTTP 403"); } }), /HTTP 403/);
  assert.deepEqual(await get(), { url: "https://e.cz/e", errorAt: e1.toISOString(), error: "HTTP 403" });
  await runProbe(env, probe, { now: new Date("2026-12-31T06:00:00Z"), fetcher: async () => "<p>nic</p>" });
  const ok = await get();
  const e2 = new Date("2026-12-31T07:00:00Z");
  await assert.rejects(runProbe(env, probe, { now: e2, fetcher: async () => { throw new Error("x".repeat(300)); } }));
  assert.deepEqual(await get(), { ...ok, errorAt: e2.toISOString(), error: "x".repeat(200) });
  await assert.rejects(runProbe(env, probe, { now: e2, fetcher: async () => { throw "text"; } }), (x) => x === "text");
  assert.equal((await get()).error, "text");
});

test("kontrola: seznamy jsou platné HTML – <ul> obsahuje jen <li>, vnořený seznam je uvnitř položky", () => {
  const body = (md) => kontrolaEmail(md).html.split("<body")[1];
  const valid = (html) => {
    // zásobník značek: rodič každého <ul> je <li> (nebo jiný prvek mimo seznam), rodič každého <li> je <ul>
    const stack = [];
    for (const [, close, tag] of html.matchAll(/<(\/?)(ul|li)\b[^>]*>/g)) {
      if (close) {
        assert.equal(stack.pop(), tag);
        continue;
      }
      const parent = stack[stack.length - 1];
      if (tag === "li") assert.equal(parent, "ul");
      else assert.notEqual(parent, "ul");
      stack.push(tag);
    }
    assert.deepEqual(stack, []);
  };
  valid(body("- a\n  - b\n    - c\n- d\n\ntext\n- e"));
  // skok rovnou na druhou úroveň: obal bez odrážky
  const jump = body("    - hluboko\n- mělce");
  valid(jump);
  assert.ok(jump.includes('<ul style="margin:0 0 10px;padding-left:20px">\n<li style="list-style:none">\n<ul style="margin:0 0 10px;padding-left:20px">\n<li style="margin:0 0 4px">hluboko'));
  // návrat o dvě úrovně zavře obě vnořené položky
  const back = body("- a\n  - b\n    - c\n- d");
  assert.ok(back.includes("c\n</li>\n</ul>\n</li>\n</ul>\n</li>\n<li style=\"margin:0 0 4px\">d"));
});
