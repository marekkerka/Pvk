// Rada: vodojem, tlaková pásma a tlak ve vodovodu srozumitelně – zdroje ověřeny 7. 12. 2026
export default {
  id: "vodojem-tlakova-pasma",
  category: "pojmy",
  sources: [
    { name: "Vyhláška č. 146/2024 Sb., o požadavcích na výstavbu (příloha č. 8, část 3) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2024-146" },
    { name: "Vyhláška č. 428/2001 Sb., kterou se provádí zákon o vodovodech a kanalizacích – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-428" },
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "ČSN 75 5355 Vodojemy – anotace normy (TZB-info)", url: "https://www.tzb-info.cz/normy/csn-75-5355-2011-02" },
    { name: "Hlavní město Praha – Zásobování pitnou vodou z veřejného vodovodu", url: "https://praha.eu/web/portalzp/w/drinking_water_supply_through_the_public_1742088" },
  ],
  cs: {
    slug: "vodojem-tlakova-pasma-tlak-vody",
    title: "Vodojem a tlaková pásma: proč máte nízký tlak vody",
    h1: "Vodojem a tlaková pásma: jak se voda dostane do kohoutku a proč někde teče slabě",
    desc: "K čemu je vodojem, co je tlakové pásmo a čerpací stanice, jaký tlak musí být ve vodovodu podle vyhlášky a proč výpadek čerpadla znamená výpadek vody.",
    lead: "Voda ve vodovodu teče hlavně díky výšce: vodojem na kopci nebo na věži vytváří tlak, který ji dotlačí až do vašeho bytu. Vysvětlujeme, jak to funguje, jaký tlak předepisují předpisy a proč někdy při výpadku proudu přestane téct i voda.",
    body: `<p>Když otočíte kohoutkem, voda teče, aniž by u vás doma běželo jakékoli čerpadlo. Tlak, který ji žene potrubím, většinou nevzniká přímo v čerpadle, ale ve vodojemu, který leží výš než zásobovaná zástavba. Pochopení tohoto principu pomáhá vysvětlit, proč má soused z kopce slabší proud vody, proč po výpadku čerpací stanice zůstane bez vody jen část obce a proč vodárna mluví o „tlakových pásmech“.</p>

<h2>Cesta vody: od zdroje ke kohoutku</h2>
<p>Veřejný vodovod je podle zákona o vodovodech a kanalizacích soubor vodovodních řadů a vodárenských objektů, tedy staveb pro jímání vody, její úpravu a shromažďování. Zjednodušeně má cesta vody tyto články:</p>
<ol>
<li><strong>Zdroj</strong> – údolní nádrž, řeka nebo podzemní voda ze studní a vrtů.</li>
<li><strong>Úpravna vody</strong> – z „surové“ vody odstraní zákal, železo, mangan, mikroorganismy a další látky a vodu hygienicky zabezpečí, nejčastěji chlorem nebo chlordioxidem. Rozsah úpravy závisí na kvalitě zdroje.</li>
<li><strong>Čerpací stanice</strong> – zvednou upravenou vodu do výše položeného vodojemu.</li>
<li><strong>Výtlačný řad (výtlak)</strong> – potrubí, kterým čerpadla tlačí vodu do vodojemu.</li>
<li><strong>Vodojem</strong> – nádrž, která vodu shromažďuje a svou výškou vytváří tlak v síti.</li>
<li><strong>Zásobní a rozváděcí řady</strong> – potrubí, kterým voda z vodojemu teče samospádem do ulic.</li>
<li><strong>Přípojka a vnitřní vodovod</strong> – odbočka k domu, vodoměr a rozvody v budově.</li>
</ol>
<p>Příklad velkého systému je Praha: podle podkladů hlavního města pocházela většina vody z úpravny Želivka, která upravuje vodu z nádrže Švihov, menší část z úpravny Káraný (podzemní a infiltrovaná voda z Jizery) a Podolí slouží jako záloha. Upravená voda ze Želivky míří do vodojemu Jesenice, odkud se rozvádí dál. Síť hlavního města měla podle údajů z roku 2003 přes 70 vodojemů a 40 čerpacích stanic. Malé obce mají často jediný vrt, malou úpravnu a jeden vodojem nad vesnicí.</p>

<h2>K čemu je vodojem</h2>
<p>Vodojem plní několik úkolů najednou:</p>
<ul>
<li><strong>Vytváří tlak.</strong> Hladina vody ve vodojemu leží výš než domy, které zásobuje. Rozdíl výšek se v potrubí projeví jako tlak. Proto voda teče i bez čerpadla.</li>
<li><strong>Vyrovnává spotřebu.</strong> Lidé neodebírají vodu rovnoměrně. Ráno a večer jsou špičky, v noci se skoro nic neodebírá. Čerpadla a úpravna by musely být dimenzované na nejvyšší špičku. Díky vodojemu mohou běžet rovnoměrněji: ve špičce hladina ve vodojemu klesá, v noci se doplňuje.</li>
<li><strong>Drží zásobu.</strong> Voda ve vodojemu pokryje spotřebu, když se úpravna nebo přívodní řad na čas zastaví, a slouží i jako zásoba pro hašení požárů.</li>
<li><strong>Odděluje tlaková pásma.</strong> Každé pásmo má obvykle svůj vodojem, jehož výška určuje tlakové poměry v pásmu.</li>
</ul>
<p>Technická norma pro vodojemy (ČSN 75 5355) rozlišuje například vodojem zásobní, vodojem tlakového pásma, který „zajišťuje zásobování vodou rozvodné sítě určitého tlakového pásma“, vodojem přerušovací, který slouží k přerušení tlaku, a provozní vodojemy u úpraven vody.</p>

<h2>Zemní a věžový vodojem</h2>
<table>
<thead><tr><th></th><th>Zemní vodojem</th><th>Věžový vodojem</th></tr></thead>
<tbody>
<tr><td>Kde stojí</td><td>na kopci nad zástavbou, často zasypaný zeminou a zatravněný</td><td>v rovinaté krajině, kde není přirozené vyvýšené místo</td></tr>
<tr><td>Jak vypadá</td><td>z venku často jen vstupní objekt a travnatý val</td><td>nádrž na sloupu nebo věži, výrazná stavba v krajině</td></tr>
<tr><td>Objem</td><td>může být velký, i desítky tisíc m³ u velkých měst</td><td>obvykle menší, nádrž na věži nelze stavět libovolně velkou</td></tr>
<tr><td>Výhody</td><td>stálá teplota vody, levnější stavba velkých objemů</td><td>vytvoří tlak i tam, kde není kopec</td></tr>
</tbody>
</table>
<p>V obou případech platí stejný princip: rozhoduje výška hladiny vody nad místem odběru.</p>

<h2>Jak se měří tlak vody</h2>
<p>Tlak ve vodovodu se udává v megapascalech (MPa) nebo v barech. Pro představu se hodí převod na metry vodního sloupce:</p>
<ul>
<li>0,1 MPa = 1 bar ≈ tlak 10 metrů vodního sloupce,</li>
<li>0,3 MPa = 3 bary ≈ 30 m,</li>
<li>0,6 MPa = 6 barů ≈ 60 m.</li>
</ul>
<p>Pokud hladina ve vodojemu leží 45 metrů nad vaším kohoutkem, je v klidu (když nikdo neodebírá) tlak zhruba 0,45 MPa. Při odběru je o něco nižší, protože část energie se spotřebuje třením vody v potrubí. Proto se rozlišuje <strong>hydrostatický tlak</strong> (voda stojí) a <strong>hydrodynamický tlak</strong> (voda proudí).</p>

<h2>Jaký tlak musí být ve vodovodu podle předpisů</h2>
<p>Požadavky na tlak v nově navrhovaných a stavěných vodovodních sítích jsou dnes ve vyhlášce č. 146/2024 Sb., o požadavcích na výstavbu (příloha č. 8, část 3). Dříve je obsahovala vyhláška č. 428/2001 Sb. k zákonu o vodovodech a kanalizacích, v jejímž aktuálním znění je příslušná část zrušena. Hodnoty zůstaly stejné:</p>
<table>
<thead><tr><th>Požadavek</th><th>Hodnota</th><th>Přibližně</th></tr></thead>
<tbody>
<tr><td>Maximální přetlak v nejnižších místech každého tlakového pásma</td><td>0,6 MPa, je-li to nutné 0,7 MPa</td><td>6 až 7 barů</td></tr>
<tr><td>Minimální hydrodynamický přetlak v místě připojení přípojky, zástavba do 2 nadzemních podlaží</td><td>0,15 MPa</td><td>1,5 baru</td></tr>
<tr><td>Minimální hydrodynamický přetlak v místě připojení přípojky, zástavba 3 a více podlaží</td><td>0,25 MPa</td><td>2,5 baru</td></tr>
</tbody>
</table>
<p>Dvě důležité poznámky. Za prvé: minimum platí <strong>v místě připojení přípojky na řad</strong> v ulici, ne u vašeho kohoutku ve čtvrtém patře. Za druhé: jde o požadavky na navrhování a provádění sítě. Starší sítě byly stavěny podle dobových pravidel a ne všude je dnes splňují. Pokud máte dlouhodobě nízký tlak, obraťte se na provozovatele vodovodu. Ten ví, v jakém tlakovém pásmu bydlíte a jaký tlak v místě připojení skutečně je.</p>

<h2>Co je tlakové pásmo</h2>
<p>Tlakové pásmo je část sítě zásobovaná z jednoho místa (obvykle jednoho vodojemu nebo jedné tlakové stanice), ve které se tlak drží mezi minimem a maximem. Důvod je jednoduchý: v kopcovité obci by jeden vodojem nestačil. Pokud by stál tak vysoko, aby měly dostatek tlaku domy na kopci, měly by domy v údolí tlak přes povolené maximum. Nadměrný tlak zvyšuje úniky, namáhá potrubí a armatury a poškozuje vybavení domácností.</p>
<p>Proto se zástavba rozdělí do výškových pásem. Orientační výpočet: maximum 0,6 MPa odpovídá zhruba 60 metrům, požadované minimum pro vícepodlažní zástavbu zhruba 25 metrům. Jedno pásmo tak v ideálním případě pokryje výškový rozdíl několika desítek metrů, ve skutečnosti méně kvůli ztrátám třením. Město jako Praha s výškovými rozdíly přes 200 metrů potřebuje mnoho pásem a čerpacích stanic. Hranice pásma vede často napříč čtvrtí a dvě sousední ulice mohou být zásobovány z různých vodojemů.</p>
<p>Mezi pásmy se voda převádí dvěma způsoby. Do vyššího pásma ji musí zvednout <strong>čerpací stanice</strong>. Do nižšího pásma stéká a přebytečný tlak se „zlomí“ v <strong>přerušovacím vodojemu</strong> nebo v <strong>redukčním ventilu</strong> (regulátoru tlaku).</p>

<h2>Proč mám v horním patře nebo na kopci nižší tlak</h2>
<p>Každé tři metry výšky, zhruba jedno podlaží, „stojí“ asi 0,03 MPa. Pokud je v ulici tlak 0,3 MPa, v šestém patře zbývá po odečtení výšky a ztrát v domovních rozvodech podstatně méně. Proto:</p>
<ul>
<li><strong>Byty v horních patrech</strong> mají slabší proud než přízemí, zvlášť ve špičce, když celý dům odebírá najednou.</li>
<li><strong>Domy na horním okraji tlakového pásma</strong> mají nejnižší tlak v pásmu. Při jakékoli poruše nebo manipulaci jim voda dojde jako první a vrací se jako poslední.</li>
<li><strong>Výškové budovy</strong> mívají vlastní posilovací (domovní) čerpací stanici. Ta ale potřebuje elektřinu. Při výpadku proudu v domě tak mohou zůstat bez vody horní patra, i když v ulici voda je.</li>
</ul>
<p>Pokud máte nízký tlak jen vy, problém bývá často uvnitř domu: ucpaný filtr nebo perlátor, přivřený ventil za vodoměrem, zanesené staré ocelové rozvody. Jak najít hlavní uzávěr a vodoměr, popisuje článek <a href="rada:hlavni-uzaver-vody-vodomer">hlavní uzávěr vody a vodoměr</a>.</p>

<h2>Proč výpadek čerpadla znamená výpadek vody</h2>
<p>Vodojem funguje bez elektřiny, ale jen dokud v něm je voda. Doplňují ho čerpadla a ta elektřinu potřebují. Co se stane při výpadku proudu nebo poruše čerpací stanice, závisí na tom, jak je vaše pásmo zásobováno:</p>
<ul>
<li><strong>Pásmo zásobované z vodojemu samospádem.</strong> Voda teče dál, dokud se vodojem nevyprázdní. Podle velikosti vodojemu a spotřeby to mohou být hodiny až přibližně den. Vodárny proto při delším výpadku vyzývají k šetření vodou.</li>
<li><strong>Pásmo zásobované přímo čerpáním</strong> (automatická tlaková stanice bez vodojemu, typické pro výše položené čtvrti a malé obce). Bez elektřiny tlak klesne prakticky okamžitě.</li>
<li><strong>Úpravna vody</strong> potřebuje elektřinu pro čerpadla, dávkování chemikálií i řízení. Když stojí, vodojemy se nedoplňují.</li>
</ul>
<p>Důležité objekty mají často záložní napájení nebo přípojku pro mobilní generátor, ale ne všechny a ne na libovolně dlouhou dobu. Proto se do domácí přípravy na dlouhý výpadek proudu vyplatí zahrnout i zásobu vody. Podrobně v článcích <a href="rada:zasoba-pitne-vody">zásoba pitné vody doma</a> a <a href="rada:pripravenost-na-blackout">příprava na blackout</a>.</p>

<h2>Co se děje při opravě řadu</h2>
<p>Když vodárna opravuje prasklé potrubí, uzavře úsek pomocí šoupat (sekčních uzávěrů) a zbytek pásma zásobuje dál. Podle uspořádání sítě mohou nastat tři situace: v uzavřeném úseku voda neteče vůbec, v okolí teče se sníženým tlakem a v některých místech teče normálně, protože síť je zokruhovaná a voda přitéká z druhé strany. Po skončení opravy se úsek pomalu napouští a odvzdušňuje. Příliš rychlé otevření by mohlo vyvolat tlakový ráz. Proto se obnovení dodávky někdy o chvíli protáhne a voda může být krátce zakalená. Význam pojmů jako sekční uzávěr, vzdušník nebo kalník vysvětluje článek <a href="rada:vodovodni-sit-pojmy">vodovodní síť: pojmy</a>.</p>

<h2>Časté otázky z praxe</h2>
<ul>
<li><strong>Ve špičce teče slabě, v noci silně.</strong> To je normální projev ztrát třením při velkém odběru. Pokud je ale tlak ve špičce prakticky nulový, ohlaste to provozovateli.</li>
<li><strong>Tlak je naopak velmi vysoký,</strong> bouchá to v potrubí a kapou pojistné ventily bojleru. Zvlášť v nejnižších místech pásma se vyplatí redukční ventil za vodoměrem. Montáž je věcí vnitřního vodovodu, tedy majitele domu.</li>
<li><strong>Po opravě v ulici teče slabě</strong> a ze sítka v kohoutku vypadávají zrnka. Usazeniny uvolněné při manipulaci ucpaly perlátor. Vyšroubujte ho a propláchněte.</li>
</ul>
<p>Pokud voda neteče vůbec, postupujte podle návodu <a href="/netece-voda-co-delat">neteče voda, co dělat</a>. Aktuální poruchy a plánované odstávky najdete na stránce <a href="/odstavky-vody">odstávky vody</a>. Na vypadlo.cz můžete zadat svou adresu a nechat si posílat upozornění. Závazné jsou ale vždy informace vaší vodárny.</p>`,
    faq: [
      ["K čemu slouží vodojem?", "Vodojem shromažďuje upravenou vodu a díky tomu, že leží výš než zástavba, vytváří v potrubí tlak. Vyrovnává denní výkyvy spotřeby a drží zásobu pro poruchy a hašení požárů."],
      ["Jaký má být tlak vody ve vodovodu?", "Podle vyhlášky o požadavcích na výstavbu nesmí maximální přetlak v nejnižších místech tlakového pásma přesáhnout 0,6 MPa (výjimečně 0,7 MPa). V místě připojení přípojky musí být alespoň 0,15 MPa u zástavby do dvou podlaží a 0,25 MPa u vyšší zástavby."],
      ["Proč mám v horním patře slabý tlak vody?", "Každé podlaží ubere zhruba 0,03 MPa a další tlak se ztrácí třením v potrubí. Horní patra a domy na horním okraji tlakového pásma proto mají nejnižší tlak, zvlášť ve špičce."],
      ["Co je tlakové pásmo vodovodu?", "Tlakové pásmo je část sítě zásobovaná z jednoho vodojemu nebo tlakové stanice, ve které se tlak drží mezi předepsaným minimem a maximem. Kopcovité obce mají několik pásem a voda se mezi nimi čerpá nebo redukuje."],
      ["Poteče voda při výpadku proudu?", "Pokud je vaše oblast zásobována z vodojemu samospádem, voda obvykle teče, dokud se vodojem nevyprázdní, tedy hodiny až zhruba den. Oblasti zásobované přímo čerpadlem a horní patra domů s domovní čerpací stanicí mohou zůstat bez vody hned."],
    ],
  },
  en: {
    slug: "water-reservoir-pressure-zones",
    title: "Water reservoirs and pressure zones: why pressure is low",
    h1: "Water reservoirs and pressure zones: how water reaches your tap and why it sometimes runs weakly",
    desc: "What a water reservoir (vodojem) does, what pressure zones and pumping stations are, the pressure Czech rules require, and why a pump failure means no water.",
    lead: "Mains water flows mainly thanks to height: a reservoir on a hill or a tower creates the pressure that pushes water up into your flat. Here is how it works, what pressure Czech regulations require and why water can stop during a power cut.",
    body: `<p>When you turn on the tap, water flows without any pump running in your home. The pressure that drives it through the pipes usually does not come straight from a pump but from a <em>vodojem</em> (service reservoir) that sits higher than the buildings it supplies. Understanding this explains why your neighbour up the hill has weaker flow, why a failed pumping station leaves only part of a town without water, and why Czech water companies talk about "pressure zones" (<em>tlaková pásma</em>).</p>

<h2>The journey of water from source to tap</h2>
<p>Under the Czech Water Supply and Sewerage Act, a public water supply system consists of water mains and waterworks structures: facilities for abstracting, treating and storing water. Simplified, the chain looks like this:</p>
<ol>
<li><strong>Source</strong> – a reservoir, river, or groundwater from wells and boreholes.</li>
<li><strong>Treatment plant</strong> (<em>úpravna vody</em>) – removes turbidity, iron, manganese, micro-organisms and other substances from the raw water and disinfects it, most often with chlorine or chlorine dioxide. How much treatment is needed depends on the source.</li>
<li><strong>Pumping station</strong> (<em>čerpací stanice</em>) – lifts the treated water up to a higher reservoir.</li>
<li><strong>Rising main</strong> (<em>výtlačný řad</em>, <em>výtlak</em>) – the pipe through which pumps push water up to the reservoir.</li>
<li><strong>Service reservoir</strong> (<em>vodojem</em>) – stores the water and, through its height, creates pressure in the network.</li>
<li><strong>Trunk and distribution mains</strong> – pipes through which water flows by gravity from the reservoir into the streets.</li>
<li><strong>Service pipe and internal plumbing</strong> – the branch to your building, the water meter and the pipes inside.</li>
</ol>
<p>Prague is an example of a large system. According to the city's own materials, most of its water came from the Želivka treatment plant, which treats water from the Švihov reservoir, a smaller share from Káraný (groundwater and river water infiltrated from the Jizera), with Podolí kept as a backup. Treated water from Želivka goes to the Jesenice reservoir and is distributed from there. According to 2003 figures, the city's network had over 70 reservoirs and 40 pumping stations. Small villages often have a single borehole, a small treatment unit and one reservoir above the village.</p>

<h2>What a service reservoir is for</h2>
<p>A <em>vodojem</em> does several jobs at once:</p>
<ul>
<li><strong>It creates pressure.</strong> The water level in the reservoir is higher than the buildings it supplies. The difference in height shows up as pressure in the pipes, which is why water flows without a pump.</li>
<li><strong>It evens out demand.</strong> People do not use water evenly: there are peaks in the morning and evening and hardly any use at night. Without a reservoir, pumps and treatment would have to be sized for the highest peak. With one, they can run more steadily: the level falls during the peak and refills overnight.</li>
<li><strong>It holds a reserve.</strong> Stored water covers demand when the treatment plant or a supply main stops for a while, and it also serves as a reserve for firefighting.</li>
<li><strong>It defines pressure zones.</strong> Each zone usually has its own reservoir, whose height sets the pressure conditions in that zone.</li>
</ul>
<p>The Czech technical standard for reservoirs (ČSN 75 5355) distinguishes, for example, storage reservoirs, pressure-zone reservoirs that "supply the distribution network of a particular pressure zone", break-pressure reservoirs used to interrupt pressure, and operational reservoirs at treatment plants.</p>

<h2>Ground-level and tower reservoirs</h2>
<table>
<thead><tr><th></th><th>Ground reservoir (<em>zemní</em>)</th><th>Tower reservoir (<em>věžový</em>)</th></tr></thead>
<tbody>
<tr><td>Where it stands</td><td>on a hill above the buildings, often covered with soil and grass</td><td>in flat country with no natural high point</td></tr>
<tr><td>What it looks like</td><td>often just an entrance building and a grassy mound</td><td>a tank on a column or tower, a prominent landmark</td></tr>
<tr><td>Volume</td><td>can be large, tens of thousands of m³ in big cities</td><td>usually smaller, as a tank on a tower cannot be built arbitrarily large</td></tr>
<tr><td>Advantages</td><td>stable water temperature, cheaper for large volumes</td><td>creates pressure where there is no hill</td></tr>
</tbody>
</table>
<p>The principle is the same in both cases: what matters is the height of the water level above the point where the water is used.</p>

<h2>How water pressure is measured</h2>
<p>Pressure in the mains is given in megapascals (MPa) or bar. Converting to metres of water column makes it easier to picture:</p>
<ul>
<li>0.1 MPa = 1 bar ≈ the pressure of a 10-metre column of water,</li>
<li>0.3 MPa = 3 bar ≈ 30 m,</li>
<li>0.6 MPa = 6 bar ≈ 60 m.</li>
</ul>
<p>If the water level in the reservoir is 45 metres above your tap, the pressure when nobody is drawing water is roughly 0.45 MPa. When water is flowing it is somewhat lower, because some energy is lost to friction in the pipes. That is why engineers distinguish <strong>hydrostatic pressure</strong> (water at rest) from <strong>hydrodynamic pressure</strong> (water flowing).</p>

<h2>What pressure Czech regulations require</h2>
<p>Pressure requirements for newly designed and built water networks are now set out in Decree No. 146/2024 Sb. on building requirements (Annex 8, Part 3). They used to be in Decree No. 428/2001 Sb. implementing the Water Supply and Sewerage Act, where the relevant part has since been repealed. The values have stayed the same:</p>
<table>
<thead><tr><th>Requirement</th><th>Value</th><th>Roughly</th></tr></thead>
<tbody>
<tr><td>Maximum pressure at the lowest points of each pressure zone</td><td>0.6 MPa, 0.7 MPa where necessary</td><td>6 to 7 bar</td></tr>
<tr><td>Minimum hydrodynamic pressure where the service pipe joins the main, buildings up to 2 storeys</td><td>0.15 MPa</td><td>1.5 bar</td></tr>
<tr><td>Minimum hydrodynamic pressure where the service pipe joins the main, buildings of 3 or more storeys</td><td>0.25 MPa</td><td>2.5 bar</td></tr>
</tbody>
</table>
<p>Two important points. First, the minimum applies <strong>where your service pipe joins the main</strong> in the street, not at your tap on the fourth floor. Second, these are requirements for designing and building networks. Older networks were built to the rules of their time and not all of them meet these values today. If you have persistently low pressure, contact the water operator: it knows which pressure zone you are in and what the pressure at your connection actually is.</p>

<h2>What a pressure zone is</h2>
<p>A pressure zone is the part of the network supplied from one point, usually one reservoir or one pressure-boosting station, in which pressure is kept between the minimum and maximum. The reason is simple: in a hilly town one reservoir would not be enough. If it stood high enough to give houses on the hill sufficient pressure, houses in the valley would have pressure above the permitted maximum. Excessive pressure increases leaks, strains pipes and fittings, and damages household appliances.</p>
<p>So the town is divided into height bands. As a rough calculation, the 0.6 MPa maximum corresponds to about 60 metres and the minimum for multi-storey buildings to about 25 metres. In an ideal case one zone covers a height difference of a few tens of metres, in practice less because of friction losses. A city like Prague, with height differences of more than 200 metres, needs many zones and pumping stations. A zone boundary often runs right through a district, and two neighbouring streets may be supplied from different reservoirs.</p>
<p>Water moves between zones in two ways. To reach a higher zone it must be lifted by a <strong>pumping station</strong>. To reach a lower zone it flows down, and the surplus pressure is "broken" in a <strong>break-pressure reservoir</strong> or a <strong>pressure-reducing valve</strong>.</p>

<h2>Why pressure is lower on upper floors or up the hill</h2>
<p>Every three metres of height, roughly one storey, "costs" about 0.03 MPa. If the pressure in the street is 0.3 MPa, much less is left on the sixth floor once you subtract the height and the losses in the building's pipes. That is why:</p>
<ul>
<li><strong>Upper-floor flats</strong> have weaker flow than the ground floor, especially at peak times when the whole building is using water.</li>
<li><strong>Houses at the top edge of a pressure zone</strong> have the lowest pressure in the zone. During any fault or network work, they lose water first and get it back last.</li>
<li><strong>Tall buildings</strong> often have their own booster pump set. It needs electricity, so during a power cut in the building the upper floors can be left without water even though there is water in the street.</li>
</ul>
<p>If only your flat has low pressure, the cause is often inside the building: a blocked filter or tap aerator, a partly closed valve after the meter, or old steel pipes full of deposits. How to find the main stop valve and meter is explained in <a href="rada:hlavni-uzaver-vody-vodomer">main stop valve and water meter</a>.</p>

<h2>Why a pump failure means no water</h2>
<p>A reservoir works without electricity, but only while it contains water. It is refilled by pumps, and pumps need power. What happens during a power cut or a pumping station failure depends on how your zone is supplied:</p>
<ul>
<li><strong>A zone fed by gravity from a reservoir.</strong> Water keeps flowing until the reservoir empties. Depending on its size and demand, that can be hours to roughly a day. Water companies therefore ask people to save water during longer outages.</li>
<li><strong>A zone supplied directly by pumping</strong> (an automatic pressure station without a reservoir, typical of higher districts and small villages). Without electricity, pressure drops almost immediately.</li>
<li><strong>The treatment plant</strong> needs electricity for pumps, chemical dosing and control systems. When it stops, reservoirs are not refilled.</li>
</ul>
<p>Key sites often have backup power or a connection for a mobile generator, but not all of them, and not for an unlimited time. That is why a water supply is worth including in your plan for a long power cut; see <a href="rada:zasoba-pitne-vody">storing drinking water at home</a> and <a href="rada:pripravenost-na-blackout">preparing for a blackout</a>.</p>

<h2>What happens during a repair</h2>
<p>When the water company repairs a burst main, it isolates the section with gate valves (section valves) and keeps supplying the rest of the zone. Depending on the layout, three things can happen: in the closed section there is no water at all, nearby it runs at reduced pressure, and elsewhere it runs normally because the network is looped and water arrives from the other side. After the repair the section is refilled slowly and the air let out; opening too quickly could cause a pressure surge (water hammer). That is why restoring supply sometimes takes a little longer and the water may briefly be cloudy. Terms like section valve, air valve and drain valve are explained in <a href="rada:vodovodni-sit-pojmy">water network terms</a>.</p>

<h2>Common situations</h2>
<ul>
<li><strong>Weak flow at peak times, strong at night.</strong> This is a normal effect of friction losses when demand is high. If pressure at peak times is practically zero, report it to the operator.</li>
<li><strong>Pressure is very high</strong>, pipes bang and the boiler's safety valve drips. Especially at the lowest points of a zone, a pressure-reducing valve after the meter is worth fitting. That is part of the internal plumbing and the building owner's responsibility.</li>
<li><strong>After street works the flow is weak</strong> and grit falls out of the tap. Sediment loosened during the work has blocked the aerator. Unscrew it and rinse it.</li>
</ul>
<p>If no water comes out at all, follow our guide <a href="/en/no-water-what-to-do">no water: what to do</a>. Current faults and planned shutdowns are on the <a href="/en/water-outages">water outages</a> page. On vypadlo.cz you can enter your address and receive alerts, but your water company's information is always the authoritative source.</p>`,
    faq: [
      ["What is a vodojem?", "A vodojem is a service reservoir that stores treated water. Because it sits higher than the buildings it supplies, it creates pressure in the mains, evens out daily demand and holds a reserve for faults and firefighting."],
      ["What should mains water pressure be in Czechia?", "Under the decree on building requirements, the maximum pressure at the lowest points of a pressure zone must not exceed 0.6 MPa (0.7 MPa where necessary). Where the service pipe joins the main there must be at least 0.15 MPa for buildings up to two storeys and 0.25 MPa for taller buildings."],
      ["Why is my water pressure low on the top floor?", "Each storey takes away roughly 0.03 MPa, and more is lost to friction in the pipes. Upper floors and houses at the top edge of a pressure zone therefore have the lowest pressure, especially at peak times."],
      ["What is a pressure zone in a water network?", "A pressure zone is the part of the network supplied from one reservoir or booster station, within which pressure is kept between the required minimum and maximum. Hilly towns have several zones, with water pumped up or reduced between them."],
      ["Will water keep running during a power cut?", "If your area is fed by gravity from a reservoir, water usually keeps running until the reservoir empties, which can take hours to about a day. Areas supplied directly by pumps, and upper floors of buildings with booster pumps, can lose water straight away."],
    ],
  },
};
