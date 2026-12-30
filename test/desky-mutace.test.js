import { test } from "node:test";
import assert from "node:assert/strict";
import { validateScan, noticeViaPdf, noticeViaLlm, boardNotices, parseEgdNotice, parseCezNotice, parseNotice, cleanPdfText, noticeInput, validateNotice, townName, stripSenderInfo, noticeKind, canonTown, cezTownCode, townFromLocative, parseWaterTitle } from "../src/desky.js";

globalThis.fetch = async () => new Response("{}", { status: 503 });

// Mutační testy desky.js: přesné adresy, čísla a data. Chyba v parseru = špatná adresa na webu.
const egd = (id, lines, when = "Dne\n14.01.2027 od 08:00 do 14.01.2027 13:00", area = "Jílovice - část") =>
  `Odstávka číslo: ${id}\n${when}\nVypnutá oblast:\n${area}\nVypnuté adresy:\n${lines.join("\n")}\nEG.D, s.r.o., jako provozovatel distribuční soustavy`;
const cez = (body, head = "dne 14. 1. 2027 od 7:30 do 15:30 hodin") => `UPOZORNĚNÍ na odstávku elektřiny č. 110061133264\n${head}\nPlánovaná odstávka zahrnuje tyto lokality:\n${body}\nUPOZORNĚNÍ\n`;

test("mutace EG.D: termín, jednociferná hodina, víc dní, víc bloků, id", () => {
  const two = `${egd("260500001", ["A, Čp. 1"], "Dne\n5.2.2027 od 8:00 do 6.2.2027 6:30")}\n${egd("260500002", ["B, Čp. 2"], "Dne\n15.11.2027 od 10:15 do 15.11.2027 22:45")}`;
  const r = parseEgdNotice(two);
  assert.deepEqual(r, [
    { id: "260500001", start: "2027-02-05T08:00", end: "2027-02-06T06:30", area: "Jílovice - část", addresses: [{ obec: "A", c: null, s: null, cp: "1" }] },
    { id: "260500002", start: "2027-11-15T10:15", end: "2027-11-15T22:45", area: "Jílovice - část", addresses: [{ obec: "B", c: null, s: null, cp: "2" }] },
  ]);
  // blok bez termínu nebo s krátkým číslem se přeskočí, text před prvním blokem se ignoruje
  assert.deepEqual(parseEgdNotice("Odstávka číslo: 12345\nDne 1.1.2027 od 8:00 do 1.1.2027 9:00\nVypnuté adresy:\nA, Čp. 1"), []);
  assert.deepEqual(parseEgdNotice("Odstávka číslo: 260500003\nbez data\nVypnuté adresy:\nA, Čp. 1"), []);
  assert.deepEqual(parseEgdNotice("Čp. 5 Odstávka 1"), []);
  // oblast s více řádky a mezerami se sloučí
  const [o] = parseEgdNotice(egd("260500004", ["A, Čp. 1"], "Dne 1.3.2027 od 8:00 do 1.3.2027 9:00", "část  ulice\n  Dukelská   od č.p. 704/8"));
  assert.equal(o.area, "část ulice Dukelská od č.p. 704/8");
});

test("mutace EG.D: tvary řádků adres (velikost písmen, tečky, části obce, ulice, parcely)", () => {
  const [n] = parseEgdNotice(
    egd("260500010", [
      "  Doudleby, čp 12 ", // malá písmena, bez tečky
      "Doudleby, Č.p. 13",
      "Doudleby, Č.e. 7a",
      "Doudleby, Če 8",
      "Tábor, Tábor, Čp. 14", // část = obec -> c null
      "Tábor, Horky, K Lesíkům, Čp. 15",
      "Tábor, Horky, Čp. 20, Lesní, Čp. 16", // víc než 4 části: ulice se spojí
      "Samotná obec", // jediná část = není adresa
      "Doudleby, Parcela 5",
      "Doudleby, Čp. 12x",
      "Doudleby, Če. 8bb",
      "Doudleby, Čp. 0", // bez ulice nic neurčuje
      "Doudleby, Horky, Čp. 0",
    ]),
  );
  assert.deepEqual(n.addresses, [
    { obec: "Doudleby", c: null, s: null, cp: "12" },
    { obec: "Doudleby", c: null, s: null, cp: "13" },
    { obec: "Doudleby", c: null, s: null, ce: "7a" },
    { obec: "Doudleby", c: null, s: null, ce: "8" },
    { obec: "Tábor", c: null, s: null, cp: "14" },
    { obec: "Tábor", c: "Horky", s: "K Lesíkům", cp: "15" },
    { obec: "Tábor", c: "Horky", s: "Čp. 20, Lesní", cp: "16" },
  ]);
});

test("mutace EG.D: Čp./Čo. – nuly, písmena, chata, bez popisného čísla", () => {
  const [n] = parseEgdNotice(
    egd("260500011", [
      "Doudleby, Čp./Čo. 40/ 7",
      "Doudleby, Čp./Čo. 41/007",
      "Doudleby, Čp./Čo. 42/0",
      "Doudleby, Čp./Čo. 43/12b",
      "Doudleby, Čp./Čo. 44/ch",
      "Doudleby, Čp./Čo. 45/x", // jedno písmeno není „chata“
      "Doudleby, Čp./Čo. 0/0", // bez ulice
      "Doudleby, Čp./Čo. 0/12", // bez ulice
      "Doudleby, Horky, Ulice, Čp./Čo. 0/12",
      "Doudleby, Horky, Ulice, Čp./Čo. 0/000",
      "Doudleby, Horky, Ulice, Čp./Čo. 0/0010",
      "Doudleby, Čp./Čo. 4a/5",
    ]),
  );
  assert.deepEqual(n.addresses, [
    { obec: "Doudleby", c: null, s: null, cp: "40", co: "7" },
    { obec: "Doudleby", c: null, s: null, cp: "41", co: "7" },
    { obec: "Doudleby", c: null, s: null, cp: "42", co: undefined },
    { obec: "Doudleby", c: null, s: null, cp: "43", co: "12b" },
    { obec: "Doudleby", c: null, s: null, cp: "44" },
    { obec: "Doudleby", c: "Horky", s: "Ulice", co: "12" },
    { obec: "Doudleby", c: "Horky", s: "Ulice", co: "10" },
  ]);
});

test("mutace EG.D: „Čp. 0“ s ulicí = celá ulice, „Upozornění:“ ukončí seznam, číslo stránky", () => {
  const text = "Odstávka číslo: 260500012\nDne 2.4.2027 od 8:00 do 2.4.2027 9:00\nVypnuté adresy:\nTřeboň, Třeboň II, Lesní, Čp. 0\nTřeboň, Třeboň II, Lesní, Čp. 5\n12 / 40Praha, Čp. 7\nPraha 4, Čp. 8\nUpozornění:\nPraha, Čp. 99\n";
  const [n] = parseEgdNotice(text);
  assert.equal(n.area, "");
  assert.deepEqual(n.addresses, [
    { obec: "Třeboň", c: "Třeboň II", s: "Lesní", cp: null },
    { obec: "Třeboň", c: "Třeboň II", s: "Lesní", cp: "5" },
    { obec: "Praha", c: null, s: null, cp: "7" },
    { obec: "Praha 4", c: null, s: null, cp: "8" },
  ]);
  // adresy končí větou „EG.D, s.r.o., jako…“ a nic za ní se nebere
  const [m] = parseEgdNotice("Odstávka číslo: 260500013\nDne 2.4.2027 od 8:00 do 2.4.2027 9:00\nVypnuté adresy:\nA, Čp. 1\nEG.D, s.r.o., jako provozovatel\nB, Čp. 2\n");
  assert.deepEqual(m.addresses, [{ obec: "A", c: null, s: null, cp: "1" }]);
});

test("mutace ČEZ: druhy čísel, městská část, část obce, okres, zalomené řádky, vertikální písmena", () => {
  const body = `Praha (okres Hlavní město Praha)
městská část Praha 4
část obce Krč
Na Strži: č. o. 3; č. p. 10, 12-14; č. e. 5
Vyšehradská: č. ev. 7
č. p. 100, 101
č. e. 9
kat. území Krč
Brno (okres Brno-město)
část obce Brno
Lesní: č. o. 1
Z
R
část obce Žabovřesky
Polní: č. o. 2, 2
Nová: č. o. 4-6, 8a
`;
  assert.deepEqual(parseCezNotice(cez(body)), {
    id: "110061133264",
    start: "2027-01-14T07:30",
    end: "2027-01-14T15:30",
    towns: ["Praha", "Brno"],
    okresy: { Praha: "Hlavní město Praha", Brno: "Brno-město" },
    addresses: [
      { obec: "Praha", s: "Na Strži", co: "3", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: "Na Strži", cp: "10", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: "Na Strži", cp: "12", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: "Na Strži", cp: "13", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: "Na Strži", cp: "14", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: "Na Strži", ce: "5", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: "Vyšehradská", ce: "7", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: null, cp: "100", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: null, cp: "101", c: "Krč", m: "Praha 4" },
      { obec: "Praha", s: null, ce: "9", c: "Krč", m: "Praha 4" },
      { obec: "Brno", s: "Lesní", co: "1" }, // část obce = obec, městská část se s novou obcí maže
      { obec: "Brno", s: "Polní", co: "2", c: "Žabovřesky" }, // duplicita sloučena
      { obec: "Brno", s: "Nová", co: "4", c: "Žabovřesky" },
      { obec: "Brno", s: "Nová", co: "5", c: "Žabovřesky" },
      { obec: "Brno", s: "Nová", co: "6", c: "Žabovřesky" },
      { obec: "Brno", s: "Nová", co: "8a", c: "Žabovřesky" },
    ],
  });
});

test("mutace ČEZ: termín přes půlnoc, bez koncového data, nevalidní vstup", () => {
  const over = parseCezNotice(cez("X (okres Y)\nA: č. p. 1", "dne 31. 12. 2026 od 22:00 do 1. 1. 2027 6:00 hodin"));
  assert.deepEqual([over.start, over.end], ["2026-12-31T22:00", "2027-01-01T06:00"]);
  const same = parseCezNotice(cez("X (okres Y)\nA: č. p. 1", "dne 3.1.2027 od 8:00 do 10:00 hodin"));
  assert.deepEqual([same.start, same.end], ["2027-01-03T08:00", "2027-01-03T10:00"]);
  assert.equal(parseCezNotice("na odstávku elektřiny č. 12345\n dne 3.1.2027 od 8:00 do 10:00"), null); // id musí mít ≥ 9 číslic
  assert.equal(parseCezNotice("na odstávku elektřiny č. 110061133264\nbez data"), null);
  // bez lokalit: žádné obce ani okresy, klíč okresy není
  const none = parseCezNotice("na odstávku elektřiny č. 110061133264\n dne 3. 1. 2027 od 8:00 do 10:00");
  assert.deepEqual(none, { id: "110061133264", start: "2027-01-03T08:00", end: "2027-01-03T10:00", towns: [], addresses: [] });
  // obec bez ulic: „č. p. 12, 14“ a „č. e. 3“ (a zalomení k nim)
  const bez = parseCezNotice(cez("Doudleby (okres Tábor)\nčást obce Horky\nč. p. 12, 14,\n16\nč. ev. 3"));
  assert.deepEqual(bez.addresses, [
    { obec: "Doudleby", s: null, cp: "12", c: "Horky" },
    { obec: "Doudleby", s: null, cp: "14", c: "Horky" },
    { obec: "Doudleby", s: null, cp: "16", c: "Horky" },
    { obec: "Doudleby", s: null, ce: "3", c: "Horky" },
  ]);
  // ulice před první obcí se ignoruje
  assert.deepEqual(parseCezNotice(cez("A: č. p. 1\nX (okres Y)")).addresses, []);
});

test("mutace cleanPdfText: metadata, nadpisy, slepené řádky a datum", () => {
  assert.equal(cleanPdfText("# titul\n## Metadata\n- Author=Jan\n## Contents\nText\n### Nadpis\nřádek"), "\n\nText\n\nřádek");
  assert.equal(cleanPdfText("## Metadata\n- Author=Jan"), "");
  assert.equal(cleanPdfText(null), "");
  assert.equal(cleanPdfText("č. 110061130071dne 2. 12. 2026 od 8:00 do 15:00 hodinPlánovaná odstávka"), "č. 110061130071\ndne 2. 12. 2026 od 8:00 do 15:00 hodin\nPlánovaná odstávka");
  assert.equal(cleanPdfText("hodin Plánovaná"), "hodin Plánovaná"); // jen přesně slepené
  assert.equal(cleanPdfText("Benešov (okres Benešov)část obce Bukovany"), "Benešov (okres Benešov)\nčást obce Bukovany");
  assert.equal(cleanPdfText("Benešov (okres Benešov)\nčást obce Bukovany"), "Benešov (okres Benešov)\nčást obce Bukovany");
  assert.equal(cleanPdfText("Ústí nad Labem-Střekovčást obce Svádov"), "Ústí nad Labem-Střekov\nčást obce Svádov");
  assert.equal(cleanPdfText("Ústí nad Labem-Střekov městská část Praha 4"), "Ústí nad Labem-Střekov městská část Praha 4"); // mezera = už rozdělené
  assert.equal(cleanPdfText("Ústí nad Labem městská část Praha 4"), "Ústí nad Labem městská část Praha 4");
  assert.equal(cleanPdfText("dne 14.01.2027od 08:00 do 14.01.202713:00"), "dne 14.01.2027 od 08:00 do 14.01.2027 13:00");
  assert.equal(cleanPdfText("Hakenova: č. p. 1, 3Poděbrady 12Sladkovského: č. o. 5"), "Hakenova: č. p. 1, 3\nPoděbrady 12Sladkovského: č. o. 5");
  assert.equal(cleanPdfText("a 3nábř. X: č. o. 1 4tř. Y: č. o. 2 5sídl. Z: č. o. 3 6ul. A: č. o. 4"), "a 3\nnábř. X: č. o. 1 4\ntř. Y: č. o. 2 5\nsídl. Z: č. o. 3 6\nul. A: č. o. 4");
  assert.equal(cleanPdfText("12č. p. 5 8č. o. 7 9č. ev. 1 4ač. e. 2"), "12\nč. p. 5 8\nč. o. 7 9\nč. ev. 1 4a\nč. e. 2");
  assert.equal(cleanPdfText("12kat. území X"), "12\nkat. území X");
  assert.equal(cleanPdfText("12 kat. území X"), "12 kat. území X");
  assert.equal(cleanPdfText("textUPOZORNĚNÍ\nUPOZORNĚNÍ a 5EG.D, s.r.o., jako provozovatel"), "text\nUPOZORNĚNÍ\nUPOZORNĚNÍ a 5\nEG.D, s.r.o., jako provozovatel");
  assert.equal(cleanPdfText("\nEG.D, s.r.o., jako provozovatel"), "\nEG.D, s.r.o., jako provozovatel");
});

test("mutace townName: slepený řádek katastru vs. názvy s číslem", () => {
  assert.equal(townName("Praha 4"), "Praha 4");
  assert.equal(townName("Plzeň 3"), "Plzeň 3");
  assert.equal(townName("  Brno  "), "Brno");
  assert.equal(townName("kat. území Růžďka (kód 743739): parcelní č. 12, 5545Vsetín"), "Vsetín");
  assert.equal(townName("Růžďka: č. 5 Vsetín"), "Vsetín");
  assert.equal(townName("Ostrava 1Poruba"), "Poruba");
  assert.equal(townName("  "), null);
  assert.equal(townName(null), null);
});

test("mutace parseNotice: výběr parseru a předpona distributora", () => {
  const egdText = "Oznámení\n" + egd("260500020", ["Doudleby, Čp. 12"]);
  assert.deepEqual(parseNotice(egdText), [{ distributor: "egd", id: "260500020", start: "2027-01-14T08:00", end: "2027-01-14T13:00", area: "Jílovice - část", addresses: [{ obec: "Doudleby", c: null, s: null, cp: "12" }] }]);
  const [c] = parseNotice(cez("X (okres Y)\nA: č. p. 1"));
  assert.deepEqual([c.distributor, c.id], ["cezd", "110061133264"]);
  assert.deepEqual(parseNotice(""), []);
  assert.deepEqual(parseNotice(null), []);
});

test("mutace noticeInput: co se zahazuje, co zůstává, limit 3 500 znaků", () => {
  const raw = [
    "# h", "- Author=Jan", "  Třeboň |  Lesní **Čp.** 5_", "x", "", "Podle zákona č. 458/2000 Sb.", "www.egd.cz", "A", "1 / 2", "12/3",
    "Stallerova 951/8, Zábrdovice, 615 00 Brno", "615 00 Brno", "Brno, 25.11.2026", "vedeném u Městského soudu v Brně, oddílu C",
    "Praha, Parcela 5", "Praha, Čp. 7, Parcela 9", "Odstávka číslo: 260500030", "Linka 800", "Strana 1", "Dovolujeme si", "Děkujeme", "TIP: x", "Info@egd.cz",
    "Provozovatelé výroben", "pochopení", "NEJDE VÁM ELEKTŘINA", "Naše značka", "Parcela 12", "Sídlo", "IČ: 1", "DIČ CZ", "zapsán v", "rejstřík", "S přátelským", "úřední desku", "nejméně 15 dnů", "považovat za", "bezpečnost", "Registrujte se", "OK řádek", "Ab",
  ].join("\n");
  assert.equal(noticeInput("Titul", raw), "Titulek: Titul\nTřeboň Lesní Čp. 5\nOdstávka číslo: 260500030\nOK řádek\nAb");
  assert.equal(noticeInput(null, null), "Titulek: null\n");
  const long = noticeInput("T", "Řádek číslo dvanáct\n".repeat(400));
  assert.equal(long.length, 3500);
  assert.equal(long.slice(0, 20), "Titulek: T\nŘádek čís");
});

test("mutace stripSenderInfo: sídlo EG.D pryč, obsah zůstává", () => {
  const h = parseCezNotice(cez("X (okres Y)\nHakenova: č. p. 1-3,5 nám. T.G.Masaryka: č. p. 4\nPolní: č. o. 7-8 ul. Nová: č. p. 9"));
  assert.deepEqual(h.addresses.map((a) => `${a.s} ${a.cp || a.co}`), ["Hakenova 1", "Hakenova 2", "Hakenova 3", "Hakenova 5", "Polní 7", "Polní 8"]);
  assert.equal(stripSenderInfo("a Stallerova 951/8, Zábrdovice, 615 00 Brno b"), "a   b");
  assert.equal(stripSenderInfo("Stallerova 951/8 text"), "  text");
  assert.equal(stripSenderInfo("x\nZábrdovice\ny\n  Zábrdovice  \nz\nZábrdovice Třebíč"), "x\n\ny\n\nz\nZábrdovice Třebíč");
  assert.equal(stripSenderInfo("a 615 00 Brno b 61500 Brno c"), "a   b   c");
  assert.equal(stripSenderInfo("Sídlo společnosti: Brno\nkonec"), " \nkonec");
  assert.equal(stripSenderInfo("Společnost je zapsána v Obchodním rejstříku\nkonec"), " \nkonec");
  assert.equal(stripSenderInfo("vedeném u Městského soudu v Brně, oddílu C, vložka 1\nVimperk, Čp. 1"), " \nVimperk, Čp. 1");
  assert.equal(stripSenderInfo("vedeném u Krajského soudu v Brně\nx"), " \nx");
  assert.equal(stripSenderInfo(null), "");
  assert.equal(stripSenderInfo("Brno, Lesní 5"), "Brno, Lesní 5");
});

test("mutace noticeKind: elektřina, zrušení, plyn, voda, vyloučené", () => {
  const k = noticeKind;
  assert.equal(k("EG.D - přerušení elektřiny"), "el");
  assert.equal(k("Výpadek proudu vypnutí"), "el");
  assert.equal(k("Zrušení přerušení dodávky el. energie"), "zruseni");
  assert.equal(k("Zrušená odstávka elektřiny"), "zruseni");
  assert.equal(k("Elektřina příjemná"), null); // bez přerušení
  assert.equal(k("Plánované přerušení dodávky"), null); // bez elektřiny
  assert.equal(k("Ořez dřevin, odstávka elektřiny"), null);
  assert.equal(k("Kolaudace - přerušení elektřiny"), null);
  assert.equal(k("Dražba elektřina přerušení"), null);
  assert.equal(k("Přerušení dodávky elektrické energie - věcné břemeno"), null);
  assert.equal(k("Přerušení dodávky GasNet plyn"), "plyn");
  assert.equal(k("Omezení dodávky plynu"), "plyn");
  assert.equal(k("Plyn bez slova"), null);
  assert.equal(k("Přerušení dodávky vody v Sušici"), "voda");
  assert.equal(k("Odstávka pitné vody"), "voda");
  assert.equal(k("Přerušení vody"), "voda");
  assert.equal(k("Odstávka teplé vody"), null);
  assert.equal(k("Přerušení dodávky tepla a vody"), null);
  assert.equal(k(null), null);
  assert.equal(k(""), null);
});

test("mutace validateNotice: čísla, páry cp/co, evidenční, ulice, rozsahy, termíny", () => {
  const text = `Oznámení
Odstávka číslo: 260500030
Dne 5. 2. 2027 od 8:00 do 5. 2. 2027 12:00
Vypnutá oblast: část ulice Dukelská od č.p. 704/8 po konec ulice
Vypnuté adresy:
Třeboň, Třeboň II, Lesní, Čp. 1122
Třeboň, Třeboň II, Lesní, Čp./Čo. 2558/68
Vimperk, Bořanovice, Moravská: č. p. 870
Doudleby, Če. 5, 7
Okres Jindřichův Hradec
`;
  const base = { distributor: "egd", cislo: "2605 00030", od: "2027-02-05T08:00", do: "2027-02-05T12:00" };
  const V = (x, t = text, ti = "", bt = null) => validateNotice({ ...base, ...x }, t, ti, bt);
  const head = { distributor: "egd", id: "260500030", start: "2027-02-05T08:00", end: "2027-02-05T12:00" };
  const tre = { obec: "Třeboň", cast_obce: "Třeboň II", ulice: "ul. Lesní" };
  // různý počet cp a co: nespárují se
  assert.deepEqual(V({ mista: [{ ...tre, okres: "Jindřichův Hradec", cisla_popisna: ["1122", "2558"], cisla_orientacni: ["68"] }], popis_oblasti: "část ulice Dukelská od č.p. 704/8 po konec ulice" }), {
    ...head,
    towns: ["Třeboň"],
    okresy: { Třeboň: "Jindřichův Hradec" },
    area: "část ulice Dukelská od č.p. 704/8 po konec ulice",
    addresses: [
      { obec: "Třeboň", s: "Lesní", c: "Třeboň II", cp: "1122" },
      { obec: "Třeboň", s: "Lesní", c: "Třeboň II", cp: "2558" },
      { obec: "Třeboň", s: "Lesní", c: "Třeboň II", co: "68" },
    ],
  });
  // spárované „2558/68“ = jedna adresa
  assert.deepEqual(V({ mista: [{ ...tre, cisla_popisna: ["2558"], cisla_orientacni: ["68"] }] }).addresses, [{ obec: "Třeboň", s: "Lesní", c: "Třeboň II", cp: "2558", co: "68" }]);
  // cp 1122 + co 68 bez shody „1122/68“ v textu zůstanou dvě adresy
  assert.deepEqual(V({ mista: [{ ...tre, cisla_popisna: ["1122"], cisla_orientacni: ["68"] }] }).addresses.map((a) => [a.cp, a.co]), [["1122", undefined], [undefined, "68"]]);
  // orientační číslo bez ulice se zahazuje
  assert.deepEqual(V({ mista: [{ obec: "Třeboň", cisla_orientacni: ["68"], cisla_popisna: ["1122"] }] }).addresses, [{ obec: "Třeboň", s: null, cp: "1122" }]);
  // část obce v poli ulice
  assert.deepEqual(V({ mista: [{ obec: "Vimperk", cast_obce: "Moravská", cisla_popisna: ["870"] }] }).addresses, [{ obec: "Vimperk", s: "Moravská", cp: "870" }]);
  // evidenční: jen čísla s „Če.“ v textu, vymyšlená a nuly pryč
  assert.deepEqual(V({ mista: [{ obec: "Doudleby", cisla_evidencni: ["5", "7", "99"], cisla_popisna: ["0", "00"] }] }).addresses, [{ obec: "Doudleby", s: null, ce: "5" }, { obec: "Doudleby", s: null, ce: "7" }]);
  // celá ulice
  assert.deepEqual(V({ mista: [{ obec: "Doudleby", ulice: "Lesní" }] }).addresses, [{ obec: "Doudleby", s: "Lesní", cp: null }]);
  assert.deepEqual(V({ mista: [{ obec: "Doudleby", ulice: "Vymyšlená" }] }).addresses, []); // ulice mimo text, bez čísel
  // rozsah: krajní čísla musí být v textu
  assert.deepEqual(V({ mista: [{ obec: "Doudleby", ulice: "Lesní", cisla_orientacni: ["4-6"] }] }).addresses, [{ obec: "Doudleby", s: "Lesní", cp: null }]);
  const rng = V({ mista: [{ obec: "Doudleby", ulice: "Lesní", cisla_orientacni: ["1122-1124", "1122-9999"] }] }, text + " 1124");
  assert.deepEqual(rng.addresses.map((a) => a.co), ["1122", "1123", "1124"]);
  // město z titulku, město desky, obec mimo text
  assert.deepEqual(V({ mista: [{ obec: "Praha", cisla_popisna: ["5"] }] }, text, "Oznámení Praha").towns, ["Praha"]);
  assert.deepEqual(V({ mista: [{ obec: "Praha", cisla_popisna: ["5"] }] }, text, "", "Praha").towns, ["Praha"]);
  assert.deepEqual(V({ mista: [{ obec: "Praha", cisla_popisna: ["5"] }] }).towns, []);
  assert.deepEqual(V({ mista: [{ obec: "Třebíč", ulice: "Dukelská", cisla_popisna: ["704"] }] }, text, "", "Třebíč").addresses, [{ obec: "Třebíč", s: "Dukelská", cp: "704" }]);
  // část obce shodná s obcí, městská část a okres jen z textu
  const dd = V({ mista: [{ obec: "Doudleby", mestska_cast: "Praha 4", okres: "Okres Jindřichův", cast_obce: "Doudleby", cisla_popisna: ["5"] }] });
  assert.deepEqual([dd.okresy, dd.addresses], [{ Doudleby: "Okres Jindřichův" }, [{ obec: "Doudleby", s: null, cp: "5" }]]);
  // prohozená obec a část obce
  assert.deepEqual(V({ mista: [{ obec: "Bořanovice", ulice: "Vimperk", cisla_popisna: ["870"] }] }).addresses, [{ obec: "Vimperk", s: null, c: "Bořanovice", cp: "870" }]);
  assert.deepEqual(V({ mista: null }).addresses, []);
  assert.deepEqual(V({ mista: [null] }).addresses, []);
  // termíny a id
  assert.equal(V({ do: null, mista: [] }).end, "2027-02-05T23:59");
  assert.equal(V({ do: "2027-02-05T07:59", mista: [] }), null);
  assert.equal(V({ do: "2027-02-05T08:00", mista: [] }).end, "2027-02-05T08:00");
  assert.equal(V({ do: "2027-02-05", mista: [] }).end, "2027-02-05T23:59");
  assert.equal(V({ od: "2027-02-05T08:00:00", mista: [] }), null);
  assert.equal(V({ od: null, mista: [] }), null);
  assert.equal(V({ od: "2027-02-06T08:00", do: "2027-02-06T09:00", mista: [] }), null); // den není v textu
  assert.equal(V({ od: "2027-02-15T08:00", do: "2027-02-15T09:00", mista: [] }, "x 15.2.2027 260500030").start, "2027-02-15T08:00");
  assert.equal(V({ do: null, mista: [] }, "x 25.2.2027 260500030"), null); // „25.2.“ není 5. 2.
  assert.equal(V({ od: "2027-02-05T08:00", do: null, mista: [] }, "x 05.02.2027 260500030").id, "260500030");
  assert.equal(V({ cislo: "26050", mista: [] }, text.replace("260500030", "26050")), null); // krátké číslo
  assert.equal(V({ cislo: 260500030, mista: [] }), null);
  assert.equal(V({ cislo: "260500031", mista: [] }), null); // číslo není v textu
  assert.equal(validateNotice(null, text), null);
  assert.equal(validateNotice("x", text), null);
  // distributor a zrušení
  assert.deepEqual([V({ distributor: "pre", zruseno: true, mista: [] }).distributor, V({ distributor: "pre", zruseno: true, mista: [] }).zruseno], ["pre", true]);
  assert.equal("zruseno" in V({ zruseno: "true", mista: [] }), false);
  assert.equal(V({ distributor: "cez", mista: [] }).distributor, "cezd");
  assert.equal(V({ distributor: "x", mista: [] }).distributor, "cezd");
  assert.equal(V({ distributor: "x", mista: [] }, text + "\nEG.D, s.r.o.").distributor, "egd");
  // popis oblasti: jen v textu, jen egd, ne „Viz“
  assert.equal(V({ popis_oblasti: "část ulice Dukelská od č.p. 704/8 po konec ulice", mista: [] }).area, "část ulice Dukelská od č.p. 704/8 po konec ulice");
  assert.equal("area" in V({ popis_oblasti: "Viz seznam v příloze, část ulice Dukelská", mista: [] }), false);
  assert.equal("area" in V({ popis_oblasti: "část ulice Dukelská od č.p. 704/8 po konec ulice", distributor: "cez", mista: [] }), false);
  assert.equal("area" in V({ popis_oblasti: "Úplně vymyšlený popis oblasti jinde", mista: [] }), false);
});

test("mutace města: 6. pád -> 1. pád, bez diakritiky, kód obce, voda z titulku", () => {
  for (const [w, n] of [["Sušici", "Sušice"], ["Sušice", "Sušice"], ["Ostravě", "Ostrava"], ["Plané", "Planá"], ["Sněžném", "Sněžné"], ["Kolíně", "Kolín"], [" Sušici ", "Sušice"]]) assert.equal(townFromLocative(w), n, w);
  for (const w of ["Nikde", "", null]) assert.equal(townFromLocative(w), null, String(w));
  assert.equal(canonTown("Prestice"), "Přeštice");
  assert.equal(canonTown(" PŘEŠTICE "), "Přeštice");
  assert.equal(canonTown("Nikde"), null);
  assert.equal(canonTown(null), null);
  assert.equal(cezTownCode("Ústí nad Labem"), 554804);
  assert.equal(cezTownCode("Nikde"), null);
  assert.deepEqual(parseWaterTitle("Oznámení – o přerušení dodávky vody, v Sušici, místní část Červené Dvorce a Volšovy, dne 8.12.2026, od 9:00 hod. do 12:00 hod."), { start: "2026-12-08T09:00", end: "2026-12-08T12:00", obec: "Sušice", part: "Červené Dvorce a Volšovy" });
  assert.deepEqual(parseWaterTitle("Oznámení o přerušení dodávky vody, v Sušici, místní část Rejštejn, dne 4.1.2027, od 7:30 do 12:00"), { start: "2027-01-04T07:30", end: "2027-01-04T12:00", obec: "Sušice", part: "Rejštejn" });
  assert.equal(parseWaterTitle("Přerušení dodávky vody v Nikde dne 3.1.2027 od 8:00 do 14:00"), null);
  assert.equal(parseWaterTitle(null), null);
});

test("mutace města: dvojznačné názvy se nepřiřadí (Broumov, Kralovice/Královice)", () => {
  assert.equal(cezTownCode("Broumov"), null); // dvě obce stejného jména s různým kódem
  assert.equal(cezTownCode("Kladno"), null);
  assert.equal(canonTown("Kralovice"), null); // bez diakritiky pasuje Kralovice i Královice
  assert.equal(canonTown("Citov"), null);
  assert.equal(canonTown("Luka"), null);
});

test("mutace voda z titulku: obec jen z prvního slova, část obce bez okrajových mezer", () => {
  const w = parseWaterTitle("Přerušení dodávky vody, v Sušici u Plzně, místní část Rejštejn  , dne 4.1.2027, od 7:30 do 12:00");
  assert.deepEqual(w, { start: "2027-01-04T07:30", end: "2027-01-04T12:00", obec: "Sušice", part: "Rejštejn" });
});

test("mutace ČEZ/EG.D: jediná část řádku, kat. území, zalomená čísla přes prázdný řádek a svislá písmena", () => {
  assert.deepEqual(parseEgdNotice(egd("260500040", ["Čp. 12", "Doudleby, Čp. 13"]))[0].addresses, [{ obec: "Doudleby", c: null, s: null, cp: "13" }]);
  const n = parseCezNotice(cez("Pardubice (okres Pardubice )\nAlešova: č. p. 1,\n\n2,\nZ\n3,\n4\nkat. území Krč: č. p. 9\nBěžná: č. o. 5; zbytek; č. p. 6"));
  assert.deepEqual(n.okresy, { Pardubice: "Pardubice" });
  assert.deepEqual(n.addresses.map((a) => `${a.s} ${a.cp || a.co}`), ["Alešova 1", "Alešova 2", "Alešova 3", "Alešova 4", "Běžná 5", "Běžná 6"]);
  // jednociferné datum a čas slepené s textem
  assert.equal(cleanPdfText("dne 4.1.20278:00"), "dne 4.1.2027 8:00");
});

test("mutace validateNotice: krátké názvy, okrajové mezery, velikost písmen, obec desky se nepřepíše", () => {
  const text = "Odstávka číslo: 260500050\nDne 5. 2. 2027 od 8:00 do 5. 2. 2027 12:00\nVypnuté adresy:\nAš, Čp. 12A\nTřeboň, Třeboň II, Lesní, Čp. 5\nDoudleby, Če. 7a\nOkres Jindřichův Hradec\n";
  const V = (m, over = {}, ti = "", bt = null) => validateNotice({ distributor: "egd", cislo: "260500050", od: "2027-02-05T08:00", do: "2027-02-05T12:00", mista: [m], ...over }, text, ti, bt);
  assert.deepEqual(V({ obec: "Třeboň", ulice: "ul.Lesní", cisla_popisna: ["5"] }).addresses, [{ obec: "Třeboň", s: "Lesní", cp: "5" }]);
  assert.deepEqual(V({ obec: "Aš", cisla_popisna: ["12a"] }).addresses, [{ obec: "Aš", s: null, cp: "12a" }]); // dvoupísmenná obec, písmeno v textu velké
  assert.deepEqual(V({ obec: "Aš", cisla_popisna: ["12A"] }).addresses, [{ obec: "Aš", s: null, cp: "12A" }]);
  assert.deepEqual(V({ obec: "Doudleby", cisla_evidencni: ["7A"] }).addresses, [{ obec: "Doudleby", s: null, ce: "7A" }]);
  assert.deepEqual(V({ obec: "Doudleby", cisla_evidencni: ["7a"] }).addresses, [{ obec: "Doudleby", s: null, ce: "7a" }]);
  assert.deepEqual(V({ obec: "Třeboni", cisla_popisna: ["5"] }).towns, ["Třeboni"]); // 6. pád ~ kmen
  assert.deepEqual(V({ obec: "X", cisla_popisna: ["5"] }, {}, "X marks").towns, []); // jednopísmenná obec není shoda
  assert.deepEqual(V({ obec: "Třeboň", ulice: "Q", cisla_popisna: ["5"] }).addresses, [{ obec: "Třeboň", s: null, cp: "5" }]);
  assert.deepEqual(V({ obec: "Třeboň", ulice: "Lesný", cisla_popisna: ["5"] }).addresses, [{ obec: "Třeboň", s: null, cp: "5" }]); // 5 znaků: bez kmene
  // okrajové mezery se ořežou, okres a městská část mimo text nejdou dál
  const p = V({ obec: "Třeboň", okres: " Jindřichův Hradec ", mestska_cast: " Třeboň II ", cast_obce: " Třeboň II ", ulice: "ul. Lesní ", cisla_popisna: ["5"] });
  assert.deepEqual(p.okresy, { Třeboň: "Jindřichův Hradec" });
  assert.deepEqual(p.addresses, [{ obec: "Třeboň", s: "Lesní", c: "Třeboň II", m: "Třeboň II", cp: "5" }]);
  assert.equal("okresy" in V({ obec: "Třeboň", okres: "Neexistující okres", cisla_popisna: ["5"] }), false);
  // obec je v textu – obec desky ji nepřepíše, i když je ulice v textu
  assert.deepEqual(V({ obec: "Třeboň", ulice: "Lesní", cisla_popisna: ["5"] }, {}, "", "Praha").towns, ["Třeboň"]);
  // popis oblasti: ořezaný, a krátký (≤ 5 znaků) se nepoužije
  const t2 = "Odstávka číslo: 260500050\nDne 5. 2. 2027 od 8:00 do 5. 2. 2027 12:00\nLesní ulice a okolí\n";
  const A = (po) => validateNotice({ distributor: "egd", cislo: "260500050", od: "2027-02-05T08:00", do: "2027-02-05T12:00", popis_oblasti: po, mista: [] }, t2);
  assert.equal(A("  Lesní ulice a okolí \n").area, "Lesní ulice a okolí");
  assert.equal("area" in A("Lesní"), false);
  assert.equal("area" in A("  Lesn  "), false);
});

test("mutace EG.D/ČEZ: tvary bez mezer a s více mezerami (Čp.12, A,Čp. 1, č.p. 5), čas s novými řádky", () => {
  const [n] = parseEgdNotice(egd("260500060", ["A,Čp.12", "B ,  Če.5", "C,Č.p.14", "D , Čp.  7", "E,Čp./Čo.5/6", "F,Čp. /Čo. 8 / 9"]));
  assert.deepEqual(n.addresses, [
    { obec: "A", c: null, s: null, cp: "12" },
    { obec: "B", c: null, s: null, ce: "5" },
    { obec: "C", c: null, s: null, cp: "14" },
    { obec: "D", c: null, s: null, cp: "7" },
    { obec: "E", c: null, s: null, cp: "5", co: "6" },
    { obec: "F", c: null, s: null, cp: "8", co: "9" },
  ]);
  // číslo odstávky a termín EG.D s odřádkováním místo mezer
  assert.deepEqual(parseEgdNotice("Odstávka číslo:\n260500061\nDne\n3.1.2027\nod\n8:00\ndo\n3.1.2027\n9:00\nVypnuté adresy:\nA, Čp. 1").map((x) => [x.id, x.start, x.end]), [["260500061", "2027-01-03T08:00", "2027-01-03T09:00"]]);
  const c = parseCezNotice("UPOZORNĚNÍ\nna odstávku elektřiny\nč. 110061133264\ndne\n9. 12. 2026\nod\n7:30\ndo\n14:30\nzahrnuje tyto lokality:\nX (okres Y)\nSlezská:č. o. 8;č.p. 5\nč.p. 6\nUPOZORNĚNÍ");
  assert.deepEqual([c.id, c.start, c.end], ["110061133264", "2026-12-09T07:30", "2026-12-09T14:30"]);
  assert.deepEqual(c.addresses.map((a) => `${a.s} ${a.cp || a.co}`), ["Slezská 8", "Slezská 5", "null 6"]);
  // slepená cizí ulice za číslicemi s rozsahem a mezerami, poznámka za číslem se nezapočítá
  const g = parseCezNotice(cez("X (okres Y)\nHakenova: č. p. 1 - 3, 5 nám. T.G.Masaryka: č. p. 4\nPolní: č. p. 5 bis, 7"));
  assert.deepEqual(g.addresses.map((a) => `${a.s} ${a.cp}`), ["Hakenova 1", "Hakenova 2", "Hakenova 3", "Hakenova 5", "Polní 7"]);
  assert.equal(stripSenderInfo("a Stallerova  951/8,Zábrdovice,615 00 Brno b"), "a   b");
});

test("mutace validateScan: hranice data, okrajové mezery, prázdné hodnoty", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const board = "https://ostrava.cz/deska.json";
  const x = { distributor: "egd", cislo: "260500070", od: "2026-12-10T08:00", do: "2026-12-10T16:00", mista: [{ obec: "Ostrava", cisla_popisna: ["5"] }] };
  assert.equal(validateScan(x, "", board, now), null); // přesně 14 dní zpět = už ne
  assert.equal(validateScan(x, "", board, new Date("2026-12-24T11:59:00Z")).start, "2026-12-10T08:00");
  const far = { ...x, od: "2027-04-22T08:00", do: "2027-04-22T09:00" };
  assert.equal(validateScan(far, "", board, new Date("2026-12-23T12:00:00Z")), null); // přesně 120 dní dopředu = už ne
  assert.equal(validateScan(far, "", board, new Date("2026-12-23T12:01:00Z")).start, "2027-04-22T08:00");
  const ok = new Date("2026-12-11T12:00:00Z");
  const p = { obec: "Ostrava", okres: " Ostrava-město ", mestska_cast: " Poruba ", cast_obce: " Pustkovec ", ulice: "ul. Ludmilina ", cisla_popisna: [" 5 "], cisla_orientacni: ["7"] };
  assert.deepEqual(validateScan({ ...x, mista: [p] }, "", board, ok), {
    distributor: "egd", id: "260500070", start: "2026-12-10T08:00", end: "2026-12-10T16:00", towns: ["Ostrava"], okresy: { Ostrava: "Ostrava-město" },
    addresses: [{ obec: "Ostrava", s: "Ludmilina", c: "Pustkovec", m: "Poruba", cp: "5" }, { obec: "Ostrava", s: "Ludmilina", c: "Pustkovec", m: "Poruba", co: "7" }],
  });
  const blank = validateScan({ ...x, mista: [{ obec: "Ostrava", okres: "  ", mestska_cast: "   ", ulice: "  ", cisla_popisna: ["0", "x", "5 - 6"], cisla_evidencni: ["7a"] }] }, "", board, ok);
  assert.equal("okresy" in blank, false);
  assert.deepEqual(blank.addresses, [{ obec: "Ostrava", s: null, cp: "5" }, { obec: "Ostrava", s: null, cp: "6" }, { obec: "Ostrava", s: null, ce: "7a" }]);
  assert.deepEqual(validateScan({ ...x, mista: [{ obec: "Ostrava", ulice: "Lesní" }] }, "", board, ok).addresses, [{ obec: "Ostrava", s: "Lesní", cp: null }]);
  assert.equal(validateScan({ ...x, mista: [{ obec: "Brno", cisla_popisna: ["5"] }] }, "", board, ok), null);
});

test("mutace noticeViaPdf: stavy odpovědi SubQ a tvar požadavku", async () => {
  const buf = new Uint8Array([37, 80, 68, 70, 45]).buffer;
  const env = { SUBQ_API_KEY: "klíč" };
  const now = new Date("2026-12-11T12:00:00Z");
  const run = (status, body, e = env) => {
    const calls = [];
    return noticeViaPdf(e, { title: "Oznámení Ostrava 10.12.2026", buf, board: "https://ostrava.cz/d.json", now, fetchImpl: async (url, init) => (calls.push([url, init]), new Response(typeof body === "string" ? body : JSON.stringify(body), { status })) }).then((r) => ({ r, calls }));
  };
  assert.deepEqual((await run(429, {})).r, { transient: true, error: "SubQ 429" });
  assert.deepEqual((await run(500, {})).r, { transient: true, error: "SubQ 500" });
  assert.deepEqual((await run(503, {})).r, { transient: true, error: "SubQ 503" });
  assert.deepEqual((await run(499, {})).r, { error: "SubQ 499" });
  assert.deepEqual((await run(400, { error: { code: "bad" } })).r, { error: "SubQ 400 bad" });
  assert.deepEqual((await run(200, { choices: [{ finish_reason: "length", message: { content: "" } }] })).r, { transient: true, error: "SubQ bez odpovědi (length)" });
  assert.deepEqual((await run(200, { choices: [{ finish_reason: "stop", message: { content: null } }] })).r, { transient: false, error: "SubQ bez odpovědi (stop)" });
  assert.deepEqual((await run(200, {})).r, { transient: false, error: "SubQ bez odpovědi (?)" });
  assert.deepEqual((await run(200, { choices: [{ message: { content: "není json" } }] })).r, { error: "SubQ: nečitelný JSON" });
  assert.deepEqual((await run(200, { choices: [{ message: { content: JSON.stringify({ distributor: "egd", cislo: "1" }) } }] })).r, { error: "SubQ: neprošlo kontrolou" });
  const good = { distributor: "egd", cislo: "260500070", od: "2026-12-10T08:00", do: "2026-12-10T16:00", mista: [{ obec: "Ostrava", cisla_popisna: ["5"] }] };
  const { r, calls } = await run(200, { choices: [{ message: { content: "Tady je JSON: " + JSON.stringify(good) + " hotovo" } }] });
  assert.deepEqual(r.v.addresses, [{ obec: "Ostrava", s: null, cp: "5" }]);
  const [url, init] = calls[0];
  assert.equal(url, "https://api.subq.ai/v1/chat/completions");
  assert.equal(init.headers.Authorization, "Bearer klíč");
  const body = JSON.parse(init.body);
  assert.equal(body.model, "subq-savant-1.4");
  assert.match(body.messages[1].content[1].file.file_data, /^data:application\/pdf;base64,JVBERi0=$/);
  assert.equal(JSON.parse((await run(200, {}, { ...env, SUBQ_MODEL: "jiny-model" })).calls[0][1].body).model, "jiny-model");
});

test("mutace noticeViaLlm: OpenRouter jen s klíčem i modelem, jinak Workers AI", async () => {
  const text = "Odstávka číslo: 260500080\nDne 5. 2. 2027 od 8:00 do 5. 2. 2027 12:00\nVypnuté adresy:\nDoudleby, Čp. 5\n";
  const out = JSON.stringify({ distributor: "egd", cislo: "260500080", od: "2027-02-05T08:00", do: "2027-02-05T12:00", mista: [{ obec: "Doudleby", cisla_popisna: ["5"] }] });
  const orig = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = async () => (fetched++, new Response("{}", { status: 503 }));
  try {
    const ai = (shape) => ({ run: async () => shape(out) });
    for (const shape of [(o) => ({ response: o }), (o) => o, (o) => ({ choices: [{ message: { content: o } }] })]) {
      const v = await noticeViaLlm({ AI: ai(shape), OPENROUTER_API_KEY: "k" }, "t", text);
      assert.deepEqual(v.addresses, [{ obec: "Doudleby", s: null, cp: "5" }]);
    }
    assert.equal(fetched, 0); // klíč bez NOTICE_MODEL
    await noticeViaLlm({ AI: ai((o) => ({ response: o })), NOTICE_MODEL: "m" }, "t", text);
    assert.equal(fetched, 0); // model bez klíče
    assert.equal((await noticeViaLlm({ AI: ai((o) => ({ response: o })), OPENROUTER_API_KEY: "k", NOTICE_MODEL: "m" }, "t", text)).id, "260500080");
    assert.equal(fetched, 1); // OpenRouter se zkusil, při 503 spadl na Workers AI
  } finally {
    globalThis.fetch = orig;
  }
});

test("mutace boardNotices: jen odkazy http(s), PDF má přednost, vyvěšení bez nul", () => {
  const now = new Date("2026-12-10T10:00:00Z");
  const T = "EG.D - přerušení elektřiny";
  const mk = (extra) => ({ název: { cs: T }, vyvěšení: { datum: "2026-12-01" }, ...extra });
  const r = boardNotices({ informace: [
    mk({ dokument: [{ url: "ftp://x/a.pdf" }, { url: 5 }, { url: "https://x/a.docx" }, { url: "https://x/b.pdf?x=1" }] }),
    mk({ dokument: [{ url: "ftp://x/a.pdf" }], url: "https://x/c.pdf" }),
    mk({ dokument: [{ url: "mailto:a@b.cz" }] }),
    mk({ dokument: [{ url: "https://x/d.html" }] }),
    { název: { cs: T }, vyvěšení: { datum: "2026-11-10" }, dokument: [{ url: "https://x/e.pdf" }] }, // přesně 30 dní
    { název: { cs: T }, vyvěšení: { datum: "2026-11-9" }, dokument: [{ url: "https://x/f.pdf" }] }, // starší
    { název: { cs: T }, vyvěšení: { datum: "2026-12-9" }, dokument: [{ url: "https://x/g.pdf" }] },
    { název: { cs: T }, dokument: [{ url: "https://x/h.pdf" }] },
    null,
  ] }, now);
  assert.deepEqual(r.map((n) => n.url), ["https://x/b.pdf?x=1", "https://x/c.pdf", "https://x/d.html", "https://x/e.pdf", "https://x/g.pdf"]);
  assert.deepEqual(r[4], { url: "https://x/g.pdf", title: T, vyveseno: "2026-12-09", kind: "el" });
  assert.deepEqual(boardNotices(null, now), []);
});
