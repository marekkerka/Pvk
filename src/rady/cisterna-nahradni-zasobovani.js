// Rada: cisterna s pitnou vodou a náhradní zásobování – zdroje ověřeny 5. 12. 2026
export default {
  id: "cisterna-nahradni-zasobovani",
  category: "voda",
  sources: [
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích (§ 9 odst. 8, § 21) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "SZÚ – Metodické doporučení: Nouzové zásobování pitnou vodou (2024), příloha C", url: "https://szu.gov.cz/wp-content/uploads/2024/11/Metod_doporuceni_NRC_pro_nouz_zasobovani_2024_final.pdf" },
    { name: "SZÚ – Informace pro veřejnost: převařování pitné vody", url: "https://szu.gov.cz/wp-content/uploads/2023/02/prevarovani_vody_verejnost.pdf" },
    { name: "Krizport HZS ČR – Narušení dodávek pitné vody (leták)", url: "https://www.krizport.cz/system/files/files/download/29-pitna-voda-1.pdf" },
    { name: "Hygiena 2022 – Rizika dlouhodobého přerušení dodávky pitné vody v nemocnicích (SZÚ)", url: "https://hygiena.szu.cz/pdfs/hyg/2022/01/05.pdf" },
  ],
  cs: {
    slug: "cisterna-s-pitnou-vodou-nahradni-zasobovani",
    title: "Cisterna s pitnou vodou: jak funguje náhradní zásobování",
    h1: "Cisterna s pitnou vodou: kdo ji přistaví, kde ji najdete a jak s vodou zacházet",
    desc: "Kdy musí vodárna přistavit cisternu, jak ji najít, jaké nádoby si vzít, jak vodu převézt, uskladnit a převařit a čím se liší cisterna od vodního vaku.",
    lead: "Při havárii nebo delší odstávce vodovodu přistavují vodárny cisterny nebo vodní vaky s pitnou vodou. Vyplatí se vědět, na co máte nárok, kam pro vodu dojít a jak s ní doma zacházet, aby zůstala nezávadná.",
    body: `<h2>Náhradní a nouzové zásobování: v čem je rozdíl</h2>
<p>V češtině se oba pojmy často zaměňují, ale znamenají něco jiného:</p>
<ul>
<li><strong>Náhradní zásobování</strong> zajišťuje provozovatel vodovodu (vodárenská společnost) při běžné havárii nebo plánované odstávce ve své síti. Ukládá mu ho § 9 odst. 8 zákona č. 274/2001 Sb., o vodovodech a kanalizacích. Vodu dostanete z cisterny nebo vaku, odebírat ji můžete volně do vlastních nádob.</li>
<li><strong>Nouzové zásobování</strong> se spouští v krizové situaci, kdy vodárna nezvládá situaci vlastními silami – například po rozsáhlé povodni nebo při dlouhodobé kontaminaci zdroje. Zpravidla souvisí s vyhlášením krizového stavu a řídí ho kraj a obce. Zákon o vodovodech a kanalizacích v § 21 odkazuje na zvláštní předpisy a ukládá krajským úřadům připravit pro vybrané vodovody systémová opatření nouzového zásobování; celý systém je v gesci Ministerstva zemědělství.</li>
</ul>
<p>Leták portálu Krizport (HZS ČR) popisuje rozdíl prakticky: při náhradním zásobování se náprava čeká v řádu hodin a z cisterny lze odebírat neomezeně. Při nouzovém zásobování se voda vydává řízeně na určených výdejních místech, jedna osoba může odebírat za celou domácnost, je potřeba mít doklad prokazující bydliště a spotřeba se reguluje – v prvních dvou dnech 5 litrů na osobu a den, od třetího dne 15 litrů na osobu a den.</p>

<h2>Kdy musí vodárna přistavit cisternu?</h2>
<p>Podle § 9 odst. 8 zákona je provozovatel povinen zajistit náhradní zásobování pitnou vodou, pokud přeruší nebo omezí dodávku:</p>
<ul>
<li>kvůli havárii vodovodu nebo přípojky, živelní pohromě nebo možnému ohrožení zdraví či majetku,</li>
<li>kvůli plánovaným opravám, údržbě nebo revizím.</li>
</ul>
<p>Povinnost ale platí jen <strong>„v mezích technických možností a místních podmínek“</strong>. Zákon neurčuje, za kolik hodin musí cisterna přijet ani kolik jich má být. V praxi vodárny cisternu často nepřistaví u krátkých výpadků, které stihnou opravit za pár hodin, a naopak ji posílají u delších oprav, v zimě, u větších oblastí a k citlivým odběratelům, jako jsou nemocnice a domovy pro seniory. Pokud přerušení dodávky zavinil sám odběratel (například neplacením), povinnost náhradního zásobování neplatí. Kdy přesně a s jakou lhůtou vodárna odstávku oznamuje, popisuje článek <a href="rada:havarie-vs-odstavka-vody">Havárie vodovodu, nebo plánovaná odstávka?</a></p>

<h2>Kde cisternu najdete</h2>
<ul>
<li><strong>Web vodárny</strong> – u havárií vodárny obvykle uvádějí adresu přistavené cisterny, často i na mapě. Některé rozlišují, zda je cisterna už na místě, nebo teprve na cestě.</li>
<li><strong>Poruchová a zákaznická linka</strong> – dispečink ví, kam cisterny jezdí a kdy budou doplněny.</li>
<li><strong>Obec a správce domu</strong> – obec informuje rozhlasem, SMS nebo na webu, správce na vývěsce.</li>
<li><strong>vypadlo.cz</strong> – u vodáren, které místa cisteren zveřejňují (například Pražské vodovody a kanalizace nebo mapa Veolie), je ukazujeme na <a href="/odstavky-vody">přehledu výpadků vody</a> i v kartě adresy s nejbližší cisternou; e-mailové upozornění vám dá vědět, když poblíž nějaká přijede. Závazné jsou informace vodárny.</li>
</ul>
<p>Pokud doma pečujete o člověka, který si pro vodu dojít nemůže, zeptejte se na zákaznické lince vodárny nebo na obecním úřadu na dovoz vody. Některé vodárny tuto službu pro nemocné a nepohyblivé nabízejí.</p>

<h2>Jaké nádoby si vzít?</h2>
<p>Voda z cisterny je pitná, ale snadno ji znehodnotíte špinavou nádobou. Vhodné jsou:</p>
<ul>
<li><strong>kanystry a nádoby určené pro potraviny</strong> – poznáte je podle symbolu sklenice a vidličky; ideální jsou kanystry s kohoutkem na pitnou vodu, jaké se prodávají pro kempování;</li>
<li><strong>nádoby se širším hrdlem</strong> s uzávěrem, třeba kanystry od destilované nebo kojenecké vody o objemu 5–10 litrů – doporučuje je leták Krizport, protože se snadno plní a méně se při tom plýtvá;</li>
<li><strong>PET lahve od balené vody</strong> – podle metodiky SZÚ by měly mít kohouty cisteren takový rozměr, aby šly naplnit i lahve s úzkým hrdlem;</li>
<li><strong>čisté hrnce a konvice s víkem</strong> pro krátký přenos.</li>
</ul>
<p>Nevhodné jsou nádoby od chemikálií, barev, oleje, nemrznoucí směsi, čisticích prostředků nebo hnojiv, i když je vymyjete. Plast takové látky může uvolňovat do vody. Nepoužívejte ani kbelíky bez víka, které ležely v garáži – na pití se nehodí, na splachování ano.</p>
<h3>Jak nádoby připravit</h3>
<ol>
<li>Vymyjte je teplou vodou se saponátem, zvlášť hrdlo a víčko.</li>
<li>Důkladně vypláchněte, aby nezůstal saponát.</li>
<li>Uzavřete je a mějte připravené dřív, než vodu budete potřebovat. Leták Krizport doporučuje mít prázdné uzavíratelné nádoby doma i preventivně.</li>
</ol>

<h2>U cisterny: jak vodu natočit</h2>
<ul>
<li>Nedotýkejte se výtokového kohoutu rukama ani hrdlem nádoby a nepijte přímo z kohoutu.</li>
<li>Nádobu plňte až po okraj a hned ji zavřete.</li>
<li>Neodkládejte víčka na zem.</li>
<li>Dbejte na to, aby si u kohoutu nehrály děti a aby k cisterně nechodila zvířata.</li>
<li>Berte jen tolik, kolik reálně spotřebujete; cisterna se doplňuje, takže později můžete přijít znovu.</li>
</ul>

<h2>Převoz: litr vody váží kilogram</h2>
<p>Na pití a vaření počítejte zhruba 2–3 litry na osobu a den, na hygienu a mytí nádobí desítky litrů. Deset litrů znamená deset kilogramů – nádoby proto volte tak, aby je zvládl unést i starší člověk. Pomůže taška na kolečkách, dětský kočárek bez korby, zahradní vozík nebo kolečko. Do auta kanystry postavte svisle a zajistěte, aby se při brzdění nepřevrhly. Na splachování WC lze použít i vodu méně kvalitní – dešťovou nebo z vany, tu z cisterny si nechte na pití, vaření a mytí.</p>

<h2>Uskladnění doma</h2>
<ul>
<li>Uchovávejte vodu v uzavřených nádobách, v chladu a temnu – ve sklepě, komoře nebo lednici, ne na slunci ani u topení.</li>
<li>Na pití spotřebujte nejdřív vodu, kterou jste natočili jako první, a nejlépe týž nebo další den. Metodika SZÚ uvádí, že i voda v samotné cisterně je použitelná k pití zhruba 3 dny, v horkém létě kratší dobu. Ve vaší nádobě, kterou mnohokrát otevřete, je to spíš méně.</li>
<li>Starší vodu nebo vodu z otevřených nádob použijte na mytí, úklid a splachování.</li>
<li>Vodu z kanystru nalévejte, nenabírejte hrnkem, aby se do ní nedostaly nečistoty z rukou.</li>
</ul>

<h2>Musím vodu z cisterny převařit?</h2>
<p>Voda do cisterny se plní z vyhovujícího zdroje a cisterny musí být podle metodiky SZÚ vyhrazené jen pro pitnou vodu a před použitím dezinfikované. Riziko vzniká hlavně cestou domů a při uchovávání v nádobách. Proto SZÚ doporučuje umístit u kohoutu cisterny upozornění, že <strong>vodu k pití je vhodné převařit</strong>, a leták Krizport uvádí, že vodu z cisterny je třeba před konzumací převařit.</p>
<p>Jak na to podle SZÚ: vodu uveďte do <strong>klokotavého varu</strong>, aby bublala celá hladina, a pak ji nechte nejméně 10 minut stát a přirozeně chladnout (nedávejte do ní led ani ji nechlaďte v lednici). Převařenou a ochlazenou vodu použijte k pití, přípravě jídla a nápojů, čištění zubů a pro péči o kojence. K mytí rukou, sprchování a splachování převařovat nemusíte, pokud vodárna neuvádí jinak.</p>
<p>Pro kojence a malé děti je bezpečnější kojenecká voda nebo převařená voda, i když je zásobování jinak bez problémů.</p>

<h2>Jak s vodou z cisterny šetřit</h2>
<p>I když je odběr z cisterny při náhradním zásobování neomezený, každá cesta s kanystry je námaha. Pár osvědčených triků:</p>
<ul>
<li>na mytí rukou si připravte lavor nebo kanystr s kohoutkem a mýdlo; vodu po opláchnutí rukou nebo zeleniny použijte ke splachování;</li>
<li>WC splachujte kbelíkem vody vylitým přímo do mísy – stačí méně vody než při plném splachování nádržkou;</li>
<li>nádobí myjte v jedné míse a oplachujte v druhé, případně použijte jednorázové nádobí;</li>
<li>na krátký výpadek pomohou vlhčené ubrousky a dezinfekční gel na ruce, které leták Krizport doporučuje mít doma.</li>
</ul>

<h2>Balená voda jako doplněk</h2>
<p>Balená voda je nejjednodušší zásoba na pití: je uzavřená, má datum minimální trvanlivosti a dá se skladovat měsíce. Na hygienu ale nestačí. Při nouzovém zásobování vydávají kraje a obce někdy místo cisterny balenou vodu a v krajním případě se voda i nouzově stáčí – pak musí mít obal označení „PITNÁ VODA – NOUZOVÉ ZÁSOBOVÁNÍ“ a datum spotřeby. Doporučení, kolik vody mít doma v zásobě, najdete v článku <a href="rada:zasoba-pitne-vody">Zásoba pitné vody doma</a>.</p>

<h2>Cisterna, vak, nebo napojení na hydrant?</h2>
<table>
<thead><tr><th>Způsob</th><th>Jak funguje</th><th>Co to znamená pro vás</th></tr></thead>
<tbody>
<tr><td>Cisternový přívěs nebo automobil</td><td>nerezová nádrž s výtokovými kohouty, přiveze ji vodárna a průběžně doplňuje nebo vyměňuje</td><td>dojdete s nádobami; cisterna může na čas odjet k doplnění</td></tr>
<tr><td>Vodní vak</td><td>pružná nádrž postavená na místě, s výtokovými kohouty, plní se z cisterny</td><td>stojí na místě delší dobu, vhodný pro sídliště a delší výpadky</td></tr>
<tr><td>Cisterna s čerpadlem napojená na hydrant nebo rozvod budovy</td><td>voda se tlačí přímo do vnitřního vodovodu objektu</td><td>používá se hlavně u nemocnic a dalších citlivých objektů; podle článku SZÚ v časopise Hygiena jimi zdaleka nejsou vybaveny všechny vodárny</td></tr>
<tr><td>Výdej balené vody</td><td>obec nebo vodárna rozdává balenou vodu</td><td>vhodné na pití; při nouzovém zásobování se vydává řízeně</td></tr>
</tbody>
</table>

<h2>Platí se za vodu z cisterny?</h2>
<p>Při náhradním zásobování kvůli havárii nebo plánované odstávce za vodu z cisterny neplatíte. Zákon ukládá jeho zajištění provozovateli a vodné se účtuje podle vodoměru, kterým voda z cisterny neprochází. Náklady na přerušení dodávky nese odběratel jen tehdy, když ho zavinil sám (§ 9 odst. 10). Podrobněji to rozebírá článek <a href="rada:prava-odberatele-vody">o právech odběratele vody</a>.</p>

<h2>Kontrolní seznam</h2>
<ul>
<li>čisté potravinářské nádoby s víčkem připravené doma předem,</li>
<li>taška na kolečkách nebo vozík,</li>
<li>informace o místě cisterny z webu vodárny nebo obce,</li>
<li>doklad totožnosti pro případ nouzového zásobování,</li>
<li>varná konvice nebo vařič pro převaření,</li>
<li>balená voda pro kojence a na první hodiny.</li>
</ul>`,
    faq: [
      ["Musí vodárna při havárii přistavit cisternu?", "Zákon č. 274/2001 Sb. ukládá provozovateli zajistit náhradní zásobování pitnou vodou při havárii i plánované odstávce, ale jen v mezích technických možností a místních podmínek. U krátkých oprav proto cisterna často nepřijede."],
      ["Je voda z cisterny pitná?", "Ano, cisterny se plní pitnou vodou a musí být vyhrazené jen pro ni. Protože se voda může znečistit při přenosu a skladování doma, SZÚ doporučuje vodu k pití převařit."],
      ["Do čeho si nabrat vodu z cisterny?", "Do čistých uzavíratelných nádob určených pro potraviny, například kanystrů na pitnou vodu, lahví od balené vody nebo kanystrů od destilované či kojenecké vody. Nepoužívejte nádoby od chemikálií, barev ani oleje."],
      ["Jak dlouho vydrží voda z cisterny?", "Na pití ji spotřebujte nejlépe týž nebo další den a skladujte ji zavřenou v chladu a temnu. Starší vodu použijte na mytí a splachování."],
      ["Platí se za vodu z cisterny?", "Při havárii nebo plánované odstávce ne – náhradní zásobování zajišťuje provozovatel a vodné se účtuje podle vodoměru. Náklady nese odběratel jen tehdy, když přerušení zavinil sám."],
    ],
  },
  en: {
    slug: "water-tanker-substitute-drinking-water-supply",
    title: "Drinking water tankers: how substitute supply works",
    h1: "Drinking water tankers in the Czech Republic: who sends them, where to find them and how to handle the water",
    desc: "When a Czech water company must send a tanker, how to find it, which containers to bring and how to carry, store and boil the water safely at home.",
    lead: "During a burst main or a longer shutoff, Czech water companies set up tankers or water bags with drinking water. It is worth knowing what you are entitled to, where to go for water and how to handle it at home so that it stays safe.",
    body: `<h2>Substitute supply and emergency supply: what is the difference?</h2>
<p>Czech uses two terms that are often confused but mean different things:</p>
<ul>
<li><strong>Substitute supply</strong> (<em>náhradní zásobování</em>) is provided by the operator of the water network – the water company – during an ordinary burst or a planned shutoff on its network. It is required by section 9(8) of the Water Supply and Sewerage Act (zákon č. 274/2001 Sb., o vodovodech a kanalizacích). You get water from a tanker (<em>cisterna</em>) or a water bag (<em>vak</em>) and can take as much as you need in your own containers.</li>
<li><strong>Emergency supply</strong> (<em>nouzové zásobování</em>) is activated in a crisis when the water company can no longer cope on its own – for example after a major flood or long-term contamination of a source. It is usually linked to a declared state of emergency and is run by the region and municipalities. Section 21 of the Act refers to special legislation and requires regional authorities to prepare emergency supply arrangements for selected water systems; the whole system falls under the Ministry of Agriculture (<em>Ministerstvo zemědělství</em>).</li>
</ul>
<p>A leaflet on Krizport, the Czech Fire and Rescue Service's preparedness portal, explains the practical difference: with substitute supply the problem is expected to be fixed within hours and you can take water from the tanker without limits. With emergency supply water is handed out in a controlled way at designated points, one person may collect for the whole household, you need an identity document showing your address and consumption is rationed – 5 litres per person per day for the first two days, 15 litres per person per day from the third day.</p>

<h2>When must the water company send a tanker?</h2>
<p>Under section 9(8) the operator must provide a substitute drinking water supply when it interrupts or restricts supply:</p>
<ul>
<li>because of a burst on the main or service pipe, a natural disaster or a possible threat to health or property,</li>
<li>because of planned repairs, maintenance or inspections.</li>
</ul>
<p>However, the duty applies only <strong>“within technical possibilities and local conditions”</strong>. The law does not say how many hours a tanker must take to arrive or how many there should be. In practice water companies often send no tanker for short outages that will be fixed in a few hours, and do send one for longer repairs, in winter, for larger areas and to vulnerable customers such as hospitals and care homes. If the interruption was caused by the customer (for example by not paying), there is no duty of substitute supply. When and with how much notice shutoffs are announced is explained in <a href="rada:havarie-vs-odstavka-vody">Burst water main or planned shutoff?</a></p>

<h2>Where to find a tanker</h2>
<ul>
<li><strong>The water company's website</strong> – for bursts, water companies usually give the address of the tanker, often on a map. Some show whether the tanker is already on site or still on its way.</li>
<li><strong>The fault line and customer line</strong> – the control room knows where tankers are going and when they will be refilled.</li>
<li><strong>The municipality and building manager</strong> – the municipality informs residents by local radio, SMS or its website; the building manager puts up a notice.</li>
<li><strong>vypadlo.cz</strong> – for water companies that publish tanker locations (for example Prague's water company, Pražské vodovody a kanalizace, or the Veolia map), we show them on the <a href="/en/water-outages">water outages overview</a> and in the address card with the nearest tanker; email alerts tell you when one arrives nearby. The water company's information is what counts.</li>
</ul>
<p>If you care for someone at home who cannot fetch water, ask the water company's customer line or the municipal office about water delivery. Some water companies offer this service for sick and immobile people.</p>

<h2>Which containers should you bring?</h2>
<p>Tanker water is drinkable, but a dirty container can easily spoil it. Suitable containers are:</p>
<ul>
<li><strong>jerrycans and containers intended for food</strong> – look for the glass-and-fork symbol; camping water carriers with a tap are ideal;</li>
<li><strong>wide-necked containers</strong> with a lid, such as 5–10 litre canisters from distilled or baby water – the Krizport leaflet recommends them because they are easy to fill with little waste;</li>
<li><strong>PET bottles from bottled water</strong> – according to SZÚ guidance (the National Institute of Public Health, <em>Státní zdravotní ústav</em>), tanker taps should be sized so that narrow-necked bottles can be filled too;</li>
<li><strong>clean pots and kettles with lids</strong> for short trips.</li>
</ul>
<p>Containers that held chemicals, paint, oil, antifreeze, cleaning products or fertilisers are unsuitable, even if washed – the plastic can release such substances into the water. Lidless buckets from the garage are no good for drinking water either, although they are fine for toilet flushing.</p>
<h3>How to prepare containers</h3>
<ol>
<li>Wash them with hot water and washing-up liquid, paying attention to the neck and cap.</li>
<li>Rinse them thoroughly so no detergent remains.</li>
<li>Close them and have them ready before you need water. The Krizport leaflet recommends keeping empty closable containers at home as a precaution.</li>
</ol>

<h2>At the tanker: how to fill up</h2>
<ul>
<li>Do not touch the tap with your hands or the neck of the container, and do not drink straight from the tap.</li>
<li>Fill containers to the brim and close them immediately.</li>
<li>Do not put caps down on the ground.</li>
<li>Make sure children do not play at the tap and animals do not get near the tanker.</li>
<li>Take only what you will actually use; the tanker is refilled, so you can come back later.</li>
</ul>

<h2>Carrying water: a litre weighs a kilogram</h2>
<p>For drinking and cooking, allow roughly 2–3 litres per person per day; for hygiene and washing up, several dozen litres. Ten litres means ten kilograms – choose containers that an older person can still carry. A shopping trolley, a pram chassis, a garden cart or a wheelbarrow helps. In a car, stand jerrycans upright and secure them so they do not tip over when braking. Lower-quality water – rainwater or bath water – is fine for flushing the toilet; keep tanker water for drinking, cooking and washing.</p>

<h2>Storing water at home</h2>
<ul>
<li>Keep the water in closed containers somewhere cool and dark – a cellar, pantry or fridge, not in the sun or next to a radiator.</li>
<li>Drink the water you collected first, ideally the same or the next day. SZÚ guidance says that even water in the tanker itself is fit to drink for about 3 days, less in a hot summer. In your own container, opened many times, the period is rather shorter.</li>
<li>Use older water, or water from open containers, for washing, cleaning and flushing.</li>
<li>Pour water from a jerrycan rather than dipping a mug into it, so that dirt from hands does not get in.</li>
</ul>

<h2>Do I need to boil tanker water?</h2>
<p>Tankers are filled from a compliant source and, under SZÚ guidance, must be reserved for drinking water only and disinfected before use. The risk arises mainly on the way home and while the water is stored in containers. That is why SZÚ recommends a sign by the tanker tap saying that <strong>drinking water should preferably be boiled</strong>, and the Krizport leaflet says tanker water should be boiled before consumption.</p>
<p>How to do it, according to SZÚ: bring the water to a <strong>rolling boil</strong> so the whole surface bubbles, then let it stand for at least 10 minutes and cool naturally (do not add ice or cool it in the fridge). Use boiled and cooled water for drinking, preparing food and drinks, brushing teeth and caring for babies. You do not need to boil water for washing hands, showering or flushing unless the water company says otherwise.</p>
<p>For babies and young children, baby water or boiled water is the safer choice even when supply is otherwise normal.</p>

<h2>How to make tanker water go further</h2>
<p>Even though you can take unlimited water from a tanker during substitute supply, every trip with jerrycans is hard work. A few proven tricks:</p>
<ul>
<li>for hand washing, set up a basin or a jerrycan with a tap and soap; reuse water from rinsing hands or vegetables to flush the toilet;</li>
<li>flush the toilet by pouring a bucket of water straight into the bowl – it needs less water than a full cistern flush;</li>
<li>wash dishes in one bowl and rinse them in another, or use disposable plates;</li>
<li>for a short outage, wet wipes and hand sanitiser – which the Krizport leaflet recommends keeping at home – help a lot.</li>
</ul>

<h2>Bottled water as a back-up</h2>
<p>Bottled water is the simplest drinking water reserve: it is sealed, has a best-before date and keeps for months. It is not enough for hygiene, though. In emergency supply, regions and municipalities sometimes hand out bottled water instead of using tankers, and as a last resort water may be bottled under emergency conditions – the packaging must then be labelled “PITNÁ VODA – NOUZOVÉ ZÁSOBOVÁNÍ” (drinking water – emergency supply) with a use-by date. How much water to keep at home is covered in <a href="rada:zasoba-pitne-vody">Storing drinking water at home</a>.</p>

<h2>Tanker, water bag or connection to a hydrant?</h2>
<table>
<thead><tr><th>Method</th><th>How it works</th><th>What it means for you</th></tr></thead>
<tbody>
<tr><td>Tanker trailer or truck</td><td>a stainless steel tank with taps, brought by the water company and refilled or swapped as needed</td><td>you walk over with containers; the tanker may leave for a while to refill</td></tr>
<tr><td>Water bag</td><td>a flexible tank set up on site with taps, filled from a tanker</td><td>stays in place for longer; suits housing estates and longer outages</td></tr>
<tr><td>Tanker with a pump connected to a hydrant or the building's pipes</td><td>water is pumped straight into the building's internal plumbing</td><td>used mainly for hospitals and other vulnerable sites; according to an SZÚ article in the journal Hygiena, far from all water companies have such tankers</td></tr>
<tr><td>Bottled water distribution</td><td>the municipality or water company hands out bottled water</td><td>suitable for drinking; in emergency supply it is distributed in a controlled way</td></tr>
</tbody>
</table>

<h2>Do you pay for tanker water?</h2>
<p>With substitute supply during a burst or planned shutoff you do not pay for tanker water. The law places the duty to provide it on the operator, and the water charge (<em>vodné</em>) is billed by the meter, which tanker water does not pass through. The customer bears the costs of an interruption only if they caused it themselves (section 9(10)). This is covered in more detail in the article <a href="rada:prava-odberatele-vody">on the rights of water customers</a>.</p>

<h2>Checklist</h2>
<ul>
<li>clean food-grade containers with lids, ready at home in advance,</li>
<li>a shopping trolley or cart,</li>
<li>the tanker location from the water company's or municipality's website,</li>
<li>an identity document in case of emergency supply,</li>
<li>a kettle or camping stove for boiling,</li>
<li>bottled water for babies and for the first few hours.</li>
</ul>`,
    faq: [
      ["Does a Czech water company have to send a water tanker during an outage?", "Act No. 274/2001 Sb. requires the operator to provide substitute drinking water during bursts and planned shutoffs, but only within technical possibilities and local conditions. For short repairs a tanker often does not come."],
      ["Is water from a tanker safe to drink?", "Yes, tankers are filled with drinking water and must be reserved for it. Because water can become contaminated while being carried and stored at home, the National Institute of Public Health recommends boiling it for drinking."],
      ["What containers should I use for tanker water?", "Clean, closable food-grade containers such as drinking water jerrycans, bottled water bottles or canisters from distilled or baby water. Do not use containers that held chemicals, paint or oil."],
      ["How long does tanker water keep?", "Drink it ideally the same or the next day and store it closed somewhere cool and dark. Use older water for washing and flushing the toilet."],
      ["Do I have to pay for water from a tanker?", "Not during a burst or planned shutoff – substitute supply is the operator's duty and the water charge is billed by the meter. The customer pays costs only if they caused the interruption themselves."],
    ],
  },
};
