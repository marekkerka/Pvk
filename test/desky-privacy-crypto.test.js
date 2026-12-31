// Pevné (mutačně ověřené) testy: HTML úřední desky, stav desek, dopady PVK, odstranění osobních údajů, kryptografie.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boardLinks, nearDate, htmlBoardNotices, pastByTitle, resolvePdf, deskyHtmlDue, DESKY_HTML_PER_RUN } from "../src/desky-html.js";
import { noticeKind } from "../src/desky.js";
import { handleDeskyStav, noticeSummary, accessOk } from "../src/desky-stav.js";
import { DESKY } from "../src/desky-list.js";
import { DESKY_HTML } from "../src/desky-html-list.js";
import { parseImpactAddress, endFromNote, havarieWithoutEvent, matchAddresses, pvkOnlyEvents, PVK_ONLY_MAX } from "../src/pvk-impacts.js";
import { scrubPii, pruneDebugData, DEBUG_DAYS } from "../src/privacy.js";
import { privacyPage, PRIVACY_CONTACT } from "../src/privacy-page.js";
import { b64u, unb64u, encryptText, decryptText, hmac, sha256, hashToken, sameString, tokenMatches, randomToken } from "../src/crypto.js";
import { memoryD1 } from "./d1.js";

const NOW = new Date("2026-12-22T10:00:00Z");
const fixture = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), "utf8");
const noNet = () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 503 });
  return () => (globalThis.fetch = orig);
};

// ───────────────────────── desky-html ─────────────────────────

test("deskyHtmlDue: kolo podle 10min okna, rozsah, prázdný seznam, výchozí dávka", () => {
  const list = Array.from({ length: 25 }, (_, i) => ({ u: `https://o${i}.cz`, obec: `O${i}` }));
  const at = (min) => new Date(min * 600000);
  const ids = (d) => d.map((b) => b.u.slice(9, -3));
  assert.deepEqual(ids(deskyHtmlDue(at(0), list, 10)), ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  assert.deepEqual(ids(deskyHtmlDue(at(1), list, 10)), ["10", "11", "12", "13", "14", "15", "16", "17", "18", "19"]);
  assert.deepEqual(ids(deskyHtmlDue(at(2), list, 10)), ["20", "21", "22", "23", "24"], "poslední kolo je kratší");
  assert.deepEqual(ids(deskyHtmlDue(at(3), list, 10)), ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"], "kolo se opakuje");
  assert.deepEqual(ids(deskyHtmlDue(new Date(599999), list, 10)), ids(list.slice(0, 10)), "okno končí přesně po 10 minutách");
  assert.deepEqual(ids(deskyHtmlDue(new Date(600000), list, 10)), ids(list.slice(10, 20)));
  assert.deepEqual(deskyHtmlDue(at(5), [], 10), []);
  assert.equal(DESKY_HTML_PER_RUN, 40);
  assert.deepEqual(deskyHtmlDue(at(1), list), list, "výchozí dávka 40 pojme celý malý seznam, kolo je jedno");
  const big = Array.from({ length: 100 }, (_, i) => ({ u: String(i) }));
  assert.deepEqual([deskyHtmlDue(at(0), big).length, deskyHtmlDue(at(1), big).length, deskyHtmlDue(at(2), big).length], [40, 40, 20]);
  assert.deepEqual(deskyHtmlDue(at(1), big)[0], { u: "40" });
  assert.equal(deskyHtmlDue(NOW).length, DESKY_HTML_PER_RUN, "výchozí seznam je DESKY_HTML");
  assert.ok(DESKY_HTML.includes(deskyHtmlDue(NOW)[0]));
});

test("boardLinks: přesný výstup – okolí odkazu, title, entity, jednoduché uvozovky, přeskakované odkazy", () => {
  const html = `<style>a{}</style><ul>
<li>Vyvěšeno: 1. 12. 2026 <a href="/d/1">První <b>dokument</b><br>řádek&nbsp;dva</a> Sejmuto 31. 12. 2026</li>
<li><a href='detail?id=2&amp;x=1' title="Titulek z atributu"><img src="i.png"></a> 5.12.2026</li>
<li><a href="mailto:podatelna@obec.cz">Napsat</a><a name="kotva">Bez href</a><a href="javascript:void(0)">JS</a><a href="ftp://x.cz/a">FTP</a></li>
<li><a href="/prazdny"> </a><a href="https://cizi.cz/a.pdf" TITLE="ignorováno">Cizí</a></li>
</ul>`;
  const links = boardLinks(html, "https://obec.cz/uredni-deska/");
  assert.deepEqual(links, [
    { href: "https://obec.cz/d/1", title: "První dokument řádek dva", context: "Vyvěšeno: 1. 12. 2026 První dokument řádek dva Sejmuto 31. 12. 2026", after: "Sejmuto 31. 12. 2026", before: "Vyvěšeno: 1. 12. 2026" },
    { href: "https://obec.cz/uredni-deska/detail?id=2&x=1", title: "Titulek z atributu", context: "Sejmuto 31. 12. 2026 Titulek z atributu 5.12.2026", after: "5.12.2026", before: "Sejmuto 31. 12. 2026" },
    { href: "https://cizi.cz/a.pdf", title: "Cizí", context: " Cizí ", after: "", before: "" },
  ]);
  // bílé znaky v titulku se sloučí a ořežou (odřádkování, tabulátory, <br/>, <br />)
  const ws = boardLinks(`<a href="/w">\n  Přerušení \t\n dodávky<br/>vody<br />dnes\n</a>`, "https://o.cz/");
  assert.equal(ws[0].title, "Přerušení dodávky vody dnes");
  assert.equal(ws[0].context, " Přerušení dodávky vody dnes ");
  assert.deepEqual(boardLinks(null, "https://a.cz"), []);
  assert.deepEqual(boardLinks("", "https://a.cz"), []);
  assert.deepEqual(boardLinks(undefined, "https://a.cz"), []);
  // skripty a styly se před hledáním odkazů vyříznou (i s víc řádky), odkaz s nevalidní adresou se přeskočí
  assert.deepEqual(boardLinks(`<SCRIPT type="x">\n<a href="/s">Skript</a>\n</SCRIPT><a href="http://[::1">Vadná</a><a href="/ok">Ok</a>`, "https://o.cz/").map((l) => l.href), ["https://o.cz/ok"]);
  assert.deepEqual(boardLinks(`<a href="/a">A</a>`, "https://o.cz/x/").map((l) => l.href), ["https://o.cz/a"]);
  assert.deepEqual(boardLinks(`<a\nhref = "/a" class="x">A</a><A HREF="/b">B</A>`, "https://o.cz/").map((l) => l.href), ["https://o.cz/a", "https://o.cz/b"]);
});

test("boardLinks: okolí nejvýš 300 znaků na každou stranu, text mezi odkazy se nepřelévá", () => {
  const filler = "x".repeat(400);
  const html = `<a href="/a">A</a>${filler}<a href="/b">B</a>${filler}`;
  const [a, b] = boardLinks(html, "https://o.cz/");
  assert.equal(a.after.length, 300);
  assert.equal(b.before.length, 300);
  assert.equal(b.after.length, 300);
  assert.equal(a.before, "");
  const [p, q] = boardLinks(`<a href="/a">A</a> mezi <a href="/b">B</a>`, "https://o.cz/");
  assert.deepEqual([p.after, q.before], ["mezi", "mezi"]);
});

test("boardLinks: reálná stránka z fixtures (mevakdk) – počet odkazů, absolutní adresy, okolí", () => {
  const mev = boardLinks(fixture("mevakdk-list.html"), "https://www.mevakdk.cz/");
  assert.equal(mev.length, 87);
  assert.deepEqual(mev.slice(0, 2).map((l) => [l.href, l.title]), [
    ["http://browsehappy.com/", "aktualizujte svůj prohlížeč"],
    ["https://www.mevakdk.cz/#mainContent", "Přejít na obsahovou část stránky"],
  ]);
  assert.ok(mev.every((l) => /^https?:\/\//.test(l.href) && l.title.length > 0));
  assert.ok(mev.every((l) => l.context === `${l.before} ${l.title} ${l.after}`));
  assert.equal(mev.filter((l) => l.href.startsWith("https://mevakdknl.cz/")).length > 0, true);
  assert.equal(boardLinks(fixture("hodonin.html"), "https://www.hodonin.eu/").length, 1);
});

test("nearDate: předvolba s klíčovým slovem, nejbližší datum ne v budoucnosti, hranice dnes a roku 2020", () => {
  assert.equal(nearDate("Vyvěšeno: 5. 12. 2026", NOW), "2026-12-05");
  assert.equal(nearDate("zveřejněno 5.12.2026", NOW), "2026-12-05");
  assert.equal(nearDate("Zveřejněn: 06.12.2026", NOW), "2026-12-06");
  assert.equal(nearDate("od 7.12.2026", NOW), "2026-12-07");
  assert.equal(nearDate("vyvěšeno 3.1.2026 a 8.2.2026", NOW), "2026-01-03", "klíčové slovo má přednost před dřívějším datem");
  assert.equal(nearDate("od7.12.2026", NOW), "2026-12-07", "bez mezer");
  assert.equal(nearDate("3.12.2026 od:7.12.2026", NOW), "2026-12-07");
  assert.equal(nearDate("3.12.2026 od : 7.12.2026", NOW), "2026-12-07");
  assert.equal(nearDate("3.12.2026 vyvěšeno 7.12.2026", NOW), "2026-12-07", "jednociferný den za klíčovým slovem");
  assert.equal(nearDate("5.12.2026 vyvěšeno 7.1.2026", NOW), "2026-01-07", "jednociferný měsíc za klíčovým slovem");
  assert.equal(nearDate("12.12.2026 a 13.12.2026", NOW), "2026-12-12", "bez klíčového slova první platné");
  assert.equal(nearDate("30.12.2026 a 13.12.2026", NOW), "2026-12-13", "budoucí datum se přeskočí");
  assert.equal(nearDate("22.12.2026", NOW), "2026-12-22", "dnes ještě platí");
  assert.equal(nearDate("23.12.2026", NOW), null, "zítra ne");
  assert.equal(nearDate("1.1.2020", NOW), "2020-01-01", "hranice 2020");
  assert.equal(nearDate("31.12.2019", NOW), null);
  assert.equal(nearDate("1.2.2026", NOW), "2026-02-01", "doplnění nul");
  assert.equal(nearDate("Vyvěšeno: 30.12.2026", NOW), null, "klíčové datum v budoucnosti nenahradí jiné");
  assert.equal(nearDate("Vyvěšeno: 30.12.2026 a 3.12.2026", NOW), null);
  assert.equal(nearDate("12.12.2026", NOW, { keyword: true }), null, "keyword: datum bez klíčového slova se nebere");
  assert.equal(nearDate("vyvěšeno: 12.12.2026", NOW, { keyword: true }), "2026-12-12");
  assert.equal(nearDate("112.12.20261", NOW), null, "hranice slov kolem data");
  assert.equal(nearDate("1.12. 2026", NOW), "2026-12-01", "mezera po tečce");
  assert.equal(nearDate("", NOW), null);
  assert.equal(nearDate("12.12.2026", new Date("2026-12-12T00:00:00Z")), "2026-12-12");
  assert.equal(nearDate("12.12.2026", new Date("2026-12-11T23:59:59Z")), null);
});

test("pastByTitle: všechna data s rokem před včerejškem", () => {
  assert.equal(pastByTitle("x 21.12.2026", NOW), false, "včera už neplatí za minulé");
  assert.equal(pastByTitle("x 20.12.2026", NOW), true);
  assert.equal(pastByTitle("x 20.12.2026 a 22.12.2026", NOW), false, "stačí jedno aktuální datum");
  assert.equal(pastByTitle("x 1.1.2020 a 2.2.2021", NOW), true);
  assert.equal(pastByTitle("x 12.6. bez roku", NOW), false);
  assert.equal(pastByTitle("", NOW), false);
  assert.equal(pastByTitle("x 5. 12. 2026", NOW), true, "mezera po tečce");
  assert.equal(pastByTitle("x 5.12.2026", new Date("2026-12-07T00:00:00Z")), true);
  assert.equal(pastByTitle("x 5.12.2026", new Date("2026-12-06T23:00:00Z")), false, "včera = 5. 12.");
  assert.equal(pastByTitle("x 5.12.2026", new Date("2026-12-05T10:00:00Z")), false, "včera = 4. 12. ⇒ 5. 12. není minulé");
  assert.equal(pastByTitle("x 4.12.2026", new Date("2026-12-05T10:00:00Z")), false, "přesně včerejšek");
  assert.equal(pastByTitle("x 3.12.2026", new Date("2026-12-05T10:00:00Z")), true);
});

test("htmlBoardNotices: datum za odkazem, před odkazem jen s klíčovým slovem, dnešek bez data, 30denní stáří, duplicity, délka titulku", () => {
  const long = "Oznámení o přerušení dodávky elektřiny " + "dlouhý ".repeat(60);
  const T = "Přerušení dodávky elektřiny";
  const one = (html) => htmlBoardNotices(html, "https://o.cz/ud", noticeKind, NOW).map((x) => [x.vyveseno, x.dated]);
  assert.deepEqual(one(`<li><a href="/a">${T}</a> 10.12.2026</li>`), [["2026-12-10", true]]);
  assert.deepEqual(one(`<li><a href="/a">${T}</a> Vyvěšeno: 10.12.2026 Sejmuto 9.12.2026</li>`), [["2026-12-10", true]], "klíčové slovo před prostým datem");
  assert.deepEqual(one(`<li>Vyvěšeno: 18.12.2026 <a href="/a">${T}</a></li>`), [["2026-12-18", true]], "před odkazem jen s klíčovým slovem");
  assert.deepEqual(one(`<li>9.12.2026 <a href="/a">${T}</a></li>`), [["2026-12-22", false]], "datum před odkazem bez slova je z jiného řádku ⇒ dnešek");
  assert.deepEqual(one(`<li>od 9.12.2026 <a href="/a">${T}</a></li>`), [["2026-12-09", true]]);
  assert.deepEqual(one(`<li>Vyvěšeno: 18.12.2026 <a href="/a">${T}</a> 10.12.2026</li>`), [["2026-12-10", true]], "datum za odkazem má přednost");
  assert.deepEqual(one(`<li><a href="/a">${T}</a> 30.12.2026</li>`), [["2026-12-22", false]], "datum v budoucnosti se nebere");
  assert.deepEqual(one(`<li><a href="/a">${T}</a></li>`), [["2026-12-22", false]]);
  // hranice 30 dní: 22. 11. je ještě v pořádku, 21. 11. už ne
  assert.deepEqual(one(`<a href="/x">${T}</a> 22.11.2026`), [["2026-11-22", true]]);
  assert.deepEqual(one(`<a href="/x">${T}</a> 21.11.2026`), []);
  const html = `<ul>
<li><a href="/a">${T} – A</a> 10.12.2026</li>
<li><a href="/a">${T} – A znovu</a> 11.12.2026</li>
<li><a href="/b">${T} – B</a> 1.10.2026</li>
<li><a href="/c">Odstávka vody 1.1.2026</a> 20.12.2026</li>
<li><a href="/c2">Odstávka vody 23.12.2026</a> 20.12.2026</li>
<li><a href="/d">${long}</a> 12.12.2026</li>
<li><a href="/e">Pronájem pozemku</a> 10.12.2026</li>
<li><a href="/f">Odstávka plynu – F</a> 10.12.2026</li>
</ul>`;
  const n = htmlBoardNotices(html, "https://o.cz/ud/", noticeKind, NOW);
  assert.deepEqual(
    n.map((x) => [x.url, x.vyveseno, x.dated, x.kind, x.html]),
    [
      ["https://o.cz/a", "2026-12-10", true, "el", true],
      ["https://o.cz/c2", "2026-12-20", true, "voda", true],
      ["https://o.cz/d", "2026-12-12", true, "el", true],
      ["https://o.cz/f", "2026-12-10", true, "plyn", true],
    ],
  );
  assert.equal(n[0].title, `${T} – A`, "první výskyt adresy vyhrává");
  assert.equal(n[2].title, long.slice(0, 300));
  assert.equal(n[2].title.length, 300);
  assert.equal(n.length, 4);
  assert.deepEqual(htmlBoardNotices("", "https://o.cz/", noticeKind, NOW), []);
  assert.deepEqual(htmlBoardNotices(`<a href="/x">${T}</a>`, "https://o.cz/", () => null, NOW), [], "noticeKind rozhoduje");
  assert.deepEqual(htmlBoardNotices(`<a href="/x">${T}</a>`, "https://o.cz/", (t) => (t === T ? "voda" : null), NOW).map((x) => x.kind), ["voda"], "druh se bere z noticeKind(titulek)");
});

test("htmlBoardNotices: reálná deska z fixtures s fixními hodinami", () => {
  const n = htmlBoardNotices(fixture("mevakdk-list.html"), "https://www.mevakdk.cz/", noticeKind, new Date("2026-12-10T10:00:00Z"));
  assert.ok(n.every((x) => ["el", "voda", "plyn", "teplo"].includes(x.kind) || x.kind));
  assert.ok(n.every((x) => x.vyveseno <= "2026-12-10"));
  assert.equal(new Set(n.map((x) => x.url)).size, n.length);
});

test("resolvePdf: přímé PDF, PDF bez přípony, výběr z detailu, parametry dotazu, chyba", async () => {
  const never = async () => assert.fail("netřeba stahovat");
  for (const u of ["https://o.cz/a.pdf", "https://o.cz/a.PDF?x=1", "https://o.cz/a.pdf#s"]) assert.equal(await resolvePdf(u, never), u);
  const calls = [];
  const fetcher = (body) => async (u, o) => (calls.push([u, o.timeoutMs, o.accept, typeof o.finalUrl]), body);
  assert.equal(await resolvePdf("https://o.cz/d/1", fetcher("%PDF-1.4 binární")), "https://o.cz/d/1");
  assert.deepEqual(calls[0].slice(0, 3), ["https://o.cz/d/1", 15000, "text/html,application/pdf"]);
  assert.equal(await resolvePdf("https://o.cz/d/1", fetcher(` %PDF-`)).catch((e) => e.message), "v detailu není PDF", "PDF musí začínat na začátku");
  const detail = `<a href="/x/obrazek.jpg">Obrázek – soubor</a><a href="/x/oznameni.docx">Stáhnout dokument</a><a href="/dl/55">Příloha: oznámení</a><a href="/y.pdf?v=2">jiný</a>`;
  assert.equal(await resolvePdf("https://o.cz/d/2", fetcher(detail)), "https://o.cz/y.pdf?v=2", "skutečné PDF má přednost");
  const noPdf = `<a href="/x/obrazek.jpg">Obrázek – soubor</a><a href="/x/oznameni.docx">Stáhnout dokument</a><a href="/x/a.DOC">dokument</a><a href="/x/b.png?x=1">soubor</a><a href="/x/c.jpeg">soubor</a><a href="/dl/55">Příloha: oznámení</a>`;
  assert.equal(await resolvePdf("https://o.cz/d/3", fetcher(noPdf)), "https://o.cz/dl/55");
  for (const [href, title] of [["/a/download?id=1", "x"], ["/a?soubor=1", "x"], ["/a/priloha/1", "x"], ["/a/x", "příloha"], ["/a/file/1", "x"], ["/a/dokument/1", "x"], ["/neco", "DOWNLOAD"], ["/neco2", "Příloha č. 1"]]) {
    assert.equal(await resolvePdf("https://o.cz/d/4", fetcher(`<a href="${href}">${title}</a>`)), new URL(href, "https://o.cz/").toString());
  }
  await assert.rejects(resolvePdf("https://o.cz/d/5", fetcher(`<a href="/o-nas">O nás</a><a href="/x.docx">dokument</a>`)), /v detailu není PDF/);
  // odkazy se skládají k adrese po přesměrování
  const redirected = async (u, o) => (o.finalUrl("https://novy.cz/deska/detail"), `<a href="p.pdf">p</a>`);
  assert.equal(await resolvePdf("https://o.cz/d/6", redirected), "https://novy.cz/deska/p.pdf");
});

// ───────────────────────── desky-stav ─────────────────────────

test("noticeSummary: tvary dat, kterým se vyhýbá chyba", () => {
  assert.equal(noticeSummary("není json"), null);
  assert.equal(noticeSummary(JSON.stringify({ a: 1 })), "");
  assert.equal(noticeSummary("[]"), "");
  assert.equal(noticeSummary(JSON.stringify([{}])), "bez adres");
  assert.equal(noticeSummary(JSON.stringify([{ distributor: "cez", id: 12, start: "2026-12-11T08:00", end: "2026-12-12T14:00", towns: ["A", "B"], part: "část", addresses: [1], via: "sablona" }])), "CEZ · č. 12 · 2026-12-11 08:00 – 2026-12-12 14:00 · A, B · část · 1 adres · (sablona)");
  assert.equal(noticeSummary(JSON.stringify([{ start: "2026-12-11T08:00" }])), "2026-12-11 08:00 · bez adres");
  assert.equal(noticeSummary(JSON.stringify([{ start: "2026-12-11T08:00", end: "2026-12-11T09:30" }])), "2026-12-11 08:00 – 09:30 · bez adres");
  assert.equal(noticeSummary(JSON.stringify([{ end: "2026-12-11T09:30" }])), "bez adres", "konec bez začátku se nezobrazí");
  assert.equal(noticeSummary(JSON.stringify([{ id: "", distributor: "", towns: [], part: "" }])), "bez adres");
  assert.equal(noticeSummary(JSON.stringify([{ distributor: "egd", towns: ["Třeboň"] }, { distributor: "pre", addresses: [{}, {}, {}] }])), "EGD · Třeboň · bez adres | PRE · 3 adres");
  assert.equal(noticeSummary("null"), "");
});

async function accessKit() {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const gen = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const kp = await gen();
  const other = await gen();
  const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
  const sign = async (claims, { kid = "k1", key = kp.privateKey, head } = {}) => {
    const hp = `${enc(head || { alg: "RS256", kid })}.${enc(claims)}`;
    const sig = Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(hp))).toString("base64url");
    return `${hp}.${sig}`;
  };
  return { sign, jwk, otherKey: other.privateKey, enc };
}

test("accessOk: každá podmínka JWT zvlášť (hlavička, aud, iss, exp, kid, podpis, tvar tokenu)", async () => {
  const { sign, jwk, otherKey, enc } = await accessKit();
  const env = { ACCESS_AUD: "aud1", ACCESS_TEAM_DOMAIN: "https://t.cloudflareaccess.com" };
  const nowMs = NOW.getTime();
  const good = { aud: ["aud1"], iss: env.ACCESS_TEAM_DOMAIN, exp: nowMs / 1000 + 60 };
  const getCerts = async () => [{ kid: "jiny", kty: "RSA" }, jwk];
  const check = async (jwt, e = env, now = nowMs) => accessOk(new Request("https://v.cz/", { headers: jwt === null ? {} : { "Cf-Access-Jwt-Assertion": jwt } }), e, now, getCerts);
  assert.equal(await check(await sign(good)), true);
  assert.equal(await check(await sign({ ...good, aud: "aud1" })), true, "aud jako řetězec");
  assert.equal(await check(await sign({ ...good, aud: ["x", "aud1"] })), true, "aud mezi více");
  assert.equal(await check(await sign({ ...good, aud: "jina" })), false);
  assert.equal(await check(await sign({ ...good, aud: [] })), false);
  assert.equal(await check(await sign({ ...good, iss: "https://jiny" })), false);
  assert.equal(await check(await sign({ ...good, exp: nowMs / 1000 })), false, "exp přesně teď už neplatí");
  assert.equal(await check(await sign({ ...good, exp: nowMs / 1000 + 0.001 })), true);
  assert.equal(await check(await sign({ ...good, exp: nowMs / 1000 - 1 })), false);
  assert.equal(await check(await sign({ aud: good.aud, iss: good.iss })), false, "bez exp");
  assert.equal(await check(await sign(good, { head: { alg: "HS256", kid: "k1" } })), false, "jiný algoritmus");
  assert.equal(await check(await sign(good, { head: { alg: "none", kid: "k1" } })), false);
  assert.equal(await check(await sign(good, { kid: "neznamy" })), false, "neznámý kid");
  assert.equal(await check(await sign(good, { key: otherKey })), false, "cizí podpis");
  const ok = await sign(good);
  const [h, p, s] = ok.split(".");
  assert.equal(await check(`${h}.${enc({ ...good, aud: ["aud1"], exp: nowMs / 1000 + 9999 })}.${s}`), false, "změněná data");
  assert.equal(await check(`${h}.${p}.${s.slice(0, -4)}AAAA`), false, "poškozený podpis");
  assert.equal(await check(`${h}.${p}`), false, "dvě části");
  assert.equal(await check(`${ok}.x`), false, "čtyři části");
  assert.equal(await check(""), false);
  assert.equal(await check(null), false, "bez hlavičky");
  assert.equal(await check("a.b.c"), false, "nesmysl se nezhroutí");
  assert.equal(await check(ok, { ...env, ACCESS_AUD: undefined }), false);
  assert.equal(await check(ok, { ...env, ACCESS_TEAM_DOMAIN: "" }), false);
  assert.equal(await check(ok, {}), false);
  assert.equal(await check(ok, { ...env, ACCESS_AUD: "" }), false);
  // nenastavený Access nesmí projít ani tokenem, který by prázdné hodnotě „odpovídal“
  const empty = await sign({ aud: [""], iss: "", exp: nowMs / 1000 + 60 });
  assert.equal(await check(empty, { ACCESS_AUD: "", ACCESS_TEAM_DOMAIN: "" }), false);
  assert.equal(await check(empty, { ACCESS_AUD: "", ACCESS_TEAM_DOMAIN: env.ACCESS_TEAM_DOMAIN }), false);
  const noTeam = await sign({ aud: ["aud1"], iss: "", exp: nowMs / 1000 + 60 });
  assert.equal(await check(noTeam, { ACCESS_AUD: "aud1", ACCESS_TEAM_DOMAIN: "" }), false);
  assert.equal(await check(noTeam, { ACCESS_AUD: "aud1" }), false);
});

test("accessOk: klíče z <tým>/cdn-cgi/access/certs se drží hodinu, neznámý kid vyvolá nové stažení, chyba sítě = false", async () => {
  const { sign, jwk } = await accessKit();
  const env = { ACCESS_AUD: "a", ACCESS_TEAM_DOMAIN: "https://tym-cache.cloudflareaccess.com" };
  const t0 = Date.parse("2030-01-01T00:00:00Z"); // daleko po všech ostatních testech (stav klíčů je v modulu)
  const claims = (now) => ({ aud: ["a"], iss: env.ACCESS_TEAM_DOMAIN, exp: now / 1000 + 100000 });
  const orig = globalThis.fetch;
  const urls = [];
  let body = { keys: [jwk] };
  let fail = false;
  globalThis.fetch = async (u) => (urls.push(String(u)), fail ? new Response("{}", { status: 503 }) : new Response(JSON.stringify(body)));
  try {
    const run = async (now, kid = "k1") => accessOk(new Request("https://v.cz/", { headers: { "Cf-Access-Jwt-Assertion": await sign(claims(now), { kid }) } }), env, now);
    assert.equal(await run(t0), true);
    assert.deepEqual(urls, ["https://tym-cache.cloudflareaccess.com/cdn-cgi/access/certs"]);
    assert.equal(await run(t0 + 3600e3), true, "do hodiny z paměti");
    assert.equal(urls.length, 1);
    assert.equal(await run(t0 + 3600e3 + 1), true);
    assert.equal(urls.length, 2, "po hodině znovu");
    assert.equal(await run(t0 + 3600e3 + 2, "neznamy"), false);
    assert.equal(urls.length, 3, "neznámý kid = nové stažení");
    body = {};
    assert.equal(await run(t0 + 7300e3), false, "odpověď bez klíčů");
    fail = true;
    assert.equal(await run(t0 + 7300e3 + 4000e3), false, "chyba CDN neprojde");
    assert.equal(urls.length, 5);
  } finally {
    globalThis.fetch = orig;
  }
});

test("handleDeskyStav: 404 bez DB / bez Access, hlavičky 404; stránka se stavem, počty, řazení, escapování a očištěné poznámky", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("bez node:sqlite");
  const { sign, jwk } = await accessKit();
  const getCerts = async () => [jwk];
  const env = { DB: db, ACCESS_AUD: "aud", ACCESS_TEAM_DOMAIN: "https://tym.cloudflareaccess.com" };
  const now = new Date("2026-12-22T12:00:00Z");
  const jwt = await sign({ aud: ["aud"], iss: env.ACCESS_TEAM_DOMAIN, exp: now.getTime() / 1000 + 600 });
  const req = (j = jwt) => new Request("https://vypadlo.cz/desky-stav", { headers: j ? { "Cf-Access-Jwt-Assertion": j } : {} });
  const nf = await handleDeskyStav(req(null), env, now, { getCerts });
  assert.deepEqual([nf.status, nf.headers.get("Content-Type"), nf.headers.get("Cache-Control"), await nf.text()], [404, "text/plain; charset=utf-8", "no-store", "Nenalezeno"]);
  assert.equal((await handleDeskyStav(req(), { ...env, DB: undefined }, now, { getCerts })).status, 404, "bez databáze");

  const ofn = DESKY[0];
  const ofnHost = new URL(ofn).hostname.replace(/^www\./, "");
  const [h1, h2, h3] = DESKY_HTML;
  const stav = { [ofn]: { at: "2026-12-22T10:00:00Z", ok: 1, n: 3 }, [h1.u]: { at: "2026-12-22T09:00:00Z", ok: 0, err: "HTTP <404>" }, [h2.u]: { at: "2026-12-21T09:00:00Z", ok: 1, n: 0 } };
  await db.prepare("INSERT INTO meta (k, v) VALUES ('deskyStav', ?)").bind(JSON.stringify(stav)).run();
  const ins = (hash, board, url, title, kind, data, note, at, vyveseno = "2026-12-20") =>
    db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?,?,?,?,?,?,?,?,?)").bind(hash, board, url, title, vyveseno, kind, data, note, at).run();
  await ins("a", ofn, "https://x.cz/a?x=1&y=2", 'Oznámení "A" <b>', "el", JSON.stringify([{ distributor: "egd", towns: ["Troubsko"], addresses: [{}] }]), null, "2026-12-22T10:00:00Z");
  await ins("b", h2.u, "https://x.cz/b", "B", "voda", null, "Volejte 602 123 456 nebo a.b@c.cz\n\n" + "x".repeat(300), "2026-12-22T11:00:00Z");
  await ins("c", h2.u, "https://x.cz/c", "C", "voda", "[]", null, "2026-12-10T11:00:00Z");
  await ins("d", h3.u, "https://x.cz/d", "D", "el", null, null, "2026-12-01T11:00:00Z");
  await ins("e", "https://neznama.example.org/deska", "https://x.cz/e", "E", "el", null, null, "2026-12-21T11:00:00Z");
  const res = await handleDeskyStav(req(), env, now, { getCerts });
  assert.equal(res.status, 200);
  assert.deepEqual([res.headers.get("Content-Type"), res.headers.get("Cache-Control"), res.headers.get("X-Robots-Tag"), res.headers.get("X-No-Analytics")], ["text/html; charset=utf-8", "private, no-store", "noindex, nofollow", "1"]);
  const html = await res.text();
  const total = DESKY.length + DESKY_HTML.length;
  const card = (n, label) => assert.ok(html.includes(`<b${label.cls || ""}>${n}</b>${label.text}`), `karta ${label.text}: ${n}`);
  assert.ok(html.includes(`<div class="card"><b>${total}</b>desek (${DESKY.length} OFN, ${DESKY_HTML.length} HTML)</div>`));
  card(2, { cls: ' class="ok"', text: "naposledy OK" });
  card(1, { cls: ' class="err"', text: "naposledy s chybou" });
  card(total - 3, { text: "zatím nestaženo" });
  card(2, { text: "oznámení za 24 h (1 přečteno)" });
  card(3, { text: "oznámení za 7 dní (1 přečteno)" });
  card(5, { text: "oznámení celkem (2 přečteno)" });
  assert.ok(html.includes("Oznámení &quot;A&quot; &lt;b&gt;"));
  assert.ok(html.includes('href="https://x.cz/a?x=1&amp;y=2"'));
  assert.ok(html.includes("EGD · Troubsko · 1 adres"));
  assert.ok(html.includes("HTTP &lt;404&gt;"), "chyba desky escapovaná");
  assert.ok(html.includes("OK · 3 oznámení na desce"));
  assert.ok(!html.includes("602 123 456") && !html.includes("a.b@c.cz"), "osobní údaje z poznámek pryč");
  assert.ok(html.includes("Volejte [telefon] nebo [e-mail] "));
  const why = /Volejte \[telefon\][^<]*/.exec(html)[0];
  assert.equal(why.length, 220, "poznámka max. 220 znaků, bílé znaky sloučené");
  assert.ok(html.includes(`<td>${ofnHost}</td><td>OFN</td>`));
  assert.ok(html.includes(`<td>${h1.obec}</td><td>HTML</td>`));
  assert.ok(html.includes("<td>neznama.example.org</td>"), "neznámá deska ukáže hostitele");
  // řádky desek: chyba první, pak podle počtu oznámení
  const rows = [...html.split('<table id="desky">')[1].split("</table>")[0].matchAll(/<tr data-typ="(\w+)" data-chyba="(\d)" data-ozn="(\d)">\n<td>([^<]*)<\/td>/g)];
  assert.deepEqual(rows[0].slice(1), ["HTML", "1", "0", h1.obec], "chybná deska první");
  assert.deepEqual(rows[1].slice(1), ["HTML", "0", "1", h2.obec], "pak deska s nejvíc oznámeními (2)");
  const tied = [[ofnHost, "OFN"], [h3.obec, "HTML"]].sort((a, b) => a[0].localeCompare(b[0], "cs"));
  assert.deepEqual(rows.slice(2, 4).map((m) => [m[4], m[1]]), tied, "při shodě abecedně podle obce");
  assert.equal(rows.length, total);
  assert.ok(html.includes("2 (1 přečteno)"));
  assert.ok(html.includes(`<td class="err">HTTP &lt;404&gt;</td>`));
  assert.ok(html.includes(`<td class="ok">OK</td>`));
  assert.ok(html.includes(`<td class="">–</td>`) && html.includes("zatím ne"));
  // typ v tabulce oznámení
  const nrows = [...html.split('<table id="oznameni">')[1].matchAll(/<tr data-typ="(\w+)" data-ok="(\d)">/g)].map((m) => m[1] + m[2]);
  assert.deepEqual(nrows, ["HTML0", "OFN1", "OFN0", "HTML1", "HTML0"], "řazeno podle času zpracování sestupně");
  // sloupce tabulky oznámení: deska (obec z registru, jinak hostitel), druh, vyvěšeno
  assert.ok(html.includes(`<td>${ofnHost}</td><td>el</td><td>2026-12-20</td>`));
  assert.ok(html.includes(`<td>${h2.obec}</td><td>voda</td><td>2026-12-20</td>`));
  assert.ok(html.includes(`<td>${h3.obec}</td><td>el</td><td>2026-12-20</td>`));
  assert.ok(html.includes("<td>neznama.example.org</td><td>el</td><td>2026-12-20</td>"));
  assert.match(html, /<title>Stav úředních desek – vypadlo\.cz<\/title>/);
  assert.match(html, /22\. 12\. 13:00/, "čas v pražské zóně");
});

// ───────────────────────── pvk-impacts ─────────────────────────

test("parseImpactAddress: předpony Praha/P, čísla, lomítko, nevalidní řádky", () => {
  const p = parseImpactAddress;
  assert.deepEqual(p("Praha, Dykova 1025/8"), { street: "Dykova", cp: "1025", co: "8" });
  assert.deepEqual(p("Praha, U Lesa\t12"), { street: "U Lesa", cp: "12", co: null }, "tabulátor před číslem");
  assert.deepEqual(p("Praha, U Lesa\u00a012/3"), { street: "U Lesa", cp: "12", co: "3" }, "pevná mezera před číslem");
  assert.deepEqual(p("Praha,Dykova 1025/8"), { street: "Dykova", cp: "1025", co: "8" }, "bez mezery za čárkou");
  assert.deepEqual(p("P9,Březnická 179"), { street: "Březnická", cp: "179", co: null });
  assert.deepEqual(p("Praha 12 ,\tU Lesa 4"), { street: "U Lesa", cp: "4", co: null }, "libovolné bílé znaky");
  assert.deepEqual(p("Praha 9, Březnická 179"), { street: "Březnická", cp: "179", co: null });
  assert.deepEqual(p("P9, Březnická 179"), { street: "Březnická", cp: "179", co: null });
  assert.deepEqual(p("  P 10 , Ke Strašnické 12/3a "), { street: "Ke Strašnické", cp: "12", co: "3a" });
  assert.deepEqual(p("praha, Na Příkopě 5 / 7"), { street: "Na Příkopě", cp: "5", co: "7" }, "mezery kolem lomítka");
  assert.deepEqual(p("5. května 1000/12"), { street: "5. května", cp: "1000", co: "12" });
  assert.deepEqual(p("Praha, U Pergamenky 3/B1"), null, "orientační číslo začíná číslicí");
  assert.equal(p("Praha, Bez čísla"), null);
  assert.equal(p("Praha,"), null);
  assert.equal(p(""), null);
  assert.equal(p(null), null);
  assert.equal(p("Praha, Ulice 12 navíc"), null, "za číslem nesmí být nic");
  assert.deepEqual(p("Prahova 12"), { street: "Prahova", cp: "12", co: null }, "Prahova není předpona Praha");
  assert.deepEqual(p("Pražská 8"), { street: "Pražská", cp: "8", co: null });
  assert.deepEqual(p("Plzeňská 8"), { street: "Plzeňská", cp: "8", co: null }, "P na začátku slova není předpona");
});

test("endFromNote: čas „do HH:MM“, doplnění nul, prošlý odhad, hodiny z fixního času", (t) => {
  assert.equal(endFromNote("předpoklad do 17:00", "2026-11-30T15:00"), "2026-11-30T17:00");
  assert.equal(endFromNote("do 9.30", "2026-11-30T08:00"), "2026-11-30T09:30");
  assert.equal(endFromNote("do 9:05 hod", "2026-11-30T08:00"), "2026-11-30T09:05");
  assert.equal(endFromNote("do 17:00", "2026-11-30T17:00"), null, "přesně teď už je prošlé");
  assert.equal(endFromNote("do 17:01", "2026-11-30T17:00"), "2026-11-30T17:01");
  assert.equal(endFromNote("do 7:00", "2026-11-30T23:00"), null);
  assert.equal(endFromNote("opraveno do zítřka", "2026-11-30T08:00"), null);
  assert.equal(endFromNote("od 17:00", "2026-11-30T08:00"), null);
  assert.equal(endFromNote(undefined, "2026-11-30T08:00"), null);
  assert.equal(endFromNote("do 1700", "2026-11-30T08:00"), null);
  assert.equal(endFromNote("do 17:0", "2026-11-30T08:00"), null);
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-31T10:00:00Z") }); // Praha 11:00
  assert.equal(endFromNote("do 12:15"), "2026-12-31T12:15", "výchozí hodiny = pražský čas");
  assert.equal(endFromNote("do 10:59"), null);
});

test("havarieWithoutEvent: ulice z událostí PVK, víc ulic v adrese, uzavřené havárie", () => {
  const ev = (adresa, zdroj) => ({ zdroj, addresses: [{ adresa }] });
  const h = (id, adresa, extra = {}) => ({ id, adresa, impactsUrl: "u", ...extra });
  const ids = (hav, evs) => havarieWithoutEvent(hav, evs).map((x) => x.id);
  assert.deepEqual(ids([h("a", "Letovská 552")], [ev("Dykova 8, Praha", "PVK")]), ["a"]);
  assert.deepEqual(ids([h("a", "Dykova 1165/15")], [ev("Dykova 8, Praha", "PVK")]), []);
  assert.deepEqual(ids([h("a", "Dykova 1165/15")], [{ addresses: [{ adresa: "Dykova 8, Praha" }] }]), [], "bez zdroje = PVK");
  assert.deepEqual(ids([h("a", "Dykova 1165/15")], [ev("Dykova 8, Praha", "Veolie")]), ["a"], "událost jiného zdroje se nepočítá");
  assert.deepEqual(ids([h("a", "DYKOVA 15")], [ev("dykova 8, Praha", "PVK")]), [], "velikost písmen");
  assert.deepEqual(ids([h("a", "U Stavoservisu; Černokostelecká")], [ev("Černokostelecká 5, Praha", "PVK")]), []);
  assert.deepEqual(ids([h("a", "Dvě 1, Praha 5")], [ev("Dvě 2, Praha", "PVK")]), [], "dělení čárkou");
  assert.deepEqual(ids([h("a", "A 1 / B 2")], [ev("B 9, Praha", "PVK")]), []);
  assert.deepEqual(ids([h("a", "A 1\t/\tB 2")], [ev("B 9, Praha", "PVK")]), [], "libovolné bílé znaky kolem lomítka");
  assert.deepEqual(ids([h("a", "A 1   /   B 2")], [ev("B 9, Praha", "PVK")]), []);
  assert.deepEqual(ids([h("a", "A 1/2")], [ev("B 9, Praha", "PVK")]), ["a"], "lomítko bez mezer je číslo orientační, ne dělič");
  assert.deepEqual(ids([{ id: "a", adresa: "X 1" }], []), [], "bez odkazu na dopady");
  for (const u of ["opraveno", "Obnoveno v 10:00", "probíhá napouštění", "OPRAVENO"]) assert.deepEqual(ids([h("a", "X 1", { upresneni: u })], []), []);
  assert.deepEqual(ids([h("a", "X 1", { upresneni: "předpoklad do 17:00" })], []), ["a"]);
  assert.deepEqual(ids([h("a", "X 1")], null), ["a"]);
  assert.deepEqual(ids(null, []), []);
  assert.deepEqual(ids([h("a", undefined)], []), ["a"]);
  assert.deepEqual(ids([h("a", "X 1")], [{ zdroj: "PVK", addresses: [] }]), ["a"]);
});

test("matchAddresses: číslo popisné/orientační, geometrie, medián a vzdálenost, duplicity", () => {
  const f = (nazev, cp, co, lat, lon, type = "Point") => ({ properties: { nazev, cp, co }, geometry: { type, coordinates: [lon, lat] } });
  const parsed = [{ street: "Dykova", cp: "1025", co: "8" }, { street: "Kladrubská", cp: "310", co: null }, { street: "Ulice", cp: "5", co: "A" }];
  const parsed2e = [...parsed.slice(0, 2), { street: "Ulice", cp: "5", co: null }];
  assert.deepEqual(matchAddresses(parsed, null), []);
  assert.deepEqual(matchAddresses(parsed, []), []);
  assert.deepEqual(matchAddresses(parsed, [{ geometry: { type: "Point", coordinates: [14, 50] } }]), []);
  assert.deepEqual(matchAddresses(parsed, [f("Dykova 8, Praha", 1025, "8", 50.1, 14.5)]), [{ adresa: "Dykova 8, Praha", lat: 50.1, lon: 14.5 }]);
  assert.deepEqual(matchAddresses(parsed, [f("DYKOVA 8, Praha", 1025, "8", 50.1, 14.5)]).length, 1, "ulice bez ohledu na velikost písmen");
  assert.deepEqual(matchAddresses(parsed, [f("Dykova 8, Praha", 1025, "9", 50.1, 14.5)]), [], "jiné orientační číslo");
  assert.equal(matchAddresses(parsed, [f("Dykova 8, Praha", 1025, null, 50.1, 14.5)]).length, 1, "bez co v datech Veolie platí");
  assert.equal(matchAddresses(parsed, [f("Kladrubská 310, Praha", 310, "12", 50.1, 14.5)]).length, 1, "bez co v seznamu platí");
  assert.equal(matchAddresses(parsed, [f("Ulice 5A, Praha", 5, "A", 50.1, 14.5)]).length, 1, "číslo s písmenem v názvu se z ulice odřízne");
  assert.equal(matchAddresses(parsed, [f("Dykova 8, Praha", 1025, "8", 50.1, 14.5, "Polygon")]).length, 0, "jen body");
  assert.equal(matchAddresses(parsed, [{ properties: { nazev: "Dykova 8, Praha", cp: 1025, co: "8" } }]).length, 0, "bez geometrie");
  assert.equal(matchAddresses(parsed, [{ geometry: { type: "Point", coordinates: [14, 50] } , properties: null }]).length, 0);
  // duplicitní název = jeden bod; stejné adresy daleko od sebe: zůstanou body u mediánu
  const dup = matchAddresses(parsed, [f("Kladrubská 310, Praha", 310, null, 50.1, 14.5), f("Kladrubská 310, Praha", 310, null, 50.1001, 14.5001)]);
  assert.deepEqual(dup, [{ adresa: "Kladrubská 310, Praha", lat: 50.1001, lon: 14.5001 }], "stejný název = jeden bod");
  const far = [f("Kladrubská 310, Praha", 310, null, 50.1, 14.5), f("Dykova 8, Praha", 1025, "8", 50.1, 14.51), f("Dykova 8, Praha", 1025, "8", 50.4, 14.5)];
  assert.deepEqual(matchAddresses(parsed, far).map((a) => a.adresa).sort(), ["Dykova 8, Praha", "Kladrubská 310, Praha"]);
  assert.equal(matchAddresses(parsed, far).length, 2);
  assert.equal(matchAddresses(parsed, [f("Dykova \u00a0 8, Praha", 1025, "8", 50.1, 14.5)]).length, 1, "víc bílých znaků před číslem");
  assert.equal(matchAddresses(parsed, [f("Dykova 8,Praha", 1025, "8", 50.1, 14.5)]).length, 1, "název bez mezery před Praha");
  // přesně na hranici (souřadnice u nuly, aby rozdíl byl přesně 0,027 / 0,042): bod na hranici už „blízko“ není
  const edge = (lat, lon) => matchAddresses(parsed2e, [f("Kladrubská 310, Praha", 310, null, 0, 0), f("Dykova 8, Praha", 1025, "8", 0, 0), f("Dykova 8, Praha", 1025, "8", 0, 0), f("Ulice 5, Praha", 5, "A", lat, lon)]).some((a) => a.adresa === "Ulice 5, Praha");
  assert.equal(edge(0.027, 0), false);
  assert.equal(edge(0, 0.042), false);
  assert.equal(edge(-0.027, 0), false);
  assert.equal(edge(0, -0.042), false);
  assert.equal(edge(0.026, 0.041), true);
  // hranice 0,027° zeměpisné šířky a 0,042° délky od mediánu (medián = prostřední bod seřazených hodnot)
  const mk = (dlat, dlon) => [f("Kladrubská 310, Praha", 310, null, 50.1, 14.5), f("Dykova 8, Praha", 1025, "8", 50.1, 14.5), f("Dykova 8, Praha", 1025, "8", 50.1, 14.5), f("Ulice 5, Praha", 5, "A", 50.1 + dlat, 14.5 + dlon)];
  const parsed2 = [...parsed, { street: "Ulice", cp: "5", co: null }];
  const near = (dlat, dlon) => matchAddresses(parsed2, mk(dlat, dlon)).some((a) => a.adresa === "Ulice 5, Praha");
  assert.equal(near(0.026, 0), true);
  assert.equal(near(0.028, 0), false);
  assert.equal(near(-0.026, 0), true);
  assert.equal(near(-0.028, 0), false);
  assert.equal(near(0, 0.041), true);
  assert.equal(near(0, 0.043), false);
  assert.equal(near(0, -0.041), true);
  assert.equal(near(0, -0.043), false);
});

test("matchAddresses: medián z lichého/sudého počtu bodů, bez sdílení mezi lat a lon", () => {
  const f = (n, cp, lat, lon) => ({ properties: { nazev: `${n} ${cp}, Praha`, cp, co: null }, geometry: { type: "Point", coordinates: [lon, lat] } });
  const parsed = ["A", "B", "C", "D"].map((s, i) => ({ street: s, cp: String(i + 1), co: null }));
  // body: tři u sebe (lat 50.1) a jeden 0,03° na sever – medián (index floor(n/2)) zůstane u shluku, vzdálený bod vypadne
  const pts = [f("A", 1, 50.1, 14.5), f("B", 2, 50.1, 14.5), f("C", 3, 50.1, 14.5), f("D", 4, 50.13, 14.5)];
  assert.deepEqual(matchAddresses(parsed, pts).map((a) => a.adresa), ["A 1, Praha", "B 2, Praha", "C 3, Praha"]);
  // sudý počet: medián = horní prostřední; dva body 0,02° od sebe jsou oba do 0,027° od něj
  const two = [f("A", 1, 50.1, 14.5), f("B", 2, 50.12, 14.5)];
  assert.equal(matchAddresses(parsed, two).length, 2);
  // lat a lon se řadí zvlášť: bod (lat nízko, lon vysoko) při jiném bodu (lat vysoko, lon nízko)
  const cross = [f("A", 1, 50.1, 14.6), f("B", 2, 50.1, 14.5), f("C", 3, 50.1, 14.5)];
  assert.equal(matchAddresses(parsed, cross).length, 2, "medián lon je 14.5, bod s 14.6 je 0,1° daleko ⇒ vypadne");
});

const HAV_PAGE = `<html><body><p class="list">Oblast s omezením dodávky:<br>Praha, Dykova 1025/8<br>P9, Březnická 179<br>nesmysl<br>Praha, Dykova 1030/10</p></body></html>`;
const feat = (nazev, cp, co, lat, lon) => ({ properties: { nazev, cp, co }, geometry: { type: "Point", coordinates: [lon, lat] } });

test("pvkOnlyEvents: událost z dopadů – tvar, centroid, konec z upřesnění, bez dat se vynechá, PVK_ONLY_MAX", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-31T10:00:00Z") }); // Praha 11:00
  const restore = noNet();
  t.after(restore);
  const log = console.log;
  const logged = [];
  console.log = (s) => logged.push(s);
  t.after(() => (console.log = log));
  const asked = [];
  globalThis.fetch = async (u) => {
    u = String(u);
    asked.push(u);
    if (u.startsWith("https://dopady.test/")) return new Response(u.endsWith("/prazdne") ? "<p>nic</p>" : u.endsWith("/chyba") ? "x" : HAV_PAGE, { status: u.endsWith("/chyba") ? 500 : 200 });
    return new Response(JSON.stringify({ features: [feat("Dykova 8, Praha", 1025, "8", 50.1, 14.4), feat("Dykova 10, Praha", 1030, "10", 50.102, 14.402), feat("Březnická 179, Praha", 179, null, 50.101, 14.401)] }));
  };
  const hav = (id, extra = {}) => ({ id, adresa: `Ulice ${id} 1`, impactsUrl: `https://dopady.test/${id}`, ...extra });
  const out = await pvkOnlyEvents([hav("t-ok", { upresneni: "předpoklad do 17:00", supplyUrl: "https://s" })], []);
  assert.equal(out.length, 1);
  const e = out[0];
  assert.deepEqual({ ...e, addresses: undefined, centroid: undefined }, { id: "pvk-t-ok", zdroj: "PVK", hlasenka: null, pvkOnly: true, kind: "probiha", start: null, end: "2026-12-31T17:00", startText: null, endText: "předpoklad do 17:00", nzv: true, centroid: undefined, polygons: [], addresses: undefined });
  assert.deepEqual(e.addresses.map((a) => a.adresa), ["Dykova 8, Praha", "Dykova 10, Praha", "Březnická 179, Praha"]);
  assert.ok(Math.abs(e.centroid[0] - (50.1 + 50.102 + 50.101) / 3) < 1e-9 && Math.abs(e.centroid[1] - (14.4 + 14.402 + 14.401) / 3) < 1e-9);
  const wfs = asked.find((u) => u.includes("c_adresa"));
  assert.ok(wfs.includes("maxFeatures=4000"));
  const filter = new URL(wfs).searchParams.get("FILTER");
  assert.ok(filter.includes("<Literal>Dykova *, Praha</Literal>") && filter.includes("<Literal>Březnická *, Praha</Literal>"), "ulice z dopadů");
  assert.equal(filter.split("<Literal>").length, 3, "každá ulice jednou");
  // bez upřesnění a bez NZV
  const [e2] = await pvkOnlyEvents([hav("t-bez")], []);
  assert.deepEqual([e2.end, e2.endText, e2.nzv], [null, null, false]);
  // havárie bez adres v dopadech nebo s chybou se vynechají a chyba se zaloguje
  assert.deepEqual(await pvkOnlyEvents([hav("prazdne"), hav("chyba")], []), []);
  assert.equal(logged.length, 1);
  assert.deepEqual(JSON.parse(logged[0]).source, "pvkImpacts");
  assert.equal(JSON.parse(logged[0]).havarie, "chyba");
  assert.match(JSON.parse(logged[0]).error, /HTTP 500/);
  // nejvýš PVK_ONLY_MAX
  assert.equal(PVK_ONLY_MAX, 2);
  const many = await pvkOnlyEvents([hav("m1"), hav("m2"), hav("m3")], []);
  assert.deepEqual(many.map((x) => x.id), ["pvk-m1", "pvk-m2"]);
  // událost na mapě Veolie: náhradní se netvoří
  assert.deepEqual(await pvkOnlyEvents([hav("t-ok")], [{ zdroj: "PVK", addresses: [{ adresa: "Ulice t-ok 5, Praha" }] }]), []);
  // výsledek se drží v paměti: druhé volání nestahuje
  const n = asked.length;
  await pvkOnlyEvents([hav("t-ok")], []);
  assert.equal(asked.length, n);
});

// ───────────────────────── privacy ─────────────────────────

test("scrubPii: e-maily včetně diakritiky a různých domén", () => {
  const s = scrubPii;
  assert.equal(s("Jiří.Šťastný@obec-čechy.cz"), "[e-mail]");
  assert.equal(s("píšte: žofie_nováková+oznameni@seznam.cz, nebo"), "píšte: [e-mail], nebo");
  assert.equal(s("a@b.c"), "[e-mail]");
  assert.equal(s("(info@mesto.praha.eu)"), "([e-mail])");
  assert.equal(s("x@y"), "x@y", "bez tečky v doméně to není e-mail");
  assert.equal(s("a@b.cz a c@d.cz"), "[e-mail] a [e-mail]");
  assert.equal(s("@obec nic"), "@obec nic");
  assert.equal(s("Ing. Petr Černý, petr.cerny@firma.cz"), "Ing. Petr Černý, [e-mail]");
  assert.equal(s("JAN.NOVAK@EXAMPLE.CZ"), "[e-mail]");
  assert.equal(s("1.2@3.4"), "[e-mail]");
});

test("scrubPii: telefony – formáty, hranice a co zůstane (adresy s čísly)", () => {
  const s = scrubPii;
  assert.equal(s("tel. 777123456"), "tel: [skryto]", "popisek „tel.“ smaže zbytek řádku");
  assert.equal(s("mobil 777 123 456"), "mobil [telefon]");
  assert.equal(s("+420777123456"), "[telefon]");
  assert.equal(s("+420 777 123 456"), "[telefon]");
  assert.equal(s("00420 777 123 456"), "[telefon]");
  assert.equal(s("+420-777-123-456"), "[telefon]");
  assert.equal(s("00420777123456"), "[telefon]");
  assert.equal(s("777 123 456"), "[telefon]");
  assert.equal(s("777.123.456"), "[telefon]");
  assert.equal(s("2 777 123 456"), "2 [telefon]");
  assert.equal(s("a777 123 456"), "a777 123 456", "uvnitř slova ne");
  assert.equal(s("1777 123 456"), "1777 123 456", "číslice před tím = jiné číslo");
  assert.equal(s("777 123 4567"), "777 123 4567", "deset číslic na konci");
  assert.equal(s("777 123 456."), "[telefon].");
  assert.equal(s("Volejte 777 123 456, 602 111 222."), "Volejte [telefon], [telefon].");
  assert.equal(s("100 000 000"), "100 000 000", "číslo nezačíná 2–9");
  assert.equal(s("Brno, Cejl 12, 602 00 Brno"), "Brno, Cejl 12, 602 00 Brno");
  assert.equal(s("Vodní 1234/5, 370 01 České Budějovice, 8:00–12:00"), "Vodní 1234/5, 370 01 České Budějovice, 8:00–12:00");
  assert.equal(s("č. p. 123 456"), "č. p. 123 456");
});

test("scrubPii: odkazy tel:/mailto:, popisky kontaktů (víc na řádku, konec řádku, tagy, délka)", () => {
  const s = scrubPii;
  // číslo z odkazu pryč; popisek „tel“ pak ještě smaže zbytek řádku do prvního „<“
  assert.equal(s('<a href="tel:777123456">x</a>'), '<a href="tel: [skryto]</a>');
  assert.equal(s('<a href="tel:+420 777 123 456">x</a>'), '<a href="tel: [skryto]</a>');
  assert.equal(s("odkaz tel:777123456\nDalší"), "odkaz tel: [skryto]\nDalší");
  assert.equal(s("<a href='mailto:Jan.Novak@x.cz?subject=a'>x</a>"), "<a href='mailto:[skryto]'>x</a>");
  assert.equal(s("MAILTO:a@b.cz"), "MAILTO:[skryto]");
  assert.equal(s("Tel:123"), "Tel: [skryto]", "popisek s tel: je i odkaz → zbytek ukončen");
  assert.equal(s("Vyřizuje: Jana Nováková<br>Další"), "Vyřizuje: [skryto]<br>Další", "tag ukončí jméno");
  assert.equal(s("Vyřizuje: Jana\nKontakt: 777"), "Vyřizuje: [skryto]\nKontakt: [skryto]");
  assert.equal(s("Telefon: 222 333 444 (po–pá)"), "Telefon: [skryto]");
  assert.equal(s("TELEFON: X"), "TELEFON: [skryto]", "velikost písmen popisku se zachová");
  assert.equal(s("Zpracovala. Eva Dvořáková"), "Zpracovala: [skryto]");
  assert.equal(s("Mobil.123"), "Mobil: [skryto]");
  assert.equal(s("vyřizuje Jana"), "vyřizuje Jana", "bez dvojtečky se jméno nepozná");
  assert.equal(s("Podepsáno: Ing. Karel Novotný, starosta"), "Podepsáno: [skryto]");
  assert.equal(s("odpovědná osoba:Jan"), "odpovědná osoba: [skryto]");
  assert.equal(s("Kontakt :  Eva"), "Kontakt: [skryto]", "mezery před dvojtečkou");
  assert.equal(s("x".repeat(5) + " kontakt: " + "y".repeat(120) + "ZBYTEK"), "xxxxx kontakt: [skryto]ZBYTEK");
  assert.equal(s("kontakt: " + "y".repeat(121)), "kontakt: [skryto]y");
});

test("scrubPii: „tel:“ a „mailto:“ jen jako samostatný odkaz, ne konec slova (Ředitel: …, Jednatel: …)", () => {
  assert.equal(scrubPii("Ředitel: Novák"), "Ředitel: Novák");
  assert.equal(scrubPii("Jednatel: společnost s.r.o."), "Jednatel: společnost s.r.o.");
  assert.equal(scrubPii("hotel:Praha"), "hotel:Praha");
  assert.equal(scrubPii('<a href="mailto:a@b.cz">'), '<a href="mailto:[skryto]">');
  assert.equal(scrubPii("(tel:777123456)"), "(tel: [skryto]", "po závorce začíná odkaz");
});

test("pruneDebugData: hranice stáří, bez databáze, poznámky bez dat, vzorky, chybné JSON a cizí klíče", async (t) => {
  assert.equal(await pruneDebugData(null), null);
  assert.equal(DEBUG_DAYS, 14);
  const db = await memoryD1();
  if (!db) return t.skip("bez node:sqlite");
  const now = new Date("2026-12-20T03:00:00.000Z");
  const cut = "2026-12-06T03:00:00.000Z";
  const ins = (hash, at, note) => db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?,'b','u','t','2026-12-01','el',NULL,?,?)").bind(hash, note, at).run();
  await ins("old", "2026-12-06T02:59:59.999Z", "stará");
  await ins("edge", cut, "přesně");
  await ins("new", "2026-12-19T00:00:00.000Z", "nová");
  await ins("none", "2026-01-01T00:00:00.000Z", null);
  const put = (k, v) => db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").bind(k, typeof v === "string" ? v : JSON.stringify(v)).run();
  await put("probe:since-old", { sample: "S", since: "2026-12-01T00:00:00Z", at: "2026-12-19T00:00:00Z" });
  await put("probe:at-old", { sample: "S", at: "2026-12-01T00:00:00Z" });
  await put("probe:edge", { sample: "S", since: cut });
  await put("probe:before-edge", { sample: "S", since: "2026-12-06T02:59:59.999Z" });
  await put("probe:fresh", { sample: "S", since: "2026-12-19T00:00:00Z" });
  await put("probe:nosample", { sample: null, since: "2020-01-01" });
  await put("probe:broken", "{not json");
  await put("probe:null", "null");
  await put("probe:a:prvni", { sample: "S", at: "2026-12-01T00:00:00Z" });
  await put("probe:b:v:2026-12-01", { sample: "S", at: "2026-12-01T00:00:00Z" });
  await put("jiny:klic", { sample: "S", since: "2020-01-01" });
  await put("deskyStav", { x: 1 });
  const r = await pruneDebugData(db, now);
  assert.deepEqual(r, { notes: 1, samples: 5 });
  const notes = (await db.prepare("SELECT hash, note FROM desky ORDER BY hash").all()).results.map((x) => [x.hash, x.note]);
  assert.deepEqual(notes, [["edge", "přesně"], ["new", "nová"], ["none", null], ["old", null]]);
  const meta = Object.fromEntries((await db.prepare("SELECT k, v FROM meta ORDER BY k").all()).results.map((x) => [x.k, x.v]));
  assert.deepEqual(Object.keys(meta), ["deskyStav", "jiny:klic", "probe:at-old", "probe:before-edge", "probe:broken", "probe:edge", "probe:fresh", "probe:nosample", "probe:null", "probe:since-old"]);
  assert.deepEqual(JSON.parse(meta["probe:since-old"]), { sample: null, since: "2026-12-01T00:00:00Z", at: "2026-12-19T00:00:00Z" });
  assert.deepEqual(JSON.parse(meta["probe:at-old"]), { sample: null, at: "2026-12-01T00:00:00Z" });
  assert.deepEqual(JSON.parse(meta["probe:before-edge"]), { sample: null, since: "2026-12-06T02:59:59.999Z" });
  assert.equal(JSON.parse(meta["probe:edge"]).sample, "S", "přesně na hranici zůstává");
  assert.equal(JSON.parse(meta["probe:fresh"]).sample, "S");
  assert.equal(meta["jiny:klic"], JSON.stringify({ sample: "S", since: "2020-01-01" }));
  assert.equal(meta["probe:broken"], "{not json");
  assert.deepEqual(await pruneDebugData(db, now), { notes: 0, samples: 0 }, "podruhé není co mazat");
});

test("privacyPage: obě jazyky – titulek, kontakt, adresy, sekce, bez cookies a bez jmen", () => {
  assert.equal(PRIVACY_CONTACT, "soukromi@vypadlo.cz");
  const cs = privacyPage({ origin: "https://vypadlo.cz" });
  assert.deepEqual([cs.status, cs.headers.get("Content-Type")], [200, "text/html; charset=utf-8"]);
  return Promise.all([cs.text(), privacyPage({ origin: "https://vypadlo.cz", lang: "en" }).text(), privacyPage({ origin: "https://vypadlo.cz", lang: "de" }).text()]).then(([c, e, d]) => {
    assert.match(c, /<title>Ochrana osobních údajů – vypadlo\.cz<\/title>/);
    assert.match(c, /<h1>Ochrana osobních údajů<\/h1>/);
    assert.ok(c.includes('<link rel="canonical" href="https://vypadlo.cz/soukromi">'));
    assert.ok(c.includes('hreflang="en"') && c.includes("https://vypadlo.cz/en/privacy"));
    assert.equal(c.split(`href="mailto:${PRIVACY_CONTACT}"`).length - 1, 2, "kontakt ve dvou sekcích");
    for (const h of ["Kdo údaje zpracovává", "Prohlížení webu", "Upozornění e-mailem", "Komu údaje svěřujeme", "Údaje o výpadcích", "Vaše práva"]) assert.ok(c.includes(`<h2>${h}</h2>`), h);
    assert.ok(c.includes("Neověřené přihlášení mažeme do 48 hodin.") && c.includes("Nejvýš 6 e-mailů denně"));
    assert.ok(c.includes('<p class="note">Aktualizováno 3. 12. 2026.</p>'));
    assert.match(e, /<title>Privacy – vypadlo\.cz<\/title>/);
    assert.match(e, /<h1>Privacy<\/h1>/);
    assert.ok(e.includes('<link rel="canonical" href="https://vypadlo.cz/en/privacy">'));
    assert.equal(e.split(`href="mailto:${PRIVACY_CONTACT}"`).length - 1, 2);
    for (const h of ["Who processes the data", "Browsing the site", "E-mail alerts", "Who we entrust data to", "Outage data", "Your rights"]) assert.ok(e.includes(`<h2>${h}</h2>`), h);
    assert.ok(e.includes('<p class="note">Updated 3 December 2026.</p>'));
    assert.ok(d.includes("<h1>Ochrana osobních údajů</h1>"), "neznámý jazyk = česky");
    assert.ok(!c.includes("undefined") && !e.includes("undefined"));
  });
});

// ───────────────────────── crypto ─────────────────────────

test("b64u / unb64u: známé vektory, bez paddingu, URL-bezpečná abeceda, kolečko přes všechny bajty", () => {
  const bytes = (...a) => new Uint8Array(a);
  assert.equal(b64u(bytes()), "");
  assert.equal(b64u(bytes(0xfb, 0xff)), "-_8");
  assert.equal(b64u(bytes(0xfb, 0xef, 0xbe)), "----");
  assert.equal(b64u(bytes(0xff, 0xff, 0xff)), "____");
  assert.equal(b64u(bytes(102)), "Zg");
  assert.equal(b64u(bytes(102, 111)), "Zm8");
  assert.equal(b64u(bytes(102, 111, 111)), "Zm9v");
  assert.equal(b64u(new TextEncoder().encode("foobar")), "Zm9vYmFy");
  assert.equal(b64u(new TextEncoder().encode("fooba")), "Zm9vYmE");
  assert.equal(b64u(new Uint8Array([0xfb, 0xff]).buffer), "-_8", "ArrayBuffer");
  assert.deepEqual([...unb64u("-_8")], [0xfb, 0xff]);
  assert.deepEqual([...unb64u("Zg")], [102]);
  assert.deepEqual([...unb64u("Zm8")], [102, 111]);
  assert.deepEqual([...unb64u("Zm8=")], [102, 111], "padding se toleruje");
  assert.deepEqual([...unb64u("Zm9v")], [102, 111, 111]);
  assert.deepEqual([...unb64u("")], []);
  assert.deepEqual([...unb64u("----")], [0xfb, 0xef, 0xbe]);
  assert.deepEqual([...unb64u("____")], [255, 255, 255]);
  const all = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (const n of [0, 1, 2, 3, 4, 5, 255, 256]) {
    const part = all.slice(0, n);
    const enc = b64u(part);
    assert.match(enc, /^[A-Za-z0-9_-]*$/);
    assert.deepEqual([...unb64u(enc)], [...part]);
  }
  assert.throws(() => unb64u("a"), undefined, "délka 1 mod 4 není platná");
});

const KEY = b64u(Uint8Array.from({ length: 32 }, (_, i) => i + 1));
const KEY2 = b64u(Uint8Array.from({ length: 32 }, (_, i) => 200 - i));

test("encryptText / decryptText: formát v1.<iv>.<ct>, náhodné IV, kolečko s diakritikou, úpravy a špatný klíč selžou", async () => {
  for (const text of ["", "a", "jan.novak@example.cz", "Žluťoučký kůň úpěl ďábelské ódy – 日本語 🙂", "x".repeat(5000)]) {
    const enc = await encryptText(KEY, text);
    const [v, iv, ct, ...rest] = enc.split(".");
    assert.equal(v, "v1");
    assert.deepEqual(rest, []);
    assert.equal(unb64u(iv).length, 12);
    assert.equal(unb64u(ct).length, new TextEncoder().encode(text).length + 16, "GCM značka 16 B");
    assert.match(enc, /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    assert.equal(await decryptText(KEY, enc), text);
  }
  const a = await encryptText(KEY, "stejný text");
  const b = await encryptText(KEY, "stejný text");
  assert.notEqual(a, b, "nové IV při každém šifrování");
  assert.notEqual(a.split(".")[1], b.split(".")[1]);
  assert.ok(!a.includes("stejny") && !a.includes(b64u(new TextEncoder().encode("stejný text"))));
  await assert.rejects(decryptText(KEY2, a), "jiný klíč");
  const [v, iv, ct] = a.split(".");
  const flip = (s, i) => s.slice(0, i) + (s[i] === "A" ? "B" : "A") + s.slice(i + 1);
  await assert.rejects(decryptText(KEY, `${v}.${iv}.${flip(ct, 0)}`), "změněný šifrový text");
  await assert.rejects(decryptText(KEY, `${v}.${iv}.${flip(ct, ct.length - 3)}`), "změněná značka");
  await assert.rejects(decryptText(KEY, `${v}.${flip(iv, 0)}.${ct}`), "změněné IV");
  for (const bad of ["", null, undefined, "v1", "v1.abc", "v1..abc", `v2.${iv}.${ct}`, `V1.${iv}.${ct}`, `${iv}.${ct}`, `x.${iv}.${ct}`, `v1.${iv}.`]) {
    await assert.rejects(decryptText(KEY, bad), /neznámý formát šifry/, String(bad));
  }
  await assert.rejects(decryptText(KEY, "v1.abc"), /neznámý formát šifry/);
  assert.equal(await decryptText(KEY, `${a}.dalsi`), "stejný text", "části za třetí tečkou se ignorují");
  // klíč se do paměti ukládá podle tajemství: dva klíče vedle sebe fungují nezávisle
  const e2 = await encryptText(KEY2, "dva");
  assert.equal(await decryptText(KEY2, e2), "dva");
  assert.equal(await decryptText(KEY, a), "stejný text");
  await assert.rejects(encryptText(b64u(new Uint8Array(5)), "x"), "klíč musí mít 16/24/32 B");
});

test("hmac a sha256: známé vektory, závislost na klíči i zprávě, kódování UTF-8", async () => {
  assert.equal(await sha256(""), "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU");
  assert.equal(await sha256("abc"), "ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0");
  assert.equal(await sha256("č"), b64u(await crypto.subtle.digest("SHA-256", new Uint8Array([0xc4, 0x8d]))), "UTF-8");
  // RFC 4231 test case 2: klíč „Jefe“, zpráva „what do ya want for nothing?“
  assert.equal(await hmac("Jefe", "what do ya want for nothing?"), b64u(Uint8Array.from("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843".match(/../g), (h) => parseInt(h, 16))));
  assert.equal(await hmac("key", "The quick brown fox jumps over the lazy dog"), b64u(Uint8Array.from("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8".match(/../g), (h) => parseInt(h, 16))));
  const base = await hmac("k1", "zpráva");
  assert.notEqual(base, await hmac("k2", "zpráva"));
  assert.notEqual(base, await hmac("k1", "zprava"));
  assert.equal(base, await hmac("k1", "zpráva"), "deterministické");
  assert.match(base, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await hmac("k1", ""), await hmac("k1", ""));
});

test("hashToken, sameString, tokenMatches, randomToken", async () => {
  const h = await hashToken("tajne");
  assert.equal(h, `h:${await sha256("tajne")}`);
  assert.equal(h, "h:" + (await sha256("tajne")));
  assert.match(h, /^h:[A-Za-z0-9_-]{43}$/);
  assert.notEqual(h, await hashToken("tajne2"));
  // sameString
  assert.equal(sameString("abc", "abc"), true);
  assert.equal(sameString("abc", "abd"), false);
  assert.equal(sameString("abc", "xbc"), false, "liší se první znak");
  assert.equal(sameString("abc", "axc"), false, "liší se prostřední znak");
  assert.equal(sameString("abc", "ab"), false);
  assert.equal(sameString("ab", "abc"), false);
  assert.equal(sameString("", ""), false, "prázdné řetězce nikdy neodpovídají");
  assert.equal(sameString(null, null), false);
  assert.equal(sameString(undefined, ""), false);
  assert.equal(sameString(123, "123"), true, "čísla se převedou na řetězec");
  assert.equal(sameString("0", 0), false, "0 je falešné ⇒ prázdný řetězec");
  assert.equal(sameString("a", "b"), false);
  assert.equal(sameString("ž", "z"), false);
  assert.equal(sameString("abc", "abC"), false);
  assert.equal(sameString("\u0100", "\u0000"), false, "rozdíl jen ve vyšším bajtu znaku");
  assert.equal(sameString("a".repeat(500) + "x", "a".repeat(500) + "y"), false, "rozdíl na konci");
  assert.equal(sameString("x" + "a".repeat(500), "y" + "a".repeat(500)), false, "rozdíl na začátku");
  // tokenMatches
  assert.equal(await tokenMatches(h, "tajne"), true);
  assert.equal(await tokenMatches(h, "tajne2"), false);
  assert.equal(await tokenMatches("tajne", "tajne"), true, "starší odběry mají token čitelně");
  assert.equal(await tokenMatches("tajne", "jine"), false);
  assert.equal(await tokenMatches(h, h), false, "hash není heslo");
  assert.equal(await tokenMatches("h:abc", "abc"), false, "uložená hodnota s h: se porovnává jen s hashem");
  assert.equal(await tokenMatches("", "tajne"), false);
  assert.equal(await tokenMatches(h, ""), false);
  assert.equal(await tokenMatches(h, null), false);
  assert.equal(await tokenMatches(null, null), false);
  assert.equal(await tokenMatches(undefined, undefined), false);
  assert.equal(await tokenMatches("", ""), false);
  assert.equal(await tokenMatches(h.slice(0, -1) + (h.endsWith("A") ? "B" : "A"), "tajne"), false);
  const t1 = randomToken();
  const t2 = randomToken();
  assert.match(t1, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(unb64u(t1).length, 32);
  assert.notEqual(t1, t2);
});
