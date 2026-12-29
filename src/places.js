// Místa pro SEO stránky: městské části (/praha/<mc>/), čtvrti (/praha/<mc>/<co>/)
// a trvalé stránky havárií (/udalost/<id>-<slug>). Rejstřík se skládá z historie v D1
// a aktuálních dat – stránky vznikají jen tam, kde jsou data (kromě 22 obvodů Prahy).

import { slugify } from "./seo.js";
import { cached } from "./cache.js";

/** Obvody Praha 1–22: stránku mají vždy (lidé je hledají, i když je zrovna klid). */
export const OBVODY = Array.from({ length: 22 }, (_, i) => `Praha ${i + 1}`);

const INDEX_TTL = 10 * 60 * 1000;

export const hubUrl = (mcSlug, lang = "cs") => `${lang === "en" ? "/en/prague" : "/praha"}/${mcSlug}/`;
export const castUrl = (mcSlug, coSlug, lang = "cs") => `${lang === "en" ? "/en/prague" : "/praha"}/${mcSlug}/${coSlug}/`;
export const eventUrl = (row, lang = "cs") =>
  `${lang === "en" ? "/en/incident" : "/udalost"}/${row.id}-${slugify(`${row.mestska_cast || row.cast_obce || "praha"} ${streetLabel(row.adresa)}`).slice(0, 70)}`;

/** Odkaz na havárii: navázaná na výpadek (ADR 0049) -> článek výpadku (jedna stránka pro jednu událost), jinak stránka havárie. */
export const havarieUrl = (row, lang = "cs") => (row.vypadek_id ? `${lang === "en" ? "/en/outage" : "/vypadek"}/${row.vypadek_id}` : eventUrl(row, lang));

/** „Dykova 1165/15“ -> „Dykova 1165/15“, „U Homolky 124/5; naproti“ -> „U Homolky 124/5“. */
export function streetLabel(adresa) {
  return String(adresa || "").split(";")[0].trim();
}

/** Řazení městských částí: Praha 1, 2, … 22, pak ostatní podle abecedy. */
function mcOrder(a, b) {
  const na = /^Praha (\d+)$/.exec(a.name)?.[1];
  const nb = /^Praha (\d+)$/.exec(b.name)?.[1];
  if (na && nb) return Number(na) - Number(nb);
  if (na) return -1;
  if (nb) return 1;
  return a.name.localeCompare(b.name, "cs");
}

/**
 * Rejstřík míst. rows: [{mestska_cast, cast_obce, n, om, last}] (agregace z D1).
 * Vrací {hubs: Map(slug -> hub), castToHub: Map(coSlug -> mcSlug)}.
 * hub = {slug, name, n, om, last, casti: Map(slug -> {slug, name, n, om, last})}
 */
export function buildIndex(rows, live = []) {
  const hubs = new Map();
  const hub = (name) => {
    const slug = slugify(name);
    if (!hubs.has(slug)) hubs.set(slug, { slug, name, n: 0, om: 0, last: null, casti: new Map() });
    return hubs.get(slug);
  };
  for (const name of OBVODY) hub(name);
  const add = (mc, co, n, om, last) => {
    if (!mc) return;
    const h = hub(mc);
    h.n += n;
    h.om += om;
    if (last && (!h.last || last > h.last)) h.last = last;
    if (co) {
      const cs = slugify(co);
      const c = h.casti.get(cs) || { slug: cs, name: co, n: 0, om: 0, last: null };
      c.n += n;
      c.om += om;
      if (last && (!c.last || last > c.last)) c.last = last;
      h.casti.set(cs, c);
    }
  };
  for (const r of rows) add(r.mestska_cast, r.cast_obce, r.n || 0, r.om || 0, r.last);
  // aktuální havárie, které ještě nejsou v D1 (např. bez DB lokálně)
  for (const h of live) {
    const hs = slugify(h.mestskaCast || "");
    if (h.mestskaCast && !(hubs.get(hs)?.casti.has(slugify(h.castObce || "")))) add(h.mestskaCast, h.castObce, 0, 0, null);
  }
  const castToHub = new Map();
  for (const h of hubs.values()) for (const c of h.casti.values()) if (!castToHub.has(c.slug)) castToHub.set(c.slug, h.slug);
  return { hubs, castToHub, sorted: () => [...hubs.values()].sort(mcOrder) };
}

/** Rejstřík z D1 (cache 10 min v isolate). */
export async function loadIndex(db, live = []) {
  if (!db) return buildIndex([], live);
  const r = await cached("places", INDEX_TTL, INDEX_TTL, async () => {
    const { results } = await db
      .prepare("SELECT mestska_cast, cast_obce, count(*) AS n, sum(omezeni) AS om, max(last_seen) AS last FROM havarie WHERE mestska_cast IS NOT NULL GROUP BY 1, 2")
      .all();
    return results;
  });
  return buildIndex(r.value, live);
}

/** Kam patří plánovaná výluka: čtvrť podle rejstříku (Zbraslav -> Praha-Zbraslav), jinak číslo obvodu z PVK. */
// PVK někdy uvádí čtvrť pod jiným obvodem, než do kterého patří (Zbraslav = Praha 16, Sobín = Praha 17)
const CAST_FIX = { zbraslav: "praha-16", sobin: "praha-17", lipence: "praha-16", radotin: "praha-16" };

export function plannedPlace(p, index) {
  const co = slugify(p.cast || "");
  const mc = CAST_FIX[co] || index.castToHub.get(co) || slugify(p.obvod || "");
  return { mc, co };
}

/** Odkaz na stránku havárie podle hkey (poslední epizoda), cache 60 s. */
export async function eventLinks(db, lang = "cs") {
  if (!db) return new Map();
  const r = await cached("eventLinks", 60 * 1000, 10 * 60 * 1000, async () => {
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const { results } = await db.prepare("SELECT id, hkey, adresa, mestska_cast, cast_obce, vypadek_id FROM havarie WHERE last_seen >= ? ORDER BY id").bind(since).all();
    return results;
  });
  const m = new Map();
  for (const row of r.value) m.set(row.hkey, havarieUrl(row, lang));
  return m;
}
