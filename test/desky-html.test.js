import { test } from "node:test";
import assert from "node:assert/strict";
import { boardLinks, nearDate, htmlBoardNotices, resolvePdf, deskyHtmlDue, pastByTitle } from "../src/desky-html.js";
import { noticeKind, refreshDesky } from "../src/desky.js";
import { DESKY_HTML } from "../src/desky-html-list.js";

const now = new Date("2026-12-22T10:00:00Z");
const page = `<html><body><nav><a href="/">Úvod</a></nav><table>
<tr><td><a href="/uredni-deska/d-123">Oznámení o přerušení dodávky elektrické energie – EG.D</a></td><td>Vyvěšeno: 15.12.2026</td></tr>
<tr><td><a href="/files/cez.pdf" title="ČEZ Distribuce – odstávka elektřiny">PDF</a></td><td>18. 12. 2026</td></tr>
<tr><td><a href="/uredni-deska/d-99">Oznámení o přerušení dodávky elektřiny</a></td><td>Vyvěšeno: 1.10.2026</td></tr>
<tr><td><a href="/uredni-deska/d-124">Záměr pronájmu pozemku</a></td><td>10.12.2026</td></tr>
<tr><td><a href="/uredni-deska/d-125">Přerušení dodávky pitné vody – Lhota, dne 23.12.2026 od 8:00 do 12:00</a></td><td>bez data</td></tr>
</table><script>var a='<a href="/x">Oznámení o přerušení dodávky elektřiny</a>'</script></body></html>`;

test("HTML desky: odkazy s oznámením o výpadku, datum vyvěšení z okolí, staré a jiné dokumenty pryč (ADR 0042)", () => {
  const links = boardLinks(page, "https://obec.cz/uredni-deska");
  assert.ok(links.some((l) => l.href === "https://obec.cz/files/cez.pdf" && l.title === "PDF"));
  assert.ok(!links.some((l) => l.href === "https://obec.cz/x"), "odkaz ze skriptu");
  assert.equal(nearDate("Vyvěšeno: 15.12.2026 Sejmuto: 31.12.2026", now), "2026-12-15");
  assert.equal(nearDate("bez data", now), null);
  const n = htmlBoardNotices(page, "https://obec.cz/uredni-deska", noticeKind, now);
  assert.deepEqual(n.map((x) => [x.url, x.kind, x.vyveseno]), [
    ["https://obec.cz/uredni-deska/d-123", "el", "2026-12-15"],
    ["https://obec.cz/uredni-deska/d-125", "voda", "2026-12-22"],
  ]);
  assert.deepEqual(n.map((x) => x.dated), [true, false]);
  // termín v názvu už proběhl (Račice-Pístovice, Chudčice 22. 12.)
  assert.equal(pastByTitle("Přerušení elektrického proudu - Pístovice 17.1.2024 od 7:30 do 15:00hod.", now), true);
  assert.equal(pastByTitle("Oznámení o přerušení dodávky elektrické energie 12. 6. 2025", now), true);
  assert.equal(pastByTitle("EG.D - odstávka el. energie 13.01.2027 ul. Vyšehrad", now), false);
  assert.equal(pastByTitle("Přerušení dodávek el. energie", now), false);
});

test("HTML desky: PDF z detailu dokumentu, kolo desek projde všechny", async () => {
  assert.equal(await resolvePdf("https://obec.cz/a.pdf", async () => assert.fail("netřeba stahovat")), "https://obec.cz/a.pdf");
  const detail = `<h1>Oznámení</h1><a href="/">Úvod</a><a href="/assets/File.ashx?id_org=1&amp;id_dokumenty=55">oznameni.pdf</a><a href="/f/oznameni-egd.pdf">Stáhnout</a>`;
  assert.equal(await resolvePdf("https://obec.cz/uredni-deska/d-123", async () => detail), "https://obec.cz/f/oznameni-egd.pdf");
  await assert.rejects(resolvePdf("https://obec.cz/d-1", async () => "<p>nic</p>"), /není PDF/);
  const list = Array.from({ length: 23 }, (_, i) => ({ u: `https://o${i}.cz/ud`, obec: `O${i}` }));
  const seen = new Set();
  for (let i = 0; i < 3; i++) for (const b of deskyHtmlDue(new Date(i * 600000), list)) seen.add(b.u);
  assert.equal(seen.size, 23);
  assert.ok(DESKY_HTML.every((d) => /^https?:\/\//.test(d.u) && d.obec));
});

test("HTML desky: refreshDesky uloží oznámení z HTML desky přes PDF z detailu", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const fetched = [];
  const fetcher = async (u) => (fetched.push(u), u.endsWith("/uredni-deska") ? page : `<a href="/f/egd.pdf">egd.pdf</a>`);
  const pdfs = [];
  const r = await refreshDesky({ DB: db, AI: {} }, { now, boards: [], htmlBoards: [{ u: "https://obec.cz/uredni-deska", obec: "Obec" }], fetcher, text: async (_e, u) => (pdfs.push(u), "") });
  // první načtení: oznámení s datem vyvěšení se zpracuje, bez data jen výchozí stav (archiv stránky)
  assert.deepEqual([r.htmlBoards, r.htmlErrors, r.notices], [1, 0, 1]);
  assert.deepEqual(pdfs, ["https://obec.cz/f/egd.pdf"]);
  const row = await db.prepare("SELECT board, url, kind FROM desky WHERE kind = 'el'").first();
  assert.deepEqual([row.board, row.url], ["https://obec.cz/uredni-deska", "https://obec.cz/uredni-deska/d-123"]);
  const base = await db.prepare("SELECT data, note FROM desky WHERE kind = 'voda'").first();
  assert.deepEqual([base.data, /výchozí stav/.test(base.note)], [null, true]);
  // další načtení: nové oznámení bez data se už zpracuje (voda z titulku, bez PDF)
  const page2 = page.replace("</table>", '<tr><td><a href="/uredni-deska/d-126">Oznámení – o přerušení dodávky vody, v Sušici, místní část Volšovy, dne 28.12.2026, od 9:00 hod. do 12:00 hod.</a></td></tr></table>');
  const r2 = await refreshDesky({ DB: db, AI: {} }, { now, boards: [], htmlBoards: [{ u: "https://obec.cz/uredni-deska", obec: "Obec" }], fetcher: async () => page2, text: async () => assert.fail("už zpracováno") });
  assert.equal(r2.notices, 3); // „new“ voda nepočítá (zpracuje se z titulku mimo PDF)
  const w = await db.prepare("SELECT data FROM desky WHERE url = 'https://obec.cz/uredni-deska/d-126'").first();
  assert.ok(w.data && /Sušice/.test(w.data), String(w.data));
});

test("HTML desky: odkazy z přesměrované desky a příloh se skládají k cílové adrese (Troubsko, 27. 12.)", async () => {
  const fetcher = async (u, o) => (o.finalUrl?.("http://obec.imunis.cz/edeska/detail?id=7"), `<a href="soubor/egd.pdf">egd.pdf</a>`);
  assert.equal(await resolvePdf("https://www.obec.cz/edeska/detail?id=7", fetcher), "http://obec.imunis.cz/edeska/soubor/egd.pdf");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const html = `<table><tr><td>Vyvěšeno 10.12.2026</td><td><a href="detail?id=9">EG.D - Oznámení o přerušení dodávky elektrické energie 13.01.2027</a></td></tr></table>`;
  await refreshDesky({ DB: db, AI: {} }, { now, boards: [], htmlBoards: [{ u: "https://www.obec.cz/uredni-deska", obec: "Obec" }], fetcher: async (u, o) => (o.finalUrl?.("http://obec.imunis.cz/edeska/"), html), text: async () => "" });
  const row = await db.prepare("SELECT url FROM desky WHERE kind = 'el'").first();
  assert.equal(row?.url, "http://obec.imunis.cz/edeska/detail?id=9");
});

test("desky přes http (Brno): přílohy z téhož serveru taky přes http, cizí beze změny", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const item = (n, url) => ({ název: { cs: `Oznámení o přerušení dodávky elektrické energie ${n}` }, vyvěšení: { datum: "2026-12-20" }, dokument: [{ url }] });
  const board = JSON.stringify({ informace: [item(1, "https://edeska.brno.cz/eDeska/download.jsp?idPriloha=1"), item(2, "https://jinde.cz/a.pdf")] });
  const pdfs = [];
  await refreshDesky({ DB: db, AI: {} }, { now, boards: ["http://edeska.brno.cz/eDeska/opendata"], htmlBoards: [], fetcher: async () => board, text: async (_e, u) => (pdfs.push(u), "") });
  assert.deepEqual(pdfs.sort(), ["http://edeska.brno.cz/eDeska/download.jsp?idPriloha=1", "https://jinde.cz/a.pdf"]);
});
