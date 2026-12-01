// Stránka „Zdroje dat“ (/zdroje, /en/sources): odkud data bereme, kdy jsme je naposledy načetli
// a kolik výpadků teď hlásí. Kvůli důvěryhodnosti a pro kontrolu, že žádný zdroj nevypadl.

import { pageShell, esc } from "./shell.js";
import { fmtIso, nf, plural } from "./i18n.js";
import { SOURCES } from "./sources.js";

const UT = { voda: ["Voda", "Water"], elektrina: ["Elektřina", "Power"], teplo: ["Teplo", "Heating"] };
const BASE = [
  { name: "Pražské vodovody a kanalizace (PVK) – havárie a cisterny", key: "havarie", utility: "voda", url: "https://www.pvk.cz/aktuality/havarie/" },
  { name: "PVK – plánované výluky", key: "planovane", utility: "voda", url: "https://www.pvk.cz/aktuality/planovane-vyluky/" },
  { name: "Mapa havárií a výluk vodáren skupiny Veolia (vč. SčVK a Vodárny Plzeň)", key: "events", utility: "voda", url: "https://mapy.veoliavoda.cz/udalosti/" },
];

export function sourcesPage({ origin, data, lang = "cs" }) {
  const L = (cs, en) => (lang === "en" ? en : cs);
  const ago = (iso) => {
    if (!iso) return "–";
    const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
    return min < 1 ? L("právě teď", "just now") : min < 60 ? L(`před ${min} min`, `${min} min ago`) : fmtIso(lang, iso);
  };
  const rows = [
    ...BASE.map((b) => {
      const s = data.sources?.[b.key] || {};
      const count = b.key === "events" ? (data.events || []).length : b.key === "havarie" ? (data.havarie || []).length : (data.planovane || []).length;
      const fresh = s.fetchedAt && Date.now() - Date.parse(s.fetchedAt) < 20 * 60 * 1000;
      return { ...b, ok: s.ok && !s.archived && fresh, at: s.fetchedAt, count };
    }),
    ...SOURCES.map((src) => {
      const m = data.extra?.meta?.[src.key] || {};
      // načteno dávno (víc než 3 intervaly) = zdroj teď nejde, ukazujeme poslední stav
      const fresh = m.fetchedAt && Date.now() - Date.parse(m.fetchedAt) < src.every * 3 * 60 * 1000 + 5 * 60 * 1000;
      return { name: lang === "en" && src.nameEn ? src.nameEn : src.name, utility: src.utility, url: src.url, ok: m.ok && fresh, at: m.fetchedAt, count: m.count ?? null, every: src.every, tankers: src.tankers, lastNonEmpty: m.lastNonEmpty };
    }),
  ];
  const body = `<nav class="crumbs" aria-label="${L("Drobečková navigace", "Breadcrumb")}"><a href="${lang === "en" ? "/en/" : "/"}">${L("Mapa", "Map")}</a> › <span aria-current="page">${L("Zdroje dat", "Data sources")}</span></nav>
<section class="card"><h1>${L("Zdroje dat", "Data sources")}</h1>
<p>${L(
    "vypadlo.cz je neoficiální přehled. Data přebíráme z veřejných stránek a map provozovatelů, střídmě a s identifikací. Neobcházíme žádné ochrany a neukládáme osobní údaje (např. jména a telefony techniků). Závazné jsou vždy informace provozovatele.",
    "vypadlo.cz is an unofficial overview. We take data from operators' public pages and maps, sparingly and with identification. We do not bypass any protection and do not store personal data (such as names and phone numbers of technicians). The operator's information is always authoritative.",
  )}</p></section>
<section class="card"><h2>${L("Stav zdrojů", "Source status")}</h2>
<div class="tbl-wrap"><table class="src-table"><thead><tr><th>${L("Zdroj", "Source")}</th><th>${L("Služba", "Service")}</th><th>${L("Načteno", "Fetched")}</th><th>${L("Hlásí", "Reports")}</th><th>${L("Stav", "Status")}</th></tr></thead><tbody>
${rows
  .map(
    (r) =>
      `<tr><td><a href="${esc(r.url)}" rel="noopener" target="_blank">${esc(r.name)}</a></td><td data-label="${L("Služba", "Service")}">${esc((UT[r.utility] || ["", ""])[lang === "en" ? 1 : 0])}</td><td data-label="${L("Načteno", "Fetched")}">${esc(ago(r.at))}</td><td data-label="${L("Hlásí", "Reports")}">${r.count == null ? "–" : (r.tankers ? plural(lang, r.count, ["cisterna", "cisterny", "cisteren"], ["tanker", "tankers"]) : nf(lang, r.count))}${r.count === 0 && r.lastNonEmpty ? `<span class="meta"> · ${L("naposledy", "last")} ${esc(ago(r.lastNonEmpty))}</span>` : ""}</td><td data-label="${L("Stav", "Status")}" class="${r.ok ? "ok" : "bad"}">${r.ok ? L("v pořádku", "OK") : L("nedostupný – ukazujeme poslední stav", "unavailable – showing last state")}</td></tr>`,
  )
  .join("")}
</tbody></table></div>
<p class="meta">${L("Další zdroje přidáváme; přehled všech zkoumaných služeb je v dokumentaci projektu. Data pro vlastní použití:", "We keep adding sources. Data for your own use:")} <a href="/api/data">/api/data</a>, <a href="/llms.txt">llms.txt</a>, <a href="/openapi.json">OpenAPI</a>.</p>
<p class="meta">${L(
    "Naše zpracování dat (sjednocení, polohy, texty) je pod licencí <a href=\"https://creativecommons.org/licenses/by/4.0/deed.cs\" rel=\"license\">CC BY 4.0</a>: můžete ho převzít i komerčně, uveďte zdroj „vypadlo.cz“ s odkazem. Samotné údaje o výpadcích pocházejí od provozovatelů uvedených výše.",
    "Our processing of the data (merging, locations, texts) is licensed under <a href=\"https://creativecommons.org/licenses/by/4.0/\" rel=\"license\">CC BY 4.0</a>: you may reuse it, including commercially, with attribution “vypadlo.cz” and a link. The outage information itself comes from the operators listed above.",
  )}</p></section>`;
  return pageShell({
    lang,
    origin,
    path: lang === "en" ? "/en/sources" : "/zdroje",
    altPath: lang === "en" ? "/zdroje" : "/en/sources",
    title: L("Zdroje dat o výpadcích vody, proudu a tepla | vypadlo.cz", "Data sources for water, power and heating outages | vypadlo.cz"),
    desc: L(`Odkud vypadlo.cz bere data: ${rows.length} zdrojů vodáren, distributora elektřiny a tepláren, kdy jsme je naposledy načetli a kolik výpadků hlásí.`, `Where vypadlo.cz gets its data: ${rows.length} sources from water companies, a power distributor and heating plants, when they were last fetched and how many outages they report.`),
    body,
    nav: "",
    modified: data.generatedAt,
  });
}
