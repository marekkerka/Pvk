// ---------- elektřina: ČEZ Distribuce (widget bezstavy.cz) ----------
// Viz docs/adr/0012-cez-bezstavy.md: nezdokumentované API widgetu používáme se souhlasem vlastníka
// projektu, střídmě – v každém běhu cronu jen pár obcí dokola (každá obec ~1× za 1,5 h), náš
// User-Agent, při chybě nic neopakujeme. Odpověď pro obec: `outages` (poruchy) a `outages_in_town`
// (plánovaná vypnutí); adresy jsou obce → části obce → ulice s č. p. / č. o. (bez osobních údajů).

import { fetchJson } from "./http.js";
import { pragueNow } from "./wfs.js";
import { CEZ_TOWNS } from "./cez-towns.js";

export const CEZ_API = "https://api.bezstavy.cz/cezd/api/inspecttown/";
export const CEZ_PLANNED_WEB = "https://www.cezdistribuce.cz/cs/pro-zakazniky/potrebuji-vyresit/stavajici-pripojeni/overeni-planovane-odstavky";
export const CEZ_FAULT_WEB = "https://www.cezdistribuce.cz/nejde-mi-elektrina";
/** Obcí na jeden běh cronu (limit 50 požadavků ven a ohleduplnost ke zdroji). */
export const CEZ_PER_RUN = 3;
/** Plánovaná vypnutí bereme jen na pár dní dopředu (velikost dat úvodní stránky a snapshotu). */
export const CEZ_AHEAD_H = 72;

const TOWN_BY_CODE = new Map(CEZ_TOWNS.map((t) => [t[0], t]));

/** Které obce jsou na řadě v tomto běhu (podle času, bez uloženého stavu). */
export function cezTownsDue(now = Date.now(), perRun = CEZ_PER_RUN, towns = CEZ_TOWNS) {
  const rounds = Math.ceil(towns.length / perRun);
  const r = Math.floor(now / 120000) % rounds;
  return towns.slice(r * perRun, r * perRun + perRun);
}

const local = (iso) => (iso ? pragueNow(new Date(iso)) : null);
const nums = (s) =>
  String(s || "")
    .split(/[,;]\s*/)
    .map((x) => x.trim())
    .filter((x) => /^\d+[a-zA-Z]?$/.test(x));

/**
 * Odpověď inspecttown -> Outage[] (jeden výpadek na každou obec v odstávce).
 * `queried` = kód dotazované obce (pro průběžnou obměnu dat).
 */
export function parseCez(json, queried, nowLocal = pragueNow(new Date())) {
  const out = [];
  const add = (item, isFault) => {
    if (!item || item.cancelled_at) return;
    const start = local(item.opened_at);
    const endEst = local(item.fix_expected_at);
    if (endEst && endEst <= nowLocal) return;
    for (const town of item.addresses?.towns || []) {
      const addresses = [];
      const parts = new Set();
      for (const d of town.town_districts || []) {
        for (const p of d.town_parts || []) {
          if (p.name) parts.add(p.name);
          for (const st of p.streets || []) {
            const s = String(st.name || "").trim() || null;
            // úsporný tvar (stovky výpadků v datech úvodní stránky): bez textu adresy, c = část obce
            const c = p.name && p.name !== town.name ? p.name : null;
            const base = c ? { s, c } : { s };
            for (const cp of nums(st.house_nums)) addresses.push({ ...base, cp });
            for (const co of nums(st.street_nums)) addresses.push({ ...base, co });
          }
        }
      }
      const streets = [...new Set(addresses.map((a) => a.s).filter(Boolean))];
      const partList = [...parts].filter((p) => p !== town.name);
      const castObce = partList.length === 1 ? partList[0] : null;
      if (castObce) for (const a of addresses) if (a.c === castObce) delete a.c; // stačí castObce výpadku
      const known = TOWN_BY_CODE.get(town.code);
      const near = known ? [known[2], known[3]] : TOWN_BY_CODE.get(queried) ? [TOWN_BY_CODE.get(queried)[2], TOWN_BY_CODE.get(queried)[3]] : null;
      const where = streets.length ? streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : "") : partList.slice(0, 3).join(", ");
      out.push({
        uid: `cez:${item.id}:${town.code}`,
        provider: "cezd",
        src: "cez",
        utility: "elektrina",
        kind: isFault ? "porucha" : "planovana",
        status: isFault || (start && start <= nowLocal) ? "probiha" : "planovana",
        place: [where, town.name].filter(Boolean).join(" · "),
        obec: town.name,
        castObce,
        mestskaCast: null,
        streets,
        addressesCount: addresses.length,
        addresses,
        lat: null,
        lon: null,
        start,
        endEst,
        relief: null,
        description: null,
        company: "ČEZ Distribuce",
        sourceUrl: isFault ? CEZ_FAULT_WEB : CEZ_PLANNED_WEB,
        qt: queried,
        geoQuery: streets.length ? `${streets[0]}, ${partList[0] ? partList[0] + ", " : ""}${town.name}` : `${partList[0] ? partList[0] + ", " : ""}${town.name}`,
        geoNear: near,
      });
    }
  };
  for (const f of json?.outages || []) add(f, true);
  for (const p of json?.outages_in_town || []) add(p, false);
  return out;
}

/** Je výpadek v okně, které držíme v datech (probíhá, nebo začne do CEZ_AHEAD_H hodin)? */
export function inCezWindow(o, now = new Date()) {
  if (o.status === "probiha" || !o.start) return true;
  return o.start <= pragueNow(new Date(now.getTime() + CEZ_AHEAD_H * 3600 * 1000));
}

/**
 * Stáhne obce na řadě a sloučí je s minulým stavem: výpadky dotazovaných obcí se nahradí čerstvými,
 * ostatní zůstanou (refreshStatus v registru zdrojů je přepne na „probíhá“ a skončené zahodí).
 */
export async function loadCezTowns({ prev = [], now = Date.now(), towns = cezTownsDue(now), fetcher = fetchJson } = {}) {
  const nowLocal = pragueNow(new Date(now));
  const fresh = [];
  const refreshed = new Set();
  let errors = 0;
  for (const [code] of towns) {
    try {
      const json = await fetcher(CEZ_API + code, { timeoutMs: 10000 });
      fresh.push(...parseCez(json, code, nowLocal));
      refreshed.add(code);
    } catch {
      errors++; // obec zkusíme v dalším kole
    }
  }
  if (errors && !refreshed.size) throw new Error(`ČEZ: nepodařilo se načíst ${errors} obce`);
  const byUid = new Map();
  for (const o of prev || []) {
    if (refreshed.has(o.qt)) continue;
    // ještě bez polohy -> geokódovat poblíž dotazované obce (geoNear se po geokódování maže)
    if (typeof o.lat !== "number" && !o.geoMiss && TOWN_BY_CODE.has(o.qt)) o.geoNear = [TOWN_BY_CODE.get(o.qt)[2], TOWN_BY_CODE.get(o.qt)[3]];
    byUid.set(o.uid, o);
  }
  for (const o of fresh) if (inCezWindow(o, new Date(now))) byUid.set(o.uid, o);
  return [...byUid.values()];
}
