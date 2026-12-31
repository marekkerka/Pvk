// Čtení popisů výpadků jazykovým modelem (Workers AI, Mistral Small 3.1) – ADR 0019.
// Doplňuje ulice u výpadků, kde je zdroj uvádí jen v textu (VAS, SmVaK, KHP, Přerov…). Model vybraný
// na sadě test/fixtures/ai-extract-eval.json (docs/ai-vyhodnoceni.md). Každá ulice musí být doslova
// ve zdrojovém textu; výsledek jen doplňuje pravidla, nic nepřepisuje.

import { hashKey, nominativeStreet } from "./sources.js";

export const EXTRACT_MODEL = "@cf/mistralai/mistral-small-3.1-24b-instruct";
/** Zdroje, jejichž popisy čteme (obec + volný text, ulice často jen v popisu). */
export const AI_SOURCES = new Set(["cevakweb", "vas", "smvak", "khp", "prerov", "nachod", "rychnov", "vyskov", "hb", "bv", "pce", "km", "mb", "spvs", "kv", "hod", "vakbr", "vaktu"]);
/** Nových textů nejvýš za jeden běh AI cronu (~21 neuronů na text, denní kvóta 10 000). */
export const AI_PER_RUN = 8;

export const EXTRACT_SYSTEM = `Jsi extraktor údajů z oznámení českých vodáren. Vrať POUZE jeden JSON objekt, žádný jiný text.
Schéma: {"typ": "planovana"|"porucha"|"mozne_omezeni"|"neni_vypadek", "obce": [string], "ulice": [string], "cisla": [string], "od": "YYYY-MM-DDTHH:MM"|null, "do": "YYYY-MM-DDTHH:MM"|null, "nahradni": true|false|null}
Pravidla: planovana = ohlášené přerušení dodávky s termínem; porucha = havárie nebo porucha; mozne_omezeni = jen „může dojít“, nižší tlak, kolísání tlaku; neni_vypadek = text není o výpadku vody.
obce = názvy obcí v 1. pádě (ne části obce, ne ulice). ulice = názvy ulic v 1. pádě bez „ul.“ přesně podle oficiálního názvu (např. „ve Sladovní ulici“ → „Sladovní“). cisla = čísla domů jako řetězce.
od/do: když je jen datum bez času, od = T00:00 a do = T23:59; když termín v textu není, null. Údaj jen v měsících (např. „od října do prosince“) není termín → null. Chybí-li rok, je 2026.
nahradni = true jen když je výslovně zajištěno náhradní zásobování nebo cisterna; „umožněno předzásobení“ = false; jinak null.
Nic nedomýšlej – co v textu není, dej null nebo [].`;

const fold = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Vstupní text pro model: že jde o výpadek a termín ví parser zdroje – bez nich model popis typu
 *  „Oblekovice Nová Oblekovická, Barevná“ nepozná jako oznámení a ulice nevrátí. */
const czTime = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || "");
  return m ? `${Number(m[3])}.${Number(m[2])}.${m[1]} ${Number(m[4])}:${m[5]}` : null;
};
export function extractInput(o) {
  const what = o.kind === "planovana" ? "plánovaném přerušení dodávky vody" : "poruše a přerušení dodávky vody";
  const term = [czTime(o.start), czTime(o.endEst)].filter(Boolean).join(" – ");
  return [`Oznámení vodárny o ${what}.`, `Obec: ${o.obec || "?"}${o.castObce ? ` – ${o.castObce}` : ""}.`, term ? `Termín: ${term}.` : "", (o.placeSrc ?? o.place) ? `Místo: ${o.placeSrc ?? o.place}.` : "", `Popis: ${o.description || ""}`].filter(Boolean).join(" ");
}

/**
 * Výpadky, jejichž popis má smysl číst: zdroj na seznamu, bez seznamu adres (ten je přesný). Čte se i tam,
 * kde pravidla ulice našla, pokud je popis delší volný text – pravidla ulice ve větě snadno vynechají
 * („Dostojevského 1646/7 a část ul. Tolstého“ → jen Tolstého, kontrola 4. 12.; ADR 0030).
 */
export function aiCandidates(outages) {
  return (outages || []).filter((o) => {
    if (!AI_SOURCES.has(o.src) || (o.addresses || []).length) return false;
    const len = (o.description || "").length;
    return (o.streets || []).length ? len >= 25 : len >= 12;
  });
}
export const inputHash = (o) => hashKey(`${EXTRACT_MODEL}|${extractInput(o)}`);

/**
 * Ověří výstup modelu proti textu: ulice a čísla musí ve zdroji být (ulice i ve skloňovaném tvaru –
 * shoda kmene), nesmí jít o název obce. Vrací {typ, ulice, cisla, nahradni} nebo null.
 */
export function validateExtraction(x, text, obec = "") {
  if (!x || typeof x !== "object") return null;
  const typ = ["planovana", "porucha", "mozne_omezeni", "neni_vypadek"].includes(x.typ) ? x.typ : null;
  const t = fold(text);
  const obecF = fold(obec);
  const ulice = [];
  const seen = new Set();
  for (const u of Array.isArray(x.ulice) ? x.ulice : []) {
    const s = String(u || "").replace(/^ul(ice|\.)\s*/i, "").trim();
    const f = fold(s);
    if (f.length < 3 || f.length > 40 || f === obecF || /^\d+$/.test(f)) continue;
    // název ulice: velké písmeno, „17. listopadu“ nebo náměstí/třída; ne obchody, firmy a budovy
    // („TESCO“, „Lídl“, „autoservis“, „myčka“, „Nemocnice“ – kontrola 4. 12.)
    if (!looksLikeStreet(s)) continue;
    const key = f.replace(/[^a-z0-9]/g, ""); // „Bartoníčkova“ = „Bartoníčková“
    if (seen.has(key)) continue;
    const stem = f.length > 5 ? f.slice(0, -2) : f; // „Sladovní“ → „sladovn“ najde i „ve Sladovní ulici“
    if (t.includes(f) || t.includes(stem)) {
      seen.add(key);
      ulice.push(s);
    }
  }
  const nums = new Set((t.match(/\d+[a-z]?/g) || []).map((n) => n));
  const cisla = (Array.isArray(x.cisla) ? x.cisla : []).map((c) => fold(c)).filter((c) => /^\d+[a-z]?$/.test(c) && nums.has(c));
  return { typ, ulice: [...new Set(ulice)], cisla: [...new Set(cisla)], nahradni: typeof x.nahradni === "boolean" ? x.nahradni : null };
}

/** Slova, která model občas vrátí jako ulici, ale jde o budovy, obchody nebo firmy (porovnává se bez diakritiky). */
const NOT_STREET = /^(nemocnice|poliklinika|skola|zakladni skola|materska skola|tesco|lidl|albert|kaufland|penny|billa|globus|norma|autoservis|mycka|cerpaci stanice|sidliste|zahradkarska kolonie|obec|mesto|cast obce)$/;

/** Tvar názvu ulice (ne obchod, budova, firma) – ověřuje se při čtení i při použití uloženého výsledku. */
export const looksLikeStreet = (s) => /^(\p{Lu}\p{Ll}|\d+\.\s*\p{L}|nám(ěstí|\.)\s|třída\s|tř\.\s|nábřeží\s)/u.test(String(s || "")) && !NOT_STREET.test(fold(s));

/** Jeden dotaz na model; vrátí ověřený výsledek nebo null. */
export async function extractOne(env, o) {
  const text = extractInput(o);
  try {
    const r = await env.AI.run(EXTRACT_MODEL, {
      messages: [
        { role: "system", content: EXTRACT_SYSTEM },
        { role: "user", content: text },
      ],
      max_tokens: 700,
      temperature: 0,
      response_format: { type: "json_object" },
    });
    const raw = typeof r === "string" ? r : r?.response || r?.choices?.[0]?.message?.content || "";
    const obj = typeof raw === "object" ? raw : JSON.parse(String(raw).slice(String(raw).indexOf("{"), String(raw).lastIndexOf("}") + 1));
    return validateExtraction(obj, text, o.obec);
  } catch (err) {
    console.log(JSON.stringify({ aiExtract: String(err.message || err).slice(0, 200) }));
    return undefined; // chyba spojení/kvóty – zkusit příště
  }
}

/** Načte uložené výsledky pro výpadky (po dávkách – D1 dovolí ~100 parametrů). */
async function loadResults(db, hashes) {
  const out = new Map();
  for (let i = 0; i < hashes.length; i += 90) {
    const chunk = hashes.slice(i, i + 90);
    const { results } = await db.prepare(`SELECT hash, data FROM ai_extract WHERE hash IN (${chunk.map(() => "?").join(",")})`).bind(...chunk).all();
    for (const r of results) out.set(r.hash, r.data ? JSON.parse(r.data) : null);
  }
  return out;
}

/** AI cron: přečte nové popisy (nejvýš AI_PER_RUN) a uloží výsledky. */
export async function refreshAiExtract(env, outages) {
  if (!env.DB || !env.AI) return { skipped: "bez DB nebo AI" };
  const cands = aiCandidates(outages);
  const byHash = new Map(cands.map((o) => [inputHash(o), o]));
  const known = await loadResults(env.DB, [...byHash.keys()]);
  const todo = [...byHash.entries()].filter(([h]) => !known.has(h)).slice(0, AI_PER_RUN);
  let ok = 0;
  let empty = 0;
  for (const [h, o] of todo) {
    const res = await extractOne(env, o);
    if (res === undefined) continue; // chyba – příště
    await env.DB.prepare("INSERT INTO ai_extract (hash, src, data, model, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (hash) DO NOTHING")
      .bind(h, o.src, res ? JSON.stringify(res) : null, EXTRACT_MODEL, new Date().toISOString())
      .run();
    if (res?.ulice?.length) ok++;
    else empty++;
  }
  return { candidates: cands.length, new: todo.length, withStreets: ok, empty };
}

/**
 * Hlavní cron: doplní výpadkům ulice z uložených výsledků (jedno čtení D1) – sjednocení s ulicemi z pravidel,
 * nic se nemaže. Příznak `aiStreets` = ulice doplněné modelem. Párování zůstává podle ulice (bez čísel domů).
 * Ulice doplněné později změní otisk dat (`notifyFingerprint` obsahuje ulice), upozornění se přepočítají.
 */
export async function applyAiExtract(db, outages) {
  if (!db) return 0;
  const cands = aiCandidates(outages);
  if (!cands.length) return 0;
  const res = await loadResults(db, cands.map(inputHash)).catch(() => new Map());
  let n = 0;
  for (const o of cands) {
    const r = res.get(inputHash(o));
    const own = o.streets || [];
    // typ od modelu rozhoduje jen tam, kde pravidla ulice nenašla – jinak by chybné „jen nižší tlak“
    // nebo „není výpadek“ umlčelo výpadek, který pravidla poznala správně
    if (!own.length && r?.typ === "mozne_omezeni") o.maybe = true; // jen „může dojít“ / nižší tlak – bez upozornění
    if (!r?.ulice?.length || (!own.length && r.typ === "neni_vypadek")) continue;
    const key = (x) => fold(x).replace(/[^a-z0-9]/g, "");
    const known = new Set(own.map(key));
    const added = [];
    for (const raw of r.ulice) {
      // model občas vrátí tvar z věty („Svatojanského náměstí“) – do 1. pádu, ať sedí s RÚIAN a odběry
      const u = nominativeStreet(raw) || raw;
      // „Skalka“, „Příkopech“ od modelu = už známé „Na Skalce“, „Na Příkopech“ (VAS, 24. 12.)
      if (own.some((s) => { const m = /^(?:na|k|ke|u|nad|pod|za|v|ve)\s+(.+)$/.exec(fold(s)); return m && key(raw).startsWith(key(m[1]).slice(0, Math.max(4, key(m[1]).length - 4))); })) continue;
      if (!looksLikeStreet(u) || known.has(key(u)) || known.has(key(raw))) continue; // i výsledky uložené před zpřísněním kontroly
      known.add(key(u));
      added.push(u);
    }
    if (!added.length) continue;
    o.streets = [...own, ...added];
    o.aiStreets = added;
    // text místa bez ulic („Pardubice“) doplnit o ulice od modelu (12. 12.: „Dašická“ byla jen ve `streets`);
    // vstup modelu dál z původního textu (`placeSrc`), jinak by se změnil otisk vstupu a extrakce by běžela znovu
    if (o.place && !o.place.includes(" · ")) {
      o.placeSrc ??= o.place;
      o.place = `${o.streets.slice(0, 3).join(", ")}${o.streets.length > 3 ? " a další" : ""} · ${o.placeSrc}`;
    }
    n++;
  }
  return n;
}
