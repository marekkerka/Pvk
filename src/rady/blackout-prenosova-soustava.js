// Rada: blackout – jak vzniká, frekvence 50 Hz, kaskáda, start ze tmy, Pyreneje 2025 a ČR 4. 7. 2025 – zdroje ověřeny 7. 12. 2026
export default {
  id: "blackout-prenosova-soustava",
  category: "pojmy",
  sources: [
    { name: "ERÚ – Pracovní skupina k vyhodnocení výpadku elektřiny ze dne 4. 7. 2025: Závěrečná zpráva (červen 2026)", url: "https://eru.gov.cz/sites/default/files/obsah/prilohy/zaverecna-zprava-vypadek-elektrinyfinal23062026.pdf" },
    { name: "ČEPS – ČEPS řešila velký výpadek elektřiny, dodávky obnovila během několika hodin", url: "https://www.ceps.cz/cs/uvod/novinka/ceps-resila-velky-vypadek-elektriny-dodavky-obnovila-behem-nekolika-hodin" },
    { name: "ENTSO-E – 28 April 2025 Iberian Blackout (factual a final report)", url: "https://www.entsoe.eu/publications/blackout/28-april-2025-iberian-blackout/" },
    { name: "ENTSO-E – Expert Panel initiates the investigation into the causes of Iberian blackout (chronologie)", url: "https://www.entsoe.eu/news/2025/05/09/entso-e-expert-panel-initiates-the-investigation-into-the-causes-of-iberian-blackout/" },
    { name: "Nařízení Komise (EU) 2017/2196, kodex sítě pro nouzové stavy a obnovu provozu – EUR-Lex", url: "https://eur-lex.europa.eu/legal-content/CS/TXT/HTML/?uri=CELEX:32017R2196" },
    { name: "ČEZ – V případě blackoutu umožní elektrárna Dlouhé stráně black start (2019)", url: "https://www.cez.cz/cs/pro-media/tiskove-zpravy/v-pripade-blackoutu-umozni-elektrarna-dlouhe-strane-black-start-68390" },
  ],
  cs: {
    slug: "blackout-co-to-je-jak-vznika",
    title: "Blackout: co to je, jak vzniká a jak dlouho trvá obnova",
    h1: "Blackout: jak vzniká rozpad elektrizační soustavy a co se dělo ve Španělsku a v Česku v roce 2025",
    desc: "Co je blackout, proč je důležitá frekvence 50 Hz, jak funguje kaskádový výpadek, odpojování spotřeby a start ze tmy. Výpadky 2025 ve Španělsku a v Česku.",
    lead: "Blackout je rozpad velké části elektrizační soustavy, ne běžný výpadek proudu v ulici. Vysvětlujeme, proč k němu dochází, jak se soustava brání a jak se obnovuje, a shrnujeme, co ukázala vyšetřování výpadků z 28. dubna 2025 na Pyrenejském poloostrově a ze 4. července 2025 v Česku.",
    body: `<p>Slovo blackout se v médiích používá pro jakýkoli větší výpadek proudu. V energetice ale znamená něco konkrétního: rozpad elektrizační soustavy nebo její velké části, kdy bez napětí zůstanou celé regiony nebo státy a obnova vyžaduje koordinovaný postup provozovatele přenosové soustavy. Spadlý strom na vedení u vesnice blackout není, ani když obec zůstane bez proudu celý den.</p>

<h2>Rovnováha výroby a spotřeby: proč je důležitých 50 Hz</h2>
<p>Elektřinu nelze ve velkém skladovat přímo v síti. Každou sekundu musí elektrárny vyrobit přesně tolik, kolik se spotřebuje (včetně ztrát a salda vývozu a dovozu). Ukazatelem této rovnováhy je <strong>frekvence</strong>. V celé propojené soustavě kontinentální Evropy, od Portugalska po Polsko a Řecko, se generátory točí synchronně a frekvence je jedna společná, jmenovitě <strong>50 Hz</strong>.</p>
<ul>
<li>Když spotřeba převýší výrobu (například vypadne velká elektrárna), generátory se začnou nepatrně zpomalovat a frekvence klesá.</li>
<li>Když výroba převýší spotřebu, frekvence stoupá.</li>
</ul>
<p>Běžné odchylky se pohybují v řádu desítek milihertzů a vyrovnává je automatická regulace elektráren. Pásmo ±200 mHz kolem 50 Hz je podle evropských pravidel pásmem normálního provozu. Větší odchylky už signalizují vážný problém.</p>
<p>Druhou důležitou veličinou je <strong>napětí</strong>. Frekvence je společná pro celou soustavu, napětí se ale liší místo od místa a udržuje se řízením jalového výkonu. Pyrenejský blackout ukázal, že soustava se může rozpadnout i kvůli napětí, nejen kvůli frekvenci.</p>

<h2>Jak vzniká kaskádový výpadek</h2>
<p>Soustava je navržena tak, aby vydržela výpadek kteréhokoli jednoho prvku (kritérium N-1). Blackout proto téměř nikdy nezpůsobí jediná událost. Typicky jde o řetězec:</p>
<ol>
<li><strong>Prvotní událost</strong>: výpadek vedení, transformátoru nebo velkého zdroje.</li>
<li><strong>Přerozdělení toků</strong>: elektřina si najde jiné cesty a některá vedení se přetíží, nebo se v části sítě změní napětí či frekvence.</li>
<li><strong>Reakce ochran</strong>: ochrany vedení a elektráren jsou nastavené tak, aby zařízení chránily před poškozením. Přetížené vedení vypnou, elektrárnu při nepřípustném napětí nebo frekvenci odpojí.</li>
<li><strong>Další nerovnováha</strong>: každé vypnutí zhorší situaci jinde a spustí další. Za několik sekund až minut se soustava rozpadne na ostrovy, nebo zkolabuje úplně.</li>
</ol>
<p>Ochrany přitom fungují správně: nechránit zařízení by znamenalo zničené transformátory a generátory a obnovu v řádu týdnů místo hodin.</p>

<h2>Jak se soustava brání: frekvenční odlehčování</h2>
<p>Když frekvence prudce klesá, protože chybí výroba, poslední automatickou obranou je <strong>odpojení části spotřeby</strong>. Odlehčí se tak síti dřív, než se odpojí elektrárny a soustava zkolabuje. Pravidla stanoví evropský kodex sítě pro nouzové stavy a obnovu provozu (nařízení Komise (EU) 2017/2196). Pro kontinentální Evropu platí:</p>
<table>
<thead><tr><th>Parametr</th><th>Hodnota</th></tr></thead>
<tbody>
<tr><td>Začátek povinného odpojování</td><td>49 Hz, odpojí se 5 % celkového zatížení státu</td></tr>
<tr><td>Konečná povinná úroveň</td><td>48 Hz, kumulativně 45 % zatížení</td></tr>
<tr><td>Minimální počet kroků</td><td>6</td></tr>
<tr><td>Největší krok</td><td>10 % zatížení</td></tr>
</tbody>
</table>
<p>Odpojují se celé vývody distribuční sítě podle předem připravených plánů. Zdravotnická zařízení a další důležité odběry se snaží distributoři do prvních stupňů nezařazovat, nelze se ale spoléhat, že konkrétní adresa vynechána bude. Pokud ani odpojení 45 % spotřeby nepomůže, elektrárny se odpojí, aby se nepoškodily, a nastane blackout.</p>
<p>Opačný problém, přebytek výroby a rostoucí frekvence, řeší automatické snižování výkonu zdrojů. Fotovoltaické a větrné elektrárny mají podle evropských pravidel výkon s rostoucí frekvencí snižovat.</p>

<h2>Start ze tmy: jak se soustava obnovuje</h2>
<p>Velká tepelná nebo jaderná elektrárna ke svému rozběhu potřebuje elektřinu: pro čerpadla, ventilátory, řídicí systémy. Když je celá síť bez napětí, nemá ji odkud vzít. Proto existuje služba <strong>start ze tmy</strong> (black start): vybrané zdroje se umí rozběhnout bez napětí z vnější sítě a postupně „podat napětí“ dalším.</p>
<p>V Česku tuto roli plní hlavně vodní elektrárny. Podle ČEZ může start ze tmy poskytnout přečerpávací elektrárna Dlouhé stráně a dále vodní elektrárny Dalešice, Kamýk s Orlíkem, Lipno a Hněvkovice. Příklad postupu z popisu ČEZ: v Dlouhých stráních se dálkově nastartuje dieselgenerátor, ten umožní roztočit turbínu a elektrárna pak pomalu napětím „prozvoní“ 172 km dlouhou trasu přes rozvodnu Krasíkov až k elektrárně Chvaletice. Napětí se zvyšuje opatrně, aby nevznikly nebezpečné přepětí a rezonance. Chvaletice pak mohou napájet další zdroje.</p>
<p>Obnova postupuje krok za krokem:</p>
<ol>
<li>rozběh zdrojů schopných startu ze tmy,</li>
<li>vytvoření ostrovů: zdroj napájí kus přenosové sítě a vlastní spotřebu dalších elektráren,</li>
<li>postupné připojování spotřeby po malých dávkách, aby výkyv frekvence ostrov znovu nesložil,</li>
<li>spojování ostrovů a připojení k evropské soustavě, pokud funguje, odkud lze napětí získat rychleji.</li>
</ol>
<p>Pokud okolní státy fungují, obnovu výrazně urychlí dodávka napětí přes přeshraniční vedení. Proto se částečný rozpad obnovuje rychleji než úplný blackout celého kontinentu.</p>

<h2>Pyrenejský blackout 28. dubna 2025</h2>
<p>Ve 12:33 středoevropského letního času přišlo o elektřinu celé pevninské Španělsko a Portugalsko. Podle ENTSO-E, sdružení evropských provozovatelů přenosových soustav, šlo o nejvýznamnější událost v evropské energetice za více než dvě desetiletí.</p>
<p><strong>Průběh</strong> (podle chronologie ENTSO-E): od 12:32:57 se na jihu Španělska odpojovaly zdroje, první odhad mluvil o zhruba 2 200 MW. Během několika sekund frekvence spadla na 48,0 Hz a aktivovaly se plány automatického odpojování spotřeby. Vedení mezi Francií a Španělskem odpojily ochrany proti ztrátě synchronismu a ve 12:33:24 se soustava Pyrenejského poloostrova zhroutila úplně. Celý rozpad trval desítky sekund.</p>
<p><strong>Příčiny</strong>: ENTSO-E zveřejnila faktickou zprávu 3. října 2025 a závěrečnou zprávu expertního panelu 20. března 2026. Podle ní blackout způsobila kombinace mnoha vzájemně působících faktorů: oscilace, mezery v řízení napětí a jalového výkonu, rozdílné postupy regulace napětí, rychlé snižování výkonu a odpojování zdrojů ve Španělsku a nerovnoměrné schopnosti stabilizace. Výsledkem byl rychlý růst napětí a kaskádové odpojování výroby. ENTSO-E uvedla, že šlo o první případ kaskádového odpojování zdrojů provázeného růstem napětí v synchronní oblasti kontinentální Evropy. Nebyl to tedy klasický scénář „chybí výroba, klesá frekvence“, frekvence se zhroutila až v důsledku napěťových problémů.</p>
<p><strong>Obnova</strong>: obnova přenosové sítě byla podle ENTSO-E dokončena v Portugalsku krátce po půlnoci a ve Španělsku kolem 4. hodiny ráno 29. dubna. Přenosová síť tedy byla obnovena zhruba za 12 až 16 hodin, u jednotlivých odběratelů se doba lišila.</p>

<h2>Výpadek v Česku 4. července 2025</h2>
<p>Česká událost byla menší, ale zasáhla přímo Prahu a velkou část Čech. Podle závěrečné zprávy pracovní skupiny Energetického regulačního úřadu (červen 2026) proběhla takto:</p>
<ul>
<li><strong>11:51</strong> – vypnulo se vedení 400 kV V411 mezi rozvodnami Hradec západ a Výškov. Příčinou byl pád fázového vodiče, který způsobila v prosinci 2024 chybně provedená oprava tahové spojky se skrytou vadou.</li>
<li>Během zhruba osmi minut se v okolní oblasti snižovala výroba a vypadávaly zdroje. Část elektráren přešla do režimu regulace ostrovního provozu, fotovoltaiky se odpojily působením ochran. V severozápadních Čechách šlo o desítky zdrojů o výkonu zhruba 470 MW.</li>
<li>Přetížilo se vedení 220 kV V208 (Čechy Střed – Milín). Po jeho vypnutí se v rozvodně Krasíkov 400 kV vypnul spínač přípojnic a část soustavy se oddělila. Česko přišlo zhruba o 28 % aktuální spotřeby.</li>
<li>Bez proudu byly oblasti Libereckého, Ústeckého, Královéhradeckého, Pardubického, Středočeského a Olomouckého kraje a Prahy. Podle ČEPS bylo zasaženo devět rozvoden přenosové soustavy. ČEPS vyhlásil od 12:00 stav nouze pro celou ČR.</li>
<li><strong>14:09</strong> byly všechny rozvodny přenosové soustavy pod napětím, <strong>17:35</strong> byly ve spolupráci s distributory plně obnoveny dodávky koncovým zákazníkům. Stav nouze skončil 5. července v 0:00.</li>
</ul>
<p>Událost podle ERÚ neměla vliv na evropskou propojenou soustavu ani na jiné státy. Šlo o rozpad části české soustavy, ne o úplný blackout. Zbytek sítě a sousední soustavy zůstaly pod napětím, což obnovu výrazně zrychlilo. Událost vyšetřoval expertní panel ENTSO-E a ACER (faktická zpráva 19. 12. 2025, finální zpráva 26. 6. 2026) a národní pracovní skupina pod vedením ERÚ. Ta mimo jiné doporučila dynamické posuzování kritéria N-1, úpravy krizové komunikace, rozšíření poskytovatelů služby start ze tmy a upozornila na zranitelnost mobilních sítí při delším výpadku napájení.</p>

<h2>Jak dlouho může obnova trvat</h2>
<p>Pevná čísla neexistují, záleží na rozsahu a příčině:</p>
<table>
<thead><tr><th>Typ události</th><th>Příklad</th><th>Řádová doba obnovy</th></tr></thead>
<tbody>
<tr><td>Rozpad části soustavy, okolí funguje</td><td>ČR 4. 7. 2025</td><td>přenosová síť za ~2 h, všichni odběratelé za ~6 h</td></tr>
<tr><td>Úplný blackout státu, sousedé pomáhají</td><td>Španělsko a Portugalsko 28. 4. 2025</td><td>přenosová síť za ~12–16 h</td></tr>
<tr><td>Blackout s poškozením zařízení nebo bez pomoci sousedů</td><td>rozsáhlé povětrnostní kalamity, válečná poškození</td><td>dny i déle</td></tr>
</tbody>
</table>
<p>I když se přenosová soustava obnoví rychle, u jednotlivých domácností může dodávka trvat déle: distributoři připojují oblasti postupně a mohou je omezovat, dokud se soustava nestabilizuje. Navíc se v praxi ukazuje, že po několika hodinách bez proudu začnou selhávat mobilní sítě, čerpací stanice vody a pohonných hmot nebo platební terminály. Na to se vyplatí připravit; viz <a href="rada:pripravenost-na-blackout">příprava na blackout</a> a <a href="rada:mobilni-sit-pri-blackoutu">mobilní síť při blackoutu</a>.</p>

<h2>Blackout vs. lokální výpadek</h2>
<table>
<thead><tr><th></th><th>Lokální výpadek</th><th>Blackout</th></tr></thead>
<tbody>
<tr><td>Rozsah</td><td>ulice, obec, část okresu</td><td>regiony, celý stát</td></tr>
<tr><td>Příčina</td><td>porucha v distribuční síti (strom, kabel, trafostanice)</td><td>rozpad přenosové soustavy, kaskáda</td></tr>
<tr><td>Kdo řeší</td><td>distributor</td><td>ČEPS ve spolupráci s distributory a elektrárnami</td></tr>
<tr><td>Okolí</td><td>funguje, lze dojet nabít telefon, nakoupit</td><td>nefunguje ani okolí, výpadek obchodů, dopravy, sítí</td></tr>
<tr><td>Informace</td><td>mapa poruch distributora</td><td>rozhlas na baterie, krizové informace HZS a obcí</td></tr>
</tbody>
</table>
<p>Jak je síť od přenosu po zásuvku uspořádaná, vysvětluje článek <a href="rada:jak-k-vam-jde-elektrina">jak k vám jde elektřina</a>. Při běžném výpadku postupujte podle návodu <a href="/nejde-proud-co-delat">nejde proud, co dělat</a>. Aktuální poruchy distributorů zobrazuje stránka <a href="/vypadky-proudu">výpadky proudu</a>. Je to neoficiální přehled, závazné jsou informace distributorů a ČEPS.</p>

<h2>Časté mýty</h2>
<ul>
<li><strong>„Blackout způsobily obnovitelné zdroje.“</strong> Vyšetřování obou událostí z roku 2025 mluví o kombinaci faktorů. Chování zdrojů včetně fotovoltaik a jejich ochran je jedním z nich, v Česku ale byla prvotní příčinou vadná oprava vedení a ve Španělsku hlavně řízení napětí.</li>
<li><strong>„Blackout přijde bez varování, nedá se nic dělat.“</strong> Samotný rozpad je otázka sekund. Domácnost se ale může připravit na desítky hodin bez proudu.</li>
<li><strong>„Proud se vrátí všem najednou.“</strong> Obnova je postupná. Soused může mít proud o hodiny dřív.</li>
<li><strong>„Záložní zdroj stačí připojit do zásuvky.“</strong> Připojení generátoru do domovní sítě bez odpojení od distribuce je nebezpečné pro opraváře i pro vás. Viz <a href="rada:zalozni-zdroje-elektriny">záložní zdroje elektřiny</a>.</li>
</ul>`,
    faq: [
      ["Co je to blackout?", "Blackout je rozpad elektrizační soustavy nebo její velké části, kdy bez proudu zůstanou celé regiony nebo státy. Na rozdíl od lokální poruchy v distribuční síti vyžaduje obnovu řízenou provozovatelem přenosové soustavy, v Česku ČEPS."],
      ["Proč je důležitá frekvence 50 Hz?", "Frekvence ukazuje rovnováhu mezi výrobou a spotřebou. Když chybí výroba, klesá, a od 49 Hz se v kontinentální Evropě automaticky odpojuje spotřeba, při 48 Hz už kumulativně 45 % zatížení, aby se soustava nezhroutila."],
      ["Co se stalo 4. července 2025 v Česku?", "Po pádu fázového vodiče na vedení 400 kV V411, který způsobila chybně provedená oprava z prosince 2024, a souběhu výpadků zdrojů se oddělila část soustavy. Česko přišlo zhruba o 28 % spotřeby, rozvodny byly pod napětím ve 14:09 a všichni odběratelé v 17:35."],
      ["Co způsobilo blackout ve Španělsku a Portugalsku?", "Podle závěrečné zprávy ENTSO-E z března 2026 šlo o kombinaci mnoha faktorů, hlavně nedostatečného řízení napětí a jalového výkonu, oscilací a rychlého odpojování zdrojů. Vedlo to k prudkému růstu napětí a kaskádovému výpadku výroby."],
      ["Jak dlouho trvá obnova po blackoutu?", "Záleží na rozsahu. Při částečném výpadku v Česku v roce 2025 trvala obnova přenosové sítě asi dvě hodiny, ve Španělsku po úplném blackoutu přibližně 12 až 16 hodin. Při poškození zařízení to mohou být i dny."],
    ],
  },
  en: {
    slug: "blackout-explained-transmission-grid",
    title: "Blackout explained: causes, 50 Hz and grid restoration",
    h1: "Blackout: how a power system collapses, and what happened in Spain and Czechia in 2025",
    desc: "What a blackout is, why 50 Hz matters, how cascading failures, load shedding and black start work, and the facts on the 2025 Iberian and Czech outages.",
    lead: "A blackout is the collapse of a large part of the power system, not an ordinary power cut in your street. Here is why blackouts happen, how the grid defends itself and how it is restored, with a summary of what investigations found about the outages of 28 April 2025 in Spain and Portugal and 4 July 2025 in Czechia.",
    body: `<p>The media use the word blackout for any large power cut. In the power industry it means something specific: the collapse of the power system or a large part of it, leaving whole regions or countries without voltage, so that restoring supply requires a coordinated procedure led by the transmission system operator. A tree falling on a line near a village is not a blackout, even if the village is without power all day.</p>

<h2>Balancing generation and demand: why 50 Hz matters</h2>
<p>Electricity cannot be stored on a large scale in the grid itself. Every second, power stations must produce exactly as much as is being used, including losses and net imports or exports. The indicator of this balance is <strong>frequency</strong>. Across the whole interconnected Continental European system, from Portugal to Poland and Greece, generators spin in synchrony and share one frequency, nominally <strong>50 Hz</strong>.</p>
<ul>
<li>When demand exceeds generation (for example, a large power station trips), generators slow down very slightly and frequency falls.</li>
<li>When generation exceeds demand, frequency rises.</li>
</ul>
<p>Normal deviations are tens of millihertz and are corrected automatically by power station controls. Under European rules, ±200 mHz around 50 Hz is the normal operating band; larger deviations signal a serious problem.</p>
<p>The second key quantity is <strong>voltage</strong>. Frequency is the same across the whole system, but voltage varies from place to place and is kept in range by managing reactive power. The Iberian blackout showed that a system can collapse because of voltage, not only frequency.</p>

<h2>How a cascading failure happens</h2>
<p>The grid is designed to survive the loss of any single element (the N-1 criterion), so a blackout is almost never caused by one event. Typically there is a chain:</p>
<ol>
<li><strong>An initiating event</strong>: a line, transformer or large generator trips.</li>
<li><strong>Power flows redistribute</strong>: electricity finds other routes, some lines become overloaded, or voltage or frequency changes in part of the grid.</li>
<li><strong>Protection systems react</strong>: line and generator protection is set to prevent damage. It trips an overloaded line, or disconnects a power station when voltage or frequency is outside safe limits.</li>
<li><strong>Further imbalance</strong>: each disconnection makes things worse elsewhere and triggers the next. Within seconds to minutes the system splits into islands or collapses completely.</li>
</ol>
<p>The protection is doing its job: without it, transformers and generators would be destroyed and restoration would take weeks rather than hours.</p>

<h2>How the grid defends itself: under-frequency load shedding</h2>
<p>When frequency is falling fast because generation is missing, the last automatic line of defence is <strong>disconnecting part of the demand</strong>, relieving the system before power stations drop off and it collapses. The rules are set by the European network code on emergency and restoration (Commission Regulation (EU) 2017/2196). For Continental Europe:</p>
<table>
<thead><tr><th>Parameter</th><th>Value</th></tr></thead>
<tbody>
<tr><td>Start of mandatory shedding</td><td>49 Hz, disconnecting 5% of national load</td></tr>
<tr><td>Final mandatory level</td><td>48 Hz, 45% of load cumulatively</td></tr>
<tr><td>Minimum number of steps</td><td>6</td></tr>
<tr><td>Largest step</td><td>10% of load</td></tr>
</tbody>
</table>
<p>Whole distribution feeders are switched off according to prepared plans. Distributors try to keep hospitals and other critical loads out of the first stages, but you cannot count on any particular address being spared. If even shedding 45% of demand does not help, power stations disconnect to protect themselves and a blackout follows.</p>
<p>The opposite problem, surplus generation and rising frequency, is handled by automatic output reduction. Under European rules, solar and wind plants must reduce output as frequency rises.</p>

<h2>Black start: how the system is restored</h2>
<p>A large thermal or nuclear power station needs electricity to start: for pumps, fans and control systems. When the whole grid is dead, there is nowhere to get it from. That is why there is a <strong>black start</strong> service (<em>start ze tmy</em>): selected plants can start up without external grid voltage and gradually energise others.</p>
<p>In Czechia this role is mainly played by hydropower. According to ČEZ, black start can be provided by the Dlouhé stráně pumped-storage plant and by the Dalešice, Kamýk with Orlík, Lipno and Hněvkovice hydro plants. ČEZ has described the procedure at Dlouhé stráně: a diesel generator is started remotely, which allows a turbine to be spun up, and the plant then slowly energises a 172 km route through the Krasíkov substation to the Chvaletice power station. Voltage is raised carefully to avoid dangerous overvoltage and resonance. Chvaletice can then supply further plants.</p>
<p>Restoration proceeds step by step:</p>
<ol>
<li>black-start plants are started,</li>
<li>islands are formed: a plant supplies a piece of the transmission grid and the auxiliary needs of other power stations,</li>
<li>demand is reconnected in small blocks, so that frequency swings do not bring the island down again,</li>
<li>islands are joined together and reconnected to the European system, if it is working, which provides voltage much faster.</li>
</ol>
<p>If neighbouring countries are unaffected, voltage supplied across the border speeds restoration considerably. That is why a partial collapse is restored faster than a total blackout.</p>

<h2>The Iberian blackout of 28 April 2025</h2>
<p>At 12:33 Central European Summer Time, all of mainland Spain and Portugal lost power. ENTSO-E, the European association of transmission system operators, called it the most significant power system event in Europe in over two decades.</p>
<p><strong>Sequence</strong> (according to the ENTSO-E chronology): from 12:32:57, generation in southern Spain began tripping, initially estimated at about 2,200 MW. Within seconds frequency fell to 48.0 Hz and automatic load-shedding plans were activated. The lines between France and Spain were disconnected by protection against loss of synchronism, and at 12:33:24 the Iberian system collapsed completely. The whole collapse took a few tens of seconds.</p>
<p><strong>Causes</strong>: ENTSO-E published the factual report on 3 October 2025 and the expert panel's final report on 20 March 2026. It concluded that the blackout resulted from a combination of many interacting factors: oscillations, gaps in voltage and reactive power control, differing voltage regulation practices, rapid output reductions and generator disconnections in Spain, and uneven stabilisation capabilities. The result was a fast rise in voltage and cascading disconnection of generation. ENTSO-E noted it was the first time a cascading series of generation disconnections accompanied by rising voltage had occurred in the Continental European synchronous area. So this was not the classic "generation missing, frequency falls" scenario; frequency collapsed as a consequence of voltage problems.</p>
<p><strong>Restoration</strong>: according to ENTSO-E, restoration of the transmission grid was completed in Portugal shortly after midnight and in Spain at around 4 a.m. on 29 April. The transmission grid was thus restored in roughly 12 to 16 hours; times for individual customers varied.</p>

<h2>The Czech outage of 4 July 2025</h2>
<p>The Czech event was smaller but hit Prague and a large part of Bohemia directly. According to the final report of the working group led by the Energy Regulatory Office (ERÚ, June 2026), it unfolded as follows:</p>
<ul>
<li><strong>11:51</strong> – the 400 kV line V411 between the Hradec západ and Výškov substations tripped. The cause was a falling phase conductor, the result of a tension splice repaired incorrectly in December 2024, leaving a hidden defect.</li>
<li>Over about eight minutes, generation in the surrounding area fell and plants tripped. Some power stations switched into island-mode control and solar plants disconnected as their protection reacted. In north-western Bohemia, dozens of sources totalling about 470 MW were affected.</li>
<li>The 220 kV line V208 (Čechy Střed – Milín) became overloaded. After it was switched off, the busbar coupler at the Krasíkov 400 kV substation tripped and part of the system separated. Czechia lost about 28% of its demand at that moment.</li>
<li>Parts of the Liberec, Ústí, Hradec Králové, Pardubice, Central Bohemian and Olomouc regions and Prague were without power. According to ČEPS, nine transmission substations were affected. ČEPS declared a state of emergency for the whole country from 12:00.</li>
<li>By <strong>14:09</strong> all transmission substations were energised again, and by <strong>17:35</strong>, together with the distributors, supply to all end customers was fully restored. The state of emergency ended at midnight on 5 July.</li>
</ul>
<p>According to ERÚ, the event had no effect on the interconnected European system or other countries. It was the collapse of part of the Czech system, not a full blackout; the rest of the grid and neighbouring systems stayed live, which made restoration much faster. It was investigated by an ENTSO-E and ACER expert panel (factual report 19 December 2025, final report 26 June 2026) and by a national working group led by ERÚ. Among other things, the group recommended dynamic assessment of the N-1 criterion and changes to crisis communication, called for more providers of black start, and highlighted how vulnerable mobile networks are during longer power outages.</p>

<h2>How long can restoration take?</h2>
<p>There are no fixed figures; it depends on the scale and the cause:</p>
<table>
<thead><tr><th>Type of event</th><th>Example</th><th>Order of magnitude</th></tr></thead>
<tbody>
<tr><td>Collapse of part of the system, surroundings working</td><td>Czechia, 4 July 2025</td><td>transmission grid ~2 h, all customers ~6 h</td></tr>
<tr><td>Total national blackout, neighbours helping</td><td>Spain and Portugal, 28 April 2025</td><td>transmission grid ~12–16 h</td></tr>
<tr><td>Blackout with damaged equipment or no help from neighbours</td><td>extreme storms, war damage</td><td>days or longer</td></tr>
</tbody>
</table>
<p>Even when the transmission system is back quickly, individual homes can wait longer: distributors reconnect areas gradually and may restrict them until the system is stable. Experience also shows that after a few hours without power, mobile networks, water and fuel pumps and card terminals start to fail. It is worth preparing for that; see <a href="rada:pripravenost-na-blackout">preparing for a blackout</a> and <a href="rada:mobilni-sit-pri-blackoutu">mobile networks during a blackout</a>.</p>

<h2>Blackout vs local power cut</h2>
<table>
<thead><tr><th></th><th>Local power cut</th><th>Blackout</th></tr></thead>
<tbody>
<tr><td>Scale</td><td>a street, village or part of a district</td><td>regions, a whole country</td></tr>
<tr><td>Cause</td><td>a fault in the distribution network (tree, cable, transformer station)</td><td>collapse of the transmission system, cascade</td></tr>
<tr><td>Who fixes it</td><td>the distributor</td><td>ČEPS together with distributors and power stations</td></tr>
<tr><td>Surroundings</td><td>working: you can go elsewhere to charge a phone or shop</td><td>not working: shops, transport and networks are down too</td></tr>
<tr><td>Information</td><td>the distributor's outage map</td><td>battery radio, crisis information from the fire and rescue service (HZS) and municipalities</td></tr>
</tbody>
</table>
<p>How the grid is organised from transmission to your socket is explained in <a href="rada:jak-k-vam-jde-elektrina">how electricity reaches your home</a>. For an ordinary power cut, follow <a href="/en/power-outage-what-to-do">power outage: what to do</a>. Current distributor faults are shown on the <a href="/en/power-outages">power outages</a> page. It is an unofficial overview; the information from distributors and ČEPS is authoritative.</p>

<h2>Common myths</h2>
<ul>
<li><strong>"Renewables caused the blackout."</strong> The investigations into both 2025 events describe a combination of factors. The behaviour of generators, including solar plants and their protection settings, is one of them, but in Czechia the initiating cause was a faulty line repair and in Spain it was mainly voltage control.</li>
<li><strong>"A blackout comes without warning, so there is nothing you can do."</strong> The collapse itself takes seconds, but a household can prepare for tens of hours without power.</li>
<li><strong>"Power comes back to everyone at once."</strong> Restoration is gradual. Your neighbour may have power hours before you.</li>
<li><strong>"You can just plug a generator into a socket."</strong> Connecting a generator to the house wiring without disconnecting from the grid is dangerous for line workers and for you. See <a href="rada:zalozni-zdroje-elektriny">backup power sources</a>.</li>
</ul>`,
    faq: [
      ["What is a blackout?", "A blackout is the collapse of the power system or a large part of it, leaving whole regions or countries without electricity. Unlike a local fault in the distribution network, restoring it requires a procedure led by the transmission system operator, in Czechia ČEPS."],
      ["Why does 50 Hz matter in the power grid?", "Frequency shows the balance between generation and demand. When generation is missing it falls, and in Continental Europe automatic load shedding starts at 49 Hz and reaches 45% of load cumulatively at 48 Hz to stop the system collapsing."],
      ["What happened in the Czech power outage on 4 July 2025?", "A phase conductor fell on the 400 kV line V411 because of a faulty repair from December 2024, and with several plants dropping out at the same time, part of the grid separated. Czechia lost about 28% of demand; substations were live again by 14:09 and all customers by 17:35."],
      ["What caused the blackout in Spain and Portugal?", "According to ENTSO-E's final report of March 2026, it was a combination of many factors, chiefly inadequate voltage and reactive power control, oscillations and rapid disconnection of generation. This led to a sharp rise in voltage and a cascading loss of generation."],
      ["How long does it take to restore power after a blackout?", "It depends on the scale. In the partial Czech outage of 2025 the transmission grid was restored in about two hours; in Spain after the total blackout it took roughly 12 to 16 hours. If equipment is damaged it can take days."],
    ],
  },
};
