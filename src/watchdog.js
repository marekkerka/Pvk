// Hlídání zdrojů pro provozovatele: když zdroj nejde (chyba nebo dlouho nenačtený) déle než 2 hodiny,
// pošle souhrnný e-mail na MAIL_REPLY_TO (Email Routing → schránka provozovatele). Týž zdroj nejvýš jednou za 7 dní,
// i když mezitím krátce naběhne (27. 12.: mapa Veolie, která střídavě jde a nejde, a noční výpadky webu VaK Trutnov
// posílaly 3–6 e-mailů denně); trvající problémy hlásí denní kontrola. Běží v AI cronu jednou za hodinu (src/index.js).
// Stav v D1 meta „watchdog“.

import { loadSnapshot } from "./history.js";
import { SOURCES } from "./sources.js";
import { sendEmail, ownerEmail } from "./email.js";

const H = 3600 * 1000;
export const PROBLEM_AFTER = 2 * H;
export const REALERT_AFTER = 7 * 24 * H;

/** Zdroje, které teď nejdou: [{key, name, why}] (snapshot dat z cronu). */
export function sourceProblems(data, now = Date.now(), sources = SOURCES) {
  const out = [];
  const age = (iso) => (iso ? now - Date.parse(iso) : Infinity);
  const base = { events: "Mapa Veolie (voda)", havarie: "PVK havárie", planovane: "PVK plánované výluky" };
  for (const [key, name] of Object.entries(base)) {
    const s = data?.sources?.[key] || {};
    if (!s.ok || s.archived) out.push({ key, name, why: s.error ? String(s.error).slice(0, 160) : "nenačteno" });
    else if (age(s.fetchedAt) > H) out.push({ key, name, why: `naposledy načteno před ${Math.round(age(s.fetchedAt) / 60000)} min` });
    // každá vodárna mapy Veolie zvlášť, jako ostatní zdroje (ADR 0049) – dřív se hlásilo jen selhání PVK,
    // výpadek ostatních vodáren mapy nebo serveru SčVK či Vodárny Plzeň zůstal nevidět
    if (key === "events" && s.ok && !s.archived) for (const z of s.failed || []) out.push({ key: `wfs:${z}`, name: `Mapa vodáren Veolie – ${z}`, why: "nenačteno" });
  }
  for (const src of sources) {
    const m = data?.extra?.meta?.[src.key];
    if (!m) continue; // zdroj ještě nebyl na řadě
    // dlouho nenačtený = víc než 6 intervalů (aspoň hodina)
    const limit = Math.max(H, src.every * 6 * 60 * 1000);
    if (m.ok === false) out.push({ key: src.key, name: src.name, why: m.error ? String(m.error).slice(0, 160) : "chyba" });
    else if (age(m.fetchedAt) > limit) out.push({ key: src.key, name: src.name, why: `naposledy načteno před ${Math.round(age(m.fetchedAt) / 60000)} min` });
  }
  return out;
}

/** Hodinová kontrola: pamatuje si, odkdy problém trvá, a pošle e-mail (týž zdroj nejvýš jednou za 7 dní). */
export async function runWatchdog(env, now = Date.now(), { snapshot = null } = {}) {
  if (!env.DB || !env.MAIL_REPLY_TO) return { skipped: "bez DB nebo MAIL_REPLY_TO" };
  const snap = snapshot || (await loadSnapshot(env.DB));
  if (!snap?.data) return { skipped: "bez snapshotu" };
  const problems = sourceProblems(snap.data, now);
  const row = await env.DB.prepare("SELECT v FROM meta WHERE k = 'watchdog'").first();
  const st = row ? JSON.parse(row.v) : {};
  const next = {};
  const due = [];
  for (const p of problems) {
    const prev = st[p.key] || {};
    const since = prev.since || new Date(now).toISOString();
    const alertedAt = prev.alertedAt || null;
    next[p.key] = { since, alertedAt };
    if (now - Date.parse(since) >= PROBLEM_AFTER && (!alertedAt || now - Date.parse(alertedAt) >= REALERT_AFTER)) due.push({ ...p, since });
  }
  // zdroj zase jde: čas posledního e-mailu si pamatovat, ať další výpadek téhož zdroje do 7 dní nepíše znovu
  for (const [key, v] of Object.entries(st)) {
    if (!next[key] && v.alertedAt && now - Date.parse(v.alertedAt) < REALERT_AFTER) next[key] = { alertedAt: v.alertedAt };
  }
  let sent = false;
  if (due.length) {
    try {
      await sendEmail(env, { to: env.MAIL_REPLY_TO, ...ownerEmail({ problems: due }) });
      for (const p of due) next[p.key].alertedAt = new Date(now).toISOString();
      sent = true;
    } catch (err) {
      console.log(JSON.stringify({ watchdog: String(err.message || err).slice(0, 160) }));
    }
  }
  // zápis jen při změně (D1 limit zápisů)
  if (JSON.stringify(next) !== JSON.stringify(st)) {
    await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('watchdog', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(next)).run();
  }
  return { problems: problems.length, alerted: sent ? due.map((p) => p.key) : [] };
}
