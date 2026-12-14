// Výstrahy ČHMÚ (CAP 1.2 z opendata.chmi.cz) pro kartu adresy a stránku obce – rozhodnutí vlastníka 10. 12. (ADR 0036).
// Soubor `alert_cap_50_DDHHMM.xml` (~2 MB, všechny jevy, česky i anglicky) vydává ČHMÚ při každé změně; nejnovější
// najdeme ve výpisu adresáře podle času. AI cron ho stáhne každých 30 minut, jen když je nový, a do meta `chmuAlerts`
// uloží jen skutečné výstrahy („Žádná výstraha…“ a výstrahy jen pro zdraví nebo ovzduší ne). Párujeme podle kraje
// z `areaDesc` („Jihočeský kraj (Blatná, České Budějovice, …)“ = jen vyjmenované ORP, „Plzeňský kraj“ = celý kraj).

import { fetchText } from "./http.js";

export const CAP_DIR = "https://opendata.chmi.cz/meteorology/weather/alerts/cap/";
export const CHMU_WEB = "https://vystrahy-cr.chmi.cz/";
const MON = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };

/** Výpis adresáře -> název nejnovějšího souboru výstrah (podle času změny). */
export function latestCapFile(listing) {
  let best = null;
  for (const m of String(listing || "").matchAll(/href="(alert_cap_50_\d+\.xml)">[^<]*<\/a>\s+(\d{2})-([A-Z][a-z]{2})-(\d{4})\s+(\d{2}:\d{2})/g)) {
    const at = `${m[4]}-${MON[m[3]]}-${m[2]}T${m[5]}`;
    if (!best || at > best.at) best = { file: m[1], at };
  }
  return best;
}

const tag = (s, k) => (new RegExp(`<${k}>([\\s\\S]*?)</${k}>`).exec(s) || [])[1]?.trim() || "";
const unxml = (s) => String(s || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const LEVEL = { yellow: "zluta", orange: "oranzova", red: "cervena" };
// jen zdraví nebo kvalita ovzduší – s výpadky nesouvisí
const SKIP = /^Žádn|zdraví člověka|ozón|prach|smog|kvalit\S* ovzduší/i;

/** CAP XML -> [{event, level, onset, expires, areas: [{kraj, orp: [..] | null}], desc, instruction}] (jen platné k `now`). */
export function parseCap(xml, now = new Date()) {
  const nowMs = now.getTime();
  const out = new Map();
  for (const m of String(xml || "").matchAll(/<info>([\s\S]*?)<\/info>/g)) {
    const i = m[1];
    if (tag(i, "language") !== "cs") continue;
    const event = unxml(tag(i, "event"));
    if (!event || SKIP.test(event)) continue;
    const expires = tag(i, "expires");
    if (expires && Date.parse(expires) <= nowMs) continue;
    const lvl = /awareness_level<\/valueName>\s*<value>[^<]*?;\s*(yellow|orange|red)/i.exec(i);
    if (!lvl) continue; // bez stupně (green) to není výstraha
    const areas = [...i.matchAll(/<areaDesc>([^<]*)<\/areaDesc>/g)].map((a) => {
      const d = unxml(a[1]).trim();
      const p = /^(.+?)\s*\((.+)\)\s*$/.exec(d);
      const kraj = (p ? p[1] : d).replace(/^Hlavní město Praha$/, "Praha");
      return { kraj, orp: p ? p[2].split(/\s*,\s*/).filter(Boolean) : null };
    });
    const onset = tag(i, "onset");
    // stupeň je součást klíče: žlutá pro jedno území a červená pro jiné nesmí splynout pod první barvu (review 14. 12.)
    const key = `${event}|${onset}|${expires}|${lvl[1].toLowerCase()}`;
    const prev = out.get(key);
    if (prev) {
      prev.areas.push(...areas);
      continue;
    }
    out.set(key, {
      event,
      level: LEVEL[lvl[1].toLowerCase()],
      onset: onset || null,
      expires: expires || null,
      areas,
      desc: unxml(tag(i, "description")).split(/\n\s*\n/)[0].replace(/\s+/g, " ").slice(0, 300),
      instruction: unxml(tag(i, "instruction")).replace(/\s+/g, " ").slice(0, 300),
    });
  }
  return [...out.values()].sort((a, b) => String(a.onset).localeCompare(String(b.onset)));
}

/** Výstrahy pro kraj (název jako v KRAJE.cs), ještě platné; každá s ORP, pro která v kraji platí (null = celý kraj). */
export function alertsForKraj(alerts, krajCs, now = new Date()) {
  if (!krajCs) return [];
  const nowMs = now.getTime();
  const list = (alerts || []).flatMap((a) => {
    if (a.expires && Date.parse(a.expires) <= nowMs) return [];
    const hit = a.areas.filter((x) => x.kraj === krajCs);
    if (!hit.length) return [];
    const whole = hit.some((x) => !x.orp);
    const { areas, ...rest } = a;
    return [{ ...rest, orp: whole ? null : [...new Set(hit.flatMap((x) => x.orp))].sort((x, y) => x.localeCompare(y, "cs")) }];
  });
  // navazující intervaly téže výstrahy pro stejné území („6–7 h“ a „7–14 h“) jako jeden řádek „6–14 h“
  const out = [];
  for (const a of list) {
    const prev = out.find((p) => p.event === a.event && p.level === a.level && String(p.orp) === String(a.orp) && p.expires && a.onset && Date.parse(a.onset) <= Date.parse(p.expires));
    if (prev) prev.expires = !a.expires || Date.parse(a.expires) > Date.parse(prev.expires) ? a.expires : prev.expires;
    else out.push({ ...a });
  }
  return out;
}

export async function refreshChmuAlerts(env, now = new Date(), fetcher = fetchText) {
  if (!env.DB) return { skipped: "bez DB" };
  const latest = latestCapFile(await fetcher(CAP_DIR, { timeoutMs: 15000 }));
  if (!latest) return { error: "výpis bez souboru výstrah" };
  const old = await loadChmuAlerts(env.DB);
  if (old?.file === latest.file && old?.fileAt === latest.at) {
    // stejný soubor – jen vyřadit prošlé výstrahy (bez stahování)
    return { file: latest.file, unchanged: true };
  }
  const alerts = parseCap(await fetcher(CAP_DIR + latest.file, { timeoutMs: 25000, accept: "application/xml,text/xml" }), now);
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('chmuAlerts', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v")
    .bind(JSON.stringify({ file: latest.file, fileAt: latest.at, fetchedAt: now.toISOString(), alerts }))
    .run();
  return { file: latest.file, alerts: alerts.length };
}

export async function loadChmuAlerts(db) {
  const row = await db.prepare("SELECT v FROM meta WHERE k = 'chmuAlerts'").first().catch(() => null);
  try {
    return row ? JSON.parse(row.v) : null;
  } catch {
    return null;
  }
}

// ČHMÚ barvy vysvětluje stupněm nebezpečí: žlutá = nízký, oranžová = vysoký, červená = extrémní
const LEVEL_TXT = { zluta: ["nízké nebezpečí", "low danger"], oranzova: ["vysoké nebezpečí", "high danger"], cervena: ["extrémní nebezpečí", "extreme danger"] };
const fmt = (iso, lang) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = Object.fromEntries(new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return lang === "en" ? `${p.day}/${p.month} ${p.hour}:${p.minute}` : `${p.day}. ${p.month}. ${p.hour}:${p.minute}`;
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** HTML proužek výstrah (stránka obce); prázdný řetězec, když žádná neplatí. */
export function alertsHtml(list, lang = "cs", krajName = "", now = new Date()) {
  if (!list?.length) return "";
  const L = (cs, en) => (lang === "en" ? en : cs);
  const items = list
    .map((a) => {
      const when = a.onset && Date.parse(a.onset) > now.getTime() ? `${L("od", "from")} ${fmt(a.onset, lang)} ` : "";
      const until = a.expires ? `${L("do", "until")} ${fmt(a.expires, lang)}` : L("do odvolání", "until further notice");
      const where = a.orp ? `${L("platí pro", "applies to")} ${a.orp.join(", ")}` : `${L("celý kraj", "whole region")}${krajName ? ` (${krajName})` : ""}`;
      return `<li class="chmu-${a.level}"><strong>${esc(a.event)}</strong> <span class="chmu-lvl">${esc(LEVEL_TXT[a.level]?.[lang === "en" ? 1 : 0] || "")}</span> · ${esc(when + until)} · ${esc(where)}${a.desc ? `<br><span class="meta">${esc(a.desc)}</span>` : ""}</li>`;
    })
    .join("");
  return `<section class="card chmu" aria-label="${L("Výstrahy ČHMÚ", "CHMI weather warnings")}"><h2>${L("Výstraha ČHMÚ v kraji", "CHMI weather warning in the region")}</h2><ul class="chmu-list">${items}</ul><p class="meta">${L("Počasí může způsobit výpadky proudu nebo poruchy vodovodu. Zdroj", "Weather may cause power or water outages. Source")}: <a href="${CHMU_WEB}" rel="noopener">ČHMÚ</a>.</p></section>`;
}
