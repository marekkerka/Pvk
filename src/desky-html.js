// HTML úřední desky obcí bez otevřených dat (pilot, ADR 0042). Stránka desky je skoro vždy seznam odkazů s názvy
// dokumentů; oznámení o výpadcích pozná noticeKind() podle názvu – bez LLM. Odkaz vede na PDF, nebo na detail
// dokumentu, ze kterého PDF dohledá resolvePdf(). Další zpracování (PDF → šablona ČEZ/EG.D → LLM jen výjimečně) je
// společné s deskami v otevřených datech (refreshDesky v src/desky.js).

import { decode } from "./sources.js";
import { DESKY_HTML } from "./desky-html-list.js";

export const DESKY_HTML_PER_RUN = 20; // HTML desek na běh AI cronu (10 min), stahují se po 6 souběžně – 1 148 desek ≈ jednou za 9,6 h
const MAX_AGE_DAYS = 30;
const text = (s) => decode(String(s).replace(/<br\s*\/?>/gi, " ")).replace(/\s+/g, " ").trim();

/** Desky na řadě v tomto běhu (vlastní kolo, nezávislé na deskách v otevřených datech). */
export function deskyHtmlDue(now = new Date(), list = DESKY_HTML, per = DESKY_HTML_PER_RUN) {
  if (!list.length) return [];
  const rounds = Math.ceil(list.length / per);
  const r = Math.floor(now.getTime() / 600000) % rounds;
  return list.slice(r * per, r * per + per);
}

/** Odkazy ze stránky: [{href (absolutní), title (text odkazu nebo title=), before/after (text do sousedních odkazů, kvůli datu), context}]. */
export function boardLinks(html, baseUrl) {
  const h = String(html || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "");
  const out = [];
  const all = [...h.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  for (const [k, m] of all.entries()) {
    const href = /href\s*=\s*"([^"]+)"|href\s*=\s*'([^']+)'/i.exec(m[1]);
    if (!href) continue;
    let abs;
    try {
      abs = new URL(decode(href[1] || href[2]), baseUrl);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(abs.protocol)) continue;
    const attrTitle = /title\s*=\s*"([^"]+)"/i.exec(m[1]);
    const title = text(m[2]) || (attrTitle ? text(attrTitle[1]) : "");
    if (!title) continue;
    // okolí = text mezi sousedními odkazy (řádek seznamu), nejvýš 300 znaků na každou stranu
    const prevEnd = k ? all[k - 1].index + all[k - 1][0].length : 0;
    const nextStart = k + 1 < all.length ? all[k + 1].index : h.length;
    const end = m.index + m[0].length;
    const after = text(h.slice(end, Math.min(nextStart, end + 300)));
    const before = text(h.slice(Math.max(prevEnd, m.index - 300), m.index));
    out.push({ href: abs.toString(), title, context: `${before} ${title} ${after}`, after, before });
  }
  return out;
}

/** Datum vyvěšení z okolí odkazu („Vyvěšeno: 12. 12. 2026“, „12.12.2026“): nejbližší datum ne v budoucnosti. */
export function nearDate(context, now = new Date(), { keyword = false } = {}) {
  const today = now.toISOString().slice(0, 10);
  const pref = /(?:vyvěšen\S*|zveřejněn\S*|od)\s*:?\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/i.exec(context);
  const all = pref ? [pref] : keyword ? [] : [...String(context).matchAll(/\b(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\b/g)];
  for (const d of all) {
    const iso = `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}`;
    if (iso <= today && iso >= "2020-01-01") return iso;
  }
  return null;
}

/**
 * Oznámení o výpadku z HTML desky: [{url, title, vyveseno, kind, html: true}]. Bez data vyvěšení se bere dnešek
 * (první výskyt); starší než 30 dní se přeskočí jako u otevřených dat. `noticeKind` předává volající (cyklický import).
 */
export function htmlBoardNotices(html, baseUrl, noticeKind, now = new Date()) {
  const since = new Date(now.getTime() - MAX_AGE_DAYS * 864e5).toISOString().slice(0, 10);
  const seen = new Set();
  const out = [];
  for (const l of boardLinks(html, baseUrl)) {
    const kind = noticeKind(l.title);
    if (!kind || seen.has(l.href)) continue;
    seen.add(l.href);
    // datum ze stejného řádku bývá za odkazem; před odkazem jen se slovem „vyvěšeno“ (jinak bývá z předchozího řádku)
    const dated = nearDate(l.after, now) || nearDate(l.before, now, { keyword: true });
    const vyveseno = dated || now.toISOString().slice(0, 10);
    if (vyveseno < since || pastByTitle(l.title, now)) continue;
    out.push({ url: l.href, title: l.title.slice(0, 300), vyveseno, kind, html: true, dated: Boolean(dated) });
  }
  return out;
}

/**
 * Termín z názvu už proběhl („Přerušení proudu – Pístovice 17.1.2024“, „… 12. 6. 2025“): všechna data v názvu
 * s rokem jsou před včerejškem. Název bez data s rokem nerozhoduje.
 */
export function pastByTitle(title, now = new Date()) {
  const ds = [...String(title).matchAll(/\b(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\b/g)].map((d) => `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}`);
  const y = new Date(now.getTime() - 864e5).toISOString().slice(0, 10);
  return ds.length > 0 && ds.every((d) => d < y);
}

/** Odkaz z HTML desky -> URL PDF: přímo PDF, jinak první PDF na stránce detailu (jeden dotaz navíc). */
export async function resolvePdf(url, fetcher) {
  if (/\.pdf(\?|#|$)/i.test(url)) return url;
  let base = url;
  const html = await fetcher(url, { timeoutMs: 15000, accept: "text/html,application/pdf", finalUrl: (u) => (base = u) });
  if (html.startsWith("%PDF-")) return url; // odkaz bez přípony vrací rovnou PDF
  const links = boardLinks(html, base);
  const pdf = links.find((l) => /\.pdf(\?|#|$)/i.test(l.href)) || links.find((l) => /download|soubor|priloha|příloha|file|dokument/i.test(l.href + " " + l.title) && !/\.(docx?|jpe?g|png)(\?|$)/i.test(l.href));
  if (!pdf) throw new Error("v detailu není PDF");
  return pdf.href;
}
