// Rada: slovník pojmů z oznámení o výpadcích vody, elektřiny a tepla – zdroje ověřeny 7. 12. 2026
export default {
  id: "slovnik-vypadku",
  category: "pojmy",
  sources: [
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích (§ 3, § 9) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 25, § 45, § 54, § 76) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "SZÚ – Zásady správné praxe při výstavbě a opravách vodovodní sítě (metodické doporučení, 2014)", url: "https://szu.gov.cz/wp-content/uploads/2023/02/pece_o_sit.pdf" },
    { name: "ČEPS – Zpráva k události 4. 7. 2025", url: "https://www.ceps.cz/cs/zprava-k-udalosti-4-7-2025" },
  ],
  cs: {
    slug: "slovnik-vypadku-odstavka-havarie-predzasobeni",
    title: "Slovník výpadků: odstávka, havárie, předzásobení a další",
    h1: "Slovník výpadků: co znamená odstávka, havárie, výluka nebo „umožněno předzásobení“",
    desc: "Odstávka, havárie, výluka, předzásobení, náhradní zásobování, snížený tlak: co pojmy z oznámení vodáren, distributorů a tepláren znamenají a co z nich plyne.",
    lead: "Oznámení o výpadcích píší provozovatelé úsporně a odborným jazykem. Tento slovník vysvětluje nejčastější pojmy u vody, elektřiny a tepla, včetně toho, jaké lhůty a povinnosti s nimi spojuje zákon.",
    body: `<p>Vodárny, distributoři elektřiny a teplárny používají v oznámeních ustálené výrazy, které mají často i právní význam. Podle toho, jestli jde o „odstávku“, nebo „havárii“, se liší, jak dlouho dopředu vás musí provozovatel informovat a co pro vás musí zajistit. Pojmy jsou seřazené tak, jak je v oznámeních potkáte nejčastěji. U každého je uvedeno, jak se liší u vody, elektřiny a tepla.</p>

<h2>Základní typy výpadků</h2>

<h3>Odstávka (plánovaná odstávka)</h3>
<p>Předem ohlášené přerušení dodávky kvůli opravám, údržbě, revizím, rekonstrukci nebo připojování nových odběratelů. Provozovatel ví den a čas předem a musí vás upozornit:</p>
<ul>
<li><strong>voda</strong> – alespoň <strong>15 dnů předem</strong> spolu s dobou trvání prací (zákon o vodovodech a kanalizacích, § 9 odst. 7),</li>
<li><strong>elektřina</strong> – alespoň <strong>15 dnů předem</strong> způsobem v místě obvyklým nebo elektronicky a zároveň na webu distributora (energetický zákon, § 25 odst. 5),</li>
<li><strong>teplo a teplá voda</strong> – plánované práce musí být oznámeny alespoň <strong>15 dní předem</strong> (energetický zákon, § 76 odst. 4).</li>
</ul>
<p>Podrobně o tom, jak se připravit na vypnutí proudu, píšeme v článku <a href="rada:planovana-odstavka-elektriny">plánovaná odstávka elektřiny</a>.</p>

<h3>Výluka</h3>
<p>Výraz, který používají hlavně vodárny (například Pražské vodovody a kanalizace) pro plánované vyřazení části sítě z provozu. Prakticky jde o totéž co plánovaná odstávka: úsek řadu se uzavře, opraví nebo propojí a pak znovu zprovozní. Slovo výluka se používá i v dopravě, s vodou to ale nijak nesouvisí.</p>

<h3>Havárie</h3>
<p>Náhlá a nečekaná událost na vodovodu, kanalizaci nebo přípojce, typicky prasklé potrubí. U vody má havárie přesný právní význam: provozovatel smí při havárii, živelní pohromě nebo ohrožení zdraví či majetku přerušit nebo omezit dodávku <strong>bez předchozího upozornění</strong> (§ 9 odst. 5). Musí ale příčinu odstranit neprodleně a dodávku bezodkladně obnovit. Rozdíl mezi havárií a odstávkou podrobně vysvětluje článek <a href="rada:havarie-vs-odstavka-vody">havárie vs. odstávka vody</a>.</p>

<h3>Porucha</h3>
<p>U elektřiny se pro neplánovaný výpadek používá spíš slovo porucha: spadlý strom na vedení, poškozený kabel, závada v trafostanici. Distributor smí dodávku přerušit „při vzniku a odstraňování poruch“ bez předchozího ohlášení. U vody se slovo porucha používá jako obecnější výraz, například „porucha na vodovodním řadu“, a v praxi znamená totéž co havárie.</p>

<h3>Přerušení dodávky</h3>
<p>Dodávka úplně ustala: z kohoutku neteče voda, v zásuvce není napětí, radiátory chladnou. Přerušení může být plánované i havarijní. Výraz je obecný a sám neříká nic o příčině.</p>

<h3>Omezení dodávky</h3>
<p>Dodávka nepřestala úplně, ale je nižší nebo podmíněná. U vody to může být snížený tlak, dodávka jen v určitých hodinách nebo zákaz použití vody k pití. U tepla nižší teplota topné vody. U elektřiny se omezením rozumí hlavně regulační opatření při stavu nouze, kdy se odběr snižuje podle předem připravených plánů.</p>

<h2>Pojmy z oznámení vodáren</h2>

<h3>Umožněno předzásobení (možnost předzásobení)</h3>
<p>Formulace, kterou používají například Severomoravské vodovody a kanalizace v oznámeních o poruchách i plánovaných pracích. Znamená, že voda ještě nějakou dobu poteče a vy si můžete natočit zásobu před tím, než se úsek uzavře. Typicky jde o čas mezi zveřejněním oznámení a začátkem prací, u poruchy jde někdy jen o desítky minut. Neznamená to, že vám vodárna vodu někam doveze.</p>
<p>Co natočit: pitnou vodu do čistých uzavíratelných nádob (orientačně několik litrů na osobu na den), vodu na splachování do kbelíků nebo vany. Pokud oznámení uvádí „umožněno předzásobení a následně pojezd cisterny“, po uzavření vody přijede do oblasti cisterna.</p>

<h3>Náhradní zásobování</h3>
<p>Dodávka pitné vody jinou cestou než vodovodem: cisterna, vodní vak, balená voda. Zákon ukládá provozovateli zajistit náhradní zásobování při havárii i při plánované odstávce, ale <strong>„v mezích technických možností a místních podmínek“</strong> (§ 9 odst. 8). Neznamená to tedy, že cisterna musí stát u každého domu. Obec si způsob náhradního zásobování může upravit obecně závaznou vyhláškou. Jak používat cisternu a do čeho vodu nabírat, popisuje článek <a href="rada:cisterna-nahradni-zasobovani">cisterna a náhradní zásobování</a>.</p>

<h3>Snížený tlak</h3>
<p>Voda teče, ale slabě, a ve vyšších patrech nebo ve výše položených ulicích nemusí téct vůbec. Bývá to při manipulacích na síti, kdy vodárna oblast zásobuje náhradní cestou, nebo při velké poruše. Bojlery, průtokové ohřívače a pračky se mohou chovat nestandardně. Proč tlak závisí na nadmořské výšce a patře, vysvětluje článek <a href="rada:vodojem-tlakova-pasma">vodojem a tlaková pásma</a>.</p>

<h3>Ztráta funkce sekčního uzávěru</h3>
<p>Sekční uzávěr je armatura (nejčastěji šoupě) v ulici, která odděluje jednotlivé úseky sítě, aby se při opravě nemusela zavírat celá čtvrť. Když uzávěr „ztratí funkci“, přestane těsnit nebo se nedá zavřít či otevřít. Pro odběratele to má dva možné důsledky: při jiné opravě musí vodárna zavřít vzdálenější uzávěry a bez vody zůstane větší oblast, nebo se vadný uzávěr musí vyměnit, k čemuž je potřeba úsek odstavit. Podobně „selhání funkce přípojkového uzávěru“ znamená závadu na uzávěru odbočky k jednomu domu. Ten je podle zákona součástí vodovodu, ne vaší přípojky. Více o armaturách najdete ve článku <a href="rada:vodovodni-sit-pojmy">vodovodní síť: pojmy</a>.</p>

<h3>Jiná manipulace na vodovodní síti</h3>
<p>Přepojování, zavírání a otevírání uzávěrů, propojování nových řadů nebo převádění oblasti na jiný zdroj či vodojem. Často jde o krátké přerušení nebo kolísání tlaku, ale po manipulaci bývá voda chvíli zakalená.</p>

<h3>Proplach (odkalení)</h3>
<p>Vypouštění vody z řadu přes hydranty nebo kalníky, aby se z potrubí vyplavily usazeniny. Státní zdravotní ústav ve svém metodickém doporučení uvádí, že se úseky sítě před opětovným uvedením do provozu proplachují, dokud voda není čirá. Proplachy se dělají i preventivně.</p>

<h2>Pojmy z oznámení distributorů elektřiny</h2>

<h3>Plánované přerušení distribuce</h3>
<p>Formální název odstávky elektřiny. Distributor (ČEZ Distribuce, EG.D, PREdistribuce a další) ji oznamuje na webu a v místě obvyklém, obvykle s výčtem ulic a čísel popisných nebo trafostanic. Výjimka: krátké provozní manipulace, při kterých přerušení <strong>nepřekročí 20 minut</strong>, distributor ohlašovat nemusí (§ 25 odst. 5).</p>

<h3>Stav nouze</h3>
<p>Situace, kdy je ohrožena rovnováha nebo bezpečnost elektrizační soustavy. Vyhlašuje ho provozovatel přenosové soustavy (ČEPS) nebo distributor podle § 54 energetického zákona. ČEPS například vyhlásil stav nouze pro celé Česko při rozsáhlém výpadku 4. července 2025 a zrušil ho od půlnoci 5. července. Ve stavu nouze lze omezovat dodávky podle regulačních plánů. Co se při rozpadu soustavy děje, popisuje článek o <a href="rada:blackout-prenosova-soustava">blackoutu a přenosové soustavě</a>.</p>

<h3>Výpadek nn / vn</h3>
<p>Zkratky napěťových hladin: nn znamená nízké napětí (230/400 V v ulicích a domech), vn vysoké napětí (typicky 22 kV, v některých oblastech 35 kV nebo 10 kV) mezi rozvodnami a trafostanicemi. Porucha na nn obvykle postihne pár ulic, porucha na vn celou obec nebo více obcí. Podrobně to vysvětluje článek <a href="rada:jak-k-vam-jde-elektrina">jak k vám jde elektřina</a>.</p>

<h2>Pojmy z oznámení tepláren</h2>

<h3>Omezení dodávky tepla</h3>
<p>Teplárna dodává, ale méně, například s nižší teplotou topné vody, nebo jen teplou vodu bez topení. Plánované práce musí ohlásit 15 dní předem. Bez ohlášení smí dodávku přerušit nebo omezit při ohrožení zdraví či majetku, při stavu nouze a při nezbytných provozních manipulacích na dobu <strong>4 hodin</strong> (§ 76 odst. 4).</p>

<h3>Odstávka teplé vody</h3>
<p>Typicky letní přerušení dodávky teplé vody kvůli revizím a opravám teplovodů a předávacích stanic. Délku určuje dodavatel tepla, oznámení musí přijít alespoň 15 dní předem.</p>

<h2>Časové údaje v oznámeních</h2>

<h3>Předpokládaný konec</h3>
<p>Odhad provozovatele, kdy bude dodávka obnovena. U plánovaných prací bývá poměrně spolehlivý, u havárií je to jen první odhad, který se během opravy často posouvá (například když se po rozkopání ukáže, že je poškozený delší úsek). Závazné ani garantované to není: zákon ukládá obnovit dodávku bezodkladně po odstranění příčiny, nestanoví ale pevnou lhůtu.</p>

<h3>Obnovení dodávky</h3>
<p>Okamžik, kdy provozovatel znovu pustí vodu, zapne proud nebo obnoví dodávku tepla. U vody to neznamená, že je hned vše jako dřív: po napuštění potrubí bývá voda zakalená nebo „bílá“ od vzduchu a z kohoutků může chvíli prskat. Nechte ji odtéct, dokud není čirá. Podrobnosti najdete v článku <a href="rada:zakalena-voda-po-oprave">zakalená voda po opravě</a>. U elektřiny se obnovení někdy děje postupně po částech sítě, takže soused může mít proud dřív než vy.</p>

<h3>Doba trvání a „do odvolání“</h3>
<p>Pokud oznámení uvádí „do odvolání“ nebo „do odstranění poruchy“, provozovatel konec zatím neumí odhadnout. Sledujte web provozovatele. Na vypadlo.cz můžete <a href="/">zkontrolovat svou adresu</a> a nastavit si upozornění e-mailem. Údaje přebíráme z veřejných zdrojů, závazné jsou vždy informace provozovatele.</p>

<h2>Stručný přehled: kdo musí co oznámit</h2>
<table>
<thead><tr><th>Situace</th><th>Voda</th><th>Elektřina</th><th>Teplo</th></tr></thead>
<tbody>
<tr><td>Plánované práce</td><td>alespoň 15 dnů předem</td><td>alespoň 15 dnů předem</td><td>alespoň 15 dní předem</td></tr>
<tr><td>Havárie / porucha</td><td>bez upozornění</td><td>bez upozornění</td><td>bez upozornění (ohrožení zdraví, majetku)</td></tr>
<tr><td>Krátké manipulace</td><td>neupraveno zvlášť</td><td>bez ohlášení do 20 minut</td><td>bez ohlášení do 4 hodin</td></tr>
<tr><td>Náhradní řešení</td><td>náhradní zásobování v mezích možností</td><td>zákon nestanoví</td><td>zákon nestanoví</td></tr>
</tbody>
</table>

<h2>Časté omyly</h2>
<ul>
<li><strong>„Havárie znamená, že voda nepoteče dlouho.“</strong> Ne nutně. Mnoho havárií se opraví za několik hodin, naopak plánovaná rekonstrukce může trvat celý den.</li>
<li><strong>„Předzásobení znamená, že přijede cisterna.“</strong> Ne. Znamená jen, že si máte vodu natočit předem. O cisterně musí oznámení mluvit výslovně.</li>
<li><strong>„Předpokládaný konec je garantovaný.“</strong> Je to odhad. U havárií se často posouvá.</li>
<li><strong>„Nejde proud, tak je to porucha distributora.“</strong> Nejdřív zkontrolujte jistič a chránič ve svém rozvaděči. Pokud nejde proud jen vám, příčina bývá v domovní instalaci. Postup najdete v návodu <a href="/nejde-proud-co-delat">nejde proud, co dělat</a>.</li>
</ul>
<p>Přehled aktuálních výpadků vody je na stránce <a href="/odstavky-vody">odstávky vody</a>, výpadky proudu najdete na stránce <a href="/vypadky-proudu">výpadky proudu</a>.</p>`,
    faq: [
      ["Co znamená umožněno předzásobení?", "Voda ještě nějakou dobu poteče a vodárna vás vyzývá, abyste si před uzavřením úseku natočili zásobu pitné i užitkové vody. Samo o sobě to neznamená, že přijede cisterna."],
      ["Jaký je rozdíl mezi odstávkou a havárií vody?", "Odstávka je plánovaná a vodárna ji musí oznámit alespoň 15 dnů předem. Havárie je náhlá porucha, při které smí vodárna přerušit dodávku bez upozornění, musí ji ale co nejdřív obnovit."],
      ["Co je výluka vody?", "Výluka je výraz vodáren pro plánované vyřazení úseku vodovodní sítě z provozu kvůli opravě nebo propojení. Pro odběratele znamená totéž co plánovaná odstávka."],
      ["Jak dlouho dopředu musí být ohlášena odstávka elektřiny?", "Distributor musí plánované přerušení ohlásit alespoň 15 dnů předem. Krátké provozní manipulace do 20 minut ohlašovat nemusí."],
      ["Je předpokládaný konec výpadku závazný?", "Není. Jde o odhad provozovatele, který se u havárií během opravy často posouvá. Zákon ukládá obnovit dodávku bezodkladně po odstranění příčiny, pevnou lhůtu nestanoví."],
    ],
  },
  en: {
    slug: "outage-glossary-czech-terms",
    title: "Outage glossary: Czech terms for water and power cuts",
    h1: "Outage glossary: what odstávka, havárie, výluka and předzásobení mean",
    desc: "Odstávka, havárie, výluka, předzásobení, náhradní zásobování: the Czech terms used in water, electricity and heating outage notices explained in English.",
    lead: "Czech utilities write outage notices in short, technical language. This glossary explains the terms you are most likely to see for water, electricity and heating, together with the notice periods and duties the law attaches to them.",
    body: `<p>Water companies, electricity distribution companies and heating suppliers in Czechia use fixed phrases in their notices, and many of them have a legal meaning. Whether an event is an <em>odstávka</em> (planned shutdown) or a <em>havárie</em> (emergency failure) decides how much warning the operator must give you and what it must provide. The terms below are grouped roughly in the order you will meet them, with notes on how they differ between water, electricity and heating. The Czech term comes first so you can recognise it on a notice.</p>

<h2>The main types of outage</h2>

<h3>Odstávka (planned shutdown)</h3>
<p>A supply interruption announced in advance because of repairs, maintenance, inspections, reconstruction or connecting new customers. The operator knows the date and time beforehand and must warn you:</p>
<ul>
<li><strong>water</strong> – at least <strong>15 days ahead</strong>, together with how long the work will last (Water Supply and Sewerage Act, Section 9(7)),</li>
<li><strong>electricity</strong> – at least <strong>15 days ahead</strong>, in the usual local way or electronically, and on the distributor's website (Energy Act, Section 25(5)),</li>
<li><strong>heating and hot water</strong> – planned work must be announced at least <strong>15 days ahead</strong> (Energy Act, Section 76(4)).</li>
</ul>
<p>How to prepare for a scheduled power cut is covered in our article on <a href="rada:planovana-odstavka-elektriny">planned electricity shutdowns</a>.</p>

<h3>Výluka (planned closure of a section)</h3>
<p>A word used mainly by water companies, for example Pražské vodovody a kanalizace (the Prague water operator), for taking part of the network out of service as planned. In practice it means the same as a planned shutdown: a section of main is closed, repaired or connected, then put back into service. You may also know the word from public transport closures; here it has nothing to do with trams.</p>

<h3>Havárie (emergency failure)</h3>
<p>A sudden, unexpected failure on the water main, sewer or service pipe, typically a burst pipe. For water it has a precise legal meaning: in the event of a havárie, a natural disaster or a threat to health or property, the operator may interrupt or reduce supply <strong>without prior notice</strong> (Section 9(5)). It must remove the cause promptly and restore supply without delay. The difference is explained in detail in <a href="rada:havarie-vs-odstavka-vody">emergency failure vs planned water shutdown</a>.</p>

<h3>Porucha (fault)</h3>
<p>For electricity, an unplanned outage is usually called a <em>porucha</em>: a tree on the line, a damaged cable, a fault in a substation. The distributor may interrupt supply "when faults occur and are being repaired" without warning. Water companies also use the word, for example "porucha na vodovodním řadu" (fault on the water main), which in practice means the same as havárie.</p>

<h3>Přerušení dodávky (interruption of supply)</h3>
<p>Supply has stopped completely: no water from the tap, no voltage at the socket, radiators going cold. It can be planned or unplanned. The term says nothing about the cause.</p>

<h3>Omezení dodávky (restricted supply)</h3>
<p>Supply has not stopped entirely but is reduced or conditional. For water this can mean low pressure, supply only at certain hours or a ban on drinking the water. For heating it means a lower flow temperature. For electricity it mainly refers to measures during a state of emergency, when consumption is reduced according to prepared plans.</p>

<h2>Terms used by water companies</h2>

<h3>Umožněno předzásobení (you may stock up beforehand)</h3>
<p>A phrase used, for example, by Severomoravské vodovody a kanalizace (the water company for much of the Ostrava region) in notices about both faults and planned work. It means water will keep running for a while and you can fill containers before the section is closed. Usually this is the time between the notice going online and work starting; with a fault it can be just tens of minutes. It does not mean the company will bring you water.</p>
<p>What to fill: drinking water in clean containers with lids (as a rough guide, several litres per person per day), and water for flushing the toilet in buckets or the bath. If the notice says "umožněno předzásobení a následně pojezd cisterny", a water tanker will come to the area after the supply is shut off.</p>

<h3>Náhradní zásobování (alternative supply)</h3>
<p>Drinking water supplied by means other than the mains: a tanker, a water bag or bottled water. The law requires the operator to arrange it both during an emergency failure and a planned shutdown, but only <strong>"within technical possibilities and local conditions"</strong> (Section 9(8)). So it does not guarantee a tanker outside every house. A municipality may set out how alternative supply works locally in a by-law. How to use a tanker and what to collect water in is explained in <a href="rada:cisterna-nahradni-zasobovani">water tankers and alternative supply</a>.</p>

<h3>Snížený tlak (low pressure)</h3>
<p>Water runs, but weakly, and on upper floors or in streets higher up it may not run at all. It is common while the network is being re-routed or during a large failure. Boilers, instantaneous water heaters and washing machines may misbehave. Why pressure depends on altitude and floor is explained in <a href="rada:vodojem-tlakova-pasma">water reservoirs and pressure zones</a>.</p>

<h3>Ztráta funkce sekčního uzávěru (section valve failure)</h3>
<p>A section valve is a fitting in the street, usually a gate valve, that separates sections of the network so that a whole district need not be shut off for one repair. When the valve "loses its function", it no longer seals or cannot be opened or closed. For customers this has two possible consequences: during another repair the company must close valves further away and a larger area goes without water, or the faulty valve itself must be replaced, which needs the section shut down. Similarly, "selhání funkce přípojkového uzávěru" means a fault on the valve at the branch serving one building. By law that valve is part of the public water system, not of your service pipe. More on valves and fittings is in <a href="rada:vodovodni-sit-pojmy">water network terms</a>.</p>

<h3>Jiná manipulace na vodovodní síti (other work on the network)</h3>
<p>Re-routing, opening and closing valves, connecting new mains or switching an area to another source or reservoir. Often this means a short interruption or fluctuating pressure, and the water may be cloudy for a while afterwards.</p>

<h3>Proplach / odkalení (flushing)</h3>
<p>Running water out of a main through hydrants or drain valves to wash out sediment. The National Institute of Public Health (SZÚ) says in its guidance that sections of network are flushed before going back into service until the water runs clear. Flushing is also done as routine maintenance.</p>

<h2>Terms used by electricity distributors</h2>

<h3>Plánované přerušení distribuce (planned interruption of distribution)</h3>
<p>The formal name for a planned power cut. The distributor, such as ČEZ Distribuce, EG.D or PREdistribuce, announces it on its website and locally, usually listing streets and house numbers or transformer stations. One exception: short switching operations where the interruption <strong>does not exceed 20 minutes</strong> need not be announced (Section 25(5)).</p>

<h3>Stav nouze (state of emergency)</h3>
<p>A situation in which the balance or security of the power system is at risk. It is declared by the transmission system operator ČEPS or by a distributor under Section 54 of the Energy Act. ČEPS declared it for the whole country during the large outage on 4 July 2025 and lifted it at midnight on 5 July. During a state of emergency supply can be restricted according to load-reduction plans. What happens when the grid collapses is covered in our article on <a href="rada:blackout-prenosova-soustava">blackouts and the transmission system</a>.</p>

<h3>Výpadek nn / vn (low-voltage / high-voltage outage)</h3>
<p>Abbreviations for voltage levels: nn means low voltage (230/400 V in streets and homes), vn means high voltage (typically 22 kV, in some areas 35 kV or 10 kV) between substations and transformer stations. A low-voltage fault usually affects a few streets; a high-voltage fault can cut off a whole village or several. See <a href="rada:jak-k-vam-jde-elektrina">how electricity reaches your home</a>.</p>

<h2>Terms used by heating suppliers</h2>

<h3>Omezení dodávky tepla (restricted heat supply)</h3>
<p>The heating plant is still supplying, but less, for example at a lower temperature, or hot water only without space heating. Planned work must be announced 15 days in advance. Without notice, the supplier may interrupt or restrict supply in the event of a threat to health or property, during a state of emergency, and for necessary operational switching lasting up to <strong>4 hours</strong> (Section 76(4)).</p>

<h3>Odstávka teplé vody (hot water shutdown)</h3>
<p>Typically a summer interruption of hot water for inspections and repairs of heat pipelines and substations. The supplier decides how long it lasts; the notice must come at least 15 days in advance.</p>

<h2>Times and dates in notices</h2>

<h3>Předpokládaný konec (estimated end)</h3>
<p>The operator's estimate of when supply will be restored. For planned work it is fairly reliable; for emergency failures it is only a first estimate that often moves during the repair, for example when digging reveals a longer damaged section. It is not binding or guaranteed: the law requires supply to be restored without delay once the cause is removed but sets no fixed deadline.</p>

<h3>Obnovení dodávky (supply restored)</h3>
<p>The moment the operator turns the water, power or heat back on. With water this does not mean everything is instantly back to normal: after a main is refilled the water is often cloudy or "milky" from air, and taps may splutter for a while. Let it run until it is clear; see <a href="rada:zakalena-voda-po-oprave">cloudy water after a repair</a>. With electricity, restoration sometimes happens in stages, so your neighbour may have power before you.</p>

<h3>Do odvolání (until further notice)</h3>
<p>If a notice says "do odvolání" (until further notice) or "do odstranění poruchy" (until the fault is fixed), the operator cannot yet estimate the end. Keep an eye on the operator's website. On vypadlo.cz you can <a href="/en/">check your address</a> and sign up for email alerts. We take the data from public sources; the operator's information is always the authoritative one.</p>

<h2>Quick overview: who must announce what</h2>
<table>
<thead><tr><th>Situation</th><th>Water</th><th>Electricity</th><th>Heating</th></tr></thead>
<tbody>
<tr><td>Planned work</td><td>at least 15 days ahead</td><td>at least 15 days ahead</td><td>at least 15 days ahead</td></tr>
<tr><td>Emergency failure / fault</td><td>no notice required</td><td>no notice required</td><td>no notice required (threat to health or property)</td></tr>
<tr><td>Short switching operations</td><td>no specific rule</td><td>no notice up to 20 minutes</td><td>no notice up to 4 hours</td></tr>
<tr><td>Alternative provision</td><td>alternative supply within possibilities</td><td>not required by law</td><td>not required by law</td></tr>
</tbody>
</table>

<h2>Common misunderstandings</h2>
<ul>
<li><strong>"Havárie means the water will be off for a long time."</strong> Not necessarily. Many emergency repairs take a few hours, while a planned reconstruction can last all day.</li>
<li><strong>"Předzásobení means a tanker is coming."</strong> No. It only means you should fill containers beforehand. A tanker has to be mentioned explicitly.</li>
<li><strong>"The estimated end is guaranteed."</strong> It is an estimate and often moves during emergency repairs.</li>
<li><strong>"No power means the distributor has a fault."</strong> First check the circuit breaker and residual current device in your own consumer unit. If only your flat is without power, the cause is usually inside the building. See <a href="/en/power-outage-what-to-do">power outage: what to do</a>.</li>
</ul>
<p>Current water outages are listed on the <a href="/en/water-outages">water outages</a> page and power cuts on the <a href="/en/power-outages">power outages</a> page.</p>`,
    faq: [
      ["What does umožněno předzásobení mean on a Czech water notice?", "It means the water will keep running for a while and the water company is inviting you to fill containers with drinking and washing water before the section is closed. On its own it does not mean a tanker will come."],
      ["What is the difference between odstávka and havárie?", "An odstávka is a planned shutdown that the water company must announce at least 15 days ahead. A havárie is a sudden failure such as a burst main, when supply may be cut without notice but must be restored as soon as possible."],
      ["What does výluka vody mean?", "Výluka is the term water companies use for a planned closure of a section of the network for repair or connection work. For customers it means the same as a planned shutdown."],
      ["How much notice must be given for a planned power cut in Czechia?", "The distribution company must announce a planned interruption at least 15 days in advance. Short switching operations lasting no more than 20 minutes do not need to be announced."],
      ["Is the estimated end of an outage binding?", "No. It is the operator's estimate and often changes during emergency repairs. The law requires supply to be restored without delay once the cause is removed, but sets no fixed deadline."],
    ],
  },
};
