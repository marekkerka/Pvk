// Stránka /elektrina (EN /en/electricity): elektřina v Česku teď – spotřeba, výroba podle zdrojů, posledních 24 hodin
// a toky přes hranice z ENTSO-E (meta `entsoe`, ADR 0039). Vykresluje se na serveru (inline SVG), bez skriptů.

import { pageShell, esc } from "./shell.js";
import { GROUPS, NEIGHBOURS, STEP_MIN, latest, groupOf } from "./entsoe.js";
import { MAP_W, MAP_H, PATHS, LINES_400, proj } from "./cz-map.js";
import { plantsFrom } from "./power-plants.js";

export const elPath = (lang) => (lang === "en" ? "/en/electricity" : "/elektrina");

const nf = (lang) => new Intl.NumberFormat(lang === "en" ? "en-GB" : "cs-CZ", { maximumFractionDigits: 0 });
const mw = (v, lang) => `${nf(lang).format(Math.round(v))} MW`;
const pct = (v, lang) => `${Math.round(v * 100)} %`.replace(" %", lang === "en" ? "%" : " %");
const hm = (ms) => new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
const dayTxt = (ms, lang) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: lang === "en" ? "short" : "numeric" }).format(new Date(ms));
const STEP_MS = STEP_MIN * 60e3;

/** Barvy skupin (pořadí vrstev ověřené na rozlišitelnost i pro barvoslepé, světlý i tmavý režim). */
const COLORS = {
  jadro: ["#6a4ce2", "#9887ef"],
  uhli: ["#ec4647", "#eb6263"],
  voda: ["#257de0", "#338ced"],
  plyn: ["#f47230", "#e76624"],
  vitr: ["#00b894", "#00a888"],
  slunce: ["#f2a600", "#d28e05"],
  ostatni: ["#ee7fac", "#e24d8b"],
  bio: ["#008a17", "#0aac23"],
};
const vars = (i) => Object.entries(COLORS).map(([k, c]) => `--el-${k}:${c[i]}`).join(";");

/** Skládaný plošný graf výroby po zdrojích + čára spotřeby, posledních 24 h do poslední úplné čtvrthodiny. */
export function electricityChart(d, now, lang = "cs") {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const end = now.index;
  const start = Math.max(0, end - 95);
  const idx = Array.from({ length: end - start + 1 }, (_, k) => start + k);
  const t0 = Date.parse(d.from);
  const stacks = idx.map((i) => {
    let acc = 0;
    return GROUPS.map((g) => {
      const v = d.gen?.[g.key]?.[i] ?? 0;
      const lo = acc;
      acc += v;
      return [lo, acc];
    });
  });
  const maxV = Math.max(...stacks.map((s) => s[s.length - 1][1]), ...idx.map((i) => d.load[i] ?? 0));
  const top = Math.ceil(maxV / 2000) * 2000 || 2000;
  const W = 720;
  const H = 300;
  const pad = { l: 56, r: 12, t: 24, b: 30 };
  const x = (k) => pad.l + (k / Math.max(1, idx.length - 1)) * (W - pad.l - pad.r);
  const y = (v) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
  const areas = GROUPS.map((g, gi) => {
    if (!d.gen?.[g.key]) return "";
    const upper = stacks.map((s, k) => `${x(k).toFixed(1)},${y(s[gi][1]).toFixed(1)}`);
    const lower = stacks.map((s, k) => `${x(k).toFixed(1)},${y(s[gi][0]).toFixed(1)}`).reverse();
    return `<polygon points="${upper.concat(lower).join(" ")}" style="fill:var(--el-${g.key});stroke:var(--surface)" stroke-width="1"/>`;
  }).join("");
  const loadPts = idx.map((i, k) => (d.load[i] == null ? null : `${x(k).toFixed(1)},${y(d.load[i]).toFixed(1)}`)).filter(Boolean);
  const loadLine = `<polyline points="${loadPts.join(" ")}" fill="none" style="stroke:var(--ink)" stroke-width="2" stroke-linejoin="round"/>`;
  const grid = Array.from({ length: top / 2000 + 1 }, (_, k) => k * 2000)
    .map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--line)" stroke-width="1"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" style="fill:var(--muted)">${nf(lang).format(v)}</text>`)
    .join("");
  // popisky času každé 3 hodiny a neviditelné pruhy po hodinách s textem při najetí
  const ticks = [];
  const hits = [];
  idx.forEach((i, k) => {
    const t = t0 + i * STEP_MS;
    const local = hm(t);
    if (local.endsWith(":00")) {
      if (Number(local.slice(0, 2)) % 3 === 0) ticks.push(`<text x="${x(k).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" style="fill:var(--muted)">${local.replace(/^0/, "")}</text>`);
      const g = GROUPS.reduce((s, gr) => s + (d.gen?.[gr.key]?.[i] ?? 0), 0);
      const w = ((W - pad.l - pad.r) / Math.max(1, idx.length - 1)) * 4;
      hits.push(`<rect x="${(x(k) - w / 2).toFixed(1)}" y="${pad.t}" width="${w.toFixed(1)}" height="${H - pad.t - pad.b}" fill="transparent"><title>${esc(`${local}: ${L("spotřeba", "load")} ${d.load[i] == null ? "–" : mw(d.load[i], lang)}, ${L("výroba", "generation")} ${mw(g, lang)}`)}</title></rect>`);
    }
  });
  const unit = `<text x="${pad.l}" y="11" text-anchor="start" font-size="11" style="fill:var(--muted)">MW</text>`;
  return `<div class="el-chart-wrap"><svg class="el-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L("Výroba elektřiny v Česku po zdrojích a spotřeba za posledních 24 hodin", "Electricity generation in Czechia by source and load over the last 24 hours"))}" style="width:100%;height:auto">${grid}${unit}${areas}${loadLine}${ticks.join("")}${hits.join("")}</svg></div>`;
}

/** Mapa toků přes hranice: skutečný obrys Česka a částí sousedů, šipka přes hraniční úsek (ven = vývoz, dovnitř = dovoz). */
export function flowsSchema(now, lang = "cs") {
  const L = (cs, en) => (lang === "en" ? en : cs);
  // šipka [uvnitř ČR, za hranicí] a místo popisku souseda, vše ve stupních (50Hertz přes Sasko, TenneT přes Bavorsko)
  const GEO = {
    DE50: { a: [13.6, 50.4], z: [13.1, 50.86], label: [12.35, 51.22] },
    DETT: { a: [13.4, 49.62], z: [12.5, 49.42], label: [12.3, 49.08] },
    PL: { a: [16.05, 50.38], z: [16.5, 50.92], label: [17.25, 51.2] },
    SK: { a: [17.95, 49.24], z: [18.75, 48.98], label: [18.25, 48.5] },
    AT: { a: [15.3, 49.02], z: [15.3, 48.42], label: [14.55, 48.1] },
  };
  const max = Math.max(500, ...now.borders.map((b) => Math.abs(b.net)));
  const f1 = (v) => v.toFixed(1);
  const arrows = [];
  const labels = [];
  for (const b of now.borders) {
    const g = GEO[b.key];
    const nb = NEIGHBOURS.find((n) => n.key === b.key);
    const out = b.net >= 0;
    const [from, to] = out ? [proj(...g.a), proj(...g.z)] : [proj(...g.z), proj(...g.a)];
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [ux, uy] = [(to[0] - from[0]) / len, (to[1] - from[1]) / len];
    const w = 3 + (Math.abs(b.net) / max) * 7;
    const head = 9 + w;
    const [hx, hy] = [to[0] - ux * head, to[1] - uy * head];
    const tri = [to, [hx - uy * head * 0.62, hy + ux * head * 0.62], [hx + uy * head * 0.62, hy - ux * head * 0.62]].map((q) => q.map(f1).join(",")).join(" ");
    const color = out ? "var(--accent)" : "var(--ink)";
    arrows.push(`<line x1="${f1(from[0])}" y1="${f1(from[1])}" x2="${f1(hx)}" y2="${f1(hy)}" style="stroke:${color}" stroke-width="${f1(w)}"/><polygon points="${tri}" style="fill:${color}"/>`);
    const full = lang === "en" ? nb.en : nb.cs;
    const name = full.replace(/ \(.*\)/, "");
    const sub = (/\((.*)\)/.exec(full) || [])[1];
    const [lx, ly] = proj(...g.label);
    const flowTxt = `${out ? L("vývoz", "export") : L("dovoz", "import")} ${mw(Math.abs(b.net), lang)}`;
    labels.push(`<text x="${f1(lx)}" y="${f1(ly)}" text-anchor="middle" class="el-map-t"><tspan font-weight="700">${esc(name)}</tspan>${sub ? `<tspan x="${f1(lx)}" dy="15" class="el-map-sub">${esc(sub)}</tspan>` : ""}<tspan x="${f1(lx)}" dy="17" font-weight="700">${esc(flowTxt)}</tspan></text>`);
  }
  const [cx, cy] = proj(15.45, 49.82);
  const land = ["de", "pl", "sk", "at", "hu"].filter((k) => PATHS[k]).map((k) => `<path d="${PATHS[k]}" class="el-map-land"/>`).join("");
  return `<svg class="el-flows" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${esc(L("Mapa toků elektřiny přes hranice Česka", "Map of electricity flows across Czech borders"))}">
${land}<path d="${PATHS.bayern}" class="el-map-ta"/><path d="${PATHS.cz}" class="el-map-cz"/>
<text x="${f1(cx)}" y="${f1(cy)}" text-anchor="middle" class="el-map-t" font-size="18" font-weight="700">${L("Česko", "Czechia")}</text>
${arrows.join("")}${labels.join("")}</svg>`;
}

const CITY_SHORT = { "Karlovy Vary": "K. Vary", "České Budějovice": "Č. Budějovice", "Hradec Králové": "H. Králové" };
/** Krajská a velká města pro orientaci na mapě elektráren. */
const CITIES = [
  ["Praha", 14.42, 50.08], ["Brno", 16.61, 49.195], ["Ostrava", 18.29, 49.835], ["Plzeň", 13.378, 49.747], ["Liberec", 15.056, 50.767],
  ["Olomouc", 17.251, 49.594], ["České Budějovice", 14.474, 48.975], ["Hradec Králové", 15.833, 50.209], ["Ústí n. L.", 14.03, 50.66],
  ["Pardubice", 15.78, 50.038], ["Zlín", 17.667, 49.226], ["Jihlava", 15.59, 49.396], ["Karlovy Vary", 12.871, 50.231],
];

/** Odhad šířky textu v jednotkách mapy (Atkinson Hyperlegible, tučné ~0,6 em na znak + rezerva). */
const textW = (t, fs) => [...t].length * fs * 0.66;
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Všechny polohy popisku kolem bodu (8 směrů × 4 vzdálenosti, pro celý název i zkratku), které nekolidují se
 *  značkami a vejdou se do mapy – v pořadí, v jakém je chceme zkoušet. */
function labelCandidates(it0, obstacles, bounds) {
  const out = [];
  for (const text of [it0.text, it0.alt].filter(Boolean)) {
    const w = textW(text, it0.fs);
    const h = it0.fs;
    for (const k of [1, 2.2, 3.6, 5.2]) {
      const g = it0.half + 1.2 * k;
      const cand = [
        [it0.x + g, it0.y + h * 0.35, "start"],
        [it0.x - g, it0.y + h * 0.35, "end"],
        [it0.x, it0.y - g, "middle"],
        [it0.x, it0.y + g + h * 0.8, "middle"],
        [it0.x + g * 0.8, it0.y - g * 0.6, "start"],
        [it0.x - g * 0.8, it0.y - g * 0.6, "end"],
        [it0.x + g * 0.8, it0.y + g * 0.6 + h * 0.8, "start"],
        [it0.x - g * 0.8, it0.y + g * 0.6 + h * 0.8, "end"],
      ];
      for (const [tx, ty, anchor] of cand) {
        const x0 = anchor === "start" ? tx : anchor === "end" ? tx - w : tx - w / 2;
        const box = [x0 - 0.8, ty - h * 1.0, x0 + w + 0.8, ty + h * 0.32]; // výška jako em box písma v prohlížeči
        if (box[0] < bounds[0] || box[2] > bounds[2] || box[1] < bounds[1] || box[3] > bounds[3]) continue;
        if (obstacles.some((o) => hit(box, o))) continue;
        out.push({ text, tx, ty, anchor, box });
      }
    }
  }
  return out;
}

/**
 * Rozmístí popisky bez překrytí: každý popisek vezme první volnou polohu z labelCandidates (8 směrů × 4 vzdálenosti,
 * případně zkratka). Kdo se nevejde, zkusí uvolnit místo přesunem jednoho blokujícího popisku na jeho jinou volnou
 * polohu. items: [{x, y, text, alt?, fs, half}] v pořadí priority -> [{…, tx, ty, anchor, box}] (box null = nevešlo se).
 */
export function placeLabels(items, obstacles, bounds) {
  const cands = items.map((it) => labelCandidates(it, obstacles, bounds));
  const pos = items.map(() => null);
  const free = (box, skip = -1) => pos.every((p, k) => k === skip || !p || !hit(box, p.box));
  items.forEach((_, i) => {
    pos[i] = cands[i].find((c) => free(c.box)) || null;
  });
  // oprava: nevešlý popisek + přesun jednoho souseda
  items.forEach((_, i) => {
    if (pos[i]) return;
    for (const c of cands[i]) {
      const blockers = pos.map((p, k) => (p && hit(c.box, p.box) ? k : -1)).filter((k) => k >= 0);
      if (blockers.length !== 1) continue;
      const b = blockers[0];
      const alt = cands[b].find((a) => a !== pos[b] && !hit(a.box, c.box) && free(a.box, b));
      if (!alt) continue;
      pos[b] = alt;
      pos[i] = c;
      return;
    }
  });
  return items.map((it, i) => ({ ...it, ...(pos[i] || { box: null }) }));
}

/**
 * Mapa velkých elektráren (podle mapy elektráren ČEZ): každá elektrárna čtverečkem v barvě zdroje s názvem ve stejné
 * barvě, města šedou tečkou; velikost značky výkon nekóduje (výkon v tabulce a při najetí). Značky blízkých elektráren
 * se mírně odsunou, popisky se rozmístí bez překrytí (placeLabels).
 */
export function plantsLayout(plants, lang = "cs") {
  const M = 5.6; // strana čtverečku
  const FS = 7.4;
  const CFS = 6.8;
  const [x0, y0] = proj(11.95, 51.15);
  const [x1, y1] = proj(19.0, 48.5);
  const onMap = plants.filter((p) => p.lat != null).sort((a, b) => b.cap - a.cap).map((p) => ({ p, xy: proj(p.lon, p.lat) }));
  const cityXY = CITIES.map(([, lon, lat]) => proj(lon, lat));
  // blízké značky od sebe (Dukovany × Dalešice, Prunéřov × Tušimice) a od teček měst (Plzeňská teplárenská, Třebovice)
  for (let round = 0; round < 20; round++) {
    let moved = false;
    for (const o of onMap)
      for (const [cx, cy] of cityXY) {
        const dx = o.xy[0] - cx;
        const dy = o.xy[1] - cy;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = M / 2 + 3.2;
        if (d >= min) continue;
        o.xy = [cx + (dx / d) * min, cy + (dy / d) * min];
        moved = true;
      }
    for (let a = 0; a < onMap.length; a++)
      for (let b = a + 1; b < onMap.length; b++) {
        const [ax, ay] = onMap[a].xy;
        const [bx, by] = onMap[b].xy;
        const dx = bx - ax;
        const dy = by - ay;
        // čtverečky se překrývají podle os – rozhoduje větší z |dx|, |dy| (ne vzdálenost vzdušnou čarou)
        const cheb = Math.max(Math.abs(dx), Math.abs(dy));
        const D = M + 1.6;
        if (cheb >= D) continue;
        const d = Math.hypot(dx, dy) || 0.01;
        const push = ((D / Math.max(cheb, 0.01)) * d - d) / 2 + 0.05;
        const [ux, uy] = d > 0.02 ? [dx / d, dy / d] : [1, 0];
        onMap[a].xy = [ax - ux * push, ay - uy * push];
        onMap[b].xy = [bx + ux * push, by + uy * push];
        moved = true;
      }
    if (!moved) break;
  }
  const cities = CITIES.map(([n, lon, lat]) => ({ n: lang === "en" && n === "Ústí n. L." ? "Ústí" : n, xy: proj(lon, lat) }));
  const obstacles = [
    ...onMap.map(({ xy: [x, y] }) => [x - M / 2 - 0.6, y - M / 2 - 0.6, x + M / 2 + 0.6, y + M / 2 + 0.6]),
    ...cities.map(({ xy: [x, y] }) => [x - 2, y - 2, x + 2, y + 2]),
  ];
  const items = [
    ...onMap.map(({ p, xy: [x, y] }) => ({ kind: "plant", p, x, y, text: lang === "en" ? p.en : p.cs, fs: FS, half: M / 2 })),
    ...cities.map(({ n, xy: [x, y] }) => ({ kind: "city", x, y, text: n, alt: CITY_SHORT[n], fs: CFS, half: 1.6 })),
  ];
  // nejdřív zkusit města a pak elektrárny (víc měst dostane popisek); kdyby tím některá elektrárna přišla o název,
  // elektrárny mají přednost – název musí mít každá
  const bounds = [x0 + 1, y0 + 1, x1 - 1, y1 - 1];
  const citiesFirst = placeLabels([...items.filter((i) => i.kind === "city"), ...items.filter((i) => i.kind === "plant")], obstacles, bounds);
  const placed = citiesFirst.every((t) => t.kind !== "plant" || t.box) ? citiesFirst : placeLabels(items, obstacles, bounds);
  return { M, x0, y0, x1, y1, onMap, cities, obstacles, placed };
}

export function plantsMap(plants, lang = "cs") {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const f1 = (v) => v.toFixed(1);
  const { M, x0, y0, x1, y1, onMap, cities, placed } = plantsLayout(plants, lang);
  const marks = onMap
    .map(({ p, xy: [x, y] }) => {
      const g = groupOf(p.psr);
      const tip = `${lang === "en" ? p.en : p.cs}: ${L("instalováno", "installed")} ${mw(p.cap, lang)}${p.now != null ? `, ${L("teď", "now")} ${mw(p.now, lang)}` : ""}`;
      return `<rect x="${f1(x - M / 2)}" y="${f1(y - M / 2)}" width="${M}" height="${M}" rx="1" class="el-pl" style="--c:var(--el-${g})"><title>${esc(tip)}</title></rect>`;
    })
    .join("");
  const cityDots = cities.map(({ xy: [x, y] }) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.6" class="el-city"/>`).join("");
  const texts = placed
    .filter((t) => t.box)
    .map((t) => `<text x="${f1(t.tx)}" y="${f1(t.ty)}" text-anchor="${t.anchor}" class="${t.kind === "plant" ? "el-pl-t" : "el-city-t"}"${t.kind === "plant" ? ` style="--c:var(--el-${groupOf(t.p.psr)})"` : ""}>${esc(t.text)}</text>`)
    .join("");
  return `<div class="el-chart-wrap"><svg class="el-plants" viewBox="${f1(x0)} ${f1(y0)} ${f1(x1 - x0)} ${f1(y1 - y0)}" role="img" aria-label="${esc(L("Mapa velkých elektráren v Česku", "Map of large power plants in Czechia"))}">
<defs><clipPath id="el-czclip"><path d="${PATHS.cz}"/></clipPath></defs><path d="${PATHS.cz}" class="el-pm-cz"/><path d="${LINES_400}" class="el-pm-grid" clip-path="url(#el-czclip)"/>${cityDots}${marks}${texts}</svg></div>`;
}

/** Legenda mapy elektráren: čtvereček v barvě zdroje (jen zdroje, které na mapě jsou). */
function plantsLegend(plants, lang) {
  const present = GROUPS.filter((g) => plants.some((p) => p.lat != null && groupOf(p.psr) === g.key));
  return `<div class="el-legend el-pm-legend">${present.map((g) => `<span class="el-leg"><i style="background:var(--el-${g.key})"></i>${esc(lang === "en" ? g.en : g.cs)}</span>`).join("")}</div>`;
}

export function electricityPage({ origin, lang = "cs", data, units = null }) {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const path = elPath(lang);
  const altPath = elPath(lang === "en" ? "cs" : "en");
  const now = latest(data);
  const title = L("Elektřina v Česku teď – spotřeba, výroba a vývoz | vypadlo.cz", "Electricity in Czechia now – load, generation and exports | vypadlo.cz");
  const h1 = L("Elektřina v Česku teď", "Electricity in Czechia now");
  if (!now) {
    return pageShell({ lang, origin, path, altPath, title, desc: L("Spotřeba a výroba elektřiny v Česku.", "Electricity load and generation in Czechia."), nav: "statistiky", robots: "noindex, follow", body: `<section class="card"><h1>${h1}</h1><p>${L("Data právě načítáme, zkuste to prosím později.", "The data is loading, please try again later.")}</p></section>` });
  }
  const span = `${hm(now.at)}–${hm(now.at + STEP_MS)}`;
  const bal = now.netFlows ?? now.balance;
  const balTxt = bal >= 0 ? L(`vyváží ${mw(bal, lang)}`, `exports ${mw(bal, lang)}`) : L(`dováží ${mw(-bal, lang)}`, `imports ${mw(-bal, lang)}`);
  const desc = L(
    `Česko teď spotřebovává ${mw(now.load, lang)}, vyrábí ${mw(now.gen, lang)} a ${balTxt}. Výroba podle zdrojů, posledních 24 hodin a toky přes hranice.`,
    `Czechia now uses ${mw(now.load, lang)}, generates ${mw(now.gen, lang)} and ${balTxt}. Generation by source, the last 24 hours and cross-border flows.`,
  );
  const mixSorted = [...now.mix].sort((a, b) => b.mw - a.mw);
  const name = (k) => {
    const g = GROUPS.find((x) => x.key === k);
    return lang === "en" ? g.en : g.cs;
  };
  const bar = now.mix
    .filter((m) => m.mw > 0)
    .map((m) => `<i style="flex:${m.mw} 1 0;background:var(--el-${m.key})" title="${esc(`${name(m.key)}: ${mw(m.mw, lang)}`)}"></i>`)
    .join("");
  const mixRows = mixSorted
    .map((m) => `<tr><th scope="row"><span class="el-sw" style="background:var(--el-${m.key})"></span>${esc(name(m.key))}</th><td>${mw(m.mw, lang)}</td><td>${pct(m.mw / now.gen, lang)}</td></tr>`)
    .join("");
  const legend = GROUPS.filter((g) => data.gen?.[g.key])
    .map((g) => `<span class="el-leg"><i style="background:var(--el-${g.key})"></i>${esc(lang === "en" ? g.en : g.cs)}</span>`)
    .join("");
  const flowRows = now.borders
    .map((b) => {
      const nb = NEIGHBOURS.find((n) => n.key === b.key);
      return `<tr><th scope="row">${esc(lang === "en" ? nb.en : nb.cs)}</th><td>${mw(b.exp, lang)}</td><td>${mw(b.imp, lang)}</td><td>${b.net >= 0 ? "+" : "−"}${mw(Math.abs(b.net), lang)}</td></tr>`;
    })
    .join("");
  const plants = units?.units?.length ? plantsFrom(units.units, data.units) : [];
  const hasLive = plants.some((p) => p.now != null);
  // bloky se zpožděním (A73 za posledních 24 h prázdné): sloupec s datem posledního údaje místo „Teď“
  const unitsAt = data.unitsDelayed ? Math.max(...Object.values(data.units || {}).map((u) => Date.parse(u.at)).filter(Number.isFinite)) : null;
  const liveHead = unitsAt ? `${L("Výkon", "Output")} ${esc(dayTxt(unitsAt, lang))} ${esc(hm(unitsAt))}` : L("Teď", "Now");
  const plantRows = plants
    .map((p) => {
      const kinds = [...new Set(p.units.map((u) => groupOf(u.psr)))].map((k) => (lang === "en" ? GROUPS.find((g) => g.key === k).en : GROUPS.find((g) => g.key === k).cs).toLowerCase()).join(", ");
      return `<tr><th scope="row"><span class="el-sw" style="background:var(--el-${groupOf(p.psr)})"></span>${esc(lang === "en" ? p.en : p.cs)}${p.lat == null ? ` <small class="meta">(${L("bez polohy", "no location")})</small>` : ""}</th><td class="el-kind">${esc(kinds)}</td><td>${mw(p.cap, lang)}</td>${hasLive ? `<td>${p.now == null ? "–" : mw(p.now, lang)}</td>` : ""}</tr>`;
    })
    .join("");
  const plantsSection = plants.length
    ? `<section class="card"><h2>${L("Velké elektrárny", "Large power plants")}</h2>
<p class="meta">${L("Elektrárny s bloky nad 100 MW podle ENTSO-E, barva podle zdroje. Slabé čáry jsou vedení 400 kV. Výkon je v tabulce pod mapou.", "Power plants with units over 100 MW according to ENTSO-E, coloured by source. Faint lines are 400 kV lines. Output is in the table below the map.")}</p>
${plantsLegend(plants, lang)}
${plantsMap(plants, lang)}
<div class="el-scroll"><table class="el-table"><thead><tr><th scope="col">${L("Elektrárna", "Power plant")}</th><th scope="col" class="el-kind">${L("Zdroj", "Source")}</th><th scope="col">${L("Instalováno", "Installed")}</th>${hasLive ? `<th scope="col">${liveHead}</th>` : ""}</tr></thead><tbody>${plantRows}</tbody></table></div></section>`
    : "";
  const flowsAt = now.borders.length ? Math.min(...now.borders.map((b) => b.at)) : null;
  const body = `<section class="card el-head">
<h1>${h1}</h1>
<p class="lead">${L(
    `Česko teď spotřebovává <strong>${mw(now.load, lang)}</strong> a elektrárny vyrábějí <strong>${mw(now.gen, lang)}</strong>. ${bal >= 0 ? `Přebytek <strong>${mw(bal, lang)}</strong> teče do sousedních zemí.` : `Chybějících <strong>${mw(-bal, lang)}</strong> se dováží ze sousedních zemí.`}`,
    `Czechia now uses <strong>${mw(now.load, lang)}</strong> and power plants generate <strong>${mw(now.gen, lang)}</strong>. ${bal >= 0 ? `The surplus of <strong>${mw(bal, lang)}</strong> flows to neighbouring countries.` : `The missing <strong>${mw(-bal, lang)}</strong> is imported from neighbouring countries.`}`,
  )}</p>
<p class="meta">${L("Údaj za čtvrthodinu", "Quarter-hour")} ${esc(dayTxt(now.at, lang))} ${esc(span)}. ${L("Provozovatelé ho zveřejňují se zpožděním zhruba hodinu.", "Operators publish it with a delay of about an hour.")}</p>
<dl class="el-kpi">
<div><dt>${L("Spotřeba", "Load")}</dt><dd>${mw(now.load, lang)}</dd></div>
<div><dt>${L("Výroba", "Generation")}</dt><dd>${mw(now.gen, lang)}</dd></div>
<div><dt>${bal >= 0 ? L("Vývoz", "Exports") : L("Dovoz", "Imports")}</dt><dd>${mw(Math.abs(bal), lang)}</dd></div>
<div><dt>${L("Z jádra a obnovitelných zdrojů", "From nuclear and renewables")}</dt><dd>${now.cleanShare == null ? "–" : pct(now.cleanShare, lang)}</dd></div>
</dl></section>
<section class="card"><h2>${L("Z čeho se teď vyrábí", "What generates the power now")}</h2>
<div class="el-bar" aria-hidden="true">${bar}</div>
<div class="el-scroll"><table class="el-table"><thead><tr><th scope="col">${L("Zdroj", "Source")}</th><th scope="col">${L("Výkon", "Output")}</th><th scope="col">${L("Podíl", "Share")}</th></tr></thead><tbody>${mixRows}</tbody></table></div></section>
${plantsSection}
<section class="card"><h2>${L("Posledních 24 hodin", "The last 24 hours")}</h2>
<p class="el-legend">${legend}<span class="el-leg"><i class="el-line"></i>${L("Spotřeba", "Load")}</span></p>
${electricityChart(data, now, lang)}
<p class="meta">${L("Barevné plochy jsou výroba podle zdrojů, čára je spotřeba. Kde je plocha nad čárou, Česko vyváží.", "Coloured areas are generation by source, the line is load. Where the areas rise above the line, Czechia exports.")}</p></section>
${
  now.borders.length
    ? `<section class="card"><h2>${L("Přes hranice", "Across the borders")}</h2>
<p class="meta">${L("Fyzické toky po vedeních do sousedních soustav", "Physical flows on lines to neighbouring systems")}${flowsAt ? `, ${esc(dayTxt(flowsAt, lang))} ${esc(hm(flowsAt))}` : ""}. ${L("Šipka ven z Česka je vývoz, dovnitř dovoz, tloušťka podle výkonu.", "An arrow pointing out of Czechia is an export, pointing in an import; width shows the power.")}</p>
<div class="el-flows-wrap">${flowsSchema(now, lang)}
<div class="el-scroll"><table class="el-table"><thead><tr><th scope="col">${L("Soused", "Neighbour")}</th><th scope="col">${L("Vývoz", "Export")}</th><th scope="col">${L("Dovoz", "Import")}</th><th scope="col">${L("Saldo", "Net")}</th></tr></thead><tbody>${flowRows}</tbody></table></div></div></section>`
    : ""
}
<p class="meta">${L("Zdroj", "Source")}: <a href="https://transparency.entsoe.eu/" rel="noopener">ENTSO-E Transparency Platform</a> (${L("data ČEPS a sousedních provozovatelů přenosových soustav", "data from ČEPS and neighbouring transmission system operators")}). ${L("Mapa", "Map")}: Natural Earth, ${L("vedení 400 kV a polohy elektráren", "400 kV lines and plant locations")} © <a href="https://www.openstreetmap.org/copyright" rel="noopener">${L("přispěvatelé OpenStreetMap", "OpenStreetMap contributors")}</a>. ${L("Obnovuje se každých 30 minut.", "Updated every 30 minutes.")} <a href="${lang === "en" ? "/en/statistics" : "/statistiky"}">${L("Další statistiky", "More statistics")}</a> · <a href="${lang === "en" ? "/en/low-tariff" : "/nizky-tarif"}">${L("Kdy běží nízký tarif", "When the low tariff runs")}</a></p>`;
  const head = `<style>
main{${vars(0)}}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) main{${vars(1)}}}
:root[data-theme="dark"] main{${vars(1)}}
.el-head .lead{margin-top:8px;max-width:62ch}
.el-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0 0}.el-kpi div{background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-m);padding:12px 14px}.el-kpi dt{font-size:var(--fs-s);color:var(--muted)}.el-kpi dd{margin:4px 0 0;font-size:1.5rem;font-weight:700;font-variant-numeric:tabular-nums}
.el-bar{display:flex;gap:2px;height:22px;margin:12px 0 14px}.el-bar i{display:block;min-width:2px}.el-bar i:first-child{border-radius:4px 0 0 4px}.el-bar i:last-child{border-radius:0 4px 4px 0}
.el-table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}.el-table th,.el-table td{white-space:nowrap;padding:7px 10px;border-bottom:1px solid var(--line);text-align:right}.el-table th[scope=row],.el-table thead th:first-child{text-align:left;white-space:normal}@media (max-width:560px){.el-table th,.el-table td{padding:7px 6px}}
.el-sw{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:8px;vertical-align:-1px}
.el-legend{display:flex;gap:8px 16px;flex-wrap:wrap;margin:10px 0}.el-leg{display:inline-flex;align-items:center;gap:6px;font-size:var(--fs-s)}.el-leg i{display:inline-block;width:14px;height:14px;border-radius:3px}.el-leg i.el-line{height:2px;width:22px;border-radius:0;background:var(--ink)}
.el-chart-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}.el-chart{min-width:560px;display:block}
.el-flows-wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}.el-scroll{overflow-x:auto}.el-flows{display:block;width:100%;max-width:640px;height:auto;margin:0 auto}
.el-map-land{fill:var(--surface-2);stroke:var(--muted);stroke-width:.8;stroke-linejoin:round}.el-map-ta{fill:none;stroke:var(--muted);stroke-width:.8;stroke-dasharray:4 3}.el-map-cz{fill:var(--surface);stroke:var(--accent);stroke-width:1.6;stroke-linejoin:round}
.el-plants{display:block;width:100%;min-width:640px;height:auto;margin:8px auto 4px}
.el-pm-cz{fill:var(--surface-2);stroke:var(--muted);stroke-width:.7;stroke-linejoin:round}.el-pm-grid{fill:none;stroke:var(--muted);stroke-width:.4;stroke-opacity:.25;stroke-linecap:round;stroke-linejoin:round}
.el-city{fill:var(--muted)}.el-city-t{font-size:6.8px;fill:var(--ink);opacity:.8}
.el-pl{fill:var(--c);stroke:var(--surface);stroke-width:.6}.el-pl:hover{stroke:var(--ink)}
.el-pl-t{font-size:7.4px;font-weight:700;fill:var(--c);paint-order:stroke;stroke:var(--surface-2);stroke-width:1.6px;stroke-linejoin:round}
.el-pm-legend{margin:6px 0}.el-kind{}
@media (max-width:560px){.el-kind{display:none}}
.el-map-t{font-size:14px;fill:var(--ink);paint-order:stroke;stroke:var(--surface-2);stroke-width:4px;stroke-linejoin:round}.el-map-sub{font-size:12px;fill:var(--muted)}
@media (max-width:560px){.el-map-t{font-size:17px}.el-map-sub{font-size:14px}}
</style>`;
  return pageShell({ lang, origin, path, altPath, title, desc, body, nav: "statistiky", head, modified: data.fetchedAt || null });
}
