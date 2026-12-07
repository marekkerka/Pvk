// Rada: jak funguje dálkové vytápění (CZT) – od teplárny k radiátoru, kdo za co odpovídá, proč vznikají výpadky – zdroje ověřeny 5. 12. 2026
export default {
  id: "jak-funguje-dalkove-vytapeni",
  category: "teplo",
  sources: [
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 2, § 76, § 77) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "Vyhláška č. 194/2007 Sb., pravidla pro vytápění a dodávku teplé vody – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2007-194" },
    { name: "ČSÚ – Třetina bytů v Česku je napojena na dálkové vytápění (Sčítání 2021)", url: "https://csu.gov.cz/produkty/tretina-bytu-v-cesku-je-napojena-na-dalkove-vytapeni-vice-nez-dve-tretiny-ma-pripojeni-na-plyn" },
    { name: "oEnergetice.cz – Teplárenské sdružení ČR: dodávky tepla domácnostem (leden 2026)", url: "https://oenergetice.cz/teplarenstvi/sdruzeni-dodavky-tepla-domacnostem-v-aktualni-topne-sezone-stouply-o-desetinu" },
    { name: "ČEZ – Týden bez horké vody v létě znamená pro pravobřežní část Prahy spolehlivé dodávky tepla v zimě (2025)", url: "https://www.cez.cz/cs/pro-media/tiskove-zpravy/tyden-bez-horke-vody-v-lete-znamena-pro-pravobrezni-cast-prahy-spolehlive-dodavky-tepla-v-zime-223322" },
    { name: "SZÚ – Zdravotní rizika z vnitřních vodovodů a povinnosti jejich vlastníků (2025)", url: "https://khsstc.cz/wp-content/uploads/2025/06/Doporuceni_SZU_pece_o_vnitrni_vodovody_20250620.pdf" },
  ],
  cs: {
    slug: "jak-funguje-dalkove-vytapeni",
    title: "Jak funguje dálkové vytápění: od teplárny k radiátoru",
    h1: "Jak funguje dálkové vytápění (CZT): teplárna, horkovod, výměníková stanice a váš radiátor",
    desc: "Teplárna, horkovod, předávací stanice, domovní rozvody: jak k vám jde teplo a teplá voda, kdo za co odpovídá a proč a jak dochází k výpadkům tepla.",
    lead: "Dálkové vytápění vozí teplo z teplárny potrubím až do domu, kde ho předávací stanice předá do radiátorů a teplé vody. Když netopí, je dobré vědět, kde v tom řetězci se problém nejspíš stal a kdo ho má řešit.",
    body: `<p>Dálkové vytápění, odborně <strong>soustava zásobování tepelnou energií</strong> (zkráceně SZTE, hovorově CZT – centrální zásobování teplem), je systém, ve kterém se teplo nevyrábí v každém domě zvlášť, ale centrálně v teplárně, výtopně nebo velké kotelně. Odtud ho potrubí rozvádí do celých sídlišť a čtvrtí. Energetický zákon soustavu definuje jako vzájemně propojený zdroj nebo zdroje tepelné energie a rozvodné tepelné zařízení, které slouží k dodávce tepla pro vytápění, chlazení, ohřev teplé vody a technologické účely.</p>

<p>Podle výsledků Sčítání 2021 má ústřední dálkové vytápění z teplárny či kotelny mimo dům <strong>přibližně třetina obydlených bytů v Česku</strong>. Teplárenské sdružení ČR uvádí, že jeho členové dálkově zásobují teplem asi 1,1 milionu domácností, ve kterých žijí téměř tři miliony lidí (údaj z ledna 2026). Nejrozšířenější je dálkové teplo v bytových domech na sídlištích, ve městech se starší průmyslovou energetikou a v novějších developerských projektech.</p>

<h2>Jak k vám teplo cestuje: pět článků řetězce</h2>

<p>Celou cestu tepla si můžete představit jako řetěz o pěti článcích. Každý má jiného vlastníka a při výpadku je dobré vědět, který z nich selhal.</p>

<ol>
<li><strong>Zdroj tepla</strong> – teplárna (vyrábí teplo i elektřinu zároveň, tzv. kombinovaná výroba), výtopna (jen teplo) nebo kotelna. Palivem bývá uhlí, zemní plyn, biomasa, odpad nebo odpadní teplo z průmyslu či elektrárny.</li>
<li><strong>Primární rozvod</strong> – páteřní potrubí, kterým proudí horká voda nebo pára. Mluví se o horkovodu, teplovodu a parovodu. Bývá vedeno v zemi, v kolektorech nebo nad zemí na podpěrách.</li>
<li><strong>Předávací (výměníková) stanice</strong> – místo, kde se teplo z primárního okruhu předá přes výměník do okruhu, který vede do budov. Voda z teplárny se s vodou ve vašich radiátorech nemísí.</li>
<li><strong>Sekundární rozvod a vnitřní rozvody domu</strong> – potrubí od předávací stanice do domu a v domě: stoupačky, rozvody k radiátorům, rozvod teplé vody a její cirkulace.</li>
<li><strong>Byt</strong> – radiátory (otopná tělesa), termostatické hlavice, kohoutky a sprchy, měřiče nebo indikátory pro rozúčtování.</li>
</ol>

<h2>Teplárna a horkovod: jak velké to je</h2>

<p>Představu o měřítku dává například horkovod, který vede teplo z teplárny Energotrans u Mělníka do pravobřežní části Prahy. Podle ČEZ jde o dvě trubky o průměru 1,2 metru, voda se v teplárně ohřívá na <strong>140 °C při tlaku 25 atmosfér</strong> a cestou do Prahy díky izolaci ztratí jen asi 2 °C. Soustava obsahuje přibližně 75 tisíc m³ vody a teplárna dodává teplo zhruba 250 tisícům domácností. Potrubí je kvůli teplotní roztažnosti osazeno kompenzátory, které je třeba pravidelně kontrolovat a měnit – i proto se teplárny v létě na několik dní odstavují.</p>

<p>Starší soustavy používají jako teplonosnou látku <strong>páru</strong>, novější a modernizované přecházejí na <strong>horkou vodu</strong>, která má menší ztráty a lépe se reguluje. Přechod z páry na horkou vodu je jedním z důvodů rozsáhlých letních rekonstrukcí v řadě měst.</p>

<h2>Předávací stanice: srdce systému u vás v domě</h2>

<p>Předávací stanice je podle energetického zákona zařízení pro přeměnu parametrů tepelné energie pro potřeby jednoho nebo více objektů. Zákon výslovně říká, že je <strong>samostatnou věcí a není součástí budovy</strong>, ve které je umístěna. To má praktický dopad: stanice v suterénu vašeho domu může patřit teplárně, ale také domu (SVJ, družstvu) nebo třetí firmě.</p>

<p>Rozlišují se dva typy:</p>
<ul>
<li><strong>Domovní (objektová) předávací stanice</strong> – je přímo v domě a obsluhuje jen ho. Upravuje teplotu topné vody podle venkovní teploty (ekvitermní regulace) a obvykle v ní probíhá i ohřev teplé vody.</li>
<li><strong>Okrsková (bloková) výměníková stanice</strong> – samostatný objekt, který zásobuje více domů. Od ní vede do domů tzv. čtyřtrubkový rozvod: přívod a zpátečka topné vody, teplá voda a její cirkulace.</li>
</ul>

<p>V předávací stanici je tedy jakýsi „termostat celého domu“. Když se rozbije čerpadlo, regulace nebo výměník ve stanici, přestane topit celý dům, i když teplárna i horkovod fungují.</p>

<h2>Jak vzniká teplá voda</h2>

<p>Teplá voda z kohoutku obvykle není voda z teplárny. Je to <strong>pitná voda z vodovodu</strong>, která se ohřeje ve výměníku předávací stanice (často se zásobníkem) a potom koluje domem v cirkulačním okruhu, aby byla teplá i v nejvyšším patře hned po otočení kohoutku. Vyhláška č. 194/2007 Sb. požaduje, aby teplá voda měla na výtoku u spotřebitele <strong>45 až 60 °C</strong> a dodávala se denně nejméně od 6 do 22 hodin, s možností krátkodobého poklesu ve špičce. Proč je dolní hranice důležitá kvůli legionelám, vysvětluje samostatný článek o teplotě teplé vody.</p>

<p>Protože se teplá voda ohřívá teplem z teplárny, platí jednoduché pravidlo: <strong>když se odstaví teplárna nebo primární rozvod, přestane téct teplá voda</strong> i v létě. Studená voda z vodovodu přitom teče normálně.</p>

<h2>Kdo za co odpovídá: dodavatel, dům, byt</h2>

<p>Vztahy v dálkovém vytápění mají tři úrovně. Nejčastější nedorozumění vzniká tím, že nájemník nebo vlastník bytu obvykle <strong>nemá smlouvu s teplárnou</strong> – tu má dům.</p>

<table>
<thead><tr><th>Kdo</th><th>Za co obvykle odpovídá</th><th>Na koho se obrátit</th></tr></thead>
<tbody>
<tr><td>Dodavatel tepla (teplárna, distributor tepla)</td><td>Zdroj, horkovody a teplovody, často i předávací stanice; dodržení parametrů ze smlouvy v místě předání</td><td>Dispečink nebo zákaznická linka dodavatele (obvykle volá správce domu)</td></tr>
<tr><td>Odběratel – vlastník domu, SVJ, bytové družstvo</td><td>Smlouva s dodavatelem, vnitřní rozvody, stoupačky, vyvážení soustavy, cirkulace teplé vody, někdy i vlastní předávací stanice; rozúčtování nákladů</td><td>Správce domu, výbor SVJ, družstvo</td></tr>
<tr><td>Uživatel bytu (vlastník nebo nájemník)</td><td>Radiátory a hlavice v bytě v rozsahu stanov či nájemní smlouvy, odvzdušnění, nezakrývání radiátorů, přístup k měřidlům</td><td>Správce domu, pronajímatel</td></tr>
</tbody>
</table>

<p>Energetický zákon ukládá, že smlouva o dodávce tepla musí pro každé odběrné místo obsahovat mimo jiné <strong>místo předání</strong>, základní parametry dodávané a vracené teplonosné látky (teplotu a tlak) a způsob měření. Místo předání je hranice odpovědnosti: před ním odpovídá dodavatel, za ním odběratel. Bývá to na vstupu do domu nebo na výstupu z předávací stanice – zjistíte to u správce domu.</p>

<p>Podobně je to s kvalitou teplé vody. Státní zdravotní ústav upozorňuje, že pokud kvalitu vody zhorší rozvod v budově, nenese za to odpovědnost vodárenská ani teplárenská společnost, ale <strong>vlastník či provozovatel budovy</strong>.</p>

<p>Zákon také určuje, že na odběrném tepelném zařízení, kterým prochází neměřené teplo, se nesmí nic upravovat bez souhlasu dodavatele, a kdo se chce od soustavy odpojit, uhradí náklady s tím spojené – včetně odstranění přípojky nebo předávací stanice, pokud slouží jen jemu.</p>

<h2>Proč dochází k výpadkům tepla</h2>

<p>Výpadky dálkového tepla lze rozdělit podle místa vzniku i podle toho, zda byly ohlášené. Energetický zákon vyjmenovává situace, kdy smí dodavatel dodávku přerušit nebo omezit „v nezbytném rozsahu a na nezbytně nutnou dobu“. Patří mezi ně:</p>

<ul>
<li><strong>havárie a poruchy</strong> na výrobních a rozvodných zařízeních – typicky prasklé potrubí horkovodu, porucha ve výměníkové stanici nebo výpadek ve zdroji;</li>
<li><strong>plánované stavební úpravy, opravy, údržba a revize</strong> a připojování nových odběrných míst – pokud jsou <strong>oznámeny nejméně 15 dní předem</strong>;</li>
<li><strong>nezbytné provozní manipulace</strong> na dobu do 4 hodin;</li>
<li>bezprostřední ohrožení zdraví nebo majetku, stavy nouze, výpadek dodávky paliva nebo energie od jiných dodavatelů.</li>
</ul>

<p>Vyhláška č. 194/2007 Sb. k tomu dodává, že plánované opravy, údržba a revize, které mohou omezit vytápění budov, se mají provádět <strong>mimo otopné období</strong>. Proto většina velkých plánovaných prací probíhá v létě a projeví se hlavně jako výpadek teplé vody – více v článku <a href="rada:letni-odstavka-teple-vody">Letní odstávka teplé vody</a>. V topné sezóně se většinou setkáte s havárií nebo s krátkou manipulací.</p>

<h3>Typické příčiny podle místa</h3>

<ul>
<li><strong>Celé sídliště nebo čtvrť</strong> – havárie horkovodu nebo porucha zdroje. Teplárna ji obvykle hlásí na webu a v médiích.</li>
<li><strong>Několik domů</strong> – porucha okrskové výměníkové stanice nebo úseku sekundárního rozvodu.</li>
<li><strong>Jeden dům</strong> – porucha domovní předávací stanice, čerpadla, regulace, nebo uzavřený ventil po opravě v domě.</li>
<li><strong>Jeden byt nebo radiátor</strong> – zavzdušnění, zaseklá termostatická hlavice, špatně vyvážená soustava.</li>
</ul>

<h2>Co dělat, když netopí nebo neteče teplá voda</h2>

<ol>
<li><strong>Zjistěte rozsah.</strong> Zeptejte se sousedů – netopí jen vám, celému domu, nebo i okolí?</li>
<li><strong>Podívejte se, jestli není hlášená odstávka nebo porucha.</strong> Přehled hlášených výpadků od několika teplárenských společností najdete na stránce <a href="/vypadky-tepla">výpadky tepla</a>, kde si můžete zkontrolovat adresu a zapnout upozornění e-mailem. Závazné jsou vždy informace dodavatele tepla.</li>
<li><strong>Nic hlášeného není a netopí celý dům?</strong> Volejte správce domu nebo výbor SVJ. Ten má kontakt na dispečink dodavatele i na servis předávací stanice.</li>
<li><strong>Netopí jen jeden radiátor?</strong> Odvzdušněte ho, zkontrolujte, že termostatická hlavice není zaseklá, a nezakrývejte radiátor nábytkem ani závěsy.</li>
</ol>

<p>Podrobný postup krok za krokem je v návodu <a href="/netopi-teplo-co-delat">Netopí topení nebo neteče teplá voda – co dělat</a>. Při delším výpadku v zimě nikdy netopte plynovým sporákem nebo troubou – hrozí otrava oxidem uhelnatým.</p>

<h2>Nárok na náhradu a stížnosti</h2>

<p>Odběratel má podle energetického zákona právo na náhradu škody při nedodržení základních parametrů dodávky. Toto právo je ale <strong>vyloučeno</strong> ve všech výše uvedených případech přerušení (havárie, plánované práce, manipulace). Neplatí to, pokud dodavatel <strong>nesplnil povinnost oznámit plánované práce 15 dní předem</strong>, nebo pokud poruchu prokazatelně zavinil. Nárok uplatňuje odběratel, tedy dům – jednotlivý byt se obrací na správce nebo SVJ.</p>

<p>Pokud dlouhodobě nedosahujete předepsaných teplot (v obytných místnostech 20 °C, v koupelně 24 °C), řešte to nejdřív se správcem domu. Dodržování pravidel vytápění kontroluje Státní energetická inspekce. Podrobnosti o teplotách, začátku topné sezóny a nočním útlumu najdete v článku <a href="rada:topna-sezona-pravidla">Topná sezóna: pravidla a teploty</a>.</p>

<h2>Časté omyly</h2>

<ul>
<li><strong>„Teplárna mi dluží náhradu za každý den bez tepla.“</strong> Při haváriích a řádně ohlášených pracích zákon náhradu škody vylučuje.</li>
<li><strong>„Když neteče teplá voda, je to porucha vodárny.“</strong> Většinou ne – teplá voda se ohřívá v domě nebo ve výměníkové stanici teplem z teplárny. Vodárnu se vyplatí kontaktovat, jen když neteče ani studená voda.</li>
<li><strong>„Předávací stanice ve sklepě patří domu.“</strong> Nemusí. Zákon ji považuje za samostatnou věc a vlastníkem může být i teplárna.</li>
<li><strong>„O začátku topení rozhoduje stát.“</strong> Vyhláška dává rámec (1. září až 31. května a pravidlo 13 °C), konkrétní zahájení se řídí smlouvou a dohodou domu s dodavatelem.</li>
</ul>

<p>Pojmy jako havárie, odstávka, výluka nebo předávací stanice vysvětluje také <a href="rada:slovnik-vypadku">slovník výpadků</a>.</p>`,
    faq: [
      ["Co je předávací stanice tepla?", "Je to zařízení, které přes výměník předá teplo z horkovodu nebo parovodu teplárny do topné vody v domě a obvykle i ohřívá teplou vodu. Podle energetického zákona jde o samostatnou věc, která nemusí patřit domu, ve kterém stojí."],
      ["Kolik domácností v Česku má dálkové vytápění?", "Podle Sčítání 2021 má ústřední dálkové vytápění z teplárny nebo kotelny mimo dům přibližně třetina obydlených bytů. Teplárenské sdružení ČR uvádí, že jeho členové zásobují asi 1,1 milionu domácností."],
      ["Kdo opravuje poruchu, když netopí celý dům?", "Poruchu nahlaste správci domu nebo SVJ, které mají smlouvu s dodavatelem tepla. Podle místa poruchy ji opraví dodavatel (zdroj, rozvody, často předávací stanice), nebo dům (vnitřní rozvody, vlastní stanice)."],
      ["Musí teplárna oznámit plánovanou odstávku předem?", "Ano. Plánované opravy, údržbu a revize musí dodavatel tepla oznámit nejméně 15 dní předem, jinak ztrácí výluku z povinnosti nahradit škodu. Havárie a krátké manipulace do 4 hodin se předem neohlašují."],
      ["Proč neteče teplá voda, když studená teče?", "Teplá voda vzniká ohřevem pitné vody teplem z teplárny v předávací stanici. Když je teplárna, horkovod nebo stanice odstavená, teplá voda chybí, i když vodovod funguje normálně."],
    ],
  },
  en: {
    slug: "how-district-heating-works",
    title: "How district heating works: from heating plant to radiator",
    h1: "How district heating works in Czechia: heating plant, hot-water mains, substation and your radiator",
    desc: "Heating plant, hot-water mains, heat substation and building pipework: how heat and hot water reach your flat, who is responsible and why outages happen.",
    lead: "District heating carries heat from a central plant through pipes to your building, where a substation passes it on to the radiators and the hot water. When the heating fails, it helps to know which link in the chain broke and who should fix it.",
    body: `<p>District heating – in Czech <strong>soustava zásobování tepelnou energií</strong> (SZTE), colloquially CZT (centrální zásobování teplem, central heat supply) – is a system in which heat is not produced in each building but centrally in a combined heat and power plant (teplárna), a heat-only plant (výtopna) or a large boiler house. Pipes then distribute it to whole housing estates and districts. The Czech Energy Act (energetický zákon) defines the system as interconnected heat sources and heat distribution equipment used to supply heat for space heating, cooling, hot water and industrial processes.</p>

<p>According to the 2021 census, <strong>roughly one third of occupied dwellings in Czechia</strong> are heated by district heating from a plant or boiler house outside the building. The Czech District Heating Association (Teplárenské sdružení ČR) says its members supply about 1.1 million households with almost three million residents (figure from January 2026). District heating is most common in prefab housing estates (panelák blocks), in towns with an industrial energy tradition and in many newer apartment developments.</p>

<h2>How heat travels to you: five links in the chain</h2>

<p>Think of the route as a chain with five links. Each has a different owner, and during an outage it is useful to know which one failed.</p>

<ol>
<li><strong>Heat source</strong> – a combined heat and power plant (producing electricity and heat together), a heat-only plant or a boiler house. Fuels include coal, natural gas, biomass, waste, or waste heat from industry or a power station.</li>
<li><strong>Primary network</strong> – trunk pipes carrying hot water or steam. Czech uses horkovod (hot-water main), teplovod and parovod (steam main). They run underground, in utility tunnels or above ground on supports.</li>
<li><strong>Heat substation</strong> (předávací or výměníková stanice) – where heat from the primary circuit passes through a heat exchanger into the circuit serving the buildings. Water from the plant never mixes with the water in your radiators.</li>
<li><strong>Secondary network and building pipework</strong> – pipes from the substation to the building and inside it: risers, radiator pipes, hot-water distribution and its circulation loop.</li>
<li><strong>The flat</strong> – radiators, thermostatic valves, taps and showers, and the meters or heat cost allocators used to split the bill.</li>
</ol>

<h2>Heating plants and mains: the scale</h2>

<p>The hot-water main from the Energotrans plant near Mělník to the right bank of Prague gives a sense of scale. According to ČEZ, it consists of two pipes 1.2 metres in diameter; water is heated to <strong>140 °C at 25 atmospheres</strong> and, thanks to insulation, loses only about 2 °C on the way to Prague. The system holds about 75,000 m³ of water and the plant supplies roughly 250,000 households. Because pipes expand and contract with temperature, they are fitted with expansion compensators that must be inspected and replaced regularly – one reason why heating plants shut down for several days each summer.</p>

<p>Older systems use <strong>steam</strong> as the heat carrier; newer and modernised ones use <strong>hot water</strong>, which loses less heat and is easier to control. Converting steam networks to hot water is behind many large summer reconstruction projects in Czech towns.</p>

<h2>The heat substation: the heart of the system</h2>

<p>The Energy Act defines a heat substation as equipment that converts heat parameters for one or more buildings. It explicitly states that the substation is <strong>a separate item and not part of the building</strong> in which it stands. In practice this means the substation in your basement may belong to the heat company, to the building (the owners' association, SVJ, or a housing cooperative, družstvo) or to a third party.</p>

<p>There are two main types:</p>
<ul>
<li><strong>Building substation</strong> (domovní or objektová předávací stanice) – located in the building and serving only it. It adjusts the heating water temperature to the outdoor temperature (weather-compensated control) and usually also heats the domestic hot water.</li>
<li><strong>Block (district) substation</strong> (okrsková or bloková výměníková stanice) – a separate building serving several blocks. From there a four-pipe network runs to the buildings: heating flow and return, hot water and hot-water circulation.</li>
</ul>

<p>The substation is effectively the thermostat for the whole building. If its pump, controller or heat exchanger fails, the entire building goes cold even though the plant and the mains are working.</p>

<h2>Where your hot water comes from</h2>

<p>The hot water from your tap is usually not water from the heating plant. It is <strong>drinking water from the mains</strong>, heated in the substation's heat exchanger (often with a storage tank) and then circulated through the building so that it is hot even on the top floor as soon as you open the tap. Decree No. 194/2007 Coll. requires hot water to reach the consumer's tap at <strong>45 to 60 °C</strong> and to be supplied daily at least from 6:00 to 22:00, with short drops allowed at peak times. Why the lower limit matters because of Legionella is explained in a separate article on hot water temperature.</p>

<p>Because the water is heated with heat from the plant, a simple rule applies: <strong>when the plant or the primary network is shut down, hot water stops</strong> – even in summer – while cold water from the mains keeps running normally.</p>

<h2>Who is responsible for what</h2>

<p>District heating involves three levels. The most common misunderstanding is that a tenant or flat owner usually <strong>has no contract with the heat company</strong> – the building does.</p>

<table>
<thead><tr><th>Who</th><th>Usually responsible for</th><th>Whom to contact</th></tr></thead>
<tbody>
<tr><td>Heat supplier (heating plant, heat distributor)</td><td>The source, hot-water and steam mains, often the substation; contractual temperature and pressure at the point of delivery</td><td>The supplier's dispatch centre or customer line (usually called by the building manager)</td></tr>
<tr><td>Customer – building owner, owners' association (SVJ) or housing cooperative</td><td>The supply contract, internal pipework and risers, balancing, hot-water circulation, sometimes its own substation; splitting costs between flats</td><td>Building manager (správce domu), SVJ committee, cooperative</td></tr>
<tr><td>Occupant (owner or tenant)</td><td>Radiators and valves in the flat as set by the bylaws or lease, bleeding radiators, not covering them, access to meters</td><td>Building manager, landlord</td></tr>
</tbody>
</table>

<p>The Energy Act requires every heat supply contract to state, for each supply point, the <strong>point of delivery</strong>, the basic parameters (temperature and pressure) of the supplied and returned heat carrier and the metering method. The point of delivery is the boundary of responsibility: the supplier is responsible up to it, the building beyond it. It is typically at the building entry or the substation outlet – your building manager will know.</p>

<p>The same logic applies to hot-water quality. The National Institute of Public Health (Státní zdravotní ústav, SZÚ) points out that if the building's pipework degrades the water, responsibility lies not with the water or heat company but with <strong>the owner or operator of the building</strong>.</p>

<p>The Act also prohibits any alteration of customer equipment carrying unmetered heat without the supplier's consent, and anyone who wants to disconnect from the network pays the costs, including removal of the connection or substation if it serves only them.</p>

<h2>Why heat outages happen</h2>

<p>Outages differ by where they start and whether they were announced. The Energy Act lists situations in which a supplier may interrupt or limit supply "to the necessary extent and for the necessary time". They include:</p>

<ul>
<li><strong>breakdowns and faults</strong> in production or distribution equipment – typically a burst main, a substation failure or a problem at the plant;</li>
<li><strong>planned construction, repairs, maintenance and inspections</strong> and connection of new customers – provided they are <strong>announced at least 15 days in advance</strong>;</li>
<li><strong>necessary operational switching</strong> for up to 4 hours;</li>
<li>immediate danger to health or property, states of emergency, or loss of fuel or energy supplies from other providers.</li>
</ul>

<p>Decree No. 194/2007 Coll. adds that planned repairs, maintenance and inspections that could limit space heating should be carried out <strong>outside the heating season</strong>. That is why most large planned works take place in summer and show up mainly as a hot-water outage – see <a href="rada:letni-odstavka-teple-vody">Summer hot water shutdowns</a>. During the heating season you will mostly encounter breakdowns or short switching operations.</p>

<h3>Typical causes by scale</h3>

<ul>
<li><strong>A whole estate or district</strong> – a burst main or a fault at the plant. The heat company usually announces it on its website and in the media.</li>
<li><strong>Several blocks</strong> – a block substation failure or a fault in a section of the secondary network.</li>
<li><strong>One building</strong> – a fault in the building substation, pump or controls, or a valve left closed after work in the building.</li>
<li><strong>One flat or radiator</strong> – air in the radiator, a stuck thermostatic valve, a poorly balanced system.</li>
</ul>

<h2>What to do when the heating or hot water stops</h2>

<ol>
<li><strong>Check the scale.</strong> Ask neighbours whether only your flat, the whole building or the neighbourhood is affected.</li>
<li><strong>Check for a reported shutdown or fault.</strong> Our <a href="/en/heating-outages">heating outages</a> page lists outages reported by several heat companies; you can check your address and sign up for email alerts. The supplier's own information is always binding.</li>
<li><strong>Nothing reported and the whole building is cold?</strong> Call the building manager or the SVJ committee, who have the contacts for the supplier's dispatch centre and the substation service.</li>
<li><strong>Only one radiator cold?</strong> Bleed it, check that the thermostatic valve is not stuck and do not block the radiator with furniture or curtains.</li>
</ol>

<p>A step-by-step guide is in <a href="/en/no-heating-what-to-do">No heating or hot water – what to do</a>. During a long winter outage never heat the flat with a gas cooker or oven – there is a risk of carbon monoxide poisoning.</p>

<h2>Compensation and complaints</h2>

<p>Under the Energy Act the customer is entitled to compensation for damage if the basic supply parameters are not met. However, this right is <strong>excluded</strong> in all the interruption cases above (breakdowns, planned works, switching). The exclusion does not apply if the supplier <strong>failed to announce planned works 15 days in advance</strong>, or if it demonstrably caused the fault. The claim is made by the customer – the building – so an individual flat goes through the building manager or SVJ.</p>

<p>If your rooms persistently fail to reach the required temperatures (20 °C in living rooms, 24 °C in bathrooms), raise it first with the building manager. Compliance with the heating rules is checked by the State Energy Inspection (Státní energetická inspekce, SEI). Details on temperatures, the start of the heating season and night setback are in <a href="rada:topna-sezona-pravidla">Heating season rules and temperatures</a>.</p>

<h2>Common misconceptions</h2>

<ul>
<li><strong>"The heat company owes me compensation for every day without heating."</strong> For breakdowns and properly announced works, the law excludes compensation.</li>
<li><strong>"No hot water means the water company has a fault."</strong> Usually not – hot water is heated in the building or a block substation using heat from the plant. Contact the water company only if cold water is missing too.</li>
<li><strong>"The substation in the basement belongs to the building."</strong> Not necessarily. The law treats it as a separate item, and the heat company can own it.</li>
<li><strong>"The state decides when the heating goes on."</strong> The decree sets the framework (1 September to 31 May and the 13 °C rule); the actual start depends on the contract and agreement between the building and the supplier.</li>
</ul>

<p>Terms such as breakdown, shutdown or substation are also explained in the <a href="rada:slovnik-vypadku">outage glossary</a>.</p>`,
    faq: [
      ["What is a heat substation?", "It is equipment that transfers heat from the heating plant's hot-water or steam main through a heat exchanger into the building's heating water, and usually heats the domestic hot water too. Under Czech law it is a separate item and does not have to belong to the building it stands in."],
      ["How many Czech households use district heating?", "According to the 2021 census, roughly one third of occupied dwellings are heated from a plant or boiler house outside the building. The Czech District Heating Association says its members supply about 1.1 million households."],
      ["Who fixes the fault when the whole building has no heating?", "Report it to the building manager or owners' association, which holds the contract with the heat supplier. Depending on where the fault is, the supplier repairs it (source, mains, often the substation) or the building does (internal pipework, its own substation)."],
      ["Does the heating company have to announce a planned shutdown?", "Yes. Planned repairs, maintenance and inspections must be announced at least 15 days in advance, otherwise the supplier loses its exemption from compensation. Breakdowns and switching operations of up to 4 hours are not announced in advance."],
      ["Why is there no hot water when cold water runs normally?", "Hot water is drinking water heated in the substation with heat from the plant. When the plant, the main or the substation is shut down, there is no hot water even though the water mains work normally."],
    ],
  },
};
