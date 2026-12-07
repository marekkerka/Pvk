// Rada: svícení, vaření a topení bez elektřiny bezpečně, oxid uhelnatý – zdroje ověřeny 5. 12. 2026
export default {
  id: "svetlo-vareni-teplo-bez-proudu",
  category: "pripravenost",
  sources: [
    { name: "72h.gov.cz (MV ČR, HZS ČR) – Když vypadne elektrický proud", url: "https://www.72h.gov.cz/cs/bez-elektriny" },
    { name: "72h.gov.cz – Nouzové zásoby na 72 hodin", url: "https://www.72h.gov.cz/cs/nouzove-zasoby" },
    { name: "Ministerstvo zdravotnictví – Intoxikaci oxidem uhelnatým je dobré nepodceňovat", url: "https://mzd.gov.cz/intoxikaci-oxidem-uhelnatym-je-dobre-nepodcenovat/" },
    { name: "HZS Olomouckého kraje – Hlásiče požáru a detekce nebezpečných plynů", url: "https://archiv.hzscr.gov.cz/soubor/hlasice-pozaru-detektory-nebezpecnych-plynu-pdf.aspx" },
    { name: "HZS Kraje Vysočina – Nebezpečí otravy CO", url: "https://archiv.hzscr.gov.cz/soubor/nebezpeci-otravy-co-pdf.aspx" },
    { name: "CDC – Carbon Monoxide Poisoning Basics", url: "https://www.cdc.gov/carbon-monoxide/about/index.html" },
    { name: "ČT24 – Z elektrocentrály se v bytovém domě v Kunovicích šířil oxid uhelnatý", url: "https://ct24.ceskatelevize.cz/regiony/3544300-z-elektrocentraly-se-v-bytovem-dome-v-kunovicich-siril-oxid-uhelnaty-v-nemocnici" },
  ],
  cs: {
    slug: "sviceni-vareni-topeni-bez-elektriny",
    title: "Svícení, vaření a topení bez elektřiny: jak na to bezpečně",
    h1: "Svícení, vaření a topení bez elektřiny bezpečně: svíčky, plynové vařiče a oxid uhelnatý",
    desc: "Jak bezpečně svítit, vařit a zahřát byt při výpadku proudu: svíčky a požáry, vařiče jen venku, příznaky otravy oxidem uhelnatým, detektor CO, elektrocentrála.",
    lead: "Při výpadku proudu nehrozí největší nebezpečí ze tmy nebo zimy, ale z improvizace: ze svíček bez dozoru, z grilu v kuchyni a z elektrocentrály ve sklepě. Jak si posvítit, uvařit a udržet teplo tak, aby výpadek neskončil požárem nebo otravou.",
    body: `<h2>Proč je improvizace nebezpečnější než tma</h2>
<p>Když nejde proud, lidé sahají po tom, co mají po ruce: svíčkách, kempingových vařičích, grilech, petrolejových lampách, plynových topidlech nebo půjčené elektrocentrále. Všechno, co hoří, spotřebovává kyslík a v uzavřené místnosti může vytvářet <strong>oxid uhelnatý (CO)</strong> – jedovatý plyn bez barvy a zápachu. Ministerstvo zdravotnictví upozorňuje, že otrava CO bývá zpočátku nenápadná, a proto zákeřná.</p>
<p>Jak vážné to může být, ukazuje případ z listopadu 2022 z Kunovic na Uherskohradišťsku. Podle ČT24 si obyvatelé bytového domu, kterým byla přerušena dodávka elektřiny, pořídili elektrocentrálu. Zplodiny pronikly do celého domu, příznaky otravy mělo asi 20 lidí a 12 z nich skončilo v nemocnici.</p>

<h2>Svícení: svítilny místo svíček</h2>
<p>Ministerstvo vnitra a hasiči v rámci kampaně 72 hodin doporučují mít doma <strong>rádio a svítilnu na baterie</strong> a náhradní baterie. Svítilna je bezpečná, nespotřebovává kyslík a dá se nechat svítit i v dětském pokoji.</p>
<ul>
<li><strong>Čelovka</strong> nechává volné ruce na vaření, péči o děti nebo chůzi po schodech.</li>
<li><strong>Kempingová LED lampa</strong> osvětlí celou místnost a s několika sadami baterií vydrží svítit celé večery.</li>
<li><strong>Powerbanka s USB lampičkou</strong> poslouží i k nabíjení telefonu; počítejte s tím, že tím spotřebujete energii, kterou byste mohli potřebovat na telefon.</li>
<li>Baterie skladujte mimo přístroj a jednou za půl roku zkontrolujte. Alkalické baterie lépe snášejí dlouhé skladování.</li>
</ul>
<h3>Když už svíčky, tak bezpečně</h3>
<p>Hasiči opakují stejné zásady každý advent a platí i při výpadku proudu:</p>
<ul>
<li><strong>Nikdy nenechávejte svíčku hořet bez dozoru</strong>, ani při odchodu do vedlejší místnosti. Před spaním ji zhasněte.</li>
<li>Postavte ji na <strong>stabilní nehořlavou podložku</strong> (talíř, svícen, sklenici) a pečlivě volte místo – daleko od záclon, závěsů, knih, papírů a dek.</li>
<li>Mimo dosah dětí a domácích zvířat, kde ji nikdo nepřevrhne.</li>
<li>Nepoužívejte svíčky v místnosti, kde spíte, a nesvěťte si jimi při hledání věcí ve skříni nebo ve sklepě.</li>
<li>Mějte po ruce hasicí přístroj nebo hasicí deku – oba patří podle webu 72h.gov.cz do domácích nouzových zásob – a hlásič kouře s funkční baterií.</li>
</ul>
<p>Petrolejové lampy a lampy na lihové palivo jsou při neopatrné manipulaci ještě rizikovější než svíčky: palivo se snadno vylije a vznítí a spaliny jdou do místnosti. Pokud je používáte, plňte je venku a za studena a místnost větrejte.</p>

<h2>Vaření bez elektřiny</h2>
<p>Nejbezpečnější je mít zásobu jídla, které <strong>vaření nepotřebuje</strong>. Příručka 72 hodin radí, že kuskus, instantní kaše, ovesné vločky a podobné potraviny stačí zalít studenou vodou a počkat, až změknou. Konzervy se dají jíst i studené.</p>
<p>Pokud potřebujete vařit, platí podle MV a HZS: <strong>jídlo připravujte venku na kempingovém vařiči nebo grilu a s ohněm zacházejte opatrně.</strong></p>
<ul>
<li><strong>Kempingový vařič na plynové kartuše</strong> používejte venku – na balkoně, terase, na dvoře. Americké CDC výslovně varuje: přenosný plynový vařič nikdy nepoužívejte uvnitř. Většina kartušových vařičů je určena jen pro venkovní použití; řiďte se návodem.</li>
<li><strong>Gril na dřevěné uhlí</strong> nikdy uvnitř, ani v garáži nebo na zaskleném balkoně. Žhavé uhlí produkuje velké množství CO i dlouho poté, co přestane hořet plamenem. Ministerstvo zdravotnictví uvádí grilování na dřevěném uhlí v interiéru mezi typickými zdroji otrav.</li>
<li><strong>Kartuše</strong> neskladujte v teple, u topení ani na slunci a vyměňujte je venku, daleko od otevřeného ohně.</li>
<li><strong>Plynový sporák</strong> na zemní plyn může fungovat, pokud dodávka plynu pokračuje; elektrické zapalování nefunguje, zapalte hořák sirkou. Při vaření větrejte. <strong>Plynovou troubou ani sporákem nikdy netopte</strong> – to výslovně nedoporučuje Ministerstvo zdravotnictví i CDC.</li>
</ul>
<p>Vaření na otevřeném ohni zabere víc času, vody i paliva. Jednoduchá teplá jídla (polévka z prášku, ohřátá konzerva, čaj) vystačí. Vodu na vaření počítejte do zásob – viz článek <a href="rada:zasoba-pitne-vody">Zásoba pitné vody doma</a>.</p>

<h2>Oxid uhelnatý: jak ho poznat a co dělat</h2>
<p>CO vzniká při <strong>nedokonalém spalování</strong> jakéhokoli paliva – uhlí, dřeva, zemního plynu, propan-butanu, benzinu i nafty. Nejčastěji ze špatně seřízených nebo neudržovaných kotlů, karem, kamen a krbů, z ucpaného nebo netěsného komína, z grilů a vařičů v uzavřeném prostoru a z motorů (auto v garáži, elektrocentrála).</p>
<h3>Příznaky otravy</h3>
<p>Podle Ministerstva zdravotnictví a HZS:</p>
<ul>
<li><strong>Lehká otrava:</strong> bolest hlavy a bušení ve spáncích, tlak na hrudi, závratě, nevolnost nebo zvracení. Lidé s nemocným srdcem mohou cítit bolest na hrudi už při nízkých koncentracích.</li>
<li><strong>Vyšší koncentrace:</strong> poruchy vidění a koordinace, silné bolesti hlavy, zmatené chování, zrychlený dech a tep.</li>
<li><strong>Těžká otrava:</strong> mdloby, slabost, chování podobné opilosti, dezorientace až bezvědomí, typicky třešňově až cihlově červená barva kůže.</li>
</ul>
<p>Příznaky se snadno spletou s chřipkou nebo únavou. Podezřelé je, když se potíže objeví u více lidí najednou (i u domácích zvířat), zhoršují se doma a zlepšují venku. CDC upozorňuje, že spící nebo opilý člověk může zemřít dřív, než si příznaků všimne. Nejvíce ohrožené jsou děti, senioři, těhotné a lidé s nemocí srdce nebo plic.</p>
<h3>Co dělat při podezření na otravu nebo při poplachu detektoru</h3>
<ol>
<li><strong>Okamžitě otevřete okna a dveře a odejděte na čerstvý vzduch.</strong> Postiženého vyneste nebo vyveďte, pokud tím neohrozíte sebe.</li>
<li><strong>Volejte 155 nebo 112</strong>, při podezření na únik plynu nebo požár 150.</li>
<li>Pokud postižený nedýchá, zahajte resuscitaci (stlačování hrudníku 100–120krát za minutu) a pokračujte do příjezdu záchranky.</li>
<li>I když se postižený zdá v pořádku, musí k lékaři. Podle Ministerstva zdravotnictví může později znovu upadnout do bezvědomí.</li>
<li>Do bytu se nevracejte, dokud ho hasiči nebo technik neprověří a zdroj CO není odstraněn.</li>
</ol>
<h3>Detektor oxidu uhelnatého</h3>
<p>Web 72h.gov.cz doporučuje do domácích zásob <strong>autonomní hlásiče kouře a detektory plynů</strong> (oxid uhelnatý, propan-butan). Pár set korun může zachránit život, protože CO neucítíte. Brožura HZS Olomouckého kraje radí:</p>
<ul>
<li>Detektor CO umístěte do <strong>každé místnosti se spotřebičem, který spaluje palivo</strong> (kotel, karma, kamna, krb); podle CDC také do blízkosti míst, kde se spí.</li>
<li>Pokud je místnost rozdělená, patří detektor do stejné části jako možný zdroj CO; u šikmého stropu na vyšší stranu.</li>
<li>Neumisťujte ho za nábytek, k větrání ani těsně ke spotřebiči. Řiďte se návodem výrobce.</li>
<li>Při výpadku proudu fungují jen detektory na baterie nebo se záložní baterií. Baterie pravidelně kontrolujte a detektor vyměňte podle návodu, CDC uvádí orientačně po pěti letech.</li>
</ul>
<p>Detektor nenahrazuje pravidelný servis plynových spotřebičů a kontrolu komína. Hlavní příčinou otrav je podle HZS opomenutý servis plynového kotle; varovné znaky jsou žlutý plamen místo modrého, orosení studených ploch (zrcadel) krátce po zapnutí spotřebiče a stopy sazí kolem kotle.</p>

<h2>Elektrocentrála: nikdy uvnitř</h2>
<p>Elektrocentrála se spalovacím motorem vyrábí výfukové plyny s vysokým obsahem CO. CDC doporučuje:</p>
<ul>
<li>Provozovat ji <strong>jen venku, víc než 6 metrů (20 stop) od oken, dveří a větracích otvorů</strong>, s výfukem směřujícím od domu.</li>
<li><strong>Nikdy v bytě, sklepě, garáži, kůlně ani na chodbě – ani při otevřených dveřích a oknech.</strong></li>
<li>Mít v domě detektor CO na baterie.</li>
</ul>
<p>K domovní elektroinstalaci smí být elektrocentrála připojena jen přes přepínač, který instaluje elektrikář a který spolehlivě odpojí dům od distribuční sítě. Jinak může proud téct zpět do vedení a ohrozit montéry, kteří poruchu opravují. Tiché a bezpečné alternativy (nabíjecí stanice, powerbanky) a správné připojení popisuje článek <a href="rada:zalozni-zdroje-elektriny">Záložní zdroje elektřiny pro domácnost</a>.</p>

<h2>Topení bez proudu: krb, kamna a plynová topidla</h2>
<p>Při výpadku proudu se zastaví i většina ústředního topení: plynové kotle potřebují elektřinu pro řízení a čerpadlo, stejně jako oběhová čerpadla v domech na dálkové teplo. Co dělat, když netopí kvůli poruše v teplárně, popisuje návod <a href="/netopi-teplo-co-delat">Netopí teplo – co dělat</a>.</p>
<ul>
<li><strong>Krb a kamna na tuhá paliva</strong> fungují i bez proudu, pokud je komín v pořádku. Používejte jen ta, která mají platnou kontrolu spalinové cesty od kominíka. Topte suchým dřevem, ne odpadky, a <strong>neuzavírejte kouřovou klapku, dokud v topeništi žhne žár</strong> – zplodiny by šly do místnosti.</li>
<li><strong>Přenosná plynová topidla</strong> na propan-butan používejte jen ta, která výrobce určil do interiéru, s pojistkou proti zhasnutí plamene, a místnost pravidelně větrejte. Propan-butan je těžší než vzduch a hromadí se u podlahy; lahve neskladujte ve sklepě.</li>
<li><strong>Nikdy netopte</strong> plynovou troubou, grilem, kempingovým vařičem ani elektrocentrálou v místnosti. CDC varuje i před bezplamennými chemickými ohřívači v interiéru.</li>
</ul>

<h2>Jak zahřát byt a sebe, když netopí nic</h2>
<p>Příručka 72 hodin doporučuje:</p>
<ul>
<li>Teplo udržovat <strong>jen v jedné místnosti</strong>, ostatní používat co nejméně a zavřít do nich dveře. Otvory utěsnit, okna zakrýt závěsy nebo dekami.</li>
<li>Na podlahu položit několik vrstev koberců nebo přikrývek.</li>
<li>Obléct se do teplého prodyšného oblečení ve více vrstvách, nezapomenout na čepici a ponožky.</li>
<li>Trávit čas i spát všichni v jedné místnosti, postele přesunout na nejteplejší místo a použít všechny přikrývky a deky.</li>
<li>Jíst pravidelně a dostatečně odpočívat.</li>
<li>Nepít alkohol – zahřeje jen krátce a zhoršuje úsudek.</li>
</ul>
<p>Pomůže teplý nápoj z termosky, termofor s horkou vodou (pokud ji máte čím ohřát venku) a spacák. Hlídejte hlavně malé děti a seniory, kteří chlad snášejí hůř a nemusí si stěžovat. Pokud je v bytě nebezpečná zima a výpadek se protahuje, zjistěte od obce, zda nezřídila vytápěné místo, nebo se přesuňte k příbuzným.</p>

<h2>Kontrolní seznam: světlo, vaření a teplo</h2>
<ul>
<li>Svítilna nebo čelovka pro každého člena domácnosti, náhradní baterie</li>
<li>Rádio na baterie</li>
<li>Kempingový vařič, kartuše a zápalky – pro použití venku</li>
<li>Jídlo, které není třeba vařit, a termoska</li>
<li>Teplé oblečení, čepice, spacáky a deky</li>
<li>Hlásič kouře a detektor CO na baterie</li>
<li>Hasicí přístroj nebo hasicí deka</li>
</ul>
<p>Celý domácí plán na dlouhý výpadek elektřiny, včetně vody, hotovosti a domluvy s rodinou, najdete v článku <a href="rada:pripravenost-na-blackout">Jak se připravit na blackout</a>.</p>`,
    faq: [
      ["Můžu při výpadku proudu vařit na plynovém vařiči v bytě?", "Kempingový vařič na kartuše patří ven, protože při spalování vzniká jedovatý oxid uhelnatý. MV a HZS doporučují vařit venku na vařiči nebo grilu; plynový sporák v kuchyni lze zapálit sirkou, ale vždy větrejte a nikdy jím netopte."],
      ["Jaké jsou příznaky otravy oxidem uhelnatým?", "Bolest hlavy, závratě, nevolnost, tlak na hrudi, zmatenost, později mdloby a bezvědomí. Při podezření okamžitě vyvětrejte, odejděte na čerstvý vzduch a volejte 155 nebo 112."],
      ["Kam umístit detektor oxidu uhelnatého?", "Do každé místnosti se spotřebičem, který spaluje palivo, a do blízkosti ložnic; ne za nábytek, k větrání ani těsně ke spotřebiči. Při výpadku proudu funguje jen detektor na baterie."],
      ["Můžu pustit elektrocentrálu v garáži nebo ve sklepě?", "Ne. Elektrocentrála musí běžet jen venku, podle CDC víc než 6 metrů od oken, dveří a větracích otvorů. V uzavřeném prostoru hrozí smrtelná otrava oxidem uhelnatým i při otevřených dveřích."],
      ["Jak se zahřát, když nejde proud a netopí topení?", "Topte nebo se zdržujte jen v jedné místnosti, zavřete dveře, zakryjte okna, oblékněte se do vrstev a spěte všichni v jedné místnosti pod přikrývkami. Alkohol nepijte, zahřeje jen krátce."],
    ],
  },
  en: {
    slug: "lighting-cooking-heating-without-power",
    title: "Lighting, cooking and heating without power: stay safe",
    h1: "Lighting, cooking and heating safely without electricity: candles, gas stoves and carbon monoxide",
    desc: "How to light, cook and keep warm safely in a power cut: candles and fire, gas stoves outdoors only, carbon monoxide symptoms, CO alarms and generators.",
    lead: "In a power cut the biggest danger is not darkness or cold but improvisation: candles left unattended, a barbecue in the kitchen and a generator in the cellar. How to light, cook and keep warm without the outage ending in a fire or poisoning.",
    body: `<h2>Why improvising is more dangerous than the dark</h2>
<p>When the power goes, people reach for whatever is at hand: candles, camping stoves, barbecues, paraffin lamps, gas heaters or a borrowed generator. Anything that burns uses oxygen, and in a closed room it can produce <strong>carbon monoxide (CO)</strong>, a poisonous gas with no colour or smell. The Czech Ministry of Health warns that CO poisoning is often subtle at first, which is what makes it so treacherous.</p>
<p>A case from Kunovice in the Uherské Hradiště area in November 2022 shows how serious it can be. According to ČT24 (Czech Television news), residents of a block of flats whose electricity had been cut off bought a generator. The fumes spread through the whole building; about 20 people had symptoms of poisoning and 12 of them ended up in hospital.</p>

<h2>Lighting: torches instead of candles</h2>
<p>The Czech Ministry of the Interior and fire service recommend, as part of the 72 Hours campaign, keeping a <strong>battery radio and torch</strong> at home with spare batteries. A torch is safe, uses no oxygen and can be left on even in a child's room.</p>
<ul>
<li><strong>A head torch</strong> leaves your hands free for cooking, caring for children or using the stairs.</li>
<li><strong>A camping LED lantern</strong> lights a whole room and, with a few sets of batteries, lasts for whole evenings.</li>
<li><strong>A power bank with a USB lamp</strong> can also charge your phone; remember that light uses energy you may need for the phone.</li>
<li>Store batteries outside the device and check them every six months. Alkaline batteries cope better with long storage.</li>
</ul>
<h3>If you do use candles, use them safely</h3>
<p>Firefighters repeat the same rules every Advent, and they apply in a power cut too:</p>
<ul>
<li><strong>Never leave a candle burning unattended</strong>, not even while you go to the next room. Put it out before you sleep.</li>
<li>Stand it on a <strong>stable, non-flammable base</strong> (plate, candlestick, glass) and choose the spot carefully, away from net curtains, curtains, books, paper and blankets.</li>
<li>Keep it out of reach of children and pets, where nobody can knock it over.</li>
<li>Do not use candles in the room where you sleep, and do not use them to look for things in a wardrobe or cellar.</li>
<li>Keep a fire extinguisher or fire blanket handy (both are on the 72h.gov.cz home supply list) and a smoke alarm with a working battery.</li>
</ul>
<p>Paraffin and spirit lamps are even riskier than candles if handled carelessly: the fuel spills and ignites easily, and the fumes go into the room. If you use them, fill them outdoors and when cold, and ventilate the room.</p>

<h2>Cooking without electricity</h2>
<p>The safest option is a stock of food that <strong>needs no cooking</strong>. The 72 Hours handbook notes that couscous, instant porridge, oat flakes and similar foods only need cold water and a little time to soften. Tinned food can be eaten cold.</p>
<p>If you need to cook, the ministry and fire service say: <strong>cook outdoors on a camping stove or barbecue, and handle fire with care.</strong></p>
<ul>
<li><strong>A gas-cartridge camping stove</strong> belongs outdoors: on a balcony, terrace or in the yard. The US CDC is explicit: never use a portable gas camp stove indoors. Most cartridge stoves are designed for outdoor use only; follow the instructions.</li>
<li><strong>A charcoal barbecue</strong> must never be used indoors, not even in a garage or on a glazed balcony. Glowing charcoal produces large amounts of CO long after the flames die down. The Czech Ministry of Health lists indoor charcoal grilling among typical causes of poisoning.</li>
<li><strong>Gas cartridges</strong> should not be stored somewhere warm, near a radiator or in the sun, and should be changed outdoors, away from open flame.</li>
<li><strong>A mains gas hob</strong> may still work if the gas supply continues; electric ignition will not, so light the burner with a match. Ventilate while cooking. <strong>Never heat a room with a gas oven or hob</strong>; both the Czech Ministry of Health and the CDC warn against it.</li>
</ul>
<p>Cooking over an open flame takes more time, water and fuel. Simple hot meals (instant soup, a heated tin, tea) are enough. Include water for cooking in your stock; see <a href="rada:zasoba-pitne-vody">Storing drinking water at home</a>.</p>

<h2>Carbon monoxide: how to recognise it and what to do</h2>
<p>CO is produced by <strong>incomplete combustion</strong> of any fuel: coal, wood, natural gas, LPG, petrol and diesel. The usual sources are badly adjusted or poorly maintained boilers, gas water heaters (<em>karma</em>), stoves and fireplaces, a blocked or leaking chimney, barbecues and stoves in enclosed spaces, and engines (a car in a garage, a generator).</p>
<h3>Symptoms of poisoning</h3>
<p>According to the Czech Ministry of Health and fire service:</p>
<ul>
<li><strong>Mild poisoning:</strong> headache and throbbing temples, chest tightness, dizziness, nausea or vomiting. People with heart disease may feel chest pain even at low concentrations.</li>
<li><strong>Higher concentrations:</strong> problems with vision and coordination, severe headache, confused behaviour, rapid breathing and pulse.</li>
<li><strong>Severe poisoning:</strong> fainting, weakness, behaviour resembling drunkenness, disorientation and unconsciousness, often with cherry-red skin.</li>
</ul>
<p>The symptoms are easily mistaken for flu or tiredness. Be suspicious when several people (or pets) feel unwell at once, and when symptoms get worse at home and better outside. The CDC warns that a sleeping or drunk person can die before noticing any symptoms. Children, older people, pregnant women and people with heart or lung disease are most at risk.</p>
<h3>What to do if you suspect poisoning or an alarm goes off</h3>
<ol>
<li><strong>Open windows and doors immediately and get into fresh air.</strong> Help or carry out anyone affected, as long as you do not put yourself at risk.</li>
<li><strong>Call 155 or 112</strong>, or 150 if you suspect a gas leak or fire.</li>
<li>If the person is not breathing, start CPR (chest compressions 100 to 120 times a minute) and continue until the ambulance arrives.</li>
<li>Even if the person seems fine, they must see a doctor. According to the Ministry of Health they can lose consciousness again later.</li>
<li>Do not go back inside until firefighters or a technician have checked the home and the CO source has been dealt with.</li>
</ol>
<h3>Carbon monoxide alarm</h3>
<p>72h.gov.cz recommends <strong>stand-alone smoke alarms and gas detectors</strong> (carbon monoxide, LPG) as part of your home supply. A few hundred crowns can save a life, because you cannot smell CO. A brochure from the Olomouc regional fire service advises:</p>
<ul>
<li>Fit a CO alarm in <strong>every room with an appliance that burns fuel</strong> (boiler, gas water heater, stove, fireplace); the CDC also recommends one near every sleeping area.</li>
<li>If the room is divided, the alarm belongs in the same part as the possible CO source; under a sloping ceiling, on the higher side.</li>
<li>Do not place it behind furniture, next to a vent or right next to the appliance. Follow the manufacturer's instructions.</li>
<li>During a power cut only battery or battery-backup alarms work. Check the batteries regularly and replace the alarm as the manual says; the CDC suggests roughly every five years.</li>
</ul>
<p>An alarm does not replace regular servicing of gas appliances and chimney inspections. According to the fire service, the main cause of poisoning is a neglected gas boiler service. Warning signs are a yellow rather than blue flame, condensation on cold surfaces (mirrors) shortly after the appliance is switched on, and soot marks around the boiler.</p>

<h2>Generators: never indoors</h2>
<p>A petrol or diesel generator produces exhaust with a high CO content. The CDC advises:</p>
<ul>
<li>Run it <strong>only outdoors, more than 6 metres (20 feet) from windows, doors and vents</strong>, with the exhaust pointing away from the house.</li>
<li><strong>Never in a flat, cellar, garage, shed or hallway, even with doors and windows open.</strong></li>
<li>Have a battery-powered CO alarm in the house.</li>
</ul>
<p>A generator may only be connected to a building's wiring through a changeover switch installed by an electrician that reliably isolates the house from the distribution grid. Otherwise electricity can flow back into the lines and endanger the crews repairing the fault. Quiet and safe alternatives (portable power stations, power banks) and correct connection are covered in <a href="rada:zalozni-zdroje-elektriny">Backup power for the home</a>.</p>

<h2>Heating without power: fireplaces, stoves and gas heaters</h2>
<p>In a power cut most central heating stops too: gas boilers need electricity for their controls and pump, as do circulation pumps in buildings on district heating. What to do when the heating fails because of a fault at the heating plant is covered in <a href="/en/no-heating-what-to-do">No heating: what to do</a>.</p>
<ul>
<li><strong>Fireplaces and solid-fuel stoves</strong> work without power if the chimney is in good order. Use only those whose flue has a valid inspection by a chimney sweep (<em>kominík</em>). Burn dry wood, not rubbish, and <strong>do not close the damper while embers are still glowing</strong>, or the fumes will enter the room.</li>
<li><strong>Portable LPG heaters</strong>: use only models the manufacturer designates for indoor use, with a flame-failure safety device, and ventilate the room regularly. LPG is heavier than air and collects near the floor; do not store cylinders in a cellar.</li>
<li><strong>Never heat a room</strong> with a gas oven, barbecue, camping stove or generator. The CDC also warns against flameless chemical heaters indoors.</li>
</ul>

<h2>How to keep the flat, and yourself, warm when nothing heats</h2>
<p>The 72 Hours handbook recommends:</p>
<ul>
<li>Keeping warmth <strong>in one room only</strong>, using the others as little as possible and closing their doors. Seal gaps and cover windows with curtains or blankets.</li>
<li>Laying several layers of rugs or blankets on the floor.</li>
<li>Wearing warm, breathable clothes in several layers, plus a hat and socks.</li>
<li>Spending time and sleeping together in one room, moving beds to the warmest spot and using every blanket you have.</li>
<li>Eating regularly and getting enough rest.</li>
<li>Avoiding alcohol: it warms you only briefly and impairs judgement.</li>
</ul>
<p>A hot drink from a vacuum flask, a hot-water bottle (if you can heat water outdoors) and a sleeping bag all help. Keep an eye on small children and older people, who tolerate cold less well and may not complain. If the flat becomes dangerously cold and the outage drags on, ask the municipality whether it has opened a heated shelter, or move to relatives.</p>

<h2>Checklist: light, cooking and warmth</h2>
<ul>
<li>A torch or head torch for each member of the household, spare batteries</li>
<li>A battery radio</li>
<li>A camping stove, cartridges and matches, for outdoor use</li>
<li>Food that needs no cooking, and a vacuum flask</li>
<li>Warm clothes, hats, sleeping bags and blankets</li>
<li>A battery smoke alarm and CO alarm</li>
<li>A fire extinguisher or fire blanket</li>
</ul>
<p>The full household plan for a long power cut, including water, cash and family arrangements, is in <a href="rada:pripravenost-na-blackout">How to prepare for a blackout</a>.</p>`,
    faq: [
      ["Can I use a gas camping stove indoors during a power cut?", "No. A cartridge camping stove belongs outdoors because burning gas produces poisonous carbon monoxide. The Czech Ministry of the Interior and fire service advise cooking outdoors; a mains gas hob can be lit with a match, but always ventilate and never use it to heat the room."],
      ["What are the symptoms of carbon monoxide poisoning?", "Headache, dizziness, nausea, chest tightness and confusion, later fainting and unconsciousness. If you suspect it, ventilate immediately, get into fresh air and call 155 or 112 in Czechia."],
      ["Where should I put a carbon monoxide alarm?", "In every room with a fuel-burning appliance and near bedrooms; not behind furniture, next to a vent or right next to the appliance. During a power cut only a battery-powered alarm works."],
      ["Can I run a generator in the garage or cellar?", "No. A generator must run outdoors only, according to the CDC more than 6 metres from windows, doors and vents. In an enclosed space there is a risk of fatal carbon monoxide poisoning even with the doors open."],
      ["How do I keep warm when the power and heating are off?", "Stay in one room, close the doors, cover the windows, dress in layers and have everyone sleep in the same room under blankets. Avoid alcohol, which only warms you briefly."],
    ],
  },
};
