import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePreLines, parsePre, parseVecr, parseHouse, isDue, loadSources, SOURCES, locateAddresses, locateByQuery, fixPartsAsTowns, dedupeByUid } from "../src/sources.js";
import { collectOutages } from "../src/outages.js";

const VECR = {
  type: "FeatureCollection",
  features: [
    { fid: "vecr_1", geometry: { type: "Point", coordinates: [14.4936, 50.048] }, properties: { SPOLECNOST: "Pražská teplárenská a.s.", TYP: "Prob", FORMAT: "C", TYP_UDALOSTI: "Porucha", LOKALITA: "Záběhlice", MESTO: "Praha", OMEZENI: "Teplo a teplá voda", POPIS: "Netěsnost", ZAHAJENI: "2026-04-08T10:00:00", UKONCENI: "2027-08-31T23:30:00" } },
    { fid: "vecr_1", geometry: { type: "Point", coordinates: [14.4936, 50.0479] }, properties: { SPOLECNOST: "Pražská teplárenská a.s.", TYP: "Prob", FORMAT: "S", TYP_UDALOSTI: "Porucha", LOKALITA: "Záběhlice", MESTO: "Praha", OMEZENI: "Teplo a teplá voda", OM_CISLO: "123", ULICE: "Choceradská", OM_ADRESY: "Choceradská, 3216/42, Záběhlice", ZAHAJENI: "2026-04-08T10:00:00", UKONCENI: "2027-08-31T23:30:00" } },
    { fid: "vecr_2", geometry: { type: "Point", coordinates: [17.2437, 49.5778] }, properties: { SPOLECNOST: "OLTERM & TD Olomouc, a.s.", TYP: "Prip", FORMAT: "S", TYP_UDALOSTI: "Plánovaná odstávka", MESTO: "Olomouc", OMEZENI: "Teplá voda", OM_CISLO: "9", ULICE: "Janského", OM_ADRESY: "Janského 469/8", ZAHAJENI: "2099-12-02T08:00:00", UKONCENI: "2099-12-02T14:00:00" } },
  ],
};

test("adresa domu z Veolie Energie", () => {
  assert.deepEqual(parseHouse("Choceradská, 3216/42, Záběhlice"), { s: "Choceradská", cp: "3216", co: "42" });
  assert.deepEqual(parseHouse("Janského 469/8"), { s: "Janského", cp: "469", co: "8" });
  assert.deepEqual(parseHouse("Nádražní 12"), { s: "Nádražní", cp: "12", co: null });
});

test("teplo: Veolia Energie – teplo a teplá voda na stejném místě a dni mají různé uid", () => {
  const f = (fid, omezeni, konec) => ({
    fid,
    properties: { SPOLECNOST: "Veolia Energie ČR", OM_CISLO: "OM1", ULICE: "Rodimcevova", MESTO: "Ostrava", TYP: "Prob", OMEZENI: omezeni, ZAHAJENI: "2026-12-01T11:00:00", UKONCENI: konec, FORMAT: "C" },
    geometry: { type: "Point", coordinates: [18.25, 49.79] },
  });
  const list = parseVecr({ features: [f("a", "Teplá voda", "2026-12-01T16:00:00"), f("b", "Teplo", "2026-12-01T14:00:00")] });
  assert.equal(list.length, 2);
  assert.notEqual(list[0].uid, list[1].uid);
  // první klíč se nemění (stávající záznamy v D1 a články zůstanou)
  assert.equal(list[0].uid, parseVecr({ features: [f("a", "Teplá voda", "2026-12-01T16:00:00")] })[0].uid);
});

test("teplo: Veolia Energie – dům bez čísla („9999/“) má ulici z pole ULICE, ne „Bryksova, Černý Most“", () => {
  const f = (adresa) => ({
    fid: "x",
    properties: { SPOLECNOST: "Pražská teplárenská a.s.", OM_CISLO: "OM1", ULICE: "Bryksova", LOKALITA: "Černý Most", MESTO: "Praha", TYP: "Prob", TYP_UDALOSTI: "Porucha", OMEZENI: "Teplo a teplá voda", ZAHAJENI: "2026-12-11T08:00:00", UKONCENI: "2026-12-11T18:00:00", FORMAT: "S", OM_ADRESY: adresa },
    geometry: { type: "Point", coordinates: [14.577, 50.102] },
  });
  const [o] = parseVecr({ features: [f("Bryksova, 666/4, Černý Most"), f("Bryksova, 9999/ , Černý Most")] });
  assert.deepEqual(o.streets, ["Bryksova"]);
  // 15. 12.: stejná ulice s různou velikostí písmen jen jednou, s oficiálním tvarem
  const [v] = parseVecr({ features: [f("Pod višňovkou, 1661/31, Krč"), f("Pod Višňovkou, 1662/33, Krč")] });
  assert.deepEqual(v.streets, ["Pod Višňovkou"]);
});

test("teplo: Veolia Energie – tatáž porucha u Pražské teplárenské i Veolie (8. 12. Kbely) jen jednou", () => {
  const f = (fid, firma, om, adresa) => ({
    fid,
    properties: { SPOLECNOST: firma, OM_CISLO: om, ULICE: adresa.split(",")[0], OM_ADRESY: adresa, MESTO: "Praha", TYP: "Prob", OMEZENI: "Teplo a teplá voda", TYP_UDALOSTI: "Porucha", ZAHAJENI: "2026-12-08T22:30:00", UKONCENI: "2026-12-09T23:50:00", FORMAT: "S" },
    geometry: { type: "Point", coordinates: [14.54, 50.13] },
  });
  const list = parseVecr({ features: [
    f("p", "Pražská teplárenská a.s.", "1", "Vágnerova, 1036/4, Kbely"), f("p", "Pražská teplárenská a.s.", "2", "Tauferova, 1041/2, Kbely"), f("p", "Pražská teplárenská a.s.", "3", "Mladoboleslavská, 1096/2, Kbely"),
    f("v", "Veolia Energie ČR, a.s.", "8", "Vágnerova 1036/4"), f("v", "Veolia Energie ČR, a.s.", "9", "Tauferova 1041/2"),
  ] });
  assert.deepEqual(list.map((o) => [o.provider, o.addressesCount]), [["ptas", 3]]);
});

test("teplo: Veolia Energie -> Outage", () => {
  const [a, b] = parseVecr(VECR);
  assert.equal(a.provider, "ptas");
  assert.equal(a.utility, "teplo");
  assert.equal(a.kind, "porucha");
  assert.equal(a.status, "probiha");
  assert.equal(a.obec, "Praha");
  assert.equal(a.castObce, "Záběhlice");
  assert.equal(a.addresses.length, 1);
  assert.equal(a.addresses[0].cp, "3216");
  assert.equal(a.lat, 50.048); // středový bod události
  assert.equal(a.start, "2026-04-08T10:00");
  assert.equal(a.subUtility, "teplo");
  assert.match(a.uid, /^vecr:/);
  assert.equal(b.provider, "vecr");
  assert.equal(b.kind, "planovana");
  assert.equal(b.status, "planovana");
  assert.equal(b.subUtility, "tepla-voda");
  // stabilní klíč nezávislý na fid
  const again = parseVecr({ features: VECR.features.map((f) => ({ ...f, fid: f.fid + "x" })) });
  assert.equal(again[0].uid, a.uid);
});

test("rozvrh dalších zdrojů", () => {
  const src = { every: 10, offset: 2 };
  const now = Date.parse("2026-11-30T10:05:00Z");
  const meta = { fetchedAt: "2026-11-30T10:00:00Z" };
  assert.equal(isDue(src, 2, meta, now), true);
  assert.equal(isDue(src, 4, meta, now), false);
  assert.equal(isDue(src, 4, null, now), true); // nikdy nestaženo
  assert.equal(isDue(src, 4, { fetchedAt: "2026-11-30T09:30:00Z" }, now), true); // dlouho nestaženo
});

test("převzetí zdroje z minulého stavu a zapojení do jednotného modelu", async () => {
  const prevList = parseVecr(VECR).map((o) => ({ ...o, src: "vecr" }));
  const fetchedAt = new Date().toISOString();
  const prev = { outages: prevList, meta: Object.fromEntries(SOURCES.map((s) => [s.key, { ok: true, fetchedAt }])) };
  const r = await loadSources({ minute: 7, prev }); // lichá minuta: žádný zdroj není na řadě, nic se nestahuje
  assert.equal(r.meta.vecr.reused, true);
  assert.equal(r.outages.length, 2);
  // zdroj s nedávnou chybou se v dalším běhu nezkouší znovu (7. 12.: PPD timeout, CHEVAK 429)
  const failed = { ...prev, meta: { ...prev.meta, vecr: { ok: false, error: "HTTP 429", triedAt: new Date().toISOString(), fetchedAt } } };
  const r2 = await loadSources({ minute: 7, prev: failed });
  assert.equal(r2.meta.vecr.reused, true);
  assert.equal(r2.meta.vecr.ok, false);
  assert.equal(r2.outages.length, 2);
  const c = collectOutages({ sources: {}, extra: r });
  assert.equal(c.outages.length, 2);
  assert.ok(c.providers.includes("ptas") && c.providers.includes("vecr"));
  // zdroj s chybou -> jeho výpadky se neukončí (provider se nepředá)
  const bad = collectOutages({ sources: {}, extra: { outages: prevList, meta: { vecr: { ok: false } } } });
  assert.equal(bad.providers.length, 0);
  assert.ok(SOURCES.every((s) => s.tankers || s.providers?.length));
});

test("elektřina: porucha PRE z banneru nad tabulkou (vzor z archivu 2. 6. 2022)", async () => {
  const { parsePreFault } = await import("../src/sources.js");
  const html = `<h1>Stav distribuční sítě</h1>\n<div class="line-content">\n<div class="icon ko pull-left"></div>\n<h3>Momentálně evidujeme poruchu v oblasti:</h3>\n<p>\n<b>Praha  2, Praha  4, Praha 10</b>.<br>\nPředpokládaný čas obnovení dodávky elektřiny je <b>02.06.2022</b>&nbsp;v&nbsp;<b>10:30</b>.\n</p>\n<p>Za způsobené komplikace se omlouváme.</p>\n</div>`;
  const list = parsePreFault(html, "2022-06-02T07:40");
  assert.deepEqual(list.map((o) => [o.kind, o.utility, o.obec, o.mestskaCast, o.start, o.endEst]), [
    ["porucha", "elektrina", "Praha", "Praha 2", "2022-06-02T07:40", "2022-06-02T10:30"],
    ["porucha", "elektrina", "Praha", "Praha 4", "2022-06-02T07:40", "2022-06-02T10:30"],
    ["porucha", "elektrina", "Praha", "Praha 10", "2022-06-02T07:40", "2022-06-02T10:30"],
  ]);
  assert.ok(list.every((o) => typeof o.lat === "number" && !o.streets.length));
  // další načtení: stejné uid i začátek
  const again = parsePreFault(html, "2022-06-02T08:10", list);
  assert.deepEqual(again.map((o) => [o.uid, o.start]), list.map((o) => [o.uid, o.start]));
  // bez poruchy nic
  assert.deepEqual(parsePreFault(`<div class="icon ok pull-left"></div><p>momentálně neevidujeme žádnou poruchu většího rozsahu.</p>`, "2026-12-14T12:00"), []);
});

test("elektřina: porucha PRE hlášená částí Prahy není obec (Písnice 25. 12. 2026)", async () => {
  const { parsePreFault } = await import("../src/sources.js");
  const html = `<div class="icon ko pull-left"></div><p><b>Písnice, Praha 4, Roztoky</b>.<br>Předpokládaný čas obnovení dodávky elektřiny je <b>26.12.2026</b>&nbsp;v&nbsp;<b>01:00</b>.</p></div>`;
  const list = parsePreFault(html, "2026-12-25T23:04");
  assert.deepEqual(list.map((o) => [o.place, o.obec, o.castObce, o.mestskaCast, o.geoQuery]), [
    ["Praha – Písnice", "Praha", "Písnice", null, "Písnice"],
    ["Praha 4", "Praha", null, "Praha 4", undefined],
    ["Roztoky", "Roztoky", null, null, undefined],
  ]);
  assert.equal(list[0].endEst, "2026-12-26T01:00");
});

test("elektřina: tabulka PREdistribuce bez osobních údajů", async () => {
  const { parsePre, parsePreTerm } = await import("../src/sources.js");
  assert.deepEqual(parsePreTerm("30.11.2026, 8:00 - 16:00"), { start: "2026-11-30T08:00", end: "2026-11-30T16:00" });
  assert.deepEqual(parsePreTerm("7.12.2026, 23:00 - 8.12.2026, 2:00"), { start: "2026-12-07T23:00", end: "2026-12-08T02:00" });
  const html = `<table><tr><th>Termín</th><th>Lokalita</th><th>Zhotovitel</th></tr>
<tr><td class="sdn100">30.11.2026, 8:00 - 16:00</td><td class="sdn300">Praha 10 - Vinohrady<br><br> Chorvatská 1398, 1399, 1400<br> Dykova 1400/2<br> Do Blatin 254, 249,<br> 304, 325<br> ZBVO č.1228<br></td>
<td> Firma: Elektro s.r.o.<br> Objednal: Jan Novák<br> Telefon: 724000000<br></td></tr></table>`;
  const [o] = parsePre(html);
  assert.equal(o.provider, "pre");
  assert.equal(o.utility, "elektrina");
  assert.equal(o.mestskaCast, "Praha 10");
  assert.equal(o.castObce, "Vinohrady");
  assert.equal(o.start, "2026-11-30T08:00");
  assert.deepEqual(o.addresses.map((a) => a.t), ["Chorvatská 1398", "Chorvatská 1399", "Chorvatská 1400", "Dykova 1400/2", "Do Blatin 254", "Do Blatin 249", "Do Blatin 304", "Do Blatin 325"]);
  assert.equal(o.description, "ZBVO č.1228");
  const json = JSON.stringify(o);
  assert.ok(!/Novák|724000000|Elektro s\.r\.o/.test(json), "osobní údaje zhotovitele se nesmí uložit");
});

test("elektřina PRE: číslo rozvaděče zalomené za „č.“ není ulice", async () => {
  const { parsePreLines } = await import("../src/sources.js");
  const r = parsePreLines(["Ovčí hájek x", "Radlická 629/222 - čerpací stanice OMV", "Ovčí hájek parc. č. 3038, čp. 2163/24 - Firma a.s., ZNBO č.", "ZM 1265"]);
  assert.deepEqual([...new Set(r.addresses.map((a) => a.s))], ["Radlická"]);
  assert.ok(r.notes.some((n) => /ZNBO č\. ZM 1265/.test(n)));
});

test("plánované odstávky: probíhá / skončila podle času", async () => {
  const { refreshStatus } = await import("../src/sources.js");
  const list = [
    { uid: "a", kind: "planovana", status: "planovana", start: "2026-11-30T08:00", endEst: "2026-11-30T16:00" },
    { uid: "b", kind: "planovana", status: "planovana", start: "2026-11-30T17:00", endEst: "2026-11-30T18:00" },
    { uid: "c", kind: "planovana", status: "planovana", start: "2026-11-29T08:00", endEst: "2026-11-29T16:00" },
    { uid: "d", kind: "porucha", status: "probiha", start: "2026-11-29T08:00", endEst: "2026-11-29T16:00" },
  ];
  const r = refreshStatus(list, "2026-11-30T09:00");
  assert.deepEqual(r.map((o) => [o.uid, o.status]), [["a", "probiha"], ["b", "planovana"], ["d", "probiha"]]);
});

test("voda Brno: BVK GeoJSON", async () => {
  const { parseBvk } = await import("../src/sources.js");
  const gj = { features: [
    { properties: { CISLO: "H1/2026", FORMAT: "C", SEZNAM: 1, ULICE: "Pohankova", OBEC: "Brno", DATUM_ZAHAJENI: "28.11.2026 08:50", DATUM_UKONCENI: "29.11.2026 15:00", NAHR_ZASOBOVANI: "cisterna", POZNAMKA: "Cisterna: Pohankova 5", UPRESNENI: "Pohankova č.1-9 (Novák)" }, geometry: { type: "Point", coordinates: [16.6, 49.2] } },
    { properties: { CISLO: "H1/2026", FORMAT: "S", SEZNAM: 1, ULICE: "Pohankova" }, geometry: { type: "Point", coordinates: [16.601, 49.201] } },
    { properties: { CISLO: "O9/2026", FORMAT: "S", SEZNAM: 3, ULICE: "Šilarova", OBEC: "Brno", DATUM_ZAHAJENI: "09.12.2026 08:00", DATUM_UKONCENI: "09.12.2026 12:00", NAHR_ZASOBOVANI: "předzásobení" }, geometry: { type: "Point", coordinates: [16.68, 49.2] } },
  ] };
  const [h, o] = parseBvk(gj);
  assert.equal(h.uid, "bvk:H1/2026");
  assert.equal(h.kind, "porucha");
  assert.equal(h.status, "probiha");
  assert.equal(h.start, "2026-11-28T08:50");
  assert.deepEqual(h.relief, { nahradniZasobovani: true });
  assert.equal(h.lat, 49.2);
  assert.equal(h.addresses.length, 1);
  assert.ok(!/Novák/.test(h.description), "poznámky v závorkách (jména) se vynechají");
  assert.equal(o.kind, "planovana");
  assert.equal(o.status, "planovana");
  assert.equal(o.relief, null);
});

test("voda: OVAK a VAS", async () => {
  const { parseOvak, parseVas, refreshStatus } = await import("../src/sources.js");
  const [o] = parseOvak([{ type: "accident", cisterns: true, title: "Poruba", subtitle: "Hlavní třída: 547/29, 368\r\nOpavská: 1", from: "30.11.2026 7:15", to: "30.11.2026 15:00", gps: [49.8, 18.1], currentDateIsBetweenFromAndTo: true }]);
  assert.equal(o.kind, "porucha");
  assert.equal(o.castObce, "Poruba");
  assert.equal(o.start, "2026-11-30T07:15");
  assert.deepEqual(o.addresses.map((a) => [a.s, a.cp, a.co]), [["Hlavní třída", "547", "29"], ["Hlavní třída", "368", null], ["Opavská", "1", null]]);
  assert.deepEqual(o.relief, { nahradniZasobovani: true });
  const v = parseVas({ markers: [
    { type: "info", title: "hydrant", details: {} },
    { type: "danger", position: ["48.8", "16.0"], title: "Oblekovice Nová", details: { "Místo": "Znojmo - Oblekovice", "Začátek": "02.12.2026, 08:00", "Ukončení": "02.12.2026, 15:00" }, link: "/odstavky-a-havarie/x~ws49544083" },
  ] });
  assert.equal(v.length, 1);
  assert.equal(v[0].uid, "vas:49544083");
  assert.equal(v[0].obec, "Znojmo");
  assert.equal(v[0].castObce, "Oblekovice");
  assert.equal(refreshStatus(v, "2026-11-30T09:00")[0].status, "planovana");
  assert.equal(refreshStatus(v, "2026-12-02T09:00")[0].status, "probiha");
});

test("voda: SmVaK HTML tabulky", async () => {
  const { parseSmvak } = await import("../src/sources.js");
  const troubles = `<select><option value="">-- Všechny obce --</option><option value="3,1">Frýdek-Místek, Místek (Oblast Frýdek-Místek)</option></select>
<table><tr><th>Datum</th><th>Plánované ukončení orientačně</th><th>Číslo</th><th>Obec</th><th>Předběžná lokalizace poruchy</th><th>Dotčená oblast</th><th>Zobrazení dotčené oblasti</th><th>Způsob náhradního zásobování</th><th>Typ poruchy</th></tr>
<tr><td>12.11.2026</td><td>02.12.2026 15:00 ⚠</td><td>126478</td><td>Frýdek-Místek, Místek</td><td>Místek, Palackého, čp. 127 - porucha</td><td>Viz mapová příloha</td><td><a>Zobrazit</a></td><td>Umožněno předzásobení</td><td>Ověřená</td></tr></table>`;
  const planned = `<table><tr><th>Číslo</th><th>Obec</th><th>Ulice</th><th>Dotčená oblast</th><th>Zobrazení dotčené oblasti</th><th>Plánované zahájení</th><th>Plánované ukončení</th><th>Způsob náhradního zásobování</th><th>Umístění náhradního zdroje pitné vody</th><th>Důvod odstávky</th></tr>
<tr><td>12313</td><td>Bohumín, Pudlov</td><td>Na Chalupách</td><td>Viz mapová příloha</td><td>Zobrazit</td><td>02.12.2026 08:00</td><td>02.12.2026 15:00</td><td>Pojezd cisterny v dotčené oblasti</td><td></td><td>Rekonstrukce vodovodu</td></tr></table>`;
  const [t, p] = parseSmvak(troubles, planned);
  assert.equal(t.uid, "smvak:126478");
  assert.equal(t.kind, "porucha");
  assert.equal(t.endEst, "2026-12-02T15:00");
  assert.equal(t.obec, "Frýdek-Místek");
  assert.equal(t.castObce, "Místek");
  assert.equal(t.geoQuery, "Palackého, Frýdek-Místek");
  assert.deepEqual(t.streets, ["Palackého"]);
  assert.deepEqual(t.addresses, []); // „porucha“ bez přípojky – celá ulice
  assert.equal(parseSmvak(troubles.replace("Místek, Palackého, čp. 127 - porucha", "test"), planned).length, 1); // zkušební záznam vynechat
  const [tp] = parseSmvak(troubles.replace("čp. 127 - porucha", "čp. 127 - porucha na vodovodní přípojce"), planned);
  assert.deepEqual(tp.addresses, [{ t: "Palackého 127", s: "Palackého", cp: "127", co: null }]); // přípojka = jeden dům
  const [ts] = parseSmvak(troubles.replace("Místek, Palackého, čp. 127 - porucha", "Místek, ul. Palackého 365/4 - porucha na přípojce"), planned);
  assert.deepEqual(ts.addresses[0], { t: "Palackého 365/4", s: "Palackého", cp: "365", co: "4" });
  assert.equal(p.kind, "planovana");
  assert.equal(p.start, "2026-12-02T08:00");
  assert.deepEqual(p.streets, ["Na Chalupách"]);
  assert.deepEqual(p.relief, { nahradniZasobovani: true });
  assert.equal(p.geoQuery, "Na Chalupách, Bohumín");
});

test("teplo: Plzeňská teplárenská a EOP", async () => {
  const { parsePltep, parseEop, expandHouse } = await import("../src/sources.js");
  assert.deepEqual(expandHouse("Macanova 2424-7").map((a) => a.cp), ["2424", "2425", "2426", "2427"]);
  assert.deepEqual(expandHouse("Lábkova 16").map((a) => a.t), ["Lábkova 16"]);
  // areál s interními označeními odběrných míst a odstávka pitné vody (7. 12.)
  const row = (a) => `<tr class="shutdown__item"><td>${a}</td><td>12. 12. 2026 06:30</td><td>12. 12. 2026 10:00</td><td>Odstávka pitné vody. Důvodem je vynucená odstávka při přepojování požární vody.</td></tr>`;
  const tyl = parsePltep(`<table>${["Tylova 1/57, NH1.5.1.1A", "Tylova 1/57, NH1.5.2.2A", "TylovabDEPOVS 1/57, b.116, DEPO VS3", "TylovaNH 1/57, NH1.5.1.3"].map(row).join("")}</table>`);
  assert.equal(tyl.length, 1);
  assert.deepEqual([tyl[0].utility, tyl[0].subUtility, tyl[0].place, tyl[0].addressesCount], ["voda", null, "Tylova · Plzeň", 1]);
  const pl = parsePltep(`<table><tr class="shutdown__item"><td>L&aacute;bkova 16</td><td>9. 12. 2026 04:00</td><td>10. 12. 2026 18:00</td><td>Odstávka tepla a teplé vody.</td></tr>
<tr class="shutdown__item"><td>Lábkova 18</td><td>9. 12. 2026 04:00</td><td>10. 12. 2026 18:00</td><td>Odstávka tepla a teplé vody.</td></tr></table>`);
  assert.equal(pl.length, 1);
  assert.equal(pl[0].obec, "Plzeň");
  assert.equal(pl[0].start, "2026-12-09T04:00");
  assert.deepEqual(pl[0].streets, ["Lábkova"]);
  // slepený druh ulice na webu (15. 12.)
  const glued = parsePltep(["Chodsk&eacute;n&aacute;měst&iacute; 2", "Klatovsk&aacute;tř&iacute;da 51", "Kozinova 3"].map(row).join(""));
  assert.deepEqual(glued[0].streets, ["Chodské náměstí", "Klatovská třída", "Kozinova"]);
  const notes = parsePltep(["Lučn&iacute; 0", "Lučn&iacute; - tr&eacute;ninkov&yacute; tr&aacute;vn&iacute;k", "&Scaron;truncovy sady 3", "&Scaron;truncovysady 9", "sady 5. května 21 - SPS&Scaron;"].map(row).join(""));
  assert.deepEqual(notes[0].streets, ["Luční", "Štruncovy sady", "sady 5. května"]);
  assert.equal(pl[0].addressesCount, 2);
  const eop = parseEop(`<table><tr><td>Nerudova 1668, Pardubice</td><td>Pardubice</td><td>30.11. 2026 07:30</td><td>30.11. 2026 13:00</td></tr>
<tr><td>Macanova 2424-5, Pardubice</td><td>Pardubice</td><td>30.11. 2026 07:30</td><td>30.11. 2026 13:00</td></tr></table>`);
  assert.equal(eop.length, 1);
  assert.deepEqual(eop[0].addresses.map((a) => a.t), ["Nerudova 1668", "Macanova 2424", "Macanova 2425"]);
  assert.equal(eop[0].endEst, "2026-11-30T13:00");
});

test("teplo: Teplárny Brno", async () => {
  const { parseTbList, applyTbDetail, parseCzRange } = await import("../src/sources.js");
  assert.deepEqual(parseCzRange("27. lis 2026 - 1. pro 2026"), { from: "2026-11-27", to: "2026-12-01" });
  const [o] = parseTbList(`<a href="https://www.teplarny.cz/cs/havarijni-odstavka-malinovskeho-namesti-2" class="news__item"><div class="news__date">27. lis 2026 - 1. pro 2026</div><div class="news__category"> Odstávky </div><h3>Havarijní odstávka Malinovského náměstí 2</h3></a>
<a href="https://www.teplarny.cz/cs/vykop-x" class="news__item"><div class="news__date">1. pro 2026</div><div class="news__category"> Výkopové práce </div><h3>Výkop Lidická</h3></a>`);
  // 8. 12.: „HB3“ = interní kód výměníku, ne adresa
  const [hb] = parseTbList(`<a href="https://www.teplarny.cz/cs/havarijni-odstavka-hb3-galandauerova-17" class="news__item"><div class="news__date">7. pro 2026 - 9. pro 2026</div><div class="news__category"> Odstávky </div><h3>Havarijní odstávka HB3 Galandauerova 17</h3></a>`);
  assert.equal(hb.place, "Galandauerova 17 · Brno");
  const [ls] = parseTbList(`<a href="https://www.teplarny.cz/cs/havarijni-odstavka-horkovodu-dn-350-lisen" class="news__item"><div class="news__date">10. pro 2026 - 11. pro 2026</div><div class="news__category"> Odstávky </div><h3>Havarijní odstávka horkovodu DN 350 Líšeň (ul. Zikova, Synkova, Horníkova, Elplova)</h3></a>`);
  assert.equal(ls.place, "Zikova, Synkova, Horníkova a další · Brno – Líšeň");
  assert.equal(ls.castObce, "Líšeň");
  assert.deepEqual(ls.streets, ["Zikova", "Synkova", "Horníkova", "Elplova"]);
  assert.deepEqual(ls.addresses, []);
  assert.equal(o.uid, "tb:havarijni-odstavka-malinovskeho-namesti-2");
  assert.equal(o.kind, "porucha");
  assert.equal(o.addresses[0].t, "Malinovského náměstí 2");
  assert.equal(o.endEst, "2026-12-01T23:59");
  applyTbDetail(o, "<p>Vážení občané,</p><p>je od 27. 11. 2026 od 16:00 hodin přerušena dodávka teplé vody z důvodu havárie na rozvodech TUV.</p><p>Zákaznická linka</p>");
  assert.equal(o.start, "2026-11-27T16:00");
  assert.equal(o.subUtility, "tepla-voda");
  assert.match(o.description, /^Je od 27/);
  // 15. 12.: víc domů v titulku a jednodenní odstávka s časem v textu
  const [fr] = parseTbList(`<a href="https://www.teplarny.cz/cs/havarijni-odstavka-frycajova-143-145" class="news__item"><div class="news__date">16. pro 2026 - 18. pro 2026</div><div class="news__category"> Odstávky </div><h3>Havarijní odstávka Fryčajova 143, 145</h3></a>`);
  assert.deepEqual(fr.streets, ["Fryčajova"]);
  assert.deepEqual(fr.addresses.map((a) => a.co), ["143", "145"]);
  applyTbDetail(fr, "<p>Vážení občané,</p><p>V souladu s § 76 čl. 4 dle zákona 458/2000 bude dne 16.12.2026 od 7:30 do 18:00 hodin přerušena dodávka tepla a teplé vody.</p><p>Zákaznická linka</p>");
  assert.deepEqual([fr.start, fr.endEst], ["2026-12-16T07:30", "2026-12-16T18:00"]);
  const [kg] = parseTbList(`<a href="https://www.teplarny.cz/cs/havarijni-odstavka-kigginsova-12" class="news__item"><div class="news__date">17. pro 2026 - 19. pro 2026</div><div class="news__category"> Odstávky </div><h3>Havarijní odstávka Kigginsova 12</h3></a>`);
  applyTbDetail(kg, "<p>Vážení občané,</p><p>bude dne 17.12.2026 od 08:00 hod. do 20:00 hod. přerušena dodávka teplé a studené vody.</p><p>Zákaznická linka</p>");
  assert.deepEqual([kg.start, kg.endEst], ["2026-12-17T08:00", "2026-12-17T20:00"]);
});

test("voda: KHP krátké zprávy – jen dnešní a neskončené", async () => {
  const { parseKhp } = await import("../src/sources.js");
  const html = `<a href="/aktuality/aktualni-havarie/25-11-2026-hradec-kralove-ul-na-brehach-hradecka/" title="x" class="item"><h2>25.11.2026 Hradec Králové, ul. Na Břehách, Hradecká</h2><p class="date">25. listopad 2026</p><p>Dne 25.11.2026 dojde z důvodu opravy k odstávce pitné vody. Oprava od 8,00 do 15,00 hod. Náhradní zásobování bude zajištěno.</p></a>
<a href="/aktuality/aktualni-havarie/24-11-2026-x/" class="item"><h2>24.11.2026 Holohlavy, ul. Dlouhá</h2><p>Oprava do 15:00 hod.</p></a>`;
  const list = parseKhp(html, "2026-11-25T09:00");
  assert.equal(list.length, 1);
  const [o] = list;
  assert.equal(o.obec, "Hradec Králové");
  assert.deepEqual(o.streets, ["Na Břehách", "Hradecká"]);
  assert.equal(o.start, "2026-11-25T08:00");
  assert.equal(o.endEst, "2026-11-25T15:00");
  assert.equal(o.kind, "planovana");
  assert.deepEqual(o.relief, { nahradniZasobovani: true });
  assert.equal(parseKhp(html, "2026-11-25T16:00").length, 0, "po konci zmizí");
  const one = (t) => `<a href="/aktuality/x/" class="item"><h2>${t}</h2><p>Dne 4.12. dojde od 8,00 do 13,00 hod. k přerušení dodávky vody.</p></a>`;
  assert.deepEqual(parseKhp(one("4.12.2026 HK, ul. Brněnská pro čp. 1228 a 1264"), "2026-12-02T10:00")[0].streets, ["Brněnská"], "č. p. nejsou součást ulice (kontrola 2. 12.)");
  assert.equal(parseKhp(one("7.12.2026 Černilov čp.95"), "2026-12-02T10:00")[0].obec, "Černilov", "číslo popisné není součást obce (kontrola 7. 12.)");
  const nam = parseKhp(one("4.12.2026 Hradec Králové, Masarykovo náměstí"), "2026-12-02T10:00")[0];
  assert.deepEqual([nam.obec, nam.streets, nam.place], ["Hradec Králové", ["Masarykovo náměstí"], "Masarykovo náměstí · Hradec Králové"], "náměstí za čárkou je místo v obci (kontrola 11. 12.)");
  assert.deepEqual(parseKhp(one("4.12.2026 Lhota pod Libčany, Roudnice"), "2026-12-02T10:00")[0].streets, [], "další obec za čárkou není ulice");
  // zkratka „HK“ v titulku (kontrola 1. 12.: vznikla stránka /obec/hk bez polohy)
  const hk = `<a href="/aktuality/planovane-vyluky/3-12-2026-hk-ul-vachkova/" class="item"><h2>3.12.2026 HK, ul. Vachkova, Fučíkova</h2><p>Odstávka 8,00 - 10,00 hod.</p></a>`;
  const [h] = parseKhp(hk, "2026-12-01T11:00", { planned: true });
  assert.equal(h.obec, "Hradec Králové");
  assert.equal(h.geoQuery, "Vachkova, Hradec Králové");
});

test("ulice z textu poruchy a seznamy ulic", async () => {
  const { streetFromLocation, splitStreets } = await import("../src/sources.js");
  assert.equal(streetFromLocation("Místek, Palackého, čp. 127 - porucha na přípojce", ["Frýdek-Místek", "Místek"]), "Palackého");
  assert.equal(streetFromLocation("Průmyslová č.p. 368 - porucha na hydrantu", ["Mošnov PZ 2"]), "Průmyslová");
  assert.equal(streetFromLocation("Český Těšín, ul. Na Olšinách 365/4 - porucha", ["Český Těšín"]), "Na Olšinách");
  assert.equal(streetFromLocation("u ulice Čs. legii - vývěr vody na hřišti", ["Bohumín", "Nový Bohumín"]), "Čs. legii");
  assert.equal(streetFromLocation("Ke Koryčce u č.p. 757 - skrytá porucha", ["Kopřivnice"]), "Ke Koryčce");
  assert.equal(streetFromLocation("Třinec Oldřichovice 858 - vývěr vody", ["Třinec", "Oldřichovice"]), null);
  assert.equal(streetFromLocation("Dobrá 59 - porucha na H", ["Dobrá"]), null);
  assert.equal(streetFromLocation("Budišov nad Budišovkou, ul. Berounská 353: neteče voda*", ["Budišov nad Budišovkou"]), "Berounská");
  // 16. 12.: „u č. pop. 932“
  assert.equal(streetFromLocation("Orlová Lutyně, ul. Okružní u č. pop. 932 - vývěr vody", ["Orlová", "Lutyně"]), "Okružní");
  assert.deepEqual(splitStreets("Pražská a Gočárova"), ["Pražská", "Gočárova"]);
  assert.deepEqual(splitStreets("ul. Na Břehách, Hradecká"), ["Na Břehách", "Hradecká"]);
});

test("teplo: ČEZ Teplárenská (jen čísla popisná) a párování obec + č. p.", async () => {
  const { parseCezTeplo, expandCpList } = await import("../src/sources.js");
  const { hitsOutage } = await import("../src/notify.js");
  assert.deepEqual(expandCpList("3916, 3917-18, 3910-12"), ["3916", "3917", "3918", "3910", "3911", "3912"]);
  const [o] = parseCezTeplo('<h3>Chomutov </h3><p>bude dne <strong>30.11.2026 od 9:00 do 15:00 hod.</strong> přerušena dodávka tepla a teplé vody do objektů napojených z <strong>VS 53 Čechova, Chomutov.</strong></p><p> Odstávka se týká objektů: <strong>3916, 3917-18</strong></p><p>Kontakt: dispečink - 603 853 865</p>');
  assert.equal(o.obec, "Chomutov");
  assert.equal(o.start, "2026-11-30T09:00");
  assert.equal(o.endEst, "2026-11-30T15:00");
  assert.deepEqual(o.addresses.map((a) => a.cp), ["3916", "3917", "3918"]);
  assert.ok(!/603/.test(o.description || ""), "bez kontaktů");
  o.lat = 50.4547;
  o.lon = 13.4155;
  const sub = { nazev: "Čechova 3917, Chomutov", plna: "Čechova 3917/5, 43001 Chomutov", lat: 50.455, lon: 13.416 };
  assert.equal(hitsOutage(o, sub), true);
  assert.equal(hitsOutage(o, { ...sub, plna: "Čechova 3917/5, 43001 Jirkov" }), false, "jiná obec");
  assert.equal(hitsOutage(o, { ...sub, nazev: "Čechova 1, Chomutov", plna: "Čechova 1/5, 43001 Chomutov" }), false, "jiné č. p.");
});

test("voda: Vyškov, Rychnov, Náchod a časy z textu", async () => {
  const { timesFromText, parseVyskov, parseRychnov, parseNachod } = await import("../src/sources.js");
  assert.deepEqual(timesFromText("dne 25.11.2026 od 8:00 do 13:00"), { day: "2026-11-25", start: "2026-11-25T08:00", end: "2026-11-25T13:00" });
  assert.equal(timesFromText("dnes 23.11.2026 do 14:00 přerušena").end, "2026-11-23T14:00");
  assert.deepEqual(timesFromText("dne 9.12.2026 od 19:00 do 24:00 hod. a 10.12.2026 od 0:00 do 16:00 hod."), { day: "2026-12-09", start: "2026-12-09T19:00", end: "2026-12-10T16:00" });
  assert.equal(timesFromText("dne 9.12.2026 od 19:00 do 24:00 hod.").end, "2026-12-09T23:59");
  assert.deepEqual(timesFromText("Dne 15.10.-12.11.2026 bude"), { day: "2026-10-15", start: "2026-10-15T00:00", end: "2026-11-12T23:59" });
  const vy = parseVyskov('<article data-history-node-id="4311" class="event full"><h2><a href="/havarie-poruchy/x">Rousínov, V Sídlišti - porucha</a></h2><time datetime="2026-11-27T21:30:00Z">x</time> - <time datetime="2026-11-28T11:00:00Z">y</time><div class="field field--name-body x"><p>- odstávka</p></div></article>', "2026-11-27T00:00");
  assert.equal(vy[0].start, "2026-11-27T22:30");
  assert.equal(vy[0].endEst, "2026-11-28T12:00");
  assert.equal(vy[0].obec, "Rousínov");
  assert.deepEqual(vy[0].streets, ["V Sídlišti"]);
  assert.equal(vy[0].kind, "porucha");
  const rk = parseRychnov('<item><title>Odstávka vodovodu Prorubky</title><link>https://vakrk.cz/a</link><guid>g1</guid><category><![CDATA[Liberk]]></category><category><![CDATA[Omezení dodávek vody]]></category><description><![CDATA[Z důvodu přepojování bude dne 25.11.2026 od 8:00 do 13:00 přerušena dodávka pitné vody v Prorubkách. Cisterna s pitnou vodou přistavena nebude.]]></description></item>', "2026-11-24T00:00");
  assert.equal(rk[0].obec, "Liberk");
  assert.equal(rk[0].place, "Prorubky · Liberk");
  assert.equal(rk[0].relief, null);
  const na = parseNachod('<div id="aktualita_3842" class="item item-typ-2"><div class="title"><h3>Havárie - 27.11.2026 - Velké Poříčí, U Rubeny - Přerušení dodávky vody</h3></div><div class="text">Dne 27.11.2026 bude přerušena dodávka vody od 8:30 do 14 hodin. Vodárenský dispečink Náchod</div></div>', "2026-11-27T00:00");
  assert.equal(na[0].uid, "nachod:3842");
  assert.equal(na[0].start, "2026-11-27T08:30");
  assert.equal(na[0].endEst, "2026-11-27T14:00");
  assert.deepEqual(na[0].streets, ["U Rubeny"]);
  assert.ok(!/dispečink/.test(na[0].description));
});

test("voda: VaK Přerov bez podpisů a telefonů", async () => {
  const { parsePrerov } = await import("../src/sources.js");
  const html = `<div class="entry-content"><p>Přerov 26.11.2026</p><p><strong>Odstávka Přerov – ul. 9. května</strong></p><p>Vodovody a kanalizace Přerov, a.s. oznamují, že <strong>v sobotu dne 12.12.2026 bude v době od 8:00 do 12:00 přerušena dodávka pitné vody</strong>. <strong>Podrobnější informace na lince 800 167 427.</strong></p><p><em>Ing. Jan Novák<br>vedoucí provozu</em></p><hr/></div></article>`;
  const [o] = parsePrerov(html, "2026-12-01T00:00");
  assert.equal(o.obec, "Přerov");
  assert.deepEqual(o.streets, ["9. května"]);
  assert.equal(o.start, "2026-12-12T08:00");
  assert.equal(o.endEst, "2026-12-12T12:00");
  assert.ok(!/Novák|800 167/.test(JSON.stringify(o)));
});

test("našeptávač: číslo orientační má přednost před stejným číslem popisným", async () => {
  const { rankByHouseNumber } = await import("../src/ruian.js");
  const list = [{ nazev: "Nálepkova 70/71, Černá Pole, 60200 Brno" }, { nazev: "Nálepkova 319/70, Černá Pole, 60200 Brno" }];
  assert.equal(rankByHouseNumber(list, "Nálepkova 70, Brno")[0].nazev, "Nálepkova 319/70, Černá Pole, 60200 Brno");
  assert.equal(rankByHouseNumber(list, "Nálepkova")[0].nazev, list[0].nazev);
});

test("Přerov: titulek v <h3>, překlep v datu, obec z textu, „nedojde k přerušení“", async () => {
  const { parsePrerov, prerovTown, timesFromText } = await import("../src/sources.js");
  assert.equal(timesFromText("dne 3.12..2026 v době od 8:00 do 13:00").start, "2026-12-03T08:00");
  const html = `<div class="entry-content">
<p><strong>Oznámení přerušení dodávky vody &#8211; Sladovní ulice v Kojetíně</strong></p><p>Vodovody a kanalizace Přerov, a.s. oznamují, že dne 3.12..2026 v době od 8:00 do 13:00 bude přerušena dodávka pitné vody.</p><hr>
<h3 class="wp-block-heading">AKTUALIZACE &#8211; Oznámení – odstávka vody v Hranicích na Moravě, ulice Pod Bílým Kamenem</h3><p>Vodovody a kanalizace Přerov, a.s. oznamují, že dne 17.12.2026 od 8:00 do 12:00 bude přerušena dodávka vody.</p><hr>
<p><strong>Oznámení – čištění vodojemu ve Staměřicích</strong></p><p>Vodovody a kanalizace Přerov, a.s. oznamují, že dne 10.12.2026 od 8:00 do 12:00 bude přerušena dodávka vody v obcích Staměřice a Skoky. Zásobování zajištěno mobilními cisternami, které budou přistaveny.</p><hr>
<p><strong>Oprava havárie přivaděče</strong></p><p>Vodovody a kanalizace Přerov, a.s. oznamují, že dne 11.12.2026 nedojde k přerušení dodávky vody.</p>
</article>`;
  const r = parsePrerov(html, "2026-12-01T00:00");
  assert.deepEqual(r.map((o) => [o.obec, o.streets, o.start]), [
    ["Kojetín", ["Sladovní"], "2026-12-03T08:00"],
    ["Hranice", ["Pod Bílým Kamenem"], "2026-12-17T08:00"],
    ["Staměřice", [], "2026-12-10T08:00"],
    ["Skoky", [], "2026-12-10T08:00"], // druhá obec jako samostatný výpadek (kontrola 3. 12.)
  ]);
  assert.ok(r[2].relief?.nahradniZasobovani && r[3].relief?.nahradniZasobovani);
  assert.notEqual(r[2].uid, r[3].uid);
  assert.deepEqual([r[2].place, r[3].place], ["Staměřice", "Skoky"]);
  assert.ok(!r[2].uid.includes(":", "prerov:".length), "první obec má dosavadní uid");
  assert.equal(prerovTown("výtlak na vodojem Polkovice", "bude přerušena dodávka pro odběratele na výtlačném řadu"), "Polkovice", "vodojem = obec");
  assert.equal(prerovTown("výtlak", "na VDJ Přerov-Předmostí"), null);
});

test("Vyškov: článek bez titulku – místo z názvu přílohy", async () => {
  const { parseVyskov } = await import("../src/sources.js");
  const html = `<article data-history-node-id="4313" class="event is-promoted"><div class="content"><time datetime="2026-12-01T06:30:00Z">01.12.2026 - 07:30</time> - <time datetime="2026-12-01T11:00:00Z">01.12.2026 - 12:00</time>
<div class="field--name-body"><p>Z důvodu havárie bude přerušena dodávka vody.</p></div>
<a class="file-preview" href="x.png" title="Pustiměř - porucha 1.12.2026.png"></a></div></article>`;
  const r = parseVyskov(html, "2026-11-30T16:00");
  assert.deepEqual(r.map((o) => [o.uid, o.obec, o.kind, o.start, o.endEst]), [["vyskov:4313", "Pustiměř", "porucha", "2026-12-01T07:30", "2026-12-01T12:00"]]);
});

test("BVK „sudá/lichá“ a Náchod „Dopravní omezení“", async () => {
  const { bvkStreets, parseNachod } = await import("../src/sources.js");
  assert.deepEqual(bvkStreets("Drobného sudá č. 48 -76, lichá 43 - 51<br>Nálepkova, lichá č.59-139"), ["Drobného", "Nálepkova"]);
  assert.deepEqual(bvkStreets("proti"), [], "upřesnění „proti“ není ulice (kontrola 5. 12.)");
  const html = `<div id="aktualita_1"><h3>Rekontrukce - 15.10.-12.12.2026 - Velké Poříčí - Dopravní omezení</h3><div class="text">Uzavírka.</div></div>
<div id="aktualita_2"><h3>Havárie - 1.12.2026 - Velké poříčí, U Rubeny - Přerušení dodávky vody</h3><div class="text">Od 8:30 do 12:00.</div></div>`;
  assert.deepEqual(parseNachod(html, "2026-11-30T10:00").map((o) => [o.uid, o.obec]), [["nachod:2", "Velké Poříčí"]]);
});

test("SmVaK: ulice z dotčené oblasti", async () => {
  const { smvakAreaStreets } = await import("../src/sources.js");
  assert.deepEqual(smvakAreaStreets("ul. Rychvaldská, Hraniční, Jindřišská, U Letiště; dle mapy"), ["Rychvaldská", "Hraniční", "Jindřišská", "U Letiště"]);
  // ulice s číslem domu před „ul.“ (Opava, kontrola 4. 12.)
  assert.deepEqual(smvakAreaStreets("Dostojevského 1646/7 a část ul. Tolstého"), ["Dostojevského", "Tolstého"]);
  assert.deepEqual(smvakAreaStreets("celá obec a ul. Hlavní"), ["Hlavní"], "text bez čísla domu před „ul.“ není ulice");
  assert.deepEqual(smvakAreaStreets("část ulice Suvorovova u TS, dle mapového podkladu"), ["Suvorovova"], "„u TS“ upřesňuje místo");
  assert.deepEqual(smvakAreaStreets("ul. Dlouhá u č.p. 12, Krátká"), ["Dlouhá", "Krátká"]);
  assert.deepEqual(smvakAreaStreets("Nákladní 400, Pekařská 408, 387, 401, 167, 41 - viz mapka"), ["Nákladní", "Pekařská"], "výčet adres bez „ul.“");
  assert.deepEqual(smvakAreaStreets("ZŠ a MŠ F. Hrubína - viz. mapka"), []);
  assert.deepEqual(smvakAreaStreets("Výměník HTS PS 105 = teplá voda"), []);
  assert.deepEqual(smvakAreaStreets("zahrádky"), []);
  assert.deepEqual(smvakAreaStreets("ulice náměstí Sigmunda Freuda, Karla Čapka, Ostravská, dle mapového podkladu"), ["náměstí Sigmunda Freuda", "Karla Čapka", "Ostravská"]);
  assert.deepEqual(smvakAreaStreets("části ulic: Ke Koryčce a Javorová"), ["Ke Koryčce", "Javorová"]);
  assert.deepEqual(smvakAreaStreets("bez vody zčásti ul. 17. listopadu, Božkova, rest. Skleník; nižší tlak na ul. Za Splavem"), ["17. listopadu", "Božkova"]);
  assert.deepEqual(smvakAreaStreets("ul. Englišova č. 4, 7, ul. Palackého č. 27"), ["Englišova", "Palackého"]);
  assert.deepEqual(smvakAreaStreets("místní část Papratná, Bartošky, dle mapového podkladu"), []);
  assert.deepEqual(smvakAreaStreets("část ul. Havlíčkova č.p. 417, Statková, Englišova 95"), ["Havlíčkova", "Statková", "Englišova"]);
  assert.deepEqual(smvakAreaStreets("Balzacova Dlouhá třída Emila Holuba"), []);
});

test("VAS: ulice z titulku jen tam, kde je zdroj jmenuje", async () => {
  const { vasStreets } = await import("../src/sources.js");
  assert.deepEqual(vasStreets("Komenského ulice"), ["Komenského"]);
  assert.deepEqual(vasStreets("celá ul. Vinohrady, bytové domy na ul. Loucká v horní části"), ["Vinohrady", "Loucká"]);
  assert.deepEqual(vasStreets("Objekty na přivaděči Dyje - Hodonice, č.p. 75"), []);
});

test("nové vodárny: ŠPVS (JSON), VaK Kroměříž (tabulka), VaK Mladá Boleslav (karty)", async () => {
  const { parseSpvs, parseKm, parseMb, kmTimes } = await import("../src/sources.js");
  const spvs = parseSpvs(
    [
      { id: 86, type: "porucha", start_at: "2026-11-29 10:30:00", estimated_end_at: "2026-11-29 15:00:00", nahradni_zasobovani: true, obec_nazev: "Šumperk", cast_obce_nazev: null, ulice: [{ nazev: "Zborovská", cisla_poznamka: "část" }] },
      { id: 85, type: "odstavka", start_at: "2026-11-24 08:30:00", estimated_end_at: "2026-11-24 12:00:00", obec_nazev: "Velké Losiny", ulice: [] },
    ],
    "2026-11-29T11:00",
  );
  assert.equal(spvs.length, 1); // skončená vynechána
  assert.deepEqual([spvs[0].uid, spvs[0].kind, spvs[0].obec, spvs[0].streets, spvs[0].start, spvs[0].endEst, spvs[0].relief?.nahradniZasobovani], ["spvs:86", "porucha", "Šumperk", ["Zborovská"], "2026-11-29T10:30", "2026-11-29T15:00", true]);

  assert.deepEqual(kmTimes("15.11.2026", "22:30 - 16.11.2026 15:00 hod."), { start: "2026-11-15T22:30", end: "2026-11-16T15:00" });
  const km = parseKm(
    `<table><tr><th>Datum</th></tr><tr><td>27.11.2026</td><td><p>Kroměříž, Havlíčkova 3931/116</p></td><td><p>7:30 - 11:00 hod.</p></td><td>Porucha na vodovodním řadu.</td><td><p>Přerušeno</p></td></tr>
     <tr><td>26.11.2026</td><td><p>Kroměříž, Kotojedy</p></td><td><p>10:15 - 15:00 hod.</p></td><td>Montážní práce</td><td></td></tr>
     <tr><td>25.11.2026</td><td><p>Podhradní Lhota 70</p></td><td><p>9:15 - 13:00 hod.</p></td><td>Porucha</td><td></td></tr></table>`,
    "2026-11-20T00:00",
  );
  assert.deepEqual(km.map((o) => [o.obec, o.castObce, o.streets, o.kind]), [["Kroměříž", null, ["Havlíčkova"], "porucha"], ["Kroměříž", "Kotojedy", [], "planovana"], ["Podhradní Lhota", null, [], "porucha"]]);
  // 19. 12.: „Chrášťany a Kurovice“ = dvě obce, každá svůj výpadek (první si nechá původní uid)
  const km2 = parseKm(`<table><tr><th>Datum</th></tr><tr><td>21.12.2026</td><td><p>Chrášťany a Kurovice</p></td><td><p>8:00 - 12:00 hod.</p></td><td>Montážní práce</td><td></td></tr></table>`, "2026-12-19T00:00");
  assert.deepEqual(km2.map((o) => o.obec), ["Chrášťany", "Kurovice"]);
  assert.ok(!km2[0].uid.includes(":", 3) && km2[1].uid.endsWith(":1"));

  const mb = parseMb(
    `<div class="c-Card c-Card--alt x"><span class="c-Pill d"><span>Havárie</span></span><div class="c-Card-term fw-normal">Datum a čas:</div><div class="c-Card-desc"><span class="h5">02.12.2026 08:00-18:00</span></div><span class="c-Card-term fw-normal">Číslo:</span><span class="h5 ps-16">8381</span><div class="c-Card-term fw-normal">Místo:</div><div class="c-Card-desc"><span class="h5">Zdětín<br></span></div><div class="c-Card-term fw-normal">Důvod:</div><div class="c-Card-desc"><span class="h5">Havárie vodovodního řadu</span></div><div class="c-Card-term fw-normal">Náhradní zásobování:</div><div class="c-Card-desc"><span class="h5">Ne</span></div><div class="c-Wysiwyg"><p>Předzásobte se.</p></div></div>`,
    "2026-12-01T00:00",
  );
  assert.deepEqual([mb[0].uid, mb[0].obec, mb[0].kind, mb[0].start, mb[0].endEst, mb[0].relief], ["mb:8381", "Zdětín", "porucha", "2026-12-02T08:00", "2026-12-02T18:00", null]);
});

test("VAK Pardubice: odkazy ze sekce aktuálních informací a článek s ustáleným textem", async () => {
  const { pceLinks, parsePceArticle } = await import("../src/sources.js");
  assert.deepEqual(pceLinks(`<a href="/novinky/stare">x</a><div id="akthavarie"></div><a href="/novinky/upozorneni-181">a</a><a href="/novinky/upozorneni-181">b</a><div id="nahlaseni"></div><a href="/novinky/jine">c</a>`), ["/novinky/upozorneni-181"]);
  const html = `<meta property="og:title" content="Plánované přerušení dodávky pitné vody"><h1>Plánované přerušení dodávky pitné vody</h1><p>Oznamujeme občanům města Pardubice, že dne 30.11.2026, dojde k přerušení dodávky pitné vody v části ulic U Divadla,Karla IV,Jiráskova a Jindřišská . Plánované omezení dodávky pitné vody, bude probíhat od 9:00 do 17:00 hod. Na místě bude zajištěno náhradní zásobování pitnou vodou. Děkujeme za pochopení.</p>`;
  const o = parsePceArticle(html, "/novinky/upozorneni-181", "2026-11-29T00:00");
  assert.deepEqual([o.uid, o.obec, o.streets, o.start, o.endEst, o.kind, Boolean(o.relief?.nahradniZasobovani)], ["pce:upozorneni-181", "Pardubice", ["U Divadla", "Karla IV", "Jiráskova", "Jindřišská"], "2026-11-30T09:00", "2026-11-30T17:00", "planovana", true]);
  assert.match(o.description, /^Oznamujeme/);
  assert.equal(parsePceArticle(html, "/novinky/upozorneni-181", "2026-12-01T00:00"), null); // skončilo
  // 8. 12.: datum slovem a den havárie před dnem odstávky; ulice z věty o odstávce, ne z místa havárie
  const h2 = `<meta property="og:title" content="Havárie – vodovodní řad Pardubice"><p>Oznamujeme občanům města Pardubice, že dne 7. prosince 2026 v ulici Kosmonautů, došlo k havárii vodovodního řadu. Odstávka pitné vody z důvodu opravy havárie bude probíhat v ulicích Kosmonautů, Stavbařů a Rosická dne 8. prosince 2026 od 8:00 do 15:00 hod. Na místě bude zajištěno náhradní zásobování pitnou vodou. Děkujeme za pochopení.</p>`;
  const o2 = parsePceArticle(h2, "/novinky/havarie-vodovodni-rad-219", "2026-12-08T09:40");
  assert.deepEqual([o2.kind, o2.streets, o2.start, o2.endEst], ["porucha", ["Kosmonautů", "Stavbařů", "Rosická"], "2026-12-08T08:00", "2026-12-08T15:00"]);
});

test("VaK Břeclav: oznámení s obcemi v titulku, akcie a úpis se přeskočí", async () => {
  const { parseBv } = await import("../src/sources.js");
  const posts = [
    { id: 1, link: "https://www.vak-bv.cz/x", title: { rendered: "Oznámení o přerušení dodávky vody &#8211; Týnec, Tvrdonice a Lanžhot" }, content: { rendered: "<p>V úterý 8.12.2026 bude přerušena dodávka vody. Předpokládaná doba odstávky vody je od 11:00 hod. do 20:00 hod.</p>" } },
    { id: 2, title: { rendered: "Oznámení o přednostním právu a veřejné nabídce na úpis akcií k 30.10.2026" }, content: { rendered: "" } },
    { id: 3, title: { rendered: "Porucha v Břeclavi na ul. Na Pěšině" }, content: { rendered: "<p>dne 13.10.2026 přerušena dodávka</p>" } },
  ];
  const l = parseBv(posts, "2026-12-01T00:00");
  assert.deepEqual(l.map((o) => [o.obec, o.start, o.endEst, o.kind]), [["Týnec", "2026-12-08T11:00", "2026-12-08T20:00", "planovana"], ["Tvrdonice", "2026-12-08T11:00", "2026-12-08T20:00", "planovana"], ["Lanžhot", "2026-12-08T11:00", "2026-12-08T20:00", "planovana"]]);
  const p = parseBv([posts[2]], "2026-10-13T08:00");
  assert.deepEqual([p[0].obec, p[0].streets, p[0].kind], ["Břeclav", ["Na Pěšině"], "porucha"]);
});

test("VaK Havlíčkův Brod: bloky odstávek z ručně psané stránky, přeškrtnuté a obecné upozornění vynechá", async () => {
  const { parseHb } = await import("../src/sources.js");
  const html = `<div class="item-page"><h1>Poruchy, odstávky, opravy</h1><p><span><strong>Odstávka pitné vody v obci  Novotnův Dvůr 1.12.2026</strong></span></p><p>Dobrý den, 1.12.2026 bude odstávka pitné vody v Novotnově Dvoře č.p.110,103.</p><p>Odstávka pitné vody bude od 8-11 hod z důvodu opravy vodovodu.</p><p><strong>-------------------------</strong></p><p><strong>Důležité upozornění</strong></p><p>Od října do prosince 2026 může docházet k výpadkům.</p><p><span style="text-decoration: line-through;"><strong>Odstávka v obci Lípa 2.12.2026</strong> od 8-9 hod</span></p></div><div class="span4 content-sidebar"></div>`;
  const l = parseHb(html, "2026-11-30T17:00");
  assert.deepEqual(l.map((o) => [o.obec, o.start, o.endEst, o.kind]), [["Novotnův Dvůr", "2026-12-01T08:00", "2026-12-01T11:00", "planovana"]]);
  assert.match(l[0].description, /^Dobrý den/);
  // 18. 12.: span uvnitř <strong>, rok „26“, město v 6. pádě a ulice velkými písmeny
  const ch = `<div class="item-page"><h1>Poruchy, odstávky, opravy</h1><p><span style="font-size: 14pt;"><strong> <span style="font-size: 12pt;">AKTUÁLNĚ 18.12.26 - PORUCHA V CHOTĚBOŘI UL. ŽELEZNOHORSKÁ</span></strong></span></p><p><span style="font-size: 10pt;">Aktuálně řešíme poruchu v ul. Železnohorská a budeme zavírat vodu v celé ulici, a to cca od 15:45 do 18h !! Cisterna by měla být umístěna před domov seniorů.</span></p><p>---------------------------------------- </p><p><span style="text-decoration: underline;"><strong>Důležité upozornění</strong></span></p><p>Od října do prosince 2026 probíhá rekonstrukce vodovodu v Golčově Jeníkově.</p><p><span style="text-decoration: line-through;"><strong>Momentálně neevidujeme žádné další poruchy a odstávky.</strong></span></p></div><div class="span4 content-sidebar"></div>`;
  const c = parseHb(ch, "2026-12-18T15:00");
  assert.deepEqual(c.map((o) => [o.obec, o.streets, o.place, o.start, o.endEst, o.kind, o.geoQuery]), [["Chotěboř", ["Železnohorská"], "Železnohorská · Chotěboř", "2026-12-18T15:45", "2026-12-18T18:00", "porucha", "Železnohorská, Chotěboř"]]);
  assert.match(c[0].description, /^Aktuálně řešíme/);
  assert.equal(parseHb(ch, "2026-12-18T18:30").length, 0);
  // 24. 12.: celá věta tučně, „v části obce X(viz mapa) z důvodu …“
  const roz = `<div class="item-page"><h1>Poruchy, odstávky, opravy</h1><p><strong>Dne 24.12.2026 nepoteče voda od 9:00 do 15 :00 v části obce Rozsochatec(viz mapa) z důvodu opravy havárie na vodovodním potrubí. Děkujeme za pochopení. VaK HB as</strong></p><p>----------------------------</p></div>`;
  assert.deepEqual(parseHb(roz, "2026-12-24T06:00").map((o) => [o.obec, o.place, o.geoQuery, o.start, o.endEst, o.kind]), [["Rozsochatec", "Rozsochatec", "Rozsochatec", "2026-12-24T09:00", "2026-12-24T15:00", "porucha"]]);
  // neznámé město v 6. pádě se nehádá
  assert.equal(parseHb(ch.replace("CHOTĚBOŘI", "KOCOURKOVĚ"), "2026-12-18T15:00").length, 0);
});

test("VODAKVA Karlovy Vary: export z dispečinku (windows-1250)", async () => {
  const { parseKv } = await import("../src/sources.js");
  const { decodeCp1250 } = await import("../src/http.js");
  assert.equal(decodeCp1250(Uint8Array.from([0x9e, 0xe8, 0xf8, 0x8a])), "žčřŠ");
  const html = `<body><p> Dne <B>30.11.2026</B> v <B>18:00</B> bude přerušena dodávka pitné vody v lokalitě <B>Verušičky (výpadek čerpací stanice); </B> z důvodu opravy havárie vodovodního potrubí. Předpokládané ukončení <B>30.11.2026</B> v <B>23:00</B>. </p>
    <p> Dne <B>2.12.2026</B> v <B>8:00</B> bude přerušena dodávka pitné vody v lokalitě <B>Karlovy Vary, ul. Pražská; </B> z důvodu plánované opravy. Předpokládané ukončení <B>2.12.2026</B> v <B>14:00</B>. </p></body>`;
  const l = parseKv(html, "2026-11-30T23:30");
  assert.equal(l[0].geoMaxKm, 90); // VODAKVA zásobuje i Stříbro a Tachovsko
  assert.deepEqual(l.map((o) => [o.obec, o.streets, o.kind, o.start, o.endEst]), [["Verušičky", [], "porucha", "2026-11-30T18:00", "2026-11-30T23:00"], ["Karlovy Vary", ["Pražská"], "planovana", "2026-12-02T08:00", "2026-12-02T14:00"]]);
  assert.match(l[0].description, /výpadek čerpací stanice/);
  assert.equal(parseKv(html, "2026-12-03T00:00").length, 1); // plánovaná po konci zmizí, porucha zůstává, dokud ji hlásí
  // 11. 12.: „K. Vary - Rybáře“ -> obec Karlovy Vary, část Rybáře
  const [kvr] = parseKv(`<p> Dne <B>11.12.2026</B> v <B>11:00</B> bude přerušena dodávka pitné vody v lokalitě <B>K. Vary - Rybáře; ul. Chomutovská </B> z důvodu opravy havárie vodovodního potrubí. Předpokládané ukončení <B>11.12.2026</B> v <B>15:00</B>. </p>`, "2026-12-11T10:00");
  assert.deepEqual([kvr.obec, kvr.castObce, kvr.streets, kvr.place, kvr.geoQuery], ["Karlovy Vary", "Rybáře", ["Chomutovská"], "Chomutovská · Karlovy Vary – Rybáře", "Chomutovská, Karlovy Vary"]);
  const z = parseKv(`<p> Dne <B>1.12.2026</B> v <B>9:00</B> bude přerušena dodávka pitné vody v lokalitě <B>Žlutice; ul. Čechova a části ul. Purkyňova; </B> z důvodu opravy havárie vodovodního potrubí. Předpokládané ukončení <B>1.12.2026</B> v <B>13:00</B>. </p>`, "2026-12-01T08:00");
  assert.deepEqual([z[0].obec, z[0].streets], ["Žlutice", ["Čechova", "Purkyňova"]]);
  // 8. 12.: poznámka o nízkém tlaku v okolních obcích není ulice
  const b = parseKv(`<p> Dne <B>8.12.2026</B> v <B>9:00</B> bude přerušena dodávka pitné vody v lokalitě <B>Bor u Tachova; ul. Strážská, v obci Nový Dvůr a Boječnice může být nízký tlak vody </B> z důvodu opravy havárie vodovodního potrubí. Předpokládané ukončení <B>8.12.2026</B> v <B>12:00</B>. </p>`, "2026-12-08T08:00");
  assert.deepEqual([b[0].obec, b[0].streets], ["Bor u Tachova", ["Strážská"]]);
});

test("locateAddresses: bez nalezené adresy hrubá poloha obce, neúspěch se pamatuje", async () => {
  const orig = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (u) => {
    const q = new URL(u).searchParams.get("SingleLine");
    asked.push(q);
    const hit = q === "Staré Hradiště" ? [{ score: 100, location: { x: 15.78, y: 50.06 } }] : [];
    return new Response(JSON.stringify({ candidates: hit }), { headers: { "content-type": "application/json" } });
  };
  try {
    const mk = (obec) => [{ uid: `eop:${obec}`, obec, addresses: [{ t: "Fáblovka 400" }] }];
    const [o] = await locateAddresses(mk("Staré Hradiště"), [], 15);
    assert.deepEqual([o.lat, o.lon, o.geoCoarse], [50.06, 15.78, true]);
    const [x] = await locateAddresses(mk("Nikde"), [], 15);
    assert.equal(x.lat, undefined);
    assert.equal(x.geoTownMiss, true);
    asked.length = 0;
    const [o2] = await locateAddresses(mk("Staré Hradiště"), [o], 15);
    const [x2] = await locateAddresses(mk("Nikde"), [x], 15);
    assert.deepEqual(asked, []); // z minulého stavu, bez nových dotazů
    assert.equal(o2.geoCoarse, true);
    assert.equal(x2.geoTownMiss, true);
  } finally {
    globalThis.fetch = orig;
  }
});

test("teplo Plzeň a Brno: samotné číslo je č. o. (Lábkova 16 = Lábkova 921/16)", async () => {
  const { expandHouse } = await import("../src/sources.js");
  const { hitsOutage } = await import("../src/notify.js");
  assert.deepEqual(expandHouse("Lábkova 16", { orient: true }), [{ t: "Lábkova 16", s: "Lábkova", cp: null, co: "16" }]);
  assert.deepEqual(expandHouse("Hradecká 555"), [{ t: "Hradecká 555", s: "Hradecká", cp: "555", co: null }]); // EOP: č. p.
  assert.equal(expandHouse("Lábkova 2424", { orient: true })[0].cp, "2424");
  const o = { obec: "Plzeň", addresses: expandHouse("Lábkova 16", { orient: true }) };
  const sub = (plna) => ({ nazev: plna.split(",")[0], plna, lat: 49.74, lon: 13.35 });
  assert.equal(hitsOutage(o, sub("Lábkova 921/16, Skvrňany, 31800 Plzeň")), true);
  assert.equal(hitsOutage(o, sub("Lábkova 16/3, Skvrňany, 31800 Plzeň")), false); // č. p. 16 je jiný dům
});

test("geokódování: těžiště okresu/ORP se nebere, staré polohy se spočítají znovu", async () => {
  const orig = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = async () => {
    asked++;
    return new Response(
      JSON.stringify({
        candidates: [
          { score: 100, attributes: { Type: "Okres" }, location: { x: 14.082, y: 50.2 } },
          { score: 100, attributes: { Type: "ObecSRozsirenouPusobnosti" }, location: { x: 14.078, y: 50.13 } },
          { score: 100, attributes: { Type: "Obec" }, location: { x: 14.111, y: 50.149 } },
        ],
      }),
    );
  };
  try {
    const mk = () => [{ uid: "x:1", src: "cez", obec: "Kladno", geoQuery: "Kladno", streets: [], geoNear: [50.1, 14.1] }]; // cez: bez kontroly části obce
    const old = [{ uid: "x:1", geoQuery: "Kladno", lat: 50.2, lon: 14.082 }]; // poloha okresu z dřívější verze
    const [o] = await locateByQuery(mk(), old, 5);
    assert.deepEqual([o.lat, o.lon, asked], [50.149, 14.111, 1]);
    const [o2] = await locateByQuery(mk(), [o], 5);
    assert.deepEqual([o2.lat, asked], [50.149, 1]); // nová verze se už nepočítá znovu
    // bez rozpočtu: stará poloha zůstane (výpadek nezmizí z mapy) a přepočítá se, až rozpočet bude
    const [o3] = await locateByQuery(mk(), old, 0);
    assert.deepEqual([o3.lat, o3.lon, o3.geoV, asked], [50.2, 14.082, undefined, 1]);
    const [o4] = await locateByQuery(mk(), [o3], 5);
    assert.deepEqual([o4.lat, asked], [50.149, 2]);
  } finally {
    globalThis.fetch = orig;
  }
});

test("geokódování: neúspěch s užším dosahem se po rozšíření (geoMaxKm) zkusí znovu – VODAKVA, Stříbro", async () => {
  const { locateByQuery } = await import("../src/sources.js");
  const orig = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = async () => (asked++, new Response(JSON.stringify({ candidates: [{ score: 100, address: "Stříbro", attributes: { Type: "Obec" }, location: { x: 13.0, y: 49.753 } }] })));
  try {
    const mk = (extra = {}) => [{ uid: "kv:1", src: "kv", obec: "Stříbro", geoQuery: "Stříbro", streets: [], geoNear: [50.23, 12.87], ...extra }];
    const [miss] = await locateByQuery(mk(), [], 5); // 54 km od Karlových Varů – mimo výchozích 40 km
    assert.equal(miss.lat, undefined);
    assert.equal(miss.geoMiss, true);
    const [again] = await locateByQuery(mk(), [miss], 5);
    assert.equal(again.geoMiss, true); // stejný dosah: neúspěch se drží, nehledá se znovu
    const before = asked;
    const [hit] = await locateByQuery(mk({ geoMaxKm: 90 }), [miss], 5);
    assert.ok(asked > before);
    assert.deepEqual([hit.lat, hit.lon], [49.753, 13.0]);
  } finally {
    globalThis.fetch = orig;
  }
});

test("geokódování: chybová odpověď geokodéru je chyba, ne „nenalezeno“", async () => {
  const { geocodeNear, placeCandidates } = await import("../src/sources.js");
  assert.deepEqual(placeCandidates({ candidates: [] }), []);
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 500, message: "Unable to complete operation." } }));
  try {
    await assert.rejects(geocodeNear("Myslivecká, Staňkovice", [49.8, 15.5]), /geokodér bez kandidátů/);
  } finally {
    globalThis.fetch = orig;
  }
});

test("geokódování: přesná shoda názvu před blízkostí ke středu oblasti", async () => {
  const { geocodeNear } = await import("../src/sources.js");
  const orig = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        candidates: [
          { score: 100, address: "Návsí", attributes: { Type: "Obec" }, location: { x: 18.758, y: 49.592 } },
          { score: 100, address: "K Návsi, Ostrava", attributes: { Type: "Ulice" }, location: { x: 18.329, y: 49.861 } },
        ],
      }),
    );
  try {
    assert.deepEqual(await geocodeNear("Návsí", [49.82, 18.26]), { lat: 49.592, lon: 18.758 });
  } finally {
    globalThis.fetch = orig;
  }
});

test("Rychnov: zpráva o odložení zruší původní odstávku ve stejné obci a dni", async () => {
  const { parseRychnov } = await import("../src/sources.js");
  const item = (title, text, obec = "Liberk", g = title) => `<item><title>${title}</title><link>https://vakrk.cz/a</link><guid>${g}</guid><category><![CDATA[${obec}]]></category><description><![CDATA[${text}]]></description></item>`;
  const orig = item("Odstávka vodovodu Prorubky", "Dne 25.11.2026 od 8:00 do 13:00 bude přerušena dodávka pitné vody v Prorubkách.");
  const other = item("Odstávka vodovodu Liberk", "Dne 27.11.2026 od 8:00 do 13:00 bude přerušena dodávka pitné vody.", "Liberk", "g2");
  const off = item("Odložení odstávky Prorubky", "Odstávka vody plánovaná na 25. 11. 2026 se odkládá.", "Liberk", "g3");
  assert.equal(parseRychnov(orig + other, "2026-11-24T00:00").length, 2);
  assert.deepEqual(parseRychnov(orig + other + off, "2026-11-24T00:00").map((o) => o.start.slice(0, 10)), ["2026-11-27"]);
});

test("Havárie vodáren Veolia z webů (8. 12.): SVAS tabulka TIS, Vodárna Zlín a SMV články", async () => {
  const { parseSvasHavarie, svasStreets, parseVeoliaArticles, veoliaPlace, VEOLIA_WEB } = await import("../src/sources.js");
  const svas = `<h2 class="h2big">Přehled řešených havárií k 08. 12. 2026, 10:30</h2><div class="havarie sortable"><div class="hrow filter-m"><div class="hcol">Obec</div><div class="hcol">Část obce</div><div class="hcol">Adresa</div><div class="hcol hnomob">Vliv</div><div class="hcol hnomob">NZV</div><div class="hcol hnomob">Upřesnění</div></div>
    <div class="hrow"><div class="hcol hcol-s">Jeneč<span class="hnoweb hyesmob">, </span></div><div class="hcol hcol-s">Jeneč<span class="hnoweb hyesmob">, </span></div><div class="hcol hcol-s">Májová 192</div><div class="hcol"><strong class="hnoweb hyesmob">Přehled výluk zásobování: </strong><a href="/aktuality/aktualni-havarie-vody/?action=detail&hId=10735878&show=impacts" class="fillwindow">Ano</a></div><div class="hcol"><strong class="hnoweb hyesmob">Přehled náhradního zásobování: </strong>-</div><div class="hcol hsm"><strong class="hnoweb hyesmob">Upřesnění: </strong>Předpoklad&nbsp;do&nbsp;14:00</div></div>
    <div class="hrow"><div class="hcol hcol-s">Řepín<span class="hnoweb hyesmob">, </span></div><div class="hcol hcol-s">Řepín<span class="hnoweb hyesmob">, </span></div><div class="hcol hcol-s"></div><div class="hcol">-</div><div class="hcol">-</div><div class="hcol hsm">Předpoklad do 13:00</div></div></div>`;
  const rows = parseSvasHavarie(svas);
  assert.deepEqual(rows.map((r) => [r.hid, r.obec, r.cast, r.adresa, r.until, r.at]), [["10735878", "Jeneč", null, "Májová 192", "14:00", "2026-12-08T10:30"], [rows[1].hid, "Řepín", null, "", "13:00", "2026-12-08T10:30"]]);
  assert.equal(rows[0].impactsUrl, "https://www.svas.cz/aktuality/aktualni-havarie-vody/?action=detail&hId=10735878&show=impacts");
  assert.deepEqual(svasStreets(["Jeneč, Jeneč, Příčná", "Jeneč, Jeneč, Májová"]), ["Příčná", "Májová"]);
  assert.deepEqual(svasStreets(["Pečice, Pečice, E1", "Pečice, Pečice, 99"]), []);
  // 1. SčV (10. 12.): stejná tabulka TIS, odkaz na dotčené adresy musí vést na 1scv.cz, ne na svas.cz
  const { TIS_HAVARIE } = await import("../src/sources.js");
  const scv = parseSvasHavarie(svas.replace("Jeneč", "Pečice").replace("/aktuality/aktualni-havarie-vody/", "/aktuality/havarie-vody/"), TIS_HAVARIE.scv1.url);
  assert.equal(scv[0].obec, "Pečice");
  assert.equal(scv[0].impactsUrl, "https://www.1scv.cz/aktuality/havarie-vody/?action=detail&hId=10735878&show=impacts");
  assert.equal(TIS_HAVARIE.scv1.provider, "veolia-scv");
  // 20. 12.: „Upřesnění: Do 21. 12. 2026, 12:00“ – konec v jiný den (dřív konec prázdný)
  const [pe] = parseSvasHavarie(svas.replace("Předpoklad&nbsp;do&nbsp;14:00", "Do&nbsp;21.&nbsp;12.&nbsp;2026,&nbsp;12:00"));
  assert.deepEqual([pe.until, pe.untilDay], ["12:00", "2026-12-21"]);
  assert.equal(rows[0].untilDay, null);
  // prázdný stav (15. 12.): bez nadpisu i tabulky, jen věta – žádné havárie, ne chyba zdroje
  assert.deepEqual(parseSvasHavarie("<p>Havárie můžete nahlásit … V tuto chvíli nejsou hlášeny žádné havárie.</p>"), []);
  assert.throws(() => parseSvasHavarie("<h1>Údržba</h1>"), /neznámý formát/);
  // Nebužely (Mělnicko) jsou 44 km od středu území – obecný limit 40 km je zahazoval
  const { geocodeNear, SVAS_GEO } = await import("../src/sources.js");
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ score: 100, address: "Nebužely", location: { x: 14.5908, y: 50.3903 }, attributes: { Type: "Obec" } }] }), { headers: { "content-type": "application/json" } });
  try {
    assert.deepEqual(await geocodeNear("Nebužely", SVAS_GEO.near, SVAS_GEO.maxKm), { lat: 50.3903, lon: 14.5908 });
    assert.equal(await geocodeNear("Nebužely", SVAS_GEO.near, 40), null);
  } finally {
    globalThis.fetch = origFetch;
  }
  const vz = `<div class="row list-page"><div class="col-xs-12 item"><div class="inside"><time datetime="2026-12-08">8. prosince 2026</time><h3 class="title"><a href="/aktuality/havarie-vody/otrokovice-cast/" title="x">Otrokovice, část ul. Svobodova, Družstevní, Jiráskova</a></h3><div class="text"><p>Přibližně v 9:15 hod. došlo k přerušení dodávky vody z důvodu havárie. Náhradní zásobování z důvodu mrazů nezajišťujeme. Předpokládané obnovení dodávky vody dnes, cca do 14:00 hod.</p></div></div></div>
    <div class="col-xs-12 item"><div class="inside"><time datetime="2026-12-08">8. prosince 2026</time><h3 class="title"><a href="/aktuality/havarie-vody/louky/">Zlín- Louky ,ul. Záhumení I. - IV. , část ul. Hasičská</a></h3><div class="text"><p>Přibližně v 8:45 hod. došlo k přerušení dodávky vody z důvodu havárie. Předpokládané obnovení dodávky vody dnes, cca do 13:00 hod. Dodávka vody obnovena v 10:30 hod.</p></div></div></div>
    <div class="col-xs-12 item"><div class="inside"><time datetime="2026-12-04">4. prosince 2026</time><h3 class="title"><a href="/aktuality/havarie-vody/nad-pramenem/">Zlín, Nad Pramenem 338</a></h3><div class="text"><p>Přibližně v 18:30 hod. došlo k přerušení dodávky vody z důvodu havárie. Předpokládané obnovení dodávky vody 7-9.12.2026</p></div></div></div>
    <div class="col-xs-12 item"><div class="inside"><time datetime="2026-11-20">20. listopadu 2026</time><h3 class="title"><a href="/aktuality/havarie-vody/stara/">Zlín, Stará</a></h3><div class="text"><p>Přibližně v 8:00 hod. došlo k přerušení dodávky vody.</p></div></div></div></div> Důležité odkazy`;
  const z = parseVeoliaArticles(vz, VEOLIA_WEB.vzh, "2026-12-08T11:00");
  assert.deepEqual(z.map((o) => [o.provider, o.kind, o.obec, o.castObce, o.streets, o.start, o.endEst]), [
    ["veolia-vz", "porucha", "Otrokovice", null, ["Svobodova", "Družstevní", "Jiráskova"], "2026-12-08T09:15", "2026-12-08T14:00"],
    ["veolia-vz", "porucha", "Zlín", null, ["Nad Pramenem"], "2026-12-04T18:30", "2026-12-09T23:59"],
  ]);
  assert.equal(z[0].sourceUrl, "https://www.vodarnazlin.cz/aktuality/havarie-vody/otrokovice-cast/");
  assert.equal(z[0].relief, null);
  const smv = `<div class="article-list"><a href="/aktuality/havarie-vody/ol-zelivskeho/" title="x" class="item"><h2>(OL) obec: Olomouc, ul. Želivského</h2><p class="date">8. prosinec 2026</p><p>V cca 12:45 hod. došlo k přerušení dodávky vody z důvodu havárie.<br />Náhradní zásobování zajišťujeme.<br />Předpoklad obnovení dodávky dnes, do cca 17:00 hod.<br /></p></a></div>`;
  const [o] = parseVeoliaArticles(smv, VEOLIA_WEB.smvh, "2026-12-08T13:00");
  assert.deepEqual([o.provider, o.obec, o.streets, o.start, o.endEst, o.relief?.nahradniZasobovani], ["veolia-movo", "Olomouc", ["Želivského"], "2026-12-08T12:45", "2026-12-08T17:00", true]);
  // „Přibližně od 5:00 hod.“ (Kostelec u Zlína 12. 12.) – začátek s „od“, ne jen „v“
  const kos = `<a href="/aktuality/havarie-vody/kostelec/" class="item"><h2>(ZL) obec Kostelec u Zlína ul. Kostelecká a Mariánské náměstí</h2><p class="date">12. prosinec 2026</p><p>Přibližně od 5:00 hod. došlo k přerušení dodávky vody z důvodu havárie. Předpokládané obnovení dodávky vody dnes, cca do 16:00 hod.</p></a>`;
  assert.equal(parseVeoliaArticles(kos, VEOLIA_WEB.vzh, "2026-12-12T08:00")[0].start, "2026-12-12T05:00");
  // rozsah čísel v titulku a konec „dnes, do 13:00“ bez „cca“ (Zlín 14. 12.)
  const kuty = `<a href="/aktuality/havarie-vody/zlin-kuty-1949-1963/" class="item"><h2>Zlín, Kúty 1949-1963</h2><p class="date">14. prosinec 2026</p><p>Přibližně v 10:30 hod. došlo k přerušení dodávky vody z důvodu havárie. Náhradní zásobování nezajišťujeme. Předpokládané obnovení dodávky vody dnes, do 13:00 hod.</p></a>`;
  const [k] = parseVeoliaArticles(kuty, VEOLIA_WEB.vzh, "2026-12-14T11:00");
  assert.deepEqual([k.obec, k.streets, k.start, k.endEst], ["Zlín", ["Kúty"], "2026-12-14T10:30", "2026-12-14T13:00"]);
  assert.deepEqual(veoliaPlace("Obec Slopné ( oblast od cca Kostela sv. Rocha po č.p. 217 )"), { obec: "Slopné", cast: null, streets: [] });
  // „Obec Pozlovice č.p. 100 a 108“ – čísla popisná nejsou součást názvu obce
  assert.deepEqual(veoliaPlace("Obec Pozlovice č.p. 100 a 108"), { obec: "Pozlovice", cast: null, streets: [] });
  assert.deepEqual(veoliaPlace("(ZL) obec Zlín ulice Mostní a okolí."), { obec: "Zlín", cast: null, streets: ["Mostní"] });
  assert.deepEqual(veoliaPlace("(ZL) obec Štípa u Zlína ul. Kostelecká a Mariánské náměstí"), { obec: "Zlín", cast: "Štípa", streets: ["Kostelecká", "Mariánské náměstí"] }); // 12. 12.
  assert.deepEqual(veoliaPlace("obec Bohuslavice u Zlína ( č.p. 100,292/3,258,221 )"), { obec: "Bohuslavice u Zlína", cast: null, streets: [] }); // 28. 12.: samostatná obec
  // 17.–18. 12.: upřesnění za názvem obce nepatří do obce
  assert.deepEqual(veoliaPlace("(ZL) obec Sehradice okolí č. 85."), { obec: "Sehradice", cast: null, streets: [] });
  assert.deepEqual(veoliaPlace("Lhota část obce u čp. 271"), { obec: "Lhota", cast: null, streets: [] });
  assert.equal(veoliaPlace("(ZL) město Napajedla ul. Smetanova..").obec, "Napajedla");
  // 16. 12.: „Kúty č. 1949-1956, 1963, 4345“ – „č.“ před číslem domu není součást ulice
  assert.deepEqual(veoliaPlace("(ZL) obec Zlín ulice Kúty č. 1949-1956, 1963, 4345"), { obec: "Zlín", cast: null, streets: ["Kúty"] });
  assert.deepEqual(veoliaPlace("(ZL) město Zlín - Jižní Svahy ul. Luční čp. 4593.."), { obec: "Zlín", cast: "Jižní Svahy", streets: ["Luční"] });
  assert.deepEqual(veoliaPlace("(ZL) obec Lukov ul. Bělovodská, Hradská II., K Bezedníku a U Rybníka.").streets, ["Bělovodská", "Hradská II.", "K Bezedníku", "U Rybníka"]);
  // „…, LEsní čtvrť II-III snížení tlaku“ (Zlín 10. 12.) – druh omezení není součást názvu ulice
  assert.deepEqual(veoliaPlace("Zlín ul. Příkrá (část),Lesní čtvrť I (část), LEsní čtvrť II-III snížení tlaku").streets, ["Příkrá", "Lesní čtvrť I", "LEsní čtvrť II-III"]);
  assert.deepEqual(veoliaPlace("Otrokovice - Kvítkovice ul. K.H. Máchy , levá strana ul. od čp. 66 po čp. 34"), { obec: "Otrokovice", cast: "Kvítkovice", streets: ["K.H. Máchy"] });
});

test("Teplo Přerov: RSS s adresami v <li>, čas z textu, teplá voda", async () => {
  const { parseTprerov } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const xml = readFileSync(new URL("./fixtures/tprerov.xml", import.meta.url), "utf8");
  const [o] = parseTprerov(xml, "2026-12-02T00:00");
  assert.deepEqual([o.provider, o.subUtility, o.obec, o.streets, o.start, o.endEst, o.addressesCount], ["tprerov", "tepla-voda", "Přerov", ["Velká Dlážka", "Sokolská"], "2026-12-03T08:30", "2026-12-03T13:30", 38]);
  assert.deepEqual(o.addresses[0], { t: "Velká Dlážka 9", s: "Velká Dlážka", cp: null, co: "9" });
  assert.doesNotMatch(o.description, /606|581|dispečink/);
  assert.equal(parseTprerov(xml, "2026-12-04T00:00").length, 0);
});

test("TH města Ústí n. L.: tabulka odstávek po adresách", async () => {
  const { parseThmu } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("./fixtures/thmu.html", import.meta.url), "utf8");
  const [o] = parseThmu(html, "2026-12-08T12:00");
  assert.deepEqual([o.provider, o.utility, o.obec, o.streets, o.start, o.endEst, o.addressesCount, o.description], ["thmu", "teplo", "Ústí nad Labem", ["Resslova"], "2026-12-09T06:00", "2026-12-09T16:00", 4, "Přepojení VS"]);
  assert.deepEqual(o.addresses.map((a) => a.co), ["11", "13", "15", "9"]);
  assert.equal(parseThmu(html, "2026-12-09T16:00").length, 0);
});

test("VHS Vrchlice-Maleč: RSS s pevnou šablonou, odkalování vynechá", async () => {
  const { parseVhskh } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = parseVhskh(readFileSync(new URL("./fixtures/vhskh.xml", import.meta.url), "utf8"), "2026-12-08T08:00");
  assert.deepEqual(l.map((o) => [o.kind, o.obec, o.streets, o.start, o.endEst]), [
    ["porucha", "Rataje nad Sázavou", ["Lesní", "Na Vinici"], "2026-12-08T09:30", "2026-12-08T14:00"],
    ["porucha", "Čáslav", ["Pod Nádražím"], "2026-12-08T07:00", "2026-12-08T15:00"],
  ]);
  assert.doesNotMatch(l[1].description, /327/);
});

test("VS Táborsko: seznam oznámení ČEVAK + detail; jméno pracovnice se nebere", async () => {
  const { vstabList, parseVstabDetail } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = vstabList(readFileSync(new URL("./fixtures/vstab-list.html", import.meta.url), "utf8"));
  assert.deepEqual(l.map((x) => [x.day, x.obec]), [["2026-12-02", "Tábor"], ["2026-11-24", "Planá nad Lužnicí"], ["2026-11-26", "Planá nad Lužnicí"]]);
  assert.doesNotMatch(JSON.stringify(l), /Kolářov/);
  const d = parseVstabDetail(readFileSync(new URL("./fixtures/vstab-detail.html", import.meta.url), "utf8"), l[0]);
  assert.deepEqual([d.start, d.end, d.kind, d.streets], ["2026-12-02T08:00", "2026-12-02T14:00", "porucha", ["Jasmínová", "Kpt. Jaroše", "Sasanková", "Tulipánová"]]);
  assert.doesNotMatch(d.text, /Kolářov|800 120/);
  assert.deepEqual(parseVstabDetail("", l[1]).streets, ["Trnková", "Šípková"]);
});

test("Středočeská voda: nové položky ze sitemapy (lastmod, datum v adrese) a detail", async () => {
  const { scvodaSitemap, parseScvodaDetail } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  assert.deepEqual(scvodaSitemap(readFileSync(new URL("./fixtures/scvoda-sitemap.xml", import.meta.url), "utf8"), "2026-12-01T10:00"), ["https://www.stredoceskavoda.cz/blue/lysa-nad-labem-30-11-2026/"]);
  const o = parseScvodaDetail(readFileSync(new URL("./fixtures/scvoda-detail.html", import.meta.url), "utf8"), "u", "2026-11-30T10:00");
  assert.deepEqual([o.kind, o.obec, o.streets, o.start, o.endEst, o.relief?.nahradniZasobovani], ["porucha", "Lysá nad Labem", ["Jaromírovv sady", "Sadová"], "2026-11-30T20:00", "2026-11-30T23:59", true]);
  assert.equal(parseScvodaDetail(readFileSync(new URL("./fixtures/scvoda-detail.html", import.meta.url), "utf8"), "u", "2026-12-01T00:00"), null);
});

test("MěVaK Dvůr Králové: odkazy ze seznamu a detail (místní část / ulice)", async () => {
  const { mevakdkLinks, parseMevakdk } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const links = mevakdkLinks(readFileSync(new URL("./fixtures/mevakdk-list.html", import.meta.url), "utf8"), "/hlasene-poruchy");
  assert.equal(links[0], "/hlasene-poruchy/havarie-vodovodniho-radu-zirec-3");
  const o = parseMevakdk(readFileSync(new URL("./fixtures/mevakdk-detail.html", import.meta.url), "utf8"), links[0], "2026-11-23T09:00");
  assert.deepEqual([o.kind, o.obec, o.castObce, o.start, o.endEst], ["porucha", "Dvůr Králové nad Labem", "Žireč", "2026-11-23T10:30", "2026-11-23T12:30"]);
  assert.equal(parseMevakdk(readFileSync(new URL("./fixtures/mevakdk-detail.html", import.meta.url), "utf8"), links[0], "2026-11-24T00:00"), null);
});

test("Pelhřimovská vodárenská: odkazy z úvodní stránky, detail, noční odstávka přes půlnoc", async () => {
  const { pelhrLinks, parsePelhr } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const f = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), "utf8");
  assert.deepEqual(pelhrLinks(f("pelhr-home.html")), ["/preruseni-dodavky-pitne-vody/", "/havarie-vodovodu-ostrovec/"]);
  const o = parsePelhr(f("pelhr-detail.html"), "/havarie-vodovodu-ostrovec/", "2026-11-10T08:00");
  assert.deepEqual([o.kind, o.obec, o.castObce, o.start, o.endEst], ["porucha", "Pelhřimov", "Ostrovec", "2026-11-10T09:00", "2026-11-10T11:00"]);
  const n = parsePelhr(f("pelhr-detail2.html"), "/preruseni-dodavky-pitne-vody/", "2026-12-02T10:00");
  assert.deepEqual([n.start, n.endEst], ["2026-12-02T21:00", "2026-12-03T06:45"]);
});

test("VaK Trutnov: karty hlášených poruch (obec, ulice, čas / „ukončení prací je 15. hod.“)", async () => {
  const { parseVaktu } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = parseVaktu(readFileSync(new URL("./fixtures/vaktu.html", import.meta.url), "utf8"), "2026-12-04T06:00");
  assert.deepEqual(l.map((o) => [o.obec, o.streets, o.start, o.endEst]), [["Mladé Buky", [], "2026-12-04T00:00", "2026-12-04T15:00"], ["Trutnov", ["Kubelíkova"], "2026-12-04T07:30", "2026-12-04T12:00"]]);
  assert.doesNotMatch(JSON.stringify(l), /737 237|499 848/);
  // 10. 12.: „ul. Horské (pěší zóna) v Trutnově“ – bez závorky a „v Trutnově“ (1. pád doplní AI, zdroj je v AI_SOURCES)
  const card = `<li class="a post-card"><span class="fusion-tb-published-date">10. 12. 2026</span><div class="fusion-content-tb fusion-content-tb-1">Vážení zákazníci, z důvodu havárie na vodovodním potrubí je omezena dodávka pitné vody v lokalitě Svatojanského náměstí a ul. Horské (pěší zóna) v Trutnově. Na obnově dodávky pracujeme.</div></li>`;
  assert.deepEqual(parseVaktu(card, "2026-12-10T08:00").map((o) => [o.obec, o.streets]), [["Trutnov", ["Horské"]]]);
  const { AI_SOURCES } = await import("../src/ai-extract.js");
  assert.ok(AI_SOURCES.has("vaktu"));
});

test("VaK Jesenicka: odkazy na oznámení podle data v adrese, detail s ulicemi", async () => {
  const { vakjesLinks, parseVakjes } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const f = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), "utf8");
  assert.deepEqual(vakjesLinks(f("vakjes-list.html"), "2026-12-07T08:00"), ["https://vakjes.cz/novinky/240-oznameni-o-preruseni-dodavky-pitne-vody-7-12-2026-jesenik-lazne.html"]);
  assert.deepEqual(vakjesLinks(f("vakjes-list.html"), "2026-12-08T08:00"), []);
  const o = parseVakjes(f("vakjes-detail.html"), "u", "2026-12-07T08:00");
  assert.deepEqual([o.obec, o.castObce, o.streets, o.start, o.endEst], ["Jeseník", "Lázně", ["Kalvodova", "V Aleji", "Priessnitzova"], "2026-12-07T13:00", "2026-12-07T18:00"]);
});

test("Aquaconsult: WP REST, obce ze seznamu (6. pád v titulku), víc obcí = víc výpadků", async () => {
  const { parseAquaconsult } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const posts = JSON.parse(readFileSync(new URL("./fixtures/aquaconsult.json", import.meta.url), "utf8"));
  const l = parseAquaconsult(posts, "2026-09-29T12:00");
  const by = (o) => [o.obec, o.streets.slice(0, 3), o.start, o.endEst];
  assert.deepEqual(by(l.find((o) => o.obec === "Líšnice")), ["Líšnice", [], "2026-11-16T09:00", "2026-11-16T14:00"]);
  assert.equal(l.filter((o) => o.start === "2026-10-03T08:00").length, 3); // Mořina, Trněný Újezd, Roblín
  assert.deepEqual(by(l.find((o) => o.obec === "Dobřichovice" && o.start.startsWith("2026-09-30"))), ["Dobřichovice", ["Pod Nádražím", "Všenorská", "U Kruhárny"], "2026-09-30T08:00", "2026-09-30T15:00"]);
  assert.equal(l.find((o) => o.obec === "Lány").geoNear[0], 50.18);
  assert.equal(parseAquaconsult(posts, "2026-12-01T00:00").length, 0);
});

test("ČEZ ESCO LDS: řádky odstávek areálů, obec ze seznamu, zrušené", async () => {
  const { parseCezLds } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = parseCezLds(readFileSync(new URL("./fixtures/cezlds.html", import.meta.url), "utf8"), "2026-11-01T00:00");
  const by = Object.fromEntries(l.map((o) => [o.uid, o]));
  assert.deepEqual([by["cezlds:100:2026-11-04"].status, by["cezlds:100:2026-11-04"].obec], ["zrusena", "Rumburk"]);
  assert.deepEqual([by["cezlds:011:2026-12-14"].place, by["cezlds:011:2026-12-14"].obec, by["cezlds:011:2026-12-14"].start, by["cezlds:011:2026-12-14"].endEst], ["OC Dragoun Cheb", "Cheb", "2026-12-14T09:00", "2026-12-14T16:00"]);
  assert.equal(by["cezlds:089:2026-11-19"].utility, "elektrina");
  assert.ok(!l.some((o) => o.endEst <= "2026-11-01T00:00"));
});

test("SATEZA: přerušení dodávky tepla na okruhu kotelny, odvzdušnění vynechá", async () => {
  const { parseSateza } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = parseSateza(JSON.parse(readFileSync(new URL("./fixtures/sateza.json", import.meta.url), "utf8")), "2026-09-01T00:00");
  assert.deepEqual(l.map((o) => [o.uid, o.obec, o.streets, o.start, o.endEst, o.subUtility]), [["sateza:525", "Šumperk", ["Československé armády"], "2026-11-10T07:00", "2026-11-10T13:00", "teplo"]]);
});

test("TTS energo Třebíč: WP REST, ulice i se zkratkou („Plk. Bartejse“)", async () => {
  const { parseTts } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = parseTts(JSON.parse(readFileSync(new URL("./fixtures/tts.json", import.meta.url), "utf8")), "2026-10-01T00:00");
  assert.deepEqual(l.map((o) => [o.uid, o.streets[0], o.streets.length, o.start, o.endEst]), [["tts:4498", "Plk. Bartejse", 1, "2026-10-15T08:00", "2026-10-15T18:00"], ["tts:4474", "Myslbekova", 12, "2026-10-07T09:00", "2026-10-07T18:00"]]);
  assert.equal(parseTts(JSON.parse(readFileSync(new URL("./fixtures/tts.json", import.meta.url), "utf8")), "2026-11-01T00:00").length, 0);
});

test("Energo Příbram: okruh výměníkové stanice nebo celé CZT, zprávy o obnovení vynechá", async () => {
  const { parseEnergoPribram } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = parseEnergoPribram(JSON.parse(readFileSync(new URL("./fixtures/energopribram.json", import.meta.url), "utf8")), "2026-04-01T00:00");
  assert.deepEqual(l.map((o) => [o.uid, o.place, o.start.slice(0, 10), o.endEst.slice(0, 10)]), [
    ["epribram:357", "celá soustava CZT · Příbram", "2026-07-04", "2026-07-12"],
    ["epribram:499", "okruh VS O+T · Příbram", "2026-05-04", "2026-05-06"],
    ["epribram:495", "okruh VS F · Příbram", "2026-04-13", "2026-04-14"],
  ]);
});

test("VaK Náchod: dvě obce v titulku („… a …“), první s částí obce", async () => {
  const { parseNachod } = await import("../src/sources.js");
  const l = parseNachod('<div id="aktualita_3847" class="item item-typ-2"><div class="title"><h3>Havárie - 9.12.2026 - Velké Petrovice-petrovice a Police nad Metují - Přerušení dodávky vody</h3></div><div class="text">Dne 9.12.2026 v části obce Velké Petrovice-Petrovice a Police nad Metují v ulici Nádražní bude přerušena dodávka vody od 8:00 do 14:00 hodin.</div></div>', "2026-12-08T00:00");
  assert.deepEqual(l.map((o) => [o.uid, o.obec, o.castObce, o.place]), [
    ["nachod:3847", "Velké Petrovice", "Petrovice", "Velké Petrovice – Petrovice"],
    ["nachod:3847:1", "Police nad Metují", null, "Police nad Metují"],
  ]);
});

test("VaK Náchod: obce spojené „+“ v titulku („Machov + Machovská Lhota“) jsou dvě místa", async () => {
  const { parseNachod } = await import("../src/sources.js");
  const l = parseNachod(`<div id="aktualita_3844" class="item item-typ-2">
						<div class="title">
                            <h3>
                                                                Havárie - 2.12.2026 - Machov + Machovská Lhota - Přerušení dodávky vody                                                            </h3>
                        </div>
						<div class="datum">2. 12. 2026 16:18</div>
						<div class="text">Dne 2.12.2026 - Machov od čp 9 směr Machovská Lhota (tj.: čp2, 3, 35, 40, 7, 50, 53, 6, 63, 61, 80, 9, ev. 24, ev.81)  a celá Machovská Lhota je z důvodu havárie na vodovodním řadu přerušena dodávka vody. Na odstranění havárie se pracuje. Předpokládaný čas obnovení dodávky pitné vody není zatím znám. Vodárenský dispečink Náchod</div></div>`, "2026-12-02T17:00");
  assert.deepEqual(l.map((o) => [o.uid, o.obec, o.place]), [
    ["nachod:3844", "Machov", "Machov"],
    ["nachod:3844:1", "Machovská Lhota", "Machovská Lhota"],
  ]);
});

test("VHS Vrchlice-Maleč: výčet ulic bez tečky před „Dotčená č.p.“, bez „The post …“", async () => {
  const { parseVhskh } = await import("../src/sources.js");
  const xml = "<item><title>PŘERUŠENÍ (OMEZENÍ) DODÁVKY PITNÉ VODY – Sázava – 9.12.2026</title><link>https://vhskh.cz/x/</link><description><![CDATA[Vážení zákazníci, dnes 9.12.2026 v čase od 10:30 do 12:00 bude z důvodu poruchy vodovodu přerušena nebo omezena dodávka pitné vody v Sázavě-Černé Budy, ulicích Luční, Na Poustevníku, Zahradní Dotčená č.p. 1, 2, 3. Omlouváme se.The post PŘERUŠENÍ appeared first on VHS.]]></description></item>";
  const [o] = parseVhskh(xml, "2026-12-08T00:00");
  assert.deepEqual(o.streets, ["Luční", "Na Poustevníku", "Zahradní"]);
  assert.ok(!/The post/.test(o.description));
});

test("Teplárny Brno: adresy z „Odběrná místa“ v detailu oznámení", async () => {
  const { applyTbDetail } = await import("../src/sources.js");
  const o = { start: "2026-12-08T00:00", subUtility: "teplo", streets: ["B. Němcová, Bulharská"], addresses: [], addressesCount: 1 };
  applyTbDetail(o, "<p>Vážení zákazníci,</p><p>je od 8.12. 2026 přerušena dodávka tepla z důvodu havárie.</p><p>Odběrná místa: B. Němcové 8,10,12,14 Bulharská 102</p><p>Zákaznická linka 545 161 111</p>");
  assert.deepEqual(o.streets, ["B. Němcové", "Bulharská"]);
  assert.deepEqual(o.addresses.map((a) => [a.s, a.co]), [["B. Němcové", "8"], ["B. Němcové", "10"], ["B. Němcové", "12"], ["B. Němcové", "14"], ["Bulharská", "102"]]);
});

test("Teplárny Brno: „ode dne … od 20:00“ a adresa „Francouzská 70a - Dvorní trakt“", async () => {
  const { applyTbDetail, parseTbList } = await import("../src/sources.js");
  const html = '<a href="/cs/havarijni-odstavka-francouzska-70a-dvorni-trakt" class="news__item"><div class="news__date">10. pro 2026 - 12. pro 2026</div><div class="news__category">Odstávky</div><h3>havarijní odstávka Francouzská 70a - Dvorní trakt</h3></a>';
  const [o] = parseTbList(html);
  assert.deepEqual(o.streets, ["Francouzská"]);
  assert.deepEqual(o.addresses.map((a) => [a.s, a.co]), [["Francouzská", "70a"]]);
  applyTbDetail(o, "<p>Vážení občané,</p><p>dovolujeme si Vás informovat o havarijní odstávce ve Vašem domě. V souladu s § 76 čl. 4 dle zákona 458/2000 je od ode dne 10.12.2026 od 20:00 hod. přerušena dodávka ÚT a TUV z důvodu havárie ve výměníku.</p><p>Zákaznická linka</p>");
  assert.equal(o.start, "2026-12-10T20:00");
});

test("DISTEP: šablona od 12/2026 – „na ulicích:“ s řádky čísel a adresa ve větě; titulek „o odstávce“", async () => {
  const { parseDistep } = await import("../src/sources.js");
  const posts = [
    { id: 2871, title: { rendered: "Oznámení o přerušení dodávky tepla pro vytápění a teplé vody" }, link: "x", content: { rendered: "<p>Náš dodavatel tepelné energie <strong>Veolia Energie ČR, a.s. </strong>bude <strong>ve středu 9. 12. 2026 </strong><strong>od 7:00 do 19:00 hodin </strong>provádět opravu.</p>\n<p>Z tohoto důvodu dojde k přerušení <strong>dodávky tepla pro vytápění (ÚT) a teplé vody </strong>do objektů na ulicích:</p>\n<p><strong>Sokolská  </strong>1347</p>\n<p><strong>Lískovecká  </strong>220-222, 294</p>\n<p><strong>Na Aleji   </strong> 2591-2592,</p>\n<p><strong>Dodávka </strong>bude obnovena ihned po ukončení opravy.</p>" } },
    { id: 2863, title: { rendered: "Oznámení o odstávce teplé vody" }, link: "y", content: { rendered: "<p>bude <strong>v pondělí 07. 12. 2026 </strong><strong>od 8:00 do 15:00 hodin </strong>provádět opravu.</p>\n<p>Z tohoto důvodu dojde k přerušení <strong>dodávky </strong><strong>teplé vody </strong>do objektu na ulici 17. listopadu<strong> č.p. 915 a č.p. 917.</strong></p>" } },
  ];
  const out = parseDistep(posts, "2026-12-06T00:00");
  assert.deepEqual(out.map((o) => [o.uid, o.subUtility, o.start, o.endEst, o.addresses.map((a) => a.t)]), [
    ["distep:2871:teplo", "teplo", "2026-12-09T07:00", "2026-12-09T19:00", ["Sokolská 1347", "Lískovecká 220", "Lískovecká 221", "Lískovecká 222", "Lískovecká 294", "Na Aleji 2591", "Na Aleji 2592"]],
    ["distep:2863:teplo", "tepla-voda", "2026-12-07T08:00", "2026-12-07T15:00", ["17. listopadu 915", "17. listopadu 917"]],
  ]);
});

test("DISTEP: oznámení s adresami -> teplo a voda, č. p., cisterna; bez adres vynechá", async () => {
  const { parseDistep } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const posts = JSON.parse(readFileSync(new URL("./fixtures/distep.json", import.meta.url), "utf8"));
  const out = parseDistep(posts, "2026-11-01T00:00");
  const by = Object.fromEntries(out.map((o) => [o.uid.replace(/^distep:\d+:/, "") + ":" + o.start.slice(0, 10), o]));
  const heat = by["teplo:2026-11-12"];
  assert.equal(heat.start, "2026-11-12T07:00");
  assert.equal(heat.endEst, "2026-11-12T19:00");
  assert.equal(heat.subUtility, "teplo");
  assert.equal(heat.obec, "Frýdek-Místek");
  assert.equal(heat.castObce, "Frýdek");
  assert.deepEqual(heat.addresses[0], { t: "Sadová 2379", s: "Sadová", cp: "2379", co: null });
  assert.ok(heat.addresses.some((a) => a.s === "tř. T. G. Masaryka"));
  const water = by["voda:2026-11-16"];
  assert.equal(water.relief?.nahradniZasobovani, true);
  assert.ok(water.addresses.some((a) => a.t === "Nad Stadionem 128"));
  const hot = by["teplo:2026-11-16"]; // „PITNÉ A TEPLÉ VODY“ – teplá voda
  assert.equal(hot.subUtility, "tepla-voda");
  assert.ok(hot.addresses.some((a) => a.t === "El. Krásnohorské 139"));
  assert.ok(!hot.addresses.some((a) => a.t === "Nad Stadionem 128")); // jen pitná voda
  assert.ok(!out.some((o) => o.start.startsWith("2026-07"))); // celé město bez adres
  assert.equal(parseDistep(posts, "2026-12-01T00:00").length, 0); // proběhlé
});

test("hlídání prázdných zdrojů: každý jednou za 6 h, vzorek při změně, první neprázdný se drží", async () => {
  const { PROBES, probeDue, runProbe, cleanSample } = await import("../src/probes.js");
  const seen = new Map();
  for (let t = Date.parse("2026-12-01T00:03:00Z"); t < Date.parse("2026-12-01T06:03:00Z"); t += 600000) {
    const p = probeDue(new Date(t));
    if (p) seen.set(p.key, (seen.get(p.key) || 0) + 1);
  }
  assert.equal(seen.size, PROBES.length);
  assert.ok([...seen.values()].every((n) => n === 1));
  assert.equal(cleanSample("<p>a</p><script>x()</script><!-- c --><style>.a{}</style>"), "<p>a</p>");
  // Teplárna České Budějovice: položky jsou odkazy „?fid=…“ (průzkum 3. 12.)
  const tcb = PROBES.find((p) => p.key === "tcb");
  assert.ok(tcb.empty.test(tcb.pick("<h1>Omezení dodávek</h1><p>Důležité informace…</p>")));
  assert.ok(!tcb.empty.test(tcb.pick('<a href="/omezeni-dodavek/?fid=144584513">Odstávka teplovodu</a>')));
  assert.ok(PROBES.find((p) => p.key === "svak").empty.test("Aktuálně není hlášena žádná odstávka"));
  // TERMO Děčín: jen výpis článků mezi filtrem rubrik a patičkou
  const tz = PROBES.find((p) => p.key === "teplozlin");
  assert.ok(tz.empty.test(tz.pick("<table><tr><td>Všichni odběratelé teplé vody od naší společnosti</td><td>doba odstávky studené vody</td></tr></table>")));
  assert.ok(!tz.empty.test(tz.pick("<tr><td>Jižní Svahy, Okružní 4700</td><td>17. 8. 2026 7:00</td><td>17. 8. 2026 15:00</td><td>teplá voda</td><td>oprava</td></tr>")));
  const ctz = PROBES.find((p) => p.key === "ctz");
  assert.ok(ctz.empty.test(ctz.pick("<h3>BEZ ODSTÁVKY A HAVÁRIÍ</h3><p>Žádné odstávky ani havárie nejsou hlášeny.</p>")));
  assert.ok(!ctz.empty.test(ctz.pick("<h3>ODSTÁVKA TEPLA</h3><p>2. 12. 2026 7:30–14:30 Mařatice</p>")));
  const gasnet = PROBES.find((p) => p.key === "gasnet");
  assert.equal(gasnet.pick("<nav>menu menu</nav><div id=\"main\"><h2>Odstávka plynu Brno</h2></div>"), "<div id=\"main\"><h2>Odstávka plynu Brno</h2></div>");
  assert.match(gasnet.pick("<nav>menu</nav>"), /^bez id=main, konec stránky: <nav>menu/);


  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const env = { DB: db };
  const probe = PROBES.find((p) => p.key === "setep");
  let page = "<div class=irows><p>V tuto chvíli neevidujeme žádné odstávky a poruchy.</p></div>";
  const fetcher = async () => page;
  assert.deepEqual(await runProbe(env, probe, { fetcher }), { key: "setep", empty: true, changed: true });
  assert.deepEqual(await runProbe(env, probe, { fetcher }), { key: "setep", empty: true, changed: false });
  page = "<div class=irows><div class=item>Odstávka tepla 3. 12. 2026 8:00–14:00, Most, ul. Jana Palacha 1</div></div>";
  assert.deepEqual(await runProbe(env, probe, { fetcher }), { key: "setep", empty: false, changed: true });
  page = "<div class=irows><p>V tuto chvíli neevidujeme žádné odstávky a poruchy.</p></div>";
  await runProbe(env, probe, { fetcher });
  const first = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:setep:prvni'").first()).v);
  assert.match(first.sample, /Jana Palacha/);
  // chyba stažení se zapíše k vzorku (8. 12. – PPD: „nedostupné“ vs. „ještě neběželo“), vzorek zůstane; úspěch chybu smaže
  await assert.rejects(runProbe(env, probe, { fetcher: async () => { throw new Error("The operation was aborted"); } }), /aborted/);
  const failed = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:setep'").first()).v);
  assert.equal(failed.error, "The operation was aborted");
  assert.ok(failed.hash && failed.errorAt);
  await runProbe(env, probe, { fetcher });
  assert.equal(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:setep'").first()).v).error, undefined);
  // historie vzorků: každá změna neprázdné stránky (7. 12.)
  const hist = (await db.prepare("SELECT k, v FROM meta WHERE k LIKE 'probe:setep:v:%'").all()).results;
  assert.equal(hist.length, 1);
  assert.match(JSON.parse(hist[0].v).sample, /Jana Palacha/);
  const thr = PROBES.find((p) => p.key === "thranice");
  assert.ok(thr.empty.test("Dodávka tepla je v pořádku V současné době neevidujeme žádné odstávky ani poruchy."));
});

test("část obce uvedená jako obec („Staměřice“) -> obec Dolní Újezd, část Staměřice", async () => {
  const orig = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = async (u) => {
    asked++;
    const q = new URL(u).searchParams.get("SingleLine");
    const c =
      q === "Staměřice"
        ? [
            { address: "Staměřice", attributes: { Type: "CastObce" } },
            { address: "Staměřice 88, 75125 Dolní Újezd", attributes: { Type: "AdresniMisto" } },
          ]
        : [{ address: q, attributes: { Type: "Obec" } }];
    return new Response(JSON.stringify({ candidates: c }));
  };
  try {
    const mk = () => [
      { uid: "prerov:1", src: "prerov", obec: "Staměřice", place: "výtlak · Staměřice" },
      { uid: "prerov:2", src: "prerov", obec: "Tovačov", place: "Tovačov" },
    ];
    const [a, b] = await fixPartsAsTowns(mk(), []);
    assert.deepEqual([a.obec, a.castObce, a.place], ["Dolní Újezd", "Staměřice", "výtlak · Dolní Újezd – Staměřice"]);
    assert.deepEqual([b.obec, b.castObce], ["Tovačov", undefined]);
    const n = asked;
    const [a2] = await fixPartsAsTowns(mk(), [a]); // z minulého stavu bez dotazu
    assert.equal(a2.obec, "Dolní Újezd");
    assert.equal(asked, n);
    // 14. 12.: dva Rychtářovy – adresa z Brlohu (jih Čech) k Rychtářovu u Vyškova nepatří
    const r = [{ uid: "vyskov:1", src: "vyskov", obec: "Rychtářov", place: "Rychtářov", geoNear: [49.28, 16.99] }];
    const fetch0 = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [
      { address: "Rychtářov", attributes: { Type: "CastObce" }, location: { y: 48.913, x: 14.218 } },
      { address: "Rychtářov", attributes: { Type: "CastObce" }, location: { y: 49.328, x: 16.919 } },
      { address: "Rychtářov 10, 38203 Brloh", attributes: { Type: "AdresniMisto" }, location: { y: 48.915, x: 14.22 } },
    ] }));
    const [ry] = await fixPartsAsTowns(r, []);
    globalThis.fetch = fetch0;
    assert.deepEqual([ry.obec, ry.place], ["Rychtářov", "Rychtářov"]);
    // 19. 12.: „Chrášťany“ u VaK Kroměříž – pět obcí Chrášťany v Čechách se nepočítá, blízká část obce bez adresy
    // mezi kandidáty -> obec podle bodu z RÚIAN (Hulín)
    const urls = [];
    globalThis.fetch = async (u) => {
      urls.push(String(u));
      if (String(u).includes("/MapServer/12/query")) return new Response(JSON.stringify({ features: [{ attributes: { kod: 588491, nazev: "Hulín", okres: 3708 } }] }));
      return new Response(JSON.stringify({ candidates: [
        { address: "Chrášťany", attributes: { Type: "Obec" }, location: { y: 49.275, x: 14.375 } },
        { address: "Chrášťany", attributes: { Type: "Obec" }, location: { y: 50.063, x: 14.936 } },
        { address: "Chrášťany", attributes: { Type: "CastObce" }, location: { y: 50.065, x: 14.93 } },
        { address: "Chrášťany", attributes: { Type: "CastObce" }, location: { y: 49.326, x: 17.475 } },
      ] }));
    };
    const [ch] = await fixPartsAsTowns([{ uid: "km:1", src: "km", obec: "Chrášťany", place: "Chrášťany", geoNear: [49.3, 17.39] }], []);
    globalThis.fetch = fetch0;
    assert.deepEqual([ch.obec, ch.castObce, ch.place], ["Hulín", "Chrášťany", "Hulín – Chrášťany"]);
    assert.equal(urls.length, 2);
    assert.match(urls[0], /maxLocations=30/);
  } finally {
    globalThis.fetch = orig;
  }
});

test("Náchod „může dojít“ a AI „mozne_omezeni“ = možné omezení bez upozornění", async () => {
  const { parseNachod } = await import("../src/sources.js");
  const item = (id, title, text) => `<div id="aktualita_${id}" class="item"><div class="title"><h3>${title}</h3></div><div class="text">${text}</div></div>`;
  const out = parseNachod(
    item(1, "Odstávka - 3.12.2026 - Hronov, Palackého - Přerušení dodávky vody", "Dne 3.12.2026 může dojít k nižšímu tlaku nebo krátkodobému výpadku od 8:00 do 12:00.") +
      item(2, "Odstávka - 3.12.2026 - Hronov, Nádražní - Přerušení dodávky vody", "Dne 3.12.2026 bude přerušena dodávka vody od 8:00 do 12:00."),
    "2026-12-01T00:00",
  );
  assert.deepEqual(out.map((o) => [o.uid, Boolean(o.maybe)]), [["nachod:1", true], ["nachod:2", false]]);
});

test("VaK Hodonín: porucha s ulicí, rozsah dní „1.-2.12.2026“, náhradní zásobování", async () => {
  const { parseHodonin, timesFromText } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  assert.deepEqual(timesFromText("Hodonín 1.-2.12.2026"), { day: "2026-12-01", start: "2026-12-01T00:00", end: "2026-12-02T23:59" });
  assert.equal(timesFromText("15.10.-12.11.2026").end, "2026-11-12T23:59"); // rozsah přes měsíce dál funguje
  const html = readFileSync(new URL("./fixtures/hodonin.html", import.meta.url), "utf8");
  const [o] = parseHodonin(html, "2026-12-01T00:00");
  assert.equal(o.uid, "hod:367");
  assert.equal(o.kind, "porucha");
  assert.deepEqual([o.obec, o.streets, o.start, o.endEst], ["Hodonín", ["Brandlova"], "2026-12-01T00:00", "2026-12-02T23:59"]);
  assert.equal(o.relief?.nahradniZasobovani, true);
  assert.match(o.sourceUrl, /^https:\/\/www\.vak-hod\.cz\/pro-spotrebitele\//);
  assert.equal(parseHodonin(html, "2026-12-03T00:00").length, 0);
  // 3. 12.: titulek je jen místo, datum jen v přehledu, „v části obce Koryčany - vše od…“
  const novy = `<article data-history-node-id="368" class="node-breakdown_downtime node-368 node"><div class="node-content"><div class="breakdown-teaser-info"><div class="top-info"><h3><span>Koryčany, Lískovec</span>
</h3>
        3. 12. 2026
      </div><div>  Z důvodu noční poruchy na vodovodním potrubí je přerušena dodávka pitné vody v části obce Koryčany - vše od Koryny směr Lískovec. Oprava poruchy dnes dopoledne. Děkujeme za pochopení.
</div></div><a href="/pro-spotrebitele/poruchy-odstavky/korycany-liskovec" class="link">Více informací</a></div></article>`;
  const [k] = parseHodonin(novy, "2026-12-03T10:00");
  assert.deepEqual([k.uid, k.kind, k.obec, k.place, k.streets, k.start, k.endEst], ["hod:368", "porucha", "Koryčany", "Lískovec · Koryčany", [], "2026-12-03T00:00", "2026-12-03T23:59"]);
  assert.equal(k.geoQuery, "Koryčany");
  assert.equal(parseHodonin(novy, "2026-12-04T00:00").length, 0);
  // 12. 12.: výčet ulic v titulku, text v přehledu zkrácený (Očovská jen v titulku)
  const ulic = `<article data-history-node-id="400" class="node-breakdown_downtime node"><h3><span>13.12.2026 - Hodonín, část ulic Jižní, Očovská, Slunečná - porucha</span></h3> 12. 12. 2026 <div>Z důvodu poruchy na vodovodním řadu bude dne 13. 12. 2026 od ranních hodin po nezbytně nutnou dobu zastavena dodávka pitné vody v Hodoníně. Týká se to ulic: Jižní od č. 1 po č. 29 Slunečná od č. 4 po...</div><a href="/pro-spotrebitele/poruchy-odstavky/x" class="link">Více</a></article>`;
  const [u] = parseHodonin(ulic, "2026-12-12T22:00");
  assert.deepEqual([u.obec, u.streets, u.place], ["Hodonín", ["Jižní", "Očovská", "Slunečná"], "Jižní, Očovská, Slunečná · Hodonín"]);
  // 14. 12.: titulek „Hodonín ul. Jižní“ bez čárky – obec Hodonín, ulice Jižní
  const [j] = parseHodonin(ulic.replace("13.12.2026 - Hodonín, část ulic Jižní, Očovská, Slunečná - porucha", "Hodonín ul. Jižní"), "2026-12-12T22:00");
  assert.deepEqual([j.obec, j.streets, j.place], ["Hodonín", ["Jižní"], "Jižní · Hodonín"]);
});

test("VaK Bruntál: tabulka přehledu odstávek (obec tučně), proběhlé vynechá", async () => {
  const { parseBruntal } = await import("../src/sources.js");
  const html = `<div class="vak-table"><table><thead><tr><th>Akce</th></tr></thead><tbody><tr><td data-label="Akce">Přerušení dodávky pitné vody</td><td data-label="Stav"><span class="vak-state vak-planned">Plánovaná</span></td><td data-label="Začátek">03.12.2026 08:00</td><td data-label="Konec">03.12.2026 13:00</td><td data-label="Dotčené lokality"><strong>Rýmařov</strong></td><td data-label="Detail"><a class="vak-detail-link" href="https://vakbruntal.cz/detailni-informace/?vak_detail=268">DETAIL</a></td></tr></tbody></table></div>`;
  const [o] = parseBruntal(html, "2026-12-02T10:00");
  assert.deepEqual([o.uid.split(":")[1], o.obec, o.kind, o.start, o.endEst, o.streets], ["268", "Rýmařov", "planovana", "2026-12-03T08:00", "2026-12-03T13:00", []]);
  assert.equal(parseBruntal(html, "2026-12-03T14:00").length, 0);
  const withStreet = html.replace("<strong>Rýmařov</strong>", "<strong>Krnov</strong> ul. Hlavní, Zámecké nám.");
  assert.deepEqual(parseBruntal(withStreet, "2026-12-02T10:00")[0].streets, ["Hlavní", "Zámecké nám."]);
});

test("dedupeByUid: odstávka ČEZ z úřední desky i z bezstavy.cz jen jednou, přednost má bezstavy", () => {
  const desky = { uid: "cez:1:554804", src: "desky" };
  const bez = { uid: "cez:1:554804", src: "cez" };
  const jiny = { uid: "egd:2:trebon", src: "desky" };
  assert.deepEqual(dedupeByUid([desky, jiny, bez]), [jiny, bez]);
  assert.deepEqual(dedupeByUid([bez, desky]), [bez]);
  assert.equal(dedupeByUid([{ src: "x" }, { src: "y" }]).length, 2); // bez uid se nic neslučuje
});

test("Vyškov: výměna vodoměrů není výpadek; popis bez telefonu a e-mailu (kontrola dat 3. 12.)", async () => {
  const { parseVyskov, noContacts } = await import("../src/sources.js");
  const art = (id, href, title, body) => `<article data-history-node-id="${id}" class="event full"><h2><a href="${href}">${title}</a></h2><time datetime="2026-12-01T06:30:00Z">x</time> - <time datetime="2026-12-31T13:00:00Z">y</time><div class="field field--name-body x"><p>${body}</p></div></article>`;
  const html =
    art(4319, "/vymeny-vodomeru/2026-12-01/periodicka", "Periodická výměna vodoměrů (konec platnosti úředního ověření - cejchovní lhůty)", "Výměna vodoměrů") +
    art(4320, "/havarie-poruchy/x", "Rousínov, V Sídlišti - porucha", "volejte 517 324 951 nebo jan.novak [at] vakvyskov.cz (jan.novak[at]vakvyskov[dot]cz)");
  const r = parseVyskov(html, "2026-12-02T10:00");
  assert.deepEqual(r.map((o) => o.uid), ["vyskov:4320"]);
  assert.doesNotMatch(r[0].description, /517|novak|\[at\]/);
  assert.equal(noContacts("tel. +420 517 324 951, mail a@b.cz."), "tel. , mail");
});

test("Vyškov: odkalování potrubí je problém s kvalitou, ne odstávka (kontrola 3. 12.)", async () => {
  const { parseVyskov } = await import("../src/sources.js");
  const html = `<article data-history-node-id="4320" class="event full"><h2><a href="/odkalovani-site/2026-12-03/vyskov-odkalovani-vodovodniho-potrubi">Vyškov: odkalování vodovodního potrubí</a></h2><time datetime="2026-12-03T10:30:00Z">x</time> - <time datetime="2026-12-03T13:00:00Z">y</time><div class="field field--name-body x"><p>Provádíme komplexní odkalování Sídliště Víta Nejedlého</p></div></article>`;
  const [o] = parseVyskov(html, "2026-12-03T09:00");
  assert.equal(o.kind, "kvalita");
  assert.equal(o.obec, "Vyškov");
});

test("platforma ramjet (Energie AG Kolín, ČEVAK, VAK Beroun): havárie z dat mapy celého území", async () => {
  const { parseRamjet } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("./fixtures/ramjet-kolin.html", import.meta.url), "utf8");
  const r = parseRamjet(html, "2026-11-01T00:00", "energiekolin");
  assert.deepEqual(r.map((o) => [o.place, o.start, o.endEst, o.kind]), [
    ["Kolín", "2026-11-27T05:00", "2026-11-27T17:00", "porucha"], // „areál Prameniště“ není ulice
    ["Hlavní · Kolín", "2026-11-25T09:00", "2026-11-25T15:00", "porucha"], // dvě stejné adresy v jednom bodu = jednou
    ["Polepská · Kolín", "2026-11-10T12:00", "2026-11-10T20:00", "porucha"],
    ["Antonína Dvořáka · Kolín", "2026-11-09T14:00", "2026-11-09T18:00", "porucha"],
  ]);
  const p = r.find((o) => o.streets[0] === "Polepská");
  assert.deepEqual([p.provider, p.obec, p.lat, p.lon, p.relief], ["energiekolin", "Kolín", 50.0179901, 15.2071877, { nahradniZasobovani: true }]);
  assert.doesNotMatch(JSON.stringify(r), /\+420|Vyřizuje|Telefon/, "bez kontaktů v popisu");
  assert.equal(parseRamjet(html, "2026-12-03T12:00", "energiekolin").length, 0, "skončené se nezobrazí");
  // ČEVAK: typ 7 = probíhající odstávka, 8 = plánovaná; objekty sítě (typ 3, 5…) ignorovat
  const cevak = `<script data-fragment="Map.data">{"data":[{"type":3,"id":0,"lat":49,"lng":14.5,"shortDescription":"AKU ČSV"},{"type":8,"id":1,"lat":49.1,"lng":14.4,"shortDescription":"<p>Adresa: Tábor, Husova Od: 10. 12. 2026 8:00 Předpokládaná uzavírka vody cca od:10.12.2026 08:00 do:10.12.2026 14:00</p>"}]}</script>`;
  const [c] = parseRamjet(cevak, "2026-12-03T12:00", "cevak");
  assert.deepEqual([c.provider, c.kind, c.place, c.start, c.endEst], ["cevak", "planovana", "Husova · Tábor", "2026-12-10T08:00", "2026-12-10T14:00"]);
  assert.throws(() => parseRamjet("<html></html>", "2026-12-03T12:00", "vakberoun"), /nenalezena data mapy/);
  // VHOS (8. 12.): stejná platforma – ČOV (typ 4) ignorovat, uzavírka typ 6 = porucha
  const vhos = `<script data-fragment="Map.data">{"data":[{"type":4,"id":0,"lat":49.71,"lng":16.73,"shortDescription":"ČOV Městečko Trnávka"},{"type":6,"id":1,"lat":49.76,"lng":16.66,"shortDescription":"<p>Adresa: Moravská Třebová, Svitavská Od: 9. 12. 2026 7:00 Předpokládaná uzavírka vody cca od:09.12.2026 07:00 do:09.12.2026 13:00</p>"}]}</script>`;
  assert.deepEqual(parseRamjet(vhos, "2026-12-08T12:00", "vhos").map((o) => [o.provider, o.kind, o.place, o.start, o.endEst]), [["vhos", "porucha", "Svitavská · Moravská Třebová", "2026-12-09T07:00", "2026-12-09T13:00"]]);
  // AQUA SERVIS (14. 12.): stejná platforma na aquark.cz
  const aq = vhos.replace("Moravská Třebová, Svitavská", "Dobruška, Pulická");
  assert.deepEqual(parseRamjet(aq, "2026-12-08T12:00", "aquaservis").map((o) => [o.provider, o.company, o.place]), [["aquaservis", "AQUA SERVIS", "Pulická · Dobruška"]]);
  // VAK Beroun (kontrola 4. 12.): „Adresa: ul. Steinerova“ bez obce – obec z nejbližšího bodu, konec z „Do:“ s mezerami
  const beroun = `<script data-fragment="Map.data">{"data":[{"type":8,"id":1,"lat":49.94706,"lng":14.063805,"shortDescription":"<p>Adresa: Beroun, Beroun-Jarov<br/>Od: 14. 12. 2026 10:00<br/>Do: 14. 12. 2026 17:00 NZV nezajištěno</p>"},{"type":8,"id":2,"lat":49.9522247,"lng":14.0734177,"shortDescription":"<p>Adresa: ul. Steinerova<br/>Od: 14. 12. 2026 10:00<br/>Do: 14. 12. 2026 16:00 NZV nezajištěno</p>"},{"type":8,"id":3,"lat":49.5,"lng":15.5,"shortDescription":"<p>Adresa: ul. Daleká<br/>Od: 14. 12. 2026 10:00<br/>Do: 14. 12. 2026 16:00</p>"}]}</script>`;
  assert.deepEqual(parseRamjet(beroun, "2026-12-04T10:00", "vakberoun").map((o) => [o.obec, o.place, o.streets, o.endEst]), [
    ["Beroun", "Beroun-Jarov · Beroun", ["Beroun-Jarov"], "2026-12-14T17:00"],
    ["Beroun", "Steinerova · Beroun", ["Steinerova"], "2026-12-14T16:00"],
  ]);
});

test("SmVaK: „Dotčená oblast“ po řádcích s první ulicí ze sloupce Ulice = seznam ulic (kontrola 3. 12.)", async () => {
  const { smvakAreaLines, parseSmvakTable } = await import("../src/sources.js");
  assert.deepEqual(smvakAreaLines("Ke Studánce\nRydultowská", "Ke Studánce"), ["Ke Studánce", "Rydultowská"]);
  assert.deepEqual(smvakAreaLines("Lutyně\nPoruba", "Ke Studánce"), [], "bez shody s ulicí nevíme, co to je");
  assert.deepEqual(smvakAreaLines("Ke Studánce", "Ke Studánce"), []);
  const html = `<table><tr><th>Číslo</th><th>Ulice</th><th>Dotčená oblast</th></tr><tr><td>12324</td><td><span>Ke Studánce</span></td><td><span>Ke Studánce\r\nRydultowská\r\n</span></td></tr></table>`;
  const [row] = parseSmvakTable(html, "Číslo").rows;
  assert.equal(row["Dotčená oblast"], "Ke Studánce Rydultowská");
  assert.equal(row["Dotčená oblast#lines"], "Ke Studánce\nRydultowská");
  // stejná ulice s jinou diakritikou ve sloupci a v popisu jen jednou (Opava, kontrola 4. 12.)
  const { smvakOutage } = await import("../src/sources.js");
  const o = smvakOutage({ "Číslo": "126576", Obec: "Opava, Předměstí", Ulice: "Bartoníčkova", "Dotčená oblast": "část ul. Bartoníčková, Příkrá, Úvoz - viz map." }, { kind: "planovana", oblast: "Opava" });
  assert.deepEqual(o.streets, ["Bartoníčkova", "Příkrá", "Úvoz"]);
  // „Obec“ je větev oblastního vodovodu (kontrola 14. 12.) – obec z lokalizace
  const v = smvakOutage({ "Číslo": "126763", Datum: "14.12.2026", Obec: "Podhradí - Krásné Pole I. a II.větev KSV", "Předběžná lokalizace poruchy": "Raduň, Gudrichova č.124 - vývěr vody" }, { kind: "porucha", oblast: {} });
  assert.equal(v.obec, "Raduň");
  assert.deepEqual(v.streets, ["Gudrichova"]);
  assert.equal(v.geoQuery, "Gudrichova, Raduň");
  const w = smvakOutage({ "Číslo": "126766", Datum: "14.12.2026", Obec: "Vršovice", "Předběžná lokalizace poruchy": "Vršovice, porucha na vodovodu", "Dotčená oblast": "část obce Vršovice, Raduň ul. Gudrichova č. 135, 136" }, { kind: "porucha", oblast: {} });
  assert.ok(!w.streets.includes("porucha na vodovodu"), w.streets.join("|"));
  // 19. 12.: odstávky jedné obce bez sloupce „Obec“ – obec v tabulce nad nimi
  const one = `<table><tr><th>Obec</th><td> Opava, Vávrovice (Oblast Opava) </td></tr></table>
<table><tr><td>Počet plánovaných odstávek: 1</td></tr><tr><th>Číslo</th><th>Ulice</th><th>Dotčená oblast</th><th>Plánované zahájení</th><th>Plánované ukončení</th></tr>
<tr><td>126787</td><td></td><td>ul. Polská, Povodňová, Držkovická 169, Polská 178 - viz mapka</td><td>05.01.2027 08:00</td><td>05.01.2027 13:00</td></tr></table>`;
  const { parseSmvak } = await import("../src/sources.js");
  const [p1] = parseSmvak("", one);
  assert.equal(p1.obec, "Opava");
  assert.equal(p1.castObce, "Vávrovice");
  assert.deepEqual(p1.streets, ["Polská", "Povodňová", "Držkovická"]);
});

test("Slovácké VaK: pojmenované dotazy GIS aplikace (havárie a plánované odstávky)", async () => {
  // 19. 12.: GIS nedostupný, stránka bez výpadků píše větu – prázdný seznam, ne chyba
  const { svkuhWebEmpty } = await import("../src/sources.js");
  assert.ok(svkuhWebEmpty(`<div class="x"><h1>Havárie a odstávky</h1><p>Momentálně nejsou zveřejněny žádné havárie ani odstávky.</p></div>`));
  assert.ok(!svkuhWebEmpty(`<iframe src="https://gis.svkuh.cz:8444/psx/app/publication.html"></iframe>`));
  const { parseSvkuh } = await import("../src/sources.js");
  const cols = ["zacatek", "konec", "lokalita", "popis"];
  const actual = { state: 1, data: { columns: cols, rows: [["03.12.2026 10:00", "03.12.2026 15:00", "Uherské Hradiště, Mařatice Za Olšávkou 12 ", "porucha vodovodu"]] } };
  const planned = { state: 1, data: { columns: cols, rows: [["10.12.2026 09:00", "10.12.2026 12:00", "Ostrožská Nová Ves, Chylice Chříb 226 ", "Chřib od č.p. 109 po č.p.312"], ["09.12.2026 09:00", "09.12.2026 12:00", "Březolupy, Březolupy  327 ", "od č.p. 327 po č.p. 25"], ["01.12.2026 09:00", "01.12.2026 12:00", "Hluk, Hluk 1", "skončené"]] } };
  const r = parseSvkuh(actual, planned, "2026-12-03T12:00");
  assert.deepEqual(r.map((o) => [o.kind, o.obec, o.place, o.start, o.endEst]), [
    ["porucha", "Uherské Hradiště", "Mařatice Za Olšávkou · Uherské Hradiště", "2026-12-03T10:00", "2026-12-03T15:00"],
    ["planovana", "Ostrožská Nová Ves", "Chylice Chříb · Ostrožská Nová Ves", "2026-12-10T09:00", "2026-12-10T12:00"],
    ["planovana", "Březolupy", "Březolupy", "2026-12-09T09:00", "2026-12-09T12:00"],
  ]);
  assert.equal(r[0].status, "probiha");
});

test("SmVaK „Mírová parcela 1531/1“ -> ulice Mírová; OVAK bez „Ostrava – Ostrava - Jih“ (kontrola 1. 12.)", async () => {
  const { splitStreets, ovakPart } = await import("../src/sources.js");
  assert.deepEqual(splitStreets("Mírová parcela 1531/1"), ["Mírová"]);
  assert.deepEqual(splitStreets("Hlavní, Polní parc. č. 12/3"), ["Hlavní", "Polní"]);
  assert.deepEqual(splitStreets("Nádražní"), ["Nádražní"]);
  assert.equal(ovakPart("Ostrava - Jih"), "Jih");
  assert.equal(ovakPart("Ostrava"), null);
  assert.equal(ovakPart("Poruba"), "Poruba");
});

test("geokódování: stejnojmenná obec mimo oblast provozovatele se nevezme (Lhota u Vyškova, kontrola 1. 12.)", async (t) => {
  const { geocodeNear } = await import("../src/sources.js");
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  const cand = (address, y, x) => ({ address, score: 100, location: { x, y }, attributes: { Type: "Obec" === "x" ? "" : "Část obce" } });
  globalThis.fetch = async () => Response.json({ candidates: [cand("Lhota", 49.6, 16.6), cand("Lhota u Vyškova", 49.27, 17.02)] });
  const near = [49.28, 16.99];
  // přesná shoda „Lhota“ leží ~37 km daleko – s omezením 40 km by prošla, s 20 km ne
  assert.deepEqual(await geocodeNear("Lhota", near, 20), { lat: 49.27, lon: 17.02 });
  assert.deepEqual(await geocodeNear("Lhota", near), { lat: 49.6, lon: 16.6 }, "bez omezení přesná shoda vyhrává");
  globalThis.fetch = async () => Response.json({ candidates: [cand("Lhota", 49.9, 16.2)] });
  assert.equal(await geocodeNear("Lhota", near, 40), null, "nic v okruhu = bez polohy, ne špatná poloha");
});

test("Přerov: krátká zpráva bez podpisu pracovníka (ADR 0003, kontrola 1. 12.)", async () => {
  const { stripSignature } = await import("../src/sources.js");
  assert.equal(stripSignature("Dne 4.12.2026 bude přerušena dodávka vody. Děkujeme za pochopení. Ing. Jan Novák, vedoucí provozu"), "Dne 4.12.2026 bude přerušena dodávka vody. Děkujeme za pochopení.");
  assert.equal(stripSignature("Oprava potrubí. S pozdravem Petr Malý"), "Oprava potrubí.");
  assert.equal(stripSignature("Výměna šoupěte. Karel Dvořák, vedoucí střediska"), "Výměna šoupěte.");
  assert.equal(stripSignature("Přerušena dodávka v ulici Komenského a Palackého."), "Přerušena dodávka v ulici Komenského a Palackého.", "ulice nejsou podpis");
});

test("ulice z textu oznámení (Rychnov, kontrola 30. 11.)", async () => {
  const { streetsInText, parseRychnov } = await import("../src/sources.js");
  assert.deepEqual(streetsInText("přerušena dodávka v ulici Na Horecku a v okolí"), ["Na Horecku"]);
  assert.deepEqual(streetsInText("Oprava – ul. 9. května, Sladovní ulice"), ["9. května", "Sladovní"]);
  assert.deepEqual(streetsInText("v ulicích Polní, Krátká a Na Výsluní bude"), ["Polní", "Krátká", "Na Výsluní"]);
  assert.deepEqual(streetsInText("Dne 25.11. bude přerušena dodávka v Prorubkách."), [], "bez „ulice“ nic");
  const [o] = parseRychnov('<item><title>Odstávka vody Kostelec</title><link>https://vakrk.cz/b</link><guid>g2</guid><category><![CDATA[Kostelec nad Orlicí]]></category><description><![CDATA[Dne 10.12.2026 od 8:00 do 12:00 bude přerušena dodávka vody v ulicích Palackého a Komenského.]]></description></item>', "2026-12-01T00:00");
  assert.deepEqual(o.streets, ["Palackého", "Komenského"]);
});

test("THHK Hradec Králové: karty odstávek -> ulice nebo adresy, čas od–do, teplo / teplá voda", async () => {
  const { readFileSync } = await import("node:fs");
  const { parseThhk, thhkPlaces } = await import("../src/sources.js");
  const list = parseThhk(readFileSync(new URL("./fixtures/thhk.html", import.meta.url), "utf8"));
  assert.equal(list.length, 2);
  const [a, b] = list;
  assert.deepEqual(a.addresses.map((x) => x.t), ["Václavkova 1613", "Václavkova 1614"]);
  assert.equal(a.subUtility, "tepla-voda");
  assert.equal(a.start, "2026-12-04T08:00");
  assert.equal(a.endEst, "2026-12-04T15:00");
  assert.equal(a.obec, "Hradec Králové");
  assert.match(a.sourceUrl, /^https:\/\/www\.thhk\.cz\/id-2036\//);
  assert.deepEqual(b.streets, ["Truhlářská", "K Zastávce", "K Sokolovně"]);
  assert.equal(a.addressesCount, 2);
  assert.equal(b.addressesCount, 0); // celé ulice, ne adresy
  assert.equal(b.subUtility, "teplo");
  assert.equal(b.kind, "planovana"); // výpadek elektřiny u dodavatele není porucha teplárny
  // označení předávací stanice ani datum nejsou adresa
  assert.deepEqual(thhkPlaces("V době od 4. 12. 2026 8:00 do 4. 12. 2026 15:00 bude přerušena dodávka z předávací stanice B 01 v DPS Václavkova 1613-1614"), ["Václavkova 1613-1614"]);
  // 8. 12.: předložka patří k ulici, výčet čísel za čárkou = víc adres, tečka za iniciálou nekončí výčet ulic
  assert.deepEqual(thhkPlaces("z domovních předávacích stanic Baarova 1376 a V Lipkách 1609 z důvodu plánované údržby"), ["Baarova 1376", "V Lipkách 1609"]);
  assert.deepEqual(thhkPlaces("z předávací stanice B 01 v DPS Farářství 1769, 1770 z důvodu plánované údržby"), ["Farářství 1769", "Farářství 1770"]);
  assert.deepEqual(thhkPlaces("z předávací stanice C 29 v ulicích Mandysova, Selicharova, E. Beneše a Brožíkova z důvodu plánované údržby technologie."), ["Mandysova", "Selicharova", "E. Beneše", "Brožíkova"]);
  assert.ok(SOURCES.some((s) => s.key === "thhk"));
});

test("SmVaK: „Frýdek- Místek, 28. října 939“ – spojovník v názvu obce není oddělovač popisu", async () => {
  const { streetFromLocation } = await import("../src/sources.js");
  assert.equal(streetFromLocation("Frýdek- Místek, 28. října 939 - vývěr vody", ["Frýdek-Místek", "Místek"]), "28. října");
  assert.equal(streetFromLocation("Berounská 353 - neteče voda", ["Budišov"]), "Berounská");
  // 30. 12.: „obec-část“ na začátku není ulice
  assert.equal(streetFromLocation("Havířov-Šumbark, Klimšova 660/5 - vývěr vody", ["Havířov", "Šumbark"]), "Klimšova");
  assert.equal(streetFromLocation("Havířov-Šumbark - vývěr vody", ["Havířov", "Šumbark"]), null);
});

test("locateAddresses: známý okres – obec stejného jména se hledá u středu okresu (Lhota u Kladna, ne u Zlína)", async () => {
  const { locateAddresses } = await import("../src/sources.js");
  const orig = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url) => {
    const q = new URL(url).searchParams.get("SingleLine");
    asked.push(q);
    const cand = (address, Type, y, x) => ({ address, score: 100, attributes: { Type }, location: { x, y } });
    const body = q === "Kladno" ? [cand("Kladno", "Okres", 50.2, 14.08)] : [cand("Lhota", "Obec", 49.17, 17.61), cand("Lhota", "Obec", 50.09, 13.98)];
    return new Response(JSON.stringify({ candidates: body }), { status: 200 });
  };
  try {
    const o = { uid: "egd:1:lhota", obec: "Lhota", okres: "Kladno", addresses: [] };
    const [r] = await locateAddresses([o], [], 5);
    assert.deepEqual([r.lat, r.lon, r.geoCoarse], [50.09, 13.98, true]);
    assert.deepEqual(r.okresNear, [50.2, 14.08]);
    // bez okresu: první kandidát (dosavadní chování)
    const [b] = await locateAddresses([{ uid: "x", obec: "Lhota", addresses: [] }], [], 5);
    assert.equal(b.lat, 49.17);
  } finally {
    globalThis.fetch = orig;
  }
});

test("kontrola 5. 12.: Náchod bez pomlčky za datem, Hodonín „Obec - ul. A a B“, Slovácké VaK část obce = obec", async () => {
  const { parseNachod, parseHodonin, parseSvkuh } = await import("../src/sources.js");
  const [na] = parseNachod('<div id="aktualita_3846" class="item item-typ-2"><div class="title"><h3> Havárie - 5.12.2026 Vernéřovice - Přerušení dodávky vody </h3></div><div class="text">Dne 5.12.2026 Vernéřovice, kolem čp. 33 je z důvodu havárie na vodovodním řadu přerušena dodávka vody. Vodárenský dispečink Náchod</div></div>', "2026-12-05T20:00");
  assert.deepEqual([na.obec, na.place], ["Vernéřovice", "Vernéřovice"]);
  const [h] = parseHodonin('<article data-history-node-id="369" class="node-breakdown_downtime node-369 node"><div class="node-content"><div class="breakdown-teaser-info"><div class="top-info"><h3><span>Sudoměřice - ul. Dolní konec a Zámostí</span> </h3> 5. 12. 2026 </div><div> Z důvodu poruchy na vodovodním potrubí je přerušena dodávka pitné vody v Sudoměřicích ul. Dolní konec, Zámostí a vinné sklepy. Probíhá oprava. </div></div><a href="/pro-spotrebitele/poruchy-odstavky/sudomerice" class="link">Více informací</a></div></article>', "2026-12-05T20:00");
  assert.deepEqual([h.obec, h.streets, h.place, h.geoQuery], ["Sudoměřice", ["Dolní konec", "Zámostí"], "Dolní konec, Zámostí · Sudoměřice", "Dolní konec, Sudoměřice"]);
  const cols = ["zacatek", "konec", "lokalita", "popis"];
  const [s] = parseSvkuh({ state: 1, data: { columns: cols, rows: [["05.12.2026 12:00", "06.12.2026 14:00", "Ostrožská Nová Ves, Ostrožská Nová Ves Dědina 161", "ulice Dědina"]] } }, { state: 1, data: { columns: cols, rows: [] } }, "2026-12-05T20:00");
  assert.equal(s.place, "Dědina · Ostrožská Nová Ves");
  assert.deepEqual(s.streets, ["Dědina"]);
  // 11. 12.: bez „ul.“ v popisu je ulice ta za názvem obce
  const [dn] = parseSvkuh({ state: 1, data: { columns: cols, rows: [["11.12.2026 10:30", "11.12.2026 12:00", "Dolní Němčí, Dolní Němčí Hlucká 148", "Odstaveno od č.p. 116 po č.p. 404"]] } }, { state: 1, data: { columns: cols, rows: [] } }, "2026-12-11T10:00");
  assert.deepEqual([dn.place, dn.streets], ["Hlucká · Dolní Němčí", ["Hlucká"]]);
  // část obce jiného jména („Chylice Chříb“) se za ulici nebere
  const [ch] = parseSvkuh({ state: 1, data: { columns: cols, rows: [["11.12.2026 10:30", "11.12.2026 12:00", "Ostrožská Nová Ves, Chylice Chříb 226", "porucha"]] } }, { state: 1, data: { columns: cols, rows: [] } }, "2026-12-11T10:00");
  assert.deepEqual(ch.streets, []);
  // 14. 12.: „Kunovice, Novoveská“ + popis „Novoveská č. p. 1390“ = ulice; Chříb s „od č.p.“ dál ne
  const [ku] = parseSvkuh({ state: 1, data: { columns: cols, rows: [["14.12.2026 00:15", "14.12.2026 13:00", "Kunovice, Novoveská", "Novoveská č. p. 1390"], ["14.12.2026 00:15", "14.12.2026 13:00", "Ostrožská Nová Ves, Chříb", "Chříb od č.p. 109 po č.p.312"]] } }, { state: 1, data: { columns: cols, rows: [] } }, "2026-12-14T01:00");
  assert.deepEqual([ku.place, ku.streets], ["Novoveská · Kunovice", ["Novoveská"]]);
  assert.deepEqual(parseSvkuh({ state: 1, data: { columns: cols, rows: [["14.12.2026 00:15", "14.12.2026 13:00", "Ostrožská Nová Ves, Chříb", "Chříb od č.p. 109 po č.p.312"]] } }, { state: 1, data: { columns: cols, rows: [] } }, "2026-12-14T01:00")[0].streets, []);
});

test("Slovácké VaK: ulice z popisu „ul. Údolní a ul. Dolní“ (kontrola 7. 12.)", async () => {
  const { svkuhStreets } = await import("../src/sources.js");
  assert.deepEqual(svkuhStreets("Uherské Hradiště, Jarošov Údolní 398 – ul. Údolní a ul. Dolní"), ["Údolní", "Dolní"]);
  assert.deepEqual(svkuhStreets("ul. Polní, Hlavní 12 a Krátká od č.p. 5"), ["Polní", "Hlavní", "Krátká"]);
  assert.deepEqual(svkuhStreets("Chřib od č.p. 109 po č.p.312"), []);
  assert.deepEqual(svkuhStreets("porucha vodovodu"), []);
  assert.deepEqual(svkuhStreets("ul. Údolní, ul. Dolní a ul. U Řeky."), ["Údolní", "Dolní", "U Řeky"]);
  // změna času začátku v témže dni = stejný výpadek (stejné uid)
  const { parseSvkuh } = await import("../src/sources.js");
  const cols = ["zacatek", "konec", "lokalita", "popis"];
  const uid = (t) => parseSvkuh({ state: 1, data: { columns: cols, rows: [[t, "07.12.2026 13:00", "Uherské Hradiště, Jarošov Údolní 398 ", "ul. Údolní"]] } }, { state: 1, data: { columns: cols, rows: [] } }, "2026-12-07T05:00")[0].uid;
  assert.equal(uid("07.12.2026 01:49"), uid("07.12.2026 02:00"));
});

test("Energetika Třinec: ručně vložená výstraha -> ulice, den, teplo; po dni zmizí", async () => {
  const { readFileSync } = await import("node:fs");
  const { parseEtas, SOURCES } = await import("../src/sources.js");
  const html = readFileSync(new URL("./fixtures/etas.html", import.meta.url), "utf8");
  const [o, ...rest] = parseEtas(html, "2026-12-04T09:00");
  assert.equal(rest.length, 0);
  assert.equal(o.provider, "etas");
  assert.equal(o.obec, "Třinec");
  assert.deepEqual(o.streets, ["Frýdecká", "Lesní", "Rovná", "Zelená"]);
  assert.equal(o.kind, "porucha");
  assert.equal(o.subUtility, "teplo");
  assert.deepEqual([o.start, o.endEst], ["2026-12-04T00:00", "2026-12-04T23:59"]);
  assert.ok(!/558/.test(JSON.stringify(o)), "bez telefonu");
  assert.equal(parseEtas(html, "2026-12-05T00:00").length, 0, "výstraha visí i po termínu – nebrat");
  const timed = '<main><div class="alert alert-danger"><h4>Odstávka</h4><p>Dne 10. 12. 2026 od 8:00 do 14:00 bude přerušena dodávka teplé vody pro ulice Jablunkovská a Lidická.</p></div></main>';
  const [t] = parseEtas(timed, "2026-12-07T09:00");
  assert.deepEqual([t.start, t.endEst, t.kind, t.subUtility, t.streets], ["2026-12-10T08:00", "2026-12-10T14:00", "planovana", "tepla-voda", ["Jablunkovská", "Lidická"]]);
  assert.ok(SOURCES.some((s) => s.key === "etas"));
  const { PROBES } = await import("../src/probes.js");
  const p = PROBES.find((x) => x.key === "etas");
  assert.ok(p.empty.test(p.pick(html)), "prázdný seznam list-outages");
  assert.ok(!p.empty.test(p.pick("<html>jiná stránka</html>")), "změna stránky se uloží jako vzorek");
});

test("zdroje z průzkumu 7. 12.: CHEVAK, VaK Nymburk, Jihlavské kotelny, PPD (plyn)", async () => {
  const S = await import("../src/sources.js");
  // CHEVAK – tabulka aktuálních havárií (vzorek 7. 12.)
  const chevak = S.parseChevak(
    '<table class="aktualni-poruchy responsive"><thead><tr><td>Datum hlášení</td><td>Datum opravy do</td><td>Obec</td><td>Ulice</td><td>Druh hlášení</td></tr></thead><tr><td>7.12.2026 1:30:00</td><td>7.12.2026 14:00:00</td><td>Cheb</td><td>U Stadionu </td><td>havárie</td></tr><tr><td>1.12.2026 8:00:00</td><td>1.12.2026 12:00:00</td><td>Aš</td><td>Štefánikova</td><td>odstávka</td></tr><tr><td>7.12.2026 9:00:00</td><td>7.12.2026 15:30:00</td><td>Velká Hleďsebe</td><td>Petra Bezruče 31</td><td>havárie</td></tr></table>',
    "2026-12-07T10:00",
  );
  assert.equal(chevak.length, 2); // odstávka v Aši už skončila
  assert.deepEqual(chevak[1].streets, ["Petra Bezruče"]);
  assert.deepEqual([chevak[0].obec, chevak[0].streets, chevak[0].kind, chevak[0].start, chevak[0].endEst], ["Cheb", ["U Stadionu"], "porucha", "2026-12-07T01:30", "2026-12-07T14:00"]);
  assert.throws(() => S.parseChevak("<p>jiná stránka</p>", "2026-12-07T10:00"), /aktualni-poruchy/);
  assert.deepEqual(S.parseChevak("<h2>Aktuální havárie a odstávky</h2><p>Aktuálně nejsou žádné poruchy ani plánované odstávky.</p>", "2026-12-16T08:00"), []);

  // VaK Nymburk – přehled se zkráceným úvodem, detail s celým výčtem obcí (vzorek ze sondy 7. 12.)
  const list = S.parseVaknbList(
    '<div class="articleList"><a href="./o"></a><a href="./o"><h5>HAVÁRIE:</h5></a><div class="summary" id="summary_822"> </div></div>' +
      '<div class="articleList"><a href="./odstavka-pitne-vody-sv-podebrady-mestec-kralove"></a><a href="./odstavka-pitne-vody-sv-podebrady-mestec-kralove"><h5>Odstávka pitné vody vodojem Kostelíček Městec Král</h5></a><div class="summary" id="summary_827"> V&aacute;žen&iacute; odběratel&eacute; … <strong>dne 5. 12. 2026 od 09:00 do 15:00 hodin.</strong> bude přerušena dodávka pitné vody v těchto obcích: Dlouhopolsko, ...</div></div>',
    "2026-12-05T08:00",
  );
  assert.deepEqual(list.map((x) => x.url), ["https://www.vak-nymburk.cz/odstavka-pitne-vody-sv-podebrady-mestec-kralove"]);
  assert.equal(S.parseVaknbList('<div class="articleList"><a href="./x"></a><a href="./x"><h5>X</h5></a><div class="summary">dne 5. 12. 2026 od 09:00 do 15:00</div></div>', "2026-12-06T00:00").length, 0);
  const nb = S.parseVaknbDetail(
    '<div class="articleDetail"><h1>Odstávka</h1><div class="articleDetailContent"><p>Vážení odběratelé pitné vody z vodovodu Městec Králové, z důvodu havárie a následné opravy armatury na vodojemu Kostelíček Vám oznamujeme, že</p><p><strong>dne 5. 12. 2026 od 09:00 do 15:00 hodin.</strong></p><p><strong>bude přeru&scaron;ena dodávka pitné vody</strong> v těchto obc&iacute;ch:</p><p>&nbsp;Dlouhopolsko, Běrunice, Městec Kr&aacute;lov&eacute;, Dvoři&scaron;tě</p><p>Vodovody a kanalizace Nymburk, a.s. jako provozovatel žádá…</p></div></div>\n</div>',
    list[0],
    "2026-12-05T08:00",
  );
  assert.deepEqual(nb.map((o) => o.obec), ["Dlouhopolsko", "Běrunice", "Městec Králové", "Dvořiště"]);
  assert.deepEqual([nb[0].kind, nb[0].start, nb[0].endEst], ["planovana", "2026-12-05T09:00", "2026-12-05T15:00"]);

  // Jihlavské kotelny – RSS
  const rss = (title, due, end) => `<item><title>${title}</title><link>https://www.jihlavskekotelny.cz/odstavky/x?utm_source=a&amp;utm_medium=rss</link><description>x.pdf</description><dueDate>${due}</dueDate><endDate>${end}</endDate><guid>https://www.jihlavskekotelny.cz/odstavky/x-${due}</guid></item>`;
  const jk = S.parseJkot(
    rss("Upozornění - přerušení dodávky teplé vody na Březinkách dne 6. 8. 2026 od 6 do 18 hod.", "6. 8. 2026", "6. 8. 2026") +
      rss("Upozornění - přerušení dodávky tepla a teplé vody v ul. Telečská-Zahradní", "19. 5. 2026", "20. 5. 2026") +
      rss("Cena tepla pro rok 2027", "1. 1. 2027", "1. 1. 2027"),
    "2026-01-01T00:00",
  );
  assert.deepEqual(jk.map((o) => [o.place, o.subUtility, o.start, o.endEst]), [
    ["na Březinkách · Jihlava", "tepla-voda", "2026-08-06T06:00", "2026-08-06T18:00"],
    ["Telečská, Zahradní · Jihlava", "teplo", "2026-05-19T00:00", "2026-05-20T23:59"],
  ]);
  assert.equal(jk[0].sourceUrl, "https://www.jihlavskekotelny.cz/odstavky/x");
  assert.equal(S.parseJkot(rss("Přerušení dodávky teplé vody - Nad Plovárnou", "23. 9. 2024", "23. 9. 2024"), "2026-12-07T10:00").length, 0);

  // PPD – karty (stav „Vyřešeno“, datum) a detail s přerušením dodávky plynu
  const card = (resolved, date, title, href) => `<div class="odstavka-item"><a href="${href}" class="news-mini"><span class="mini-ico">event_busy</span>${resolved ? '<span class="mini-resolved">Vyřešeno</span>' : ""}<span class="odstavka-date">${date}</span><h4>${title}</h4><p>Z důvodu…</p></a></div>`;
  const cards = S.parsePpdList(
    card(true, "10. 2. 2026", "OPRAVENO / Porucha na plynárenském zařízení / Praha 5 - přerušení dádávek plynu", "/cs/aktuality/a") +
      card(false, "6. 12. 2026", "Porucha na plynárenském zařízení / Praha 5 - přerušení dodávek plynu", "/cs/aktuality/b") +
      card(false, "7. 3. 2025", "Rekonstrukce plynovodu v ul. Na Václavce a okolí - Praha 5", "/cs/aktuality/c"),
  );
  assert.deepEqual(S.ppdCandidates(cards, "2026-12-07T10:00").map((c) => c.url), ["https://www.ppdistribuce.cz/cs/aktuality/b"]);
  const detail = (extra = "") =>
    `<section class="detail-text prose reveal"><p>Z důvodu závady na plynárenském zařízení došlo k přerušení dodávek plynu 671 odběratelům Prahy 5. Dotčeny jsou ulice: Bedrnova, Brdlíkova, U hrušky, Wolfova.</p><p>Obnovení dodávek plynu předpokládáme dnes v pozdních večerních hodinách.</p><p>=&gt;Aktualizace stavu:</p>${extra}</section>`;
  const gas = S.parsePpdDetail(detail("<p>=&gt; 17:40 zahajujeme obnovení dodávek plynu na odběrná místa</p>"), cards[1], "2026-12-07T10:00");
  assert.deepEqual([gas.utility, gas.kind, gas.mestskaCast, gas.streets, gas.start, gas.endEst], ["plyn", "porucha", "Praha 5", ["Bedrnova", "Brdlíkova", "U hrušky", "Wolfova"], "2026-12-06T00:00", null]);
  assert.equal(gas.geoQuery, "Bedrnova, Praha 5");
  assert.equal(S.parsePpdDetail(detail("<p>=&gt; 23:13 obnovení dodávek plynu zajištěno</p>"), cards[1], "2026-12-07T10:00"), null, "obnoveno");
  assert.equal(S.parsePpdDetail('<section class="detail-text"><p>Z důvodu havarijní opravy plynovodu je omezen provoz v ul. Slezská.</p></section>', cards[2], "2026-12-07T10:00"), null, "jen doprava");
});

test("VAK Jablonné nad Orlicí (10. 12.): rozbalovací položky, „od 7:30 do cca 11:00“", async () => {
  const { parseVakJno, timesFromText } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("./fixtures/vakjno.html", import.meta.url), "utf8");
  const [o, ...rest] = parseVakJno(html, "2026-12-10T08:00");
  assert.equal(rest.length, 0);
  assert.deepEqual([o.obec, o.castObce, o.place, o.kind, o.status, o.start, o.endEst], ["Letohrad", "Červená", "Letohrad – Červená, Jankovice", "porucha", "probiha", "2026-12-10T07:30", "2026-12-10T11:00"]);
  assert.equal(parseVakJno(html, "2026-12-10T11:30").length, 0); // po konci už ne
  assert.equal(timesFromText("dne 10.12.2026 od 7:30 do cca 11:00 hodin").end, "2026-12-10T11:00");
});

test("TSDB (10. 12.): bloky „Obec … / datum čas / Lokalita“ oddělené ___", async () => {
  const { parseTsdb } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const l = parseTsdb(readFileSync(new URL("./fixtures/tsdb.html", import.meta.url), "utf8"), "2026-10-01T00:00");
  assert.deepEqual(l.map((o) => [o.obec, o.castObce, o.streets, o.start, o.endEst]), [
    ["Dolní Břežany", "Zálepy", [], "2026-10-27T09:00", "2026-10-27T12:00"], // „12:0“ + „0“ ve dvou <strong>
    ["Ohrobec", "Károv", [], "2026-10-27T09:00", "2026-10-27T12:00"], // víc obcí v nadpisu = výpadek na každou (29. 12.)
    ["Vrané nad Vltavou", null, ["Příčná", "U Elektrárny", "Skochovice"], "2026-11-10T09:00", "2026-11-10T11:00"],
    ["Dolní Břežany", null, ["Mezi Křižovatkami"], "2026-10-21T12:30", "2026-10-21T13:30"],
    ["Dolní Břežany", null, ["Polní", "Ke Lhotě", "Spojovací"], "2026-10-21T09:30", "2026-10-21T12:00"],
  ]); // „Možný pokles tlaku“ bez odstávky (Zvole) není výpadek
  assert.deepEqual([l[0].place, l[1].place], ["Dolní Břežany – Zálepy", "Ohrobec – Károv"]);
  assert.equal(parseTsdb(readFileSync(new URL("./fixtures/tsdb.html", import.meta.url), "utf8"), "2026-12-01T00:00").length, 0);
});

test("TEPLO Kopřivnice (10. 12.): havárie i letní odstávka pro celé město, bez podpisu technika", async () => {
  const { parseTeploKoprivnice } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const posts = JSON.parse(readFileSync(new URL("./fixtures/teplokoprivnice.json", import.meta.url), "utf8"));
  const l = parseTeploKoprivnice(posts, "2026-01-01T00:00");
  assert.deepEqual(l.map((o) => [o.uid, o.kind, o.start, o.endEst]), [
    ["tkopr:886", "porucha", "2026-11-12T07:45", "2026-11-12T12:00"],
    ["tkopr:876", "planovana", "2026-07-23T00:00", "2026-07-26T23:59"],
  ]); // „Cena tepla“ a staré odstávky ne
  assert.equal(l[0].obec, "Kopřivnice");
  assert.ok(l.every((o) => !/pozdravem|technik/i.test(o.description)));
});

test("MěBP Kralupy (10. 12.): aktuality o teplé vodě, ceny a vodovod ne", async () => {
  const { parseMbpKralupy } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("./fixtures/mbpk.html", import.meta.url), "utf8");
  const l = parseMbpKralupy(html, "2025-05-01T00:00");
  const by = Object.fromEntries(l.map((o) => [o.uid, o]));
  assert.deepEqual([by["mbpk:164"].start, by["mbpk:164"].endEst, by["mbpk:164"].place], ["2026-06-10T00:00", "2026-06-10T15:00", "sídliště U Cukrovaru · Kralupy nad Vltavou"]);
  assert.deepEqual([by["mbpk:155"].kind, by["mbpk:155"].start, by["mbpk:155"].endEst], ["porucha", "2025-09-24T08:00", "2025-09-24T12:00"]); // „od 8 -12 hod.“
  assert.deepEqual([by["mbpk:143"].start, by["mbpk:143"].endEst], ["2025-05-12T00:00", "2025-05-14T23:59"]); // „obnovení nejdříve 14. 5.“
  assert.ok(!by["mbpk:141"] && !by["mbpk:165"]); // havárie vodovodu (jiný provozovatel), změna sídla
  assert.equal(parseMbpKralupy(html, "2026-07-01T00:00").length, 0);
});

test("C-Energy Tábor (10. 12.): blok Odstávky – jeden výpadek na každé město", async () => {
  const { parseCEnergy } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("./fixtures/cenergy.html", import.meta.url), "utf8");
  const l = parseCEnergy(html, "2026-07-01T00:00");
  assert.deepEqual(l.map((o) => [o.obec, o.start, o.endEst, o.kind]), [
    ["Tábor", "2026-07-19T20:00", "2026-07-22T14:00", "planovana"],
    ["Sezimovo Ústí", "2026-07-19T20:00", "2026-07-22T14:00", "planovana"],
    ["Planá nad Lužnicí", "2026-07-19T20:00", "2026-07-22T14:00", "planovana"],
  ]); // „(do 14. 00 hod.)“ s mezerou
  assert.equal(parseCEnergy(html, "2026-12-10T00:00").length, 0);
});

test("Teplárna Otrokovice (10. 12.): odstávka s termínem, údržba bez omezení ne, bez kontaktů", async () => {
  const { parseTot } = await import("../src/sources.js");
  const { readFileSync } = await import("node:fs");
  const posts = JSON.parse(readFileSync(new URL("./fixtures/tot.json", import.meta.url), "utf8"));
  const l = parseTot(posts, "2026-01-01T00:00");
  assert.deepEqual(l.map((o) => [o.uid, o.place, o.start, o.endEst, o.kind]), [["tot:2665", "Otrokovice – střed", "2026-10-21T21:00", "2026-10-22T06:00", "planovana"]]);
  assert.ok(!/dotaz|@/.test(l[0].description));
});

test("VaK Přerov (10. 12.): obecný titulek „Oznámení odběratelům – Přerušení dodávky pitné vody“ není místo", async () => {
  const { parsePrerov } = await import("../src/sources.js");
  const html = `<div class="entry-content"><p>Přerov 09.12.2026</p><p><strong><strong><u>Oznámení odběratelům &#8211; Přerušení dodávky pitné vody</u></strong></strong></p>
<p>Vážení odběratelé, z důvodu poruchy na hlavním přívodním řadu LT DN 250 v ul. 28.října u č.p. 129 v Hranicích Vám oznamujeme odstávku vodárenského zařízení a dodávku pitné vody. Dodávka vody bude přerušena ve čtvrtek dne <strong><u>10.12.2026 v době od 12:00 &#8211; 18:00 hod.</u></strong></p></article>`;
  const [o] = parsePrerov(html, "2026-12-10T08:00");
  assert.deepEqual([o.place, o.obec, o.start, o.endEst], ["Hranice", "Hranice", "2026-12-10T12:00", "2026-12-10T18:00"]);
});

test("poloha: ulice ve 2. pádě („Horské, Trutnov“) → 1. pád z RÚIAN, oprava ulice a místa; bez zálohy kvůli limitu se nedává „bez polohy“", async () => {
  const { locateByQuery, nominativeStreet } = await import("../src/sources.js");
  assert.equal(nominativeStreet("Horské"), "Horská");
  assert.equal(nominativeStreet("Svatojanského náměstí"), "Svatojanské náměstí");
  assert.equal(nominativeStreet("Masarykovo náměstí"), null);
  assert.equal(nominativeStreet("Sladovní"), null);
  const orig = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (u) => {
    const q = new URL(String(u)).searchParams.get("SingleLine") || "";
    asked.push(q);
    const hit = q === "Horská, Trutnov" ? [{ score: 100, address: q, location: { x: 15.8948, y: 50.577 }, attributes: { Type: "StreetName" } }] : [];
    return new Response(JSON.stringify({ candidates: hit, features: [] }), { headers: { "content-type": "application/json" } });
  };
  try {
    const mk = () => [{ uid: "vaktu:1", src: "vaktu", obec: "Trutnov", streets: ["Horské"], place: "Horské · Trutnov", geoQuery: "Horské, Trutnov", geoNear: [50.56, 15.91] }];
    const [o] = await locateByQuery(mk(), [], 5);
    assert.deepEqual([o.lat, o.streets, o.place, Boolean(o.geoMiss)], [50.577, ["Horská"], "Horská · Trutnov", false]);
    const n = asked.length;
    const [o2] = await locateByQuery(mk(), [o], 5); // další běh: poloha i opravená ulice z minulého stavu, bez dotazu
    assert.deepEqual([o2.lat, o2.streets, o2.place, asked.length], [50.577, ["Horská"], "Horská · Trutnov", n]);
    // limit dotazů: záloha přes obec se nezkusila → žádné trvalé „bez polohy“
    const [o3] = await locateByQuery([{ uid: "x:1", src: "vaktu", obec: "Mladé Buky", streets: ["Lipová"], geoQuery: "Lipová, Mladé Buky", geoNear: [50.56, 15.91] }], [], 1);
    assert.deepEqual([o3.lat, Boolean(o3.geoMiss)], [undefined, false]);
    // stará „bez polohy“ (bez verze) se zkusí znovu
    const [o4] = await locateByQuery(mk(), [{ uid: "vaktu:1", geoMiss: true, geoQuery: "Horské, Trutnov", geoV: o.geoV }], 5);
    assert.equal(o4.lat, 50.577);
  } finally {
    globalThis.fetch = orig;
  }
});

test("PRE: ulice jen s parcelou („Modřanská parc. č. 91/5“) je v místě jako některá místa, ne jako celá ulice", () => {
  assert.deepEqual(parsePreLines(["Modřanská parc. č. 91/5 - Czech Outdoor s.r.o, křižovatka č. 4.660"]).partStreets, ["Modřanská"]);
  assert.deepEqual(parsePreLines(["Údolní parc.č.2612/62 - stavba"]).partStreets, ["Údolní"]);
  assert.deepEqual(parsePreLines(["parc.č.638/8 - garáže", "TS parc. č. 5", "zastávky ID SOP, 3189"]).partStreets, []);
  const html = `<table><tr><th>Termín</th><th>Lokalita</th></tr><tr><td>15.12.2026, 8:00 - 15.12.2026, 14:00</td><td>Praha 4 - Modřany<br>Modřanská parc. č. 91/5 - stavba<br>Na Beránce 5</td></tr></table>`;
  const [o] = parsePre(html);
  assert.deepEqual(o.streets, ["Na Beránce"]);
  assert.deepEqual(o.streetsPart, ["Modřanská"]);
  assert.equal(o.place, "Na Beránce, Modřanská · Praha 4 - Modřany");
});

test("evidence: vodárna, jejíž dotaz na WFS selhal, své výpadky neukončí (review 14. 12.)", () => {
  const base = { ok: true, stale: false, fetchedAt: "2026-12-14T10:00:00Z" };
  const ok = collectOutages({ sources: { events: base }, events: [], havarie: [] });
  assert.ok(ok.providers.includes("veolia-vz"));
  const part = collectOutages({ sources: { events: { ...base, failed: ["SCV", "VZ"] } }, events: [], havarie: [] });
  assert.ok(!part.providers.includes("veolia-vz"));
  assert.ok(!part.providers.includes("veolia-scv"));
  assert.ok(part.providers.includes("pvk"));
});

test("SVAS: stránka bez nadpisu i tabulky havárií je chyba zdroje (review 14. 12.)", async () => {
  const { parseSvasHavarie } = await import("../src/sources.js");
  assert.throws(() => parseSvasHavarie("<html><p>Stránka se připravuje</p></html>"), /neznámý formát/);
});

test("Ramjet, BVK, VAS: odpověď bez seznamu je chyba zdroje, prázdný seznam platí (review 14. 12.)", async () => {
  const { parseRamjet, parseBvk, parseVas } = await import("../src/sources.js");
  assert.throws(() => parseRamjet('<script data-fragment="Map.data">{"error":"x"}</script>', "2026-12-14T10:00", "cevak"), /bez pole data/);
  assert.deepEqual(parseRamjet('<script data-fragment="Map.data">{"data":[]}</script>', "2026-12-14T10:00", "cevak"), []);
  assert.throws(() => parseBvk({ type: "FeatureCollection" }), /bez features/);
  assert.deepEqual(parseBvk({ type: "FeatureCollection", features: [] }), []);
  assert.throws(() => parseVas({ map: {} }), /bez markers/);
  assert.deepEqual(parseVas({ map: {}, markers: [] }), []);
});

test("rozvrh: bez minulého stavu nejvýš CATCHUP_PER_RUN zdrojů mimo rozvrh za běh, během hodiny všechny (review 14. 12.)", async () => {
  const { catchUpPlan, CATCHUP_PER_RUN, SOURCES } = await import("../src/sources.js");
  const seen = new Set();
  for (let minute = 0; minute < 60; minute += 2) {
    const { behind, allowed } = catchUpPlan(minute, null);
    assert.ok(allowed.size <= CATCHUP_PER_RUN);
    for (const k of allowed) seen.add(k);
    const regular = SOURCES.filter((s) => minute % s.every === s.offset % s.every).map((s) => s.key);
    for (const k of regular) seen.add(k);
    assert.ok(behind.length + regular.length >= SOURCES.length - 1);
  }
  assert.equal(seen.size, SOURCES.length);
});

test("PRE banner: „icon ok“ = žádná porucha, neznámá stránka nechá dřív hlášenou poruchu (review 14. 12.)", async () => {
  const { parsePreFault } = await import("../src/sources.js");
  const prev = [{ uid: "pre:porucha:x", preFault: "Praha 4", kind: "porucha" }];
  assert.deepEqual(parsePreFault('<div class="icon ok pull-left"></div><p>neevidujeme žádnou poruchu většího rozsahu</p>', "2026-12-14T10:00", prev), []);
  assert.deepEqual(parsePreFault("<html><p>Nová podoba webu</p></html>", "2026-12-14T10:00", prev).map((o) => o.uid), ["pre:porucha:x"]);
});

test("VaK Přerov: „ve 22:00 přerušena“ a „odstraněna v dopoledních hodinách 15.12.“, ulice z „na ulici Trávník“ (kontrola 14. 12.)", async () => {
  const { parsePrerov, prerovTimes } = await import("../src/sources.js");
  const text = "Vodovody a kanalizace Přerov, a.s. oznamují, že dnes, v pondělí 14.12.2026 bude ve 22:00 přerušena dodávka vody v Přerově na ulici Trávník v souvislosti s další havárií vodovodu. Havárie bude odstraněna v dopoledních hodinách v úterý 15.12.2026.";
  assert.deepEqual([prerovTimes(text).start, prerovTimes(text).end], ["2026-12-14T22:00", "2026-12-15T12:00"]);
  const html = `<div class="entry-content"><p>Přerov 14.12.2026</p><h3>Přerov – druhá havárie vodovodu na ulici Trávník</h3><p>${text}</p></article>`;
  const [o] = parsePrerov(html, "2026-12-14T20:00");
  assert.equal(o.place, "Trávník · Přerov");
  assert.equal(o.start, "2026-12-14T22:00");
});

test("VaK Náchod: pomlčka za datem bez mezery („22.12.2026- Žďár nad Metují“) – obec není „Přerušení Dodávky Vody“", async () => {
  const { parseNachod } = await import("../src/sources.js");
  const l = parseNachod(`<div id="aktualita_3850" class="item item-typ-2">
								<div class="title"><h3>
                                                                Havárie - 22.12.2026- Žďár nad Metují - Přerušení dodávky vody                                                            </h3></div>
						<div class="text">Dne 22.12.2026 - Žďár nad Metují pro čp: 81, 25, 4, 41, 48, 5, 55, 102, 108, 93, 63  bude z důvodu havárie na vodovodním řadu přerušena dodávka vody od 8 do 14 hodin. Vodárenský dispečink Náchod</div></div>`, "2026-12-21T14:00");
  assert.equal(l.length, 1);
  assert.equal(l[0].obec, "Žďár nad Metují");
  assert.equal(l[0].place, "Žďár nad Metují");
  assert.equal(l[0].kind, "porucha");
  assert.equal(l[0].start, "2026-12-22T08:00");
  assert.equal(l[0].endEst, "2026-12-22T14:00");
});

test("VaK Vyškov: „Obec- porucha“ (pomlčka bez mezery před) – obec bez „- porucha“", async () => {
  const { parseVyskov } = await import("../src/sources.js");
  const l = parseVyskov('<article data-history-node-id="4334" class="event full"><h2><a href="/havarie-poruchy/x">Drnovice- porucha</a></h2><time datetime="2026-12-21T12:00:00Z">x</time> - <time datetime="2026-12-21T16:00:00Z">y</time><div class="field field--name-body x"><p>porucha vodovodu v místní části Trávníky u č.p. 368; odstávka vody od č.p. 309 po č.p. 392 (viz mapka)</p></div></article>', "2026-12-21T12:00");
  assert.equal(l.length, 1);
  assert.equal(l[0].obec, "Drnovice");
  assert.equal(l[0].kind, "porucha");
  assert.match(l[0].description, /^porucha – porucha vodovodu/);
  const v = parseVyskov('<article data-history-node-id="1" class="event full"><h2><a href="/havarie-poruchy/x">Brno-venkov - porucha</a></h2><time datetime="2026-12-21T12:00:00Z">x</time></article>', "2026-12-21T12:00");
  assert.equal(v[0].obec, "Brno-venkov");
});

test("evidence: mapa Veolie nejde, SčVK a Plzeň ano – jejich výpadky se zapisují a končí (22. 12.)", () => {
  const veolia = ["PVK", "SCV", "SVAS", "VODASOK", "PRIBRAM", "VZ", "VOSROK", "RAVOS", "MOVO", "KHP"];
  const events = { ok: true, stale: true, partial: true, failed: veolia };
  const ev = { id: "1", zdroj: "SCVK", hlasenka: "626019695", kind: "probiha", start: "2026-12-22T19:00", end: "2026-12-23T15:00", centroid: [50.66, 14.08], polygons: [], addresses: [] };
  const r = collectOutages({ sources: { events }, events: [ev], havarie: [] });
  assert.deepEqual(r.outages.map((o) => o.uid), ["veolia:h626019695"]);
  assert.deepEqual([...r.wfsFed].sort(), ["scvk", "vodarna-plzen"]); // Plzeň odpověděla prázdným seznamem
  assert.ok(!r.providers.includes("pvk") && !r.providers.includes("veolia-vz"));
  // server SčVK neodpověděl, nebo jde jen o starou zálohu -> nic neukončovat
  assert.ok(!collectOutages({ sources: { events: { ...events, failed: [...veolia, "SCVK"] } }, events: [], havarie: [] }).wfsFed.includes("scvk"));
  assert.deepEqual(collectOutages({ sources: { events: { ...events, archived: true } }, events: [ev], havarie: [] }).wfsFed, []);
});

test("watchdog: každá nenačtená vodárna mapy Veolie je problém zvlášť (22. 12., ADR 0049)", async () => {
  const { sourceProblems } = await import("../src/watchdog.js");
  const now = Date.parse("2026-12-23T05:00:00Z");
  const ok = { ok: true, fetchedAt: "2026-12-23T04:59:00Z" };
  const of = (events) => sourceProblems({ sources: { events, havarie: ok, planovane: ok } }, now, []).map((p) => p.key);
  assert.deepEqual(of({ ...ok, stale: true, partial: true, failed: ["PVK", "SCV"] }), ["wfs:PVK", "wfs:SCV"]);
  assert.deepEqual(of({ ...ok, failed: ["SCVK"] }), ["wfs:SCVK"]);
  assert.deepEqual(of({ ok: false, error: "timeout" }), ["events"]);
});

test("SmVaK: „u č.p. 277“, zkratka města a „naproti č.p.“ nejsou ulice (22. 12.)", async () => {
  const { streetFromLocation } = await import("../src/sources.js");
  assert.equal(streetFromLocation("Stonava , u č.p. 277", ["Stonava"]), null);
  assert.equal(streetFromLocation("KA,Hraničářská 142/1:vývěr na zahradě", ["Karviná", "Hranice"]), "Hraničářská");
  assert.equal(streetFromLocation("Karviná Nové Město , ul. Cihelní naproti č.p. 1666", ["Karviná", "Nové Město"]), "Cihelní");
  assert.equal(streetFromLocation("Těrlicko, ČSA 12", ["Těrlicko"]), "ČSA");
});

test("Teplárny Brno: „Provozní manipulace na parovodu … (ul. …) - datum“ (18. 12.)", async () => {
  const { parseTbList } = await import("../src/sources.js");
  const [o] = parseTbList(`<a href="https://www.teplarny.cz/cs/provozni-manipulace" class="news__item"><div class="news__date">18. pro 2026 - 19. pro 2026</div><div class="news__category"> Odstávky </div><h3>Provozní manipulace na parovodu DN 100 Město (ul. Moravské nám.) - 18.12.2026</h3></a>`);
  assert.deepEqual([o.streets, o.place, o.kind], [["Moravské nám."], "Moravské nám. · Brno – Město", "planovana"]);
});

test("VaK Trutnov: iniciály v názvu ulice a odstávka oznámená den předem (15. 12.)", async () => {
  const { parseVaktu } = await import("../src/sources.js");
  const card = `<li class="a post-card"><span class="fusion-tb-published-date">15. 12. 2026</span><div class="fusion-content-tb fusion-content-tb-1">Vážení zákazníci, z důvodu havárie vodovodního řadu v ul. R. A. Dvorského, obec Trutnov, dojde ve středu 16.12.2026 od 7:00 do cca 12:00 hodin k odstávce dodávky pitné vody.</div></li>`;
  assert.deepEqual(parseVaktu(card, "2026-12-15T10:00").map((o) => [o.streets, o.start, o.endEst]), [[["R. A. Dvorského"], "2026-12-16T07:00", "2026-12-16T12:00"]]);
});

test("VaK Přerov: „v ulici Gen. Štefánika“ – zkratka je součást názvu (18. 12.)", async () => {
  const { parsePrerov } = await import("../src/sources.js");
  const html = (t) => `<div class="entry-content"><p><strong>${t}</strong></p><p>Vodovody a kanalizace Přerov, a.s. oznamují, že dne 18.12.2026 byla přerušena dodávka pitné vody z důvodu havárie. Předpokládáme uvedení do provozu dnes do 14:00.</p><hr/></div></article>`;
  const st = (t) => parsePrerov(html(t), "2026-12-18T08:00")[0].streets;
  assert.deepEqual(st("Přerov – havárie vodovodu v ulici Gen. Štefánika"), ["Gen. Štefánika"]);
  assert.deepEqual(st("Přerov – oprava havárie vodovodu v ulici bří. Hovůrkových"), ["bří. Hovůrkových"]);
  assert.deepEqual(st("Přerov – havárie vodovodu na ulici Trávník"), ["Trávník"]);
});

test("časy z textu: „po 8. hodině bude přerušena … do 12:00“ (VaK Hodonín 23. 12.)", async () => {
  const { timesFromText } = await import("../src/sources.js");
  const t = timesFromText("Dne 23.12.2026 po 8. hodině bude z důvodu opravy poruchy na přivaděči přerušena dodávka pitné vody v obci Krumvíř. Předpokládaná doba odstávky je do 12:00 hod..");
  assert.deepEqual([t.start, t.end], ["2026-12-23T08:00", "2026-12-23T12:00"]);
  assert.equal(timesFromText("Dne 23.12.2026 je přerušena dodávka. Po 15. hodině bude dodávka obnovena.").start, "2026-12-23T00:00");
});

test("poloha adres: velké oznámení nevyčerpá rozpočet menším za ním (Přerov 22. 12.)", async () => {
  const orig = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => (calls++, new Response(JSON.stringify({ candidates: [{ address: "x", location: { x: 14.5, y: 50.1 }, score: 100, attributes: {} }] })));
  try {
    const mk = (uid, n) => ({ uid, obec: uid, addresses: Array.from({ length: n }, (_, i) => ({ t: `Ulice ${i + 1}`, s: "Ulice", cp: String(i + 1) })) });
    const first = await locateAddresses([mk("Velká", 30), mk("Malá", 2), mk("Jiná", 1)], [], 10);
    assert.ok(first.every((o) => typeof o.lat === "number"));
    assert.equal(calls, 10); // rozpočet drží
    // další běh: polohy z minula zůstávají a doplní se zbytek
    const next = await locateAddresses([mk("Velká", 30), mk("Malá", 2), mk("Jiná", 1)], first, 10);
    assert.equal(next[0].addresses.filter((a) => typeof a.lat === "number").length, 18);
    assert.equal(calls, 20);
  } finally {
    globalThis.fetch = orig;
  }
});

test("Slovácké VaK: výpadky v tabulce na stránce (24. 12.)", async () => {
  const { parseSvkuhWeb } = await import("../src/sources.js");
  const row = (a, b, l) => `<tr><td><span class="svk-label" aria-hidden="true">Začátek</span><time datetime="x"><span>${a[0]}</span><b>${a[1]}</b></time></td>
<td><span class="svk-label" aria-hidden="true">Předpokládaný konec</span><time datetime="x"><span>${b[0]}</span><b>${b[1]}</b></time></td>
<td><span class="svk-label" aria-hidden="true">Lokalita</span>${l}</td>\n</tr>`;
  const page = (rows) => `<table aria-label="Havárie a odstávky">\n<thead><tr><th scope="col">Začátek</th><th scope="col">Předpokládaný konec</th><th scope="col">Lokalita</th></tr></thead>\n<tbody>${rows}</tbody></table>`;
  const html = page(row(["23. 12. 2026", "23:30"], ["24. 12. 2026", "14:00"], "Uherský Brod, Rychtalíkova č. p. 1819") + row(["5. 1. 2027", "8:00"], ["5. 1. 2027", "12:00"], "Kunovice"));
  const l = parseSvkuhWeb(html, "2026-12-24T06:00");
  assert.deepEqual(l.map((o) => [o.obec, o.streets, o.place, o.start, o.endEst, o.kind, o.status]), [
    ["Uherský Brod", ["Rychtalíkova"], "Rychtalíkova · Uherský Brod", "2026-12-23T23:30", "2026-12-24T14:00", "porucha", "probiha"],
    ["Kunovice", [], "Kunovice", "2027-01-05T08:00", "2027-01-05T12:00", "planovana", "planovana"],
  ]);
  assert.equal(l[0].description, "Uherský Brod, Rychtalíkova č. p. 1819");
  // plánovaná zůstane plánovaná, i když už běží
  const run = parseSvkuhWeb(html, "2027-01-05T09:00", l);
  assert.deepEqual(run.map((o) => [o.kind, o.status]), [["planovana", "probiha"]]);
  assert.deepEqual(parseSvkuhWeb(page(""), "2026-12-24T06:00"), []);
  assert.equal(parseSvkuhWeb("<p>jiná stránka</p>", "2026-12-24T06:00"), null);
  assert.throws(() => parseSvkuhWeb(page("<tr><td>a</td><td>b</td></tr>"), "2026-12-24T06:00"), /neznámém formátu/);
});

test("Vodárna Zlín, ČEZ ESCO LDS, VAS: místa z kontroly 24. 12.", async () => {
  const { veoliaPlace, parseCezLds, parseVas, vasStreetList } = await import("../src/sources.js");
  assert.deepEqual(veoliaPlace("(ZL) Štítná nad Vláří - Popov, ul. Záhumení - u čp. 508 (celá část pod vodojemem)"), { obec: "Štítná nad Vláří", cast: "Popov", streets: ["Záhumení"] });
  assert.equal(parseCezLds("<p>LDS_023 Žďár nad Sázavou - 18.01.2027 od 08:00 do 12:00</p>", "2026-12-24T06:00")[0].obec, "Žďár nad Sázavou");
  const [v] = parseVas({ markers: [{ type: "danger", position: ["49.05", "15.79"], title: "K Háji ,Fibichova , Alšova", details: { "Místo": "Moravské Budějovice", "Začátek": "24.12.2026, 08:00", "Ukončení": "24.12.2026, 15:00" }, link: "/x~ws1" }] });
  assert.deepEqual([v.streets, v.place, v.placeSrc], [["K Háji", "Fibichova", "Alšova"], "K Háji, Fibichova, Alšova · Moravské Budějovice", "Moravské Budějovice"]);
  assert.deepEqual(vasStreetList("Na Padělkách, Na Skalce, Tuřanka, Václava Haňky", ["Sokolnice"]), ["Na Padělkách", "Na Skalce", "Tuřanka", "Václava Haňky"]);
  assert.deepEqual(vasStreetList("Hrůzova 914, 915, 916", ["Rajhrad"]), ["Hrůzova"]);
  for (const [t, p] of [["Mokrá", ["Mokrá"]], ["část Amerika", ["Nová Říše"]], ["Oblekovice Nová Oblekovická, Barevná", ["Znojmo", "Oblekovice"]], ["Unkovice 119 - 195", ["Unkovice"]], ["Od č.p. 326 po č.p. 315.", ["Božice"]], ["Ulice od Tasovický mlýn", ["Tasovice"]]]) assert.deepEqual(vasStreetList(t, p), [], t);
});

test("Vodárna Zlín, Slovácko, SmVaK, VAK Jablonné: místa z kontroly 25. 12.", async () => {
  const { veoliaPlace, parseSvkuh, streetFromLocation, parseVakJno } = await import("../src/sources.js");
  assert.deepEqual(veoliaPlace("(ZL) celá obec Spytihněv."), { obec: "Spytihněv", cast: null, streets: [] });
  // náhradní zásobování v lokalitě je jiné místo než výpadek
  const lok = "Rychtalíkova č. p. 1817, 1818, 1819. Náhradní zásobování vodou ul Partizánů 1822";
  const [u] = parseSvkuh({ data: { columns: ["zacatek", "konec", "lokalita", "popis"], rows: [["23.12.2026 23:30", "24.12.2026 14:00", `Uherský Brod, ${lok}`, lok]] } }, null, "2026-12-24T06:00");
  assert.deepEqual([u.obec, u.streets, u.place], ["Uherský Brod", ["Rychtalíkova"], "Rychtalíkova · Uherský Brod"]);
  assert.match(u.description, /Partizánů/);
  // zkrácený název obce není ulice
  assert.equal(streetFromLocation("Frenštát p. Radhoštěm, Školská Čtvrt 1382 - vývěř vody", ["Frenštát pod Radhoštěm"]), "Školská Čtvrt");
  const item = (t, x) => `<a class="collapsible-item-title-link" href="#">${t}</a><div class="panel-body collapsible-item-body"><p>${x}</p></div>`;
  const [l] = parseVakJno(item("LETOHRAD, 24.12.2026", "Vážení odběratelé, dne 24.12.2026 od 10:30 do cca 14:00 &nbsp;hodin nepoteče pitná voda z důvodu opravy havárie vodovodu v ulici Komenského a Na Stráni v Letohradě. Odstávka od průmyslovky směrem na Písečnou."), "2026-12-24T11:00");
  assert.deepEqual([l.streets, l.place, l.geoQuery], [["Komenského", "Na Stráni"], "Komenského, Na Stráni · Letohrad", "Komenského, Letohrad"]);
});

test("SmVaK: víceslovný popis poruchy není ulice (kontrola 27. 12.)", async () => {
  const { streetFromLocation } = await import("../src/sources.js");
  assert.equal(streetFromLocation("Dětmarovice č.1371, teče voda z hydrantu", ["Dětmarovice"]), null);
  assert.equal(streetFromLocation("Obránců míru mezi 871/15 a 872/17 - vývěr vody na chodník", ["Kopřivnice"]), "Obránců míru");
  assert.equal(streetFromLocation("náměstí Osvoboditelů 12 - vývěr vody", ["Opava", "Město"]), "náměstí Osvoboditelů");
  assert.equal(streetFromLocation("Vratimov, nádražní 109/4 - neteče studená voda", ["Vratimov"]), "nádražní");
  assert.equal(streetFromLocation("Nový Jičín, ul. luční - vývěr vody", ["Nový Jičín"]), "luční");
});

test("kontrola 28. 12.: dům ve vsi bez ulic se hledá jako „č.p. N“ jen v téže obci (Lhotka u Přerova, ne část Zlína)", async () => {
  const orig = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url) => {
    const q = new URL(url).searchParams.get("SingleLine");
    asked.push(q);
    const cand = (address, Type, y, x) => ({ address, score: 100, attributes: { Type }, location: { x, y } });
    const body =
      q === "Přerov" ? [cand("Přerov", "Okres", 49.497, 17.572)]
      : q === "č.p. 33, Lhotka" ? [cand("Lhotka 33, 76302 Zlín", "AdresniMisto", 49.5, 17.58), cand("č.p. 33, 73953 Komorní Lhotka", "AdresniMisto", 49.5, 17.57), cand("č.p. 33, 75124 Lhotka", "AdresniMisto", 49.498, 17.398)]
      : q === "č.ev. 5, Zvíkov" ? [cand("č.ev. 5, 33808 Zvíkovec", "AdresniMisto", 49.954, 13.69)]
      : q === "Zvíkov" ? [cand("Zvíkov", "Obec", 48.98, 14.61)] : [];
    return new Response(JSON.stringify({ candidates: body }), { status: 200 });
  };
  try {
    const mk = () => ({ uid: "cezdesky:1:lhotka", obec: "Lhotka", okres: "Přerov", addresses: [{ s: null, cp: "33", t: "Lhotka 33" }] });
    // starší uložená (chybná) poloha se nepřevezme
    const bad = { ...mk(), okresNear: [49.497, 17.572], addresses: [{ s: null, cp: "33", t: "Lhotka 33", lat: 49.235, lon: 17.589 }] };
    const [o] = await locateAddresses([mk()], [bad], 5);
    assert.deepEqual([o.lat, o.lon], [49.498, 17.398]);
    // nová poloha se pamatuje
    const n = asked.length;
    const [o2] = await locateAddresses([mk()], [o], 5);
    assert.deepEqual([o2.lat, asked.length], [49.498, n]);
    // adresa jen v obci podobného jména -> hrubá poloha obce
    const [z] = await locateAddresses([{ uid: "z", obec: "Zvíkov", addresses: [{ s: null, ce: "5", t: "Zvíkov 5" }] }], [], 5);
    assert.deepEqual([z.lat, z.geoCoarse], [48.98, true]);
  } finally {
    globalThis.fetch = orig;
  }
});

test("kontrola 28. 12.: PRE „Na mokřině kat., 2279, 2280“, THMÚ „Anežky České 27,29“ a „Žežická 658/45,659/47“", async () => {
  const { parseThmu } = await import("../src/sources.js");
  assert.deepEqual(parsePreLines(["Na mokřině kat., 2279, 2280", "parc.č.3348/1"]).addresses.map((a) => a.t), ["Na mokřině 2279", "Na mokřině 2280"]);
  const row = (a) => `<tr><td>${a}</td><td>Plánovaná odstávka dodavatele elektrické energie</td><td>07.01.2027 / 08:00<br>07.01.2027 / 14:00</td></tr>`;
  const [o] = parseThmu(`<tbody>${row("Anežky České 27,29")}${row("Žežická 658/45,659/47")}${row("Žežická 666/53")}</tbody>`, "2026-12-28T06:00");
  assert.equal(o.uid, "thmu:1ht1eqw"); // stejné uid jako před opravou
  assert.deepEqual(o.streets, ["Anežky České", "Žežická"]);
  assert.deepEqual(o.addresses.map((a) => [a.t, a.cp, a.co]), [
    ["Anežky České 27", null, "27"], ["Anežky České 29", null, "29"],
    ["Žežická 658/45", "658", "45"], ["Žežická 659/47", "659", "47"], ["Žežická 666/53", "666", "53"],
  ]);
});

test("Náchod 28. 12.: „Havárie -27.12.2026“, „ve Sněžném“, obec za čárkou a obnovení až další den", async () => {
  const { parseNachod } = await import("../src/sources.js");
  const item = (id, title, text) => `<div id="aktualita_${id}" class="item"><div class="title"><h3>${title}</h3></div><div class="text">${text}</div></div>`;
  const [a, b, c] = parseNachod(
    item(3852, "Havárie -27.12.2026 - Hlavňov, Suchý Důl - Přerušení dodávky vody", "Dne 27.12.2026 přibližně v 17:00 hod. došlo k havárii na vodovodním řádu z vodojemu Suchý Důl. Z důvodu hledání a následné opravy bude přerušena dodávka vody pro obec Suchý Důl - čp. 70, 109. Obnovení dodávky vody 28.12.2026 v dopoledních hodinách.") +
      item(3849, "Havárie - 21.12.2026 ve Sněžném - Přerušení dodávky vody", "Dne 21.12.2026 ve Sněžném bude z důvodu havárie na vodovodním řadu přerušena dodávka vody od 12 hodin. Na odstranění havárie se pracuje.") +
      item(3850, "Havárie - 22.12.2026- Žďár nad Metují - Přerušení dodávky vody", "Dne 22.12.2026 bude přerušena dodávka vody od 8 do 14 hodin."),
    "2026-12-20T00:00",
  );
  assert.deepEqual([a.obec, a.streets, a.endEst], ["Suchý Důl", [], "2026-12-28T12:00"]);
  assert.deepEqual([b.obec, b.place, b.start], ["Sněžné", "Sněžné", "2026-12-21T12:00"]);
  assert.deepEqual([c.obec, c.start, c.endEst], ["Žďár nad Metují", "2026-12-22T08:00", "2026-12-22T14:00"]);
});

test("SmVaK: porucha – dotčená oblast po řádcích s místními částmi (29. 12.)", async () => {
  const { smvakFaultLines, smvakOutage } = await import("../src/sources.js");
  const area = "Dolní Lutyně:\nK Hájence\nK Vodojemu\nOrlovská;\nLutyně:\nKlidná\nRolnická";
  const row = { Číslo: "126835", Datum: "28.12.2026", Obec: "Dolní Lutyně, Dolní Lutyně", "Předběžná lokalizace poruchy": "K Vodojemu 622", "Dotčená oblast": area.replace(/\n/g, " "), "Dotčená oblast#lines": area };
  assert.deepEqual(smvakOutage(row, { kind: "porucha", oblast: {} }).streets, ["K Vodojemu", "K Hájence", "Orlovská", "Klidná", "Rolnická"]);
  assert.deepEqual(smvakFaultLines("17. listopadu\nMánesova\nMoskevská; 2x výměník HTS na ul. Moskevská", "Moskevská"), ["17. listopadu", "Mánesova", "Moskevská"]);
  assert.deepEqual(smvakFaultLines("Papratná\nBartošky", "Dlouhá"), [], "ulice z lokalizace v seznamu není – mohou to být místní části");
});

test("PRE: „Na Folimance ZBVO č. ZM 0087“ – ulice bez čísel domů (29. 12.)", async () => {
  const { parsePreLines } = await import("../src/sources.js");
  const r = parsePreLines(["Na Folimance ZBVO č. ZM 0087"]);
  assert.deepEqual([r.addresses, r.partStreets], [[], ["Na Folimance"]]);
  assert.deepEqual(parsePreLines(["ZBVO č. ZM 0087"]).partStreets, []);
});

test("PRE: hrubá poloha se hledá s číslem Prahy, stará bez něj se spočítá znovu (29. 12.)", async () => {
  const { locate } = await import("../src/sources.js");
  const o = () => ({ uid: "pre:x", obec: "Praha", mestskaCast: "Praha 2", castObce: "Vinohrady", streets: [], streetsPart: ["Na Folimance"], addresses: [] });
  const asked = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u) => {
    asked.push(new URL(u).searchParams.get("SingleLine"));
    return new Response(JSON.stringify({ candidates: [{ address: "Na Folimance 2119/7, Vinohrady, 12000 Praha 2", score: 100, attributes: { Type: "AdresniMisto" }, location: { x: 14.4328, y: 50.0665 } }] }));
  };
  try {
    const [a] = await locate([o()], [{ ...o(), lat: 49.98, lon: 14.35, geoCoarse: true }]);
    assert.deepEqual([asked, a.lat, a.geoCoarse], [["Na Folimance, Praha 2"], 50.0665, true]);
    const [b] = await locate([o()], [a]);
    assert.deepEqual([asked.length, b.lat, b.geoCoarse], [1, 50.0665, true], "nová poloha se už drží");
  } finally {
    globalThis.fetch = orig;
  }
});

test("ČEZ Teplárenská: interval s pomlčkou i „až“, objekty s ulicemi (stránka od léta 2026, kontrola 29. 12.)", async () => {
  const { parseCezTeplo } = await import("../src/sources.js");
  const html = `<div class="wysiwyg-content"><h3><strong>Bílina</strong></h3><p>Vážení odběratelé, ve dnech 10.8.2026 od 6:00 až 11.8.2026 do 18:00 bude odstaven parovod Bílina z důvodu plánované letní opravy a údržby parovodu.</p>
<h3><strong>Chomutov</strong></h3><p>Vážení odběratelé, z důvodu odstávky elektrické energie (ČEZ Distribuce a.s.) bude dne 20.7.2026 od 9:00 - 17:00 hod. přerušena dodávka teplé vody do objektů napojených z VS 58 Jiráskova</p><p>Odstávka se týká objektů: ul. Jiráskova 4187-93, 4206-11, Roosweltova 4194, Šafaříkova 4195, 4204-05</p><p>Za vzniklé komplikace se omlouváme.</p>
<h3><strong>Chomutov</strong></h3><p>bude dne 22.7.2026 od 8:00 – 13:00 hod. přerušena dodávka teplé vody do objektů napojených z VS OC Žižkovo náměstí, Chomutov.</p><p>Odstávka se týká objektů: Žižkovo náměstí 5762 a Žižkovo náměstí 5973</p></div>`;
  const out = parseCezTeplo(html);
  assert.deepEqual(out.map((o) => [o.obec, o.start, o.endEst, o.addressesCount]), [
    ["Bílina", "2026-08-10T06:00", "2026-08-11T18:00", 0],
    ["Chomutov", "2026-07-20T09:00", "2026-07-20T17:00", 17],
    ["Chomutov", "2026-07-22T08:00", "2026-07-22T13:00", 2],
  ]);
  assert.deepEqual(out[1].streets, ["Jiráskova", "Roosweltova", "Šafaříkova"]);
  assert.equal(out[1].addresses[0].t, "Jiráskova 4187");
});

test("Jihlavské kotelny: oznámení jen v aktualitách (bez dueDate, jiná obec), přerušení vytápění kvůli teplotám ne", async () => {
  const { parseJkot } = await import("../src/sources.js");
  const xml = `<rss><channel><item><title>Přerušení vytápění od 1.10.2026 vzhledem k vysokým venkovním teplotám</title><link>https://www.jihlavskekotelny.cz/a/1</link></item>
<item><title>Upozornění - přerušení dodávky teplé vody v Třešti dne 3. 9. 2026 od 6:00 do 16:00</title><link>https://www.jihlavskekotelny.cz/a/2</link></item></channel></rss>`;
  const out = parseJkot(xml, "2026-09-01T00:00");
  assert.deepEqual(out.map((o) => [o.obec, o.start, o.endEst, o.subUtility]), [["Třešť", "2026-09-03T06:00", "2026-09-03T16:00", "tepla-voda"]]);
});

test("teplo – kontrola dat 29. 12.: Přerov „tř. 17. listopadu“, SATEZA dotčené ulice, Kralupy „– do 14. hod.“, DISTEP „poruchy“", async () => {
  const { parseTprerov, parseSateza, timesFromText, parseDistep } = await import("../src/sources.js");
  const xml = `<rss><channel><item><title>Odstávka tepelné energie 18.12.2026 – VST EC I</title><dueDate>18. 12. 2026</dueDate><link>https://www.teploprerov.cz/x</link>
<description>x</description><content:encoded><![CDATA[<p>Bude v pátek 18.12.2026 od 8:00 hodin přerušena dodávka tepla. Obnovení dodávky od 13:00.</p><ul><li>Trávník 1, 2</li><li>tř. 17. listopadu 4, 6, 8</li></ul>]]></content:encoded></item></channel></rss>`;
  const [p] = parseTprerov(xml, "2026-12-18T07:00");
  assert.equal(p.addressesCount, 5);
  assert.ok(p.streets.includes("třída 17. listopadu"));
  const [z] = parseSateza([{ id: 470, link: "x", title: { rendered: "Oznámení o přerušení dodávky teplé vody K13 Hybešova, Šumperk" }, content: { rendered: "<p>Dne 27.12.2026 od 22:00 do 23:59 bude přerušena dodávka teplé vody ze zdroje K13 Hybešova, Šumperk.</p><p><strong>Jedná se o objekty na ulicích:</strong><br>8. května<br>Jesenická</p>" } }], "2026-12-27T00:00");
  assert.deepEqual(z.streets, ["8. května", "Jesenická"]);
  assert.equal(z.place, "8. května, Jesenická · Šumperk");
  assert.equal(timesFromText("15.12.2026 Předpokládaná doba je od 9.30 hod. – do 14. hod.").end, "2026-12-15T14:00");
  assert.equal(timesFromText("10.12.2026 od 7:30 do cca 11:00").end, "2026-12-10T11:00");
  // DISTEP: „opravy poruchy“ = porucha (dřív plánovaná), domy 274 a 275, 7:30–13:00
  const [d] = parseDistep([{ id: 2881, link: "x", title: { rendered: "Oznámení o přerušení dodávky teplé vody" }, content: { rendered: "<p>Z důvodu provádění opravy poruchy na potrubí rozvodu teplé vody z předávací stanice PS 40 na ulici Antala Staška č.p. 3324 dojde <strong>v úterý 22. 12. 2026 </strong><strong>od 7:30 do 13:00 hodin  </strong>k přerušení <strong>dodávky teplé vody </strong>do objektů na ulici <strong>Antala Staška </strong> č.p.  274 a 275.</p>" } }], "2026-12-22T06:00");
  assert.deepEqual([d.kind, d.start, d.endEst, d.addresses.map((a) => a.cp)], ["porucha", "2026-12-22T07:30", "2026-12-22T13:00", ["274", "275"]]);
});

test("KHP: titulek bez data (den z „Dne …“), konec „Oprava do 14h.“ a „do 20.12.2026 do 16:00“ (kontrola 29. 12.)", async () => {
  const { parseKhp } = await import("../src/sources.js");
  const item = (href, title, text) => `<a href="${href}" class="item"><h2>${title}</h2><p class="date">x</p><p>${text}</p></a>`;
  const html = item("/aktuality2/trebechovice-p-o-ul-vitouskova/", "Třebechovice p/O, ul. Vitouškova", "Dne 23.12.2026 došlo z důvodu havárie vodovodu k odstávce pitné vody. Oprava do 15:00 hod.") +
    item("/aktuality2/hk-pod-zameckem/", "Hradec Králové, ul. Pod Zámečkem", "Dne 19.12.2026 došlo k havárii. Oprava do 20.12.2026 do 16:00 hod.") +
    item("/aktuality2/29-12-2026-hk-u-zvonicky/", "29.12.2026 Hradec Králové, ul. U Zvoničky", "Dne 29.12.2026 došlo z důvodu havárie vodovodu k odstávce. Oprava do 14h.");
  const out = parseKhp(html, "2026-12-19T00:00");
  assert.deepEqual(out.map((o) => [o.obec, o.streets[0], o.start, o.endEst]), [
    ["Třebechovice pod Orebem", "Vitouškova", "2026-12-23T00:00", "2026-12-23T15:00"],
    ["Hradec Králové", "Pod Zámečkem", "2026-12-19T00:00", "2026-12-20T16:00"],
    ["Hradec Králové", "U Zvoničky", "2026-12-29T00:00", "2026-12-29T14:00"],
  ]);
});

test("vodárny – kontrola dat 29. 12.: rozpětí přes dva dny, Přerov Annín a podmíněné cisterny, zkrácení popisu", async () => {
  const { timesFromText, prerovTowns, cutText } = await import("../src/sources.js");
  assert.deepEqual(timesFromText("ve dnech 29.12.2026 v čase od 18:00 do 30.12.2026 do 14:00 hodin bude přerušena"), { day: "2026-12-29", start: "2026-12-29T18:00", end: "2026-12-30T14:00" });
  assert.deepEqual(prerovTowns("bude přerušena dodávka vody v Tovačově a v Anníně"), ["Tovačov", "Annín"]);
  assert.equal(cutText("Pokud to klimatické podmínky dovolí, budou přistaveny cisterny", 20), "Pokud to klimatické…");
});

test("vodárny – kontrola dat 29. 12.: Pardubice z novinek a ulice před „došlo“, Beroun obec z textu, Břeclav krátkodobé odstávky", async () => {
  const { pceNewsLinks, parseBvShort } = await import("../src/sources.js");
  assert.deepEqual(pceNewsLinks(`<a href="/novinky/havarie-vodovodni-rad-226" title="Havárie – vodovodní řad"></a><a href="/novinky/zmena-uctu" title="Změna bankovního účtu"></a>`), ["/novinky/havarie-vodovodni-rad-226"]);
  const o = parseBvShort(`<p>Důvod odstávky: Z důvodu havárie vodovodního potrubí bude dne 29.12.2026 odstavena dodávka vody ve Valticích na ul. Sadová od č.p. 1252 po č.p. 900. Doba odstávky: 9.20 - 13.oo hod.</p><p>Vodovody a kanalizace Břeclav, a.s.</p>`, { id: 1, title: "Valtice", link: "x" }, "2026-12-29T08:00");
  assert.deepEqual([o.place, o.start, o.endEst, o.kind], ["Sadová · Valtice", "2026-12-29T09:20", "2026-12-29T13:00", "porucha"]);
});

test("weby vodáren Veolie – kontrola dat 29. 12.: místa v titulku (výčet obcí, „3. května“, „ulic“, místní část)", async () => {
  const { veoliaPlace } = await import("../src/sources.js");
  assert.deepEqual(veoliaPlace("(OL) obec: Samotišky, Tovéř, Droždín, Dolany").streets, []);
  assert.deepEqual(veoliaPlace("Vizovice ul. 3. května ( od MŠ po č.p. 737 )").streets, ["3. května"]);
  assert.deepEqual(veoliaPlace("Zlín, část ulic Středová, Křiby, Větrná").streets, ["Středová", "Křiby", "Větrná"]);
  assert.equal(veoliaPlace("(ZL) obec Zlín, místní část Maják").cast, "Maják");
  assert.equal(veoliaPlace("Věrovany - část Rakodav (od mlýna)").cast, "Rakodav");
});

// ---- posílení (mutační kontrola): KHP – každá větev parseKhp má vlastní přesnou kontrolu ----
test("KHP: celý záznam, zrušené, tečka v titulku, p/O, n., čísla popisná, náměstí, časy, konec a druh", async () => {
  const { parseKhp } = await import("../src/sources.js");
  const it = (title, text, href = "/aktuality/x/") => `<a href="${href}" class="item"><h2>${title}</h2><p class="date">1. leden 2020</p><p>${text}</p></a>`;
  const now = "2026-12-02T10:00";
  const one = (title, text, opts, at = now) => parseKhp(it(title, text), at, opts)[0];
  const T = "Dne 4.12. dojde od 8,00 do 13,00 hod. k přerušení dodávky vody.";
  // celý záznam (včetně pevných polí zdroje); datum „1. leden 2020“ z <p class="date"> se do popisu nedostane
  const longText = "Dne 4.12.2026 dojde od 8,00 do 13,00 hod. k přerušení dodávky vody. " + "x".repeat(500);
  assert.deepEqual(parseKhp(it("4.12.2026 Hradec Králové, ul. Na Břehách, Hradecká", longText, "/aktuality/aktualni-havarie/4-12-2026-hk/"), now), [{
    uid: "khp:4-12-2026-hk", provider: "khp", src: "khp", utility: "voda", kind: "planovana", status: "probiha",
    place: "Na Břehách, Hradecká · Hradec Králové", obec: "Hradec Králové", castObce: null, mestskaCast: null,
    streets: ["Na Břehách", "Hradecká"], addressesCount: 0, addresses: [], lat: null, lon: null,
    start: "2026-12-04T08:00", endEst: "2026-12-04T13:00", relief: null,
    description: parseKhp(it("4.12.2026 Hradec Králové, ul. Na Břehách, Hradecká", longText), now)[0].description,
    company: "Královéhradecká provozní", sourceUrl: "https://www.khp.cz/aktuality/aktualni-havarie/4-12-2026-hk/",
    geoQuery: "Na Břehách, Hradec Králové", geoNear: [50.21, 15.83],
  }]);
  const d = parseKhp(it("4.12.2026 Hradec Králové, ul. Foo", longText), now)[0].description;
  assert.ok(d.startsWith("Dne 4.12.2026 dojde od 8,00 do 13,00") && !d.includes("leden"), "popis bez data z <p class=\"date\">");
  assert.ok(d.length <= 401 && d.endsWith("…"), `popis je zkrácený na 400 znaků (${d.length})`);
  assert.equal(parseKhp(it("4.12.2026 Hradec Králové, ul. Foo", "Oprava do 15:00 hod."), now)[0].description, "Oprava do 15:00 hod.");
  // absolutní odkaz zůstane; uid bez adresy z názvu
  assert.equal(parseKhp(it("4.12.2026 HK, ul. Foo", T, "https://www.khp.cz/aktuality/a/"), now)[0].sourceUrl, "https://www.khp.cz/aktuality/a/");
  assert.match(parseKhp(it("4.12.2026 HK, ul. Foo", T, "/"), now)[0].uid, /^khp:.+/);
  // zrušené zprávy se nepřevezmou
  assert.equal(parseKhp(it("ZRUŠENO 4.12.2026 Hradec Králové, ul. Na Břehách", T), now).length, 0);
  assert.equal(parseKhp(it("4.12.2026 Hradec Králové, ul. Na Břehách – zrušeno", T), now).length, 0);
  // tečka na konci titulku, p/O, „n.“ -> „nad“
  assert.deepEqual(one("4.12.2026 Hradec Králové, ul. Na Břehách.", T).streets, ["Na Břehách"]);
  assert.equal(one("Třebechovice p/O, ul. Vitouškova.", "Dne 5.12.2026 došlo k havárii. Oprava do 15:00 hod.").streets[0], "Vitouškova", "tečka za titulkem bez data");
  assert.equal(one("4.12.2026 Třebechovice p/O, ul. Foo", T).obec, "Třebechovice pod Orebem");
  assert.equal(one("5.1.2027 Nové Město n. Metují, ul. Husova", "Dne 5.1.2027 dojde od 8,00 do 13,00 hod.", undefined, "2027-01-02T00:00").obec, "Nové Město nad Metují");
  // jednociferný den a měsíc se doplní nulou
  const j = one("5.1.2027 Hradec Králové, ul. Husova", "Dne 5.1.2027 dojde od 8,00 do 13,00 hod.", undefined, "2027-01-02T00:00");
  assert.deepEqual([j.start, j.endEst], ["2027-01-05T08:00", "2027-01-05T13:00"]);
  const j2 = one("Hradec Králové, ul. Husova", "Dne 5. 1. 2027 dojde od 8,00 do 13,00 hod.", undefined, "2027-01-02T00:00");
  assert.equal(j2.start, "2027-01-05T08:00", "den z textu „Dne 5. 1. 2027“ s mezerami");
  // čísla popisná: „č.p.“, „č. p.“, „čp.“ nejsou součást ulice, další ulice za čárkou zůstane
  assert.deepEqual(one("4.12.2026 Hradec Králové, ul. Brněnská pro č.p. 12 a 13", T).streets, ["Brněnská"]);
  assert.deepEqual(one("4.12.2026 Hradec Králové, ul. Brněnská pro č. p. 12, Hradecká", T).streets, ["Brněnská", "Hradecká"]);
  assert.deepEqual(one("4.12.2026 Hradec Králové, ul. Brněnská čp. 12, Hradecká", T).streets, ["Brněnská", "Hradecká"]);
  assert.equal(one("4.12.2026 Černilov č.p. 95", T).obec, "Černilov");
  assert.equal(one("4.12.2026 Černilov od čp. 95", T).obec, "Černilov");
  // náměstí, třída, nábřeží i zkratky za čárkou (bez „ul.“) jsou místo v obci; číslo popisné se odřízne
  assert.deepEqual(one("4.12.2026 Hradec Králové, nám. Republiky", T).streets, ["nám. Republiky"]);
  assert.deepEqual(one("4.12.2026 Hradec Králové, třída Karla IV. čp. 5", T).streets, ["třída Karla IV."]);
  assert.deepEqual(one("4.12.2026 Hradec Králové, Rooseveltova třída", T).streets, ["Rooseveltova třída"]);
  assert.deepEqual(one("4.12.2026 Hradec Králové, Pilnáčkovo nábřeží", T).streets, ["Pilnáčkovo nábřeží"]);
  assert.deepEqual(one("4.12.2026 Hradec Králové, Pilnáčkovo tř. 5", T).streets, ["Pilnáčkovo tř. 5"]);
  assert.deepEqual(one("4.12.2026 Hradec Králové, Lhota", T).streets, [], "obec za čárkou není ulice");
  // „obec - ul. X“ a „obec – X“
  assert.deepEqual([one("4.12.2026 Hradec Králové - ul. Foo", T).obec, one("4.12.2026 Hradec Králové - ul. Foo", T).streets], ["Hradec Králové", ["Foo"]]);
  const dash = one("4.12.2026 Hradec Králové – ul. Foo, Bar", T);
  assert.deepEqual([dash.obec, dash.streets, dash.place], ["Hradec Králové", ["Foo", "Bar"], "Foo, Bar · Hradec Králové"]);
  assert.deepEqual([one("4.12.2026 Nová Paka - Foo", T).obec, one("4.12.2026 Nová Paka – Foo", T).obec], ["Nová Paka", "Nová Paka"]);
  assert.equal(one("4.12.2026 Hradec Králové, ul. A, B, C, D", T).place, "A, B, C · Hradec Králové", "v místě nejvýš 3 ulice");
  assert.equal(one("4.12.2026 Hradec Králové, ul. A, B, C, D", T).streets.length, 4);
  assert.equal(one("4.12.2026 Nová Paka - Foo", T).geoQuery, "Nová Paka");
  // časy: různé zápisy rozsahu i konce
  const tm = (text) => { const o = one("4.12.2026 Hradec Králové, ul. Foo", text); return [o.start, o.endEst]; };
  assert.deepEqual(tm("Dne 4.12.2026 dojde od 8 - 12 hod. k odstávce."), ["2026-12-04T08:00", "2026-12-04T12:00"]);
  assert.deepEqual(tm("Dne 4.12.2026 dojde od 8 do 15h k odstávce."), ["2026-12-04T08:00", "2026-12-04T15:00"]);
  assert.deepEqual(tm("Dne 4.12.2026 dojde od 9:30 do 15.45 hod. k odstávce."), ["2026-12-04T09:30", "2026-12-04T15:45"]);
  assert.deepEqual(tm("Dne 4.12.2026 dojde k odstávce. Oprava do 15:00 hod."), ["2026-12-04T00:00", "2026-12-04T15:00"]);
  assert.deepEqual(tm("Dne 4.12.2026 dojde k odstávce. Odstávka 8,00 - 14,00 hod."), ["2026-12-04T08:00", "2026-12-04T14:00"]);
  assert.deepEqual(tm("Dne 4.12.2026 dojde k odstávce. Oprava 7:15 – 9:30 hod."), ["2026-12-04T07:15", "2026-12-04T09:30"]);
  assert.deepEqual(tm("Dne 4.12.2026 došlo k havárii. Voda poteče do 20.12.2026."), ["2026-12-04T00:00", "2026-12-04T23:59"], "„do 20.12.“ není čas 20:12");
  assert.deepEqual(tm("Dne 4.12.2026 došlo k havárii. Oprava do 6.12.2026."), ["2026-12-04T00:00", "2026-12-06T23:59"], "konec jen s datem = do konce dne");
  assert.deepEqual(tm("Dne 4.12.2026 došlo k havárii. Oprava 6.12.2026."), ["2026-12-04T00:00", "2026-12-06T23:59"]);
  assert.deepEqual(tm("Dne 4.12.2026 došlo k havárii. Oprava do 6.12.2026 do 9h."), ["2026-12-04T00:00", "2026-12-06T09:00"]);
  assert.deepEqual(tm("Dne 4.12.2026 došlo k havárii."), ["2026-12-04T00:00", "2026-12-04T23:59"]);
  // konec přesně v „teď“ už neplatí, minutu předtím ještě ano
  const endAt = (n) => parseKhp(it("4.12.2026 Hradec Králové, ul. Foo", T), n).length;
  assert.equal(endAt("2026-12-04T12:59"), 1);
  assert.equal(endAt("2026-12-04T13:00"), 0);
  assert.equal(endAt("2026-12-05T00:00"), 0);
  // druh: plán/porucha
  assert.equal(one("4.12.2026 Hradec Králové, ul. Foo", "Dne 4.12.2026 proběhne oprava. Oprava do 9:05 hod.").kind, "planovana");
  assert.equal(one("4.12.2026 Hradec Králové, ul. Foo", "Dne 4.12.2026 dojde k opravě, jde o havárii. Oprava do 9:05 hod.").kind, "porucha");
  assert.equal(one("4.12.2026 Hradec Králové, ul. Foo", "Prostě porucha. Oprava do 9:05 hod.").kind, "porucha");
  assert.equal(one("4.12.2026 Hradec Králové, ul. Foo", "Prostě porucha. Oprava do 9:05 hod.", { planned: true }).kind, "planovana", "seznam plánovaných výluk");
  assert.equal(one("4.12.2026 Hradec Králové, ul. Foo", "Dne 4.12.2026 dojde k opravě, jde o havárii. Oprava do 9:05 hod.", { planned: true }).kind, "planovana");
  // náhradní zásobování
  assert.deepEqual(one("4.12.2026 Hradec Králové, ul. Foo", "Dne 4.12.2026 dojde od 8 do 15h. Bude přistavena cisterna.").relief, { nahradniZasobovani: true });
  assert.deepEqual(one("4.12.2026 Hradec Králové, ul. Foo", "Dne 4.12.2026 dojde od 8 do 15h. Zajištěno NZV.").relief, { nahradniZasobovani: true });
  assert.equal(one("4.12.2026 Hradec Králové, ul. Foo", T).relief, null);
  // dvě zprávy v jednom výpisu zůstanou obě, pořadí zachované
  const two = parseKhp(it("4.12.2026 Hradec Králové, ul. A", T, "/a/") + it("4.12.2026 Hradec Králové, ul. B", T, "/b/"), now);
  assert.deepEqual(two.map((o) => o.streets[0]), ["A", "B"]);
});

// ---- posílení (mutační kontrola): CHEVAK, VaK Nymburk, Jihlavské kotelny, PPD – hranice, větve a pole ----
test("zdroje z průzkumu 7. 12.: CHEVAK – konec přesně v „teď“, čísla domů, druh hlášení, prázdné buňky", async () => {
  const S = await import("../src/sources.js");
  const table = (rows) => `<table class="aktualni-poruchy responsive"><thead><tr><td>a</td></tr></thead>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const NOW = "2026-12-07T10:00";
  const one = (r, now = NOW) => S.parseChevak(table([r]), now);
  assert.equal(one(["7.12.2026 8:00", "7.12.2026 10:00", "Cheb", "Husova 12 a 14", "havárie"]).length, 0, "konec přesně teď už neplatí");
  const [h] = one(["7.12.2026 8:00", "7.12.2026 10:01", "Cheb", "Husova 12 a 14", "havárie"]);
  assert.deepEqual([h.obec, h.streets, h.kind, h.start, h.endEst, h.place, h.description, h.geoQuery, h.company, h.sourceUrl], ["Cheb", ["Husova"], "porucha", "2026-12-07T08:00", "2026-12-07T10:01", "Husova · Cheb", "Druh hlášení: havárie", "Husova, Cheb", "CHEVAK Cheb", S.CHEVAK_URL]);
  const [open] = one(["7.12.2026 8:00", "", "Cheb", "Husova 12, 14, Dlouhá", "odstávka"]);
  assert.deepEqual([open.streets, open.endEst, open.kind, open.place], [["Husova", "Dlouhá"], null, "planovana", "Husova, Dlouhá · Cheb"], "bez konce zůstává, odstávka = plán");
  assert.deepEqual(one(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "17. listopadu 12 a 14, malá ulice", "plánovaná odstávka"])[0].streets, ["17. listopadu"], "malé písmeno není ulice");
  assert.deepEqual(one(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "Petra Bezruče 31", "porucha"])[0].streets, ["Petra Bezruče"]);
  assert.deepEqual(one(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "Petra Bezruče č.p. 31", "porucha"])[0].streets, ["Petra Bezruče"]);
  assert.equal(one(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "Husova", "poruch"])[0].kind, "porucha");
  const noType = one(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "Husova", ""])[0];
  assert.deepEqual([noType.kind, noType.description], ["porucha", null], "bez druhu hlášení = porucha, popis prázdný");
  assert.equal(one(["7.12.2026 8:00", "8.12.2026 8:00", "", "Husova", "havárie"]).length, 0, "bez obce");
  assert.equal(one(["", "8.12.2026 8:00", "Cheb", "Husova", "havárie"]).length, 0, "bez začátku");
  const noStreet = one(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "", "havárie"])[0];
  assert.deepEqual([noStreet.streets, noStreet.place, noStreet.geoQuery], [[], "Cheb", "Cheb"]);
  // jedno uid na obec+ulici+den; jiný den = jiné uid
  const uid = (r) => one(r)[0].uid;
  assert.equal(uid(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "A", "havárie"]), uid(["7.12.2026 9:00", "8.12.2026 8:00", "Cheb", "A", "odstávka"]));
  assert.notEqual(uid(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "A", "havárie"]), uid(["8.12.2026 8:00", "9.12.2026 8:00", "Cheb", "A", "havárie"]));
  assert.notEqual(uid(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "A", "havárie"]), uid(["7.12.2026 8:00", "8.12.2026 8:00", "Cheb", "B", "havárie"]));
  assert.deepEqual(S.parseChevak("<p>Aktuálně nejsou   žádné poruchy</p>", NOW), []);
  assert.throws(() => S.parseChevak("", NOW), /nenalezena tabulka/);
});

test("zdroje z průzkumu 7. 12.: VaK Nymburk – přehled a detail (konec přesně v „teď“, opakování, druh, výčet obcí)", async () => {
  const S = await import("../src/sources.js");
  const L = (t, s, slug = "x") => `<div class="articleList"><a href="./${slug}"></a><a href="./${slug}"><h5>${t}</h5></a><div class="summary" id="s"> ${s} </div></div>`;
  const S1 = "dne 5. 12. 2026 od 09:00 do 15:00 hodin";
  assert.deepEqual(S.parseVaknbList(L("T", S1), "2026-12-05T14:59"), [{ slug: "x", title: "T", url: "https://www.vak-nymburk.cz/x" }]);
  assert.equal(S.parseVaknbList(L("T", S1), "2026-12-05T15:00").length, 0, "konec přesně teď");
  assert.deepEqual(S.parseVaknbList(L("  T  ", S1) + L("T2", S1) + L("T3", "dne 6. 12. 2026 od 09:00 do 15:00 hodin", "y"), "2026-12-05T08:00").map((x) => [x.slug, x.title]), [["x", "T"], ["y", "T3"]], "stejný odkaz jen jednou, titulek bez mezer");
  assert.equal(S.parseVaknbList(L("T", "bez data"), "2026-12-05T08:00").length, 0);
  const D = (p) => `<div class="articleDetail"><div class="articleDetailContent">${p}</div></div>`;
  const item = { slug: "x", title: "Odstávka pitné vody", url: "https://www.vak-nymburk.cz/x" };
  const det = (p, it = item, now = "2026-12-05T08:00") => S.parseVaknbDetail(D(p), it, now);
  const many = det("<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin bude přerušena dodávka vody v těchto obcích: Dlouhopolsko, Běrunice a Městec Králové.</p>");
  assert.deepEqual(many.map((o) => [o.obec, o.place, o.kind, o.start, o.endEst, o.sourceUrl]), ["Dlouhopolsko", "Běrunice", "Městec Králové"].map((x) => [x, x, "planovana", "2026-12-05T09:00", "2026-12-05T15:00", "https://www.vak-nymburk.cz/x"]));
  assert.equal(many[0].description, "dne 5. 12. 2026 od 09:00 do 15:00 hodin bude přerušena dodávka vody v těchto obcích: Dlouhopolsko, Běrunice a Městec Králové.");
  assert.equal(new Set(many.map((o) => o.uid)).size, 3, "uid podle obce");
  assert.deepEqual(det("<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin bude přerušena dodávka vody v obci Dlouhopolsko.</p>").map((o) => o.obec), ["Dlouhopolsko"]);
  const havarie = { ...item, title: "Havárie" };
  assert.equal(det("<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin v obci Dlouhopolsko.</p>", havarie)[0].kind, "porucha");
  assert.equal(det("<p>Plánovaná oprava dne 5. 12. 2026 od 09:00 do 15:00 hodin v obci Dlouhopolsko.</p>", havarie)[0].kind, "planovana", "„plánovaná“ v textu");
  assert.deepEqual(det("<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin v obcích: Dlouhopolsko, malá, Dvě slova a Cokoliv velmi velmi velmi dlouhého názvu obce přes čtyřicet znaků</p>", havarie).map((o) => o.obec), ["Dlouhopolsko", "Dvě slova"], "malé písmeno a názvy přes 40 znaků se zahodí");
  const L39 = "A" + "b".repeat(38);
  assert.deepEqual(det(`<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin v obcích: ${L39}, ${L39}b, Ok</p>`, havarie).map((o) => o.obec), [L39, "Ok"], "39 znaků ještě ano, 40 už ne");
  assert.deepEqual(det("<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin v obci Dlouhopolsko.</p>", item, "2026-12-05T15:00"), [], "konec přesně teď");
  assert.equal(det("<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin v obci Dlouhopolsko.</p>", item, "2026-12-05T14:59").length, 1);
  assert.deepEqual(det("<p>bez data v obci Dlouhopolsko.</p>"), []);
  assert.deepEqual(S.parseVaknbDetail("", item, "2026-12-05T08:00"), []);
  // podpis firmy se z popisu odřízne
  assert.ok(!det("<p>dne 5. 12. 2026 od 09:00 do 15:00 hodin v obci Dlouhopolsko. Děkujeme.</p><p>Vodovody a kanalizace Nymburk, a.s.</p>")[0].description.includes("Vodovody a kanalizace Nymburk, a.s."));
});

test("zdroje z průzkumu 7. 12.: Jihlavské kotelny – ulice, lokalita, obec, filtr titulků, konec přesně teď, uid", async () => {
  const S = await import("../src/sources.js");
  const rss = (title, due, end, desc = "x.pdf", link = "https://www.jihlavskekotelny.cz/odstavky/x?utm_source=a&amp;utm_medium=rss") => `<item><title>${title}</title><link>${link}</link><description>${desc}</description><dueDate>${due}</dueDate><endDate>${end}</endDate></item>`;
  const j = (x, now = "2026-01-01T00:00") => S.parseJkot(x, now);
  const [ul] = j(rss("Odstávka tepla v ul. Telečská - Zahradní dne 6. 8. 2026 od 6 do 18 hod.", "6. 8. 2026", "6. 8. 2026"));
  assert.deepEqual([ul.place, ul.obec, ul.streets, ul.subUtility, ul.kind, ul.status, ul.utility, ul.start, ul.endEst, ul.sourceUrl, ul.geoQuery, ul.company], ["Telečská, Zahradní · Jihlava", "Jihlava", ["Telečská", "Zahradní"], "tepla-voda", "planovana", "planovana", "teplo", "2026-08-06T06:00", "2026-08-06T18:00", "https://www.jihlavskekotelny.cz/odstavky/x", "Telečská, Jihlava", "Jihlavské kotelny"]);
  assert.equal(ul.description, "Odstávka tepla v ul. Telečská - Zahradní dne 6. 8. 2026 od 6 do 18 hod.");
  const [tr] = j(rss("Havárie - přerušení dodávky tepla a teplé vody v Třešti dne 6. 8. 2026", "6. 8. 2026", "7. 8. 2026"));
  assert.deepEqual([tr.obec, tr.place, tr.kind, tr.subUtility, tr.start, tr.endEst, tr.geoQuery], ["Třešť", "Třešť", "porucha", "teplo", "2026-08-06T00:00", "2026-08-07T23:59", "Třešť"], "jiná obec, havárie, vícedenní bez hodin");
  // filtry titulků
  for (const t of ["Přerušení vytápění vzhledem k vysokým venkovním teplotám", "Přerušení vytápění v době topné sezóny", "Ceny tepla", "Přerušení dodávky teplé vody - Nad Plovárnou"]) assert.equal(j(rss(t, t.includes("Nad") ? "" : "6. 8. 2026", t.includes("Nad") ? "" : "6. 8. 2026")).length, 0, t);
  // datum jen z titulku, když chybí dueDate
  const [fromTitle] = j(rss("Přerušení dodávky teplé vody dne 6. 8. 2026 od 6 do 18 hod.", "", ""));
  assert.deepEqual([fromTitle.start, fromTitle.endEst, fromTitle.place], ["2026-08-06T06:00", "2026-08-06T18:00", "Jihlava"]);
  // konec přesně teď a minutu předtím; vícedenní podle posledního dne
  const nab = rss("Přerušení dodávky teplé vody na Březinkách dne 6. 8. 2026 od 6 do 18 hod.", "6. 8. 2026", "6. 8. 2026");
  assert.equal(j(nab, "2026-08-06T17:59").length, 1);
  assert.equal(j(nab, "2026-08-06T18:00").length, 0);
  const multi = j(rss("Přerušení dodávky teplé vody na Březinkách dne 6. 8. 2026 od 6 do 18 hod.", "6. 8. 2026", "8. 8. 2026"), "2026-08-06T10:00")[0];
  assert.deepEqual([multi.place, multi.start, multi.endEst], ["na Březinkách · Jihlava", "2026-08-06T06:00", "2026-08-08T23:59"], "hodiny z titulku platí jen pro jednodenní");
  assert.equal(j(rss("Přerušení dodávky teplé vody dne 6. 8. 2026", "6. 8. 2026", "6. 8. 2026"), "2026-08-06T10:00")[0].endEst, "2026-08-06T23:59");
  // den v titulku jiný než dueDate: hodiny z titulku se nepoužijí
  const [other] = j(rss("Přerušení dodávky teplé vody dne 7. 8. 2026 od 6 do 18 hod.", "6. 8. 2026", "6. 8. 2026"));
  assert.deepEqual([other.start, other.endEst], ["2026-08-06T00:00", "2026-08-06T23:59"]);
  // lokalita po pomlčce, výčet ulic se spojkou, ÚT v popisu, CDATA a chybějící odkaz
  assert.equal(j(rss("Odstávka dodávky tepla a teplé vody - Pražská", "6. 8. 2026", "6. 8. 2026", "", ""))[0].place, "Pražská · Jihlava");
  assert.equal(j(rss("Odstávka dodávky tepla a teplé vody - Pražská", "6. 8. 2026", "6. 8. 2026", "", ""))[0].sourceUrl, "https://www.jihlavskekotelny.cz/odstavky");
  const ut = j(rss("Přerušení dodávky vody v ul. Kosmákova a Malá dne 6. 8. 2026 od 6 do 18 hod.", "6. 8. 2026", "6. 8. 2026", "<![CDATA[ÚT přerušeno]]>", ""))[0];
  assert.deepEqual([ut.streets, ut.subUtility, ut.sourceUrl], [["Kosmákova", "Malá"], "teplo", "https://www.jihlavskekotelny.cz/odstavky"]);
  // uid nezávisí na velikosti písmen ani mezerách, ale na dni
  const uidOf = (t, due) => j(rss(t, due, due))[0].uid;
  assert.equal(uidOf("Přerušení  dodávky  Vody  na Březinkách", "6. 8. 2026"), uidOf("přerušení dodávky vody na březinkách", "6. 8. 2026"));
  assert.notEqual(uidOf("Přerušení dodávky vody na Březinkách", "6. 8. 2026"), uidOf("Přerušení dodávky vody na Březinkách", "7. 8. 2026"));
});

test("zdroje z průzkumu 7. 12.: PPD plyn – karty, kandidáti (hranice 7 dní), detail (hranice konce, druh, ulice, část Prahy)", async () => {
  const S = await import("../src/sources.js");
  const card = (resolved, date, title, href, lead = "Z důvodu…") => `<div class="odstavka-item"><a href="${href}" class="news-mini"><span class="mini-ico">e</span>${resolved ? '<span class="mini-resolved">Vyřešeno</span>' : ""}<span class="odstavka-date">${date}</span><h4>${title}</h4><p>${lead}</p></a></div>`;
  const cards = S.parsePpdList(card(false, "6. 12. 2026", "  Porucha / Praha 5 ", "/cs/a", "Úvod") + card(true, "6. 12. 2026", "X", "/cs/b") + card(false, "6. 12. 2026", "OPRAVENO / Y", "/cs/c") + card(false, "6. 12. 2026", "vyřešeno / Y", "/cs/d") + card(false, "", "Bez data", "/cs/e") +
    '<div class="odstavka-item"><a class="x"><h4>Bez odkazu</h4></a></div>' + '<div class="odstavka-item"><a href="/cs/f"><span class="odstavka-date">1. 1. 2026</span></a></div>');
  assert.deepEqual(cards.map((c) => [c.url, c.date, c.title, c.lead, c.resolved]), [
    ["https://www.ppdistribuce.cz/cs/a", "2026-12-06", "Porucha / Praha 5", "Úvod", false],
    ["https://www.ppdistribuce.cz/cs/b", "2026-12-06", "X", "Z důvodu…", true],
    ["https://www.ppdistribuce.cz/cs/c", "2026-12-06", "OPRAVENO / Y", "Z důvodu…", true],
    ["https://www.ppdistribuce.cz/cs/d", "2026-12-06", "vyřešeno / Y", "Z důvodu…", true],
    ["https://www.ppdistribuce.cz/cs/e", null, "Bez data", "Z důvodu…", false],
  ], "karta bez odkazu a bez titulku se přeskočí; „OPRAVENO/vyřešeno“ v titulku = vyřešeno");
  const mk = (date, resolved = false) => ({ url: "u", date, title: "t", lead: "", resolved });
  const cand = (date, days) => S.ppdCandidates([mk(date)], "2026-12-07T10:00", days).length;
  assert.deepEqual(["2026-11-29", "2026-11-30", "2026-12-07", "2026-12-08"].map((d) => cand(d)), [0, 1, 1, 1], "výchozí okno 7 dní včetně prvního dne");
  assert.deepEqual(["2026-12-03", "2026-12-04"].map((d) => cand(d, 3)), [0, 1]);
  assert.equal(S.ppdCandidates([mk("2026-12-07", true), mk(null)], "2026-12-07T10:00").length, 0, "vyřešené a bez data ne");

  const det = (main) => `<section class="detail-text prose reveal"><p>${main}</p></section>`;
  const base = { url: "https://www.ppdistribuce.cz/cs/aktuality/b", date: "2026-12-06", title: "Porucha na plynárenském zařízení / Praha 5 - přerušení dodávek plynu", lead: "" };
  const parse = (html, card = base, now = "2026-12-07T10:00") => S.parsePpdDetail(html, card, now);
  const g = parse(det("Došlo k přerušení dodávek plynu. Dotčeny jsou ulice: Bedrnova 12, Brdlíkova, U hrušky a Wolfova."));
  assert.deepEqual([g.kind, g.place, g.mestskaCast, g.streets, g.start, g.endEst, g.geoQuery, g.sourceUrl, g.company, g.obec], ["porucha", "Bedrnova, Brdlíkova, U hrušky a další · Praha 5", "Praha 5", ["Bedrnova", "Brdlíkova", "U hrušky", "Wolfova"], "2026-12-06T00:00", null, "Bedrnova, Praha 5", base.url, "Pražská plynárenská Distribuce", "Praha"], "víc než 3 ulice = „a další“");
  const plan = { ...base, title: "Plánovaná odstávka" };
  const t1 = "Došlo k přerušení dodávek plynu dne 7.12.2026 od 8:00 do 14:00 hodin. Dotčeny jsou ulice: A, B.";
  const p1 = parse(det(t1), plan);
  assert.deepEqual([p1.kind, p1.start, p1.endEst, p1.place, p1.mestskaCast, p1.geoQuery], ["planovana", "2026-12-07T08:00", "2026-12-07T14:00", "A, B · Praha", null, "A, Praha"]);
  assert.notEqual(parse(det(t1), plan, "2026-12-07T13:59"), null);
  assert.equal(parse(det(t1), plan, "2026-12-07T14:00"), null, "konec přesně teď");
  const pf = parse(det("Porucha: přerušení dodávek plynu dne 7.12.2026 od 8:00 do 14:00 hodin. Dotčeny jsou ulice: A, B."), { ...base, title: "Praha 3" });
  assert.deepEqual([pf.kind, pf.endEst, pf.mestskaCast], ["porucha", "2026-12-07T14:00", "Praha 3"], "porucha s uvedeným „do 14:00“ konec má");
  assert.equal(parse(det("Porucha: přerušení dodávek plynu dne 7.12.2026 od 8:00 do 14:00 hodin."), { ...base, title: "Praha 3" }, "2026-12-07T14:00"), null);
  const pn = parse(det("Přerušení dodávky plynu dne 7.12.2026."), plan);
  assert.deepEqual([pn.start, pn.endEst, pn.place, pn.geoQuery], ["2026-12-07T00:00", null, "Praha", null], "bez hodin konec neznámý");
  const pl = parse(det("Odstávka plynu dne 7.12.2026 od 8:00 do 14:00. Ulice: A, B, C, D."), { ...base, title: "Odstávka" });
  assert.equal(pl.place, "A, B, C a další · Praha");
  assert.equal(parse(det("Odstávka plynu dne 7.12.2026 od 8:00 do 14:00. Ulice: A, B, C."), { ...base, title: "Odstávka" }).place, "A, B, C · Praha", "přesně 3 ulice bez „a další“");
  const S39 = "A" + "b".repeat(38);
  assert.deepEqual(parse(det(`Přerušení dodávky plynu. Ulice: ${S39}, ${S39}b, Ok.`), { ...base, title: "Odstávka" }).streets, [S39, "Ok"], "ulice 39 znaků ano, 40 ne");
  assert.deepEqual(parse(det("Přerušení dodávky plynu. Dotčeny jsou ulice: Dlouhá, malá, Dvě slova."), { ...base, title: "Odstávka Praha 12" }).streets, ["Dlouhá", "Dvě slova"]);
  assert.equal(parse(det("Přerušení dodávky plynu v Praze 10. Obnovení dodávek plynu všem odběratelům."), plan), null);
  assert.equal(parse(det("Přerušení dodávky plynu v Praze 10. Obnovení dodávek plynu zajištěno."), plan), null);
  assert.equal(parse(det("Bez problému."), { ...base, title: "Odstávka" }), null, "bez přerušení dodávky plynu");
  assert.equal(parse(det("Přerušení dodávky plynu. V případě potřeby kontaktujte náš Pohotovostní dispečink na lince 1239. Další text."), plan).description, "Přerušení dodávky plynu. Další text.", "linka dispečinku se z popisu odstraní");
  const t = parse("", { ...base, title: "Přerušení dodávek plynu – Praha 11" });
  assert.deepEqual([t.place, t.mestskaCast, t.description, t.geoQuery, t.streets], ["Praha 11", "Praha 11", null, "Praha 11", []], "prázdný detail: jen karta");
  assert.equal(parse(det("Přerušení dodávek plynu. Dotčeny jsou ulice: A.<br>=&gt; 12:00 zahajujeme obnovení"), plan).description, "Přerušení dodávek plynu. Dotčeny jsou ulice: A.", "popis jen před první aktualizací");
});

test("VAK Jablonné nad Orlicí: titulek, části obce, ulice z textu, druh, stav a hranice konce", async () => {
  const { parseVakJno } = await import("../src/sources.js");
  const it = (t, x, id = 1) => `<a aria-controls="c${id}" class="collapsible-item-title-link" href="#c${id}"><span><strong>${t}</strong></span></a></h4></div><div class="panel-body collapsible-item-body"><p>${x}</p></div></div>`;
  const NOW = "2026-12-10T08:00";
  const T = "dne 10.12.2026 od 7:30 do 11:00 hodin";
  const one = (t, x, now = NOW) => parseVakJno(it(t, x), now);
  // názvy: velká písmena -> velké první, „nad“ malé, části za pomlčkou
  const [u] = one("ÚSTÍ NAD ORLICÍ - HORNÍ - DOLNÍ, 10.12.2026", `Vážení odběratelé, ${T} nepoteče voda z důvodu plánované opravy.`);
  assert.deepEqual([u.obec, u.castObce, u.place, u.streets, u.kind, u.status, u.geoQuery, u.provider, u.utility, u.company, u.sourceUrl], ["Ústí nad Orlicí", "Horní", "Ústí nad Orlicí – Horní, Dolní", [], "planovana", "probiha", "Horní, Ústí nad Orlicí", "vakjno", "voda", "VAK Jablonné nad Orlicí", "https://www.vak.cz/havarie-a-odstavky"]);
  assert.equal(u.description, `${T} nepoteče voda z důvodu plánované opravy.`, "„Vážení odběratelé,“ se z popisu odřízne");
  // ulice z textu: výčet se spojkou, malé písmeno a závorka se vynechají, víc než 3 = „a další“
  const k = one("LETOHRAD, 10.12.2026", `${T} havárie vodovodu v ulici Komenského a Na Stráni v Letohradě.`)[0];
  assert.deepEqual([k.streets, k.place, k.kind, k.geoQuery], [["Komenského", "Na Stráni"], "Komenského, Na Stráni · Letohrad", "porucha", "Komenského, Letohrad"]);
  const many = one("LETOHRAD, 10.12.2026", `${T} porucha v ulicích Alfa, Beta, Gama, Delta, malá a Epsilon (u školy).`)[0];
  assert.deepEqual([many.streets, many.place], [["Alfa", "Beta", "Gama", "Delta", "Epsilon"], "Alfa, Beta, Gama a další · Letohrad"]);
  const three = one("LETOHRAD, 10.12.2026", `${T} porucha v ulicích Alfa, Beta a Gama.`)[0];
  assert.equal(three.place, "Alfa, Beta, Gama · Letohrad", "přesně 3 ulice bez „a další“");
  assert.deepEqual(one("LETOHRAD, 10.12.2026", `${T} porucha v ulici ${"Velmi".repeat(10)} v Letohradě.`)[0].streets, [], "název přes 40 znaků není ulice");
  // stav a konec: začátek přesně teď = probíhá, před = plánovaná, konec přesně teď už ne
  const st = (now) => one("LETOHRAD, 10.12.2026", `${T} porucha.`, now).map((o) => o.status);
  assert.deepEqual([st("2026-12-10T07:29"), st("2026-12-10T07:30"), st("2026-12-10T10:59"), st("2026-12-10T11:00")], [["planovana"], ["probiha"], ["probiha"], []]);
  // čas jen v titulku, titulek bez názvu, bez času vůbec
  const t2 = one("LETOHRAD 10.12.2026 od 7:30 do 11:00", "bez času")[0];
  assert.deepEqual([t2.obec, t2.start, t2.endEst, t2.kind], ["Letohrad", "2026-12-10T07:30", "2026-12-10T11:00", "planovana"]);
  assert.deepEqual(one(", 10.12.2026", T), [], "bez názvu obce");
  assert.deepEqual(one("LETOHRAD, bez data", "bez času"), []);
  // více položek v pořadí, uid podle titulku
  const two = parseVakJno(it("LETOHRAD - ČERVENÁ, 10.12.2026", T) + it("ČERNÁ VODA, 10.12.2026", "dne 10.12.2026 od 8:00 do 12:00 hodin havárie", 2), NOW);
  assert.deepEqual(two.map((o) => [o.obec, o.castObce, o.place, o.start, o.endEst, o.kind]), [
    ["Letohrad", "Červená", "Letohrad – Červená", "2026-12-10T07:30", "2026-12-10T11:00", "planovana"],
    ["Černá Voda", null, "Černá Voda", "2026-12-10T08:00", "2026-12-10T12:00", "porucha"],
  ]);
  assert.equal(two[0].geoQuery, "Červená, Letohrad");
  const uid = (t) => parseVakJno(it(t, T), NOW)[0].uid;
  assert.equal(uid("A, 10.12.2026"), uid("A, 10.12.2026"));
  assert.notEqual(uid("A, 10.12.2026"), uid("B, 10.12.2026"));
  assert.deepEqual(parseVakJno("", NOW), []);
});

test("Ramjet, BVK, VAS: každá podoba odpovědi bez seznamu je chyba zdroje, jen prázdný seznam je platný stav", async () => {
  const { parseRamjet, parseBvk, parseVas } = await import("../src/sources.js");
  const rj = (j) => `<script data-fragment="Map.data">${JSON.stringify(j)}</script>`;
  for (const bad of [{ data: null }, { data: {} }, { data: "x" }, {}, { map: [] }]) assert.throws(() => parseRamjet(rj(bad), "2026-12-14T10:00", "cevak"), /cevak: data mapy bez pole data/, JSON.stringify(bad));
  assert.throws(() => parseRamjet("<html>nic</html>", "2026-12-14T10:00", "vakberoun"), /vakberoun: nenalezena data mapy/);
  assert.throws(() => parseRamjet(null, "2026-12-14T10:00", "vhos"), /vhos: nenalezena data mapy/);
  // jen body mimo poruchy/odstávky (jiný typ) = platný prázdný stav
  assert.deepEqual(parseRamjet(rj({ data: [{ type: 1, lat: 50, lng: 14, shortDescription: "Adresa: Kolín, Hlavní, Od: 20. 12. 2026 08:00 Do: 20. 12. 2026 12:00 Vyřizuje: x" }] }), "2026-12-14T10:00", "cevak"), []);
  for (const bad of [undefined, null, {}, { features: null }, { features: {} }, { features: "x" }, { type: "FeatureCollection", feature: [] }]) assert.throws(() => parseBvk(bad), /BVK: odpověď bez features/, JSON.stringify(bad));
  for (const bad of [undefined, null, {}, { markers: null }, { markers: {} }, { markers: "x" }, { marker: [] }]) assert.throws(() => parseVas(bad), /VAS: odpověď bez markers/, JSON.stringify(bad));
  // prázdný seznam i značky jiného typu = žádný výpadek, ne chyba
  assert.deepEqual(parseVas({ markers: [{ type: "info", title: "x" }] }), []);
  assert.deepEqual(parseBvk({ features: [{ properties: {} }] }), [], "prvek bez čísla akce se přeskočí");
});
