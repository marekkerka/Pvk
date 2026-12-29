import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseBoardJson, parseEgdNotice, parseCezNotice, parseNotice, noticeKind, boardNotices, deskyDue, refreshDesky, loadDeskyOutages, parseWaterTitle, townFromLocative } from "../src/desky.js";
import { DESKY } from "../src/desky-list.js";
import { hitsOutage } from "../src/notify.js";

const fx = (f) => readFileSync(new URL(`./fixtures/desky/${f}`, import.meta.url), "utf8");

test("desky: druh oznámení podle titulku", () => {
  assert.equal(noticeKind("EG.D - přerušení elektřiny - 11.12.2026 - část ul. Lesní"), "el");
  assert.equal(noticeKind("Oznámení o plánovaném přerušení dodávky elektrické energie č. 110061130874 dne 9.12.2026"), "el");
  assert.equal(noticeKind("Oznámení o zrušení plánovaného přerušení dodávky elektrické energie č. 110061117365"), "zruseni");
  assert.equal(noticeKind("EG.D Upozornění vlastníkům na potřebu ořezu, příp. odstranění dřevin"), null);
  assert.equal(noticeKind("Rozhodnutí povolení stavby - zrychlené řízení ČEZ"), null);
  assert.equal(noticeKind("Veřejná vyhláška – územní plán"), null);
});

test("desky: EG.D – číslo, termín, oblast a adresy s č. p.", () => {
  const [n] = parseEgdNotice(fx("egd-trebon.txt"));
  assert.deepEqual([n.id, n.start, n.end], ["260540364", "2026-12-11T08:00", "2026-12-11T11:00"]);
  assert.match(n.area, /Lesní a U sv\. Petra a Pavla/);
  assert.deepEqual(n.addresses[0], { obec: "Třeboň", c: "Třeboň II", s: "Lesní", cp: "1122" });
  assert.ok(n.addresses.some((a) => a.s === "U sv. Petra a Pavla" && a.cp === null)); // „Čp. 0“
  const [v] = parseEgdNotice(fx("egd-vimperk.txt"));
  assert.deepEqual([v.id, v.start, v.end], ["260545314", "2027-01-07T08:00", "2027-01-07T16:00"]);
  assert.ok(v.addresses.every((a) => a.obec === "Vimperk" && a.c === "Bořanovice" && a.s === null)); // bez ulic, parcely vynechány
  assert.ok(v.addresses.some((a) => a.cp === "33"));
});

test("desky: ČEZ – číslo, termín, obec, část obce a č. o. s rozsahy", () => {
  const n = parseCezNotice(fx("cez-usti.txt"));
  assert.deepEqual([n.id, n.start, n.end, n.towns], ["110061131564", "2026-12-09T07:30", "2026-12-09T14:30", ["Ústí nad Labem"]]);
  assert.ok(n.addresses.some((a) => a.s === "Českých bratří" && a.co === "17a" && a.c === "Střekov"));
  assert.ok(n.addresses.some((a) => a.s === "Českých bratří" && a.co === "10")); // rozsah 4-17
  assert.ok(n.addresses.some((a) => a.s === "Kojetická" && a.co === "25"));
  const z = parseCezNotice(fx("cez-olomouc-zrusene.txt"));
  assert.equal(z.id, "110061117365");
  assert.deepEqual(z.addresses.map((a) => [a.s, a.co, a.c]), [["Na Bystřičce", "26", "Hodolany"], ["Na Bystřičce", "28", "Hodolany"]]); // svislé „ZRUŠENO“ ignorováno
  assert.equal(parseNotice(fx("egd-trebon.txt"))[0].distributor, "egd");
  assert.equal(parseNotice(fx("cez-usti.txt"))[0].distributor, "cezd");
  assert.deepEqual(parseNotice("nějaký jiný text"), []);
});

test("desky: oznámení z JSON desky a obměna desek", () => {
  const board = {
    informace: [
      { název: { cs: "EG.D - přerušení elektřiny - 11.12.2026 - část ul. Lesní" }, vyvěšení: { datum: "2026-11-26" }, dokument: [{ url: "https://obec.cz/a.pdf" }] },
      { název: { cs: "Oznámení o přerušení dodávky elektrické energie" }, vyvěšení: { datum: "2026-09-01" }, dokument: [{ url: "https://obec.cz/stare.pdf" }] },
      { název: { cs: "Záměr pronájmu" }, vyvěšení: { datum: "2026-11-26" }, dokument: [{ url: "https://obec.cz/b.pdf" }] },
    ],
  };
  assert.deepEqual(boardNotices(board, new Date("2026-12-02T10:00:00Z")).map((n) => n.url), ["https://obec.cz/a.pdf"]);
  const seen = new Set();
  for (let i = 0; i < Math.ceil(DESKY.length / 5); i++) for (const b of deskyDue(new Date(i * 600000))) seen.add(b);
  assert.equal(seen.size, DESKY.length);
});

test("desky: AI cron uloží oznámení, hlavní cron z nich udělá výpadky (bez zrušených a známých ČEZ)", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-02T10:00:00Z");
  const board = {
    informace: [
      { název: { cs: "EG.D - přerušení elektřiny - 11.12.2026 - část ul. Lesní" }, vyvěšení: { datum: "2026-11-26" }, dokument: [{ url: "https://obec.cz/egd.pdf" }] },
      { název: { cs: "Oznámení o přerušení dodávky elektrické energie č. 110061131564" }, vyvěšení: { datum: "2026-11-18" }, dokument: [{ url: "https://obec.cz/cez.pdf" }] },
      { název: { cs: "Oznámení o přerušení dodávky elektřiny" }, vyvěšení: { datum: "2026-11-20" }, dokument: [{ url: "https://obec.cz/sken.pdf" }] },
    ],
  };
  const texts = { "https://obec.cz/egd.pdf": fx("egd-trebon.txt"), "https://obec.cz/cez.pdf": fx("cez-usti.txt"), "https://obec.cz/sken.pdf": "" };
  const env = { DB: db, AI: {} };
  const r = await refreshDesky(env, { now, boards: ["https://obec.cz/deska"], fetcher: async () => JSON.stringify(board), text: async (_e, u) => texts[u] });
  assert.deepEqual([r.notices, r.new, r.parsed], [3, 3, 2]);
  const again = await refreshDesky(env, { now, boards: ["https://obec.cz/deska"], fetcher: async () => JSON.stringify(board), text: async () => assert.fail("už zpracováno") });
  assert.equal(again.new, 0);
  // neescapovaný tabulátor v řetězci (mestonachod.cz) – deska se přesto přečte
  const raw = await refreshDesky(env, { now, boards: ["https://obec.cz/deska"], fetcher: async () => JSON.stringify(board).replace("část ul.", "část\tul."), text: async () => "" });
  assert.deepEqual([raw.boardErrors, raw.notices], [0, 3]);
  let out = await loadDeskyOutages(db, { now });
  assert.deepEqual(out.map((o) => o.uid).sort(), ["cez:110061131564:554804", "egd:260540364:trebon"]); // ČEZ: uid jako z bezstavy.cz (kód obce RÚIAN)
  const egd = out.find((o) => o.provider === "egd");
  assert.deepEqual([egd.obec, egd.castObce, egd.start, egd.status], ["Třeboň", "Třeboň II", "2026-12-11T08:00", "planovana"]);
  // upozornění: dům Lesní 1122 v Třeboni ano, Lesní 1123 ne
  const sub = (plna) => ({ nazev: plna.split(",")[0], plna, lat: 49.0, lon: 14.77 });
  assert.equal(hitsOutage(egd, sub("Lesní 1122, Třeboň II, 37901 Třeboň")), true);
  assert.equal(hitsOutage(egd, sub("Lesní 1123, Třeboň II, 37901 Třeboň")), false);
  // ČEZ, které už máme z bezstavy.cz, se nezdvojí
  out = await loadDeskyOutages(db, { now, knownCezIds: new Set(["110061131564"]) });
  assert.deepEqual(out.map((o) => o.provider), ["egd"]);
  // zrušení se stejným číslem vyřadí oznámení
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('z', 'b', 'u', 't', '2026-11-30', 'zruseni', ?, NULL, ?)").bind(JSON.stringify([{ distributor: "egd", id: "260540364" }]), now.toISOString()).run();
  out = await loadDeskyOutages(db, { now });
  assert.deepEqual(out.map((o) => o.provider), ["cezd"]);
});

test("desky LLM: ověření výstupu proti textu a převod na adresy", async () => {
  const { validateNotice, noticeInput } = await import("../src/desky.js");
  const text = fx("cez-usti.txt");
  const good = {
    distributor: "cez",
    cislo: "110061131564",
    od: "2026-12-09T07:30",
    do: "2026-12-09T14:30",
    zruseno: false,
    mista: [
      { obec: "Ústí nad Labem", cast_obce: "Střekov", ulice: "Českých bratří", cisla_popisna: [], cisla_orientacni: ["2", "4-17", "17a"] },
      { obec: "Ústí nad Labem", cast_obce: "Střekov", ulice: "Vymyšlená", cisla_popisna: [], cisla_orientacni: ["5"] },
      { obec: "Praha", cast_obce: null, ulice: "Kojetická", cisla_popisna: [], cisla_orientacni: ["23"] },
    ],
  };
  const v = validateNotice(good, text);
  assert.equal(v.id, "110061131564");
  assert.equal(v.distributor, "cezd");
  assert.ok(v.addresses.some((a) => a.s === "Českých bratří" && a.co === "10" && a.c === "Střekov")); // rozsah rozvinut
  assert.ok(!v.addresses.some((a) => a.s === "Vymyšlená")); // ulice mimo text -> bez ulice
  assert.ok(!v.towns.includes("Praha")); // obec mimo text pryč
  assert.equal(validateNotice({ ...good, cislo: "999999999" }, text), null); // vymyšlené číslo
  assert.equal(validateNotice({ ...good, od: "2026-12-10T07:30" }, text), null); // den není v textu
  const inp = noticeInput("Oznámení č. 110061131564", text);
  assert.ok(inp.length < text.length && !/Registrujte/.test(inp) && /Českých bratří/.test(inp)); // bez patiček
});

test("desky: AI cron použije LLM, jen když šablona nedá adresy (a nejvýš LLM_PER_RUN)", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-02T10:00:00Z");
  // text bez řádků lokalit v šabloně (jiný tvar z převodu PDF) – parser najde jen číslo a termín
  const odd = "UPOZORNĚNÍ na odstávku elektřiny č. 110061131564\ndne 9. 12. 2026 od 7:30 do 14:30 hodin\nPlánovaná odstávka zahrnuje tyto lokality: | Ústí nad Labem (okres Ústí nad Labem) | část obce Střekov | Kojetická: č. o. 23, 25 |\nUPOZORNĚNÍ";
  const board = { informace: [{ název: { cs: "Oznámení o přerušení dodávky elektrické energie" }, vyvěšení: { datum: "2026-11-20" }, dokument: [{ url: "https://obec.cz/x.pdf" }] }] };
  let calls = 0;
  const env = {
    DB: db,
    AI: {
      run: async () => (calls++, { response: JSON.stringify({ distributor: "cez", cislo: "110061131564", od: "2026-12-09T07:30", do: "2026-12-09T14:30", zruseno: false, mista: [{ obec: "Ústí nad Labem", cast_obce: "Střekov", ulice: "Kojetická", cisla_popisna: [], cisla_orientacni: ["23", "25"] }] }) }),
    },
  };
  const r = await refreshDesky(env, { now, boards: ["b"], fetcher: async () => JSON.stringify(board), text: async () => odd });
  assert.deepEqual([r.parsed, r.llm, calls], [1, 1, 1]);
  const out = await loadDeskyOutages(db, { now });
  assert.deepEqual(out[0].addresses.map((a) => a.co), ["23", "25"]);
  assert.equal(out[0].obec, "Ústí nad Labem");
});

test("desky: text z toMarkdown (slepené řádky, metadata se jménem) – šablona ČEZ zvládne, jméno pryč", async () => {
  const { cleanPdfText } = await import("../src/desky.js");
  const md = "# oznameni.pdf\n## Metadata\n- Author=Novák Jan, referent\n- dc:creator=Novák Jan\n\n" + fx("cez-md-hostisov.txt");
  const clean = cleanPdfText(md);
  assert.ok(!/Novák|Author|creator/.test(clean)); // osobní údaje z metadat pryč (ADR 0003)
  const [n] = parseNotice(md);
  assert.deepEqual([n.id, n.start, n.end, n.towns], ["110061130071", "2026-12-02T08:00", "2026-12-02T15:00", ["Votice"]]);
  assert.deepEqual(n.addresses.filter((a) => a.cp).map((a) => [a.obec, a.c, a.cp]), [["Votice", "Hostišov", "12"], ["Votice", "Hostišov", "27"]]);
  assert.ok(n.addresses.some((a) => a.ce === "18")); // č. ev.
});

test("desky: slepené řádky z produkce (Český Těšín, Louny) a víc druhů čísel u ulice", () => {
  const head = "UPOZORNĚNÍ\nna odstávku elektřiny\nč. 110061132291\ndne 7. 12. 2026 od 7:30 do 9:00 hodin\nPlánovaná odstávka zahrnuje tyto lokality:\n";
  const tail = "\nUPOZORNĚNÍDotčené zařízení distribuční soustavy je nutné i v době odstávky považovat za pod napětím.";
  const [a] = parseNotice(head + "Český Těšín (okres Karviná)Slezská: č. o. 8, 10, 12, 14; č. p. 1483" + tail);
  assert.deepEqual(a.towns, ["Český Těšín"]);
  assert.deepEqual(a.addresses.map((x) => [x.s, x.co || x.cp]), [["Slezská", "8"], ["Slezská", "10"], ["Slezská", "12"], ["Slezská", "14"], ["Slezská", "1483"]]);
  assert.equal(a.addresses.at(-1).cp, "1483");
  const [b] = parseNotice(head + "Louny (okres Louny)Holubova: č. p. 862Prof. Krátkého: č. p. 863, 1984-1992" + tail);
  assert.deepEqual(b.addresses.filter((x) => x.s === "Holubova").map((x) => x.cp), ["862"]);
  const pk = b.addresses.filter((x) => x.s === "Prof. Krátkého").map((x) => x.cp);
  assert.equal(pk.length, 10);
  assert.ok(pk.includes("863") && pk.includes("1984") && pk.includes("1992"));
});

test("desky LLM: ulice v cast_obce se opraví, č. o. bez ulice se zahodí", async () => {
  const { validateNotice } = await import("../src/desky.js");
  const text = "UPOZORNĚNÍ na odstávku elektřiny č. 110061126812 dne 4. 12. 2026 od 8:00 do 16:00 hodin\nČeská Třebová (okres Ústí nad Orlicí)\nMoravská: č. p. 870, 929\nčást obce Parník\nč. o. 2";
  const v = validateNotice({ distributor: "cez", cislo: "110061126812", od: "2026-12-04T08:00", do: "2026-12-04T16:00", mista: [
    { obec: "Česká Třebová", cast_obce: "Moravská", ulice: null, cisla_popisna: ["870", "929"], cisla_orientacni: [] },
    { obec: "Česká Třebová", cast_obce: "Parník", ulice: null, cisla_popisna: [], cisla_orientacni: ["2"] },
  ] }, text);
  assert.deepEqual(v.addresses, [{ obec: "Česká Třebová", s: "Moravská", cp: "870" }, { obec: "Česká Třebová", s: "Moravská", cp: "929" }]);
});

test("desky LLM: dopis EG.D bez obce v textu – obec z titulku desky, č. o. u ulice", async () => {
  const { validateNotice, cleanPdfText } = await import("../src/desky.js");
  const text = cleanPdfText("Odstávka číslo: 260519052\nDne\n10.12.2026 od 09:30 do 10.12.2026 15:00\nVypnutá oblast:\nul. Palackého d.č.o. 29, 31, 33.EG.D, s.r.o., jako provozovatel distribuční soustavy je k provedení");
  assert.match(text, /33\.\nEG\.D/);
  const title = "Oznámení o přerušení dodávky elektrické energie - ul. Palackého Třebíč";
  const x = { distributor: "egd", cislo: "260519052", od: "2026-12-10T09:30", do: "2026-12-10T15:00", mista: [{ obec: "Třebíč", cast_obce: null, ulice: "Palackého", cisla_popisna: [], cisla_orientacni: ["29", "31", "33"] }] };
  assert.equal(validateNotice(x, text).addresses.length, 0); // bez titulku obec neprojde
  const v = validateNotice(x, text, title);
  assert.deepEqual(v.addresses, ["29", "31", "33"].map((co) => ({ obec: "Třebíč", s: "Palackého", co })));
  assert.equal(validateNotice({ ...x, mista: [{ ...x.mista[0], obec: "Jihlava" }] }, text, title).addresses.length, 0);
});

test("desky LLM: sídlo EG.D z hlavičky dopisu není místo odstávky (Třebíč, ul. 9. května)", async () => {
  const { validateNotice, noticeInput, cleanPdfText } = await import("../src/desky.js");
  const text = cleanPdfText("EG.D, s.r.o., Stallerova 951/8, Zábrdovice, 615 00 Brno\nStallerova 951/8\nZábrdovice\n615 00 Brno\nBrno, 01.12.2026\nVěc: Oznámení o přerušení dodávky elektrické energie\nSídlo společnosti:\nBrno\nOdstávka číslo: 260546982\nDne\n12.01.2027 od 08:00 do 12.01.2027 13:00\nVypnutá oblast:\nul. 9. května č.p. 348/7\nEG.D, s.r.o., jako provozovatel distribuční soustavy");
  const x = { distributor: "egd", cislo: "260546982", od: "2027-01-12T08:00", do: "2027-01-12T13:00", mista: [{ obec: "Brno", cast_obce: "Zábrdovice", ulice: "9. května", cisla_popisna: ["348"], cisla_orientacni: ["7"] }] };
  const v = validateNotice(x, text, "Oznámení o přerušení dodávky elektrické energie");
  assert.equal(v.addresses.length, 0);
  assert.equal(v.towns.length, 0);
  assert.doesNotMatch(noticeInput("Oznámení", text), /Stallerova|615 00 Brno|Brno, 01/);
  // obec v těle oznámení dál projde
  const brno = text.replace("ul. 9. května", "Brno, Zábrdovice, 9. května");
  assert.deepEqual(validateNotice(x, brno).addresses.map((a) => [a.obec, a.c, a.s, a.cp || a.co]), [["Brno", "Zábrdovice", "9. května", "348"]]); // „348/7“ = jedna adresa cp + co (kontrola 29. 12.)
});

test("desky LLM: dopis EG.D jednomu odběrateli – patička „vedeném u Městského soudu“ není ulice (Vimperk)", async () => {
  const { validateNotice, noticeInput, stripSenderInfo } = await import("../src/desky.js");
  const text = "EG.D, s.r.o., Stallerova 951/8, Zábrdovice, 615 00 Brno EG.D, s.r.o.\nStallerova 951/8\nZábrdovice\n615 00 Brno\nNaše značka\nBrno, 30.11.2026 260545314\nVěc: Oznámení o přerušení dodávky elektrické energie\nbude přerušena dodávka elektřiny dne 07.01.2027 od 08:00 do 16:00\n859182400100580506 Bořanovice 0, 385 01 Vimperk\nSídlo společnosti:\nEG.D, s.r.o. Brno\nSpolečnost je zapsána\nv Obchodním rejstříku\nvedeném u Městského soudu\nv Brně, v oddílu C, vložce 142374";
  const x = { distributor: "egd", cislo: "260545314", od: "2027-01-07T08:00", do: "2027-01-07T16:00", mista: [{ obec: "Bořanovice", cast_obce: "Zábrdovice", ulice: "vedeném u Městského soudu", cisla_popisna: [], cisla_orientacni: [] }] };
  assert.equal(validateNotice(x, text, "Přerušení dodávky el. energie - Bořanovice 0").addresses.length, 0);
  assert.doesNotMatch(stripSenderInfo(text), /Zábrdovice|soudu|615 00/);
  assert.match(noticeInput("t", text), /Bořanovice 0, 385 01 Vimperk/);
});

test("desky: číslo stránky PDF slepené s obcí (EG.D, Pacov)", () => {
  const text = "Odstávka číslo: 260537964\nDne\n09.12.2026 od 08:00 do 09.12.2026 16:00\nVypnutá oblast:\nPacov\nVypnuté adresy:\nPacov, Vejvarka, Čp. 1210\n3 / 6Pacov, Vejvarka, Čp. 356\nUpozornění:";
  const [n] = parseEgdNotice(text);
  assert.deepEqual(n.addresses.map((a) => [a.obec, a.c, a.cp]), [["Pacov", "Vejvarka", "1210"], ["Pacov", "Vejvarka", "356"]]);
});

test("ČEZ: řádek katastru slepený s obcí – obec jen „Vsetín“ (kontrola dat 3. 12.)", async () => {
  const { townName } = await import("../src/desky.js");
  assert.equal(townName("kat. území Růžďka (kód 743739): parcelní č. 1118/5, 1327, 5288, 5474/1, 5474/3, 5545Vsetín"), "Vsetín");
  assert.equal(townName("Praha 4"), "Praha 4");
  assert.equal(townName("Ústí nad Labem"), "Ústí nad Labem");
});

test("úřední desky: uložené oznámení se slepenou obcí se při načtení opraví (kontrola dat 3. 12.)", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-03T10:00:00Z");
  const n = { distributor: "cezd", id: "110061129458", start: "2026-12-14T07:30", end: "2026-12-14T15:30", towns: [], addresses: [{ obec: "kat. území Růžďka (kód 743739): parcelní č. 1118/5, 5545Vsetín", c: "Horní Jasenka", s: "Pod Babykou", cp: "12" }] };
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h', 'b', 'u', 't', '2026-12-01', 'odstavka', ?, NULL, ?)").bind(JSON.stringify([n]), now.toISOString()).run();
  const [o] = await loadDeskyOutages(db, { now });
  assert.equal(o.obec, "Vsetín");
  assert.doesNotMatch(o.uid, /parcel|kat-uzemi/);
});

test("úřední desky: oznámení o přerušení dodávky plynu = druh „plyn“ (sběr vzorků)", async () => {
  const { noticeKind } = await import("../src/desky.js");
  assert.equal(noticeKind("GasNet Služby – oznámení o přerušení distribuce plynu – ul. Polní"), "plyn");
  assert.equal(noticeKind("Plánované přerušení dodávky zemního plynu"), "plyn");
  assert.equal(noticeKind("Územní rozhodnutí – plynovodní přípojka"), null);
  assert.equal(noticeKind("ČEZ Distribuce – přerušení dodávky elektrické energie"), "el");
});

test("desky: LLM dá „0“ místo „bez čísla“ – nejde o číslo domu, zůstane celá ulice", async () => {
  const { validateNotice } = await import("../src/desky.js");
  const text = "Oznámení o přerušení dodávky elektřiny č. 260540364\ndne 10.12.2026 od 7:30 do 15:30\nTřeboň, Třeboň II, U sv. Petra a Pavla\nčást obce 0 až 3";
  const v = validateNotice({ distributor: "egd", cislo: "260540364", od: "2026-12-10T07:30", do: "2026-12-10T15:30", mista: [{ obec: "Třeboň", cast_obce: "Třeboň II", ulice: "U sv. Petra a Pavla", cisla_popisna: ["0"], cisla_orientacni: [] }] }, text);
  assert.deepEqual(v.addresses, [{ obec: "Třeboň", s: "U sv. Petra a Pavla", c: "Třeboň II", cp: null }]);
});

test("desky sken: ověření výstupu SubQ bez textu (číslo, datum z titulku, obec z titulku nebo desky)", async () => {
  const { validateScan } = await import("../src/desky.js");
  const now = new Date("2026-12-04T10:00:00Z");
  const title = "Upozornění na odstávku elektřiny dne 10.12.2026 od 8:00 do 16:00 hodin.";
  const board = "https://marianskehory.ostrava.cz/deska.json";
  const x = { distributor: "cez", cislo: "110061132278", od: "2026-12-10T08:00", do: "2026-12-10T16:00", mista: [
    { obec: "Ostrava", cast_obce: "Mariánské Hory", ulice: "Ludmilina", cisla_popisna: [], cisla_orientacni: ["25", "29-31", "0"] },
    { obec: "Brno", cast_obce: null, ulice: "Vymyšlená", cisla_popisna: ["1"], cisla_orientacni: [] }, // obec mimo titulek i desku
  ] };
  const v = validateScan(x, title, board, now);
  assert.deepEqual([v.distributor, v.id, v.start, v.end, v.towns], ["cezd", "110061132278", "2026-12-10T08:00", "2026-12-10T16:00", ["Ostrava"]]);
  assert.deepEqual(v.addresses.map((a) => a.co), ["25", "29", "30", "31"]);
  assert.equal(v.addresses[0].c, "Mariánské Hory");
  assert.equal(validateScan({ ...x, od: "2026-10-12T08:00", do: "2026-10-12T16:00" }, title, board, now), null); // den a měsíc prohozené
  assert.equal(validateScan({ ...x, cislo: "110061132279" }, "Oznámení č. 110061132278", board, now), null); // jiné číslo než v titulku
  assert.equal(validateScan({ ...x, cislo: "12345" }, title, board, now), null); // tvar čísla ČEZ
  assert.equal(validateScan({ ...x, distributor: "pre", cislo: null }, title, board, now), null); // PRE bez čísla
  assert.equal(validateScan({ ...x, od: "2027-09-10T08:00", do: "2027-09-10T16:00" }, "", board, now), null); // daleko v budoucnu
});

test("desky sken: AI cron pošle PDF bez textu do SubQ, při výpadku služby zkusí příště, starý sken zpracuje znovu", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-04T10:00:00Z");
  const board = { informace: [
    { název: { cs: "EG.D" }, vyvěšení: { datum: "2026-12-03" }, dokument: [{ url: "https://www.zlin.eu/file/a.pdf" }] },
    { název: { cs: "Oznámení o přerušení dodávky elektrické energie" }, vyvěšení: { datum: "2026-11-20" }, dokument: [{ url: "https://www.zlin.eu/file/b.pdf" }] },
  ] };
  const { hashKey } = await import("../src/sources.js");
  // b.pdf už v D1 jako „prázdný text“ z doby před SubQ
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'x', ?, 't', '2026-11-20', 'el', NULL, 'prázdný text (sken?)', ?)").bind(hashKey("https://www.zlin.eu/file/b.pdf"), "https://www.zlin.eu/file/b.pdf", now.toISOString()).run();
  const answer = (id, day) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ distributor: "egd", cislo: id, od: `${day}T07:30`, do: `${day}T14:00`, zruseno: false, mista: [{ obec: "Zlín", cast_obce: "Prštné", ulice: "Rybníky IV", cisla_popisna: ["326"], cisla_orientacni: [] }] }) } }] });
  let status = 503;
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    if (status !== 200) return new Response("{}", { status });
    const day = body.messages[1].content[0].text.includes("EG.D\n") ? "2026-12-18" : "2026-12-08";
    return new Response(JSON.stringify(answer(day === "2026-12-18" ? "260539602" : "260532452", day)), { status: 200 });
  };
  try {
    const env = { DB: db, AI: {}, SUBQ_API_KEY: "test" };
    const opts = { now, boards: ["https://www.zlin.eu/deska.json"], fetcher: async () => JSON.stringify(board), text: async () => ({ text: "", buf: new Uint8Array([37, 80, 68, 70, 45]).buffer }) };
    let r = await refreshDesky(env, opts);
    assert.equal(r.scans, 2);
    assert.equal(calls[0].messages[1].content[1].type, "file");
    assert.match(calls[0].messages[1].content[1].file.file_data, /^data:application\/pdf;base64,JVBERi0=/);
    assert.equal((await db.prepare("SELECT COUNT(*) n FROM desky").first()).n, 1); // výpadek služby: nic nového nezapsáno
    status = 200;
    r = await refreshDesky(env, opts);
    assert.deepEqual([r.scans, r.parsed], [2, 2]);
    const rows = (await db.prepare("SELECT url, data, note FROM desky ORDER BY url").all()).results;
    assert.deepEqual(rows.map((x) => JSON.parse(x.data)[0].via), ["pdf", "pdf"]);
    assert.deepEqual(rows.map((x) => JSON.parse(x.data)[0].id), ["260539602", "260532452"]);
    const out = await loadDeskyOutages(db, { now });
    assert.ok(out.some((o) => o.uid === "egd:260539602:zlin" && o.castObce === "Prštné" && o.streets[0] === "Rybníky IV"));
    calls.length = 0;
    r = await refreshDesky(env, opts); // vše zpracováno – žádné další volání
    assert.deepEqual([r.new, calls.length], [0, 0]);
  } finally {
    globalThis.fetch = orig;
  }
});

test("desky: evidenční čísla, městská část, okres a popis oblasti – šablona ČEZ, LLM i sken", async () => {
  const { validateNotice, validateScan, NOTICE_SYSTEM } = await import("../src/desky.js");
  assert.match(NOTICE_SYSTEM, /cisla_evidencni/);
  assert.doesNotMatch(NOTICE_SYSTEM, /evidenční čísla vynech/);
  // šablona ČEZ: okres a městská část z textu
  const t = "UPOZORNĚNÍ na odstávku elektřiny č. 110061132278\ndne 10. 12. 2026 od 8:00 do 16:00 hodin\nPlánovaná odstávka zahrnuje tyto lokality:\nOstrava (okres Ostrava-město)\nměstská část Mariánské Hory a Hulváky\nčást obce Mariánské Hory\nLudmilina: č. o. 25, 27\nŽatec (okres Louny)\nč. ev. 94, 101\nUPOZORNĚNÍ\n";
  const [n] = parseNotice(t);
  assert.deepEqual(n.okresy, { Ostrava: "Ostrava-město", Žatec: "Louny" });
  assert.deepEqual(n.addresses.find((a) => a.s === "Ludmilina"), { obec: "Ostrava", s: "Ludmilina", co: "25", c: "Mariánské Hory", m: "Mariánské Hory a Hulváky" });
  assert.deepEqual(n.addresses.filter((a) => a.ce).map((a) => [a.obec, a.ce]), [["Žatec", "94"], ["Žatec", "101"]]);
  // LLM (text): ev. čísla jen ta z textu, okres a popis jen z textu
  const text = "Odstávka číslo: 260532662\nDne 08.12.2026 od 07:15 do 08.12.2026 14:45\nVypnutá oblast: Vypnuta bude část ulice Dukelská od č.p. 704/8 pravá strana\nVypnuté adresy: Boskovice (okres Blansko), Dukelská, Čp./Čo. 704/8, č. ev. 383";
  const x = { distributor: "egd", cislo: "260532662", od: "2026-12-08T07:15", do: "2026-12-08T14:45", popis_oblasti: "Vypnuta bude část ulice Dukelská od č.p. 704/8 pravá strana",
    mista: [{ obec: "Boskovice", okres: "Blansko", mestska_cast: null, cast_obce: null, ulice: "Dukelská", cisla_popisna: ["704"], cisla_orientacni: ["8"], cisla_evidencni: ["383", "999"] }] };
  const v = validateNotice(x, text);
  assert.deepEqual(v.addresses.map((a) => a.cp || a.co || `e${a.ce}`), ["704", "e383"]); // „Čp./Čo. 704/8“ = jedna adresa {cp, co}
  assert.deepEqual([v.addresses[0].cp, v.addresses[0].co], ["704", "8"]); // 999 v textu není
  assert.deepEqual([v.okresy, v.area], [{ Boskovice: "Blansko" }, "Vypnuta bude část ulice Dukelská od č.p. 704/8 pravá strana"]);
  assert.equal(validateNotice({ ...x, popis_oblasti: "Vymyšlený popis celé obce bez proudu" }, text).area, undefined);
  // sken: ev. čísla a městská část bez textu
  const s = validateScan({ distributor: "cez", cislo: "110061128344", od: "2026-12-10T08:00", do: "2026-12-10T10:30", mista: [{ obec: "Žatec", okres: "Louny", cast_obce: null, ulice: null, cisla_popisna: [], cisla_orientacni: [], cisla_evidencni: ["94", "113-115"] }] }, "Upozornění na odstávku elektřiny č. 110061128344", "https://www.mesto-zatec.cz/deska", new Date("2026-12-04T10:00:00Z"));
  assert.deepEqual(s.addresses.map((a) => a.ce), ["94", "113", "114", "115"]);
  assert.deepEqual(s.okresy, { Žatec: "Louny" });
});

test("desky: výpadek nese městskou část, okres a popis oblasti i u ČEZ", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-04T10:00:00Z");
  const data = [{ distributor: "cezd", id: "110061132278", start: "2026-12-10T08:00", end: "2026-12-10T16:00", towns: ["Ostrava"], okresy: { Ostrava: "Ostrava-město" }, area: "Ludmilina a okolí",
    addresses: [{ obec: "Ostrava", s: "Ludmilina", co: "25", c: "Mariánské Hory", m: "Mariánské Hory a Hulváky" }] }];
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h', 'b', 'u', 't', '2026-12-01', 'el', ?, NULL, ?)").bind(JSON.stringify(data), now.toISOString()).run();
  const [o] = await loadDeskyOutages(db, { now });
  assert.deepEqual([o.mestskaCast, o.okres, o.description, o.castObce], ["Mariánské Hory a Hulváky", "Ostrava-město", "Ludmilina a okolí", "Mariánské Hory"]);
  assert.equal(o.addresses[0].m, undefined);
});

test("desky sken: obec v diakritice podle seznamu obcí, popis oblasti jen u EG.D a ne „Viz seznam“", async () => {
  const { validateScan, canonTown } = await import("../src/desky.js");
  assert.equal(canonTown("Přestice"), "Přeštice");
  const now = new Date("2026-12-04T10:00:00Z");
  const x = { distributor: "cez", cislo: "110061129506", od: "2026-12-08T08:00", do: "2026-12-08T16:00", popis_oblasti: "Přestice (okres Plzeň-jih) část obce Žerovice",
    mista: [{ obec: "Přestice", okres: "Plzeň-jih", cast_obce: "Žerovice", ulice: null, cisla_popisna: ["2-4"], cisla_orientacni: [], cisla_evidencni: [] }] };
  const v = validateScan(x, "ČEZ Distribuce a.s. - Oznámení č. 110061129506 dne 08.12.2026", "https://www.prestice-mesto.cz/x", now);
  assert.deepEqual([v.towns, v.addresses[0].obec, v.area], [["Přeštice"], "Přeštice", undefined]);
  const e = { ...x, distributor: "egd", cislo: "260528442", popis_oblasti: "Viz seznam v příloze.", mista: [{ obec: "Zlín", ulice: "Hradská", cisla_popisna: ["512"] }] };
  assert.equal(validateScan(e, "EG.D", "https://www.zlin.eu/x", now).area, undefined);
  assert.equal(validateScan({ ...e, popis_oblasti: "vypnuta bude celá ulice Hradská" }, "EG.D", "https://www.zlin.eu/x", now).area, "vypnuta bude celá ulice Hradská");
});

test("desky LLM: prohozená obec a část obce z řádku EG.D „Vimperk, Bořanovice, Čp. 10“ se opraví", async () => {
  const { validateNotice } = await import("../src/desky.js");
  const text = fx("egd-vimperk.txt");
  const v = validateNotice({ distributor: "egd", cislo: "260545314", od: "2027-01-07T08:00", do: "2027-01-07T16:00",
    mista: [{ obec: "Bořanovice", cast_obce: null, ulice: "Vimperk", cisla_popisna: ["10", "11"], cisla_orientacni: [], cisla_evidencni: [] }] }, text);
  assert.deepEqual(v.addresses, [{ obec: "Vimperk", s: null, c: "Bořanovice", cp: "10" }, { obec: "Vimperk", s: null, c: "Bořanovice", cp: "11" }]);
});

test("ČEZ: zalomený řádek s čísly domů patří k předchozí ulici (Pardubice, kontrola 5. 12.)", () => {
  const n = parseNotice(`UPOZORNĚNÍ na odstávku elektřiny č. 110061059277
dne 9. 12. 2026 od 7:30 do 9:30 hodin
Plánovaná odstávka zahrnuje tyto lokality:
Pardubice (okres Pardubice)
Alešova: č. p. 222, 611,
654, 776Chelčického: č. p. 609
UPOZORNĚNÍ`)[0];
  assert.deepEqual(n.addresses.map((a) => `${a.s} ${a.cp}`), ["Alešova 222", "Alešova 611", "Alešova 654", "Alešova 776", "Chelčického 609"]);
});

test("Desky: voda z titulku (8. 12. Sušice – ČEVAK na mapě nic), 6. pád obce", async () => {
  const t = "Oznámení – o přerušení dodávky vody, v Sušici, místní část Červené Dvorce a Volšovy, dne 8.12.2026, od 9:00 hod. do 12:00 hod.";
  assert.equal(noticeKind(t), "voda");
  assert.equal(noticeKind("Oprava povrchu komunikace po odstranění havárie vodovodu."), null);
  assert.equal(noticeKind("Přerušení dodávky tepla a teplé vody"), null);
  assert.deepEqual(parseWaterTitle(t), { start: "2026-12-08T09:00", end: "2026-12-08T12:00", obec: "Sušice", part: "Červené Dvorce a Volšovy" });
  assert.deepEqual(["Sušici", "Plané", "Klatovech", "Pardubicích", "Kolíně"].map(townFromLocative), ["Sušice", "Planá", "Klatovy", "Pardubice", "Kolín"]);
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS desky (hash TEXT PRIMARY KEY, board TEXT, url TEXT, title TEXT, vyveseno TEXT, kind TEXT, data TEXT, note TEXT, at TEXT)").run();
  const data = JSON.stringify([{ id: "abc", distributor: "voda", start: "2099-12-08T09:00", end: "2099-12-08T12:00", towns: ["Sušice"], part: "Červené Dvorce a Volšovy", area: t, addresses: [] }]);
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind("abc", "b", "https://x/doc.pdf", t, "2099-11-30", "voda", data, null, "2099-11-30T10:00:00.000Z").run();
  const [o] = (await loadDeskyOutages(db, { now: new Date("2099-12-08T07:00:00Z") })).filter((x) => x.utility === "voda");
  assert.deepEqual([o.uid, o.provider, o.obec, o.castObce, o.start, o.endEst], ["deskyvoda:abc:susice", "desky", "Sušice", "Červené Dvorce a Volšovy", "2099-12-08T09:00", "2099-12-08T12:00"]);
});

test("Desky: oprava vadného JSON exportu (AOPK 13. 12.) a prázdný export bez chyby (Kralupy 14. 12.)", async () => {
  const bad = '{"@context":"x","informace":[{"název":{"cs":"Společné rozhodnutí "Novostavba RD, k. ú. Božanov""}}],"informace":[{"název":{"cs":"Druhé"}}]}';
  const j = parseBoardJson(bad);
  assert.deepEqual(j.informace.map((x) => x.název.cs), ['Společné rozhodnutí "Novostavba RD, k. ú. Božanov"', "Druhé"]);
  assert.throws(() => parseBoardJson("<html>"));
  // 19. 12.: BOM, čárka před „}“, chybějící „},{“ mezi položkami (Náchod) a chybějící „}“ na konci (ÚSK Vysočiny)
  const nachod = '\uFEFF{"typ":"Úřední deska","informace":[{"typ":["Digitální objekt"],"url":"a","relevantní_do":{"typ":"x","datum":"2027"},"typ":["Digitální objekt"],"url":"b","relevantní_do":{"typ":"x","datum":"2027"},}]}';
  assert.deepEqual(parseBoardJson(nachod).informace.map((x) => x.url), ["a", "b"]);
  assert.deepEqual(parseBoardJson('{"typ":"Úřední deska","informace":[{"url":"a"}]').informace.length, 1);
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const r = await refreshDesky({ DB: db, AI: {} }, { boards: ["https://obec.cz/deska"], fetcher: async () => "" });
  assert.equal(r.boardErrors, 0);
});

test("desky: chyba stažení PDF se zkusí znovu (za hodinu, nejvýš 3×) – review 14. 12.", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const board = { informace: [{ název: { cs: "Oznámení o přerušení dodávky elektrické energie č. 110061131564" }, vyvěšení: { datum: "2026-11-18" }, dokument: [{ url: "https://obec.cz/cez.pdf" }] }] };
  const env = { DB: db, AI: {} };
  const run = (at, text) => refreshDesky(env, { now: new Date(at), boards: ["https://obec.cz/deska"], fetcher: async () => JSON.stringify(board), text });
  const timeout = async () => {
    throw new Error("The operation was aborted");
  };
  assert.equal((await run("2026-12-02T10:00:00Z", timeout)).failed, 1);
  assert.equal((await run("2026-12-02T10:30:00Z", async () => assert.fail("za půl hodiny ještě ne"))).new, 0);
  assert.equal((await run("2026-12-02T11:10:00Z", timeout)).failed, 1);
  const ok = await run("2026-12-02T12:20:00Z", async () => fx("cez-usti.txt"));
  assert.equal(ok.parsed, 1);
  assert.ok((await db.prepare("SELECT data FROM desky").first()).data);
  // po třetí chybě už ne
  await db.prepare("UPDATE desky SET data = NULL, note = 'chyba (3/3): timeout', at = '2026-12-01T00:00:00Z'").run();
  assert.equal((await run("2026-12-02T15:00:00Z", async () => assert.fail("po 3 pokusech už ne"))).new, 0);
});

test("desky: oznámení ČEZ pro dvě obce – bezstavy zná jen jednu, druhá z desky zůstane (review 14. 12.)", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-14T10:00:00Z");
  const data = [{ id: "110061132395", distributor: "cezd", start: "2026-12-15T08:30", end: "2026-12-15T16:30", towns: ["Lázně Bohdaneč", "Živanice"], addresses: [{ obec: "Lázně Bohdaneč", s: "Cihelná", cp: "2" }, { obec: "Živanice", s: "", cp: "47" }] }];
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind("h1", "b", "https://obec.cz/x.pdf", "t", "2026-12-10", "el", JSON.stringify(data), null, now.toISOString()).run();
  const out = await loadDeskyOutages(db, { now, knownCezUids: new Set(["cez:110061132395:574767"]) });
  assert.deepEqual(out.map((o) => o.obec), ["Živanice"]);
});

test("desky: dopis EG.D bez obce dostane obec desky (z dřívějších oznámení), jen když je ulice v textu", async () => {
  const { validateNotice, boardTownOf } = await import("../src/desky.js");
  const text = "Odstávka číslo: 260012345\nVypnutá oblast: ul. 9. května č.p. 348/7\n11.12.2026 od 7:30 do 14:00";
  const x = { od: "2026-12-11T07:30", do: "2026-12-11T14:00", cislo: "260012345", mista: [{ obec: "Brno", ulice: "9. května", cisla_popisna: ["348"] }] };
  assert.deepEqual(validateNotice(x, text, "Oznámení o přerušení dodávky")?.towns || [], []);
  const v = validateNotice(x, text, "Oznámení o přerušení dodávky", "Třebíč");
  assert.deepEqual(v.towns, ["Třebíč"]);
  assert.equal(v.addresses[0].s, "9. května");
  assert.deepEqual(validateNotice({ ...x, mista: [{ obec: null, ulice: "Lesní", cisla_popisna: ["1"] }] }, text, "", "Třebíč")?.towns || [], [], "ulice v textu není");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const ins = (h, towns) => db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, 'B', 'u', 't', 'v', 'el', ?, NULL, '2026-12-01')").bind(h, JSON.stringify([{ towns }])).run();
  await ins("1", ["Třebíč"]);
  await ins("2", ["Třebíč"]);
  assert.equal(await boardTownOf(db, "B"), null, "málo oznámení");
  await ins("3", ["Třebíč"]);
  await ins("4", ["Hrotovice", "Třebíč"]);
  assert.equal(await boardTownOf(db, "B"), "Třebíč");
});

test("desky: vypnutí odběratelské trafostanice „netýká domácností“ jen jako možné omezení (kontrola 14. 12.)", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-14T10:00:00Z");
  const data = [{ id: "260012399", distributor: "egd", start: "2027-01-11T11:30", end: "2027-01-11T14:00", towns: ["Boskovice"], area: "Odběratelská trafostanice TS 704732 DELONG - VYPNUTÍ SE NETYKÁ DOMÁCNOSTÍ", addresses: [{ obec: "Boskovice", s: "Mánesova", cp: null }] }];
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h', 'b', 'https://www.boskovice.cz/file/1', 't', 'v', 'el', ?, NULL, ?)").bind(JSON.stringify(data), now.toISOString()).run();
  const [o] = await loadDeskyOutages(db, { now });
  assert.equal(o.maybe, true);
});

test("Desky: export s anglickými klíči OFN (Otrokovice 19. 12.)", () => {
  const otro = JSON.stringify({
    Context: "https://ofn.gov.cz/úřední-desky/2021-07-20/kontexty/úřední-deska.jsonld",
    Operator: { Type: "Osoba", IC: "00284301" },
    Information: [
      {
        Url: "https://deska.otrokovice.cz/Detail/3943",
        Name: { cs: "Oznámení o přerušení dodávky elektrické energie č. 110061059277" },
        PublishedFrom: { Type: "Časový okamžik", Date: "2099-12-18" },
        PublishedTo: { Type: "Časový okamžik", Date: "2100-01-04" },
        Documents: [{ Type: "Digitální objekt", Name: { cs: "oznameni.pdf" }, Url: "https://deska.otrokovice.cz/Detail/download/5404" }],
        Iri: "https://deska.otrokovice.cz/Detail/3943",
      },
    ],
  });
  const j = parseBoardJson(otro);
  assert.equal(j.informace.length, 1);
  assert.deepEqual([j.informace[0].název.cs, j.informace[0].vyvěšení.datum, j.informace[0].dokument[0].url], ["Oznámení o přerušení dodávky elektrické energie č. 110061059277", "2099-12-18", "https://deska.otrokovice.cz/Detail/download/5404"]);
  const n = boardNotices(j, new Date("2099-12-19T10:00:00Z"));
  assert.equal(n.length, 1);
  assert.equal(n[0].url, "https://deska.otrokovice.cz/Detail/download/5404");
  // české klíče zůstanou beze změny
  assert.deepEqual(parseBoardJson('{"informace":[{"url":"a"}],"Information":[{"Url":"b"}]}').informace.map((x) => x.url), ["a"]);
});

test("desky: ČEZ – slepená „městská část …část obce …“, i v uložených datech (22. 12.)", async () => {
  const { cleanPdfText } = await import("../src/desky.js");
  assert.equal(cleanPdfText("městská část Ústí nad Labem-Střekovčást obce Svádov"), "městská část Ústí nad Labem-Střekov\nčást obce Svádov");
  assert.equal(cleanPdfText("Ústí nad Labem (okres Ústí nad Labem)městská část Ústí nad Labem-Střekov"), "Ústí nad Labem (okres Ústí nad Labem)\nměstská část Ústí nad Labem-Střekov");
  assert.equal(cleanPdfText("Centrální část obce Bořanovice."), "Centrální část obce Bořanovice.");
  const data = JSON.stringify([{ distributor: "cezd", id: "110061132042", start: "2027-01-04T08:00", end: "2027-01-04T12:00", towns: ["Ústí nad Labem"], addresses: [{ obec: "Ústí nad Labem", s: "Za Tratí", cp: "93", m: "Ústí nad Labem-Střekovčást obce Svádov" }] }]);
  const db = { prepare: () => ({ bind: () => ({ all: async () => ({ results: [{ url: "https://x.cz/a", kind: "el", data }] }) }) }) };
  const [o] = await loadDeskyOutages(db, { now: new Date("2026-12-23T05:00:00Z") });
  assert.deepEqual([o.mestskaCast, o.castObce, o.place], ["Ústí nad Labem-Střekov", "Svádov", "Za Tratí · Ústí nad Labem – Svádov"]);
});

test("desky: zkrácený název obce na vlastní desce se doplní, uid zůstává (Ivanovice n.H., 26. 12.)", async () => {
  const { loadDeskyOutages, fullTownName } = await import("../src/desky.js");
  assert.equal(fullTownName("Ivanovice", "Ivanovice na Hané"), "Ivanovice na Hané");
  assert.equal(fullTownName("Lhota", "Lhota Samoty"), "Lhota");
  assert.equal(fullTownName("Chvalkovice", "Ivanovice na Hané"), "Chvalkovice");
  assert.equal(fullTownName("Ivanovice", undefined), "Ivanovice");
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const data = [{ distributor: "egd", id: "260559982", start: "2027-01-07T08:00", end: "2027-01-07T12:00", towns: ["Ivanovice"], area: "Ivanovice - část chat na ul. Osvoboditelů", addresses: [{ obec: "Ivanovice", s: "Osvoboditelů", c: "část chat", cp: null }] }];
  await db
    .prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind("h", "https://www.ivanovicenahane.cz/mestsky-urad/uredni-deska/", "https://www.ivanovicenahane.cz/x", "EG.D", "2026-12-14", "el", JSON.stringify(data), null, "2026-12-22T11:03:28.000Z")
    .run();
  const [o] = await loadDeskyOutages(db, { now: new Date("2026-12-26T06:00:00Z") });
  assert.deepEqual([o.uid, o.obec, o.place], ["egd:260559982:ivanovice", "Ivanovice na Hané", "Osvoboditelů · Ivanovice na Hané – část chat"]);
});

test("boardNotices: datum vyvěšení bez nul (Nymburk 29. 12.)", async () => {
  const { boardNotices } = await import("../src/desky.js");
  const item = (datum) => ({ název: { cs: "Oznámení o přerušení dodávky elektrické energie" }, vyvěšení: { datum }, dokument: [{ url: `https://example.cz/${datum}.pdf` }] });
  const out = boardNotices({ informace: [item("2026-9-25"), item("2027-1-5")] }, new Date("2027-01-06T08:00:00Z"));
  assert.deepEqual(out.map((x) => x.vyveseno), ["2027-01-05"]);
});
