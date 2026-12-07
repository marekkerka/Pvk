// Rada: zásoba pitné vody doma – zdroje ověřeny 5. 12. 2026
export default {
  id: "zasoba-pitne-vody",
  category: "pripravenost",
  sources: [
    { name: "72h.gov.cz (MV ČR, HZS ČR) – Voda", url: "https://www.72h.gov.cz/cs/voda" },
    { name: "72h.gov.cz – Nouzové zásoby na 72 hodin", url: "https://www.72h.gov.cz/cs/nouzove-zasoby" },
    { name: "SZÚ – Informace pro veřejnost: převařování pitné vody", url: "https://szu.gov.cz/wp-content/uploads/2023/02/prevarovani_vody_verejnost.pdf" },
    { name: "Sphere Handbook – Water supply standard 1: access and water quantity", url: "https://sphereprototype.conted.ox.ac.uk/standards/watersupply/accessAndWaterQuantity.html" },
    { name: "Ready.gov (FEMA) – Water", url: "https://www.ready.gov/water" },
  ],
  cs: {
    slug: "zasoba-pitne-vody-doma",
    title: "Zásoba pitné vody doma: kolik litrů na osobu a jak skladovat",
    h1: "Zásoba pitné vody doma: kolik litrů na osobu a den, jak ji skladovat a obměňovat",
    desc: "Kolik vody mít doma na 3 dny, balená vs. stočená z kohoutku, jak ji skladovat a obměňovat, kdy vodu převařit, voda pro zvířata a kdy pomůže cisterna.",
    lead: "Na pití stačí dospělému v nouzi 2 litry denně, s vařením a hygienou je to ale 10 až 15 litrů. Jak zásobu spočítat, kde a jak dlouho ji skladovat, kdy vodu převařit a na co nezapomenout.",
    body: `<h2>Kolik vody potřebuje člověk na den</h2>
<p>Doporučení Ministerstva vnitra a HZS ČR na webu 72h.gov.cz rozlišují dvě čísla. <strong>Na pití vystačí dospělému nouzově 2 litry vody denně.</strong> Když se přičte voda na vaření a osobní hygienu, celková spotřeba dosahuje <strong>10 až 15 litrů na osobu a den</strong>.</p>
<p>Podobně počítá mezinárodní humanitární standard Sphere, podle kterého se plánují dodávky vody při katastrofách:</p>
<table>
<thead><tr><th>Účel</th><th>Litrů na osobu a den</th><th>Na čem závisí</th></tr></thead>
<tbody>
<tr><td>Pití a voda v jídle</td><td>2,5–3</td><td>teplota, tělesná námaha, zdravotní stav</td></tr>
<tr><td>Základní hygiena</td><td>2–6</td><td>zvyklosti</td></tr>
<tr><td>Základní vaření</td><td>3–6</td><td>druh jídla</td></tr>
<tr><td><strong>Celkem</strong></td><td><strong>7,5–15</strong></td><td></td></tr>
</tbody>
</table>
<p>V horku spotřeba roste; americká agentura FEMA upozorňuje, že se může i zdvojnásobit. Rezervu přidejte také pro kojící ženy, nemocné s horečkou nebo průjmem a pro lidi, kteří fyzicky pracují.</p>

<h2>Kolik vody mít doma: výpočet na 3 dny</h2>
<p>Kampaň 72 hodin počítá s tím, že domácnost zvládne tři dny bez vnější pomoci. Pro zásobu je praktické oddělit vodu na pití, kterou je dobré mít balenou, od vody na mytí a splachování, kterou lze v případě varování napustit do nádob.</p>
<table>
<thead><tr><th>Domácnost</th><th>Pitná voda na 3 dny (2 l/den)</th><th>Celkem s vařením a hygienou (10–15 l/den)</th></tr></thead>
<tbody>
<tr><td>1 dospělý</td><td>6 l</td><td>30–45 l</td></tr>
<tr><td>2 dospělí</td><td>12 l</td><td>60–90 l</td></tr>
<tr><td>2 dospělí a 2 děti</td><td>24 l</td><td>120–180 l</td></tr>
</tbody>
</table>
<p>Celých 180 litrů ve skříni mít nemusíte. Rozumné minimum je <strong>balená voda na pití na tři dny</strong> a k tomu prázdné, čisté kanystry na vodu z cisterny. Pokud o odstávce víte předem, napustíte si vodu na hygienu a splachování do kbelíků, hrnců nebo vany. Několik šestibalení lahví se podle MV vejde i do malého bytu, třeba pod postel nebo do skříně.</p>
<p>Zásobu nemusíte pořídit najednou. Stačí při každém nákupu přidat jedno balení vody navíc, dokud nedosáhnete cílového množství, a pak lahve jen průběžně obměňovat. Pokud máte doma bojler, chalupu se studnou nebo bydlíte v domě s vlastním čerpadlem, zjistěte předem, kde je hlavní uzávěr vody a jak se v nouzi dostanete k vodě, která v systému zůstala. Zásobu přepočítejte, když se rodina rozroste, přibude zvíře nebo se k vám nastěhuje někdo, kdo potřebuje víc péče.</p>

<h2>Balená, nebo vlastní stočená voda?</h2>
<h3>Balená voda</h3>
<ul>
<li>Je uzavřená výrobcem a vydrží nejdéle. Řiďte se datem minimální trvanlivosti na obalu a skladujte ji v původním neotevřeném balení.</li>
<li>Pro přípravu kojenecké stravy vybírejte vodu, která je na etiketě označena jako vhodná pro kojence, nebo vodu převařte.</li>
<li>Minerální vody s vysokým obsahem minerálních látek nejsou vhodné jako jediný zdroj pití na několik dní, zvlášť pro děti. Pro zásobu volte pramenitou nebo kojeneckou vodu.</li>
</ul>
<h3>Voda z vodovodu, kterou si napustíte sami</h3>
<ul>
<li>Pitná voda z veřejného vodovodu musí podle Státního zdravotního ústavu (SZÚ) splňovat přísné požadavky a je mikrobiálně nezávadná. Do čisté uzavřené nádoby ji klidně napusťte.</li>
<li>Používejte nádoby určené pro potraviny (symbol sklenice a vidličky), nikdy kanystry od chemikálií, oleje nebo pohonných hmot.</li>
<li>Nádobu předem umyjte saponátem, důkladně vypláchněte a naplňte až těsně pod víčko.</li>
<li>Na nádobu napište datum. Vodu, kterou jste si stočili sami, <strong>vyměňte zhruba každých šest měsíců</strong> (doporučení FEMA); staré vodě se nic nestane, když s ní zalijete květiny nebo ji použijete na úklid.</li>
</ul>

<h2>Kde a jak vodu skladovat</h2>
<ul>
<li><strong>V chladu a ve tmě.</strong> Přímé slunce a teplo zhoršují kvalitu vody i plastu.</li>
<li><strong>Mimo chemikálie.</strong> Neskladujte vodu vedle barev, ředidel, benzinu nebo čisticích prostředků.</li>
<li><strong>Uzavřenou.</strong> Otevřenou lahev spotřebujte do pár dní; z nádob nepijte přímo, ale nalévejte do hrnku.</li>
<li><strong>Rozdělenou.</strong> Menší lahve (1,5 l) se lépe přenášejí a otevřená lahev se nestihne zkazit.</li>
<li><strong>Obměňovanou.</strong> Balenou vodu pijte průběžně a nahrazujte novou, nejstarší lahve vždy dopředu.</li>
</ul>

<h2>Tip: zmražené lahve pomohou dvakrát</h2>
<p>Web 72h.gov.cz doporučuje uchovat část zásoby zmraženou v plastových lahvích. Při výpadku proudu pomáhají chladit lednici a postupně z nich roztaje pitná voda. Lahve neplňte až po okraj, aby po zmrznutí nepraskly. Co dalšího pomáhá potravinám při výpadku, popisuje článek <a href="rada:lednice-mrazak-vypadek">Lednice a mrazák při výpadku proudu</a>.</p>

<h2>Kdy vodu převařit a jak to udělat správně</h2>
<p>Vodu z vodovodu není za běžného provozu třeba převařovat. Převaření je nutné, když to <strong>nařídí nebo doporučí provozovatel vodovodu či krajská hygienická stanice</strong>, nebo když nevíte, odkud voda je (studna, potok, neoznačená nádrž). Postup podle SZÚ:</p>
<ol>
<li>Vodu, která není zakalená a nemá divnou barvu, pach ani chuť, uveďte do klokotavého varu – celá hladina musí bublat, například ve varné konvici.</li>
<li>Nechte ji nejméně 10 minut stát a přirozeně chladnout, bez ledu a bez dávání do lednice.</li>
<li>Pozor na opaření.</li>
</ol>
<p>Převařenou vodu podle SZÚ použijte na pití, vaření, přípravu nápojů a jídel (zejména omytí ovoce a zeleniny), čištění zubů a otevřených ran a na péči o malé děti a lidi s oslabenou imunitou. Když vodu převařit nelze, použijte balenou. Na mytí a splachování lze vodovodní vodu používat i během nařízeného převařování; nádobí v myčce, kde lze nastavit aspoň 60 °C, a praní prádla na 40 °C a více SZÚ nouzově připouští.</p>
<p>Zakalenou vodu nejdřív nechte usadit a slijte, teprve pak převařte. Chemickou dezinfekci používejte jen s přípravky výslovně určenými k dezinfekci pitné vody a přesně podle návodu – běžné bělicí a čisticí prostředky s parfémy a dalšími přísadami k tomu vhodné nejsou.</p>

<h2>Voda pro domácí zvířata</h2>
<p>Na psy, kočky a další zvířata se při zásobách zapomíná nejčastěji. Veterinární příručky uvádějí orientačně 50 až 70 ml vody na kilogram hmotnosti a den; víc v horku, u březích a kojících zvířat a u zvířat na suchém krmivu. Pes o hmotnosti 20 kg tak vypije zhruba 1 až 1,5 litru denně, na tři dny počítejte se 3 až 5 litry. Zvířatům dávejte stejnou vodu jako sobě – co není bezpečné pro vás, není bezpečné ani pro ně. Nezapomeňte na zásobu krmiva a misku.</p>

<h2>Když přestane téct voda: kdy pomůže cisterna</h2>
<p>Při delší havárii nebo plánované odstávce zajišťuje provozovatel vodovodu <strong>náhradní zásobování</strong>, nejčastěji cisternami nebo výdejem balené vody. Kde cisterna stojí, zjistíte na webu provozovatele, od obce nebo na <a href="/odstavky-vody">přehledu odstávek vody</a>; na vypadlo.cz si můžete zkontrolovat svou adresu a nastavit upozornění e-mailem. Závazné jsou vždy informace provozovatele.</p>
<ul>
<li>K cisterně si vezměte <strong>čisté uzavíratelné nádoby</strong> – kanystry, lahve, hrnce s víkem. Příručka 72 hodin připomíná, že bez nich vodu nedostanete.</li>
<li>Podle MV a HZS se k pití hodí balená voda nebo voda z přistavených cisteren. Řiďte se ale označením cisterny a pokyny provozovatele – pokud jde o vodu užitkovou nebo je doporučeno převaření, dodržte to.</li>
<li>Deset litrů vody váží deset kilogramů. Pomozte sousedům, kteří ji sami neunesou.</li>
</ul>
<p>Co dělat, když voda neteče, krok za krokem: <a href="/netece-voda-co-delat">Neteče voda – co dělat</a>. Jak funguje náhradní zásobování a na co máte nárok, vysvětluje článek <a href="rada:cisterna-nahradni-zasobovani">Cisterna a náhradní zásobování vodou</a>.</p>

<h2>Děti, senioři a nemocní</h2>
<ul>
<li><strong>Kojenci:</strong> počítejte s vodou na přípravu mléka, na mytí lahví a na hygienu. Pokud nemáte vodu označenou jako vhodnou pro kojence, vodu převařte. Kdo kojí, potřebuje pít víc.</li>
<li><strong>Malé děti</strong> se při horečce nebo průjmu dehydratují rychleji než dospělí. Mějte v zásobě i rehydratační roztok z lékárny.</li>
<li><strong>Senioři</strong> často necítí žízeň. Hlídejte, aby pili pravidelně, a pomozte jim s přenášením vody.</li>
<li><strong>Lidé s nemocí ledvin nebo srdce</strong> mohou mít od lékaře určený příjem tekutin. Na zásobu se zeptejte při běžné kontrole.</li>
<li>Léky, které se rozpouštějí ve vodě nebo se zapíjejí, také potřebují vodu – započítejte ji.</li>
</ul>

<h2>Až voda zase poteče nebo skončí převařování</h2>
<p>Po odvolání nařízení převařovat vodu doporučuje SZÚ několik kroků, které se hodí i po delší odstávce:</p>
<ol>
<li>Nechte odtéct studenou vodu jednu až pět minut, nejméně do ustálení teploty, kdy je voda stabilně chladná.</li>
<li>Odšroubujte perlátory z kohoutků, propláchněte je a na půl hodiny namočte do dezinfekčního roztoku.</li>
<li>Vyhoďte led z výrobníku ledu v lednici a zařízení umyjte.</li>
<li>Pokud máte bojler nastavený pod 50 °C, vypusťte z něj vodu a napusťte novou.</li>
<li>U domácích filtrů vyměňte filtrační vložku; u změkčovačů spusťte několikrát regeneraci podle návodu.</li>
</ol>
<p>Po opravě potrubí může voda chvíli téct zakalená nebo hnědá. Obvykle stačí ji nechat odtéct; pokud zákal nemizí, ozvěte se provozovateli. Víc v článku <a href="rada:zakalena-voda-po-oprave">Zakalená voda po opravě</a>. Vodu z kanystrů, kterou jste nespotřebovali, použijte na úklid nebo zalévání a nádoby před uložením vymyjte a nechte vyschnout.</p>

<h2>Úspory, když je vody málo</h2>
<ul>
<li>Na mytí rukou používejte dezinfekci na bázi alkoholu.</li>
<li>Toaletu bez dodávky vody spláchnete jen jednou. Pak lze dolévat užitkovou vodu z kbelíku přímo do mísy, nebo použít nouzové řešení z příručky 72 hodin: igelitový pytel v míse s papírem, novinami nebo kočkolitem, po použití zavázat a vložit do dalších dvou pytlů.</li>
<li>Vodu z vaření těstovin nebo zeleniny po vychladnutí použijte na mytí nádobí.</li>
<li>Jezte jídla, která nevyžadují vaření ani mytí hodně nádobí.</li>
</ul>

<h2>Časté chyby a mýty</h2>
<ul>
<li><strong>„Stačí mít vodu na pití.“</strong> Pití je jen asi pětina potřeby; bez vody na hygienu a splachování se v bytě rychle zhorší podmínky.</li>
<li><strong>„Převařená voda vydrží napořád.“</strong> Převařením se voda dezinfikuje jednorázově. Uchovávejte ji v čisté zakryté nádobě a spotřebujte brzy.</li>
<li><strong>Kanystry na sluníčku na balkoně</strong> nebo v garáži vedle benzinu.</li>
<li><strong>Zásoba, kterou nikdo neobměňuje</strong> a za dva roky se nikdo neodváží ji vypít.</li>
<li><strong>Žádné prázdné nádoby.</strong> Bez kanystru si od cisterny vodu neodnesete.</li>
</ul>
<p>Voda je součástí širší domácí zásoby na 72 hodin. Celý kontrolní seznam najdete v článku <a href="rada:pripravenost-na-blackout">Jak se připravit na blackout</a>.</p>`,
    faq: [
      ["Kolik litrů vody na osobu na 3 dny?", "Na pití aspoň 6 litrů (2 litry denně podle MV a HZS). S vařením a základní hygienou počítejte s 10 až 15 litry na osobu a den, tedy 30 až 45 litrů na tři dny."],
      ["Jak dlouho vydrží voda z kohoutku v kanystru?", "V čisté uzavřené nádobě určené pro potraviny, v chladu a ve tmě ji doporučuje americká agentura FEMA obměňovat zhruba každých šest měsíců. Balená voda vydrží do data minimální trvanlivosti na obalu."],
      ["Jak správně převařit vodu?", "Podle SZÚ uveďte vodu do klokotavého varu, aby bublala celá hladina, a pak ji nechte nejméně 10 minut stát a přirozeně vychladnout. Zakalenou vodu nejdřív nechte usadit a slijte."],
      ["Je voda z cisterny pitná?", "Voda z cisteren přistavených provozovatelem vodovodu je obvykle pitná, ale vždy se řiďte označením cisterny a pokyny provozovatele, zvlášť pokud jde o užitkovou vodu nebo je doporučeno převaření."],
      ["Kolik vody potřebuje pes na den?", "Orientačně 50 až 70 ml na kilogram hmotnosti denně, v horku a při suchém krmivu víc. Pes o hmotnosti 20 kg vypije zhruba 1 až 1,5 litru denně."],
    ],
  },
  en: {
    slug: "storing-drinking-water-at-home",
    title: "Storing drinking water at home: litres per person and storage",
    h1: "Storing drinking water at home: how many litres per person per day, how to store and rotate it",
    desc: "How much water to keep for 3 days, bottled vs. tap water you store yourself, storage and rotation, when to boil it, water for pets and when a tanker helps.",
    lead: "In an emergency an adult can manage on 2 litres of drinking water a day, but with cooking and hygiene it is 10 to 15 litres. How to calculate your stock, where and for how long to store it, when to boil water and what people forget.",
    body: `<h2>How much water does a person need per day</h2>
<p>The guidance from the Czech Ministry of the Interior and HZS ČR (the Fire Rescue Service) on 72h.gov.cz gives two figures. <strong>For drinking, an adult can manage on 2 litres of water a day in an emergency.</strong> Once you add water for cooking and personal hygiene, total use reaches <strong>10 to 15 litres per person per day</strong>.</p>
<p>The international humanitarian Sphere standard, used to plan water supply in disasters, works in a similar way:</p>
<table>
<thead><tr><th>Use</th><th>Litres per person per day</th><th>Depends on</th></tr></thead>
<tbody>
<tr><td>Drinking and water in food</td><td>2.5–3</td><td>temperature, physical effort, health</td></tr>
<tr><td>Basic hygiene</td><td>2–6</td><td>habits and norms</td></tr>
<tr><td>Basic cooking</td><td>3–6</td><td>type of food</td></tr>
<tr><td><strong>Total</strong></td><td><strong>7.5–15</strong></td><td></td></tr>
</tbody>
</table>
<p>Needs rise in hot weather; the US agency FEMA notes they can even double. Add a margin for breastfeeding women, people ill with fever or diarrhoea and anyone doing physical work.</p>

<h2>How much water to keep: a 3-day calculation</h2>
<p>The Czech 72 Hours campaign assumes a household can manage three days without outside help. It is practical to separate drinking water, best kept bottled, from water for washing and flushing, which you can draw into containers when an outage is announced.</p>
<table>
<thead><tr><th>Household</th><th>Drinking water for 3 days (2 l/day)</th><th>Total with cooking and hygiene (10–15 l/day)</th></tr></thead>
<tbody>
<tr><td>1 adult</td><td>6 l</td><td>30–45 l</td></tr>
<tr><td>2 adults</td><td>12 l</td><td>60–90 l</td></tr>
<tr><td>2 adults and 2 children</td><td>24 l</td><td>120–180 l</td></tr>
</tbody>
</table>
<p>You do not need 180 litres in a cupboard. A sensible minimum is <strong>bottled drinking water for three days</strong> plus empty, clean canisters for water from a tanker. If you know about a planned shutdown in advance, fill buckets, pans or the bath with water for washing and flushing. According to the ministry, a few six-packs of bottles will fit even in a small flat, under the bed or in a wardrobe.</p>
<p>You do not have to buy it all at once. Add one extra pack of water to each shop until you reach your target, then simply rotate the bottles. If you have a hot-water cylinder, a cottage with a well or live in a building with its own pump, find out in advance where the main water valve is and how you could reach water left in the system in an emergency. Recalculate your stock when the family grows, you get a pet or someone who needs more care moves in.</p>

<h2>Bottled water or tap water you store yourself?</h2>
<h3>Bottled water</h3>
<ul>
<li>It is sealed by the producer and keeps the longest. Follow the best-before date on the label and keep it in its original unopened packaging.</li>
<li>For preparing infant feeds, choose water labelled as suitable for infants (in Czech <em>kojenecká voda</em>), or boil the water.</li>
<li>Highly mineralised waters are not suitable as the only drinking water for several days, especially for children. For your stock, choose spring water or infant water.</li>
</ul>
<h3>Tap water you fill yourself</h3>
<ul>
<li>According to SZÚ (Státní zdravotní ústav, the National Institute of Public Health), drinking water from public mains must meet strict requirements and is microbiologically safe. You can safely fill a clean, sealed container with it.</li>
<li>Use food-grade containers (glass-and-fork symbol), never canisters that held chemicals, oil or fuel.</li>
<li>Wash the container with washing-up liquid, rinse it thoroughly and fill it to just below the cap.</li>
<li>Write the date on it. <strong>Replace tap water you stored yourself roughly every six months</strong> (FEMA guidance); the old water is fine for watering plants or cleaning.</li>
</ul>

<h2>Where and how to store water</h2>
<ul>
<li><strong>Cool and dark.</strong> Direct sunlight and heat degrade both the water and the plastic.</li>
<li><strong>Away from chemicals.</strong> Do not store water next to paint, thinners, petrol or cleaning products.</li>
<li><strong>Sealed.</strong> Finish an opened bottle within a few days; pour water into a cup rather than drinking straight from the container.</li>
<li><strong>In smaller units.</strong> 1.5-litre bottles are easier to carry, and an opened bottle does not have time to go stale.</li>
<li><strong>Rotated.</strong> Drink bottled water regularly and replace it, oldest bottles always at the front.</li>
</ul>

<h2>Tip: frozen bottles help twice</h2>
<p>72h.gov.cz recommends keeping part of your stock frozen in plastic bottles. During a power cut they help keep the fridge cold, and they gradually melt into drinking water. Do not fill the bottles to the brim, or they may crack when frozen. More ways to protect food in a power cut are in <a href="rada:lednice-mrazak-vypadek">Fridge and freezer during a power cut</a>.</p>

<h2>When to boil water and how to do it properly</h2>
<p>Tap water does not need boiling in normal operation. Boiling is necessary when <strong>the water company or the regional public health authority (krajská hygienická stanice) orders or recommends it</strong>, or when you do not know where the water comes from (a well, a stream, an unlabelled tank). The SZÚ procedure:</p>
<ol>
<li>Bring water that is clear and has no unusual colour, smell or taste to a rolling boil, so the whole surface bubbles, for example in a kettle.</li>
<li>Let it stand for at least 10 minutes and cool naturally, without adding ice or putting it in the fridge.</li>
<li>Beware of scalding.</li>
</ol>
<p>According to SZÚ, use boiled water for drinking, cooking, preparing drinks and food (especially rinsing fruit and vegetables), brushing teeth, cleaning open wounds and caring for small children and people with weakened immunity. If you cannot boil water, use bottled water. Tap water can still be used for washing and flushing during a boil-water notice; SZÚ also accepts, as an emergency measure, dishwashers set to at least 60 °C and laundry washed at 40 °C or more.</p>
<p>Let cloudy water settle and pour it off before boiling. Use chemical disinfection only with products specifically intended for disinfecting drinking water, exactly as the label says; ordinary bleach and cleaning products with perfumes and other additives are not suitable.</p>

<h2>Water for pets</h2>
<p>Dogs, cats and other animals are the most commonly forgotten part of the stock. Veterinary guides give roughly 50 to 70 ml of water per kilogram of body weight per day; more in hot weather, for pregnant or nursing animals and for animals on dry food. A 20 kg dog therefore drinks about 1 to 1.5 litres a day, so count on 3 to 5 litres for three days. Give animals the same water you drink: what is not safe for you is not safe for them either. Remember food and a bowl.</p>

<h2>When the taps run dry: when a water tanker helps</h2>
<p>During a longer burst or planned shutdown, the water company arranges <strong>a replacement supply</strong> (<em>náhradní zásobování</em>), usually water tankers (<em>cisterny</em>) or bottled water. You can find where the tanker stands on the operator's website, from the municipality or in the <a href="/en/water-outages">water outage overview</a>; on vypadlo.cz you can also check your address and set up email alerts. The operator's information is always authoritative.</p>
<ul>
<li>Bring <strong>clean sealable containers</strong> to the tanker: canisters, bottles, pans with lids. The 72 Hours handbook points out that without them you cannot take any water.</li>
<li>According to the ministry and fire service, bottled water or water from tankers is suitable for drinking. Still follow the tanker's label and the operator's instructions: if it is non-drinking (utility) water or boiling is recommended, do so.</li>
<li>Ten litres of water weigh ten kilograms. Help neighbours who cannot carry it themselves.</li>
</ul>
<p>Step-by-step advice for when water stops: <a href="/en/no-water-what-to-do">No water: what to do</a>. How replacement supply works and what you are entitled to is explained in <a href="rada:cisterna-nahradni-zasobovani">Water tankers and replacement supply</a>.</p>

<h2>Children, older people and the sick</h2>
<ul>
<li><strong>Babies:</strong> allow water for making up formula, washing bottles and hygiene. If you have no water labelled as suitable for infants, boil it. Breastfeeding mothers need to drink more.</li>
<li><strong>Young children</strong> become dehydrated faster than adults when they have a fever or diarrhoea. Keep an oral rehydration solution from the pharmacy in your stock.</li>
<li><strong>Older people</strong> often do not feel thirsty. Make sure they drink regularly, and help them carry water.</li>
<li><strong>People with kidney or heart disease</strong> may have a fluid intake set by their doctor. Ask about your stock at a routine appointment.</li>
<li>Medicines that dissolve in water or are taken with water also need it, so include that.</li>
</ul>

<h2>When water returns or a boil-water notice ends</h2>
<p>After a boil-water notice is lifted, SZÚ recommends several steps that are also useful after a longer shutdown:</p>
<ol>
<li>Run the cold tap for one to five minutes, at least until the temperature settles and the water is consistently cold.</li>
<li>Unscrew the aerators from your taps, rinse them and soak them in disinfectant solution for half an hour.</li>
<li>Throw away ice from the fridge's ice maker and clean it.</li>
<li>If your hot-water cylinder is set below 50 °C, drain it and refill it with fresh water.</li>
<li>Replace the cartridge in any home water filter; run the regeneration cycle of a water softener several times as the manual describes.</li>
</ol>
<p>After a pipe repair, water may run cloudy or brown for a while. Usually it is enough to let it run; if the cloudiness does not clear, contact the water company. More in <a href="rada:zakalena-voda-po-oprave">Cloudy water after a repair</a>. Use any water left in canisters for cleaning or watering plants, and wash and dry the containers before storing them.</p>

<h2>Saving water when it is scarce</h2>
<ul>
<li>Use alcohol-based sanitiser to clean your hands.</li>
<li>Without mains water, the toilet can be flushed only once. After that, pour utility water from a bucket straight into the bowl, or use the emergency method from the 72 Hours handbook: a bin bag in the bowl with toilet paper, newspaper or cat litter, tied after use and put inside two more bags.</li>
<li>Once cooled, use water from boiling pasta or vegetables to wash up.</li>
<li>Eat meals that need no cooking and few dishes.</li>
</ul>

<h2>Common mistakes and myths</h2>
<ul>
<li><strong>“Drinking water is enough.”</strong> Drinking is only about a fifth of the need; without water for hygiene and flushing, conditions at home deteriorate quickly.</li>
<li><strong>“Boiled water keeps for ever.”</strong> Boiling disinfects water once. Keep it in a clean covered container and use it soon.</li>
<li><strong>Canisters in the sun on the balcony</strong> or in the garage next to petrol.</li>
<li><strong>A stock nobody rotates</strong>, which two years later nobody dares to drink.</li>
<li><strong>No empty containers.</strong> Without a canister you cannot take water from a tanker.</li>
</ul>
<p>Water is part of a wider 72-hour household stock. The full checklist is in <a href="rada:pripravenost-na-blackout">How to prepare for a blackout</a>.</p>`,
    faq: [
      ["How many litres of water per person for 3 days?", "At least 6 litres for drinking (2 litres a day according to the Czech Ministry of the Interior and Fire Rescue Service). With cooking and basic hygiene, count on 10 to 15 litres per person per day, i.e. 30 to 45 litres for three days."],
      ["How long does tap water keep in a canister?", "In a clean, sealed, food-grade container kept cool and dark, the US agency FEMA recommends replacing it about every six months. Bottled water keeps until the best-before date on the label."],
      ["How do I boil water properly?", "According to the Czech National Institute of Public Health (SZÚ), bring the water to a rolling boil so the whole surface bubbles, then let it stand for at least 10 minutes and cool naturally. Let cloudy water settle and pour it off first."],
      ["Is water from a water tanker safe to drink?", "Water from tankers provided by the water company is usually drinking water, but always follow the label on the tanker and the operator's instructions, especially if it is utility water or boiling is recommended."],
      ["How much water does a dog need per day?", "Roughly 50 to 70 ml per kilogram of body weight a day, more in hot weather and on dry food. A 20 kg dog drinks about 1 to 1.5 litres a day."],
    ],
  },
};
