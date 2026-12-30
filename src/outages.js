// Jednotný model výpadků (viz docs/zdroje.md) a jeho zápis do D1 (tabulky vypadky, vypadky_log).
//
// Každý zdroj má adaptér, který vrací pole objektů Outage:
// {
//   uid, provider, utility, kind, status, place, obec, castObce, mestskaCast, streets[], addressesCount,
//   lat, lon, start, endEst, relief, description, sourceUrl
// }
// utility: voda / elektrina / plyn / teplo / jine; kind: porucha / planovana / kvalita;
// status: probiha / planovana (ukoncena / zrusena nastavuje zapisovač, když výpadek ze zdroje zmizí).

import { eventOutage, providerOfZdroj } from "../public/match.js";
import { WFS_KEYS } from "./source-state.js";
import { SOURCES } from "./sources.js";
import { eventPlace, splitAddress, ROMAN_PART, townLabel } from "./seo.js";
import { streetOf } from "./history.js";
import { zdrojUrl, ZDROJE, EXTRA_WFS, veoliaKey, pragueNow } from "./wfs.js";

const PVK_HAVARIE_URL = "https://www.pvk.cz/aktuality/havarie/";
const REFRESH_MS = 6 * 60 * 60 * 1000; // last_seen beze změny obnovujeme nejvýš po 6 h (jen informativní; limit zápisů D1)

export const KIND_OF = { probiha: "porucha", planovana: "planovana", zakal: "kvalita", nepitna: "kvalita" };

// ---------- adaptér: mapa havárií a výluk Veolie (PVK a další vodárny) ----------

/** Poskytovatel podle kódu `zdroj` ve WFS (jediná definice je v public/match.js). */
export const providerOf = providerOfZdroj;

/**
 * Události z WFS -> Outage. PVK havárie (pvk.cz) doplní městskou část, upřesnění a cisterny,
 * když se shoduje ulice havárie s ulicí ve výpadku.
 */
/** Stejný popisek jako eventPlace, ale z už spočítaných ulic a obcí (bez druhého průchodu adresami). */
const placeOf = (streets, towns) =>
  [streets.slice(0, 3).join(", ") + (streets.length > 3 ? " a další" : ""), towns.slice(0, 2).map(townLabel).join(", ") + (towns.length > 2 ? " a další" : "")].filter(Boolean).join(" · ") || "Místo neuvedeno";

/**
 * Předpokládaný konec z upřesnění PVK, když ho mapa Veolie nemá: „předpoklad do 15:00“ (den začátku,
 * nebo další den, když čas už minul), „Do 2. 12. 2026, 15:00“. -> "YYYY-MM-DDTHH:MM" | null
 */
export function endFromNote(note, start) {
  const t = String(note || "");
  const full = /\bdo\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}),?\s*(\d{1,2})[:.](\d{2})/i.exec(t);
  const pad = (n) => String(n).padStart(2, "0");
  if (full) return `${full[3]}-${pad(full[2])}-${pad(full[1])}T${pad(full[4])}:${full[5]}`;
  const time = /\bdo\s+(\d{1,2})[:.](\d{2})\b/i.exec(t);
  if (!time || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(start || "") || Number(time[1]) > 23) return null;
  const hm = `${pad(time[1])}:${time[2]}`;
  let day = start.slice(0, 10);
  if (hm <= start.slice(11, 16)) day = new Date(Date.parse(`${day}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  return `${day}T${hm}`;
}

const townObec = (t) => (t ? (ROMAN_PART.exec(t)?.[1] ?? t) : null);
const townCast = (t) => (t ? (ROMAN_PART.exec(t)?.[2] ?? null) : null);

export function fromVeoliaEvents(events, havarie = []) {
  const affecting = havarie.filter((h) => h.impactsUrl || h.supplyUrl);
  return events.map((ev) => {
    const st = new Set();
    const tw = new Set();
    for (const a of ev.addresses) {
      const { street, town } = splitAddress(a.adresa);
      if (street) st.add(street);
      if (town) tw.add(town);
    }
    // událost bez adres: ulice z webu vodárny, jejíž kopie se do události sloučila (mergeDuplicates)
    const streets = st.size ? [...st] : [...(ev.webStreets || [])];
    const towns = [...tw];
    // základ je týž Outage, jaký adaptér mapy dává upozorněním, API i webu (public/match.js, ADR 0049); evidence doplní
    // popisky míst a obohacení přehledem PVK. Adresy a body se do D1 neukládají (jen počet).
    const base = eventOutage(ev);
    const o = {
      ...base,
      relief: base.relief ? { ...base.relief } : null,
      place: towns.length || st.size || !ev.place ? placeOf(streets, towns) : ev.place, // bez adres obec podle polohy
      obec: townObec(towns[0]) || ev.obec || null,
      castObce: townCast(towns[0]),
      mestskaCast: null,
      streets,
      addressesCount: ev.addresses.length,
      description: null,
      sourceUrl: zdrojUrl(ev.zdroj || "PVK"),
    };
    if (o.provider === "pvk" && o.kind !== "planovana") {
      // havárie „Opočenská / Beranových“ nebo „U Stavoservisu; Černokostelecká“ – porovnat každou ulici
      const hStreets = (x) => String(x.adresa || "").split(/;| \/ /).map((part) => streetOf(part.trim())).filter(Boolean);
      const h = affecting.find((x) => hStreets(x).some((st) => streets.includes(st)));
      if (h) {
        o.mestskaCast = h.mestskaCast || null;
        o.castObce = h.castObce || null;
        o.description = h.upresneni || null;
        // mapa Veolie drží první odhad (Meskářova 10. 12.: 12:30), přehled PVK upřesnění „předpoklad do 15:00“ – platí pozdější
        const noteEnd = endFromNote(h.upresneni, o.start);
        if (noteEnd && (!o.endEst || noteEnd > o.endEst)) o.endEst = noteEnd;
        if (h.cisterny?.length) {
          o.relief = { nahradniZasobovani: true, cisterny: h.cisterny.map((c) => ({ adresa: String(c.adresa).replace(/^P\d+,\s*/, ""), typ: c.typ, naMiste: !!c.instalovano })) };
        }
        // ne h.impactsUrl: hId v odkazu se mění při každém obnovení přehledu PVK a starý vrací „Stránka nenalezena“
        o.sourceUrl = PVK_HAVARIE_URL;
        o.pvkHavarie = h.id; // havárie v rejstříku PVK = tento výpadek (recordOutages je propojí, ADR 0049)
      }
    }
    return o;
  });
}

// ---------- zápis do D1 ----------

const COLS = ["provider", "src", "utility", "kind", "status", "place", "obec", "cast_obce", "mestska_cast", "streets", "addresses_count", "lat", "lon", "start", "end_est", "relief", "description", "source_url"];

function toRow(o) {
  const row = {
    provider: o.provider,
    src: o.src,
    utility: o.utility,
    kind: o.kind,
    status: o.status,
    place: o.place,
    obec: o.obec,
    cast_obce: o.castObce,
    mestska_cast: o.mestskaCast,
    streets: JSON.stringify(o.streets || []),
    addresses_count: o.addressesCount || 0,
    lat: o.lat,
    lon: o.lon,
    start: o.start,
    end_est: o.endEst,
    relief: o.relief ? JSON.stringify(o.relief) : null,
    description: o.description,
    source_url: o.sourceUrl,
  };
  // D1 neumí navázat undefined
  for (const k of Object.keys(row)) if (row[k] === undefined) row[k] = null;
  return row;
}

const tankerCount = (relief) => {
  try {
    return (typeof relief === "string" ? JSON.parse(relief) : relief)?.cisterny?.length || 0;
  } catch {
    return 0;
  }
};

/**
 * Zapíše jeden běh adaptérů. providers = poskytovatelé, jejichž data byla v tomto běhu čerstvá
 * (jen u nich smíme výpadek, který zmizel, označit za ukončený).
 * Vrací {nove: [{id,uid}], ukoncene: [{id,uid}], zapsano}.
 */
/** Návrat výpadku do této doby od konce se v časové ose nezobrazí (záznam o konci se smaže). */
export const FLAP_MS = 30 * 60 * 1000;
/** Ukončený výpadek, který se vrátí po této době s jiným začátkem, je nový výpadek se stejným uid (zdroj recykluje
 *  slug nebo číslo, např. Třebíč „malinovskeho-namesti-2“ 30. 11. a 22. 12.) – dostane nový záznam a článek. */
export const REUSE_MS = 3 * 24 * 3600 * 1000;

/**
 * Časová osa bez krátkých výpadků zdroje: „skončilo“ a hned do 30 min „znovu“ se nezobrazí (starší záznamy
 * z doby před FLAP_MS v recordOutages, např. Plzeň 2272 22. 12. – 54 řádků „skončilo / znovu“). Data v D1 zůstávají.
 */
export function withoutBlips(logs) {
  const out = [];
  for (let i = 0; i < logs.length; i++) {
    const k = logs[i];
    const z = logs[i + 1];
    if ((k.typ === "konec" || k.typ === "zruseno") && z?.typ === "znovu" && Date.parse(z.at) - Date.parse(k.at) < FLAP_MS) {
      i++;
      continue;
    }
    out.push(k);
  }
  return out;
}

export async function recordOutages(db, outages, { providers, channels = null, now = new Date(), keepStreets = [], keepUids = [], mergedInto = {}, protectUids = [], wfsFed = null } = {}) {
  if (!db) return { skipped: "no DB" };
  const nowIso = now.toISOString();
  const nowLocal = pragueLocal(now);
  const fed = new Set(providers || outages.map((o) => o.provider));
  const prot = new Set(protectUids);
  const wfs = wfsFed ? new Set(wfsFed) : null;
  // smí kanál tohoto záznamu v tomto běhu potvrdit, že výpadek zmizel? Záznam se známým kanálem (src, ADR 0049):
  // jen když se jeho kanál v tomto běhu načetl. Starší záznamy bez src podle poskytovatele (do první aktualizace).
  const chan = channels ? new Set(channels) : null;
  const closable = (r) =>
    !prot.has(r.uid) && (r.src && chan ? chan.has(r.src) : fed.has(r.provider) && !(wfs && String(r.uid).startsWith("veolia:") && !wfs.has(r.provider)));
  const { results: active } = await db.prepare("SELECT * FROM vypadky WHERE status IN ('probiha', 'planovana')").all();
  const byUid = new Map(active.map((r) => [r.uid, r]));
  // výpadky, které už jsou ukončené, ale znovu se objevily (např. obnovená havárie) – dohledat zvlášť
  const missing = outages.filter((o) => !byUid.has(o.uid)).map((o) => o.uid);
  for (let i = 0; i < missing.length; i += 50) {
    const chunk = missing.slice(i, i + 50);
    const { results } = await db.prepare(`SELECT * FROM vypadky WHERE uid IN (${chunk.map(() => "?").join(",")})`).bind(...chunk).all();
    for (const r of results) byUid.set(r.uid, r);
  }

  const stmts = [];
  const log = (idOrUid, typ, data) =>
    stmts.push(
      typeof idOrUid === "number"
        ? db.prepare("INSERT INTO vypadky_log (vypadek_id, at, typ, data) VALUES (?, ?, ?, ?)").bind(idOrUid, nowIso, typ, JSON.stringify(data || {}))
        : db.prepare("INSERT INTO vypadky_log (vypadek_id, at, typ, data) SELECT id, ?, ?, ? FROM vypadky WHERE uid = ?").bind(nowIso, typ, JSON.stringify(data || {}), idOrUid),
    );
  // zápis jen když podmínka (SQL nad vypadky_log) neplatí – proti opakovaným záznamům při kolísání zdroje
  const logUnless = (id, typ, data, cond, ...binds) =>
    stmts.push(db.prepare(`INSERT INTO vypadky_log (vypadek_id, at, typ, data) SELECT ?, ?, ?, ? WHERE NOT EXISTS (${cond})`).bind(id, nowIso, typ, JSON.stringify(data), ...binds));
  const LAST = "(SELECT id FROM vypadky_log WHERE vypadek_id = ? ORDER BY at DESC, id DESC LIMIT 1)";
  const nove = [];
  const ukoncene = [];
  const seen = new Set();

  // Některé vodárny při přegenerování mapy mění i číslo hlášenky (VZ) – stejný výpadek pak má nové uid.
  // Aktivní záznam, který v datech chybí a má stejného poskytovatele, druh, začátek, konec a místo,
  // proto převezme nové uid (článek i jeho adresa zůstanou).
  const sig = (r) => [r.provider, r.kind, r.start, r.end_est, r.place].join("|");
  const curUids = new Set(outages.map((o) => o.uid));
  const orphans = new Map();
  for (const r of active) if (!curUids.has(r.uid) && closable(r)) orphans.set(sig(r), r);
  const rekeyed = new Set();
  for (const o of outages) {
    if (byUid.has(o.uid)) continue;
    const r = orphans.get(sig(toRow(o)));
    if (!r) continue;
    orphans.delete(sig(r));
    rekeyed.add(r.id);
    stmts.push(db.prepare("UPDATE vypadky SET uid = ? WHERE id = ?").bind(o.uid, r.id));
    byUid.set(o.uid, { ...r, uid: o.uid });
  }
  // druhý, volnější krok: zdroj přepsal text, ze kterého je uid (KHP slug titulku, Kroměříž text místa, Veolia Energie
  // první odběrné místo) – stejný poskytovatel, druh, začátek a obec, ale jen při jednoznačné shodě na obou stranách
  const loose = (r) => (r.start ? [r.provider, r.kind, r.start, r.obec || ""].join("|") : null);
  const restOld = new Map();
  for (const r of orphans.values()) if (loose(r)) restOld.set(loose(r), [...(restOld.get(loose(r)) || []), r]);
  const restNew = new Map();
  for (const o of outages) {
    if (byUid.has(o.uid)) continue;
    const k = loose(toRow(o));
    if (k && restOld.has(k)) restNew.set(k, [...(restNew.get(k) || []), o]);
  }
  for (const [k, news] of restNew) {
    const olds = restOld.get(k);
    if (news.length !== 1 || olds.length !== 1 || new Set(news.map((o) => o.uid)).size !== 1) continue;
    const [o] = news;
    const [r] = olds;
    // obě strany znají ulice a žádná se neshoduje -> jiný výpadek (ČEZ, úřední desky: víc odstávek 07:30 v téže obci)
    let oldStreets = [];
    try {
      oldStreets = JSON.parse(r.streets || "[]");
    } catch {
      /* nic */
    }
    if (oldStreets.length && (o.streets || []).length && !o.streets.some((x) => oldStreets.includes(x))) continue;
    rekeyed.add(r.id);
    stmts.push(db.prepare("UPDATE vypadky SET uid = ? WHERE id = ?").bind(o.uid, r.id));
    log(r.id, "nove-uid", { from: r.uid, to: o.uid });
    byUid.set(o.uid, { ...r, uid: o.uid });
  }

  for (const o of outages) {
    if (seen.has(o.uid)) continue;
    seen.add(o.uid);
    const row = toRow(o);
    const prev = byUid.get(o.uid);
    // plánovaná odstávka zůstane plánovanou i po začátku – mapa Veolie ji po zahájení vede jako poruchu a statistiky
    // ji pak počítaly mezi poruchy (29. 12.: 289 záznamů, ADR 0049)
    // Jen ohlášená předem (zachycená před začátkem): zdroj, který mezi poruchou a odstávkou kolísá (22. 12. Hodonín),
    // z poruchy odstávku neudělá.
    // Jen mapa Veolie: u ostatních zdrojů stav „planovana“ znamená jen „ještě nezačalo“ (i havárie s budoucím začátkem)
    // a druh určuje parser – 29. 12. tím omylem 106 havárií (Teplárny Brno, Plzeň…) skončilo jako odstávky.
    if (prev && String(o.uid).startsWith("veolia:") && prev.kind === "planovana" && row.kind === "porucha" && (prev.status === "probiha" || (prev.start && pragueLocal(new Date(prev.first_seen)) < prev.start))) row.kind = "planovana";
    const ended = prev && (prev.status === "ukoncena" || prev.status === "zrusena");
    const reused = ended && prev.ended_at && now - Date.parse(prev.ended_at) >= REUSE_MS && (prev.start || "") !== (row.start || "");
    // starý záznam si nechá článek i časovou osu, jen uvolní uid
    if (reused) stmts.push(db.prepare("UPDATE vypadky SET uid = uid || '~' || id WHERE id = ?").bind(prev.id));
    if (!prev || reused) {
      stmts.push(
        db
          .prepare(`INSERT INTO vypadky (uid, ${COLS.join(", ")}, first_seen, last_seen, updated_at) VALUES (?, ${COLS.map(() => "?").join(", ")}, ?, ?, ?)`)
          .bind(o.uid, ...COLS.map((c) => row[c]), nowIso, nowIso, nowIso),
      );
      log(o.uid, "zacatek", { kind: o.kind, status: o.status, start: o.start, endEst: o.endEst });
      nove.push(o.uid);
      continue;
    }
    // změny, které stojí za záznam v časové ose
    const reopened = prev.status === "ukoncena" || prev.status === "zrusena";
    // zdroj výpadek na chvíli nevrátil (výpadek zdroje, jiná stránka seznamu) a teď je zpět: do 30 min od konce
    // jen smazat záznam o konci, ne přidat „znovu“ – jinak je časová osa plná „skončilo / znovu“ (29. 12., Plzeň 2272)
    const blip = reopened && prev.ended_at && now - Date.parse(prev.ended_at) < FLAP_MS;
    if (blip) stmts.push(db.prepare("DELETE FROM vypadky_log WHERE vypadek_id = ? AND typ IN ('konec', 'zruseno') AND at = ?").bind(prev.id, prev.ended_at));
    else if (reopened) log(prev.id, "znovu", {});
    // spuštění jen jednou (22. 12. Hodonín 2260: plánovaná/probíhá střídavě, 37× „spuštěno“)
    if (prev.status === "planovana" && o.status === "probiha")
      logUnless(prev.id, "spusteno", { start: o.start }, "SELECT 1 FROM vypadky_log WHERE vypadek_id = ? AND typ = 'spusteno'", prev.id);
    const endFrom = prev.end_est || null;
    const endTo = o.endEst || null;
    if (endFrom !== endTo && !reopened) {
      // konec se do 30 min vrátil na předchozí hodnotu (zdroj střídá dvě verze, 22. 12. Hodonín, Brno, Ostrava):
      // smazat předchozí změnu a novou nezapisovat
      const back = JSON.stringify({ from: endTo, to: endFrom });
      const cond = `SELECT 1 FROM vypadky_log WHERE id = ${LAST} AND typ = 'zmena-konce' AND data = ? AND at > ?`;
      const since = new Date(now - FLAP_MS).toISOString();
      logUnless(prev.id, "zmena-konce", { from: endFrom, to: endTo }, cond, prev.id, back, since);
      stmts.push(db.prepare(`DELETE FROM vypadky_log WHERE id = ${LAST} AND typ = 'zmena-konce' AND data = ? AND at > ? AND at < ?`).bind(prev.id, back, since, nowIso));
    }
    const tPrev = tankerCount(prev.relief);
    const tNow = o.relief?.cisterny?.length || 0;
    if (tNow !== tPrev) {
      // počet se do 30 min vrátil (3 -> 0 -> 3: přehled PVK chvíli nešel) – smazat předchozí záznam, nový nezapisovat
      const back = JSON.stringify({ count: tPrev, from: tNow });
      const cond = `SELECT 1 FROM vypadky_log WHERE id = ${LAST} AND typ = 'cisterny' AND data = ? AND at > ?`;
      const since = new Date(now - FLAP_MS).toISOString();
      logUnless(prev.id, "cisterny", { count: tNow, from: tPrev }, cond, prev.id, back, since);
      stmts.push(db.prepare(`DELETE FROM vypadky_log WHERE id = ${LAST} AND typ = 'cisterny' AND data = ? AND at > ? AND at < ?`).bind(prev.id, back, since, nowIso));
    }
    const material = COLS.some((c) => String(prev[c] ?? "") !== String(row[c] ?? "")) || reopened;
    if (!material && now - Date.parse(prev.last_seen) < REFRESH_MS) continue;
    stmts.push(
      db
        .prepare(`UPDATE vypadky SET ${COLS.map((c) => `${c} = ?`).join(", ")}, ended_at = NULL, last_seen = ?, updated_at = ? WHERE id = ?`)
        .bind(...COLS.map((c) => row[c]), nowIso, material ? nowIso : prev.updated_at, prev.id),
    );
  }

  // havárie PVK (rejstřík pvk.cz) <-> výpadek: poslední epizoda havárie dostane vypadek_id, jen jednou (IS NULL)
  for (const o of outages) {
    if (!o.pvkHavarie) continue;
    stmts.push(
      db
        .prepare("UPDATE havarie SET vypadek_id = (SELECT id FROM vypadky WHERE uid = ?) WHERE id = (SELECT id FROM havarie WHERE hkey = ? ORDER BY first_seen DESC LIMIT 1) AND vypadek_id IS NULL")
        .bind(o.uid, o.pvkHavarie),
    );
  }

  // zmizelo ze zdroje -> ukončeno (nebo zrušeno, když plánovaná odstávka ještě nezačala)
  for (const r of active) {
    if (seen.has(r.uid) || rekeyed.has(r.id) || !closable(r)) continue;
    // sloučeno s událostí mapy Veolie (mergeDuplicates) – není zrušené: stav „sloucena“ (statistiky a přehledy
    // ji nepočítají, článek přesměruje na hlavní záznam); kdyby se zase rozdělila, zdroj ji znovu otevře
    if (keepUids.includes(r.uid)) {
      if (mergedInto[r.uid]) {
        stmts.push(db.prepare("UPDATE vypadky SET status = 'sloucena', updated_at = ? WHERE id = ?").bind(nowIso, r.id));
        // jen poprvé – sloučení s mapou Veolie se střídá s rozdělením, když mapa kolísá (28. 12. VaS 2384: 10× „sloučeno“)
        const data = { into: mergedInto[r.uid] };
        logUnless(r.id, "sloucena", data, "SELECT 1 FROM vypadky_log WHERE vypadek_id = ? AND typ = 'sloucena' AND data = ?", r.id, JSON.stringify(data));
      }
      continue;
    }
    // PVK výpadek zmizel z mapy Veolie, ale havárie s omezením je dál v přehledu PVK -> zatím neukončovat
    if (r.provider === "pvk" && r.kind !== "planovana" && keepStreets.length) {
      let st = [];
      try {
        st = JSON.parse(r.streets || "[]");
      } catch {
        /* nic */
      }
      // ulici už pokrývá jiná aktuální porucha PVK (nová hlášenka téže havárie) -> starý záznam ukončit,
      // jinak by zůstaly dva (30. 12.: Moldavská ve Vršovicích)
      const covered = new Set(outages.filter((o) => o.provider === "pvk" && o.kind !== "planovana" && o.uid !== r.uid).flatMap((o) => o.streets || []));
      if (st.some((x) => keepStreets.includes(x) && !covered.has(x))) continue;
    }
    const cancelled = r.status === "planovana" && r.start && r.start > nowLocal;
    const status = cancelled ? "zrusena" : "ukoncena";
    stmts.push(db.prepare("UPDATE vypadky SET status = ?, ended_at = ?, updated_at = ? WHERE id = ?").bind(status, nowIso, nowIso, r.id));
    log(r.id, cancelled ? "zruseno" : "konec", { endEst: r.end_est });
    ukoncene.push({ id: r.id, uid: r.uid, place: r.place, obec: r.obec, mestska_cast: r.mestska_cast, cast_obce: r.cast_obce });
  }

  if (stmts.length) await db.batch(stmts);
  let noveRows = [];
  if (nove.length) {
    const { results } = await db.prepare(`SELECT id, uid, place, obec, mestska_cast, cast_obce, utility, kind FROM vypadky WHERE first_seen = ?`).bind(nowIso).all();
    noveRows = results;
  }
  return { nove: noveRows, ukoncene, zapsano: stmts.length };
}

/** Pražský místní čas „YYYY-MM-DDTHH:MM“. */
export const pragueLocal = (date = new Date()) => pragueNow(date);

/** Obohacení výpadků z mapy Veolie přehledem PVK (městská část, upřesnění, cisterny, konec z poznámky): i ze zálohy,
 *  když pvk.cz chvíli nejde – obsah platí dál. Bez toho výpadek pvk.cz přepisoval výpadky mapy Veolie (časová osa
 *  „změna konce“ a „cisterny 0“ a zpět, ADR 0049). Záloha starší než 6 h už se nepoužije. */
const ENRICH_MAX_AGE_S = 6 * 3600;
const enrichable = (s) => Boolean(s?.ok && (!s.archived || (s.ageS ?? Infinity) < ENRICH_MAX_AGE_S));

/** Spustí všechny adaptéry nad daty jednoho běhu cronu. */
export function collectOutages(data) {
  // partial: část vodáren nepřišla (jsou ve `failed`), zbytek je čerstvý – výpadek mapy Veolie 22. 12. jinak na 18 h
  // zastavil i evidenci SčVK a Plzně
  const fresh = (s) => s?.ok && (!s.stale || s.partial) && !s.archived;
  const outages = [];
  const providers = [];
  // kanály: jeden poskytovatel má víc zdrojů (mapa Veolie + web vodárny, ČEVAK ramjet + Táborsko, ČEZ + desky).
  // Výpadek smí ukončit jen jeho vlastní kanál (review 14. 12.): `veolia:` jen mapa vodáren (wfsFed), výpadky
  // zdrojů, které v tomto běhu selhaly (mají jen převzatá minulá data), jsou chráněné (protectUids)
  const wfsFed = new Set();
  const protectUids = [];
  const channels0 = new Set();
  if (fresh(data.sources?.events)) {
    // náhradní události ze seznamu adres PVK (pvkOnly) do evidence nepatří – havárie má vlastní stránku
    const list = fromVeoliaEvents(data.events.filter((e) => !e.pvkOnly), enrichable(data.sources?.havarie) ? data.havarie : []);
    outages.push(...list);
    // WFS stahujeme pro všechny vodárny najednou – kdo v něm chybí, nemá teď žádný výpadek. Ne ale vodárny,
    // jejichž dotaz v tomto běhu selhal (`failed`, např. mapa Veolie spadla a SčVK prošla – stale je pak false):
    // jejich výpadky by se jinak v evidenci ukončily, i když o nich nic nevíme (review 14. 12.)
    const failed = new Set((data.sources.events.failed || []).map(providerOf));
    for (const z of WFS_KEYS) if (!(data.sources.events.failed || []).includes(z)) channels0.add(z);
    for (const p of ZDROJE.map(providerOf).filter((p) => !failed.has(p))) wfsFed.add(p);
    providers.push(...wfsFed);
    // vodárny s vlastním serverem, když jejich server odpověděl (nejsou ve `failed`) – i s prázdným seznamem: jinak by
    // poslední výpadek zůstal navždy aktivní (15. 12. Pihel, 22. 12. Vochov). I do wfsFed – jejich uid jsou `veolia:`.
    // Bez seznamu `features` je odpověď chyba (loadExtraEvents), ne prázdno.
    for (const p of EXTRA_WFS.map((x) => providerOf(x.zdroj)).filter((p) => !failed.has(p))) providers.push(p), wfsFed.add(p);
  }
  // další zdroje (teplo, elektřina…): jen ty, jejichž data jsou v pořádku (i převzatá z minulého běhu)
  for (const src of SOURCES) {
    const mine = (data.extra?.outages || []).filter((o) => o.src === src.key);
    if (!data.extra?.meta?.[src.key]?.ok) {
      protectUids.push(...mine.map((o) => o.uid));
      continue;
    }
    outages.push(...mine);
    channels0.add(src.key);
    providers.push(...src.providers, ...new Set(mine.map((o) => o.provider)));
    if (src.key === "desky") providers.push("desky", "cezd"); // desky nesou i vodu (poskytovatel „desky“) a oznámení ČEZ
  }
  // ulice havárií, které PVK pořád hlásí s omezením dodávky (výpadek z mapy Veolie podle nich neukončíme)
  const keepStreets = enrichable(data.sources?.havarie) ? (data.havarie || []).filter((h) => h.impactsUrl || h.supplyUrl).map((h) => streetOf(h.adresa)).filter(Boolean) : [];
  const keepUids = (data.extra?.merged || []).map((o) => o.uid);
  const mergedInto = Object.fromEntries((data.extra?.merged || []).filter((o) => o.mergedInto).map((o) => [o.uid, o.mergedInto]));
  // kanály načtené v tomto běhu (ADR 0049): vodárny mapy Veolie, které nejsou ve `failed`, a zdroje registru s ok
  const channels = [...channels0];
  return { outages, providers: [...new Set(providers)], channels, keepStreets, keepUids, mergedInto, protectUids, wfsFed: fresh(data.sources?.events) ? [...wfsFed] : [] };
}
