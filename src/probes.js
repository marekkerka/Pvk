// Hlídání slibných zdrojů, které jsou zatím prázdné (průzkum 1. 12., docs/zdroje.md). Jednou za 6 hodin
// stáhneme stránku (1 požadavek, náš User-Agent, jen cesty povolené v robots.txt) a když se změní,
// uložíme očištěné HTML jako vzorek do D1 (meta `probe:<key>`; první neprázdný vzorek navíc
// `probe:<key>:prvni`). Parser pak píšeme podle skutečné položky, ne podle odhadu.

import { fetchText } from "./http.js";
import { hashKey } from "./sources.js";

/**
 * empty = text „nic tu není“; když chybí, je na stránce asi první položka. TEPO Kladno tu není: data mapy
 * načítá jen přes admin-ajax pluginu (interní API) a text „nejsou žádné poruchy“ je v HTML vždy.
 */
export const PROBES = [
  { key: "teplib", name: "Teplárna Liberec", url: "https://www.teplarnaliberec.cz/aktuality-a-odstavky?page=1&tag=odstavky", empty: /neevidujeme žádné odstávky/i },
  { key: "setep", name: "SETEP Most a Litvínov", url: "https://setep.cz/odstavky-a-poruchy", empty: /neevidujeme žádné odstávky/i },
  { key: "etas", name: "Energetika Třinec", url: "https://etas.trz.cz/odstavky", empty: /bez odstávek/i },
  { key: "tstrak", name: "Teplárna Strakonice", url: "https://www.teplarnastrakonice.cz/poruchy", empty: /bez hlášených poruch/i },
  { key: "vakbr", name: "VaK Bruntál", url: "https://vakbruntal.cz/prehled-odstavek-a-poruch/", empty: /nejsou evidovány žádné/i },
  { key: "vakjno", name: "VAK Jablonné nad Orlicí", url: "https://www.vak.cz/havarie-a-odstavky", empty: /počet nahlášených[^0-9]{0,120}:\s*0(?!\d)/i },
  { key: "vakvs", name: "VaK Vsetín", url: "https://www.vakvs.cz/poruchy-a-odstavky?ajax=1", empty: /"list":\[\],"feed":\[\]/, accept: "application/json", headers: true },
  // EG.D: ze sandboxu 403 na všechno (Azure Application Gateway, i robots.txt) – zjistit, jestli je web
  // dostupný aspoň ze sítě Cloudflare; empty nikdy neplatí, takže se uloží první vzorek (struktura stránky)
  { key: "egd", name: "EG.D odstávky elektřiny", url: "https://www.egd.cz/odstavky-elektrina", empty: /(?!)/ },
  { key: "vakhod", name: "VaK Hodonín", url: "https://www.vak-hod.cz/pro-zakazniky/poruchy-odstavky", empty: /nejsou žádné poruchy a odstávky/i },
  // ČEZ: souhrn poruch za celé území? `cezd/api/outages` na api.bezstavy.cz odpovídá 200 a `[]`, widget ho
  // nevolá (poruchy u adresy jsou za reCAPTCHA). Čekáme na první neprázdnou odpověď (ADR 0025).
  // ČEVAK (jižní Čechy): každá stránka obce nese data mapy celého území (~1 700 bodů, robots povoluje);
  // havárie = typ 6, aktuální odstávky 7, plánované 8 – vybereme jen ty (průzkum 1. 12.: zatím žádné)
  { key: "cevak", name: "ČEVAK – mapa havárií a odstávek", url: "https://www.cevak.cz/qf/cs/ramjet/moje-obec/detail?localPartId=35", empty: /^\[\]$/, pick: cevakOutageMarkers },
  { key: "cezd", name: "ČEZ poruchy – souhrn (api.bezstavy.cz)", url: "https://api.bezstavy.cz/cezd/api/outages", empty: /^\s*(\[\s*\]|null)?\s*$/, accept: "application/json" },
];

/** Z HTML stránky obce ČEVAK jen body mapy typu havárie / odstávka (JSON pole; „[]“ = nic). */
export function cevakOutageMarkers(html) {
  const m = String(html || "").match(/data-fragment="Map\.data">\s*(\{[\s\S]*?\})\s*<\/script>/);
  if (!m) return "nenalezena data mapy";
  try {
    return JSON.stringify((JSON.parse(m[1]).data || []).filter((x) => [6, 7, 8].includes(x.type)));
  } catch {
    return "nečitelná data mapy";
  }
}

const SLOT_MIN = 10; // AI cron běží po 10 minutách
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
  const row = { url: probe.url, at: now.toISOString(), hash, empty, sample: res.changed ? cleanSample(html) : prev?.sample, since: res.changed ? now.toISOString() : prev?.since };
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(key, JSON.stringify(row)).run();
  if (!empty) {
    // první neprázdný vzorek se nepřepisuje – zůstane, i když položka ze stránky zmizí
    await env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO NOTHING").bind(`${key}:prvni`, JSON.stringify({ url: probe.url, at: now.toISOString(), sample: cleanSample(html) })).run();
    console.log(JSON.stringify({ probe: probe.key, empty: false, note: "zdroj má položku – napsat parser podle vzorku v meta" }));
  }
  return res;
}
