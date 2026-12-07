// Redakční články (/clanky, /clanky/<slug>) – psané ručně z dat v D1 (stav uvedený v článku).
// Na rozdíl od automatických článků k jednotlivým výpadkům (/vypadek/…) shrnují situaci a dávají ji
// do souvislostí. Čísla v textu odpovídají datům k uvedenému datu; živý stav je na odkazovaných stránkách.

import { pageShell, esc } from "./shell.js";
import { radyList } from "./rady.js";

export const EDITORIAL = [
  {
    slug: "odstavky-elektriny-prosinec-2026",
    date: "2026-11-30",
    title: "Plánované odstávky elektřiny v prosinci 2026: 145 ohlášených vypnutí, nejvíc v Praze",
    desc: "Kde a kdy vypínají proud ČEZ Distribuce a PREdistribuce na začátku prosince 2026: 145 plánovaných odstávek, většinou od 7:30 do 15:30. Přehled podle krajů, obcí a pražských čtvrtí.",
    lead: "Na první dva prosincové týdny mají distributoři ohlášeno 145 plánovaných vypnutí elektřiny. Nejvíc jich je v Praze, mimo Prahu ve Středočeském, Ústeckém, Moravskoslezském a Olomouckém kraji. Typická odstávka začíná ráno mezi 7. a 8. hodinou a trvá zhruba sedm a půl hodiny.",
    body: `
<p>Podle dat, která vypadlo.cz sbírá z veřejných přehledů <strong>ČEZ Distribuce</strong> a <strong>PREdistribuce</strong>, bylo k 30. listopadu 2026 večer ohlášeno <strong>145 plánovaných odstávek elektřiny</strong> s termínem od 1. do 14. prosince. Dohromady se týkají přes dvou tisíc adres (u odstávek ČEZ počítáme adresy, které distributor vypisuje po ulicích a číslech domů).</p>

<h2>Kdy se vypíná</h2>
<p>Nejvíc odstávek připadá na první prosincové dny: <strong>1. prosince 39</strong>, <strong>2. prosince 36</strong> a <strong>3. prosince 31</strong>. Pozor: u ČEZ Distribuce zatím evidujeme jen vypnutí na nejbližší tři dny (další přibývají průběžně), proto čísla od 4. prosince dál ukazují hlavně Prahu. Distributor musí plánovanou odstávku oznámit nejméně 15 dní předem, takže seznam se bude dál plnit.</p>
<p>Odstávky mají velmi podobný rytmus: <strong>133 ze 145 začíná mezi 7. a 8. hodinou ráno</strong>, nejdelší trvají osm hodin (např. 1. prosince v Mariánských Lázních, Mostě, Nymburce, Vsetíně a Čáslavi od 7:30 do 15:30) a polovina z nich je kratší než sedm a půl hodiny. Výjimkou je jedno noční vypnutí po 23. hodině.</p>

<h2>Kde: Praha</h2>
<p><strong>PREdistribuce</strong> ohlásila v Praze <strong>61 odstávek</strong> rozložených do celých dvou týdnů. Nejvíc jich je v obvodech <a href="/praha/praha-4/">Praha 4</a> (16), <a href="/praha/praha-5/">Praha 5</a> (14) a <a href="/praha/praha-9/">Praha 9</a> (13), dále Praha 6 a Praha 8 (po 6). Z čtvrtí vycházejí nejčastěji Nusle (7 odstávek), Stodůlky (5), Modřany (4) a po třech Ďáblice, Libeň a Horní Počernice.</p>

<h2>Kde: zbytek Česka</h2>
<p><strong>ČEZ Distribuce</strong> má na nejbližší dny 84 vypnutí ve větších obcích deseti krajů. Podle krajů: <a href="/kraj/stredocesky-kraj">Středočeský</a> 15, <a href="/kraj/ustecky-kraj">Ústecký</a> 14, <a href="/kraj/moravskoslezsky-kraj">Moravskoslezský</a> 13, <a href="/kraj/olomoucky-kraj">Olomoucký</a> 13, <a href="/kraj/kralovehradecky-kraj">Královéhradecký</a> 10, Pardubický a Plzeňský po 5, Zlínský 4, Liberecký 3 a Karlovarský 2. Z obcí jich nejvíc čeká <a href="/obec/jesenik">Jeseník</a> (6), <a href="/obec/hradec-kralove">Hradec Králové</a> (5) a <a href="/obec/usti-nad-labem">Ústí nad Labem</a> (4); po třech <a href="/obec/nymburk">Nymburk</a>, <a href="/obec/zatec">Žatec</a>, <a href="/obec/plzen">Plzeň</a> a <a href="/obec/ostrava">Ostrava</a>.</p>
<p>Jižní Čechy, jižní Morava a Vysočina (distributor EG.D) v přehledu zatím nejsou – EG.D nezveřejňuje odstávky ve strojově čitelné podobě.</p>

<h2>Jak zjistit, jestli se odstávka týká vás</h2>
<ul>
<li>Na <a href="/">úvodní stránce</a> zadejte svou adresu – u odstávek ČEZ a PRE porovnáváme ulici a číslo domu (popisné i orientační).</li>
<li>Přehled všech vypnutí po dnech je na stránce <a href="/vypadky-proudu">Výpadky proudu dnes a zítra</a>, po krajích na <a href="/kraje">stránkách krajů</a>.</li>
<li>Zapněte si upozornění do telefonu – večer před odstávkou vám připomeneme, že druhý den ráno nepůjde proud.</li>
</ul>

<h2>Jak se na odstávku připravit</h2>
<p>Nabijte telefon a powerbanku, vypněte citlivou elektroniku (po obnovení dodávky může přijít napěťová špička), nemrazte nic navíc a mrazák během odstávky neotvírejte – plný vydrží chladný řadu hodin. Pokud máte elektrické vytápění nebo čerpadlo vody, počítejte s tím, že nepoběží. Další rady jsou v návodu <a href="/nejde-proud-co-delat">Nejde proud – co dělat</a>.</p>
`,
  },
  {
    slug: "havarie-vodovodu-konec-listopadu-2026",
    date: "2026-11-30",
    title: "Havárie vodovodů na přelomu listopadu a prosince 2026: nejvíc poruch na Moravskoslezsku",
    desc: "Přehled poruch a havárií vodovodů v Česku k 30. 11. 2026: 23 probíhajících, nejvíc u SmVaK na Ostravsku a Frýdecko-Místecku, noční opravy v Teplicích a Všerubech, cisterny v Praze a Brně.",
    lead: "K večeru 30. listopadu evidovaly vodárny v Česku 23 probíhajících poruch a omezení dodávky vody. Nejvíc jich hlásila Severomoravská vodárenská (SmVaK) v Moravskoslezském kraji, kde se opravy často táhnou několik dní. V Praze a v Brně jezdily k haváriím cisterny.",
    body: `
<p>vypadlo.cz sleduje havárie a poruchy od více než dvaceti vodárenských společností. K 30. listopadu 2026 večer bylo v přehledech <strong>23 probíhajících poruch a omezení dodávky vody</strong>. Dalších 26 poruch, které začaly od 25. listopadu, už skončilo – polovina z nich do zhruba <strong>šesti hodin</strong>, nejdelší trvaly přes dva a čtyři dny (konec počítáme podle toho, kdy porucha zmizela z přehledu vodárny).</p>

<h2>Moravskoslezsko: dlouhé opravy u SmVaK</h2>
<p>Nejvíc aktuálních poruch měla <strong>Severomoravská vodárenská (SmVaK)</strong> – 16 v Moravskoslezském kraji. Na rozdíl od jiných vodáren uvádí SmVaK u poruch spíš dotčenou ulici nebo část obce a odhad dne, kdy bude hotovo, a opravy často trvají několik dní: například ve <strong>Frýdku-Místku</strong> (ulice Palackého a Farní), v obcích <strong>Dobrá</strong>, <strong>Trnávka</strong> nebo <strong>Dolní Domaslavice</strong>. V Trnávce vodárna umožnila předzásobení a do oblasti jezdí cisterna. Aktuální stav je na stránce <a href="/kraj/moravskoslezsky-kraj">Moravskoslezského kraje</a>.</p>

<h2>Noční opravy: Teplice a Všeruby</h2>
<p>Část oprav vodárny přesouvají do noci, aby omezily co nejméně lidí. V noci na 1. prosince to byly dvě opravy v <a href="/obec/teplice">Teplicích</a> (ulice Boženy Němcové a Holečkova od 23:30 do 5:00, Dubská a Svahová do 8:00) a oprava v obci <strong>Všeruby</strong> na Plzeňsku od 23:00 do 5:00, která se týkala 328 adres. Ve Všerubech přitom vodárna řešila poruchu už dopoledne téhož dne.</p>

<h2>Praha a Brno: cisterny na místě</h2>
<p>V Praze hlásily <strong>Pražské vodovody a kanalizace</strong> havárii v ulici <strong>Lomená</strong> (Praha 6 – Střešovice) s předpokládaným koncem 1. prosince ve 14:00; náhradní zásobování vodou bylo zajištěno. V <a href="/obec/brno">Brně</a> řešily Brněnské vodárny a kanalizace havárii v ulici Heleny Malířové (cisterna přistavena u č. 12) a večer další v Třískalově ulici. Kde přesně stojí cisterny, ukazuje <a href="/">mapa na úvodní stránce</a>.</p>

<h2>Dlouhodobá omezení</h2>
<p>Kromě krátkých havárií jsou v přehledech i dlouhodobá omezení. V <strong>Českém Brodě</strong> vede mapa vodáren skupiny Veolia omezení dodávky od 22. října s předpokládaným koncem 4. prosince, v seznamu je 1 736 adres. Severočeské vodovody a kanalizace hlásily od 28. listopadu omezení kvůli kvalitě vody v obcích Bohdalovice, Haratice a okolí (544 adres).</p>

<h2>Co dělat, když neteče voda</h2>
<ol>
<li>Zadejte adresu na <a href="/">vypadlo.cz</a> – uvidíte, jestli je v okolí hlášená havárie, kdy má skončit a kde je nejbližší cisterna.</li>
<li>Když nic hlášené není, zeptejte se sousedů a zkontrolujte hlavní uzávěr – porucha může být i v domě.</li>
<li>Poruchu nahlaste své vodárně (číslo poruchové linky je na faktuře za vodu).</li>
<li>Až voda znovu poteče, nechte ji chvíli odtéct – po opravě bývá zakalená.</li>
</ol>
<p>Podrobný postup je v návodu <a href="/netece-voda-co-delat">Neteče voda – co dělat</a>, všechny aktuální poruchy na stránce <a href="/odstavky-vody">Odstávky vody a havárie</a>.</p>
`,
  },
  {
    slug: "planovane-odstavky-vody-prosinec-2026",
    date: "2026-11-30",
    title: "Plánované odstávky vody v prosinci 2026: kde vodárny ohlásily přerušení dodávky",
    desc: "Přehled plánovaných odstávek pitné vody v první polovině prosince 2026: nejvíc na jižní Moravě, v Moravskoslezském kraji a v Praze. Termíny, obce a jak se připravit.",
    lead: "Vodárny mají na první polovinu prosince ohlášeno přes 70 plánovaných odstávek pitné vody. Nejvíc jich je v Jihomoravském a Moravskoslezském kraji a v Praze, nejvíce v prvních třech prosincových dnech.",
    body: `
<p>Plánovanou odstávku musí vodárna oznámit nejméně 15 dní předem – na webu a vyvěšením v domech, kterých se týká. vypadlo.cz tato oznámení sbírá z webů a map vodáren. K 30. listopadu 2026 večer evidujeme <strong>81 ohlášených plánovaných odstávek</strong> s termínem převážně od 1. do 16. prosince.</p>

<h2>Kdy</h2>
<p>Nejvíc odstávek připadá na <strong>1. prosince (16)</strong>, <strong>2. a 3. prosince (po 11)</strong>; v týdnu od 7. prosince je jich 27 (nejvíc 10. prosince – 8). Většina trvá několik hodin během pracovního dne.</p>

<h2>Kde</h2>
<p>Podle krajů vede <a href="/kraj/jihomoravsky-kraj">Jihomoravský</a> (17 odstávek, z toho 8 v <a href="/obec/brno">Brně</a>), <a href="/kraj/moravskoslezsky-kraj">Moravskoslezský</a> (16) a <a href="/kraj/praha">Praha</a> (13). Následují Ústecký kraj (8), Středočeský (7) a Plzeňský (6). Z dalších obcí mají ohlášené tři odstávky <a href="/obec/plzen">Plzeň</a> a po dvou mimo jiné <a href="/obec/znojmo">Znojmo</a>, <a href="/obec/kladno">Kladno</a>, <a href="/obec/opava">Opava</a>, <a href="/obec/karvina">Karviná</a>, Neratovice a Frenštát pod Radhoštěm.</p>
<p>Podle vodáren ohlásilo nejvíc odstávek SmVaK (15), Pražské vodovody a kanalizace (13), Severočeské vodovody a kanalizace (10) a Brněnské vodárny a kanalizace (8). Nově sledujeme i menší vodárny – například <strong>VaK Břeclav</strong> ohlásila na 8. prosince od 11 do 20 hodin přerušení dodávky v obcích Týnec, Tvrdonice, Kostice a ve městě Lanžhot kvůli přepojení opraveného řadu.</p>

<h2>Jak se připravit</h2>
<ul>
<li>Natočte si den předem pitnou vodu do čistých nádob (zhruba 3–5 litrů na osobu na pití a vaření) a vodu na splachování.</li>
<li>Vypněte bojler a pračku, které by mohly běžet naprázdno.</li>
<li>Po skončení nechte vodu chvíli odtéct, může být zakalená.</li>
<li>Zadejte svou adresu na <a href="/">vypadlo.cz</a> a zapněte si upozornění – večer před odstávkou vám připomeneme, že druhý den nepoteče voda.</li>
</ul>
<p>Všechny ohlášené odstávky po dnech najdete na stránce <a href="/odstavky-vody">Odstávky vody a havárie dnes a zítra</a>.</p>
`,
  },
  {
    slug: "poruchy-tepla-zacatek-zimy-2026",
    date: "2026-11-30",
    title: "Výpadky tepla a teplé vody na začátku zimy 2026: Praha, Brno, Pardubice a Plzeň",
    desc: "Poruchy a plánované odstávky dodávek tepla a teplé vody na přelomu listopadu a prosince 2026: Pražská teplárenská, Teplárny Brno, EOP Pardubice a Plzeňská teplárenská.",
    lead: "S prvními mrazy přibývá poruch na rozvodech tepla. Na přelomu listopadu a prosince evidujeme poruchy u Pražské teplárenské a Tepláren Brno a plánované odstávky v Pardubicích, Olomouci a Plzni.",
    body: `
<p>Výpadek tepla nebo teplé vody se na rozdíl od vody a elektřiny často týká celých domů nebo sídlišť. vypadlo.cz sleduje přehledy Veolia Energie (včetně Pražské teplárenské), Tepláren Brno, EOP (Pardubice, Hradec Králové), Plzeňské teplárenské a ČEZ Teplárenské.</p>

<h2>Praha</h2>
<p>Pražská teplárenská řešila 30. listopadu několik poruch: od 13 hodin na <strong>Chodově</strong> (ulice Konstantinova, Metodějova, Jeřábkova a okolí, 43 adres) s předpokládaným obnovením 1. prosince v 17 hodin, ráno na <strong>Žižkově</strong> (Hartigova, Křivá a okolí, obnoveno odpoledne) a večer v Hostivaři (Golfová, do 21 hodin). Aktuální stav ukazuje stránka <a href="/vypadky-tepla">Výpadky tepla a teplé vody</a>.</p>

<h2>Brno</h2>
<p>Teplárny Brno hlásily havarijní odstávky ve dvou domech: na <strong>Malinovského náměstí 2</strong> od 27. listopadu (předpoklad do 1. prosince) a na <strong>Bakalově nábřeží 3–7</strong> od 30. listopadu do 2. prosince.</p>

<h2>Pardubice, Chomutov, Olomouc, Plzeň</h2>
<p>EOP mělo 30. listopadu v <a href="/obec/pardubice">Pardubicích</a> a Starém Hradišti pět plánovaných odstávek (Nerudova, Družby, Hradecká, Fáblovka); další jsou ohlášené na 3. prosince (Bělehradská, Štrossova) a 7. prosince (Bělehradská). V Chomutově přerušila ČEZ Teplárenská 30. listopadu dodávku v okolí Čechovy ulice kvůli odstávce elektřiny. V Olomouci bude 2. prosince od 8 do 14 hodin bez teplé vody ulice Janského (servis na vodovodní síti). V <a href="/obec/plzen">Plzni</a> Plzeňská teplárenská přesunula odstávku v Lábkově ulici z 25.–26. listopadu na <strong>9.–10. prosince</strong> (od 4:00 prvního dne do 18:00 druhého dne).</p>

<h2>Netopí topení – co dělat</h2>
<p>Než zavoláte teplárnu, zkontrolujte ventily na radiátorech a zeptejte se sousedů nebo správce domu – když netopí jen u vás, jde o problém v bytě nebo v domě. Pokud je výpadek hlášený, obnovení bývá v řádu hodin; při delším výpadku teplárna nebo správce domu informuje o náhradním řešení. Celý postup je v návodu <a href="/netopi-teplo-co-delat">Netopí topení – co dělat</a>.</p>
`,
  },
];
const BY_SLUG = new Map(EDITORIAL.map((a) => [a.slug, a]));
export const editorialUrl = (slug) => `/clanky/${slug}`;
export const findEditorial = (slug) => BY_SLUG.get(slug) || null;

const fmtDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
};

/** /clanky/<slug> */
export function editorialPage({ origin, article: a }) {
  const path = editorialUrl(a.slug);
  const others = EDITORIAL.filter((x) => x.slug !== a.slug).slice(0, 5);
  const body = `<nav class="crumbs" aria-label="Drobečková navigace"><a href="/">Mapa</a> › <a href="/clanky">Články</a> › <span aria-current="page">${esc(a.title)}</span></nav>
<article class="card editorial">
<h1>${esc(a.title)}</h1>
<p class="meta">vypadlo.cz · <time datetime="${a.date}">${fmtDate(a.date)}</time> · stav dat k uvedenému dni, aktuální situace je na odkazovaných stránkách</p>
<p class="lead"><strong>${esc(a.lead)}</strong></p>
${a.body}
<p class="meta">Data: veřejné přehledy provozovatelů, které vypadlo.cz průběžně stahuje (<a href="/zdroje">zdroje dat</a>). Neoficiální přehled – závazné jsou vždy informace provozovatele. Týdenní čísla najdete v <a href="/prehledy">týdenních přehledech</a>.</p>
</article>
${others.length ? `<section class="card"><h2>Další články</h2><ul class="rows">${others.map((x) => `<li class="row"><div class="row-main"><div class="row-title"><a href="${editorialUrl(x.slug)}">${esc(x.title)}</a></div><div class="row-when meta">${fmtDate(x.date)}</div></div></li>`).join("")}</ul></section>` : ""}`;
  return pageShell({
    lang: "cs",
    origin,
    path,
    title: `${a.title} | vypadlo.cz`,
    desc: a.desc,
    body,
    nav: "clanky",
    ogType: "article",
    modified: `${a.date}T21:00:00+01:00`,
    ld: [
      {
        "@type": "NewsArticle",
        headline: a.title,
        description: a.desc,
        datePublished: `${a.date}T21:00:00+01:00`,
        dateModified: `${a.date}T21:00:00+01:00`,
        inLanguage: "cs",
        mainEntityOfPage: origin + path,
        author: { "@type": "Organization", name: "vypadlo.cz", url: `${origin}/` },
        publisher: { "@type": "Organization", name: "vypadlo.cz", url: `${origin}/`, logo: { "@type": "ImageObject", url: `${origin}/icon-512.png` } },
        image: `${origin}/og.jpg`,
      },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Mapa", item: `${origin}/` }, { "@type": "ListItem", position: 2, name: "Články", item: `${origin}/clanky` }, { "@type": "ListItem", position: 3, name: a.title, item: origin + path }] },
    ],
  });
}

/** /clanky */
export function editorialsPage({ origin, now = Date.now() }) {
  const rady = radyList("cs", now);
  const body = `<nav class="crumbs" aria-label="Drobečková navigace"><a href="/">Mapa</a> › <span aria-current="page">Články</span></nav>
<section class="card"><h1>Články o výpadcích vody, proudu a tepla</h1>
<p class="meta">Rady, jak se připravit a co dělat, když neteče voda, nejde proud nebo netopí, vysvětlení odborných pojmů a souhrny z dat, která vypadlo.cz sbírá od vodáren, distributorů elektřiny a tepláren.</p></section>
${rady ? `<section class="card"><h2>Rady a vysvětlení</h2><ul class="rows">${rady}</ul></section>` : ""}
<section class="card"><h2>Souhrny z dat</h2>
<p class="meta">Čísla jednotlivých týdnů jsou v <a href="/prehledy">týdenních přehledech</a>.</p>
<ul class="rows">${[...EDITORIAL]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((a) => `<li class="row"><div class="row-main"><div class="row-title"><a href="${editorialUrl(a.slug)}">${esc(a.title)}</a></div><div class="row-note meta">${esc(a.lead)}</div><div class="row-when meta">${fmtDate(a.date)}</div></div></li>`)
    .join("")}</ul></section>`;
  return pageShell({
    lang: "cs",
    origin,
    path: "/clanky",
    altPath: "/en/articles",
    title: "Články: rady a souhrny o výpadcích vody, proudu a tepla | vypadlo.cz",
    desc: "Jak se připravit na výpadek vody, proudu a tepla, co dělat a jaká máte práva, vysvětlení odborných pojmů a souhrny havárií a odstávek v Česku z dat.",
    body,
    nav: "clanky",
  });
}
