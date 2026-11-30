// Dva jazyky webu: čeština (výchozí, bez prefixu) a angličtina (/en/…).
// Slovník společných textů, formátování dat a čísel. Stránky volají t(lang, klíč).

export const LANGS = ["cs", "en"];

/** Jazyk podle cesty: /en/… = angličtina. */
export const langOf = (path) => (path === "/en" || path.startsWith("/en/") ? "en" : "cs");

const TZ = "Europe/Prague";
const LOCALE = { cs: "cs-CZ", en: "en-GB" };

/** Místní čas „YYYY-MM-DDTHH:MM“ (jak ho uvádějí zdroje) -> „29. 11. 22:00“ / „29 Nov 22:00“. */
export function fmtLocal(lang, local, { year = false } = {}) {
  if (!local) return null;
  const [d, t] = local.split("T");
  const [y, m, day] = d.split("-").map(Number);
  if (y !== new Date().getUTCFullYear()) year = true; // jiný rok než letošní vždy s rokem
  const time = t && t !== "00:00" ? ` ${t}` : "";
  if (lang === "en") {
    const mon = new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { timeZone: "UTC", month: "short" });
    return `${day} ${mon}${year ? ` ${y}` : ""}${time}`;
  }
  return `${day}. ${m}.${year ? ` ${y}` : ""}${time}`;
}

/** ISO UTC -> místní datum a čas v Praze. */
export function fmtIso(lang, iso, { date = true, time = true, year = true } = {}) {
  if (!iso) return null;
  const o = { timeZone: TZ };
  if (date) Object.assign(o, { day: "numeric", month: lang === "en" ? "short" : "numeric", ...(year ? { year: "numeric" } : {}) });
  if (time) Object.assign(o, { hour: "2-digit", minute: "2-digit" });
  return new Date(iso).toLocaleString(LOCALE[lang], o);
}

export const nf = (lang, n) => new Intl.NumberFormat(LOCALE[lang]).format(n);

/** Délka v hodinách -> „45 min“, „5,5 h“ / „5.5 h“, „3 dny“ / „3 days“. */
export function fmtDuration(lang, hours) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${nf(lang, Math.round(hours * 10) / 10)} h`;
  const d = Math.round(hours / 24);
  return lang === "en" ? `${d} days` : `${d} ${d >= 2 && d <= 4 ? "dny" : "dní"}`;
}

/** Množné číslo: plural(lang, n, ["adresa","adresy","adres"], ["address","addresses"]) */
export function plural(lang, n, cs, en) {
  if (lang === "en") return `${nf(lang, n)} ${n === 1 ? en[0] : en[1]}`;
  return `${nf(lang, n)} ${n === 1 ? cs[0] : n >= 2 && n <= 4 ? cs[1] : cs[2]}`;
}

const DICT = {
  cs: {
    "nav.map": "Mapa",
    "nav.prague": "Praha",
    "nav.towns": "Obce",
    "nav.stats": "Statistiky",
    "nav.guide": "Co dělat",
    "nav.other": "English",
    "foot.map": "Mapa výpadků",
    "foot.prague": "Praha podle městských částí",
    "foot.stats": "Statistiky",
    "foot.water": "Odstávky vody",
    "foot.power": "Výpadky proudu",
    "foot.heat": "Výpadky tepla",
    "foot.towns": "Obce",
    "foot.regions": "Kraje",
    "foot.digests": "Týdenní přehledy",
    "foot.articles": "Články",
    "foot.sources": "Zdroje dat",
    "foot.guide": "Neteče voda – co dělat",
    "foot.dev": "Pro vývojáře a AI",
    "foot.disclaimer":
      'Neoficiální služba. Nejde o službu žádné vodárny. Data průběžně přebíráme z <a href="https://www.pvk.cz/aktuality/havarie/" rel="noopener">přehledu havárií</a> a <a href="https://www.pvk.cz/aktuality/planovane-vyluky/" rel="noopener">plánovaných výluk PVK</a> a z <a href="https://mapy.veoliavoda.cz/udalosti/" rel="noopener">mapy havárií a výluk Veolie</a>, adresy z RÚIAN (ČÚZK). Závazné jsou informace vaší vodárny (v Praze PVK, <a href="tel:840111112">840 111 112</a>).',
    share: "Sdílet",
  },
  en: {
    "nav.map": "Map",
    "nav.prague": "Prague",
    "nav.towns": "Towns",
    "nav.stats": "Statistics",
    "nav.guide": "What to do",
    "nav.other": "Česky",
    "foot.map": "Outage map",
    "foot.prague": "Prague by district",
    "foot.stats": "Statistics",
    "foot.water": "Water outages",
    "foot.power": "Power outages",
    "foot.heat": "Heating outages",
    "foot.towns": "Towns",
    "foot.regions": "Regions",
    "foot.digests": "Weekly summaries",
    "foot.articles": "Articles (Czech)",
    "foot.sources": "Data sources",
    "foot.guide": "No water – what to do",
    "foot.dev": "For developers and AI",
    "foot.disclaimer":
      'Unofficial service, not run by any water company. Data comes from the <a href="https://www.pvk.cz/aktuality/havarie/" rel="noopener">PVK incident list</a>, <a href="https://www.pvk.cz/aktuality/planovane-vyluky/" rel="noopener">PVK planned shutdowns</a> and the <a href="https://mapy.veoliavoda.cz/udalosti/" rel="noopener">Veolia outage map</a>; addresses from RÚIAN (ČÚZK). Your water company\'s information is authoritative (in Prague PVK, <a href="tel:840111112">840 111 112</a>).',
    share: "Share",
  },
};

export const t = (lang, key) => DICT[lang]?.[key] ?? DICT.cs[key] ?? key;

/** Adresy hlavních stránek v obou jazycích. */
export const PATHS = {
  home: { cs: "/", en: "/en/" },
  prague: { cs: "/praha/", en: "/en/prague/" },
  stats: { cs: "/statistiky", en: "/en/statistics" },
  guide: { cs: "/netece-voda-co-delat", en: "/en/no-water-what-to-do" },
  dev: { cs: "/llms.txt", en: "/llms.txt" },
  water: { cs: "/odstavky-vody", en: "/en/water-outages" },
  power: { cs: "/vypadky-proudu", en: "/en/power-outages" },
  heat: { cs: "/vypadky-tepla", en: "/en/heating-outages" },
  towns: { cs: "/obce", en: "/en/towns" },
  regions: { cs: "/kraje", en: "/en/regions" },
  digests: { cs: "/prehledy", en: "/en/summaries" },
  articles: { cs: "/clanky", en: "/clanky" },
  sources: { cs: "/zdroje", en: "/en/sources" },
};
export const path = (key, lang) => PATHS[key][lang] || PATHS[key].cs;
