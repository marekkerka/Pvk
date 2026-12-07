// Rada: slovník vodovodní sítě – řady, armatury, přípojka, materiály, proč potrubí praská – zdroje ověřeny 7. 12. 2026
export default {
  id: "vodovodni-sit-pojmy",
  category: "pojmy",
  sources: [
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích (§ 2, § 3, § 16, § 23) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "Vyhláška č. 146/2024 Sb., o požadavcích na výstavbu (příloha č. 8) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2024-146" },
    { name: "SZÚ – Zásady správné praxe při výstavbě a opravách vodovodní sítě (metodické doporučení, 2014)", url: "https://szu.gov.cz/wp-content/uploads/2023/02/pece_o_sit.pdf" },
    { name: "SZÚ – Stanovisko NRC pro pitnou vodu k používání azbestocementových potrubí (2014)", url: "https://szu.gov.cz/wp-content/uploads/2023/03/azbest.pdf" },
    { name: "ČSN 75 5025 Orientační tabulky rozvodné vodovodní sítě – anotace normy (TZB-info)", url: "https://www.tzb-info.cz/normy/csn-75-5025-1994-07" },
  ],
  cs: {
    slug: "vodovodni-sit-pojmy-rad-soupe-hydrant-pripojka",
    title: "Vodovodní síť: řad, šoupě, hydrant, přípojka – pojmy",
    h1: "Vodovodní síť od A do Z: řad, šoupě, sekční uzávěr, hydrant, přípojka a proč potrubí praská",
    desc: "Co je vodovodní řad, šoupě, sekční a přípojkový uzávěr, hydrant, vzdušník, kalník, přípojka a vodoměrná šachta, z čeho je potrubí a proč staré řady praskají.",
    lead: "V oznámeních o haváriích se objevují slova jako řad, šoupě, sekční uzávěr nebo kalník. Tento slovník vysvětluje, z čeho se vodovodní síť skládá, co patří vodárně a co vám, a proč potrubí nejčastěji praská v zimě.",
    body: `<p>Vodovod je podle zákona o vodovodech a kanalizacích provozně samostatný soubor vodovodních řadů a vodárenských objektů (jímání, úprava, vodojemy, čerpací stanice). Pojmy níže jsou seřazené tak, jak voda putuje: od velkých řadů přes armatury v ulici až k přípojce a vodoměru. Na konci najdete přehled materiálů potrubí a hlavních příčin poruch.</p>

<h2>Potrubí: druhy řadů</h2>

<h3>Vodovodní řad</h3>
<p>Obecný výraz pro potrubí veřejného vodovodu. Když vodárna oznamuje „poruchu na vodovodním řadu“, jde o potrubí v ulici, které patří vodovodu a které opravuje provozovatel. Řady mají ochranné pásmo: 1,5 m na každou stranu u potrubí do průměru 500 mm, 2,5 m u větších. U potrubí nad 200 mm uloženého hlouběji než 2,5 m se pásmo zvětšuje o další metr. V ochranném pásmu je ke stavbám, výkopům nebo výsadbě stromů potřeba písemný souhlas vlastníka nebo provozovatele vodovodu.</p>

<h3>Přívodní (přiváděcí) řad</h3>
<p>Potrubí, které vede vodu ze zdroje nebo úpravny do vodojemu nebo do spotřebiště, často na velkou vzdálenost a bez odboček k domům. Porucha přívodního řadu může ohrozit zásobování celé obce nebo několika obcí. Proto vodárny v takových případech zásobují z vodojemů a vyzývají k šetření.</p>

<h3>Výtlačný řad (výtlak)</h3>
<p>Potrubí, kterým čerpací stanice tlačí vodu do výše položeného vodojemu. Pracuje pod vyšším tlakem a je citlivé na tlakové rázy při rozběhu a zastavení čerpadel.</p>

<h3>Zásobní řad</h3>
<p>Potrubí z vodojemu do zásobované oblasti. Na něj navazuje rozváděcí síť.</p>

<h3>Rozváděcí síť a rozváděcí řady</h3>
<p>Síť potrubí v ulicích, ze které odbočují přípojky k jednotlivým domům. Může být:</p>
<ul>
<li><strong>okruhová</strong> (zokruhovaná): řady jsou propojené do smyček, voda může k místu přitékat z více stran. Při opravě lze uzavřít malý úsek a okolí zásobovat z druhé strany. Typické pro města.</li>
<li><strong>větevná</strong>: síť jako strom, každá větev je napájená jen z jedné strany. Při opravě zůstane bez vody vše „za“ místem poruchy. Typické pro menší obce a okraje měst.</li>
</ul>
<p>To vysvětluje, proč při jedné havárii zůstanou bez vody dva domy a při jiné celá vesnice. Jak se v síti udržuje tlak, popisuje článek <a href="rada:vodojem-tlakova-pasma">vodojem a tlaková pásma</a>.</p>

<h3>Odbočka</h3>
<p>Místo, kde se z řadu odbočuje do jiného řadu nebo do přípojky. Odbočka k domu se obvykle provádí navrtávacím pasem s uzávěrem nebo tvarovkou. Podle zákona je <strong>odbočení s uzávěrem součástí vodovodu</strong>, ne přípojky.</p>

<h2>Armatury: uzávěry a zařízení na potrubí</h2>

<h3>Šoupě (šoupátko)</h3>
<p>Nejběžnější uzavírací armatura na vodovodních řadech. Uvnitř je klín, který se otáčením vřetene spouští napříč potrubím a uzavře průtok. Ovládá se z povrchu ulice pomocí zemní soupravy a klíče přes litinový poklop (šoupátkový poklop), který vidíte v chodníku nebo silnici. Šoupata na starých řadech často desítky let nikdo nepotřeboval. Při havárii se pak ukáže, že nejdou zavřít nebo netěsní.</p>

<h3>Sekční uzávěr</h3>
<p>Šoupě nebo jiný uzávěr, který dělí síť na úseky (sekce), aby se při opravě dala uzavřít co nejmenší část sítě. Když se v oznámení objeví „ztráta funkce sekčního uzávěru“, uzávěr přestal těsnit nebo se s ním nedá manipulovat. Vodárna pak musí zavřít vzdálenější uzávěry a bez vody zůstane větší oblast, případně musí uzávěr vyměnit. Další pojmy z oznámení vysvětluje <a href="rada:slovnik-vypadku">slovník výpadků</a>.</p>

<h3>Přípojkový (domovní) uzávěr</h3>
<p>Uzávěr na odbočce z řadu k jednomu domu, obvykle pod malým poklopem v chodníku poblíž hranice pozemku. Patří k vodovodu a manipuluje s ním vodárna. Neplést s <strong>hlavním uzávěrem vody</strong> v domě před vodoměrem, který slouží vám. Kde ho najít a jak s ním zacházet, popisuje článek <a href="rada:hlavni-uzaver-vody-vodomer">hlavní uzávěr vody a vodoměr</a>.</p>

<h3>Hydrant (podzemní a nadzemní)</h3>
<p>Výtokový objekt na řadu. Slouží hasičům k odběru vody a vodárně k proplachování, odkalování, odvzdušnění a napouštění potrubí, případně jako místo pro náhradní výdej vody. Rozlišujeme:</p>
<ul>
<li><strong>nadzemní hydrant</strong>: sloupek nad terénem, obvykle červený, rychle použitelný,</li>
<li><strong>podzemní hydrant</strong>: celý pod zemí, přístupný pod poklopem. Hasiči nebo vodárna na něj nasadí hydrantový nástavec.</li>
</ul>
<p>Hydranty nejsou pro veřejnost. Neoprávněný odběr vody je přestupek a neodborná manipulace může vyvolat tlakový ráz a zakalení vody v celé ulici.</p>

<h3>Vzdušník (odvzdušňovací ventil)</h3>
<p>Armatura v nejvyšších místech řadu, která vypouští nahromaděný vzduch a při vypouštění potrubí naopak vzduch připouští. Vzduch v potrubí zmenšuje průtočný profil, způsobuje rázy a „bílou“ vodu. Vyhláška o požadavcích na výstavbu ukládá, aby řady byly vybaveny zařízením pro zavzdušnění, odvzdušnění, čištění a vypouštění potrubí podle konfigurace sítě.</p>

<h3>Kalník (výpust)</h3>
<p>Armatura v nejnižších místech řadu, kterou se vypouští voda a usazeniny. Používá se při vyprazdňování úseku před opravou a při proplachu po opravě. Státní zdravotní ústav doporučuje proplachovat potrubí po zásahu, dokud voda není čirá. Proč je voda po opravě někdy zakalená, vysvětluje článek <a href="rada:zakalena-voda-po-oprave">zakalená voda po opravě</a>.</p>

<h3>Orientační tabulky</h3>
<p>Malé cedulky na domech, plotech nebo sloupcích s čísly, které udávají vzdálenost k armatuře pod zemí, aby ji bylo možné najít i pod sněhem nebo autem. Podle ČSN 75 5025 jsou tabulky pro armatury a šachty vodovodu <strong>modré</strong>, pro hydranty <strong>červené</strong>. Umisťují se nejdál 20 m od označeného zařízení. Parkování na poklopu šoupěte nebo hydrantu může zdržet uzavření vody při havárii.</p>

<h2>Přípojka a vodoměr</h2>

<h3>Vodovodní přípojka</h3>
<p>Podle zákona samostatná stavba tvořená úsekem potrubí <strong>od odbočení z vodovodního řadu k vodoměru</strong>, a pokud vodoměr není, k vnitřnímu uzávěru. Přípojka není vodním dílem a není součástí vodovodu. Klíčová pravidla:</p>
<ul>
<li>Přípojku pořizuje na své náklady odběratel, pokud není dohodnuto jinak, a <strong>jejím vlastníkem je ten, kdo ji pořídil</strong>. U starších přípojek se má za to, že ji vlastní vlastník připojeného pozemku nebo stavby.</li>
<li>Opravy a údržbu přípojek uložených v pozemcích, které tvoří <strong>veřejné prostranství</strong> (ulice, chodník), zajišťuje provozovatel ze svých provozních nákladů. Úsek na vašem pozemku opravujete na vlastní náklady.</li>
<li>Havárie samotné přípojky je důvodem k přerušení dodávky bez předchozího upozornění.</li>
</ul>

<h3>Vodoměr</h3>
<p>Fakturační měřidlo na konci přípojky. Podle zákona ho <strong>vlastní vlastník vodovodu</strong>, osazuje, udržuje a vyměňuje ho provozovatel. Výměnu musí oznámit alespoň 15 dní předem a uvést časové okno nejvýše 3 hodiny. Odběratel nesmí do vodoměru zasahovat a musí k němu umožnit přístup. Za vodoměrem začíná <strong>vnitřní vodovod</strong>, který je věcí majitele domu.</p>

<h3>Vodoměrná šachta</h3>
<p>Podzemní šachta s vodoměrnou sestavou (uzávěry, vodoměr, zpětná klapka), kterou se staví tam, kde vodoměr nelze umístit v budově: u dlouhých přípojek, na nezastavěných pozemcích, u zahrad nebo tam, kde by v domě hrozilo zamrznutí. Šachtu buduje a udržuje vlastník nemovitosti. Musí být suchá, přístupná a chráněná před mrazem. Jak předejít zamrznutí vodoměru, popisuje článek <a href="rada:zamrzle-potrubi-vodomer">zamrzlé potrubí a vodoměr</a>.</p>

<h2>Kdo vlastní co</h2>
<table>
<thead><tr><th>Část</th><th>Vlastník / kdo opravuje</th></tr></thead>
<tbody>
<tr><td>Vodovodní řad, šoupata, hydranty, vzdušníky, kalníky</td><td>vlastník vodovodu (často obec nebo svazek obcí), opravuje provozovatel</td></tr>
<tr><td>Odbočka s uzávěrem</td><td>součást vodovodu</td></tr>
<tr><td>Přípojka</td><td>ten, kdo ji pořídil (obvykle majitel nemovitosti); ve veřejném prostranství opravuje provozovatel</td></tr>
<tr><td>Vodoměr</td><td>vlastník vodovodu, osazuje a mění provozovatel</td></tr>
<tr><td>Vodoměrná šachta, vnitřní vodovod</td><td>majitel nemovitosti</td></tr>
</tbody>
</table>

<h2>Z čeho je vodovodní potrubí</h2>
<table>
<thead><tr><th>Materiál</th><th>Kde se používá</th><th>Poznámky</th></tr></thead>
<tbody>
<tr><td>Šedá litina</td><td>starší řady ve městech, často přes 50 let staré</td><td>křehká, praská příčně při pohybech zeminy a mrazu; spoje mohou netěsnit</td></tr>
<tr><td>Tvárná litina</td><td>moderní řady větších průměrů</td><td>pevná a pružnější než šedá litina, s vnitřní cementovou vystélkou</td></tr>
<tr><td>Ocel</td><td>přívodní a výtlačné řady, starší přípojky</td><td>pevná, ale bez ochrany koroduje; staré ocelové přípojky zarůstají</td></tr>
<tr><td>Polyetylen (PE)</td><td>dnes nejběžnější pro přípojky a menší řady</td><td>pružný, nekoroduje, svařuje se; citlivý na poškození při výkopech</td></tr>
<tr><td>PVC</td><td>řady ze 70. až 90. let i novější</td><td>lehké a nekoroduje; starší PVC může být křehké, zvlášť v mrazu</td></tr>
<tr><td>Azbestocement</td><td>řady z poloviny 20. století</td><td>v Česku se podle SZÚ vyrábělo zhruba do roku 1975, od té doby se nově nepokládá</td></tr>
</tbody>
</table>
<p><strong>Je azbestocementové potrubí nebezpečné pro pitnou vodu?</strong> Státní zdravotní ústav ve stanovisku z roku 2014 uvádí, že Světová zdravotnická organizace v roce 1993 konstatovala, že azbest ve vodě nepředstavuje zdravotní riziko, a azbest není sledovaným ukazatelem kvality pitné vody v ČR ani v evropské směrnici. Hlavní riziko se týká pracovníků, kteří potrubí řežou a opravují, kvůli vdechování prachu. Nové azbestocementové potrubí se z preventivních důvodů nepokládá a staré se postupně vyměňuje.</p>

<h2>Proč staré řady praskají</h2>
<p>Poruchy mají obvykle několik příčin najednou:</p>
<ul>
<li><strong>Mráz a tání.</strong> Potrubí se ukládá do nezámrzné hloubky, takže voda v řadu obvykle nezamrzne. Promrzající zemina se ale objemově mění a tlačí na potrubí, a tání pak půdu znovu pohne. Křehké materiály, hlavně šedá litina, takové pohyby špatně snášejí. Proto poruch přibývá při prudkých mrazech a při oblevě.</li>
<li><strong>Tlakové rázy.</strong> Náhlá změna průtoku, například rychlé zavření šoupěte, výpadek čerpadla nebo neodborné otevření hydrantu, vyvolá tlakovou vlnu, která se šíří potrubím a může ho poškodit. SZÚ proto doporučuje armatury zavírat pomalu a při odstavení úseku začínat největšími.</li>
<li><strong>Stáří a koroze.</strong> Ocelové a litinové potrubí bez ochrany zevnitř zarůstá a zvenku koroduje, stěna slábne.</li>
<li><strong>Zatížení a pohyb zeminy.</strong> Těžká doprava nad mělce uloženým potrubím, výkopy jiných sítí, sesedání terénu, kořeny stromů.</li>
<li><strong>Kolísání tlaku.</strong> Opakované změny tlaku mezi dnem a nocí namáhají spoje a staré trubky.</li>
<li><strong>Vadné spoje a montáž.</strong> U novějších plastových řadů bývá příčinou spíš chybný svár, poškození při pokládce nebo bodové zatížení kamenem.</li>
</ul>
<p>Únik vody se nemusí projevit hned. Voda si často najde cestu do kanalizace nebo podloží a na povrch vyteče až po čase, nebo se projeví propadem chodníku či poklesem tlaku. Pokud uvidíte vodu vytékající z vozovky nebo propadlý asfalt, nahlaste to na poruchovou linku vodárny.</p>

<h2>Co z toho plyne pro vás</h2>
<ul>
<li>Teče-li voda z chodníku před domem, nemusí jít o řad: může to být vaše přípojka. Úsek ve veřejném prostranství ale opravuje provozovatel.</li>
<li>Při havárii v okruhové síti může být bez vody jen pár domů. Ve větevné síti nebo při nefunkčním sekčním uzávěru celá oblast.</li>
<li>Poklopy šoupat a hydrantů nezastavujte a nezasypávejte.</li>
<li>Po obnovení dodávky nechte vodu chvíli odtéct, dokud není čirá.</li>
</ul>
<p>Aktuální havárie a plánované odstávky najdete na stránce <a href="/odstavky-vody">odstávky vody</a>. Co dělat, když neteče voda, popisuje návod <a href="/netece-voda-co-delat">neteče voda, co dělat</a>. Údaje na vypadlo.cz přebíráme z veřejných zdrojů vodáren, závazné jsou vždy informace provozovatele.</p>`,
    faq: [
      ["Co je šoupě na vodovodu?", "Šoupě je uzavírací armatura na vodovodním řadu. Uvnitř je klín, který otáčením vřetene uzavře průtok. Ovládá se klíčem z povrchu přes poklop v chodníku nebo silnici a slouží k uzavření úseku sítě při opravě."],
      ["Kde končí vodovodní přípojka a kdo ji vlastní?", "Přípojka vede od odbočení z řadu k vodoměru, a pokud vodoměr není, k vnitřnímu uzávěru. Vlastní ji ten, kdo ji pořídil, obvykle majitel nemovitosti. Úsek ve veřejném prostranství ale opravuje provozovatel ze svých nákladů."],
      ["Komu patří vodoměr?", "Podle zákona o vodovodech a kanalizacích patří vodoměr vlastníkovi vodovodu. Osazuje, udržuje a vyměňuje ho provozovatel, který musí výměnu oznámit alespoň 15 dní předem."],
      ["Proč v zimě praskají vodovodní trubky?", "Promrzající a tající zemina se pohybuje a tlačí na potrubí, což špatně snášejí hlavně staré litinové řady. K poruchám přispívají i tlakové rázy, koroze a stáří potrubí."],
      ["Je azbestocementové vodovodní potrubí nebezpečné?", "Podle stanoviska SZÚ z roku 2014 azbest v pitné vodě podle WHO nepředstavuje zdravotní riziko a není sledovaným ukazatelem. Riziko se týká hlavně pracovníků, kteří potrubí řežou, kvůli vdechování prachu."],
    ],
  },
  en: {
    slug: "water-network-terms-mains-valves-hydrants",
    title: "Water network terms: mains, valves, hydrants, connections",
    h1: "The water network explained: mains, gate valves, section valves, hydrants, service pipes and why pipes burst",
    desc: "What a water main, gate valve, section valve, hydrant, air valve, drain valve, service pipe and meter chamber are, pipe materials and why old mains burst.",
    lead: "Czech burst-main notices use words like řad, šoupě, sekční uzávěr and kalník. This glossary explains what the water network is made of, what belongs to the water company and what belongs to you, and why pipes burst most often in winter.",
    body: `<p>Under the Czech Water Supply and Sewerage Act, a public water supply system is an operationally separate set of water mains and waterworks structures (abstraction, treatment, reservoirs, pumping stations). The terms below follow the water's journey: from large mains through the fittings in the street to the service pipe and meter. At the end you will find an overview of pipe materials and the main causes of bursts. The Czech term is given first so you can recognise it in a notice.</p>

<h2>Pipes: types of main</h2>

<h3>Vodovodní řad (water main)</h3>
<p>The general term for a pipe in the public water system. When a water company announces "porucha na vodovodním řadu" (a fault on the water main), it means the pipe in the street, which belongs to the water system and is repaired by the operator. Mains have a protection zone: 1.5 m either side for pipes up to 500 mm in diameter and 2.5 m for larger ones, plus another metre for pipes over 200 mm laid deeper than 2.5 m. Building, digging or planting trees in the zone requires written consent from the owner or operator of the water system.</p>

<h3>Přívodní / přiváděcí řad (supply main)</h3>
<p>A pipe carrying water from a source or treatment plant to a reservoir or town, often over long distances and without branches to houses. A failure on a supply main can threaten supply to a whole town or several villages, so water companies then supply from reservoirs and ask people to save water.</p>

<h3>Výtlačný řad / výtlak (rising main)</h3>
<p>The pipe through which a pumping station pushes water up to a higher reservoir. It runs at higher pressure and is sensitive to pressure surges when pumps start and stop.</p>

<h3>Zásobní řad (trunk main)</h3>
<p>The pipe from a reservoir to the area it supplies. The distribution network connects to it.</p>

<h3>Rozváděcí síť (distribution network)</h3>
<p>The network of pipes in the streets, from which service pipes branch off to individual buildings. It can be:</p>
<ul>
<li><strong>looped</strong> (<em>okruhová</em>): mains are connected in loops, so water can reach a point from more than one direction. During a repair a small section can be closed and the surroundings supplied from the other side. Typical of towns.</li>
<li><strong>branched</strong> (<em>větevná</em>): the network is shaped like a tree and each branch is fed from one side only. During a repair, everything "beyond" the fault is without water. Typical of smaller villages and town outskirts.</li>
</ul>
<p>This explains why one burst leaves two houses without water and another a whole village. How pressure is maintained in the network is explained in <a href="rada:vodojem-tlakova-pasma">water reservoirs and pressure zones</a>.</p>

<h3>Odbočka (branch)</h3>
<p>The point where a main branches into another main or a service pipe. A branch to a building is usually made with a tapping saddle and valve or a fitting. By law, <strong>the branch with its valve is part of the public water system</strong>, not of the service pipe.</p>

<h2>Fittings: valves and other equipment</h2>

<h3>Šoupě / šoupátko (gate valve)</h3>
<p>The most common shut-off valve on water mains. Inside is a wedge that is lowered across the pipe by turning a spindle, stopping the flow. It is operated from the street surface with an extension spindle and key through a cast-iron cover (the small valve cover you see in the pavement or road). Valves on old mains may not have been touched for decades, and during an emergency it turns out they will not close or no longer seal.</p>

<h3>Sekční uzávěr (section valve)</h3>
<p>A gate valve or other valve that divides the network into sections so that the smallest possible part has to be shut off for a repair. When a notice says "ztráta funkce sekčního uzávěru" (section valve failure), the valve no longer seals or cannot be operated. The water company must then close valves further away, so a larger area loses water, or replace the valve. Other notice terms are explained in the <a href="rada:slovnik-vypadku">outage glossary</a>.</p>

<h3>Přípojkový uzávěr (service valve)</h3>
<p>The valve on the branch from the main to one building, usually under a small cover in the pavement near the property boundary. It belongs to the water system and is operated by the water company. Do not confuse it with the <strong>main stop valve</strong> (<em>hlavní uzávěr vody</em>) inside the building before the meter, which is yours to use. Where to find it and how to use it is explained in <a href="rada:hlavni-uzaver-vody-vodomer">main stop valve and water meter</a>.</p>

<h3>Hydrant (underground and above-ground)</h3>
<p>An outlet on the main. Firefighters use it to draw water; the water company uses it for flushing, removing sediment, letting out air and refilling pipes, and sometimes as a point for alternative water distribution. There are two kinds:</p>
<ul>
<li><strong>above-ground hydrant</strong> (<em>nadzemní</em>): a post above ground, usually red, quick to use,</li>
<li><strong>underground hydrant</strong> (<em>podzemní</em>): entirely below ground under a cover; firefighters or the water company attach a standpipe.</li>
</ul>
<p>Hydrants are not for public use. Taking water without permission is an offence, and careless use can cause a pressure surge and cloudy water along the whole street.</p>

<h3>Vzdušník (air valve)</h3>
<p>A valve at the high points of a main that releases trapped air and, when the pipe is being emptied, lets air in. Air in a pipe reduces its capacity and causes surges and "milky" water. The Czech decree on building requirements says mains must be fitted with devices for letting air in and out, cleaning and draining, according to the layout of the network.</p>

<h3>Kalník (drain valve / washout)</h3>
<p>A valve at the low points of a main used to drain water and sediment. It is used to empty a section before a repair and to flush it afterwards. The National Institute of Public Health (SZÚ) recommends flushing pipes after any work until the water runs clear. Why water is sometimes cloudy after a repair is explained in <a href="rada:zakalena-voda-po-oprave">cloudy water after a repair</a>.</p>

<h3>Orientační tabulky (marker plates)</h3>
<p>Small plates on buildings, fences or posts with numbers giving the distance to an underground fitting, so it can be found even under snow or a parked car. Under the Czech standard ČSN 75 5025, plates for water valves and chambers are <strong>blue</strong> and plates for hydrants are <strong>red</strong>; they are placed no more than 20 m from the fitting. Parking on a valve or hydrant cover can delay shutting off the water in an emergency.</p>

<h2>Service pipe and meter</h2>

<h3>Vodovodní přípojka (service pipe)</h3>
<p>By law, a separate structure consisting of the pipe <strong>from the branch on the main to the water meter</strong>, or, where there is no meter, to the internal stop valve. The service pipe is not part of the public water system. Key rules:</p>
<ul>
<li>The customer pays for the service pipe unless agreed otherwise, and <strong>it belongs to whoever paid for it</strong>. Older service pipes are presumed to belong to the owner of the connected land or building.</li>
<li>Repairs and maintenance of service pipes running under <strong>public spaces</strong> (streets, pavements) are carried out by the operator at its own cost. The section on your own land is repaired at your expense.</li>
<li>A failure of the service pipe itself is a reason to cut off supply without prior notice.</li>
</ul>

<h3>Vodoměr (water meter)</h3>
<p>The billing meter at the end of the service pipe. By law it <strong>belongs to the owner of the water system</strong>, and the operator installs, maintains and replaces it. A replacement must be announced at least 15 days ahead, with a time window of no more than 3 hours. Customers must not tamper with the meter and must allow access to it. After the meter begins the <strong>internal plumbing</strong> (<em>vnitřní vodovod</em>), which is the building owner's responsibility.</p>

<h3>Vodoměrná šachta (meter chamber)</h3>
<p>An underground chamber containing the meter assembly (valves, meter, non-return valve), built where the meter cannot be placed inside the building: on long service pipes, on undeveloped plots, for gardens, or where it would freeze inside. The property owner builds and maintains it. It must be dry, accessible and protected from frost. How to keep a meter from freezing is explained in <a href="rada:zamrzle-potrubi-vodomer">frozen pipes and water meters</a>.</p>

<h2>Who owns what</h2>
<table>
<thead><tr><th>Part</th><th>Owner / who repairs it</th></tr></thead>
<tbody>
<tr><td>Water main, gate valves, hydrants, air valves, drain valves</td><td>the owner of the water system (often a municipality or association of municipalities); repaired by the operator</td></tr>
<tr><td>Branch with valve</td><td>part of the water system</td></tr>
<tr><td>Service pipe</td><td>whoever paid for it (usually the property owner); under public spaces repaired by the operator</td></tr>
<tr><td>Water meter</td><td>the owner of the water system; installed and replaced by the operator</td></tr>
<tr><td>Meter chamber, internal plumbing</td><td>the property owner</td></tr>
</tbody>
</table>

<h2>What water pipes are made of</h2>
<table>
<thead><tr><th>Material</th><th>Where it is used</th><th>Notes</th></tr></thead>
<tbody>
<tr><td>Grey cast iron</td><td>older town mains, often over 50 years old</td><td>brittle, cracks across the pipe when the ground moves or freezes; joints may leak</td></tr>
<tr><td>Ductile iron</td><td>modern mains of larger diameter</td><td>stronger and more flexible than grey iron, with an internal cement lining</td></tr>
<tr><td>Steel</td><td>supply and rising mains, older service pipes</td><td>strong but corrodes without protection; old steel service pipes fur up</td></tr>
<tr><td>Polyethylene (PE)</td><td>the most common material today for service pipes and smaller mains</td><td>flexible, does not corrode, welded joints; vulnerable to damage during digging</td></tr>
<tr><td>PVC</td><td>mains from the 1970s to 1990s and later</td><td>light and corrosion-free; older PVC can be brittle, especially in frost</td></tr>
<tr><td>Asbestos cement</td><td>mid-20th-century mains</td><td>according to SZÚ, made in Czechia until about 1975 and not laid new since</td></tr>
</tbody>
</table>
<p><strong>Are asbestos-cement pipes dangerous for drinking water?</strong> In its 2014 opinion, the National Institute of Public Health (SZÚ) notes that the World Health Organization concluded in 1993 that asbestos in water does not pose a health risk, and asbestos is not a monitored drinking water parameter in Czechia or in the EU directive. The main risk concerns workers who cut and repair the pipes, because of inhaled dust. New asbestos-cement pipe is not laid as a precaution, and old pipe is gradually being replaced.</p>

<h2>Why old mains burst</h2>
<p>Bursts usually have several causes at once:</p>
<ul>
<li><strong>Frost and thaw.</strong> Mains are laid below the frost line, so the water in them does not normally freeze. But freezing soil changes volume and presses on the pipe, and thawing moves the ground again. Brittle materials, especially grey cast iron, cope badly with this, which is why bursts multiply during hard frosts and thaws.</li>
<li><strong>Pressure surges (water hammer).</strong> A sudden change in flow, such as a valve closed too fast, a pump stopping or careless use of a hydrant, sends a pressure wave through the pipe that can damage it. SZÚ therefore recommends closing valves slowly and, when isolating a section, starting with the largest ones.</li>
<li><strong>Age and corrosion.</strong> Steel and iron pipes without internal protection fur up inside and corrode outside, and the wall gets thinner.</li>
<li><strong>Loads and ground movement.</strong> Heavy traffic over shallow pipes, excavation for other utilities, settling ground, tree roots.</li>
<li><strong>Pressure fluctuations.</strong> Repeated changes in pressure between day and night strain joints and old pipes.</li>
<li><strong>Faulty joints and installation.</strong> In newer plastic mains the cause is more often a bad weld, damage during laying or a stone pressing on the pipe.</li>
</ul>
<p>A leak may not show at once. Water often finds its way into the sewer or the subsoil and appears on the surface only later, or shows up as a sunken pavement or falling pressure. If you see water coming up through the road or a dip in the tarmac, report it to the water company's fault line.</p>

<h2>What this means for you</h2>
<ul>
<li>Water coming out of the pavement in front of your house may not be the main; it could be your service pipe. The section under public land is still repaired by the operator.</li>
<li>In a looped network a burst may affect just a few houses; in a branched network, or with a failed section valve, a whole area.</li>
<li>Do not park on or cover valve and hydrant covers.</li>
<li>When supply is restored, let the water run for a while until it is clear.</li>
</ul>
<p>Current bursts and planned shutdowns are on the <a href="/en/water-outages">water outages</a> page, and what to do when the water stops is explained in <a href="/en/no-water-what-to-do">no water: what to do</a>. The data on vypadlo.cz comes from water companies' public sources; the operator's information is always authoritative.</p>`,
    faq: [
      ["What is a šoupě on a Czech water main?", "A šoupě is a gate valve on a water main. Turning its spindle lowers a wedge that stops the flow. It is operated with a key through a cover in the pavement or road and is used to shut off a section of the network for repairs."],
      ["Where does the water service pipe end and who owns it?", "The service pipe runs from the branch on the main to the water meter, or to the internal stop valve if there is no meter. It belongs to whoever paid for it, usually the property owner, but the section under public land is repaired by the operator at its own cost."],
      ["Who owns the water meter in Czechia?", "Under the Water Supply and Sewerage Act, the meter belongs to the owner of the water system. The operator installs, maintains and replaces it and must announce a replacement at least 15 days in advance."],
      ["Why do water mains burst in winter?", "Freezing and thawing soil moves and presses on the pipes, which old cast-iron mains cope with badly. Pressure surges, corrosion and the age of the pipes also contribute."],
      ["Are asbestos-cement water pipes dangerous?", "According to a 2014 opinion by the Czech National Institute of Public Health, asbestos in drinking water does not pose a health risk according to the WHO and is not a monitored parameter. The risk is mainly to workers cutting the pipes, from inhaled dust."],
    ],
  },
};
