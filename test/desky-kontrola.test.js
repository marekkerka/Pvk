import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEgdNotice, parseCezNotice, parseNotice, cleanPdfText, noticeInput, validateNotice } from "../src/desky.js";

// Kontrola dat úředních desek 29. 12. – tvary řádků jsou z reálných PDF EG.D a ČEZ (Doudleby, Jílovice, Tábor, Troubsko, Silůvky, Most-Rudolice…).
const egd = (id, lines) => `Oznámení o přerušení dodávky elektrické energie\nOdstávka číslo: ${id}\nDne\n14.01.2027 od 08:00 do 14.01.2027 13:00\nVypnutá oblast:\nJílovice - část\nVypnuté adresy:\n${lines.join("\n")}\nEG.D, s.r.o., jako provozovatel distribuční soustavy`;

test("kontrola: EG.D řádek „Obec, Čp. N“ bez části obce se nezahazuje", () => {
  const [n] = parseEgdNotice(egd("260565914", ["Doudleby, Čp. 12", "Doudleby, Čp. 14", "Doudleby, Parcela 1001/18"]));
  assert.deepEqual(n.addresses, [
    { obec: "Doudleby", c: null, s: null, cp: "12" },
    { obec: "Doudleby", c: null, s: null, cp: "14" },
  ]);
  // šablona s částí obce zůstává
  assert.deepEqual(parseEgdNotice(egd("260565914", ["Tábor, Horky, Čp. 3"]))[0].addresses, [{ obec: "Tábor", c: "Horky", s: null, cp: "3" }]);
});

test("kontrola: EG.D „Če. N“ je evidenční číslo", () => {
  const [n] = parseEgdNotice(egd("260565744", ["Ostrolovský Újezd, Če. 1", "Ostrolovský Újezd, Čp. 5", "Tábor, Čelkovice, Souhradí, Če. 46"]));
  assert.deepEqual(n.addresses, [
    { obec: "Ostrolovský Újezd", c: null, s: null, ce: "1" },
    { obec: "Ostrolovský Újezd", c: null, s: null, cp: "5" },
    { obec: "Tábor", c: "Čelkovice", s: "Souhradí", ce: "46" },
  ]);
});

test("kontrola: EG.D „Čp./Čo. 185/5“ je jedna adresa {cp, co}", () => {
  const [n] = parseEgdNotice(egd("260563192", ["Troubsko, Vyšehrad, Čp./Čo. 185/5", "Troubsko, Vyšehrad, Čp./Čo. 188/19", "Tábor, Horky, K Lesíkům, Čp./Čo. 131/ch", "Římov, Dolní Stropnice, Čp./Čo. 0/0246"]));
  assert.deepEqual(n.addresses, [
    { obec: "Troubsko", c: "Vyšehrad", s: null, cp: "185", co: "5" },
    { obec: "Troubsko", c: "Vyšehrad", s: null, cp: "188", co: "19" },
    { obec: "Tábor", c: "Horky", s: "K Lesíkům", cp: "131" }, // „ch“ = chata, orientační číslo není
  ]);
});

test("kontrola: „Čp. 0“ bez ulice nevytvoří prázdnou adresu, celá ulice zůstává", () => {
  const [n] = parseEgdNotice(egd("260545254", ["Vimperk, Bořanovice, Čp. 0", "Vimperk, Bořanovice, Čp. 33", "Třeboň, Třeboň II, Lesní, Čp. 0"]));
  assert.deepEqual(n.addresses, [
    { obec: "Vimperk", c: "Bořanovice", s: null, cp: "33" },
    { obec: "Třeboň", c: "Třeboň II", s: "Lesní", cp: null }, // celá ulice
  ]);
  assert.ok(n.addresses.every((a) => a.s || a.cp || a.co || a.ce));
});

test("kontrola: slepené datum z gs/toMarkdown („14.01.2027od 08:00 do 14.01.202713:00“) se rozdělí", () => {
  const text = "Odstávka číslo: 260565944\n Dne \n 14.01.2027od 08:00 do 14.01.202713:00\n Vypnutá oblast:\n Jílovice - část\n Vypnuté adresy:\n Jílovice, Če. 11\n Jílovice, Čp. 102\n";
  const [n] = parseNotice(text);
  assert.deepEqual([n.id, n.start, n.end, n.addresses.length], ["260565944", "2027-01-14T08:00", "2027-01-14T13:00", 2]);
});

test("kontrola: noticeInput zahazuje řádky Parcela a čísla stránek, adresy zůstanou", () => {
  const lines = ["Jílovice, Parcela 1001/18", "Jílovice, Parcela 1352", " 2 / 7", "3 / 7", "Jílovice, Če. 11", "Jílovice, Čp. 102"];
  const out = noticeInput("t", `Odstávka číslo: 260565944\n${lines.join("\n")}`);
  assert.doesNotMatch(out, /Parcela|\d \/ \d/);
  assert.match(out, /Jílovice, Če\. 11\nJílovice, Čp\. 102/);
  // 38 parcel by dříve vyčerpalo limit 3 500 znaků
  const many = Array.from({ length: 300 }, (_, i) => `Jílovice, Parcela ${i}/1`).join("\n") + "\nJílovice, Čp. 9999";
  assert.match(noticeInput("t", many), /Čp\. 9999/);
});

const cez = (body) => `UPOZORNĚNÍ na odstávku elektřiny č. 110061133264\ndne 14. 1. 2027 od 7:30 do 15:30 hodin\nPlánovaná odstávka zahrnuje tyto lokality:\n${body}\nUPOZORNĚNÍ\n`;

test("kontrola: ČEZ – ulice se zkratkou malým písmenem se po slepení rozdělí (nám., nábř., tř., sídl.)", () => {
  const glued = "Most (okres Most)\nčást obce Rudolice\nKe Špičáku: č. ev. 6, 82383nám. Svobody: č. p. 4, 6\nHakenova: č. p. 1, 3Poděbrady 12nábř. Svazu: č. o. 5\nNádražní: č. o. 7tř. Míru: č. p. 9\n";
  assert.match(cleanPdfText(glued), /82383\nnám\. Svobody: č\. p\. 4, 6/);
  const n = parseCezNotice(cleanPdfText(cez(glued)));
  const at = (s) => n.addresses.filter((a) => a.s === s).map((a) => a.cp || a.co || `e${a.ce}`);
  assert.deepEqual(at("nám. Svobody"), ["4", "6"]);
  assert.deepEqual(at("Ke Špičáku"), ["e6", "e82383"]);
  assert.deepEqual(at("nábř. Svazu"), ["5"]);
  assert.deepEqual(at("tř. Míru"), ["9"]);
  assert.deepEqual(at("Nádražní"), ["7"]);
  assert.ok(!n.addresses.some((a) => /:/.test(a.s)));
});

test("kontrola: ČEZ – číslice „n“ z „nám.“ se nepohltí a čísla cizí ulice se nepřiřadí předchozí", () => {
  const t = cleanPdfText(cez("Poděbrady (okres Nymburk)\nHakenova: č. p. 1, 32383nám. T.G.Masaryka: č. p. 4, 6\n"));
  const n = parseCezNotice(t);
  assert.deepEqual(n.addresses.filter((a) => a.s === "Hakenova").map((a) => a.cp), ["1", "32383"]); // číslo patří Hakenově, ulice začíná až „nám.“
  assert.deepEqual(n.addresses.filter((a) => a.s === "nám. T.G.Masaryka").map((a) => a.cp), ["4", "6"]);
  // i bez cleanPdfText (slepený segment) se čísla za dvojtečkou cizí ulici nepřiřadí
  const raw = parseCezNotice(cez("Poděbrady (okres Nymburk)\nHakenova: č. p. 1, 3 nám. T.G.Masaryka: č. p. 4, 6\n"));
  assert.deepEqual(raw.addresses.filter((a) => a.s === "Hakenova").map((a) => a.cp), ["1", "3"]);
});

test("kontrola: validateNotice – evidenční číslo musí mít v textu „č. ev.“/„Če.“, jinak je popisné (Silůvky)", () => {
  const text = "Odstávka číslo: 260556452\nDne 12.01.2027 od 08:00 do 12.01.2027 16:00\nVypnutá oblast:\nSilůvky - zahrádky Záhumenice, - Samoty č.p. 117, 157 a 178\n";
  const x = { distributor: "egd", cislo: "260556452", od: "2027-01-12T08:00", do: "2027-01-12T16:00", mista: [{ obec: "Silůvky", cisla_popisna: [], cisla_orientacni: [], cisla_evidencni: ["117", "157", "178"] }] };
  const v = validateNotice(x, text, "t");
  assert.deepEqual(v.addresses.map((a) => [a.cp, a.ce]), [["117", undefined], ["157", undefined], ["178", undefined]]);
  // opravdu evidenční (č. ev., č. e., Če.) zůstanou evidenční
  for (const mark of ["č. ev. 117, 157", "č. e. 117, 157", "Če. 117, 157"]) {
    const t2 = text.replace("č.p. 117, 157 a 178", mark);
    const r = validateNotice({ ...x, mista: [{ ...x.mista[0], cisla_evidencni: ["117", "157"] }] }, t2, "t");
    assert.deepEqual(r.addresses.map((a) => a.ce), ["117", "157"], mark);
  }
});

test("kontrola: validateNotice – stejný počet cp a co s „cp/co“ v textu je jedna adresa, bez shody zůstanou dvě", () => {
  const text = "Odstávka číslo: 260563192\nDne 13.01.2027 od 08:00 do 13.01.2027 16:00\nVypnuté adresy:\nTroubsko, Vyšehrad, Čp./Čo. 185/5\nTroubsko, Vyšehrad, Čp./Čo. 188/19\n";
  const x = (cp, co) => ({ distributor: "egd", cislo: "260563192", od: "2027-01-13T08:00", do: "2027-01-13T16:00", mista: [{ obec: "Troubsko", cast_obce: "Vyšehrad", ulice: null, cisla_popisna: cp, cisla_orientacni: co }] });
  assert.deepEqual(validateNotice(x(["185", "188"], ["5", "19"]), text, "t").addresses.map((a) => [a.cp, a.co]), [["185", "5"], ["188", "19"]]);
  // nesedí „cp/co“ v textu (např. 185/19) – nespojovat
  assert.deepEqual(validateNotice(x(["185", "188"], ["19", "5"]), text, "t").addresses.map((a) => a.cp || a.co), ["185", "188"]); // orientační bez ulice nic neurčuje
});
