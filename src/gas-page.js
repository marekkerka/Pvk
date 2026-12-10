// Podstránka /statistiky/zasobniky-plynu (EN /en/statistics/gas-storage): historie naplnění zásobníků plynu v ČR z GIE AGSI+
// (meta `gasHistory`, ADR 0035). Graf po dnech v roce – letos proti loňsku a předloňsku, čára cíle EU 90 %; souhrn a tabulka
// po měsících. Vykresluje se na serveru (inline SVG), bez skriptů.

import { pageShell, esc } from "./shell.js";
import { gasTankSvg } from "./stats-page.js";

export const gasPath = (lang) => (lang === "en" ? "/en/statistics/gas-storage" : "/statistiky/zasobniky-plynu");
const MONTHS = { cs: ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"], en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] };
const MONTH_FULL = { cs: ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"], en: MONTHS.en };

const dayOfYear = (d) => (Date.parse(`${d}T00:00:00Z`) - Date.parse(`${d.slice(0, 4)}-01-01T00:00:00Z`)) / 864e5;
const num1 = (n, lang) => (lang === "en" ? n.toFixed(1) : n.toFixed(1).replace(".", ","));
const fmtPct = (n, lang) => (n == null ? "–" : `${lang === "en" ? n.toFixed(1) : n.toFixed(1).replace(".", ",")} %`);
const fmtDay = (d, lang) => {
  const [y, m, dd] = d.split("-").map(Number);
  return lang === "en" ? `${dd} ${MONTHS.en[m - 1]} ${y}` : `${dd}. ${m}. ${y}`;
};

/** Souhrn z historie: poslední den, stejný den loni, letošní maximum a minimum, roky v grafu, hodnoty k 1. dni měsíce. */
export function gasHistorySummary(days) {
  if (!days?.length) return null;
  const [lastDay, lastFull] = days[days.length - 1];
  const year = Number(lastDay.slice(0, 4));
  const byDate = new Map(days);
  const ly = `${year - 1}${lastDay.slice(4)}`;
  const thisYear = days.filter(([d]) => d.startsWith(`${year}-`));
  const max = thisYear.reduce((a, b) => (b[1] > a[1] ? b : a), thisYear[0]);
  const min = thisYear.reduce((a, b) => (b[1] < a[1] ? b : a), thisYear[0]);
  const years = [year, year - 1, year - 2].filter((y) => days.some(([d]) => d.startsWith(`${y}-`)));
  const monthly = years.map((y) => ({ year: y, values: Array.from({ length: 12 }, (_, m) => byDate.get(`${y}-${String(m + 1).padStart(2, "0")}-01`) ?? null) }));
  return { lastDay, lastFull, lastYearSame: byDate.get(ly) ?? null, max, min, years, monthly };
}

/** Graf: osa x = den v roce, osa y = naplnění 0–100 %, jedna čára za rok. */
export function gasHistoryChart(days, years, lang = "cs") {
  const W = 720;
  const H = 300;
  const pad = { l: 44, r: 12, t: 12, b: 30 };
  const x = (doy) => pad.l + (doy / 365) * (W - pad.l - pad.r);
  const y = (f) => pad.t + (1 - f / 100) * (H - pad.t - pad.b);
  const style = [
    { stroke: "var(--accent)", w: 3.5, op: 1 },
    { stroke: "var(--muted)", w: 2, op: 0.9 },
    { stroke: "var(--muted)", w: 1.5, op: 0.45 },
  ];
  const lines = years
    .map((yr, i) => {
      const pts = days.filter(([d]) => d.startsWith(`${yr}-`)).map(([d, f]) => `${x(dayOfYear(d)).toFixed(1)},${y(f).toFixed(1)}`);
      if (pts.length < 2) return "";
      const s = style[i];
      return `<polyline points="${pts.join(" ")}" fill="none" style="stroke:${s.stroke}" stroke-width="${s.w}" stroke-opacity="${s.op}" stroke-linejoin="round"/>`;
    })
    .reverse()
    .join("");
  const grid = [0, 25, 50, 75, 100]
    .map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)" stroke-width="1"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" style="fill:var(--muted)">${v} %</text>`)
    .join("");
  const months = MONTHS[lang === "en" ? "en" : "cs"]
    .map((m, i) => `<text x="${x(dayOfYear(`2025-${String(i + 1).padStart(2, "0")}-01`) + 15).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" style="fill:var(--muted)">${m}</text>`)
    .join("");
  const target = `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(90)}" y2="${y(90)}" style="stroke:var(--ink)" stroke-width="1.5" stroke-dasharray="6 5"/><text x="${W - pad.r}" y="${y(90) - 5}" text-anchor="end" font-size="11" style="fill:var(--ink)">${lang === "en" ? "EU target 90%" : "cíl EU 90 %"}</text>`;
  return `<svg class="gas-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(lang === "en" ? `Gas storage filling by day of year, ${years.join(", ")}` : `Naplnění zásobníků po dnech v roce, ${years.join(", ")}`)}" style="width:100%;height:auto">${grid}${months}${target}${lines}</svg>`;
}

export function gasHistoryPage({ origin, lang = "cs", history, gas = null }) {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const sum = gasHistorySummary(history?.days);
  const path = gasPath(lang);
  const title = L("Zásobníky plynu v Česku – historie naplnění | vypadlo.cz", "Gas storage in Czechia – filling history | vypadlo.cz");
  const desc = sum
    ? L(`Zásobníky plynu v ČR jsou ${fmtDay(sum.lastDay, lang)} plné na ${fmtPct(sum.lastFull, lang)}. Graf naplnění po dnech letos proti minulým rokům a hodnoty po měsících.`, `Czech gas storage was ${fmtPct(sum.lastFull, lang)} full on ${fmtDay(sum.lastDay, lang)}. Daily filling this year against previous years and monthly values.`)
    : L("Historie naplnění zásobníků plynu v Česku.", "Gas storage filling history in Czechia.");
  const crumbs = `<nav class="crumbs" aria-label="${L("Drobečková navigace", "Breadcrumb")}"><a href="${lang === "en" ? "/en/statistics" : "/statistiky"}">${L("Statistiky", "Statistics")}</a> › <span aria-current="page">${L("Zásobníky plynu", "Gas storage")}</span></nav>`;
  if (!sum) {
    return pageShell({ lang, origin, path, altPath: gasPath(lang === "en" ? "cs" : "en"), title, desc, nav: "statistiky", robots: "noindex, follow", body: `${crumbs}<section class="card"><h1>${L("Zásobníky plynu v Česku", "Gas storage in Czechia")}</h1><p>${L("Historii právě načítáme, zkuste to prosím později.", "The history is loading, please try again later.")}</p></section>` });
  }
  const diffLy = sum.lastYearSame != null ? sum.lastFull - sum.lastYearSame : null;
  const legend = sum.years
    .map((yr, i) => `<span class="gh-leg"><i style="background:${i === 0 ? "var(--accent)" : "var(--muted)"};opacity:${[1, 0.9, 0.45][i]};height:${[4, 3, 2][i]}px"></i>${yr}</span>`)
    .join("");
  const tableHead = `<tr><th scope="col">${L("1. den měsíce", "1st of month")}</th>${sum.monthly.map((r) => `<th scope="col">${r.year}</th>`).join("")}</tr>`;
  const tableRows = MONTH_FULL[lang === "en" ? "en" : "cs"]
    .map((m, i) => `<tr><th scope="row">${m}</th>${sum.monthly.map((r) => `<td>${r.values[i] == null ? "–" : fmtPct(r.values[i], lang)}</td>`).join("")}</tr>`)
    .join("");
  const body = `${crumbs}
<section class="card gh-head">
<div class="gh-top"><div class="gh-txt"><h1>${L("Zásobníky plynu v Česku", "Gas storage in Czechia")}</h1>
<p class="lead">${L(
    `${fmtDay(sum.lastDay, lang)} byly podzemní zásobníky na území ČR plné na <strong>${fmtPct(sum.lastFull, lang)}</strong>${diffLy != null && Math.abs(diffLy) >= 0.05 ? `, o ${num1(Math.abs(diffLy), lang)} p. b. ${diffLy < 0 ? "méně" : "více"} než ve stejný den loni` : ""}. V topné sezóně se plyn těží, v létě se zásobníky znovu plní.`,
    `On ${fmtDay(sum.lastDay, lang)} underground storage in Czechia was <strong>${fmtPct(sum.lastFull, lang)}</strong> full${diffLy != null && Math.abs(diffLy) >= 0.05 ? `, ${num1(Math.abs(diffLy), lang)} pp ${diffLy < 0 ? "lower" : "higher"} than on the same day last year` : ""}. Gas is withdrawn in the heating season and refilled in summer.`,
  )}</p></div>
<div class="gh-tank">${gasTankSvg(sum.lastFull, { id: "gh-now", label: `${L("Teď", "Now")}: ${fmtPct(sum.lastFull, lang)}` })}</div></div>
<dl class="gh-kpi">
<div><dt>${L("Teď", "Now")}</dt><dd>${fmtPct(sum.lastFull, lang)}</dd></div>
<div><dt>${L("Loni ve stejný den", "Same day last year")}</dt><dd>${fmtPct(sum.lastYearSame, lang)}</dd></div>
<div><dt>${L("Letos nejvíc", "This year's high")}</dt><dd>${fmtPct(sum.max[1], lang)}<small>${esc(fmtDay(sum.max[0], lang))}</small></dd></div>
<div><dt>${L("Letos nejméně", "This year's low")}</dt><dd>${fmtPct(sum.min[1], lang)}<small>${esc(fmtDay(sum.min[0], lang))}</small></dd></div>
</dl></section>
<section class="card"><h2>${L("Naplnění během roku", "Filling through the year")}</h2>
<p class="gh-legend">${legend}</p>
${gasHistoryChart(history.days, sum.years, lang)}
<p class="meta">${L("Podíl pracovního objemu zásobníků na území ČR. Cíl EU: 90 % na začátku zimy.", "Share of working gas volume of storage sites in Czechia. EU target: 90% at the start of winter.")}</p></section>
<section class="card"><h2>${L("Po měsících", "By month")}</h2><div class="gh-scroll"><table class="gh-table"><thead>${tableHead}</thead><tbody>${tableRows}</tbody></table></div></section>
<p class="meta">${L("Zdroj", "Source")}: <a href="https://agsi.gie.eu/" rel="noopener">GIE AGSI+</a> (Gas Infrastructure Europe), ${L("obnovuje se jednou denně.", "updated daily.")}</p>`;
  const head = `<style>.gh-top{display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center}.gh-txt{flex:999 1 420px;min-width:0}.gh-txt .lead{margin-top:8px;max-width:62ch}.gh-tank{flex:none}
.gh-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0 0}.gh-kpi div{background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-m);padding:12px 14px}.gh-kpi dt{font-size:var(--fs-s);color:var(--muted)}.gh-kpi dd{margin:4px 0 0;font-size:1.5rem;font-weight:700}.gh-kpi small{display:block;font-size:var(--fs-xs);font-weight:400;color:var(--muted)}
.gh-legend{display:flex;gap:18px;flex-wrap:wrap;margin:10px 0}.gh-leg{display:inline-flex;align-items:center;gap:8px;font-size:var(--fs-s)}.gh-leg i{display:inline-block;width:26px;border-radius:2px}
.gh-scroll{overflow-x:auto}.gh-table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}.gh-table th,.gh-table td{padding:8px 12px;border-bottom:1px solid var(--line);text-align:right}.gh-table th[scope=row],.gh-table thead th:first-child{text-align:left}</style>`;
  return pageShell({ lang, origin, path, altPath: gasPath(lang === "en" ? "cs" : "en"), title, desc, body, nav: "statistiky", head, modified: history.updatedAt || null });
}
