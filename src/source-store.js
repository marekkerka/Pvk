// Stav zdrojů dat v D1 (tabulka source_state, ADR 0049). Dřív se minulý stav každého zdroje bral ze snapshotu webu
// (jeden řádek se vším) – zdroj stavu i data pro web byly totéž, a když se snapshot nezapsal, vracel se celý stav
// zpět (proto vzniklo obejití meta „cezState“ pro ČEZ). Teď má každý zdroj vlastní řádek a zapíše se jen při změně.

const OTHER = "wfs:other"; // vodárny mapy Veolie mimo PVK + SčVK a Vodárna Plzeň (velká data, stahují se po 6 min)
// příznaky jednoho běhu – do stavu nepatří (jinak by se řádek přepisoval v každém běhu)
const strip = ({ reused, deferred, ...m }) => m;

/** Načte stav všech zdrojů: {extra: {outages, merged, tankers, meta}, other: {events, fetchedAt, failed} | null, rows} | null. */
export async function loadSourceState(db) {
  const { results } = await db.prepare("SELECT key, at, meta, items FROM source_state").all();
  if (!results?.length) return null;
  const extra = { outages: [], merged: [], tankers: [], meta: {} };
  let other = null;
  const rows = new Map();
  for (const r of results) {
    rows.set(r.key, { meta: r.meta, items: r.items });
    try {
      const meta = JSON.parse(r.meta);
      const items = JSON.parse(r.items);
      if (r.key === OTHER) {
        other = { events: items.events || [], failed: items.failed || [], fetchedAt: Date.parse(meta.fetchedAt) };
        continue;
      }
      extra.meta[r.key] = meta;
      extra.outages.push(...(items.outages || []));
      extra.merged.push(...(items.merged || []));
      extra.tankers.push(...(items.tankers || []));
    } catch {
      /* poškozený řádek – zdroj se stáhne znovu */
    }
  }
  return { extra, other, rows };
}

/**
 * Uloží stav zdrojů z dat jednoho běhu: jen řádky, které se změnily (meta bez příznaků běhu, nebo položky).
 * Vrací počet zapsaných řádků.
 */
export async function saveSourceState(db, data, prev = null, now = new Date()) {
  const at = now.toISOString();
  const stmts = [];
  const put = (key, meta, items) => {
    const m = JSON.stringify(meta);
    const it = JSON.stringify(items);
    const old = prev?.rows?.get(key);
    if (old && old.meta === m && old.items === it) return;
    stmts.push(db.prepare("INSERT INTO source_state (key, at, meta, items) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET at = excluded.at, meta = excluded.meta, items = excluded.items").bind(key, at, m, it));
  };
  const extra = data.extra || {};
  for (const [key, meta] of Object.entries(extra.meta || {})) {
    if (meta.pending) continue; // ještě nikdy nenačtený zdroj (čeká na první načtení) – nic k uložení
    const mine = (list) => (list || []).filter((o) => o.src === key);
    const items = { outages: mine(extra.outages), merged: mine(extra.merged) };
    const t = mine(extra.tankers);
    if (t.length) items.tankers = t;
    put(key, strip(meta), items);
  }
  // vodárny mapy Veolie mimo PVK: jen když se v tomto běhu opravdu stáhly (ne převzaté, ne ze zálohy)
  const ev = data.sources?.events;
  if (ev?.ok && !ev.archived && ev.otherFetchedAt) {
    const prevOther = prev?.rows?.get(OTHER);
    const prevAt = prevOther ? JSON.parse(prevOther.meta).fetchedAt : null;
    if (prevAt !== ev.otherFetchedAt) {
      const events = (data.events || []).filter((e) => e.zdroj && e.zdroj !== "PVK" && !e.carried && !e.pvkOnly);
      put(OTHER, { fetchedAt: ev.otherFetchedAt }, { events, failed: ev.otherFailed || [] });
    }
  }
  if (stmts.length) await db.batch(stmts);
  return stmts.length;
}
