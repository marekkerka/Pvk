// Relay (ADR 0040): weby, které neodpovídají sdíleným IP adresám Cloudflare (CHEVAK, PPD), stahuje vlastní server
// provozovatele vypadlo.cz se stejným User-Agentem a posílá HTML sem. Uloží se do D1 `meta` (relay:<klíč>), hlavní cron
// je předá loaderům v ctx.relay. Parsování zůstává ve Workeru. Zápis jen s tokenem (secret RELAY_TOKEN).
//
//   POST /api/relay/chevak                       tělo = HTML stránky havárií CHEVAK
//   POST /api/relay/ppd                          tělo = HTML seznamu PPD; odpověď {want: [URL detailů ke stažení]}
//   POST /api/relay/ppd-detail?url=<URL detailu>  tělo = HTML detailu (jen URL z posledního `want`)
//
// Od 31. 12. 2026 (ADR 0040, doplněk) i JSON zdroje Veolie a BVK, které neodpovídají IP adresám mimo ČR (Cloudflare, Oracle Cloud);
// posílá je Orange Pi vlastníka z domácího připojení. Worker je použije jen, když přímé stažení selže (viaRelay).
//   GET  /api/relay/plan                         {items: [{key, url}]} – co stáhnout (URL drží Worker, ne skript)
//   POST /api/relay/<klíč JSON>                  tělo = odpověď zdroje (JSON), uloží se rozparsovaná
// Od 1. 1. 2027 i HTML přehledy SmVaK (firewall odmítá IP adresy datacenter). V plánu jen v první polovině každých
// 10 min: Orange Pi běží po 5 min, SmVaK tak dostane 2 dotazy za 10 min jako dřív od Workeru.
//   POST /api/relay/smvak-poruchy | smvak-odstavky   tělo = HTML stránky, uloží se jen skutečný přehled

import { hashKey, ppdWanted, smvakPageOk, SMVAK_PAGES, CHEVAK_URL, PPD_URL, VECR_URL, NZV_URL, BVK_URL } from "./sources.js";
import { eventsUrl, extraWfsUrl, EXTRA_WFS, ZDROJE } from "./wfs.js";

const MAX_BODY = 600 * 1024;
const MAX_JSON = 1500 * 1024; // D1: řádek nejvýš 2 MB
const OTHER_ZDROJE = ZDROJE.filter((z) => z !== "PVK");
const KEYS = { chevak: CHEVAK_URL, ppd: PPD_URL, "ppd-detail": null };
export const JSON_KEYS = {
  "wfs-pvk": eventsUrl(["PVK"]),
  "wfs-scvk": extraWfsUrl(EXTRA_WFS.find((x) => x.zdroj === "SCVK")),
  nzv: NZV_URL,
  vecr: VECR_URL,
  bvk: BVK_URL,
  // ostatní vodárny na mapě Veolie jedním dotazem (~1,5 MB, jako Worker); Worker ho rozdělí podle `zdroj`
  // do relay:wfs-<kód> (řádek D1 nejvýš 2 MB), loadEvents je zase složí
  "wfs-other": eventsUrl(OTHER_ZDROJE),
};
/** Klíče, které POST /api/relay/wfs-other zapíše (a loadRelay načte). */
export const SPLIT_KEYS = OTHER_ZDROJE.map((z) => `wfs-${z.toLowerCase()}`);
const MAX_SPLIT = 8 * 1024 * 1024;
/** HTML stránky v plánu Orange Pi (klíč → URL) a kontrola, že jde o skutečný obsah, ne chybovou stránku. */
export const HTML_KEYS = { "smvak-poruchy": SMVAK_PAGES["smvak-poruchy"], "smvak-odstavky": SMVAK_PAGES["smvak-odstavky"] };
const HTML_OK = { "smvak-poruchy": (h) => smvakPageOk(h, "TroubleView"), "smvak-odstavky": (h) => smvakPageOk(h, "PlannedShutdowns") };

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

/** Bearer token v konstantním čase; `name` = secret Workeru (RELAY_TOKEN, KONTROLA_TOKEN). */
export async function tokenOk(env, header, name = "RELAY_TOKEN") {
  const want = env[name];
  const got = String(header || "").replace(/^Bearer\s+/i, "");
  if (!want || !got) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(want)), crypto.subtle.digest("SHA-256", enc.encode(got))]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const put = (db, k, v) => db.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(k, JSON.stringify(v)).run();

export async function handleRelay(request, env, key, now = new Date()) {
  if (key === "plan") {
    if (request.method !== "GET") return reply({ error: "Jen GET" }, 405);
    if (!(await tokenOk(env, request.headers.get("Authorization")))) return reply({ error: "Neautorizováno" }, 401);
    const html = now.getUTCMinutes() % 10 < 5 ? Object.entries(HTML_KEYS) : [];
    return reply({ items: [...Object.entries(JSON_KEYS), ...html].map(([k, url]) => ({ key: k, url })) });
  }
  if (request.method !== "POST") return reply({ error: "Jen POST" }, 405);
  const isJson = Object.hasOwn(JSON_KEYS, key);
  const isHtml = Object.hasOwn(HTML_KEYS, key);
  if (!isJson && !isHtml && !Object.hasOwn(KEYS, key)) return reply({ error: "Neznámý zdroj" }, 404);
  if (!env.DB || !(await tokenOk(env, request.headers.get("Authorization")))) return reply({ error: "Neautorizováno" }, 401);
  const body = await request.text();
  if (!body || body.length > (key === "wfs-other" ? MAX_SPLIT : isJson ? MAX_JSON : MAX_BODY)) return reply({ error: "Prázdné nebo příliš velké tělo" }, 413);
  const at = now.toISOString();
  if (isJson) {
    let json;
    try {
      json = JSON.parse(body);
    } catch {
      return reply({ error: "Tělo není JSON" }, 400); // chybová stránka zdroje nesmí přepsat poslední dobrá data
    }
    if (!json || typeof json !== "object") return reply({ error: "Tělo není JSON" }, 400);
    if (key === "wfs-other") {
      if (!Array.isArray(json.features)) return reply({ error: "Odpověď bez features" }, 400);
      const by = Object.fromEntries(OTHER_ZDROJE.map((z) => [z, []]));
      for (const f of json.features) by[f?.properties?.zdroj]?.push(f);
      // prázdný seznam vodárny je platná odpověď (nic neprobíhá) – zapisuje se taky
      for (const z of OTHER_ZDROJE) await put(env.DB, `relay:wfs-${z.toLowerCase()}`, { at, json: { features: by[z] } });
      return reply({ ok: true, counts: Object.fromEntries(OTHER_ZDROJE.map((z) => [z, by[z].length])) });
    }
    await put(env.DB, `relay:${key}`, { at, json });
    return reply({ ok: true });
  }
  if (isHtml) {
    if (!HTML_OK[key](body)) return reply({ error: "Není to přehled zdroje" }, 400); // blokační stránka nepřepíše dobrá data
    await put(env.DB, `relay:${key}`, { at, body });
    return reply({ ok: true });
  }
  if (key === "ppd-detail") {
    const url = new URL(request.url).searchParams.get("url") || "";
    const wanted = await env.DB.prepare("SELECT v FROM meta WHERE k = 'relay:ppd:want'").first();
    const list = wanted ? JSON.parse(wanted.v).urls || [] : [];
    if (!list.includes(url)) return reply({ error: "Detail, o který jsme nežádali" }, 400);
    await put(env.DB, `relay:ppd:d:${hashKey(url)}`, { at, url, body });
    return reply({ ok: true });
  }
  await put(env.DB, `relay:${key}`, { at, body });
  if (key !== "ppd") return reply({ ok: true });
  // PPD: které detaily stáhnout (stejný výběr jako loadPpd); staré uložené detaily smazat
  const urls = ppdWanted(body);
  await put(env.DB, "relay:ppd:want", { at, urls });
  const keep = new Set(urls.map((u) => `relay:ppd:d:${hashKey(u)}`));
  const { results } = await env.DB.prepare("SELECT k FROM meta WHERE k LIKE 'relay:ppd:d:%'").all();
  for (const r of results || []) if (!keep.has(r.k)) await env.DB.prepare("DELETE FROM meta WHERE k = ?").bind(r.k).run();
  return reply({ ok: true, want: urls });
}

/** Pro cron: {chevak: {at, body}, ppd: {at, body}, ppdDetails: {url: body}} z D1. */
export async function loadRelay(db) {
  const { results } = await db.prepare("SELECT k, v FROM meta WHERE k LIKE 'relay:%'").all();
  const out = { ppdDetails: {} };
  for (const r of results || []) {
    let v;
    try {
      v = JSON.parse(r.v);
    } catch {
      continue;
    }
    if (r.k.startsWith("relay:ppd:d:")) out.ppdDetails[v.url] = v.body;
    else if (r.k === "relay:chevak" || r.k === "relay:ppd" || Object.hasOwn(HTML_KEYS, r.k.slice(6))) out[r.k.slice(6)] = { at: v.at, body: v.body };
    else if ((Object.hasOwn(JSON_KEYS, r.k.slice(6)) || SPLIT_KEYS.includes(r.k.slice(6))) && v.json) out[r.k.slice(6)] = { at: v.at, json: v.json };
  }
  return out;
}
