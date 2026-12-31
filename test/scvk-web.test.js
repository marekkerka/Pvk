// SčVK z webu jako záloha za nedostupnou mapu uap.scvk.cz (kontrola 31. 12.): parser, detail s ulicí, sloučení
// s mapou po jejím návratu a jedno upozornění na plánovanou odstávku i při přechodu web -> mapa.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.fetch = async () => new Response("{}", { status: 503 });

const S = await import("../src/sources.js");
const { mergeDuplicates } = await import("../src/data.js");
const { diffStates } = await import("../src/notify.js");
const fx = (f) => fs.readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");

test("SčVK web: havárie z plného seznamu – přesné položky", () => {
  const list = S.parseScvkWeb(fx("scvk-hav.html"), "2026-12-31T08:30", S.SCVK_WEB_URLS[0]);
  assert.deepEqual(
    list.map((o) => [o.uid, o.kind, o.status, o.start, o.endEst, o.place, o.obec, o.castObce, o.geoQuery, o.sourceUrl]),
    [
      ["scvkweb:7541", "porucha", "probiha", "2026-12-31T08:00", "2026-12-31T12:00", "Postoloprty", "Postoloprty", null, "Postoloprty", "https://www.scvk.cz/udalosti/havarie/okres-louny-obec-postoloprty-cast-obce-postoloprty-7541"],
      ["scvkweb:7542", "porucha", "probiha", "2026-12-31T08:15", "2026-12-31T12:15", "Liberec – Liberec XXV-Vesec", "Liberec", "Liberec XXV-Vesec", "Liberec XXV-Vesec, Liberec", "https://www.scvk.cz/udalosti/havarie/okres-liberec-obec-liberec-cast-obce-liberec-xxv-vesec-7542"],
      ["scvkweb:7543", "porucha", "planovana", "2026-12-31T09:00", "2026-12-31T11:00", "Teplice – Teplice, Trnovany", "Teplice", null, "Teplice", "https://www.scvk.cz/udalosti/havarie/okres-teplice-obec-teplice-cast-obce-teplice-trnovany-7543"],
      ["scvkweb:7544", "porucha", "planovana", "2026-12-31T09:00", "2026-12-31T13:00", "Skalice u České Lípy", "Skalice u České Lípy", null, "Skalice u České Lípy", "https://www.scvk.cz/udalosti/havarie/okres-ceska-lipa-obec-skalice-u-ceske-lipy-cast-obce-skalice-u-ceske-lipy-7544"],
    ],
  );
  const o = list[0];
  assert.equal(o.provider, "scvk");
  assert.equal(o.src, "scvkweb");
  assert.equal(o.utility, "voda");
  assert.equal(o.company, "Severočeské vodovody a kanalizace");
  assert.deepEqual(o.streets, []);
  assert.match(o.description, /^Z důvodu opravy provozní havárie na vodovodním zařízení bude dne 31\.12\.2026 od 08:00 hod do 31\.1$/);
  // okres Louny -> hledání kolem středu okresu do 30 km
  assert.deepEqual([o.geoNear, o.geoMaxKm], [[50.35, 13.8], 30]);
});

test("SčVK web: skončené se vynechají (konec přesně teď už ne)", () => {
  const at = (now) => S.parseScvkWeb(fx("scvk-hav.html"), now).map((o) => o.uid);
  assert.deepEqual(at("2026-12-31T11:59"), ["scvkweb:7541", "scvkweb:7542", "scvkweb:7544"]);
  assert.deepEqual(at("2026-12-31T12:00"), ["scvkweb:7542", "scvkweb:7544"]);
  assert.deepEqual(at("2026-12-31T13:00"), []);
});

test("SčVK web: plánované odstávky – druh, části obce, okres pro hledání", () => {
  const list = S.parseScvkWeb(fx("scvk-plan.html"), "2026-12-31T10:00", S.SCVK_WEB_URLS[1]);
  assert.deepEqual(
    list.map((o) => [o.uid, o.kind, o.status, o.start, o.endEst, o.place, o.castObce, o.geoQuery]),
    [
      ["scvkweb:7478", "planovana", "planovana", "2027-01-05T08:00", "2027-01-05T11:00", "Malé Březno", null, "Malé Březno"],
      ["scvkweb:7535", "planovana", "planovana", "2027-01-14T08:00", "2027-01-14T12:00", "Hlavice – Hlavice, Lesnovek, Vápno", null, "Hlavice"],
      ["scvkweb:7534", "planovana", "planovana", "2027-01-18T08:00", "2027-01-18T12:00", "Vlastibořice – Jivina, Vlastibořice", null, "Vlastibořice"],
      ["scvkweb:7536", "planovana", "planovana", "2027-01-20T08:00", "2027-01-20T12:00", "Bílá – Chvalčovice, Hradčany", null, "Bílá"],
      ["scvkweb:7537", "planovana", "planovana", "2027-01-21T08:00", "2027-01-21T12:00", "Bílá – Letařovice", "Letařovice", "Letařovice, Bílá"],
      ["scvkweb:7538", "planovana", "planovana", "2027-01-22T08:00", "2027-01-22T12:00", "Bílá – Vlčetín", "Vlčetín", "Vlčetín, Bílá"],
    ],
  );
  // Malé Březno je v okrese Most i Ústí n. L. – hledá se kolem okresu Most
  assert.deepEqual(list[0].geoNear, [50.5, 13.64]);
  assert.deepEqual(list[1].geoNear, [50.77, 15.05]);
});

test("SčVK web: úvodní stránka má jiné značky (div + odkaz) – stejný výsledek", () => {
  const html = `<div class="component__item event-list-item is-accident" title="Okres Louny, obec Postoloprty, část obce Postoloprty">
    <a href="/udalosti/havarie/okres-louny-obec-postoloprty-cast-obce-postoloprty-7541">
      <h3 class="is-label">Okres Louny, obec Postoloprty, část obce Postoloprty</h3>
      <div class="is-info">Zveřejněno: 30.12.2026 13:40</div>
      <div class="is-info"><span>31.12.2026 08:00 - 31.12.2026 12:00</span></div>
      <div class="is-text"><p>Z důvodu opravy provozní havárie…</div></a></div>
    <a class="btn is-arrow" href="/vodovody-a-kanalizace/odstavky-a-havarie/havarie/">Zobrazit všechny havárie</a>
    <a class="inline-icon" href="/res/archive/089/009417.xlsx"><span>Seznam dotčených odběrných míst</span></a>`;
  const [o, ...rest] = S.parseScvkWeb(html, "2026-12-31T09:00");
  assert.equal(rest.length, 0);
  assert.deepEqual([o.uid, o.kind, o.start, o.endEst, o.place, o.description], ["scvkweb:7541", "porucha", "2026-12-31T08:00", "2026-12-31T12:00", "Postoloprty", "Z důvodu opravy provozní havárie"]);
});

test("SčVK web: místo z nadpisu", () => {
  assert.deepEqual(S.scvkPlace("Okres Teplice, obec Teplice, část obce Teplice, Trnovany"), { obec: "Teplice", casti: ["Teplice", "Trnovany"], okres: "Teplice" });
  assert.deepEqual(S.scvkPlace("Okres Louny, obec Postoloprty, část obce Postoloprty"), { obec: "Postoloprty", casti: [], okres: "Louny" });
  assert.deepEqual(S.scvkPlace("Okres Most, obec Malé Březno"), { obec: "Malé Březno", casti: [], okres: "Most" });
  assert.deepEqual(S.scvkPlace("obec Bílá, část obce Vlčetín"), { obec: "Bílá", casti: ["Vlčetín"], okres: null });
  assert.deepEqual(S.scvkPlace("Havárie vodovodu"), { obec: null, casti: [], okres: null });
  // bez obce nebo bez data se položka vynechá
  const bad = `<a href="/udalosti/havarie/x-1"><h3>Havárie</h3><span>31.12.2026 08:00 - 31.12.2026 12:00</span></a><a href="/udalosti/havarie/x-2"><h3>Okres Most, obec Most</h3><span>brzy</span></a>`;
  assert.deepEqual(S.parseScvkWeb(bad, "2026-12-31T09:00"), []);
  // bez konce platí dál
  const open = `<a href="/udalosti/havarie/okres-most-obec-most-9"><h3>Okres Most, obec Most</h3><span>31.12.2026 08:00</span></a>`;
  assert.deepEqual(S.parseScvkWeb(open, "2027-01-03T09:00").map((o) => [o.uid, o.endEst]), [["scvkweb:9", null]]);
});

test("SčVK web: ulice z detailu", () => {
  assert.deepEqual(S.scvkStreets(fx("scvk-detail.html")), ["Jiráskovo náměstí"]);
  assert.deepEqual(S.scvkStreets("<p>Upřesnění místa: v ulicích Husova a Školní.</p>"), ["Husova", "Školní"]);
  assert.deepEqual(S.scvkStreets("<p>Upřesnění místa: Pražská, Dlouhá.</p>"), ["Pražská", "Dlouhá"]);
  assert.deepEqual(S.scvkStreets("<p>Náhradní zásobování nebude zajištěno.</p>"), []);
});

test("SčVK web: detail jen pro nové položky, rozpočet, chyba detailu, náhradní zásobování", async () => {
  const mk = () => S.parseScvkWeb(fx("scvk-hav.html"), "2026-12-31T08:30");
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url.slice(-4));
    if (url.endsWith("7543")) throw new Error("timeout");
    if (url.endsWith("7542")) return "<p>Náhradní zásobování bude zajištěno cisternou.</p><p>Upřesnění místa: v ulici Vesecká.</p>";
    return fx("scvk-detail.html");
  };
  const list = await S.scvkDetails(mk(), [], 3, fetcher);
  assert.deepEqual(calls, ["7541", "7542", "7543"]);
  assert.deepEqual(
    list.map((o) => [o.uid, o.streets, o.detailDone ?? false, o.place, o.geoQuery, o.relief]),
    [
      ["scvkweb:7541", ["Jiráskovo náměstí"], true, "Jiráskovo náměstí · Postoloprty", "Jiráskovo náměstí, Postoloprty", null],
      ["scvkweb:7542", ["Vesecká"], true, "Vesecká · Liberec – Liberec XXV-Vesec", "Vesecká, Liberec", { nahradniZasobovani: true }],
      ["scvkweb:7543", [], false, "Teplice – Teplice, Trnovany", "Teplice", null],
      ["scvkweb:7544", [], false, "Skalice u České Lípy", "Skalice u České Lípy", null],
    ],
  );
  // další běh: hotové detaily z minula, stahují se jen zbylé
  calls.length = 0;
  const again = await S.scvkDetails(mk(), list, 4, fetcher);
  assert.deepEqual(calls, ["7543", "7544"]);
  assert.deepEqual(again.map((o) => o.place), ["Jiráskovo náměstí · Postoloprty", "Vesecká · Liberec – Liberec XXV-Vesec", "Teplice – Teplice, Trnovany", "Jiráskovo náměstí · Skalice u České Lípy"]);
  assert.deepEqual(again[1].relief, { nahradniZasobovani: true });
});

test("SčVK web: stránka bez seznamu je chyba zdroje, ne „žádné výpadky“", async () => {
  const orig = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("<html><body>Údržba webu</body></html>", { status: 200, headers: { "content-type": "text/html" } });
    await assert.rejects(S.loadScvkWeb({}), /SčVK: stránka bez seznamu událostí/);
  } finally {
    globalThis.fetch = orig;
  }
  const src = S.SOURCES.find((s) => s.key === "scvkweb");
  assert.deepEqual([src.utility, src.providers, src.every], ["voda", ["scvk"], 10]);
});

test("SčVK web: po návratu mapy se kopie sloučí s událostí SčVK (stejný den, do 3 km)", () => {
  const web = { uid: "scvkweb:7541", src: "scvkweb", provider: "scvk", kind: "porucha", start: "2026-12-31T08:00", endEst: "2026-12-31T12:00", lat: 50.356, lon: 13.703, streets: ["Jiráskovo náměstí"], place: "Jiráskovo náměstí · Postoloprty" };
  const ev = { id: "e1", hlaseni: "h1", zdroj: "SCVK", kind: "porucha", start: "2026-12-31T07:52", end: "2026-12-31T12:30", centroid: [50.358, 13.71], addresses: [{ s: "Jiráskovo náměstí" }] };
  const out = mergeDuplicates({ outages: [web], meta: {} }, [ev]);
  assert.deepEqual(out.outages, []);
  assert.equal(out.merged.length, 1);
  assert.match(out.merged[0].mergedInto, /^veolia:/);
  // jiný den, jiná vodárna nebo daleko -> zůstane
  for (const e of [{ ...ev, start: "2026-12-30T08:00" }, { ...ev, zdroj: "SVAS" }, { ...ev, centroid: [50.45, 13.71] }]) assert.equal(mergeDuplicates({ outages: [web], meta: {} }, [e]).outages.length, 1);
});

test("SčVK web: plánovaná odstávka ohlášená ze zálohy se po návratu mapy neohlásí znovu", () => {
  const sub = { nazev: "Hlavní 1, Bílá", lang: "cs" };
  const prev = { v: 1, running: null, planned: [{ id: "scvkweb:7537", start: "2027-01-21T08:00", end: "2027-01-21T12:00", zdroj: "scvk" }], tankers: [], util: {} };
  const cur = { ...prev, planned: [{ id: "h991", start: "2027-01-21T08:00", end: "2027-01-21T12:00", zdroj: "SCVK" }] };
  assert.deepEqual(diffStates(sub, prev, cur).filter((m) => /Plánovaná výluka/.test(m.title)), []);
  // jiný začátek = nová odstávka
  const other = { ...prev, planned: [{ id: "h992", start: "2027-01-28T08:00", end: "2027-01-28T12:00", zdroj: "SCVK" }] };
  const msgs = diffStates(sub, prev, other).filter((m) => /Plánovaná výluka/.test(m.title));
  assert.equal(msgs.length, 1);
  assert.match(msgs[0].message, /^SčVK plánuje přerušení dodávky/);
  // a ohlášení ze zálohy samotné nese jméno vodárny
  const first = diffStates(sub, { ...prev, planned: [] }, prev).filter((m) => /Plánovaná výluka/.test(m.title));
  assert.match(first[0].message, /^SčVK plánuje přerušení dodávky/);
});
