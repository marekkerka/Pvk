// Datové články ke každému výpadku (šablona, česky i anglicky). Článek vzniká s výpadkem
// a s každou změnou (posun konce, cisterny, ukončení) se přepisuje – text se skládá při zobrazení
// z aktuálních dat v D1 (tabulky vypadky, vypadky_log). Později ho může nahradit text z LLM
// (sloupce article_cs / article_en).

import { slugify } from "./seo.js";
import { icon } from "./icons.js";
import { pageShell, esc } from "./shell.js";
import { fmtLocal, fmtIso, fmtDuration, plural, t } from "./i18n.js";
import { pragueLocal } from "./outages.js";

const UTILITY = {
  voda: { cs: ["vody", "voda"], en: ["water", "water"] },
  elektrina: { cs: ["elektřiny", "elektřina"], en: ["power", "electricity"] },
  plyn: { cs: ["plynu", "plyn"], en: ["gas", "gas"] },
  teplo: { cs: ["tepla", "teplo"], en: ["heating", "heating"] },
  jine: { cs: ["služby", "služba"], en: ["service", "service"] },
};
const PROVIDER = {
  pvk: { cs: "PVK (Pražské vodovody a kanalizace)", en: "PVK (Prague Water)", short: "PVK" },
  cez: { cs: "ČEZ Distribuce", en: "ČEZ Distribuce", short: "ČEZ" },
  pre: { cs: "PREdistribuce", en: "PREdistribuce", short: "PRE" },
  cezd: { cs: "ČEZ Distribuce", en: "ČEZ Distribuce", short: "ČEZ" },
  scvk: { cs: "Severočeské vodovody a kanalizace (SčVK)", en: "SčVK (North Bohemian Water)", short: "SčVK" },
  "vodarna-plzen": { cs: "Vodárna Plzeň", en: "Vodárna Plzeň (Pilsen water)", short: "Vodárna Plzeň" },
  bvk: { cs: "Brněnské vodárny a kanalizace (BVK)", en: "BVK (Brno Water)", short: "BVK" },
  ovak: { cs: "Ostravské vodárny a kanalizace (OVAK)", en: "OVAK (Ostrava Water)", short: "OVAK" },
  smvak: { cs: "Severomoravské vodovody a kanalizace (SmVaK)", en: "SmVaK (Moravian-Silesian water company)", short: "SmVaK" },
  vas: { cs: "Vodárenská akciová společnost (VAS)", en: "VAS (water company)", short: "VAS" },
  pltep: { cs: "Plzeňská teplárenská", en: "Plzeňská teplárenská (Pilsen district heating)", short: "Plzeňská teplárenská" },
  thhk: { cs: "Tepelné hospodářství Hradec Králové", en: "THHK (Hradec Králové district heating)", short: "THHK" },
  eop: { cs: "Elektrárny Opatovice (EOP)", en: "EOP (Pardubice and Hradec Králové district heating)", short: "EOP" },
  vakvyskov: { cs: "Vodovody a kanalizace Vyškov", en: "Vyškov water company", short: "VaK Vyškov" },
  vakrk: { cs: "Vodovody a kanalizace Rychnov nad Kněžnou", en: "Rychnov nad Kněžnou water company", short: "VaK Rychnov" },
  vakprerov: { cs: "Vodovody a kanalizace Přerov", en: "Přerov water company", short: "VaK Přerov" },
  vodakva: { cs: "Vodárny a kanalizace Karlovy Vary", en: "Karlovy Vary water company", short: "VODAKVA" },
  vakhb: { cs: "Vodovody a kanalizace Havlíčkův Brod", en: "Havlíčkův Brod water company", short: "VaK Havlíčkův Brod" },
  vakbv: { cs: "Vodovody a kanalizace Břeclav", en: "Břeclav water company", short: "VaK Břeclav" },
  vakbr: { cs: "Vodovody a kanalizace Bruntál", en: "Bruntál water company", short: "VaK Bruntál" },
  egd: { cs: "EG.D (oznámení na úřední desce obce)", en: "EG.D (municipal notice board)", short: "EG.D" },
  vakhod: { cs: "Vodovody a kanalizace Hodonín", en: "Hodonín water company", short: "VaK Hodonín" },
  distep: { cs: "DISTEP (teplo a voda, Frýdek-Místek)", en: "DISTEP (heating and water, Frýdek-Místek)", short: "DISTEP" },
  etas: { cs: "Energetika Třinec (teplo)", en: "Energetika Třinec (heating)", short: "Energetika Třinec" },
  chevak: { cs: "CHEVAK Cheb", en: "CHEVAK Cheb (water company)", short: "CHEVAK" },
  vaknb: { cs: "Vodovody a kanalizace Nymburk", en: "Nymburk water company", short: "VaK Nymburk" },
  vschrudim: { cs: "Vodárenská společnost Chrudim", en: "Chrudim water company", short: "VS Chrudim" },
  aquaservis: { cs: "AQUA SERVIS (Rychnov nad Kněžnou)", en: "AQUA SERVIS (Rychnov nad Kněžnou, water)", short: "AQUA SERVIS" },
  vhos: { cs: "VHOS Moravská Třebová", en: "VHOS Moravská Třebová (water)", short: "VHOS" },
  tprerov: { cs: "Teplo Přerov", en: "Teplo Přerov (heating)", short: "Teplo Přerov" },
  vhskh: { cs: "Vodohospodářská společnost Vrchlice-Maleč", en: "Vrchlice-Maleč water company", short: "VHS Vrchlice-Maleč" },
  scvoda: { cs: "Středočeská voda", en: "Středočeská voda (water)", short: "Středočeská voda" },
  mevakdk: { cs: "Městské vodovody a kanalizace Dvůr Králové nad Labem", en: "Dvůr Králové water company", short: "MěVaK Dvůr Králové" },
  pelhr: { cs: "Pelhřimovská vodárenská", en: "Pelhřimov water company", short: "Pelhřimovská vodárenská" },
  vaktu: { cs: "Vodovody a kanalizace Trutnov", en: "Trutnov water company", short: "VaK Trutnov" },
  vakjes: { cs: "Vodovody a kanalizace Jesenicka", en: "Jeseník water company", short: "VaK Jesenicka" },
  aquaconsult: { cs: "Aquaconsult", en: "Aquaconsult (water)", short: "Aquaconsult" },
  desky: { cs: "úřední deska obce", en: "municipal notice board", short: "úřední deska" },
  cezlds: { cs: "ČEZ ESCO (lokální distribuční soustava)", en: "ČEZ ESCO (local distribution system)", short: "ČEZ ESCO" },
  sateza: { cs: "SATEZA", en: "SATEZA (heating)", short: "SATEZA" },
  tts: { cs: "TTS energo Třebíč", en: "TTS energo Třebíč (heating)", short: "TTS energo" },
  vakjno: { cs: "VAK Jablonné nad Orlicí", en: "VAK Jablonné nad Orlicí (water)", short: "VAK Jablonné" },
  tsdb: { cs: "TSDB", en: "TSDB (water, south of Prague)", short: "TSDB" },
  tkopr: { cs: "TEPLO Kopřivnice", en: "TEPLO Kopřivnice (heating)", short: "TEPLO Kopřivnice" },
  mbpk: { cs: "Městský bytový podnik Kralupy", en: "MěBP Kralupy (heating)", short: "MěBP Kralupy" },
  cenergy: { cs: "C-Energy Planá", en: "C-Energy Planá (heating)", short: "C-Energy" },
  tot: { cs: "Teplárna Otrokovice", en: "Teplárna Otrokovice (heating)", short: "Teplárna Otrokovice" },
  epribram: { cs: "Energo Příbram", en: "Energo Příbram (heating)", short: "Energo Příbram" },
  thmu: { cs: "Tepelné hospodářství města Ústí nad Labem", en: "Ústí nad Labem district heating", short: "THMÚ" },
  jkot: { cs: "Jihlavské kotelny (teplo)", en: "Jihlavské kotelny (heating, Jihlava)", short: "Jihlavské kotelny" },
  ppd: { cs: "Pražská plynárenská Distribuce", en: "Pražská plynárenská Distribuce (gas, Prague)", short: "PPD" },
  vakpce: { cs: "Vodovody a kanalizace Pardubice", en: "Pardubice water company", short: "VAK Pardubice" },
  spvs: { cs: "Šumperská provozní vodohospodářská", en: "Šumperk water company", short: "ŠPVS" },
  vakkm: { cs: "Vodovody a kanalizace Kroměříž", en: "Kroměříž water company", short: "VaK Kroměříž" },
  vakmb: { cs: "Vodovody a kanalizace Mladá Boleslav", en: "Mladá Boleslav water company", short: "VaK Mladá Boleslav" },
  cevak: { cs: "ČEVAK", en: "ČEVAK (South Bohemia water company)", short: "ČEVAK" },
  vakberoun: { cs: "Vodovody a kanalizace Beroun", en: "Beroun water company", short: "VAK Beroun" },
  energiekolin: { cs: "Energie AG Kolín", en: "Energie AG Kolín (water)", short: "Energie AG Kolín" },
  svkuh: { cs: "Slovácké vodárny a kanalizace", en: "Slovácko water company", short: "SVK Uherské Hradiště" },
  vakna: { cs: "Vodovody a kanalizace Náchod", en: "Náchod water company", short: "VaK Náchod" },
  cezt: { cs: "ČEZ Teplárenská", en: "ČEZ Teplárenská (district heating)", short: "ČEZ Teplárenská" },
  khp: { cs: "Královéhradecká provozní (KHP)", en: "KHP (Hradec Králové water)", short: "KHP" },
  tb: { cs: "Teplárny Brno", en: "Teplárny Brno (Brno district heating)", short: "Teplárny Brno" },
  vecr: { cs: "Veolia Energie ČR", en: "Veolia Energie ČR (district heating)", short: "Veolia Energie" },
  ptas: { cs: "Pražská teplárenská", en: "Pražská teplárenská (Prague district heating)", short: "Pražská teplárenská" },
  // vodárny skupiny Veolia na společné mapě (kódy zdroje ve WFS, viz docs/zdroje.md)
  "veolia-scv": { cs: "1. SčV (Veolia)", en: "1. SčV (Veolia water)", short: "1. SčV" },
  "veolia-svas": { cs: "Středočeské vodárny (Veolia)", en: "Středočeské vodárny (Veolia water)", short: "Středočeské vodárny" },
  "veolia-vz": { cs: "Vodárna Zlín (Veolia)", en: "Vodárna Zlín (Veolia water)", short: "Vodárna Zlín" },
  "veolia-vodasok": { cs: "VODA Sokolov (Veolia)", en: "VODA Sokolov (Veolia water)", short: "VODA Sokolov" },
  "veolia-pribram": { cs: "vodárna Příbram (Veolia)", en: "Příbram water (Veolia)", short: "vodárna Příbram" },
  "veolia-vosrok": { cs: "VOS Rokycany (Veolia)", en: "VOS Rokycany (Veolia water)", short: "VOS Rokycany" },
  "veolia-ravos": { cs: "RAVOS (Veolia)", en: "RAVOS (Veolia water)", short: "RAVOS" },
  "veolia-movo": { cs: "Moravská vodárenská (Veolia)", en: "Moravská vodárenská (Veolia water)", short: "Moravská vodárenská" },
  "veolia-khp": { cs: "Královéhradecká provozní (KHP)", en: "KHP (Hradec Králové water)", short: "KHP" },
};

/** Rady „Co dělat“ podle služby: [plánovaná, probíhá, po obnovení] × [cs, en]. */
const TIPS = {
  voda: [
    ["<li>Natočte si vodu do zásoby předem – na pití, vaření i splachování.</li><li>Vypněte spotřebiče, které potřebují vodu (pračka, myčka, bojler).</li><li>Zapněte si upozornění pro svou adresu.</li>", "<li>Store water in advance – for drinking, cooking and flushing.</li><li>Switch off appliances that need water (washing machine, dishwasher, boiler).</li><li>Turn on alerts for your address.</li>"],
    ["<li>Pitnou vodu berte z cisterny, vezměte si čisté nádoby.</li><li>Zapněte si upozornění – dáme vědět, až má voda znovu téct.</li><li>Nehlášenou poruchu nahlaste své vodárně.</li>", "<li>Get drinking water from a tanker and bring clean containers.</li><li>Turn on alerts – we will tell you when the water should be back.</li><li>Report an unlisted fault to your water company.</li>"],
    ["<li>Nechte vodu chvíli odtéct – může být zakalená nebo vzduchovat.</li><li>Vyčistěte perlátory a filtry.</li><li>Pokud je voda zakalená i po delší době, volejte vodárnu.</li>", "<li>Let the water run for a while – it may be cloudy or contain air.</li><li>Clean tap aerators and filters.</li><li>If the water stays cloudy, call your water company.</li>"],
  ],
  teplo: [
    ["<li>Předtopte byt a zavřete okna – teplo vydrží déle.</li><li>Teplou vodu si připravte předem (rychlovarná konvice, bojler).</li><li>Při delší odstávce v zimě připravte přímotop – pozor na přetížení jističe.</li>", "<li>Heat the flat in advance and keep windows closed.</li><li>Prepare hot water beforehand (kettle, electric boiler).</li><li>For longer winter shutdowns, prepare an electric heater – mind the circuit breaker.</li>"],
    ["<li>Větrejte krátce a nárazově, zatáhněte závěsy.</li><li>Nepoužívejte k vytápění plynový sporák ani trouby – hrozí otrava CO.</li><li>Starší a nemocné sousedy se zeptejte, zda nepotřebují pomoc.</li>", "<li>Ventilate briefly, close curtains.</li><li>Never heat with a gas stove or oven – risk of carbon monoxide poisoning.</li><li>Check on elderly or ill neighbours.</li>"],
    ["<li>Pokud radiátory nehřejí, odvzdušněte je.</li><li>Teplá voda může chvíli téct vlažná nebo zakalená – nechte ji odtéct.</li><li>Přetrvávající problém hlaste správci domu nebo dodavateli tepla.</li>", "<li>If radiators stay cold, bleed them.</li><li>Hot water may be lukewarm or cloudy for a while – let it run.</li><li>Report lasting problems to your building manager or heat supplier.</li>"],
  ],
  elektrina: [
    ["<li>Nabijte telefon, powerbanku a svítilnu.</li><li>Vypněte citlivou elektroniku a počítače, ať o data nepřijdete.</li><li>Lednici a mrazák během odstávky neotvírejte.</li>", "<li>Charge your phone, power bank and torch.</li><li>Shut down computers and sensitive electronics.</li><li>Keep the fridge and freezer closed during the outage.</li>"],
    ["<li>Lednici a mrazák neotvírejte – jídlo vydrží několik hodin.</li><li>Vypněte spotřebiče, které by se po obnovení zapnuly samy (sporák, žehlička).</li><li>Nehlášenou poruchu nahlaste distributorovi.</li>", "<li>Keep the fridge and freezer closed – food lasts several hours.</li><li>Switch off appliances that would turn on by themselves (stove, iron).</li><li>Report an unlisted outage to the distribution company.</li>"],
    ["<li>Zkontrolujte jistič a nastavení hodin a spotřebičů.</li><li>Zkontrolujte potraviny v mrazáku.</li><li>Pokud proud nejde jen u vás, je problém nejspíš v domě – volejte elektrikáře.</li>", "<li>Check the breaker and reset clocks and appliances.</li><li>Check food in the freezer.</li><li>If only your home is affected, call an electrician.</li>"],
  ],
};
TIPS.plyn = TIPS.teplo;
const TIPS_KVALITA = [
  "<li>Vodu z kohoutku nepijte a nevařte z ní, dokud vodárna problém nevyřeší – kupte balenou vodu.</li><li>Na mytí a splachování ji obvykle použít můžete; řiďte se pokyny vodárny.</li><li>Zapněte si upozornění – dáme vědět, až hlášení skončí.</li>",
  "<li>Do not drink or cook with tap water until the water company resolves the problem – buy bottled water.</li><li>It can usually be used for washing and flushing; follow the water company's instructions.</li><li>Turn on alerts – we will tell you when the notice ends.</li>",
];
const TIPS_VODA_BEZ_CISTERNY = [
  "<li>Pitnou vodu si obstarejte jinde (balená voda, sousedé mimo dotčenou oblast) – náhradní zásobování zdroj neuvádí.</li><li>Vypněte spotřebiče, které potřebují vodu (pračka, myčka, bojler).</li><li>Zapněte si upozornění – dáme vědět, až má voda znovu téct.</li><li>Nehlášenou poruchu nahlaste své vodárně.</li>",
  "<li>Get drinking water elsewhere (bottled water, neighbours outside the area) – the source does not mention alternative supply.</li><li>Switch off appliances that need water (washing machine, dishwasher, boiler).</li><li>Turn on alerts – we will tell you when the water should be back.</li><li>Report an unlisted fault to your water company.</li>",
];
/** Rady podle služby a stavu: zákal/nepitná voda a výpadek bez cisterny mají vlastní. */
function tipsFor(row, active) {
  if (row.kind === "kvalita" && active) return TIPS_KVALITA;
  const relief = reliefOf(row);
  if (row.utility === "voda" && active && row.status !== "planovana" && !relief?.nahradniZasobovani && !relief?.cisterny?.length) return TIPS_VODA_BEZ_CISTERNY;
  const t = (TIPS[hotWaterOnly(row) ? "teplo" : row.utility] || TIPS.jine)[row.status === "planovana" ? 0 : active ? 1 : 2];
  return t;
}
TIPS.jine = TIPS.elektrina;
const providerName = (p, lang) => PROVIDER[p]?.[lang] || (p?.startsWith("veolia") ? (lang === "en" ? "the water company (Veolia map)" : "vodárna (mapa Veolie)") : p);
const providerShort = (p, lang) => PROVIDER[p]?.short || (lang === "en" ? "the water company" : "vodárna");

/** Adresa článku: /vypadek/<id>-<slug> a /en/outage/<id>-<slug>. */
export function articleUrl(row, lang = "cs") {
  const slug = slugify(`${row.place || row.obec || ""}`).slice(0, 60).replace(/-+$/, "");
  return `${lang === "en" ? "/en/outage" : "/vypadek"}/${row.id}${slug ? `-${slug}` : ""}`;
}

const streetsOf = (row) => {
  try {
    return JSON.parse(row.streets || "[]");
  } catch {
    return [];
  }
};
const reliefOf = (row) => {
  try {
    return row.relief ? JSON.parse(row.relief) : null;
  } catch {
    return null;
  }
};
const where = (row, lang) => {
  const parts = [row.obec, row.mestska_cast && row.mestska_cast !== row.obec ? row.mestska_cast : null, row.cast_obce].filter(Boolean);
  return parts.join(", ") || (lang === "en" ? "Czechia" : "Česko");
};
const listJoin = (lang, items) => {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${lang === "en" ? "and" : "a"} ${items[items.length - 1]}`;
};
const hoursBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 3600000;
/** Místní „YYYY-MM-DDTHH:MM“ (Praha) -> ISO (přibližně, pro výpočet délky). */
const localToIso = (local) => {
  if (!local) return null;
  // letní čas zhruba od konce března do konce října
  const m = Number(local.slice(5, 7));
  const d = Number(local.slice(8, 10));
  const summer = (m > 3 && m < 10) || (m === 3 && d >= 25) || (m === 10 && d < 25);
  return new Date(`${local.slice(0, 16)}:00${summer ? "+02:00" : "+01:00"}`).toISOString();
};

/** Teplo: jen teplá voda? (podle popisu ze zdroje – tabulka nemá vlastní sloupec) */
export const hotWaterOnly = (row) =>
  row.utility === "teplo" && /^(teplá voda)|dodávk\w* teplé (užitkové )?vody|\bTUV\b/i.test(row.description || "") && !/tepla a teplé|teplo a teplá/i.test(row.description || "");
const utilOf = (row) => (hotWaterOnly(row) ? { cs: ["teplé vody", "teplá voda"], en: ["hot water", "hot water"] } : UTILITY[row.utility] || UTILITY.jine);

/** Titulek článku podle stavu. */
export function articleTitle(row, lang) {
  const u = utilOf(row);
  const place = row.place || where(row, lang);
  const day = fmtLocal(lang, (row.start || pragueLocal(new Date(row.first_seen))).slice(0, 10), { year: true });
  if (row.kind === "planovana") {
    const base = lang === "en" ? `Planned ${u.en[0]} shutdown: ${place} (${day})` : `Plánovaná odstávka ${u.cs[0]}: ${place} (${day})`;
    if (row.status === "zrusena") return `${base}${lang === "en" ? " – cancelled" : " – zrušeno"}`;
    if (row.status === "ukoncena") return `${base}${lang === "en" ? " – finished" : " – proběhla"}`;
    return base;
  }
  const what = row.kind === "kvalita" ? (lang === "en" ? `${u.en[1]} quality problem` : `Problém s kvalitou ${u.cs[0]}`) : lang === "en" ? `${cap(u.en[0])} outage` : `Výpadek ${u.cs[0]}`;
  const base = `${what}: ${place} (${day})`;
  if (row.status === "ukoncena") return `${base}${lang === "en" ? " – restored" : " – obnoveno"}`;
  return base;
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** „Týká se 5 adres v ulicích A a B.“ / „Týká se ulice A.“ / nic, když zdroj neuvádí ani adresy, ani ulice. */
function scopeSentence(row, lang, streets) {
  const n = row.addresses_count || 0;
  const st = streets.length ? listJoin(lang, streets) : null;
  if (lang === "en") {
    if (n) return ` It affects ${plural(lang, n, [], ["address", "addresses"])}${st ? ` in ${st}` : ""}.`;
    return st ? ` It affects ${streets.length === 1 ? "the street" : "the streets"} ${st}.` : "";
  }
  if (n) return ` Týká se ${plural(lang, n, ["adresy", "adres", "adres"], [])}${st ? ` ${streets.length === 1 ? "v ulici" : "v ulicích"} ${st}` : ""}.`;
  return st ? ` Týká se ${streets.length === 1 ? "ulice" : "ulic"} ${st}.` : "";
}

/** Úvodní odstavec podle stavu (čistá funkce – testovatelná). */
export function articleLead(row, lang, now = new Date()) {
  const u = utilOf(row);
  const streets = streetsOf(row).slice(0, 4);
  const scope = scopeSentence(row, lang, streets);
  const loc = where(row, lang);
  const who = providerShort(row.provider, lang);
  const start = fmtLocal(lang, row.start);
  const end = fmtLocal(lang, row.end_est);
  const relief = reliefOf(row);
  const passed = row.end_est && row.end_est < pragueLocal(now);
  const tidy = (t) => t.replace(/\.\./g, ".").replace(/\s+\./g, ".");
  const planned = row.kind === "planovana";

  if (lang === "en") {
    if (row.status === "zrusena") return tidy(`The planned ${u.en[0]} shutdown in ${loc}${start ? ` scheduled for ${start}` : ""} has been removed from ${who}'s list before it started, so it is most likely cancelled.`);
    if (row.status === "planovana")
      return tidy(`${cap(who)} has announced ${planned ? `a planned ${u.en[0]} shutdown` : `a ${u.en[0]} supply interruption`} in ${loc}${start ? ` from ${start}` : ""}${end ? ` to ${end}` : ""}.${scope}${relief?.nahradniZasobovani ? " Alternative supply is to be provided." : ""}`);
    if (row.status === "ukoncena") {
      const s = row.start ? localToIso(row.start) : row.first_seen;
      const dur = row.ended_at && s ? fmtDuration(lang, Math.max(0, hoursBetween(s, row.ended_at))) : null;
      return tidy(`The ${u.en[0]} supply in ${loc}${streets.length ? ` (${listJoin(lang, streets)})` : ""} should be back. The ${planned ? "planned shutdown" : "outage"} started ${start || fmtIso(lang, row.first_seen)} and disappeared from ${who}'s list on ${fmtIso(lang, row.ended_at)}${dur ? `, so it lasted about ${dur}` : ""}.`);
    }
    const head = planned ? `A planned ${u.en[0]} shutdown is under way in ${loc}` : row.kind === "kvalita" ? `${cap(who)} reports a ${u.en[1]} quality problem in ${loc}` : `The ${u.en[0]} supply is interrupted in ${loc}`;
    const endTxt = end ? (passed ? ` The estimated end (${end}) has passed and restoration has not been announced yet.` : ` It should end by ${end}.`) : " No estimated end has been published yet.";
    const reliefTxt = relief?.cisterny?.length ? ` ${plural(lang, relief.cisterny.length, [], ["water tanker is", "water tankers are"])} available nearby.` : relief?.nahradniZasobovani ? " Alternative supply is provided." : "";
    return tidy(`${head}${!planned && start ? ` since ${start}` : ""}.${scope}${endTxt}${reliefTxt}`);
  }

  if (row.status === "zrusena") return tidy(`Plánovaná odstávka ${u.cs[0]} v lokalitě ${loc}${start ? ` naplánovaná na ${start}` : ""} zmizela z přehledu (${who}) dřív, než začala – nejspíš byla zrušena.`);
  if (row.status === "planovana")
    return tidy(`${cap(who)} ohlašuje ${planned ? `plánovanou odstávku ${u.cs[0]}` : `přerušení dodávky ${u.cs[0]}`} v lokalitě ${loc}${start ? ` od ${start}` : ""}${end ? ` do ${end}` : ""}.${scope}${relief?.nahradniZasobovani ? " Náhradní zásobování má být zajištěno." : ""}`);
  if (row.status === "ukoncena") {
    const s = row.start ? localToIso(row.start) : row.first_seen;
    const dur = row.ended_at && s ? fmtDuration(lang, Math.max(0, hoursBetween(s, row.ended_at))) : null;
    return tidy(`Dodávka ${u.cs[0]} v lokalitě ${loc}${streets.length ? ` (${listJoin(lang, streets)})` : ""} by už měla být obnovena. ${planned ? "Plánovaná odstávka začala" : "Výpadek začal"} ${start || fmtIso(lang, row.first_seen)} a z přehledu (${who}) ${planned ? "zmizela" : "zmizel"} ${fmtIso(lang, row.ended_at)}${dur ? `, ${planned ? "trvala" : "trval"} tedy asi ${dur}` : ""}.`);
  }
  const head = planned ? `V lokalitě ${loc} právě probíhá plánovaná odstávka ${u.cs[0]}` : row.kind === "kvalita" ? `${cap(who)} hlásí problém s kvalitou ${u.cs[0]} v lokalitě ${loc}` : `Dodávka ${u.cs[0]} je v lokalitě ${loc} přerušená`;
  const endTxt = end ? (passed ? ` Předpokládaný konec (${end}) už uplynul a obnovení zatím ohlášené není.` : ` Konec se předpokládá ${end}.`) : " Předpokládaný konec zatím nebyl zveřejněn.";
  const reliefTxt = relief?.cisterny?.length ? ` V okolí ${relief.cisterny.length >= 2 && relief.cisterny.length <= 4 ? "jsou" : "je"} ${plural(lang, relief.cisterny.length, ["cisterna", "cisterny", "cisteren"], [])} s pitnou vodou.` : relief?.nahradniZasobovani ? " Náhradní zásobování je zajištěno." : "";
  return tidy(`${head}${!planned && start ? ` od ${start}` : ""}.${scope}${endTxt}${reliefTxt}`);
}

/** Text položky časové osy. */
function logText(l, lang, row = {}) {
  let d = {};
  try {
    d = JSON.parse(l.data || "{}");
  } catch {
    /* prázdné */
  }
  // texty se skládají všechny najednou a „from“ u cisteren je počet, ne čas – jen řetězec je datum (jinak stránka vracela 500)
  const f = (x) => (typeof x === "string" && /^\d{4}-\d\d-\d\d/.test(x) && fmtLocal(lang, x)) || (lang === "en" ? "not given" : "neuvedeno");
  const n = Number.isFinite(d.count) ? d.count : lang === "en" ? "not given" : "neuvedeno";
  const T = {
    zacatek:
      d.kind === "planovana"
        ? { cs: `Odstávka byla ohlášena${d.start ? ` na ${f(d.start)}` : ""}${d.endEst ? ` – ${f(d.endEst)}` : ""}.`, en: `The shutdown was announced${d.start ? ` for ${f(d.start)}` : ""}${d.endEst ? ` – ${f(d.endEst)}` : ""}.` }
        : { cs: `Výpadek se objevil v přehledu${d.endEst ? `, předpokládaný konec ${f(d.endEst)}` : ""}.`, en: `The outage appeared in the source data${d.endEst ? `, estimated end ${f(d.endEst)}` : ""}.` },
    spusteno: row.kind === "planovana" ? { cs: "Plánovaná odstávka začala.", en: "The planned shutdown started." } : { cs: "Přerušení dodávky začalo.", en: "The supply interruption started." },
    "zmena-konce": { cs: `Nový odhad konce: ${f(d.to)} (dříve ${f(d.from)}).`, en: `New estimated end: ${f(d.to)} (previously ${f(d.from)}).` },
    cisterny: { cs: `Cisteren s pitnou vodou v okolí: ${n}.`, en: `Water tankers nearby: ${n}.` },
    konec: { cs: "Zmizelo z přehledu – dodávka by měla být obnovena.", en: "It disappeared from the source data – supply should be restored." },
    zruseno: { cs: "Odstávka zmizela z přehledu před začátkem – nejspíš zrušena.", en: "The shutdown disappeared before it started – most likely cancelled." },
    znovu: { cs: "Výpadek se znovu objevil v přehledu.", en: "The outage reappeared in the source data." },
    "nove-uid": { cs: "Provozovatel upravil popis výpadku (stejný začátek a obec).", en: "The operator edited the outage description (same start and town)." },
  };
  return T[l.typ]?.[lang] || l.typ;
}

/**
 * Stránka článku. ctx: {stats: {inObec, inStreet, street, avgHoursObec}, related: [rows], sbiraniOd}
 */
/** Poznámka zdroje má smysl, jen když neopakuje obec nebo místo („Čebín“ u výpadku v Čebíně). */
function noteWorthy(row) {
  const d = String(row.description || "").trim().toLowerCase();
  if (!d) return false;
  const known = [row.obec, row.place, row.cast_obce].filter(Boolean).map((x) => String(x).toLowerCase());
  return !known.some((k) => k === d || k.includes(d));
}

export function articlePage({ origin, row, logs, ctx, lang }) {
  const path = articleUrl(row, lang);
  const altPath = articleUrl(row, lang === "cs" ? "en" : "cs");
  const title = articleTitle(row, lang);
  const lead = articleLead(row, lang);
  const streets = streetsOf(row);
  const relief = reliefOf(row);
  const active = row.status === "probiha" || row.status === "planovana";
  const statusCls = row.status === "probiha" ? "bad" : row.status === "planovana" ? "plan" : "ok";
  const L = (cs, en) => (lang === "en" ? en : cs);
  const statusText = {
    probiha: L("Probíhá", "Ongoing"),
    planovana: L("Plánováno", "Planned"),
    ukoncena: L("Ukončeno", "Over"),
    zrusena: L("Zrušeno", "Cancelled"),
  }[row.status];
  const firstStreet = streets[0];
  const mapQ = encodeURIComponent([firstStreet, row.obec].filter(Boolean).join(", "));
  const home = lang === "en" ? "/en/" : "/";

  const timeline = [...logs].sort((a, b) => b.at.localeCompare(a.at));
  const s = ctx.stats || {};
  const context = [];
  // pořadí se počítá v rámci služby (voda / elektřina / teplo) – věta to musí říct (kontrola 1. 12.)
  const SVC = { voda: ["vody", "water"], elektrina: ["elektřiny", "power"], teplo: ["tepla", "heating"], plyn: ["plynu", "gas"] };
  const svc = SVC[row.utility] || ["", ""];
  if (s.inObec > 1 && row.obec)
    context.push(
      L(
        // bez data začátku sběru věta bez „od …“ (dřív „evidujeme od null“)
        `Je to ${s.inObec}. výpadek ${svc[0]} v obci ${row.obec}, který evidujeme${ctx.sbiraniOd ? ` od ${fmtIso(lang, ctx.sbiraniOd, { time: false })}` : ""}.`.replace("  ", " "),
        `This is ${svc[1] ? `${svc[1]} ` : ""}outage no. ${s.inObec} in ${row.obec} that we have recorded${ctx.sbiraniOd ? ` since ${fmtIso(lang, ctx.sbiraniOd, { time: false })}` : ""}.`,
      ),
    );
  if (s.inStreet > 1 && s.street) context.push(L(`V ulici ${s.street} jde o ${s.inStreet}. výpadek.`, `It is outage no. ${s.inStreet} in ${s.street}.`));
  if (s.avgHoursObec) context.push(L(`Výpadky v této obci trvají v průměru ${fmtDuration(lang, s.avgHoursObec)}.`, `Outages in this municipality last ${fmtDuration(lang, s.avgHoursObec)} on average.`));
  if (!context.length)
    context.push(
      ctx.related?.length
        ? L(`Je to první výpadek ${svc[0]}, který v této obci evidujeme; další výpadky v obci jsou níže.`.replace("  ", " "), `This is the first ${svc[1] ? `${svc[1]} ` : ""}outage we recorded in this municipality; other outages are listed below.`)
        : L("V této lokalitě zatím jiný výpadek neevidujeme.", "We have not recorded any other outage in this area yet."),
    );

  const isWater = (row.utility || "voda") === "voda";
  const ctaText = !active
    ? ""
    : row.status === "planovana"
      ? L("Upozornit mě před odstávkou", "Remind me before the shutdown")
      : isWater
        ? L("Napište mi, až poteče", "Tell me when water is back")
        : L("Napište mi, až to půjde", "Tell me when it is back");
  const endLabel = row.status === "ukoncena" ? L("Zmizelo z přehledu", "Disappeared from the data") : L("Předpoklad konce", "Estimated end");
  const endVal = row.status === "ukoncena" ? fmtIso(lang, row.ended_at) : fmtLocal(lang, row.end_est) || L("neuveden", "not given");
  const tankers = relief?.cisterny || [];
  const tips = tipsFor(row, active)[lang === "en" ? 1 : 0];
  const guide = {
    voda: [lang === "en" ? "/en/no-water-what-to-do" : "/netece-voda-co-delat", L("Celý postup, co dělat, když neteče voda", "Full guide: what to do when there is no water")],
    elektrina: [lang === "en" ? "/en/power-outage-what-to-do" : "/nejde-proud-co-delat", L("Celý postup, co dělat, když nejde proud", "Full guide: what to do in a power outage")],
    teplo: [lang === "en" ? "/en/no-heating-what-to-do" : "/netopi-teplo-co-delat", L("Celý postup, co dělat, když netopí topení", "Full guide: what to do without heating")],
  }[row.utility];
  const utilList = { voda: L("/odstavky-vody", "/en/water-outages"), elektrina: L("/vypadky-proudu", "/en/power-outages"), teplo: L("/vypadky-tepla", "/en/heating-outages") }[row.utility] || (lang === "en" ? "/en/statistics" : "/statistiky");
  const relWhen = (r) => fmtLocal(lang, r.start) || fmtIso(lang, r.first_seen);
  const relState = (r) => ({ probiha: L("probíhá", "ongoing"), planovana: L("plánováno", "planned"), ukoncena: L("vyřešeno", "resolved"), zrusena: L("zrušeno", "cancelled") })[r.status] || "";

  const body = `<nav class="crumbs"><a href="${home}">${L("Mapa", "Map")}</a> › ${row.obec ? `<a href="${lang === "en" ? "/en/town/" : "/obec/"}${esc(slugify(row.obec))}">${esc(row.obec)}</a>` : esc(L("Výpadek", "Outage"))}</nav>
<article class="pg">
<header class="pg-head">
<p class="status-pill ${statusCls}">${esc(statusText)}</p>
<h1>${esc(title)}</h1>
<p class="lead">${esc(lead)}</p>
<p class="meta">${esc(providerName(row.provider, lang))} · ${L("aktualizováno", "updated")} <time datetime="${esc(row.updated_at)}">${esc(fmtIso(lang, row.updated_at))}</time></p>
</header>

<dl class="pg-facts">
<div><dt>${row.kind === "planovana" ? L("Plánovaný začátek", "Planned start") : L("Začátek", "Start")}</dt><dd>${esc(fmtLocal(lang, row.start) || fmtIso(lang, row.first_seen))}</dd></div>
<div class="key ${statusCls}"><dt>${endLabel}</dt><dd>${esc(endVal)}</dd></div>
<div><dt>${L("Kde", "Where")}</dt><dd>${esc(where(row, lang))}${row.addresses_count ? `<span class="sub">${esc(plural(lang, row.addresses_count, ["adresa", "adresy", "adres"], ["address", "addresses"]))}</span>` : ""}</dd></div>
${isWater ? `<div><dt>${L("Náhradní voda", "Alternative supply")}</dt><dd>${tankers.length ? esc(plural(lang, tankers.length, ["cisterna", "cisterny", "cisteren"], ["tanker", "tankers"])) : relief ? L("zajištěna", "provided") : L("neuvedena", "not stated")}</dd></div>` : ""}
</dl>

<div class="pg-actions">
${ctaText ? `<a class="btn cta" rel="nofollow" href="${home}?q=${mapQ}">${icon("bell")}${ctaText}</a>` : ""}
<div class="pg-actions-2">
${row.lat ? `<a class="btn soft" rel="nofollow" href="${home}?q=${mapQ}">${icon("map")}${L("Na mapě", "On the map")}</a>` : ""}
<button class="btn soft" type="button" data-share="${esc(title)}" data-copied="${L("Odkaz zkopírován", "Link copied")}">${icon("share")}<span>${t(lang, "share")}</span></button>
</div></div>

${streets.length ? `<section class="pg-sec"><h2>${L("Dotčené ulice", "Affected streets")}</h2>
<div class="chips">${streets.slice(0, 40).map((x) => `<a rel="nofollow" href="${home}?q=${encodeURIComponent([x, row.obec].filter(Boolean).join(", "))}">${esc(x)}</a>`).join("")}</div>
<p class="meta">${L("Klepněte na ulici a zadejte číslo domu – ukážeme, jestli se výpadek týká přímo vás.", "Tap a street and add your house number – we will show whether the outage affects you.")}</p></section>` : ""}

${timeline.length ? `<section class="pg-sec"><h2>${L("Průběh", "Timeline")}</h2><ol class="timeline">${timeline.map((l) => `<li><time datetime="${esc(l.at)}">${esc(fmtIso(lang, l.at))}</time> ${esc(logText(l, lang, row))}</li>`).join("")}</ol></section>` : ""}

${tankers.length ? `<section class="pg-sec"><h2>${L("Cisterny", "Water tankers")}</h2><ul class="rows">${tankers.map((c) => `<li class="row tank"><span class="badge-ic">${icon("truck")}</span><div class="row-main"><div class="row-kind">${c.naMiste ? L("Na místě", "On site") : L("Na cestě", "On the way")}</div><div class="row-title">${esc(c.adresa)}</div></div></li>`).join("")}</ul></section>` : ""}
${noteWorthy(row) ? `<section class="pg-sec"><h2>${L("Upřesnění zdroje", "Source note")}</h2><p>${esc(row.description)}</p></section>` : ""}

<section class="pg-box"><h2>${active ? L("Co dělat teď", "What to do now") : L("Po obnovení dodávky", "After the supply is restored")}</h2><ul class="checklist">
${tips}
</ul>${guide ? `<p><a href="${guide[0]}">${guide[1]}</a></p>` : ""}</section>

<section class="pg-sec"><h2>${L("V souvislostech", "In context")}</h2><p>${esc(context.join(" "))}</p>
${ctx.related?.length ? `<h3>${L("Další výpadky v okolí", "Other outages nearby")}</h3><ul class="rel">${ctx.related.map((r) => `<li><a href="${esc(articleUrl(r, lang))}">${esc(articleTitle(r, lang).replace(/\s*\([^()]*\d{4}\)(?:\s*[–-].*)?$/, ""))}</a><span class="meta">${esc(relWhen(r))} · ${esc(relState(r))}</span></li>`).join("")}</ul>` : ""}
<p class="links">${row.obec ? `<a href="${lang === "en" ? "/en/town/" : "/obec/"}${esc(slugify(row.obec))}">${L(`Všechny výpadky – ${row.obec}`, `All outages – ${row.obec}`)}</a>` : ""}<a href="${utilList}">${L(`Výpadky ${(UTILITY[row.utility] || UTILITY.jine).cs[0]} v Česku`, `${cap((UTILITY[row.utility] || UTILITY.jine).en[0])} outages in Czechia`)}</a><a href="${lang === "en" ? "/en/statistics" : "/statistiky"}">${L("Statistiky výpadků", "Outage statistics")}</a></p></section>

<p class="pg-source">${L("Zdroj", "Source")}: <a href="${esc(row.source_url || "#")}" rel="noopener">${esc(providerName(row.provider, lang))}</a>. ${L("Text vzniká automaticky z dat zdroje a průběžně se aktualizuje. Neoficiální služba – závazné jsou informace provozovatele.", "This article is generated from the source data and updated automatically. Unofficial service – the operator's information is authoritative.")}</p>
</article>`;

  const ld = [
    {
      "@type": "NewsArticle",
      "@id": `${origin}${path}#article`,
      headline: title.slice(0, 110),
      description: lead,
      inLanguage: lang,
      datePublished: row.first_seen,
      dateModified: row.updated_at,
      mainEntityOfPage: `${origin}${path}`,
      author: { "@type": "Organization", name: "vypadlo.cz", url: `${origin}/` },
      publisher: { "@type": "Organization", name: "vypadlo.cz", url: `${origin}/`, logo: { "@type": "ImageObject", url: `${origin}/icon-512.png` } },
      image: [`${origin}/icon-512.png`],
      isBasedOn: row.source_url || undefined,
      // doba výpadku (schema.org temporalCoverage, interval ISO 8601; otevřený konec „..“)
      temporalCoverage: row.start ? `${row.start}/${row.ended_at ? String(row.ended_at).slice(0, 16) : row.end_est || ".."}` : undefined,
      about: { "@type": "Thing", name: L(`Výpadek ${(UTILITY[row.utility] || UTILITY.jine).cs[0]}`, `${cap((UTILITY[row.utility] || UTILITY.jine).en[0])} outage`) },
      contentLocation: row.lat
        ? { "@type": "Place", name: where(row, lang), geo: { "@type": "GeoCoordinates", latitude: row.lat, longitude: row.lon } }
        : { "@type": "Place", name: where(row, lang) },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: L("Mapa", "Map"), item: `${origin}${home}` },
        { "@type": "ListItem", position: 2, name: title.slice(0, 80), item: `${origin}${path}` },
      ],
    },
  ];

  return pageShell({
    lang,
    origin,
    path,
    altPath,
    title: `${title} | vypadlo.cz`,
    desc: lead.slice(0, 300),
    body,
    ld,
    modified: row.updated_at,
    ogType: "article",
    // výpadky bez adres (jen polygon) jsou pro hledající málo konkrétní
    // bez adres i bez ulic a obce by článek neměl obsah; zdroje bez čísel domů (SmVaK, VAS, KHP) uvádějí obec a ulice
    robots: row.addresses_count > 0 || (row.obec && streetsOf(row).length) || (row.obec && row.description) ? "index, follow" : "noindex, follow",
  });
}
