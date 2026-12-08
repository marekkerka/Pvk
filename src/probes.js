// Hlídání slibných zdrojů, které jsou zatím prázdné (průzkum 1. 12., docs/zdroje.md). Jednou za 6 hodin
// stáhneme stránku (1 požadavek, náš User-Agent, jen cesty povolené v robots.txt) a když se změní,
// uložíme očištěné HTML jako vzorek do D1 (meta `probe:<key>`; první neprázdný vzorek navíc
// `probe:<key>:prvni`). Parser pak píšeme podle skutečné položky, ne podle odhadu.

import { fetchText } from "./http.js";
import { hashKey } from "./sources.js";
import { scrubPii } from "./privacy.js";

/**
 * empty = text „nic tu není“; když chybí, je na stránce asi první položka. TEPO Kladno tu není: data mapy
 * načítá jen přes admin-ajax pluginu (interní API) a text „nejsou žádné poruchy“ je v HTML vždy.
 */
export const PROBES = [
  // GasNet (plyn, ~80 % ČR): ze sandboxu 403 (Cloudflare), z Workeru 7. 12. úvodní stránka prošla (robots povoluje vše) – teď vzorek
  // stránky Odstávky z menu, podle něj parser. Prvních 60 kB HTML je jen menu (vzorek 7. 12. 18:03) – bereme HTML od obsahu (`id="main"`);
  // text obsahu je jen „Volba kraje“ (8. 12.), seznam se načítá skriptem – v HTML hledáme adresu dat (data-* atributy)
  { key: "gasnet", name: "GasNet (plyn) – odstávky", url: "https://www.gasnet.cz/distribucni-soustava/odstavky", empty: /$^/, pick: (x) => { const h = String(x || ""); const i = h.search(/id=["']main["']/); const main = i >= 0 ? h.slice(h.lastIndexOf("<", i)) : h.slice(-80000);
    // hodnoty kraje pro `region` jsou v SVG mapě (cleanSample SVG maže) – uložíme jejich atributy zvlášť (8. 12.: komponenta s prázdným regionem = „chyba systému“)
    const svg = [...new Set([...main.matchAll(/<svg[\s\S]*?<\/svg>/g)].flatMap((m) => m[0].match(/\b(?:data-[\w-]+|id|name|title)="[^"]{1,80}"/g) || []))].join(" ");
    return (i >= 0 ? "" : "bez id=main, konec stránky: ") + cleanSample(main, 30000) + (svg ? `\nSVG: ${svg.slice(0, 6000)}` : ""); } },
  // stránka Odstávky načítá seznam skriptem (AjaxLoadMore): GET `data-ajax` s hodnotou pole `region` a `page` z `data-ajax-data-page`
  // (vzorek 8. 12. 06:03). Prázdný region = zatím jen zjišťujeme, co komponenta vrací (výběr krajů/obcí?)
  { key: "gasnetf", name: "GasNet (plyn) – komponenta odstávek", url: "https://www.gasnet.cz/componentsajax/OutagesFilter?region=&page=%7B7EB93B08-9578-4247-AE8E-E85F1D29FA4E%7D", empty: /$^/, headers: true },
  { key: "setep", name: "SETEP Most a Litvínov", url: "https://setep.cz/odstavky-a-poruchy", empty: /neevidujeme žádné odstávky/i },
  // výstrahy už čte zdroj `etas` (parseEtas); hlídáme strukturovaný seznam `list-outages`, jehož formát zatím neznáme
  { key: "etas", name: "Energetika Třinec – seznam odstávek", url: "https://etas.trz.cz/odstavky/", empty: /^\s*$/, pick: (html) => (/<div class="row list-outages">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>\s*<\/main>/.exec(String(html || "")) || [, `nečekaný tvar stránky: ${String(html || "").split("list-outages")[1]?.slice(0, 3000) || "bez list-outages"}`])[1].trim() },
  { key: "tstrak", name: "Teplárna Strakonice", url: "https://www.teplarnastrakonice.cz/poruchy", empty: /bez hlášených poruch/i },
  { key: "vakjno", name: "VAK Jablonné nad Orlicí", url: "https://www.vak.cz/havarie-a-odstavky", empty: /počet nahlášených[^0-9]{0,120}:\s*0(?!\d)/i },
  { key: "vakvs", name: "VaK Vsetín", url: "https://www.vakvs.cz/poruchy-a-odstavky?ajax=1", empty: /"list":\[\],"feed":\[\]/, accept: "application/json", headers: true },
  // ČEZ: souhrn poruch za celé území? `cezd/api/outages` na api.bezstavy.cz odpovídá 200 a `[]`, widget ho
  // nevolá (poruchy u adresy jsou za reCAPTCHA). Čekáme na první neprázdnou odpověď (ADR 0025).
  // ČEVAK je od 3. 12. zdroj (parser platformy „ramjet“ v src/sources.js), sonda skončila.
  // Teplárna České Budějovice: položky omezení dodávek jako odkazy „?fid=…“, dnes žádné (průzkum 3. 12.)
  { key: "tcb", name: "Teplárna České Budějovice", url: "https://www.teplarna-cb.cz/omezeni-dodavek/", empty: /^\[\]$/, pick: (html) => JSON.stringify([...new Set(String(html || "").match(/omezeni-dodavek\/\?fid=\d+/g) || [])]) },
  // Šumavské VaK (Klatovsko): rámeček „Havárie a odstávky“ na úvodní stránce, dnes „Aktuálně není hlášena
  // žádná odstávka“ (stránka /planovane-odstavky/ tu větu nemá)
  { key: "svak", name: "Šumavské vodovody a kanalizace", url: "https://www.svak.cz/", empty: /není hlášena žádná odstávka/i },
  // Teplárna Písek: ručně psaný text, 3. 12. „Aktuálně neprobíhá žádná odstávka.“ (starší položky jsou v HTML zakomentované)
  { key: "tpi", name: "Teplárna Písek", url: "https://www.tpi.cz/odstavky.php", empty: /neprobíhá žádná odstávka/i },
  // Teplárna Otrokovice: WordPress REST, odstávky ~2× ročně; text má kontakty zaměstnanců – jen titulky a data
  { key: "tot", name: "Teplárna Otrokovice", url: "https://www.tot.cz/wp-json/wp/v2/posts?per_page=10&_fields=date,title,link", accept: "application/json", empty: /$^/, pick: (x) => { try { return JSON.parse(x).filter((p) => /odstáv|přeruš|omezen/i.test(p.title?.rendered || "")).map((p) => `${p.date} | ${p.title.rendered} | ${p.link}`).join("\n"); } catch { return `nečekaná odpověď: ${String(x).slice(0, 500)}`; } } },
  // ČEZ ESCO – lokální distribuční soustavy (areály, rezidence): řádky „LDS_087 RP Kozomín - 03.09.2026 od 07:30 do 18:30“
  { key: "cezlds", name: "ČEZ ESCO – odstávky LDS", url: "https://www.cez.cz/cezes/cs/nase-sluzby/lokalni-distribucni-soustavy/odstavky-lds", empty: /$^/, pick: (x) => [...new Set(String(x || "").replace(/<[^>]+>/g, "\n").match(/LDS_\d+[^\n]*?\d{2}\.\d{2}\.\d{4}[^\n]*/g) || [])].join("\n") || "bez řádků LDS" },
  // Z průzkumu 7. 12. (docs/zdroje.md): PPD, VS Chrudim, CHEVAK, VaK Nymburk a Jihlavské kotelny jsou zapojené jako zdroje
  // TERMO Děčín (teplo): z Workeru 7. 12. jen výzva Anubis (proof-of-work proti botům) – neobcházíme (ADR 0002), sonda zrušena
  // PPD (plyn, Praha): zdroj `loadPpd` je hotový, ale z Workeru požadavky visí (7. 12.) – až sonda uloží vzorek, zapnout zdroj
  { key: "ppd", name: "Pražská plynárenská Distribuce – dostupnost z Workeru", url: "https://www.ppdistribuce.cz/cs/zakaznik/planovane-odstavky", empty: /$^/, pick: (x) => (/<div class="odstavka-item">/.test(String(x || "")) ? "dostupné – karty odstávek na stránce" : `nečekaný tvar stránky: ${String(x || "").slice(0, 500)}`) },
  // Průzkum 8. 12. (docs/zdroje.md): CTZ Uherské Hradiště (teplo, ENETIQA – Liberec a Děčín jsou za Anubis, tenhle web 8. 12. ne)
  // má na úvodní stránce rámeček „BEZ ODSTÁVKY A HAVÁRIÍ … Žádné odstávky ani havárie nejsou hlášeny“
  { key: "ctz", name: "CTZ Uherské Hradiště (teplo)", url: "https://ctz.enetiqa.cz/", empty: /Žádné odstávky ani havárie nejsou hlášeny/i, pick: (x) => { const t = probeText(x); const i = t.search(/BEZ ODSTÁVKY|ODSTÁVK|HAVÁRI/); return i >= 0 ? t.slice(i, i + 3000) : `nečekaný tvar stránky (${t.length} znaků): ${t.slice(0, 1500)}`; } },
  // Teplo Zlín: tabulka Adresa · Od · Do · Odstávka · Důvod; tři trvalé obecné řádky („Všichni odběratelé…“, bez data) vynecháme
  { key: "teplozlin", name: "Teplo Zlín – odstávky", url: "https://www.teplozlin.cz/odstavky", empty: /^\s*$/, pick: (x) => [...String(x || "").matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => probeText(r[1])).filter((r) => /\d{1,2}\.\s*\d{1,2}\./.test(r) && !/^Všichni odběratelé|^Aktuální informace/.test(r)).join("\n") },
  // 1.SčV (Příbramsko, Benešovsko; skupina Veolia): havárie jen na webu, ve WFS chybějí (průzkum 8. 12.); dnes „nejsou hlášeny žádné havárie“
  { key: "scv1", name: "1.SčV – havárie vody", url: "https://www.1scv.cz/aktuality/havarie-vody/", empty: /nejsou hlášeny žádné havárie/i, pick: (x) => { const t = probeText(x); const i = t.indexOf("Havárie vody Havárie vody"); return (i >= 0 ? t.slice(i, i + 4000) : t.slice(0, 4000)); } },
  // Průzkum 8. 12. – nové zdroje s daty: sondy ověří dostupnost z Workeru (Cloudflare) a sbírají vzorky pro parsery (docs/zdroje.md)
  { key: "svash", name: "SVAS – havárie (tabulka TIS jako PVK)", url: "https://www.svas.cz/aktuality/aktualni-havarie-vody/", empty: /$^/, pick: (x) => (/<div class="havarie sortable">[\s\S]*?<p>Zdroj dat/.exec(String(x || "")) || [`nečekaný tvar stránky: ${probeText(x).slice(0, 1500)}`])[0] },
  { key: "smv", name: "SMV (Olomoucko) – havárie", url: "https://www.smv.cz/aktuality/havarie-vody/", empty: /$^/, pick: (x) => (/<div class="article-list">[\s\S]*?<div class="navi">/.exec(String(x || "")) || [`bez seznamu: ${probeText(x).slice(0, 1500)}`])[0] },
  { key: "tprerov", name: "Teplo Přerov – RSS poruch a odstávek", url: "https://www.teploprerov.cz/poruchy-a-odstavky?action=atom", empty: /$^/, accept: "application/rss+xml" },
  { key: "thmu", name: "TH města Ústí n. L. – plánované odstávky", url: "https://www.thmu.cz/planovane-odstavky", empty: /^\s*$/, pick: (x) => [...String(x || "").matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((r) => probeText(r[1])).filter((r) => /\d{2}\.\d{2}\.\d{4}/.test(r)).join("\n") },
  { key: "vhskh", name: "VHS Vrchlice-Maleč – RSS", url: "https://vhskh.cz/feed/", empty: /$^/, accept: "application/rss+xml" },
  { key: "vzh", name: "Vodárna Zlín – havárie (web)", url: "https://www.vodarnazlin.cz/aktuality/havarie-vody/", empty: /$^/, pick: (x) => (/<div class="row list-page">[\s\S]*?Důležité odkazy/.exec(String(x || "")) || [`nečekaný tvar stránky: ${probeText(x).slice(0, 1500)}`])[0] },
  { key: "vaktu", name: "VaK Trutnov – hlášené poruchy", url: "https://vaktu.cz/hlasene-poruchy/", empty: /$^/, pick: (x) => { const t = probeText(x); const i = t.indexOf("aktuálně hlášené poruchy"); return i >= 0 ? t.slice(i, i + 4000) : `nečekaný tvar stránky: ${t.slice(0, 1500)}`; } },
  { key: "cezd", name: "ČEZ poruchy – souhrn (api.bezstavy.cz)", url: "https://api.bezstavy.cz/cezd/api/outages", empty: /^\s*(\[\s*\]|null)?\s*$/, accept: "application/json" },
];


const SLOT_MIN = 10; // AI cron běží po 10 minutách
const HISTORY_KEEP = 20; // vzorků na zdroj (~60 kB) – D1 to snese
const CYCLE = 36; // 36 × 10 min = 6 h – každý zdroj jednou za 6 hodin

/** Který zdroj je na řadě v tomto běhu AI cronu (nejvýš jeden). */
export function probeDue(now = new Date(), probes = PROBES) {
  const slot = Math.floor(now.getTime() / (SLOT_MIN * 60000)) % CYCLE;
  const step = Math.max(1, Math.floor(CYCLE / probes.length));
  return slot % step === 0 ? probes[slot / step] || null : null;
}

/** HTML bez skriptů, stylů, SVG a komentářů, zkrácené – stačí na napsání parseru. */
export function cleanSample(html, max = 60000) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>|<!--[\s\S]*?-->/gi, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, max);
}

/** Vzorek k uložení: navíc bez e-mailů, telefonů a kontaktních osob (src/privacy.js). */
export const storedSample = (html) => scrubPii(cleanSample(html));

/** Prostý text stránky pro `pick` sond (bez skriptů a značek, mezery sloučené). */
const probeText = (html) =>
  cleanSample(html, 400000)
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Text stránky pro porovnání změn (bez značek a čísel, která se mění s každým načtením). */
const pageText = (html) =>
  cleanSample(html, 200000)
    .replace(/<[^>]+>/g, " ")
    .replace(/\b(nonce|token|csrf)\S*/gi, "")
    .replace(/\s+/g, " ")
    .trim();

export async function runProbe(env, probe, { now = new Date(), fetcher = fetchText } = {}) {
  if (!env.DB || !probe) return null;
  let raw;
  try {
    raw = await fetcher(probe.url, { timeoutMs: 15000, ...(probe.accept ? { accept: probe.accept } : {}), ...(probe.headers ? { headers: { "X-Requested-With": "xmlhttprequest" } } : {}) });
  } catch (err) {
    // chybu (timeout, 403, 429) zapíšeme k vzorku – jinak nejde poznat „z Workeru nedostupné“ od „ještě neběželo“ (PPD 8. 12.)
    const key = `probe:${probe.key}`;
    const old = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind(key).first().catch(() => null);
    const prev = old ? JSON.parse(old.v) : { url: probe.url };
    const row = { ...prev, url: probe.url, errorAt: now.toISOString(), error: String(err?.message || err).slice(0, 200) };
    await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(key, JSON.stringify(row)).run();
    throw err;
  }
  const html = probe.pick ? probe.pick(raw) : raw; // velké stránky: jen část, která nás zajímá
  const text = pageText(html);
  const hash = hashKey(text);
  const empty = probe.empty.test(probe.accept === "application/json" || probe.pick ? html : text);
  const key = `probe:${probe.key}`;
  const old = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind(key).first().catch(() => null);
  const prev = old ? JSON.parse(old.v) : null;
  const res = { key: probe.key, empty, changed: prev?.hash !== hash };
  const row = { url: probe.url, at: now.toISOString(), hash, empty, sample: res.changed ? storedSample(html) : prev?.sample, since: res.changed ? now.toISOString() : prev?.since };
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(key, JSON.stringify(row)).run();
  if (!empty && res.changed) {
    // historie vzorků: každá změna neprázdné stránky (posledních HISTORY_KEEP na zdroj) – víc příkladů pro parser
    await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO NOTHING").bind(`${key}:v:${now.toISOString()}`, JSON.stringify({ url: probe.url, at: now.toISOString(), sample: storedSample(html) })).run();
    await env.DB.prepare(`DELETE FROM meta WHERE k LIKE ? AND k NOT IN (SELECT k FROM meta WHERE k LIKE ? ORDER BY k DESC LIMIT ${HISTORY_KEEP})`).bind(`${key}:v:%`, `${key}:v:%`).run();
  }
  if (!empty) {
    // první neprázdný vzorek se nepřepisuje – zůstane, i když položka ze stránky zmizí
    await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO NOTHING").bind(`${key}:prvni`, JSON.stringify({ url: probe.url, at: now.toISOString(), sample: storedSample(html) })).run();
    console.log(JSON.stringify({ probe: probe.key, empty: false, note: "zdroj má položku – napsat parser podle vzorku v meta" }));
  }
  return res;
}
