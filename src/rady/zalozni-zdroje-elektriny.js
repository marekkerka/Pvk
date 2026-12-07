// Rada: záložní zdroje elektřiny pro domácnost – powerbanka, UPS, nabíjecí stanice, elektrocentrála, FVE s baterií, dimenzování, bezpečné připojení, CO – zdroje ověřeny 7. 12. 2026
export default {
  id: "zalozni-zdroje-elektriny",
  category: "elektrina",
  sources: [
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 28 odst. 4 – vlastní náhradní zdroj) – aktuální znění", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "SMA – Fotovoltaika při výpadku proudu (PV system during a power outage)", url: "https://www.sma.de/en/home/solar-system-power-outage" },
    { name: "Fronius – Záložní zdroj napájení pro fotovoltaiku", url: "https://www.fronius.com/cs-cz/czech-republic/solarni-energie/vlastnici-domu/produkty-a-reseni/zalozni-zdroj-napajeni" },
    { name: "Ministerstvo zdravotnictví – Intoxikaci oxidem uhelnatým je dobré nepodceňovat", url: "https://mzd.gov.cz/?p=127889" },
  ],
  cs: {
    slug: "zalozni-zdroje-elektriny-pro-domacnost",
    title: "Záložní zdroje elektřiny pro domácnost: co a jak dimenzovat",
    h1: "Záložní zdroje elektřiny pro domácnost: powerbanka, UPS, nabíjecí stanice, elektrocentrála a fotovoltaika s baterií",
    desc: "Jak vybrat záložní zdroj elektřiny pro domácnost: powerbanka, UPS, nabíjecí stanice, elektrocentrála, FVE s baterií. Výpočet W a Wh a bezpečné připojení.",
    lead: "Na krátký výpadek stačí nabitá powerbanka, na celý den bez proudu potřebujete víc. Porovnáváme záložní zdroje od UPS pro router po fotovoltaiku s baterií, ukazujeme, jak spočítat potřebný výkon a kapacitu, a vysvětlujeme, proč se elektrocentrála nikdy nepřipojuje „do zásuvky“.",
    body: `<h2>Nejdřív si ujasněte, co potřebujete zálohovat</h2>
<p>Záložní zdroj pro celý dům je drahý a většinou zbytečný. Rozhodující je, co musí běžet i bez proudu a jak dlouho. Typicky:</p>
<ul>
<li><strong>spojení</strong> – telefon, router, rádio,</li>
<li><strong>světlo</strong> – LED svítilny, pár LED žárovek,</li>
<li><strong>teplo</strong> – elektronika a oběhové čerpadlo plynového kotle nebo krbových kamen s výměníkem,</li>
<li><strong>chlazení</strong> – lednice a mrazák,</li>
<li><strong>voda</strong> – čerpadlo domácí vodárny u vlastní studny,</li>
<li><strong>zdraví</strong> – koncentrátor kyslíku, CPAP, domácí ventilace (viz článek <a href="rada:zdravotnicke-pristroje-vypadek-proudu">zdravotnické přístroje při výpadku proudu</a>).</li>
</ul>
<p>Celkový plán na delší výpadek, tedy vodu, jídlo, teplo i komunikaci, popisuje článek <a href="rada:pripravenost-na-blackout">jak se připravit na blackout</a>. Tady se soustředíme jen na elektřinu.</p>

<h2>Watty a watthodiny: dvě čísla, která musíte znát</h2>
<p><strong>Výkon (W)</strong> říká, kolik spotřebič odebírá v danou chvíli. Záložní zdroj musí zvládnout součet výkonů všeho, co poběží současně, včetně <strong>rozběhového proudu</strong>. Lednice, čerpadla a motory potřebují při startu krátce několikanásobek běžného výkonu.</p>
<p><strong>Kapacita (Wh)</strong> říká, kolik energie zdroj pojme. Doba provozu se spočítá jednoduše: kapacita ÷ odběr. Počítejte ale se ztrátami – měnič na 230 V obvykle spotřebuje 10–15 % energie a baterie se nevybíjí úplně do nuly. Rozumná zásada je počítat s 80–85 % uvedené kapacity.</p>
<p>U powerbanek se kapacita uvádí v mAh, a to při napětí článku 3,7 V. Přepočet: Wh = mAh × 3,7 ÷ 1000. Powerbanka 20 000 mAh má tedy asi 74 Wh, ale do telefonu se kvůli ztrátám dostane zhruba dvě třetiny.</p>

<h2>Kolik berou běžné spotřebiče</h2>
<p>Hodnoty jsou orientační. Přesný příkon najdete na štítku spotřebiče nebo ho změříte levným měřičem spotřeby do zásuvky.</p>
<table>
<thead><tr><th>Spotřebič</th><th>Běžný odběr</th><th>Poznámka</th></tr></thead>
<tbody>
<tr><td>Nabití chytrého telefonu</td><td>10–20 Wh na jedno nabití</td><td>zvládne i powerbanka</td></tr>
<tr><td>Wi-Fi router (+ optický převodník)</td><td>10–20 W</td><td>za 24 h asi 250–500 Wh</td></tr>
<tr><td>LED žárovka</td><td>5–10 W</td><td>klasická 60W žárovka bere šestkrát víc</td></tr>
<tr><td>Notebook</td><td>30–65 W</td><td>z vlastní baterie vydrží hodiny</td></tr>
<tr><td>Televize LED</td><td>50–150 W</td><td>podle úhlopříčky</td></tr>
<tr><td>Lednice s mrazákem</td><td>v průměru 20–60 W</td><td>kompresor běží přerušovaně, při rozběhu stovky W</td></tr>
<tr><td>Plynový kotel (elektronika a čerpadlo)</td><td>50–150 W</td><td>potřebuje kvalitní sinusové napětí</td></tr>
<tr><td>Čerpadlo domácí vodárny</td><td>600–1 200 W</td><td>vysoký rozběhový proud</td></tr>
<tr><td>CPAP</td><td>desítky W</td><td>se zvlhčovačem víc</td></tr>
<tr><td>Koncentrátor kyslíku</td><td>stovky W</td><td>údaj ověřte v návodu</td></tr>
<tr><td>Rychlovarná konvice, přímotop</td><td>1 500–2 200 W</td><td>na záložní zdroj se nehodí</td></tr>
</tbody>
</table>
<p><strong>Příklad výpočtu:</strong> router 15 W, lednice v průměru 40 W, dvě LED žárovky 20 W a nabíjení telefonů zhruba 5 W dávají asi 80 W. Nabíjecí stanice s kapacitou 1 000 Wh (prakticky asi 850 Wh) to utáhne přibližně 10 hodin. Měnič stanice přitom musí zvládnout rozběh lednice.</p>

<h2>Powerbanka: základ pro každého</h2>
<p>Levná, malá a vždy po ruce. Na nabíjení telefonu, svítilny nebo malého rádia během výpadku na několik hodin stačí. Mějte ji nabitou – lithiové články se samy pomalu vybíjejí, proto ji jednou za pár měsíců dobijte. Pro rodinu se vyplatí jedna větší (20 000 mAh) nebo více menších.</p>

<h2>UPS pro router: aby fungoval internet</h2>
<p>Malá UPS (záložní zdroj) udrží router a optický převodník v chodu desítky minut až několik hodin. Existují dvě varianty:</p>
<ul>
<li><strong>Stejnosměrná mini UPS</strong> (12 V, případně 5 V) napájí router přímo bez měniče, a proto vydrží déle.</li>
<li><strong>Klasická UPS na 230 V</strong> je určená hlavně k tomu, aby počítač stihl bezpečně vypnout. Na mnohahodinový provoz nebývá stavěná.</li>
</ul>
<p>Pamatujte, že domácí UPS zálohuje jen váš router. Jestli bude fungovat internet, závisí i na tom, zda mají záložní napájení zařízení poskytovatele v ulici a vysílače. Více v článku <a href="rada:mobilni-sit-pri-blackoutu">mobilní síť při blackoutu</a>.</p>

<h2>Přenosná nabíjecí stanice (LiFePO4)</h2>
<p>Bateriová stanice s výstupy 230 V, USB a 12 V je pro většinu domácností nejpraktičtější záloha: běží potichu, nevypouští zplodiny a smí být v bytě. Na co se dívat:</p>
<ul>
<li><strong>Kapacita (Wh)</strong> – 500 Wh na router a světla, 1 000–2 000 Wh i na lednici nebo kotel na delší dobu.</li>
<li><strong>Výkon měniče (W)</strong> a špičkový výkon – musí pokrýt současný odběr i rozběh.</li>
<li><strong>Čistá sinusovka</strong> – nutná pro kotle, čerpadla a citlivou elektroniku.</li>
<li><strong>Chemie článků</strong> – LiFePO4 (lithium-železo-fosfát) je stabilnější a podle výrobců vydrží řádově tisíce nabíjecích cyklů, víc než běžné Li-ion články. Je ale těžší.</li>
<li><strong>Funkce UPS nebo průchozího napájení</strong> – stanice může být trvale zapojená mezi zásuvkou a spotřebičem a při výpadku převezme napájení. Doba přepnutí se liší, údaj hledejte v parametrech.</li>
<li><strong>Dobíjení</strong> – ze zásuvky, z auta nebo ze solárního panelu. Při delším výpadku je solární panel jediný způsob, jak stanici dobít.</li>
</ul>
<p>Stanici skladujte nabitou zhruba na polovinu až tři čtvrtiny (podle návodu) a pravidelně ji kontrolujte.</p>

<h2>Elektrocentrála: výkon na dlouhé výpadky, ale s riziky</h2>
<p>Benzinová nebo naftová elektrocentrála dodá kilowatty po celé dny, dokud máte palivo. Hodí se pro rodinné domy, kde je potřeba zálohovat čerpadlo, kotel a mrazák. Zásady:</p>
<ul>
<li><strong>Invertorová centrála</strong> dává stabilní napětí vhodné pro elektroniku a kotle. Levné klasické centrály mohou mít napětí a frekvenci méně stabilní.</li>
<li><strong>Výkon</strong> volte podle součtu spotřebičů s rezervou na rozběh, pro základní zálohu domu obvykle 2–3 kW.</li>
<li><strong>Palivo</strong> skladujte bezpečně a mimo obytné prostory a počítejte se spotřebou podle návodu. Tankujte jen při vypnutém a vychladlém motoru.</li>
<li><strong>Údržba</strong> – centrálu jednou za čas nastartujte a nechte běžet pod zátěží, jinak vás v nejhorší chvíli zklame.</li>
</ul>

<h2>Oxid uhelnatý: elektrocentrála nikdy uvnitř</h2>
<p>Každý spalovací motor produkuje <strong>oxid uhelnatý (CO)</strong> – jedovatý plyn bez barvy a zápachu. Ministerstvo zdravotnictví mezi rizikové situace výslovně řadí běžící motor v garáži. První příznaky otravy jsou nenápadné: bolest hlavy, tlak v hlavě, závrať, nevolnost. Při vysokých koncentracích otrava zabíjí, spící člověk nemusí příznaky vůbec zaznamenat.</p>
<ul>
<li>Elektrocentrálu provozujte <strong>jen venku</strong>, dál od oken, dveří a větracích otvorů – nikdy v garáži, sklepě, kůlně ani na zavřené verandě, a to ani s otevřenými vraty.</li>
<li>Do domu s krbem, kamny nebo plynovými spotřebiči pořiďte <strong>detektor CO</strong>.</li>
<li>Při podezření na otravu okamžitě vyvětrejte, odveďte postižené na čerstvý vzduch (pokud je to bezpečné) a volejte <strong>155</strong>. Lékařské vyšetření je nutné i tehdy, když se člověku zdánlivě uleví.</li>
</ul>
<p>Bezpečné svícení, vaření a topení bez elektřiny popisuje článek <a href="rada:svetlo-vareni-teplo-bez-proudu">světlo, vaření a teplo bez proudu</a>.</p>

<h2>Jak připojit záložní zdroj k domu: přepínač, ne zásuvka</h2>
<p>Nejčastější a nejnebezpečnější chyba je „nakrmit“ domovní instalaci kabelem se dvěma vidlicemi zastrčeným do zásuvky. Proč je to životu nebezpečné:</p>
<ul>
<li>na vidlici volného konce je plné napětí,</li>
<li>pokud není dům odpojen od sítě, teče proud z centrály zpět do vedení a přes transformátor může ohrozit montéry, kteří na „vypnuté“ síti pracují,</li>
<li>po obnovení dodávky se síť a centrála střetnou – centrála se zničí a hrozí požár,</li>
<li>zásuvkový okruh není na napájení celého domu dimenzovaný.</li>
</ul>
<p>Správné řešení je <strong>přepínač síť – 0 – záložní zdroj</strong> instalovaný elektrikářem do rozvaděče a přívodka pro centrálu. Přepínač konstrukčně zaručí, že dům je napájen buď ze sítě, nebo ze zálohy, nikdy z obou. Energetický zákon v § 28 odst. 4 navíc říká, že zákazník smí provozovat vlastní náhradní zdroj propojený se sítí jen po dohodě s distributorem. Jednodušší a vždy bezpečná možnost je zapojit spotřebiče přímo do zásuvek centrály nebo stanice prodlužovacím kabelem.</p>

<h2>Proč fotovoltaika při výpadku nejede</h2>
<p>Mnoho majitelů fotovoltaiky překvapí, že při výpadku zůstanou po tmě i za slunečného dne. Běžná síťová elektrárna se musí při výpadku sítě automaticky vypnout. Výrobce střídačů SMA k tomu uvádí, že jde o povinnou ochranu proti takzvanému <strong>ostrovnímu provozu</strong>. Elektrárna nesmí posílat proud do sítě, na které pracují technici, a nesmí narušit řízenou obnovu dodávky.</p>
<p>Aby fotovoltaika fungovala i při výpadku, potřebujete:</p>
<ol>
<li><strong>Hybridní střídač se záložní funkcí</strong> (backup, EPS).</li>
<li><strong>Přepínací zařízení</strong>, které dům odpojí od sítě – ruční přepínač, nebo automatický záložní modul.</li>
<li><strong>Baterii</strong> – bez ní některé systémy umí přes den napájet záložní okruh přímo ze slunce, v noci, v zimě a při zatažené obloze ale skoro nic.</li>
</ol>
<p>Rozsah zálohy se liší. Základní varianta napájí jen vybranou zásuvku nebo okruh (například jednofázově několik kilowattů), plná záloha přepne celý dům. Při objednávce fotovoltaiky se ptejte konkrétně: „Bude mi při výpadku fungovat kotel, lednice a světla? Jak se přepíná a jak dlouho to trvá?“</p>

<h2>Které řešení zvolit</h2>
<table>
<thead><tr><th>Řešení</th><th>Na co stačí</th><th>Výhody</th><th>Nevýhody</th></tr></thead>
<tbody>
<tr><td>Powerbanka</td><td>telefony, svítilna, hodiny</td><td>levná, všude</td><td>malá kapacita</td></tr>
<tr><td>UPS pro router</td><td>internet hodiny</td><td>automatická, levná</td><td>jen jedno zařízení</td></tr>
<tr><td>Nabíjecí stanice 1–2 kWh</td><td>router, světla, lednice, kotel na hodiny až den</td><td>tichá, do bytu, bez zplodin</td><td>dražší, omezená kapacita</td></tr>
<tr><td>Elektrocentrála 2–3 kW</td><td>dům na dny</td><td>výkon, dlouhý provoz</td><td>hluk, palivo, CO, jen venku</td></tr>
<tr><td>FVE s baterií a zálohou</td><td>dům nebo vybrané okruhy</td><td>automatická, nabíjí se sama</td><td>vysoká cena, v zimě málo energie</td></tr>
</tbody>
</table>
<p>Ať zvolíte cokoli, vyzkoušejte zálohu dřív, než ji budete potřebovat – vypněte doma hlavní jistič a sledujte, co funguje. Postup při skutečném výpadku najdete v návodu <a href="/nejde-proud-co-delat">nejde proud – co dělat</a>.</p>`,
    faq: [
      ["Jaký záložní zdroj na plynový kotel?", "Nabíjecí stanice nebo UPS s čistým sinusovým výstupem a výkonem s rezervou nad příkon kotle (obvykle 50–150 W). Kapacita 1 000 Wh vystačí kotli zhruba na několik hodin až den podle provozu. Elektrocentrála musí být invertorová."],
      ["Proč moje fotovoltaika nefunguje při výpadku proudu?", "Síťový střídač se musí při výpadku automaticky odpojit kvůli ochraně proti ostrovnímu provozu, aby nepouštěl proud do vedení, kde pracují technici. Elektřinu při výpadku dodá jen systém s hybridním střídačem, záložní funkcí, přepínačem a ideálně baterií."],
      ["Můžu zapojit elektrocentrálu do zásuvky?", "Ne. Kabel se dvěma vidlicemi je životu nebezpečný a proud může téct zpět do sítě. Spotřebiče zapojte přímo do centrály, nebo nechte elektrikáře nainstalovat přepínač síť – 0 – záložní zdroj."],
      ["Jak dlouho vydrží nabíjecí stanice?", "Vydělte využitelnou kapacitu (asi 80–85 % uvedených Wh) součtem odběrů ve wattech. Stanice 1 000 Wh napájí router, lednici a pár LED žárovek (asi 80 W) zhruba 10 hodin."],
      ["Můžu mít elektrocentrálu v garáži?", "Ne. Spalovací motor produkuje jedovatý oxid uhelnatý bez zápachu, který se v garáži nebo sklepě nahromadí i při otevřených vratech. Centrálu provozujte jen venku, dál od oken a dveří."],
    ],
  },
  en: {
    slug: "backup-power-for-home",
    title: "Backup power for the home: what to choose and how to size it",
    h1: "Backup power for the home: power banks, UPS units, portable power stations, generators and solar with a battery",
    desc: "Choosing home backup power in Czechia: power bank, UPS, portable power station, generator, solar with battery. How to size W and Wh and connect it safely.",
    lead: "A charged power bank is enough for a short outage, but a whole day without power needs more. We compare backup options from a UPS for your router to solar panels with a battery, show how to work out the power and capacity you need, and explain why a generator must never be plugged into a socket.",
    body: `<h2>First decide what you actually need to keep running</h2>
<p>Backing up an entire house is expensive and usually unnecessary. What matters is what must keep working without mains power, and for how long. Typically:</p>
<ul>
<li><strong>communication</strong>: phone, router, radio,</li>
<li><strong>light</strong>: LED torches and a few LED bulbs,</li>
<li><strong>heat</strong>: the electronics and circulation pump of a gas boiler, or of a stove with a back boiler,</li>
<li><strong>cooling</strong>: fridge and freezer,</li>
<li><strong>water</strong>: the pressure pump if you have your own well,</li>
<li><strong>health</strong>: oxygen concentrator, CPAP, home ventilator (see <a href="rada:zdravotnicke-pristroje-vypadek-proudu">medical devices during a power cut</a>).</li>
</ul>
<p>A complete plan for a longer outage, covering water, food, heat and communication, is in <a href="rada:pripravenost-na-blackout">how to prepare for a blackout</a>. Here we focus on electricity only.</p>

<h2>Watts and watt-hours: the two numbers you need</h2>
<p><strong>Power (W)</strong> is how much an appliance draws at a given moment. A backup source must handle the total power of everything running at the same time, including <strong>start-up current</strong>. Fridges, pumps and motors briefly need several times their running power when they start.</p>
<p><strong>Capacity (Wh)</strong> is how much energy the source holds. Running time is simply capacity ÷ load. Allow for losses, though: an inverter producing 230 V typically uses 10–15% of the energy, and a battery is not discharged right down to zero. A sensible rule is to count on 80–85% of the stated capacity.</p>
<p>Power bank capacity is given in mAh at the cell voltage of 3.7 V. To convert: Wh = mAh × 3.7 ÷ 1000. A 20,000 mAh power bank therefore holds about 74 Wh, but because of losses only around two thirds of that reaches your phone.</p>

<h2>How much common appliances use</h2>
<p>The figures are a guide. You will find the exact rating on the appliance label, or you can measure it with an inexpensive plug-in energy meter.</p>
<table>
<thead><tr><th>Appliance</th><th>Typical consumption</th><th>Note</th></tr></thead>
<tbody>
<tr><td>Charging a smartphone</td><td>10–20 Wh per full charge</td><td>a power bank will do</td></tr>
<tr><td>Wi-Fi router (+ fibre modem)</td><td>10–20 W</td><td>about 250–500 Wh over 24 h</td></tr>
<tr><td>LED bulb</td><td>5–10 W</td><td>an old 60 W bulb uses six times more</td></tr>
<tr><td>Laptop</td><td>30–65 W</td><td>runs for hours on its own battery</td></tr>
<tr><td>LED television</td><td>50–150 W</td><td>depends on screen size</td></tr>
<tr><td>Fridge-freezer</td><td>20–60 W on average</td><td>the compressor cycles; hundreds of W at start-up</td></tr>
<tr><td>Gas boiler (electronics and pump)</td><td>50–150 W</td><td>needs a clean sine-wave supply</td></tr>
<tr><td>Well pressure pump</td><td>600–1,200 W</td><td>high start-up current</td></tr>
<tr><td>CPAP</td><td>tens of W</td><td>more with a humidifier</td></tr>
<tr><td>Oxygen concentrator</td><td>hundreds of W</td><td>check the manual</td></tr>
<tr><td>Kettle, electric heater</td><td>1,500–2,200 W</td><td>not suitable for backup power</td></tr>
</tbody>
</table>
<p><strong>Worked example:</strong> a router at 15 W, a fridge averaging 40 W, two LED bulbs at 20 W and phone charging at roughly 5 W come to about 80 W. A power station with 1,000 Wh capacity (about 850 Wh usable) will run that for roughly 10 hours. Its inverter must also cope with the fridge's start-up surge.</p>

<h2>Power banks: the basics for everyone</h2>
<p>Cheap, small and always to hand. For charging a phone, a torch or a small radio during an outage of a few hours, a power bank is enough. Keep it charged: lithium cells slowly discharge on their own, so top it up every few months. For a family, one larger unit (20,000 mAh) or several smaller ones is worthwhile.</p>

<h2>A UPS for your router: keeping the internet on</h2>
<p>A small UPS (uninterruptible power supply) keeps your router and fibre modem running for tens of minutes up to several hours. There are two kinds:</p>
<ul>
<li>A <strong>DC mini UPS</strong> (12 V, sometimes 5 V) powers the router directly without an inverter, so it lasts longer.</li>
<li>A <strong>conventional 230 V UPS</strong> is designed mainly to give a computer time to shut down safely. It is not usually built for many hours of running.</li>
</ul>
<p>Remember that a home UPS backs up only your router. Whether the internet works also depends on whether your provider's street equipment and the mobile masts have backup power. More in <a href="rada:mobilni-sit-pri-blackoutu">mobile networks during a blackout</a>.</p>

<h2>Portable power stations (LiFePO4)</h2>
<p>A battery power station with 230 V, USB and 12 V outputs is the most practical backup for most households: it is silent, produces no fumes and can be used indoors. What to look for:</p>
<ul>
<li><strong>Capacity (Wh)</strong>: 500 Wh for a router and lights; 1,000–2,000 Wh to run a fridge or boiler for longer.</li>
<li><strong>Inverter power (W)</strong> and peak power: it must cover your combined load and start-up surges.</li>
<li><strong>Pure sine wave</strong>: essential for boilers, pumps and sensitive electronics.</li>
<li><strong>Cell chemistry</strong>: LiFePO4 (lithium iron phosphate) is more stable and, according to manufacturers, lasts on the order of thousands of charge cycles, more than ordinary Li-ion cells. It is heavier, though.</li>
<li><strong>UPS or pass-through function</strong>: the station can sit permanently between the socket and an appliance and take over when the power fails. Switchover times vary, so check the specifications.</li>
<li><strong>Charging</strong>: from the mains, a car or a solar panel. In a longer outage, a solar panel is the only way to recharge it.</li>
</ul>
<p>Store the station charged to about half to three quarters (as the manual says) and check it regularly.</p>

<h2>Generators: power for long outages, but with risks</h2>
<p>A petrol or diesel generator supplies kilowatts for days, as long as you have fuel. It suits family houses that need to back up a pump, boiler and freezer. Key points:</p>
<ul>
<li>An <strong>inverter generator</strong> gives a stable voltage suitable for electronics and boilers. Cheap conventional generators may have a less stable voltage and frequency.</li>
<li>Choose the <strong>output</strong> from the total of your appliances plus headroom for start-up; for basic home backup, usually 2–3 kW.</li>
<li>Store <strong>fuel</strong> safely and away from living areas, and work out consumption from the manual. Refuel only when the engine is off and has cooled down.</li>
<li><strong>Maintenance</strong>: start the generator now and then and run it under load, or it will let you down when you need it most.</li>
</ul>

<h2>Carbon monoxide: never run a generator indoors</h2>
<p>Every combustion engine produces <strong>carbon monoxide (CO)</strong>, a poisonous gas with no colour or smell. The Czech Ministry of Health specifically lists a running engine in a garage as a risk. The first symptoms are easy to miss: headache, pressure in the head, dizziness, nausea. High concentrations kill, and a sleeping person may not notice any symptoms at all.</p>
<ul>
<li>Run a generator <strong>outdoors only</strong>, away from windows, doors and vents: never in a garage, cellar, shed or enclosed porch, not even with the doors open.</li>
<li>Fit a <strong>CO detector</strong> in any home with a fireplace, stove or gas appliances.</li>
<li>If you suspect poisoning, ventilate immediately, get people into fresh air (if it is safe to do so) and call <strong>155</strong>. A medical check is needed even if the person seems to recover.</li>
</ul>
<p>Safe lighting, cooking and heating without electricity are covered in <a href="rada:svetlo-vareni-teplo-bez-proudu">light, cooking and heat without power</a>.</p>

<h2>Connecting backup power to the house: a changeover switch, not a socket</h2>
<p>The most common and most dangerous mistake is to "back-feed" the home wiring with a lead that has a plug on both ends, pushed into a socket. Why it can kill:</p>
<ul>
<li>the pins on the free plug are live at full voltage,</li>
<li>if the house is not disconnected from the grid, current flows from the generator back into the line and, through the transformer, can endanger crews working on a network they believe is dead,</li>
<li>when mains power returns, the grid and the generator clash, destroying the generator and creating a fire risk,</li>
<li>a socket circuit is not rated to supply a whole house.</li>
</ul>
<p>The correct solution is a <strong>mains – 0 – backup changeover switch</strong> fitted in the consumer unit by an electrician, plus an inlet socket for the generator. The switch is built so that the house is supplied either from the grid or from the backup, never both. In addition, Section 28(4) of the Czech Energy Act says a customer may operate their own backup source connected to the grid only by agreement with the distributor. The simpler, always-safe alternative is to plug appliances straight into the generator or power station using extension leads.</p>

<h2>Why solar panels do not work during an outage</h2>
<p>Many solar owners are surprised to find themselves in the dark during an outage, even on a sunny day. A standard grid-tied system must switch off automatically when the grid goes down. The inverter manufacturer SMA explains that this is mandatory protection against so-called <strong>islanding</strong>: the system must not feed power into a network where technicians are working, and must not disrupt the controlled restoration of supply.</p>
<p>For solar to keep working during an outage you need:</p>
<ol>
<li>A <strong>hybrid inverter with a backup function</strong> (backup or EPS).</li>
<li>A <strong>switchover device</strong> that disconnects the house from the grid: a manual switch or an automatic backup unit.</li>
<li>A <strong>battery</strong>. Without one, some systems can power a backup circuit directly from the sun during the day, but at night, in winter and under heavy cloud they deliver little or nothing.</li>
</ol>
<p>The scope of backup varies. A basic option powers only a selected socket or circuit (for example a few kilowatts on one phase), while full backup switches over the whole house. When ordering a solar system, ask specifically: "Will my boiler, fridge and lights work during an outage? How does it switch over, and how long does that take?"</p>

<h2>Which option to choose</h2>
<table>
<thead><tr><th>Option</th><th>Enough for</th><th>Pros</th><th>Cons</th></tr></thead>
<tbody>
<tr><td>Power bank</td><td>phones, torch, clock</td><td>cheap, everywhere</td><td>small capacity</td></tr>
<tr><td>UPS for the router</td><td>internet for hours</td><td>automatic, cheap</td><td>one device only</td></tr>
<tr><td>Power station 1–2 kWh</td><td>router, lights, fridge, boiler for hours to a day</td><td>silent, indoor use, no fumes</td><td>pricier, limited capacity</td></tr>
<tr><td>Generator 2–3 kW</td><td>a house for days</td><td>power, long running time</td><td>noise, fuel, CO, outdoors only</td></tr>
<tr><td>Solar with battery and backup</td><td>the house or selected circuits</td><td>automatic, recharges itself</td><td>high cost, little energy in winter</td></tr>
</tbody>
</table>
<p>Whatever you choose, test your backup before you need it: switch off the main breaker at home and see what keeps working. What to do in a real outage is in <a href="/en/power-outage-what-to-do">power outage – what to do</a>.</p>`,
    faq: [
      ["What backup power do I need for a gas boiler?", "A power station or UPS with a pure sine-wave output and power comfortably above the boiler's rating (usually 50–150 W). A 1,000 Wh capacity runs a boiler for several hours to a day depending on use. A generator must be an inverter type."],
      ["Why do my solar panels not work during a power cut?", "A grid-tied inverter must disconnect automatically during an outage (anti-islanding protection) so it does not feed power into lines where technicians are working. Only a system with a hybrid inverter, a backup function, a switchover device and ideally a battery supplies power during an outage."],
      ["Can I plug a generator into a wall socket?", "No. A lead with plugs on both ends can kill, and current can flow back into the grid. Plug appliances directly into the generator, or have an electrician install a mains – 0 – backup changeover switch."],
      ["How long will a portable power station last?", "Divide the usable capacity (about 80–85% of the stated Wh) by the total load in watts. A 1,000 Wh station runs a router, a fridge and a few LED bulbs (about 80 W) for roughly 10 hours."],
      ["Can I run a generator in my garage?", "No. Combustion engines produce poisonous, odourless carbon monoxide, which builds up in a garage or cellar even with the doors open. Run the generator outdoors only, away from windows and doors."],
    ],
  },
};
