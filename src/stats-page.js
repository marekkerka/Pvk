// Stránka /statistiky – kde a kdy bývají výpadky vody. Vykresluje se na serveru
// (čitelné i bez JS); JS jen přidá mapu a tooltipy.

import { SPRITE, siteHeader, siteFooter } from "./icons.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const PERIODS = [
  [7, "7 dní"],
  [30, "30 dní"],
  [90, "90 dní"],
  [365, "rok"],
  [3650, "vše"],
];

const nf = (n) => new Intl.NumberFormat("cs-CZ").format(n);
const fmtDate = (iso) => new Date(iso).toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric" });
const plural = (n, one, few, many) => `${nf(n)} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
const havText = (n) => plural(n, "havárie", "havárie", "havárií");
const vylText = (n) => plural(n, "výluka", "výluky", "výluk");

function tile(value, label, note = "") {
  return `<div class="tile"><div class="tile-v">${esc(value)}</div><div class="tile-l">${esc(label)}</div>${note ? `<div class="tile-n">${esc(note)}</div>` : ""}</div>`;
}

/** Vodorovné pruhy (jedna řada). rows: [{nazev, value, tip}] */
function hbars(rows, { series = "hav", empty = "Zatím žádná data." } = {}) {
  if (!rows.length) return `<p class="muted">${esc(empty)}</p>`;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return `<div class="hbars">${rows
    .map(
      (r) => `<div class="hrow" tabindex="0" data-tip="${esc(r.tip)}">
  <span class="hl">${esc(r.nazev)}</span>
  <span class="ht"><span class="hb ${series}" style="width:${((r.value / max) * 100).toFixed(1)}%"></span></span>
  <span class="hv">${nf(r.value)}</span></div>`,
    )
    .join("")}</div>`;
}

/**
 * Sloupce, volitelně dvě řady vedle sebe. slots: [{label, short, values:[a,b]}]
 * series: [{key, name}] – pořadí odpovídá values.
 */
const EMPTY_WHEN = "Zatím málo dat. Graf se plní, jak přibývají nové havárie a výluky (ty, které už trvaly při spuštění sběru, se do času začátku nepočítají).";

function columns(slots, series, { tickEvery = 1 } = {}) {
  if (!slots.some((s) => s.values.some((v) => v > 0))) return `<p class="muted">${esc(EMPTY_WHEN)}</p>`;
  const max = Math.max(1, ...slots.flatMap((s) => s.values));
  const legend =
    series.length > 1
      ? `<div class="legend-row">${series.map((s) => `<span><i class="key ${s.key}"></i>${esc(s.name)}</span>`).join("")}</div>`
      : "";
  const cols = slots
    .map((s, i) => {
      const tip = [s.label, ...series.map((x, j) => `${x.name}: ${nf(s.values[j])}`)].join("\n");
      const bars = s.values
        .map((v, j) => `<span class="cb ${series[j].key}" style="height:${v ? Math.max(2, (v / max) * 100).toFixed(1) : 0}%"></span>`)
        .join("");
      return `<div class="col" tabindex="0" data-tip="${esc(tip)}"><div class="cbars">${bars}</div><div class="cl">${i % tickEvery === 0 ? esc(s.short) : ""}</div></div>`;
    })
    .join("");
  return `${legend}<div class="cols" style="--n:${slots.length}"><div class="cmax">${nf(max)}</div>${cols}</div>`;
}

function table(head, rows) {
  return `<details class="tbl"><summary>Zobrazit jako tabulku</summary><table><thead><tr>${head
    .map((h) => `<th>${esc(h)}</th>`)
    .join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
}

export function statsPage({ origin, stats }) {
  const s = stats.souhrn;
  const dni = stats.dni;
  const since = stats.sbiraniOd ? fmtDate(stats.sbiraniOd) : null;
  const collectingDays = stats.sbiraniOd ? (Date.now() - Date.parse(stats.sbiraniOd)) / 86400000 : 0;

  const periodNav = PERIODS.map(([d, label]) =>
    d === dni ? `<span class="pill on" aria-current="page">${label}</span>` : `<a class="pill" href="/statistiky?dni=${d}">${label}</a>`,
  ).join("");

  const notice = !since
    ? `<p class="notice">Sběr dat se právě spouští. Statistiky se budou plnit průběžně.</p>`
    : collectingDays < dni && dni < 3650
      ? `<p class="notice">Data sbíráme od ${esc(since)}, takže zatím pokrývají jen ${esc(plural(Math.max(1, Math.round(collectingDays)), "den", "dny", "dní"))} z vybraného období. Výluky z mapy Veolie sahají i dál do minulosti.</p>`
      : "";

  const tiles = [
    tile(nf(s.havarie), "havárií celkem"),
    tile(nf(s.havarieSOmezenim), "s omezením dodávky"),
    tile(nf(s.havarieSCisternou), "s cisternou"),
    tile(nf(s.neplanovaneVyluky), "neplánovaných výluk"),
    tile(nf(s.planovaneVyluky), "plánovaných výluk"),
    tile(s.medianTrvaniHodin == null ? "–" : `${String(s.medianTrvaniHodin).replace(".", ",")} h`, "medián trvání", "havárie s omezením"),
  ].join("");

  const mcRows = stats.mestskeCasti.map((r) => ({ nazev: r.nazev, value: r.havarie, tip: `${r.nazev}\n${havText(r.havarie)}\nz toho s omezením dodávky: ${nf(r.omezeni)}` }));
  const coRows = stats.castiObce.map((r) => ({ nazev: r.nazev, value: r.havarie, tip: `${r.nazev}\n${havText(r.havarie)}\nz toho s omezením dodávky: ${nf(r.omezeni)}` }));
  const ulRows = stats.ulice.map((r) => ({ nazev: r.nazev, value: r.havarie, tip: `${r.nazev}\n${havText(r.havarie)}\nz toho s omezením dodávky: ${nf(r.omezeni)}` }));
  const uvRows = stats.uliceVyluk.map((r) => ({ nazev: r.nazev, value: r.vyluky, tip: `${r.nazev}\n${vylText(r.vyluky)}` }));

  const series = [
    { key: "hav", name: "Havárie" },
    { key: "vyl", name: "Neplánované výluky" },
  ];
  const hourSlots = stats.hodiny.map((h) => ({ label: `${h.hodina}:00–${h.hodina}:59`, short: String(h.hodina), values: [h.havarie, h.vyluky] }));
  const daySlots = stats.dny.map((d) => ({ label: d.nazev, short: d.nazev.slice(0, 2), values: [d.havarie, d.vyluky] }));
  const trend = stats.poDnech.slice(-120);
  const trendSlots = trend.map((d) => {
    const [, m, day] = d.datum.split("-");
    return { label: `${Number(day)}. ${Number(m)}.`, short: `${Number(day)}. ${Number(m)}.`, values: [d.havarie] };
  });

  const mapData = JSON.stringify(stats.mapa.slice(0, 500)).replace(/</g, "\\u003c");
  const title = "Statistiky výpadků vody – kde a kdy | vypadlo.cz";
  const desc = "Kde a kdy nejčastěji vypadává voda: havárie v Praze podle městských částí a ulic, výluky vodáren skupiny Veolia, denní doba a dny v týdnu. Průběžně sbíraná data.";

  const body = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(origin)}/statistiky"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<link rel="stylesheet" href="/vendor/leaflet/leaflet.css"><link rel="stylesheet" href="/style.css"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>
:root{--s-hav:#0b5cab;--s-vyl:#e8890c;--track:var(--surface-2)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--s-hav:#4c8fd8;--s-vyl:#d0802a}}:root[data-theme="dark"]{--s-hav:#4c8fd8;--s-vyl:#d0802a}
.pills{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}
.pill{padding:5px 12px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--text);text-decoration:none;font-size:14px}
.pill.on{background:var(--blue);border-color:var(--blue);color:#fff}
.notice{background:var(--card);border:1px solid var(--border);border-left:4px solid var(--blue);border-radius:8px;padding:10px 12px;font-size:14px}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
.tile{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:12px}
.tile-v{font-size:28px;font-weight:700;line-height:1.1}
.tile-l{color:var(--muted);font-size:14px}.tile-n{color:var(--muted);font-size:12px}
.hbars{display:grid;gap:4px}
.hrow{display:grid;grid-template-columns:minmax(90px,38%) 1fr 3.5em;align-items:center;gap:8px;padding:3px 0;border-radius:4px;outline-offset:2px}
.hrow:hover,.hrow:focus{background:var(--track)}
.hl{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ht{height:14px;display:block}
.hb{display:block;height:100%;border-radius:0 4px 4px 0;min-width:2px}
.hb.hav,.cb.hav,.key.hav{background:var(--s-hav)}.hb.vyl,.cb.vyl,.key.vyl{background:var(--s-vyl)}
.hv{font-size:14px;text-align:right;font-variant-numeric:tabular-nums}
.legend-row{display:flex;gap:14px;font-size:14px;margin:0 0 8px;color:var(--text)}
.key{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:6px}
.cols{position:relative;display:grid;grid-template-columns:repeat(var(--n),1fr);gap:2px;height:180px;padding-top:18px;border-bottom:1px solid var(--border)}
.cmax{position:absolute;top:0;left:0;font-size:12px;color:var(--muted)}
.col{display:flex;flex-direction:column;justify-content:flex-end;min-width:0;border-radius:4px;outline-offset:2px}
.col:hover,.col:focus{background:var(--track)}
.cbars{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:2px}
.cb{flex:1;max-width:18px;border-radius:4px 4px 0 0}
.cl{font-size:11px;color:var(--muted);text-align:center;height:16px;white-space:nowrap;overflow:visible;transform:translateY(18px)}
.cols{margin-bottom:22px}
.tbl{margin-top:10px;font-size:14px}.tbl table{border-collapse:collapse;width:100%}.tbl td,.tbl th{border-bottom:1px solid var(--border);padding:4px 6px;text-align:left}
#smap{height:380px;border-radius:var(--radius);margin:0 0 12px}
.tip{position:fixed;z-index:2000;pointer-events:none;background:var(--card);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:6px 9px;font-size:13px;white-space:pre-line;box-shadow:0 4px 14px rgba(0,0,0,.15);max-width:260px}
.tip b{display:block}
.grid2{display:grid;gap:16px}@media (min-width:760px){.grid2{grid-template-columns:1fr 1fr}}
</style></head>
<body>${SPRITE}${siteHeader("statistiky")}
<main><div class="wrap stack">
<h1 style="font-size:var(--fs-xxl)">Kde a kdy vypadává voda</h1>
<nav class="pills" aria-label="Období">${periodNav}</nav>
${notice}
<section class="tiles" aria-label="Souhrn">${tiles}</section>

<section class="card"><h2>Kde</h2>
<div id="smap" aria-label="Mapa havárií: velikost kruhu podle počtu havárií na místě"></div>
<h3>Havárie v Praze podle městských částí</h3>
${hbars(mcRows)}
${table(["Městská část", "Havárie", "S omezením dodávky"], stats.mestskeCasti.map((r) => [r.nazev, nf(r.havarie), nf(r.omezeni)]))}
<div class="grid2">
<div><h3>Části obce</h3>${hbars(coRows)}</div>
<div><h3>Ulice s nejvíc haváriemi</h3>${hbars(ulRows)}</div>
</div>
<h3>Ulice nejčastěji dotčené výlukami</h3>
${hbars(uvRows, { series: "vyl" })}
</section>

<section class="card"><h2>Kdy</h2>
<h3>Denní doba začátku</h3>
${columns(hourSlots, series, { tickEvery: 3 })}
${table(["Hodina", "Havárie", "Neplánované výluky"], stats.hodiny.map((h) => [`${h.hodina}:00`, nf(h.havarie), nf(h.vyluky)]))}
<h3>Den v týdnu</h3>
${columns(daySlots, series)}
${table(["Den", "Havárie", "Neplánované výluky"], stats.dny.map((d) => [d.nazev, nf(d.havarie), nf(d.vyluky)]))}
<h3>Nové havárie po dnech</h3>
${trendSlots.length ? columns(trendSlots, [series[0]], { tickEvery: Math.max(1, Math.ceil(trendSlots.length / 8)) }) : `<p class="muted">Zatím žádná data.</p>`}
${table(["Den", "Nové havárie", "S omezením dodávky"], trend.map((d) => [d.datum, nf(d.havarie), nf(d.omezeni)]))}
</section>

<section class="card"><h2>Jak počítáme</h2><ul>${stats.poznamky.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
<p>Data pro vlastní analýzu: <a href="/api/stats?dni=${dni}">/api/stats?dni=${dni}</a> (JSON).</p></section>
</div></main>
${siteFooter()}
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
    d.appendChild(document.createElement("br"));d.appendChild(document.createTextNode((p.castObce?p.castObce+" · ":"")+p.pocet+"× havárie, s omezením "+p.omezeni+"×"));
    m.bindPopup(d).addTo(map);
  });
})();
</script></body></html>`;
  return new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
