// Kontrola dat proti zdrojům 29. 12. – chyby parserů nalezené porovnáním výstupu se stránkami zdrojů.
// Tvary textu jsou převzaté ze skutečných stránek (zkráceno).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseTsdb, svasStreets, parseKm, parseCezLds, parseKv, parseSmvak, streetFromLocation, smvakAreaStreets, parsePelhr, pelhrList, pelhrLinks,
  parseMevakdk, timesFromText, parseAquaconsult, parseVaktu, parseChevak, parsePreLines, parsePpdDetail, cutText,
} from "../src/sources.js";

// 1. TSDB ---------------------------------------------------------------------------------------------------------
const tsdb = (...blocks) => `<div class="entry-inner">${blocks.map((b) => b.map((l) => `<p><strong>${l}</strong></p>`).join("") + "<p><strong>___</strong></p>").join("")}</div>`;

test("TSDB: havárie s „Omezení dodávky vody: ul. …“ není přeskočená a ulice se čtou", () => {
  const l = parseTsdb(
    tsdb(
      ["Obec Ohrobec", "15.10.2026 9:00-15:30 -Havárie na vodovodním řadu ul. Nad Lesem", "Omezení dodávky vody: ul. Šumavská, Průběžná, Duhová, Slunečná, K Vranému, Nad Lesem, Jižní, Polní", "Nouzové zásobování cisternou bude v křižovatce ulic: Průběžná x Slunečná a Polní x Jižní"],
      ["Obec Psáry- Dolní Jirčany", "17.9.2026 9:00-12:00 -Havárie na vodovodním řadu ", "Omezení dodávky vody: ul. Slepá ", "Nouzové zásobování cisternou bude v ulici Slepá"],
      ["Obec Psáry- Dolní Jirčany", "24.5.2026 12:30 -20:00 – Havárie na vodovodním řadu ", "Lokalita: ul. Pražská u č.p. 187", "Omezení dodávky vody: sídliště Štědřík č.p. 148, 149; část ulice Nad Školkou, ul. Jižní a ul. V třešňovce "],
      ["Obec Ohrobec", "OZNÁMENÍ ODBĚRATELŮM VODY OBCE OHROBEC", "Informace o změně tlakových poměrů ve vodovodní síti obce Ohrobec"],
    ),
    "2026-05-01T00:00",
  );
  assert.equal(l.length, 3);
  assert.deepEqual([l[0].obec, l[0].kind, l[0].streets, l[0].start, l[0].endEst], ["Ohrobec", "porucha", ["Šumavská", "Průběžná", "Duhová", "Slunečná", "K Vranému", "Nad Lesem", "Jižní", "Polní"], "2026-10-15T09:00", "2026-10-15T15:30"]);
  assert.deepEqual([l[1].obec, l[1].castObce, l[1].streets], ["Psáry", "Dolní Jirčany", ["Slepá"]]);
  assert.deepEqual(l[2].streets, ["Pražská", "Jižní", "V třešňovce"]); // bez „u č.p. 187“, „a ul.“ rozdělené
  assert.match(l[0].description, /Omezení dodávky vody: ul\. Šumavská/);
});

test("TSDB: víc obcí v nadpisu = jeden výpadek na obec", () => {
  const l = parseTsdb(
    tsdb(
      ["Obec Zvole, Ohrobec, Březová-Oleško, Vrané nad Vltavou-část nad vodojemem ", "7.10.2026 9:00-16:00 – Odstávka vodovodního přivaděče", "Nouzové zásobování cisternou bude ve Zvoli u Obecního úřadu"],
      ["Obec Dolní Břežany- Zálepy, Obec Ohrobec- Károv", "27.10.2026 9:00-12:00 Možná krátkodobá odstávka vody- hledání poruchy", "Lokalita: Zálepy, Károv"],
      ["Obec Zvole a Ohrobec", "20.10.2026 11:00-13:00 Odstávka vody- servis ventilů", "Lokalita: Zvole a Ohrobec"],
    ),
    "2026-10-01T00:00",
  );
  assert.deepEqual(l.map((o) => [o.obec, o.castObce]), [
    ["Zvole", null], ["Ohrobec", null], ["Březová-Oleško", null], ["Vrané nad Vltavou", null], // „-část nad vodojemem“ není část obce
    ["Dolní Břežany", "Zálepy"], ["Ohrobec", "Károv"],
    ["Zvole", null], ["Ohrobec", null],
  ]);
  assert.equal(new Set(l.map((o) => o.uid)).size, l.length, "uid jsou unikátní");
  assert.equal(l[0].uid.split(":").length, 2);
  assert.ok(l[1].uid.startsWith(l[0].uid + ":"));
});

// 2. 1. SčV / SVAS ------------------------------------------------------------------------------------------------
test("svasStreets: číslo domu se z ulice odřízne a ulice se deduplikují", () => {
  assert.deepEqual(svasStreets(["Čelákovice, Čelákovice, Fügnerova 678", "Čelákovice, Čelákovice, Fügnerova 671", "Čelákovice, Čelákovice, Fügnerova 2116", "Pečice, Pečice, E1"]), ["Fügnerova"]);
  assert.deepEqual(svasStreets(["Jeneč, Jeneč, Příčná", "Jeneč, Jeneč, Příčná 12"]), ["Příčná"]);
});

// 3. VaK Kroměříž -------------------------------------------------------------------------------------------------
test("VaK Kroměříž: „Prusinovice, Podzahradí“ s poznámkou „v celé ulici Podzahradí“ = ulice", () => {
  const row = (place, note) => `<table><tr><td>15.12.2026</td><td>${place}</td><td>9:30 - 13:00 hod.</td><td>Porucha na vodovodním řadu.</td><td>${note}</td></tr></table>`;
  const [a] = parseKm(row("Prusinovice, Podzahradí", "Dodávka pitné vody bude přerušena v celé ulici Podzahradí v rozmezí uvedených časů."), "2026-12-15T08:00");
  assert.deepEqual([a.obec, a.castObce, a.streets, a.geoQuery], ["Prusinovice", null, ["Podzahradí"], "Podzahradí, Prusinovice"]);
  // „Kroměříž, Kotojedy“ je místní část – poznámka o ulici ji nezmění
  const [b] = parseKm(row("Kroměříž, Kotojedy", "Dodávka pitné vody přerušena v části obce."), "2026-12-15T08:00");
  assert.deepEqual([b.obec, b.castObce, b.streets], ["Kroměříž", "Kotojedy", []]);
  const [c] = parseKm(row("Zborovice, Sokolská 256", "Dodávka pitné vody bude přerušena v celé ulici Sokolská."), "2026-12-15T08:00");
  assert.deepEqual([c.obec, c.castObce, c.streets], ["Zborovice", null, ["Sokolská"]]);
});

// 4. ČEZ ESCO LDS -------------------------------------------------------------------------------------------------
test("ČEZ LDS: překlep roku (leden aktuálního roku zveřejněný v prosinci) -> příští rok, maybe", () => {
  const html = `<p><a href="/webpublic/file/edee/2026/12/oznameni_2027_velke-pritocno.pdf">LDS_024 Velké Přítočno - 19.01.2026 od 08:00 do 10:30</a></p>
<p><a href="/x.pdf">LDS_023 Žďár nad Sázavou - 18.01.2027 od 08:00 do 12:00</a></p>`;
  const l = parseCezLds(html, "2026-12-29T12:00");
  const by = Object.fromEntries(l.map((o) => [o.uid.split(":")[1], o]));
  assert.deepEqual([by["024"].start, by["024"].endEst, by["024"].maybe, by["024"].uid], ["2027-01-19T08:00", "2027-01-19T10:30", true, "cezlds:024:2027-01-19"]);
  assert.equal(by["023"].maybe, undefined, "správný rok se neoznačuje");
  // minulost mimo okno 3 měsíců, jiný měsíc nebo jiný rok se dál zahazuje
  assert.equal(parseCezLds(html, "2026-12-29T12:00").length, 2);
  assert.equal(parseCezLds(`<a>LDS_024 Velké Přítočno - 19.01.2026 od 08:00 do 10:30</a>`, "2026-06-01T12:00").length, 0, "leden 2027 je za víc než 3 měsíce");
  assert.equal(parseCezLds(`<a>LDS_025 Velké Přítočno - 19.05.2026 od 08:00 do 10:30</a>`, "2026-12-29T12:00").length, 0, "květen není leden/únor");
  assert.equal(parseCezLds(`<a>LDS_026 Velké Přítočno - 19.01.2025 od 08:00 do 10:30</a>`, "2026-12-29T12:00").length, 0, "starý rok");
  assert.equal(parseCezLds(`<a>LDS_027 Velké Přítočno - 19.01.2026 od 08:00 do 10:30</a>`, "2026-01-19T09:00")[0].maybe, undefined, "probíhá právě teď (rok sedí)");
});

// 5. VODAKVA ------------------------------------------------------------------------------------------------------
test("VODAKVA: čísla domů se z ulic odříznou", () => {
  const h = `<p>Dne <b>20.12.2026</b> v <b>13:40</b> bude přerušena dodávka pitné vody v lokalitě <b>K. Vary - Drahovice, Bezručova čp. 23 až 31 (čp. 1321/8 a 1098/10); </b> z důvodu opravy havárie vodovodního potrubí. Předpokládané ukončení <b>21.12.2026</b> v <b>15:00</b>.</p>
<p>Dne <b>22.12.2026</b> v <b>08:00</b> bude přerušena dodávka pitné vody v lokalitě <b>Karlovy Vary - Doubí, Komenského čp. 5, Skalní čp. 1, Lidická 43 až 59; </b> z důvodu plánované odstávky. Předpokládané ukončení <b>22.12.2026</b> v <b>14:00</b>.</p>`;
  const l = parseKv(h, "2026-12-20T10:00");
  assert.deepEqual(l.map((o) => o.streets), [["Bezručova"], ["Komenského", "Skalní", "Lidická"]]);
  assert.equal(l[0].geoQuery, "Bezručova, Karlovy Vary");
});

// 6. SmVaK --------------------------------------------------------------------------------------------------------
test("SmVaK: blokační stránka se stavem 200 je chyba zdroje, ne prázdný přehled", async (t) => {
  const { loadSmvak } = await import("../src/sources.js");
  const block = '<!DOCTYPE html><html lang="cs"><head><title>Neoprávněná aktivita</title></head><body><table><tr></tr></table><h1>Zjištěná neoprávněná aktivita</h1></body></html>';
  const empty = '<form action="./TroubleView.aspx"><select><option value="">-- Všechny obce --</option></select></form>';
  let blocked = "TroubleView";
  t.mock.method(globalThis, "fetch", async (u) => new Response(String(u).includes(blocked) ? block : empty));
  await assert.rejects(loadSmvak(), /SmVaK: poruchy.*odmítl/);
  blocked = "PlannedShutdowns";
  await assert.rejects(loadSmvak(), /SmVaK: odstávky.*odmítl/);
  blocked = "nic";
  assert.deepEqual(await loadSmvak(), []); // skutečně prázdný přehled chyba není
});

test("rozsah dní přes Nový rok: začátek patří do předchozího roku", async () => {
  const { timesFromText } = await import("../src/sources.js");
  assert.deepEqual(timesFromText("Odstávka 28.12.-5.1.2027"), { day: "2026-12-28", start: "2026-12-28T00:00", end: "2027-01-05T23:59" });
  assert.equal(timesFromText("Odstávka 15.10.-12.12.2026").start, "2026-10-15T00:00");
});

test("SmVaK: jednodomová porucha s číslem bez „čp.“ má adresu; „č.parc.“ a „č.p. 822 – 826“ nejsou součást ulice", () => {
  const troubles = (loc, area = "Viz mapová příloha") => `<select><option value="">-- Všechny obce --</option></select>
<table><tr><th>Datum</th><th>Plánované ukončení orientačně</th><th>Číslo</th><th>Obec</th><th>Předběžná lokalizace poruchy</th><th>Dotčená oblast</th><th>Zobrazení dotčené oblasti</th><th>Způsob náhradního zásobování</th><th>Typ poruchy</th></tr>
<tr><td>21.12.2026</td><td>22.12.2026 15:00</td><td>126841</td><td>Sviadnov</td><td>${loc}</td><td>${area}</td><td><a>Zobrazit</a></td><td>Bez náhradního zásobování</td><td>Ověřená</td></tr></table>`;
  const planned = "<table><tr><th>Číslo</th></tr></table>";
  const [t] = parseSmvak(troubles("Sviadnov, Na drahách 434 – selhání funkce přípojkového uzávěru"), planned);
  assert.deepEqual(t.streets, ["Na drahách"]);
  assert.deepEqual(t.addresses, [{ t: "Na drahách 434", s: "Na drahách", cp: "434", co: null }]);
  assert.equal(t.addressesCount, 1);
  assert.deepEqual(parseSmvak(troubles("Sviadnov, Na drahách 434 - selhání funkce přípojkového uzávěru"), planned)[0].addresses, t.addresses); // i s pomlčkou
  // bez „přípojka“ je to porucha na řadu – celá ulice, žádná adresa
  assert.deepEqual(parseSmvak(troubles("Sviadnov, Na drahách 434 - porucha na řadu"), planned)[0].addresses, []);
  assert.equal(streetFromLocation("Za Humny č.parc. 698/1 - porucha na řadu DN 80 GG", ["Nový Jičín", "Loučka"]), "Za Humny");
  assert.equal(streetFromLocation("Karviná ráj, Prameny 838/10 - vývěr vody", ["Karviná", "Ráj"]), "Prameny");
  assert.deepEqual(smvakAreaStreets("ul. Prameny č.p. 822 – 826"), ["Prameny"]);
  assert.deepEqual(smvakAreaStreets("část ulice Za Humny, Jičínská, Lipová, Císařská, dle mapového podkladu"), ["Za Humny", "Jičínská", "Lipová", "Císařská"]);
});

// 7. Pelhřimovská vodárenská --------------------------------------------------------------------------------------
const pelhrDetail = (title, text) => `<html><body><nav>menu</nav><h1>${title}</h1><p>16.12.2026</p><p>${text}</p><footer>Pelhřimovská vodárenská</footer></body></html>`;
test("Pelhřimov: ulice F.B.Vaňka a čas „od 13:15 do cca 16:00“", () => {
  const o = parsePelhr(
    pelhrDetail("Havárie- Přerušení dodávky pitné vody- F. B. Vaňka", "Vážení odběratelé, z důvodu havárie vodovodu v ulici F.B.Vaňka bude přerušena dodávka pitné vody dnes 16.12.2026 od 13:15 do cca 16:00 hodin. Rozsah odstávky viz příloha. Děkujeme za pochopení. Pelhřimovská vodárenská s.r.o."),
    "/havarie-preruseni-dodavky-pitne-vody-f-b-vanka/",
    "2026-12-16T10:00",
  );
  assert.deepEqual([o.streets, o.start, o.endEst, o.geoQuery], [["F. B. Vaňka"], "2026-12-16T13:15", "2026-12-16T16:00", "F. B. Vaňka, Pelhřimov"]);
  const v = parsePelhr(pelhrDetail("Přerušení dodávky pitné vody", "Vážení odběratelé, v ulicích V Habřinách, Habrová a Nad Řekou bude přerušena dodávka 16.12.2026 od 9:00 do 11:00 hodin."), "/x/", "2026-12-16T08:00");
  assert.deepEqual(v.streets, ["V Habřinách", "Habrová", "Nad Řekou"]);
});

test("Pelhřimov: odkazy z úvodní stránky i ze seznamu /havarie/ (s datem)", () => {
  const list = `<ul><li class="relative group-link-underline"><img src="/a.webp" alt="x"><h2 class="mt-4"><span class="link-underline">Havárie- Přerušení dodávky pitné vody- F. B. Vaňka</span></h2><p>16.12.2026</p><a href="/havarie-preruseni-dodavky-pitne-vody-f-b-vanka/" class="biglink">Havárie- Přerušení dodávky pitné vody- F. B. Vaňka</a></li>
<li><h2><span>Ceník</span></h2><p>1.1.2026</p><a href="/cenik/" class="biglink">Ceník</a></li></ul>`;
  assert.deepEqual(pelhrList(list), [{ path: "/havarie-preruseni-dodavky-pitne-vody-f-b-vanka/", title: "Havárie- Přerušení dodávky pitné vody- F. B. Vaňka", date: "2026-12-16" }]);
  assert.deepEqual(pelhrLinks(`<h3 class="h2">Havárie vodovodu- Ostrovec</h3><p>10.11.2026</p><a href="/havarie-vodovodu-ostrovec/">`), ["/havarie-vodovodu-ostrovec/"]);
});

// 8. MěVaK Dvůr Králové -------------------------------------------------------------------------------------------
test("timesFromText: „v čase (cca) H:MM-H:MM“ bez „od“", () => {
  assert.deepEqual(timesFromText("dnes dne 9.12.2026 došlo k havárii. Bude provedena odstávka pitné vody v čase cca 9:30-13:30. Děkujeme"), { day: "2026-12-09", start: "2026-12-09T09:30", end: "2026-12-09T13:30" });
  assert.equal(timesFromText("proběhne odstávka pitné vody dne 12.12.2026 v čase 10:30 - 12:00 hodin").end, "2026-12-12T12:00");
  assert.equal(timesFromText("dne 10.12.2026 od 7:30 do cca 11:00 hodin").end, "2026-12-10T11:00"); // původní tvar beze změny
  assert.equal(timesFromText("dne 10.12.2026 v čase přerušení bude voda").end, "2026-12-10T23:59");
});

test("MěVaK Dvůr Králové: čas bez „od“ a titulek „ul. Sadová, část R. A. Dvorského, Přímá - odstávka pitné vody“", () => {
  const page = (title, text) => `<html><body><h1>${title}</h1><div>Vážení odběratelé ${text} Děkujeme za pochopení</div></body></html>`;
  const z = parseMevakdk(page("Havárie vodovodního řadu Zboží", "dnes dne 9.12.2026 došlo k havárii vodovodního řadu v části Zboží. Bude provedena odstávka pitné vody v čase cca 9:30-13:30."), "/hlasene-poruchy/zbozi", "2026-12-09T08:00");
  assert.deepEqual([z.start, z.endEst, z.castObce], ["2026-12-09T09:30", "2026-12-09T13:30", "Zboží"]);
  const s = parseMevakdk(page("Havárie vodovodního řadu ul. Sadová, část R. A. Dvorského, Přímá - odstávka pitné vody", "zítra tj. 5.11.2026 od 7:00 hodin do 12:00 hodin proběhne odstávka pitné vody z důvodu opravy vodovodního řadu ve zmíněných ulicích."), "/hlasene-poruchy/sadova", "2026-11-05T06:00");
  assert.deepEqual(s.streets, ["Sadová", "R. A. Dvorského", "Přímá"]);
  assert.deepEqual([s.start, s.endEst], ["2026-11-05T07:00", "2026-11-05T12:00"]);
});

// 9. Aquaconsult --------------------------------------------------------------------------------------------------
test("Aquaconsult: oprava poruchy (omezena dodávka) ve Všenorech, ulice bez „Mapový podklad“, výčet ulic", () => {
  const post = (id, title, text, date = "2026-12-14T10:05:17") => ({ id, date, link: `https://aquaconsult.cz/${id}/`, title: { rendered: title }, content: { rendered: `<p>${text}</p>` } });
  const l = parseAquaconsult(
    [
      post(1532, "Oznámení o opravě poruchy na vodovodním řadu Karla Majera, Všenory", "Oznamujeme občanům a obyvatelům, že dne 14.12.2026 bude započata oprava poruchy na hlavním vodovodním řadu, lokalizované v ulici Karla Majera (u č.p. 95). V době opravy potrubí bude na dobu nezbytně nutnou omezena dodávka pitné vody. Děkujeme za pochopení."),
      post(1510, "Oznámení o přerušení dodávky pitné vody v Dobřichovicích dne 30. 9. 2026", "přerušení dodávky pitné vody dne 30. 9. 2026 od 8:00 do 15:0 hodin. Přerušení dodávky vody proběhne v těchto ulicích: ul. Pod Nádražím ul. Všenorská ul. Špačkova Mapový podklad odstávky vody – Příloha_Dobřichovice Náhradní zásobování nebude zajištěno."),
      post(1478, "Oznámení o přerušení dodávky pitné vody – osada Zátoka radosti, Černošice dne 20. 8. 2026", "přerušení dodávky pitné vody ... dne 20. 8. 2026 od 7:30 do 15:00 hod v ulici V Habřinách, Habrová a Nad Řekou v Černošicích. Náhradní zásobování nebude zajištěno."),
      post(1538, "Omezení provozu – závěr roku 2026", "Oznamujeme odběratelům, že ve dnech 23. prosince 2026 – 3. ledna 2027 čerpá většina zaměstnanců dovolenou. Havarijní pohotovostní služba bude k dispozici."),
    ],
    "2026-01-01T00:00",
  );
  assert.deepEqual(l.map((o) => [o.obec, o.streets]), [
    ["Všenory", ["Karla Majera"]], // „Všenorská“ ve druhém příspěvku nevyrobí obec Všenory
    ["Dobřichovice", ["Pod Nádražím", "Všenorská", "Špačkova"]],
    ["Černošice", ["V Habřinách", "Habrová", "Nad Řekou"]],
  ]);
  assert.equal(l[0].start, "2026-12-14T00:00");
});

// 10. VaK Trutnov -------------------------------------------------------------------------------------------------
test("VaK Trutnov: „v lokalitě Pietteho náměstí, obec Svoboda nad Úpou“", () => {
  const card = (text) => `<li class="a post-card"><span class="fusion-tb-published-date">22. 12. 2026</span><div class="fusion-content-tb fusion-content-tb-1">${text}</div></li>`;
  const [o] = parseVaktu(card("Vážení zákazníci, z důvodu opravy havárie vodovodního řadu v lokalitě Pietteho náměstí, obec Svoboda nad Úpou, je omezena dodávka vody v této lokalitě. Předpokládané ukončení prací je 15. hod."), "2026-12-22T08:00");
  assert.deepEqual([o.obec, o.streets, o.endEst], ["Svoboda nad Úpou", ["Pietteho náměstí"], "2026-12-22T15:00"]);
  // lokalita bez náměstí/ulice (část obce, popis místa) ulici nedostane
  const [m] = parseVaktu(card("Vážení zákazníci, z důvodu havárie je omezena dodávka vody v lokalitě pod hřbitovem, obec Mladé Buky. Předpokládané ukončení prací je 15. hod."), "2026-12-22T08:00");
  assert.deepEqual(m.streets, []);
});

// 11. CHEVAK ------------------------------------------------------------------------------------------------------
test("CHEVAK: „17. listopadu 12 a 14“ a „Husova 12 a 14“", () => {
  const row = (u) => `<table class="aktualni-poruchy x"><thead><tr><th>Od</th></tr></thead><tr><td>29.12.2026 8:00</td><td>29.12.2026 18:00</td><td>Cheb</td><td>${u}</td><td>Havárie</td></tr></table>`;
  const s = (u) => parseChevak(row(u), "2026-12-29T07:00")[0].streets;
  assert.deepEqual(s("17. listopadu 12 a 14"), ["17. listopadu"]);
  assert.deepEqual(s("Husova 12 a 14"), ["Husova"]);
  assert.deepEqual(s("Husova 12, 14, 16 a Nová 3"), ["Husova", "Nová"]);
  assert.deepEqual(s("Petra Bezruče 31, U Stadionu"), ["Petra Bezruče", "U Stadionu"]);
});

// 12. PREdistribuce -----------------------------------------------------------------------------------------------
test("PRE: čísla za poznámkou za pomlčkou jsou adresy téže ulice", () => {
  const r = parsePreLines(["Silurská 1001/20 - plynová kotelna, 1008/10, 1009/12", "Slavínského 5 - stavba před TS, vl. spotřeba RS 901"]);
  assert.deepEqual(r.addresses.map((a) => a.t), ["Silurská 1001/20", "Silurská 1008/10", "Silurská 1009/12", "Slavínského 5"]);
  assert.deepEqual(r.notes, ["Silurská: plynová kotelna", "Slavínského: stavba před TS, vl. spotřeba RS 901"]);
});

// 13. PPD + cutText -----------------------------------------------------------------------------------------------
test("cutText: zkrátí na hranici slova", () => {
  assert.equal(cutText("krátký text", 400), "krátký text");
  assert.equal(cutText("Pokud to klimatické podmínky dovolí, dokončíme", 25), "Pokud to klimatické…");
  assert.equal(cutText("", 10), "");
});

test("PPD: popis bez „Pohotovostní dispečink na lince …“ a useknutý na hranici slova", () => {
  const section = (p) => `<section class="detail-text prose reveal"><p>Z důvodu závady na plynárenském zařízení došlo k přerušení dodávek plynu 671 odběratelům Prahy 5. Dotčeny jsou ulice: Bedrnova, Brdlíkova.</p>${p}<p>V případě potřeby kontaktujte náš Pohotovostní <strong>dispečink na lince 1239</strong>.</p><p>Vaše Pražská plynárenská Distribuce, a.s.</p></section>`;
  const card = { title: "Porucha na plynárenském zařízení / Praha 5 - přerušení dodávek plynu", lead: "", date: "2026-12-06", url: "https://www.ppdistribuce.cz/cs/aktuality/b" };
  const o = parsePpdDetail(section("<p>Obnovení dodávek plynu předpokládáme dnes v pozdních večerních hodinách.</p>"), card, "2026-12-06T10:00");
  assert.doesNotMatch(o.description, /dispečink|lince|1239|kontaktujte/);
  // dlouhý popis, na jehož konci by se dřív usekla „linka“ uprostřed čísla
  const long = parsePpdDetail(section(`<p>${"Na opravě intenzivně pracují posádky. ".repeat(10)}</p>`), card, "2026-12-06T10:00");
  assert.ok(long.description.length <= 401);
  assert.ok(long.description.endsWith("…"));
  const lastWord = long.description.slice(0, -1).split(/\s+/).pop(); // celé slovo, ne useknuté
  assert.ok(["Na", "opravě", "intenzivně", "pracují", "posádky."].includes(lastWord), lastWord);
});
