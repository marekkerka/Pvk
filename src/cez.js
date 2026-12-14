// ---------- elektřina: ČEZ Distribuce (widget bezstavy.cz) ----------
// Viz docs/adr/0012-cez-bezstavy.md: nezdokumentované API widgetu používáme se souhlasem vlastníka
// projektu, střídmě – v každém běhu cronu jen pár obcí dokola (každá obec ~1× za 1,5 h), náš
// User-Agent, při chybě nic neopakujeme. Odpověď pro obec: `outages` (poruchy) a `outages_in_town`
// (plánovaná vypnutí); adresy jsou obce → části obce → ulice s č. p. / č. o. (bez osobních údajů).

import { fetchJson } from "./http.js";
import { pragueNow } from "./wfs.js";
import { CEZ_TOWNS } from "./cez-towns.js";
import { CEZ_TOWNS_ALL } from "./cez-towns-all.js";
import { fullAddressNear } from "./ruian.js";

export const CEZ_API = "https://api.bezstavy.cz/cezd/api/inspecttown/";
export const CEZ_PLANNED_WEB = "https://www.cezdistribuce.cz/cs/pro-zakazniky/potrebuji-vyresit/stavajici-pripojeni/overeni-planovane-odstavky";
export const CEZ_FAULT_WEB = "https://www.cezdistribuce.cz/nejde-mi-elektrina";
/** Obcí s rozšířenou působností na jeden běh cronu (limit 50 požadavků ven a ohleduplnost ke zdroji). */
export const CEZ_PER_RUN = 4;
/** Ostatních obcí území ČEZ na jeden běh (ADR 0024: vlastník povolil víc dotazů) – 4 104 obcí za ~17 h. */
export const CEZ_ALL_PER_RUN = 8;
/** Plánovaná vypnutí bereme jen na pár dní dopředu (velikost dat úvodní stránky a snapshotu). */
export const CEZ_AHEAD_H = 72;

const TOWN_BY_CODE = new Map([...CEZ_TOWNS, ...CEZ_TOWNS_ALL].map((t) => [t[0], t]));

/**
 * „Horké“ obce: kde ČEZ právě hlásí poruchu – při bouřce přibývají další a chceme vidět i konec.
 * Dokola po 2 na běh (každá ~ každé 2–6 min při pár poruchách).
 */
export const CEZ_HOT_PER_RUN = 2;
export function cezHotDue(prev = [], now = Date.now()) {
  const codes = [...new Set((prev || []).filter((o) => o.kind === "porucha" && o.qt).map((o) => o.qt))].sort((a, b) => a - b);
  if (!codes.length) return [];
  const rounds = Math.ceil(codes.length / CEZ_HOT_PER_RUN);
  const r = Math.floor(now / 120000) % rounds;
  return codes.slice(r * CEZ_HOT_PER_RUN, r * CEZ_HOT_PER_RUN + CEZ_HOT_PER_RUN).map((c) => [c]);
}

/** Které obce jsou na řadě v tomto běhu (podle času, bez uloženého stavu). */
export function cezTownsDue(now = Date.now(), perRun = CEZ_PER_RUN, towns = CEZ_TOWNS) {
  const rounds = Math.ceil(towns.length / perRun);
  const r = Math.floor(now / 120000) % rounds;
  return towns.slice(r * perRun, r * perRun + perRun);
}

const local = (iso) => (iso ? pragueNow(new Date(iso)) : null);
/** „3, 5-9, 11a“ -> [3, 5, 6, 7, 8, 9, 11a]; rozsah rozvineme celý (nevíme, jestli jen jedna strana ulice), nejvýš 60 čísel. */
export const nums = (s) =>
  String(s || "")
    .split(/[,;]\s*/)
    .map((x) => x.trim())
    .flatMap((x) => {
      if (/^\d+[a-zA-Z]?$/.test(x)) return [x];
      const r = /^(\d+)\s*[-–]\s*(\d+)$/.exec(x);
      if (!r || Number(r[2]) < Number(r[1]) || Number(r[2]) - Number(r[1]) > 60) return [];
      return Array.from({ length: Number(r[2]) - Number(r[1]) + 1 }, (_, i) => String(Number(r[1]) + i));
    });

/**
 * Odpověď inspecttown -> Outage[] (jeden výpadek na každou obec v odstávce).
 * `queried` = kód dotazované obce (pro průběžnou obměnu dat).
 */
export function parseCez(json, queried, nowLocal = pragueNow(new Date())) {
  // neznámý tvar odpovědi (chybová stránka jako JSON, změna API) není „obec bez výpadků“ – obec se v tomto
  // běhu nepovažuje za obnovenou a drží minulý stav (review 14. 12.); `outages: null` je platná prázdná odpověď
  const listOk = (v) => v == null || Array.isArray(v);
  if (!json || typeof json !== "object" || Array.isArray(json) || !("outages" in json || "outages_in_town" in json) || !listOk(json.outages) || !listOk(json.outages_in_town)) {
    throw new Error(`ČEZ: neznámý tvar odpovědi pro obec ${queried}`);
  }
  const out = [];
  const add = (item, isFault) => {
    if (!item || item.cancelled_at) return;
    const start = local(item.opened_at);
    const endEst = local(item.fix_expected_at);
    // plánované vypnutí po konci vynecháme; porucha trvá, dokud ji ČEZ hlásí (odhad opravy se často
    // posouvá) – nejvýš 12 h po odhadu, kdyby zůstala v datech zapomenutá
    const limit = isFault ? pragueNow(new Date(Date.parse(`${nowLocal}:00Z`) - 12 * 3600 * 1000)) : nowLocal;
    if (endEst && endEst <= limit) return;
    for (const town of item.addresses?.towns || []) {
      const addresses = [];
      const named = new Set(); // ulice jmenované ve zdroji (i bez čísel, která neumíme přečíst)
      const parts = new Set();
      for (const d of town.town_districts || []) {
        for (const p of d.town_parts || []) {
          if (p.name) parts.add(p.name);
          for (const st of p.streets || []) {
            const s = String(st.name || "").trim() || null;
            // úsporný tvar (stovky výpadků v datech úvodní stránky): bez textu adresy, c = část obce
            const c = p.name && p.name !== town.name ? p.name : null;
            const base = c ? { s, c } : { s };
            if (s) named.add(s);
            for (const cp of nums(st.house_nums)) addresses.push({ ...base, cp });
            for (const co of nums(st.street_nums)) addresses.push({ ...base, co });
            for (const ce of nums(st.ev_nums)) addresses.push({ ...base, ce }); // č. ev. (chaty, zahrádky)
          }
        }
      }
      const streets = [...new Set(addresses.map((a) => a.s).filter(Boolean))];
      // ulice bez čísel (nebo s čísly v nečitelném tvaru): jen „některá místa v ulici“, ne celá ulice
      const streetsPart = [...named].filter((x) => !streets.includes(x));
      const partList = [...parts].filter((p) => p !== town.name);
      // část obce výpadku jen když jde celý o jednu část (ne o hlavní část obce) – jinak by adresy
      // hlavní části (RÚIAN ji v adrese neuvádí) neprošly kontrolou části; jinak platí `c` u adresy
      const castObce = parts.size === 1 && partList.length === 1 ? partList[0] : null;
      if (castObce) for (const a of addresses) if (a.c === castObce) delete a.c; // stačí castObce výpadku
      const known = TOWN_BY_CODE.get(town.code);
      const near = known ? [known[2], known[3]] : TOWN_BY_CODE.get(queried) ? [TOWN_BY_CODE.get(queried)[2], TOWN_BY_CODE.get(queried)[3]] : null;
      const shown = [...streets, ...streetsPart];
      const where = shown.length ? shown.slice(0, 3).join(", ") + (shown.length > 3 ? " a další" : "") : partList.slice(0, 3).join(", ");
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
        ...(streetsPart.length ? { streetsPart } : {}),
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
        // ulice i část obce z téže (první) adresy
        geoQuery: addresses[0]?.s ? `${addresses[0].s}, ${addresses[0].c || castObce ? (addresses[0].c || castObce) + ", " : ""}${town.name}` : `${partList[0] ? partList[0] + ", " : ""}${town.name}`,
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
export async function loadCezTowns({ prev = [], now = Date.now(), extra = [], towns = [...cezExtraDue(extra, now), ...cezHotDue(prev, now), ...cezTownsDue(now), ...cezTownsDue(now, CEZ_ALL_PER_RUN, CEZ_TOWNS_ALL)], fetcher = fetchJson, gapMs = 300 } = {}) {
  const nowLocal = pragueNow(new Date(now));
  towns = [...new Map(towns.map((t) => [t[0], t])).values()]; // hlídaná obec může být na řadě i v základní obměně
  const fresh = [];
  const refreshed = new Set();
  const failedCodes = new Set(); // obce, jejichž dotaz v tomto běhu selhal – jejich stav neznáme
  let errors = 0;
  const errMsgs = [];
  // postupně: api.bezstavy.cz má omezení rychlosti (nginx 429 při dávce souběžných dotazů, ověřeno 1. 12.)
  // 429 (omezení rychlosti): první = zdvojnásobit rozestup a chvíli počkat, druhé = zbytek obcí až v dalším běhu
  // (pořadí začíná hlídanými obcemi, ty se tak neodkládají; kontrola 3. 12.: 2 ze 13 dotazů 429)
  let gap = gapMs;
  let limited = 0;
  let skipped = 0;
  for (const [i, [code]] of towns.entries()) {
    if (limited >= 2) {
      skipped++;
      continue;
    }
    if (i && gap) await new Promise((r) => setTimeout(r, gap)); // rozestup kvůli omezení rychlosti API
    try {
      const json = await fetcher(CEZ_API + code, { timeoutMs: 10000 });
      const list = parseCez(json, code, nowLocal);
      const ex = extra.find((t) => t[0] === code);
      if (ex) for (const o of list) if (!o.geoNear) o.geoNear = [ex[2], ex[3]];
      fresh.push(...list);
      refreshed.add(code);
    } catch (err) {
      failedCodes.add(code);
      errors++; // obec zkusíme v dalším kole
      errMsgs.push(String(err.message || err).slice(0, 40));
      if (/HTTP 429/.test(String(err.message || err))) {
        limited++;
        gap = Math.max(gap * 2, 600);
        if (limited < 2 && gapMs) await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }
  if (errors) console.log(JSON.stringify({ cez: "chyby", errors, ok: refreshed.size, skipped: skipped || undefined, statuses: [...new Set(errMsgs)].slice(0, 3) })); // např. 429 z omezení rychlosti
  if (errors && !refreshed.size) throw new Error(`ČEZ: nepodařilo se načíst ${errors} obce`);
  const byUid = new Map();
  const known = new Set([...TOWN_BY_CODE.keys(), ...extra.map((t) => t[0])]);
  const oldFault = pragueNow(new Date(now - 6 * 3600 * 1000)); // porucha po odhadu konce nejvýš 6 h
  // cílová obec výpadku (uid cez:<id>:<kód obce>); výpadek obce, jejíž vlastní dotaz selhal, nezahodí ani prázdná
  // odpověď jiné obce, která ho dřív přinesla (review 14. 12.)
  const target = (o) => Number(String(o.uid).split(":").pop());
  for (const o of prev || []) {
    if (failedCodes.has(target(o))) {
      /* stav cílové obce neznámý – ponechat minulý výpadek (pokračuje níž) */
    } else if (refreshed.has(o.qt)) continue;
    // obnovená obec už výpadek nehlásí, i když ho přinesl dotaz na jinou obec (uid = cez:<id>:<kód obce>)
    if ([...refreshed].some((code) => o.uid.endsWith(`:${code}`))) continue;
    if (!known.has(o.qt)) continue; // obec dotazu už není v seznamech (odhlášený odběr) – nikdo ji neobnoví
    if (o.kind === "porucha" && (o.endEst ? o.endEst < oldFault : o.start && o.start < pragueNow(new Date(now - 48 * 3600 * 1000)))) continue;
    // ještě bez polohy -> geokódovat poblíž dotazované obce (geoNear se po geokódování maže)
    if (typeof o.lat !== "number" && !o.geoMiss && TOWN_BY_CODE.has(o.qt)) o.geoNear = [TOWN_BY_CODE.get(o.qt)[2], TOWN_BY_CODE.get(o.qt)[3]];
    byUid.set(o.uid, o);
  }
  for (const o of fresh) if (inCezWindow(o, new Date(now))) byUid.set(o.uid, o);
  return [...byUid.values()];
}

// ---------- hlídané obce: podle adres s upozorněním (ADR 0014) ----------
// Okresy v krajích ČEZ Distribuce (RÚIAN kódy okresů; kraje viz cez-towns.js).
const CEZ_OKRESY = new Set([3201, 3202, 3203, 3204, 3205, 3206, 3207, 3208, 3209, 3210, 3211, 3212, 3401, 3402, 3403, 3404, 3405, 3406, 3407, 3408, 3409, 3410, 3501, 3502, 3503, 3504, 3505, 3506, 3507, 3508, 3509, 3510, 3602, 3603, 3604, 3605, 3606, 3607, 3608, 3609, 3610, 3611, 3705, 3708, 3709, 3711, 3801, 3802, 3803, 3804, 3805, 3806, 3807, 3808, 3809, 3810, 3811]);
const RUIAN_OBEC = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer/12/query";
/** Hlídaných obcí nejvýš; za běh 2, každá obec jednou za 8 min (do 8 obcí) až 40 min (40 obcí). */
export const CEZ_EXTRA_MAX = 40;
const CEZ_EXTRA_PER_RUN = 2;
const CEZ_EXTRA_MIN_ROUNDS = 2; // hlídaná obec nejvýš jednou za 4 minuty (dřív 8)

/** Obec podle polohy z RÚIAN -> {kod, nazev, cez: leží v kraji ČEZ?} nebo null. */
export async function obecForPoint(lat, lon, fetcher = fetchJson) {
  const p = new URLSearchParams({ geometry: `${lon},${lat}`, geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: "kod,nazev,okres", returnGeometry: "false", f: "json" });
  const r = await fetcher(`${RUIAN_OBEC}?${p}`, { timeoutMs: 8000 });
  const a = r?.features?.[0]?.attributes;
  return a ? { kod: a.kod, nazev: a.nazev, cez: CEZ_OKRESY.has(a.okres) } : null;
}

/**
 * Hlídané obce na řadě v tomto běhu: dokola po dvou, takže se vystřídají všechny (dřív se při více
 * než 16 obcích některé nedostaly na řadu nikdy). Patří sem i obce ze základního seznamu – ten se
 * obmění jen jednou za ~100 minut, což je na poruchu u hlídané adresy moc.
 */
export function cezExtraDue(extra, now = Date.now()) {
  const list = extra || [];
  if (!list.length) return [];
  const rounds = Math.max(CEZ_EXTRA_MIN_ROUNDS, Math.ceil(list.length / CEZ_EXTRA_PER_RUN));
  const r = Math.floor(now / 120000) % rounds;
  return list.slice(r * CEZ_EXTRA_PER_RUN, r * CEZ_EXTRA_PER_RUN + CEZ_EXTRA_PER_RUN);
}

/**
 * Doplní hlídaným adresám kód obce (nejvýš `budget` dotazů do RÚIAN) a vrátí seznam hlídaných
 * obcí v oblasti ČEZ [[kód, název, lat, lon]] (i ze základního seznamu). Uloží ho do meta `cezExtra`.
 */
export async function refreshCezExtra(db, { budget = 3, fetcher = fetchJson } = {}) {
  const { results } = await db.prepare("SELECT id, data FROM odbery WHERE confirmed = 1").all();
  const towns = new Map();
  let asked = 0;
  let plnaDone = false;
  for (const r of results) {
    let d;
    try {
      d = JSON.parse(r.data);
    } catch {
      continue;
    }
    if (typeof d.lat !== "number") continue;
    if (d.obec === undefined && asked < budget) {
      asked++;
      try {
        const o = await obecForPoint(d.lat, d.lon, fetcher);
        d.obec = o ? { kod: o.kod, nazev: o.nazev, cez: o.cez } : null;
        await db.prepare("UPDATE odbery SET data = ? WHERE id = ?").bind(JSON.stringify(d), r.id).run();
      } catch {
        /* příště */
      }
    }
    // starší odběry bez plné adresy z RÚIAN (č. p., část obce) – bez ní párování elektřiny a tepla
    // porovnává č. o. z názvu Veolie místo č. p.; jen v běhu bez dotazů na obce, nejvýš jeden odběr
    // (≤ 3 požadavky – rezerva rozpočtu cronu, ADR 0014)
    if (!d.plna && d.plnaTried === undefined && d.nazev && d.nazev !== "Moje poloha" && asked === 0 && !plnaDone) {
      plnaDone = true;
      try {
        const plna = await fullAddressNear(d.nazev, d.lat, d.lon, fetcher);
        if (plna) d.plna = plna;
        else d.plnaTried = true;
        await db.prepare("UPDATE odbery SET data = ? WHERE id = ?").bind(JSON.stringify(d), r.id).run();
      } catch {
        /* příště */
      }
    }
    if (d.obec?.cez && !towns.has(d.obec.kod)) {
      const base = TOWN_BY_CODE.get(d.obec.kod);
      towns.set(d.obec.kod, base ? [base[0], base[1], base[2], base[3]] : [d.obec.kod, d.obec.nazev, d.lat, d.lon]);
    }
  }
  const list = [...towns.values()].sort((a, b) => a[0] - b[0]).slice(0, CEZ_EXTRA_MAX);
  await db.prepare("INSERT INTO meta (k, v) VALUES ('cezExtra', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(list)).run();
  return list;
}
