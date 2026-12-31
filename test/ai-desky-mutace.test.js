// Mutační posílení: src/ai-extract.js (výstup modelu, prompt, chyby) a refreshDesky (zrušení přes LLM a další větve).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EXTRACT_MODEL, EXTRACT_SYSTEM, AI_SOURCES, AI_PER_RUN, extractInput, aiCandidates, inputHash, validateExtraction, looksLikeStreet,
  extractOne, refreshAiExtract, applyAiExtract,
} from "../src/ai-extract.js";
import { refreshDesky, loadDeskyOutages } from "../src/desky.js";
import { hashKey } from "../src/sources.js";

const noNet = globalThis.fetch;
globalThis.fetch = async () => new Response("{}", { status: 503 });
test.after(() => { globalThis.fetch = noNet; });

async function kit() {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  assert.ok(db, "node:sqlite je k dispozici");
  return db;
}
const quiet = async (fn) => {
  const orig = console.log;
  const lines = [];
  console.log = (s) => lines.push(s);
  try {
    return [await fn(), lines];
  } finally {
    console.log = orig;
  }
};

// ---------- ai-extract: konstanty a prompt ----------

test("ai-extract: konstanty a systémový prompt", () => {
  assert.equal(EXTRACT_MODEL, "@cf/mistralai/mistral-small-3.1-24b-instruct");
  assert.equal(AI_PER_RUN, 8);
  assert.deepEqual([...AI_SOURCES].sort(), ["bv", "cevakweb", "hb", "hod", "kv", "khp", "km", "mb", "nachod", "pce", "prerov", "rychnov", "smvak", "spvs", "vakbr", "vaktu", "vas", "vyskov"].sort());
  assert.match(EXTRACT_SYSTEM, /^Jsi extraktor údajů z oznámení českých vodáren\. Vrať POUZE jeden JSON objekt/);
  for (const k of ["planovana", "porucha", "mozne_omezeni", "neni_vypadek", "\"ulice\"", "\"cisla\"", "\"nahradni\""]) assert.ok(EXTRACT_SYSTEM.includes(k), k);
});

test("extractInput: přesná podoba vstupu pro model", () => {
  const o = { kind: "planovana", obec: "Znojmo", castObce: "Přímětice", start: "2026-12-02T08:05", endEst: "2026-12-02T15:00", place: "Znojmo – město", description: "ul. Loucká" };
  assert.equal(extractInput(o), "Oznámení vodárny o plánovaném přerušení dodávky vody. Obec: Znojmo – Přímětice. Termín: 2.12.2026 8:05 – 2.12.2026 15:00. Místo: Znojmo – město. Popis: ul. Loucká");
  // porucha, bez části obce, bez termínu a místa; placeSrc má přednost před place
  assert.equal(extractInput({ kind: "porucha", obec: "Brno", description: "Havárie" }), "Oznámení vodárny o poruše a přerušení dodávky vody. Obec: Brno. Popis: Havárie");
  assert.equal(extractInput({ kind: "porucha", place: "nové", placeSrc: "původní", description: "x" }), "Oznámení vodárny o poruše a přerušení dodávky vody. Obec: ?. Místo: původní. Popis: x");
  // jen začátek, nevalidní čas se vynechá; chybějící popis
  assert.equal(extractInput({ kind: "planovana", obec: "A", start: "2026-01-05T00:00", endEst: "někdy" }), "Oznámení vodárny o plánovaném přerušení dodávky vody. Obec: A. Termín: 5.1.2026 0:00. Popis: ");
});

test("inputHash: závisí na modelu a vstupu, stejný vstup dá stejný klíč", () => {
  const o = { kind: "porucha", obec: "A", description: "Dlouhý popis" };
  assert.equal(inputHash(o), hashKey(`${EXTRACT_MODEL}|${extractInput(o)}`));
  assert.equal(inputHash(o), inputHash({ ...o }));
  assert.notEqual(inputHash(o), inputHash({ ...o, description: "Jiný popis" }));
});

test("aiCandidates: zdroj na seznamu, bez adres, délka popisu 12 (bez ulic) / 25 (s ulicemi)", () => {
  const mk = (over) => ({ src: "vas", description: "x".repeat(12), streets: [], addresses: [], ...over });
  assert.equal(aiCandidates([mk({})]).length, 1);
  assert.equal(aiCandidates([mk({ description: "x".repeat(11) })]).length, 0);
  assert.equal(aiCandidates([mk({ streets: ["A"], description: "x".repeat(24) })]).length, 0);
  assert.equal(aiCandidates([mk({ streets: ["A"], description: "x".repeat(25) })]).length, 1);
  assert.equal(aiCandidates([mk({ src: "pre" })]).length, 0);
  assert.equal(aiCandidates([mk({ addresses: [{}] })]).length, 0);
  assert.equal(aiCandidates([mk({ description: null })]).length, 0);
  assert.deepEqual(aiCandidates(null), []);
  assert.deepEqual(aiCandidates(undefined), []);
});

// ---------- validateExtraction ----------

test("validateExtraction: typ, zahazování neplatných hodnot a chybějící pole", () => {
  const text = "Sladovní ulice 12";
  for (const typ of ["planovana", "porucha", "mozne_omezeni", "neni_vypadek"]) assert.equal(validateExtraction({ typ }, text).typ, typ);
  assert.deepEqual(validateExtraction({ typ: "jine" }, text), { typ: null, ulice: [], cisla: [], nahradni: null });
  assert.deepEqual(validateExtraction({}, text), { typ: null, ulice: [], cisla: [], nahradni: null });
  assert.deepEqual(validateExtraction({ typ: "planovana", ulice: "Sladovní", cisla: "12", nahradni: "true" }, text), { typ: "planovana", ulice: [], cisla: [], nahradni: null }, "špatné typy → prázdné");
  assert.equal(validateExtraction({ nahradni: true }, text).nahradni, true);
  assert.equal(validateExtraction({ nahradni: false }, text).nahradni, false);
  assert.equal(validateExtraction({ nahradni: 1 }, text).nahradni, null);
  for (const bad of [null, undefined, "x", 5, true, ""]) assert.equal(validateExtraction(bad, text), null);
  // pole (typeof object) projde a dá prázdný výsledek; nadbytečná pole se ignorují
  assert.deepEqual(validateExtraction([], text), { typ: null, ulice: [], cisla: [], nahradni: null });
  assert.deepEqual(validateExtraction({ typ: "porucha", extra: 1, obce: ["X"] }, text), { typ: "porucha", ulice: [], cisla: [], nahradni: null });
});

test("validateExtraction: ulice – předpona ul., délka 3–40, obec, čísla, stem, duplicity, tvar názvu", () => {
  const u = (ulice, text, obec = "") => validateExtraction({ ulice }, text, obec).ulice;
  assert.deepEqual(u(["ul. Loucká", "ulice Vinohrady", "Ul.Polní"], "Loucká Vinohrady Polní"), ["Loucká", "Vinohrady", "Polní"]);
  assert.deepEqual(u(["Ab", "Abc"], "Ab Abc"), ["Abc"], "kratší než 3 znaky pryč, přesně 3 platí");
  const longOk = `A${"b".repeat(39)}`;
  assert.deepEqual(u([longOk], longOk), [longOk], "40 znaků platí");
  assert.deepEqual(u([`${longOk}c`], `${longOk}c`), [], "41 znaků pryč");
  assert.deepEqual(u(["Kojetín"], "ve městě Kojetín", "Kojetín"), [], "obec není ulice");
  assert.deepEqual(u(["Kojetín"], "ve městě Kojetín", "KOJETIN"), [], "porovnání bez diakritiky a velikosti");
  assert.deepEqual(u(["Kojetín"], "ve městě Kojetín", "Přerov"), ["Kojetín"]);
  assert.deepEqual(u(["123", "17. listopadu"], "123 17. listopadu"), ["17. listopadu"], "samá čísla pryč");
  assert.deepEqual(u(["Sladovní"], "ve Sladovní ulici"), ["Sladovní"], "stem 'sladovn'");
  assert.deepEqual(u(["Sladovní"], "ve Sladovní ulici"), ["Sladovní"]);
  assert.deepEqual(u(["Lesní"], "v ulici Lesn"), [], "stem se používá jen u názvů delších než 5 znaků");
  assert.deepEqual(u(["Husova"], "v ulici Husov"), ["Husova"], "u 6 znaků už ano");
  assert.deepEqual(u(["Zahrady"], "Zahr"), [], "kratší část textu není shoda");
  assert.deepEqual(u(["Vymyšlená"], "Loucká"), []);
  assert.deepEqual(u(["Bartoníčkova", "Bartoníčková", "Bartoníčkova"], "Bartoníčkova"), ["Bartoníčkova"], "varianty a duplicity");
  assert.deepEqual(u(["Husova", null, undefined, 7, {}], "Husova"), ["Husova"]);
  assert.deepEqual(u(["husova"], "husova"), [], "malé písmeno = není ulice");
  assert.deepEqual(u(["  Husova  "], "Husova"), ["Husova"], "ořez mezer");
});

test("looksLikeStreet: tvary názvů a zakázaná slova", () => {
  for (const s of ["Husova", "17. listopadu", "5.května", "náměstí Míru", "nám. Míru", "třída Míru", "tř. Míru", "nábřeží Svobody", "Ústecká"]) assert.equal(looksLikeStreet(s), true, s);
  for (const s of ["husova", "TESCO", "Tesco", "Lídl", "Albert", "Kaufland", "Penny", "Billa", "Globus", "Norma", "Nemocnice", "Poliklinika", "Škola", "Základní škola", "Mateřská škola", "Čerpací stanice", "Sídliště", "Zahrádkářská kolonie", "Obec", "Město", "Část obce", "Autoservis", "Myčka", "", null, undefined, "12", "nám"]) assert.equal(looksLikeStreet(s), false, String(s));
  assert.equal(looksLikeStreet("Nemocniční"), true, "zakázané slovo jen celé");
  assert.equal(looksLikeStreet("Tesco 2"), true, "jen přesná shoda s názvem obchodu");
});

test("validateExtraction: čísla domů musí být v textu a mít tvar číslo+písmeno", () => {
  const c = (cisla, text) => validateExtraction({ cisla }, text).cisla;
  assert.deepEqual(c(["12", "99", "14a", "14A", "abc", "12/3", " 12 "], "č.p. 12 a 14a"), ["12", "14a"]);
  assert.deepEqual(c(["1", "12"], "č.p. 12"), ["12"], "číslo musí sedět celé, ne jako část jiného");
  assert.deepEqual(c(["12", "12"], "12"), ["12"]);
  assert.deepEqual(c([12], "12"), ["12"], "číslo jako number se převede na řetězec");
  assert.deepEqual(c([null], "12"), []);
  assert.deepEqual(c(["12b"], "12b"), ["12b"]);
  assert.deepEqual(c(["12bc"], "12bc"), [], "víc než jedno písmeno ne");
});

// ---------- extractOne: volání modelu a chyby ----------

const o1 = { kind: "planovana", obec: "Kojetín", start: "2026-12-03T08:00", endEst: "2026-12-03T14:00", description: "Přerušení dodávky vody ve Sladovní ulici, č.p. 12" };
const ai = (fn) => ({ AI: { run: fn } });

test("extractOne: požadavek na model a různé tvary odpovědi", async () => {
  const seen = [];
  const answer = JSON.stringify({ typ: "planovana", ulice: ["Sladovní"], cisla: ["12"], nahradni: false });
  const env = ai(async (model, req) => (seen.push([model, req]), { response: answer }));
  const expected = { typ: "planovana", ulice: ["Sladovní"], cisla: ["12"], nahradni: false };
  assert.deepEqual(await extractOne(env, o1), expected);
  const [[model, req]] = seen;
  assert.equal(model, EXTRACT_MODEL);
  assert.deepEqual(req, {
    messages: [{ role: "system", content: EXTRACT_SYSTEM }, { role: "user", content: extractInput(o1) }],
    max_tokens: 700,
    temperature: 0,
    response_format: { type: "json_object" },
  });
  // různé obálky odpovědi
  for (const r of [answer, { response: answer }, { choices: [{ message: { content: answer } }] }, { response: JSON.parse(answer) }, `Tady je výsledek:\n\`\`\`json\n${answer}\n\`\`\` hotovo`]) {
    assert.deepEqual(await extractOne(ai(async () => r), o1), expected, JSON.stringify(r).slice(0, 40));
  }
  // response má přednost před choices
  assert.deepEqual(await extractOne(ai(async () => ({ response: answer, choices: [{ message: { content: "{}" } }] })), o1), expected);
});

test("extractOne: nevalidní a neúplný výstup modelu", async () => {
  const run = (r) => extractOne(ai(async () => r), o1);
  // validní JSON, ale vše vymyšlené → prázdný (ne null) výsledek, uloží se jako „bez ulic“
  assert.deepEqual(await run({ response: '{"typ":"porucha","ulice":["Vymyšlená"],"cisla":["99"]}' }), { typ: "porucha", ulice: [], cisla: [], nahradni: null });
  assert.deepEqual(await run({ response: "{}" }), { typ: null, ulice: [], cisla: [], nahradni: null });
  assert.deepEqual(await run({ response: '{"ulice":["Sladovní"],"zbytecne":{"a":1}}' }), { typ: null, ulice: ["Sladovní"], cisla: [], nahradni: null });
  assert.deepEqual(await run({ response: '{"typ":5,"ulice":"Sladovní","cisla":{"a":1}}' }), { typ: null, ulice: [], cisla: [], nahradni: null });
  // JSON.parse vrátil neobjekt (pole/číslo/null v hranatých závorkách je okolo „{…}“, tedy objekt, ne neobjekt)
  assert.deepEqual(await run({ response: "{}" }), { typ: null, ulice: [], cisla: [], nahradni: null });
});

test("extractOne: chyby (spojení, kvóta, nečitelný JSON) → undefined a řádek v logu", async () => {
  const [r1, l1] = await quiet(() => extractOne(ai(async () => { throw new Error("quota " + "x".repeat(300)); }), o1));
  assert.equal(r1, undefined);
  assert.deepEqual(JSON.parse(l1[0]), { aiExtract: `quota ${"x".repeat(194)}` }, "zpráva se zkrátí na 200 znaků");
  const [r2, l2] = await quiet(() => extractOne(ai(async () => ({ response: "žádný json tady není" })), o1));
  assert.equal(r2, undefined);
  assert.match(JSON.parse(l2[0]).aiExtract, /JSON|Unexpected|position/);
  const [r3, l3] = await quiet(() => extractOne(ai(async () => ({ response: '{"typ": "planovana", ' })), o1));
  assert.equal(r3, undefined, "useknutý JSON");
  assert.equal(l3.length, 1);
  // prázdná odpověď = chyba parsování, ne „nic nenalezeno“
  const [r4] = await quiet(() => extractOne(ai(async () => ({})), o1));
  assert.equal(r4, undefined);
  const [r5] = await quiet(() => extractOne(ai(async () => null), o1));
  assert.equal(r5, undefined);
  const [r6, l6] = await quiet(() => extractOne(ai(async () => { throw "řetězec bez message"; }), o1));
  assert.equal(r6, undefined);
  assert.deepEqual(JSON.parse(l6[0]), { aiExtract: "řetězec bez message" });
  // chybí env.AI → TypeError se zachytí
  const [r7] = await quiet(() => extractOne({}, o1));
  assert.equal(r7, undefined);
});

// ---------- refreshAiExtract / applyAiExtract ----------

const vas = (n, over = {}) => ({ uid: `vas:${n}`, src: "vas", obec: "Znojmo", kind: "planovana", description: `celá ul. Vinohrady č. ${n}, a ul. Loucká`, streets: [], addresses: [], ...over });

test("refreshAiExtract: bez DB/AI, limit AI_PER_RUN, chyba se nezapíše, prázdný výsledek se zapíše jako NULL", async () => {
  const db = await kit();
  assert.deepEqual(await refreshAiExtract({}, [vas(1)]), { skipped: "bez DB nebo AI" });
  assert.deepEqual(await refreshAiExtract({ DB: db }, [vas(1)]), { skipped: "bez DB nebo AI" });
  assert.deepEqual(await refreshAiExtract({ AI: {} }, [vas(1)]), { skipped: "bez DB nebo AI" });
  const list = Array.from({ length: 11 }, (_, i) => vas(i + 1));
  let calls = 0;
  const env = { DB: db, AI: { run: async () => { calls++; return { response: '{"typ":"porucha","ulice":["Vinohrady"]}' }; } } };
  const r = await refreshAiExtract(env, list);
  assert.deepEqual(r, { candidates: 11, new: 8, withStreets: 8, empty: 0 });
  assert.equal(calls, 8);
  const row = await db.prepare("SELECT hash, src, data, model, at FROM ai_extract WHERE hash = ?").bind(inputHash(list[0])).first();
  assert.equal(row.src, "vas");
  assert.equal(row.model, EXTRACT_MODEL);
  assert.deepEqual(JSON.parse(row.data), { typ: "porucha", ulice: ["Vinohrady"], cisla: [], nahradni: null });
  assert.equal(Number.isNaN(Date.parse(row.at)), false);
  // zbylé 3 další běh
  const r2 = await refreshAiExtract(env, list);
  assert.deepEqual(r2, { candidates: 11, new: 3, withStreets: 3, empty: 0 });
  assert.equal(calls, 11);
  // chyba modelu: nic se nezapíše (zkusí se příště); „bez ulic“ se zapíše jako výsledek s prázdným polem
  const db2 = await kit();
  const l2 = [vas(1), vas(2), vas(3)];
  let i = 0;
  const env2 = { DB: db2, AI: { run: async () => { i++; if (i === 1) throw new Error("kvóta"); return { response: i === 2 ? "{}" : '{"typ":"neni_vypadek"}' }; } } };
  const [r3] = await quiet(() => refreshAiExtract(env2, l2));
  assert.deepEqual(r3, { candidates: 3, new: 3, withStreets: 0, empty: 2 });
  assert.equal((await db2.prepare("SELECT COUNT(*) n FROM ai_extract").first()).n, 2);
  assert.equal((await db2.prepare("SELECT 1 x FROM ai_extract WHERE hash = ?").bind(inputHash(l2[0])).first()), null);
  // model vrátil neplatný objekt → validateExtraction vrátil null? (pole {} dává objekt, null dává jen null/neobjekt)
  const db3 = await kit();
  const env3 = { DB: db3, AI: { run: async () => ({ response: "{}" }) } };
  await refreshAiExtract(env3, [vas(1)]);
  assert.equal((await db3.prepare("SELECT data FROM ai_extract").first()).data, JSON.stringify({ typ: null, ulice: [], cisla: [], nahradni: null }));
  // bez kandidátů
  assert.deepEqual(await refreshAiExtract(env3, [{ src: "pre", description: "x".repeat(50) }]), { candidates: 0, new: 0, withStreets: 0, empty: 0 });
});

test("refreshAiExtract: více než 90 uložených výsledků se načte po dávkách", async () => {
  const db = await kit();
  const list = Array.from({ length: 95 }, (_, i) => vas(i + 1));
  for (const o of list) await db.prepare("INSERT INTO ai_extract (hash, src, data, model, at) VALUES (?, 'vas', NULL, 'm', 'a')").bind(inputHash(o)).run();
  const r = await refreshAiExtract({ DB: db, AI: { run: async () => assert.fail("vše už je uloženo") } }, list);
  assert.deepEqual(r, { candidates: 95, new: 0, withStreets: 0, empty: 0 });
});

test("applyAiExtract: doplnění ulic, typ modelu jen kde pravidla nic nenašla, nominativ, shody s existujícími", async () => {
  const db = await kit();
  const save = (o, data) => db.prepare("INSERT INTO ai_extract (hash, src, data, model, at) VALUES (?, ?, ?, 'm', 'a')").bind(inputHash(o), o.src, data == null ? null : JSON.stringify(data)).run();
  assert.equal(await applyAiExtract(null, [vas(1)]), 0);
  assert.equal(await applyAiExtract(db, []), 0);
  assert.equal(await applyAiExtract(db, [{ src: "pre", description: "x".repeat(40) }]), 0);
  const a = vas(1, { place: "Znojmo" });
  const b = vas(2, { streets: ["Na Skalce"], description: "Dostojevského a Na Skalce č. 2, delší text" });
  const c = vas(3);
  const d = vas(4);
  const e = vas(5);
  const f = vas(6);
  const g = vas(7, { place: "Znojmo", streets: ["Gagarinova"], description: "Gagarinova a ul. Husova – delší popis" });
  await save(a, { typ: "planovana", ulice: ["Svatojanského náměstí", "Husova", "husova", "TESCO", "Husová"] });
  await save(b, { typ: "neni_vypadek", ulice: ["Skalka", "Tolstého", "Gagarinova"] });
  await save(c, { typ: "mozne_omezeni", ulice: [] });
  await save(d, { typ: "neni_vypadek", ulice: ["Husova"] });
  await save(e, null);
  await save(f, { typ: "mozne_omezeni", ulice: ["Husova"] });
  await save(g, { typ: "mozne_omezeni", ulice: ["Gagarinova", "Husova"] });
  const list = [a, b, c, d, e, f, g];
  const n = await applyAiExtract(db, list);
  assert.equal(n, 4, "a, b, f, g");
  assert.deepEqual(a.streets, ["Svatojanského náměstí", "Husova"].map((s) => (s === "Svatojanského náměstí" ? "Svatojanské náměstí" : s)), "tvar z věty do 1. pádu, duplicity bez ohledu na diakritiku, obchod pryč");
  assert.deepEqual(a.aiStreets, a.streets);
  assert.equal(a.place, "Svatojanské náměstí, Husova · Znojmo");
  assert.equal(a.placeSrc, "Znojmo");
  assert.equal(a.maybe, undefined);
  // „Skalka“ = už známé „Na Skalce“; neni_vypadek od modelu neumlčí výpadek s ulicemi z pravidel
  assert.deepEqual(b.streets, ["Na Skalce", "Tolstého", "Gagarinova"]);
  assert.deepEqual(b.aiStreets, ["Tolstého", "Gagarinova"]);
  assert.equal(b.place, undefined, "bez place se nic nepřipisuje");
  assert.equal(c.maybe, true, "mozne_omezeni bez ulic z pravidel i z modelu");
  assert.deepEqual(c.streets, []);
  assert.equal(c.aiStreets, undefined);
  assert.equal(d.streets.length, 0, "neni_vypadek a pravidla nic → nic nedoplnit");
  assert.equal(d.aiStreets, undefined);
  assert.equal(e.streets.length, 0);
  assert.equal(f.maybe, true);
  assert.deepEqual(f.streets, ["Husova"], "mozne_omezeni jen označí, ulice se doplní");
  assert.equal(g.maybe, undefined, "pravidla ulice našla – typ modelu se nepoužije");
  assert.deepEqual(g.streets, ["Gagarinova", "Husova"]);
  assert.equal(g.place, "Gagarinova, Husova · Znojmo");
});

test("applyAiExtract: místo s ' · ' se nepřepisuje, přes 3 ulice „a další“, chyba čtení D1 = 0", async () => {
  const db = await kit();
  const a = vas(1, { place: "Starý · Znojmo" });
  const b = vas(2, { place: "Znojmo" });
  const ul = ["Aaa", "Bbb", "Ccc", "Ddd"].map((s) => `${s}ova`);
  for (const o of [a, b]) await db.prepare("INSERT INTO ai_extract (hash, src, data, model, at) VALUES (?, 'vas', ?, 'm', 'a')").bind(inputHash(o), JSON.stringify({ typ: "planovana", ulice: ul })).run();
  assert.equal(await applyAiExtract(db, [a, b]), 2);
  assert.equal(a.place, "Starý · Znojmo");
  assert.equal(b.place, "Aaaova, Bbbova, Cccova a další · Znojmo");
  assert.deepEqual(b.streets, ul);
  const broken = { prepare: () => { throw new Error("D1 down"); } };
  assert.equal(await applyAiExtract(broken, [vas(9)]), 0);
});

// ---------- refreshDesky end-to-end ----------

const fx = (f) => readFileSync(new URL(`./fixtures/desky/${f}`, import.meta.url), "utf8");
const NOW = new Date("2026-12-02T10:00:00Z");
const item = (title, url, vyveseno = "2026-11-20") => ({ název: { cs: title }, vyvěšení: { datum: vyveseno }, dokument: [{ url }] });
const boardJson = (...items) => JSON.stringify({ informace: items });
const BOARD = "https://obec.cz/deska";
const run = (env, texts, items, extra = {}) =>
  refreshDesky(env, { now: NOW, boards: [BOARD], htmlBoards: [], fetcher: async () => boardJson(...items), text: async (_e, u) => (typeof texts === "function" ? texts(u) : texts[u]), ...extra });
const stored = async (db) => (await db.prepare("SELECT url, kind, data, note, at FROM desky ORDER BY url").all()).results;
const EL = "Oznámení o přerušení dodávky elektrické energie";
const ZR = "Oznámení o zrušení plánovaného přerušení dodávky elektrické energie č. 110061117365";
const pad = "\nVyřizuje Úsek dispečinku, děkujeme za pochopení a omlouváme se za případné nepříjemnosti.";
// zrušení bez šablony ČEZ/EG.D (parseNotice nic nenajde) – rozpozná ho jen model
const CANCEL_TEXT = `Dobrý den, tímto rušíme odstávku elektřiny číslo 110061117365 plánovanou na 9. 12. 2026 v obci Kojetín.${pad}`;
const llmCancel = { cislo: "110061117365", od: "2026-12-09T07:30", do: "2026-12-09T14:30", distributor: "cez", zruseno: true, mista: [] };
const llmEl = { cislo: "110061199999", od: "2026-12-10T07:30", do: "2026-12-10T14:30", distributor: "cez", mista: [{ obec: "Kojetín", ulice: "Sladovní", cisla_popisna: ["12"] }] };
const EL_TEXT = `Odstávka elektřiny číslo 110061199999 dne 10. 12. 2026 od 7:30 do 14:30 v obci Kojetín, ulice Sladovní č.p. 12.${pad}`;

test("refreshDesky: zrušení (zruseni) bez adres přes LLM se uloží a vyřadí odpovídající odstávku", async () => {
  const db = await kit();
  const reqs = [];
  const env = { DB: db, AI: { run: async (m, req) => (reqs.push([m, req]), { response: JSON.stringify(llmCancel) }) } };
  // původní odstávka se stejným číslem
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('p', 'b', 'https://x.cz/puvodni', 't', 'v', 'el', ?, NULL, ?)").bind(JSON.stringify([{ distributor: "cezd", id: "110061117365", start: "2026-12-09T07:30", end: "2026-12-09T14:30", towns: ["Kojetín"], addresses: [{ obec: "Kojetín", s: "Sladovní", cp: "12" }] }]), NOW.toISOString()).run();
  assert.equal((await loadDeskyOutages(db, { now: NOW })).length, 1);
  const r = await run(env, { "https://o.cz/z.pdf": CANCEL_TEXT }, [item(ZR, "https://o.cz/z.pdf")]);
  assert.deepEqual([r.new, r.parsed, r.llm, r.failed], [1, 1, 1, 0]);
  assert.equal(reqs.length, 1);
  assert.equal(reqs[0][0], EXTRACT_MODEL);
  const row = (await stored(db)).find((x) => x.url === "https://o.cz/z.pdf");
  assert.equal(row.kind, "zruseni");
  assert.equal(row.note, null, "zrušení bez adres není „bez adres“ k ladění");
  assert.deepEqual(JSON.parse(row.data), [{ distributor: "cezd", id: "110061117365", start: "2026-12-09T07:30", end: "2026-12-09T14:30", towns: [], addresses: [], zruseno: true, via: "llm" }]);
  assert.deepEqual(await loadDeskyOutages(db, { now: NOW }), [], "odstávka se stejným číslem je zrušená");
});

test("refreshDesky: stejný LLM výstup bez adres u běžného oznámení (el) se nepoužije – uloží se text jako poznámka", async () => {
  const db = await kit();
  const env = { DB: db, AI: { run: async () => ({ response: JSON.stringify({ ...llmCancel, zruseno: false }) }) } };
  const title = `${EL} č. 110061117365`;
  const r = await run(env, { "https://o.cz/a.pdf": CANCEL_TEXT }, [item(title, "https://o.cz/a.pdf")]);
  assert.deepEqual([r.parsed, r.llm], [0, 1]);
  const [row] = await stored(db);
  assert.equal(row.kind, "el");
  assert.equal(row.data, null);
  assert.equal(row.note, CANCEL_TEXT.replace(/\s+/g, " ").trim().slice(0, 600));
});

test("refreshDesky: nové oznámení přes LLM s adresami se uloží, výpadek vznikne; pak se znovu nezpracovává", async () => {
  const db = await kit();
  let calls = 0;
  const env = { DB: db, AI: { run: async () => (calls++, { response: JSON.stringify(llmEl) }) } };
  const r = await run(env, { "https://o.cz/e.pdf": EL_TEXT }, [item(EL, "https://o.cz/e.pdf")]);
  assert.deepEqual([r.boards, r.notices, r.new, r.parsed, r.llm, r.failed, r.scans], [1, 1, 1, 1, 1, 0, 0]);
  const [row] = await stored(db);
  assert.equal(row.kind, "el");
  assert.equal(row.note, null);
  assert.equal(row.at, NOW.toISOString());
  assert.deepEqual(JSON.parse(row.data), [{ distributor: "cezd", id: "110061199999", start: "2026-12-10T07:30", end: "2026-12-10T14:30", towns: ["Kojetín"], addresses: [{ obec: "Kojetín", s: "Sladovní", cp: "12" }], via: "llm" }]);
  const out = await loadDeskyOutages(db, { now: NOW });
  assert.deepEqual(out.map((o) => [o.obec, o.streets, o.sourceUrl]), [["Kojetín", ["Sladovní"], "https://o.cz/e.pdf"]]);
  const r2 = await run(env, () => assert.fail("už zpracováno"), [item(EL, "https://o.cz/e.pdf")]);
  assert.deepEqual([r2.notices, r2.new, r2.parsed, r2.llm], [1, 0, 0, 0]);
  assert.equal(calls, 1);
});

test("refreshDesky: LLM vrátil nesmysl nebo spadl → oznámení se uloží s poznámkou, běh nespadne", async () => {
  const lines = [];
  const orig = console.log;
  console.log = (s) => lines.push(s);
  try {
    for (const [ai, expectLog] of [
      [async () => { throw new Error("model nedostupný"); }, "model nedostupný"],
      [async () => ({ response: "žádný json" }), null],
      [async () => ({ response: JSON.stringify({ ...llmEl, cislo: "999999999" }) }), null], // číslo v textu není → validace null
    ]) {
      const db = await kit();
      const r = await run({ DB: db, AI: { run: ai } }, { "https://o.cz/e.pdf": EL_TEXT }, [item(EL, "https://o.cz/e.pdf")]);
      assert.deepEqual([r.parsed, r.llm, r.failed], [0, 1, 0]);
      const [row] = await stored(db);
      assert.equal(row.data, null);
      assert.equal(row.note, EL_TEXT.replace(/\s+/g, " ").trim().slice(0, 600));
      if (expectLog) assert.ok(lines.some((l) => l.includes(expectLog)), "chyba LLM se zaloguje");
    }
  } finally {
    console.log = orig;
  }
});

test("refreshDesky: zrušení – LLM bez čísla (nevalidní) se neuloží jako zrušení; šablona zrušení LLM nevolá", async () => {
  const db = await kit();
  const env = { DB: db, AI: { run: async () => ({ response: JSON.stringify({ ...llmCancel, cislo: null }) }) } };
  const r = await run(env, { "https://o.cz/z.pdf": CANCEL_TEXT }, [item(ZR, "https://o.cz/z.pdf")]);
  assert.deepEqual([r.parsed, r.llm], [0, 1]);
  const [row] = await stored(db);
  assert.equal(row.kind, "zruseni");
  assert.equal(row.data, null);
  assert.ok(row.note.startsWith("Dobrý den, tímto rušíme"));
  // rozpoznaná šablona zrušení: hotovo bez LLM
  const db2 = await kit();
  let c2 = 0; // chyba z AI.run by se v refreshDesky spolkla, proto počítadlo
  const r2 = await run({ DB: db2, AI: { run: async () => (c2++, { response: "{}" }) } }, { "https://o.cz/z.pdf": fx("cez-olomouc-zrusene.txt") }, [item(ZR, "https://o.cz/z.pdf")]);
  assert.deepEqual([r2.parsed, r2.llm, c2], [1, 0, 0]);
  assert.equal(JSON.parse((await stored(db2))[0].data)[0].via, undefined);
  // šablona zrušení bez seznamu adres je taky hotová (LLM netřeba) a uloží se bez poznámky „bez adres“
  const db4 = await kit();
  let c4 = 0;
  const bare = `UPOZORNĚNÍ\nna odstávku elektřiny\nč. 110061117365\n\ndne 26. 11. 2026 od 9:00 do 10:30 hodin\n\nPlánovaná odstávka byla zrušena.\n${"vata ".repeat(30)}`;
  const r4 = await run({ DB: db4, AI: { run: async () => (c4++, { response: "{}" }) } }, { "https://o.cz/z.pdf": bare }, [item(ZR, "https://o.cz/z.pdf")]);
  assert.deepEqual([r4.parsed, r4.llm, c4], [1, 0, 0]);
  const [z4] = await stored(db4);
  assert.deepEqual([z4.kind, z4.note, JSON.parse(z4.data)[0].addresses], ["zruseni", null, []]);
  // limit LLM_PER_RUN = 2 za běh
  const db3 = await kit();
  let c3 = 0;
  const mk = (i) => `Odstávka elektřiny číslo 11006119999${i} dne 10. 12. 2026 od 7:30 do 14:30 v obci Kojetín.${pad}`;
  const r3 = await run({ DB: db3, AI: { run: async () => (c3++, { response: "{}" }) } }, (u) => mk(u.match(/(\d)\.pdf/)[1]), [1, 2, 3].map((i) => item(`${EL} ${i}`, `https://o.cz/${i}.pdf`)));
  assert.deepEqual([r3.llm, c3, r3.new], [2, 2, 3]);
});

test("refreshDesky: stejné číslo už máme celé z jiné desky → LLM se nevolá; krátký text a plyn bez LLM", async () => {
  const db = await kit();
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('p', 'b', 'https://x.cz/puvodni', 't', 'v', 'el', ?, NULL, ?)").bind(JSON.stringify([{ distributor: "cezd", id: "110061199999", start: "2026-12-10T07:30", end: "2026-12-10T14:30", towns: ["Kojetín"], addresses: [{ obec: "Kojetín", s: "Sladovní", cp: "12" }] }]), NOW.toISOString()).run();
  const text = `UPOZORNĚNÍ na odstávku elektřiny č. 110061199999\ndne 10. 12. 2026 od 7:30 do 14:30 hodin\n${"vata ".repeat(30)}`;
  const r = await run({ DB: db, AI: { run: async () => assert.fail("číslo už máme") } }, { "https://o.cz/dalsi.pdf": text }, [item(EL, "https://o.cz/dalsi.pdf")]);
  assert.deepEqual([r.llm, r.parsed], [0, 1]);
  const row = (await stored(db)).find((x) => x.url === "https://o.cz/dalsi.pdf");
  assert.ok(row.note.startsWith("bez adres: UPOZORNĚNÍ"), "oznámení bez adres (el) se uloží s textem");
  // text do 80 znaků: LLM ne
  const db2 = await kit();
  const short = "x".repeat(80);
  const r2 = await run({ DB: db2, AI: { run: async () => assert.fail("krátký text") } }, { "https://o.cz/k.pdf": short }, [item(EL, "https://o.cz/k.pdf")]);
  assert.deepEqual([r2.llm, r2.parsed], [0, 0]);
  // text o 81 znacích už LLM dostane
  const db3 = await kit();
  let c = 0;
  await run({ DB: db3, AI: { run: async () => (c++, { response: "{}" }) } }, { "https://o.cz/k.pdf": "x".repeat(81) }, [item(EL, "https://o.cz/k.pdf")]);
  assert.equal(c, 1);
});

test("refreshDesky: OpenRouter s klíčem a modelem, při chybě záloha na Workers AI", async () => {
  const calls = [];
  const orig = globalThis.fetch;
  let mode = "ok";
  globalThis.fetch = async (url, init) => {
    calls.push([url, JSON.parse(init.body), init.headers]);
    if (mode === "ok") return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(llmEl) } }] }), { status: 200 });
    return new Response("{}", { status: 402 });
  };
  const [, logged] = await quiet(async () => {
    try {
      const db = await kit();
      const env = { DB: db, AI: { run: async () => assert.fail("OpenRouter stačí") }, OPENROUTER_API_KEY: "test-klic", NOTICE_MODEL: "vendor/model-x" };
      const r = await run(env, { "https://o.cz/e.pdf": EL_TEXT }, [item(EL, "https://o.cz/e.pdf")]);
      assert.deepEqual([r.parsed, r.llm], [1, 1]);
      assert.equal(calls[0][0], "https://openrouter.ai/api/v1/chat/completions");
      assert.equal(calls[0][1].model, "vendor/model-x");
      assert.equal(calls[0][1].max_tokens, 1500);
      assert.equal(calls[0][2].Authorization, "Bearer test-klic");
      assert.equal(calls[0][1].messages[0].role, "system");
      assert.match(calls[0][1].messages[1].content, /110061199999/);
      // chyba OpenRouteru → Workers AI
      mode = "err";
      const db2 = await kit();
      let ran = 0;
      const env2 = { ...env, DB: db2, AI: { run: async () => (ran++, { response: JSON.stringify(llmEl) }) } };
      const r2 = await run(env2, { "https://o.cz/e.pdf": EL_TEXT }, [item(EL, "https://o.cz/e.pdf")]);
      assert.deepEqual([r2.parsed, ran], [1, 1]);
      // bez NOTICE_MODEL se OpenRouter nevolá
      calls.length = 0;
      const db3 = await kit();
      await run({ DB: db3, AI: { run: async () => ({ response: "{}" }) }, OPENROUTER_API_KEY: "k" }, { "https://o.cz/e.pdf": EL_TEXT }, [item(EL, "https://o.cz/e.pdf")]);
      assert.equal(calls.length, 0);
    } finally {
      globalThis.fetch = orig;
    }
  });
  assert.ok(logged.some((l) => l.includes("OpenRouter 402")));
});

test("refreshDesky: chyba stažení PDF → poznámka s počtem pokusů, opakování po hodině a nejvýš 3×", async () => {
  const db = await kit();
  const env = { DB: db, AI: { run: async () => assert.fail("bez textu není co číst") } };
  const boom = () => { throw new Error("HTTP 500"); };
  const r = await run(env, boom, [item(EL, "https://o.cz/e.pdf")]);
  assert.deepEqual([r.failed, r.parsed], [1, 0]);
  assert.equal((await stored(db))[0].note, "chyba (1/3): HTTP 500");
  // do hodiny se nezkouší znovu
  const r2 = await run(env, () => assert.fail("příliš brzy"), [item(EL, "https://o.cz/e.pdf")], { now: new Date(NOW.getTime() + 3000e3) });
  assert.equal(r2.new, 0);
  // po hodině se zkusí a uloží výsledek (UPDATE jen u řádků bez dat)
  const later = new Date(NOW.getTime() + 3601e3);
  const r3 = await run(env, boom, [item(EL, "https://o.cz/e.pdf")], { now: later });
  assert.deepEqual([r3.new, r3.failed], [1, 1]);
  const [row] = await stored(db);
  assert.equal(row.note, "chyba (2/3): HTTP 500");
  assert.equal(row.at, later.toISOString());
});

test("ai-extract: zbylé hranice – mezery v textu a obci, přesně 3 ulice, tvar z věty vs. už známá ulice", async () => {
  assert.deepEqual(validateExtraction({ ulice: ["Za Splavem"] }, "ulice Za   Splavem\n č. 1").ulice, ["Za Splavem"], "vícenásobné mezery v textu");
  assert.deepEqual(validateExtraction({ ulice: ["Kojetín"] }, "Kojetín", "  Kojetín  ").ulice, [], "obec s mezerami okolo");
  const db = await kit();
  const ins = (o, ulice) => db.prepare("INSERT INTO ai_extract (hash, src, data, model, at) VALUES (?, 'vas', ?, 'm', 'a')").bind(inputHash(o), JSON.stringify({ typ: "planovana", ulice })).run();
  const three = vas(1, { place: "Znojmo" });
  const known = vas(2, { streets: ["Svatojanské náměstí"], description: "Svatojanského náměstí a okolí, delší popis" });
  await ins(three, ["Aaaova", "Bbbova", "Cccova"]);
  await ins(known, ["Svatojanského náměstí"]);
  assert.equal(await applyAiExtract(db, [three, known]), 1);
  assert.equal(three.place, "Aaaova, Bbbova, Cccova · Znojmo", "přesně 3 ulice bez „a další“");
  assert.deepEqual(known.streets, ["Svatojanské náměstí"], "tvar z věty = už známá ulice, nepřidá se podruhé");
  assert.equal(known.aiStreets, undefined);
});
