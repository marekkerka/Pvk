import { test } from "node:test";
import assert from "node:assert/strict";
import { scrubPii, pruneDebugData } from "../src/privacy.js";
import { storedSample } from "../src/probes.js";
import { memoryD1 } from "./d1.js";

test("scrubPii: e-maily, telefony a kontaktní osoby pryč, adresy a termíny zůstanou", () => {
  const t = "Vyřizuje: Jan Novák\nInfo na tel. 602 123 456 nebo +420602123456, jan.novak@example.cz\nČeská 12, č. p. 345, 1.12.2026 7:30–15:00, PSČ 370 01\nDotazy posílejte na petra.svobodova@obec-test.cz, děkujeme.";
  const s = scrubPii(t);
  assert.doesNotMatch(s, /Novák|602|example|svobodova|obec-test/);
  assert.match(s, /Dotazy posílejte na \[e-mail\], děkujeme\./); // e-mail bez popisku kontaktu (samostatné pravidlo)
  assert.match(s, /Česká 12, č\. p\. 345, 1\.12\.2026 7:30–15:00, PSČ 370 01/);
  assert.match(s, /Vyřizuje: \[skryto\]/);
  assert.equal(scrubPii(null), null);
});

test("storedSample: odkazy tel: a mailto: bez čísla a adresy", () => {
  const s = storedSample('<a href="tel:+420602123456">volejte</a> <a href="mailto:a@b.cz">psát</a><script>x</script>');
  assert.doesNotMatch(s, /602123456|a@b\.cz|script/);
});

test("pruneDebugData: staré poznámky a vzorky pryč, data zůstanou", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("bez node:sqlite");
  const now = new Date("2026-12-20T03:00:00Z");
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('a','b','u','t','2026-12-01','el','[1]','stará','2026-12-01T00:00:00Z')").run();
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('b','b','u','t','2026-12-15','el',NULL,'nová','2026-12-15T00:00:00Z')").run();
  const put = (k, v) => db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").bind(k, JSON.stringify(v)).run();
  await put("probe:x", { hash: "h", sample: "<p>old</p>", since: "2026-12-01T00:00:00Z", at: "2026-12-19T00:00:00Z" });
  await put("probe:x:prvni", { sample: "<p>old</p>", at: "2026-12-01T00:00:00Z" });
  await put("probe:y", { hash: "h", sample: "<p>new</p>", since: "2026-12-18T00:00:00Z" });
  await put("probe:x:v:2026-12-01T00:00:00.000Z", { sample: "<p>old</p>", at: "2026-12-01T00:00:00Z" });
  await put("probe:x:v:2026-12-19T00:00:00.000Z", { sample: "<p>new</p>", at: "2026-12-19T00:00:00Z" });
  const r = await pruneDebugData(db, now);
  assert.deepEqual(r, { notes: 1, samples: 3 });
  assert.deepEqual((await db.prepare("SELECT k FROM meta WHERE k LIKE 'probe:x:v:%'").all()).results.map((x) => x.k), ["probe:x:v:2026-12-19T00:00:00.000Z"], "historie vzorků také jen 14 dní");
  const rows = (await db.prepare("SELECT hash, data, note FROM desky ORDER BY hash").all()).results;
  assert.deepEqual(rows.map((x) => [x.hash, x.data, x.note]), [["a", "[1]", null], ["b", null, "nová"]]);
  const x = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:x'").first()).v);
  assert.equal(x.sample, null);
  assert.equal(x.hash, "h");
  assert.equal(await db.prepare("SELECT 1 FROM meta WHERE k = 'probe:x:prvni'").first(), null);
  assert.ok(JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'probe:y'").first()).v).sample);
});

test("scrubPii: přesný výstup – telefony ve všech zápisech, e-maily, odkazy, popisky kontaktů", () => {
  assert.equal(scrubPii("volejte 602 123 456 teď"), "volejte [telefon] teď");
  assert.equal(scrubPii("pražská linka 222 333 444 a 999 888 777"), "pražská linka [telefon] a [telefon]");
  assert.equal(scrubPii("volejte 602-123-456 a 602.123.456 teď"), "volejte [telefon] a [telefon] teď");
  assert.equal(scrubPii("00420 602 123 456 a +420-602-123-456 a +420602123456"), "[telefon] a [telefon] a [telefon]");
  assert.equal(scrubPii("pište jan.novak@example.cz, a+b@x-y.co.uk."), "pište [e-mail], [e-mail].");
  assert.equal(scrubPii('<a href="mailto:a@b.cz">psát</a>'), '<a href="mailto:[skryto]">psát</a>');
  // číslo, které není telefon (málo číslic, začíná 1, PSČ + číslo domu), zůstane
  assert.equal(scrubPii("bez čísla 12 345 678 nebo 123 456 789 0"), "bez čísla 12 345 678 nebo 123 456 789 0");
  assert.equal(scrubPii("PSČ 370 01, č. 123"), "PSČ 370 01, č. 123");
  // každý popisek kontaktu: zbytek řádku pryč, další řádek zůstane
  assert.equal(scrubPii("Kontakt: a\nOdpovědný pracovník: X\nTelefon : 123"), "Kontakt: [skryto]\nOdpovědný pracovník: [skryto]\nTelefon: [skryto]");
  assert.equal(scrubPii("Zpracoval. Karel\nZpracovala: Eva\nMobil: 777"), "Zpracoval: [skryto]\nZpracovala: [skryto]\nMobil: [skryto]");
  assert.equal(scrubPii("podepsáno: Karel\nDalší řádek"), "podepsáno: [skryto]\nDalší řádek");
  assert.equal(scrubPii("Podepsána: Eva"), "Podepsána: [skryto]");
  assert.equal(scrubPii("Odpovědná osoba: Z\nPodpis: Q"), "Odpovědná osoba: [skryto]\nPodpis: [skryto]");
  assert.equal(scrubPii("Kontaktní osoba: K"), "Kontaktní osoba: [skryto]");
  // jen slovo bez dvojtečky/tečky a slovo uvnitř jiného slova se nemaže
  assert.equal(scrubPii("NEVYŘIZUJE x, kontakty jsou na webu"), "NEVYŘIZUJE x, kontakty jsou na webu");
  assert.equal(scrubPii("nevyřizuje: Z"), "nevyřizuje: Z", "popisek jen na hranici slova");
  assert.equal(scrubPii("Podepsán: A\nPodepsáno: B\nPodepsána: C"), "Podepsán: [skryto]\nPodepsáno: [skryto]\nPodepsána: [skryto]");
  // limit 120 znaků za popiskem
  assert.equal(scrubPii("vyřizuje: " + "x".repeat(130)), "vyřizuje: [skryto]" + "x".repeat(10));
  assert.equal(scrubPii(""), "");
  assert.equal(scrubPii(undefined), undefined);
  assert.equal(scrubPii(12345), "12345");
});

test("storedSample: skripty, styly, komentáře a SVG pryč, mezery sloučené, odkazy tel:/mailto: bez cíle", () => {
  const s = storedSample('<a href="tel:+420602123456">volejte</a> <a href="mailto:a@b.cz">psát</a><script>x</script><style>a{}</style><!-- c --> a    b <svg><g/></svg>ok\n\n\nkonec');
  assert.doesNotMatch(s, /602|a@b|script|style|svg|<!--/);
  assert.match(s, /mailto:\[skryto\]/);
  assert.match(s, / a b ok konec$/);
  assert.equal(storedSample(null), "");
  assert.equal(storedSample("x".repeat(70000)).length, 60000);
});

test("scrubPii: mobil bez mezer (začátek 6/7) se skryje, devítimístná čísla EG.D a jiná čísla zůstanou", async () => {
  const { scrubPii } = await import("../src/privacy.js");
  assert.equal(scrubPii("volejte 777123456 nebo 602123456."), "volejte [telefon] nebo [telefon].");
  assert.equal(scrubPii("odběrné místo 260540364, č. p. 1234, PSČ 41501"), "odběrné místo 260540364, č. p. 1234, PSČ 41501");
  // delší číslo (EAN, 10+ číslic) ani číslo v delším řetězci se nemění
  assert.equal(scrubPii("EAN 8591824000123456 a 7771234567"), "EAN 8591824000123456 a 7771234567");
  assert.equal(scrubPii("ID A777123456"), "ID A777123456");
});
