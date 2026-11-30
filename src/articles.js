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
  scvk: { cs: "Severočeské vodovody a kanalizace (SčVK)", en: "SčVK (North Bohemian Water)", short: "SčVK" },
  "vodarna-plzen": { cs: "Vodárna Plzeň", en: "Vodárna Plzeň (Pilsen water)", short: "Vodárna Plzeň" },
  bvk: { cs: "Brněnské vodárny a kanalizace (BVK)", en: "BVK (Brno Water)", short: "BVK" },
  ovak: { cs: "Ostravské vodárny a kanalizace (OVAK)", en: "OVAK (Ostrava Water)", short: "OVAK" },
  smvak: { cs: "Severomoravské vodovody a kanalizace (SmVaK)", en: "SmVaK (Moravian-Silesian water company)", short: "SmVaK" },
  vas: { cs: "Vodárenská akciová společnost (VAS)", en: "VAS (water company)", short: "VAS" },
  pltep: { cs: "Plzeňská teplárenská", en: "Plzeňská teplárenská (Pilsen district heating)", short: "Plzeňská teplárenská" },
  eop: { cs: "Elektrárny Opatovice (EOP)", en: "EOP (Pardubice and Hradec Králové district heating)", short: "EOP" },
  vakvyskov: { cs: "Vodovody a kanalizace Vyškov", en: "Vyškov water company", short: "VaK Vyškov" },
  vakrk: { cs: "Vodovody a kanalizace Rychnov nad Kněžnou", en: "Rychnov nad Kněžnou water company", short: "VaK Rychnov" },
  vakna: { cs: "Vodovody a kanalizace Náchod", en: "Náchod water company", short: "VaK Náchod" },
  cezt: { cs: "ČEZ Teplárenská", en: "ČEZ Teplárenská (district heating)", short: "ČEZ Teplárenská" },
  khp: { cs: "Královéhradecká provozní (KHP)", en: "KHP (Hradec Králové water)", short: "KHP" },
  tb: { cs: "Teplárny Brno", en: "Teplárny Brno (Brno district heating)", short: "Teplárny Brno" },
  vecr: { cs: "Veolia Energie ČR", en: "Veolia Energie ČR (district heating)", short: "Veolia Energie" },
  ptas: { cs: "Pražská teplárenská", en: "Pražská teplárenská (Prague district heating)", short: "Pražská teplárenská" },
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

/** Titulek článku podle stavu. */
export function articleTitle(row, lang) {
  const u = UTILITY[row.utility] || UTILITY.jine;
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

/** Úvodní odstavec podle stavu (čistá funkce – testovatelná). */
export function articleLead(row, lang, now = new Date()) {
  const u = UTILITY[row.utility] || UTILITY.jine;
  const n = plural(lang, row.addresses_count || 0, ["adresu", "adresy", "adres"], ["address", "addresses"]);
  const streets = streetsOf(row).slice(0, 4);
  const streetTxt = streets.length ? listJoin(lang, streets) : null;
  const loc = where(row, lang);
  const who = providerShort(row.provider, lang);
  const start = fmtLocal(lang, row.start);
  const end = fmtLocal(lang, row.end_est);
  const relief = reliefOf(row);

  if (lang === "en") {
    if (row.status === "zrusena") return `The planned ${u.en[0]} shutdown in ${loc}${start ? ` scheduled for ${start}` : ""} has been removed from ${who}'s list before it started, so it is most likely cancelled.`;
    if (row.kind === "planovana" && row.status === "probiha")
      return `A planned ${u.en[0]} shutdown is under way in ${loc}${streetTxt ? ` (${streetTxt})` : ""}${end ? `; ${who} expects it to end at ${end}` : ""}. It affects ${n}.${relief?.nahradniZasobovani ? " Alternative supply is provided." : ""}`;
    if (row.kind === "planovana" && row.status !== "ukoncena")
      return `${cap(who)} has announced a planned ${u.en[0]} shutdown in ${loc}${start ? ` from ${start}` : ""}${end ? ` to ${end}` : ""}. It affects ${n}${streetTxt ? ` in ${streetTxt}` : ""}.${relief?.nahradniZasobovani ? " Alternative supply is to be provided." : ""}`;
    if (row.status === "ukoncena") {
      const s = row.start ? localToIso(row.start) : row.first_seen;
      const dur = row.ended_at && s ? fmtDuration(lang, Math.max(0, hoursBetween(s, row.ended_at))) : null;
      return `The ${u.en[0]} supply in ${loc}${streetTxt ? ` (${streetTxt})` : ""} should be back. The ${row.kind === "planovana" ? "planned shutdown" : "outage"} started ${start || fmtIso(lang, row.first_seen)} and disappeared from ${who}'s list on ${fmtIso(lang, row.ended_at)}${dur ? `, so it lasted about ${dur}` : ""}.`;
    }
    return `${row.kind === "kvalita" ? `${cap(who)} reports a ${u.en[1]} quality problem` : `The ${u.en[0]} supply is interrupted`} in ${loc} for ${n}${streetTxt ? ` in ${streetTxt}` : ""}${start ? ` since ${start}` : ""}. ${end ? (row.end_est < pragueLocal(now) ? `The estimated end (${end}) has passed and restoration has not been announced yet.` : `${cap(who)} expects it to end at ${end}.`) : "No estimated end has been published yet."}${relief?.cisterny?.length ? ` ${plural(lang, relief.cisterny.length, [], ["water tanker is", "water tankers are"])} available nearby.` : relief?.nahradniZasobovani ? " Alternative water supply is provided." : ""}`;
  }

  if (row.status === "zrusena") return `Plánovaná odstávka ${u.cs[0]} v lokalitě ${loc}${start ? ` naplánovaná na ${start}` : ""} zmizela z přehledu (${who}) dřív, než začala – nejspíš byla zrušena.`;
  if (row.kind === "planovana" && row.status === "probiha")
    return `V lokalitě ${loc}${streetTxt ? ` (${streetTxt})` : ""} právě probíhá plánovaná odstávka ${u.cs[0]}${end ? `, konec se předpokládá ${end}` : ""}. Týká se ${plural(lang, row.addresses_count || 0, ["adresy", "adres", "adres"], ["address", "addresses"])}.${relief?.nahradniZasobovani ? " Náhradní zásobování je zajištěno." : ""}`;
  if (row.kind === "planovana" && row.status !== "ukoncena")
    return `${cap(who)} ohlašuje plánovanou odstávku ${u.cs[0]} v lokalitě ${loc}${start ? ` od ${start}` : ""}${end ? ` do ${end}` : ""}. Týká se ${plural(lang, row.addresses_count || 0, ["adresy", "adres", "adres"], ["address", "addresses"])}${streetTxt ? ` v ulicích ${streetTxt}` : ""}.${relief?.nahradniZasobovani ? " Náhradní zásobování má být zajištěno." : ""}`;
  if (row.status === "ukoncena") {
    const s = row.start ? localToIso(row.start) : row.first_seen;
    const dur = row.ended_at && s ? fmtDuration(lang, Math.max(0, hoursBetween(s, row.ended_at))) : null;
    return `Dodávka ${u.cs[0]} v lokalitě ${loc}${streetTxt ? ` (${streetTxt})` : ""} by už měla být obnovena. ${row.kind === "planovana" ? "Plánovaná odstávka začala" : "Výpadek začal"} ${start || fmtIso(lang, row.first_seen)} a z přehledu (${who}) ${row.kind === "planovana" ? "zmizela" : "zmizel"} ${fmtIso(lang, row.ended_at)}${dur ? `, ${row.kind === "planovana" ? "trvala" : "trval"} tedy asi ${dur}` : ""}.`;
  }
  return `${row.kind === "kvalita" ? `${cap(who)} hlásí problém s kvalitou ${u.cs[0]}` : `Dodávka ${u.cs[0]} je přerušená`} v lokalitě ${loc} pro ${n}${streetTxt ? ` v ulicích ${streetTxt}` : ""}${start ? ` od ${start}` : ""}. ${end ? (row.end_est < pragueLocal(now) ? `Předpokládaný konec (${end}) už uplynul a obnovení zatím ohlášené není.` : `Konec se předpokládá ${end}.`) : "Předpokládaný konec zatím nebyl zveřejněn."}${relief?.cisterny?.length ? ` V okolí ${relief.cisterny.length >= 2 && relief.cisterny.length <= 4 ? "jsou" : "je"} ${plural(lang, relief.cisterny.length, ["cisterna", "cisterny", "cisteren"], [])} s pitnou vodou.` : relief?.nahradniZasobovani ? " Náhradní zásobování je zajištěno." : ""}`;
}

/** Text položky časové osy. */
function logText(l, lang) {
  let d = {};
  try {
    d = JSON.parse(l.data || "{}");
  } catch {
    /* prázdné */
  }
  const f = (x) => fmtLocal(lang, x) || (lang === "en" ? "not given" : "neuvedeno");
  const T = {
    zacatek:
      d.kind === "planovana"
        ? { cs: `Odstávka byla ohlášena${d.start ? ` na ${f(d.start)}` : ""}${d.endEst ? ` – ${f(d.endEst)}` : ""}.`, en: `The shutdown was announced${d.start ? ` for ${f(d.start)}` : ""}${d.endEst ? ` – ${f(d.endEst)}` : ""}.` }
        : { cs: `Výpadek se objevil v přehledu${d.endEst ? `, předpokládaný konec ${f(d.endEst)}` : ""}.`, en: `The outage appeared in the source data${d.endEst ? `, estimated end ${f(d.endEst)}` : ""}.` },
    spusteno: { cs: "Plánovaná odstávka začala.", en: "The planned shutdown started." },
    "zmena-konce": { cs: `Nový odhad konce: ${f(d.to)} (dříve ${f(d.from)}).`, en: `New estimated end: ${f(d.to)} (previously ${f(d.from)}).` },
    cisterny: { cs: `Přistaveno cisteren s pitnou vodou: ${d.count}.`, en: `Water tankers on site: ${d.count}.` },
    konec: { cs: "Zmizelo z přehledu – dodávka by měla být obnovena.", en: "It disappeared from the source data – supply should be restored." },
    zruseno: { cs: "Odstávka zmizela z přehledu před začátkem – nejspíš zrušena.", en: "The shutdown disappeared before it started – most likely cancelled." },
    znovu: { cs: "Výpadek se znovu objevil v přehledu.", en: "The outage reappeared in the source data." },
  };
  return T[l.typ]?.[lang] || l.typ;
}

/**
 * Stránka článku. ctx: {stats: {inObec, inStreet, street, avgHoursObec}, related: [rows], sbiraniOd}
 */
export function articlePage({ origin, row, logs, ctx, lang }) {
  const path = articleUrl(row, lang);
  const altPath = articleUrl(row, lang === "cs" ? "en" : "cs");
  const title = articleTitle(row, lang);
  const lead = articleLead(row, lang);
  const streets = streetsOf(row);
  const relief = reliefOf(row);
  const active = row.status === "probiha" || row.status === "planovana";
  const statusCls = row.status === "probiha" ? "bad" : row.status === "planovana" ? "plan" : "ok";
  const statusIcon = row.status === "probiha" ? "drop-off" : row.status === "planovana" ? "calendar" : "check";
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
  if (s.inObec > 1 && row.obec)
    context.push(
      L(
        `Je to ${s.inObec}. výpadek v obci ${row.obec}, který evidujeme od ${fmtIso(lang, ctx.sbiraniOd, { time: false })}.`,
        `This is outage no. ${s.inObec} in ${row.obec} that we have recorded since ${fmtIso(lang, ctx.sbiraniOd, { time: false })}.`,
      ),
    );
  if (s.inStreet > 1 && s.street) context.push(L(`V ulici ${s.street} jde o ${s.inStreet}. výpadek.`, `It is outage no. ${s.inStreet} in ${s.street}.`));
  if (s.avgHoursObec) context.push(L(`Výpadky v této obci trvají v průměru ${fmtDuration(lang, s.avgHoursObec)}.`, `Outages in this municipality last ${fmtDuration(lang, s.avgHoursObec)} on average.`));
  if (!context.length) context.push(L("V této lokalitě zatím jiný výpadek neevidujeme.", "We have not recorded any other outage in this area yet."));

  const body = `<nav class="crumbs"><a href="${home}">${L("Mapa", "Map")}</a> › ${esc(row.obec || L("Výpadek", "Outage"))}</nav>
<article class="stack">
<section class="card place-status ${statusCls}">
<div class="status-line"><span class="badge-ic">${icon(statusIcon)}</span><div>
<p class="row-kind" style="color:var(--muted)">${esc(statusText)} · ${esc(providerName(row.provider, lang))}</p>
<h1>${esc(title)}</h1></div></div>
<p style="margin-top:12px;font-size:var(--fs-l)">${esc(lead)}</p>
<p class="meta" style="margin-top:8px">${L("Aktualizováno", "Updated")} <time datetime="${esc(row.updated_at)}">${esc(fmtIso(lang, row.updated_at))}</time> · ${L("Text vzniká automaticky z dat zdroje a průběžně se aktualizuje.", "This article is generated from the source data and updated automatically.")}</p>
<div class="actions-row" style="margin-top:12px">
${active ? `<a class="btn" href="${home}?q=${mapQ}">${icon("bell")}${L("Zkontrolovat moji adresu a zapnout upozornění", "Check my address and get alerts")}</a>` : ""}
<button class="btn secondary" type="button" data-share="${esc(title)}" data-copied="${L("Odkaz zkopírován", "Link copied")}">${icon("share")}<span>${t(lang, "share")}</span></button></div>
</section>

<section class="card"><h2>${L("Kde", "Where")}</h2>
<p>${esc(where(row, lang))} · ${esc(plural(lang, row.addresses_count || 0, ["adresa", "adresy", "adres"], ["address", "addresses"]))}</p>
${streets.length ? `<div class="chips">${streets.slice(0, 40).map((x) => `<a href="${home}?q=${encodeURIComponent([x, row.obec].filter(Boolean).join(", "))}">${esc(x)}</a>`).join("")}</div>` : ""}
${row.lat ? `<p style="margin-top:10px"><a href="${home}?q=${mapQ}">${icon("map")} ${L("Zobrazit na mapě", "Show on the map")}</a></p>` : ""}
</section>

<section class="card"><h2>${L("Kdy", "When")}</h2>
<div class="facts">
<div class="fact"><span>${row.kind === "planovana" ? L("Plánovaný začátek", "Planned start") : L("Začátek", "Start")}</span><b>${esc(fmtLocal(lang, row.start) || fmtIso(lang, row.first_seen))}</b></div>
<div class="fact"><span>${row.status === "ukoncena" ? L("Zmizelo z přehledu", "Disappeared from the data") : L("Předpokládaný konec", "Estimated end")}</span><b>${esc(row.status === "ukoncena" ? fmtIso(lang, row.ended_at) : fmtLocal(lang, row.end_est) || L("neuveden", "not given"))}</b></div>
</div>
${timeline.length ? `<h3 style="margin-top:16px">${L("Průběh", "Timeline")}</h3><ol class="timeline">${timeline.map((l) => `<li><time datetime="${esc(l.at)}">${esc(fmtIso(lang, l.at))}</time> ${esc(logText(l, lang))}</li>`).join("")}</ol>` : ""}
</section>

${relief ? `<section class="card"><h2>${L("Náhradní zásobování", "Alternative supply")}</h2>${relief.cisterny?.length ? `<ul class="rows">${relief.cisterny.map((c) => `<li class="row tank"><span class="badge-ic">${icon("truck")}</span><div class="row-main"><div class="row-kind">${c.naMiste ? L("Na místě", "On site") : L("Na cestě", "On the way")}</div><div class="row-title">${esc(c.adresa)}</div></div></li>`).join("")}</ul>` : `<p>${L("Vodárna uvádí, že náhradní zásobování je zajištěno.", "The water company says alternative supply is provided.")}</p>`}
${row.description ? `<p class="meta" style="margin-top:8px">${L("Upřesnění zdroje", "Source note")}: ${esc(row.description)}</p>` : ""}</section>` : row.description ? `<section class="card"><h2>${L("Upřesnění zdroje", "Source note")}</h2><p>${esc(row.description)}</p></section>` : ""}

<section class="card"><h2>${active ? L("Co dělat", "What to do") : L("Po obnovení dodávky", "After the supply is restored")}</h2><ul class="checklist">
${(TIPS[row.utility] || TIPS.jine)[row.status === "planovana" ? 0 : active ? 1 : 2][lang === "en" ? 1 : 0]}
</ul>${
  {
    voda: `<p class="meta" style="margin-top:8px"><a href="${lang === "en" ? "/en/no-water-what-to-do" : "/netece-voda-co-delat"}">${L("Celý postup, co dělat, když neteče voda", "Full guide: what to do when there is no water")}</a></p>`,
    elektrina: `<p class="meta" style="margin-top:8px"><a href="${lang === "en" ? "/en/power-outage-what-to-do" : "/nejde-proud-co-delat"}">${L("Celý postup, co dělat, když nejde proud", "Full guide: what to do in a power outage")}</a></p>`,
    teplo: `<p class="meta" style="margin-top:8px"><a href="${lang === "en" ? "/en/no-heating-what-to-do" : "/netopi-teplo-co-delat"}">${L("Celý postup, co dělat, když netopí topení", "Full guide: what to do without heating")}</a></p>`,
  }[row.utility] || ""
}</section>

<section class="card"><h2>${L("V souvislostech", "In context")}</h2><p>${esc(context.join(" "))}</p>
${ctx.related?.length ? `<h3 style="margin-top:14px">${L("Další výpadky v okolí", "Other outages nearby")}</h3><ul class="hist">${ctx.related.map((r) => `<li><a href="${esc(articleUrl(r, lang))}">${esc(articleTitle(r, lang))}</a></li>`).join("")}</ul>` : ""}
<p class="meta" style="margin-top:10px">${row.obec ? `<a href="${lang === "en" ? "/en/town/" : "/obec/"}${esc(slugify(row.obec))}">${L(`Všechny výpadky – ${row.obec}`, `All outages – ${row.obec}`)}</a> · ` : ""}<a href="${{ voda: L("/odstavky-vody", "/en/water-outages"), elektrina: L("/vypadky-proudu", "/en/power-outages"), teplo: L("/vypadky-tepla", "/en/heating-outages") }[row.utility] || (lang === "en" ? "/en/statistics" : "/statistiky")}">${L(`Výpadky ${(UTILITY[row.utility] || UTILITY.jine).cs[0]} v Česku`, `${cap((UTILITY[row.utility] || UTILITY.jine).en[0])} outages in Czechia`)}</a> · <a href="${lang === "en" ? "/en/statistics" : "/statistiky"}">${L("Statistiky výpadků", "Outage statistics")}</a></p></section>

<section class="card"><h2>${L("Zdroj", "Source")}</h2><p>${L("Data", "Data")}: <a href="${esc(row.source_url || "#")}" rel="noopener">${esc(providerName(row.provider, lang))}</a>. ${L("Neoficiální služba – závazné jsou informace provozovatele.", "Unofficial service – the operator's information is authoritative.")}</p></section>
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
