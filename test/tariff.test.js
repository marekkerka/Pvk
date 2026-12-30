import { test } from "node:test";
import assert from "node:assert/strict";
import { tariffNow, czHoliday, pragueParts, findPre, CEZ_BANDS, tariffPage, tariffStatus } from "../src/tariff-page.js";
import { PRE_HDO } from "../src/hdo-pre.js";

const week = (b) => Array.from({ length: 8 }, () => b);

test("svátky: pevné i Velikonoce", () => {
  assert.ok(czHoliday("2026-12-24"));
  assert.ok(czHoliday("2027-03-26")); // Velký pátek 2027
  assert.ok(czHoliday("2027-03-29")); // Velikonoční pondělí 2027
  assert.ok(!czHoliday("2027-03-30"));
});

test("pražský čas: den v týdnu a minuta (zima UTC+1)", () => {
  const p = pragueParts(Date.parse("2026-12-14T09:30:00Z"));
  assert.deepEqual(p, { ymd: "2026-12-14", dow: 0, min: 630 });
});

test("NT teď a do kdy, přes půlnoc spojené", () => {
  const w = week([[0, 360], [1320, 1440]]); // 22:00–6:00
  const mon = { ymd: "2026-12-14", dow: 0 };
  assert.deepEqual(tariffNow(w, { ...mon, min: 23 * 60 }), { nt: true, until: { day: 1, min: 360 } });
  assert.deepEqual(tariffNow(w, { ...mon, min: 12 * 60 }), { nt: false, until: { day: 0, min: 1320 } });
});

test("svátek bere zvláštní řádek PRE", () => {
  const w = [...Array.from({ length: 7 }, () => [[0, 60]]), [[0, 1440]]];
  assert.equal(tariffNow(w, { ymd: "2026-12-25", dow: 4, min: 600 }).nt, true);
  assert.equal(tariffNow(w, { ymd: "2026-12-18", dow: 4, min: 600 }).nt, false);
});

test("víkendová sazba ČEZ: NT od pátku 12:00", () => {
  const v = CEZ_BANDS.find((g) => g.variants[0].id === "VIKV1").variants[0];
  assert.deepEqual(tariffNow(v.week, { ymd: "2026-12-16", dow: 2, min: 600 }), { nt: false, until: { day: 2, min: 720 } });
  assert.deepEqual(tariffNow(v.week, { ymd: "2026-12-19", dow: 5, min: 600 }), { nt: true, until: { day: 1, min: 1320 } });
});

test("pásma ČEZ přes půlnoc a 20 h u přímotopu", () => {
  const ptv1 = CEZ_BANDS.flatMap((g) => g.variants).find((v) => v.id === "PTV1");
  assert.equal(ptv1.week[0].reduce((a, [f, t]) => a + t - f, 0), 20 * 60);
  assert.deepEqual(ptv1.week[0][0], [0, 540]);
});

test("program PRE: povel podle čísla i označení, 8 nebo 20 h denně", () => {
  assert.equal(findPre("517")[0].povel, "A4B3DP1");
  assert.equal(findPre(" a4b3dp1 ")[0].code, 517);
  assert.equal(findPre("AMM").length, 2);
  for (const c of PRE_HDO.codes) for (const d of c.week) assert.ok([8, 20].includes(d.reduce((a, [f, t]) => a + t - f, 0) / 60), `${c.code}`);
});

test("stránka: výsledek hledání a neznámý kód", async () => {
  const html = await tariffPage({ origin: "https://vypadlo.cz", q: "517", now: Date.parse("2026-12-14T09:30:00Z") }).text();
  assert.match(html, /Povel 517 \(A4B3DP1\)/);
  assert.match(html, /noindex/);
  const miss = await tariffPage({ origin: "https://vypadlo.cz", q: "<x>" }).text();
  assert.match(miss, /Kód nenalezen/);
  assert.doesNotMatch(miss, /<x>/);
  const en = await tariffPage({ origin: "https://vypadlo.cz", lang: "en" }).text();
  assert.match(en, /When the low tariff runs/);
});

test("API tarifu: kód PRE, varianta ČEZ, neznámý kód", async () => {
  const { tariffStatus, findTariff } = await import("../src/tariff-page.js");
  const at = Date.parse("2026-12-14T13:30:00Z"); // pondělí 14:30
  assert.deepEqual(tariffStatus("517", "cs", at), { found: true, dist: "pre", id: "517", label: "517 (A4B3DP1)", use: "Odblokování NT sazby C/D 55d_56d", nt: true, text: "nízký tarif do 17:40" });
  const c = tariffStatus("aku8v4", "en", at);
  assert.equal(c.dist, "cez");
  assert.equal(c.text, "high tariff until 22:00");
  assert.equal(findTariff("tcv1")[0].id, "TČV1");
  assert.deepEqual(tariffStatus("xyz"), { found: false });
});

test("HDO PRE: mimo platnost programu se stav teď neukazuje (review 14. 12.)", async () => {
  const { tariffStatus, tariffPage } = await import("../src/tariff-page.js");
  const before = Date.parse("2026-11-20T10:00:00Z");
  const r = tariffStatus("517", "cs", before);
  assert.equal(r.nt, null);
  assert.ok(r.outOfDate);
  assert.equal(tariffStatus("AKU8V4", "cs", before).nt !== null, true, "ČEZ pásma se netýká");
  const html = await tariffPage({ origin: "https://vypadlo.cz", q: "517", now: Date.parse("2028-01-05T10:00:00Z") }).text();
  assert.match(html, /program mimo platnost/);
});

// ---- posílení (mutační kontrola): přesné hodnoty místo „něco vrátí“ ----

test("pražský čas: léto (UTC+2), neděle, půlnoc a přechod na letní čas", () => {
  // léto: 22:30 UTC = 00:30 následujícího dne v Praze (středa)
  assert.deepEqual(pragueParts(Date.parse("2026-07-14T22:30:00Z")), { ymd: "2026-07-15", dow: 2, min: 30 });
  // zima: 23:30 UTC neděle = 00:30 pondělí (nesmí být „24:30“ ani starý den)
  assert.deepEqual(pragueParts(Date.parse("2026-12-13T23:30:00Z")), { ymd: "2026-12-14", dow: 0, min: 30 });
  assert.deepEqual(pragueParts(Date.parse("2026-12-13T22:59:00Z")), { ymd: "2026-12-13", dow: 6, min: 23 * 60 + 59 });
  // neděle 29. 3. 2026: ve 2:00 se skočí na 3:00 (01:00 UTC je už 03:00 CEST)
  assert.deepEqual(pragueParts(Date.parse("2026-03-29T00:59:00Z")), { ymd: "2026-03-29", dow: 6, min: 119 });
  assert.deepEqual(pragueParts(Date.parse("2026-03-29T01:00:00Z")), { ymd: "2026-03-29", dow: 6, min: 180 });
  // všech sedm dnů v týdnu (14.–20. 12. 2026 poledne)
  for (let d = 0; d < 7; d++) assert.equal(pragueParts(Date.parse(`2026-12-${14 + d}T11:00:00Z`)).dow, d);
  // jednociferný měsíc a den mají nulu
  assert.equal(pragueParts(Date.parse("2026-02-03T11:00:00Z")).ymd, "2026-02-03");
});

test("pásma ČEZ: každá varianta přesně podle PDF (součet hodin, přes půlnoc, stejné každý den)", () => {
  const all = Object.fromEntries(CEZ_BANDS.flatMap((g) => g.variants).map((v) => [v.id, v]));
  const expected = {
    AKU8V1: [[0, 360], [1140, 1260]], AKU8V2: [[0, 300], [1080, 1200], [1380, 1440]], AKU8V3: [[0, 240], [1020, 1140], [1320, 1440]],
    AKU8V4: [[0, 360], [1320, 1440]], AKU8V5: [[60, 360], [1080, 1260]], AKU8V6: [[180, 360], [900, 1080], [1260, 1380]],
    EMOV1: [[120, 360], [1200, 1440]], AKU16V1: [[0, 480], [780, 960], [1140, 1440]],
    AKU20V1: [[0, 480], [540, 720], [780, 960], [1020, 1320], [1380, 1440]],
    PTV1: [[0, 540], [600, 660], [720, 780], [840, 960], [1020, 1440]], PTV2: [[0, 360], [420, 540], [600, 780], [840, 960], [1020, 1440]],
    PTV3: [[0, 480], [540, 720], [780, 900], [960, 1140], [1200, 1440]], PTV4: [[0, 600], [660, 720], [780, 840], [900, 1020], [1080, 1440]],
    EVV1: [[0, 360], [420, 540], [600, 780], [840, 960], [1020, 1440]], EVV2: [[0, 480], [540, 720], [780, 900], [960, 1140], [1200, 1440]],
    EVV3: [[0, 600], [660, 720], [780, 840], [900, 1020], [1080, 1440]],
    TČV1: [[0, 540], [600, 720], [780, 1440]], TČV2: [[0, 60], [120, 540], [600, 720], [780, 1320], [1380, 1440]],
  };
  assert.deepEqual(Object.keys(all).sort(), [...Object.keys(expected), "VIKV1"].sort());
  for (const [id, week0] of Object.entries(expected)) {
    assert.deepEqual(all[id].week[0], week0, id);
    for (let d = 1; d < 8; d++) assert.deepEqual(all[id].week[d], week0, `${id} den ${d}`);
  }
  const hrs = (id) => all[id].week[0].reduce((a, [f, t]) => a + t - f, 0) / 60;
  for (const id of ["AKU8V1", "AKU8V2", "AKU8V3", "AKU8V4", "AKU8V5", "AKU8V6", "EMOV1"]) assert.equal(hrs(id), 8, id);
  assert.equal(hrs("AKU16V1"), 16);
  for (const id of ["AKU20V1", "PTV1", "PTV2", "PTV3", "PTV4", "EVV1", "EVV2", "EVV3", "TČV2"]) assert.equal(hrs(id), 20, id);
  // pozor: skupina je nadepsaná „20–22 h“, protože TČV1 (10–12, 13–9) dává 22 h NT – tak je to i v PDF ČEZ Distribuce (ověřeno 30. 12. 2026; poznámka v PDF „od 1. 1. 2026 20 h“, tabulka neaktualizována)
  assert.equal(hrs("TČV1"), 22);
  // „22.00–06.00“ se rozdělí na dva úseky a půlnoc spojí (NT trvá do 6:00)
  assert.deepEqual(tariffNow(all.AKU8V4.week, { ymd: "2026-12-14", dow: 0, min: 23 * 60 }), { nt: true, until: { day: 1, min: 360 } });
  // víkendová sazba: v týdnu bez NT, NT celý pátek od 12:00 až do neděle 22:00; svátek se týdenního řádku netýká
  assert.deepEqual(all.VIKV1.week, [[], [], [], [], [[720, 1440]], [[0, 1440]], [[0, 1320]], null]);
  assert.deepEqual(tariffNow(all.VIKV1.week, { ymd: "2026-12-20", dow: 6, min: 1319 }), { nt: true, until: { day: 0, min: 1320 } });
  assert.deepEqual(tariffNow(all.VIKV1.week, { ymd: "2026-12-20", dow: 6, min: 1320 }), { nt: false, until: { day: 5, min: 720 } });
  assert.deepEqual(tariffNow(all.VIKV1.week, { ymd: "2026-12-24", dow: 3, min: 600 }), { nt: false, until: { day: 1, min: 720 } }, "svátek ve čtvrtek: řádek 7 je null, bere se běžný den");
});

test("tariffNow: celý týden stejný stav -> until null; hranice úseku je [od, do)", () => {
  const all = (b) => Array.from({ length: 8 }, () => b);
  assert.deepEqual(tariffNow(all([[0, 1440]]), { ymd: "2026-12-14", dow: 0, min: 700 }), { nt: true, until: null });
  assert.deepEqual(tariffNow(all([]), { ymd: "2026-12-14", dow: 0, min: 700 }), { nt: false, until: null });
  const w = all([[360, 480]]);
  assert.deepEqual(tariffNow(w, { ymd: "2026-12-14", dow: 0, min: 359 }), { nt: false, until: { day: 0, min: 360 } });
  assert.deepEqual(tariffNow(w, { ymd: "2026-12-14", dow: 0, min: 360 }), { nt: true, until: { day: 0, min: 480 } });
  assert.deepEqual(tariffNow(w, { ymd: "2026-12-14", dow: 0, min: 479 }), { nt: true, until: { day: 0, min: 480 } });
  assert.deepEqual(tariffNow(w, { ymd: "2026-12-14", dow: 0, min: 480 }), { nt: false, until: { day: 1, min: 360 } });
  // ČEZ pásmo přes půlnoc: text stavu u neomezeného stavu je bez „do“
  assert.equal(tariffStatus("VIKV1", "cs", Date.parse("2026-12-19T12:00:00Z")).text, "nízký tarif do zítra 22:00");
});

test("stránka tarifu: přesný obsah výsledku (PRE povel, varianta ČEZ, svátek, EN, neznámý kód)", async () => {
  const origin = "https://vypadlo.cz";
  const now = Date.parse("2026-12-14T09:30:00Z"); // pondělí 10:30
  const section = (h) => h.slice(h.indexOf('<section class="card nt-result"'), h.indexOf("</section>", h.indexOf('<section class="card nt-result"')));
  const pre = section(await tariffPage({ origin, q: "517", now }).text());
  assert.match(pre, /<h2>Povel 517 \(A4B3DP1\) – PREdistribuce<\/h2>/);
  assert.match(pre, /Teď: <span class="nt-now is-nt">nízký tarif do 11:00<\/span>/);
  assert.match(pre, /<p class="meta">Odblokování NT sazby C\/D 55d_56d<\/p>/);
  assert.match(pre, /<tr class="nt-today"><th scope="row">Pondělí<\/th><td>0:00–1:00, 1:40–8:00, 8:40–11:00, 11:40–13:20, 14:00–17:40, 18:20–22:20, 23:00–24:00<\/td><td>20 h<\/td><\/tr>/);
  assert.equal((pre.match(/class="nt-today"/g) || []).length, 1, "zvýrazněný jen dnešní den");
  assert.match(pre, /<tr><th scope="row">Pátek<\/th><td>0:00–1:00, 1:40–7:00/);
  assert.match(pre, /<th scope="row">Svátek<\/th><td>0:00–0:40, 1:20–6:40/);
  assert.match(pre, /data-save-hdo="517">Uložit jako můj kód/);
  // svátek (24. 12.) zvýrazní řádek „Svátek“, ne čtvrtek
  const hol = await tariffPage({ origin, q: "517", now: Date.parse("2026-12-24T09:30:00Z") }).text();
  assert.match(hol, /<tr class="nt-today"><th scope="row">Svátek<\/th>/);
  assert.doesNotMatch(hol, /<tr class="nt-today"><th scope="row">Čtvrtek/);
  assert.match(hol, /Stav „teď“ podle pražského času 10:30, dnes je státní svátek\./);
  assert.match(await tariffPage({ origin, q: "517", now }).text(), /Stav „teď“ podle pražského času 10:30\. Spínání/);
  // ČEZ varianta anglicky: desetinné místo s tečkou a čárkou v češtině
  const en = section(await tariffPage({ origin, q: "AKU8V4", lang: "en", now }).text());
  assert.match(en, /<h2>Variant AKU8V4 – ČEZ Distribuce<\/h2>/);
  assert.match(en, /Now: <span class="nt-now is-vt">high tariff until 22:00<\/span>/);
  assert.match(en, /<tr class="nt-today"><th scope="row">Monday<\/th><td>0:00–6:00, 22:00–24:00<\/td><td>8 h<\/td><\/tr>/);
  assert.match(en, /<th scope="row">Public holiday<\/th>/);
  const cs = section(await tariffPage({ origin, q: "tčv1", now }).text());
  assert.match(cs, /<h2>Varianta TČV1 – ČEZ Distribuce<\/h2>/);
  assert.match(cs, /Tepelné čerpadlo \(20–22 h\)/);
  // neznámý kód: žádné časy, text s ošetřeným kódem v obou jazycích
  const miss = section(await tariffPage({ origin, q: "zzz", now }).text());
  assert.match(miss, /<h2>Kód nenalezen<\/h2><p>Kód „zzz“ v programu HDO/);
  assert.doesNotMatch(miss, /nt-table/);
  assert.match(section(await tariffPage({ origin, q: "zzz", lang: "en", now }).text()), /<h2>Code not found<\/h2><p>Code “zzz” is not/);
  // bez dotazu: žádný výsledek, indexovatelná; s dotazem noindex; přehledové tabulky
  const home = await tariffPage({ origin, now }).text();
  assert.doesNotMatch(home, /class="card nt-result"/);
  assert.match(home, /<meta name="robots" content="index, follow">/);
  assert.match(await tariffPage({ origin, q: "517", now }).text(), /<meta name="robots" content="noindex, follow">/);
  assert.match(home, /<tr><th scope="row"><a href="\/nizky-tarif\?kod=517#vysledek">517<\/a><\/th><td>A4B3DP1<\/td><td class="nt-use">Odblokování NT sazby C\/D 55d_56d<\/td><td>20 h<\/td><td><span class="nt-now is-nt">nízký tarif do 11:00<\/span><\/td><\/tr>/);
  assert.match(home, /<tr><th scope="row"><a href="\/nizky-tarif\?kod=AKU8V4#vysledek">AKU8V4<\/a><\/th><td>0:00–6:00, 22:00–24:00<\/td><td><span class="nt-now is-vt">vysoký tarif do 22:00<\/span><\/td><\/tr>/);
  assert.match(home, /<td>pátek 12:00 – neděle 22:00<\/td>/);
  assert.match(home, /Program povelů HDO platný od 27\. 11\. 2026 do 31\. 12\. 2027\./);
  assert.match(await tariffPage({ origin, lang: "en", now }).text(), /valid from 27 Nov 2026 to 31 Dec 2027/);
});

test("HDO PRE: platnost programu včetně krajních dnů (pražský čas)", () => {
  const { from, to } = PRE_HDO.valid;
  assert.equal(from, "2026-11-27");
  assert.equal(to, "2027-12-31");
  const nt = (iso) => tariffStatus("517", "cs", Date.parse(iso)).nt;
  assert.equal(nt("2026-11-26T22:59:00Z"), null, "26. 11. 23:59 ještě neplatí");
  assert.notEqual(nt("2026-11-26T23:00:00Z"), null, "27. 11. 0:00 už platí");
  assert.notEqual(nt("2027-12-31T22:59:00Z"), null, "31. 12. 23:59 ještě platí");
  assert.equal(nt("2027-12-31T23:00:00Z"), null, "1. 1. 0:00 už neplatí");
  assert.equal(tariffStatus("517", "en", Date.parse("2028-01-05T10:00:00Z")).text, "programme not valid today – check PREdistribuce");
});
