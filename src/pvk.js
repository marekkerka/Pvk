// Parsování stránky https://www.pvk.cz/aktuality/havarie/ a detailů náhradního zásobování.
// PVK API nemá, takže čteme HTML. Pozor: hId v odkazech se mění při každém
// přegenerování přehledu (zhruba každých 30–60 min), takže havárie identifikujeme
// podle adresy, ne podle hId.

import { fetchText, mapLimit } from "./http.js";

export const PVK_BASE = "https://www.pvk.cz";
export const PVK_HAVARIE = `${PVK_BASE}/aktuality/havarie/`;

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  bdquo: "„", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", rsaquo: "›", lsaquo: "‹",
};

export function decodeEntities(s) {
  return String(s)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

export function stripTags(html) {
  return decodeEntities(String(html).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

/** Vytáhne obsah <div class="hcol ...">…</div> (sloupce neobsahují vnořené divy). */
function hcols(rowHtml) {
  const cols = [];
  const re = /<div class="hcol[^"]*">([\s\S]*?)<\/div>/g;
  let m;
  while ((m = re.exec(rowHtml))) cols.push(m[1]);
  return cols;
}

/** Text sloupce bez mobilních popisků ("Přehled výluk zásobování:" atd.) a koncové čárky. */
function colText(html) {
  return stripTags(html.replace(/<(strong|span) class="hnoweb[^"]*">[\s\S]*?<\/\1>/g, ""))
    .replace(/,\s*$/, "")
    .trim();
}

function colLink(html) {
  const m = /href="([^"]*action=detail[^"]*)"/.exec(html);
  return m ? new URL(decodeEntities(m[1]), PVK_BASE).toString() : null;
}

function slug(s) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Rozparsuje přehled havárií. */
export function parseHavarieList(html) {
  const snapM = /<h2[^>]*>\s*Přehled řešených havárií k\s*([^<]+)<\/h2>/.exec(html);
  const snapshot = snapM ? decodeEntities(snapM[1]).trim() : null;

  const start = html.indexOf('<div class="havarie');
  // bez nadpisu přehledu i bez tabulky = jiná stránka (údržba, změna webu), ne „žádné havárie“ – chyba zdroje,
  // zůstanou minulá data (review 14. 12.: jinak by to vypadalo jako hromadná obnova dodávek)
  if (start < 0 && !snapshot && /nejsou\s+hlášeny\s+žádné\s+havárie/i.test(html)) return { snapshot, havarie: [] };
  if (start < 0 && !snapshot) throw new Error(`PVK: neznámý formát přehledu havárií (${html.length} B)`);
  if (start < 0) return { snapshot, havarie: [] };
  const body = html.slice(start);

  const rows = body.split(/<div class="hrow(?:\s[^"]*)?">/).slice(1);
  const havarie = [];
  for (const row of rows) {
    const cols = hcols(row);
    if (cols.length < 5) continue;
    const [mc, cast, adresa, vliv, nzv, upr = ""] = cols;
    const rec = {
      mestskaCast: colText(mc) || null,
      castObce: colText(cast) || null,
      adresa: colText(adresa),
      impactsUrl: colLink(vliv),
      supplyUrl: colLink(nzv),
      upresneni: colText(upr) || null,
    };
    if (!rec.adresa || rec.adresa === "Adresa") continue;
    rec.id = slug(`${rec.castObce || ""}-${rec.adresa}`);
    havarie.push(rec);
  }
  return { snapshot, havarie };
}

/** Rozparsuje tabulku náhradního zásobování (Typ NZV | Adresa | Instalováno | Datum potvrzení). */
export function parseSupply(html) {
  const out = [];
  const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
  for (const table of tables) {
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const row of rows) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTags(m[1]));
      if (cells.length < 2) continue;
      if (/^typ/i.test(cells[0])) continue;
      const [typ, adresa, instalovano = "", potvrzeno = ""] = cells;
      if (!adresa) continue;
      out.push({
        typ: typ || null,
        adresa,
        instalovano: /^ano$/i.test(instalovano.trim()),
        potvrzeno: potvrzeno.trim() || null,
      });
    }
  }
  return out;
}

/** Rozparsuje seznam adres s omezením dodávky. */
export function parseImpacts(html) {
  const m = /<p class="list">([\s\S]*?)<\/p>/.exec(html);
  if (!m) return [];
  return stripTags(m[1])
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s && !/^Oblast s omezením/i.test(s));
}

/** Stáhne přehled a ke každé havárii s NZV i detail cisteren. */
export async function loadHavarie() {
  const html = await fetchText(PVK_HAVARIE);
  const parsed = parseHavarieList(html);
  const snapshot = parsed.snapshot;
  // PVK občas uvede stejnou havárii dvakrát (jednou s odkazem na dotčené adresy, jednou bez) – necháme úplnější
  const byId = new Map();
  for (const h of parsed.havarie) {
    const prev = byId.get(h.id);
    if (!prev || (!prev.impactsUrl && h.impactsUrl) || (!prev.supplyUrl && h.supplyUrl)) byId.set(h.id, h);
  }
  const havarie = [...byId.values()];

  const withSupply = havarie.filter((h) => h.supplyUrl);
  await mapLimit(withSupply, 4, async (h) => {
    try {
      h.cisterny = parseSupply(await fetchText(h.supplyUrl));
    } catch (err) {
      h.cisterny = [];
      h.supplyError = String(err.message || err);
    }
  });
  for (const h of havarie) if (!h.cisterny) h.cisterny = [];

  return { snapshot, havarie };
}

export const PVK_PLANOVANE = `${PVK_BASE}/aktuality/planovane-vyluky/`;

/**
 * Seznam plánovaných výluk (první strana, nejnovější oznámení):
 * „Přerušení dodávky vody v části Praha 19 - Kbely dne 1. 12. 2026“ + „Dne 1. 12. 2026 od 8:00 hod. do 14:00 hod. …“.
 * Vrací [{obvod:"Praha 19", cast:"Kbely", datum:"2026-12-01", od:"08:00", do:"14:00", zruseno, nazev, url}].
 */
export function parsePlannedList(html) {
  const out = [];
  const re = /<a href="(\/aktuality\/planovane-vyluky\/[^"?]+)"[^>]*class="item">\s*<h2>([\s\S]*?)<\/h2>[\s\S]*?<p>([\s\S]*?)<\/p>/g;
  let m;
  while ((m = re.exec(html))) {
    const nazev = stripTags(m[2]).replace(/\.$/, "");
    const text = stripTags(m[3]);
    const area = /v (?:části|oblasti)\s+(Praha\s*\d+|Praha-[^\s–-]+(?:\s[^\s–-]+)?)\s*[-–]\s*(.+?)(?:\s+dne\b|\.?$)/i.exec(nazev) ||
      /v (?:části|oblasti)\s+(Praha\s*\d+)\s*[-–]\s*(.+?)\.?$/i.exec(text);
    const when = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+od\s+(\d{1,2}):(\d{2})(?:\s*hod\.)?\s+do\s+(\d{1,2}):(\d{2})/.exec(text);
    if (!when) continue;
    const [, d, mo, y, h1, m1, h2, m2] = when;
    out.push({
      obvod: area ? area[1].replace(/\s+/g, " ").trim() : null,
      cast: area ? area[2].trim() : null,
      datum: `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`,
      od: `${h1.padStart(2, "0")}:${m1}`,
      do: `${h2.padStart(2, "0")}:${m2}`,
      zruseno: /zrušení|nebude přerušena/i.test(nazev + " " + text),
      nazev,
      url: new URL(m[1], PVK_BASE).toString(),
    });
  }
  return out;
}

export async function loadPlanned() {
  // dvě strany (na druhé bývají další dny); druhá strana je nepovinná
  const [p1, p2] = await Promise.allSettled([fetchText(PVK_PLANOVANE), fetchText(`${PVK_PLANOVANE}?page=2`)]);
  if (p1.status === "rejected") throw p1.reason;
  const list = parsePlannedList(p1.value);
  if (p2.status === "fulfilled") for (const x of parsePlannedList(p2.value)) if (!list.some((y) => y.url === x.url)) list.push(x);
  return list;
}
