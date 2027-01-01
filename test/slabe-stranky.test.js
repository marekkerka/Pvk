// Slabá místa podle mutačního testování (seed 7): stránky obcí a krajů (src/towns.js), týdenní přehledy
// (src/digest.js), Atom feed (src/feed.js), kostra stránky (src/shell.js) a /statistiky (src/stats-page.js).
// Data zapisují skutečné funkce (recordOutages do D1 v paměti) s pevnými hodinami, ne ručně psané řádky:
// tabulka vypadky se pak plní přesně tak, jak ji plní produkce (ended_at v UTC, status zrusena atd.).
import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";

globalThis.fetch = async () => new Response("{}", { status: 503 });

const ORIGIN = "https://vypadlo.cz";
const NOW = "2026-12-31T09:00:00Z"; // 31. 12. 2026 10:00 v Praze, čtvrtek (ISO týden 53)

const db = await memoryD1();
const skip = db ? false : "node:sqlite není k dispozici";

/** Skutečné výpadky tak, jak je předá parser zdroje (tvar Outage z ADR 0005). */
const out = (uid, over) => ({ uid, provider: "pvk", utility: "voda", kind: "porucha", status: "probiha", place: "Arménská · Praha", obec: "Praha", streets: ["Arménská"], addressesCount: 9, start: "2026-12-29T10:39", endEst: "2026-12-29T18:00", ...over });
const brno = (uid, over) => out(uid, { provider: "bvk", obec: "Brno", place: "Lipová · Brno", streets: ["Lipová"], lat: 49.2, lon: 16.6, ...over });

const dykova = out("pvk:8", { place: "Dykova · Praha", streets: ["Dykova", "Polská"], addressesCount: 12, start: "2026-12-31T06:30", endEst: "2026-12-31T15:00", mestskaCast: "Praha 10", castObce: "Vinohrady" });
const vinohradska = out("pre:4", { provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: "Vinohradská · Praha", streets: ["Vinohradská"], addressesCount: 0, start: "2026-12-31T08:00", endEst: "2026-12-31T14:00", lat: 50.08, lon: 14.45 });
const anglicka = out("pre:5", { provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", place: "Anglická · Praha", streets: [], addressesCount: 2, start: "2027-01-01T08:00", endEst: "2027-01-01T14:00" });
const bozicka = out("pltep:6", { provider: "pltep", utility: "teplo", obec: "Plzeň", place: "Božická · Plzeň", streets: ["Božická"], addressesCount: 1, start: "2026-12-30T08:00", endEst: null, lat: 49.75, lon: 13.38 });
const lipa = out("vas:7", { provider: "vas", status: "planovana", kind: "planovana", obec: "Zlín", place: "Lípa · Zlín", streets: [], addressesCount: 0, start: "2026-12-31T07:00", endEst: "2026-12-31T18:00" });
const kotlarska = brno("bvk:3", { place: "Kotlářská · Brno", streets: ["Kotlářská"], addressesCount: 1, start: "2026-12-30T07:00", endEst: null });
const znojmo = out("vas:9", { provider: "vas", status: "planovana", kind: "planovana", obec: "Znojmo", place: "Přímětická · Znojmo", streets: ["Přímětická"], addressesCount: 3, start: "2027-01-05T07:00", endEst: "2027-01-05T15:00" });

async function fixture() {
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  // 1. běh (29. 12. 10:45): všechno se poprvé objeví
  await recordOutages(d, [out("pvk:1"), znojmo, dykova, brno("bvk:2", { start: "2026-12-28T08:00", endEst: "2026-12-28T12:00" }), kotlarska, vinohradska, anglicka, bozicka, lipa], { now: new Date("2026-12-29T09:45:00Z") });
  // 2. běh (29. 12. 15:00): havárie PVK Arménská, Lipová v Brně a odstávka ve Znojmě zmizely ze zdrojů
  await recordOutages(d, [dykova, kotlarska, vinohradska, anglicka, bozicka, lipa], { now: new Date("2026-12-29T14:00:00Z"), providers: ["pvk", "bvk", "pre", "pltep", "vas"] });
  return d;
}

/** Čitelný text: bez skriptů, stylů a ikon; odkaz jako `text⟦href⟧`. */
const plain = (h) =>
  h
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, "$2⟦$1⟧")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
/** Sekce stránky podle nadpisu: { "Probíhá teď – Praha": "text…" } (úvodní <header>/<section> pod názvem h1). */
const sections = (html) => {
  const o = {};
  for (const part of html.split(/<section |<header class="pg-head"/).slice(1)) {
    const body = part.split(/<\/section>|<\/header>/)[0];
    const h = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/.exec(body);
    if (h) o[plain(h[1])] = plain(`<x ${body}`);
  }
  return o;
};
const meta = (html, name) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];
const head = (html) => ({
  title: /<title>([^<]*)<\/title>/.exec(html)[1],
  desc: meta(html, "description"),
  canonical: /<link rel="canonical" href="([^"]*)"/.exec(html)[1],
  robots: meta(html, "robots"),
  lang: /<html lang="([^"]*)"/.exec(html)[1],
  alternates: [...html.matchAll(/<link rel="alternate" hreflang="([^"]*)" href="([^"]*)"/g)].map((m) => `${m[1]} ${m[2]}`),
});
const ld = (html) => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1])["@graph"];
const noJunk = (html) => assert.doesNotMatch(plain(html), /\bnull\b|undefined|NaN|\[object/);

/** Pevné hodiny (Date.now i new Date()) – stránky se „dnes/zítra“ řídí skutečnými hodinami. */
const clock = (t, iso = NOW) => t.mock.timers.enable({ apis: ["Date"], now: new Date(iso) });

// ---------- obce ----------

test("loadTowns a townRows: počty z D1, zrušené se nepočítají, pořadí podle aktivních", { skip }, async () => {
  const d = await fixture();
  const { loadTowns, townRows } = await import("../src/towns.js");
  assert.deepEqual(await loadTowns(d), [
    { obec: "Praha", slug: "praha", n: 4, active: 3, util: { elektrina: 2, voda: 2 } },
    { obec: "Brno", slug: "brno", n: 2, active: 1, util: { voda: 2 } },
    { obec: "Plzeň", slug: "plzen", n: 1, active: 1, util: { teplo: 1 } },
    { obec: "Zlín", slug: "zlin", n: 1, active: 1, util: { voda: 1 } },
  ]);
  // Praha: nejnovější začátek první; zrušený Znojemský výpadek tu není
  assert.deepEqual((await townRows(d, "Praha")).map((r) => r.uid), ["pre:5", "pre:4", "pvk:8", "pvk:1"]);
  assert.deepEqual(await townRows(d, "Znojmo"), []);
});

test("stránka obce (cs i en): sekce, odkazy, počty a texty z dat", { skip }, async (t) => {
  const d = await fixture();
  clock(t);
  const { loadTowns, townRows, townPage } = await import("../src/towns.js");
  const towns = await loadTowns(d);
  const praha = towns[0];
  const rows = await townRows(d, "Praha");
  const cs = await townPage({ origin: ORIGIN, town: praha, rows, towns }).text();
  const en = await townPage({ origin: ORIGIN, lang: "en", town: praha, rows, towns }).text();

  assert.deepEqual(head(cs), {
    title: "Aktuální havárie vody a výpadky proudu Praha | vypadlo.cz",
    desc: "Praha: neteče voda nebo nejde proud? Zjistěte, kterých ulic se výpadek týká, kdy skončí a jaké odstávky jsou v plánu. Upozornění na vaši adresu zdarma.",
    canonical: "https://vypadlo.cz/obec/praha",
    robots: "index, follow",
    lang: "cs",
    alternates: ["cs https://vypadlo.cz/obec/praha", "en https://vypadlo.cz/en/town/praha", "x-default https://vypadlo.cz/obec/praha"],
  });
  assert.deepEqual(head(en), {
    title: "Water and power outages in Prague – current and planned | vypadlo.cz",
    desc: "Prague: no water or no power? See which streets are affected, when the outage ends and which shutdowns are planned. Free alerts for your address.",
    canonical: "https://vypadlo.cz/en/town/praha",
    robots: "index, follow",
    lang: "en",
    alternates: ["en https://vypadlo.cz/en/town/praha", "cs https://vypadlo.cz/obec/praha", "x-default https://vypadlo.cz/obec/praha"],
  });

  const c = sections(cs);
  assert.equal(c["Praha: právě teď 1 výpadek"], "Teď hlášené výpadky Praha: právě teď 1 výpadek Teď je hlášený výpadek: voda (1). Ohlášených odstávek: 2. Adresa Zkontrolovat adresu Voda v Praze podle městských částí – havárie PVK a cisterny →⟦/praha/⟧");
  assert.equal(c["Probíhá teď – Praha"], "Probíhá teď – Praha Výpadek vody: Dykova⟦/vypadek/3-dykova-praha⟧ od 31. 12. 06:30 · konec 31. 12. 15:00 · 12 adres");
  assert.equal(c["Plánované odstávky – Praha"], "Plánované odstávky – Praha Dnes (1) Plánovaná odstávka elektřiny: Vinohradská⟦/vypadek/6-vinohradska-praha⟧ 31. 12. 08:00 – 31. 12. 14:00 Zítra (1) Plánovaná odstávka elektřiny: Anglická⟦/vypadek/7-anglicka-praha⟧ 1. 1. 2027 08:00 – 1. 1. 2027 14:00 · 2 adresy");
  assert.equal(c["Nedávno skončené – Praha"], "Nedávno skončené – Praha Výpadek vody: Arménská⟦/vypadek/1-armenska-praha⟧ skončilo 29. 12. 2026 15:00 · 9 adres Odběr novinek (RSS/Atom)⟦/obec/praha/feed.xml⟧ · Celkem evidujeme 4 výpadky a odstávky v této obci.");
  assert.equal(c["Další obce a služby"], "Další obce a služby Výpadky vody⟦/odstavky-vody⟧ · Výpadky proudu⟦/vypadky-proudu⟧ · Výpadky tepla⟦/vypadky-tepla⟧ · Všechny obce⟦/obce⟧ · Kraje⟦/kraje⟧ · Týdenní přehledy⟦/prehledy⟧ Brno⟦/obec/brno⟧ · Plzeň⟦/obec/plzen⟧ · Zlín⟦/obec/zlin⟧");
  assert.equal(c["Přehled na web obce"], 'Přehled na web obce Obec, spolek nebo správce domu si může aktuální výpadky vložit na svůj web – zdarma, obnovuje se samo: <iframe src="https://vypadlo.cz/widget/obec/praha" title="Výpadky – Praha" width="100%" height="320" style="border:1px solid #dbe2ea;border-radius:8px" loading="lazy"></iframe>');

  const e = sections(en);
  assert.equal(e["Prague: 1 outage right now"], "Outages reported now Prague: 1 outage right now Outages reported now: water (1). Announced shutdowns: 2. Address Check address Water in Prague by district – PVK incidents and tankers →⟦/en/prague/⟧");
  assert.equal(e["Ongoing now – Prague"], "Ongoing now – Prague Water outage: Dykova⟦/en/outage/3-dykova-praha⟧ since 31 Dec 06:30 · end 31 Dec 15:00 · 12 addresses");
  assert.equal(e["Planned shutdowns – Prague"], "Planned shutdowns – Prague Today (1) Planned power shutdown: Vinohradská⟦/en/outage/6-vinohradska-praha⟧ 31 Dec 08:00 – 31 Dec 14:00 Tomorrow (1) Planned power shutdown: Anglická⟦/en/outage/7-anglicka-praha⟧ 1 Jan 2027 08:00 – 1 Jan 2027 14:00 · 2 addresses");
  assert.equal(e["Recently ended – Prague"], "Recently ended – Prague Water outage: Arménská⟦/en/outage/1-armenska-praha⟧ ended 29 Dec 2026, 15:00 · 9 addresses Subscribe (RSS/Atom)⟦/en/town/praha/feed.xml⟧ · In total we have recorded 4 outages and shutdowns in this town.");
  assert.equal(e["Embed on a town website"], 'Embed on a town website Towns, associations or building managers can embed current outages on their website – free and always up to date: <iframe src="https://vypadlo.cz/widget/obec/praha?lang=en" title="Outages – Praha" width="100%" height="320" style="border:1px solid #dbe2ea;border-radius:8px" loading="lazy"></iframe>');

  // JSON-LD: drobečky Mapa › Obce › Praha (Praha nemá kraj) a město
  const g = ld(cs);
  assert.deepEqual(g.find((n) => n["@type"] === "BreadcrumbList").itemListElement, [
    { "@type": "ListItem", position: 1, name: "Mapa", item: "https://vypadlo.cz/" },
    { "@type": "ListItem", position: 2, name: "Obce", item: "https://vypadlo.cz/obce" },
    { "@type": "ListItem", position: 3, name: "Praha", item: "https://vypadlo.cz/obec/praha" },
  ]);
  assert.equal(g.find((n) => n["@type"] === "WebPage").dateModified, "2026-12-29T09:45:00.000Z");
  noJunk(cs);
  noJunk(en);
});

test("stránka obce: kraj v drobečkách podle polohy, stavy bez probíhajících a bez výpadků", { skip }, async (t) => {
  const d = await fixture();
  clock(t);
  const { loadTowns, townRows, townPage } = await import("../src/towns.js");
  const towns = await loadTowns(d);
  const brnoTown = towns.find((x) => x.slug === "brno");
  const brnoRows = await townRows(d, "Brno");
  const cs = townPage({ origin: ORIGIN, town: brnoTown, rows: brnoRows, towns });
  const html = await cs.text();
  assert.equal(cs.status, 200);
  assert.deepEqual(ld(html).find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => `${i.name} ${i.item}`), [
    "Mapa https://vypadlo.cz/",
    "Jihomoravský kraj https://vypadlo.cz/kraj/jihomoravsky-kraj",
    "Brno https://vypadlo.cz/obec/brno",
  ]);
  const en = await townPage({ origin: ORIGIN, lang: "en", town: brnoTown, rows: brnoRows, towns }).text();
  assert.match(plain(en), /Map⟦\/en\/⟧ › South Moravian Region⟦\/en\/region\/jihomoravsky-kraj⟧ › Brno/);
  // jen plánované: titulek „Odstávky … plánováno N“, pill „Ohlášené odstávky“
  const zlin = towns.find((x) => x.slug === "zlin");
  const zrows = await townRows(d, "Zlín");
  const zh = await townPage({ origin: ORIGIN, town: zlin, rows: zrows, towns }).text();
  assert.equal(head(zh).title, "Aktuální havárie a odstávky vody Zlín | vypadlo.cz");
  assert.equal(sections(zh)["Zlín: teď žádný hlášený výpadek"], "Ohlášené odstávky Zlín: teď žádný hlášený výpadek Teď tu žádný výpadek hlášený není. Ohlášených odstávek: 1. Adresa Zkontrolovat adresu");
  assert.match(zh, /<p class="status-pill plan">/);
  assert.equal(head(await townPage({ origin: ORIGIN, lang: "en", town: zlin, rows: zrows, towns }).text()).title, "Water outages in Zlín – current and planned | vypadlo.cz");
  // žádný výpadek: titulek „aktuálně bez výpadku“, prázdné seznamy
  const none = { obec: "Nikde", slug: "nikde" };
  const nh = await townPage({ origin: ORIGIN, town: none, rows: [], towns }).text();
  assert.equal(head(nh).title, "Aktuální havárie a odstávky vody Nikde | vypadlo.cz");
  assert.equal(head(nh).desc, "Nikde: neteče voda? Zjistěte, kterých ulic se výpadek týká, kdy skončí a jaké odstávky jsou v plánu. Upozornění na vaši adresu zdarma.");
  assert.match(nh, /<p class="status-pill ok">Bez hlášeného výpadku<\/p>/);
  assert.equal(sections(nh)["Nedávno skončené – Nikde"], "Nedávno skončené – Nikde Zatím tu nemáme zaznamenaný žádný skončený výpadek. Odběr novinek (RSS/Atom)⟦/obec/nikde/feed.xml⟧ · Celkem evidujeme 0 výpadků a odstávek v této obci.");
  const ne = await townPage({ origin: ORIGIN, lang: "en", town: none, rows: [], towns }).text();
  assert.equal(head(ne).title, "Water outages in Nikde – current and planned | vypadlo.cz");
  assert.equal(sections(ne)["Recently ended – Nikde"], "Recently ended – Nikde No ended outage recorded here yet. Subscribe (RSS/Atom)⟦/en/town/nikde/feed.xml⟧ · In total we have recorded 0 outages and shutdowns in this town.");
});

test("stránka obce: skončené výpadky – prvních 6 a rozbalovací zbytek, řazení podle konce", { skip }, async (t) => {
  clock(t);
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { loadTowns, townRows, townPage } = await import("../src/towns.js");
  // 8 havárií v Kladně, každá skončila v jiný den (jiný čas zmizení ze zdroje)
  for (let i = 1; i <= 8; i++) {
    const o = out(`pvk:k${i}`, { obec: "Kladno", place: `Ulice${i} · Kladno`, streets: [`Ulice${i}`], addressesCount: 0, start: `2026-12-0${i}T08:00`, endEst: null });
    await recordOutages(d, [o], { now: new Date(`2026-12-0${i}T09:00:00Z`) });
    await recordOutages(d, [], { now: new Date(`2026-12-${String(10 + (i % 2 ? i : 8 - i + 1)).padStart(2, "0")}T09:00:00Z`), providers: ["pvk"] });
  }
  const rows = await townRows(d, "Kladno");
  const towns = await loadTowns(d);
  const html = await townPage({ origin: ORIGIN, town: towns[0], rows, towns }).text();
  const s = sections(html);
  const ended = rows.filter((r) => r.status === "ukoncena").sort((a, b) => b.ended_at.localeCompare(a.ended_at));
  assert.equal(ended.length, 8);
  const titles = (txt) => [...txt.matchAll(/Výpadek vody: (Ulice\d)⟦/g)].map((m) => m[1]);
  const block = s["Nedávno skončené – Kladno"];
  // prvních 6 podle času konce sestupně, zbylé 2 v <details> s počtem
  const [top, rest] = block.split("Starší skončené");
  assert.deepEqual(titles(top), ended.slice(0, 6).map((r) => `Ulice${r.uid.slice(-1)}`));
  assert.match(html, /<summary>Starší skončené \(2\)<\/summary>/);
  assert.deepEqual(titles(rest), ended.slice(6).map((r) => `Ulice${r.uid.slice(-1)}`));
  const en = await townPage({ origin: ORIGIN, lang: "en", town: towns[0], rows, towns }).text();
  assert.match(en, /<summary>Older ended \(2\)<\/summary>/);
});

test("stránka obce: české časy výpadku bez konce a bez začátku, dlouhý seznam obcí se ořízne na 30", { skip }, async (t) => {
  clock(t);
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { loadTowns, townRows, townPage } = await import("../src/towns.js");
  const list = [
    out("x:1", { obec: "Aš", place: "Hlavní · Aš", streets: [], addressesCount: 1, start: "2026-12-30T08:00", endEst: null }),
    out("x:2", { obec: "Aš", place: "Vedlejší · Aš", streets: [], addressesCount: 0, start: null, endEst: null }),
  ];
  for (let i = 0; i < 33; i++) list.push(out(`y:${i}`, { obec: `Obec${String(i).padStart(2, "0")}`, place: `Ulice · Obec${i}`, streets: [], addressesCount: 0 }));
  await recordOutages(d, list, { now: new Date("2026-12-30T09:00:00Z") });
  const towns = await loadTowns(d);
  const as = towns.find((x) => x.slug === "as");
  const html = await townPage({ origin: ORIGIN, town: as, rows: await townRows(d, "Aš"), towns }).text();
  const s = sections(html);
  assert.equal(s["Probíhá teď – Aš"], "Probíhá teď – Aš Výpadek vody: Vedlejší⟦/vypadek/2-vedlejsi-as⟧ probíhá Výpadek vody: Hlavní⟦/vypadek/1-hlavni-as⟧ od 30. 12. 08:00 · 1 adresa");
  // sekce „Další obce“: 30 odkazů (ne 33), bez samotného Aše
  const near = plain(html).match(/Týdenní přehledy⟦\/prehledy⟧ (Obec00⟦.*?)(?: Přehled na web obce)/)[1];
  assert.equal(near.split(" · ").length, 30);
  assert.ok(near.endsWith("Obec29⟦/obec/obec29⟧"));
});

test("widget obce: nejvýš 6 položek, probíhající před plánovanými, prázdný stav, escapování", { skip }, async (t) => {
  const d = await fixture();
  clock(t);
  const { loadTowns, townRows, townWidget } = await import("../src/towns.js");
  const towns = await loadTowns(d);
  const praha = towns[0];
  const res = townWidget({ origin: ORIGIN, lang: "en", town: praha, rows: await townRows(d, "Praha") });
  assert.equal(res.headers.get("X-Embeddable"), "1");
  assert.equal(res.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(res.headers.get("Cache-Control"), "public, max-age=120");
  const html = await res.text();
  assert.match(html, /<html lang="en">/);
  assert.equal(plain(html.replace(/<title>[^<]*<\/title>/, "")), "Water, power and heating outages – Praha Water Dykova · Praha⟦https://vypadlo.cz/en/outage/3-dykova-praha⟧ ongoing · end 31 Dec 15:00 Power Vinohradská · Praha⟦https://vypadlo.cz/en/outage/6-vinohradska-praha⟧ 31 Dec 08:00 – 31 Dec 14:00 Power Anglická · Praha⟦https://vypadlo.cz/en/outage/7-anglicka-praha⟧ 1 Jan 2027 08:00 – 1 Jan 2027 14:00 All outages and alerts for your address⟦https://vypadlo.cz/en/town/praha⟧ · vypadlo.cz");
  assert.match(html, /<li class="out"><span class="u">Water<\/span>/);
  assert.match(html, /<li class="plan"><span class="u">Power<\/span>/);
  const cs = plain(await townWidget({ origin: ORIGIN, town: praha, rows: await townRows(d, "Praha") }).text());
  assert.match(cs, /^Výpadky – Praha Výpadky vody, proudu a tepla – Praha Voda Dykova · Praha⟦https:\/\/vypadlo\.cz\/vypadek\/3-dykova-praha⟧ probíhá · konec 31\. 12\. 15:00 Elektřina Vinohradská/);
  // víc než 6: jen prvních 6; bez rows prázdný stav
  const many = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, utility: "teplo", status: "probiha", place: `M${i}`, obec: "X", start: "2026-12-31T01:00", end_est: null }));
  const w9 = await townWidget({ origin: ORIGIN, town: { obec: "X", slug: "x" }, rows: many }).text();
  assert.equal((w9.match(/<li /g) || []).length, 6);
  assert.match(w9, /<span class="u">Teplo<\/span><a href="https:\/\/vypadlo\.cz\/vypadek\/1-m0"[^>]*>M0<\/a><small>probíhá<\/small>/);
  const empty = plain(await townWidget({ origin: ORIGIN, lang: "en", town: { obec: "Tábor <b>", slug: "tabor" }, rows: [] }).text());
  assert.match(empty, /^Outages – Tábor <b> Water, power and heating outages – Tábor <b> No outage or planned shutdown is reported right now\. All outages and alerts for your address⟦https:\/\/vypadlo\.cz\/en\/town\/tabor⟧/);
  // místo bez názvu místa spadne na obec; neznámá služba na vodu
  const odd = await townWidget({ origin: ORIGIN, town: { obec: "Y", slug: "y" }, rows: [{ id: 9, utility: "plyn", status: "planovana", place: null, start: null, end_est: null }] }).text();
  assert.match(odd, /<span class="u">Voda<\/span><a href="https:\/\/vypadlo\.cz\/vypadek\/9"[^>]*>Y<\/a><small>\? – \?<\/small>/);
});

test("obce: seznam /obce, počty a řazení v obou jazycích", { skip }, async () => {
  const d = await fixture();
  const { loadTowns, townsPage } = await import("../src/towns.js");
  const towns = await loadTowns(d);
  const cs = await townsPage({ origin: ORIGIN, towns }).text();
  const s = sections(cs);
  assert.equal(head(cs).title, "Výpadky a odstávky podle obcí – voda, proud, teplo | vypadlo.cz");
  assert.equal(head(cs).desc, "Přehled obcí s výpadky vody, elektřiny a tepla. Teď hlášeno v 4 obcích.");
  assert.match(s["Výpadky vody, proudu a tepla podle obcí"], /^Výpadky vody, proudu a tepla podle obcí Obce, kde evidujeme výpadky nebo odstávky \(4\)\. Teď je něco hlášeno v 4 obcích\. Adresa Zkontrolovat adresu Výpadky vody⟦\/odstavky-vody⟧/);
  assert.match(s["Výpadky vody, proudu a tepla podle obcí"], /Podle krajů: Jihočeský kraj⟦\/kraj\/jihocesky-kraj⟧ · Jihomoravský kraj⟦\/kraj\/jihomoravsky-kraj⟧ · .* · Zlínský kraj⟦\/kraj\/zlinsky-kraj⟧$/);
  assert.equal(s["Teď hlášeno"], "Teď hlášeno Praha⟦/obec/praha⟧ (3) · Brno⟦/obec/brno⟧ (1) · Plzeň⟦/obec/plzen⟧ (1) · Zlín⟦/obec/zlin⟧ (1)");
  assert.equal(s["Všechny obce"], "Všechny obce Brno⟦/obec/brno⟧ · Plzeň⟦/obec/plzen⟧ · Praha⟦/obec/praha⟧ · Zlín⟦/obec/zlin⟧");
  const en = await townsPage({ origin: ORIGIN, lang: "en", towns }).text();
  const e = sections(en);
  assert.equal(head(en).desc, "Towns with water, power and heating outages. Reported in 4 towns right now.");
  assert.equal(e["Reported now"], "Reported now Praha⟦/en/town/praha⟧ (3) · Brno⟦/en/town/brno⟧ (1) · Plzeň⟦/en/town/plzen⟧ (1) · Zlín⟦/en/town/zlin⟧ (1)");
  assert.match(e["Water, power and heating outages by town"], /^Water, power and heating outages by town Towns where we have recorded outages or shutdowns \(4\)\. Something is reported in 4 towns right now\./);
  assert.match(e["Water, power and heating outages by town"], /By region: South Bohemian Region⟦\/en\/region\/jihocesky-kraj⟧ · South Moravian Region/);
  assert.deepEqual(head(en).alternates, ["en https://vypadlo.cz/en/towns", "cs https://vypadlo.cz/obce", "x-default https://vypadlo.cz/obce"]);
  // nikde nic: „Nic.“ / „Nothing.“, nic hlášeno v 0 obcích
  const none = [{ obec: "Cheb", slug: "cheb", n: 2, active: 0, util: { voda: 2 } }];
  const ne = await townsPage({ origin: ORIGIN, towns: none }).text();
  assert.equal(sections(ne)["Teď hlášeno"], "Teď hlášeno Nic.");
  assert.equal(sections(await townsPage({ origin: ORIGIN, lang: "en", towns: none }).text())["Reported now"], "Reported now Nothing.");
});

// ---------- služby (voda/elektřina/teplo) ----------

test("stránky služeb: probíhá/plánováno/skončilo za 30 dní, dnes a zítra, zdroje a odkazy", { skip }, async (t) => {
  const d = await fixture();
  clock(t);
  const { utilityRows, utilityPage } = await import("../src/towns.js");
  const water = await utilityRows(d, "voda", new Date(NOW));
  const cs = await utilityPage({ origin: ORIGIN, utility: "voda", rows: water }).text();
  assert.deepEqual(head(cs), {
    title: "Aktuální havárie a odstávky vody dnes – celé Česko | vypadlo.cz",
    desc: "Neteče voda? Přehled havárií a plánovaných odstávek vody v Česku: dotčené ulice, předpokládaný konec a cisterny. Zadejte adresu a zapněte si upozornění.",
    canonical: "https://vypadlo.cz/odstavky-vody",
    robots: "index, follow",
    lang: "cs",
    alternates: ["cs https://vypadlo.cz/odstavky-vody", "en https://vypadlo.cz/en/water-outages", "x-default https://vypadlo.cz/odstavky-vody"],
  });
  const s = sections(cs);
  assert.equal(s["Výpadky vody: teď 2, plánováno 1"], "Výpadky vody: teď 2, plánováno 1 Zdroje: PVK, mapa vodáren skupiny Veolia, SčVK, Vodárna Plzeň, BVK, OVAK, SmVaK, VAS, KHP, ŠPVS a VaK Vyškov, Přerov, Náchod, Rychnov, Kroměříž, Mladá Boleslav, Pardubice, Břeclav, Havlíčkův Brod, VODAKVA Karlovy Vary. Kontrolujeme průběžně, neoficiální přehled. Co dělat při výpadku →⟦/netece-voda-co-delat⟧ Adresa Zkontrolovat adresu Brno⟦/obec/brno⟧ (1) · Praha⟦/obec/praha⟧ (1) · Zlín⟦/obec/zlin⟧ (1)");
  assert.equal(s["Probíhá teď"], "Probíhá teď Výpadek vody: Dykova · Praha⟦/vypadek/3-dykova-praha⟧ od 31. 12. 06:30 · konec 31. 12. 15:00 · 12 adres · Praha⟦/obec/praha⟧ Výpadek vody: Kotlářská · Brno⟦/vypadek/5-kotlarska-brno⟧ od 30. 12. 07:00 · 1 adresa · Brno⟦/obec/brno⟧");
  assert.equal(s["Plánované odstávky (dnes 1)"], "Plánované odstávky (dnes 1) Dnes (1) Plánovaná odstávka vody: Lípa · Zlín⟦/vypadek/9-lipa-zlin⟧ 31. 12. 07:00 – 31. 12. 18:00 · Zlín⟦/obec/zlin⟧");
  assert.equal(s["Skončilo za posledních 30 dní"], "Skončilo za posledních 30 dní Výpadek vody: Arménská · Praha⟦/vypadek/1-armenska-praha⟧ skončilo 29. 12. 2026 15:00 · 9 adres · Praha⟦/obec/praha⟧ Výpadek vody: Lipová · Brno⟦/vypadek/4-lipova-brno⟧ skončilo 29. 12. 2026 15:00 · 9 adres · Brno⟦/obec/brno⟧");
  noJunk(cs);

  const power = await utilityPage({ origin: ORIGIN, lang: "en", utility: "elektrina", rows: await utilityRows(d, "elektrina", new Date(NOW)) }).text();
  assert.equal(head(power).title, "Power outages today – current and planned power cuts in Czechia | vypadlo.cz");
  assert.equal(head(power).desc, "No power? Power cuts in Czechia by town and street: when they start, when they end and who is affected. Check your address and turn on alerts.");
  const p = sections(power);
  assert.equal(p["Power outages: 0 now, 2 planned"], "Power outages: 0 now, 2 planned Sources: PREdistribuce (Prague), ČEZ Distribuce (larger towns in 10 regions) and EG.D (planned shutdowns from municipal notice boards). Checked continuously; unofficial overview. What to do during an outage →⟦/en/power-outage-what-to-do⟧ Address Check address Praha⟦/en/town/praha⟧ (2)");
  assert.equal(p["Ongoing now"], "Ongoing now No power outage is reported right now.");
  assert.equal(p["Planned shutdowns (today 1)"], "Planned shutdowns (today 1) Today (1) Planned power shutdown: Vinohradská · Praha⟦/en/outage/6-vinohradska-praha⟧ 31 Dec 08:00 – 31 Dec 14:00 · Praha⟦/en/town/praha⟧ Tomorrow (1) Planned power shutdown: Anglická · Praha⟦/en/outage/7-anglicka-praha⟧ 1 Jan 2027 08:00 – 1 Jan 2027 14:00 · 2 addresses · Praha⟦/en/town/praha⟧");
  assert.equal(p["Ended in the last 30 days"], "Ended in the last 30 days Nothing yet.");

  const heat = await utilityPage({ origin: ORIGIN, utility: "teplo", rows: await utilityRows(d, "teplo", new Date(NOW)) }).text();
  assert.equal(head(heat).title, "Odstávky teplé vody a výpadky tepla – aktuální poruchy | vypadlo.cz");
  const h = sections(heat);
  assert.equal(h["Výpadky tepla: teď 1, plánováno 0"], "Výpadky tepla: teď 1, plánováno 0 Zdroje: Veolia Energie (vč. Pražské teplárenské a OLTERM), Plzeňská teplárenská, Teplárny Brno, EOP (Pardubice, Hradec Králové), ČEZ Teplárenská. Kontrolujeme průběžně, neoficiální přehled. Co dělat při výpadku →⟦/netopi-teplo-co-delat⟧ Adresa Zkontrolovat adresu Plzeň⟦/obec/plzen⟧ (1)");
  assert.equal(h["Plánované odstávky"], "Plánované odstávky Žádná plánovaná odstávka není ohlášená.");
  assert.equal(head(await utilityPage({ origin: ORIGIN, lang: "en", utility: "teplo", rows: [] }).text()).title, "Heating and hot water outages – current faults and shutdowns | vypadlo.cz");
});

test("utilityRows: jen daná služba, aktivní a skončené do 30 dní, hranice podle ended_at", { skip }, async () => {
  const d = await fixture();
  const { utilityRows } = await import("../src/towns.js");
  const uids = async (u, now) => (await utilityRows(d, u, new Date(now))).map((r) => r.uid);
  // skončily 29. 12. 14:00 UTC: 28. 1. 2027 14:00 UTC je poslední okamžik, kdy se ještě počítají (30 dní)

  assert.deepEqual((await uids("voda", "2026-12-31T09:00:00Z")).sort(), ["bvk:2", "bvk:3", "pvk:1", "pvk:8", "vas:7"]);
  assert.deepEqual((await uids("voda", "2027-01-28T13:59:00Z")).sort(), ["bvk:2", "bvk:3", "pvk:1", "pvk:8", "vas:7"]);
  assert.deepEqual((await uids("voda", "2027-01-28T14:01:00Z")).sort(), ["bvk:3", "pvk:8", "vas:7"]);
  assert.deepEqual(await uids("teplo", "2026-12-31T09:00:00Z"), ["pltep:6"]);
});

// ---------- kraje ----------

test("stránky krajů: kraj podle polohy, počty podle služeb, řazení měst, odkazy na ostatní kraje", { skip }, async (t) => {
  const d = await fixture();
  clock(t);
  const { regionRows, regionPage, regionsPage } = await import("../src/towns.js");
  const { KRAJ_BY_SLUG } = await import("../src/kraje.js");
  const rows = await regionRows(d, new Date(NOW));
  assert.deepEqual(rows.map((r) => `${r.uid} ${r.kraj}`).sort(), [
    "bvk:2 jihomoravsky-kraj",
    "bvk:3 jihomoravsky-kraj",
    "pltep:6 plzensky-kraj",
    "pre:4 praha",
    "pre:5 praha",
    "pvk:1 praha",
    "pvk:8 praha",
    "vas:7 zlinsky-kraj",
  ]);
  const praha = KRAJ_BY_SLUG.get("praha");
  const cs = await regionPage({ origin: ORIGIN, kraj: praha, rows }).text();
  assert.deepEqual(head(cs), {
    title: "Aktuální výpadky vody, proudu a tepla v Praze | vypadlo.cz",
    desc: "Kde v Praze neteče voda, nejde proud nebo netopí topení: aktuální havárie a plánované odstávky, předpokládaný konec, mapa a upozornění na vaši adresu zdarma.",
    canonical: "https://vypadlo.cz/kraj/praha",
    robots: "index, follow",
    lang: "cs",
    alternates: ["cs https://vypadlo.cz/kraj/praha", "en https://vypadlo.cz/en/region/praha", "x-default https://vypadlo.cz/kraj/praha"],
  });
  const s = sections(cs);
  assert.equal(s["Praha: teď 1 výpadek"], "Praha: teď 1 výpadek Plánováno: 2 (elektřina 2). Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku. Adresa Zkontrolovat adresu Praha⟦/obec/praha⟧ (3)");
  assert.equal(s["Probíhá teď"], "Probíhá teď Výpadek vody: Dykova · Praha⟦/vypadek/3-dykova-praha⟧ od 31. 12. 06:30 · konec 31. 12. 15:00 · 12 adres · Praha⟦/obec/praha⟧");
  assert.equal(s["Plánované odstávky"], "Plánované odstávky Dnes (1) Plánovaná odstávka elektřiny: Vinohradská · Praha⟦/vypadek/6-vinohradska-praha⟧ 31. 12. 08:00 – 31. 12. 14:00 · Praha⟦/obec/praha⟧ Zítra (1) Plánovaná odstávka elektřiny: Anglická · Praha⟦/vypadek/7-anglicka-praha⟧ 1. 1. 2027 08:00 – 1. 1. 2027 14:00 · 2 adresy · Praha⟦/obec/praha⟧");
  assert.equal(s["Skončilo za posledních 30 dní"], "Skončilo za posledních 30 dní Výpadek vody: Arménská · Praha⟦/vypadek/1-armenska-praha⟧ skončilo 29. 12. 2026 15:00 · 9 adres · Praha⟦/obec/praha⟧");
  assert.match(s["Další kraje"], /^Další kraje Jihočeský kraj⟦\/kraj\/jihocesky-kraj⟧ · Jihomoravský kraj⟦\/kraj\/jihomoravsky-kraj⟧ · .* · Zlínský kraj⟦\/kraj\/zlinsky-kraj⟧ Výpadky vody⟦\/odstavky-vody⟧/);
  assert.doesNotMatch(s["Další kraje"], /Praha⟦\/kraj\/praha⟧/);
  assert.equal(ld(cs).find((n) => n["@type"] === "AdministrativeArea").name, "Praha");
  noJunk(cs);

  const en = await regionPage({ origin: ORIGIN, lang: "en", kraj: praha, rows }).text();
  assert.equal(head(en).title, "Water, power and heating outages in Prague – current and planned | vypadlo.cz");
  assert.equal(head(en).desc, "Where the water, power or heating is off in Prague: current faults and planned shutdowns, estimated end, map and free alerts for your address.");
  assert.equal(sections(en)["Prague: 1 outage now"], "Prague: 1 outage now Planned: 2. Unofficial overview from operators' data; the region is derived from the outage location. Address Check address Praha⟦/en/town/praha⟧ (3)");

  // kraj bez probíhajících: titulek, hlavička a popis bez závorky se službami; Jihomoravský: 2 města v jednom
  const jm = KRAJ_BY_SLUG.get("jihomoravsky-kraj");
  const jh = await regionPage({ origin: ORIGIN, kraj: jm, rows }).text();
  assert.equal(head(jh).title, "Aktuální výpadky vody, proudu a tepla v Jihomoravském kraji | vypadlo.cz");
  assert.equal(sections(jh)["Jihomoravský kraj: teď 1 výpadek"], "Jihomoravský kraj: teď 1 výpadek Plánováno: 0. Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku. Adresa Zkontrolovat adresu Brno⟦/obec/brno⟧ (1)");
  const empty = await regionPage({ origin: ORIGIN, kraj: KRAJ_BY_SLUG.get("kraj-vysocina"), rows }).text();
  assert.equal(head(empty).desc, "Kde v Kraji Vysočina neteče voda, nejde proud nebo netopí topení: aktuální havárie a plánované odstávky, předpokládaný konec, mapa a upozornění na vaši adresu zdarma.");
  assert.match(empty, /<section class="card place-status ok">/);
  assert.equal(sections(empty)["Kraj Vysočina: teď žádný hlášený výpadek"], "Kraj Vysočina: teď žádný hlášený výpadek Plánováno: 0. Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku. Adresa Zkontrolovat adresu");
  const ee = await regionPage({ origin: ORIGIN, lang: "en", kraj: KRAJ_BY_SLUG.get("kraj-vysocina"), rows }).text();
  assert.equal(sections(ee)["Vysočina Region: no outage reported right now"], "Vysočina Region: no outage reported right now Planned: 0. Unofficial overview from operators' data; the region is derived from the outage location. Address Check address");
  // plánované v kraji → stav „plan“ i bez probíhajících
  const zl = await regionPage({ origin: ORIGIN, kraj: KRAJ_BY_SLUG.get("zlinsky-kraj"), rows }).text();
  assert.match(zl, /<section class="card place-status plan">/);
  const zrows = rows.filter((r) => r.uid === "vas:7");
  assert.match(await regionPage({ origin: ORIGIN, kraj: KRAJ_BY_SLUG.get("zlinsky-kraj"), rows: zrows }).text(), /<section class="card place-status plan">/);
  assert.equal(sections(await regionPage({ origin: ORIGIN, kraj: KRAJ_BY_SLUG.get("zlinsky-kraj"), rows: zrows }).text())["Zlínský kraj: teď žádný hlášený výpadek"], "Zlínský kraj: teď žádný hlášený výpadek Plánováno: 1 (voda 1). Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku. Adresa Zkontrolovat adresu Zlín⟦/obec/zlin⟧ (1)");

  const all = await regionsPage({ origin: ORIGIN, rows }).text();
  const a = sections(all)["Výpadky vody, proudu a tepla podle krajů"];
  assert.match(a, /Jihomoravský kraj⟦\/kraj\/jihomoravsky-kraj⟧ teď 1 · plánováno 0 Karlovarský kraj/);
  assert.match(a, /Praha⟦\/kraj\/praha⟧ teď 1 · plánováno 2 Středočeský kraj/);
  assert.match(a, /Zlínský kraj⟦\/kraj\/zlinsky-kraj⟧ teď 0 · plánováno 1$/);
  assert.match(a, /Jihočeský kraj⟦\/kraj\/jihocesky-kraj⟧ teď 0 · plánováno 0 /);
  const ae = sections(await regionsPage({ origin: ORIGIN, lang: "en", rows }).text())["Water, power and heating outages by region"];
  assert.match(ae, /Prague⟦\/en\/region\/praha⟧ 1 now · 2 planned/);
  assert.equal(head(all).title, "Výpadky a odstávky podle krajů – voda, proud, teplo | vypadlo.cz");
});

// ---------- týdenní přehledy ----------

/** Čtyři týdny dat zapsaných skutečným zapisovačem: týdny 50 až 53 s rostoucími počty. */
async function weeksFixture() {
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const w = (uid, start, over = {}) => out(uid, { start, endEst: null, addressesCount: 0, streets: [], place: `${uid} · Praha`, ...over });
  const run = (list, now) => recordOutages(d, list, { now: new Date(now), providers: [] });
  await run([w("a:1", "2026-12-07T08:00"), w("a:2", "2026-12-08T08:00", { obec: "Brno", provider: "bvk", lat: 49.2, lon: 16.6 })], "2026-12-08T09:00:00Z");
  await run([w("b:1", "2026-12-14T08:00"), w("b:2", "2026-12-15T08:00"), w("b:3", "2026-12-16T08:00", { obec: "Brno", provider: "bvk", lat: 49.2, lon: 16.6 })], "2026-12-16T09:00:00Z");
  await run(
    [
      w("c:1", "2026-12-21T08:00"),
      w("c:2", "2026-12-22T08:00", { kind: "planovana", status: "planovana", utility: "elektrina", provider: "pre" }),
      w("c:3", "2026-12-23T08:00", { obec: "Plzeň", provider: "pltep", utility: "teplo", lat: 49.75, lon: 13.38 }),
      w("c:4", "2026-12-24T08:00", { obec: "Plzeň", provider: "pltep", utility: "teplo", lat: 49.75, lon: 13.38 }),
      w("c:5", "2026-12-25T08:00"),
      w("c:6", "2026-12-26T08:00"),
    ],
    "2026-12-26T09:00:00Z",
  );
  await run([w("d:1", "2026-12-28T08:00"), w("d:2", "2026-12-29T08:00"), w("d:3", "2026-12-30T08:00")], "2026-12-30T09:00:00Z");
  return d;
}

test("ISO týdny: přelom roku, rozsah týdne, slugy a adresy v obou jazycích", async () => {
  const { isoWeek, weekRange, digestSlug, digestUrl, digestsUrl, parseDigestSlug } = await import("../src/digest.js");
  assert.deepEqual(isoWeek("2026-12-31"), { year: 2026, week: 53 });
  assert.deepEqual(isoWeek("2027-01-03"), { year: 2026, week: 53 });
  assert.deepEqual(isoWeek("2027-01-04"), { year: 2027, week: 1 });
  assert.deepEqual(isoWeek("2025-12-29"), { year: 2026, week: 1 }); // pondělí 29. 12. 2025 už patří do týdne 1/2026
  assert.deepEqual(isoWeek("2026-01-01"), { year: 2026, week: 1 });
  assert.deepEqual(isoWeek("2024-12-31"), { year: 2025, week: 1 });
  assert.deepEqual(isoWeek("2026-03-01"), { year: 2026, week: 9 }); // neděle
  assert.deepEqual(isoWeek("2026-03-02"), { year: 2026, week: 10 }); // pondělí
  assert.deepEqual(weekRange(2026, 53), { from: "2026-12-28", to: "2027-01-03" });
  assert.deepEqual(weekRange(2027, 1), { from: "2027-01-04", to: "2027-01-10" });
  assert.deepEqual(weekRange(2026, 1), { from: "2025-12-29", to: "2026-01-04" });
  assert.equal(digestSlug(2026, 5), "2026-t05");
  assert.equal(digestSlug(2026, 5, "en"), "2026-w05");
  assert.equal(digestUrl(2026, 53), "/prehled/2026-t53");
  assert.equal(digestUrl(2026, 53, "en"), "/en/summary/2026-w53");
  assert.equal(digestsUrl(), "/prehledy");
  assert.equal(digestsUrl("en"), "/en/summaries");
  assert.deepEqual(parseDigestSlug("2026-t48"), { year: 2026, week: 48 });
  assert.deepEqual(parseDigestSlug("2026-w5"), { year: 2026, week: 5 });
  assert.deepEqual(parseDigestSlug("2026-t53"), { year: 2026, week: 53 });
  assert.deepEqual(parseDigestSlug("2026-t1"), { year: 2026, week: 1 });
  assert.equal(parseDigestSlug("2026-t54"), null);
  assert.equal(parseDigestSlug("2026-t00"), null);
  assert.equal(parseDigestSlug("2026-t123"), null);
  assert.equal(parseDigestSlug("026-t12"), null);
  assert.equal(parseDigestSlug("2026-x12"), null);
  assert.equal(parseDigestSlug("x2026-t12"), null);
  assert.equal(parseDigestSlug("2026-t12x"), null);
  assert.equal(parseDigestSlug(""), null);
  assert.equal(parseDigestSlug(undefined), null);
});

test("weekRows a digestWeeks: týden podle začátku výpadku, bez zrušených, jen týdny od začátku sběru", { skip }, async () => {
  const d = await weeksFixture();
  const { weekRows, digestWeeks, comparableWeek } = await import("../src/digest.js");
  assert.deepEqual((await weekRows(d, 2026, 52)).map((r) => r.uid), ["c:1", "c:2", "c:3", "c:4", "c:5", "c:6"]);
  assert.deepEqual((await weekRows(d, 2026, 53)).map((r) => r.uid), ["d:1", "d:2", "d:3"]);
  assert.deepEqual(await weekRows(d, 2026, 49), []);
  const weeks = await digestWeeks(d, new Date("2026-12-31T09:00:00Z"));
  // sběr od 8. 12. (týden 50): týden 50 není „celý“ (začal 7. 12.), 51–53 ano
  assert.deepEqual(weeks, [
    { year: 2026, week: 53, full: true },
    { year: 2026, week: 52, full: true },
    { year: 2026, week: 51, full: true },
    { year: 2026, week: 50, full: false },
  ]);
  assert.deepEqual(comparableWeek(weeks, 0), { year: 2026, week: 52, full: true });
  assert.deepEqual(comparableWeek(weeks, 2), null); // předchozí je neúplný týden 50
  assert.equal(comparableWeek(weeks, 3), null); // poslední, nemá předchůdce
  // bez dat: jen aktuální týden
  const e = await memoryD1();
  assert.deepEqual(await digestWeeks(e, new Date("2026-12-31T09:00:00Z")), [{ year: 2026, week: 53, full: false }]);
  // zrušený výpadek se do týdne nepočítá a neposune začátek přehledů
  const { recordOutages } = await import("../src/outages.js");
  await recordOutages(e, [out("z:1", { kind: "planovana", status: "planovana", start: "2027-01-20T08:00", endEst: "2027-01-20T12:00" })], { now: new Date("2026-12-30T09:00:00Z") });
  await recordOutages(e, [], { now: new Date("2026-12-30T10:00:00Z"), providers: ["pvk"] });
  assert.deepEqual(await weekRows(e, 2027, 3), []);
});

test("digestWeeks: starý výpadek nepřidá prázdné týdny před začátek sběru (strop týden před sběrem)", { skip }, async () => {
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { digestWeeks } = await import("../src/digest.js");
  // zdroje ukazují událost z října, sběr začal 22. 12. (týden 52)
  await recordOutages(d, [out("old:1", { start: "2026-10-05T08:00", endEst: null })], { now: new Date("2026-12-22T09:00:00Z"), providers: [] });
  const weeks = await digestWeeks(d, new Date("2026-12-31T09:00:00Z"));
  assert.deepEqual(weeks, [
    { year: 2026, week: 53, full: true },
    { year: 2026, week: 52, full: false }, // sběr začal v úterý 22. 12., týden 52 začal v pondělí
    { year: 2026, week: 51, full: false },
  ]);
  // výpadek začínající po začátku sběru: týdny se zastaví na jeho týdnu (ne na stropu)
  const e = await memoryD1();
  await recordOutages(e, [out("new:1", { start: "2026-12-30T08:00", endEst: null })], { now: new Date("2026-12-30T09:00:00Z"), providers: [] });
  assert.deepEqual(await digestWeeks(e, new Date("2026-12-31T09:00:00Z")), [{ year: 2026, week: 53, full: false }]); // sběr začal ve středu, týden v pondělí
});

test("summarize: počty podle služby, plánované vs. neplánované, nejdelší, medián a řazení", { skip }, async () => {
  const d = await weeksFixture();
  const { weekRows, summarize } = await import("../src/digest.js");
  const s = summarize(await weekRows(d, 2026, 52));
  assert.equal(s.total, 6);
  assert.equal(s.unplanned, 5);
  assert.equal(s.planned, 1);
  assert.deepEqual(s.util, { voda: { total: 3, unplanned: 3 }, elektrina: { total: 1, unplanned: 0 }, teplo: { total: 2, unplanned: 2 } });
  assert.deepEqual(s.towns, [["Praha", 4], ["Plzeň", 2]]);
  assert.deepEqual(s.kraje, [["praha", 4], ["plzensky-kraj", 2]]);
  assert.deepEqual(s.longest, []); // žádný nemá konec
  assert.equal(s.medianH, null);
  assert.equal(s.addresses, 0);
  // ukončené výpadky: délka = ended_at (UTC → Praha) − začátek
  const { recordOutages } = await import("../src/outages.js");
  const e = await memoryD1();
  const w = (uid, start, over = {}) => out(uid, { start, endEst: null, addressesCount: 5, streets: [], place: `${uid} · Praha`, ...over });
  await recordOutages(e, [w("e:1", "2026-12-28T08:00"), w("e:2", "2026-12-28T09:00"), w("e:3", "2026-12-28T10:00"), w("e:4", "2026-12-29T08:00", { kind: "planovana", status: "planovana" }), w("e:5", "2026-12-29T09:00", { obec: "Brno", provider: "bvk", lat: 49.2, lon: 16.6 })], { now: new Date("2026-12-28T07:30:00Z") });
  // e:1 skončí v 10:00 (UTC 09:00 → 10:00 místního = 2 h), e:2 v 15:00 UTC (16:00 místního = 7 h), e:3 zůstává
  await recordOutages(e, [w("e:2", "2026-12-28T09:00"), w("e:3", "2026-12-28T10:00"), w("e:4", "2026-12-29T08:00", { kind: "planovana", status: "planovana" }), w("e:5", "2026-12-29T09:00", { obec: "Brno", provider: "bvk", lat: 49.2, lon: 16.6 })], { now: new Date("2026-12-28T09:00:00Z"), providers: ["pvk", "bvk"] });
  await recordOutages(e, [w("e:3", "2026-12-28T10:00"), w("e:4", "2026-12-29T08:00", { kind: "planovana", status: "planovana" }), w("e:5", "2026-12-29T09:00", { obec: "Brno", provider: "bvk", lat: 49.2, lon: 16.6 })], { now: new Date("2026-12-28T15:00:00Z"), providers: ["pvk"] });
  const r = await weekRows(e, 2026, 53);
  const m = summarize(r);
  assert.deepEqual(m.longest.map((x) => [x.r.uid, x.h]), [["e:2", 7], ["e:1", 2]]);
  assert.equal(m.medianH, 7); // [2, 7] → prvek na indexu floor(2/2) = 1
  assert.equal(m.addresses, 25);
  assert.equal(m.planned, 1);
  assert.deepEqual(m.towns, [["Praha", 4], ["Brno", 1]]);
});

test("týdenní přehled (cs i en): lead, sekce, srovnání s minulým týdnem, odkazy, JSON-LD", { skip }, async (t) => {
  const d = await weeksFixture();
  const { weekRows, digestPage } = await import("../src/digest.js");
  const rows = await weekRows(d, 2026, 52);
  const prevRows = await weekRows(d, 2026, 51);
  const now = new Date("2027-01-05T09:00:00Z"); // týden 52 je uzavřený
  const cs = await digestPage({ origin: ORIGIN, year: 2026, week: 52, rows, prevRows, now }).text();
  assert.deepEqual(head(cs), {
    title: "Výpadky vody, proudu a tepla 21. 12. 2026 – 27. 12. 2026: 6 výpadků | vypadlo.cz",
    desc: "V týdnu 21. 12. 2026 – 27. 12. 2026 jsme evidovali 6 výpadků (+100 % proti minulému týdnu): voda 3, elektřina 1, teplo 2. Neplánovaných poruch a havárií bylo 5, ohlášených plánovaných odstávek 1. Nejvíc jich bylo v obcích Praha (4), Plzeň (2), z krajů nejvíc v Praze.",
    canonical: "https://vypadlo.cz/prehled/2026-t52",
    robots: "index, follow",
    lang: "cs",
    alternates: ["cs https://vypadlo.cz/prehled/2026-t52", "en https://vypadlo.cz/en/summary/2026-w52", "x-default https://vypadlo.cz/prehled/2026-t52"],
  });
  const s = sections(cs);
  assert.equal(s["Výpadky vody, proudu a tepla: 21. 12. 2026 – 27. 12. 2026"], "Výpadky vody, proudu a tepla: 21. 12. 2026 – 27. 12. 2026 V týdnu 21. 12. 2026 – 27. 12. 2026 jsme evidovali 6 výpadků (+100 % proti minulému týdnu): voda 3, elektřina 1, teplo 2. Neplánovaných poruch a havárií bylo 5, ohlášených plánovaných odstávek 1. Nejvíc jich bylo v obcích Praha (4), Plzeň (2), z krajů nejvíc v Praze. ← předchozí týden⟦/prehled/2026-t51⟧ · další týden →⟦/prehled/2026-t53⟧ · všechny přehledy⟦/prehledy⟧");
  assert.equal(s["Podle služby"], "Podle služby Výpadky vody⟦/odstavky-vody⟧ celkem 3 · neplánované 3 · plánované 0 Výpadky proudu⟦/vypadky-proudu⟧ celkem 1 · neplánované 0 · plánované 1 Výpadky tepla⟦/vypadky-tepla⟧ celkem 2 · neplánované 2 · plánované 0");
  assert.equal(s["Podle krajů"], "Podle krajů Praha⟦/kraj/praha⟧ (4) · Plzeňský kraj⟦/kraj/plzensky-kraj⟧ (2)");
  assert.equal(s["Obce s nejvíce výpadky"], "Obce s nejvíce výpadky Praha⟦/obec/praha⟧ (4) · Plzeň⟦/obec/plzen⟧ (2)");
  assert.doesNotMatch(cs, /Nejdelší neplánované/);
  assert.doesNotMatch(cs, /Týden ještě probíhá/);
  assert.match(cs, /<h1>Výpadky vody, proudu a tepla: 21\.&nbsp;12\.&nbsp;2026 – 27\.&nbsp;12\.&nbsp;2026<\/h1>/);
  const g = ld(cs).find((n) => n["@type"] === "Article");
  assert.deepEqual(g, { "@type": "Article", headline: "Výpadky vody, proudu a tepla 21. 12. 2026 – 27. 12. 2026: 6 výpadků", inLanguage: "cs", datePublished: "2026-12-27T23:59:00+01:00", author: { "@type": "Organization", name: "vypadlo.cz" } });
  assert.equal(ld(cs).find((n) => n["@type"] === "WebPage").dateModified, "2027-01-05T09:00:00.000Z");
  noJunk(cs);

  const en = await digestPage({ origin: ORIGIN, lang: "en", year: 2026, week: 52, rows, prevRows, now }).text();
  assert.equal(head(en).title, "Water, power and heating outages 21 Dec 2026 – 27 Dec 2026: 6 outages | vypadlo.cz");
  assert.equal(head(en).desc, "In the week of 21 Dec 2026 – 27 Dec 2026 we recorded 6 outages (+100% on the week before): water 3, power 1, heating 2. There were 5 unplanned faults and 1 announced planned shutdowns. Most were in Praha (4), Plzeň (2); by region, most in Prague.");
  const e = sections(en);
  assert.equal(e["By service"], "By service Water outages⟦/en/water-outages⟧ 3 total · 3 unplanned · 0 planned Power outages⟦/en/power-outages⟧ 1 total · 0 unplanned · 1 planned Heating outages⟦/en/heating-outages⟧ 2 total · 2 unplanned · 0 planned");
  assert.equal(e["By region"], "By region Prague⟦/en/region/praha⟧ (4) · Pilsen Region⟦/en/region/plzensky-kraj⟧ (2)");
  assert.match(e["Water, power and heating outages: 21 Dec 2026 – 27 Dec 2026"], /← previous week⟦\/en\/summary\/2026-w51⟧ · next week →⟦\/en\/summary\/2026-w53⟧ · all summaries⟦\/en\/summaries⟧$/);
  assert.deepEqual(head(en).alternates, ["en https://vypadlo.cz/en/summary/2026-w52", "cs https://vypadlo.cz/prehled/2026-t52", "x-default https://vypadlo.cz/prehled/2026-t52"]);
});

test("týdenní přehled: probíhající týden bez srovnání a s poznámkou, bez dat noindex, AI úvod, bez předchozího týdne", { skip }, async () => {
  const d = await weeksFixture();
  const { weekRows, digestPage } = await import("../src/digest.js");
  const rows = await weekRows(d, 2026, 53);
  const prevRows = await weekRows(d, 2026, 52);
  const now = new Date("2026-12-31T09:00:00Z"); // čtvrtek v týdnu 53
  const cs = await digestPage({ origin: ORIGIN, year: 2026, week: 53, rows, prevRows, now }).text();
  const s = sections(cs);
  assert.equal(s["Výpadky vody, proudu a tepla: 28. 12. 2026 – 3. 1. 2027"], "Výpadky vody, proudu a tepla: 28. 12. 2026 – 3. 1. 2027 Týden ještě probíhá – přehled se průběžně doplňuje. V týdnu 28. 12. 2026 – 3. 1. 2027 jsme evidovali 3 výpadky: voda 3. Neplánovaných poruch a havárií bylo 3, ohlášených plánovaných odstávek 0. Nejvíc jich bylo v obcích Praha (3), z krajů nejvíc v Praze. ← předchozí týden⟦/prehled/2026-t52⟧ · všechny přehledy⟦/prehledy⟧");
  assert.doesNotMatch(cs, /další týden/);
  assert.doesNotMatch(cs, /proti minulému týdnu/);
  assert.equal(head(cs).robots, "index, follow");
  // AI úvod (jen cs): nahradí šablonový odstavec, šablona zůstane jako meta pod ním
  const ai = "V týdnu 28. 12. 2026 až 3. 1. 2027 jsme zatím evidovali 3 výpadky vody, nejvíce v Praze, a žádnou plánovanou odstávku.";
  const withAi = await digestPage({ origin: ORIGIN, year: 2026, week: 53, rows, prevRows, now, aiText: ai }).text();
  assert.match(withAi, new RegExp(`<p>${ai.replace(/[.]/g, "\\.")}</p><p class="meta">Neplánovaných poruch a havárií bylo 3, ohlášených plánovaných odstávek 0\\. Nejvíc jich bylo v obcích Praha \\(3\\), z krajů nejvíc v Praze\\.</p><p class="meta">Úvodní odstavec připravila automaticky jazyková AI`));
  const enAi = await digestPage({ origin: ORIGIN, lang: "en", year: 2026, week: 53, rows, prevRows, now, aiText: ai }).text();
  assert.doesNotMatch(enAi, /jazyková AI/);
  assert.match(enAi, /<p>In the week of 28 Dec 2026 – 3 Jan 2027 we recorded 3 outages: water 3\./);
  // bez předchozího týdne: bez odkazu „předchozí“; prevRows null: bez srovnání i pro uzavřený týden
  const closed = new Date("2027-01-10T09:00:00Z");
  const noPrev = await digestPage({ origin: ORIGIN, year: 2026, week: 53, rows, prevRows: null, now: closed, hasPrev: false }).text();
  assert.doesNotMatch(noPrev, /předchozí týden/);

  assert.match(plain(noPrev), /další týden →⟦\/prehled\/2027-t01⟧ · všechny přehledy⟦\/prehledy⟧/);
  assert.doesNotMatch(noPrev, /proti minulému/);
  // prázdný týden: noindex a věta o žádném výpadku
  const none = await digestPage({ origin: ORIGIN, year: 2026, week: 47, rows: [], prevRows: [], now: closed }).text();
  assert.equal(head(none).robots, "noindex, follow");
  assert.equal(head(none).title, "Výpadky vody, proudu a tepla 16. 11. 2026 – 22. 11. 2026: 0 výpadků | vypadlo.cz");
  assert.match(plain(none), /V týdnu 16\. 11\. 2026 – 22\. 11\. 2026 jsme neevidovali žádný výpadek vody, elektřiny ani tepla\./);
  assert.doesNotMatch(none, /Podle služby|Podle krajů|Obce s nejvíce|Nejdelší/);
  const noneEn = await digestPage({ origin: ORIGIN, lang: "en", year: 2026, week: 47, rows: [], prevRows: [], now: closed }).text();
  assert.match(plain(noneEn), /We recorded no water, power or heating outage in the week of 16 Nov 2026 – 22 Nov 2026\./);
  assert.equal(head(noneEn).title, "Water, power and heating outages 16 Nov 2026 – 22 Nov 2026: 0 outages | vypadlo.cz");
});

test("digestLead: srovnání s minulým týdnem – procenta, beze změny, minulý týden žádný, 1/2–4/5+ výpadků", async () => {
  const { digestLead, summarize } = await import("../src/digest.js");
  const mk = (n, over = {}) => Array.from({ length: n }, (_, i) => ({ id: i, utility: "voda", kind: "porucha", obec: "Praha", status: "probiha", start: "2026-12-08T08:00", ...over }));
  const range = { from: "2026-12-07", to: "2026-12-13" };
  const lead = (lang, n, prevN) => digestLead(lang, summarize(mk(n)), prevN == null ? null : summarize(mk(prevN)), range).split(": ")[0];
  assert.equal(lead("cs", 3, 2), "V týdnu 7. 12. 2026 – 13. 12. 2026 jsme evidovali 3 výpadky (+50 % proti minulému týdnu)");
  assert.equal(lead("cs", 1, 2), "V týdnu 7. 12. 2026 – 13. 12. 2026 jsme evidovali 1 výpadek (-50 % proti minulému týdnu)");
  assert.equal(lead("cs", 5, 5), "V týdnu 7. 12. 2026 – 13. 12. 2026 jsme evidovali 5 výpadků (stejně jako minulý týden)");
  assert.equal(lead("cs", 5, 0), "V týdnu 7. 12. 2026 – 13. 12. 2026 jsme evidovali 5 výpadků (minulý týden žádný)");
  assert.equal(lead("cs", 5, null), "V týdnu 7. 12. 2026 – 13. 12. 2026 jsme evidovali 5 výpadků");
  assert.equal(lead("en", 3, 2), "In the week of 7 Dec 2026 – 13 Dec 2026 we recorded 3 outages (+50% on the week before)");
  assert.equal(lead("en", 1, 2), "In the week of 7 Dec 2026 – 13 Dec 2026 we recorded 1 outage (-50% on the week before)");
  assert.equal(lead("en", 5, 5), "In the week of 7 Dec 2026 – 13 Dec 2026 we recorded 5 outages (same as the week before)");
  assert.equal(lead("en", 5, 0), "In the week of 7 Dec 2026 – 13 Dec 2026 we recorded 5 outages (none the week before)");
  assert.equal(digestLead("cs", summarize(mk(2)), null, range), "V týdnu 7. 12. 2026 – 13. 12. 2026 jsme evidovali 2 výpadky: voda 2. Neplánovaných poruch a havárií bylo 2, ohlášených plánovaných odstávek 0. Nejvíc jich bylo v obcích Praha (2), z krajů nejvíc v Praze.");
  // medián se jmenuje jen u ukončených; měřená délka 2 h
  const ended = mk(2, { status: "ukoncena", end_est: "2026-12-08T10:00" });
  assert.equal(digestLead("cs", summarize(ended), null, range).split(". ").at(-1), "Polovina neplánovaných výpadků s ohlášeným koncem skončila do 2 h.");
  assert.equal(digestLead("en", summarize(ended), null, range).split(". ").at(-1), "Half of the unplanned outages with a known end were over within 2 h.");
  // bez obce: věta o obcích se vynechá
  assert.equal(digestLead("cs", summarize(mk(1, { obec: null })), null, range), "V týdnu 7. 12. 2026 – 13. 12. 2026 jsme evidovali 1 výpadek: voda 1. Neplánovaných poruch a havárií bylo 1, ohlášených plánovaných odstávek 0.");
});

test("rozcestník přehledů: položky, týdny a metadata v obou jazycích", async () => {
  const { digestsPage } = await import("../src/digest.js");
  const weeks = [{ year: 2026, week: 53 }, { year: 2026, week: 52 }];
  const cs = await digestsPage({ origin: ORIGIN, weeks }).text();
  assert.deepEqual(head(cs), {
    title: "Týdenní přehledy výpadků vody, proudu a tepla | vypadlo.cz",
    desc: "Týdenní přehledy výpadků vody, elektřiny a tepla v Česku: počty, kraje, obce, nejdelší poruchy.",
    canonical: "https://vypadlo.cz/prehledy",
    robots: "index, follow",
    lang: "cs",
    alternates: ["cs https://vypadlo.cz/prehledy", "en https://vypadlo.cz/en/summaries", "x-default https://vypadlo.cz/prehledy"],
  });
  assert.equal(sections(cs)["Týdenní přehledy výpadků vody, proudu a tepla"], "Týdenní přehledy výpadků vody, proudu a tepla Co se dělo: počty výpadků podle služeb, krajů a obcí, nejdelší poruchy a srovnání s předchozím týdnem. 28. 12. 2026 – 3. 1. 2027⟦/prehled/2026-t53⟧ 53. týden 2026 21. 12. 2026 – 27. 12. 2026⟦/prehled/2026-t52⟧ 52. týden 2026");
  const en = await digestsPage({ origin: ORIGIN, lang: "en", weeks }).text();
  assert.equal(sections(en)["Weekly summaries of water, power and heating outages"], "Weekly summaries of water, power and heating outages What happened: outage counts by service, region and town, the longest faults and a comparison with the previous week. 28 Dec 2026 – 3 Jan 2027⟦/en/summary/2026-w53⟧ week 53, 2026 21 Dec 2026 – 27 Dec 2026⟦/en/summary/2026-w52⟧ week 52, 2026");
  assert.equal(head(en).title, "Weekly outage summaries – water, power, heating | vypadlo.cz");
  assert.match(plain(en), /Map⟦\/en\/⟧ › Summaries/);
});

test("digestFacts: podklady pro AI – lead, kraje, nejdelší výpadky s místem bez ulic, poznámka o probíhajícím týdnu", { skip }, async () => {
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { weekRows, digestFacts } = await import("../src/digest.js");
  const w = (uid, over) => out(uid, { addressesCount: 3, endEst: null, ...over });
  await recordOutages(d, [w("f:1", { place: "Dykova, Polská · Praha", streets: ["Dykova", "Polská"], mestskaCast: "Praha 10", castObce: "Vinohrady", start: "2026-12-28T08:00" }), w("f:2", { provider: "bvk", obec: "Brno", place: "Lipová · Brno", streets: ["Lipová"], lat: 49.2, lon: 16.6, start: "2026-12-28T09:00" }), w("f:3", { obec: null, place: "Neznámo", streets: [], start: "2026-12-28T10:00" })], { now: new Date("2026-12-28T07:00:00Z") });
  await recordOutages(d, [], { now: new Date("2026-12-30T05:00:00Z"), providers: ["pvk", "bvk"] });
  const rows = await weekRows(d, 2026, 53);
  const facts = digestFacts("cs", 2026, 53, rows, null, false);
  assert.equal(
    facts,
    [
      "V týdnu 28. 12. 2026 – 3. 1. 2027 jsme evidovali 3 výpadky: voda 3. Neplánovaných poruch a havárií bylo 3, ohlášených plánovaných odstávek 0. Nejvíc jich bylo v obcích Brno (1), Praha (1), z krajů nejvíc v Jihomoravském kraji. Polovina neplánovaných výpadků s ohlášeným koncem skončila do 45 h.",
      "Kraje: Jihomoravský kraj 1, Praha 1.",
      "Nejdelší neplánované výpadky: Praha – Vinohrady (46 h); Brno (45 h); Neznámo (44 h).",
    ].join("\n"),
  );
  // probíhající týden: poznámka, bez srovnání s předchozím týdnem
  const live = digestFacts("cs", 2026, 53, rows, null, true).split("\n");
  assert.equal(live[1], "Týden ještě probíhá, čísla se průběžně doplňují.");
  assert.equal(live.length, 4);
  // předchozí týden bez dat: v podkladech „minulý týden žádný“, jen u uzavřeného týdne
  assert.match(digestFacts("cs", 2026, 53, rows, [], false), /jsme evidovali 3 výpadky \(minulý týden žádný\): voda 3\./);
  assert.doesNotMatch(digestFacts("cs", 2026, 53, rows, [], true), /minulý týden/);
});

// ---------- Atom feed ----------

/** Dobře utvořené XML: každá značka se zavře, vnoření sedí, atributy jsou v uvozovkách, žádné syrové & nebo <. */
function assertWellFormedXml(xml) {
  const body = xml.replace(/^<\?xml[^>]*\?>\s*/, "");
  assert.doesNotMatch(body, /&(?!(?:amp|lt|gt|quot|apos);)/, "nescapované &");
  const stack = [];
  let rest = body;
  const re = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|([^<]+)/y;
  let m;
  while (rest.length) {
    re.lastIndex = 0;
    m = re.exec(rest);
    assert.ok(m, `neplatné XML u: ${rest.slice(0, 60)}`);
    if (m[2]) {
      if (m[1]) assert.equal(stack.pop(), m[2], `zavírací značka ${m[2]}`);
      else if (!m[4]) stack.push(m[2]);
    }
    rest = rest.slice(m[0].length);
  }
  assert.deepEqual(stack, []);
}

test("feedRows: nejnovější první, bez zrušených a sloučených, filtr obce a limit", { skip }, async () => {
  const d = await fixture();
  const { feedRows } = await import("../src/feed.js");
  const { recordOutages } = await import("../src/outages.js");
  assert.deepEqual((await feedRows(d)).map((r) => r.uid), ["vas:7", "pltep:6", "pre:5", "pre:4", "bvk:3", "bvk:2", "pvk:8", "pvk:1"]);
  assert.deepEqual((await feedRows(d, { obec: "Brno" })).map((r) => r.uid), ["bvk:3", "bvk:2"]);
  assert.deepEqual((await feedRows(d, { limit: 3 })).map((r) => r.uid), ["vas:7", "pltep:6", "pre:5"]);
  assert.deepEqual((await feedRows(d, { obec: "Praha", limit: 1 })).map((r) => r.uid), ["pre:5"]);
  assert.deepEqual(await feedRows(d, { obec: "Znojmo" }), []); // jen zrušená odstávka
  // sloučený výpadek (duplicita události Veolie) ve feedu není
  await recordOutages(d, [out("veolia:m1", { provider: "veolia-scv", obec: "Kladno", place: "Dlouhá · Kladno", streets: ["Dlouhá"] })], { now: new Date("2026-12-30T09:00:00Z"), providers: ["veolia-scv"] });
  assert.equal((await feedRows(d, { obec: "Kladno" })).length, 1);
  assert.equal((await feedRows(d)).some((r) => r.uid === "veolia:m1"), true);
  await recordOutages(d, [], { now: new Date("2026-12-30T10:00:00Z"), providers: ["veolia-scv"], keepUids: ["veolia:m1"], mergedInto: { "veolia:m1": "veolia:m2" } });
  assert.equal((await d.prepare("SELECT status FROM vypadky WHERE uid = 'veolia:m1'").first()).status, "sloucena");
  assert.deepEqual(await feedRows(d, { obec: "Kladno" }), []);
  assert.equal((await feedRows(d)).some((r) => r.uid === "veolia:m1"), false);
});

test("Atom feed: platné XML, záznamy z dat, escapování, časy, odkazy a hlavičky", { skip }, async (t) => {
  clock(t); // rok se u letošních dat nevypisuje – pevné hodiny
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { feedRows, atomFeed } = await import("../src/feed.js");
  const tricky = out("pvk:q1", { place: `Šumavská & "Lípa" <1> 'x' · Praha`, streets: [`Šumavská & "Lípa"`], addressesCount: 0, start: "2026-12-30T08:00", endEst: null });
  await recordOutages(d, [tricky, out("pvk:q2", { place: "Dykova · Praha", streets: ["Dykova"], start: "2026-12-30T09:00", endEst: "2026-12-30T12:00" })], { now: new Date("2026-12-30T09:00:00Z") });
  await recordOutages(d, [tricky], { now: new Date("2026-12-30T11:30:00Z"), providers: ["pvk"] }); // q2 skončil → updated_at 11:30
  const rows = await feedRows(d);
  const res = atomFeed({ origin: ORIGIN, rows, title: "vypadlo.cz – nové výpadky & odstávky", selfPath: "/feed.xml", htmlPath: "/" });
  assert.equal(res.headers.get("Content-Type"), "application/atom+xml; charset=utf-8");
  assert.equal(res.headers.get("Cache-Control"), "public, max-age=300");
  const xml = await res.text();
  assertWellFormedXml(xml);
  assert.doesNotMatch(xml, /\bnull\b|undefined|NaN/);
  const entries = xml.split("<entry>").slice(1);
  assert.equal(entries.length, 2);
  assert.equal(
    xml.split("<entry>")[0],
    `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="cs">
<id>https://vypadlo.cz/feed.xml</id><title>vypadlo.cz – nové výpadky &amp; odstávky</title><updated>2026-12-30T11:30:00.000Z</updated>
<link rel="self" href="https://vypadlo.cz/feed.xml"/><link rel="alternate" href="https://vypadlo.cz/"/>
<author><name>vypadlo.cz</name></author>
`,
  );
  assert.equal(
    entries[0],
    `<id>https://vypadlo.cz/vypadek/2-dykova-praha</id><title>Výpadek vody: Dykova · Praha (30. 12. 2026) – obnoveno</title><link href="https://vypadlo.cz/vypadek/2-dykova-praha"/><updated>2026-12-30T11:30:00.000Z</updated><published>2026-12-30T09:00:00.000Z</published><summary>Dodávka vody v lokalitě Praha (Dykova) by už měla být obnovena. Výpadek začal 30. 12. 09:00 a z přehledu (PVK) zmizel 30. 12. 2026 12:30, trval tedy asi 3,5 h.</summary></entry>
`,
  );
  assert.equal(
    entries[1],
    `<id>https://vypadlo.cz/vypadek/1-sumavska-lipa-1-x-praha</id><title>Výpadek vody: Šumavská &amp; &quot;Lípa&quot; &lt;1&gt; &apos;x&apos; · Praha (30. 12. 2026)</title><link href="https://vypadlo.cz/vypadek/1-sumavska-lipa-1-x-praha"/><updated>2026-12-30T09:00:00.000Z</updated><published>2026-12-30T09:00:00.000Z</published><summary>Dodávka vody je v lokalitě Praha přerušená od 30. 12. 08:00. Týká se ulice Šumavská &amp; &quot;Lípa&quot;. Předpokládaný konec zatím nebyl zveřejněn.</summary></entry>
</feed>`,
  );
  // angličtina: jazyk, odkazy /en/outage/…, anglické texty
  const en = await atomFeed({ origin: ORIGIN, rows, lang: "en", title: "vypadlo.cz – new outages in Czechia", selfPath: "/en/feed.xml", htmlPath: "/en/" }).text();
  assertWellFormedXml(en);
  assert.match(en, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom" xml:lang="en">\n<id>https:\/\/vypadlo\.cz\/en\/feed\.xml<\/id>/);
  assert.match(en, /<entry><id>https:\/\/vypadlo\.cz\/en\/outage\/2-dykova-praha<\/id><title>Water outage: Dykova · Praha \(30 Dec 2026\) – restored<\/title>/);
  assert.match(en, /<link rel="alternate" href="https:\/\/vypadlo\.cz\/en\/"\/>/);
  assert.doesNotMatch(en, /Výpadek|vody/);
  // prázdný feed: platné XML, „updated“ z hodin, žádný <entry>
  const empty = await atomFeed({ origin: ORIGIN, rows: [], title: "Prázdný", selfPath: "/obec/x/feed.xml", htmlPath: "/obec/x" }).text();
  assertWellFormedXml(empty);
  assert.match(empty, /<updated>2026-12-31T09:00:00\.000Z<\/updated>\n<link rel="self" href="https:\/\/vypadlo\.cz\/obec\/x\/feed\.xml"\/><link rel="alternate" href="https:\/\/vypadlo\.cz\/obec\/x"\/>/);
  assert.doesNotMatch(empty, /<entry>/);
  // řádky bez updated_at: čas se vezme z first_seen, „updated“ feedu z nejnovějšího updated_at, ne z hodin
  const mixed = [{ id: 1, utility: "voda", kind: "porucha", status: "probiha", place: "A", obec: "A", first_seen: "2026-12-01T00:00:00Z", updated_at: null }, { id: 2, utility: "voda", kind: "porucha", status: "probiha", place: "B", obec: "B", first_seen: "2026-12-02T00:00:00Z", updated_at: "2026-12-05T00:00:00Z" }, { id: 3, utility: "voda", kind: "porucha", status: "probiha", place: "C", obec: "C", first_seen: "2026-12-03T00:00:00Z", updated_at: "2026-12-04T00:00:00Z" }];
  const mx = await atomFeed({ origin: ORIGIN, rows: mixed, title: "M", selfPath: "/feed.xml", htmlPath: "/" }).text();
  assert.match(mx, /<updated>2026-12-05T00:00:00Z<\/updated>\n<link rel="self"/);
  assert.match(mx, /<link href="https:\/\/vypadlo\.cz\/vypadek\/1-a"\/><updated>2026-12-01T00:00:00Z<\/updated><published>2026-12-01T00:00:00Z<\/published>/);
});

// ---------- kostra stránky ----------

test("pageShell: hlavička, canonical, hreflang, Open Graph, JSON-LD a stavový kód", async () => {
  const { pageShell, esc } = await import("../src/shell.js");
  assert.equal(esc(`<a href="x">&'</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;");
  assert.equal(esc(null), "");
  assert.equal(esc(0), "0");
  const res = pageShell({ lang: "cs", origin: ORIGIN, path: "/x", altPath: "/en/x", title: "Titulek <b> & \"co\"", desc: "Popis", body: "<p>Tělo</p>", ld: [{ "@type": "Thing", name: "</script><b>" }], robots: "noindex, follow", modified: "2026-12-31T09:00:00.000Z", nav: "obce", ogType: "article", head: '<meta property="article:published_time" content="2026-12-30">' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(res.headers.get("Cache-Control"), "public, max-age=120");
  assert.equal(res.headers.get("Content-Language"), "cs");
  const html = await res.text();
  assert.deepEqual(head(html), {
    title: "Titulek &lt;b&gt; &amp; &quot;co&quot;",
    desc: "Popis",
    canonical: "https://vypadlo.cz/x",
    robots: "noindex, follow",
    lang: "cs",
    alternates: ["cs https://vypadlo.cz/x", "en https://vypadlo.cz/en/x", "x-default https://vypadlo.cz/x"],
  });
  assert.equal(meta(html, "og:locale"), "cs_CZ");
  assert.equal(meta(html, "og:type"), "article");
  assert.equal(meta(html, "og:url"), "https://vypadlo.cz/x");
  assert.equal(meta(html, "og:image"), "https://vypadlo.cz/og.jpg");
  assert.equal(meta(html, "article:published_time"), "2026-12-30");
  assert.match(html, /<main><div class="wrap stack"><p>Tělo<\/p><\/div><\/main>/);
  const g = ld(html);
  assert.deepEqual(g[0], { "@type": "WebPage", "@id": "https://vypadlo.cz/x#page", url: "https://vypadlo.cz/x", name: "Titulek <b> & \"co\"", description: "Popis", inLanguage: "cs", isPartOf: { "@type": "WebSite", "@id": "https://vypadlo.cz/#web", name: "vypadlo.cz", url: "https://vypadlo.cz/" }, dateModified: "2026-12-31T09:00:00.000Z" });
  assert.deepEqual(g[1], { "@type": "Thing", name: "</script><b>" });
  assert.doesNotMatch(html.split('<script type="application/ld+json">')[1].split("</script>")[0], /</); // „<“ v JSON-LD je \u003c, skript nejde ukončit zevnitř
  assert.match(html, /<a href="\/en\/x" hreflang="en" lang="en">EN<\/a>/); // přepínač jazyka v hlavičce
  assert.match(html, /<a href="\/obce" aria-current="page">Obce<\/a>/);

  // angličtina: x-default míří na českou verzi, jiné locale a obrázek, bez altPath žádné alternates
  const en = await pageShell({ lang: "en", origin: ORIGIN, path: "/en/x", altPath: "/x", title: "T", desc: "D", body: "", status: 404 }).text();
  assert.deepEqual(head(en).alternates, ["en https://vypadlo.cz/en/x", "cs https://vypadlo.cz/x", "x-default https://vypadlo.cz/x"]);
  assert.equal(meta(en, "og:locale"), "en_GB");
  assert.equal(meta(en, "og:image"), "https://vypadlo.cz/og-en.jpg");
  assert.equal(head(en).robots, "index, follow");
  assert.equal(meta(en, "og:type"), "website");
  assert.equal(ld(en)[0].dateModified, undefined);
  assert.match(en, /<a href="\/x" hreflang="cs" lang="cs">CS<\/a>/);
  const plainRes = pageShell({ lang: "en", origin: ORIGIN, path: "/en/y", title: "T", desc: "D", body: "", status: 404 });
  assert.equal(plainRes.status, 404);
  assert.equal(plainRes.headers.get("Content-Language"), "en");
  const none = await plainRes.text();
  assert.doesNotMatch(none, /<link rel="alternate"/);
  assert.match(none, /<html lang="en">/);
  assert.match(none, /og:image" content="https:\/\/vypadlo\.cz\/og-en\.jpg"/);
});

// ---------- úvody týdenních přehledů z AI (ADR 0018) ----------

/** Falešný Workers AI: vrátí první řádek podkladů (šablonový úvod), takže všechna čísla v textu v podkladech jsou. */
const echoAi = (calls, reply = (facts) => facts.split("\n")[0]) => ({
  run: async (model, { messages }) => {
    const facts = messages[1].content.split("Podklady:\n")[1];
    calls.push({ model, facts });
    return { response: reply(facts) };
  },
});
const metaRow = async (d, k) => JSON.parse((await d.prepare("SELECT v FROM meta WHERE k = ?").bind(k).first()).v);

test("czechCountsOk: shoda číslovky u „výpadků/výpadky“ (5+ → výpadků, 0 a 5+ → ne „výpadky“)", async () => {
  const { czechCountsOk } = await import("../src/digest.js");
  assert.equal(czechCountsOk("Evidovali jsme 5 výpadků vody."), true);
  assert.equal(czechCountsOk("Evidovali jsme 3 výpadky vody a 1 výpadek tepla."), true);
  assert.equal(czechCountsOk("Evidovali jsme 5 výpadky vody."), false);
  assert.equal(czechCountsOk("Evidovali jsme 236 výpadky."), false);
  assert.equal(czechCountsOk("Evidovali jsme 0 výpadky."), false);
  assert.equal(czechCountsOk("Evidovali jsme 4 výpadky."), true);
  assert.equal(czechCountsOk("Evidovali jsme 1,5 výpadky."), true); // desetinné číslo se nekontroluje
  assert.equal(czechCountsOk("Za týden byly evidovány 236 výpadků."), false);
  assert.equal(czechCountsOk("Za týden byly evidovány 5 výpadků."), false);
  assert.equal(czechCountsOk("Za týden byly evidovány 4 výpadky."), true);
  assert.equal(czechCountsOk("Za týden bylo evidováno 5 výpadků."), true);
  assert.equal(czechCountsOk("Jsou 12 výpadky."), false);
  assert.equal(czechCountsOk(""), true);
  assert.equal(czechCountsOk(null), true);
});

test("refreshDigestAi: uzavřené týdny, přeskočení beze změny, nový model, zamítnutý text, týdny bez dat", { skip }, async () => {
  const d = await weeksFixture();
  const { refreshDigestAi, loadDigestAi, digestFacts, weekRows, DIGEST_INSTRUCTION } = await import("../src/digest.js");
  const { AI_MODEL } = await import("../src/ai-text.js");
  const now = new Date("2026-12-31T09:00:00Z");
  assert.deepEqual(await refreshDigestAi({}, now), { skipped: "bez DB nebo AI" });
  assert.deepEqual(await refreshDigestAi({ DB: d }, now), { skipped: "bez DB nebo AI" });
  assert.deepEqual(await refreshDigestAi({ AI: {} }, now), { skipped: "bez DB nebo AI" });
  const calls = [];
  const env = { DB: d, AI: echoAi(calls) };
  // týden 53 ještě běží (nic se nevolá), 52 a 51 jsou uzavřené
  assert.deepEqual(await refreshDigestAi(env, now), { digestAi: [{ week: 52, ok: true }, { week: 51, ok: true }] });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].model, AI_MODEL);
  const rows52 = await weekRows(d, 2026, 52);
  // týden 52 se porovnává s úplným týdnem 51, týden 51 s neúplným týdnem 50 se nesrovnává
  const facts52 = digestFacts("cs", 2026, 52, rows52, await weekRows(d, 2026, 51), false);
  assert.equal(calls[0].facts, facts52);
  assert.match(calls[0].facts, /jsme evidovali 6 výpadků \(\+100 % proti minulému týdnu\)/);
  assert.doesNotMatch(calls[1].facts, /minulý|minulému/);
  const st = await metaRow(d, "digestAi:2026-52");
  assert.deepEqual(Object.keys(st).sort(), ["at", "factsHash", "model", "text"]);
  assert.equal(st.text, facts52.split("\n")[0]);
  assert.equal(st.model, AI_MODEL);
  assert.equal(st.at, "2026-12-31T09:00:00.000Z");
  assert.equal((await loadDigestAi(d, 2026, 52, facts52)).text, st.text);
  assert.equal(await loadDigestAi(d, 2026, 52, facts52 + " jiná čísla 7"), null); // data se změnila → šablona
  assert.equal(await loadDigestAi(d, 2026, 49, facts52), null);
  await d.prepare("INSERT INTO meta (k, v) VALUES ('digestAi:2026-48', '{rozbité')").run();
  assert.equal(await loadDigestAi(d, 2026, 48, facts52), null);
  // podruhé beze změny dat a modelu: žádné volání modelu
  assert.deepEqual(await refreshDigestAi(env, now), { digestAi: [{ week: 52, skipped: "beze změny" }, { week: 51, skipped: "beze změny" }] });
  assert.equal(calls.length, 2);
  // jiný (placený) model: text se přegeneruje, i když se data nezměnila
  const paid = { DB: d, AI: echoAi(calls), OPENROUTER_API_KEY: "k", TEXT_MODEL: "vendor/model" };
  assert.deepEqual(await refreshDigestAi(paid, now), { digestAi: [{ week: 52, ok: true }, { week: 51, ok: true }] });
  assert.equal(calls.length, 4);
  // změna dat: nový výpadek v týdnu 52 → jen tento týden se generuje znovu
  const { recordOutages } = await import("../src/outages.js");
  await recordOutages(d, [out("c:7", { start: "2026-12-27T08:00", endEst: null, addressesCount: 0, streets: [], place: "Nová · Praha" })], { now: new Date("2026-12-31T08:00:00Z"), providers: [] });
  assert.deepEqual(await refreshDigestAi(env, now), { digestAi: [{ week: 52, ok: true }, { week: 51, skipped: "beze změny" }] });
  assert.equal(calls.length, 5);
  assert.match(calls[4].facts, /jsme evidovali 7 výpadků/);
  // zamítnutý text: číslo mimo podklady, špatná shoda číslovky, příliš krátký text → nic se neuloží, zůstává šablona
  const e2 = await weeksFixture();
  for (const bad of ["Za týden jsme evidovali 999 výpadků vody, elektřiny a tepla v Praze a v Plzni, nejvíc v Praze, a žádný z nich netrval déle než pár hodin, zbytek byl krátký.", "Za týden jsme evidovali 5 výpadky vody, elektřiny a tepla v Praze a v Plzni, nejvíc v Praze, a žádný z nich netrval déle než pár hodin, zbytek byl krátký.", "Příliš krátké."]) {
    assert.deepEqual(await refreshDigestAi({ DB: e2, AI: echoAi([], () => bad) }, now), { digestAi: [{ week: 52, rejected: true }, { week: 51, rejected: true }] });
  }
  assert.equal(await e2.prepare("SELECT v FROM meta WHERE k LIKE 'digestAi:%'").first(), null);
  // týden bez výpadků se přeskočí a model se pro něj nevolá
  const e3 = await memoryD1();
  await recordOutages(e3, [out("g:1", { start: "2026-12-15T08:00", endEst: null, addressesCount: 0, streets: [], place: "Jediná · Praha" })], { now: new Date("2026-12-16T09:00:00Z"), providers: [] });
  const c3 = [];
  assert.deepEqual(await refreshDigestAi({ DB: e3, AI: echoAi(c3) }, now), { digestAi: [{ week: 51, ok: true }] });
  assert.equal(c3.length, 1);
  assert.match(DIGEST_INSTRUCTION, /^Napiš úvodní odstavec k týdennímu přehledu výpadků vody, elektřiny a tepla v Česku: 3 až 4 celé věty/);
});

// ---------- /statistiky ----------

/** Statistiky z D1 tak, jak je skládá produkce: havárie PVK přes recordHistory, výpadky přes recordOutages, čtení přes loadStats. */
async function statsFixture() {
  const d = await memoryD1();
  const { recordHistory, loadStats } = await import("../src/history.js");
  const { recordOutages } = await import("../src/outages.js");
  const body = JSON.stringify({ features: [{ properties: { nazev: "Dykova 15, Praha", cp: 1165, co: "15" }, geometry: { type: "Point", coordinates: [14.45, 50.07] } }] });
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) });
  try {
    const hav = (id, over = {}) => ({ id, adresa: "Dykova 1165/15", castObce: "Vinohrady", mestskaCast: "Praha 10", upresneni: null, impactsUrl: null, supplyUrl: null, cisterny: [], ...over });
    const hd = (havarie) => ({ havarie, events: [], planovane: [], sources: { havarie: { ok: true }, events: { ok: true, fetchedAt: "x" }, planovane: { ok: true } }, extra: { outages: [], meta: {} } });
    await recordHistory(d, hd([hav("h1", { impactsUrl: "https://x/i", cisterny: [{ adresa: "a", typ: "pitna", instalovano: true }] })]), new Date("2026-12-20T10:00:00Z")); // začátek sběru
    await recordHistory(d, hd([hav("h2", { adresa: "Opočenská 3", mestskaCast: "Praha 4", castObce: "Kamýk" })]), new Date("2026-12-28T07:00:00Z")); // pondělí 8:00
    await recordHistory(d, hd([hav("h3", { impactsUrl: "https://x/i" })]), new Date("2026-12-29T14:00:00Z")); // úterý 15:00
    await recordHistory(d, hd([hav("h3", { impactsUrl: "https://x/i" })]), new Date("2026-12-29T18:00:00Z")); // trvala 4 h
  } finally {
    globalThis.fetch = prevFetch;
  }
  const v = (uid, over) => out(uid, { provider: "veolia-scv", obec: "Kladno", place: "Lipová · Kladno", streets: ["Lipová"], ...over });
  await recordOutages(d, [
    v("veolia:1", { start: "2026-12-28T08:00", endEst: null }),
    v("veolia:2", { kind: "planovana", status: "planovana", start: "2026-12-30T08:00", streets: ["Lipová", "Dlouhá"] }),
    out("pvk:1"),
    out("pvk:2", { start: "2026-12-30T22:30", endEst: null, obec: "Brno", place: "Lipová · Brno" }),
    out("pre:1", { provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", start: "2026-12-31T08:00" }),
    out("pltep:1", { provider: "pltep", utility: "teplo", obec: "Plzeň", start: "2026-12-30T07:00", endEst: null }),
  ], { now: new Date("2026-12-29T09:45:00Z") });
  await recordOutages(d, [v("veolia:1", { start: "2026-12-28T08:00", endEst: null }), v("veolia:2", { kind: "planovana", status: "planovana", start: "2026-12-30T08:00", streets: ["Lipová", "Dlouhá"] }), out("pvk:2", { start: "2026-12-30T22:30", endEst: null, obec: "Brno", place: "Lipová · Brno" }), out("pre:1", { provider: "pre", utility: "elektrina", kind: "planovana", status: "planovana", start: "2026-12-31T08:00" }), out("pltep:1", { provider: "pltep", utility: "teplo", obec: "Plzeň", start: "2026-12-30T07:00", endEst: null })], { now: new Date("2026-12-29T13:45:00Z"), providers: ["pvk", "veolia-scv", "pre", "pltep"] });
  const rdb = { ...d, batch: async (list) => Promise.all(list.map((s) => s.all())) };
  return (days, now = "2026-12-31T09:00:00Z") => loadStats(rdb, days, new Date(now));
}
const statsHtml = async (stats, lang = "cs", extra = {}) => statsPage_({ origin: ORIGIN, stats, lang, ...extra }).text();
let statsPage_;
const statSections = (html) => {
  const o = {};
  const parts = html.split(/(<section |<header class="page-h">)/);
  for (let i = 1; i < parts.length; i += 2) {
    const b = parts[i + 1].split(parts[i].startsWith("<section") ? "</section>" : "</header>")[0];
    const h = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/.exec(b);
    if (h) o[plain(h[1])] = plain(`<x ${b}`);
  }
  return o;
};

test("statistiky: čísla, tabulky a mapa z dat zapsaných skutečnými zapisovateli (cs)", { skip }, async (t) => {
  const load = await statsFixture();
  clock(t);
  ({ statsPage: statsPage_ } = await import("../src/stats-page.js"));
  const stats = await load(30);
  const html = await statsHtml(stats);
  const s = statSections(html);
  assert.deepEqual(head(html).title, "Statistiky výpadků vody, proudu a tepla – kde a kdy | vypadlo.cz");
  assert.equal(head(html).canonical, "https://vypadlo.cz/statistiky");
  assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/vypadlo\.cz\/en\/statistics">/);
  assert.equal(s["Kde a kdy vypadává voda, proud a teplo"], "Kde a kdy vypadává voda, proud a teplo Průběžně sbíraná data ze všech sledovaných zdrojů. Po najetí na graf nebo řádek uvidíte přesná čísla. 7 dní⟦/statistiky?dni=7⟧ 30 dní 90 dní⟦/statistiky?dni=90⟧rok⟦/statistiky?dni=365⟧vše⟦/statistiky?dni=3650⟧ Data sbíráme od 20. 12. 2026, takže zatím pokrývají jen 11 dní z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.");
  assert.match(html, /<span class="on" aria-current="page">30 dní<\/span>/);
  assert.equal(s["Kde a kdy vypadává voda, proud a teplo"], "Kde a kdy vypadává voda, proud a teplo Průběžně sbíraná data ze všech sledovaných zdrojů. Po najetí na graf nebo řádek uvidíte přesná čísla. 7 dní⟦/statistiky?dni=7⟧ 30 dní 90 dní⟦/statistiky?dni=90⟧rok⟦/statistiky?dni=365⟧vše⟦/statistiky?dni=3650⟧ Data sbíráme od 20. 12. 2026, takže zatím pokrývají jen 11 dní z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.");
  assert.equal(s["Voda, proud a teplo v celém Česku"], "Voda, proud a teplo v celém Česku Ze všech sledovaných zdrojů (vodárny, distributoři elektřiny, teplárny) za vybrané období, bez zrušených odstávek. Voda teď 2 4 poruchy 3 plánované 1 ⟦/odstavky-vody⟧ Elektřina 1 poruchy zatím nesledujeme plánované 1 ⟦/vypadky-proudu⟧ Teplo teď 1 1 poruchy 1 plánované 0 ⟦/vypadky-tepla⟧ Medián trvání poruchy 4,1 h všechny služby Obce s nejvíc výpadky Kladno 2 Praha 2 Brno 1 Plzeň 1 Všechny obce →⟦/obce⟧ Podle provozovatele 1. SčV 2 PVK 2 PREdistribuce 1 Plzeňská teplárenská 1 Přehled zdrojů →⟦/zdroje⟧ Hodina, kdy porucha začala 1 0 0 3 6 9 12 15 18 21 Den v týdnu 2 1 0 po út st čt pá so ne");
  assert.equal(s["Praha a vodárny skupiny Veolia"], "Praha a vodárny skupiny Veolia Podrobnější historie: havárie z přehledu PVK v Praze a výluky z mapy Veolie (Praha, střední Čechy, Plzeň, Zlín a další). Havárie celkem 3 S omezením dodávky 2 S cisternou 1 Neplánované výluky 1 Plánované výluky 1 Medián trvání 4 h havárie s omezením Mapa havárií v Praze Havárie podle městských částí Praha 10 2 Praha 4 1 Zobrazit jako tabulku Městská část Havárie S omezením dodávky Praha 10 2 2 Praha 4 1 0 Havárie podle částí obce Vinohrady 2 Kamýk 1 Ulice s nejvíc haváriemi Dykova 2 Opočenská 1 Ulice nejčastěji dotčené výlukami Lipová 2 Dlouhá 1 Stejný název ulice v různých obcích se sčítá. Hodina začátku havárie nebo výluky Havárie Neplánované výluky 1 0 0 3 6 9 12 15 18 21 Zobrazit jako tabulku Hodina Havárie Neplánované výluky 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 1 1 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 0 15:00 1 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 0 0 22:00 0 0 23:00 0 0 Den v týdnu Havárie Neplánované výluky 1 0 po út st čt pá so ne Zobrazit jako tabulku Den Havárie Neplánované výluky pondělí 1 1 úterý 1 0 středa 0 0 čtvrtek 0 0 pátek 0 0 sobota 0 0 neděle 0 0 Nové havárie po dnech 1 0 20. 12. 22. 12. 24. 12. 26. 12. 28. 12. 30. 12. Zobrazit jako tabulku Den Nové havárie S omezením dodávky 2026-12-20 0 0 2026-12-21 0 0 2026-12-22 0 0 2026-12-23 0 0 2026-12-24 0 0 2026-12-25 0 0 2026-12-26 0 0 2026-12-27 0 0 2026-12-28 1 0 2026-12-29 1 1 2026-12-30 0 0");
  assert.equal(s["Jak počítáme"], "Jak počítáme Havárie podle přehledu PVK; začátek = kdy se poprvé objevila v přehledu (PVK ho obnovuje zhruba každých 30–60 minut). Havárie, které už trvaly při spuštění sběru, se počítají, ale do času začátku a trvání ne. Neplánované výluky = přerušení dodávky z mapy Veolie, začátek podle PVK. Data pro vlastní analýzu: /api/stats?dni=30⟦/api/stats?dni=30⟧ (JSON).");
});

test("statistiky (en): anglické texty, odkazy a období", { skip }, async (t) => {
  const load = await statsFixture();
  clock(t);
  ({ statsPage: statsPage_ } = await import("../src/stats-page.js"));
  const html = await statsHtml(await load(365), "en");
  const s = statSections(html);
  assert.deepEqual(head(html).title, "Water, power and heating outage statistics – where and when | vypadlo.cz");
  assert.equal(head(html).canonical, "https://vypadlo.cz/en/statistics");
  assert.equal(head(html).lang, "en");
  assert.equal(meta(html, "og:image"), "https://vypadlo.cz/og-en.jpg");
  assert.match(html, /<link rel="alternate" hreflang="cs" href="https:\/\/vypadlo\.cz\/statistiky">/);
  assert.match(html, /<a href="\/en\/statistics\?dni=7">7 days<\/a><a href="\/en\/statistics\?dni=30">30 days<\/a><a href="\/en\/statistics\?dni=90">90 days<\/a><span class="on" aria-current="page">year<\/span><a href="\/en\/statistics\?dni=3650">all<\/a>/);
  assert.equal(s["Where and when water, power and heating fail"], "Where and when water, power and heating fail Continuously collected data from all monitored sources. Hover over a chart or a row to see exact numbers. 7 days⟦/en/statistics?dni=7⟧30 days⟦/en/statistics?dni=30⟧90 days⟦/en/statistics?dni=90⟧ year all⟦/en/statistics?dni=3650⟧ We have been collecting data since 20 Dec 2026, so it covers only 11 days of the selected period. Shutdowns from the Veolia map go further back.");
  assert.equal(s["Water, power and heating across Czechia"], "Water, power and heating across Czechia From all monitored sources (water companies, power distributors, heating plants) in the selected period, without cancelled shutdowns. Water now 2 4 faults 3 planned 1 ⟦/en/water-outages⟧ Power 1 faults not tracked yet planned 1 ⟦/en/power-outages⟧ Heating now 1 1 faults 1 planned 0 ⟦/en/heating-outages⟧ Median fault duration 4.1 h all services Towns with most outages Kladno 2 Praha 2 Brno 1 Plzeň 1 All towns →⟦/en/towns⟧ By operator 1. SčV 2 PVK 2 PREdistribuce 1 Plzeňská teplárenská 1 Data sources →⟦/en/sources⟧ Hour the fault started 1 0 0 3 6 9 12 15 18 21 Day of the week 2 1 0 Mo Tu We Th Fr Sa Su");
  assert.equal(s["Prague and Veolia water companies"], "Prague and Veolia water companies More detailed history: incidents from the PVK list in Prague and outages from the Veolia map (Prague, Central Bohemia, Plzeň, Zlín and more). Incidents in total 3 Affecting supply 2 With a tanker 1 Unplanned outages 1 Planned shutdowns 1 Median duration 4 h incidents affecting supply Map of incidents in Prague Incidents by district Praha 10 2 Praha 4 1 Show as a table District Incidents Affecting supply Praha 10 2 2 Praha 4 1 0 Incidents by neighbourhood Vinohrady 2 Kamýk 1 Streets with most incidents Dykova 2 Opočenská 1 Streets most often affected by outages Lipová 2 Dlouhá 1 The same street name in different towns is counted together. Hour the incident or outage started Incidents Unplanned outages 1 0 0 3 6 9 12 15 18 21 Show as a table Hour Incidents Unplanned outages 0:00 0 0 1:00 0 0 2:00 0 0 3:00 0 0 4:00 0 0 5:00 0 0 6:00 0 0 7:00 0 0 8:00 1 1 9:00 0 0 10:00 0 0 11:00 0 0 12:00 0 0 13:00 0 0 14:00 0 0 15:00 1 0 16:00 0 0 17:00 0 0 18:00 0 0 19:00 0 0 20:00 0 0 21:00 0 0 22:00 0 0 23:00 0 0 Day of the week Incidents Unplanned outages 1 0 Mo Tu We Th Fr Sa Su Show as a table Day Incidents Unplanned outages Monday 1 1 Tuesday 1 0 Wednesday 0 0 Thursday 0 0 Friday 0 0 Saturday 0 0 Sunday 0 0 New incidents per day 1 0 20. 12. 22. 12. 24. 12. 26. 12. 28. 12. 30. 12. Show as a table Day New incidents Affecting supply 2026-12-20 0 0 2026-12-21 0 0 2026-12-22 0 0 2026-12-23 0 0 2026-12-24 0 0 2026-12-25 0 0 2026-12-26 0 0 2026-12-27 0 0 2026-12-28 1 0 2026-12-29 1 1 2026-12-30 0 0");
  assert.equal(s["How we count"], "How we count Incidents come from the PVK list; the start is when an incident first appeared in the list (PVK refreshes it roughly every 30–60 minutes). Incidents already running when data collection started are counted, but not in start time and duration. Unplanned outages = supply interruptions from the Veolia map, with the start time given by the operator. Data for your own analysis: /api/stats?dni=365⟦/api/stats?dni=365⟧ (JSON).");
  noJunk(html);
});

test("statistiky: popisky řádků a sloupců, skloňování, „Dalších N“, osa grafu a prázdný graf", { skip }, async (t) => {
  const load = await statsFixture();
  clock(t);
  ({ statsPage: statsPage_ } = await import("../src/stats-page.js"));
  const real = await load(30);
  const html = await statsHtml(real);
  // popisek najetím a šířka pruhu odpovídají datům (nejvyšší = 100 %, polovina = 50 %)
  assert.match(html, /data-tip="Praha 10\n2 havárie\nz toho s omezením dodávky: 2">\n  <span class="hl">Praha 10<\/span>\n  <span class="ht"><span class="hb hav" style="width:100\.0%"><\/span><\/span>\n  <span class="hv">2<\/span><\/div>/);
  assert.match(html, /data-tip="Praha 4\n1 havárie\nz toho s omezením dodávky: 0">\n  <span class="hl">Praha 4<\/span>\n  <span class="ht"><span class="hb hav" style="width:50\.0%">/);
  assert.match(html, /data-tip="Lipová\n2 výluky">\n  <span class="hl">Lipová<\/span>\n  <span class="ht"><span class="hb vyl" style="width:100\.0%">/);
  assert.match(html, /data-tip="Dlouhá\n1 výluka">/);
  assert.match(html, /<div class="col" tabindex="0" data-tip="8:00–8:59\nHavárie: 1\nNeplánované výluky: 1"><div class="cbars"><span class="cb hav" style="height:100\.0%"><\/span><span class="cb vyl" style="height:100\.0%"><\/span><\/div><\/div>/);
  assert.match(html, /<div class="col" tabindex="0" data-tip="9:00–9:59\nHavárie: 0\nNeplánované výluky: 0"><div class="cbars"><span class="cb hav" style="height:0%"><\/span><span class="cb vyl" style="height:0%"><\/span>/);
  assert.match(html, /<div class="col" tabindex="0" data-tip="úterý\nHavárie: 1\nNeplánované výluky: 0">/);
  assert.match(html, /<div class="col" tabindex="0" data-tip="29\. 12\.\nHavárie: 1">/);
  // osa: nejvyšší hodnota 1 → popisky 1 a 0, bez půlky (0,5 není celé číslo); popisky hodin po třech
  assert.match(html, /<span class="gl" style="bottom:100%"><i>1<\/i><\/span><span class="gl base" style="bottom:0"><i>0<\/i><\/span><div class="col"/);
  assert.match(html, /<div class="xaxis" style="--n:24"><span>0<\/span><span><\/span><span><\/span><span>3<\/span><span><\/span><span><\/span><span>6<\/span>/);
  assert.match(html, /<div class="xaxis" style="--n:7"><span>po<\/span><span>út<\/span><span>st<\/span>/);
  // trend po dnech: 11 dní, štítek každý 2. (ceil(11/6)), popisek „29. 12.“
  assert.match(html, /<div class="xaxis" style="--n:11"><span>20\. 12\.<\/span><span><\/span><span>22\. 12\.<\/span>/);
  // dlaždice služeb: poměr poruch a plánovaných, „teď“ jen když něco běží
  assert.match(html, /<i class="f" style="width:75\.0%"><\/i><i class="p" style="width:25\.0%"><\/i>/); // voda: 3 poruchy, 1 plánovaná
  assert.match(html, /<i class="f" style="width:0\.0%"><\/i><i class="p" style="width:100\.0%"><\/i>/); // elektřina: jen plánované
  assert.match(html, /<span class="now" title="právě probíhá">teď 2<\/span>/);
  assert.equal((html.match(/class="now"/g) || []).length, 2); // voda a teplo, ne elektřina
  assert.match(html, /<div class="kpi-n"><span title="Zdroje elektřiny dávají veřejně jen plánované odstávky\.">poruchy zatím nesledujeme<\/span>/);

  // skloňování v popiscích: 1 / 2–4 / 5+ (cs) a 1 / jinak (en)
  const mc = (nums) => nums.map((n, i) => ({ nazev: `MC${i}`, havarie: n, omezeni: 0 }));
  const counts = { ...real, mestskeCasti: mc([1, 2, 4, 5, 11, 21]), uliceVyluk: [1, 2, 4, 5].map((n, i) => ({ nazev: `U${i}`, vyluky: n })) };
  const cs = await statsHtml(counts);
  assert.deepEqual([...cs.matchAll(/data-tip="MC\d\n([^\n]*)\n/g)].map((m) => m[1]), ["1 havárie", "2 havárie", "4 havárie", "5 havárií", "11 havárií", "21 havárií"]);
  assert.deepEqual([...cs.matchAll(/data-tip="U\d\n([^"]*)">/g)].map((m) => m[1]), ["1 výluka", "2 výluky", "4 výluky", "5 výluk"]);
  const en = await statsHtml(counts, "en");
  assert.deepEqual([...en.matchAll(/data-tip="MC\d\n([^\n]*)\n/g)].map((m) => m[1]), ["1 incident", "2 incidents", "4 incidents", "5 incidents", "11 incidents", "21 incidents"]);
  assert.deepEqual([...en.matchAll(/data-tip="U\d\n([^"]*)">/g)].map((m) => m[1]), ["1 shutdown", "2 shutdowns", "4 shutdowns", "5 shutdowns"]);
  // přes 10 řádků: zbytek pod rozbalovacím „Dalších N“
  const many = { ...real, mestskeCasti: mc(Array.from({ length: 13 }, (_, i) => 13 - i)) };
  const m13 = await statsHtml(many);
  assert.match(m13, /<summary>Dalších 3<\/summary><div class="hbars">(?:<div class="hrow"[^>]*>[\s\S]*?<\/div>){3}<\/div><\/details>/);
  assert.match(m13, /data-tip="MC10\n3 havárie\n/);
  assert.equal((await statsHtml(many, "en")).includes("<summary>3 more</summary>"), true);
  const m10 = await statsHtml({ ...real, mestskeCasti: mc(Array.from({ length: 10 }, (_, i) => 10 - i)) });
  assert.doesNotMatch(m10, /<summary>Dalších/);
  const none = await statsHtml({ ...real, mestskeCasti: [], castiObce: [], ulice: [], uliceVyluk: [] });
  assert.equal((none.match(/<p class="muted">Zatím žádná data\.<\/p>/g) || []).length, 4);
  assert.equal((await statsHtml({ ...real, mestskeCasti: [] }, "en")).includes('<p class="muted">No data yet.</p>'), true);

  // osa grafu se zaokrouhluje nahoru na „hezké“ číslo; půlka jen když je celá
  const slots = (vals) => ({ ...real, hodiny: real.hodiny.map((h, i) => ({ ...h, havarie: vals[i] || 0, vyluky: 0 })) });
  const axis = async (v) => {
    const h = await statsHtml(slots([v]));
    const m = /<div class="chart"><h3>Hodina začátku[\s\S]*?<div class="plot"[^>]*>(<span class="gl"[\s\S]*?)<div class="col"/.exec(h)[1];
    return [...m.matchAll(/<i>([^<]*)<\/i>/g)].map((x) => x[1].replace(/\s/g, " "));
  };
  assert.deepEqual(await axis(1), ["1", "0"]);
  assert.deepEqual(await axis(2), ["2", "1", "0"]);
  assert.deepEqual(await axis(5), ["5", "0"]);
  assert.deepEqual(await axis(6), ["6", "3", "0"]);
  assert.deepEqual(await axis(7), ["8", "4", "0"]);
  assert.deepEqual(await axis(9), ["10", "5", "0"]);
  assert.deepEqual(await axis(11), ["20", "10", "0"]);
  assert.deepEqual(await axis(61), ["80", "40", "0"]);
  assert.deepEqual(await axis(1500), ["2 000", "1 000", "0"]); // mezera tisíců je v HTML pevná
  // sloupec s malou hodnotou má aspoň 2 % výšky, nulový 0 %
  const tiny = await statsHtml(slots([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100]));
  assert.match(tiny, /data-tip="0:00–0:59\nHavárie: 1\nNeplánované výluky: 0"><div class="cbars"><span class="cb hav" style="height:2\.0%"><\/span><span class="cb vyl" style="height:0%">/);
  assert.match(tiny, /data-tip="23:00–23:59\nHavárie: 100\nNeplánované výluky: 0"><div class="cbars"><span class="cb hav" style="height:100\.0%">/);
  // bez jediné nenulové hodnoty: místo grafu vysvětlení
  const flat = await statsHtml({ ...real, hodiny: real.hodiny.map((h) => ({ ...h, havarie: 0, vyluky: 0 })), dny: real.dny.map((d) => ({ ...d, havarie: 0, vyluky: 0 })) });
  assert.equal((flat.match(/Zatím málo dat\. Graf se plní, jak přibývají nové havárie a výluky \(ty, které už trvaly při spuštění sběru, se do času začátku nepočítají\)\./g) || []).length, 2); // hodiny a dny (trend má data)
  assert.doesNotMatch(flat, /<div class="legend-row">/);
  assert.equal((await statsHtml({ ...real, poDnech: [] })).includes('<h3>Nové havárie po dnech</h3><p class="muted">Zatím žádná data.</p>'), true);
  noJunk(cs);
});

test("statistiky: upozornění na krátkou historii sběru a období", { skip }, async (t) => {
  const load = await statsFixture();
  clock(t);
  ({ statsPage: statsPage_ } = await import("../src/stats-page.js"));
  const real = await load(30);
  const notice = (html) => /<p class="notice">[\s\S]*?<span>([\s\S]*?)<\/span><\/p>/.exec(html)?.[1] ?? null;
  const at = (days) => new Date(Date.parse(NOW) - days * 86400000).toISOString();
  const cs = async (since, dni = 30, lang = "cs") => notice(await statsHtml({ ...real, dni, sbiraniOd: since }, lang));
  assert.equal(await cs(null), "Sběr dat se právě spouští. Statistiky se budou plnit průběžně.");
  assert.equal(await cs(null, 30, "en"), "Data collection is just starting. The statistics will fill in over time.");
  assert.equal(await cs(at(0.2)), "Data sbíráme od 31. 12. 2026, takže zatím pokrývají jen 1 den z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.");
  assert.equal(await cs(at(2)), "Data sbíráme od 29. 12. 2026, takže zatím pokrývají jen 2 dny z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.");
  assert.equal(await cs(at(4)), "Data sbíráme od 27. 12. 2026, takže zatím pokrývají jen 4 dny z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.");
  assert.equal(await cs(at(5)), "Data sbíráme od 26. 12. 2026, takže zatím pokrývají jen 5 dní z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.");
  assert.equal(await cs(at(1), 30, "en"), "We have been collecting data since 30 Dec 2026, so it covers only 1 day of the selected period. Shutdowns from the Veolia map go further back.");
  assert.equal(await cs(at(3), 30, "en"), "We have been collecting data since 28 Dec 2026, so it covers only 3 days of the selected period. Shutdowns from the Veolia map go further back.");
  // sběr trvá přesně tolik dní, kolik je vybrané období (nebo déle): bez upozornění; „vše“ vždy bez upozornění
  assert.equal(await cs(at(30)), null);
  assert.equal(await cs(at(29.9)) === null, false);
  assert.equal(await cs(at(100)), null);
  assert.equal(await cs(at(11), 3650), null);
  assert.equal(await cs(at(11), 365), "Data sbíráme od 20. 12. 2026, takže zatím pokrývají jen 11 dní z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.");
  assert.equal(await cs(at(11), 7), null);
  // období v přepínači
  for (const [dni, label] of [[7, "7 dní"], [30, "30 dní"], [90, "90 dní"], [365, "rok"], [3650, "vše"]]) {
    const h = await statsHtml({ ...real, dni });
    assert.match(h, new RegExp(`<span class="on" aria-current="page">${label}</span>`));
    assert.match(h, new RegExp(`<a href="/api/stats\\?dni=${dni}">/api/stats\\?dni=${dni}</a>`));
  }
});

test("electricityTeaser: spotřeba, vývoz/dovoz podle znaménka, odkaz podle jazyka", async () => {
  const { electricityTeaser } = await import("../src/stats-page.js");
  assert.equal(electricityTeaser(null), "");
  assert.equal(electricityTeaser(undefined, "en"), "");
  const nb = "\u00a0";
  const sum = (h) => plain(h);
  assert.equal(sum(electricityTeaser({ load: 7234.4, netFlows: 1520.6 })), "Elektřina v Česku teď Spotřeba 7 234 MW · vývoz 1 521 MW Výroba podle zdrojů a toky přes hranice →⟦/elektrina⟧");
  assert.equal(sum(electricityTeaser({ load: 7234.4, netFlows: -310.2 })), "Elektřina v Česku teď Spotřeba 7 234 MW · dovoz 310 MW Výroba podle zdrojů a toky přes hranice →⟦/elektrina⟧");
  assert.equal(sum(electricityTeaser({ load: 7000, netFlows: 0 })), "Elektřina v Česku teď Spotřeba 7 000 MW · vývoz 0 MW Výroba podle zdrojů a toky přes hranice →⟦/elektrina⟧"); // nula se bere jako vývoz
  assert.equal(sum(electricityTeaser({ load: 7000, balance: -50 })), "Elektřina v Česku teď Spotřeba 7 000 MW · dovoz 50 MW Výroba podle zdrojů a toky přes hranice →⟦/elektrina⟧"); // bez netFlows se bere balance
  assert.equal(sum(electricityTeaser({ load: 7000, netFlows: 5, balance: -50 })), "Elektřina v Česku teď Spotřeba 7 000 MW · vývoz 5 MW Výroba podle zdrojů a toky přes hranice →⟦/elektrina⟧");
  const en = electricityTeaser({ load: 7234.4, netFlows: -310.2 }, "en");
  assert.equal(plain(en), "Electricity in Czechia now Load 7,234 MW · imports 310 MW Generation by source and cross-border flows →⟦/en/electricity⟧");
  assert.equal(plain(electricityTeaser({ load: 1, netFlows: 2 }, "en")), "Electricity in Czechia now Load 1 MW · exports 2 MW Generation by source and cross-border flows →⟦/en/electricity⟧");
  assert.match(electricityTeaser({ load: 1234, netFlows: 1 }), new RegExp(`<strong>1${nb}234 MW</strong>`));
});

test("statistiky: souhrn všech služeb – provozovatelé, mediány, mapa, trend a volitelné sekce", { skip }, async (t) => {
  const load = await statsFixture();
  clock(t);
  ({ statsPage: statsPage_ } = await import("../src/stats-page.js"));
  const real = await load(30);
  const all = (over) => ({ ...real.vsechnySluzby, ...over });
  const withAll = (a, lang = "cs") => statsHtml({ ...real, vsechnySluzby: a }, lang);
  // bez souhrnu všech služeb sekce vůbec není
  assert.doesNotMatch(await statsHtml({ ...real, vsechnySluzby: null }), /Voda, proud a teplo v celém Česku|h-cr/);
  // názvy provozovatelů: známé z číselníku, „veolia-…“ → „Veolia …“, neznámé velkými písmeny
  const prov = ["veolia-svas", "veolia-zlin", "vakhb", "neznamy", "veolia-novy"].map((provider, i) => ({ provider, pocet: 9 - i }));
  const h = await withAll(all({ provozovatele: prov }));
  assert.deepEqual([...h.split("<h3>Podle provozovatele</h3>")[1].split("</section>")[0].matchAll(/<span class="hl">([^<]*)<\/span>\n  <span class="ht"><span class="hb vyl"/g)].map((m) => m[1]), ["Středočeské vodárny", "Veolia ZLIN", "VaK Havlíčkův Brod", "NEZNAMY", "Veolia NOVY"]);
  assert.match(h, /data-tip="Středočeské vodárny\n9"/);
  assert.match(h, /data-tip="neznamy\n6"/);
  // medián: bez dat pomlčka, jinak desetinná čárka (cs) / tečka (en)
  assert.match(plain(await withAll(all({ medianTrvaniPoruchHodin: null }))), /Medián trvání poruchy – všechny služby/);
  assert.match(plain(await withAll(all({ medianTrvaniPoruchHodin: 12.5 }))), /Medián trvání poruchy 12,5 h všechny služby/);
  assert.match(plain(await withAll(all({ medianTrvaniPoruchHodin: 12.5 }), "en")), /Median fault duration 12\.5 h all services/);
  // dlaždice: elektřina s poruchami ukáže jejich počet, služba bez dat nuly, „teď“ jen s probíhajícími
  const sl = { voda: { celkem: 7, poruchy: 5, planovane: 2, ted: 0 }, elektrina: { celkem: 3, poruchy: 3, planovane: 0, ted: 2 } };
  const hs = plain(await withAll(all({ sluzby: sl })));
  assert.match(hs, /Voda 7 poruchy 5 plánované 2 ⟦\/odstavky-vody⟧/);
  assert.match(hs, /Elektřina teď 2 3 poruchy 3 plánované 0 ⟦\/vypadky-proudu⟧/);
  assert.match(hs, /Teplo 0 poruchy 0 plánované 0 ⟦\/vypadky-tepla⟧/);
  assert.doesNotMatch(hs, /poruchy zatím nesledujeme/);
  const hsEn = plain(await withAll(all({ sluzby: sl }), "en"));
  assert.match(hsEn, /Water 7 faults 5 planned 2 ⟦\/en\/water-outages⟧ Power now 2 3 faults 3 planned 0 ⟦\/en\/power-outages⟧ Heating 0 faults 0 planned 0/);
  assert.match(await withAll(all({ sluzby: sl })), /<i class="f" style="width:71\.4%"><\/i><i class="p" style="width:28\.6%"><\/i>/);
  assert.match(await withAll(all({ sluzby: {} })), /<i class="f" style="width:0\.0%"><\/i><i class="p" style="width:0\.0%"><\/i>/); // bez poruch i plánovaných se nedělí nulou
  assert.doesNotMatch(await withAll(all({ sluzby: {} })), /NaN/);
  // mapa: JSON do skriptu bez „<“, nejvýš 500 míst
  const pts = Array.from({ length: 600 }, (_, i) => ({ lat: 50 + i / 1000, lon: 14, adresa: i === 0 ? "</script><b>x" : `A${i}`, castObce: null, pocet: 1, omezeni: 0 }));
  const hm = await statsHtml({ ...real, mapa: pts });
  const js = hm.split("var pts=")[1].split(";\n  if(!window.L)")[0];
  assert.equal(JSON.parse(js.replace(/\\u003c/g, "<")).length, 500);
  assert.match(js, /^\[\{"lat":50,"lon":14,"adresa":"\\u003c\/script>\\u003cb>x"/);
  assert.equal(hm.includes("</script><b>x"), false);
  assert.match(hm, /"× havárie, s omezením "/);
  assert.match(await statsHtml({ ...real, mapa: pts }, "en"), /"× incident, affecting supply "/);
  // trend po dnech: jen posledních 120 dní, štítek každý ceil(120/6) = 20. sloupec
  const days = Array.from({ length: 130 }, (_, i) => ({ datum: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), havarie: i % 3, omezeni: 0 }));
  const ht = await statsHtml({ ...real, poDnech: days });
  const tr = ht.split("<h3>Nové havárie po dnech</h3>")[1].split("</section>")[0];
  assert.equal((tr.match(/<tr><td>2026-/g) || []).length, 120);
  assert.match(tr, /<tr><td>2026-01-11<\/td>/);
  assert.doesNotMatch(tr, /<td>2026-01-10<\/td>/);
  assert.match(tr, /<div class="xaxis" style="--n:120"><span>11\. 1\.<\/span>(?:<span><\/span>){19}<span>31\. 1\.<\/span>/);
  // medián havárií s omezením: bez dat pomlčka, cs čárka, en tečka
  const med = (v, lang) => plain(`<x ${/<div class="kpi"><div class="kpi-l">Medián trvání<\/div>[\s\S]*?<\/div><\/div>/.exec(v)?.[0] ?? /<div class="kpi"><div class="kpi-l">Median duration<\/div>[\s\S]*?<\/div><\/div>/.exec(v)[0]}`);
  assert.equal(med(await statsHtml({ ...real, souhrn: { ...real.souhrn, medianTrvaniHodin: null } })), "Medián trvání – havárie s omezením");
  assert.equal(med(await statsHtml({ ...real, souhrn: { ...real.souhrn, medianTrvaniHodin: 2.5 } })), "Medián trvání 2,5 h havárie s omezením");
  assert.equal(med(await statsHtml({ ...real, souhrn: { ...real.souhrn, medianTrvaniHodin: 2.5 } }, "en")), "Median duration 2.5 h incidents affecting supply");
  assert.equal(med(await statsHtml({ ...real, souhrn: { ...real.souhrn, medianTrvaniHodin: 0 } })), "Medián trvání 0 h havárie s omezením");
  // volitelné sekce: elektřina teď, ceny OTE a zásobníky plynu se vykreslí jen s daty
  const bare = await statsHtml(real);
  assert.doesNotMatch(bare, /Elektřina v Česku teď|Elektřina zítra|Elektřina dnes|Zásobníky plynu/);
  const full = await statsHtml(real, "cs", { el: { load: 7000, netFlows: -100 }, ote: { day: "2026-12-31", tomorrow: false, prices: Array.from({ length: 24 }, (_, i) => 100 + i) }, gas: { full: 57.35, date: "2026-12-30", weekAgoFull: 60, lastYearFull: 70, consumptionFull: 20 } });
  assert.match(plain(full), /Elektřina v Česku teď Spotřeba 7 000 MW · dovoz 100 MW/);
  assert.match(plain(full), /Elektřina dnes: ceny po hodinách/);
  assert.match(plain(full), /Zásobníky plynu v Česku/);
  assert.match(full, /<h2 id="h-cr">/);
  assert.ok(full.indexOf('id="h-cr"') < full.indexOf('id="h-ote"') && full.indexOf('id="h-ote"') < full.indexOf('id="h-el"') && full.indexOf('id="h-el"') < full.indexOf('id="h-gas"') && full.indexOf('id="h-gas"') < full.indexOf('id="h-pv"'));
  const fullEn = await statsHtml(real, "en", { ote: { day: "2026-12-31", tomorrow: true, prices: Array.from({ length: 24 }, (_, i) => 100 + i) } });
  assert.match(plain(fullEn), /Electricity tomorrow: cheapest hours/);
  noJunk(full);
});

test("stránka obce: výstrahy ČHMÚ podle kraje obce (Praha podle názvu, ostatní podle polohy)", { skip }, async (t) => {
  const d = await fixture();
  clock(t);
  const { parseCap } = await import("../src/chmu-alerts.js");
  const { loadTowns, townRows, townPage } = await import("../src/towns.js");
  const info = (event, area, level, desc) => `<info><language>cs</language><event>${event}</event><onset>2026-12-31T08:00:00+01:00</onset><expires>2027-01-01T12:00:00+01:00</expires><parameter><valueName>awareness_level</valueName><value>3; ${level}; Severe</value></parameter><area><areaDesc>${area}</areaDesc></area><description>${desc}</description></info>`;
  const cap = `<alert>${info("Silný vítr", "Hlavní město Praha", "orange", "Vítr v Praze.")}${info("Náledí", "Jihomoravský kraj (Brno-venkov, Blansko)", "yellow", "Náledí na jihu Moravy.")}${info("Silný vítr", "Zlínský kraj", "red", "Vítr ve Zlíně.")}</alert>`;
  const chmu = parseCap(cap, new Date(NOW));
  assert.equal(chmu.length, 3);
  const towns = await loadTowns(d);
  const page = async (slug, obec, lang = "cs") => plain((await townPage({ origin: ORIGIN, lang, town: towns.find((x) => x.slug === slug), rows: await townRows(d, obec), towns, chmu }).text()).split('<section class="card chmu"')[1]?.split("</section>")[0] ?? "");
  const praha = await page("praha", "Praha");
  const foot = " Počasí může způsobit výpadky proudu nebo poruchy vodovodu. Zdroj: ČHMÚ⟦https://vystrahy-cr.chmi.cz/⟧.";
  assert.equal(praha, 'aria-label="Výstrahy ČHMÚ"> Výstraha ČHMÚ v kraji Silný vítr vysoké nebezpečí · do 1. 1. 12:00 · celý kraj Vítr v Praze.' + foot);
  assert.match(praha, /celý kraj/);
  const brno = await page("brno", "Brno");
  assert.equal(brno, 'aria-label="Výstrahy ČHMÚ"> Výstraha ČHMÚ v kraji Náledí nízké nebezpečí · do 1. 1. 12:00 · platí pro Blansko, Brno-venkov Náledí na jihu Moravy.' + foot);
  const zlin = await page("zlin", "Zlín");
  assert.equal(zlin, 'aria-label="Výstrahy ČHMÚ"> Výstraha ČHMÚ v kraji Silný vítr extrémní nebezpečí · do 1. 1. 12:00 · celý kraj (Zlínský kraj) Vítr ve Zlíně.' + foot);
  const zen = await page("zlin", "Zlín", "en");
  assert.match(zen, /^aria-label="CHMI weather warnings"> CHMI weather warning in the region Silný vítr extreme danger · until 1\/1 12:00 · whole region \(Zlín Region\) Vítr ve Zlíně\. Weather may cause power or water outages\. Source: ČHMÚ⟦https:\/\/vystrahy-cr\.chmi\.cz\/⟧\.$/);
  // plzeňský kraj bez výstrahy: bez sekce
  assert.equal(await page("plzen", "Plzeň"), "");
});

test("třídění obcí a měst na stránce služby: aktivní, pak počet, pak abeceda; obec bez slugu se vynechá", { skip }, async (t) => {
  clock(t);
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { loadTowns, utilityRows, utilityPage } = await import("../src/towns.js");
  const w = (uid, obec, over = {}) => out(uid, { provider: "vas", status: "planovana", kind: "planovana", obec, place: `${uid} · ${obec}`, streets: [], addressesCount: 0, start: "2027-01-10T08:00", endEst: "2027-01-10T12:00", ...over });
  const old = (uid, obec) => w(uid, obec, { status: "probiha", kind: "porucha", start: "2026-12-01T08:00", endEst: null });
  await recordOutages(d, [w("a:1", "Zlín"), w("a:2", "Zlín"), w("a:3", "Brno"), w("a:4", "Aš"), old("o:1", "Brno"), old("c:1", "Cheb"), old("c:2", "Cheb"), old("c:3", "Cheb"), old("k:1", "Děčín"), w("x:1", "??")], { now: new Date("2026-12-02T09:00:00Z") });
  // starší poruchy skončily
  await recordOutages(d, [w("a:1", "Zlín"), w("a:2", "Zlín"), w("a:3", "Brno"), w("a:4", "Aš"), w("x:1", "??")], { now: new Date("2026-12-03T09:00:00Z"), providers: ["vas"] });
  assert.deepEqual(await loadTowns(d), [
    { obec: "Zlín", slug: "zlin", n: 2, active: 2, util: { voda: 2 } },
    { obec: "Brno", slug: "brno", n: 2, active: 1, util: { voda: 2 } },
    { obec: "Aš", slug: "as", n: 1, active: 1, util: { voda: 1 } },
    { obec: "Cheb", slug: "cheb", n: 3, active: 0, util: { voda: 3 } },
    { obec: "Děčín", slug: "decin", n: 1, active: 0, util: { voda: 1 } },
  ]);
  const html = await utilityPage({ origin: ORIGIN, utility: "voda", rows: (await utilityRows(d, "voda", new Date(NOW))).filter((r) => r.obec !== "??") }).text();
  assert.match(plain(html), /Adresa Zkontrolovat adresu Zlín⟦\/obec\/zlin⟧ \(2\) · Aš⟦\/obec\/as⟧ \(1\) · Brno⟦\/obec\/brno⟧ \(1\) Probíhá teď/);
});

test("stránka obce: kraj se určí z polohy prvního výpadku, který ji má (obec není sídlo ORP)", { skip }, async (t) => {
  clock(t);
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { loadTowns, townRows, townPage } = await import("../src/towns.js");
  const w = (uid, over) => out(uid, { obec: "Nová Lhota", place: `${uid} · Nová Lhota`, streets: [], addressesCount: 0, ...over });
  // novější výpadek bez polohy je v seznamu první, poloha (Brno) je až u staršího
  await recordOutages(d, [w("n:1", { start: "2026-12-30T10:00" }), w("n:2", { start: "2026-12-29T10:00", lat: 49.2, lon: 16.6 })], { now: new Date("2026-12-30T11:00:00Z") });
  const rows = await townRows(d, "Nová Lhota");
  assert.deepEqual(rows.map((r) => [r.uid, r.lat]), [["n:1", null], ["n:2", 49.2]]);
  const towns = await loadTowns(d);
  const html = await townPage({ origin: ORIGIN, town: towns[0], rows, towns }).text();
  assert.deepEqual(ld(html).find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => i.name), ["Mapa", "Jihomoravský kraj", "Nová Lhota"]);
  // bez jakékoli polohy a mimo seznam ORP: drobečky přes „Obce“
  const bez = await townPage({ origin: ORIGIN, town: towns[0], rows: rows.map((r) => ({ ...r, lat: null, lon: null })), towns }).text();
  assert.deepEqual(ld(bez).find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => i.name), ["Mapa", "Obce", "Nová Lhota"]);
});

test("zásobníky plynu a ceny OTE na /statistiky: změny, loňský zásobník, shodné maximum, hlavička jazyka", { skip }, async (t) => {
  const load = await statsFixture();
  clock(t);
  const { gasSection, otePricesSection } = await import("../src/stats-page.js");
  ({ statsPage: statsPage_ } = await import("../src/stats-page.js"));
  const gas = { full: 57.35, date: "2026-12-30", weekAgoFull: 57.35, lastYearFull: 57.35, consumptionFull: 21.04 };
  const g = (over, lang = "cs") => plain(gasSection({ ...gas, ...over }, lang));
  // změna za týden a proti loňsku: žádná změna bez znaménka, růst „+“, pokles „−“
  assert.match(g({}), /za týden 0,0 p\. b\. · proti loňsku 0,0 p\. b\. · zásoba na 21,0 % roční spotřeby ČR/);
  assert.match(g({ weekAgoFull: 55.05, lastYearFull: 60.05 }), /za týden \+2,3 p\. b\. · proti loňsku −2,7 p\. b\./);
  assert.match(g({ weekAgoFull: 55.05, lastYearFull: 60.05 }, "en"), /in a week \+2\.3 pp · vs\. last year −2\.7 pp · stock equals 21\.0 % of annual Czech consumption/);
  assert.match(g({ weekAgoFull: null, lastYearFull: null, consumptionFull: null }), /Teď 57,4 % 30\. 12\. 2026 cíl EU: 90 % na začátku zimy/);
  assert.equal(gasSection({ full: "57" }), "");
  assert.equal(gasSection({}), "");
  // loňský zásobník je ztlumený a popsaný „stejný den“, letošní ne
  const html = gasSection(gas, "cs");
  assert.match(html, /<figure class="gas-fig">[\s\S]*?<span class="gas-cap">Teď<\/span>/);
  assert.match(html, /<figure class="gas-fig gas-ly">[\s\S]*?style="fill:var\(--muted\)" opacity="\.75"[\s\S]*?<span class="gas-cap">Loni<\/span><strong>57,4 %<\/strong><span class="gas-sub">stejný den<\/span>/);
  assert.match(html, /<figure class="gas-fig">[\s\S]*?style="fill:var\(--accent\)" opacity="\.9"/);
  assert.equal((html.match(/<figure/g) || []).length, 2);
  assert.equal((gasSection({ ...gas, lastYearFull: null }, "cs").match(/<figure/g) || []).length, 1);
  assert.match(gasSection(gas, "en"), /<span class="gas-cap">Last year<\/span><strong>57\.4 %<\/strong><span class="gas-sub">same day<\/span>/);
  assert.match(gasSection(gas, "en"), /30 Dec 2026/);

  // OTE: při shodném maximu platí první hodina; nejlevnější také první
  const prices = Array.from({ length: 24 }, (_, i) => 100 + 2 * i);
  prices[3] = 300;
  prices[7] = 300;
  prices[10] = 20;
  prices[12] = 20;
  const ote = plain(otePricesSection({ day: "2026-12-31", tomorrow: false, prices }, "cs"));
  assert.match(ote, /31\. 12\. 2026: nejlevněji 10–11 h \(20 €\/MWh\) · nejdráž 3–4 h \(300 €\/MWh\)/);
  const hi = otePricesSection({ day: "2026-12-31", tomorrow: false, prices }, "cs");
  assert.deepEqual([...hi.matchAll(/<i class="(hi|lo|)" style="height:\d+%" title="(\d+–\d+ h)/g)].filter((m) => m[1]).map((m) => `${m[1]} ${m[2]}`), ["lo 0–1 h", "lo 1–2 h", "lo 2–3 h", "hi 3–4 h", "lo 4–5 h", "lo 10–11 h", "lo 12–13 h"]);

  // hlavička stránky odkazuje na druhou jazykovou verzi té samé stránky
  const real = await load(30);
  const cs = await statsHtml(real);
  assert.match(cs, /<a href="\/en\/statistics" hreflang="en" lang="en">EN<\/a>/);
  assert.match(cs, /<a href="\/statistiky"[^>]*aria-current="page"[^>]*>Statistiky<\/a>/);
  const en = await statsHtml(real, "en");
  assert.match(en, /<a href="\/statistiky" hreflang="cs" lang="cs">CS<\/a>/);
  // popisek obce v souhrnu: součty podle služeb; chybějící služba je 0, ne NaN
  assert.match(cs, /data-tip="Plzeň\nvoda: 0 · proud: 0 · teplo: 1"/);
  assert.match(cs, /data-tip="Kladno\nvoda: 2 · proud: 0 · teplo: 0"/);
  const partial = await statsHtml({ ...real, vsechnySluzby: { ...real.vsechnySluzby, obce: [{ nazev: "Úvaly", celkem: 3, voda: 3 }] } }, "en");
  assert.match(partial, /data-tip="Úvaly\nwater: 3 · power: 0 · heating: 0"/);
  assert.doesNotMatch(partial, /NaN|undefined/);
});

test("stránka kraje: obce seřazené podle počtu výpadků, při shodě podle abecedy", { skip }, async (t) => {
  clock(t);
  const d = await memoryD1();
  const { recordOutages } = await import("../src/outages.js");
  const { regionRows, regionPage } = await import("../src/towns.js");
  const { KRAJ_BY_SLUG } = await import("../src/kraje.js");
  const w = (uid, obec) => out(uid, { provider: "vas", status: "planovana", kind: "planovana", obec, place: `${uid} · ${obec}`, streets: [], addressesCount: 0, start: "2027-01-10T08:00", endEst: "2027-01-10T12:00" });
  await recordOutages(d, [w("a:1", "Znojmo"), w("a:2", "Znojmo"), w("a:3", "Brno"), w("a:4", "Blansko"), w("a:5", "Znojmo"), w("a:6", "Brno")], { now: new Date("2026-12-30T09:00:00Z") });
  const html = await regionPage({ origin: ORIGIN, kraj: KRAJ_BY_SLUG.get("jihomoravsky-kraj"), rows: await regionRows(d, new Date(NOW)) }).text();
  assert.equal(sections(html)["Jihomoravský kraj: teď žádný hlášený výpadek"], "Jihomoravský kraj: teď žádný hlášený výpadek Plánováno: 6 (voda 6). Neoficiální přehled z dat provozovatelů; kraj určujeme podle polohy výpadku. Adresa Zkontrolovat adresu Znojmo⟦/obec/znojmo⟧ (3) · Brno⟦/obec/brno⟧ (2) · Blansko⟦/obec/blansko⟧ (1)");
});

test("přehled týdne: délka ve dnech v seznamu v 1. pádě („3 dny“, „5 dní“), po „do“ ve 2. pádě", async () => {
  const { digestFacts } = await import("../src/digest.js");
  const row = (obec, start, end) => ({ obec, start, ended_at: end, status: "ukoncena", kind: "porucha", utility: "voda" });
  const rows = [row("Bílá", "2026-12-28T08:00", "2026-12-31T07:00:00Z"), row("Most", "2026-12-28T08:00", "2027-01-02T07:00:00Z"), row("Žatec", "2026-12-28T08:00", "2026-12-30T07:00:00Z")];
  const facts = digestFacts("cs", 2026, 53, rows, null, false);
  assert.match(facts, /Nejdelší neplánované výpadky: Most \(5 dní\); Bílá \(3 dny\); Žatec \(2 dny\)\./);
  assert.match(facts, /skončila do 3 dní\./);
  assert.match(digestFacts("en", 2026, 53, rows, null, false), /Most \(5 days\); Bílá \(3 days\); Žatec \(2 days\)/);
});
