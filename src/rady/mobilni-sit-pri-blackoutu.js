// Rada: mobilní síť a internet při blackoutu – výdrž vysílačů, informace, 112, baterie telefonu – zdroje ověřeny 7. 12. 2026
export default {
  id: "mobilni-sit-pri-blackoutu",
  category: "pripravenost",
  sources: [
    { name: "Novinky.cz – Operátoři hlásí výpadky signálu (vyjádření Vodafonu k výdrži baterií vysílačů, 14. 9. 2024)", url: "https://www.novinky.cz/clanek/domaci-operatori-hlasi-vypadky-signalu-predevsim-na-horach-40488205" },
    { name: "Seznam Zprávy – Operátoři se připravují na záplavy (dieselagregáty, linka 112, 14. 9. 2024)", url: "https://www.seznamzpravy.cz/clanek/ekonomika-operatori-se-pripravuji-na-zaplavy-plosne-vypadky-siti-nehrozi-ujistuji-259727" },
    { name: "HZS ČR – Varování obyvatelstva (sirény, SMS, CZ-Alert)", url: "https://hzscr.gov.cz/varovani-obyvatelstva" },
    { name: "Ministerstvo vnitra – Tísňové volání 112", url: "https://archiv.mv.gov.cz/clanek/tisnove-volani.aspx" },
    { name: "HZS ČR – leták Připravenost zachraňuje životy (72 hodin)", url: "https://archiv.hzscr.gov.cz/soubor/pripravenost-zachranuje-zivoty-72h-pdf.aspx" },
    { name: "Noviny kraje – Test varování přes rádio DAB+ (systém ASA, 11. 9. 2026)", url: "https://www.novinykraje.cz/ustecky/2026/09/11/pri-katastrofe-muze-radio-samo-upozornit-na-nebezpeci-vcera-probehlo-testovani-noveho-systemu-varovani/" },
  ],
  cs: {
    slug: "mobilni-sit-internet-pri-blackoutu",
    title: "Mobilní síť a internet při blackoutu: co vydrží a jak dlouho",
    h1: "Mobilní síť a internet při blackoutu: jak dlouho vydrží signál, jak se dovolat a kde brát informace",
    desc: "Jak dlouho vydrží vysílače na baterie, proč vypadne domácí internet, jak se dovolat na 112 i bez SIM, odkud brát zprávy a jak ušetřit baterii telefonu.",
    lead: "Při krátkém výpadku proudu mobil obvykle funguje dál, při dlouhém a rozsáhlém ale signál postupně slábne. Vysílače mají záložní baterie na řádově hodiny a domácí Wi-Fi zhasne hned. Připravte se na to, jak se dovolat a kde brát informace, když síť vypadne.",
    body: `<p>Telefon dnes slouží jako zdroj zpráv, svítilna, platební karta i spojení s rodinou. Při výpadku proudu je proto dobré vědět, co vypadne hned, co vydrží několik hodin a na co se dá spolehnout i při dlouhém blackoutu.</p>

<h2>Co vypadne hned a co vydrží déle</h2>
<table>
<thead><tr><th>Služba</th><th>Co se při výpadku proudu obvykle stane</th></tr></thead>
<tbody>
<tr><td>Domácí Wi-Fi a pevný internet</td><td>Router, optický terminál nebo modem bez elektřiny zhasne okamžitě. Bez záložního zdroje končí internet doma hned.</td></tr>
<tr><td>Mobilní síť (volání, SMS, data)</td><td>Vysílače přejdou na záložní baterie. Podle vyjádření operátorů vydrží řádově hodiny, důležité lokality mají dieselagregáty.</td></tr>
<tr><td>Pevná linka</td><td>Moderní pevné linky běží přes internet (VoIP) nebo bezdrátově a bez proudu nefungují. Bezdrátová sluchátka potřebují elektřinu v základně.</td></tr>
<tr><td>Rozhlas na baterie</td><td>Funguje, dokud vysílá vysílač a máte baterie. Velké vysílače mají vlastní zálohování.</td></tr>
<tr><td>Sirény a obecní rozhlas</td><td>Sirény jsou součástí jednotného systému varování; zda fungují i bez proudu, záleží na typu sirény. Místní rozhlas závisí na vybavení obce.</td></tr>
</tbody>
</table>

<h2>Jak dlouho vydrží vysílače mobilní sítě na baterie?</h2>
<p>Každá základnová stanice (vysílač) má záložní baterie, které ji při výpadku napájení udrží v provozu. Přesná doba se liší podle stanice, stáří baterií a vytížení sítě a operátoři ji systematicky nezveřejňují. Pro představu: při větrné kalamitě v září 2024 uvedl Vodafone, že jeho <strong>vysílače mají záložní baterie, které vydrží přibližně šest hodin</strong>, a hlavní lokality posiluje naftovými generátory. Vodafone v té době také uvedl, že ty nejdůležitější lokality mají stacionární automatický dieselový generátor a další lze připojit k mobilnímu agregátu.</p>
<p>V praxi to znamená:</p>
<ul>
<li><strong>Krátký výpadek</strong> (minuty až několik hodin) mobilní síť obvykle zvládne bez problému.</li>
<li><strong>Dlouhý a rozsáhlý výpadek</strong> (desítky hodin, celý region) způsobí, že vysílače bez agregátu postupně vypínají. Signál pak drží jen stanice s generátorem, a to jen dokud se k nim podaří dovézt naftu. Při kalamitách se také stává, že k vysílači nelze kvůli spadlým stromům nebo vodě vůbec dojet.</li>
<li><strong>Síť bývá přetížená.</strong> Když všichni najednou volají a stahují zprávy, hovory nemusí projít, i když signál máte. Data se zpomalí jako první.</li>
<li>Vysílač může ztratit spojení se zbytkem sítě, i když sám napájení má – například když vypadne napájení optické trasy nebo uzlu, přes který je připojený.</li>
</ul>
<p>Po vichřici v září 2024 hlásil Vodafone zhruba 40 nefunkčních lokalit hlavně na Trutnovsku, kde dodavatel elektřiny přes noc neobnovil dodávku. To dobře ilustruje, že výpadek signálu většinou není chybou operátora, ale důsledkem výpadku proudu, který trvá déle, než stačí baterie.</p>

<h2>Proč vypadne pevný internet, i když „kabel vede až domů“</h2>
<p>Pevné připojení potřebuje elektřinu na více místech:</p>
<ul>
<li><strong>U vás doma</strong> – router, optický terminál (ONT), kabelový nebo DSL modem, případně switch a Wi-Fi opakovače.</li>
<li><strong>V ulici</strong> – venkovní skříně a uzly (u DSL, kabelové televize i některých optických sítí), zesilovače a koncentrátory. Ty mívají jen omezenou zálohu, nebo žádnou.</li>
<li><strong>U poskytovatele</strong> – ústředny a datová centra bývají zálohovaná agregáty, takže páteř sítě běží nejdéle.</li>
</ul>
<p>Když tedy dáte routeru vlastní zálohu (malou UPS nebo powerbanku s vhodným výstupem), může internet chvíli fungovat, ale jen dokud vydrží napájení venkovních zařízení poskytovatele. U lokálních bezdrátových poskytovatelů závisí vše na tom, jak mají zálohované své vysílače.</p>
<p>Pokud doma pracujete z domova nebo potřebujete připojení pro zdravotní techniku, zeptejte se poskytovatele, jak dlouho jeho síť ve vaší lokalitě vydrží bez proudu. Možnosti záloh pro domácnost popisuje článek <a href="rada:zalozni-zdroje-elektriny">Záložní zdroje elektřiny</a>.</p>

<h2>Tísňové volání: 112 funguje i bez SIM a kreditu</h2>
<p>Podle ministerstva vnitra se na <strong>jednotné evropské číslo 112</strong> dovoláte z jakéhokoliv telefonu, i když nemáte kredit nebo SIM kartu nebo je v daném místě omezený signál. Pokud vaše síť nefunguje, telefon se při tísňovém volání obvykle pokusí využít síť jiného operátora, je-li v dosahu. Linka 112 také umožňuje určit polohu volajícího.</p>
<ul>
<li><strong>112</strong> – jednotné evropské číslo, operátoři mluví i cizími jazyky.</li>
<li><strong>150</strong> – hasiči, <strong>155</strong> – záchranná služba, <strong>158</strong> – policie.</li>
<li>Volejte jen v ohrožení života, zdraví nebo majetku. Kvůli tomu, že nejde proud, na tísňové linky nevolejte – výpadek hlaste distributorovi (viz níže) a zbytečně neblokujte linky, které jiní potřebují.</li>
<li>Při přetížené síti zkoušejte volat opakovaně a krátce; mezi pokusy počkejte několik sekund.</li>
</ul>
<p>Výpadek proudu hlaste poruchové lince svého distributora: <strong>ČEZ Distribuce 800 850 860</strong>, <strong>EG.D 800 22 55 77</strong>, <strong>PREdistribuce 800 823 823</strong>. Postup při výpadku krok za krokem najdete v návodu <a href="/nejde-proud-co-delat">Nejde proud – co dělat</a>.</p>

<h2>Jak se dozvědět, co se děje, když nejde internet</h2>
<h3>Rádio na baterie</h3>
<p>HZS ČR mezi základní zásoby na 72 hodin řadí <strong>rádio a svítilnu na baterie</strong>. Rozhlasové vysílání je při rozsáhlém výpadku nejspolehlivější zdroj informací: velké vysílače mají vlastní zálohu, a když vypadnou mobilní data, rádio ještě hraje. Vhodné je rádio s FM i DAB+, na tužkové baterie, ideálně s možností dobíjení klikou nebo solárním panelem. Funguje i rádio v autě – auto ale nenechávejte běžet v garáži nebo jiném uzavřeném prostoru.</p>
<p>Na celostátní dění se zaměřují stanice Českého rozhlasu (Radiožurnál) a regionální stanice ČRo, které informují o místní situaci. HZS ČR na stránce o varování obyvatelstva doporučuje při mimořádné události zapnout rozhlas a televizi.</p>
<p>Český rozhlas a České Radiokomunikace v září 2026 testovaly systém <strong>ASA</strong>, kdy se kompatibilní rádio DAB+ samo zapne a přehraje varování. Jde zatím o test, kompatibilních přijímačů je málo a sirény ani varování do mobilu nenahrazuje.</p>
<h3>Sirény a místní rozhlas</h3>
<p>Varovný signál <strong>Všeobecná výstraha</strong> je kolísavý tón sirén trvající 140 sekund. Když ho uslyšíte, ukryjte se v budově, zavřete okna a zapněte rádio. Zkouška sirén je nepřerušovaný tón, zpravidla každou první středu v měsíci ve 12:00. Mnoho obcí má také rozhlas nebo SMS a aplikační systémy pro občany – zaregistrujte se do nich předem.</p>
<h3>Varovné zprávy do mobilu: SMS a CZ-Alert</h3>
<p>Při závažných mimořádných událostech může HZS ČR rozeslat <strong>SMS na všechny mobilní telefony v ohrožené oblasti</strong>, bez registrace. Nový systém <strong>CZ-Alert</strong> postavený na technologii Cell Broadcast, který zobrazí varování přímo na displeji všech telefonů v dosahu vysílačů v zasažené oblasti, se zavádí; HZS uvádí, že bude k dispozici od konce roku 2026. Obě cesty ale potřebují fungující mobilní síť – při dlouhém blackoutu na ně nespoléhejte jako na jediný zdroj.</p>
<h3>Když ještě funguje internet</h3>
<p>Pokud máte data, informace o výpadcích proudu zveřejňují distributoři na svých webech a v aplikacích; souhrnný neoficiální přehled hlášených výpadků je na stránce <a href="/vypadky-proudu">výpadky proudu</a> na vypadlo.cz. Stránky si načtěte, dokud data jdou – textové stránky jsou na pomalém připojení použitelnější než videa.</p>

<h2>Jak ušetřit baterii telefonu při výpadku proudu</h2>
<ol>
<li><strong>Zapněte úsporný režim</strong> (Android: Úspora baterie, iPhone: Režim nízké spotřeby). Při delším výpadku použijte i extrémní úsporný režim, pokud ho telefon má.</li>
<li><strong>Snižte jas displeje</strong> a zkraťte dobu do zhasnutí obrazovky. Displej je největší spotřebič.</li>
<li><strong>Vypněte mobilní data, Wi-Fi, Bluetooth a polohu</strong>, pokud je zrovna nepotřebujete. Data zapínejte jen na chvíli, když chcete zkontrolovat zprávy.</li>
<li><strong>Při slabém signálu</strong> telefon spotřebuje víc energie na hledání sítě. Když signál vůbec není, zapněte režim Letadlo a jednou za čas ho vypněte, abyste zjistili, jestli se síť vrátila.</li>
<li><strong>Posílejte SMS místo hovorů a videohovorů.</strong> SMS projde i v přetížené síti častěji než hovor a spotřebuje minimum energie.</li>
<li><strong>Nepoužívejte telefon jako svítilnu</strong> – na svícení mějte baterku. Nehrajte hry a nesledujte videa.</li>
<li><strong>Telefon udržujte v teple</strong>. V mrazu baterie rychle ztrácí kapacitu; noste ho v kapse u těla.</li>
<li><strong>Domluvte se s rodinou</strong>, že telefony nebudou mít všichni zapnuté pořád – stačí jeden zapnutý a ostatní v úsporném režimu nebo vypnuté.</li>
</ol>

<h2>Co připravit předem</h2>
<ul>
<li><strong>Nabitou powerbanku</strong> (nebo dvě) a nabíjecí kabely. Powerbanku průběžně dobíjejte, za měsíce se sama vybíjí.</li>
<li><strong>Nabíječku do auta</strong> – auto je při výpadku dobrý zdroj energie, ale nabíjejte jen venku s větráním, nikdy s motorem v uzavřené garáži.</li>
<li><strong>Papírový seznam důležitých čísel</strong> – rodina, sousedé, lékař, distributor elektřiny, vodárna, správce domu. Když se telefon vybije, čísla z něj nevytáhnete.</li>
<li><strong>Rádio na baterie</strong> a náhradní baterie.</li>
<li><strong>Dohodu s rodinou</strong>: kde se sejdete, když se nebudete moci spojit, a kdo se postará o starší příbuzné nebo sousedy.</li>
<li><strong>Hotovost</strong> – bez proudu a sítě nefungují platební terminály ani bankomaty.</li>
<li>Pokud máte <strong>zdravotní přístroj</strong> s dálkovým monitorováním nebo tísňové tlačítko, zjistěte, jak se chová bez proudu a bez sítě. Víc v článku <a href="rada:zdravotnicke-pristroje-vypadek-proudu">Výpadek proudu a zdravotnické přístroje doma</a>.</li>
</ul>
<p>Širší domácí plán na dlouhý výpadek proudu popisuje článek <a href="rada:pripravenost-na-blackout">Jak se připravit na blackout</a>.</p>

<h2>Časté mýty</h2>
<ul>
<li><strong>„Při blackoutu mobil nefunguje vůbec.“</strong> Prvních několik hodin síť obvykle běží na záložní baterie, jen může být přetížená.</li>
<li><strong>„Mobilní síť vydrží, dokud mám nabitý telefon.“</strong> Nabitý telefon nepomůže, když vypnou vysílače v okolí.</li>
<li><strong>„Bez SIM se nikam nedovolám.“</strong> Na 112 ano, z jakéhokoliv telefonu.</li>
<li><strong>„Když mám UPS na router, internet poběží.“</strong> Jen dokud mají proud i zařízení poskytovatele v ulici.</li>
</ul>`,
    faq: [
      ["Jak dlouho vydrží mobilní signál při výpadku proudu?", "Vysílače mají záložní baterie na řádově hodiny; Vodafone v roce 2024 uvedl přibližně šest hodin. Důležité lokality mají dieselagregáty, takže při dlouhém blackoutu signál postupně slábne a drží jen tam, kde agregáty běží."],
      ["Dovolám se na 112 bez SIM karty?", "Ano. Podle ministerstva vnitra se na 112 dovoláte z jakéhokoliv telefonu, i bez kreditu nebo SIM karty a při omezeném signálu, a linka umožňuje určit polohu volajícího."],
      ["Proč při výpadku proudu nefunguje internet?", "Router, modem i optický terminál potřebují elektřinu, stejně jako venkovní uzly poskytovatele v ulici. I se záložním zdrojem pro router proto internet poběží jen tak dlouho, dokud mají proud zařízení poskytovatele."],
      ["Kde zjistím informace, když nejde proud ani internet?", "Nejspolehlivější je rádio na baterie, ideálně stanice Českého rozhlasu včetně regionálních. Sledujte také sirény, obecní rozhlas a varovné SMS od hasičů."],
      ["Jak ušetřit baterii mobilu při blackoutu?", "Zapněte úsporný režim, snižte jas, vypněte data, Wi-Fi a polohu, když je nepotřebujete, a místo hovorů posílejte SMS. Bez signálu použijte režim Letadlo a telefon držte v teple."],
    ],
  },
  en: {
    slug: "mobile-network-internet-during-blackout",
    title: "Mobile network and internet in a blackout: what keeps working",
    h1: "Mobile network and internet in a blackout: how long the signal lasts, how to call for help and where to get information",
    desc: "How long mobile masts last on batteries, why home internet fails, calling 112 without a SIM, where to get news and how to save phone battery in a blackout.",
    lead: "During a short power cut your mobile usually keeps working, but in a long, widespread blackout the signal gradually fades. Masts have backup batteries lasting a matter of hours, and home Wi-Fi goes off at once. Plan how you will call for help and get information when the network goes down.",
    body: `<p>A phone is now your news source, torch, payment card and link to your family. In a power cut it helps to know what fails immediately, what lasts a few hours, and what you can rely on even in a long blackout.</p>

<h2>What fails at once and what lasts longer</h2>
<table>
<thead><tr><th>Service</th><th>What usually happens in a power cut</th></tr></thead>
<tbody>
<tr><td>Home Wi-Fi and fixed broadband</td><td>The router, fibre terminal or modem switches off immediately. Without a backup supply, home internet ends straight away.</td></tr>
<tr><td>Mobile network (calls, texts, data)</td><td>Masts switch to backup batteries. According to the operators these last a matter of hours; key sites have diesel generators.</td></tr>
<tr><td>Landline</td><td>Modern landlines run over the internet (VoIP) or wirelessly and do not work without power. Cordless handsets need power at the base station.</td></tr>
<tr><td>Battery radio</td><td>Works as long as the transmitter is on air and you have batteries. Large transmitters have their own backup power.</td></tr>
<tr><td>Sirens and municipal loudspeakers</td><td>Sirens are part of the national warning system; whether they work without mains power depends on the type of siren. Municipal loudspeakers depend on the village or town's equipment.</td></tr>
</tbody>
</table>

<h2>How long do mobile masts last on batteries?</h2>
<p>Every base station (mast) has backup batteries that keep it running when the mains supply fails. The exact time varies with the site, the age of the batteries and how busy the network is, and operators do not publish it systematically. As an indication: during the windstorm of September 2024, Vodafone said its <strong>masts have backup batteries lasting approximately six hours</strong> and that it was reinforcing its main sites with diesel generators. Vodafone also said at the time that its most important sites have permanent automatic diesel generators and others can be connected to a mobile generator.</p>
<p>In practice this means:</p>
<ul>
<li><strong>A short outage</strong> (minutes to a few hours) is usually handled by the mobile network without trouble.</li>
<li><strong>A long, widespread outage</strong> (tens of hours, a whole region) means masts without generators gradually shut down. The signal then holds only at sites with generators, and only as long as fuel can be delivered. In storms, fallen trees or floodwater sometimes make it impossible to reach a mast at all.</li>
<li><strong>The network gets congested.</strong> When everyone calls and downloads news at once, calls may fail even if you have a signal. Data slows down first.</li>
<li>A mast can lose its link to the rest of the network even if it still has power – for example when the fibre route or the node it connects through loses power.</li>
</ul>
<p>After the September 2024 storm, Vodafone reported around 40 sites down, mainly around Trutnov, where the electricity supply had not been restored overnight. This shows that a loss of signal is usually not the operator's fault but the result of a power cut lasting longer than the batteries.</p>

<h2>Why fixed broadband fails even though "the cable comes all the way home"</h2>
<p>A fixed connection needs power in several places:</p>
<ul>
<li><strong>In your home</strong> – the router, fibre terminal (ONT), cable or DSL modem, and any switch or Wi-Fi extenders.</li>
<li><strong>In the street</strong> – roadside cabinets and nodes (for DSL, cable TV and some fibre networks), amplifiers and concentrators. These often have only limited backup, or none at all.</li>
<li><strong>At the provider</strong> – exchanges and data centres are usually backed up by generators, so the core network runs longest.</li>
</ul>
<p>So if you give your router its own backup (a small UPS or a power bank with a suitable output), the internet may keep working for a while, but only as long as the provider's street equipment has power. With local wireless providers, everything depends on how well their own transmitters are backed up.</p>
<p>If you work from home or need a connection for medical equipment, ask your provider how long its network in your area lasts without power. Backup options for households are covered in <a href="rada:zalozni-zdroje-elektriny">Backup power sources</a>.</p>

<h2>Emergency calls: 112 works without a SIM or credit</h2>
<p>According to the Czech Ministry of the Interior, you can call the <strong>single European emergency number 112</strong> from any phone, even without credit or a SIM card, or where the signal is limited. If your own network is down, the phone will usually try another operator's network for an emergency call, if one is in range. Line 112 also allows the caller's location to be determined.</p>
<ul>
<li><strong>112</strong> – the single European number; operators also speak foreign languages, including English.</li>
<li><strong>150</strong> – fire brigade, <strong>155</strong> – ambulance, <strong>158</strong> – police.</li>
<li>Call only when life, health or property is at risk. Do not call emergency lines just because the power is off – report the outage to the distribution system operator (see below) and keep the lines free for those who need them.</li>
<li>If the network is congested, try again with short calls and wait a few seconds between attempts.</li>
</ul>
<p>Report a power cut to your distribution system operator's fault line: <strong>ČEZ Distribuce 800 850 860</strong>, <strong>EG.D 800 22 55 77</strong>, <strong>PREdistribuce 800 823 823</strong> (Prague). A step-by-step guide is in <a href="/en/power-outage-what-to-do">Power outage – what to do</a>.</p>

<h2>How to find out what is going on without internet</h2>
<h3>Battery radio</h3>
<p>The Czech Fire and Rescue Service (HZS ČR) lists <strong>a battery radio and torch</strong> among the basic supplies for 72 hours. In a widespread outage, radio broadcasting is the most reliable source of information: large transmitters have their own backup, and when mobile data fails the radio still plays. A radio with FM and DAB+, running on AA batteries and ideally with a wind-up or solar charger, is a good choice. A car radio works too – but never leave the car running in a garage or other enclosed space.</p>
<p>Czech Radio (Český rozhlas) stations such as Radiožurnál cover national news, and its regional stations report on the local situation – broadcasts are in Czech. On its public warning page, HZS ČR advises turning on the radio and television during an emergency.</p>
<p>In September 2026 Czech Radio and České Radiokomunikace tested the <strong>ASA</strong> system, in which a compatible DAB+ radio switches itself on and plays a warning. It is still only a test, few compatible receivers exist, and it does not replace sirens or mobile alerts.</p>
<h3>Sirens and municipal loudspeakers</h3>
<p>The warning signal <strong>General Warning</strong> (Všeobecná výstraha) is a rising and falling siren tone lasting 140 seconds. When you hear it, go indoors, close the windows and turn on the radio. The siren test is a continuous tone, usually on the first Wednesday of the month at 12:00. Many municipalities also have loudspeakers or SMS and app-based systems for residents – register in advance.</p>
<h3>Warnings to your phone: SMS and CZ-Alert</h3>
<p>In serious emergencies HZS ČR can send <strong>an SMS to all mobile phones in the area at risk</strong>, with no registration needed. A new system, <strong>CZ-Alert</strong>, based on Cell Broadcast technology, which shows a warning directly on the screen of every phone in range of the masts in the affected area, is being introduced; HZS says it will be available from the end of 2026. Both channels need a working mobile network, though – in a long blackout do not rely on them as your only source.</p>
<h3>While the internet still works</h3>
<p>If you have data, distribution system operators publish information on power outages on their websites and apps; an unofficial combined overview of reported outages is on the <a href="/en/power-outages">power outages</a> page of vypadlo.cz. Load pages while data still works – text pages are more usable on a slow connection than videos.</p>

<h2>How to save your phone battery in a power cut</h2>
<ol>
<li><strong>Turn on battery saver</strong> (Android: Battery Saver, iPhone: Low Power Mode). In a longer outage use an extreme battery saving mode if your phone has one.</li>
<li><strong>Lower the screen brightness</strong> and shorten the screen timeout. The display uses the most energy.</li>
<li><strong>Turn off mobile data, Wi-Fi, Bluetooth and location</strong> when you do not need them. Switch data on briefly just to check messages.</li>
<li><strong>With a weak signal</strong> the phone uses more energy searching for the network. When there is no signal at all, switch on Airplane mode and turn it off now and then to see whether the network is back.</li>
<li><strong>Send texts instead of making calls or video calls.</strong> An SMS gets through a congested network more often than a call and uses minimal energy.</li>
<li><strong>Do not use your phone as a torch</strong> – keep a proper torch for that. Skip games and videos.</li>
<li><strong>Keep the phone warm</strong>. In frost the battery loses capacity quickly; carry it in an inside pocket.</li>
<li><strong>Agree with your family</strong> that not everyone keeps their phone on all the time – one switched on is enough, with the others in battery saving mode or switched off.</li>
</ol>

<h2>What to prepare in advance</h2>
<ul>
<li><strong>A charged power bank</strong> (or two) and charging cables. Top the power bank up regularly – it slowly discharges over the months.</li>
<li><strong>A car charger</strong> – a car is a good energy source in a power cut, but charge only outdoors with ventilation, never with the engine running in a closed garage.</li>
<li><strong>A paper list of important numbers</strong> – family, neighbours, your doctor, the electricity distributor, the water company, the building manager. Once your phone is flat, you cannot get the numbers out of it.</li>
<li><strong>A battery radio</strong> and spare batteries.</li>
<li><strong>A family plan</strong>: where you will meet if you cannot contact each other, and who will look after older relatives or neighbours.</li>
<li><strong>Cash</strong> – without power and network, card terminals and cash machines do not work.</li>
<li>If you use <strong>medical equipment</strong> with remote monitoring or a personal alarm button, find out how it behaves without power and without network. More in <a href="rada:zdravotnicke-pristroje-vypadek-proudu">Power cuts and home medical equipment</a>.</li>
</ul>
<p>A broader household plan for a long power cut is in <a href="rada:pripravenost-na-blackout">How to prepare for a blackout</a>.</p>

<h2>Common myths</h2>
<ul>
<li><strong>"In a blackout mobiles do not work at all."</strong> For the first few hours the network usually runs on backup batteries; it may just be congested.</li>
<li><strong>"The mobile network lasts as long as my phone is charged."</strong> A charged phone does not help once the masts around you switch off.</li>
<li><strong>"Without a SIM I cannot call anyone."</strong> You can call 112, from any phone.</li>
<li><strong>"If my router has a UPS, the internet will keep running."</strong> Only as long as the provider's street equipment has power too.</li>
</ul>`,
    faq: [
      ["How long does mobile signal last during a power cut?", "Masts have backup batteries lasting a matter of hours; in 2024 Vodafone said about six hours. Key sites have diesel generators, so in a long blackout the signal gradually fades and holds only where generators are running."],
      ["Can I call 112 without a SIM card in the Czech Republic?", "Yes. According to the Czech Ministry of the Interior you can call 112 from any phone, even without credit or a SIM card and with limited signal, and the line allows your location to be determined."],
      ["Why does the internet stop working in a power cut?", "Your router, modem and fibre terminal need electricity, and so do the provider's street cabinets and nodes. Even with a backup supply for the router, the internet only runs while the provider's equipment has power."],
      ["Where can I get information when there is no power or internet?", "A battery radio is the most reliable source, ideally Czech Radio stations including the regional ones. Also listen for sirens and municipal loudspeakers and watch for warning texts from the fire service."],
      ["How do I save my phone battery during a blackout?", "Turn on battery saver, lower the brightness, switch off data, Wi-Fi and location when not needed, and send texts instead of calling. With no signal, use Airplane mode and keep the phone warm."],
    ],
  },
};
