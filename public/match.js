// Párování adresy s výpadkem – jediná implementace pro server (upozornění, API) i prohlížeč (karta adresy, mapa).
// ADR 0049: dřív měl klient vlastní ruční kopii a verze se rozcházely (web ukázal výpadek, e-mail nepřišel, nebo naopak).
// Server importuje tento soubor (src/notify.js), prohlížeč ho dostane jako statický modul (public/app.js).
// Jen čistý JavaScript bez závislostí – běží ve Workeru i v prohlížeči. Při změně zvyš verzi v importu v public/app.js („./match.js?v=…“), jinak prohlížeč může držet starou verzi.

export function distanceM(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** „Chorvatská 1398/15, Vinohrady, …“ -> „Chorvatská“ */
export const streetOf = (nazev) =>
  String(nazev || "")
    .replace(/,.*$/, "")
    .replace(/\s+(č\.\s*(?:p|ev)\.\s*)?\d+(\/\d+\w*)?[a-zA-Z]?$/, "")
    .trim();
/** Číslo popisné z adresy: „Chorvatská 1398/15, …“ -> „1398“ */
export const cpOf = (nazev) => (/č\.\s*ev\./i.test(String(nazev || "")) ? null : (/\s(\d+)(?:\/\d+\w*)?(?:,|$)/.exec(String(nazev || "")) || [])[1] || null);
/** Číslo evidenční (chaty, „Staré Splavy č.ev. 211, 47163 Doksy“) – jiná řada než č. p. */
export const evOf = (nazev) => (/č\.\s*ev\.\s*(\d+)/i.exec(String(nazev || "")) || [])[1] || null;
/**
 * Leží adresa v části obce? Porovná celý název části (ne podřetězec: „Frýdlant“ ≠ „Frýdlant nad Ostravicí“).
 * RÚIAN: „Ulice 1/2, Část, 12345 Obec“ (část je prostřední díl), bez ulic „Část 12, 12345 Obec“.
 */
export function partOk(plna, part) {
  if (!part || !plna) return true;
  const segs = String(plna).split(",").map((x) => x.trim());
  const p = String(part).toLowerCase();
  if (segs.length >= 3) return segs.slice(1, -1).some((x) => x.toLowerCase() === p);
  if (segs.length === 2 && /^\d{3}\s?\d{2}\s/.test(segs[1])) return segs[0].replace(/\s+(č\.\s*(p|ev)\.\s*)?\d+[\w/]*$/i, "").toLowerCase() === p;
  return String(plna).toLowerCase().includes(p); // jiný tvar adresy (vrstva Veolie) – volnější shoda
}

/** Číslo orientační z „Frýdecká 289/269b, …“ -> „269b“ (malými písmeny). */
export const coOf = (nazev) => ((/\s\d+\/(\d+[a-zA-Z]?)(?:,|$)/.exec(String(nazev || "")) || [])[1] || "").toLowerCase() || null;
const inPrague = (p) => p.lat > 49.94 && p.lat < 50.18 && p.lon > 14.22 && p.lon < 14.71;

/**
 * Zdroj bez seznamu adres (SmVaK, KHP…): shoda obce a ulice, výpadek do 3 km od adresy.
 * Obec ověříme v plné adrese z RÚIAN („…, 73801 Frýdek-Místek“).
 */
export function streetLevelHit(o, sub) {
  if (!o.obec || !(o.streets || []).length || !(sub.plna || sub.nazev)) return false;
  // bez polohy výpadku nepárujeme (stejnojmenné obce a ulice v jiném kraji)
  if (typeof o.lat !== "number") return false;
  const k = subKey(sub);
  if (!k.street || k.town !== o.obec.toLowerCase()) return false;
  if (!o.streets.some((x) => sameStreetName(x, k.street))) return false;
  if (o.castObce && !k.plna.includes(o.castObce.toLowerCase())) return false;
  // poloha jen obce (ne ulice) -> větší okruh
  return distanceM({ lat: sub.lat, lon: sub.lon }, { lat: o.lat, lon: o.lon }) < (o.geoCoarse ? 12000 : 3000);
}

/**
 * Ulice jmenovaná bez čísel domů (`streetsPart`: PRE parcela, ČEZ ulice bez čísel) – „omezení v ulici, dům neověřen“.
 * Jen pro web a API, upozornění se podle toho neposílají. Stejně jako partStreetHit v public/app.js.
 */
export function partStreetHit(o, sub) {
  if (!(o.streetsPart || []).length || !o.obec || !(sub.plna || sub.nazev) || !sub.nazev || sub.nazev === "Moje poloha") return false;
  const k = subKey(sub);
  if (!k.street || k.town.replace(/\s+\d+$/, "") !== o.obec.toLowerCase() || !o.streetsPart.some((x) => sameStreetName(x, k.street))) return false;
  if (o.castObce && !partOk(sub.plna || sub.nazev, o.castObce)) return false;
  return typeof o.lat === "number" ? distanceM({ lat: sub.lat, lon: sub.lon }, { lat: o.lat, lon: o.lon }) < 3000 : o.obec === "Praha";
}

/**
 * Zdroj uvádí jen obec, nebo obec a část obce (VAS, SmVaK, VaK Náchod…: „Dyje“, „Znojmo – Oblekovice“).
 * Párujeme jen vodu a jen když místo výpadku je přesně obec (část obce) – ne popis („výtlak na vodojem…“,
 * „Znojmo – město“). Adresa musí ležet v té obci; když RÚIAN u adresy uvádí jinou část obce
 * („Masarykova 5, Město, Opava“), výpadek hlášený pro celou obec ji netrefí (velká města mají části).
 * Výsledek je „možný výpadek“ (ADR 0014).
 */
export function townLevelHit(o, sub) {
  // extent: zdroj zná přesný rozsah (polygon mapy Veolie) – obec sama nestačí
  if (o.extent || o.utility !== "voda" || !o.obec || (o.streets || []).length || (o.addresses || []).length || typeof o.lat !== "number") return false;
  if (!(sub.plna || sub.nazev) || !sub.nazev || sub.nazev === "Moje poloha") return false;
  const place = String(o.place || "").trim();
  const ok = o.castObce ? place === `${o.obec} – ${o.castObce}` || place === o.castObce : place === o.obec;
  if (!ok) return false;
  const k = subKey(sub);
  if (k.town !== o.obec.toLowerCase()) return false;
  const segs = k.plna.split(",").map((x) => x.trim());
  // „Ulice č, Část, PSČ Obec“ -> část je prostřední; „č.p. 41, PSČ Obec“ / „Ulice č, PSČ Obec“ -> bez části
  const part = segs.length >= 3 ? segs[segs.length - 2] : null;
  if (o.castObce ? part !== o.castObce.toLowerCase() : part && part !== k.town) return false;
  if (distanceM({ lat: sub.lat, lon: sub.lon }, { lat: o.lat, lon: o.lon }) >= 12000) return false;
  return descriptionAllows(o.description, sub, [o.obec, o.castObce]);
}

/**
 * Popis výpadku hlášeného pro obec často upřesní rozsah („Komenského ulice“, „zejména čp 90, 47“):
 * pak musí sedět ulice nebo č. p. adresy. Bez takového upřesnění platí pro celou obec.
 */
export function descriptionAllows(description, sub, places = []) {
  const d = String(description || "").toLowerCase();
  if (!d) return true;
  const full = sub.plna || sub.nazev;
  const cp = cpOf(full) || (/^č\.\s?p\.\s?(\d+)/i.exec(String(full)) || [])[1] || null;
  // seznam čísel popisných („čp 90, 47, 85“, „č. p. 12 a 14“)
  const nums = /(?:č\.?\s?p\.?|č\.)\s*((?:\d+[a-z]?(?:\s*(?:,|a|;)\s*)?)+)/i.exec(d);
  if (nums) return Boolean(cp) && nums[1].split(/\s*(?:,|a|;)\s*/).includes(cp);
  // adresa bez ulice („Velké Poříčí, 1“, „č.p. 41, …“) – název obce není ulice
  const own = new Set(places.filter(Boolean).map((x) => normStreet(x)));
  let street = /^č\.\s?(p|ev)\./i.test(String(sub.nazev)) ? "" : normStreet(streetOf(sub.nazev));
  if (own.has(street)) street = "";
  if (street.length >= 3 && normStreet(d).includes(street)) return true;
  // jmenuje ulice, ale ne tu naši
  if (/\bul\.|\bulic|\bnám\.|náměstí|\btřída\b|\btř\./.test(d)) return false;
  return true;
}

/**
 * Stejná ulice i se zkratkou jména ze zdroje: „M. Pujmanové“ = „Marie Pujmanové“,
 * „B. Němcové“ = „Boženy Němcové“ (RÚIAN píše jména celá).
 */
export function sameStreetName(src, street) {
  const a = normStreet(src);
  if (!a || !street) return false;
  if (a === street) return true;
  const m = /^(\p{L})\.\s*(.+)$/u.exec(a);
  return Boolean(m) && street.startsWith(m[1]) && street.endsWith(" " + m[2]) && !street.slice(0, -m[2].length - 1).includes(" ");
}

/** „nám. Míru“ = „náměstí Míru“, malá písmena, jednotné mezery. */
export const normStreet = (x) =>
  String(x || "")
    .toLowerCase()
    // „Jižní Nám.“, „nám. Míru“, „tř. Svobody“ (PRE, SmVaK) = jak je píše RÚIAN
    .replace(/(^|\s)nám\.\s*/g, "$1náměstí ")
    .replace(/(^|\s)tř\.\s*/g, "$1třída ")
    .replace(/\s+/g, " ")
    .trim();

// ulice a obec odběru spočítáme jednou za běh (odběrů může být hodně)
const SUB_KEYS = new WeakMap();
function subKey(sub) {
  let k = SUB_KEYS.get(sub);
  // prohlížeč doplní adresu „Moje poloha“ až po dohledání (stejný objekt) – pak přepočítat
  if (!k || k.nazev !== sub.nazev || k.src !== (sub.plna || sub.nazev)) {
    const plna = String(sub.plna || sub.nazev || "").toLowerCase(); // bez plné adresy aspoň „Ulice č, Obec“
    k = { nazev: sub.nazev, src: sub.plna || sub.nazev, street: normStreet(streetOf(sub.nazev)), town: plna.split(",").pop().replace(/^\s*\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, "").trim(), plna };
    SUB_KEYS.set(sub, k);
  }
  return k;
}

/**
 * Týká se výpadek z dalších zdrojů (teplo, elektřina, vodárny s vlastním zdrojem) adresy?
 * Bod adresy do 12 m (poloha do 40 m), jinak shoda ulice a č. p. v okolí (do 5 km od výpadku).
 */
export function hitsOutage(o, sub) {
  const here = { lat: sub.lat, lon: sub.lon };
  const point = !sub.nazev || sub.nazev === "Moje poloha";
  const addrs = o.addresses || [];
  if (addrs.some((a) => typeof a.lat === "number" && distanceM(here, a) < (point ? 40 : 12))) return true;
  // body bez textové adresy (mapa Veolie: ev.points) jen podle vzdálenosti
  if ((o.points || []).some((p) => distanceM(here, p) < (point ? 40 : 12))) return true;
  if (point) return false;
  // adresa jako text (mapa Veolie „Sedláčkova 12, Hradec Králové“): stejný název, nebo týž dům podle čísla (ADR 0046)
  if (addrs.some((a) => a.t && (a.t === sub.nazev || sameVeoliaHouse({ adresa: a.t, lat: a.lat, lon: a.lon }, sub)))) return true;
  if (addrs.length && addrs.every((a) => a.t && !a.cp && !a.ce && !a.co)) return false; // jen textové adresy – nic dalšího
  if (!addrs.length) return streetLevelHit(o, sub) || townLevelHit(o, sub);
  const cp = cpOf(sub.plna || sub.nazev);
  const co = coOf(sub.plna || sub.nazev);
  const street = normStreet(streetOf(sub.nazev));
  const ce = evOf(sub.plna || sub.nazev);
  if (!cp && !ce) return false;
  // bez polohy výpadku (ČEZ před geokódováním) stačí shoda obce
  const near =
    typeof o.lat === "number"
      ? distanceM(here, { lat: o.lat, lon: o.lon }) < 5000
      : o.obec === "Praha"
        ? inPrague(here)
        : Boolean(o.obec) && subKey(sub).town === o.obec.toLowerCase();
  if (!near) return false;
  const castOk = partOk(sub.plna, o.castObce);
  return addrs.some(
    (a) =>
      // ČEZ: u ulice buď č. p., nebo jen č. o.; část obce u adresy (č. p. se v částech obce opakují)
      (a.cp ? a.cp === cp : a.ce ? a.ce === ce : Boolean(cp && a.co && co && a.s && String(a.co).toLowerCase() === co)) &&
      castOk &&
      partOk(sub.plna, a.c) &&
      (a.s
        ? street && normStreet(a.s) === street && (typeof a.lat !== "number" || distanceM(here, a) < 400)
        : // jen číslo popisné (ČEZ Teplárenská): stejná obec
          Boolean(o.obec) && subKey(sub).town === o.obec.toLowerCase()),
  );
}

/**
 * Týká se událost adresy? Přesná shoda názvu (adresa z vrstvy Veolie), jinak bod adresy do 12 m
 * (adresy z RÚIAN mimo vrstvu Veolie); „Moje poloha“ do 40 m.
 */
/**
 * Adresa z mapy Veolie („Sedláčkova 12, Hradec Králové“, „Milostín, 41“) je týž dům jako adresa z RÚIAN
 * („Sedláčkova 1357/12, Pražské Předměstí, 50002 Hradec Králové“, „č.p. 41, 27004 Milostín“): stejné číslo
 * (č. o., bez něj č. p.), ulice a obec, do 150 m. Body obou zdrojů se u některých domů liší o desítky metrů
 * (29. 12. KHP: 25 m) – adresa vybraná bez názvu z mapy Veolie (při jejím výpadku) by shodou do 12 m dům minula (ADR 0046).
 */
export function sameVeoliaHouse(a, h) {
  if (!a || !a.adresa || typeof a.lat !== "number" || distanceM(h, a) >= 150) return false;
  const low = (x) => String(x || "").toLowerCase().replace(/\s+/g, " ").trim();
  const segs = String(h.plna || h.nazev || "").split(",").map((x) => x.trim());
  const town = low(segs[segs.length - 1].replace(/^\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, ""));
  const m = /^(.*?)\s*(?:č\.\s*p\.\s*)?(\d+)(?:\/(\d+[a-zA-Z]?))?$/i.exec(segs[0]);
  if (!m || segs.length < 2) return false;
  const [, name, cp, co] = m; // name: ulice, část obce, nebo nic („č.p. 41“)
  const v = /^(.+?)\s+(\d+[a-zA-Z]?),\s*(.+)$/.exec(a.adresa); // „Ulice číslo, Obec“
  if (v) return low(v[1]) === low(name) && low(v[3].replace(/\s+\d+$/, "")) === town && low(v[2]) === low(co || cp);
  const w = /^([^,]+),\s*(\d+[a-zA-Z]?)$/.exec(a.adresa); // „Obec, č. p.“ (vesnice bez ulic)
  return Boolean(w) && !co && w[2] === cp && [town, low(name)].includes(low(w[1]));
}

/** Událost mapy Veolie (tvar WFS) – páruje se stejně jako každý jiný výpadek, přes Outage (ADR 0049). */
export function hitsAddress(ev, sub) {
  return hitsOutage(eventOutage(ev), sub);
}

/** Kód mapy Veolie -> poskytovatel ve výpadku (PVK -> pvk, SCVK -> scvk, VP -> vodarna-plzen, ostatní veolia-…). */
export const providerOfZdroj = (zdroj) =>
  zdroj === "PVK" || !zdroj ? "pvk" : zdroj === "SCVK" ? "scvk" : zdroj === "VP" ? "vodarna-plzen" : `veolia-${String(zdroj).toLowerCase()}`;

/**
 * Událost mapy Veolie (tvar WFS) -> Outage (ADR 0005, 0049): adaptér mapy vrací stejný model jako ostatní zdroje.
 * Adresy jako text s polohou (`t`), body bez adresy (`points`), polygon = přesný rozsah (`extent`). `quality`: zákal /
 * nepitná voda (voda teče, ale není k pití). Popisky míst, obohacení přehledem PVK a další doplní evidence (src/outages.js).
 * Výsledek se pamatuje k události (párování běží pro každý odběr).
 */
const EV_OUTAGE = new WeakMap();
export function eventOutage(ev) {
  let o = EV_OUTAGE.get(ev);
  if (o) return o;
  const zdroj = ev.zdroj || "PVK";
  o = {
    uid: `veolia:${ev.hlasenka ? `h${ev.hlasenka}` : `id${ev.id}`}`, // = veoliaKey ve src/wfs.js
    provider: providerOfZdroj(zdroj),
    src: zdroj,
    utility: "voda",
    kind: ev.kind === "planovana" ? "planovana" : ev.kind === "zakal" || ev.kind === "nepitna" ? "kvalita" : "porucha",
    status: ev.kind === "planovana" ? "planovana" : "probiha",
    quality: ev.kind === "zakal" || ev.kind === "nepitna" ? ev.kind : null,
    start: ev.start || null,
    endEst: ev.end || null,
    relief: ev.nzv ? { nahradniZasobovani: true } : null,
    addresses: (ev.addresses || []).map((a) => ({ t: a.adresa, lat: a.lat, lon: a.lon })),
    points: ev.points || [],
    streets: (ev.addresses || []).length ? [] : ev.webStreets || [], // bez adres: ulice z webu vodárny (sloučená kopie)
    obec: ev.obec || null,
    place: ev.place || null,
    lat: ev.centroid?.[0] ?? null,
    lon: ev.centroid?.[1] ?? null,
    extent: true,
  };
  EV_OUTAGE.set(ev, o);
  return o;
}
