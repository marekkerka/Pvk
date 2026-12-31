// Čistá zobrazovací logika karet výpadků (seznamy, popisky, řazení) – bez DOM, bez fetch, bez globálů; běží v prohlížeči i v node (test/karty.test.js).
// Cokoli, co v app.js záviselo na jazyce (EN) nebo čase, dostává hodnotu parametrem `en` / `now`.
// Při změně zvyš verzi v importu v public/app.js („./karty.js?v=…“), jinak prohlížeč může držet starou verzi.

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const T = (en, cs, enText) => (en ? enText : cs);

export function fmtDist(m, en) {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  const km = (m / 1000).toFixed(1);
  return `${en ? km : km.replace(".", ",")} km`;
}
export function walkMin(m) {
  return Math.max(1, Math.round((m * 1.3) / 80)); // ~80 m/min, ulice nejsou vzdušnou čarou
}
// „168,6 km, asi 2614 min pěšky“ nedává smysl – chůzi jen do 3 km
export const WALK_MAX_M = 3000;
export const canWalk = (m) => m <= WALK_MAX_M;
export function fmtTime(iso, en) {
  if (!iso) return T(en, "neuvedeno", "not given");
  const [d, t] = iso.split("T");
  const [y, mo, da] = d.split("-");
  const time = t && t !== "00:00" ? t : "";
  if (en) return `${Number(da)} ${MONTHS_EN[Number(mo) - 1]} ${time}`.trim();
  return `${Number(da)}. ${Number(mo)}. ${time}`.trim();
}
export const slugify = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const isPoint = (h) => !h.nazev || h.nazev === "Moje poloha";
export const townOf = (h) => String(h.plna || h.nazev || "").toLowerCase().split(",").pop().replace(/^\s*\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, "").trim();
export const homeLabel = (h, en) => (h.nazev === "Moje poloha" ? T(en, "Moje poloha", "My location") : (h.label || h.nazev || "").replace(/, Praha$/, ""));
export const inPrague = (h) => / Praha$|Praha( \d+)?$/.test(h.nazev || "") || (h.lat > 49.94 && h.lat < 50.18 && h.lon > 14.22 && h.lon < 14.71);

export const SRC_WEB = { SCVK: "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/", VP: "https://www.vodarna.cz/havarie/" };
export const SRC_LABEL = { PVK: "PVK", SCVK: "SčVK", VP: "Vodárna Plzeň" };
export const zdrojUrl = (z) => SRC_WEB[z] || `https://mapy.veoliavoda.cz/udalosti/?branch=${encodeURIComponent(z || "PVK")}`;
export const srcLabel = (z, en) => SRC_LABEL[z] || T(en, "mapa Veolie", "Veolia map");
SRC_LABEL.vecr = "Veolia Energie";
SRC_LABEL.bvk = "BVK";
SRC_LABEL.ovak = "OVAK";
SRC_LABEL.vas = "VAS";
SRC_LABEL.smvak = "SmVaK";
SRC_LABEL.pltep = "Plzeňská teplárenská";
SRC_LABEL.eop = "EOP";
SRC_LABEL.tb = "Teplárny Brno";
SRC_LABEL.khp = "KHP";
SRC_LABEL.cezt = "ČEZ Teplárenská";
SRC_LABEL.vakvyskov = "VaK Vyškov";
SRC_LABEL.vakrk = "VaK Rychnov";
SRC_LABEL.vakna = "VaK Náchod";
SRC_LABEL.vakprerov = "VaK Přerov";
SRC_WEB.vakprerov = "https://vakprerov.cz/aktualni-provozni-informace/";
SRC_LABEL.vodakva = "VODAKVA";
SRC_WEB.vodakva = "https://www.vodakva.cz/cs/o-vode/preruseni-dodavky.html";
SRC_LABEL.vakhb = "VaK Havlíčkův Brod";
SRC_WEB.vakhb = "https://www.vakhb.cz/index.php/uvod/doporuceni/odstavky";
SRC_LABEL.vakbv = "VaK Břeclav";
SRC_WEB.vakbv = "https://www.vak-bv.cz/";
SRC_LABEL.vakpce = "VAK Pardubice";
SRC_WEB.vakpce = "https://www.vakpce.cz/havarie";
SRC_LABEL.spvs = "ŠPVS";
SRC_WEB.spvs = "https://www.spvs.cz/";
SRC_LABEL.vakkm = "VaK Kroměříž";
SRC_WEB.vakkm = "https://www.vak-km.cz/havarie-a-odstavky-vody";
SRC_LABEL.vakmb = "VaK Mladá Boleslav";
SRC_WEB.vakmb = "https://www.vakmb.cz/havarie-a-odstavky/";
SRC_WEB.vakvyskov = "https://vakvyskov.cz/poruchy-a-planovane-odstavky";
SRC_WEB.vakrk = "https://vakrk.cz/";
SRC_WEB.vakna = "https://vakna.cz/info-centrum/poruchy-odstavky.php";
SRC_WEB.cezt = "https://www.cezteplarenska.cz/cs/podpora/poruchy";
SRC_WEB.khp = "https://www.khp.cz/aktuality/aktualni-havarie/";
SRC_WEB.tb = "https://www.teplarny.cz/cs/odstavky-a-poruchy";
SRC_WEB.pltep = "https://www.pltep.cz/odstavky/";
SRC_WEB.eop = "https://www.eop.cz/odstavky-a-poruchy";
SRC_WEB.smvak = "https://ps.smvak.cz/TroubleView.aspx";
SRC_WEB.vas = "https://www.vodarenska.cz/odstavky-a-havarie";
SRC_WEB.ovak = "https://www.ovak.cz/";
SRC_LABEL.pre = "PREdistribuce";
SRC_LABEL.cezd = "ČEZ Distribuce";
SRC_LABEL.egd = "EG.D (úřední deska obce)";
SRC_LABEL.distep = "DISTEP";
SRC_LABEL.vakhod = "VaK Hodonín";
SRC_LABEL.vakbr = "VaK Bruntál";
SRC_WEB.bvk = "https://mapy.bvk.cz/havarie-odstavky/";
SRC_WEB.pre = "https://www.predistribuce.cz/cs/distribucni-sit/stav-distribucni-site/";
SRC_LABEL.ptas = "Pražská teplárenská";
SRC_WEB.vecr = SRC_WEB.ptas = "https://udalosti.vecr.cz/udalosti/";
SRC_LABEL.scvk = "SčVK"; // záloha z webu SčVK (provider scvk), mapa SčVK má kód SCVK
SRC_WEB.scvk = SRC_WEB.SCVK;
export const UTIL = {
  voda: { icon: "drop-off", cs: "Voda", en: "Water", gen: ["vody", "water"] },
  teplo: { icon: "flame", cs: "Teplo", en: "Heating", gen: ["tepla", "heating"] },
  elektrina: { icon: "bolt", cs: "Elektřina", en: "Power", gen: ["elektřiny", "power"] },
  plyn: { icon: "flame", cs: "Plyn", en: "Gas", gen: ["plynu", "gas"] },
};
export const utilOf = (o) => o.utility || "voda";
export const isPlanned = (o) => o.status === "planovana";
/** Druh u vody pro popisky: plánovaná / zákal / nepitná / přerušení dodávky. */
export const waterKind = (o) => (isPlanned(o) ? "planovana" : o.quality || "probiha");
export const ctr = (o) => (typeof o.lat === "number" ? [o.lat, o.lon] : null);
export const located = (o) => (o.addresses || []).filter((a) => typeof a.lat === "number");
export const addrLabel = (a) => a.t || [a.s, a.cp || a.co].filter(Boolean).join(" ");
/** Klíč zdroje pro odkaz a popisek: kód mapy Veolie (PVK, SCVK…), jinak poskytovatel. */
export const srcOf = (o) => (String(o.uid || "").startsWith("veolia:") ? o.src : o.provider);
export const nzvOf = (o) => Boolean(o.relief?.nahradniZasobovani);
export const countOf = (o) => o.addressesCount ?? (o.addresses || []).length;
/** Událost mapy Veolie -> Outage s poli pro zobrazení (polygony, „Zahájeno“, článek). `eventOutage` je adaptér z match.js. */
export function displayOutage(ev, eventOutage) {
  return { ...eventOutage(ev), polygons: ev.polygons || [], startText: ev.startText || null, description: ev.description || null, company: ev.company, clanek: ev.clanek, clanekEn: ev.clanekEn };
}

// druh náhradního zásobování ze zdroje (PVK, VZ) – v angličtině přeložit známé druhy, neznámé nechat v originále
export const TANKER_EN = { cisterna: "Tanker", rozvoz: "Mobile tanker round", "hydrantový nástavec": "Hydrant standpipe", vak: "Water bag", "balená voda": "Bottled water", voz: "Tanker" };
export function tankerType(t, cap, en) {
  const raw = String(t.typ || "").trim();
  const v = !raw ? T(en, "Cisterna", "Tanker") : en ? TANKER_EN[raw.toLowerCase()] || raw : raw;
  return cap ? v : v.charAt(0).toLowerCase() + v.slice(1);
}

export const KIND = (en) =>
  en
    ? { probiha: "Supply interrupted", zakal: "Cloudy water", nepitna: "Non-drinkable water", planovana: "Planned shutdown" }
    : { probiha: "Přerušení dodávky", zakal: "Zákal vody", nepitna: "Nepitná voda", planovana: "Plánovaná odstávka" };
export const KIND_ROW = (en) =>
  en
    ? { probiha: "Supply interrupted", zakal: "Cloudy", nepitna: "Not drinkable", planovana: "Planned shutdown" }
    : { probiha: "Přerušení dodávky", zakal: "Zákal", nepitna: "Nepitná", planovana: "Plánovaná odstávka" };
/** Popisek druhu výpadku: u vody podle mapy vodáren, jinde „Teplo – porucha“. */
export function kindLabel(o, en) {
  const u = utilOf(o);
  if (u === "voda") return KIND(en)[waterKind(o)] || T(en, "Výpadek", "Outage");
  const name = o.subUtility === "tepla-voda" ? T(en, "Teplá voda", "Hot water") : T(en, UTIL[u]?.cs || "Služba", UTIL[u]?.en || "Service");
  const k = o.kind === "planovana" ? T(en, "plánovaná odstávka", "planned shutdown") : T(en, "porucha", "fault");
  return `${name} – ${k}`;
}
/** plural(n, "adresa", "adresy", "adres", ["address", "addresses"], en) */
export const plural = (n, one, few, many, enWords, en) => (en && enWords ? `${n} ${n === 1 ? enWords[0] : enWords[1]}` : `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`);

/** „Dudkova 530, Praha“ -> {street, town}; „Lešetice, 41“ -> {street: null, town: "Lešetice"} */
export function splitAddress(a) {
  const [left, right = ""] = String(a).split(/,\s*/);
  if (/^\d+\w*$/.test(right)) return { street: null, town: left };
  if (!right) return { street: null, town: left.replace(/\s+(č\.\s*p\.\s*)?\d+[\w/]*$/, "").trim() || null };
  return { street: left.replace(/\s+\d+\w*$/, ""), town: right || null };
}
export function eventPlace(o, en) {
  if (o.place) return en ? o.place.replace(/ a další(?!\p{L})/gu, " and more") : o.place;
  const streets = [];
  const towns = [];
  for (const a of o.addresses || []) {
    const { street, town } = splitAddress(addrLabel(a));
    if (street && !streets.includes(street)) streets.push(street);
    if (town && !towns.includes(town)) towns.push(town);
  }
  const st = streets.slice(0, 3).join(", ") + (streets.length > 3 ? T(en, " a další", " and more") : "");
  const tw = towns.slice(0, 2).join(", ") + (towns.length > 2 ? T(en, " a další", " and more") : "");
  return [st, tw].filter(Boolean).join(" · ") || T(en, "Místo neuvedeno", "Location not given");
}
/** `now` = aktuální čas v Praze „YYYY-MM-DDTHH:MM“ (pragueNow() v app.js). */
export function eventWhen(o, en, now) {
  const end = o.endEst;
  if (isPlanned(o)) {
    // stejný den: „30. 11. 8:00–16:00“
    if (o.start && end && o.start.slice(0, 10) === end.slice(0, 10) && end.length > 11) return `${fmtTime(o.start, en)}–${end.slice(11, 16).replace(/^0/, "")}`;
    return `${fmtTime(o.start, en)} – ${end ? fmtTime(end, en) : "?"}`;
  }
  const start = o.startText === "Zahájeno" || !o.start ? T(en, "probíhá", "ongoing") : `${T(en, "od", "since")} ${fmtTime(o.start, en)}`;
  const passed = end && end < now;
  return `${start} · ${end ? (passed ? T(en, `odhad konce ${fmtTime(end, en)} uplynul`, `estimated end ${fmtTime(end, en)} has passed`) : `${T(en, "konec", "end")} ${fmtTime(end, en)}`) : T(en, "konec zatím neuveden", "end not given yet")}`;
}

/**
 * Řazení seznamu výpadků: s adresou podle vzdálenosti (`dist(o)` vrací metry, bez polohy Infinity),
 * u plánovaných bez adresy podle začátku, jinak beze změny pořadí.
 */
export function sortOutages(list, view, dist) {
  if (dist) return [...list].sort((a, b) => dist(a) - dist(b));
  if (view === "planned") return [...list].sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  return list;
}
/** Nadpis dne v seznamu plánovaných: Dnes / Zítra / jinak `fmt(d)` (formát data podle jazyka). */
export function dayHeadLabel(d, today, tomorrow, en, fmt) {
  if (d === today) return T(en, "Dnes", "Today");
  if (d === tomorrow) return T(en, "Zítra", "Tomorrow");
  return fmt(new Date(d + "T12:00:00Z"));
}

/**
 * Výpadky pro vybranou obec / část obce (našeptávač, bez konkrétní adresy): stejná obec podle zdroje, nebo střed
 * do `radius` m (obec 3 km, část 1,5 km); v Praze všechno pražské (havárie PVK obec nemají). `extra` = výpadky
 * ČEZ v obci (/api/cez), bez duplicit podle uid. dist(place, {lat, lon}) -> m. -> {now, planned} (běžící nejbližší první)
 */
export function placeHits(outages, place, dist, extra = []) {
  const norm = (s) => String(s || "").trim().toLowerCase();
  const obec = norm(place.obec);
  const radius = place.typ === "obec" ? 3000 : 1500;
  const prague = obec === "praha";
  const seen = new Set();
  const out = [];
  for (const o of [...(outages || []), ...(extra || [])]) {
    if (o.uid && seen.has(o.uid)) continue;
    const c = ctr(o);
    const d = c ? dist(place, { lat: c[0], lon: c[1] }) : Infinity;
    // stejný název obce jen do 25 km (Lhot a Nových Vsí je v Česku desítky); bez polohy věříme názvu
    const same = obec && ((norm(o.obec) === obec && (!c || d <= 25000)) || (prague && c && inPrague({ lat: c[0], lon: c[1] })));
    if (!same && !(d <= radius)) continue;
    if (o.uid) seen.add(o.uid);
    out.push({ o, d });
  }
  out.sort((a, b) => a.d - b.d);
  const list = out.map((x) => x.o);
  return { now: list.filter((o) => !isPlanned(o)), planned: sortOutages(list.filter(isPlanned), "planned", null) };
}
