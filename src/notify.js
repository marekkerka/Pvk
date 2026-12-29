// Odběr upozornění pro jednu adresu a jejich rozesílání: web push (hlavní kanál),
// e-mail (Resend) nebo ntfy.sh. Odběry a stavy jsou v D1 (store.js):
//   odbery – {id, token, channel, confirmed, nazev, lat, lon, origin, subscription?, email?, topic?}  (mění API)
//   stavy  – {[id]: stav z computeState()}                                                       (mění cron)

import { alertEmail, sendEmail, subEmail } from "./email.js";
import { hmac } from "./crypto.js";
import { sendPush } from "./webpush.js";
import { storeFor } from "./store.js";
import { veoliaKey, pragueNow, ZDROJE, EXTRA_WFS } from "./wfs.js";

export const TANKER_RADIUS_M = 1500;
export const MAX_SUBS = 20000;
/**
 * Verze tvaru uloženého stavu. Odběr se starší verzí stavu dostane nový výchozí stav bez zpráv
 * (jinak by změna klíčů vypadala jako nové výluky). 2 = klíč výluk Veolie podle hlášenky (veoliaKey).
 */
export const STATE_V = 2;
const NTFY = "https://ntfy.sh/";

// hrubý obdélník Česka (odběry z celé ČR)
const BBOX = { minLat: 48.5, maxLat: 51.1, minLon: 12.0, maxLon: 18.9 };

export function inCzechia(lat, lon) {
  return lat >= BBOX.minLat && lat <= BBOX.maxLat && lon >= BBOX.minLon && lon <= BBOX.maxLon;
}

export function distanceM(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function fmtDist(m) {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

export function fmtTime(iso) {
  if (!iso) return "neuvedeno";
  const [d, t] = iso.split("T");
  const [, mo, da] = d.split("-");
  return `${Number(da)}. ${Number(mo)}.${t && t !== "00:00" ? ` ${t}` : ""}`;
}

/** „2026-11-26T15:00“ -> „26 Nov 15:00“ */
function fmtTimeEn(iso) {
  if (!iso) return "not given";
  const [d, t] = iso.split("T");
  const [y, mo, da] = d.split("-").map(Number);
  const mon = new Date(Date.UTC(y, mo - 1, da)).toLocaleDateString("en-GB", { timeZone: "UTC", month: "short" });
  return `${da} ${mon}${t && t !== "00:00" ? ` ${t}` : ""}`;
}
const fmtT = (lang, iso) => (lang === "en" ? fmtTimeEn(iso) : fmtTime(iso));

/** Texty podle druhu události (zákal a nepitná voda nejsou výpadek dodávky). */
const KIND_TEXT = {
  probiha: { title: "🚱 Bez vody", what: "přerušení dodávky vody", en: { title: "🚱 No water", what: "a water supply interruption" } },
  zakal: { title: "⚠️ Zakalená voda", what: "zákal vody (voda teče, ale může být zakalená)", en: { title: "⚠️ Cloudy water", what: "cloudy water (it flows but may be cloudy)" } },
  nepitna: { title: "⚠️ Nepitná voda", what: "nepitnou vodu (nepoužívejte ji k pití ani vaření)", en: { title: "⚠️ Non-drinkable water", what: "non-drinkable water (do not drink or cook with it)" } },
};
const kindText = (kind, lang) => {
  const k = KIND_TEXT[kind] || KIND_TEXT.probiha;
  return lang === "en" ? k.en : k;
};

/** Ostatní služby: titulky a tvary slov. */
const UTIL_TEXT = {
  teplo: { off: "🔥 Bez tepla", back: "✅ Teplo by mělo být zpět", gen: "tepla", en: { off: "🔥 No heating", back: "✅ Heating should be back", noun: "heating" } },
  "tepla-voda": { off: "🚿 Bez teplé vody", back: "✅ Teplá voda by měla téct", gen: "teplé vody", en: { off: "🚿 No hot water", back: "✅ Hot water should be back", noun: "hot water" } },
  elektrina: { off: "⚡ Bez proudu", back: "✅ Proud by měl být zpět", gen: "elektřiny", en: { off: "⚡ Power outage", back: "✅ Power should be back", noun: "power" } },
  plyn: { off: "🔥 Bez plynu", back: "✅ Plyn by měl být zpět", gen: "plynu", en: { off: "🔥 No gas", back: "✅ Gas should be back", noun: "gas" } },
};

/** Konec výluky do věty: „konec 26. 11. 15:00“ / „konec zatím neuvedený“. */
const endText = (iso, lang = "cs") => (iso ? fmtT(lang, iso) : lang === "en" ? "not given yet" : "zatím neuvedený");

/** Věta o přesnosti shody: jen ulice, nebo jen obec (zdroj neuvádí ulice). */
const approxText = (approx, L) =>
  approx === "town"
    ? L(" Zdroj uvádí jen obec (část obce), ne ulice – může se vás týkat, rozsah si ověřte u vodárny.", " The source lists only the town (or its part), not streets – it may affect you, check the extent with the water company.")
    : approx
      ? L(" Týká se vaší ulice (zdroj neuvádí čísla domů).", " It affects your street (the source lists no house numbers).")
      : "";

const cleanAddr = (s) => String(s || "").replace(/^P\d+,\s*/, "");

function randomString(len) {
  const alphabet = "abcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

export function newSubscription({ nazev, plna = null, kod = null, lat, lon, origin, channel = "push", email = null, subscription = null, lang = "cs" }) {
  return {
    lang: lang === "en" ? "en" : "cs",
    id: randomString(12),
    token: randomString(24),
    channel,
    email: channel === "email" ? email : null,
    topic: channel === "ntfy" ? `vypadlo-${randomString(20)}` : null,
    subscription: channel === "push" ? subscription : null,
    // push povolil uživatel v prohlížeči, ntfy téma zná jen on; e-mail se potvrzuje (double opt-in)
    confirmed: channel !== "email",
    nazev,
    plna,
    kod,
    lat,
    lon,
    origin,
    created: new Date().toISOString(),
  };
}

/** Starší odkaz s tokenem (jen odběry s čitelně uloženým tokenem). */
export function unsubscribeUrl(sub) {
  return `${sub.origin}/api/unsubscribe?id=${sub.id}&token=${sub.token}`;
}

/** Odkaz na odhlášení podepsaný UNSUB_KEY – v D1 není nic, z čeho by šel sestavit (ADR 0027). */
export async function unsubscribeLink(env, sub) {
  if (env.UNSUB_KEY) return `${sub.origin}/api/unsubscribe?id=${sub.id}&sig=${await hmac(env.UNSUB_KEY, `unsub:${sub.id}`)}`;
  return String(sub.token || "").startsWith("h:") ? `${sub.origin}/` : unsubscribeUrl(sub);
}

/** Pošle zprávu odběrateli. Vrací {gone: true}, když odběr u push služby zanikl. */
export async function sendNotification(env, sub, msg) {
  if (sub.channel === "push") {
    const url = msg.lat
      ? `https://www.google.com/maps/dir/?api=1&destination=${msg.lat},${msg.lon}&travelmode=walking`
      : `${sub.origin || ""}${sub.lang === "en" ? "/en/" : "/"}`;
    // tag: zpráva stejného druhu nahradí starší (nový odhad konce); cisterny mají vlastní (dvě nové se nepřepíší)
    const tag = `${sub.id}-${msg.tags?.[0] || "info"}${msg.key ? `-${msg.key}` : ""}`;
    return sendPush(env, sub.subscription, { title: msg.title, body: msg.message, url, tag, lang: sub.lang === "en" ? "en" : "cs" }, { urgency: msg.priority >= 4 ? "high" : "normal" });
  }
  if (sub.channel === "email") {
    const link = await unsubscribeLink(env, sub);
    const mail = alertEmail({ msg, unsubscribeUrl: link, siteUrl: sub.origin });
    try {
      await sendEmail(env, { to: await subEmail(env, sub), ...mail, unsubscribeUrl: link });
    } catch (err) {
      if (err.gone) return { gone: true }; // adresa potlačená (odraz, stížnost) – odběr smazat (ADR 0027)
      throw err;
    }
    return;
  }
  return sendNtfy(sub, msg);
}

const WHO = { "veolia-scv": "1. SčV", vakjno: "VAK Jablonné", tsdb: "TSDB", tkopr: "TEPLO Kopřivnice", mbpk: "MěBP Kralupy", cenergy: "C-Energy", tot: "Teplárna Otrokovice", chevak: "CHEVAK", vaknb: "VaK Nymburk", vschrudim: "VS Chrudim", vhos: "VHOS", aquaservis: "AQUA SERVIS", tprerov: "Teplo Přerov", thmu: "THMÚ", vhskh: "VHS Vrchlice-Maleč", scvoda: "Středočeská voda", mevakdk: "MěVaK Dvůr Králové", pelhr: "Pelhřimovská vodárenská", vaktu: "VaK Trutnov", vakjes: "VaK Jesenicka", aquaconsult: "Aquaconsult", desky: "úřední deska obce", cezlds: "ČEZ ESCO", sateza: "SATEZA", tts: "TTS energo", epribram: "Energo Příbram", "veolia-svas": "Středočeské vodárny", "veolia-vz": "Vodárna Zlín", "veolia-movo": "Středomoravská vodárenská", jkot: "Jihlavské kotelny", ppd: "PPD", vakbr: "VaK Bruntál", egd: "EG.D", vakhod: "VaK Hodonín", distep: "DISTEP", etas: "Energetika Třinec", cezd: "ČEZ Distribuce", vodakva: "VODAKVA", vakhb: "VaK Havlíčkův Brod", vakbv: "VaK Břeclav", vakpce: "VAK Pardubice", spvs: "ŠPVS", vakkm: "VaK Kroměříž", vakmb: "VaK Mladá Boleslav", cevak: "ČEVAK", vakberoun: "VAK Beroun", energiekolin: "Energie AG Kolín", svkuh: "SVK Uherské Hradiště", PVK: "PVK", pvk: "PVK", bvk: "BVK", ovak: "OVAK", vas: "VAS", smvak: "SmVaK", pltep: "Plzeňská teplárenská", eop: "EOP", thhk: "THHK", tb: "Teplárny Brno", khp: "KHP", cezt: "ČEZ Teplárenská", vakvyskov: "VaK Vyškov", vakrk: "VaK Rychnov", vakna: "VaK Náchod", vakprerov: "VaK Přerov", SCVK: "SčVK", VP: "Vodárna Plzeň", pre: "PRE", ptas: "Pražská teplárenská", vecr: "Veolia Energie", SCV: "1. SčV", SVAS: "Středočeské vodárny", VZ: "Vodárna Zlín", VODASOK: "VODA Sokolov", PRIBRAM: "Vodárna Příbram", VOSROK: "VOS Rokycany", RAVOS: "RAVOS", MOVO: "Moravská vodárenská", KHP: "KHP" };
/** Kdo výpadek hlásí (do vět): „PVK“, „BVK“…, jinak obecně „vodárna“. */
export const who = (zdroj, lang = "cs") => (!zdroj ? "PVK" : WHO[zdroj] || (lang === "en" ? "The water company" : "Vodárna"));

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
  if (o.utility !== "voda" || !o.obec || (o.streets || []).length || (o.addresses || []).length || typeof o.lat !== "number") return false;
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
  if (!k) {
    const plna = String(sub.plna || sub.nazev || "").toLowerCase(); // bez plné adresy aspoň „Ulice č, Obec“
    k = { street: normStreet(streetOf(sub.nazev)), town: plna.split(",").pop().replace(/^\s*\d{3}\s?\d{2}\s*/, "").replace(/\s+\d+$/, "").trim(), plna };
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
  if (point) return false;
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

export function hitsAddress(ev, sub) {
  const here = { lat: sub.lat, lon: sub.lon };
  // body bez textové adresy (ev.points) jen podle vzdálenosti
  if (!sub.nazev || sub.nazev === "Moje poloha") return ev.addresses.some((a) => distanceM(here, a) < 40) || (ev.points || []).some((p) => distanceM(here, p) < 40);
  return ev.addresses.some((a) => a.adresa === sub.nazev || distanceM(here, a) < 12 || sameVeoliaHouse(a, sub)) || (ev.points || []).some((p) => distanceM(here, p) < 12);
}

/** Stav jedné adresy vůči aktuálním datům. */
// Předvýběr podle oblasti: obdélník kolem adres každého výpadku (počítá se jednou za běh pro data),
// odběr mimo obdélník + rezervu se vůbec neporovnává s jednotlivými adresami.
const BOXES = new WeakMap();
function boxOf(points, margin) {
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const p of points) {
    if (typeof p.lat !== "number" || typeof p.lon !== "number") continue;
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }
  return minLat === Infinity ? null : [minLat - margin, maxLat + margin, minLon - margin * 1.5, maxLon + margin * 1.5];
}
function prepared(data) {
  let p = BOXES.get(data);
  if (!p) {
    // voda z mapy Veolie: shoda do 40 m -> rezerva ~1 km
    const events = (data.events || []).map((ev) => ({ ev, box: boxOf([...(ev.addresses || []), ...(ev.points || [])], 0.01) }));
    // další zdroje: s adresami bez polohy nebo jen podle ulice (okruh až 12 km) -> rezerva ~15 km; bez polohy vždy
    const extra = (data.extra?.outages || []).map((o) => {
      const pts = [...(o.addresses || []), { lat: o.lat, lon: o.lon }];
      const allCoords = (o.addresses || []).length > 0 && o.addresses.every((a) => typeof a.lat === "number");
      return { o, box: boxOf(pts, allCoords ? 0.01 : 0.14) };
    });
    p = { events, extra };
    BOXES.set(data, p);
  }
  return p;
}
const inBox = (b, here) => !b || (here.lat >= b[0] && here.lat <= b[1] && here.lon >= b[2] && here.lon <= b[3]);

export function computeState(sub, data) {
  const here = { lat: sub.lat, lon: sub.lon };
  const prep = prepared(data);

  let running = null;
  const planned = [];
  for (const { ev, box } of prep.events) {
    if (!box || !inBox(box, here)) continue;
    if (!hitsAddress(ev, sub)) continue;
    // ID události na mapě Veolie se při přegenerování mění, hlášenka ne
    const id = veoliaKey(ev);
    if (ev.kind === "planovana") planned.push({ id, start: ev.start, end: ev.end, zdroj: ev.zdroj });
    else if (!running) running = { id, end: ev.end, nzv: ev.nzv, kind: ev.kind, zdroj: ev.zdroj };
  }

  const tankers = [];
  for (const h of data.havarie || []) {
    for (const c of h.cisterny || []) {
      if (typeof c.lat !== "number") continue;
      const dist = distanceM(here, c);
      if (dist > TANKER_RADIUS_M) continue;
      tankers.push({ key: cleanAddr(c.adresa), adresa: cleanAddr(c.adresa), typ: c.typ, instalovano: !!c.instalovano, dist: Math.round(dist), lat: c.lat, lon: c.lon });
    }
  }
  for (const c of data.extra?.tankers || []) {
    if (typeof c.lat !== "number") continue;
    const dist = distanceM(here, c);
    if (dist <= TANKER_RADIUS_M) tankers.push({ key: c.id || cleanAddr(c.adresa), adresa: cleanAddr(c.adresa), typ: c.typ, instalovano: !!c.instalovano, dist: Math.round(dist), lat: c.lat, lon: c.lon });
  }
  tankers.sort((a, b) => a.dist - b.dist);

  // další zdroje: vodárny s vlastním zdrojem doplní vodu, ostatní služby zvlášť podle uid
  const util = {};
  for (const { o, box } of prep.extra) {
    if (!inBox(box, here)) continue;
    if (o.maybe) continue; // možné omezení („může dojít“, nižší tlak) – na webu ano, upozornění ne
    if (!hitsOutage(o, sub)) continue;
    // jen podle ulice (zdroj neuvádí čísla domů), nebo jen podle obce („town“)
    const approx = (o.addresses || []).length ? undefined : (o.streets || []).length ? true : "town";
    if (o.utility === "voda") {
      if (o.status === "planovana") planned.push({ id: o.uid, start: o.start, end: o.endEst, zdroj: o.provider, approx });
      else if (!running) running = { id: o.uid, end: o.endEst, nzv: Boolean(o.relief?.nahradniZasobovani), kind: "probiha", zdroj: o.provider, approx };
      continue;
    }
    util[utilKey(o.uid)] = { u: o.subUtility === "tepla-voda" ? "tepla-voda" : o.utility, status: o.status, start: o.start, end: o.endEst, zdroj: o.provider, ...(approx ? { approx } : {}) };
  }

  return { v: STATE_V, running, planned, tankers, util };
}

/**
 * Zdroj vody, který se v tomto běhu nenačetl (data.sources.events.failed, např. SčVK), nesmí
 * „ukončit“ výpadek ani znovu ohlásit plánovanou výluku: jeho část stavu převezmeme z minula.
 */
export function carryOver(prev, cur, failed) {
  if (!failed?.size || !prev) return cur;
  const z = (x) => x.zdroj || "PVK";
  if (prev.running && !cur.running && failed.has(z(prev.running))) cur.running = prev.running;
  const have = new Set(cur.planned.map((p) => p.id));
  for (const p of prev.planned || []) if (failed.has(z(p)) && !have.has(p.id)) cur.planned.push(p);
  return cur;
}

function tankerLine(t, lang = "cs") {
  return lang === "en" ? `${t.adresa} (${t.instalovano ? "on site" : "on the way"}, ${fmtDist(t.dist).replace(",", ".")})` : `${t.adresa} (${t.instalovano ? "na místě" : "na cestě"}, ${fmtDist(t.dist)})`;
}

/**
 * Klíč výpadku v uloženém stavu odběru. Odstávka ČEZ může přijít nejdřív z úřední desky
 * (`cezdesky:<číslo>:<obec>`) a později z bezstavy.cz (`cez:<číslo>:<kód obce>`) – je to tatáž
 * odstávka, klíč podle čísla oznámení zabrání druhému upozornění.
 */
export function utilKey(uid) {
  const m = /^(?:cez|cezdesky):(\d+):/.exec(String(uid || ""));
  return m ? `cezd:${m[1]}` : uid;
}
const byUtilKey = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [utilKey(k), v]));

/** Zprávy o teple, elektřině a plynu (podle uid výpadku). */
function utilMessages(sub, prev, cur, name, en) {
  const msgs = [];
  if (!prev.util) return msgs; // první běh s touto funkcí: jen si zapamatovat stav
  const L = (cs, e) => (en ? e : cs);
  // přejmenovaný výpadek (nové uid, stejný zdroj, služba a začátek) není „obnoveno“ + „nový výpadek“
  prev = { ...prev, util: { ...prev.util } };
  for (const [id, o] of Object.entries(cur.util || {})) {
    if (prev.util[id] || !o.start) continue;
    const cand = Object.entries(prev.util).filter(([pid, p]) => !cur.util[pid] && p.zdroj === o.zdroj && p.u === o.u && p.start === o.start);
    if (cand.length !== 1) continue;
    prev.util[id] = cand[0][1];
    delete prev.util[cand[0][0]];
  }
  for (const [id, o] of Object.entries(cur.util || {})) {
    const p = prev.util[id];
    const t = UTIL_TEXT[o.u] || UTIL_TEXT.elektrina;
    const w = who(o.zdroj, en ? "en" : "cs");
    if (o.status === "planovana") {
      if (!p)
        msgs.push({
          title: `📅 ${L(`Plánovaná odstávka ${t.gen}`, `Planned ${t.en.noun} shutdown`)}: ${name}`,
          message: L(`${w} plánuje přerušení dodávky ${t.gen} od ${fmtTime(o.start)} do ${fmtTime(o.end)}.`, `${w} plans to cut ${t.en.noun} from ${fmtTimeEn(o.start)} to ${fmtTimeEn(o.end)}.`) + approxText(o.approx, L),
          tags: ["calendar"],
          priority: 3,
        });
      continue;
    }
    if (!p) {
      msgs.push({
        title: `${L(t.off, t.en.off)}: ${name}`,
        message: L(`${w} hlásí přerušení dodávky ${t.gen}, předpokládaný konec ${endText(o.end)}.`, `${w} reports a ${t.en.noun} outage, estimated end ${endText(o.end, "en")}.`) + approxText(o.approx, L),
        tags: ["warning"],
        priority: 4,
      });
    } else if (p.status === "probiha" && p.end !== o.end && o.end) {
      msgs.push({
        title: `⏱️ ${L("Nový odhad konce", "New estimated end")}: ${name}`,
        message: L(`${w} teď uvádí konec ${fmtTime(o.end)} (dříve ${fmtTime(p.end)}).`, `${w} now says ${fmtTimeEn(o.end)} (previously ${fmtTimeEn(p.end)}).`),
        tags: ["hourglass"],
        priority: 3,
      });
    }
  }
  for (const [id, p] of Object.entries(prev.util)) {
    if (cur.util?.[id] || p.status !== "probiha") continue;
    const t = UTIL_TEXT[p.u] || UTIL_TEXT.elektrina;
    msgs.push({
      title: `${L(t.back, t.en.back)}: ${name}`,
      message: L(`Výpadek už není v přehledu (${who(p.zdroj)}).`, `The outage is no longer listed by ${who(p.zdroj, "en")}.`),
      tags: ["white_check_mark"],
      priority: 3,
    });
  }
  return msgs;
}

/** Místní pražský čas „YYYY-MM-DDTHH:MM“ -> ms (letní čas přesně podle časové zóny Europe/Prague). */
export function pragueToMs(local) {
  if (!local) return NaN;
  const winter = Date.parse(`${local.slice(0, 16)}:00+01:00`);
  if (Number.isNaN(winter)) return NaN;
  const summer = winter - 3600000;
  return pragueNow(new Date(summer)) === local.slice(0, 16) ? summer : winter;
}

export const REMIND_HOURS = 14; // připomínka plánované odstávky: večer předem (start v 8:00 -> 18:00)

/** Připomínky blížících se plánovaných odstávek; zapamatuje si je v cur.reminded. */
function reminders(sub, prev, cur, name, en, now) {
  const msgs = [];
  const L = (cs, e) => (en ? e : cs);
  const was = prev.reminded || {};
  cur.reminded = {};
  const items = [
    ...(cur.planned || []).map((p) => ({ id: p.id, u: "voda", start: p.start, end: p.end, zdroj: p.zdroj, approx: p.approx })),
    ...Object.entries(cur.util || {})
      .filter(([, o]) => o.status === "planovana")
      .map(([id, o]) => ({ id, u: o.u, start: o.start, end: o.end, zdroj: o.zdroj })),
  ];
  const prevIds = new Set([...(prev.planned || []).map((p) => p.id), ...Object.keys(prev.util || {})]);
  for (const it of items) {
    if (was[it.id]) {
      cur.reminded[it.id] = 1;
      continue;
    }
    const h = (pragueToMs(it.start) - now) / 3600000;
    if (!(h > 0 && h <= REMIND_HOURS)) continue;
    cur.reminded[it.id] = 1;
    if (!prevIds.has(it.id)) continue; // nová odstávka těsně před začátkem – stačí zpráva o nové odstávce
    const today = pragueNow(new Date(now)).slice(0, 10) === it.start.slice(0, 10) || h < 6;
    const gen = it.u === "voda" ? ["vody", "water"] : [UTIL_TEXT[it.u]?.gen || "služby", UTIL_TEXT[it.u]?.en.noun || "service"];
    const t = (x) => (x ? x.slice(11, 16).replace(/^0/, "") : "?");
    msgs.push({
      title: `⏰ ${L(`${today ? "Dnes" : "Zítra"} odstávka ${gen[0]}`, `${gen[1].charAt(0).toUpperCase() + gen[1].slice(1)} shutdown ${today ? "today" : "tomorrow"}`)}: ${name}`,
      message: L(
        `${who(it.zdroj)} plánuje přerušení dodávky ${gen[0]} od ${t(it.start)} do ${it.end && it.end.slice(0, 10) !== it.start.slice(0, 10) ? fmtTime(it.end) : t(it.end)}.${approxText(it.approx, (c) => c)}${it.u === "voda" ? " Natočte si vodu do zásoby." : it.u === "elektrina" ? " Nabijte si telefon a powerbanku." : ""}`,
        `${who(it.zdroj, "en")} plans to cut ${gen[1]} from ${t(it.start)} to ${it.end && it.end.slice(0, 10) !== it.start.slice(0, 10) ? fmtTimeEn(it.end) : t(it.end)}.${approxText(it.approx, (c, e) => e)}${it.u === "voda" ? " Store some water in advance." : it.u === "elektrina" ? " Charge your phone and power bank." : ""}`,
      ),
      tags: ["alarm_clock"],
      priority: 3,
    });
  }
  return msgs;
}

/** Porovná předchozí a nový stav a vrátí seznam zpráv k odeslání (česky, nebo anglicky podle odběru). */
export function diffStates(sub, prev, cur, now = Date.now()) {
  const msgs = [];
  const en = sub.lang === "en";
  const lang = en ? "en" : "cs";
  const L = (cs, e) => (en ? e : cs);
  const name = sub.nazev && sub.nazev !== "Moje poloha" ? sub.nazev.replace(/, Praha$/, "") : L("vaše poloha", "your location");

  // výluka na adrese
  if (!prev.running && cur.running) {
    const near = cur.tankers[0];
    const k = kindText(cur.running.kind, lang);
    msgs.push({
      title: cur.running.approx === "town" ? L(`⚠️ Možný výpadek vody: ${name}`, `⚠️ Possible water outage: ${name}`) : `${k.title}: ${name}`,
      message:
        L(`${who(cur.running.zdroj)} hlásí ${k.what}, předpokládaný konec ${endText(cur.running.end)}.`, `${who(cur.running.zdroj, "en")} reports ${k.what}, estimated end ${endText(cur.running.end, "en")}.`) +
        approxText(cur.running.approx, L) +
        (near ? L(` Nejbližší cisterna: ${tankerLine(near)}.`, ` Nearest tanker: ${tankerLine(near, "en")}.`) : cur.running.nzv ? L(" Náhradní zásobování má být zajištěno.", " Alternative supply should be provided.") : ""),
      tags: ["droplet", "warning"],
      priority: 4,
    });
  } else if (prev.running && !cur.running) {
    const w = prev.running.zdroj && prev.running.zdroj !== "PVK" ? (WHO[prev.running.zdroj] && WHO[prev.running.zdroj] !== "PVK" ? WHO[prev.running.zdroj] : L("vodárny", "the water company")) : "PVK";
    msgs.push({
      title: L(`💧 Voda by měla téct: ${name}`, `💧 Water should be back: ${name}`),
      message: L(`Výluka už není v přehledu ${w}. Po napuštění může voda chvíli téct zakalená – nechte ji odtéct.`, `The outage is no longer listed by ${w}. The water may be cloudy at first – let it run for a while.`),
      tags: ["droplet", "white_check_mark"],
      priority: 3,
    });
  } else if (prev.running && cur.running && prev.running.end !== cur.running.end && cur.running.end) {
    msgs.push({
      title: L(`⏱️ Nový odhad konce výluky: ${name}`, `⏱️ New estimated end: ${name}`),
      message: L(`${who(cur.running.zdroj)} teď uvádí konec ${fmtTime(cur.running.end)} (dříve ${fmtTime(prev.running.end)}).`, `${who(cur.running.zdroj, "en")} now says ${fmtTimeEn(cur.running.end)} (previously ${fmtTimeEn(prev.running.end)}).`),
      tags: ["hourglass"],
      priority: 3,
    });
  }

  // plánované výluky
  const prevPlanned = new Set((prev.planned || []).map((p) => p.id));
  // stejná výluka pod novým id (zdroj přepsal text, ze kterého je id): stejný zdroj a začátek – znovu neohlašovat
  const prevSame = new Set((prev.planned || []).map((p) => `${p.zdroj}|${p.start}`));
  for (const p of cur.planned) {
    if (prevPlanned.has(p.id) || (p.start && prevSame.has(`${p.zdroj}|${p.start}`))) continue;
    msgs.push({
      title: L(`📅 Plánovaná výluka: ${name}`, `📅 Planned water shutdown: ${name}`),
      message:
        L(`${who(p.zdroj)} plánuje přerušení dodávky od ${fmtTime(p.start)} do ${fmtTime(p.end)}.`, `${who(p.zdroj, "en")} plans to cut the water supply from ${fmtTimeEn(p.start)} to ${fmtTimeEn(p.end)}.`) +
        approxText(p.approx, L),
      tags: ["calendar"],
      priority: 3,
    });
  }

  // cisterny v okolí – hlásíme jen když je na adrese výluka
  if (cur.running) {
    const prevT = new Map((prev.tankers || []).map((t) => [t.key, t]));
    const curT = new Map(cur.tankers.map((t) => [t.key, t]));
    const dist = (t) => (en ? fmtDist(t.dist).replace(",", ".") : fmtDist(t.dist));
    for (const t of cur.tankers) {
      const before = prevT.get(t.key);
      if (!before) {
        msgs.push({
          title: L(`🚰 Cisterna ${dist(t)} od vás`, `🚰 Water tanker ${dist(t)} away`),
          message: L(
            `${t.adresa} – ${t.instalovano ? "na místě" : "na cestě, zatím nepotvrzeno"}. ${t.typ === "Rozvoz" ? "Rozvozová cisterna objíždí okolí, adresa je orientační." : ""}`,
            `${t.adresa} – ${t.instalovano ? "on site" : "on the way, not confirmed yet"}. ${t.typ === "Rozvoz" ? "A mobile tanker drives around the area; the address is approximate." : ""}`,
          ).trim(),
          tags: ["potable_water"],
          key: t.key,
          priority: 4,
          lat: t.lat,
          lon: t.lon,
        });
      } else if (!before.instalovano && t.instalovano) {
        msgs.push({
          title: L(`🚰 Cisterna je na místě (${dist(t)})`, `🚰 The tanker is on site (${dist(t)})`),
          message: L(`${t.adresa} – řidič potvrdil přistavení.`, `${t.adresa} – the driver confirmed it is there.`),
          tags: ["potable_water"],
          key: t.key,
          priority: 4,
          lat: t.lat,
          lon: t.lon,
        });
      }
    }
    for (const [key, t] of prevT) {
      if (!curT.has(key) && t.instalovano) {
        msgs.push({
          title: L(`Cisterna odjela: ${t.adresa}`, `Tanker left: ${t.adresa}`),
          message: cur.tankers.length
            ? L(`Další v okolí: ${tankerLine(cur.tankers[0])}.`, `Another one nearby: ${tankerLine(cur.tankers[0], "en")}.`)
            : L("V okolí teď PVK žádnou další cisternu neuvádí.", "PVK lists no other tanker nearby right now."),
          tags: ["truck"],
          priority: 3,
        });
      }
    }
  }

  // stav uložený před sjednocením klíčů ČEZ (uid) převést, ať nepřijde znovu zpráva o téže odstávce
  const prevN = { ...prev, util: prev.util ? byUtilKey(prev.util) : prev.util, reminded: byUtilKey(prev.reminded) };
  msgs.push(...utilMessages(sub, prevN, cur, name, en));
  msgs.push(...reminders(sub, prevN, cur, name, en, now));
  return msgs;
}

/** Krátké shrnutí stavu pro uvítací zprávu. */
export function summaryMessage(sub, state) {
  const en = sub.lang === "en";
  const L = (cs, e) => (en ? e : cs);
  const name = sub.nazev && sub.nazev !== "Moje poloha" ? sub.nazev.replace(/, Praha$/, "") : L("vaši polohu", "your location");
  let text = L(`Upozornění pro ${name} jsou zapnutá. `, `Alerts for ${name} are on. `);
  if (state.running) {
    const k = kindText(state.running.kind, en ? "en" : "cs");
    text += L(`Teď tu ${who(state.running.zdroj)} hlásí ${k.what}, konec ${endText(state.running.end)}.`, `${who(state.running.zdroj, "en")} currently reports ${k.what} here, end ${endText(state.running.end, "en")}.`);
    text += approxText(state.running.approx, L);
    if (state.tankers[0]) text += L(` Nejbližší cisterna: ${tankerLine(state.tankers[0])}.`, ` Nearest tanker: ${tankerLine(state.tankers[0], "en")}.`);
  } else {
    text += L("Teď tu žádný výpadek hlášený není.", "No outage is reported here right now.");
  }
  if (state.planned.length) text += L(` Plánováno: ${fmtTime(state.planned[0].start)} – ${fmtTime(state.planned[0].end)}.`, ` Planned: ${fmtTimeEn(state.planned[0].start)} – ${fmtTimeEn(state.planned[0].end)}.`);
  return { title: L("🔔 vypadlo.cz – odběr aktivní", "🔔 vypadlo.cz – alerts on"), message: text, tags: ["bell"], priority: 3 };
}

export async function sendNtfy(sub, msg) {
  const click = msg.lat
    ? `https://www.google.com/maps/dir/?api=1&destination=${msg.lat},${msg.lon}&travelmode=walking`
    : sub.origin || undefined;
  const res = await fetch(NTFY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      topic: sub.topic,
      title: msg.title,
      message: msg.message,
      tags: msg.tags,
      priority: msg.priority,
      click,
      actions: sub.origin ? [{ action: "view", label: sub.lang === "en" ? "Open map" : "Otevřít mapu", url: sub.origin + (sub.lang === "en" ? "/en/" : "/") }] : undefined,
    }),
  });
  if (!res.ok) throw new Error(`ntfy ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/** Kolik zpráv smí odběr čekat na další pokus, než je zahodíme (push služba trvale odmítá). */
export const MAX_RETRY = 3;

/** Nejvýš e-mailů na jeden odběr za den (Praha) – víc se zahodí, stav se posune (ADR 0027). */
export const MAIL_DAY_CAP = 6;

/** Víc změn jednoho odběru v jednom běhu = jeden e-mail (předmět podle první, v textu všechny). */
export function mergeForEmail(msgs) {
  if (msgs.length < 2) return msgs;
  const clean = (t) => String(t || "").replace(/^[^\p{L}\d]+/u, "").trim();
  const withPlace = msgs.find((m) => m.lat);
  return [
    {
      title: msgs[0].title,
      message: msgs.map((m) => `${clean(m.title)}: ${m.message}`).join("\n\n"),
      tags: msgs[0].tags,
      priority: Math.max(...msgs.map((m) => m.priority || 3)),
      ...(withPlace ? { lat: withPlace.lat, lon: withPlace.lon } : {}),
    },
  ];
}

const pragueDay = (now = new Date()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(now);

/**
 * Jeden běh cronu: spočítá stavy všech odběrů a pošle změny.
 * budget = kolik požadavků ven smíme v tomto běhu na rozesílání použít (free plán: 50 na běh
 * včetně stahování zdrojů). Odběr, na který nezbyde, si nechá starý stav a zprávy dostane
 * v dalším běhu (vrací deferred > 0 – cron pak nesmí uložit otisk dat, viz ADR 0014).
 */
export async function runNotifications(env, data, log = console.log, store = storeFor(env), { budget = Infinity } = {}) {
  if (!store) return { skipped: "no DB" };
  const subs = await store.listSubs();
  const states = await store.loadStates();
  // zdroj ze zálohy (D1) nebo jen z cache = stará data, porovnávat nemá smysl
  const live = (x) => x?.ok && !x.archived;
  // dílčí zdroje vody, které se nenačetly (SčVK, mapa Veolie…) – jejich výpadky „neskončily“, převezmeme je z minula.
  // Každý zdroj zvlášť (ADR 0049): nejde-li mapa vodáren, celá její voda; nejde-li přehled havárií PVK (pvk.cz),
  // jen PVK (náhradní události PVK a cisterny) – dřív zmrazil i vodu všech ostatních vodáren Veolie v ČR.
  // Elektřina, teplo a vodárny s vlastním zdrojem se porovnávají dál (review 14. 12.).
  const failed = new Set([
    ...(data.sources?.events?.failed || []),
    ...(live(data.sources?.events) ? [] : [...ZDROJE, ...EXTRA_WFS.map((x) => x.zdroj)]),
    ...(live(data.sources?.havarie) ? [] : ["PVK"]),
  ]);

  let sent = 0;
  let gone = 0;
  let failedSends = 0;
  let deferred = 0;
  let capped = 0;
  const changed = {};
  const active = new Set();
  for (const sub of subs) {
    if (!sub.confirmed) continue;
    // jediný kanál je e-mail (ADR 0028) – push a ntfy se od 3. 12. nedoručují (odběry smazány)
    if (sub.channel !== "email") continue;
    active.add(sub.id);
    const cur = computeState(sub, data);
    const prev = states[sub.id];
    // nový odběr nebo starší tvar stavu: jen výchozí stav, nic neposílat
    if (!prev || prev.v !== STATE_V) {
      changed[sub.id] = cur;
      continue;
    }
    // neúplný seznam cisteren (nenačtený detail nebo poloha) nebo nenačtený přehled PVK – cisterny necháme podle minula
    if (!live(data.sources?.havarie) || data.sources.havarie.tankersComplete === false) cur.tankers = prev.tankers || [];
    carryOver(prev, cur, failed);
    let msgs = diffStates(sub, prev, cur);
    if (sub.channel === "email" && msgs.length) {
      msgs = mergeForEmail(msgs);
      // denní strop e-mailů na odběr: nad strop zprávy zahodit (stav se posune), počítadlo ve stavu
      const day = pragueDay();
      const used = prev.mail?.d === day ? prev.mail.n : 0;
      if (used >= MAIL_DAY_CAP) {
        capped++;
        changed[sub.id] = { ...cur, mail: prev.mail };
        continue;
      }
      cur.mail = { d: day, n: used + 1 };
    } else if (prev.mail) cur.mail = prev.mail;
    // na všechny zprávy odběru už nezbývá rozpočet -> příště (první odběr v běhu pošle aspoň část)
    if (msgs.length > budget && (sent || failedSends || budget <= 0)) {
      deferred++;
      continue;
    }
    let removed = false;
    let ok = 0;
    let errors = 0;
    for (const m of msgs) {
      if (budget <= 0) break;
      budget--;
      try {
        const r = await sendNotification(env, sub, m);
        if (r?.gone) {
          await store.deleteSub(sub.id);
          active.delete(sub.id);
          gone++;
          removed = true;
          break;
        }
        sent++;
        ok++;
      } catch (err) {
        errors++;
        failedSends++;
        log(`chyba odeslání (${sub.channel}) pro ${sub.id}: ${err.message}`);
        if (/too many subrequests/i.test(err.message)) budget = 0;
      }
    }
    if (removed) continue;
    // nic neodešlo (výpadek push služby, limit požadavků) -> zkusit znovu v dalším běhu, nejvýš MAX_RETRY×
    if (errors && !ok && (prev.retry || 0) < MAX_RETRY) {
      changed[sub.id] = { ...prev, retry: (prev.retry || 0) + 1 };
      deferred++;
      continue;
    }
    if (JSON.stringify(prev) !== JSON.stringify(cur)) changed[sub.id] = cur;
  }
  // stavy smazaných a nepotvrzených odběrů
  const stale = Object.keys(states).filter((id) => !active.has(id));
  await store.saveStates(changed, stale);
  return { subs: subs.length, sent, gone, failed: failedSends || undefined, deferred: deferred || undefined, capped: capped || undefined, wrote: Object.keys(changed).length + stale.length };
}
