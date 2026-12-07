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
  // Sběr vzorků do zásoby (7. 12.): zdroje, které něco publikují, ale parser zatím nemáme – „empty“ nikdy neplatí, každá
  // změna se uloží do historie vzorků (posledních HISTORY_KEEP), ať je podle čeho psát parser.
  // VaK Nymburk: ručně upravované stránky („dne 5. 12. 2026 od 09:00 do 15:00 … v těchto obcích: Dlouhopolsko, …“)
  { key: "vaknb", name: "VaK Nymburk", url: "https://www.vak-nymburk.cz/havarie-a-odstavky", empty: /$^/ },
  // Jihlavské kotelny: RSS odstávek (pár za rok, adresy v PDF) – stačí titulky a termíny
  { key: "jkot", name: "Jihlavské kotelny (RSS)", url: "https://www.jihlavskekotelny.cz/odstavky?action=atom", empty: /$^/, pick: (x) => [...String(x || "").matchAll(/<item>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<dueDate>([^<]*)<\/dueDate>/g)].slice(0, 5).map((m) => `${m[2]} | ${m[1]}`).join("\n") },
  // Teplárna Otrokovice: WordPress REST, odstávky ~2× ročně; text má kontakty zaměstnanců – jen titulky a data
  { key: "tot", name: "Teplárna Otrokovice", url: "https://www.tot.cz/wp-json/wp/v2/posts?per_page=10&_fields=date,title,link", accept: "application/json", empty: /$^/, pick: (x) => { try { return JSON.parse(x).filter((p) => /odstáv|přeruš|omezen/i.test(p.title?.rendered || "")).map((p) => `${p.date} | ${p.title.rendered} | ${p.link}`).join("\n"); } catch { return `nečekaná odpověď: ${String(x).slice(0, 500)}`; } } },
  // ČEZ ESCO – lokální distribuční soustavy (areály, rezidence): řádky „LDS_087 RP Kozomín - 03.09.2026 od 07:30 do 18:30“
  { key: "cezlds", name: "ČEZ ESCO – odstávky LDS", url: "https://www.cez.cz/cezes/cs/nase-sluzby/lokalni-distribucni-soustavy/odstavky-lds", empty: /$^/, pick: (x) => [...new Set(String(x || "").replace(/<[^>]+>/g, "\n").match(/LDS_\d+[^\n]*?\d{2}\.\d{2}\.\d{4}[^\n]*/g) || [])].join("\n") || "bez řádků LDS" },
  // GasNet (plyn, většina ČR): ze sandboxu 403 (Cloudflare), robots povoluje vše – zjistit, zda Worker projde (nic neobcházíme)
  { key: "gasnet", name: "GasNet (plyn) – dostupnost z Workeru", url: "https://www.gasnet.cz/", empty: /$^/ },
  // Kandidáti z průzkumu 7. 12. (docs/zdroje.md, pořadí podle pokrytí) – sběr vzorků, než napíšeme parser:
  // Pražská plynárenská Distribuce (plyn, celá Praha): karty „Vyřešeno / datum / titulek / úvod“ + měsíční XLSX plánu
  { key: "ppd", name: "Pražská plynárenská Distribuce (plyn)", url: "https://www.ppdistribuce.cz/cs/zakaznik/planovane-odstavky", empty: /$^/, pick: (x) => { const t = probeText(x); const i = t.indexOf("Přílohy ke stažení"); return i < 0 ? `nečekaný tvar stránky: ${t.slice(0, 1500)}` : t.slice(i, i + 4000); } },
  // VS Chrudim: platforma ramjet (jako ČEVAK) – body mapy v <script data-fragment="Map.data">, výpadky = type 6–8
  { key: "vschr", name: "Vodárenská společnost Chrudim", url: "https://www.vschrudim.cz/qf/cs/ramjet/moje-obec/detail?localPartId=1597", empty: /^\[\]$/, pick: (x) => { const m = /data-fragment="Map\.data"[^>]*>([\s\S]*?)<\/script>/.exec(String(x || "")); if (!m) return "nečekaný tvar stránky: bez Map.data"; try { return JSON.stringify((JSON.parse(m[1]).data || []).filter((d) => [6, 7, 8].includes(d.type))); } catch { return `nečekaná data mapy: ${m[1].slice(0, 500)}`; } } },
  // CHEVAK Cheb: tabulka „Datum hlášení | Datum opravy do | Obec | Ulice | Druh hlášení“ (7. 12. havárie Cheb U Stadionu)
  { key: "chevak", name: "CHEVAK Cheb", url: "https://www.chevak.cz/zakaznik/havarie-a-odstavky/", empty: /^\s*$/, pick: (x) => { const t = probeText(x); const m = /Druh hlášení(.*?)(?:Po dobu přerušení|Úvod \d)/.exec(t); return m ? m[1].trim() : `nečekaný tvar stránky: ${t.slice(0, 1500)}`; } },
  // TERMO Děčín (teplo, ENETIQA): výpis článků mezi filtrem rubrik a patičkou „Přidejte se k TERMU“, 7. 12. prázdný
  { key: "ted", name: "TERMO Děčín (teplo)", url: "https://www.termodecin.cz/aktuality-a-odstavky", empty: /^\s*$/, pick: (x) => { const m = /Ze světa teplárny Rady a tipy(.*?)Přidejte se k TERMU/.exec(probeText(x)); return m ? m[1].trim().slice(0, 3000) : "nečekaný tvar stránky"; } },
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
  const raw = await fetcher(probe.url, { timeoutMs: 15000, ...(probe.accept ? { accept: probe.accept } : {}), ...(probe.headers ? { headers: { "X-Requested-With": "xmlhttprequest" } } : {}) });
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
