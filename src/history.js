// Historie výpadků v D1: průběžný záznam z cronu (každé 2 min), poslední stav dat
// jako záloha a statistiky „kde a kdy“.
//
// Zápisy šetříme (free plán D1: 100 000 zapsaných řádků denně): řádek se přepíše jen
// při změně nebo když je last_seen starší než 10 minut.

import { geocodePvkAddress, veoliaKey, pragueNow } from "./wfs.js";

const REFRESH_MS = 10 * 60 * 1000; // jak často nejvýš obnovit last_seen beze změny (havárie – „probíhá“ podle něj)
const VYLUKY_REFRESH_MS = 30 * 60 * 1000; // výluky: stačí po 30 min (párování nových hlášenek hledá do 1 h)
const GEOCODE_PER_RUN = 10; // free plán: max. 50 požadavků ven na jeden běh Workeru
const EPISODE_GAP_MS = 6 * 3600 * 1000; // havárie zmizí na déle -> další výskyt je nová havárie
const UNKNOWN_START_MS = 15 * 60 * 1000; // havárie viděné hned při prvním běhu: začátek neznáme

const max = (a, b) => (a > b ? a : b);

const LOG_TEXT = {
  zacatek: "Havárie se objevila v přehledu PVK.",
  omezeni: "PVK hlásí omezení či přerušení dodávky vody.",
  nzv: "PVK zajišťuje náhradní zásobování pitnou vodou.",
  cisterny: (n) => (n === 1 ? "Přistavena cisterna s pitnou vodou." : `Přistaveno cisteren s pitnou vodou: ${n}.`),
  upresneni: (t) => `Upřesnění PVK: ${t}`,
};

/** Ulice z adresy PVK: „Dykova 1165/15“ -> „Dykova“, „Opočenská / Beranových“ -> „Opočenská“. */
export function streetOf(adresa) {
  return String(adresa || "")
    .split(";")[0]
    .split(" / ")[0]
    .replace(/^P\d+,\s*/, "")
    .replace(/\s+\d+[\w/]*\s*$/, "")
    .trim();
}

/** Adresa pro geokódování: bez upřesnění za středníkem a druhé ulice křižovatky. */
function geocodable(adresa) {
  return String(adresa || "").split(";")[0].split(" / ")[0].trim();
}

/** Ulice dotčené výlukou z adres „Dudkova 530, Praha“. */
function eventStreets(ev) {
  return [...new Set(ev.addresses.map((a) => a.adresa.replace(/,.*$/, "").replace(/\s+\d+\w*$/, "")))];
}

/**
 * Zapíše jeden běh cronu do historie. Zdroje, které se nenačetly nebo jsou jen
 * z cache/zálohy, přeskočí (nechceme falešné „konce“ ani staré údaje).
 */
export async function recordHistory(db, data, now = new Date()) {
  if (!db) return { skipped: "no DB" };
  const nowIso = now.toISOString();
  // partial = mapa Veolie nešla, ale vodárny s vlastním serverem ano (22. 12.) – co přišlo, je čerstvé
  const fresh = (s) => s?.ok && (!s.stale || s.partial) && !s.archived;
  const stmts = [];
  const result = { havarieNove: 0, havarieZmeny: 0, vyluky: 0, snapshot: false };

  stmts.push(db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('sbirani_od', ?)").bind(nowIso));

  // --- havárie (pvk.cz) ---
  if (fresh(data.sources?.havarie)) {
    const since = new Date(now.getTime() - EPISODE_GAP_MS).toISOString();
    const { results: open } = await db
      .prepare("SELECT id, hkey, adresa, omezeni, nzv, max_cisteren, upresneni, lat, first_seen, last_seen FROM havarie WHERE last_seen >= ?")
      .bind(since)
      .all();
    const openByKey = new Map(open.map((r) => [r.hkey, r]));
    const seen = new Set();
    let geoBudget = GEOCODE_PER_RUN;
    const geocode = async (adresa) => {
      if (geoBudget <= 0) return null;
      geoBudget--;
      try {
        return await geocodePvkAddress(geocodable(adresa));
      } catch {
        return null; // poloha není nutná, zkusí se příště
      }
    };
    for (const h of data.havarie) {
      if (!h.id || seen.has(h.id)) continue;
      seen.add(h.id);
      const omezeni = h.impactsUrl || h.supplyUrl ? 1 : 0;
      const nzv = h.supplyUrl ? 1 : 0;
      const cis = h.cisterny?.length || 0;
      const row = openByKey.get(h.id);
      if (row) {
        const changed = omezeni > row.omezeni || nzv > row.nzv || cis > row.max_cisteren || (h.upresneni && h.upresneni !== row.upresneni);
        if (!changed && now - Date.parse(row.last_seen) < REFRESH_MS) continue;
        const logRow = (typ, text) => stmts.push(db.prepare("INSERT INTO udalosti_log (havarie_id, at, typ, text) VALUES (?, ?, ?, ?)").bind(row.id, nowIso, typ, text));
        if (omezeni > row.omezeni) logRow("omezeni", LOG_TEXT.omezeni);
        if (nzv > row.nzv) logRow("nzv", LOG_TEXT.nzv);
        if (cis > row.max_cisteren) logRow("cisterny", LOG_TEXT.cisterny(cis));
        if (h.upresneni && h.upresneni !== row.upresneni) logRow("upresneni", LOG_TEXT.upresneni(h.upresneni));
        stmts.push(
          db
            .prepare("UPDATE havarie SET last_seen = ?, omezeni = ?, nzv = ?, max_cisteren = ?, upresneni = COALESCE(?, upresneni) WHERE id = ?")
            .bind(nowIso, max(omezeni, row.omezeni), max(nzv, row.nzv), max(cis, row.max_cisteren), h.upresneni, row.id),
        );
        result.havarieZmeny++;
      } else {
        const g = await geocode(h.adresa);
        stmts.push(
          db
            .prepare(
              `INSERT INTO havarie (hkey, adresa, ulice, cast_obce, mestska_cast, upresneni, omezeni, nzv, max_cisteren, lat, lon, first_seen, last_seen)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(h.id, h.adresa, streetOf(h.adresa) || null, h.castObce, h.mestskaCast, h.upresneni, omezeni, nzv, cis, g?.lat ?? null, g?.lon ?? null, nowIso, nowIso),
        );
        // časová osa nové havárie (id dohledáme poddotazem – vznikne ve stejné dávce)
        const logNew = (typ, text) =>
          stmts.push(
            db
              .prepare("INSERT INTO udalosti_log (havarie_id, at, typ, text) SELECT id, ?, ?, ? FROM havarie WHERE hkey = ? AND first_seen = ?")
              .bind(nowIso, typ, text, h.id, nowIso),
          );
        logNew("zacatek", LOG_TEXT.zacatek);
        if (omezeni) logNew("omezeni", LOG_TEXT.omezeni);
        if (nzv) logNew("nzv", LOG_TEXT.nzv);
        if (cis) logNew("cisterny", LOG_TEXT.cisterny(cis));
        if (h.upresneni) logNew("upresneni", LOG_TEXT.upresneni(h.upresneni));
        result.havarieNove++;
      }
    }
    // poloha havárií, na které minule nezbyl limit geokódování (zkoušíme jen první hodinu –
    // adresy, které WFS nezná, např. „Káraný“, by jinak ubíraly limit pořád)
    for (const row of open) {
      if (row.lat != null || !seen.has(row.hkey) || geoBudget <= 0) continue;
      if (now - Date.parse(row.first_seen) > 3600 * 1000) continue;
      const g = await geocode(row.adresa);
      if (g) stmts.push(db.prepare("UPDATE havarie SET lat = ?, lon = ? WHERE id = ?").bind(g.lat, g.lon, row.id));
    }
  }

  // --- výluky (WFS) – všechny, i starší, které WFS ještě drží ---
  if (fresh(data.sources?.events)) {
    // WFS některých vodáren (VZ) drží stejnou výluku víckrát pod různými hlášenkami – necháme nejnovější
    const bySig = new Map();
    for (const ev of data.rawEvents || data.events) {
      const sig = [ev.zdroj, ev.kind, ev.start, ev.end, ev.addresses.length, JSON.stringify(eventStreets(ev))].join("|");
      const prev = bySig.get(sig);
      if (!prev || Number(ev.hlasenka || 0) > Number(prev.hlasenka || 0)) bySig.set(sig, ev);
    }
    const events = [...bySig.values()];
    // klíč = číslo hlášenky (id ve WFS se při přegenerování mění)
    const current = new Set(data.events.map(veoliaKey));
    const ids = [...new Set(events.map(veoliaKey))];
    const known = new Map();
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      const { results } = await db
        .prepare(`SELECT event_id, kind, start, end, adres, nzv, last_seen FROM vyluky WHERE event_id IN (${chunk.map(() => "?").join(",")})`)
        .bind(...chunk)
        .all();
      for (const r of results) known.set(r.event_id, r);
    }
    // nové číslo hlášenky u stejné výluky (VZ mění hlášenky při přegenerování) -> přejmenovat starý záznam
    const fresh1h = new Date(now - 3600 * 1000).toISOString();
    const unknown = events.filter((ev) => !known.has(veoliaKey(ev)) && ev.start);
    if (unknown.length) {
      const starts = [...new Set(unknown.map((ev) => ev.start))].slice(0, 90);
      const { results: cand } = await db
        .prepare(`SELECT event_id, kind, start, end, adres, nzv, last_seen FROM vyluky WHERE last_seen > ? AND start IN (${starts.map(() => "?").join(",")})`)
        .bind(fresh1h, ...starts)
        .all();
      const allKeys = new Set(ids);
      const pool = new Map();
      for (const r of cand) if (!allKeys.has(r.event_id)) pool.set([r.kind, r.start, r.end, r.adres].join("|"), r);
      for (const ev of unknown) {
        const k = [ev.kind, ev.start, ev.end, ev.addresses.length].join("|");
        const r = pool.get(k);
        if (!r) continue;
        pool.delete(k);
        stmts.push(db.prepare("UPDATE vyluky SET event_id = ? WHERE event_id = ?").bind(veoliaKey(ev), r.event_id));
        known.set(veoliaKey(ev), { ...r, event_id: veoliaKey(ev) });
      }
    }
    const done = new Set();
    for (const ev of events) {
      const key = veoliaKey(ev);
      if (done.has(key)) continue;
      done.add(key);
      const row = known.get(key);
      const adres = ev.addresses.length;
      if (row) {
        const changed = row.kind !== ev.kind || row.start !== ev.start || row.end !== ev.end || row.adres !== adres || row.nzv !== (ev.nzv ? 1 : 0);
        // last_seen obnovujeme jen u aktuálních výluk (staré WFS jen „drží“)
        const refresh = current.has(key) && now - Date.parse(row.last_seen) >= VYLUKY_REFRESH_MS;
        if (!changed && !refresh) continue;
      }
      stmts.push(
        db
          .prepare(
            `INSERT INTO vyluky (event_id, hlasenka, kind, planovana, start, end, nzv, adres, ulice, lat, lon, first_seen, last_seen)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT (event_id) DO UPDATE SET
               kind = excluded.kind, planovana = MAX(planovana, excluded.planovana), start = excluded.start, end = excluded.end,
               nzv = excluded.nzv, adres = excluded.adres, ulice = excluded.ulice, lat = excluded.lat, lon = excluded.lon,
               hlasenka = excluded.hlasenka, last_seen = excluded.last_seen`,
          )
          .bind(
            key,
            ev.hlasenka,
            ev.kind,
            ev.kind === "planovana" ? 1 : 0,
            ev.start,
            ev.end,
            ev.nzv ? 1 : 0,
            adres,
            JSON.stringify(eventStreets(ev)),
            ev.centroid?.[0] ?? null,
            ev.centroid?.[1] ?? null,
            nowIso,
            nowIso,
          ),
      );
      result.vyluky++;
    }
  }

  // --- poslední stav (záloha) – web a API čtou data jen odsud, proto ho zapisujeme při každém běhu (jeden řádek) ---
  // Stačí jeden čerstvý hlavní zdroj: nedostupný zdroj (mapa Veolie 22.–23. 12. přes 24 h) jde ze zálohy s původním
  // časem načtení (data.js archived) a nesmí zablokovat elektřinu, teplo a ostatní vodárny (dřív musely být čerstvé oba).
  // ADR 0049: zapisuje se v každém běhu, i když nejde mapa Veolie ani pvk.cz – jejich část je pak převzatá ze zálohy
  // (archived, s původním časem načtení) a ostatních ~60 zdrojů se nesmí zastavit. Jen když některá část nemá ani
  // zálohu (ok: false – studený start), by zápis smazal poslední známý stav – pak ne.
  if (["events", "havarie", "planovane"].every((k) => data.sources?.[k]?.ok)) {
    {
      const { timing, ...snap } = data;
      stmts.push(
        db
          .prepare("INSERT INTO snapshot (id, at, data) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET at = excluded.at, data = excluded.data")
          .bind(nowIso, JSON.stringify(snap)),
      );
      result.snapshot = true;
    }
  }

  await db.batch(stmts);
  result.zapsano = stmts.length - 1;
  // nově zapsané havárie (pro IndexNow)
  if (result.havarieNove) {
    const { results } = await db.prepare("SELECT id, adresa, cast_obce, mestska_cast, omezeni FROM havarie WHERE first_seen = ?").bind(nowIso).all();
    result.nove = results;
  }
  return result;
}

/** Poslední uložený stav dat ({at, data}) nebo null. */
export async function loadSnapshot(db) {
  if (!db) return null;
  const row = await db.prepare("SELECT at, data FROM snapshot WHERE id = 1").first();
  return row ? { at: row.at, data: JSON.parse(row.data) } : null;
}

// ---------- statistiky ----------

const DAYS = ["pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota", "neděle"];

/** Pražská hodina, den v týdnu (0 = pondělí) a datum pro ISO UTC čas. */
let PARTS_FMT = null;
function pragueParts(iso) {
  PARTS_FMT ||= new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", weekday: "short", hourCycle: "h23" });
  const p = Object.fromEntries(PARTS_FMT.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday);
  return { hour: Number(p.hour), weekday: wd, date: `${p.year}-${p.month}-${p.day}` };
}

/** Pražský místní čas „YYYY-MM-DDTHH:MM“ -> hodina a den v týdnu. */
function localParts(local) {
  const [d, t = "00:00"] = local.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const wd = (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
  return { hour: Number(t.slice(0, 2)), weekday: wd, date: d };
}

function topBy(rows, keyFn, limit) {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!k) continue;
    const e = m.get(k) || { nazev: k, havarie: 0, omezeni: 0 };
    e.havarie++;
    if (r.omezeni) e.omezeni++;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.havarie - a.havarie || b.omezeni - a.omezeni || a.nazev.localeCompare(b.nazev, "cs")).slice(0, limit);
}

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Statistiky z řádků historie (čistá funkce, testovatelná).
 * havarie/vyluky: řádky z D1; since/now: Date; sbiraniOd: ISO.
 */
export function computeStats({ havarie, vyluky, since, now, sbiraniOd }) {
  const collectStart = sbiraniOd ? Date.parse(sbiraniOd) : 0;
  const knownStart = (r) => Date.parse(r.first_seen) - collectStart > UNKNOWN_START_MS;
  const sinceIso = since.toISOString();
  const sinceLocal = sinceIso.slice(0, 16);

  // havárie aktivní v období (začala nebo ještě trvala)
  const hav = havarie.filter((r) => r.last_seen >= sinceIso);
  const havStart = hav.filter(knownStart);

  // neplánované výluky (přerušení dodávky bez předchozího ohlášení) se začátkem v období.
  // Výluky, které už probíhaly (nebo skončily) při prvním běhu sběru, nemají známý původ –
  // plánované se ve WFS po zahájení tváří stejně jako havarijní –, proto se nepočítají.
  const seenBeforeStart = (r) => r.planovana || r.kind === "planovana" || !r.first_seen || Date.parse(r.first_seen) - collectStart > UNKNOWN_START_MS;
  const unplanned = vyluky.filter((r) => !r.planovana && r.kind !== "planovana" && r.start && r.start >= sinceLocal && seenBeforeStart(r));
  const planned = vyluky.filter((r) => r.planovana && r.start && r.start >= sinceLocal);

  const hodiny = Array.from({ length: 24 }, (_, h) => ({ hodina: h, havarie: 0, vyluky: 0 }));
  const dny = DAYS.map((nazev) => ({ nazev, havarie: 0, vyluky: 0 }));
  for (const r of havStart) {
    const p = pragueParts(r.first_seen);
    hodiny[p.hour].havarie++;
    dny[p.weekday].havarie++;
  }
  for (const r of unplanned) {
    const p = localParts(r.start);
    hodiny[p.hour].vyluky++;
    dny[p.weekday].vyluky++;
  }

  // nové havárie po dnech (od začátku sběru nebo období, co je později)
  const dayCounts = new Map();
  for (const r of havStart) {
    const d = pragueParts(r.first_seen).date;
    const e = dayCounts.get(d) || { datum: d, havarie: 0, omezeni: 0 };
    e.havarie++;
    if (r.omezeni) e.omezeni++;
    dayCounts.set(d, e);
  }
  const firstDay = new Date(Math.max(since.getTime(), collectStart || since.getTime()));
  const poDnech = [];
  for (let t = firstDay.getTime(); t <= now.getTime() + 1; t += 86400000) {
    const d = pragueParts(new Date(t).toISOString()).date;
    if (poDnech.length && poDnech[poDnech.length - 1].datum === d) continue;
    poDnech.push(dayCounts.get(d) || { datum: d, havarie: 0, omezeni: 0 });
  }

  // trvání havárií s omezením dodávky (pozorované: od prvního do posledního výskytu)
  const durations = havStart
    .filter((r) => r.omezeni && r.last_seen < new Date(now.getTime() - REFRESH_MS * 2).toISOString())
    .map((r) => (Date.parse(r.last_seen) - Date.parse(r.first_seen)) / 3600000);

  // mapa: havárie seskupené podle místa
  const places = new Map();
  for (const r of hav) {
    if (typeof r.lat !== "number") continue;
    const k = `${r.lat.toFixed(4)},${r.lon.toFixed(4)}`;
    const e = places.get(k) || { lat: r.lat, lon: r.lon, adresa: r.adresa, castObce: r.cast_obce, pocet: 0, omezeni: 0 };
    e.pocet++;
    if (r.omezeni) e.omezeni++;
    places.set(k, e);
  }

  const uliceVyluk = new Map();
  for (const r of [...unplanned, ...planned]) {
    let streets = [];
    try {
      streets = JSON.parse(r.ulice || "[]");
    } catch {
      /* ignorovat */
    }
    for (const s of streets) uliceVyluk.set(s, (uliceVyluk.get(s) || 0) + 1);
  }

  return {
    obdobi: { od: sinceIso, do: now.toISOString() },
    sbiraniOd: sbiraniOd || null,
    souhrn: {
      havarie: hav.length,
      havarieSOmezenim: hav.filter((r) => r.omezeni).length,
      havarieSCisternou: hav.filter((r) => r.max_cisteren > 0).length,
      neplanovaneVyluky: unplanned.length,
      planovaneVyluky: planned.length,
      medianTrvaniHodin: durations.length ? Math.round(median(durations) * 10) / 10 : null,
    },
    mestskeCasti: topBy(hav, (r) => r.mestska_cast, 60),
    castiObce: topBy(hav, (r) => r.cast_obce, 15),
    ulice: topBy(hav, (r) => r.ulice, 15),
    uliceVyluk: [...uliceVyluk.entries()]
      .map(([nazev, vyluky]) => ({ nazev, vyluky }))
      .sort((a, b) => b.vyluky - a.vyluky || a.nazev.localeCompare(b.nazev, "cs"))
      .slice(0, 15),
    hodiny,
    dny,
    poDnech,
    mapa: [...places.values()].sort((a, b) => b.pocet - a.pocet),
    poznamky: [
      "Havárie podle přehledu PVK; začátek = kdy se poprvé objevila v přehledu (PVK ho obnovuje zhruba každých 30–60 minut).",
      "Havárie, které už trvaly při spuštění sběru, se počítají, ale do času začátku a trvání ne.",
      "Neplánované výluky = přerušení dodávky z mapy Veolie, začátek podle PVK.",
    ],
  };
}

/**
 * Statistiky ze všech zdrojů (tabulka vypadky): podle služby, provozovatele a obce; kdy začínají
 * neplánované výpadky (poruchy) a jak dlouho trvají. Zrušené odstávky se nepočítají.
 */
export function computeOutageStats(rows, { since, now = new Date() } = {}) {
  const sinceLocal = since ? pragueLocalStr(since) : "";
  const list = rows.filter((r) => r.status !== "zrusena" && (r.start || pragueLocalStr(new Date(r.first_seen))) >= sinceLocal);
  const sluzby = {};
  const provozovatele = new Map();
  const obce = new Map();
  const hodiny = Array.from({ length: 24 }, () => 0);
  const dny = Array.from({ length: 7 }, () => 0);
  const durations = [];
  for (const r of list) {
    const u = (sluzby[r.utility] ||= { celkem: 0, poruchy: 0, planovane: 0, ted: 0 });
    u.celkem++;
    if (r.kind === "planovana") u.planovane++;
    else u.poruchy++;
    if (r.status === "probiha") u.ted++;
    provozovatele.set(r.provider, (provozovatele.get(r.provider) || 0) + 1);
    if (r.obec) {
      const o = obce.get(r.obec) || { nazev: r.obec, celkem: 0, voda: 0, elektrina: 0, teplo: 0 };
      o.celkem++;
      o[r.utility] = (o[r.utility] || 0) + 1;
      obce.set(r.obec, o);
    }
    if (r.kind !== "planovana") {
      const seen = pragueLocalStr(new Date(r.first_seen));
      // zdroj uvedl jen datum (SmVaK, KHP… -> „…T00:00“): hodina ani trvání od půlnoci nedávají smysl,
      // vezmeme čas, kdy jsme výpadek poprvé viděli (týž den); graf jinak měl nesmyslný sloupec v 0 h
      const dateOnly = r.start && r.start.endsWith("T00:00") && seen.slice(0, 10) === r.start.slice(0, 10) && seen > r.start.slice(0, 11) + "00:59";
      const local = dateOnly ? seen : r.start || seen;
      const p = localParts(local);
      hodiny[p.hour]++;
      dny[p.weekday]++;
      if (r.status === "ukoncena" && r.ended_at) {
        const startMs = r.start && !dateOnly ? Date.parse(`${r.start}:00+01:00`) : Date.parse(r.first_seen);
        const h = (Date.parse(r.ended_at) - startMs) / 3600000;
        if (h > 0 && h < 24 * 60) durations.push(h);
      }
    }
  }
  durations.sort((a, b) => a - b);
  return {
    celkem: list.length,
    sluzby,
    provozovatele: [...provozovatele.entries()].map(([provider, pocet]) => ({ provider, pocet })).sort((a, b) => b.pocet - a.pocet),
    obce: [...obce.values()].sort((a, b) => b.celkem - a.celkem || a.nazev.localeCompare(b.nazev, "cs")).slice(0, 20),
    hodiny,
    dny,
    medianTrvaniPoruchHodin: durations.length ? Math.round(durations[Math.floor(durations.length / 2)] * 10) / 10 : null,
  };
}

/** Pražský místní čas „YYYY-MM-DDTHH:MM“ pro Date. */
const pragueLocalStr = (date) => pragueNow(date);

/** Načte řádky z D1 a spočítá statistiky za posledních `days` dní. */
export async function loadStats(db, days, now = new Date()) {
  const since = new Date(now.getTime() - days * 86400000);
  const sinceIso = since.toISOString();
  const [hav, vyl, meta, vyp] = await db.batch([
    db.prepare("SELECT hkey, adresa, ulice, cast_obce, mestska_cast, omezeni, nzv, max_cisteren, lat, lon, first_seen, last_seen FROM havarie WHERE last_seen >= ?").bind(sinceIso),
    db.prepare("SELECT event_id, kind, planovana, start, end, adres, ulice, first_seen FROM vyluky WHERE start >= ? OR first_seen >= ?").bind(sinceIso.slice(0, 16), sinceIso),
    db.prepare("SELECT v FROM meta WHERE k = 'sbirani_od'"),
    db.prepare("SELECT provider, utility, kind, status, obec, start, first_seen, ended_at FROM vypadky WHERE (first_seen >= ? OR start >= ?) AND status != 'sloucena'").bind(sinceIso, sinceIso.slice(0, 16)),
  ]);
  return {
    dni: days,
    ...computeStats({ havarie: hav.results, vyluky: vyl.results, since, now, sbiraniOd: meta.results[0]?.v }),
    vsechnySluzby: computeOutageStats(vyp.results, { since, now }),
  };
}
