// Stránka /nizky-tarif (EN /en/low-tariff): kdy běží nízký tarif (NT) elektřiny. PREdistribuce zveřejňuje celý program
// povelů HDO jako XLS (src/hdo-pre.js, generuje scripts/pre-hdo.py), ČEZ Distribuce pevná pásma pro chytré elektroměry
// (průběhové měření) v PDF – opsáno níže. Časy HDO přijímačů ČEZ a EG.D jsou jen v jejich vyhledávání (formulář, ne
// veřejná data) – odkazujeme na ně. Stav „teď“ se počítá na serveru v pražském čase, stránka bez skriptů.

import { pageShell, esc } from "./shell.js";
import { PRE_HDO } from "./hdo-pre.js";

export const tariffPath = (lang) => (lang === "en" ? "/en/low-tariff" : "/nizky-tarif");

const CEZ_PDF = "https://www.cezdistribuce.cz/file/edee/distribuce/cezdistribuce_pasmaplatnostintavt_prubehove_mereni.pdf";
const CEZ_HDO = "https://www.cezdistribuce.cz/cs/pro-zakazniky/spinani-hdo";
const PRE_PAGE = "https://www.predistribuce.cz/cs/potrebuji-zaridit/zakaznici/stav-hdo/";
const EGD_HDO = "https://www.egd.cz/casy-platnosti-nizkeho-tarifu";

const h = (s) => {
  const [a, b] = s.split(/[.:]/).map(Number);
  return a * 60 + b;
};
/** „00.00–06.00 19.00–21.00“ -> [[0,360],[1140,1260]]; přes půlnoc („22.00–06.00“) se rozdělí na dva úseky. */
const bands = (s) =>
  s
    .trim()
    .split(/\s+/)
    .flatMap((r) => {
      const [f, t] = r.split(/[–-]/).map(h);
      const to = t === 0 ? 1440 : t;
      return to > f ? [[f, to]] : [[0, to], [f, 1440]];
    })
    .sort((x, y) => x[0] - y[0]);
const daily = (s) => {
  const d = bands(s);
  return Array.from({ length: 8 }, () => d);
};

/**
 * ČEZ Distribuce: pásma NT pro odběrná místa s průběhovým měřením (PDF „Pásma platnosti vysokého a nízkého tarifu“,
 * vytvořeno 18. 12. 2025, upraveno 5. 1. 2026; https://www.cezdistribuce.cz/file/edee/distribuce/cezdistribuce_pasmaplatnostintavt_prubehove_mereni.pdf,
 * ověřeno proti PDF 30. 12. 2026). Pozn.: PDF u tepelného čerpadla píše „operativní NT 22 h, od 1. 1. 2026 20 h“, ale pásmo TČV1 v tabulce
 * zůstává 10–12 a 13–09 (= 22 h) – přebíráme tabulku tak, jak je. Jen varianty pro domácnosti a menší odběry – chlazení stadionů, závlahy a malé vodní elektrárny ne.
 */
export const CEZ_BANDS = [
  { group: { cs: "Akumulace 8 h (ohřev vody, akumulační kamna)", en: "Storage 8 h (water heating, storage heaters)" }, variants: [
    ["AKU8V1", "00.00–06.00 19.00–21.00"], ["AKU8V2", "23.00–05.00 18.00–20.00"], ["AKU8V3", "22.00–04.00 17.00–19.00"],
    ["AKU8V4", "22.00–06.00"], ["AKU8V5", "01.00–06.00 18.00–21.00"], ["AKU8V6", "03.00–06.00 15.00–18.00 21.00–23.00"] ] },
  { group: { cs: "Elektromobil (8 h)", en: "Electric vehicle (8 h)" }, variants: [["EMOV1", "02.00–06.00 20.00–24.00"]] },
  { group: { cs: "Akumulace 16 a 20 h", en: "Storage 16 and 20 h" }, variants: [
    ["AKU16V1", "13.00–16.00 19.00–08.00"], ["AKU20V1", "09.00–12.00 13.00–16.00 17.00–22.00 23.00–08.00"] ] },
  { group: { cs: "Přímotop (20 h)", en: "Direct electric heating (20 h)" }, variants: [
    ["PTV1", "10.00–11.00 12.00–13.00 14.00–16.00 17.00–09.00"], ["PTV2", "07.00–09.00 10.00–13.00 14.00–16.00 17.00–06.00"],
    ["PTV3", "09.00–12.00 13.00–15.00 16.00–19.00 20.00–08.00"], ["PTV4", "11.00–12.00 13.00–14.00 15.00–17.00 18.00–10.00"] ] },
  { group: { cs: "Elektrické vytápění (20 h)", en: "Electric heating (20 h)" }, variants: [
    ["EVV1", "07.00–09.00 10.00–13.00 14.00–16.00 17.00–06.00"], ["EVV2", "09.00–12.00 13.00–15.00 16.00–19.00 20.00–08.00"],
    ["EVV3", "11.00–12.00 13.00–14.00 15.00–17.00 18.00–10.00"] ] },
  { group: { cs: "Tepelné čerpadlo (20–22 h)", en: "Heat pump (20–22 h)" }, variants: [
    ["TČV1", "10.00–12.00 13.00–09.00"], ["TČV2", "02.00–09.00 10.00–12.00 13.00–22.00 23.00–01.00"] ] },
].map((g) => ({ ...g, variants: g.variants.map(([id, s]) => ({ id, week: daily(s) })) }));
// víkendová sazba: NT od pátku 12:00 do neděle 22:00
CEZ_BANDS.push({ group: { cs: "Víkendová sazba", en: "Weekend rate" }, variants: [{ id: "VIKV1", week: [[], [], [], [], [[720, 1440]], [[0, 1440]], [[0, 1320]], null] }] });

/** Velikonoční neděle (gregoriánský kalendář) jako „MM-DD“. */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451);
  const month = Math.floor((hh + l - 7 * m + 114) / 31), day = ((hh + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(y, month - 1, day);
}
const FIXED = ["01-01", "05-01", "05-08", "07-05", "07-06", "09-28", "10-28", "11-17", "12-24", "12-25", "12-26"];
/** Státní svátek v ČR („YYYY-MM-DD“), včetně Velkého pátku a Velikonočního pondělí. */
export function czHoliday(ymd) {
  if (FIXED.includes(ymd.slice(5))) return true;
  const e = easter(Number(ymd.slice(0, 4)));
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  return ymd === iso(e - 2 * 864e5) || ymd === iso(e + 864e5);
}

/** Pražský místní čas: { ymd, dow (0 = pondělí), min }. */
export function pragueParts(ms = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, dow: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
}
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dayBands = (week, ymd, dow) => (week[7] && czHoliday(ymd) ? week[7] : week[dow]) || [];

/**
 * Běží teď NT? -> { nt, until: { day (0 = dnes), min } | null }. Úseky navazující přes půlnoc se spojí,
 * hledá se nejvýš týden dopředu (stále NT nebo stále VT -> until null).
 */
export function tariffNow(week, parts) {
  const at = (n) => {
    const ymd = addDays(parts.ymd, n);
    return dayBands(week, ymd, (parts.dow + n) % 7);
  };
  const inNt = (n, m) => at(n).some(([f, t]) => m >= f && m < t);
  const nt = inNt(0, parts.min);
  for (let n = 0, m = parts.min; n < 8; n++, m = 0) {
    const edges = [...new Set(at(n).flat())].filter((x) => x > m && x < 1440).sort((a, b) => a - b);
    for (const x of [...edges, 1440]) {
      const nextDay = x === 1440;
      if (inNt(nextDay ? n + 1 : n, nextDay ? 0 : x) !== nt) return { nt, until: { day: nextDay ? n + 1 : n, min: nextDay ? 0 : x } };
    }
  }
  return { nt, until: null };
}

const hhmm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
/** Úseky dne textem; úsek do půlnoci a od půlnoci se ukáže jako jeden přes noc jen v souhrnu (tady doslova). */
const bandTxt = (b, lang) => (b.length ? b.map(([f, t]) => `${hhmm(f)}–${hhmm(t)}`).join(", ") : lang === "en" ? "none" : "žádný");
const hours = (b) => b.reduce((a, [f, t]) => a + t - f, 0) / 60;
const DAY = { cs: ["Pondělí", "Úterý", "Středa", "Čtvrtek", "Pátek", "Sobota", "Neděle", "Svátek"], en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Public holiday"] };
const DAY_IN = { cs: ["v pondělí", "v úterý", "ve středu", "ve čtvrtek", "v pátek", "v sobotu", "v neděli"], en: ["on Monday", "on Tuesday", "on Wednesday", "on Thursday", "on Friday", "on Saturday", "on Sunday"] };

function nowTxt(st, parts, lang) {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const label = st.nt ? L("nízký tarif", "low tariff") : L("vysoký tarif", "high tariff");
  if (!st.until) return `${label}`;
  const { day, min } = st.until;
  const when = day === 0 ? hhmm(min) : day === 1 ? `${L("zítra", "tomorrow")} ${hhmm(min)}` : `${DAY_IN[lang === "en" ? "en" : "cs"][(parts.dow + day) % 7]} ${hhmm(min)}`;
  return `${label} ${L("do", "until")} ${when}`;
}
const badge = (st, parts, lang) => `<span class="nt-now ${st.nt ? "is-nt" : "is-vt"}">${esc(nowTxt(st, parts, lang))}</span>`;

/** Hledání v programu PRE: číselný kód povelu (517) nebo označení (A4B3DP1). */
export function findPre(q) {
  const s = String(q || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!s) return [];
  return PRE_HDO.codes.filter((c) => String(c.code) === s || c.povel.toUpperCase() === s);
}

/** PRE povel nebo varianta pásma ČEZ (AKU8V1, TČV2…) -> [{ dist, id, label, use, week }]. */
export function findTariff(q) {
  const pre = findPre(q).map((c) => ({ dist: "pre", id: String(c.code), label: `${c.code}${c.povel && c.povel !== "AMM" ? ` (${c.povel})` : ""}`, use: c.use, week: c.week }));
  if (pre.length) return pre;
  const s = String(q || "").trim().toUpperCase().replace(/\s+/g, "").replace(/^TCV/, "TČV");
  for (const g of CEZ_BANDS) for (const v of g.variants) if (v.id === s) return [{ dist: "cez", id: v.id, label: v.id, use: g.group, week: v.week }];
  return [];
}

/** Pro /api/tarif: stav „teď“ pro uložený kód (karta adresy, stránka nízkého tarifu). */
export function tariffStatus(q, lang = "cs", now = Date.now()) {
  const f = findTariff(q)[0];
  if (!f) return { found: false };
  const parts = pragueParts(now);
  // PRE: program platí jen v uvedeném období – mimo něj stav „teď“ neukazovat (review 14. 12.)
  if (f.dist === "pre" && (parts.ymd < PRE_HDO.valid.from || parts.ymd > PRE_HDO.valid.to)) {
    return { found: true, dist: f.dist, id: f.id, label: f.label, use: typeof f.use === "string" ? f.use : f.use[lang === "en" ? "en" : "cs"], nt: null, outOfDate: true, text: lang === "en" ? "programme not valid today – check PREdistribuce" : "program pro dnešek neplatí – ověřte u PREdistribuce" };
  }
  const st = tariffNow(f.week, parts);
  return { found: true, dist: f.dist, id: f.id, label: f.label, use: typeof f.use === "string" ? f.use : f.use[lang === "en" ? "en" : "cs"], nt: st.nt, text: nowTxt(st, parts, lang) };
}

const fmtDate = (ymd, lang) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return lang === "en" ? `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}` : `${d}. ${m}. ${y}`;
};

function weekTable(week, parts, lang) {
  const today = czHoliday(parts.ymd) && week[7] ? 7 : parts.dow;
  const rows = DAY[lang === "en" ? "en" : "cs"]
    .map((name, i) => (week[i] ? `<tr${i === today ? ' class="nt-today"' : ""}><th scope="row">${name}</th><td>${esc(bandTxt(week[i], lang))}</td><td>${String(hours(week[i])).replace(".", lang === "en" ? "." : ",")} h</td></tr>` : ""))
    .join("");
  return `<div class="nt-scroll"><table class="nt-table"><thead><tr><th scope="col">${lang === "en" ? "Day" : "Den"}</th><th scope="col">${lang === "en" ? "Low tariff" : "Nízký tarif"}</th><th scope="col">${lang === "en" ? "Total" : "Celkem"}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function tariffPage({ origin, lang = "cs", q = "", now = Date.now() }) {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const path = tariffPath(lang);
  const parts = pragueParts(now);
  const found = q ? findTariff(q) : [];
  const preOk = parts.ymd >= PRE_HDO.valid.from && parts.ymd <= PRE_HDO.valid.to;
  const preStale = `<span class="nt-now is-vt">${L("program mimo platnost", "programme not valid")}</span>`;
  const title = L("Kdy běží nízký tarif elektřiny (HDO) – Praha a chytré elektroměry ČEZ | vypadlo.cz", "When does the low electricity tariff run (HDO) – Prague and ČEZ smart meters | vypadlo.cz");
  const desc = L(
    "Časy nízkého tarifu podle kódu povelu HDO PREdistribuce (Praha) a pásma NT pro chytré elektroměry ČEZ Distribuce. Hned uvidíte, jestli teď běží nízký, nebo vysoký tarif.",
    "Low tariff times by PREdistribuce HDO command code (Prague) and low-tariff bands for ČEZ Distribuce smart meters. See right away whether the low or high tariff is running now.",
  );
  const result = q
    ? found.length
      ? found
          .map(
            (c) => `<section class="card nt-result" id="vysledek"><h2>${c.dist === "pre" ? `${L("Povel", "Command")} ${esc(c.label)} – PREdistribuce` : `${L("Varianta", "Variant")} ${esc(c.label)} – ČEZ Distribuce`}</h2>
<p class="lead">${L("Teď", "Now")}: ${c.dist === "pre" && !preOk ? preStale : badge(tariffNow(c.week, parts), parts, lang)}</p>
<p class="meta">${esc(typeof c.use === "string" ? c.use : c.use[lang === "en" ? "en" : "cs"])}</p>${weekTable(c.week, parts, lang)}
<p><button type="button" class="btn secondary nt-save" data-save-hdo="${esc(c.id)}">${L("Uložit jako můj kód", "Save as my code")}</button> <span class="meta nt-saved" hidden>${L("Uloženo. Stav uvidíte nahoře na této stránce i na kartě adresy na úvodní stránce.", "Saved. You will see the status at the top of this page and on the address card on the home page.")}</span></p></section>`,
          )
          .join("")
      : `<section class="card nt-result" id="vysledek"><h2>${L("Kód nenalezen", "Code not found")}</h2><p>${L(
          `Kód „${esc(q)}“ v programu HDO PREdistribuce ani mezi variantami ČEZ není. Hledejte trojmístné číslo (např. 517) nebo označení povelu (např. A4B3DP1) ze štítku přijímače HDO. Jste-li v síti ČEZ nebo EG.D, použijte vyhledávání distributora níže.`,
          `Code “${esc(q)}” is not in the PREdistribuce HDO programme. Search for the three-digit number (e.g. 517) or the command label (e.g. A4B3DP1) from the HDO receiver. If you are on the ČEZ or EG.D grid, use the distributor's search below.`,
        )}</p></section>`
    : "";

  const preRows = PRE_HDO.codes
    .slice()
    .sort((a, b) => a.code - b.code)
    .map((c) => {
      const st = preOk ? tariffNow(c.week, parts) : null;
      return `<tr><th scope="row"><a href="${path}?kod=${c.code}#vysledek">${c.code}</a></th><td>${esc(c.povel)}</td><td class="nt-use">${esc(c.use)}</td><td>${String(hours(c.week[0])).replace(".", ",")} h</td><td>${st ? badge(st, parts, lang) : preStale}</td></tr>`;
    })
    .join("");
  const cezRows = CEZ_BANDS.map(
    (g) =>
      `<tr class="nt-group"><th colspan="3" scope="colgroup">${esc(g.group[lang === "en" ? "en" : "cs"])}</th></tr>` +
      g.variants
        .map((v) => {
          const st = tariffNow(v.week, parts);
          const txt = v.id === "VIKV1" ? L("pátek 12:00 – neděle 22:00", "Friday 12:00 – Sunday 22:00") : bandTxt(v.week[0], lang);
          return `<tr><th scope="row"><a href="${path}?kod=${encodeURIComponent(v.id)}#vysledek">${esc(v.id)}</a></th><td>${esc(txt)}</td><td>${badge(st, parts, lang)}</td></tr>`;
        })
        .join(""),
  ).join("");

  const crumbs = `<nav class="crumbs" aria-label="${L("Drobečková navigace", "Breadcrumb")}"><a href="${lang === "en" ? "/en/electricity" : "/elektrina"}">${L("Elektřina", "Electricity")}</a> › <span aria-current="page">${L("Nízký tarif", "Low tariff")}</span></nav>`;
  const body = `${crumbs}
<section class="card"><h1>${L("Kdy běží nízký tarif", "When the low tariff runs")}</h1>
<p class="lead">${L(
    "Časy nízkého tarifu (NT) určuje distributor, ne obchodník s elektřinou. Záleží na tom, jaký povel HDO má váš přijímač, nebo jakou variantu pásem má chytrý elektroměr.",
    "Low tariff (NT) times are set by the distribution operator, not by your electricity supplier. They depend on the HDO command of your ripple-control receiver, or on the band variant of your smart meter.",
  )}</p>
<form class="nt-form" method="get" action="${path}#vysledek"><label for="nt-kod">${L("Kód povelu HDO PREdistribuce (Praha) nebo varianta pásma chytrého elektroměru ČEZ", "PREdistribuce HDO command code (Prague) or ČEZ smart meter band variant")}</label>
<div class="nt-row"><input id="nt-kod" name="kod" value="${esc(q)}" inputmode="text" autocomplete="off" placeholder="${L("např. 517, A4B3DP1 nebo AKU8V1", "e.g. 517, A4B3DP1 or AKU8V1")}" maxlength="20"><button type="submit">${L("Zobrazit časy", "Show times")}</button></div>
<p class="meta">${L("Kód je na štítku přijímače HDO u elektroměru, případně na faktuře nebo v zákaznickém portálu distributora.", "The code is on the label of the HDO receiver next to the meter, or on your bill or in the distributor's customer portal.")}</p></form></section>
<section class="card nt-mine" id="muj-kod" hidden></section>
${result}
<section class="card"><h2>${L("Praha a Roztoky – PREdistribuce", "Prague and Roztoky – PREdistribuce")}</h2>
<p>${L(`Program povelů HDO platný od ${fmtDate(PRE_HDO.valid.from, lang)} do ${fmtDate(PRE_HDO.valid.to, lang)}. Ve dnech státních svátků platí zvláštní časy. Číslo povelu otevře týdenní přehled.`, `HDO command programme valid from ${fmtDate(PRE_HDO.valid.from, lang)} to ${fmtDate(PRE_HDO.valid.to, lang)}. Public holidays have their own times. The command number opens the weekly schedule.`)}</p>
<div class="nt-scroll"><table class="nt-table"><thead><tr><th scope="col">${L("Kód", "Code")}</th><th scope="col">${L("Povel", "Command")}</th><th scope="col">${L("Použití (sazba)", "Use (rate)")}</th><th scope="col">${L("NT v pondělí", "NT on Monday")}</th><th scope="col">${L("Teď", "Now")}</th></tr></thead><tbody>${preRows}</tbody></table></div>
<p class="meta">${L("Zdroj", "Source")}: <a href="${PRE_PAGE}" rel="noopener">PREdistribuce – HDO a TOU tabulky</a>. ${L("Časy jsou podle PRE informativní a distributor je může změnit. Chytré elektroměry PRE (TOU tabulky) tu zatím nejsou.", "According to PRE the times are informative and may change. PRE smart meters (TOU tables) are not included yet.")}</p></section>
<section class="card"><h2>${L("Chytré elektroměry ČEZ Distribuce", "ČEZ Distribuce smart meters")}</h2>
<p>${L("Odběrná místa s průběhovým (chytrým) měřením v síti ČEZ mají pevná pásma NT, stejná každý den. Variantu najdete na faktuře nebo v portálu ČEZ Distribuce.", "Supply points with interval (smart) metering on the ČEZ grid have fixed low-tariff bands, the same every day. You will find the variant on your bill or in the ČEZ Distribuce portal.")}</p>
<div class="nt-scroll"><table class="nt-table"><thead><tr><th scope="col">${L("Varianta", "Variant")}</th><th scope="col">${L("Nízký tarif", "Low tariff")}</th><th scope="col">${L("Teď", "Now")}</th></tr></thead><tbody>${cezRows}</tbody></table></div>
<p class="meta">${L("Zdroj", "Source")}: <a href="${CEZ_PDF}" rel="noopener">${L("ČEZ Distribuce – Pásma platnosti VT a NT pro průběhová měření (PDF)", "ČEZ Distribuce – HT and LT bands for interval metering (PDF)")}</a>.</p></section>
<section class="card"><h2>${L("Přijímač HDO v síti ČEZ nebo EG.D", "HDO receiver on the ČEZ or EG.D grid")}</h2>
<p>${L(
    `ČEZ Distribuce (většina Čech a severní Morava) a EG.D (jižní Čechy a jižní Morava) zveřejňují časy spínání HDO jen ve vlastním vyhledávání podle kódu povelu: <a href="${CEZ_HDO}" rel="noopener">ČEZ Distribuce – Kdy mi běží nízký tarif</a>, <a href="${EGD_HDO}" rel="noopener">EG.D – vyhledání času spínání HDO</a>.`,
    `ČEZ Distribuce (most of Bohemia and northern Moravia) and EG.D (southern Bohemia and southern Moravia) publish HDO switching times only in their own search by command code: <a href="${CEZ_HDO}" rel="noopener">ČEZ Distribuce – low tariff times</a>, <a href="${EGD_HDO}" rel="noopener">EG.D – HDO switching times</a>.`,
  )}</p></section>
<p class="meta">${L(`Stav „teď“ podle pražského času ${hhmm(parts.min)}${czHoliday(parts.ymd) ? ", dnes je státní svátek" : ""}. Spínání HDO se může od tabulky o pár minut lišit. Ceny elektřiny po hodinách: <a href="/statistiky">Statistiky</a>.`, `“Now” is based on Prague time ${hhmm(parts.min)}${czHoliday(parts.ymd) ? ", today is a public holiday" : ""}. Actual HDO switching may differ from the table by a few minutes. Hourly electricity prices: <a href="/en/statistics">Statistics</a>.`)}</p>
<script>(function(){var K="vypadlo.hdo",box=document.getElementById("muj-kod");
document.addEventListener("click",function(e){var b=e.target.closest("[data-save-hdo]");if(!b)return;try{localStorage.setItem(K,b.dataset.saveHdo)}catch(x){}var s=b.parentNode.querySelector(".nt-saved");if(s)s.hidden=false;show()});
function show(){var k;try{k=localStorage.getItem(K)}catch(x){}if(!k){box.hidden=true;return}
fetch("/api/tarif?kod="+encodeURIComponent(k)+"&lang=${lang}").then(function(r){return r.json()}).then(function(j){if(!j.found){box.hidden=true;return}
box.innerHTML='<h2>${L("Můj kód", "My code")} '+esc(j.label)+'</h2><p class="lead">${L("Teď", "Now")}: <span class="nt-now '+(j.nt?"is-nt":"is-vt")+'">'+esc(j.text)+'</span></p><p class="meta">'+esc(j.use)+' · <a href="?kod='+encodeURIComponent(j.id)+'#vysledek">${L("Týdenní přehled", "Weekly schedule")}</a> · <button type="button" class="linklike" data-forget-hdo>${L("Zapomenout", "Forget")}</button></p>';box.hidden=false}).catch(function(){})}
document.addEventListener("click",function(e){if(!e.target.closest("[data-forget-hdo]"))return;try{localStorage.removeItem(K)}catch(x){}box.hidden=true});
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
show()})()</script>`;
  const head = `<style>.nt-form label{display:block;font-weight:700;margin:14px 0 6px}.nt-row{display:flex;gap:8px;flex-wrap:wrap}.nt-row input{flex:1 1 220px;min-width:0;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:var(--r-m);background:var(--surface);color:var(--ink)}.nt-row button{font:inherit;font-weight:700;padding:10px 16px;border:0;border-radius:var(--r-m);background:var(--accent);color:#fff;cursor:pointer}
.nt-scroll{overflow-x:auto}.nt-table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}.nt-table th,.nt-table td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.nt-table td:last-child{white-space:nowrap}.nt-use{min-width:200px}
.nt-group th{background:var(--surface-2);font-weight:700}.nt-group small{font-weight:400;color:var(--muted)}.nt-today{background:var(--surface-2)}.nt-today th{font-weight:700}
.nt-now{display:inline-block;padding:2px 8px;border-radius:999px;font-size:var(--fs-s);font-weight:700;border:1px solid currentColor}.nt-now.is-nt{color:var(--ok)}.nt-now.is-vt{color:var(--muted)}
.nt-result .lead,.nt-mine .lead{margin:6px 0 8px}.linklike{background:none;border:0;padding:0;font:inherit;color:var(--accent);text-decoration:underline;cursor:pointer}</style>`;
  const ld = [
    {
      "@type": "Dataset",
      name: L("Časy nízkého tarifu elektřiny (HDO) PREdistribuce a pásma NT ČEZ Distribuce", "Low electricity tariff times (HDO) of PREdistribuce and ČEZ Distribuce LT bands"),
      description: desc,
      temporalCoverage: `${PRE_HDO.valid.from}/${PRE_HDO.valid.to}`,
      spatialCoverage: "CZ",
      isAccessibleForFree: true,
      url: origin + path,
    },
  ];
  return pageShell({ lang, origin, path, altPath: tariffPath(lang === "en" ? "cs" : "en"), title, desc, body, ld, nav: "statistiky", head, robots: q ? "noindex, follow" : "index, follow" });
}
