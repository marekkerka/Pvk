// Úřední desky obcí (otevřená data OFN „úřední desky“, katalog NKOD) jako zdroj oznámení distributorů
// elektřiny – ADR 0026. Distributor obci posílá oznámení o plánovaném přerušení ≥ 15 dní předem a obec ho
// vyvěsí; v PDF je pevná šablona (EG.D: „Odstávka číslo“, „Vypnuté adresy“; ČEZ: „UPOZORNĚNÍ na odstávku
// elektřiny č. …“, lokality s ulicemi a čísly). U EG.D jde o jediný veřejný strojově čitelný zdroj
// (egd.cz je pro automatické dotazy zavřený), u ČEZ dostaneme vypnutí 15 dní předem místo 72 h.
// Text z PDF převádí Workers AI (`env.AI.toMarkdown`), parsery jsou obyčejné regulární výrazy.

import { fetchText } from "./http.js";
import { hashKey, timesFromText } from "./sources.js";
import { nums } from "./cez.js";
import { DESKY } from "./desky-list.js";
import { DESKY_HTML } from "./desky-html-list.js";
import { pragueNow } from "./wfs.js";
import { scrubPii } from "./privacy.js";
import { CEZ_TOWNS } from "./cez-towns.js";
import { CEZ_TOWNS_ALL } from "./cez-towns-all.js";
import { EXTRACT_MODEL } from "./ai-extract.js";
import { deskyHtmlDue, htmlBoardNotices, resolvePdf } from "./desky-html.js";

export const DESKY_PER_RUN = 5; // desek na jeden běh AI cronu (10 min) – 325 desek ≈ jednou za 10,8 h
export const PDF_PER_RUN = 3; // nových PDF na běh
const HTML_PARALLEL = 6; // HTML desek stahovaných najednou (různé servery obcí)
export const LLM_PER_RUN = 2; // nejvýš tolik oznámení na běh přes LLM (kvóta Workers AI, ~50 neuronů na text)
export const SCAN_PER_RUN = 3; // naskenovaných PDF na běh přes SubQ Savant (ADR 0031) – jako PDF_PER_RUN, ať sken nečeká ~10 h na další kolo desky
export const SUBQ_MODEL = "subq-savant-1.4";
const MAX_AGE_DAYS = 30; // starší vyvěšení neprocházíme

const norm = (t) => String(t || "").replace(/\r/g, "").replace(/[ \t ]+/g, " ");
const pad = (n) => String(n).padStart(2, "0");
const iso = (d, m, y, hm) => `${y}-${pad(m)}-${pad(d)}T${hm.length === 4 ? "0" + hm : hm}`;

/** Druh oznámení podle titulku: elektřina, zrušení, nebo nic (ořezy dřevin, stavby, věcná břemena…). */
export function noticeKind(title) {
  const t = String(title || "");
  if (/ořez|dřevin|kácen|břemen|stavb|územní|kolaud|výběrové|dražb/i.test(t)) return null;
  // plyn: zatím jen sběr vzorků (formát oznámení GasNet a dalších neznáme) – plán „Plyn – úřední desky“
  if (/plyn|GasNet|Gas Distribution/i.test(t) && /přeruš|odstáv|omezen/i.test(t)) return "plyn";
  // voda (8. 12.): ČEVAK aj. vyvěšují zákonná oznámení na desky obcí („přerušení dodávky vody, v Sušici, … dne 8.12.2026, od 9:00 do 12:00“)
  if (/(?:přeruš|odstáv)\S*\s+(?:\S+\s+)?(?:dodávky\s+)?(?:pitné\s+)?vody/i.test(t) && !/elektř|teplé vody|tepla/i.test(t)) return "voda";
  if (!/elektř|el\.\s*energ|elektrick|EG\.?D|proud/i.test(t)) return null;
  if (!/přeruš|odstáv|vypnut|EG\.?D/i.test(t)) return null;
  return /zrušen/i.test(t) ? "zruseni" : "el";
}

/** EG.D: blok po bloku „Odstávka číslo: …“ -> {id, start, end, area, addresses[{obec, c, s, cp}]}. */
let townCodes = null;
/** Kód obce RÚIAN podle názvu v území ČEZ, jen když je název jednoznačný. */
export function cezTownCode(name) {
  if (!townCodes) {
    townCodes = new Map();
    for (const [code, n] of [...CEZ_TOWNS, ...CEZ_TOWNS_ALL]) townCodes.set(n, townCodes.has(n) && townCodes.get(n) !== code ? null : code);
  }
  return townCodes.get(name) || null;
}

let townCanon = null;
/** Správný zápis obce ze seznamu obcí ČEZ podle názvu bez diakritiky („Přestice“ -> „Přeštice“); jinak null. */
export function canonTown(name) {
  if (!townCanon) {
    townCanon = new Map();
    const f = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    for (const [, n] of [...CEZ_TOWNS, ...CEZ_TOWNS_ALL]) townCanon.set(f(n), townCanon.has(f(n)) && townCanon.get(f(n)) !== n ? null : n);
  }
  return townCanon.get(String(name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()) || null;
}


/** 6. pád názvu obce -> 1. pád ze seznamu obcí („Sušici“ -> „Sušice“, „Táboře“ -> „Tábor“), jinak null. */
export function townFromLocative(word) {
  const w = String(word || "").trim();
  const cands = [w, w.replace(/i$/, "e"), w.replace(/ě$/, ""), w.replace(/e$/, ""), w.replace(/ře$/, "r"), w.replace(/é$/, "á"), w.replace(/ích$/, "e"), w.replace(/ách$/, "a"), w.replace(/i$/, ""), w.replace(/ě$/, "a"), w.replace(/e$/, "a"), w.replace(/ově$/, "ov"), w.replace(/ně$/, "eň"), w.replace(/ech$/, "y"), w.replace(/ích$/, "ice"), w.replace(/ách$/, "y"), w.replace(/ě$/, "o"), w.replace(/ém$/, "é")]; // „Sněžném“ -> „Sněžné“
  if (!townExact) townExact = new Set([...CEZ_TOWNS, ...CEZ_TOWNS_ALL].map(([, n]) => n));
  // přesně včetně diakritiky – canonTown bez diakritiky by z „Plané“ udělal „Pláně“
  return cands.find((c) => townExact.has(c)) || null;
}
let townExact = null;

/** Oznámení o vodě jen z titulku: „Oznámení – o přerušení dodávky vody, v Sušici, místní část Červené Dvorce a Volšovy, dne 8.12.2026, od 9:00 hod. do 12:00 hod.“ */
export function parseWaterTitle(title) {
  const t = String(title || "").replace(/\s+/g, " ");
  const tm = timesFromText(t.replace(/\s*hod\.?/g, ""));
  const loc = /\bv[e]?\s+(\p{Lu}[\p{L}]+(?:\s+(?:nad|pod|u)\s+\p{Lu}[\p{L}]+)?)/u.exec(t.replace(/^[^,]*?(?:vody|vod)\s*,?/i, ""));
  const obec = loc ? townFromLocative(loc[1]) || townFromLocative(loc[1].split(/\s+/)[0]) : null;
  const part = (/místní\s+část\S*\s+([^,]+?)(?:,|\s+dne\b|$)/i.exec(t) || [])[1] || null;
  if (!tm || !obec) return null;
  return { start: tm.start, end: tm.end, obec, part: part ? part.trim() : null };
}

/** Popis vypnuté oblasti (EG.D „Vypnutá oblast“) – ne „Viz seznam v příloze“. */
const areaText = (x) =>
  x?.distributor === "egd" && typeof x.popis_oblasti === "string" && x.popis_oblasti.trim().length > 5 && !/^\s*viz\b/i.test(x.popis_oblasti)
    ? scrubPii(x.popis_oblasti.replace(/\s+/g, " ").trim()).slice(0, 300)
    : null;

/** Číslo stránky PDF slepené s textem: „3 / 6Pacov“ -> „Pacov“. */
const noPageMark = (s) => String(s || "").replace(/^\s*\d{1,3}\s*\/\s*\d{1,3}\s*(?=\p{Lu})/u, "");

export function parseEgdNotice(text) {
  const t = norm(text);
  const out = [];
  for (const block of t.split(/Odstávka číslo:/).slice(1)) {
    const id = (/^\s*(\d{6,})/.exec(block) || [])[1];
    const tm = /Dne\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\s+od\s+(\d{1,2}:\d{2})\s+do\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}:\d{2})/.exec(block);
    if (!id || !tm) continue;
    const area = ((/Vypnutá oblast:\s*([\s\S]*?)\s*Vypnuté adresy:/.exec(block) || [])[1] || "").replace(/\s+/g, " ").trim();
    const list = ((/Vypnuté adresy:\s*([\s\S]*?)(?:EG\.D, s\.r\.o\., jako|Upozornění:|$)/.exec(block) || [])[1] || "").split("\n");
    const addresses = [];
    for (const raw of list) {
      const parts = raw.trim().split(/\s*,\s*/).filter(Boolean);
      if (parts.length < 2) continue; // „Doudleby, Čp. 12“ (obec bez části) je platná adresa (kontrola 29. 12.)
      const last = parts[parts.length - 1];
      // „Čp. 12“, „Če. 5“ (číslo evidenční – chaty, zahrádky), „Čp./Čo. 2558/68“ (jedna adresa s popisným i orientačním)
      const num = /^(?:Čp|Č\.p)\.?\s*(\d+)$/i.exec(last);
      const ev = /^(?:Če|Č\.e)\.?\s*(\d+[a-z]?)$/i.exec(last);
      const both = /^Čp\.?\s*\/\s*Čo\.?\s*(\d+)\s*\/\s*(\d+[a-z]?)$/i.exec(last); // „131/ch“ (chata) orientační číslo nemá
      const pcs = /^Čp\.?\s*\/\s*Čo\.?\s*(\d+)\s*\/\s*[a-z]{2,}$/i.exec(last);
      if (!num && !ev && !both && !pcs) continue; // parcely
      const [obec0, c, ...rest] = parts.length > 2 ? parts.slice(0, -1) : [parts[0]];
      const obec = noPageMark(obec0);
      const s = rest.join(", ") || null;
      const base = { obec, c: c && c !== obec ? c : null, s };
      if (num) {
        if (num[1] === "0" && !s) continue; // „Čp. 0“ = celá část obce – prázdná adresa nic neurčuje
        addresses.push({ ...base, cp: num[1] === "0" ? null : num[1] });
      } else if (ev) addresses.push({ ...base, ce: ev[1] });
      else if (both) {
        const co = both[2].replace(/^0+(?=\d)/, "");
        if (both[1] === "0") {
          if (s && !/^0+$/.test(co)) addresses.push({ ...base, co }); // „0/0246“: bez popisného čísla
        } else addresses.push({ ...base, cp: both[1], co: /^0+$/.test(co) ? undefined : co });
      }
      else addresses.push({ ...base, cp: pcs[1] });
    }
    out.push({ id, start: iso(tm[1], tm[2], tm[3], tm[4]), end: iso(tm[5], tm[6], tm[7], tm[8]), area, addresses });
  }
  return out;
}

/**
 * Název obce bez slepeného předchozího řádku: toMarkdown spojí „kat. území Růžďka (kód 743739): parcelní č. …, 5545“
 * s „Vsetín (okres Vsetín)“ – obec je až za posledním číslem nebo dvojtečkou (kontrola dat 3. 12.).
 */
export const townName = (s) => {
  const t = String(s || "").trim();
  // jen slepený řádek (číslo hned před velkým písmenem, dvojtečka, katastr) – „Praha 4“ zůstane
  return (/\d\p{Lu}|:|kat\.\s*území|parcel/u.test(t) ? t.replace(/^.*[\d:]\s*/u, "").trim() : t) || null;
};

/** ČEZ: „UPOZORNĚNÍ na odstávku elektřiny č. …“ -> {id, start, end, obec, c, addresses[{s, cp|co, c}]}. */
export function parseCezNotice(text) {
  const t = norm(text);
  const id = (/na odstávku elektřiny\s+č\.\s*(\d{9,})/.exec(t) || [])[1];
  const tm = /dne\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+od\s+(\d{1,2}:\d{2})\s+do\s+(?:(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+)?(\d{1,2}:\d{2})/.exec(t);
  if (!id || !tm) return null;
  const body = (/zahrnuje tyto lokality:\s*([\s\S]*?)\n\s*UPOZORNĚNÍ/.exec(t) || [])[1] || "";
  let obec = null;
  let c = null;
  let mc = null;
  const addresses = [];
  const towns = new Set();
  const okresy = {};
  let last = null; // poslední ulice a druh čísel – zalomený řádek „654, 704, 723, 776“ k nim patří (kontrola 5. 12.)
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    if (!l || /^\p{Lu}$/u.test(l)) continue; // svislý nápis „ZRUŠENO“ po písmenech
    let m;
    if (/^\d[\d\s,/a-z-]*$/.test(l) && last) {
      const { key, obec: o, s: st, ...rest } = last;
      for (const n of nums(l)) addresses.push({ obec: o, s: st, [key]: n, ...rest });
      continue;
    }
    last = null;
    if ((m = /^(.+?)\s+\(okres ([^)]+)\)$/.exec(l))) {
      obec = townName(m[1]);
      c = null;
      mc = null;
      towns.add(obec);
      okresy[obec] = m[2].trim(); // rozliší obce stejného jména (geokódování, ADR 0031)
    } else if ((m = /^část obce\s+(.+)$/.exec(l))) c = m[1] !== obec ? m[1] : null;
    else if ((m = /^městská část\s+(.+)$/.exec(l))) mc = m[1].trim();
    else if (/^(kat\. území|katastrální)/.test(l)) continue;
    else if ((m = /^(.+?):\s*(č\.\s*[ope]v?\.[\s\S]+)$/.exec(l)) && obec) {
      // „Slezská: č. o. 8, 10, 12; č. p. 1483“ – víc druhů čísel za jednou ulicí
      for (const seg of m[2].split(/;\s*/)) {
        const g = /^č\.\s*([ope])v?\.\s*(.+)$/.exec(seg.trim());
        if (!g) continue;
        // segment s dvojtečkou a textem = slepená cizí ulice („6 nám. Svobody: č. p. 4“) – čísla jen před ní
        if (/:/.test(g[2]) && /\p{L}{2}/u.test(g[2])) g[2] = (/^((?:\d+[a-z]?(?:\s*[-–]\s*\d+[a-z]?)?\s*[,;]?\s*)+)/.exec(g[2]) || [])[1] || "";
        const key = { p: "cp", o: "co", e: "ce" }[g[1]];
        for (const n of nums(g[2])) addresses.push({ obec, s: m[1], [key]: n, ...(c ? { c } : {}), ...(mc ? { m: mc } : {}) });
        last = { obec, s: m[1], key, ...(c ? { c } : {}), ...(mc ? { m: mc } : {}) };
      }
    } else if ((m = /^č\.\s*([pe])v?\.\s*(.+)$/.exec(l)) && obec) {
      // obec bez ulic: „č. p. 12, 14“ (č. e. = evidenční)
      for (const n of nums(m[2])) addresses.push({ obec, s: null, [m[1] === "p" ? "cp" : "ce"]: n, ...(c ? { c } : {}), ...(mc ? { m: mc } : {}) });
      last = { obec, s: null, key: m[1] === "p" ? "cp" : "ce", ...(c ? { c } : {}), ...(mc ? { m: mc } : {}) };
    }
  }
  const day = (d, mo, y) => `${y}-${pad(mo)}-${pad(d)}`;
  const startDay = day(tm[1], tm[2], tm[3]);
  return {
    id,
    start: `${startDay}T${tm[4].length === 4 ? "0" + tm[4] : tm[4]}`,
    end: `${tm[5] ? day(tm[5], tm[6], tm[7]) : startDay}T${tm[8].length === 4 ? "0" + tm[8] : tm[8]}`,
    towns: [...towns],
    ...(Object.keys(okresy).length ? { okresy } : {}),
    addresses: [...new Map(addresses.map((a) => [JSON.stringify(a), a])).values()],
  };
}

/**
 * Text z toMarkdown: bez bloku „Metadata“ (autor PDF = jméno úředníka, ADR 0003) a se zpět rozdělenými
 * řádky, které převod slepuje („…130071dne 2. 12.…hodinPlánovaná…“, „(okres Benešov)část obce…“).
 */
export function cleanPdfText(text) {
  return String(text || "")
    .replace(/## Metadata[\s\S]*?(?=## Contents|$)/, "")
    .replace(/^#+ .*$/gm, "")
    .replace(/(\d)(dne\s)/g, "$1\n$2")
    .replace(/hodin(?=Plánovaná)/g, "hodin\n")
    .replace(/(\(okres [^)\n]+\))(?=[^\s])/g, "$1\n")
    .replace(/([^\s])((?:část obce|městská část)\s+\p{Lu})/gu, "$1\n$2") // „městská část Ústí nad Labem-Střekovčást obce Svádov“ (22. 12.)
    .replace(/(\d[a-z]?)(\p{Lu}[^\n:;]{1,60}:\s*č\.)/gu, "$1\n$2")
    // ulice se zkratkou malým písmenem: „…2383nám. Svobody: č. p. 4, 6“ ([a-z]? za číslicí nesmí pohltit „n“ z „nám“)
    .replace(/(\d[a-z]?)(?=(?:nám|nábř|tř|sídl|ul|stromořadí)\.[^\n:;]{1,60}:\s*č\.)/g, "$1\n")
    .replace(/(\d{4})(od\s+\d)/g, "$1 $2") // „14.01.2027od 08:00“
    .replace(/(\d{1,2}\.\d{1,2}\.\d{4})(\d{1,2}:\d{2})/g, "$1 $2") // „14.01.202713:00“
    .replace(/(\d[a-z]?)(č\.\s*(?:p|ev|e|o)\.)/g, "$1\n$2")
    .replace(/(\d[a-z]?)(kat\. území)/g, "$1\n$2")
    .replace(/([^\n])(UPOZORNĚNÍ)/g, "$1\n$2")
    .replace(/([^\n])(EG\.D, s\.r\.o\., jako provozovatel)/g, "$1\n$2"); // „…č.o. 29, 31, 33.EG.D, s.r.o., jako…“
}

/** Text PDF (Workers AI toMarkdown) -> rozpoznaná oznámení [{distributor, …}] nebo []. */
export function parseNotice(text) {
  text = cleanPdfText(text);
  if (/Odstávka číslo:/.test(text)) return parseEgdNotice(text).map((n) => ({ distributor: "egd", ...n }));
  const c = parseCezNotice(text);
  return c ? [{ distributor: "cezd", ...c }] : [];
}

// ---------- LLM: odolné vytažení údajů, když šablona nesedí (tvar textu z PDF se může změnit) ----------

export const NOTICE_SYSTEM = `Jsi extraktor údajů z oznámení distributorů elektřiny o plánovaném přerušení dodávky (ČEZ Distribuce, EG.D, PRE). Vrať POUZE jeden JSON objekt.
Schéma: {"distributor": "cez"|"egd"|"pre"|"jiny", "cislo": string|null, "od": "YYYY-MM-DDTHH:MM"|null, "do": "YYYY-MM-DDTHH:MM"|null, "zruseno": true|false, "popis_oblasti": string|null, "mista": [{"obec": string, "okres": string|null, "mestska_cast": string|null, "cast_obce": string|null, "ulice": string|null, "cisla_popisna": [string], "cisla_orientacni": [string], "cisla_evidencni": [string]}]}
Pravidla: cislo = číslo odstávky/oznámení (jen číslice). obec, okres, mestska_cast a cast_obce v 1. pádě přesně podle textu („Ostrava (okres Ostrava-město)“ → obec Ostrava, okres Ostrava-město; „městská část …“ → mestska_cast). ulice bez „ul.“. Čísla domů jako v textu, rozsah ponech jako „4-17“. „č. o.“ = orientační, „č. p.“/„Čp.“ = popisné, „č. ev.“/„č. e.“ = evidenční (chaty, zahrádky); „Čp./Čo. 859/7“ = popisné 859 a orientační 7. „Název: č. p. …“ (název a dvojtečka) je ulice, ne část obce. Řádek adresy EG.D „Vimperk, Bořanovice, Čp. 10“ = obec, část obce, číslo; „Třeboň, Třeboň II, Lesní, Čp. 1122“ = obec, část obce, ulice, číslo. „Čp. 0“ = bez čísla (celá ulice nebo část obce) – místo uveď s prázdnými čísly. Parcely vynech.
popis_oblasti = slovní popis vypnuté oblasti, je-li v textu (např. u EG.D „Vypnutá oblast: část ulice Dukelská od č.p. 704/8 …“), doslova a bez seznamu adres; jinak null.
zruseno = true jen když text výslovně říká, že odstávka je zrušena. Nic nedomýšlej – co v textu není, dej null nebo [].`;

const foldT = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Text bez sídla a zápisu v rejstříku z hlavičky a patičky dopisů EG.D („Stallerova 951/8, Zábrdovice, 615 00 Brno“,
 * „vedeném u Městského soudu v Brně“). Model je bral jako místo odstávky (kontrola 3. 12.: Třebíč -> „Brno – Zábrdovice“,
 * Vimperk -> ulice „vedeném u Městského soudu“, část „Zábrdovice“).
 */
export function stripSenderInfo(text) {
  return String(text || "")
    .replace(/Stallerova\s+951\/8,?(\s*Zábrdovice,?)?(\s*615\s*00\s*Brno)?/g, " ")
    .replace(/^[ \t]*Zábrdovice[ \t]*$/gm, "")
    .replace(/\b615\s*00\s*Brno\b/g, " ")
    .replace(/Sídlo společnosti:\s*Brno/g, " ")
    .replace(/Společnost je zapsána\s*v\s*Obchodním rejstříku/g, " ")
    .replace(/vedeném u (?:Městského|Krajského) soudu\s*v Brně[^\n]*/g, " ");
}

/** Text pro LLM: bez metadat PDF, právních odstavců a patiček (úspora tokenů), nejvýš 3 500 znaků. */
export function noticeInput(title, text) {
  const drop = /^(#|- [A-Za-z:]+=)|zákon|Sb\.|považovat|bezpečnost|Registrujte|www\.|Linka|Sídlo|IČ:|DIČ|zapsán|rejstřík|S přátelským|Děkujeme|Strana \d|Naše značka|info@|Stallerova|^\d{3} \d{2} Brno$|^Brno, \d|Provozovatelé výroben|NEJDE VÁM|TIP:|pochopení|součinnost|úřední desku|nejméně 15|Dovolujeme|,\s*Parcela\b|^Parcela\b|^\d{1,3} ?\/ ?\d{1,3}$/i;
  const lines = stripSenderInfo(text)
    .split("\n")
    .map((l) => l.replace(/[ \t |*_]+/g, " ").trim())
    .filter((l) => l && l.length > 1 && !drop.test(l));
  return `Titulek: ${title}\n${lines.join("\n")}`.slice(0, 3500);
}

/** Ověří výstup LLM proti textu a převede ho na tvar parserů {distributor, id, start, end, towns, addresses}. */
export function validateNotice(x, text, title = "", boardTown = null) {
  if (!x || typeof x !== "object") return null;
  // místa jen z těla oznámení: průvodní dopis EG.D má v hlavičce sídlo „Stallerova 951/8, Zábrdovice, 615 00 Brno“
  // a model ho bral jako místo odstávky (Třebíč, ul. 9. května -> „Brno – Zábrdovice“, kontrola 3. 12.)
  const at = String(text).indexOf("Odstávka číslo:");
  const t = foldT(stripSenderInfo(at > 0 ? String(text).slice(at) : text));
  const has = (s) => {
    const f = foldT(s);
    if (f.length < 2) return false;
    const stem = f.length > 5 ? f.slice(0, -2) : f; // „Třeboni“ ~ „Třeboň“
    return t.includes(f) || t.includes(stem);
  };
  // obec smí být i jen v titulku z desky obce („… ul. Palackého Třebíč“) – dopis EG.D ji v textu nemá
  const tt = foldT(title);
  const hasPlace = (s) => has(s) || (foldT(s).length > 1 && tt.includes(foldT(s)));
  const iso = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? v : null);
  const start = iso(x.od);
  const end = iso(x.do) || (start ? `${start.slice(0, 10)}T23:59` : null);
  if (!start || end < start) return null;
  // den začátku musí být v textu („11.12.2026“, „11. 12. 2026“)
  const [y, m, d] = start.slice(0, 10).split("-").map(Number);
  if (!new RegExp(`(^|\\D)0?${d}\\.\\s*0?${m}\\.`).test(text)) return null;
  const idRaw = typeof x.cislo === "string" ? x.cislo.replace(/\s/g, "") : "";
  const id = /^\d{6,}$/.test(idRaw) && String(text).replace(/\s/g, "").includes(idRaw) ? idRaw : null;
  if (!id) return null; // bez čísla nejde párovat zrušení ani duplicity
  const numsIn = new Set((String(text).match(/\d+[a-z]?/gi) || []).map((n) => n.toLowerCase()));
  // čísla z textu; rozsah „4-17“ rozvinout (krajní čísla musí v textu být)
  // „0“ dává model místo „bez čísla“ (celá ulice) – číslo domu 0 neexistuje
  const okNums = (arr) => (Array.isArray(arr) ? arr : []).filter((n) => !/^0+$/.test(String(n).trim()) && String(n).split(/\s*[-–]\s*/).every((p) => numsIn.has(p.toLowerCase()))).flatMap((n) => nums(String(n)));
  const evNums = new Set();
  for (const m of t.matchAll(/(?<![a-z0-9])(?:c\.\s*ev\.|c\.\s*e\.|ce\.)\s*((?:\d+[a-z]?(?:\s*[-–]\s*\d+[a-z]?)?\s*[,;]?\s*)+)/g)) for (const n of nums(m[1])) evNums.add(n.toLowerCase());
  const addresses = [];
  const towns = new Set();
  const okresy = {};
  for (let p of Array.isArray(x.mista) ? x.mista : []) {
    let obec = townName(p?.obec);
    // prohozené pořadí z řádku EG.D „Vimperk, Bořanovice, Čp. 10“: model dal část obce jako obec a obec jako ulici
    if (obec && p.ulice && !p.cast_obce && t.includes(`${foldT(p.ulice)}, ${foldT(obec)}`)) {
      p = { ...p, obec: p.ulice, cast_obce: obec, ulice: null };
      obec = townName(p.obec);
    }
    // dopis EG.D bez obce („Vypnutá oblast: ul. 9. května č.p. 348/7“ na desce Třebíče): obec desky, je-li ulice v textu
    if ((!obec || !hasPlace(obec)) && boardTown && p.ulice && has(String(p.ulice).replace(/^ul\.\s*/i, ""))) {
      obec = boardTown;
      p = { ...p, obec: boardTown, okres: null, cast_obce: null };
    }
    if (!obec || (!hasPlace(obec) && obec !== boardTown)) continue;
    towns.add(obec);
    if (p.okres && has(p.okres)) okresy[obec] = String(p.okres).trim().slice(0, 40);
    const mc = p.mestska_cast && has(p.mestska_cast) ? String(p.mestska_cast).trim().slice(0, 60) : null;
    const c = p.cast_obce && has(p.cast_obce) && foldT(p.cast_obce) !== foldT(obec) ? String(p.cast_obce).trim() : null;
    const su = p.ulice ? String(p.ulice).replace(/^ul\.\s*/i, "").trim() : "";
    let s = su && has(su) ? su : null;
    let part = c;
    // model občas dá ulici do cast_obce – „Moravská: č. p. 870“ / „ul. Moravská“ je ulice
    if (!s && part && (t.includes(`${foldT(part)}:`) || t.includes(`ul. ${foldT(part)}`))) [s, part] = [part, null];
    const base = { obec, s, ...(part ? { c: part } : {}), ...(mc ? { m: mc } : {}) };
    const cps = okNums(p.cisla_popisna);
    const cos = s ? okNums(p.cisla_orientacni) : []; // orientační číslo bez ulice nic neurčuje
    // evidenční číslo musí mít v textu před sebou „č. ev.“/„č. e.“/„Če.“ („č.p. 117, 157 a 178“ model zařadil mezi evidenční)
    const ces = [];
    for (const ce of okNums(p.cisla_evidencni)) (evNums.has(ce.toLowerCase()) ? ces : cps).push(ce);
    // „Čp./Čo. 2558/68“ = jedna adresa: stejný počet popisných a orientačních a v textu je „cp/co“
    const cosAll = okNums(p.cisla_orientacni);
    const flat = t.replace(/\s/g, "");
    const paired = cps.length > 0 && cps.length === cosAll.length && cps.every((cp, i) => flat.includes(`${cp}/${cosAll[i]}`));
    if (paired) cps.forEach((cp, i) => addresses.push({ ...base, cp, co: cosAll[i] }));
    else {
      for (const cp of cps) addresses.push({ ...base, cp });
      for (const co of cos) addresses.push({ ...base, co });
    }
    for (const ce of ces) addresses.push({ ...base, ce });
    if (!cps.length && !cos.length && !ces.length && s) addresses.push({ ...base, cp: null }); // celá ulice
  }
  const dist = { cez: "cezd", egd: "egd", pre: "pre" }[x.distributor] || (/EG\.D/.test(text) ? "egd" : "cezd");
  // popis oblasti jen, když je opravdu v textu (prvních 30 znaků)
  const area = areaText(x) && t.includes(foldT(x.popis_oblasti).slice(0, 30)) ? areaText(x) : null;
  return { distributor: dist, id, start, end, towns: [...towns], ...(Object.keys(okresy).length ? { okresy } : {}), ...(area ? { area } : {}), addresses, ...(x.zruseno === true ? { zruseno: true } : {}) };
}

/**
 * Model: Mistral Small 3.1 ve Workers AI (zdarma). S klíčem OPENROUTER_API_KEY a proměnnou NOTICE_MODEL
 * (např. levný GPT-5.6 Luna nebo Gemini Flash Lite) jde přes OpenRouter; při chybě zpět na Mistral.
 */
async function noticeLlmRaw(env, messages) {
  if (env.OPENROUTER_API_KEY && env.NOTICE_MODEL) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "HTTP-Referer": "https://vypadlo.cz", "X-Title": "vypadlo.cz" },
        body: JSON.stringify({ model: env.NOTICE_MODEL, messages, max_tokens: 1500, temperature: 0, response_format: { type: "json_object" } }),
        signal: AbortSignal.timeout(45000),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.choices?.[0]?.message?.content) return j.choices[0].message.content;
      console.log(JSON.stringify({ deskyLlm: `OpenRouter ${res.status}` }));
    } catch (err) {
      console.log(JSON.stringify({ deskyLlm: String(err.message || err).slice(0, 80) }));
    }
  }
  const r = await env.AI.run(EXTRACT_MODEL, { messages, max_tokens: 1500, temperature: 0, response_format: { type: "json_object" } });
  return typeof r === "string" ? r : r?.response || r?.choices?.[0]?.message?.content || "";
}

export async function noticeViaLlm(env, title, text, boardTown = null) {
  const raw = await noticeLlmRaw(env, [
    { role: "system", content: NOTICE_SYSTEM },
    { role: "user", content: noticeInput(title, text) },
  ]);
  const obj = typeof raw === "object" ? raw : JSON.parse(String(raw).slice(String(raw).indexOf("{"), String(raw).lastIndexOf("}") + 1));
  return validateNotice(obj, text, title, boardTown);
}

// ---------- naskenovaná PDF (bez textové vrstvy): SubQ Savant čte PDF přímo (ADR 0031) ----------

const SCAN_ID = { cez: /^110\d{9}$/, egd: /^26\d{7}$/ };

/**
 * Ověří výstup modelu u skenu, kde není text k porovnání: číslo ve tvaru ČEZ/EG.D (a shodné s číslem
 * v titulku, je-li tam), datum začátku v rozumném okně (a shodné s datem v titulku), obec z titulku
 * nebo z adresy desky. Ulice bereme, jak jsou – nepřesnou (diakritika) nenajde geokódování RÚIAN.
 */
export function validateScan(x, title = "", board = "", now = new Date()) {
  if (!x || typeof x !== "object") return null;
  const iso = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? v : null);
  const start = iso(x.od);
  const end = iso(x.do) || (start ? `${start.slice(0, 10)}T23:59` : null);
  if (!start || end < start) return null;
  const day = Date.parse(`${start.slice(0, 10)}T12:00:00Z`);
  if (!(day > now.getTime() - 14 * 864e5 && day < now.getTime() + 120 * 864e5)) return null;
  const titleDays = [...String(title).matchAll(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/g)].map((m) => `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  if (titleDays.length && !titleDays.includes(start.slice(0, 10))) return null; // např. 12. 10. místo 10. 12.
  const dist = { cez: "cezd", egd: "egd" }[x.distributor];
  const id = typeof x.cislo === "string" ? x.cislo.replace(/\s/g, "") : "";
  if (!dist || !SCAN_ID[x.distributor].test(id)) return null; // PRE bez čísla – má vlastní zdroj
  const titleIds = String(title).match(/\d{9,12}/g) || [];
  if (titleIds.length && !titleIds.includes(id)) return null;
  const tt = foldT(title);
  const host = foldT(board).replace(/[^a-z0-9]/g, "");
  const okTown = (o) => {
    const f = foldT(o);
    return f.length > 1 && (tt.includes(f) || host.includes(f.replace(/[^a-z0-9]/g, "")));
  };
  const clean = (arr) => (Array.isArray(arr) ? arr : []).map((n) => String(n).trim()).filter((n) => /^\d+[a-z]?(\s*[-–]\s*\d+[a-z]?)?$/i.test(n) && !/^0+$/.test(n)).flatMap((n) => nums(n));
  const addresses = [];
  const towns = new Set();
  const okresy = {};
  const short = (v, n = 60) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
  for (const p of Array.isArray(x.mista) ? x.mista : []) {
    const o0 = townName(p?.obec);
    if (!o0 || !okTown(o0)) continue;
    const obec = canonTown(o0) || o0; // ze skenu bývá chyba v diakritice
    towns.add(obec);
    if (short(p.okres, 40)) okresy[obec] = short(p.okres, 40);
    const mc = short(p.mestska_cast);
    const part = p.cast_obce && foldT(p.cast_obce) !== foldT(obec) ? String(p.cast_obce).trim().slice(0, 60) : null;
    const s = p.ulice ? String(p.ulice).replace(/^ul\.\s*/i, "").trim().slice(0, 60) || null : null;
    const base = { obec, s, ...(part ? { c: part } : {}), ...(mc ? { m: mc } : {}) };
    const cps = clean(p.cisla_popisna);
    const cos = s ? clean(p.cisla_orientacni) : [];
    const ces = clean(p.cisla_evidencni);
    for (const cp of cps) addresses.push({ ...base, cp });
    for (const co of cos) addresses.push({ ...base, co });
    for (const ce of ces) addresses.push({ ...base, ce });
    if (!cps.length && !cos.length && !ces.length && s) addresses.push({ ...base, cp: null });
  }
  if (!towns.size) return null;
  const area = areaText(x);
  return { distributor: dist, id, start, end, towns: [...towns], ...(Object.keys(okresy).length ? { okresy } : {}), ...(area ? { area } : {}), addresses, ...(x.zruseno === true ? { zruseno: true } : {}) };
}

/** Sken -> SubQ Savant (PDF jako soubor). Vrací {v} nebo {transient: true} při výpadku služby (zkusit příště). */
export async function noticeViaPdf(env, { title, buf, board, now = new Date(), fetchImpl = fetch }) {
  let bin = "";
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const res = await fetchImpl("https://api.subq.ai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUBQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.SUBQ_MODEL || SUBQ_MODEL,
      max_tokens: 20000, // včetně uvažování (nejde vypnout); doporučeno > 16 000
      messages: [
        { role: "system", content: NOTICE_SYSTEM },
        { role: "user", content: [{ type: "text", text: `Titulek z úřední desky: ${title}\nOznámení je v přiloženém PDF (sken).` }, { type: "file", file: { filename: "oznameni.pdf", file_data: `data:application/pdf;base64,${btoa(bin)}` } }] },
      ],
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (res.status === 429 || res.status >= 500) return { transient: true, error: `SubQ ${res.status}` };
  const j = await res.json().catch(() => ({}));
  if (!res.ok) return { error: `SubQ ${res.status} ${j?.error?.code || ""}`.trim() };
  const raw = String(j.choices?.[0]?.message?.content || "");
  if (!raw) return { transient: j.choices?.[0]?.finish_reason === "length", error: `SubQ bez odpovědi (${j.choices?.[0]?.finish_reason || "?"})` };
  let obj = null;
  try {
    obj = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    return { error: "SubQ: nečitelný JSON" };
  }
  const v = validateScan(obj, title, board, now);
  return v ? { v } : { error: "SubQ: neprošlo kontrolou" };
}

/** Desky na řadě v tomto běhu AI cronu (dokola). */
export function deskyDue(now = new Date(), list = DESKY, per = DESKY_PER_RUN) {
  const rounds = Math.ceil(list.length / per);
  const r = Math.floor(now.getTime() / 600000) % rounds;
  return list.slice(r * per, r * per + per);
}

/** Oznámení o elektřině z JSON desky (OFN): [{url, title, vyveseno, kind}]. */
export function boardNotices(board, now = new Date()) {
  const since = new Date(now.getTime() - MAX_AGE_DAYS * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const i of board?.informace || []) {
    const title = i?.název?.cs || "";
    const kind = noticeKind(title);
    // Nymburk 29. 12.: „2026-9-25“ bez nul – porovnání textem by staré oznámení bralo jako nové
    const vyveseno = String(i?.vyvěšení?.datum || "").replace(/^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/, (_, y, m, d) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`).slice(0, 10);
    if (!kind || !vyveseno || vyveseno < since) continue;
    const docs = (i.dokument || []).map((d) => d?.url).filter((u) => typeof u === "string" && /^https?:/.test(u));
    const url = docs.find((u) => /\.pdf(\?|$)/i.test(u)) || docs[0] || (typeof i.url === "string" && /\.pdf(\?|$)/i.test(i.url) ? i.url : null);
    if (url) out.push({ url, title: title.slice(0, 300), vyveseno, kind });
  }
  return out;
}

async function pdfText(env, url) {
  const res = await fetch(url.replace(/&amp;/g, "&"), { headers: { "User-Agent": "vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength > 5e6) throw new Error("PDF > 5 MB");
  if (new TextDecoder().decode(buf.slice(0, 5)) !== "%PDF-") throw new Error("není PDF");
  const [r] = await env.AI.toMarkdown([{ name: "oznameni.pdf", blob: new Blob([buf], { type: "application/pdf" }) }]);
  if (r?.format === "error") throw new Error(String(r.error || "toMarkdown").slice(0, 80));
  return { text: cleanPdfText(r?.data || ""), buf }; // hned bez metadat (jména autorů se nikam neuloží)
}

/**
 * JSON desky s opravou častých chyb exportů: neescapované řídicí znaky (mestonachod.cz 9. 12.), každá položka jako
 * vlastní klíč „informace“ (JSON.parse by nechal jen poslední) a neescapované uvozovky v titulku
 * („Společné rozhodnutí "Novostavba RD …"“) – AOPK 13. 12.
 */
export function parseBoardJson(raw) {
  return ofnCzechKeys(parseBoardJsonRaw(raw));
}

/**
 * Export s anglickými klíči místo českých z OFN („Information“, „Name“, „PublishedFrom“, „Documents“ – deska.otrokovice.cz
 * 19. 12.) převede na české, které čte boardNotices.
 */
function ofnCzechKeys(j) {
  if (!j || typeof j !== "object" || Array.isArray(j) || Array.isArray(j.informace) || !Array.isArray(j.Information)) return j;
  const date = (x) => (x && typeof x === "object" ? { datum: x.Date ?? x.datum } : x);
  return {
    ...j,
    informace: j.Information.map((i) =>
      i && typeof i === "object"
        ? {
            url: i.Url,
            název: i.Name,
            vyvěšení: date(i.PublishedFrom),
            relevantní_do: date(i.PublishedTo),
            dokument: Array.isArray(i.Documents) ? i.Documents.map((d) => ({ url: d?.Url, název: d?.Name })) : [],
            iri: i.Iri,
          }
        : i,
    ),
  };
}

function parseBoardJsonRaw(raw) {
  let t = String(raw).replace(/^\uFEFF/, "").replace(/[\u0000-\u001f]+/g, " ");
  try {
    return JSON.parse(t);
  } catch {
    t = t.replace(/\}\]\s*,\s*"informace"\s*:\s*\[\s*\{/g, "},{");
    // 19. 12.: čárka před „}“ / „]“ (Náchod) a chybějící závorky na konci souboru (ÚSK Vysočiny: „…}]“ bez „}“)
    t = t.replace(/,(\s*[}\]])/g, "$1");
    // Náchod: mezi položkami chybí „},{“ – po „relevantní_do“ hned „typ“ další položky (JSON by je slil do jedné)
    t = t.replace(/("relevantní_do"\s*:\s*\{[^{}]*\})\s*,\s*(?="typ"\s*:\s*\[)/g, "$1},{");
    const open = [];
    let inStr = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (inStr) {
        if (c === "\\") i++;
        else if (c === '"') inStr = false;
      } else if (c === '"') inStr = true;
      else if (c === "{" || c === "[") open.push(c === "{" ? "}" : "]");
      else if (c === "}" || c === "]") open.pop();
    }
    if (!inStr && open.length) t += open.reverse().join("");
  }
  for (let i = 0; i < 20; i++) {
    try {
      return JSON.parse(t);
    } catch (err) {
      const pos = Number((/position (\d+)/.exec(String(err.message)) || [])[1]);
      // uvozovka, která řetězec ukončila předčasně: poslední " před místem chyby
      const q = Number.isFinite(pos) ? t.lastIndexOf('"', pos - 1) : -1;
      if (q <= 0 || i === 19) throw err;
      t = `${t.slice(0, q)}\\${t.slice(q)}`;
    }
  }
}

/**
 * Obec desky podle oznámení, která už z ní máme rozpoznaná (JSON-LD desky nese jen IČO): nejčastější obec,
 * jen při jasné převaze (aspoň 3 oznámení a 70 %). Pro dopisy EG.D, které obec neuvádějí.
 */
export async function boardTownOf(db, board) {
  const { results } = await db.prepare("SELECT data FROM desky WHERE board = ? AND data IS NOT NULL ORDER BY at DESC LIMIT 60").bind(board).all();
  const count = new Map();
  let total = 0;
  for (const r of results || []) {
    let list = [];
    try {
      list = JSON.parse(r.data);
    } catch {
      continue;
    }
    const towns = new Set(list.flatMap((x) => x.towns || []));
    if (towns.size !== 1) continue; // oznámení pro víc obcí o obci desky nic neříká
    total++;
    const [t] = towns;
    count.set(t, (count.get(t) || 0) + 1);
  }
  const [best, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  return best && n >= 3 && n / total >= 0.7 ? best : null;
}

const HTML_TOWN = new Map(DESKY_HTML.map((d) => [d.u, d.obec]));
/**
 * Zkrácený název z oznámení („Ivanovice n.H.“ -> model dá „Ivanovice“) na vlastní desce obce doplnit na celý
 * („Ivanovice na Hané“, 26. 12.). Jen desky, u nichž obec známe, a jen přívlastek s předložkou.
 */
export function fullTownName(obec, boardTown) {
  const rest = boardTown && obec && boardTown.startsWith(`${obec} `) ? boardTown.slice(obec.length + 1) : "";
  return /^(na|nad|pod|u|v|ve|při)\s/.test(rest) ? boardTown : obec;
}

/** Stav stažení desek (meta „deskyStav“: board -> {at, ok, err, n}) – jeden zápis za běh, pro stránku /desky-stav. */
export async function saveDeskyStav(db, stav) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'deskyStav'").first();
  const all = { ...(row ? JSON.parse(row.v) : {}), ...stav };
  // desky vyřazené ze seznamů by na stránce visely se starou chybou navždy
  const live = new Set([...DESKY, ...DESKY_HTML.map((x) => x.u), ...Object.keys(stav)]);
  for (const k of Object.keys(all)) if (!live.has(k)) delete all[k];
  await db.prepare("INSERT INTO meta (k, v) VALUES ('deskyStav', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(all)).run();
}

/**
 * AI cron: projde desky na řadě, nová oznámení o elektřině uloží do D1 `desky`, u nejvýš PDF_PER_RUN
 * stáhne PDF a rozpozná šablonu. Nerozpoznané PDF uloží s `data = NULL` a začátkem textu (ladění).
 */
export async function refreshDesky(env, { now = new Date(), boards = deskyDue(now), htmlBoards = deskyHtmlDue(now), fetcher = fetchText, text = pdfText } = {}) {
  if (!env.DB || !env.AI) return { skipped: "bez DB nebo AI" };
  const found = [];
  let boardErrors = 0;
  const errors = [];
  const stav = {}; // board -> {at, ok, err?, n} pro neveřejnou stránku /desky-stav
  const at = now.toISOString();
  for (const b of boards) {
    const before = found.length;
    try {
      // Praha (eud-vis.praha.eu) dává ~11 MB za ~25 s – delší limit, jinak by se nestáhla nikdy (23. 12.)
      const raw = await fetcher(b, { timeoutMs: /eud-vis\.praha\.eu/.test(b) ? 60000 : 20000, accept: "application/ld+json,application/json,*/*;q=0.5" });
      if (raw.startsWith("PK")) throw new Error("ZIP"); // některé desky (Ivančice) dávají ZIP – zatím ne
      if (!raw.trim()) continue; // Kralupy (14. 12.): export občas prázdný – žádná data, ne chyba
      const j = parseBoardJson(raw);
      // deska přes http kvůli neúplnému certifikátu (Brno): přílohy z téhož serveru taky přes http, jinak 526
      const host = b.startsWith("http://") ? new URL(b).host : null;
      const viaHttp = (u) => (host && u.startsWith(`https://${host}/`) ? "http://" + u.slice(8) : u);
      for (const n of boardNotices(j, now)) found.push({ ...n, url: viaHttp(n.url), board: b });
      stav[b] = { at, ok: 1, n: found.length - before };
    } catch (err) {
      boardErrors++;
      errors.push(`${new URL(b).hostname}: ${String(err.message || err).slice(0, 50)}`);
      stav[b] = { at, ok: 0, err: String(err.message || err).slice(0, 120) };
    }
  }
  // HTML desky obcí bez otevřených dat (pilot ADR 0042): odkazy, jejichž název je oznámení o výpadku
  let htmlErrors = 0;
  // stažení souběžně po HTML_PARALLEL (30 desek po jedné by s 20s limitem mohlo trvat přes 10 min), zpracování postupně
  const pages = new Map();
  for (let i = 0; i < htmlBoards.length; i += HTML_PARALLEL) {
    await Promise.all(
      htmlBoards.slice(i, i + HTML_PARALLEL).map(async (hb) => {
        let base = hb.u; // deska může přesměrovat jinam (Troubsko -> troubsko.imunis.cz, 27. 12.)
        try {
          const raw = await fetcher(hb.u, { timeoutMs: 20000, accept: "text/html", finalUrl: (u) => (base = u) });
          pages.set(hb.u, { raw, base });
        } catch (err) {
          pages.set(hb.u, { err });
        }
      }),
    );
  }
  for (const hb of htmlBoards) {
    try {
      const { raw, base, err } = pages.get(hb.u);
      if (err) throw err;
      const list = htmlBoardNotices(raw, base, noticeKind, now);
      // první načtení desky: oznámení bez data vyvěšení bývají staré (archiv na stránce) – jen je zapamatovat jako výchozí
      // stav (bez stahování PDF); zpracuje se, co přibude potom
      const seenKey = `deskyHtml:${hashKey(hb.u)}`;
      const seen = await env.DB.prepare("SELECT 1 FROM meta WHERE k = ?").bind(seenKey).first();
      for (const n of list) {
        if (seen || n.dated) found.push({ ...n, board: hb.u, obec: hb.obec });
        else
          await env.DB.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?) ON CONFLICT (hash) DO NOTHING")
            .bind(hashKey(n.url), hb.u, n.url, n.title, n.vyveseno, n.kind, "výchozí stav HTML desky (bez data, nezpracováno)", now.toISOString())
            .run();
      }
      if (!seen) await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO NOTHING").bind(seenKey, JSON.stringify({ at: now.toISOString() })).run();
      stav[hb.u] = { at, ok: 1, n: list.length };
    } catch (err) {
      htmlErrors++;
      errors.push(`${new URL(hb.u).hostname}: ${String(err.message || err).slice(0, 50)}`);
      stav[hb.u] = { at, ok: 0, err: String(err.message || err).slice(0, 120) };
    }
  }
  if (Object.keys(stav).length) await saveDeskyStav(env.DB, stav).catch((err) => console.log(JSON.stringify({ deskyStav: String(err.message || err).slice(0, 120) })));
  const fresh = [];
  for (const n of found) {
    const hash = hashKey(n.url);
    const known = await env.DB.prepare("SELECT data, note, at FROM desky WHERE hash = ?").bind(hash).first();
    // chyba stažení (timeout, 5xx) je dočasná: nejvýš 3 pokusy, další nejdřív za hodinu (review 14. 12.)
    const err = known && known.data == null ? /^chyba(?: \((\d)\/3\))?:/.exec(known.note || "") : null;
    const tries = err ? Number(err[1] || 1) : 0;
    if (!known) fresh.push({ ...n, hash });
    else if (err && tries < 3 && now.getTime() - Date.parse(known.at) > 3600e3) fresh.push({ ...n, hash, rescan: true, tries });
    // dřívější sken bez textu („prázdný text“) – s klíčem SubQ zpracovat znovu (jednou: poznámka se změní)
    else if (env.SUBQ_API_KEY && known.data == null && n.kind !== "plyn" && (/^prázdný text/.test(known.note || "") || !String(known.note || "").trim())) fresh.push({ ...n, hash, rescan: true });
  }
  // voda: vše potřebné je v titulku – bez stahování PDF a mimo rozpočet PDF_PER_RUN
  for (const n of fresh.filter((x) => x.kind === "voda")) {
    const w = parseWaterTitle(n.title);
    const data = w ? JSON.stringify([{ id: n.hash, distributor: "voda", start: w.start, end: w.end, towns: [w.obec], part: w.part, area: n.title.slice(0, 300), addresses: [] }]) : null;
    await env.DB.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (hash) DO NOTHING")
      .bind(n.hash, n.board, n.url, n.title, n.vyveseno, "voda", data, w ? null : "voda – obec nebo čas z titulku nerozpoznány", now.toISOString())
      .run();
  }
  fresh.splice(0, fresh.length, ...fresh.filter((x) => x.kind !== "voda"));
  fresh.sort((a, b) => !!a.rescan - !!b.rescan); // nová oznámení mají přednost
  let parsed = 0;
  let failed = 0;
  let llm = 0;
  let scans = 0;
  for (const n of fresh.slice(0, PDF_PER_RUN)) {
    let data = null;
    let note = null;
    try {
      // HTML deska: odkaz vede často na detail dokumentu – PDF z něj (jeden dotaz navíc)
      const doc = await text(env, n.html ? await resolvePdf(n.url, fetcher) : n.url);
      const t = typeof doc === "string" ? doc : doc.text;
      // plyn: jen vzorek textu pro budoucí parser (data zůstanou NULL, na web nejde nic)
      if (n.kind === "plyn") throw Object.assign(new Error("vzorek"), { sample: `plyn – vzorek: ${scrubPii(t.replace(/\s+/g, " ").trim()).slice(0, 2500)}` });
      let list = parseNotice(t);
      const complete = list.length && (n.kind === "zruseni" || list.some((x) => (x.addresses || []).length));
      // stejné oznámení vyvěšené na jiné desce už máme celé (podle čísla) – LLM netřeba
      const sameId = list[0]?.id ? await env.DB.prepare(`SELECT 1 FROM desky WHERE data LIKE ? AND data LIKE '%"addresses":[{%'`).bind(`%"id":"${list[0].id}"%`).first() : null;
      if (!complete && !sameId && t.trim().length > 80 && llm < LLM_PER_RUN) {
        llm++;
        const v = await noticeViaLlm(env, n.title, t, n.obec || (await boardTownOf(env.DB, n.board))).catch((err) => (console.log(JSON.stringify({ deskyLlm: String(err.message || err).slice(0, 120) })), null));
        if (v && (v.addresses.length || n.kind === "zruseni")) list = [{ ...v, via: "llm" }];
      }
      if (list.length) {
        data = JSON.stringify(list);
        parsed++;
        // rozpoznané číslo a termín, ale bez adres – uložit text, ať jde parser doladit
        if (n.kind === "el" && list.every((x) => !(x.addresses || []).length)) note = `bez adres: ${t.slice(0, 2500)}`;
      } else if (t.trim().length <= 80 && doc?.buf && env.SUBQ_API_KEY && n.kind !== "plyn") {
        // sken (nebo PDF, ze kterého toMarkdown vrátil jen metadata) – PDF rovnou modelu SubQ Savant
        if (scans >= SCAN_PER_RUN) continue; // příští běh
        scans++;
        const r = await noticeViaPdf(env, { title: n.title, buf: doc.buf, board: n.board, now }).catch((err) => ({ transient: true, error: String(err.message || err).slice(0, 80) }));
        if (r.transient) {
          console.log(JSON.stringify({ deskyScan: r.error }));
          continue; // služba nedostupná – bez zápisu, zkusí se příště
        }
        if (r.v && (r.v.addresses.length || n.kind === "zruseni")) {
          data = JSON.stringify([{ ...r.v, via: "pdf" }]);
          parsed++;
        } else note = `sken – ${r.error || "bez adres"}`;
      } else note = t.replace(/\s+/g, " ").trim().slice(0, 600) || "prázdný text (sken?)";
    } catch (err) {
      if (err.sample) note = err.sample;
      else {
        note = `chyba (${(n.tries || 0) + 1}/3): ${String(err.message || err).slice(0, 120)}`;
        failed++;
      }
    }
    note = scrubPii(note); // ladicí text bez e-mailů, telefonů a kontaktních osob
    await env.DB.prepare(
      `INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (hash) DO ${n.rescan ? "UPDATE SET data = excluded.data, note = excluded.note, at = excluded.at WHERE desky.data IS NULL" : "NOTHING"}`,
    )
      .bind(n.hash, n.board, n.url, n.title, n.vyveseno, n.kind, data, note, now.toISOString())
      .run();
  }
  return { boards: boards.length, boardErrors, htmlBoards: htmlBoards.length, htmlErrors, errors: errors.slice(0, 3), notices: found.length, new: fresh.length, parsed, llm, scans, failed };
}

const slug = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-");

/**
 * Hlavní cron: rozpoznaná oznámení z D1 -> Outage[] (po obcích). Vynechá skončená, zrušená (titulek
 * „zrušení“ se stejným číslem) a vypnutí ČEZ, která už máme z bezstavy.cz (`knownCezIds`).
 */
export async function loadDeskyOutages(db, { now = new Date(), knownCezIds = new Set(), knownCezUids = null } = {}) {
  if (!db) return [];
  const since = new Date(now.getTime() - 45 * 864e5).toISOString();
  const { results } = await db.prepare("SELECT board, url, kind, data FROM desky WHERE data IS NOT NULL AND at >= ?").bind(since).all();
  const nowLocal = pragueNow(now);
  const cancelled = new Set();
  const notices = new Map();
  for (const r of results) {
    let list;
    try {
      list = JSON.parse(r.data);
    } catch {
      continue;
    }
    for (const n of list) {
      if (r.kind === "zruseni") cancelled.add(n.id);
      else if (!notices.has(n.id)) notices.set(n.id, { ...n, url: r.url, board: r.board });
    }
  }
  const out = [];
  for (const n of notices.values()) {
    if (cancelled.has(n.id) || n.end <= nowLocal) continue;
    // ČEZ z bezstavy.cz vynecháme až po rozdělení na obce a podle uid (číslo + kód obce): oznámení pro víc obcí,
    // z nichž bezstavy pokrývá jen jednu, nesmí zmizet celé (review 14. 12.); `knownCezIds` = stará varianta jen s čísly
    if (n.distributor === "cezd" && !knownCezUids && knownCezIds.has(n.id)) continue;
    if (n.distributor === "voda") {
      const obec = n.towns?.[0];
      if (!obec) continue;
      out.push({
        uid: `deskyvoda:${n.id}:${slug(obec)}`,
        provider: "desky",
        src: "desky",
        utility: "voda",
        kind: /havári|poruch/i.test(n.area || "") ? "porucha" : "planovana",
        status: n.start <= nowLocal ? "probiha" : "planovana",
        place: [obec, n.part].filter(Boolean).join(" – "),
        obec,
        castObce: n.part || null,
        mestskaCast: null,
        streets: [],
        addressesCount: 0,
        addresses: [],
        lat: null,
        lon: null,
        start: n.start,
        endEst: n.end,
        relief: null,
        description: n.area || null,
        company: "oznámení na úřední desce obce",
        sourceUrl: n.url.replace(/&amp;/g, "&"),
      });
      continue;
    }
    const byTown = new Map();
    for (const a0 of n.addresses) {
      const a = { ...a0, obec: townName(noPageMark(a0.obec)) || a0.obec }; // uložená data z doby před opravou parseru
      const glued = /^(.*\S)část obce\s+(.+)$/u.exec(a.m || ""); // totéž: „Ústí nad Labem-Střekovčást obce Svádov“
      if (glued) Object.assign(a, { m: glued[1] }, a.c || glued[2] === a.obec ? {} : { c: glued[2] });
      if (!byTown.has(a.obec)) byTown.set(a.obec, []);
      byTown.get(a.obec).push(a);
    }
    if (!byTown.size && n.towns?.length) for (const t of n.towns) byTown.set(townName(t) || t, []);
    for (const [obec0, list] of byTown) {
      const obec = fullTownName(obec0, HTML_TOWN.get(n.board));
      const parts = [...new Set(list.map((a) => a.c).filter(Boolean))];
      const mcs = [...new Set(list.map((a) => a.m).filter(Boolean))];
      const streets = [...new Set(list.map((a) => a.s).filter(Boolean))];
      const egd = n.distributor === "egd";
      if (!egd && knownCezUids && cezTownCode(obec) && knownCezUids.has(`cez:${n.id}:${cezTownCode(obec)}`)) continue;
      out.push({
        // ČEZ: stejné uid jako z bezstavy.cz (kód obce RÚIAN), ať tatáž odstávka nemá dva články;
        // u nejednoznačného názvu obce (např. „Lhota“) zůstává vlastní uid
        uid: egd ? `egd:${n.id}:${slug(obec0)}` : cezTownCode(obec) ? `cez:${n.id}:${cezTownCode(obec)}` : `cezdesky:${n.id}:${slug(obec)}`,
        provider: egd ? "egd" : "cezd",
        src: "desky",
        utility: "elektrina",
        // odběratelská trafostanice firmy („VYPNUTÍ SE NETYKÁ DOMÁCNOSTÍ“, Boskovice 14. 12.): na webu jen jako možné
        // omezení v okolí, žádné upozornění
        ...(/net[yý]k[aá]\s+domácnost/i.test(n.area || "") ? { maybe: true } : {}),
        kind: "planovana",
        status: n.start <= nowLocal ? "probiha" : "planovana",
        place: [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), [obec, parts.length === 1 ? parts[0] : null].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
        obec,
        castObce: parts.length === 1 ? parts[0] : null,
        mestskaCast: mcs.length === 1 ? mcs[0] : null,
        ...(n.okresy?.[obec0] ? { okres: n.okresy[obec0] } : {}),
        streets,
        addressesCount: list.length,
        addresses: list.map(({ obec: _o, c, m: _m, ...a }) => ({ ...a, t: [a.s || c || obec, a.cp || a.co || a.ce].filter(Boolean).join(" "), ...(c && parts.length > 1 ? { c } : {}) })),
        lat: null,
        lon: null,
        start: n.start,
        endEst: n.end,
        relief: null,
        description: n.area || null,
        company: egd ? "EG.D" : "ČEZ Distribuce",
        sourceUrl: n.url.replace(/&amp;/g, "&"), // některé desky mají v odkazu HTML entitu
      });
    }
  }
  return out;
}
