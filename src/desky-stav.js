// Neveřejná stránka pro provozovatele (ADR 0043): stav úředních desek – kdy se která stáhla, s jakým výsledkem a co
// z oznámení vytáhla. Před stránkou stojí Cloudflare Access (Zero Trust, jen e-mail vlastníka); Worker navíc ověří
// podpis Access JWT (Cf-Access-Jwt-Assertion, aud = ACCESS_AUD), jinak 404 – i kdyby pravidlo v Access chybělo.
// Bez odkazu z webu, bez sitemap, noindex, bez analytiky.

import { DESKY } from "./desky-list.js";
import { DESKY_HTML } from "./desky-html-list.js";
import { scrubPii } from "./privacy.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
let CERTS = { at: 0, keys: [] };

/**
 * Platný JWT od Cloudflare Access pro tuto aplikaci: podpis RS256 klíčem z <tým>/cdn-cgi/access/certs, aud, iss, exp.
 * `getCerts` jen pro testy.
 */
export async function accessOk(request, env, now = Date.now(), getCerts = null) {
  const jwt = request.headers.get("Cf-Access-Jwt-Assertion") || "";
  if (!env.ACCESS_AUD || !env.ACCESS_TEAM_DOMAIN || jwt.split(".").length !== 3) return false;
  try {
    const [h, p, sig] = jwt.split(".");
    const head = JSON.parse(new TextDecoder().decode(b64url(h)));
    const claims = JSON.parse(new TextDecoder().decode(b64url(p)));
    if (head.alg !== "RS256") return false;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!aud.includes(env.ACCESS_AUD) || claims.iss !== env.ACCESS_TEAM_DOMAIN || !(claims.exp * 1000 > now)) return false;
    let keys = CERTS.keys;
    if (getCerts) keys = await getCerts();
    else if (now - CERTS.at > 3600e3 || !keys.some((k) => k.kid === head.kid)) {
      const r = await fetch(`${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`);
      keys = (await r.json()).keys || [];
      CERTS = { at: now, keys };
    }
    const jwk = keys.find((k) => k.kid === head.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(sig), new TextEncoder().encode(`${h}.${p}`));
  } catch {
    return false;
  }
}

const notFound = () => new Response("Nenalezeno", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

const fmt = (iso) => {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return esc(iso);
  return new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
};

/** Co jsme z oznámení vytáhli – krátký souhrn z JSON `desky.data`. */
export function noticeSummary(data) {
  let list;
  try {
    list = JSON.parse(data);
  } catch {
    return null;
  }
  return (Array.isArray(list) ? list : [])
    .map((x) => {
      const when = x.start ? `${String(x.start).replace("T", " ")}${x.end ? ` – ${String(x.end).slice(String(x.end).startsWith(String(x.start).slice(0, 10)) ? 11 : 0).replace("T", " ")}` : ""}` : "";
      const towns = (x.towns || []).join(", ");
      const n = (x.addresses || []).length;
      return [x.distributor ? String(x.distributor).toUpperCase() : "", x.id ? `č. ${x.id}` : "", when, towns, x.part || "", n ? `${n} adres` : "bez adres", x.via ? `(${x.via})` : ""].filter(Boolean).join(" · ");
    })
    .join(" | ");
}

export async function handleDeskyStav(request, env, now = new Date(), { getCerts = null } = {}) {
  if (!env.DB || !(await accessOk(request, env, now.getTime(), getCerts))) return notFound();

  const stavRow = await env.DB.prepare("SELECT v FROM meta WHERE k = 'deskyStav'").first();
  const stav = stavRow ? JSON.parse(stavRow.v) : {};
  const { results: perBoard } = await env.DB.prepare("SELECT board, COUNT(*) n, SUM(data IS NOT NULL) ok, MAX(at) last FROM desky GROUP BY board").all();
  const byBoard = new Map((perBoard || []).map((r) => [r.board, r]));
  const { results: notices } = await env.DB.prepare("SELECT board, url, title, vyveseno, kind, data, note, at FROM desky ORDER BY at DESC LIMIT 500").all();
  const day = new Date(now.getTime() - 864e5).toISOString();
  const week = new Date(now.getTime() - 7 * 864e5).toISOString();
  const sum = await env.DB.prepare("SELECT COUNT(*) n, SUM(data IS NOT NULL) ok, SUM(at > ?) d, SUM(at > ? AND data IS NOT NULL) dok, SUM(at > ?) w, SUM(at > ? AND data IS NOT NULL) wok FROM desky").bind(day, day, week, week).first();

  const boards = [...DESKY.map((u) => ({ u, obec: new URL(u).hostname.replace(/^www\./, ""), typ: "OFN" })), ...DESKY_HTML.map((d) => ({ u: d.u, obec: d.obec, typ: "HTML" }))];
  const name = new Map(boards.map((b) => [b.u, b.obec]));
  const rows = boards.map((b) => ({ ...b, s: stav[b.u] || null, d: byBoard.get(b.u) || null }));
  const ok = rows.filter((r) => r.s?.ok).length;
  const bad = rows.filter((r) => r.s && !r.s.ok).length;

  const boardRows = rows
    .sort((a, b) => (b.s?.ok === 0) - (a.s?.ok === 0) || (b.d?.n || 0) - (a.d?.n || 0) || a.obec.localeCompare(b.obec, "cs"))
    .map(
      (r) => `<tr data-typ="${r.typ}" data-chyba="${r.s && !r.s.ok ? 1 : 0}" data-ozn="${r.d?.n ? 1 : 0}">
<td>${esc(r.obec)}</td><td>${r.typ}</td><td>${r.s ? fmt(r.s.at) : "zatím ne"}</td>
<td class="${r.s ? (r.s.ok ? "ok" : "err") : ""}">${r.s ? (r.s.ok ? `OK${r.s.n ? ` · ${r.s.n} oznámení na desce` : ""}` : esc(r.s.err)) : "–"}</td>
<td>${r.d ? `${r.d.n} (${r.d.ok || 0} přečteno)` : "0"}</td><td>${r.d ? fmt(r.d.last) : "–"}</td>
<td><a href="${esc(r.u)}" rel="noreferrer" target="_blank">deska</a></td></tr>`,
    )
    .join("");

  const noticeRows = (notices || [])
    .map((n) => {
      const summary = n.data ? noticeSummary(n.data) : null;
      const why = n.data ? "" : scrubPii(String(n.note || "nerozpoznáno")).replace(/\s+/g, " ").slice(0, 220);
      return `<tr data-typ="${String(n.board || "").length && DESKY_HTML.some((d) => d.u === n.board) ? "HTML" : "OFN"}" data-ok="${n.data ? 1 : 0}">
<td>${fmt(n.at)}</td><td>${esc(name.get(n.board) || (n.board ? new URL(n.board).hostname : ""))}</td><td>${esc(n.kind)}</td><td>${esc(n.vyveseno || "")}</td>
<td><a href="${esc(n.url)}" rel="noreferrer" target="_blank">${esc(n.title)}</a></td>
<td class="${n.data ? "ok" : "muted"}">${n.data ? esc(summary || "rozpoznáno") : esc(why)}</td></tr>`;
    })
    .join("");

  const page = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Stav úředních desek – vypadlo.cz</title>
<style>
body{font:14px/1.45 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;margin:0;padding:16px 20px;color:#1c2430;background:#f6f7f9}
h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:24px 0 8px}
.cards{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0}.card{background:#fff;border:1px solid #e3e7ee;border-radius:10px;padding:10px 14px;min-width:150px}
.card b{display:block;font-size:20px}.muted{color:#667085}.ok{color:#146c2e}.err{color:#b42318}
table{border-collapse:collapse;width:100%;background:#fff;border:1px solid #e3e7ee}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #eef0f3;vertical-align:top}
th{background:#f1f3f6;position:sticky;top:0}.filters{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:8px 0}
input[type=search]{padding:5px 8px;border:1px solid #cfd4dc;border-radius:6px;min-width:220px}a{color:#0b5cab}
</style></head><body>
<h1>Stav úředních desek</h1><div class="muted">Neveřejná stránka provozovatele · ${fmt(now.toISOString())} · ADR 0026, 0042, 0043</div>
<div class="cards">
<div class="card"><b>${boards.length}</b>desek (${DESKY.length} OFN, ${DESKY_HTML.length} HTML)</div>
<div class="card"><b class="ok">${ok}</b>naposledy OK</div>
<div class="card"><b class="err">${bad}</b>naposledy s chybou</div>
<div class="card"><b>${rows.length - ok - bad}</b>zatím nestaženo</div>
<div class="card"><b>${sum?.d || 0}</b>oznámení za 24 h (${sum?.dok || 0} přečteno)</div>
<div class="card"><b>${sum?.w || 0}</b>oznámení za 7 dní (${sum?.wok || 0} přečteno)</div>
<div class="card"><b>${sum?.n || 0}</b>oznámení celkem (${sum?.ok || 0} přečteno)</div>
</div>
<h2>Desky</h2>
<div class="filters" data-for="desky"><input type="search" placeholder="Hledat obec…" data-q>
<label><select data-typ><option value="">OFN i HTML</option><option>OFN</option><option>HTML</option></select></label>
<label><input type="checkbox" data-chyba> jen s chybou</label><label><input type="checkbox" data-ozn> jen s oznámeními</label></div>
<table id="desky"><thead><tr><th>Obec / deska</th><th>Typ</th><th>Naposledy staženo</th><th>Výsledek</th><th>Oznámení u nás</th><th>Poslední oznámení</th><th></th></tr></thead><tbody>${boardRows}</tbody></table>
<h2>Oznámení (posledních 500)</h2>
<div class="filters" data-for="oznameni"><input type="search" placeholder="Hledat v názvu, obci…" data-q>
<label><select data-typ><option value="">OFN i HTML</option><option>OFN</option><option>HTML</option></select></label>
<label><input type="checkbox" data-ok> jen přečtená</label></div>
<table id="oznameni"><thead><tr><th>Zpracováno</th><th>Deska</th><th>Druh</th><th>Vyvěšeno</th><th>Oznámení</th><th>Co jsme vytáhli</th></tr></thead><tbody>${noticeRows}</tbody></table>
<script>
for (const f of document.querySelectorAll(".filters")) {
  const t = document.getElementById(f.dataset.for);
  const run = () => {
    const q = f.querySelector("[data-q]").value.toLowerCase(), typ = f.querySelector("[data-typ]").value;
    const chyba = f.querySelector("[data-chyba]")?.checked, ozn = f.querySelector("[data-ozn]")?.checked, ok = f.querySelector("[data-ok]")?.checked;
    for (const r of t.tBodies[0].rows) {
      const d = r.dataset;
      r.hidden = (q && !r.textContent.toLowerCase().includes(q)) || (typ && d.typ !== typ) || (chyba && d.chyba !== "1") || (ozn && d.ozn !== "1") || (ok && d.ok !== "1");
    }
  };
  f.addEventListener("input", run);
}
</script></body></html>`;
  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-No-Analytics": "1" } });
}
