// Stránka /statistiky – kde a kdy bývají výpadky vody. Vykresluje se na serveru
// (čitelné i bez JS); JS jen přidá mapu a tooltipy.

import { SPRITE, siteHeader, siteFooter } from "./icons.js";
import { hourLabels } from "./ote-prices.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// jazyk stránky – nastaví statsPage() (vykreslení je synchronní, proto stačí proměnná modulu)
let LG = "cs";
const L = (cs, en) => (LG === "en" ? en : cs);
const PERIODS = () => [
  [7, L("7 dní", "7 days")],
  [30, L("30 dní", "30 days")],
  [90, L("90 dní", "90 days")],
  [365, L("rok", "year")],
  [3650, L("vše", "all")],
];
const DAYS_CS = ["pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota", "neděle"];
const OPERATOR = { vakjno: "VAK Jablonné", tsdb: "TSDB", tkopr: "TEPLO Kopřivnice", mbpk: "MěBP Kralupy", cenergy: "C-Energy", tot: "Teplárna Otrokovice", vodakva: "VODAKVA", vakhb: "VaK Havlíčkův Brod", vakbv: "VaK Břeclav", vakpce: "VAK Pardubice", spvs: "ŠPVS", vakkm: "VaK Kroměříž", vakmb: "VaK Mladá Boleslav", pvk: "PVK", scvk: "SčVK", "vodarna-plzen": "Vodárna Plzeň", bvk: "BVK", ovak: "OVAK", vas: "VAS", smvak: "SmVaK", pre: "PREdistribuce", cezd: "ČEZ Distribuce", egd: "EG.D", distep: "DISTEP", vakhod: "VaK Hodonín", vakbr: "VaK Bruntál", ptas: "Pražská teplárenská", vecr: "Veolia Energie", pltep: "Plzeňská teplárenská", eop: "EOP", tb: "Teplárny Brno", khp: "KHP", cezt: "ČEZ Teplárenská", vakvyskov: "VaK Vyškov", vakrk: "VaK Rychnov", vakna: "VaK Náchod", vakprerov: "VaK Přerov", "veolia-scv": "1. SčV", "veolia-svas": "Středočeské vodárny", "veolia-vz": "Vodárna Zlín", "veolia-pribram": "Vodovody Příbram" };
const DAYS_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const NOTES_EN = [
  "Incidents come from the PVK list; the start is when an incident first appeared in the list (PVK refreshes it roughly every 30–60 minutes).",
  "Incidents already running when data collection started are counted, but not in start time and duration.",
  "Unplanned outages = supply interruptions from the Veolia map, with the start time given by the operator.",
];

const nf = (n) => new Intl.NumberFormat(LG === "en" ? "en-GB" : "cs-CZ").format(n);
const fmtDate = (iso) => new Date(iso).toLocaleDateString(LG === "en" ? "en-GB" : "cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: LG === "en" ? "short" : "numeric", year: "numeric" });
const plural = (n, one, few, many, en) => (LG === "en" ? `${nf(n)} ${n === 1 ? en[0] : en[1]}` : `${nf(n)} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`);
const havText = (n) => plural(n, "havárie", "havárie", "havárií", ["incident", "incidents"]);
const vylText = (n) => plural(n, "výluka", "výluky", "výluk", ["shutdown", "shutdowns"]);

function tile(value, label, note = "") {
  return `<div class="kpi"><div class="kpi-l">${esc(label)}</div><div class="kpi-v">${esc(value)}</div>${note ? `<div class="kpi-n">${esc(note)}</div>` : ""}</div>`;
}

const hrow = (r, series, max) => `<div class="hrow" tabindex="0" data-tip="${esc(r.tip)}">
  <span class="hl">${esc(r.nazev)}</span>
  <span class="ht"><span class="hb ${series}" style="width:${((r.value / max) * 100).toFixed(1)}%"></span></span>
  <span class="hv">${nf(r.value)}</span></div>`;

/**
 * Ilustrace zásobníku plynu: válcová nádrž s klenutou střechou, dvěma obručemi a žebříkem (vlastní zjednodušená kresba,
 * vlastník 10. 12.), naplněná zespodu do `full` % výšky pláště; čárkovaná čára = cíl EU 90 %. `muted` = loňský stav.
 */
export function gasTankSvg(full, { id, muted = false, label = "" }) {
  const f = Math.max(0, Math.min(100, Number(full) || 0));
  const top = 40; // horní hrana pláště
  const bottom = 158;
  const h = bottom - top;
  const level = bottom - h * (f / 100);
  const target = bottom - h * 0.9;
  const fill = muted ? "var(--muted)" : "var(--accent)";
  const rungs = Array.from({ length: 12 }, (_, i) => `<line x1="99" x2="109" y1="${(48 + i * 10).toFixed(0)}" y2="${(48 + i * 10).toFixed(0)}"/>`).join("");
  return `<svg class="gas-tank" viewBox="0 0 140 170" width="140" height="170" role="img" aria-label="${esc(label)}">
<defs><clipPath id="${id}"><rect x="20" y="${top}" width="100" height="${h}"/></clipPath></defs>
<path d="M17 ${top} Q70 12 123 ${top} Z" style="fill:var(--ink)" opacity=".55"/>
<rect x="62" y="17" width="16" height="9" rx="3" style="fill:var(--ink)" opacity=".6"/>
<rect x="20" y="${top}" width="100" height="${h}" style="fill:var(--surface)"/>
<g clip-path="url(#${id})"><rect x="20" y="${level.toFixed(1)}" width="100" height="${(bottom - level).toFixed(1)}" style="fill:${fill}" opacity="${muted ? ".75" : ".9"}"/></g>
<rect x="16" y="58" width="108" height="7" rx="3" style="fill:var(--ink)" opacity=".28"/>
<rect x="16" y="104" width="108" height="7" rx="3" style="fill:var(--ink)" opacity=".28"/>
<rect x="20" y="${top}" width="100" height="${h}" fill="none" style="stroke:var(--ink)" stroke-opacity=".6" stroke-width="3"/>
<g style="stroke:var(--ink)" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"><line x1="99" x2="99" y1="32" y2="${bottom}"/><line x1="109" x2="109" y1="32" y2="${bottom}"/>${rungs}</g>
<rect x="12" y="${bottom}" width="116" height="5" rx="2.5" style="fill:var(--ink)" opacity=".45"/>
<line x1="6" x2="134" y1="${target.toFixed(1)}" y2="${target.toFixed(1)}" style="stroke:var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/>
</svg>`;
}

/** Dva zásobníky vedle sebe: teď a loni ve stejný den, každý s popiskem nad hodnotou. */
function gasTanks(gas, pct, Lg) {
  const one = (full, { id, muted, title, sub }) =>
    `<figure class="gas-fig${muted ? " gas-ly" : ""}">${gasTankSvg(full, { id, muted, label: `${title}: ${pct(full)}` })}<figcaption><span class="gas-cap">${esc(title)}</span><strong>${esc(pct(full))}</strong><span class="gas-sub">${esc(sub)}</span></figcaption></figure>`;
  return `<div class="gas-pair">${one(gas.full, { id: "gas-now", title: Lg("Teď", "Now"), sub: gas.dayTxt })}${
    gas.lastYearFull != null ? one(gas.lastYearFull, { id: "gas-ly", muted: true, title: Lg("Loni", "Last year"), sub: Lg("stejný den", "same day") }) : ""
  }</div><p class="gas-legend"><svg width="26" height="6" aria-hidden="true"><line x1="0" x2="26" y1="3" y2="3" style="stroke:var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/></svg>${Lg("cíl EU: 90 % na začátku zimy", "EU target: 90% at the start of winter")}</p>`;
}

/** Zásobníky plynu v ČR (GIE AGSI+) – jen v topné sezóně; ukazatel s čárkou cíle EU 90 %. */
export function gasSection(gas, lang = LG) {
  if (!gas || typeof gas.full !== "number") return "";
  const Lg = (cs, en) => (lang === "en" ? en : cs);
  const pct = (n) => (n == null ? "–" : `${(lang === "en" ? n.toFixed(1) : n.toFixed(1).replace(".", ","))} %`);
  const pp = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${(lang === "en" ? Math.abs(n).toFixed(1) : Math.abs(n).toFixed(1).replace(".", ","))} ${Lg("p. b.", "pp")}`;
  const [y, m, d] = gas.date.split("-");
  const day = lang === "en" ? `${Number(d)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m) - 1]} ${y}` : `${Number(d)}. ${Number(m)}. ${y}`;
  const week = gas.weekAgoFull != null ? gas.full - gas.weekAgoFull : null;
  const yoy = gas.lastYearFull != null ? gas.full - gas.lastYearFull : null;
  const notes = [
    week != null ? `${Lg("za týden", "in a week")} ${pp(week)}` : null,
    yoy != null ? `${Lg("proti loňsku", "vs. last year")} ${pp(yoy)}` : null,
    gas.consumptionFull != null ? Lg(`zásoba na ${pct(gas.consumptionFull)} roční spotřeby ČR`, `stock equals ${pct(gas.consumptionFull)} of annual Czech consumption`) : null,
  ].filter(Boolean);
  return `<section class="card sec" aria-labelledby="h-gas">
<header class="sec-h"><h2 id="h-gas">${Lg("Zásobníky plynu v Česku", "Gas storage in Czechia")}</h2>
<p class="meta">${Lg("Kolik plynu je v podzemních zásobnících na území ČR. V topné sezóně plyn ubývá, v létě se doplňuje. Údaj za plynárenský den, obnovuje se jednou denně.", "How much gas is held in underground storage in Czechia. It falls during the heating season and is refilled in summer. Figure per gas day, updated daily.")}</p></header>
<div class="gas">${gasTanks({ ...gas, dayTxt: day }, pct, Lg)}
<p class="meta">${esc(notes.join(" · "))}</p></div>
<p class="more-link"><a href="${lang === "en" ? "/en/statistics/gas-storage" : "/statistiky/zasobniky-plynu"}">${Lg("Historie naplnění", "Filling history")} →</a></p>
<p class="meta">${Lg("Zdroj", "Source")}: <a href="https://agsi.gie.eu/" rel="noopener">GIE AGSI+</a> (Gas Infrastructure Europe).</p>
</section>`;
}

/** Ceny elektřiny na zítřek z denního trhu OTE (ADR 0037): sloupce po hodinách, nejlevnější a nejdražší hodina. */
export function otePricesSection(pick, lang = LG) {
  if (!pick?.prices?.length) return "";
  const Lo = (cs, en) => (lang === "en" ? en : cs);
  const p = pick.prices;
  const max = Math.max(...p);
  const sorted = [...p].sort((a, b) => a - b);
  const cheapLimit = sorted[Math.floor(p.length / 4) - 1];
  let lo = 0;
  let hi = 0;
  p.forEach((v, i) => {
    if (v < p[lo]) lo = i;
    if (v > p[hi]) hi = i;
  });
  const n = (v) => (lang === "en" ? String(Math.round(v)) : String(Math.round(v)));
  // popisky podle skutečných hodin (23/25 h při změně času) a výška sloupců od nuly i se zápornými cenami (review 14. 12.)
  const labels = hourLabels(p.length);
  const base = Math.min(0, sorted[0]);
  const span = Math.max(max - base, 1);
  const pct = (v) => ((v - base) / span) * 100;
  const [y, m, d] = pick.day.split("-");
  const dayTxt = lang === "en" ? `${Number(d)}/${Number(m)}/${y}` : `${Number(d)}. ${Number(m)}. ${y}`;
  const bars = p
    .map((v, i) => `<i class="${i === hi ? "hi" : v <= cheapLimit ? "lo" : ""}" style="height:${Math.max(3, Math.round(pct(v)))}%" title="${labels[i]}: ${n(v)} €/MWh"></i>`)
    .join("");
  return `<section class="card sec" aria-labelledby="h-ote">
<header class="sec-h"><h2 id="h-ote">${pick.tomorrow ? Lo("Elektřina zítra: kdy je nejlevnější", "Electricity tomorrow: cheapest hours") : Lo("Elektřina dnes: ceny po hodinách", "Electricity today: hourly prices")}</h2>
<p class="meta">${Lo("Velkoobchodní cena z denního trhu (bez distribuce, poplatků a DPH) – užitečné hlavně pro spotový tarif. Zítřejší ceny se zveřejňují kolem 13. hodiny.", "Wholesale day-ahead price (without distribution, fees and VAT) – useful mainly for spot tariffs. Tomorrow's prices are published around 1 pm.")}</p></header>
<p class="ote-sum">${esc(dayTxt)}: <strong class="ote-lo">${Lo("nejlevněji", "cheapest")} ${labels[lo]}</strong> (${n(p[lo])} €/MWh) · <strong class="ote-hi">${Lo("nejdráž", "most expensive")} ${labels[hi]}</strong> (${n(p[hi])} €/MWh)</p>
<div class="ote-chart"><div class="ote-y" aria-hidden="true"><span style="bottom:100%">${n(max)} €</span><span style="bottom:${pct(sorted[0]).toFixed(1)}%">${n(sorted[0])} €</span><span class="ote-unit">€/MWh</span></div>
<div class="ote-plot"><i class="ote-g" style="bottom:100%"></i><i class="ote-g" style="bottom:${pct(sorted[0]).toFixed(1)}%"></i>
<div class="ote-bars" role="img" aria-label="${esc(Lo(`Ceny po hodinách od ${n(sorted[0])} do ${n(max)} eur za MWh`, `Hourly prices from ${n(sorted[0])} to ${n(max)} euros per MWh`))}">${bars}</div></div></div>
<div class="ote-axis" aria-hidden="true"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>24 h</span></div>
<p class="meta">${Lo("Zelené = nejlevnější čtvrtina hodin. Zdroj", "Green = cheapest quarter of hours. Source")}: <a href="https://www.ote-cr.cz/cs/kratkodobe-trhy/elektrina/denni-trh" rel="noopener">OTE, a.s.</a></p>
</section>`;
}

/** Vodorovné pruhy (jedna řada); prvních `limit` řádků, zbytek pod „Další“. rows: [{nazev, value, tip}] */
function hbars(rows, { series = "hav", empty = L("Zatím žádná data.", "No data yet."), limit = 10 } = {}) {
  if (!rows.length) return `<p class="muted">${esc(empty)}</p>`;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const head = rows.slice(0, limit).map((r) => hrow(r, series, max)).join("");
  const rest = rows.slice(limit);
  return `<div class="hbars">${head}</div>${
    rest.length ? `<details class="more"><summary>${esc(L(`Dalších ${rest.length}`, `${rest.length} more`))}</summary><div class="hbars">${rest.map((r) => hrow(r, series, max)).join("")}</div></details>` : ""
  }`;
}

/**
 * Sloupce, volitelně dvě řady vedle sebe. slots: [{label, short, values:[a,b]}]
 * series: [{key, name}] – pořadí odpovídá values.
 */
const EMPTY_WHEN = () =>
  L(
    "Zatím málo dat. Graf se plní, jak přibývají nové havárie a výluky (ty, které už trvaly při spuštění sběru, se do času začátku nepočítají).",
    "Not enough data yet. The chart fills in as new incidents and shutdowns come in (those already running when collection started are not counted by start time).",
  );

/** Zaokrouhlení maxima osy nahoru na „hezké“ číslo (1, 2, 3, 4, 5, 6, 8 × 10^k). */
function niceMax(v) {
  if (v <= 6) return Math.max(1, Math.ceil(v));
  const k = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((x) => x * k).find((x) => x >= v);
}

function columns(slots, series, { tickEvery = 1, title = "" } = {}) {
  if (!slots.some((s) => s.values.some((v) => v > 0))) return `${title}<p class="muted">${esc(EMPTY_WHEN())}</p>`;
  const max = niceMax(Math.max(1, ...slots.flatMap((s) => s.values)));
  const legend =
    series.length > 1
      ? `<div class="legend-row">${series.map((s) => `<span><i class="key ${s.key}"></i>${esc(s.name)}</span>`).join("")}</div>`
      : "";
  const cols = slots
    .map((s) => {
      const tip = [s.label, ...series.map((x, j) => `${x.name}: ${nf(s.values[j])}`)].join("\n");
      const bars = s.values
        .map((v, j) => `<span class="cb ${series[j].key}" style="height:${v ? Math.max(2, (v / max) * 100).toFixed(1) : 0}%"></span>`)
        .join("");
      return `<div class="col" tabindex="0" data-tip="${esc(tip)}"><div class="cbars">${bars}</div></div>`;
    })
    .join("");
  const half = max / 2;
  const grid = [
    `<span class="gl" style="bottom:100%"><i>${nf(max)}</i></span>`,
    Number.isInteger(half) ? `<span class="gl" style="bottom:50%"><i>${nf(half)}</i></span>` : "",
    `<span class="gl base" style="bottom:0"><i>0</i></span>`,
  ].join("");
  const ticks = slots.map((s, i) => `<span>${i % tickEvery === 0 ? esc(s.short) : ""}</span>`).join("");
  return `<div class="chart">${title}${legend}<div class="plot" style="--n:${slots.length}">${grid}${cols}</div><div class="xaxis" style="--n:${slots.length}">${ticks}</div></div>`;
}

function table(head, rows) {
  return `<details class="tbl"><summary>${L("Zobrazit jako tabulku", "Show as a table")}</summary><table><thead><tr>${head
    .map((h) => `<th>${esc(h)}</th>`)
    .join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
}

/** Odkaz na stránku Elektřina v Česku teď s jedním číslem (ADR 0039). */
export function electricityTeaser(now, lang = LG) {
  if (!now) return "";
  const Le = (cs, en) => (lang === "en" ? en : cs);
  const f = (v) => `${new Intl.NumberFormat(lang === "en" ? "en-GB" : "cs-CZ").format(Math.round(Math.abs(v)))} MW`;
  const bal = now.netFlows ?? now.balance;
  return `<section class="card sec" aria-labelledby="h-el">
<header class="sec-h"><h2 id="h-el">${Le("Elektřina v Česku teď", "Electricity in Czechia now")}</h2></header>
<p class="ote-sum">${Le("Spotřeba", "Load")} <strong>${f(now.load)}</strong> · ${bal >= 0 ? Le("vývoz", "exports") : Le("dovoz", "imports")} <strong>${f(bal)}</strong></p>
<p class="more-link"><a href="${lang === "en" ? "/en/electricity" : "/elektrina"}">${Le("Výroba podle zdrojů a toky přes hranice", "Generation by source and cross-border flows")} →</a></p>
</section>`;
}

export function statsPage({ origin, stats, gas = null, ote = null, el = null, lang = "cs" }) {
  LG = lang;
  const base = lang === "en" ? "/en/statistics" : "/statistiky";
  const s = stats.souhrn;
  const dni = stats.dni;
  const since = stats.sbiraniOd ? fmtDate(stats.sbiraniOd) : null;
  const collectingDays = stats.sbiraniOd ? (Date.now() - Date.parse(stats.sbiraniOd)) / 86400000 : 0;

  const periodNav = PERIODS().map(([d, label]) =>
    d === dni ? `<span class="on" aria-current="page">${label}</span>` : `<a href="${base}?dni=${d}">${label}</a>`,
  ).join("");

  const notice = !since
    ? `<p class="notice"><svg class="ic" aria-hidden="true"><use href="#i-info"/></svg><span>${L("Sběr dat se právě spouští. Statistiky se budou plnit průběžně.", "Data collection is just starting. The statistics will fill in over time.")}</span></p>`
    : collectingDays < dni && dni < 3650
      ? `<p class="notice"><svg class="ic" aria-hidden="true"><use href="#i-info"/></svg><span>${L(`Data sbíráme od ${esc(since)}, takže zatím pokrývají jen ${esc(plural(Math.max(1, Math.round(collectingDays)), "den", "dny", "dní", ["day", "days"]))} z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.`, `We have been collecting data since ${esc(since)}, so it covers only ${esc(plural(Math.max(1, Math.round(collectingDays)), "den", "dny", "dní", ["day", "days"]))} of the selected period. Shutdowns from the Veolia map go further back.`)}</span></p>`
      : "";

  const tiles = [
    tile(nf(s.havarie), L("Havárie celkem", "Incidents in total")),
    tile(nf(s.havarieSOmezenim), L("S omezením dodávky", "Affecting supply")),
    tile(nf(s.havarieSCisternou), L("S cisternou", "With a tanker")),
    tile(nf(s.neplanovaneVyluky), L("Neplánované výluky", "Unplanned outages")),
    tile(nf(s.planovaneVyluky), L("Plánované výluky", "Planned shutdowns")),
    tile(s.medianTrvaniHodin == null ? "–" : `${LG === "en" ? s.medianTrvaniHodin : String(s.medianTrvaniHodin).replace(".", ",")} h`, L("Medián trvání", "Median duration"), L("havárie s omezením", "incidents affecting supply")),
  ].join("");

  const mcRows = stats.mestskeCasti.map((r) => ({ nazev: r.nazev, value: r.havarie, tip: `${r.nazev}\n${havText(r.havarie)}\n${L("z toho s omezením dodávky", "affecting supply")}: ${nf(r.omezeni)}` }));
  const coRows = stats.castiObce.map((r) => ({ nazev: r.nazev, value: r.havarie, tip: `${r.nazev}\n${havText(r.havarie)}\n${L("z toho s omezením dodávky", "affecting supply")}: ${nf(r.omezeni)}` }));
  const ulRows = stats.ulice.map((r) => ({ nazev: r.nazev, value: r.havarie, tip: `${r.nazev}\n${havText(r.havarie)}\n${L("z toho s omezením dodávky", "affecting supply")}: ${nf(r.omezeni)}` }));
  const uvRows = stats.uliceVyluk.map((r) => ({ nazev: r.nazev, value: r.vyluky, tip: `${r.nazev}\n${vylText(r.vyluky)}` }));

  const series = [
    { key: "hav", name: L("Havárie", "Incidents") },
    { key: "vyl", name: L("Neplánované výluky", "Unplanned outages") },
  ];
  const hourSlots = stats.hodiny.map((h) => ({ label: `${h.hodina}:00–${h.hodina}:59`, short: String(h.hodina), values: [h.havarie, h.vyluky] }));
  const daySlots = stats.dny.map((d, i) => ({ label: LG === "en" ? DAYS_EN[i] : d.nazev, short: (LG === "en" ? DAYS_EN[i] : d.nazev).slice(0, 2), values: [d.havarie, d.vyluky] }));
  const trend = stats.poDnech.slice(-120);
  const trendSlots = trend.map((d) => {
    const [, m, day] = d.datum.split("-");
    return { label: `${Number(day)}. ${Number(m)}.`, short: `${Number(day)}. ${Number(m)}.`, values: [d.havarie] };
  });

  // všechny služby a zdroje v Česku (jednotná evidence výpadků)
  const all = stats.vsechnySluzby;
  const UT = {
    voda: [L("Voda", "Water"), "/odstavky-vody", "/en/water-outages", "drop"],
    elektrina: [L("Elektřina", "Power"), "/vypadky-proudu", "/en/power-outages", "bolt"],
    teplo: [L("Teplo", "Heating"), "/vypadky-tepla", "/en/heating-outages", "flame"],
  };
  const utilKpi = ([k, [name, cs, en, icon]]) => {
    const u = all.sluzby[k] || { celkem: 0, poruchy: 0, planovane: 0, ted: 0 };
    const sum = Math.max(1, u.poruchy + u.planovane);
    return `<a class="kpi kpi-u u-${k}" href="${LG === "en" ? en : cs}">
<div class="kpi-l"><svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>${esc(name)}${u.ted ? `<span class="now" title="${esc(L("právě probíhá", "ongoing now"))}">${esc(L("teď", "now"))} ${nf(u.ted)}</span>` : ""}</div>
<div class="kpi-v">${nf(u.celkem)}</div>
<div class="mix" aria-hidden="true"><i class="f" style="width:${((u.poruchy / sum) * 100).toFixed(1)}%"></i><i class="p" style="width:${((u.planovane / sum) * 100).toFixed(1)}%"></i></div>
<div class="kpi-n">${k === "elektrina" && !u.poruchy ? `<span title="${esc(L("Zdroje elektřiny dávají veřejně jen plánované odstávky.", "Power sources publish only planned shutdowns."))}">${esc(L("poruchy zatím nesledujeme", "faults not tracked yet"))}</span>` : `<span><i class="dot f"></i>${esc(L("poruchy", "faults"))} ${nf(u.poruchy)}</span>`}<span><i class="dot p"></i>${esc(L("plánované", "planned"))} ${nf(u.planovane)}</span></div></a>`;
  };
  const hours = (n) => (n == null ? "–" : `${LG === "en" ? n : String(n).replace(".", ",")} h`);
  const faults = [{ key: "hav", name: L("Poruchy", "Faults") }];
  const allSection = all
    ? `<section class="card sec" aria-labelledby="h-cr">
<header class="sec-h"><h2 id="h-cr">${L("Voda, proud a teplo v celém Česku", "Water, power and heating across Czechia")}</h2>
<p class="meta">${L("Ze všech sledovaných zdrojů (vodárny, distributoři elektřiny, teplárny) za vybrané období, bez zrušených odstávek.", "From all monitored sources (water companies, power distributors, heating plants) in the selected period, without cancelled shutdowns.")}</p></header>
<div class="kgrid kg-4">${Object.entries(UT).map(utilKpi).join("")}${tile(hours(all.medianTrvaniPoruchHodin), L("Medián trvání poruchy", "Median fault duration"), L("všechny služby", "all services"))}</div>
<div class="grid2 sep">
<div><h3>${L("Obce s nejvíc výpadky", "Towns with most outages")}</h3>${hbars(all.obce.map((o) => ({ nazev: o.nazev, value: o.celkem, tip: `${o.nazev}\n${L("voda", "water")}: ${nf(o.voda || 0)} · ${L("proud", "power")}: ${nf(o.elektrina || 0)} · ${L("teplo", "heating")}: ${nf(o.teplo || 0)}` })))}
<p class="more-link"><a href="${LG === "en" ? "/en/towns" : "/obce"}">${L("Všechny obce", "All towns")} →</a></p></div>
<div><h3>${L("Podle provozovatele", "By operator")}</h3>${hbars(all.provozovatele.map((p) => ({ nazev: OPERATOR[p.provider] || (p.provider.startsWith("veolia-") ? `Veolia ${p.provider.slice(7).toUpperCase()}` : p.provider.toUpperCase()), value: p.pocet, tip: `${OPERATOR[p.provider] || p.provider}\n${nf(p.pocet)}` })), { series: "vyl" })}
<p class="more-link"><a href="${LG === "en" ? "/en/sources" : "/zdroje"}">${L("Přehled zdrojů", "Data sources")} →</a></p></div>
</div>
<div class="grid-21 sep">
${columns(all.hodiny.map((v, h) => ({ label: `${h}:00–${h}:59`, short: String(h), values: [v] })), faults, { tickEvery: 3, title: `<h3>${L("Hodina, kdy porucha začala", "Hour the fault started")}</h3>` })}
${columns(all.dny.map((v, i) => ({ label: LG === "en" ? DAYS_EN[i] : DAYS_CS[i], short: (LG === "en" ? DAYS_EN[i] : DAYS_CS[i]).slice(0, 2), values: [v] })), faults, { title: `<h3>${L("Den v týdnu", "Day of the week")}</h3>` })}
</div>
</section>`
    : "";

  const mapData = JSON.stringify(stats.mapa.slice(0, 500)).replace(/</g, "\\u003c");
  const title = L("Statistiky výpadků vody, proudu a tepla – kde a kdy | vypadlo.cz", "Water, power and heating outage statistics – where and when | vypadlo.cz");
  const desc = L(
    "Kde a kdy nejčastěji vypadává voda: havárie v Praze podle městských částí a ulic, výluky vodáren skupiny Veolia, denní doba a dny v týdnu. Průběžně sbíraná data.",
    "Where and when water outages happen most: Prague incidents by district and street, outages of Veolia water companies, time of day and weekday. Continuously collected data.",
  );

  const body = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(origin)}${base}"><link rel="alternate" hreflang="cs" href="${esc(origin)}/statistiky"><link rel="alternate" hreflang="en" href="${esc(origin)}/en/statistics"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(origin)}/${lang === "en" ? "og-en.jpg" : "og.jpg"}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/vendor/leaflet/leaflet.css"><link rel="stylesheet" href="/style.css"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>
:root{--s-hav:#0b5cab;--s-vyl:#e8890c;--track:color-mix(in srgb,var(--line) 55%,transparent)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--s-hav:#4c8fd8;--s-vyl:#d0802a}}:root[data-theme="dark"]{--s-hav:#4c8fd8;--s-vyl:#d0802a}
.stats{gap:24px;padding-bottom:12px}
.page-h{display:grid;gap:12px;margin-top:8px}
.page-h h1{font-size:var(--fs-xxl);font-weight:800;line-height:1.15}
.page-h .lead{color:var(--muted);max-width:68ch}
.seg{display:flex;flex-wrap:wrap;gap:4px;padding:4px;background:var(--surface);border:1px solid var(--line);border-radius:999px;width:max-content;max-width:100%}
.seg a,.seg span{padding:6px 14px;border-radius:999px;font-size:var(--fs-s);font-weight:600;color:var(--ink);text-decoration:none}
.seg a:hover{background:var(--surface-2)}
.seg .on{background:var(--accent);color:#fff}
.notice{background:var(--accent-soft);border-radius:var(--r-m);padding:10px 14px;font-size:var(--fs-s);color:var(--ink);display:flex;gap:8px;align-items:flex-start}
.notice .ic{color:var(--accent);margin-top:2px}
.sec{display:grid;gap:28px;padding:18px 16px}
@media (min-width:760px){.sec{padding:28px}}
.sec-h h2{line-height:1.25}.sec-h .meta{margin-top:6px;max-width:75ch}
.sec h3{font-size:var(--fs-m);font-weight:700;margin:0 0 14px}
.sep{border-top:1px solid var(--line);padding-top:28px}
.ote-sum{margin-top:12px}.ote-lo{color:var(--ok)}.ote-hi{color:var(--out)}
.ote-chart{display:grid;grid-template-columns:52px 1fr;margin-top:30px}.ote-y{position:relative;height:140px;font-size:var(--fs-xs);color:var(--muted);font-variant-numeric:tabular-nums}.ote-y span{position:absolute;right:6px;transform:translateY(50%);white-space:nowrap}.ote-y .ote-unit{bottom:auto;top:-26px;transform:none}
.ote-plot{position:relative}.ote-g{position:absolute;left:0;right:0;height:0;border-top:1px dashed var(--line);z-index:1;pointer-events:none}
.ote-bars{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:3px;align-items:end;height:140px;border-bottom:1px solid var(--line)}.ote-bars i{display:block;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--accent) 35%,var(--surface-2))}.ote-bars i.lo{background:var(--ok)}.ote-bars i.hi{background:var(--out)}
.ote-axis{display:flex;justify-content:space-between;font-size:var(--fs-xs);color:var(--muted);margin:-22px 0 0 52px}
.gas{display:flex;flex-direction:column;gap:10px;margin-top:12px}.gas-pair{display:flex;flex-wrap:wrap;gap:8px 32px}.gas-fig{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px}.gas-fig figcaption{display:flex;flex-direction:column;align-items:center;line-height:1.2}.gas-cap{font-size:var(--fs-s);font-weight:700;color:var(--accent)}.gas-ly .gas-cap{color:var(--muted)}.gas-fig strong{font-size:1.6rem}.gas-ly strong{color:var(--muted)}.gas-sub{font-size:var(--fs-xs);color:var(--muted)}.gas-legend{display:flex;align-items:center;gap:8px;font-size:var(--fs-xs);color:var(--muted)}
.kgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:12px}
@media (min-width:900px){.kg-4{grid-template-columns:repeat(4,1fr)}.kg-6{grid-template-columns:repeat(6,1fr)}.kg-6 .kpi-l{min-height:3em;align-items:flex-start}}
.kpi{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0;padding:14px 16px;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-m);color:inherit;text-decoration:none}
a.kpi:hover{border-color:var(--accent)}
.kpi-l{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;color:var(--muted);font-size:var(--fs-s);font-weight:600}
.kpi-v{margin:2px 0;font-size:clamp(1.6rem,2.6vw,2.1rem);font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}
.kpi-n{display:flex;flex-wrap:wrap;gap:2px 12px;color:var(--muted);font-size:var(--fs-xs)}
.kpi-u{border-top:4px solid var(--u)}.kpi-u .kpi-l .ic{color:var(--u);width:18px;height:18px}
.u-voda{--u:#0b5cab}.u-elektrina{--u:#e0a100}.u-teplo{--u:#e8590c}
.mix{display:flex;height:6px;padding:0;margin:4px 0 2px;border-radius:999px;overflow:hidden;background:var(--track)}
.mix i{display:block;height:100%}.mix .f{background:var(--out)}.mix .p{background:var(--plan)}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px}
.dot.f{background:var(--out)}.dot.p{background:var(--plan)}
.now{margin-left:auto;padding:1px 8px;white-space:nowrap;border-radius:999px;background:var(--out-soft);color:var(--out);font-size:var(--fs-xs);font-weight:700}
.hbars{display:grid;gap:2px}
.hrow{display:grid;grid-template-columns:minmax(0,10em) 1fr 2.8em;align-items:center;gap:10px;margin:0 -6px;padding:4px 6px;border-radius:6px;outline-offset:2px}
.hrow:hover,.hrow:focus{background:var(--surface-2)}
.hl{font-size:var(--fs-s);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ht{display:block;height:10px;border-radius:999px;background:var(--track);overflow:hidden}
.hb{display:block;height:100%;min-width:3px;border-radius:999px}
.hb.hav,.cb.hav,.key.hav{background:var(--s-hav)}.hb.vyl,.cb.vyl,.key.vyl{background:var(--s-vyl)}
.hv{font-size:var(--fs-s);font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.more,.tbl{margin-top:8px}
.more summary,.tbl summary{display:inline-flex;align-items:center;gap:6px;padding:4px 0;color:var(--accent);font-size:var(--fs-s);font-weight:600;cursor:pointer;list-style:none}
.more summary::-webkit-details-marker,.tbl summary::-webkit-details-marker{display:none}
.more summary::before,.tbl summary::before{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg);transition:transform .15s}
.more[open] summary::before,.tbl[open] summary::before{transform:rotate(45deg)}
.more .hbars{margin-top:4px}
.more-link{margin-top:12px;font-size:var(--fs-s);font-weight:600}
.tbl table{border-collapse:collapse;width:100%;margin-top:6px;font-size:var(--fs-s)}.tbl td,.tbl th{border-bottom:1px solid var(--line);padding:5px 8px;text-align:left}.tbl th{color:var(--muted);font-weight:600}
.chart{min-width:0}
.legend-row{display:flex;flex-wrap:wrap;gap:6px 16px;margin:0 0 12px;font-size:var(--fs-s)}
.key{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:3px;vertical-align:-1px}
.plot{position:relative;display:grid;grid-template-columns:repeat(var(--n),1fr);gap:3px;height:170px;margin:10px 0 0 32px}
.gl{position:absolute;left:0;right:0;border-top:1px dashed var(--line);pointer-events:none}
.gl.base{border-top-style:solid}
.gl i{position:absolute;right:100%;top:0;transform:translateY(-50%);padding-right:8px;font-style:normal;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
.col{position:relative;z-index:1;display:flex;min-width:0;border-radius:4px;outline-offset:2px}
.col:hover,.col:focus{background:color-mix(in srgb,var(--accent) 9%,transparent)}
.cbars{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:2px}
.cb{flex:1;max-width:24px;border-radius:3px 3px 0 0}
.xaxis{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:3px;margin-left:32px;padding-top:6px;font-size:11px;color:var(--muted);text-align:center}
.xaxis span{white-space:nowrap}
#smap{height:300px;border-radius:var(--r-m);border:1px solid var(--line)}
@media (min-width:760px){#smap{height:420px}}
.tip{position:fixed;z-index:2000;pointer-events:none;background:var(--card);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:6px 9px;font-size:13px;white-space:pre-line;box-shadow:0 4px 14px rgba(0,0,0,.15);max-width:260px}
.tip b{display:block}
.grid2,.grid-21{display:grid;gap:28px 40px;min-width:0}
@media (min-width:760px){.grid2{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
@media (min-width:900px){.grid-21{grid-template-columns:minmax(0,2fr) minmax(0,1fr)}}
.sec.how{gap:14px}.how ul{margin:0;padding-left:1.2em;display:grid;gap:6px}
</style></head>
<body>${SPRITE}${siteHeader("statistiky", lang, lang === "en" ? "/statistiky" : "/en/statistics")}
<main><div class="wrap stack stats">
<header class="page-h">
<h1>${L("Kde a kdy vypadává voda, proud a teplo", "Where and when water, power and heating fail")}</h1>
<p class="lead">${L("Průběžně sbíraná data ze všech sledovaných zdrojů. Po najetí na graf nebo řádek uvidíte přesná čísla.", "Continuously collected data from all monitored sources. Hover over a chart or a row to see exact numbers.")}</p>
<nav class="seg" aria-label="${L("Období", "Period")}">${periodNav}</nav>
${notice}
</header>
${allSection}
${otePricesSection(ote, lang)}
${electricityTeaser(el, lang)}
${gasSection(gas, lang)}
<section class="card sec" aria-labelledby="h-pv">
<header class="sec-h"><h2 id="h-pv">${L("Praha a vodárny skupiny Veolia", "Prague and Veolia water companies")}</h2>
<p class="meta">${L("Podrobnější historie: havárie z přehledu PVK v Praze a výluky z mapy Veolie (Praha, střední Čechy, Plzeň, Zlín a další).", "More detailed history: incidents from the PVK list in Prague and outages from the Veolia map (Prague, Central Bohemia, Plzeň, Zlín and more).")}</p></header>
<div class="kgrid kg-6">${tiles}</div>
<div class="sep"><h3>${L("Mapa havárií v Praze", "Map of incidents in Prague")}</h3>
<div id="smap" aria-label="${L("Mapa havárií: velikost kruhu podle počtu havárií na místě", "Incident map: circle size shows the number of incidents at the place")}"></div></div>
<div class="grid2 sep">
<div><h3>${L("Havárie podle městských částí", "Incidents by district")}</h3>${hbars(mcRows)}
${table([L("Městská část", "District"), L("Havárie", "Incidents"), L("S omezením dodávky", "Affecting supply")], stats.mestskeCasti.map((r) => [r.nazev, nf(r.havarie), nf(r.omezeni)]))}</div>
<div><h3>${L("Havárie podle částí obce", "Incidents by neighbourhood")}</h3>${hbars(coRows)}</div>
</div>
<div class="grid2 sep">
<div><h3>${L("Ulice s nejvíc haváriemi", "Streets with most incidents")}</h3>${hbars(ulRows)}</div>
<div><h3>${L("Ulice nejčastěji dotčené výlukami", "Streets most often affected by outages")}</h3>${hbars(uvRows, { series: "vyl" })}
<p class="meta" style="margin-top:8px">${L("Stejný název ulice v různých obcích se sčítá.", "The same street name in different towns is counted together.")}</p></div>
</div>
<div class="sep">${columns(hourSlots, series, { tickEvery: 3, title: `<h3>${L("Hodina začátku havárie nebo výluky", "Hour the incident or outage started")}</h3>` })}
${table([L("Hodina", "Hour"), L("Havárie", "Incidents"), L("Neplánované výluky", "Unplanned outages")], stats.hodiny.map((h) => [`${h.hodina}:00`, nf(h.havarie), nf(h.vyluky)]))}</div>
<div class="grid2 sep">
<div>${columns(daySlots, series, { title: `<h3>${L("Den v týdnu", "Day of the week")}</h3>` })}
${table([L("Den", "Day"), L("Havárie", "Incidents"), L("Neplánované výluky", "Unplanned outages")], stats.dny.map((d, i) => [LG === "en" ? DAYS_EN[i] : d.nazev, nf(d.havarie), nf(d.vyluky)]))}</div>
<div>${trendSlots.length ? columns(trendSlots, [series[0]], { tickEvery: Math.max(1, Math.ceil(trendSlots.length / 6)), title: `<h3>${L("Nové havárie po dnech", "New incidents per day")}</h3>` }) : `<h3>${L("Nové havárie po dnech", "New incidents per day")}</h3><p class="muted">${L("Zatím žádná data.", "No data yet.")}</p>`}
${table([L("Den", "Day"), L("Nové havárie", "New incidents"), L("S omezením dodávky", "Affecting supply")], trend.map((d) => [d.datum, nf(d.havarie), nf(d.omezeni)]))}</div>
</div>
</section>

<section class="card sec how"><h2>${L("Jak počítáme", "How we count")}</h2><ul>${(LG === "en" ? NOTES_EN : stats.poznamky).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
<p>${L("Data pro vlastní analýzu", "Data for your own analysis")}: <a href="/api/stats?dni=${dni}">/api/stats?dni=${dni}</a> (JSON).</p></section>
</div></main>
${siteFooter(lang)}
<div class="tip" id="tip" hidden></div>
<script src="/vendor/leaflet/leaflet.js"></script>
<script>
(function(){
  var tip=document.getElementById("tip");
  function show(el,x,y){var t=(el.getAttribute("data-tip")||"").split("\\n");tip.textContent="";var b=document.createElement("b");b.textContent=t[0];tip.appendChild(b);tip.appendChild(document.createTextNode(t.slice(1).join("\\n")));tip.hidden=false;
    var r=tip.getBoundingClientRect();tip.style.left=Math.min(window.innerWidth-r.width-8,x+12)+"px";tip.style.top=Math.max(8,y-r.height-12)+"px";}
  document.addEventListener("pointermove",function(e){var el=e.target.closest&&e.target.closest("[data-tip]");if(el)show(el,e.clientX,e.clientY);else tip.hidden=true;});
  document.addEventListener("focusin",function(e){var el=e.target.closest&&e.target.closest("[data-tip]");if(!el)return;var r=el.getBoundingClientRect();show(el,r.left+r.width/2,r.top);});
  document.addEventListener("focusout",function(){tip.hidden=true;});
  var pts=${mapData};
  if(!window.L)return;
  var map=L.map("smap",{scrollWheelZoom:false}).setView([50.0755,14.4378],11);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  var color=getComputedStyle(document.documentElement).getPropertyValue("--s-hav").trim()||"#0b5cab";
  pts.forEach(function(p){
    var m=L.circleMarker([p.lat,p.lon],{radius:5+4*Math.sqrt(p.pocet),color:"#fff",weight:2,fillColor:color,fillOpacity:.7});
    var d=document.createElement("div");var b=document.createElement("strong");b.textContent=p.adresa;d.appendChild(b);
    d.appendChild(document.createElement("br"));d.appendChild(document.createTextNode((p.castObce?p.castObce+" · ":"")+p.pocet+${JSON.stringify(L("× havárie, s omezením ", "× incident, affecting supply "))}+p.omezeni+"×"));
    m.bindPopup(d).addTo(map);
  });
})();
</script></body></html>`;
  return new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
