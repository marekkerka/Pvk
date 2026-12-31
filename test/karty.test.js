// Zobrazovací logika karet výpadků (public/karty.js): bez DOM, jazyk a čas se předávají parametrem.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as K from "../public/karty.js";
import { eventOutage } from "../public/match.js";

test("karty.js: bez importů a bez DOM/fetch (běží v node i v prohlížeči)", () => {
  const src = fs.readFileSync("public/karty.js", "utf8");
  assert.ok(!/^import /m.test(src));
  assert.ok(!/\b(document|window|fetch|localStorage)\b/.test(src.replace(/\/\/.*$/gm, "")));
});

test("app.js importuje karty.js s verzí a nemá vlastní kopie", () => {
  const app = fs.readFileSync("public/app.js", "utf8");
  assert.match(app, /from "\.\/karty\.js\?v=\d+"/);
  for (const own of ["const isPlanned =", "const srcOf =", "function fmtTime(", "function splitAddress(", "const SRC_LABEL =", "function tankerType("]) assert.ok(!app.includes(own), own);
});

test("fmtDist: do km po 10 m, pak km s čárkou (cs) nebo tečkou (en)", () => {
  assert.equal(K.fmtDist(0, false), "0 m");
  assert.equal(K.fmtDist(994, false), "990 m");
  assert.equal(K.fmtDist(996, false), "1000 m");
  assert.equal(K.fmtDist(999, true), "1000 m");
  assert.equal(K.fmtDist(1000, false), "1,0 km");
  assert.equal(K.fmtDist(1000, true), "1.0 km");
  assert.equal(K.fmtDist(1550, false), "1,6 km");
  assert.equal(K.fmtDist(168600, true), "168.6 km");
});

test("walkMin a pravidlo chůze do 3 km", () => {
  assert.equal(K.walkMin(0), 1);
  assert.equal(K.walkMin(10), 1);
  assert.equal(K.walkMin(80), 1);
  assert.equal(K.walkMin(400), 7); // 400*1.3/80 = 6.5
  assert.equal(K.walkMin(1000), 16); // 16.25
  assert.equal(K.walkMin(3000), 49); // 48.75
  assert.equal(K.WALK_MAX_M, 3000);
  assert.equal(K.canWalk(3000), true);
  assert.equal(K.canWalk(3001), false);
  assert.equal(K.canWalk(0), true);
  assert.equal(K.canWalk(168600), false);
});

test("fmtTime: cs a en, půlnoc se nezobrazuje, prázdné = neuvedeno", () => {
  assert.equal(K.fmtTime("2026-12-02T08:30", false), "2. 12. 08:30");
  assert.equal(K.fmtTime("2026-12-02T08:30", true), "2 Dec 08:30");
  assert.equal(K.fmtTime("2026-01-31T00:00", false), "31. 1.");
  assert.equal(K.fmtTime("2026-01-31", true), "31 Jan");
  assert.equal(K.fmtTime("2026-07-05T00:00", true), "5 Jul");
  assert.equal(K.fmtTime("", false), "neuvedeno");
  assert.equal(K.fmtTime(null, true), "not given");
  assert.equal(K.fmtTime(undefined, false), "neuvedeno");
});

test("slugify", () => {
  assert.equal(K.slugify("Praha 4 – Hodkovičky"), "praha-4-hodkovicky");
  assert.equal(K.slugify("  Žďár nad Sázavou! "), "zdar-nad-sazavou");
  assert.equal(K.slugify(null), "");
  assert.equal(K.slugify("A--B"), "a-b");
});

test("isPoint, townOf, homeLabel, inPrague", () => {
  assert.equal(K.isPoint({}), true);
  assert.equal(K.isPoint({ nazev: "Moje poloha" }), true);
  assert.equal(K.isPoint({ nazev: "Dudkova 530, Praha" }), false);

  assert.equal(K.townOf({ plna: "Dudkova 530, 156 00 Praha 5" }), "praha");
  assert.equal(K.townOf({ plna: "Hlavní 5, 252 41 Dolní Břežany" }), "dolní břežany");
  assert.equal(K.townOf({ nazev: "Lešetice, Kamenice 41" }), "kamenice");
  assert.equal(K.townOf({ nazev: "Lešetice 41" }), "lešetice");
  assert.equal(K.townOf({ nazev: "Ulice, 252 41 Dolní Břežany" }), "dolní břežany");
  assert.equal(K.townOf({ nazev: "A, 25241Brno" }), "brno");
  assert.equal(K.townOf({ nazev: "A,156 00 Brno" }), "brno"); // bez mezery za čárkou
  assert.equal(K.townOf({ nazev: "A, Brno\t41" }), "brno");
  assert.equal(K.townOf({}), "");
  assert.equal(K.townOf({ plna: "x", nazev: "y" }), "x");

  assert.equal(K.homeLabel({ nazev: "Moje poloha" }, false), "Moje poloha");
  assert.equal(K.homeLabel({ nazev: "Moje poloha" }, true), "My location");
  assert.equal(K.homeLabel({ nazev: "Dudkova 530, Praha", label: "Dudkova 530, Praha" }, false), "Dudkova 530");
  assert.equal(K.homeLabel({ nazev: "Dudkova 530, Praha" }, false), "Dudkova 530");
  assert.equal(K.homeLabel({ nazev: "Brno, Praha 4" }, false), "Brno, Praha 4");
  assert.equal(K.homeLabel({ nazev: "A", label: "B" }, false), "B");
  assert.equal(K.homeLabel({}, false), "");

  assert.equal(K.inPrague({ nazev: "Dudkova 530, Praha" }), true);
  assert.equal(K.inPrague({ nazev: "Dudkova 530, Praha 5" }), true);
  assert.equal(K.inPrague({ nazev: "Praha 12" }), true);
  assert.equal(K.inPrague({ nazev: "Praha" }), true);
  assert.equal(K.inPrague({ nazev: "Praha Zličín x" }), false);
  assert.equal(K.inPrague({ nazev: "Brno", lat: 50.05, lon: 14.4 }), true);
  assert.equal(K.inPrague({ nazev: "Brno", lat: 49.94, lon: 14.4 }), false);
  assert.equal(K.inPrague({ nazev: "Brno", lat: 50.18, lon: 14.4 }), false);
  assert.equal(K.inPrague({ nazev: "Brno", lat: 50.05, lon: 14.22 }), false);
  assert.equal(K.inPrague({ nazev: "Brno", lat: 50.05, lon: 14.71 }), false);
  assert.equal(K.inPrague({ nazev: "Brno", lat: 49.2, lon: 16.6 }), false);
  assert.equal(K.inPrague({}), false);
});

test("zdroje: popisek a odkaz, výchozí mapa Veolie", () => {
  assert.equal(K.srcLabel("PVK", false), "PVK");
  assert.equal(K.srcLabel("SCVK", true), "SčVK");
  assert.equal(K.srcLabel("bvk", false), "BVK");
  assert.equal(K.srcLabel("cezd", true), "ČEZ Distribuce");
  assert.equal(K.srcLabel("neznamy", false), "mapa Veolie");
  assert.equal(K.srcLabel(undefined, true), "Veolia map");
  assert.equal(K.zdrojUrl("SCVK"), "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/");
  assert.equal(K.zdrojUrl("bvk"), "https://mapy.bvk.cz/havarie-odstavky/");
  assert.equal(K.zdrojUrl("KHP x"), "https://mapy.veoliavoda.cz/udalosti/?branch=KHP%20x");
  assert.equal(K.zdrojUrl(undefined), "https://mapy.veoliavoda.cz/udalosti/?branch=PVK");
  assert.equal(K.zdrojUrl("vecr"), K.zdrojUrl("ptas"));
});

test("každý popisek zdroje má (až na pár výjimek) odkaz a každý odkaz je https", () => {
  for (const [k, u] of Object.entries(K.SRC_WEB)) assert.match(u, /^https:\/\//, k);
  for (const k of Object.keys(K.SRC_WEB)) assert.ok(K.SRC_LABEL[k], `${k} má odkaz bez popisku`);
  assert.equal(K.SRC_LABEL.vakprerov, "VaK Přerov");
  assert.equal(K.SRC_WEB.vakprerov, "https://vakprerov.cz/aktualni-provozni-informace/");
  assert.equal(K.SRC_LABEL.ptas, "Pražská teplárenská");
  assert.equal(K.SRC_LABEL.egd, "EG.D (úřední deska obce)");
  assert.equal(K.SRC_LABEL.vecr, "Veolia Energie");
  assert.equal(K.SRC_LABEL.vakbr, "VaK Bruntál");
  assert.equal(K.SRC_LABEL.vakhod, "VaK Hodonín");
  assert.equal(K.SRC_LABEL.distep, "DISTEP");
  assert.equal(K.SRC_LABEL.pre, "PREdistribuce");
  assert.equal(K.SRC_WEB.vakvyskov, "https://vakvyskov.cz/poruchy-a-planovane-odstavky");
  assert.equal(K.SRC_WEB.smvak, "https://ps.smvak.cz/TroubleView.aspx");
  assert.equal(K.SRC_WEB.ovak, "https://www.ovak.cz/");
  assert.equal(K.SRC_WEB.vas, "https://www.vodarenska.cz/odstavky-a-havarie");
  assert.equal(K.SRC_WEB.pre, "https://www.predistribuce.cz/cs/distribucni-sit/stav-distribucni-site/");
  assert.equal(K.SRC_LABEL.vakkm, "VaK Kroměříž");
  assert.equal(K.SRC_LABEL.vakmb, "VaK Mladá Boleslav");
  assert.equal(K.SRC_LABEL.vakhb, "VaK Havlíčkův Brod");
  assert.equal(K.SRC_LABEL.vakbv, "VaK Břeclav");
  assert.equal(K.SRC_LABEL.vakpce, "VAK Pardubice");
  assert.equal(K.SRC_LABEL.vodakva, "VODAKVA");
  assert.equal(K.SRC_LABEL.spvs, "ŠPVS");
  assert.equal(K.SRC_LABEL.vakna, "VaK Náchod");
  assert.equal(K.SRC_LABEL.vakrk, "VaK Rychnov");
  assert.equal(K.SRC_LABEL.vakvyskov, "VaK Vyškov");
  assert.equal(K.SRC_LABEL.cezt, "ČEZ Teplárenská");
  assert.equal(K.SRC_LABEL.cezd, "ČEZ Distribuce");
  assert.equal(K.SRC_LABEL.khp, "KHP");
  assert.equal(K.SRC_LABEL.tb, "Teplárny Brno");
  assert.equal(K.SRC_LABEL.eop, "EOP");
  assert.equal(K.SRC_LABEL.pltep, "Plzeňská teplárenská");
  assert.equal(K.SRC_LABEL.smvak, "SmVaK");
  assert.equal(K.SRC_LABEL.vas, "VAS");
  assert.equal(K.SRC_LABEL.ovak, "OVAK");
  assert.equal(K.SRC_LABEL.VP, "Vodárna Plzeň");
});

test("predikáty a přístupové funkce výpadku", () => {
  assert.equal(K.isPlanned({ status: "planovana" }), true);
  assert.equal(K.isPlanned({ status: "probiha" }), false);
  assert.equal(K.isPlanned({}), false);

  assert.equal(K.waterKind({ status: "planovana", quality: "zakal" }), "planovana");
  assert.equal(K.waterKind({ quality: "zakal" }), "zakal");
  assert.equal(K.waterKind({ quality: "nepitna", status: "x" }), "nepitna");
  assert.equal(K.waterKind({}), "probiha");

  assert.deepEqual(K.ctr({ lat: 50.1, lon: 14.4 }), [50.1, 14.4]);
  assert.deepEqual(K.ctr({ lat: 0, lon: 0 }), [0, 0]);
  assert.equal(K.ctr({ lat: "50.1", lon: 14.4 }), null);
  assert.equal(K.ctr({}), null);

  const a1 = { t: "x", lat: 1, lon: 2 };
  const a2 = { t: "y" };
  const a3 = { t: "z", lat: 0, lon: 0 };
  assert.deepEqual(K.located({ addresses: [a1, a2, a3] }), [a1, a3]);
  assert.deepEqual(K.located({}), []);

  assert.equal(K.addrLabel({ t: "Hlavní 5" }), "Hlavní 5");
  assert.equal(K.addrLabel({ s: "Hlavní", cp: "5", co: "7" }), "Hlavní 5");
  assert.equal(K.addrLabel({ s: "Hlavní", co: "7" }), "Hlavní 7");
  assert.equal(K.addrLabel({ s: "Hlavní" }), "Hlavní");
  assert.equal(K.addrLabel({ cp: "5" }), "5");
  assert.equal(K.addrLabel({}), "");

  assert.equal(K.srcOf({ uid: "veolia:1", src: "PVK", provider: "veolia" }), "PVK");
  assert.equal(K.srcOf({ uid: "bvk:1", src: "PVK", provider: "bvk" }), "bvk");
  assert.equal(K.srcOf({ provider: "pre" }), "pre");
  assert.equal(K.srcOf({ uid: "xveolia:1", src: "S", provider: "p" }), "p");

  assert.equal(K.nzvOf({ relief: { nahradniZasobovani: true } }), true);
  assert.equal(K.nzvOf({ relief: { nahradniZasobovani: "ano" } }), true);
  assert.equal(K.nzvOf({ relief: {} }), false);
  assert.equal(K.nzvOf({}), false);

  assert.equal(K.countOf({ addressesCount: 7, addresses: [1] }), 7);
  assert.equal(K.countOf({ addressesCount: 0, addresses: [1] }), 0);
  assert.equal(K.countOf({ addresses: [1, 2] }), 2);
  assert.equal(K.countOf({}), 0);

  assert.equal(K.utilOf({ utility: "teplo" }), "teplo");
  assert.equal(K.utilOf({}), "voda");
});

test("displayOutage přidá pole pro zobrazení k výstupu adaptéru", () => {
  const fake = (ev) => ({ uid: "veolia:" + ev.id, from: "adapter" });
  const full = K.displayOutage({ id: 1, polygons: [[1]], startText: "Zahájeno", description: "d", company: "C", clanek: "/c", clanekEn: "/e" }, fake);
  assert.deepEqual(full, { uid: "veolia:1", from: "adapter", polygons: [[1]], startText: "Zahájeno", description: "d", company: "C", clanek: "/c", clanekEn: "/e" });
  const bare = K.displayOutage({ id: 2 }, fake);
  assert.deepEqual(bare, { uid: "veolia:2", from: "adapter", polygons: [], startText: null, description: null, company: undefined, clanek: undefined, clanekEn: undefined });
  assert.equal(K.displayOutage({ id: 3, startText: "", description: "" }, fake).startText, null);
  // se skutečným adaptérem z match.js
  const o = K.displayOutage({ id: 5, polygons: [], addresses: [] }, eventOutage);
  assert.deepEqual(o.polygons, []);
});

test("tankerType: cs ponechá originál, en přeloží známé druhy; velké/malé první písmeno", () => {
  assert.equal(K.tankerType({}, true, false), "Cisterna");
  assert.equal(K.tankerType({}, false, false), "cisterna");
  assert.equal(K.tankerType({}, true, true), "Tanker");
  assert.equal(K.tankerType({ typ: "  " }, false, true), "tanker");
  assert.equal(K.tankerType({ typ: "Rozvoz" }, true, false), "Rozvoz");
  assert.equal(K.tankerType({ typ: "Rozvoz" }, false, false), "rozvoz");
  assert.equal(K.tankerType({ typ: " Rozvoz " }, true, true), "Mobile tanker round");
  assert.equal(K.tankerType({ typ: "Hydrantový nástavec" }, true, true), "Hydrant standpipe");
  assert.equal(K.tankerType({ typ: "vak" }, true, true), "Water bag");
  assert.equal(K.tankerType({ typ: "Balená voda" }, false, true), "bottled water");
  assert.equal(K.tankerType({ typ: "voz" }, true, true), "Tanker");
  assert.equal(K.tankerType({ typ: "Něco jiného" }, true, true), "Něco jiného");
  assert.equal(K.tankerType({ typ: "Něco jiného" }, false, true), "něco jiného");
});

test("kindLabel a tabulky druhů, cs i en", () => {
  assert.equal(K.kindLabel({}, false), "Přerušení dodávky");
  assert.equal(K.kindLabel({}, true), "Supply interrupted");
  assert.equal(K.kindLabel({ quality: "zakal" }, false), "Zákal vody");
  assert.equal(K.kindLabel({ quality: "zakal" }, true), "Cloudy water");
  assert.equal(K.kindLabel({ quality: "nepitna" }, false), "Nepitná voda");
  assert.equal(K.kindLabel({ quality: "nepitna" }, true), "Non-drinkable water");
  assert.equal(K.kindLabel({ status: "planovana" }, false), "Plánovaná odstávka");
  assert.equal(K.kindLabel({ status: "planovana" }, true), "Planned shutdown");
  assert.equal(K.kindLabel({ quality: "jine" }, false), "Výpadek");
  assert.equal(K.kindLabel({ quality: "jine" }, true), "Outage");
  assert.equal(K.kindLabel({ utility: "teplo" }, false), "Teplo – porucha");
  assert.equal(K.kindLabel({ utility: "teplo" }, true), "Heating – fault");
  assert.equal(K.kindLabel({ utility: "teplo", kind: "planovana" }, false), "Teplo – plánovaná odstávka");
  assert.equal(K.kindLabel({ utility: "elektrina", kind: "planovana" }, true), "Power – planned shutdown");
  assert.equal(K.kindLabel({ utility: "plyn" }, true), "Gas – fault");
  assert.equal(K.kindLabel({ utility: "teplo", subUtility: "tepla-voda" }, false), "Teplá voda – porucha");
  assert.equal(K.kindLabel({ utility: "teplo", subUtility: "tepla-voda" }, true), "Hot water – fault");
  assert.equal(K.kindLabel({ utility: "neznama" }, false), "Služba – porucha");
  assert.equal(K.kindLabel({ utility: "neznama" }, true), "Service – fault");
  assert.deepEqual(K.KIND_ROW(false), { probiha: "Přerušení dodávky", zakal: "Zákal", nepitna: "Nepitná", planovana: "Plánovaná odstávka" });
  assert.deepEqual(K.KIND_ROW(true), { probiha: "Supply interrupted", zakal: "Cloudy", nepitna: "Not drinkable", planovana: "Planned shutdown" });
});

test("UTIL: ikony a tvary pro všechny služby", () => {
  assert.deepEqual(Object.keys(K.UTIL), ["voda", "teplo", "elektrina", "plyn"]);
  assert.deepEqual(K.UTIL.elektrina, { icon: "bolt", cs: "Elektřina", en: "Power", gen: ["elektřiny", "power"] });
  assert.deepEqual(K.UTIL.voda, { icon: "drop-off", cs: "Voda", en: "Water", gen: ["vody", "water"] });
  assert.deepEqual(K.UTIL.teplo, { icon: "flame", cs: "Teplo", en: "Heating", gen: ["tepla", "heating"] });
  assert.deepEqual(K.UTIL.plyn, { icon: "flame", cs: "Plyn", en: "Gas", gen: ["plynu", "gas"] });
});

test("plural: české tvary 1 / 2–4 / 5+ a angličtina", () => {
  const w = ["address", "addresses"];
  assert.equal(K.plural(1, "adresa", "adresy", "adres", w, false), "1 adresa");
  assert.equal(K.plural(2, "adresa", "adresy", "adres", w, false), "2 adresy");
  assert.equal(K.plural(4, "adresa", "adresy", "adres", w, false), "4 adresy");
  assert.equal(K.plural(5, "adresa", "adresy", "adres", w, false), "5 adres");
  assert.equal(K.plural(0, "adresa", "adresy", "adres", w, false), "0 adres");
  assert.equal(K.plural(1, "adresa", "adresy", "adres", w, true), "1 address");
  assert.equal(K.plural(3, "adresa", "adresy", "adres", w, true), "3 addresses");
  assert.equal(K.plural(3, "adresa", "adresy", "adres", undefined, true), "3 adresy"); // bez anglických tvarů se použije čeština
});

test("splitAddress", () => {
  assert.deepEqual(K.splitAddress("Dudkova 530, Praha"), { street: "Dudkova", town: "Praha" });
  assert.deepEqual(K.splitAddress("Dudkova 12a, Praha"), { street: "Dudkova", town: "Praha" });
  assert.deepEqual(K.splitAddress("Lešetice, 41"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress("Lešetice, 41a"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress("Lešetice 41"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress("Lešetice č. p. 41/2"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress("Lešetice č.p. 41"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress("Lešetice č.p.41"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress(" Lešetice 41"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress("Lešetice\t41"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress("Dudkova\t530, Praha"), { street: "Dudkova", town: "Praha" });
  assert.deepEqual(K.splitAddress("Lešetice"), { street: null, town: "Lešetice" });
  assert.deepEqual(K.splitAddress(" 123"), { street: null, town: null });
  assert.deepEqual(K.splitAddress("Dudkova,Praha"), { street: "Dudkova", town: "Praha" });
  assert.deepEqual(K.splitAddress("Náměstí Míru, Brno"), { street: "Náměstí Míru", town: "Brno" });
  assert.deepEqual(K.splitAddress("Dudkova 530,   Praha"), { street: "Dudkova", town: "Praha" });
});

test("eventPlace: place, ulice a obce z adres, zkracování", () => {
  assert.equal(K.eventPlace({ place: "Ulice a další" }, false), "Ulice a další");
  assert.equal(K.eventPlace({ place: "Ulice a další, obec a další" }, true), "Ulice and more, obec and more");
  assert.equal(K.eventPlace({ place: "Ulice a dalšího" }, true), "Ulice a dalšího");
  const ad = (...t) => ({ addresses: t.map((x) => ({ t: x })) });
  assert.equal(K.eventPlace(ad("Dudkova 1, Praha", "Dudkova 2, Praha", "Hlavní 3, Brno"), false), "Dudkova, Hlavní · Praha, Brno");
  assert.equal(K.eventPlace(ad("A 1, X", "B 1, X", "C 1, X"), false), "A, B, C · X");
  assert.equal(K.eventPlace(ad("A 1, X", "B 1, X", "C 1, X", "D 1, X"), false), "A, B, C a další · X");
  assert.equal(K.eventPlace(ad("A 1, X", "B 1, X", "C 1, X", "D 1, X"), true), "A, B, C and more · X");
  assert.equal(K.eventPlace(ad("A 1, X", "A 2, Y", "A 3, Z"), false), "A · X, Y a další");
  assert.equal(K.eventPlace(ad("A 1, X", "A 2, Y", "A 3, Z"), true), "A · X, Y and more");
  assert.equal(K.eventPlace(ad("A 1, X", "A 2, Y"), false), "A · X, Y");
  assert.equal(K.eventPlace(ad("Lešetice, 41"), false), "Lešetice");
  assert.equal(K.eventPlace({ addresses: [{ s: "Hlavní", cp: "5" }] }, false), "Hlavní");
  assert.equal(K.eventPlace({}, false), "Místo neuvedeno");
  assert.equal(K.eventPlace({ addresses: [] }, true), "Location not given");
});

test("eventWhen: plánované (stejný den, rozsah, bez konce) a probíhající", () => {
  const now = "2026-12-02T10:00";
  const plan = (start, endEst) => ({ status: "planovana", start, endEst });
  assert.equal(K.eventWhen(plan("2026-11-30T08:00", "2026-11-30T16:00"), false, now), "30. 11. 08:00–16:00");
  assert.equal(K.eventWhen(plan("2026-11-30T08:00", "2026-11-30T08:00"), false, now), "30. 11. 08:00–8:00");
  assert.equal(K.eventWhen(plan("2026-11-30T08:00", "2026-11-30T09:30"), true, now), "30 Nov 08:00–9:30");
  assert.equal(K.eventWhen(plan("2026-11-30T08:00", "2026-12-01T16:00"), false, now), "30. 11. 08:00 – 1. 12. 16:00");
  assert.equal(K.eventWhen(plan("2026-11-30T08:00", null), false, now), "30. 11. 08:00 – ?");
  assert.equal(K.eventWhen(plan("2026-11-30T08:00", "2026-11-30"), false, now), "30. 11. 08:00 – 30. 11.");
  assert.equal(K.eventWhen(plan("2026-11-30T08:00", "2026-11-30T"), false, now), "30. 11. 08:00 – 30. 11."); // konec bez času
  assert.equal(K.eventWhen(plan(null, null), false, now), "neuvedeno – ?");

  const run = (o) => ({ status: "probiha", ...o });
  assert.equal(K.eventWhen(run({ startText: "Zahájeno", start: "2026-12-01T05:00" }), false, now), "probíhá · konec zatím neuveden");
  assert.equal(K.eventWhen(run({ startText: "Zahájeno" }), true, now), "ongoing · end not given yet");
  assert.equal(K.eventWhen(run({}), false, now), "probíhá · konec zatím neuveden");
  assert.equal(K.eventWhen(run({ start: "2026-12-01T05:00" }), false, now), "od 1. 12. 05:00 · konec zatím neuveden");
  assert.equal(K.eventWhen(run({ start: "2026-12-01T05:00" }), true, now), "since 1 Dec 05:00 · end not given yet");
  assert.equal(K.eventWhen(run({ start: "2026-12-01T05:00", endEst: "2026-12-02T18:00" }), false, now), "od 1. 12. 05:00 · konec 2. 12. 18:00");
  assert.equal(K.eventWhen(run({ start: "2026-12-01T05:00", endEst: "2026-12-02T18:00" }), true, now), "since 1 Dec 05:00 · end 2 Dec 18:00");
  assert.equal(K.eventWhen(run({ start: "2026-12-01T05:00", endEst: "2026-12-02T09:00" }), false, now), "od 1. 12. 05:00 · odhad konce 2. 12. 09:00 uplynul");
  assert.equal(K.eventWhen(run({ start: "2026-12-01T05:00", endEst: "2026-12-02T09:00" }), true, now), "since 1 Dec 05:00 · estimated end 2 Dec 09:00 has passed");
  // přesně v okamžiku konce ještě neuplynulo
  assert.equal(K.eventWhen(run({ start: "2026-12-01T05:00", endEst: now }), false, now), "od 1. 12. 05:00 · konec 2. 12. 10:00");
});

test("sortOutages: podle vzdálenosti, podle začátku plánovaných, jinak beze změny", () => {
  const a = { id: "a", start: "2026-12-03", d: 5 };
  const b = { id: "b", start: "2026-12-01", d: 1 };
  const c = { id: "c", d: Infinity };
  const d = { id: "d", start: "2026-12-02", d: 3 };
  const ids = (l) => l.map((x) => x.id).join("");
  const list = [a, c, d, b];
  assert.equal(ids(K.sortOutages(list, "now", (o) => o.d)), "bdac");
  assert.equal(ids(K.sortOutages(list, "planned", (o) => o.d)), "bdac"); // adresa má přednost
  assert.equal(ids(K.sortOutages(list, "planned", null)), "cbda"); // bez startu první
  assert.equal(ids(K.sortOutages(list, "now", null)), "acdb");
  assert.deepEqual(list.map((x) => x.id), ["a", "c", "d", "b"]); // vstup se nemění
  assert.notEqual(K.sortOutages(list, "planned", null), list);
});

test("dayHeadLabel: Dnes / Zítra / formátovaný den", () => {
  const fmt = (dt) => "F:" + dt.toISOString();
  assert.equal(K.dayHeadLabel("2026-12-02", "2026-12-02", "2026-12-03", false, fmt), "Dnes");
  assert.equal(K.dayHeadLabel("2026-12-02", "2026-12-02", "2026-12-03", true, fmt), "Today");
  assert.equal(K.dayHeadLabel("2026-12-03", "2026-12-02", "2026-12-03", false, fmt), "Zítra");
  assert.equal(K.dayHeadLabel("2026-12-03", "2026-12-02", "2026-12-03", true, fmt), "Tomorrow");
  assert.equal(K.dayHeadLabel("2026-12-05", "2026-12-02", "2026-12-03", false, fmt), "F:2026-12-05T12:00:00.000Z");
});

test("placeHits: obec podle názvu (do 25 km) i středu, Praha bez obce, ČEZ bez duplicit, běžící nejbližší první", async () => {
  const { placeHits } = await import("../public/karty.js");
  const { distanceM } = await import("../public/match.js");
  const vimperk = { obec: "Vimperk", typ: "obec", lat: 49.0457, lon: 13.7627 };
  const o = (uid, extra) => ({ uid, status: "probiha", ...extra });
  const list = [
    o("a", { obec: "Vimperk", lat: 49.06, lon: 13.78 }), // název, ~2 km
    o("b", { obec: "Lipka", lat: 49.05, lon: 13.77 }), // jiná obec, ale do 3 km
    o("c", { obec: "Vimperk", lat: 50.5, lon: 15.0 }), // stejný název, daleko
    o("d", { obec: "vimperk " }), // bez polohy – věří se názvu
    o("e", { obec: "Prachatice", lat: 49.01, lon: 14.0 }), // ~18 km
    o("p2", { obec: "Vimperk", status: "planovana", start: "2027-01-05T08:00", lat: 49.05, lon: 13.76 }),
    o("p1", { obec: "Vimperk", status: "planovana", start: "2027-01-02T08:00", lat: 49.05, lon: 13.76 }),
  ];
  const r = placeHits(list, vimperk, distanceM, [o("b", { obec: "Lipka", lat: 49.05, lon: 13.77 }), o("cez1", { obec: "Vimperk", lat: 49.04, lon: 13.76 })]);
  assert.deepEqual(r.now.map((x) => x.uid), ["cez1", "b", "a", "d"]);
  assert.deepEqual(r.planned.map((x) => x.uid), ["p1", "p2"]);
  // část obce: menší okruh (1,5 km), název obce platí dál
  const cast = { obec: "Vimperk", typ: "cast", lat: 49.0457, lon: 13.7627 };
  assert.deepEqual(placeHits([o("b", { obec: "Lipka", lat: 49.06, lon: 13.78 })], cast, distanceM).now, []);
  assert.deepEqual(placeHits([o("b", { obec: "Lipka", lat: 49.05, lon: 13.77 })], cast, distanceM).now.length, 1);
  // Praha: havárie PVK bez obce, ale v Praze
  const praha = { obec: "Praha", typ: "obec", lat: 50.08, lon: 14.42 };
  assert.deepEqual(placeHits([o("pvk", { lat: 50.03, lon: 14.3 }), o("x", { lat: 49.9, lon: 14.3 })], praha, distanceM).now.map((x) => x.uid), ["pvk"]);
  // bez obce (část obce, obec neznámá): jen okruh
  assert.deepEqual(placeHits([o("a", { obec: "Vimperk", lat: 49.2, lon: 13.9 })], { typ: "obec", lat: 49.0457, lon: 13.7627 }, distanceM).now, []);
  assert.deepEqual(placeHits(null, vimperk, distanceM, null), { now: [], planned: [] });
});
