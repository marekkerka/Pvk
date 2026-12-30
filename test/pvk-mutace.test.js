// Zpřesněné testy src/pvk.js (mutační testování): přesné výstupy parserů a loadHavarie/loadPlanned bez sítě.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PVK_BASE, PVK_HAVARIE, PVK_PLANOVANE,
  decodeEntities, stripTags, parseHavarieList, parseSupply, parseImpacts, parsePlannedList,
  loadHavarie, loadPlanned,
} from "../src/pvk.js";

const realFetch = globalThis.fetch;
const noNet = () => { globalThis.fetch = async () => new Response("{}", { status: 503 }); };
const restore = () => { globalThis.fetch = realFetch; };
noNet();

test("konstanty adres", () => {
  assert.equal(PVK_BASE, "https://www.pvk.cz");
  assert.equal(PVK_HAVARIE, "https://www.pvk.cz/aktuality/havarie/");
  assert.equal(PVK_PLANOVANE, "https://www.pvk.cz/aktuality/planovane-vyluky/");
});

test("decodeEntities: číselné, hexadecimální, pojmenované, neznámé", () => {
  assert.equal(decodeEntities("a&amp;b &lt;i&gt; &quot;x&quot; &apos;y&apos;"), "a&b <i> \"x\" 'y'");
  assert.equal(decodeEntities("&#269;&#x161;&#X161;"), "čšš");
  assert.equal(decodeEntities("&bdquo;a&ldquo; &rdquo; &ndash; &mdash; &rsaquo; &lsaquo;"), "„a“ ” – — › ‹");
  assert.equal(decodeEntities("A&nbsp;B"), "A B");
  assert.equal(decodeEntities("&AMP; &NDASH;"), "& –");
  assert.equal(decodeEntities("&neexistuje; &#65;"), "&neexistuje; A");
  assert.equal(decodeEntities(12), "12");
  assert.equal(decodeEntities(null), "null");
});

test("stripTags: <br>, tagy, mezery, nové řádky", () => {
  assert.equal(stripTags("a<br>b<br/>c<BR />d"), "a\nb\nc\nd");
  assert.equal(stripTags("<b>x</b><i>y</i>"), "x y");
  assert.equal(stripTags("  a \t\t b\u00a0\u00a0c  "), "a b c");
  assert.equal(stripTags("a \n  \n b"), "a\nb");
  assert.equal(stripTags("&lt;b&gt;<u>t</u>"), "<b> t");
  assert.equal(stripTags(5), "5");
});

const row = (cols) => `<div class="hrow">${cols.map((c) => `<div class="hcol">${c}</div>`).join("")}</div>`;
const hdr = '<h2 class="h2big">Přehled řešených havárií k 1. 12. 2026, 8:15</h2>';

test("parseHavarieList: sloupce, odkazy, entity, ořez čárky, filtr hlavičky", () => {
  const html = `${hdr}<div class="havarie sortable">
  <div class="hrow filter-m"><div class="hcol">Městská část</div><div class="hcol">Část obce</div><div class="hcol">Adresa</div><div class="hcol">Vliv</div><div class="hcol">NZV</div></div>
  ${row(["Praha 5<span class=\"hnoweb hyesmob\">, </span>", "Smíchov, ", "Nádražní &amp; Štefánikova", '<a href="/aktuality/havarie/?action=detail&amp;hId=1&amp;show=impacts">Ano</a>', '<a href="/aktuality/havarie/?action=detail&amp;hId=1&amp;show=supply">Ano</a>', "Do 2. 12."])}
  <div class="hrow zelena"><div class="hcol">Praha 1</div><div class="hcol">Staré Město</div><div class="hcol">Žitná 10</div><div class="hcol">-</div><div class="hcol">-</div></div>
  <div class="hrow"><div class="hcol">Praha 2</div><div class="hcol">x</div><div class="hcol">Jen čtyři sloupce</div><div class="hcol">-</div></div>
  ${row(["Praha 3", "Žižkov", "   ", "-", "-", "-"])}
</div>`;
  const r = parseHavarieList(html);
  assert.equal(r.snapshot, "1. 12. 2026, 8:15");
  assert.deepEqual(r.havarie, [
    {
      mestskaCast: "Praha 5", castObce: "Smíchov", adresa: "Nádražní & Štefánikova",
      impactsUrl: "https://www.pvk.cz/aktuality/havarie/?action=detail&hId=1&show=impacts",
      supplyUrl: "https://www.pvk.cz/aktuality/havarie/?action=detail&hId=1&show=supply",
      upresneni: "Do 2. 12.", id: "smichov-nadrazni-stefanikova",
    },
    {
      mestskaCast: "Praha 1", castObce: "Staré Město", adresa: "Žitná 10",
      impactsUrl: null, supplyUrl: null, upresneni: null, id: "stare-mesto-zitna-10",
    },
  ]);
});

test("parseHavarieList: šestý sloupec chybí, prázdná část obce, id bez části obce", () => {
  const r = parseHavarieList(`${hdr}<div class="havarie">${row(["", "", "Ke Garážím 5", "-", "-"])}</div>`);
  assert.deepEqual(r.havarie, [
    { mestskaCast: null, castObce: null, adresa: "Ke Garážím 5", impactsUrl: null, supplyUrl: null, upresneni: null, id: "ke-garazim-5" },
  ]);
});

test("parseHavarieList: odkaz bez action=detail se ignoruje; relativní odkaz se doplní o doménu", () => {
  const r = parseHavarieList(`${hdr}<div class="havarie">${row(["P1", "Josefov", "Pařížská 1", '<a href="/jina/stranka">x</a>', '<a href="https://example.org/?action=detail">y</a>'])}</div>`);
  assert.equal(r.havarie[0].impactsUrl, null);
  assert.equal(r.havarie[0].supplyUrl, "https://example.org/?action=detail");
});

test("parseHavarieList: řádek s třídou hrow-x a bez nich; slug odstraní diakritiku a okrajové pomlčky", () => {
  const html = `${hdr}<div class="havarie"><div class="hrow a b"><div class="hcol x">P4</div><div class="hcol">Údolí</div><div class="hcol">  (U Ždánic)  </div><div class="hcol">-</div><div class="hcol">-</div></div></div>`;
  const r = parseHavarieList(html);
  assert.equal(r.havarie.length, 1);
  assert.equal(r.havarie[0].id, "udoli-u-zdanic");
  assert.equal(r.havarie[0].adresa, "(U Ždánic)");
});

test("parseHavarieList: snapshot, nadpis bez tabulky, stránka beze havárií, chyba formátu", () => {
  assert.deepEqual(parseHavarieList('<h2>Přehled řešených havárií k   3. 1. 2027</h2>'), { snapshot: "3. 1. 2027", havarie: [] });
  assert.equal(parseHavarieList('<h2 class="a">Přehled řešených havárií k 5.&nbsp;1.&nbsp;2027, 7:00</h2>').snapshot, "5. 1. 2027, 7:00");
  assert.deepEqual(parseHavarieList("<p>Nejsou   hlášeny  žádné   havárie</p>"), { snapshot: null, havarie: [] });
  assert.throws(() => parseHavarieList("<p>abc</p>"), { message: "PVK: neznámý formát přehledu havárií (10 B)" });
  // tabulka bez nadpisu je v pořádku
  const r = parseHavarieList(`<div class="havarie">${row(["P1", "A", "B 1", "-", "-"])}</div>`);
  assert.equal(r.snapshot, null);
  assert.equal(r.havarie.length, 1);
  // hláška o žádných haváriích se uplatní jen bez tabulky a bez nadpisu
  assert.equal(parseHavarieList(`nejsou hlášeny žádné havárie <div class="havarie">${row(["P1", "A", "B 1", "-", "-"])}</div>`).havarie.length, 1);
});

test("parseHavarieList: sloupec 'hcol' s odkazem uvnitř span nemaže text, hnoweb se odstraní včetně strong i span", () => {
  const r = parseHavarieList(`${hdr}<div class="havarie">${row([
    '<strong class="hnoweb hyesmob">MČ: </strong>Praha 9<span class="hnoweb">, </span>',
    '<span class="hnoweb">Část: </span>Vysočany',
    '<span class="a">Sokolovská</span> 5',
    "-", "-", '<strong class="hnoweb">Upřesnění: </strong>opraveno',
  ])}</div>`);
  const h = r.havarie[0];
  assert.deepEqual([h.mestskaCast, h.castObce, h.adresa, h.upresneni], ["Praha 9", "Vysočany", "Sokolovská 5", "opraveno"]);
});

test("parseSupply: více tabulek, hlavičky, prázdné adresy, Ano/ano, buňky s tagy", () => {
  const html = `<table><tr><th>Typ</th></tr><tr><td>Typ NZV</td><td>Adresa</td></tr>
  <tr><td>Cisterna</td><td>P8, <b>Libeň</b> 3</td><td> ANO </td><td> 1.12.2026 </td></tr>
  <tr><td>Rozvoz</td><td></td><td>Ano</td></tr>
  <tr><td>jen jedna</td></tr>
  <tr><td></td><td>P9, Prosek 4</td><td>Ne</td></tr>
  <tr><td>Voznice</td><td>P9, Prosek 5</td><td>Ano, ale později</td></tr></table>
  <table><TR><TD class="x">Beczka</TD><TD>P10, Hostivař&nbsp;1</TD></TR></table>`;
  assert.deepEqual(parseSupply(html), [
    { typ: "Cisterna", adresa: "P8, Libeň 3", instalovano: true, potvrzeno: "1.12.2026" },
    { typ: null, adresa: "P9, Prosek 4", instalovano: false, potvrzeno: null },
    { typ: "Voznice", adresa: "P9, Prosek 5", instalovano: false, potvrzeno: null },
    { typ: "Beczka", adresa: "P10, Hostivař 1", instalovano: false, potvrzeno: null },
  ]);
  assert.deepEqual(parseSupply("<p>nic</p>"), []);
  assert.deepEqual(parseSupply("<table><tr><td>Typ</td><td>Adresa</td></tr></table>"), []);
});

test("parseImpacts: seznam adres, bez odstavce, prázdné řádky, hlavička v různé velikosti", () => {
  assert.deepEqual(parseImpacts('<p class="list">oblast s omezením či přerušením<br>Praha, A 1<br> <br>\n  Praha, B 2/3 </p>'), ["Praha, A 1", "Praha, B 2/3"]);
  assert.deepEqual(parseImpacts("<p>Praha, A 1</p>"), []);
  assert.deepEqual(parseImpacts('<p class="list"></p>'), []);
  assert.deepEqual(parseImpacts('<p class="list">Praha, Oblast s omezením 1<br>Praha, Č 3</p>'), ["Praha, Oblast s omezením 1", "Praha, Č 3"]);
  assert.deepEqual(parseImpacts('<p class="list">Praha, A&nbsp;1<br>x</p><p class="list">Praha, Z 9</p>'), ["Praha, A 1", "x"]);
});

const hav = (id, extra = {}) => ({ id, ...extra });
const listPage = (rows) => `${hdr}<div class="havarie">${rows.join("")}</div>`;
const link = (id, kind) => `<a href="/aktuality/havarie/?action=detail&hId=${id}&show=${kind}">Ano</a>`;

function mockFetch(map) {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const v = map[url];
    if (v === undefined) return new Response("nenalezeno", { status: 404 });
    if (v instanceof Error) throw v;
    return new Response(v, { status: 200 });
  };
  return calls;
}

test("loadHavarie: dedupe (úplnější vyhrává), detail cisteren, chyby detailu", async () => {
  const S = (id) => `${PVK_BASE}/aktuality/havarie/?action=detail&hId=${id}&show=supply`;
  const page = listPage([
    row(["P1", "A", "Bez odkazu 1", "-", "-"]),
    row(["P1", "A", "Bez odkazu 1", link(5, "impacts"), "-"]), // úplnější (impacts)
    row(["P2", "B", "Cisterny 2", "-", "-"]),
    row(["P2", "B", "Cisterny 2", "-", link(6, "supply")]), // úplnější (supply)
    row(["P2", "B", "Cisterny 2", "-", link(7, "supply")]), // už má supply -> nepřepisuje
    row(["P3", "C", "Rozbito 3", "-", link(8, "supply")]),
    row(["P4", "D", "Prvni 4", link(1, "impacts"), "-"]),
    row(["P4", "D", "Prvni 4", link(2, "impacts"), "-"]), // stejně úplné -> zůstane první
    row(["P5", "E", "Beze zmeny 5", link(3, "impacts"), link(9, "supply")]),
    row(["P5", "E", "Beze zmeny 5", "-", "-"]), // chudší -> zahodí se
  ]);
  const calls = mockFetch({
    [PVK_HAVARIE]: page,
    [S(6)]: "<table><tr><td>Voznice</td><td>P2, Cisterny 2</td><td>Ano</td><td>1.12.2026</td></tr></table>",
    [S(8)]: new Error("síť spadla"),
    [S(9)]: "<table><tr><td>Rozvoz</td><td>P5, X 1</td></tr></table>",
  });
  try {
    const r = await loadHavarie();
    assert.equal(r.snapshot, "1. 12. 2026, 8:15");
    assert.deepEqual(r.havarie.map((h) => h.id), ["a-bez-odkazu-1", "b-cisterny-2", "c-rozbito-3", "d-prvni-4", "e-beze-zmeny-5"]);
    const by = Object.fromEntries(r.havarie.map((h) => [h.id, h]));
    assert.match(by["a-bez-odkazu-1"].impactsUrl, /hId=5&show=impacts$/);
    assert.deepEqual(by["a-bez-odkazu-1"].cisterny, []);
    assert.equal(by["a-bez-odkazu-1"].supplyError, undefined);
    assert.equal(by["b-cisterny-2"].supplyUrl, S(6));
    assert.deepEqual(by["b-cisterny-2"].cisterny, [{ typ: "Voznice", adresa: "P2, Cisterny 2", instalovano: true, potvrzeno: "1.12.2026" }]);
    assert.equal(by["c-rozbito-3"].supplyError, "síť spadla");
    assert.deepEqual(by["c-rozbito-3"].cisterny, []);
    assert.match(by["d-prvni-4"].impactsUrl, /hId=1&/);
    assert.equal(by["e-beze-zmeny-5"].supplyUrl, S(9));
    assert.deepEqual(by["e-beze-zmeny-5"].cisterny, [{ typ: "Rozvoz", adresa: "P5, X 1", instalovano: false, potvrzeno: null }]);
    // 1 přehled + 3 detaily (b, c, e); první požadavek na přehled
    assert.equal(calls.length, 4);
    assert.equal(calls[0].url, PVK_HAVARIE);
    assert.deepEqual(calls.slice(1).map((c) => c.url).sort(), [S(6), S(8), S(9)].sort());
  } finally { noNet(); }
});

test("loadHavarie: HTTP chyba detailu se zapíše jako supplyError, chyba přehledu propadne", async () => {
  const S = `${PVK_BASE}/aktuality/havarie/?action=detail&hId=6&show=supply`;
  mockFetch({ [PVK_HAVARIE]: listPage([row(["P2", "B", "Cisterny 2", "-", link(6, "supply")])]) });
  try {
    const r = await loadHavarie();
    assert.equal(r.havarie[0].supplyError, `HTTP 404 pro ${S}`);
    assert.deepEqual(r.havarie[0].cisterny, []);
    globalThis.fetch = async () => new Response("x", { status: 503 });
    await assert.rejects(loadHavarie(), { message: `HTTP 503 pro ${PVK_HAVARIE}` });
  } finally { noNet(); }
});

test("loadHavarie: detaily se stahují nejvýše po čtyřech současně", async () => {
  const rows = [];
  const map = { };
  for (let i = 1; i <= 9; i++) { rows.push(row(["P1", "C" + i, "Ulice " + i, "-", link(i, "supply")])); }
  let active = 0, max = 0;
  globalThis.fetch = async (url) => {
    if (url === PVK_HAVARIE) return new Response(listPage(rows), { status: 200 });
    active++; max = Math.max(max, active);
    await new Promise((r) => setTimeout(r, 5));
    active--;
    return new Response("<table><tr><td>T</td><td>A</td></tr></table>", { status: 200 });
  };
  try {
    const r = await loadHavarie();
    assert.equal(r.havarie.length, 9);
    assert.equal(max, 4);
    assert.ok(r.havarie.every((h) => h.cisterny.length === 1));
    void map;
  } finally { noNet(); }
});

const planned = (href, h2, date, p) => `<a href="${href}" title="t" class="item"> <h2>${h2}</h2> <p class="date">${date}</p> <p>${p}</p> </a>`;

test("parsePlannedList: obvod/část z nadpisu i z textu, formáty času, zrušení, přeskočení bez data", () => {
  const html = [
    planned("/aktuality/planovane-vyluky/a/", "Přerušení dodávky vody v části Praha 4 - Krč dne 5. 1. 2027.", "x", "Dne 5. 1. 2027 od 8:00 do 14:30 hod. bude přerušena."),
    planned("/aktuality/planovane-vyluky/b/", "Přerušení dodávky vody", "x", "Dne 12. 12. 2026 od 08:00 hod. do 9:05 hod. v oblasti Praha 10 – Záběhlice."),
    planned("/aktuality/planovane-vyluky/c/", "Přerušení dodávky vody v oblasti Praha-Zbraslav", "x", "Dne 3. 2. 2027 od 7:00 do 12:00 hod."),
    planned("/aktuality/planovane-vyluky/d/", "Přerušení v části Praha 7 - Holešovice dne 9. 2. 2027", "x", "bez data a času"),
    planned("/aktuality/planovane-vyluky/e/", "Oznámení o zrušení v části Praha 6 – Střešovice", "x", "Dne 4. 4. 2027 od 8:00 do 10:00 hod. nebude přerušena dodávka."),
    planned("/aktuality/planovane-vyluky/f/", "Přerušení dodávky vody v části Praha 22 - Uhříněves dne 6. 6. 2027", "x", "Dne 6. 6. 2027 od 6:00 hod. do 18:00 hod. &amp; vody"),
    planned("/aktuality/jina-sekce/g/", "Přerušení v části Praha 1 - X", "x", "Dne 1. 1. 2027 od 8:00 do 9:00"),
  ].join("\n");
  const r = parsePlannedList(html);
  assert.deepEqual(r.map((x) => x.url.replace(PVK_BASE, "")), [
    "/aktuality/planovane-vyluky/a/", "/aktuality/planovane-vyluky/b/", "/aktuality/planovane-vyluky/c/",
    "/aktuality/planovane-vyluky/e/", "/aktuality/planovane-vyluky/f/",
  ]);
  assert.deepEqual(r[0], { obvod: "Praha 4", cast: "Krč", datum: "2027-01-05", od: "08:00", do: "14:30", zruseno: false, nazev: "Přerušení dodávky vody v části Praha 4 - Krč dne 5. 1. 2027", url: "https://www.pvk.cz/aktuality/planovane-vyluky/a/" });
  assert.deepEqual({ obvod: r[1].obvod, cast: r[1].cast, datum: r[1].datum, od: r[1].od, do: r[1].do }, { obvod: "Praha 10", cast: "Záběhlice", datum: "2026-12-12", od: "08:00", do: "09:05" });
  assert.deepEqual({ obvod: r[2].obvod, cast: r[2].cast, od: r[2].od, do: r[2].do, datum: r[2].datum }, { obvod: null, cast: null, od: "07:00", do: "12:00", datum: "2027-02-03" });
  assert.equal(r[3].zruseno, true);
  assert.equal(r[3].url, "https://www.pvk.cz/aktuality/planovane-vyluky/e/");
  assert.equal(r[3].obvod, "Praha 6");
  assert.equal(r[3].cast, "Střešovice");
  assert.equal(r[4].zruseno, false);
  assert.equal(r[4].datum, "2027-06-06");
  assert.equal(r[4].cast, "Uhříněves");
  assert.deepEqual(parsePlannedList("<p>nic</p>"), []);
});

test("parsePlannedList: obvod ve tvaru 'Praha-Název s mezerou' a „Praha  5“ s více mezerami", () => {
  const r = parsePlannedList([
    planned("/aktuality/planovane-vyluky/p/", "Přerušení dodávky vody v části Praha-Nebušice - Hrnčíře dne 1. 3. 2027", "x", "Dne 1. 3. 2027 od 8:00 do 9:00 hod."),
    planned("/aktuality/planovane-vyluky/q/", "Přerušení dodávky vody v části Praha   5 - Košíře dne 2. 3. 2027", "x", "Dne 2. 3. 2027 od 8:00 do 9:00 hod."),
  ].join(""));
  assert.equal(r[0].obvod, "Praha-Nebušice");
  assert.equal(r[0].cast, "Hrnčíře");
  assert.equal(r[1].obvod, "Praha 5");
  assert.equal(r[1].cast, "Košíře");
});

test("loadPlanned: druhá strana je nepovinná, deduplikuje podle url; chyba první strany propadne", async () => {
  const P = (n) => planned(`/aktuality/planovane-vyluky/${n}/`, `Přerušení dodávky vody v části Praha 4 - Krč dne 5. 1. 2027`, "x", "Dne 5. 1. 2027 od 8:00 do 14:00 hod.");
  const calls = mockFetch({ [PVK_PLANOVANE]: P("a") + P("b"), [`${PVK_PLANOVANE}?page=2`]: P("b") + P("c") });
  try {
    const r = await loadPlanned();
    assert.deepEqual(r.map((x) => x.url.split("/").at(-2)), ["a", "b", "c"]);
    assert.deepEqual(calls.map((c) => c.url).sort(), [PVK_PLANOVANE, `${PVK_PLANOVANE}?page=2`].sort());
    mockFetch({ [PVK_PLANOVANE]: P("a") });
    assert.deepEqual((await loadPlanned()).map((x) => x.url.split("/").at(-2)), ["a"]);
    mockFetch({ [`${PVK_PLANOVANE}?page=2`]: P("z") });
    await assert.rejects(loadPlanned(), { message: `HTTP 404 pro ${PVK_PLANOVANE}` });
  } finally { noNet(); }
});

test("parsePlannedList: formáty bez mezer / s více mezerami; snapshot bez mezery za „k“", () => {
  const r = parsePlannedList([
    planned("/aktuality/planovane-vyluky/m/", "Přerušení dodávky vody v části Praha 4-Krč dne 5.1.2027", "x", "Dne 5.1.2027 od  8:00hod.  do 14:30 hod."),
    planned("/aktuality/planovane-vyluky/n/", "Přerušení dodávky vody v části Praha 8 –Libeň", "x", "Dne 1.  2.  2027   od 6:00 do 7:00 hod."),
    planned("/aktuality/planovane-vyluky/o/", "Přerušení dodávky vody", "x", "Dne 3. 3. 2027 od 6:00 do 7:00 hod. v části Praha 2-Vinohrady"),
  ].join(""));
  assert.deepEqual(r.map((x) => [x.obvod, x.cast, x.datum, x.od, x.do]), [
    ["Praha 4", "Krč", "2027-01-05", "08:00", "14:30"],
    ["Praha 8", "Libeň", "2027-02-01", "06:00", "07:00"],
    ["Praha 2", "Vinohrady", "2027-03-03", "06:00", "07:00"],
  ]);
  assert.equal(parseHavarieList("<h2>Přehled řešených havárií k3. 1. 2027</h2>").snapshot, "3. 1. 2027");
  assert.equal(parseHavarieList("<h2>Přehled řešených havárií k 3. 1. 2027</h2>").snapshot, "3. 1. 2027");
});

test.after(restore);
