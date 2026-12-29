/* global L */

const REFRESH_MS = 60_000;
const TANKER_MAX_M = 5000; // dál než 5 km cisternu nenabízíme
// jazyk stránky (/en/ = angličtina); T("česky", "english") – pozor, L je Leaflet
const LANG = window.__LANG === "en" ? "en" : "cs";
const EN = LANG === "en";
const T = (cs, en) => (EN ? en : cs);
const HOME = EN ? "/en/" : "/";
const CESKO = [49.8, 15.47];
const STORE_KEY = "pvk-alert:adresa";
/**
 * Událost pro GA4/GTM, pokud jsou zapnuté (ADR 0017, od ADR 0021 vypnuté – měří Cloudflare Web
 * Analytics bez událostí). Bez osobních údajů: žádné adresy ani dotazy, jen druh akce.
 */
const track = (event, params = {}) => {
  try {
    // GA4 přes gtag; jinak dataLayer pro případný GTM kontejner (bez GA/GTM nic neodchází)
    if (typeof window.gtag === "function") window.gtag("event", event, { lang: LANG, ...params });
    else (window.dataLayer = window.dataLayer || []).push({ event, lang: LANG, ...params });
  } catch {
    /* analytika nesmí rozbít web */
  }
};

const $ = (sel) => document.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const state = {
  data: null,
  home: loadHome(), // {nazev, lat, lon}
  showPlanned: false,
  fetchedAt: 0,
  view: "now", // seznam výpadků: now / planned
  utility: "all", // filtr služby: all / voda / teplo / elektrina
  showAll: false,
};

// ---------- mapa ----------
const map = L.map("map", { zoomControl: true, tap: true, preferCanvas: true }).setView(CESKO, 7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const layers = {
  events: L.layerGroup().addTo(map),
  planned: L.layerGroup(),
  tankers: L.layerGroup().addTo(map),
  home: L.layerGroup().addTo(map),
};

// co server umí poslat (push, e-mail, ntfy) – plní se z /api/config
let config = { push: false, email: false, ntfy: false };
const ic = (name, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const tankerIcon = (installed) =>
  L.divIcon({
    className: "",
    html: `<div class="map-ic tank ${installed ? "" : "going"}">${ic("truck")}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
const utilIconCache = {};
const utilIcon = (u, planned) =>
  (utilIconCache[u + planned] ||= L.divIcon({
    className: "",
    html: `<div class="map-ic util ${planned ? "plan" : "out"}">${ic(UTIL[u]?.icon || "alert")}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -12],
  }));
const homeIcon = L.divIcon({ className: "", html: `<div class="map-ic home">${ic("pin")}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });

// ---------- pomocné ----------
function loadHome() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    return v && typeof v.lat === "number" ? v : null;
  } catch {
    return null;
  }
}
function saveHome(h) {
  try {
    if (h) localStorage.setItem(STORE_KEY, JSON.stringify(h));
    else localStorage.removeItem(STORE_KEY);
  } catch {
    /* soukromý režim apod. */
  }
}

function distanceM(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function fmtDist(m) {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  const km = (m / 1000).toFixed(1);
  return `${EN ? km : km.replace(".", ",")} km`;
}
function walkMin(m) {
  return Math.max(1, Math.round((m * 1.3) / 80)); // ~80 m/min, ulice nejsou vzdušnou čarou
}
// „168,6 km, asi 2614 min pěšky“ nedává smysl – chůzi jen do 3 km
const WALK_MAX_M = 3000;
function fmtTime(iso) {
  if (!iso) return T("neuvedeno", "not given");
  const [d, t] = iso.split("T");
  const [y, mo, da] = d.split("-");
  const time = t && t !== "00:00" ? t : "";
  if (EN) return `${Number(da)} ${MONTHS_EN[Number(mo) - 1]} ${time}`.trim();
  return `${Number(da)}. ${Number(mo)}. ${time}`.trim();
}
function navUrl(lat, lon) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
}
const slugify = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Odkazy na stránky městské části a čtvrti. */
function placeLinks(h) {
  if (!h.mestskaCast) return esc(h.castObce || "");
  const mc = slugify(h.mestskaCast);
  const base = EN ? "/en/prague" : "/praha";
  return `<a href="${base}/${mc}/">${esc(h.mestskaCast)}</a>${h.castObce ? `, <a href="${base}/${mc}/${slugify(h.castObce)}/">${esc(h.castObce)}</a>` : ""}`;
}
/** Pražský čas „YYYY-MM-DDTHH:MM“ (stejný formát jako konec výluky). */
// pražský čas „YYYY-MM-DDTHH:MM“; formátovač je drahý na vytvoření a hodnota se mění jen po minutě
let PRAGUE_FMT = null;
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let DAY_FMT = null;
let PRAGUE_NOW = { at: 0, v: "" };
function pragueNow() {
  const now = Date.now();
  if (now - PRAGUE_NOW.at < 15000) return PRAGUE_NOW.v;
  PRAGUE_FMT ||= new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(PRAGUE_FMT.formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  PRAGUE_NOW = { at: now, v: `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` };
  return PRAGUE_NOW.v;
}

/** „Moje poloha“ nemá adresu – porovnáváme vzdálenost (stejně jako server, 40 m). */
const isPoint = (h) => !h.nazev || h.nazev === "Moje poloha";
const cpOf = (nazev) => (/č\.\s*ev\./i.test(String(nazev || "")) ? null : (/\s(\d+)(?:\/\d+\w*)?(?:,|$)/.exec(String(nazev || "")) || [])[1] || null);
/** Číslo evidenční (chaty, „Staré Splavy č.ev. 211, 47163 Doksy“) – jiná řada než č. p. */
const evOf = (nazev) => (/č\.\s*ev\.\s*(\d+)/i.exec(String(nazev || "")) || [])[1] || null;
const hitsHome = (ev, h) =>
  isPoint(h)
    ? ev.addresses.some((a) => distanceM(h, a) < 40) || (ev.points || []).some((p) => distanceM(h, p) < 40)
    : ev.addresses.some((a) => a.adresa === h.nazev || distanceM(h, a) < 12 || sameVeoliaHouse(a, h)) || (ev.points || []).some((p) => distanceM(h, p) < 12) || (ev.match || []).some((a) => sameHouse(a, ev, h)) || sameStreetTown(ev, h) || sameTown(ev, h);
/**
 * Adresa z mapy Veolie („Sedláčkova 12, Hradec Králové“, „Milostín, 41“) je týž dům jako adresa z RÚIAN
 * („Sedláčkova 1357/12, Pražské Předměstí, 50002 Hradec Králové“, „č.p. 41, 27004 Milostín“): stejné číslo
 * (č. o., bez něj č. p.), ulice a obec, do 150 m. Body obou zdrojů se u některých domů liší o desítky metrů
 * (29. 12. KHP: 25 m) – adresa vybraná bez názvu z mapy Veolie (při jejím výpadku) by shodou do 12 m dům minula (ADR 0046). Stejně jako v src/notify.js.
 */
function sameVeoliaHouse(a, h) {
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
/**
 * Voda hlášená jen pro obec / část obce („Dyje“, „Znojmo – Oblekovice“) – stejně jako townLevelHit
 * v src/notify.js (ADR 0014): místo = přesně obec, adresa v té obci (a části), do 12 km, popis neupřesňuje jinak.
 */
function sameTown(ev, h) {
  if (utilOf(ev) !== "voda" || !ev.obec || (ev.streets || []).length || (ev.match || []).length || ev.addresses.length || !ev.centroid || isPoint(h)) return false;
  const place = String(ev.place || "").trim();
  if (!(ev.castObce ? place === `${ev.obec} – ${ev.castObce}` || place === ev.castObce : place === ev.obec)) return false;
  const plna = String(h.plna || h.nazev || "").toLowerCase();
  const segs = plna.split(",").map((x) => x.trim());
  const town = segs[segs.length - 1].replace(/^\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, "").trim();
  if (town !== ev.obec.toLowerCase()) return false;
  const part = segs.length >= 3 ? segs[segs.length - 2] : null;
  if (ev.castObce ? part !== ev.castObce.toLowerCase() : part && part !== town) return false;
  if (distanceM(h, { lat: ev.centroid[0], lon: ev.centroid[1] }) >= 12000) return false;
  const d = String(ev.description || "").toLowerCase();
  if (!d) return true;
  const full = h.plna || h.nazev;
  const cp = cpOf(full) || (/^č\.\s?p\.\s?(\d+)/i.exec(String(full)) || [])[1] || null;
  const nums = /(?:č\.?\s?p\.?|č\.)\s*((?:\d+[a-z]?(?:\s*(?:,|a|;)\s*)?)+)/i.exec(d);
  if (nums) return Boolean(cp) && nums[1].split(/\s*(?:,|a|;)\s*/).includes(cp);
  let street = /^č\.\s?(p|ev)\./i.test(String(h.nazev)) ? "" : normStreet(streetOf(h.nazev));
  if ([ev.obec, ev.castObce].filter(Boolean).some((x) => normStreet(x) === street)) street = "";
  if (street.length >= 3 && normStreet(d).includes(street)) return true;
  return !/\bul\.|\bulic|\bnám\.|náměstí|\btřída\b|\btř\./.test(d);
}
/** Zdroj bez čísel domů (SmVaK, KHP…): stejná obec a ulice, do 3 km. */
const normStreet = (x) =>
  String(x || "").toLowerCase().replace(/(^|\s)nám\.\s*/g, "$1náměstí ").replace(/(^|\s)tř\.\s*/g, "$1třída ").replace(/\s+/g, " ").trim();
/** „M. Pujmanové“ = „Marie Pujmanové“ (stejně jako sameStreetName v src/notify.js). */
function sameStreetName(src, street) {
  const a = normStreet(src);
  if (!a || !street) return false;
  if (a === street) return true;
  const m = /^(\p{L})\.\s*(.+)$/u.exec(a);
  return Boolean(m) && street.startsWith(m[1]) && street.endsWith(" " + m[2]) && !street.slice(0, -m[2].length - 1).includes(" ");
}
function sameStreetTown(ev, h) {
  const full = h.plna || h.nazev; // „Moje poloha“ přes /api/reverse má jen „Ulice č, Obec“
  if ((ev.match || []).length || !(ev.streets || []).length || !ev.obec || !full || isPoint(h) || !ev.centroid) return false;
  const plna = String(full).toLowerCase();
  const street = normStreet(streetOf(h.nazev));
  const town = plna.split(",").pop().replace(/^\s*\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, "").trim();
  if (!street || town !== ev.obec.toLowerCase() || !ev.streets.some((x) => sameStreetName(x, street))) return false;
  if (ev.castObce && !plna.includes(ev.castObce.toLowerCase())) return false;
  return distanceM(h, { lat: ev.centroid[0], lon: ev.centroid[1] }) < (ev.geoCoarse ? 12000 : 3000);
}
/**
 * Ulice jmenovaná bez čísel domů (PRE „Modřanská parc. č. 91/5“, ČEZ ulice bez čísel): týká se jen některých míst
 * v ulici – na kartě zvlášť, ne jako výpadek adresy (a bez upozornění). Stejná obec a část obce, do 3 km (Praha bez polohy).
 */
function partStreetHit(ev, h) {
  if (!(ev.streetsPart || []).length || !ev.obec || isPoint(h)) return false;
  const full = h.plna || h.nazev;
  const street = normStreet(streetOf(h.nazev));
  if (!street || townOf(h) !== ev.obec.toLowerCase().replace(/\s+\d+$/, "") || !ev.streetsPart.some((x) => sameStreetName(x, street))) return false;
  if (ev.castObce && !partOk(full, ev.castObce)) return false;
  return ev.centroid ? distanceM(h, { lat: ev.centroid[0], lon: ev.centroid[1] }) < 3000 : ev.obec === "Praha";
}
/** Dům podle ulice a č. p. (teplo, elektřina) – bez polohy ověříme aspoň část obce. */
const townOf = (h) => String(h.plna || h.nazev || "").toLowerCase().split(",").pop().replace(/^\s*\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, "").trim();
const coOf = (nazev) => ((/\s\d+\/(\d+[a-zA-Z]?)(?:,|$)/.exec(String(nazev || "")) || [])[1] || "").toLowerCase() || null;
/**
 * Leží adresa v části obce? Porovná celý název části (ne podřetězec: „Frýdlant“ ≠ „Frýdlant nad Ostravicí“).
 * RÚIAN: „Ulice 1/2, Část, 12345 Obec“ (část je prostřední díl), bez ulic „Část 12, 12345 Obec“.
 */
function partOk(plna, part) {
  if (!part || !plna) return true;
  const segs = String(plna).split(",").map((x) => x.trim());
  const p = String(part).toLowerCase();
  if (segs.length >= 3) return segs.slice(1, -1).some((x) => x.toLowerCase() === p);
  if (segs.length === 2 && /^\d{3}\s?\d{2}\s/.test(segs[1])) return segs[0].replace(/\s+(č\.\s*(p|ev)\.\s*)?\d+[\w/]*$/i, "").toLowerCase() === p;
  return String(plna).toLowerCase().includes(p); // jiný tvar adresy (vrstva Veolie) – volnější shoda
}
function sameHouse(a, ev, h) {
  // ČEZ: u ulice buď č. p., nebo jen č. o.; část obce u adresy (a.c)
  const hn = h.plna || h.nazev;
  if (a.cp ? a.cp !== cpOf(hn) : a.ce ? a.ce !== evOf(hn) : !(cpOf(hn) && a.co && a.s && String(a.co).toLowerCase() === coOf(hn))) return false;
  if (!partOk(h.plna, a.c)) return false;
  if (!a.s) {
    // jen číslo popisné (ČEZ Teplárenská): stejná obec a do 5 km
    return Boolean(ev.obec) && townOf(h) === ev.obec.toLowerCase() && (!ev.centroid || distanceM(h, { lat: ev.centroid[0], lon: ev.centroid[1] }) < 5000);
  }
  if (normStreet(streetOf(h.nazev)) !== normStreet(a.s)) return false;
  if (typeof a.lat === "number") return distanceM(h, a) < 400;
  if (ev.obec && ev.obec !== "Praha" && townOf(h) !== ev.obec.toLowerCase()) return false;
  if (ev.obec === "Praha" && !inPrague(h)) return false;
  return partOk(h.plna, ev.castObce);
}
const homeLabel = (h) => (h.nazev === "Moje poloha" ? T("Moje poloha", "My location") : (h.label || h.nazev || "").replace(/, Praha$/, ""));
const inPrague = (h) => / Praha$|Praha( \d+)?$/.test(h.nazev || "") || (h.lat > 49.94 && h.lat < 50.18 && h.lon > 14.22 && h.lon < 14.71);
const SRC_WEB = { SCVK: "https://www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/", VP: "https://www.vodarna.cz/havarie/" };
const SRC_LABEL = { PVK: "PVK", SCVK: "SčVK", VP: "Vodárna Plzeň" };
const zdrojUrl = (z) => SRC_WEB[z] || `https://mapy.veoliavoda.cz/udalosti/?branch=${encodeURIComponent(z || "PVK")}`;
const srcLabel = (z) => SRC_LABEL[z] || T("mapa Veolie", "Veolia map");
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
const UTIL = {
  voda: { icon: "drop-off", cs: "Voda", en: "Water", gen: ["vody", "water"] },
  teplo: { icon: "flame", cs: "Teplo", en: "Heating", gen: ["tepla", "heating"] },
  elektrina: { icon: "bolt", cs: "Elektřina", en: "Power", gen: ["elektřiny", "power"] },
  plyn: { icon: "flame", cs: "Plyn", en: "Gas", gen: ["plynu", "gas"] },
};
const utilOf = (ev) => ev.utility || "voda";
/** Výpadek z dalších zdrojů (teplo, elektřina…) -> stejný tvar jako událost z mapy vodáren. */
function extraToEvent(o) {
  const pts = (o.addresses || []).filter((a) => typeof a.lat === "number");
  return {
    uid: o.uid,
    utility: o.utility,
    subUtility: o.subUtility,
    kind: o.status === "planovana" ? "planovana" : "probiha",
    srcKind: o.kind,
    maybe: o.maybe,
    start: o.start,
    end: o.endEst,
    startText: null,
    zdroj: o.provider,
    company: o.company,
    description: o.description,
    place: o.place,
    polygons: [],
    addresses: pts.map((a) => ({ adresa: a.t || [a.s, a.cp || a.co].filter(Boolean).join(" "), s: a.s, cp: a.cp, lat: a.lat, lon: a.lon })),
    match: o.addresses || [],
    streets: o.streets || [],
    streetsPart: o.streetsPart || [],
    geoCoarse: o.geoCoarse,
    nzv: Boolean(o.relief?.nahradniZasobovani),
    obec: o.obec,
    castObce: o.castObce,
    addressesCount: o.addressesCount,
    centroid: typeof o.lat === "number" ? [o.lat, o.lon] : null,
    clanek: o.clanek,
    clanekEn: o.clanekEn,
  };
}
/** Data ze serveru: výpadky z dalších zdrojů převedeme na stejný tvar jako události vodáren. */
function ingest(data) {
  // kompaktní adresy [adresa, lat, lon] -> objekty
  for (const ev of data.events || []) if (ev.a && !ev.addresses) ev.addresses = ev.a.map(([adresa, lat, lon]) => ({ adresa, lat, lon }));
  data.events = [...(data.events || []), ...(data.extra?.outages || []).map(extraToEvent)];
  return withHomeExtra(data);
}
/** Výpadky ČEZ v obci hlídané adresy (dohledané zvlášť, /api/cez) – přidat, pokud je data ještě nemají. */
function withHomeExtra(data) {
  if (!data || !state.homeExtra?.length) return data;
  const have = new Set(data.events.map((e) => e.uid).filter(Boolean));
  const now = pragueNow();
  // skončené (podle odhadu konce) už nepřidávat – seznam se obnovuje jen jednou za pár minut
  const add = state.homeExtra.filter((o) => !have.has(o.uid) && !(o.endEst && o.endEst <= now)).map((o) => ({ ...extraToEvent(o), _homeExtra: true }));
  data.events = data.events.concat(add);
  return data;
}
/** Zahodí výpadky dohledané pro předchozí adresu (změna adresy, zavření karty). */
function clearHomeExtra() {
  state.homeExtra = [];
  state.homeExtraAt = 0;
  state.homeCezDown = false;
  if (state.data) state.data.events = state.data.events.filter((e) => !e._homeExtra);
}
/** Výstrahy ČHMÚ pro kraj adresy – nejvýš jednou za 10 minut (ADR 0036). */
async function loadHomeAlerts(h) {
  if (!h || (state.homeAlerts?.for === h && Date.now() - state.homeAlerts.at < 10 * 60 * 1000)) return;
  state.homeAlerts = { for: h, at: Date.now(), list: state.homeAlerts?.for === h ? state.homeAlerts.list : [], kraj: null };
  try {
    const obec = String(h.plna || h.nazev || "").split(",").pop().replace(/^\s*\d{3}\s?\d{2}\s+/, "").replace(/\s+\d+$/, "").trim();
    const r = await fetch(`/api/vystrahy?lat=${h.lat.toFixed(4)}&lon=${h.lon.toFixed(4)}&obec=${encodeURIComponent(obec)}`);
    const j = await r.json();
    if (state.home !== h) return;
    state.homeAlerts = { for: h, at: Date.now(), list: j.vystrahy || [], kraj: j.kraj };
    renderMine();
  } catch {
    /* výstrahy nejsou nutné */
  }
}
// stupeň nebezpečí jako na webu ČHMÚ (žlutá = nízký, oranžová = vysoký, červená = extrémní)
const ALERT_LVL = { zluta: T("nízké nebezpečí", "low danger"), oranzova: T("vysoké nebezpečí", "high danger"), cervena: T("extrémní nebezpečí", "extreme danger") };
function alertsBox(h) {
  const a = state.homeAlerts;
  if (!a || a.for !== h || !a.list.length) return "";
  const t = (iso) => (iso ? fmtTime(iso.slice(0, 16)) : ""); // „2026-12-11T01:00:00+01:00“ – čas už je pražský
  const items = a.list
    .map((x) => {
      const from = x.onset && Date.parse(x.onset) > Date.now() ? `${T("od", "from")} ${t(x.onset)} ` : "";
      const until = x.expires ? `${T("do", "until")} ${t(x.expires)}` : T("do odvolání", "until further notice");
      const where = x.orp ? `${T("platí pro", "applies to")} ${x.orp.join(", ")}` : T("celý kraj", "whole region");
      return `<li class="chmu-${esc(x.level)}"><strong>${esc(x.event)}</strong> <span class="chmu-lvl">${esc(ALERT_LVL[x.level] || "")}</span> · ${esc(from + until)} · ${esc(where)}</li>`;
    })
    .join("");
  return `<div class="chmu chmu-mini" role="note"><p class="chmu-h">${ic("alert")}${T("Výstraha ČHMÚ", "CHMI weather warning")}${a.kraj ? ` – ${esc(a.kraj)}` : ""}</p><ul class="chmu-list">${items}</ul><p class="meta">${T("Počasí může způsobit výpadky proudu nebo poruchy vodovodu.", "Weather may cause power or water outages.")} <a href="https://vystrahy-cr.chmi.cz/" rel="noopener">ČHMÚ</a></p></div>`;
}

// nízký tarif: kód HDO uložený na stránce /nizky-tarif (localStorage), stav „teď“ z /api/tarif – nejvýš jednou za minutu
const HDO_KEY = "vypadlo.hdo";
async function loadTariff() {
  let kod = "";
  try {
    kod = localStorage.getItem(HDO_KEY) || "";
  } catch {
    /* bez úložiště */
  }
  if (!kod) return void (state.tariff = null);
  if (state.tariff?.kod === kod && Date.now() - state.tariff.at < 60 * 1000) return;
  state.tariff = { kod, at: Date.now(), res: state.tariff?.kod === kod ? state.tariff.res : null };
  try {
    const j = await (await fetch(`/api/tarif?kod=${encodeURIComponent(kod)}&lang=${EN ? "en" : "cs"}`)).json();
    const changed = JSON.stringify(j) !== JSON.stringify(state.tariff.res);
    state.tariff.res = j;
    if (changed && state.home) renderMine();
  } catch {
    /* nevadí */
  }
}
const DIST_NAME = { pre: "PREdistribuce", cez: "ČEZ Distribuce", egd: "EG.D" };
function tariffBox() {
  const d = state.homeDist;
  const r = state.tariff?.res;
  const page = EN ? "/en/low-tariff" : "/nizky-tarif";
  if (r?.found && (!d || d === r.dist)) {
    return `<p class="meta tariff-mini">${ic("bolt")}${T("Váš kód", "Your code")} ${esc(r.id)}: <strong class="${r.nt ? "nt-on" : ""}">${T("teď", "now")} ${esc(r.text)}</strong> · <a href="${page}">${T("časy", "times")}</a></p>`;
  }
  if (!d) return "";
  const own = d === "pre" ? T("podle kódu povelu HDO", "by your HDO command code") : d === "cez" ? T("podle povelu HDO nebo varianty chytrého elektroměru", "by your HDO command or smart meter variant") : T("podle povelu HDO ve vyhledávání EG.D", "by your HDO command in the EG.D search");
  return `<p class="meta tariff-mini">${ic("bolt")}${T("Elektřinu sem rozvádí", "Electricity here is distributed by")} ${DIST_NAME[d]}${d === "egd" ? T(" (zpravidla)", " (usually)") : ""}. <a href="${page}">${T("Kdy vám běží nízký tarif", "When your low tariff runs")}</a> ${esc(own)}.</p>`;
}

async function loadHomeExtra(h) {
  if (state.homeExtraFor !== h) clearHomeExtra();
  state.homeExtraFor = h;
  loadHomeAlerts(h);
  state.homeDist = h && inPrague(h) ? "pre" : null;
  if (!h || inPrague(h)) return;
  state.homeExtraAt = Date.now();
  try {
    const r = await fetch(`/api/cez?lat=${h.lat.toFixed(5)}&lon=${h.lon.toFixed(5)}`);
    const j = await r.json();
    if (state.home !== h) return;
    // distributor podle okresu obce (RÚIAN): okresy ČEZ, Roztoky u Prahy PRE, jinak zpravidla EG.D
    const ob = j.obec;
    state.homeDist = ob ? (ob.nazev === "Roztoky" && h.lat > 50.1 && h.lon > 14.3 && h.lon < 14.45 ? "pre" : ob.cez ? "cez" : "egd") : null;
    state.homeExtra = j.outages || [];
    // ČEZ neodpověděl: karta nenapíše „nic nehlášeno“ (ADR 0046)
    state.homeCezDown = Boolean(j.nedostupne);
    if (state.data) {
      state.data.events = state.data.events.filter((e) => !e._homeExtra);
      withHomeExtra(state.data);
      renderAll();
    }
  } catch {
    /* nevadí – data ČEZ přijdou s dalším během */
  }
}
/** Kdo výpadek hlásí: PVK, jinak obecně vodárna. */
const who = (ev) => (!ev || ev.zdroj === "PVK" || !ev.zdroj ? "PVK" : T("vodárna", "the water company"));
const streetOf = (nazev) => String(nazev || "").replace(/,.*$/, "").replace(/\s+(č\.\s*(?:p|ev)\.\s*)?\d+(\/\d+\w*)?[a-zA-Z]?$/, "").trim();

function allTankers() {
  if (!state.data) return [];
  const pvk = state.data.havarie.flatMap((h) => h.cisterny.map((c) => ({ ...c, havarie: h })));
  // cisterny dalších vodáren (mapa Veolie mimo Prahu) – bez vazby na konkrétní havárii
  const other = (state.data.extra?.tankers || []).map((t) => ({ ...t, havarie: { adresa: srcLabel(t.zdroj) === T("mapa Veolie", "Veolia map") ? T("vodárna", "water company") : srcLabel(t.zdroj) } }));
  return [...pvk, ...other];
}

// ---------- vykreslení ----------
function renderMap() {
  layers.events.clearLayers();
  layers.planned.clearLayers();
  layers.tankers.clearLayers();
  if (!state.data) return;

  for (const ev of state.data.events) {
    if (state.utility !== "all" && utilOf(ev) !== state.utility) continue;
    const planned = ev.kind === "planovana";
    const color = planned ? css("--plan") || "#a35c00" : css("--out") || "#c4352b";
    const target = planned ? layers.planned : layers.events;
    const popup = eventPopup(ev);
    // proud a teplo: jedna značka s ikonou služby (adresy jsou v detailu)
    if (utilOf(ev) !== "voda") {
      const at = ev.centroid || (ev.addresses[0] && [ev.addresses[0].lat, ev.addresses[0].lon]);
      if (at) L.marker(at, { icon: utilIcon(utilOf(ev), planned), zIndexOffset: planned ? 0 : 500, title: `${kindLabel(ev)}: ${eventPlace(ev)}` }).bindPopup(`<strong>${esc(eventPlace(ev))}</strong><br>${popup}`).addTo(target);
      continue;
    }
    for (const poly of ev.polygons) {
      L.polygon(poly, { color, weight: 2, fillOpacity: 0.25 }).bindPopup(popup).addTo(target);
    }
    if (!ev.polygons.length && !ev.addresses.length && ev.centroid) {
      L.circleMarker(ev.centroid, { radius: 6, color, weight: 1, fillOpacity: 0.85 }).bindPopup(popup).addTo(target);
    }
    for (const a of ev.addresses) {
      L.circleMarker([a.lat, a.lon], { radius: 5, color, weight: 1, fillOpacity: 0.85 })
        .bindPopup(`<strong>${esc(a.adresa)}</strong><br>${popup}`)
        .addTo(target);
    }
  }

  for (const t of allTankers()) {
    if (typeof t.lat !== "number") continue;
    L.marker([t.lat, t.lon], { icon: tankerIcon(t.instalovano), zIndexOffset: 1000, title: `${T("Cisterna", "Tanker")}: ${String(t.adresa || "").replace(/^P\d+,\s*/, "")}` })
      .bindPopup(tankerPopup(t))
      .addTo(layers.tankers);
  }

  const nRun = state.data.events.filter((e) => e.kind !== "planovana").length;
  const nPlan = state.data.events.filter((e) => e.kind === "planovana").length;
  const lr = $("#legendRun");
  const lp = $("#legendPlan");
  if (lr) lr.textContent = `${T("Probíhá", "Ongoing")} (${nRun})`;
  if (lp) lp.textContent = `${T("Plánovaná", "Planned")} (${nPlan})`;
  if (state.showPlanned) layers.planned.addTo(map);
  else map.removeLayer(layers.planned);
}

function eventPopup(ev) {
  const label = kindLabel(ev);
  return `${esc(label)}<br>${T("od", "from")} ${esc(ev.kind === "planovana" ? fmtTime(ev.start) : ev.startText === "Zahájeno" ? T("probíhá", "ongoing") : fmtTime(ev.start))}
    ${T("do", "to")} ${esc(fmtTime(ev.end))}${ev.description ? `<br><span class="muted">${esc(ev.description.slice(0, 200))}</span>` : ""}${ev.nzv ? `<br>${T("Náhradní zásobování: ano", "Alternative supply: yes")}` : ""}${ev.clanek ? `<br><a href="${esc(EN ? ev.clanekEn : ev.clanek)}">${T("Podrobnosti", "Details")}</a>` : ""}
    <br><a href="${esc(zdrojUrl(ev.zdroj))}" target="_blank" rel="noopener">${T("Zdroj", "Source")}: ${srcLabel(ev.zdroj)}</a>`;
}

/** Bez uložené adresy ukázat mapu přes všechny hlášené výpadky (celá ČR). */
function fitAll() {
  const pts = (state.data?.events || []).filter((e) => e.centroid && e.kind !== "planovana").map((e) => e.centroid);
  if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 11, animate: false });
}

// druh náhradního zásobování ze zdroje (PVK, VZ) – v angličtině přeložit známé druhy, neznámé nechat v originále
const TANKER_EN = { cisterna: "Tanker", rozvoz: "Mobile tanker round", "hydrantový nástavec": "Hydrant standpipe", vak: "Water bag", "balená voda": "Bottled water", voz: "Tanker" };
function tankerType(t, cap) {
  const raw = String(t.typ || "").trim();
  const v = !raw ? T("Cisterna", "Tanker") : EN ? TANKER_EN[raw.toLowerCase()] || raw : raw;
  return cap ? v : v.charAt(0).toLowerCase() + v.slice(1);
}

function tankerPopup(t) {
  return `<strong>${esc(tankerType(t, true))}</strong> – ${esc(t.adresa)}<br>
    ${t.instalovano ? `${T("Na místě (potvrzeno", "On site (confirmed")} ${esc(t.potvrzeno || "")})` : T("Na cestě – zatím nepotvrzeno", "On the way – not confirmed yet")}<br>
    <span class="muted">${T("Havárie", "Incident")}: ${esc(t.havarie.adresa)}</span><br>
    <a href="${navUrl(t.lat, t.lon)}" target="_blank" rel="noopener">Navigovat</a>`;
}

const KIND = EN
  ? { probiha: "Supply interrupted", zakal: "Cloudy water", nepitna: "Non-drinkable water", planovana: "Planned shutdown" }
  : { probiha: "Přerušení dodávky", zakal: "Zákal vody", nepitna: "Nepitná voda", planovana: "Plánovaná odstávka" };
const KIND_ROW = EN
  ? { probiha: "Supply interrupted", zakal: "Cloudy", nepitna: "Not drinkable", planovana: "Planned shutdown" }
  : { probiha: "Přerušení dodávky", zakal: "Zákal", nepitna: "Nepitná", planovana: "Plánovaná odstávka" };
/** Popisek druhu výpadku: u vody podle mapy vodáren, jinde „Teplo – porucha“. */
function kindLabel(ev) {
  const u = utilOf(ev);
  if (u === "voda") return KIND[ev.kind] || T("Výpadek", "Outage");
  const name = ev.subUtility === "tepla-voda" ? T("Teplá voda", "Hot water") : T(UTIL[u]?.cs || "Služba", UTIL[u]?.en || "Service");
  const k = ev.srcKind === "planovana" ? T("plánovaná odstávka", "planned shutdown") : T("porucha", "fault");
  return `${name} – ${k}`;
}
/** plural(n, "adresa", "adresy", "adres", ["address", "addresses"]) */
const plural = (n, one, few, many, en) => (EN && en ? `${n} ${n === 1 ? en[0] : en[1]}` : `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`);

/** „Dudkova 530, Praha“ -> {street, town}; „Lešetice, 41“ -> {street: null, town: "Lešetice"} */
function splitAddress(a) {
  const [left, right = ""] = String(a).split(/,\s*/);
  if (/^\d+\w*$/.test(right)) return { street: null, town: left };
  if (!right) return { street: null, town: left.replace(/\s+(č\.\s*p\.\s*)?\d+[\w/]*$/, "").trim() || null };
  return { street: left.replace(/\s+\d+\w*$/, ""), town: right || null };
}
function eventPlace(ev) {
  if (ev.place) return EN ? ev.place.replace(/ a další\b/g, " and more") : ev.place;
  const streets = [];
  const towns = [];
  for (const a of ev.addresses) {
    const { street, town } = splitAddress(a.adresa);
    if (street && !streets.includes(street)) streets.push(street);
    if (town && !towns.includes(town)) towns.push(town);
  }
  const st = streets.slice(0, 3).join(", ") + (streets.length > 3 ? T(" a další", " and more") : "");
  const tw = towns.slice(0, 2).join(", ") + (towns.length > 2 ? T(" a další", " and more") : "");
  return [st, tw].filter(Boolean).join(" · ") || T("Místo neuvedeno", "Location not given");
}
function eventWhen(ev) {
  if (ev.kind === "planovana") {
    // stejný den: „30. 11. 8:00–16:00“
    if (ev.start && ev.end && ev.start.slice(0, 10) === ev.end.slice(0, 10) && ev.end.length > 11) return `${fmtTime(ev.start)}–${ev.end.slice(11, 16).replace(/^0/, "")}`;
    return `${fmtTime(ev.start)} – ${ev.end ? fmtTime(ev.end) : "?"}`;
  }
  const start = ev.startText === "Zahájeno" || !ev.start ? T("probíhá", "ongoing") : `${T("od", "since")} ${fmtTime(ev.start)}`;
  const passed = ev.end && ev.end < pragueNow();
  return `${start} · ${ev.end ? (passed ? T(`odhad konce ${fmtTime(ev.end)} uplynul`, `estimated end ${fmtTime(ev.end)} has passed`) : `${T("konec", "end")} ${fmtTime(ev.end)}`) : T("konec zatím neuveden", "end not given yet")}`;
}
function outageRow(ev) {
  const planned = ev.kind === "planovana";
  const n = ev.addressesCount ?? ev.addresses.length;
  const u = utilOf(ev);
  const where = ev.centroid ? ev.centroid.join(",") : "";
  const d = state.home && ev.centroid ? distanceM(state.home, { lat: ev.centroid[0], lon: ev.centroid[1] }) : null;
  return `<li class="row ${planned ? "plan" : "out"}"><span class="badge-ic">${ic(planned && u === "voda" ? "calendar" : UTIL[u]?.icon || "alert")}</span>
    <div class="row-main"><div class="row-kind">${esc(ev.maybe ? `${T("Voda", "Water")} – ${T("možné omezení", "possible disruption")}` : u === "voda" ? `${T("Voda", "Water")} – ${(KIND_ROW[ev.kind] || kindLabel(ev)).toLowerCase()}` : kindLabel(ev))}</div>
    <div class="row-title">${ev.clanek ? `<a href="${esc(EN ? ev.clanekEn : ev.clanek)}">${esc(eventPlace(ev))}</a>` : esc(eventPlace(ev))}</div>
    ${ev.description && (u === "teplo" || !(ev.match?.length || ev.addresses.length)) ? `<div class="row-note meta">${esc(ev.description.length > 140 ? ev.description.slice(0, 137) + "…" : ev.description)}</div>` : ""}<div class="row-when meta">${esc(eventWhen(ev))}${n ? ` · ${plural(n, "adresa", "adresy", "adres", ["address", "addresses"])}` : ""}${d != null ? ` · ${fmtDist(d)} ${T("od vás", "away")}` : ""} · ${esc(srcLabel(ev.zdroj))}</div></div>
    ${where ? `<button class="go" type="button" data-fly="${where}" aria-label="${T("Ukázat na mapě", "Show on map")}">${ic("map")}</button>` : ""}</li>`;
}

const LIST_LIMIT = 12;
function renderOutages() {
  const el = $("#outages");
  if (!state.data) return;
  const utils = [...new Set(state.data.events.map(utilOf))];
  const uf = $("#utilFilter");
  if (uf) {
    uf.hidden = utils.length < 2;
    if (!utils.includes(state.utility)) state.utility = "all";
    uf.innerHTML = ["all", ...Object.keys(UTIL).filter((k) => utils.includes(k))]
      .map((k) => `<button type="button" class="chip" data-util="${k}" aria-pressed="${state.utility === k}">${k === "all" ? T("Vše", "All") : `${ic(UTIL[k].icon)}${T(UTIL[k].cs, UTIL[k].en)}`}</button>`)
      .join("");
  }
  const all = state.utility === "all" ? state.data.events : state.data.events.filter((e) => utilOf(e) === state.utility);
  const now = all.filter((e) => e.kind !== "planovana");
  const planned = all.filter((e) => e.kind === "planovana");
  $("#cNow").textContent = `(${now.length})`;
  $("#cPlan").textContent = `(${planned.length})`;
  for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === state.view));
  let list = state.view === "planned" ? planned : now;
  if (state.home) {
    const dist = (e) => (e.centroid ? distanceM(state.home, { lat: e.centroid[0], lon: e.centroid[1] }) : Infinity);
    list = [...list].sort((a, b) => dist(a) - dist(b));
  } else if (state.view === "planned") {
    list = [...list].sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  }
  if (!list.length) {
    el.innerHTML = `<li class="empty">${state.view === "planned" ? T("Žádné plánované odstávky nejsou ohlášené.", "No planned shutdowns are announced.") : state.utility === "all" ? T("Teď není hlášený žádný výpadek.", "No outage is reported right now.") : T(`Teď není hlášený žádný výpadek ${UTIL[state.utility].gen[0]}.`, `No ${UTIL[state.utility].gen[1]} outage is reported right now.`)}</li>`;
    return;
  }
  const shown = state.showAll ? list : list.slice(0, LIST_LIMIT);
  // plánované bez adresy: nadpisy podle dne („Dnes“, „Zítra“, „středa 2. 12.“)
  const byDay = state.view === "planned" && !state.home;
  let lastDay = null;
  const today = pragueNow().slice(0, 10);
  const tomorrow = new Date(Date.parse(today + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);
  const dayHead = (d) => {
    if (d === today) return T("Dnes", "Today");
    if (d === tomorrow) return T("Zítra", "Tomorrow");
    const dt = new Date(d + "T12:00:00Z");
    DAY_FMT ||= new Intl.DateTimeFormat(EN ? "en-GB" : "cs-CZ", { timeZone: "UTC", weekday: "long", day: "numeric", month: EN ? "short" : "numeric" });
    return DAY_FMT.format(dt);
  };
  el.innerHTML =
    shown
      .map((ev) => {
        const d = (ev.start || "").slice(0, 10);
        const head = byDay && d && d !== lastDay ? `<li class="dayhead">${esc(dayHead(d))}</li>` : "";
        if (byDay && d) lastDay = d;
        return head + outageRow(ev);
      })
      .join("") +
    (list.length > shown.length ? `<li class="more"><button class="btn secondary" type="button" data-show-all>${T(`Zobrazit všech ${list.length}`, `Show all ${list.length}`)}</button></li>` : "");
}

function renderTankers() {
  const el = $("#tankers");
  if (!state.data) return;
  let list = allTankers();
  $("#tankersCard").hidden = !list.length;
  if (!list.length) return;
  if (state.home) {
    for (const t of list) t.dist = typeof t.lat === "number" ? distanceM(state.home, t) : Infinity;
    list = list.sort((a, b) => a.dist - b.dist);
  }
  el.innerHTML = `<ul class="rows">${list
    .map(
      (t) => `<li class="row tank"><span class="badge-ic">${ic("truck")}</span><div class="row-main">
        <div class="row-kind">${t.instalovano ? T("Na místě", "On site") : T("Na cestě", "On the way")} · ${esc(tankerType(t, false))}</div>
        <div class="row-title">${esc(t.adresa.replace(/^P\d+,\s*/, ""))}</div>
        <div class="row-when meta">${state.home && isFinite(t.dist) ? (t.dist <= WALK_MAX_M ? T(`${fmtDist(t.dist)} od vás, asi ${walkMin(t.dist)} min pěšky · `, `${fmtDist(t.dist)} away, about ${walkMin(t.dist)} min walk · `) : T(`${fmtDist(t.dist)} od vás · `, `${fmtDist(t.dist)} away · `)) : ""}${t.havarie.id || t.havarie.castObce ? T("havárie", "incident") + " " : ""}${esc([t.havarie.castObce, t.havarie.adresa].filter(Boolean).join(", "))}</div>
        ${typeof t.lat === "number" ? `<div class="actions"><a href="${navUrl(t.lat, t.lon)}" target="_blank" rel="noopener">${T("Navigovat", "Directions")}</a><a href="#" data-fly="${t.lat},${t.lon}">${T("Na mapě", "On map")}</a></div>` : ""}
      </div></li>`,
    )
    .join("")}</ul>`;
}

/**
 * Zdroj služby na adrese teď nejde (ADR 0046) – karta pak místo „nic nehlášeno“ napíše, že zdroj neodpovídá.
 * zdroj: kód mapy Veolie (PVK, KHP…) nebo klíč dalšího zdroje (data.extra.meta); ČEZ podle odpovědi /api/cez.
 */
function sourceDown(u, x) {
  const d = state.data;
  if (!x || !d) return false;
  if (u === "elektrina" && x.kdo === "ČEZ Distribuce") return Boolean(state.homeCezDown);
  const z = x.zdroj || (state.home && inPrague(state.home) ? { voda: "PVK", elektrina: "pre", plyn: "ppd" }[u] : null);
  if (!z) return false;
  const ev = d.sources?.events;
  if (z === "PVK") return Boolean(ev && (!ev.ok || ev.archived || (ev.failed || []).includes("PVK")) && !d.sources?.havarie?.ok);
  if (/^[A-Z]+$/.test(z)) return Boolean(ev && (!ev.ok || ev.archived || (ev.failed || []).includes(z)));
  return d.extra?.meta?.[z]?.ok === false;
}

/** Řádek „Hlídáme tu: voda (BVK) · elektřina (ČEZ Distribuce) · teplo – v okolí nehlídáme“. */
/** Služby na adrese jako seznam: co je tu teď hlášené, co hlídáme bez hlášení a co nehlídáme. */
function coverageHtml(c, hits = [], part = []) {
  const row = (u) => {
    const x = c[u];
    const name = T(UTIL[u].cs, UTIL[u].en);
    const mine = hits.filter((e) => utilOf(e) === u && !e.maybe);
    const now = mine.find((e) => e.kind !== "planovana");
    const plan = mine.find((e) => e.kind === "planovana");
    let cls = "cov-yes";
    let st = T("nic nehlášeno", "nothing reported");
    if (now) [cls, st] = ["cov-bad", T("výpadek", "outage")];
    else if (plan) [cls, st] = ["cov-plan", `${T("odstávka", "shutdown")} ${eventWhen(plan)}`];
    else if (part.some((e) => utilOf(e) === u)) [cls, st] = ["cov-plan", T("omezení v ulici, dům neověřen", "restriction in the street, house not confirmed")];
    else if (!x) [cls, st] = ["cov-no", T("v okolí nehlídáme", "not tracked here")];
    else if (sourceDown(u, x)) [cls, st] = ["cov-part", T("zdroj teď neodpovídá", "source not responding")];
    else if (x.castecne) [cls, st] = ["cov-part", T("hlídáme jen částečně", "partly tracked")];
    const who = x?.kdo ? `<span class="cov-who">${esc(x.kdo)}</span>` : "";
    return `<li class="${cls}"><span class="cov-ic">${ic(UTIL[u].icon === "drop-off" ? "drop" : UTIL[u].icon)}</span><span class="cov-name">${name}${who}</span><span class="cov-st">${esc(st)}</span></li>`;
  };
  return `<ul class="coverage-list" aria-label="${T("Služby na adrese", "Services at this address")}">${["voda", "elektrina", "teplo", "plyn"].filter((u) => u !== "plyn" || c[u]).map(row).join("")}</ul>`;
}

function renderHavarie() {
  const el = $("#havarie");
  if (!el || !state.data) return; // sekce „Havárie v Praze“ z úvodní stránky odebrána (2. 12.)
  const list = state.data.havarie;
  if (!list.length) {
    el.innerHTML = `<p class="empty">${state.data.sources.havarie?.ok ? T("PVK teď nehlásí žádné havárie.", "PVK reports no incidents right now.") : T("Přehled PVK se nepodařilo načíst.", "Could not load the PVK list.")}</p>`;
    return;
  }
  const item = (h) => {
    const affecting = h.impactsUrl || h.supplyUrl;
    return `<li class="row ${affecting ? "out" : "calm"}"><span class="badge-ic">${ic(affecting ? "drop-off" : "wrench")}</span><div class="row-main">
      <div class="row-kind">${affecting ? T("Omezení dodávky", "Supply affected") : T("Bez omezení dodávky", "No supply impact")}${h.cisterny.length ? ` · ${h.cisterny.length}× ${T("cisterna", "tanker")}` : ""}</div>
      <div class="row-title">${h.udalost ? `<a href="${esc(h.udalost)}">${esc(h.adresa)}</a>` : esc(h.adresa)}</div>
      <div class="row-when meta">${placeLinks(h)}${h.upresneni ? ` · ${esc(h.upresneni)}` : ""}</div></div></li>`;
  };
  const affecting = list.filter((h) => h.impactsUrl || h.supplyUrl).sort((a, b) => (b.cisterny.length > 0) - (a.cisterny.length > 0));
  const other = list.filter((h) => !h.impactsUrl && !h.supplyUrl);
  el.innerHTML =
    (affecting.length ? `<ul class="rows">${affecting.map(item).join("")}</ul>` : `<p class="empty">${T("Žádná havárie teď neomezuje dodávku vody.", "No incident is affecting the water supply right now.")}</p>`) +
    (other.length ? `<details class="more"><summary>${T("Další havárie bez omezení dodávky", "Other incidents without supply impact")} (${other.length})</summary><ul class="rows">${other.map(item).join("")}</ul></details>` : "");
}

function renderMine() {
  const el = $("#mine");
  layers.home.clearLayers();
  if (!state.home) {
    el.hidden = true;
    return;
  }
  const h = state.home;
  L.marker([h.lat, h.lon], { icon: homeIcon, zIndexOffset: 2000, keyboard: false, title: homeLabel(h) }).addTo(layers.home);
  el.hidden = false;
  ensureMineSkeleton(el);
  const head = el.querySelector(".result-head-slot");
  const body = el.querySelector(".mine-status");
  const more = el.querySelector(".mine-more");

  if (!state.data) {
    el.className = "card result s-unknown";
    head.innerHTML = resultHead("info", homeLabel(h), T("Načítám stav…", "Loading status…"));
    return;
  }

  const street = isPoint(h) ? "" : streetOf(h.nazev);
  const exact = [];
  const sameStreet = [];
  const approxHits = new Set(); // shoda jen podle ulice (zdroj neuvádí čísla domů) nebo obce
  for (const ev of state.data.events) {
    if (hitsHome(ev, h) && ev.maybe) sameStreet.push(ev); // jen možné omezení – mezi „v okolí“, ne jako výpadek
    else if (hitsHome(ev, h)) {
      exact.push(ev);
      if (!ev.addresses.length && !(ev.match || []).length && !(ev.points || []).length) approxHits.add(ev);
    }
    else if (street && ev.addresses.some((a) => streetOf(a.adresa) === street && distanceM(h, a) < 1500)) sameStreet.push(ev);
  }
  const isW = (e) => utilOf(e) === "voda";
  const otherHits = exact.filter((e) => !isW(e)).sort((a, b) => (a.kind === "planovana") - (b.kind === "planovana"));
  const running = exact.filter((e) => isW(e) && e.kind !== "planovana");
  const anyRunning = running.length > 0 || otherHits.some((e) => e.kind !== "planovana");
  const runningChanged = state.homeRunning !== anyRunning;
  state.homeRunning = anyRunning;
  const planned = exact.filter((e) => isW(e) && e.kind === "planovana");
  const tankers = allTankers()
    .filter((t) => typeof t.lat === "number")
    .map((t) => ({ ...t, dist: distanceM(h, t) }))
    .sort((a, b) => a.dist - b.dist);
  // cisternu nabídneme jen rozumně blízko (jinak by Brnu radila cisternu v Olomouci)
  const nearest = tankers[0] && tankers[0].dist < (running.length ? TANKER_MAX_M : 1500) ? tankers[0] : null;

  const partHits = state.data.events.filter((e) => !exact.includes(e) && !e.maybe && partStreetHit(e, h)).slice(0, 3);
  let cls = "s-ok";
  let iconName = "check";
  let verdict = T("Žádný výpadek tu teď hlášený není", "No outage is reported here right now");
  let parts = []; // nahoře: fakta a cisterna
  const extra = []; // pod upozorněním: co dělat, stáří dat, sdílení

  if (running.length) {
    const ev = running[0];
    cls = ev.kind === "probiha" ? "s-bad" : "s-warn";
    iconName = ev.kind === "probiha" ? "drop-off" : "alert";
    verdict =
      ev.kind === "zakal"
        ? T("Hlášený zákal vody – voda teče, ale může být zakalená", "Cloudy water reported – water flows but may be cloudy")
        : ev.kind === "nepitna"
          ? T("Hlášená nepitná voda – nepijte ji a nevařte z ní", "Non-drinkable water reported – do not drink or cook with it")
          : T("Tady teď neteče voda", "No water here right now");
    const passed = ev.end && ev.end < pragueNow();
    parts.push(`<div class="facts">
      <div class="fact"><span>${passed ? T("Odhad konce uplynul", "Estimated end passed") : T("Předpokládaný konec", "Estimated end")}</span><b>${esc(ev.end ? fmtTime(ev.end) : T("neuveden", "not given"))}</b></div>
      <div class="fact"><span>${T("Od", "Since")}</span><b>${esc(ev.startText === "Zahájeno" || !ev.start ? T("probíhá", "ongoing") : fmtTime(ev.start))}</b></div>
      <div class="fact"><span>${T("Náhradní voda", "Alternative supply")}</span><b>${ev.nzv ? T("zajištěna", "provided") : T("neuvedena", "not stated")}</b></div></div>`);
    if (passed) parts.push(`<p class="meta">${who(ev) === "PVK" ? T("PVK obnovení dodávky zatím neohlásila.", "PVK has not announced the restoration yet.") : T("Obnovení dodávky zatím ohlášené není.", "Restoration has not been announced yet.")}</p>`);
  } else if (planned.length) {
    const ev = planned[0];
    cls = "s-plan";
    iconName = "calendar";
    verdict = `${T("Plánovaná odstávka", "Planned shutdown")} ${eventWhen(ev)}`;
    parts.push(`<p class="meta">${planned.length > 1 ? `${T("Ohlášené odstávky", "Announced shutdowns")}: ${planned.length}. ` : ""}${T("Natočte si předem vodu do zásoby.", "Store some water in advance.")}</p>`);
  } else if (otherHits.length) {
    const o = otherHits[0];
    const u = UTIL[utilOf(o)] || UTIL.teplo;
    cls = o.kind === "planovana" ? "s-plan" : "s-bad";
    iconName = u.icon;
    verdict =
      o.kind === "planovana"
        ? `${kindLabel(o)} ${eventWhen(o)}`
        : o.subUtility === "tepla-voda"
          ? T("Tady teď neteče teplá voda", "No hot water here right now")
          : utilOf(o) === "elektrina"
            ? T("Tady teď nejde proud", "No power here right now")
            : utilOf(o) === "plyn"
              ? T("Tady teď nejde plyn", "No gas here right now")
              : T("Tady teď netopí teplo", "No heating here right now");
  } else if (partHits.length) {
    // zdroj jmenuje ulici bez čísel domů (PRE parcela, ČEZ ulice bez čísel) – ne „nic hlášeno“, ale ani zásah domu (review 14. 12.)
    const o = partHits[0];
    cls = "s-warn";
    iconName = (UTIL[utilOf(o)] || UTIL.elektrina).icon;
    verdict = `${T("Omezení ve vaší ulici", "Restriction in your street")}${o.kind === "planovana" ? ` ${eventWhen(o)}` : ""} – ${T("dopad na váš dům neověřen", "impact on your house not confirmed")}`;
  } else if (state.data.sources && !state.data.sources.events?.ok && !state.data.sources.havarie?.ok) {
    // mapa vodáren ani přehled PVK se nenačetly: „nic hlášeno“ by bylo zavádějící (review 14. 12., stejně jako API stavDodavky)
    cls = "s-unknown";
    iconName = "info";
    verdict = T("Stav vody teď neověříme – zdroje se nepodařilo načíst", "We can't check the water status right now – sources failed to load");
  } else if (h.pokryti === false) {
    cls = "s-unknown";
    iconName = "info";
    verdict = T("Pro tuto adresu zatím data nemáme", "We have no data for this address yet");
    if (!h.sluzby) parts.push(`<p class="meta">${T("V okolí této adresy zatím žádný zdroj nehlídáme. Další zdroje postupně přidáváme – upozornění si můžete zapnout už teď.", "We do not track any source around this address yet. More sources are coming – you can turn on alerts already.")}</p>`);
  }
  // co na adrese hlídáme a co ne (po službách) – ať „nic nehlášeno“ neznamená „nehlídáme“
  if (anyRunning && (config.push || config.email || config.ntfy) && !loadSubs()[h.nazev]) {
    parts.push(`<button class="btn primary notify-cta" type="button" data-goto-subscribe>${ic("bell")}${running.length ? T("Napište mi, až poteče", "Tell me when water is back") : T("Napište mi, až to půjde", "Tell me when it is back")}</button>`);
  }
  if (h.sluzby) parts.push(coverageHtml(h.sluzby, exact, partHits));

  const approxAll = [...running, ...planned, ...otherHits].filter((e) => approxHits.has(e));
  if (approxAll.length && approxAll.every((e) => !(e.streets || []).length)) {
    parts.push(`<p class="meta">${ic("info")} ${T("Zdroj uvádí jen obec (část obce), ne ulice – výpadek se vás může týkat, rozsah si ověřte v odkazu.", "The source lists only the town (or its part), not streets – the outage may affect you, check the extent via the link.")}</p>`);
  } else if (approxAll.length) {
    parts.push(`<p class="meta">${ic("info")} ${T("Výpadek se týká vaší ulice – zdroj neuvádí čísla domů, rozsah si ověřte v odkazu.", "The outage affects your street – the source lists no house numbers, check the extent via the link.")}</p>`);
  }
  if (otherHits.length) {
    parts.push(`${running.length || planned.length ? `<p class="meta">${T("Na adrese je hlášené i:", "Also reported at this address:")}</p>` : ""}<ul class="rows">${otherHits.map(outageRow).join("")}</ul>`);
  }
  // zdroje bez seznamu adres (SmVaK, VAS…): výpadek do 1,5 km od adresy ukážeme jako „v okolí“
  const nearbyNoAddr = state.data.events
    .filter((e) => !exact.includes(e) && e.centroid && !e.addresses.length && !(e.points || []).length && !(e.match || []).length && !(e.polygons || []).length)
    .map((e) => ({ e, d: distanceM(h, { lat: e.centroid[0], lon: e.centroid[1] }) }))
    .filter((x) => x.d < 1500 && !partStreetHit(x.e, h))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  if (partHits.length) {
    parts.push(`<p class="meta">${ic("info")} ${T("Ve vaší ulici je hlášené omezení jen pro některá místa (zdroj uvádí parcelu nebo ulici bez čísel domů) – jestli se týká i vás, ověřte v odkazu:", "Reported for some places in your street (the source gives a parcel or the street without house numbers) – check via the link whether it affects you:")}</p><ul class="rows">${partHits.map(outageRow).join("")}</ul>`);
  }
  if (nearbyNoAddr.length) {
    parts.push(`<p class="meta">${ic("info")} ${T("V okolí je hlášené (zdroj neuvádí přesné adresy, ověřte si rozsah v odkazu):", "Reported nearby (the source lists no exact addresses – check the extent via the link):")}</p><ul class="rows">${nearbyNoAddr.map((x) => outageRow(x.e)).join("")}</ul>`);
  }
  // další výpadky v téže obci (z dalších zdrojů) -> odkaz na stránku obce
  const townName = String(h.plna || h.nazev || "").split(",").pop().replace(/^\s*\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, "").trim();
  if (townName && !isPoint(h)) {
    // havárie PVK nemají obec vyplněnou – jsou vždy v Praze (jinak karta hlásila 3 výpadky a stránka obce 6)
    const obecOf = (e) => e.obec || (e.zdroj === "PVK" ? "Praha" : "");
    const inTownList = state.data.events.filter((e) => obecOf(e).toLowerCase() === townName.toLowerCase() && !exact.includes(e));
    const nNow = inTownList.filter((e) => e.kind !== "planovana").length;
    const nPlan = inTownList.length - nNow;
    // stejné počítání jako stránka obce: „teď“ zvlášť, plánované zvlášť
    const txt = nNow
      ? T(`V obci ${esc(townName)} ${nNow === 1 ? "je teď hlášen" : nNow < 5 ? "jsou teď hlášeny" : "je teď hlášeno"} ${plural(nNow, "výpadek", "výpadky", "výpadků")}${nPlan ? ` a ${plural(nPlan, "plánovaná odstávka", "plánované odstávky", "plánovaných odstávek")}` : ""}`, `${plural(nNow, "", "", "", ["outage", "outages"])}${nPlan ? ` and ${plural(nPlan, "", "", "", ["planned shutdown", "planned shutdowns"])}` : ""} reported in ${esc(townName)}`)
      : T(`V obci ${esc(townName)} ${nPlan === 1 ? "je ohlášená" : nPlan < 5 ? "jsou ohlášené" : "je ohlášeno"} ${plural(nPlan, "plánovaná odstávka", "plánované odstávky", "plánovaných odstávek")}`, `${plural(nPlan, "", "", "", ["planned shutdown", "planned shutdowns"])} announced in ${esc(townName)}`);
    if (inTownList.length) parts.push(`<p class="meta">${ic("map")} <a href="${EN ? "/en/town/" : "/obec/"}${slugify(townName)}">${txt} →</a></p>`);
  }
  if (!running.length && sameStreet.some((e) => isW(e) && e.kind !== "planovana")) {
    parts.push(`<p class="meta">${ic("alert")} ${T("Ve vaší ulici jsou jiné adresy bez vody.", "Other addresses in your street have no water.")}</p>`);
  }
  if (nearest) {
    parts.push(`<div class="tanker-near">${ic("truck")}<div><strong>${esc(nearest.adresa.replace(/^P\d+,\s*/, ""))}</strong>
      <div class="meta">${T("Cisterna", "Tanker")} ${nearest.instalovano ? T("na místě", "on site") : T("na cestě", "on the way")} · ${fmtDist(nearest.dist)}${nearest.dist <= WALK_MAX_M ? `, ${T("asi", "about")} ${walkMin(nearest.dist)} ${T("min pěšky", "min walk")}` : ""}</div></div>
      <a class="btn secondary" href="${navUrl(nearest.lat, nearest.lon)}" target="_blank" rel="noopener">${T("Navigovat", "Directions")}</a></div>`);
  } else if (running.length) {
    parts.push(
      inPrague(h)
        ? `<p class="meta">${T("PVK zatím neuvádí žádnou cisternu. Dovoz vody pro nemocné či nepohyblivé:", "PVK lists no tanker yet. Water delivery for sick or immobile people:")} <a href="tel:840111112">840 111 112</a>.</p>`
        : `<p class="meta">${T("Náhradní zásobování řeší váš vodárenský provozovatel – kontakt je na faktuře za vodu nebo na", "Alternative supply is handled by your water company – contact details are on your water bill or on the")} <a href="${esc(zdrojUrl(running[0].zdroj))}" target="_blank" rel="noopener">${T("mapě Veolie", "Veolia map")}</a>.</p>`,
    );
  }
  if (running.length) {
    extra.push(`<details class="todo"><summary>${T("Co dělat teď", "What to do now")}</summary><ul class="checklist">
      <li>${nearest ? T("Pitnou vodu berte z cisterny, vezměte si čisté nádoby.", "Get drinking water from the tanker and bring clean containers.") : inPrague(h) ? T("Když PVK přistaví cisternu, uvidíte ji tady i na mapě. Vezměte si čisté nádoby.", "If PVK sends a tanker, you will see it here and on the map. Bring clean containers.") : T("Pro pitnou vodu si připravte čisté nádoby.", "Prepare clean containers for drinking water.")}</li>
      <li>${T("Až voda poteče, nechte ji chvíli odtéct – může být zakalená.", "When the water is back, let it run for a while – it may be cloudy.")}</li>
      ${nearest && inPrague(h) ? `<li>${T("Dovoz vody pro nemocné či nepohyblivé: PVK", "Water delivery for sick or immobile people: PVK")} <a href="tel:840111112">840 111 112</a>.</li>` : ""}
      <li>${T("Zapněte si upozornění níže – dáme vědět, až má voda znovu téct.", "Turn on alerts below – we will tell you when the water should be back.")}</li></ul></details>`);
  } else {
    extra.push(`<details class="todo"><summary>${T("Neteče vám i tak voda?", "Still no water?")}</summary><ul class="checklist">
      <li>${T("Zeptejte se sousedů – když nemají vodu ani oni, jde o poruchu v ulici nebo v domě.", "Ask your neighbours – if they have no water either, the fault is in the street or the building.")}</li>
      <li>${T("Zkontrolujte hlavní uzávěr u vodoměru.", "Check the main valve at the water meter.")}</li>
      <li>${T("V panelovém domě volejte správce (domovní čerpadlo). Jen teplá voda? Správce nebo dodavatel tepla.", "In an apartment block, call the building manager (booster pump). Only hot water? Call the manager or heat supplier.")}</li>
      <li>${inPrague(h) ? `${T("Nahlaste poruchu PVK nonstop:", "Report the fault to PVK (24/7):")} <a href="tel:840111112">840 111 112</a>.` : T("Nahlaste poruchu svému vodárenskému provozovateli – číslo poruchové linky je na faktuře za vodu.", "Report the fault to your water company – the fault line number is on your water bill.")}</li></ul>
      <p class="meta"><a href="${EN ? "/en/no-water-what-to-do" : "/netece-voda-co-delat"}">${T("Celý postup, co dělat, když neteče voda", "Full guide: what to do when there is no water")}</a></p></details>`);
  }
  loadTariff();
  const tariff = tariffBox();
  if (tariff) extra.push(tariff);
  const snap = state.data.sources?.havarie?.snapshot;
  const watched = watchedHtml();
  if (watched) extra.push(watched);
  extra.push(`<div class="section-head"><p class="meta fresh">${
    inPrague(h) && snap
      ? `${T("Přehled PVK k", "PVK list as of")} ${esc(EN ? snap.replace(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/, (_, d, m, y) => fmtTime(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`)) : snap)} · ${T("kontrolujeme každé 2 minuty.", "checked every 2 minutes.")}`
      : T("Zdroje kontrolujeme každých 2–30 minut podle provozovatele.", "We check sources every 2–30 minutes depending on the operator.")
  } ${T("Poruchy uvnitř domu nevidíme.", "We can't see faults inside buildings.")}</p>
    <button class="btn secondary" type="button" data-share-mine>${ic("share")}${T("Sdílet", "Share")}</button></div>`);
  state.shareText = `${homeLabel(h)}: ${verdict} – vypadlo.cz`;
  // plná adresa z RÚIAN (jednoznačná, otevře rovnou kartu), jinak popisek
  state.shareQuery = isPoint(h) ? "" : h.plna || homeLabel(h);

  el.className = `card result ${cls}`;
  head.innerHTML = resultHead(iconName, homeLabel(h), verdict);
  // obnova dat každou minutu nesmí zavřít rozbalené „Co dělat teď“
  const open = [...more.querySelectorAll("details[open] summary")].map((x) => x.textContent);
  const alerts = alertsBox(h);
  if (alerts) parts.unshift(alerts);
  body.innerHTML = parts.join("");
  body.hidden = !parts.length;
  more.innerHTML = extra.join("");
  for (const d of more.querySelectorAll("details")) if (open.includes(d.querySelector("summary")?.textContent)) d.open = true;
  if (runningChanged) renderSubscribe();
}

function resultHead(iconName, addr, verdict) {
  return `<span class="badge-ic">${ic(iconName)}</span><div><div class="addr">${esc(addr)}</div><h2 class="verdict">${esc(verdict)}</h2></div>`;
}

/** Karta adresy má stálou kostru, aby se při obnově dat nepřepsal rozepsaný e-mail. */
function ensureMineSkeleton(el) {
  if (el.querySelector(".mine-status")) return;
  el.innerHTML = `<div class="result-head"><div class="result-head-slot" style="display:contents"></div>
    <button class="close" type="button" title="${T("Zapomenout adresu", "Forget address")}" aria-label="${T("Zapomenout adresu", "Forget address")}">${ic("x")}</button></div>
    <div class="result-body"><div class="mine-status" style="display:grid;gap:14px"></div><div class="subscribe"></div><div class="mine-more" style="display:grid;gap:14px"></div></div>`;
  el.querySelector(".close").onclick = () => {
    state.home = null;
    clearHomeExtra();
    state.homeExtraFor = null;
    saveHome(null);
    el.innerHTML = "";
    renderAll();
  };
  renderSubscribe();
}

function renderStatus() {
  const el = $("#status");
  const live = $("#liveCounts");
  if (!state.data) return;
  const s = state.data.sources;
  const now = state.data.events.filter((e) => e.kind !== "planovana").length;
  const planned = state.data.events.length - now;
  if (live) {
    // teď podle služby: „voda 21 · teplo 1 · proud 0“
    const by = {};
    for (const e of state.data.events) if (e.kind !== "planovana") by[utilOf(e)] = (by[utilOf(e)] || 0) + 1;
    const parts = Object.keys(UTIL)
      .filter((k) => k !== "plyn" || by[k])
      .map((k) => `${ic(UTIL[k].icon)}<strong>${by[k] || 0}</strong> ${T(UTIL[k].cs.toLowerCase(), UTIL[k].en.toLowerCase())}`);
    live.innerHTML = `${T("Teď", "Now")}: ${parts.join(" · ")} · <strong>${planned}</strong> ${T("plánovaných", "planned")}`;
  }
  const problems = [];
  // chyba obnovy dat drží, dokud další načtení neuspěje (review 14. 12.: překreslení ji dřív tiše smazalo)
  if (state.refreshError) problems.push(T(`nová data se nepodařilo načíst (${state.refreshError}), ukazuji poslední dostupná`, `could not load new data (${state.refreshError}), showing the last available`));
  if (!s.havarie?.ok) problems.push(T("přehled PVK se nepodařilo načíst", "could not load the PVK list"));
  else if (s.havarie.stale) problems.push(T("přehled PVK je dočasně neaktuální", "the PVK list is temporarily out of date"));
  if (!s.events?.ok) problems.push(T("mapu výluk se nepodařilo načíst", "could not load the outage map"));
  else if (s.events.stale) problems.push(T("mapa výluk je dočasně neaktuální", "the outage map is temporarily out of date"));
  const ago = Math.round((Date.now() - state.fetchedAt) / 1000);
  el.className = `status ${problems.length ? "warn" : ""}`;
  el.textContent = (problems.length ? `${problems.join(", ")}. ` : "") + `${T("aktualizováno před", "updated")} ${ago < 60 ? `${ago} s` : `${Math.round(ago / 60)} min`}${T("", " ago")}`;
}

function renderAll() {
  renderMap();
  renderMine();
  renderOutages();
  renderTankers();
  renderHavarie();
  renderStatus();
}

/** Když je na adrese výluka a existuje cisterna, ukáže na mapě obojí. */
function fitHomeAndTanker() {
  if (!state.home || !state.data) return false;
  const t = allTankers()
    .filter((x) => typeof x.lat === "number")
    .map((x) => ({ ...x, dist: distanceM(state.home, x) }))
    .sort((a, b) => a.dist - b.dist)[0];
  const affected = state.data.events.some((ev) => ev.kind !== "planovana" && utilOf(ev) === "voda" && hitsHome(ev, state.home));
  if (t && affected && t.dist < TANKER_MAX_M) {
    map.fitBounds(L.latLngBounds([[state.home.lat, state.home.lon], [t.lat, t.lon]]), { padding: [40, 40], maxZoom: 17, animate: false });
    return true;
  }
  return false;
}

// ---------- upozornění ----------
const SUBS_KEY = "pvk-alert:odbery";
/** Adresa k uložení u odběru (pro přepínání mezi hlídanými adresami). */
const homeSnap = (h = state.home) => (h ? { nazev: h.nazev, label: h.label, plna: h.plna, kod: h.kod, lat: h.lat, lon: h.lon, pokryti: h.pokryti, sluzby: h.sluzby } : null);
/** Další hlídané adresy (s uloženou polohou) jako rychlé přepínače. */
function watchedHtml() {
  const others = Object.entries(loadSubs()).filter(([n, v]) => v?.home && typeof v.home.lat === "number" && n !== state.home?.nazev);
  if (!others.length) return "";
  return `<div><p class="meta">${T("Další hlídané adresy", "Other watched addresses")}:</p><div class="chips">${others
    .map(([n, v]) => `<button type="button" class="chip" data-watch="${esc(n)}">${ic("pin")}${esc(homeLabel(v.home))}</button>`)
    .join("")}</div></div>`;
}

function loadSubs() {
  try {
    return JSON.parse(localStorage.getItem(SUBS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}
function saveSubs(v) {
  try {
    localStorage.setItem(SUBS_KEY, JSON.stringify(v));
  } catch {
    /* ignorovat */
  }
}

// Push: o povolení žádáme až po kliknutí na „Upozornit mě“ (nikdy při načtení stránky).
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;

function b64uToBytes(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

function renderSubscribe(message = "") {
  const box = $("#mine .subscribe");
  if (!box || !state.home) return;
  if (box.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return; // rozepsaný e-mail
  const sub = loadSubs()[state.home.nazev];
  const msg = message ? `<p class="msg">${message}</p>` : "";
  const unsub = `<p><button class="btn secondary" data-unsub>${T("Zrušit upozornění", "Turn off alerts")}</button></p>`;

  if (sub && sub.channel === "push") {
    // starší odběr přes prohlížeč – dál funguje, ale nové odběry jsou jen e-mailem (ADR 0028)
    const mail = config.email ? `<p class="note">${T("Upozornění teď posíláme e-mailem – spolehlivě i když web dlouho neotevřete:", "Alerts now go by e-mail – reliably even if you don't open the site for a long time:")}</p><div class="email-form">${emailFormHtml()}</div>` : "";
    box.innerHTML = `<strong>${T("Upozornění v prohlížeči jsou zapnutá", "Browser alerts are on")}</strong>
      <p class="actions-row"><button class="btn secondary" data-unsub>${T("Zrušit upozornění v prohlížeči", "Turn off browser alerts")}</button></p>${mail}${msg}`;
    const form = box.querySelector("form[data-sub-email]");
    if (form) renderTurnstile(form);
    return;
  }
  if (sub && sub.channel === "email") {
    box.innerHTML = `<strong>${sub.pending ? T("Čeká na potvrzení", "Waiting for confirmation") : T("Upozornění zapnutá", "Alerts are on")}</strong>
      <p class="note">${sub.pending ? T(`Klikněte na odkaz v e-mailu, který jsme poslali na ${esc(sub.email)}.`, `Click the link in the e-mail we sent to ${esc(sub.email)}.`) : T(`Zprávy chodí na ${esc(sub.email)}.`, `Messages go to ${esc(sub.email)}.`)}</p>${
        sub.pending ? `<p class="actions-row"><button class="btn secondary" data-sub-confirmed>${T("Už jsem potvrdil(a)", "I have confirmed it")}</button><button class="btn secondary" data-unsub>${T("Zrušit upozornění", "Turn off alerts")}</button></p>` : unsub
      }${msg}`;
    return;
  }
  if (sub && sub.channel === "ntfy") {
    box.innerHTML = `<strong>${T("Upozornění přes ntfy zapnutá", "ntfy alerts are on")}</strong>
      <p class="note">${T("V aplikaci", "In the")} <a href="https://ntfy.sh" target="_blank" rel="noopener">ntfy</a> ${T("přidejte odběr tématu", "app, subscribe to the topic")}
      <code>${esc(sub.topic)}</code>. ${T("Téma nikomu neukazujte.", "Keep the topic private.")}</p>${unsub}${msg}`;
    return;
  }

  // Nové odběry jen e-mailem (ADR 0028): push z webu nenabízíme; stávající push a ntfy odběry výše jdou dál zrušit
  const what = `<p class="note">${T("Pošleme e-mail, když tu začne výpadek vody, proudu nebo tepla, změní se odhad konce, poblíž přijede cisterna nebo je ohlášená odstávka – a večer předem vám ji připomeneme. Odhlásíte se odkazem v každé zprávě.", "We e-mail you when a water, power or heating outage starts here, the estimated end changes, a tanker arrives nearby or a shutdown is announced – with a reminder the evening before. Unsubscribe with the link in any message.")}</p>`;
  const title = state.homeRunning ? T("Dát vědět e-mailem, až to zase půjde", "E-mail me when it's back") : T("Upozornění na výpadky e-mailem", "Outage alerts by e-mail");
  const main = config.email ? `${what}<div class="email-form">${emailFormHtml()}</div>` : `<p class="note">${T("Upozornění teď nejsou dostupná.", "Alerts are not available right now.")}</p>`;
  box.innerHTML = `<strong>${title}</strong>${main}${msg}`;
  const form = box.querySelector("form[data-sub-email]");
  if (form) renderTurnstile(form);
}

function emailFormHtml() {
  return `<form data-sub-email><label for="subEmail" class="visually-hidden">E-mail</label>
      <input id="subEmail" type="email" required placeholder="${T("váš@email.cz", "you@example.com")}" autocomplete="email" />
      <div class="ts-box"></div>
      <button class="btn" type="submit">${ic("bell")}${T("Upozorňovat e-mailem", "Alert me by e-mail")}</button>
      <p class="note">${T('Odesláním souhlasíte se zpracováním e-mailu a adresy pro zasílání upozornění – <a href="/soukromi">podrobnosti</a>.', 'By sending you agree to processing of your e-mail and address for alerts – <a href="/en/privacy">details</a>.')}</p></form>`;
}

async function postSubscribe(payload, h = state.home) {
  const res = await fetch("/api/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, nazev: h.nazev, plna: h.plna, kod: h.kod, lat: h.lat, lon: h.lon, lang: LANG }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function subscribePush() {
  const h = state.home; // adresa v okamžiku klepnutí (uživatel mezitím může přepnout jinam)
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    throw new Error(perm === "denied" ? T("Upozornění jste v prohlížeči zakázali. Povolíte je v nastavení webu.", "You blocked notifications in your browser. Allow them in the site settings.") : T("Bez povolení upozornění posílat nemůžeme.", "We can't send alerts without your permission."));
  }
  let ps = await reg.pushManager.getSubscription();
  if (!ps) {
    try {
      ps = await Promise.race([
        reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(config.vapidPublicKey) }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 20000)),
      ]);
    } catch (err) {
      throw new Error(
        err.message === "timeout"
          ? T("Push služba prohlížeče neodpovídá. Zkuste to prosím za chvíli znovu.", "The browser's push service is not responding. Please try again shortly.")
          : T("Prohlížeč upozornění nezaregistroval. Zkuste to znovu, případně v jiném prohlížeči (Chrome, Firefox, Edge, Safari).", "The browser did not register the alerts. Try again or use another browser (Chrome, Firefox, Edge, Safari)."),
      );
    }
  }
  const data = await postSubscribe({ channel: "push", subscription: ps.toJSON() }, h);
  const subs = loadSubs();
  subs[h.nazev] = { id: data.id, token: data.token, channel: "push", pending: false, home: homeSnap(h) };
  saveSubs(subs);
  return T("Upozornění jsou zapnutá. Teď se neozveme – první zpráva přijde, až se na adrese něco stane.", "Alerts are on. We won't message you now – the first alert comes when something happens at the address.");
}

/** Turnstile u e-mailového formuláře (skript se načte, až když formulář otevřete). */
let turnstileReady = null;
function loadTurnstile() {
  if (!config.turnstileSiteKey) return Promise.resolve(null);
  turnstileReady ||= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve(window.turnstile || null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return turnstileReady;
}
async function renderTurnstile(form) {
  const ts = await loadTurnstile();
  const box = form.querySelector(".ts-box");
  if (!ts || !box || box.dataset.rendered) return;
  box.dataset.rendered = "1";
  ts.render(box, { sitekey: config.turnstileSiteKey, language: LANG, size: "flexible" });
}

async function subscribe(channel, email, turnstile) {
  const h = state.home;
  const data = await postSubscribe({ channel, email, turnstile }, h);
  if (data.alreadyActive) {
    const subs = loadSubs();
    subs[h.nazev] = { id: data.id, token: data.token, channel, email, pending: false, home: homeSnap(h) };
    saveSubs(subs);
    return T("Tahle adresa už je přihlášená.", "This address is already subscribed.");
  }
  const subs = loadSubs();
  subs[h.nazev] = { id: data.id, token: data.token, channel, email, topic: data.topic, pending: Boolean(data.pending), home: homeSnap(h) };
  saveSubs(subs);
  return channel === "email" ? T("Pokud je adresa v pořádku, poslali jsme na ni potvrzovací e-mail. Odběr začne platit po kliknutí na odkaz.", "If the address is valid, we sent a confirmation e-mail to it. Alerts start after you click the link.") : T("Hotovo – do ntfy jsme poslali první zprávu se stavem.", "Done – we sent the first status message to ntfy.");
}

document.addEventListener("submit", async (e) => {
  const form = e.target.closest("[data-sub-email]");
  if (!form) return;
  e.preventDefault();
  const btn = form.querySelector("button");
  btn.disabled = true;
  try {
    const ts = form.querySelector('[name="cf-turnstile-response"]')?.value;
    renderSubscribe(await subscribe("email", form.querySelector("input").value.trim(), ts));
  } catch (err) {
    btn.disabled = false;
    if (window.turnstile) window.turnstile.reset(form.querySelector(".ts-box"));
    renderSubscribe(`${ic("alert")} ${esc(err.message)}`);
  }
});

document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-sub-push]")) {
    const btn = e.target.closest("[data-sub-push]");
    btn.disabled = true;
    btn.textContent = T("Povolte upozornění v okně prohlížeče…", "Allow notifications in the browser prompt…");
    try {
      renderSubscribe(await subscribePush());
      track("alerts_on", { channel: "push" });
    } catch (err) {
      track("alerts_error", { permission: typeof Notification !== "undefined" ? Notification.permission : "unsupported" });
      renderSubscribe(`${ic("alert")} ${esc(err.message)}`);
    }
  }
  if (e.target.closest("[data-test-push]")) {
    const btn = e.target.closest("[data-test-push]");
    const sub = loadSubs()[state.home?.nazev];
    btn.disabled = true;
    try {
      const r = await fetch(`/api/test-push?id=${encodeURIComponent(sub.id)}&token=${encodeURIComponent(sub.token)}`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      renderSubscribe(T("Zkušební upozornění odesláno – mělo by přijít během pár sekund.", "Test alert sent – it should arrive within seconds."));
      track("alerts_test");
    } catch (err) {
      renderSubscribe(`${ic("alert")} ${esc(err.message)}`);
    }
  }
  if (e.target.closest("[data-show-email]")) {
    const f = $("#mine .email-form");
    if (f) {
      f.hidden = false;
      f.innerHTML = emailFormHtml();
      f.querySelector("input").focus();
      renderTurnstile(f.querySelector("form"));
    }
  }
  if (e.target.closest("[data-sub-ntfy]")) {
    e.target.disabled = true;
    try {
      renderSubscribe(await subscribe("ntfy"));
    } catch (err) {
      renderSubscribe(`${ic("alert")} ${esc(err.message)}`);
    }
  }
  if (e.target.closest("[data-unsub]")) {
    const subs = loadSubs();
    const sub = subs[state.home?.nazev];
    if (sub?.id) {
      await fetch(`/api/subscribe?id=${encodeURIComponent(sub.id)}&token=${encodeURIComponent(sub.token)}`, { method: "DELETE" }).catch(() => {});
    }
    delete subs[state.home.nazev];
    saveSubs(subs);
    track("alerts_off");
    renderSubscribe(sub?.id ? T("Upozornění zrušena.", "Alerts turned off.") : T("Odhlásit se můžete odkazem v kterémkoli e-mailu.", "You can unsubscribe with the link in any e-mail."));
  }
});

// potvrzení e-mailu v jiné kartě (stránka /api/confirm přepne stav v localStorage) – hned překreslit
window.addEventListener("storage", (e) => {
  if (e.key !== SUBS_KEY) return;
  renderSubscribe();
  renderMine();
});
// potvrzeno jinde (v mobilu, jiném prohlížeči): id e-mailového odběru prohlížeč nezná, stav ověřit nejde (ADR 0027)
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-sub-confirmed]") || !state.home) return;
  const subs = loadSubs();
  const sub = subs[state.home.nazev];
  if (!sub) return;
  sub.pending = false;
  saveSubs(subs);
  renderSubscribe(T("Pokud jste odkaz v e-mailu potvrdili, upozornění chodí. Jinak vám nic neposíláme.", "If you confirmed the link in the e-mail, alerts are on. Otherwise we send nothing."));
});

/** Jednou po načtení ověří i ostatní hlídané adresy (odhlášení odkazem z e-mailu, zaniklý push). */
async function syncAllSubs() {
  const subs = loadSubs();
  let changed = false;
  await Promise.all(
    Object.entries(subs)
      .filter(([n, v]) => v?.id && n !== state.home?.nazev)
      .map(async ([n, v]) => {
        try {
          const r = await (await fetch(`/api/subscribe?id=${encodeURIComponent(v.id)}&token=${encodeURIComponent(v.token)}`)).json();
          if (!r.active) {
            delete subs[n];
            changed = true;
          }
        } catch {
          /* ignorovat */
        }
      }),
  );
  if (changed) {
    saveSubs(subs);
    renderMine();
  }
}

/** Ověří, že uložené odběry stále platí (např. potvrzení e-mailu proběhlo jinde). */
async function syncSubscription() {
  const subs = loadSubs();
  const sub = state.home && subs[state.home.nazev];
  if (!sub?.id) return;
  try {
    const r = await (await fetch(`/api/subscribe?id=${encodeURIComponent(sub.id)}&token=${encodeURIComponent(sub.token)}`)).json();
    if (!r.active) delete subs[state.home.nazev];
    else {
      sub.pending = !r.confirmed;
      if (!sub.home) sub.home = homeSnap(); // starší odběry: doplnit adresu pro přepínání
    }
    saveSubs(subs);
    renderSubscribe();
  } catch {
    /* ignorovat */
  }
}

fetch("/api/config")
  .then((r) => r.json())
  .then((c) => {
    config = c;
    renderSubscribe();
    syncSubscription();
    syncAllSubs();
  })
  .catch(() => {});

// ---------- data ----------
async function refresh() {
  try {
    const res = await fetch("/api/data?compact=1", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const first = !state.data;
    state.data = ingest(await res.json());
    state.fetchedAt = Date.now();
    state.refreshError = null;
    // výpadky ČEZ v obci adresy obnovit jednou za 5 minut (server je drží 15 min v cache)
    if (state.home && Date.now() - (state.homeExtraAt || 0) > 5 * 60 * 1000) loadHomeExtra(state.home);
    renderAll();
    if (first && !fitHomeAndTanker() && !state.home) fitAll();
  } catch (err) {
    state.refreshError = String(err.message || err).slice(0, 40);
    const el = $("#status");
    if (state.data) return renderStatus(); // poslední data + trvalé varování se stářím
    el.className = "status warn";
    el.textContent = T(`Data se nepodařilo načíst (${err.message}). Zkusím to znovu za minutu.`, `Could not load data (${err.message}). Retrying in a minute.`);
  }
}

// ---------- hledání ----------
const input = $("#q");
const suggest = $("#suggest");
let searchTimer = null;
let searchSeq = 0;
let results = [];
let active = -1;

function closeSuggest() {
  suggest.hidden = true;
  active = -1;
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
}

/** Výsledek našeptávače: z RÚIAN přijde jen kód – souřadnice a název pro párování doplní /api/address. */
async function choose(a) {
  input.blur();
  closeSuggest();
  if (a.key && typeof a.lat !== "number") {
    input.value = a.nazev;
    try {
      const r = await fetch(`/api/address?key=${encodeURIComponent(a.key)}&text=${encodeURIComponent(a.nazev)}`);
      if (!r.ok) throw new Error();
      a = await r.json();
    } catch {
      const el = $("#status");
      el.className = "status warn";
      el.textContent = T("Adresu se nepodařilo načíst, zkuste to prosím znovu.", "Could not load the address, please try again.");
      return;
    }
  }
  $("#mine").innerHTML = "";
  state.home = { nazev: a.nazev, label: a.label || a.nazev, plna: a.plna, kod: a.kod || null, lat: a.lat, lon: a.lon, pokryti: a.pokryti !== false, sluzby: a.sluzby || null };
  saveHome(state.home);
  input.value = homeLabel(state.home);
  renderAll();
  track("address_select", { covered: state.home.pokryti, outage_now: Boolean(state.homeRunning) });
  loadHomeExtra(state.home);
  if (!fitHomeAndTanker()) map.setView([a.lat, a.lon], 16);
  $("#mine").scrollIntoView({ behavior: "smooth", block: "start" });
}

input.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const q = input.value.trim();
  if (q.length < 3) {
    closeSuggest();
    return;
  }
  searchTimer = setTimeout(async () => {
    const seq = ++searchSeq;
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (seq !== searchSeq) return;
      results = data.results || [];
      active = -1;
      if (!results.length && !data.nedostupne) track("address_not_found");
      suggest.innerHTML = results.length
        ? results.map((a, i) => `<li role="option" id="sg${i}" aria-selected="false" data-i="${i}">${ic("pin")}<span>${esc(a.nazev.replace(/, Praha$/, ""))}</span></li>`).join("")
        : data.nedostupne
          ? `<li class="muted">${T("Hledání adres (ČÚZK) teď neodpovídá – zkuste to za chvíli, nebo použijte svou polohu", "Address search (ČÚZK) is not responding – try again shortly or use your location")}</li>`
          : `<li class="muted">${T("Nic nenalezeno – zkuste „Ulice číslo, obec“", "Nothing found – try “Street number, town”")}</li>`;
      suggest.hidden = false;
      input.setAttribute("aria-expanded", "true");
    } catch {
      /* ignorovat */
    }
  }, 250);
});

input.addEventListener("keydown", (e) => {
  if (suggest.hidden || !results.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    active = (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
    [...suggest.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === active)));
    input.setAttribute("aria-activedescendant", `sg${active}`);
  } else if (e.key === "Enter") {
    e.preventDefault();
    choose(results[active >= 0 ? active : 0]);
  } else if (e.key === "Escape") {
    closeSuggest();
  }
});

suggest.addEventListener("mousedown", (e) => {
  const li = e.target.closest("li[data-i]");
  if (li) {
    e.preventDefault();
    choose(results[Number(li.dataset.i)]);
  }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search")) closeSuggest();
});

/** Poloha: jen po kliknutí. Najdeme nejbližší adresu, aby šlo hlídat konkrétní dům. */
function locate() {
  if (!navigator.geolocation) return;
  const el = $("#status");
  el.className = "status muted";
  el.textContent = T("Zjišťuji polohu…", "Finding your location…");
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      let home = { nazev: "Moje poloha", lat, lon };
      try {
        const r = await (await fetch(`/api/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`)).json();
        if (r.adresa) home = { nazev: r.adresa.nazev, label: r.adresa.label, plna: r.adresa.plna, kod: r.adresa.kod || null, lat: r.adresa.lat, lon: r.adresa.lon };
      } catch {
        /* zůstane „Moje poloha“ */
      }
      $("#mine").innerHTML = "";
      state.home = home;
      saveHome(home);
      track("locate_me", { address_found: home.nazev !== "Moje poloha" });
      input.value = home.nazev === "Moje poloha" ? "" : homeLabel(home);
      map.setView([home.lat, home.lon], 16);
      renderAll();
      loadHomeExtra(home);
      renderStatus();
    },
    (err) => {
      track("locate_me_error", { code: err.code });
      el.className = "status warn";
      el.textContent =
        err.code === 1
          ? T("Přístup k poloze je zakázaný – povolte ho v nastavení webu, nebo zadejte adresu.", "Location access is blocked – allow it in the site settings or enter your address.")
          : T("Polohu se nepodařilo zjistit – zadejte prosím adresu.", "Could not get your location – please enter your address.");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
  );
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-locate]")) locate();
  const v = e.target.closest("[data-view]");
  if (v) {
    state.view = v.dataset.view;
    track("list_view", { view: state.view });
    state.showAll = false;
    if (state.view === "planned" && !state.showPlanned) {
      state.showPlanned = true;
      state.autoPlanned = true; // zapnuto přepnutím na „Plánované“ – při návratu na „Teď“ zase vypneme
      $("#showPlanned").checked = true;
      renderMap();
    } else if (state.view !== "planned" && state.autoPlanned) {
      state.showPlanned = false;
      state.autoPlanned = false;
      $("#showPlanned").checked = false;
      renderMap();
    }
    renderOutages();
  }
  const w = e.target.closest("[data-watch]");
  if (w) {
    const h = loadSubs()[w.dataset.watch]?.home;
    if (h) {
      state.home = h;
      saveHome(h);
      input.value = homeLabel(h);
      map.setView([h.lat, h.lon], 16);
      renderAll();
      loadHomeExtra(h);
      renderSubscribe();
      syncSubscription();
      $("#mine").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  const uc = e.target.closest("[data-util]");
  if (uc) {
    state.utility = uc.dataset.util;
    track("utility_filter", { utility: state.utility });
    state.showAll = false;
    renderOutages();
    renderMap();
  }
  if (e.target.closest("[data-show-all]")) {
    state.showAll = true;
    renderOutages();
  }
});

$("#showPlanned").addEventListener("change", (e) => {
  state.showPlanned = e.target.checked;
  state.autoPlanned = false;
  renderMap();
});

document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-fly]");
  if (!a) return;
  e.preventDefault();
  const [lat, lon] = a.dataset.fly.split(",").map(Number);
  track("map_fly");
  map.setView([lat, lon], 17);
  $("#map").scrollIntoView({ behavior: "smooth", block: "center" });
});

document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-goto-subscribe]")) return;
  const box = $("#mine .subscribe");
  box?.scrollIntoView({ behavior: "smooth", block: "center" });
  box?.querySelector("input, button")?.focus({ preventScroll: true });
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-share-mine]");
  if (!b) return;
  const url = location.origin + HOME + (state.shareQuery ? `?q=${encodeURIComponent(state.shareQuery)}` : "");
  track("share", { method: navigator.share ? "native" : "clipboard" });
  if (navigator.share) navigator.share({ title: document.title, text: state.shareText || "", url }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(`${state.shareText || ""} ${url}`).then(() => (b.textContent = T("Zkopírováno", "Copied")));
});

/** ?q=Ulice číslo (formuláře na stránkách městských částí): přesná shoda se rovnou vybere, jinak našeptávač. */
async function searchFromUrl() {
  const q = new URLSearchParams(location.search).get("q");
  if (!q) return;
  input.value = q;
  try {
    let data = await (await fetch(`/api/search?q=${encodeURIComponent(q)}`)).json();
    // „Velichovská 3150/1a, 15500 Praha 13“: RÚIAN vede Prahu 5 – zkusíme jen ulici a číslo
    if (!(data.results || []).length && q.includes(",")) data = await (await fetch(`/api/search?q=${encodeURIComponent(q.split(",")[0].trim())}`)).json();
    results = data.results || [];
    const norm = (x) => x.toLowerCase().replace(/, praha$/, "").replace(/\s+/g, " ").trim();
    // „Dykova 4, Praha“: první návrh se stejnou ulicí a číslem (č. o. nebo č. p.) bereme jako shodu
    const [qs, qn] = [streetOf(q).toLowerCase(), (/\s(\d+[a-zA-Z]?)\s*(?:,|$)/.exec(q) || [])[1]];
    const first = results[0];
    // jen s obcí v dotazu („Dykova 4, Praha“) – samotná ulice s číslem je v Česku nejednoznačná
    const qTown = q.includes(",") ? townOf({ nazev: q }) : "";
    const sameHouseNo = first && qn && qTown && townOf({ nazev: first.nazev }).startsWith(qTown) && streetOf(first.nazev).toLowerCase() === qs && [cpOf(first.nazev), coOf(first.nazev)].includes(qn.toLowerCase());
    const exact = results.find((a) => norm(a.nazev) === norm(q)) || (results.length === 1 || sameHouseNo ? first : null);
    if (exact) return choose(exact);
    input.dispatchEvent(new Event("input"));
    input.focus();
  } catch {
    /* ignorovat */
  }
}

// ---------- start ----------
if (state.home) {
  input.value = homeLabel(state.home);
  map.setView([state.home.lat, state.home.lon], 16);
  loadHomeExtra(state.home);
}
// data vložená serverem (JSON v <script type="application/json">)
try {
  const el = document.getElementById("initial-data");
  if (el) window.__INITIAL_DATA__ = JSON.parse(el.textContent);
} catch {
  /* stáhneme je */
}
if (window.__INITIAL_DATA__) {
  // data vložená serverem do HTML – mapa a stav adresy hned bez dalšího požadavku
  state.data = ingest(window.__INITIAL_DATA__);
  // data mohou být z cache serveru (až pár minut stará) – stáří bereme ze zdrojů
  const ages = Object.values(state.data.sources || {}).map((x) => x.ageS || 0);
  state.fetchedAt = Date.now() - Math.max(0, ...ages) * 1000;
  renderAll();
  if (!fitHomeAndTanker() && !state.home) fitAll();
  // data ze zálohy nebo starší než minuta -> hned obnovit
  if (Date.now() - state.fetchedAt > REFRESH_MS) refresh();
} else {
  renderMine();
  refresh();
}
searchFromUrl();
setInterval(refresh, REFRESH_MS);
setInterval(renderStatus, 10_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - state.fetchedAt > REFRESH_MS) refresh();
});
