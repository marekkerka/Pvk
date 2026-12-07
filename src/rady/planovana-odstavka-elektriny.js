// Rada: plánovaná odstávka elektřiny – proč, jak a kdy se oznamuje, příprava, změna termínu – zdroje ověřeny 7. 12. 2026
export default {
  id: "planovana-odstavka-elektriny",
  category: "elektrina",
  sources: [
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 25, § 29a) – aktuální znění", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "Vyhláška ERÚ č. 540/2005 Sb., o kvalitě dodávek elektřiny (§ 3, § 4, § 6)", url: "https://www.zakonyprolidi.cz/cs/2005-540" },
    { name: "ERÚ – přehled standardů kvality podle vyhlášky č. 540/2005 Sb.", url: "https://eru.gov.cz/sites/default/files/obsah/prilohy/vyhlaskaeruc5402005tabulka.pdf" },
    { name: "ČEZ – ČEZ Distribuce mění způsob oznamování plánovaných odstávek elektřiny", url: "https://www.cez.cz/cs/pro-media/tiskove-zpravy/cez-distribuce-meni-zpusob-oznamovani-planovanych-odstavek-elektriny-116885" },
    { name: "ČEZ Distribuce – Nejde mi elektřina (poruchy a plánované odstávky)", url: "https://www.cezdistribuce.cz/nejde-mi-elektrina" },
    { name: "PREdistribuce – Hlášení poruchy", url: "https://www.predistribuce.cz/cs/kontakt/hlaseni-poruchy/" },
  ],
  cs: {
    slug: "planovana-odstavka-elektriny",
    title: "Plánovaná odstávka elektřiny: oznámení, lhůty a příprava",
    h1: "Plánovaná odstávka elektřiny: proč se vypíná, jak se oznamuje a jak se připravit",
    desc: "Kdy musí distributor ohlásit plánovanou odstávku elektřiny (15 dní předem), kde oznámení najdete, jak se připravit a co dělat, když se termín změní.",
    lead: "Plánovaná odstávka elektřiny není porucha: distributor vypíná kvůli opravám a údržbě sítě a musí ji ohlásit nejméně 15 dní předem. Vysvětlujeme, kde oznámení hledat, jak se na pár hodin bez proudu připravit a jaká máte práva, když se odstávka protáhne.",
    body: `<h2>Proč distributor vypíná elektřinu?</h2>
<p>Elektřinu k vám nevede obchodník, kterému platíte fakturu, ale <strong>provozovatel distribuční soustavy</strong> – v Česku hlavně ČEZ Distribuce, EG.D a PREdistribuce (rozdíl vysvětluje článek o tom, čím se liší distributor a obchodník). Distributor se stará o vedení, kabely, trafostanice a rozvodné skříně a ty je potřeba průběžně opravovat, měnit a revidovat. Řadu prací nelze bezpečně dělat pod napětím, a proto se část sítě na několik hodin vypne.</p>
<p>Energetický zákon (č. 458/2000 Sb.) dává distributorovi v § 25 odst. 3 právo omezit nebo přerušit dodávku elektřiny v nezbytném rozsahu mimo jiné <strong>při provádění plánovaných prací na zařízení distribuční soustavy nebo v jeho ochranném pásmu</strong>, zejména při opravách, rekonstrukcích, údržbě a revizích. Typické důvody:</p>
<ul>
<li>výměna nebo oprava venkovního vedení, sloupů a izolátorů,</li>
<li>rekonstrukce trafostanice nebo výměna transformátoru,</li>
<li>pokládka nebo přeložka kabelů (často kvůli stavbě silnice či domu),</li>
<li>připojování nových odběrných míst a výroben,</li>
<li>kácení a ořez stromů v ochranném pásmu vedení,</li>
<li>pravidelné revize a údržba zařízení.</li>
</ul>
<p>Plánovaná odstávka se tedy liší od poruchy: o té se nikdo dopředu neví, odstávku naopak distributor připravuje týdny předem a musí vás o ní informovat.</p>

<h2>Kdy musí distributor odstávku oznámit?</h2>
<p>Podle § 25 odst. 5 energetického zákona (ve znění platném k prosinci 2026) je distributor povinen oznámit <strong>začátek i konec</strong> omezení nebo přerušení dodávky kvůli plánovaným pracím <strong>nejméně 15 dnů předem</strong>. Oznámení musí udělat způsobem v místě obvyklým nebo s využitím elektronických komunikací a zároveň ho zveřejnit na svých internetových stránkách.</p>
<p>Výjimka: ohlašovací povinnost nevzniká u <strong>nutných provozních manipulací</strong>, při nichž přerušení nepřekročí 20 minut. Krátké vypnutí kvůli přepojení sítě tedy dopředu ohlášené být nemusí.</p>
<p>Zákon také říká (§ 25 odst. 6), že po odstranění příčiny musí distributor dodávku obnovit bezprostředně. A důležitá věc pro případné škody: při řádně ohlášené odstávce je právo na náhradu škody podle § 25 odst. 7 vyloučeno. Neplatí to, pokud distributor oznamovací povinnost nesplnil.</p>

<h2>Kde oznámení o odstávce najdete?</h2>
<p>Papírová oznámení na sloupech a dveřích domů už nečekejte. Například ČEZ Distribuce je od 1. 1. 2021 přestala vylepovat a přešla na elektronická oznámení. Kde tedy hledat:</p>
<ol>
<li><strong>Web distributora.</strong> ČEZ Distribuce má přehled poruch a plánovaných odstávek na stránce „Nejde mi elektřina“ a v sekci odstávek, PREdistribuce zveřejňuje stav distribuční sítě, EG.D má vyhledávání odstávek podle adresy.</li>
<li><strong>Upozornění e-mailem nebo SMS.</strong> Distributoři nabízejí bezplatnou registraci odběrného místa. U ČEZ Distribuce se k ní podle distributora používá 18místný kód EAN z faktury a datum narození (u firem IČO); upozornění pak chodí nejpozději 15 dní předem. EG.D má podobnou službu v portálu Distribuce24.</li>
<li><strong>Úřední deska obce.</strong> Distributor posílá informace dotčeným obcím a ty je obvykle vyvěšují na úřední desce, webu, v mobilním rozhlase či na sociálních sítích.</li>
<li><strong>Správce domu nebo SVJ.</strong> V bytových domech se informace často šíří přes vývěsku nebo e-mail správce.</li>
<li><strong>Agregátory.</strong> Na <a href="/vypadky-proudu">přehledu výpadků proudu</a> na vypadlo.cz najdete část ohlášených odstávek a poruch na jednom místě a pro svou adresu si můžete zapnout upozornění e-mailem. Jde o neoficiální přehled; závazné je vždy oznámení distributora.</li>
</ol>
<p>Oznámení obvykle uvádí datum, čas začátku a konce a vymezení místa – obec, ulice, čísla popisná nebo konkrétní trafostanici. Pokud si nejste jistí, zda se týká i vás, rozhoduje vaše odběrné místo (EAN). Ověřte si ho u distributora.</p>

<h2>Proč se odstávka týká mě, ale souseda ne?</h2>
<p>Hranice odstávky neodpovídá ulicím, ale tomu, jak je síť zapojená. Dům na stejné straně ulice může být napájený z jiné trafostanice nebo jiného vývodu než váš. Proto se stává, že vy proud nemáte a o dvě čísla dál svítí. Jak síť od elektrárny po zásuvku funguje, popisuje článek <a href="rada:jak-k-vam-jde-elektrina">jak k vám jde elektřina</a>.</p>

<h2>Jak se na plánovanou odstávku připravit</h2>
<p>Ohlášený čas je okno, ve kterém se pracuje. Když montéři skončí dřív, distributor může zapnout i před ohlášeným koncem. Počítejte proto s tím, že proud může naskočit kdykoli během ohlášené doby, a nenechávejte zapnuté spotřebiče, které by tím mohly způsobit škodu nebo požár.</p>
<p>Odstávka obvykle trvá několik hodin. Přesto se vyplatí projít si doma, co všechno na elektřině závisí. Kontrolní seznam:</p>
<h3>Den předem</h3>
<ul>
<li><strong>Nabijte telefony, powerbanky, notebook</strong> a baterie do svítilen.</li>
<li><strong>Dokončete praní, vaření a nabíjení elektromobilu</strong> nebo elektrokola.</li>
<li><strong>Topení:</strong> plynové kotle, tepelná čerpadla i oběhová čerpadla u krbových kamen s výměníkem potřebují elektřinu. V zimě předem vytopte a připravte si teplé oblečení.</li>
<li><strong>Voda:</strong> v rodinném domě s vlastní studnou a domácí vodárnou bez proudu neteče voda. Ve výškových domech může vypadnout čerpadlo, které zvyšuje tlak v horních patrech. Natočte si pár lahví.</li>
<li><strong>Zdravotnické přístroje</strong> (koncentrátor kyslíku, domácí ventilace, polohovací lůžko) – zajistěte náhradní zdroj nebo jiné místo pobytu. Podrobnosti v článku <a href="rada:zdravotnicke-pristroje-vypadek-proudu">zdravotnické přístroje při výpadku proudu</a>.</li>
<li><strong>Brány, garážová vrata, elektrické zámky:</strong> zjistěte, jak se odblokují ručně.</li>
<li><strong>Čerpadla v jímce nebo sklepě</strong> – pokud hrozí zaplavení, vymyslete náhradní řešení.</li>
</ul>
<h3>Těsně před začátkem</h3>
<ul>
<li><strong>Uložte práci a vypněte počítače</strong> řádně, ne výpadkem.</li>
<li><strong>Odpojte citlivou elektroniku</strong> (televizor, počítač, herní konzoli) ze zásuvky. Při obnovení dodávky může dojít k přechodným jevům a odpojený spotřebič je nejjistější ochrana.</li>
<li><strong>Vypněte spotřebiče s ohřevem</strong> – sporák, troubu, žehličku, přímotopy. Po návratu proudu by se zapnuly samy, často ve chvíli, kdy nikdo není doma.</li>
<li><strong>Nepoužívejte výtah</strong> krátce před ohlášeným začátkem.</li>
<li><strong>Lednici a mrazák nechte zavřené.</strong> Plná zavřená mraznička vydrží bez proudu výrazně déle než pootevřená. Více v článku o lednici a mrazáku při výpadku.</li>
</ul>
<h3>Po skončení odstávky</h3>
<ul>
<li>Zapínejte spotřebiče postupně, ne všechny najednou.</li>
<li>Seřiďte hodiny na troubě, mikrovlnce a časovačích. Zkontrolujte kotel, čerpadla a zabezpečovací systém.</li>
<li>Pokud sousedům proud jde a vám ne, zkontrolujte jističe v bytě a hlavní jistič před elektroměrem. Pomůže i postup <a href="/nejde-proud-co-delat">nejde proud – co dělat</a>.</li>
</ul>

<h2>Co když mám fotovoltaiku?</h2>
<p>Běžná fotovoltaická elektrárna připojená do sítě se při odstávce vypne, i když svítí slunce. Střídač musí podle technických pravidel sítě odpojit výrobu, jakmile v síti chybí napětí, aby nepouštěl proud do vedení, na kterém pracují montéři. Elektřinu ze střechy budete mít jen tehdy, když máte baterii a střídač se záložním (ostrovním) režimem. Podrobněji v článku o <a href="rada:zalozni-zdroje-elektriny">záložních zdrojích elektřiny</a>.</p>

<h2>Co když se termín odstávky změní?</h2>
<p>Odstávky se ruší nebo přesouvají poměrně často – kvůli počasí, nemoci pracovníků nebo zdržení na stavbě. ČEZ Distribuce například v minulosti rušila plánované odstávky kvůli silným mrazům a přes vánoční svátky je obvykle neplánuje. Co z toho pro vás plyne:</p>
<ul>
<li><strong>Odstávka zrušena:</strong> registrovaní zákazníci obvykle dostanou zprávu o zrušení. Nárok na žádnou náhradu nevzniká – dodávka přerušena nebyla.</li>
<li><strong>Nový termín:</strong> přesunutá odstávka je nové přerušení a i pro ni platí povinnost oznámit ji nejméně 15 dnů předem.</li>
<li><strong>Vypnuto dřív, než bylo ohlášeno, nebo zapnuto později:</strong> to je porušení standardu kvality.</li>
</ul>

<h2>Odstávka se protáhla: mám nárok na náhradu?</h2>
<p>Vyhláška Energetického regulačního úřadu č. 540/2005 Sb., o kvalitě dodávek elektřiny, stanoví v § 6 <strong>standard dodržení plánovaného přerušení</strong>. Standard je porušen, pokud distributor přeruší distribuci <strong>dříve, než ohlásil</strong>, nebo ji ukončí <strong>později, než ohlásil</strong>.</p>
<table>
<thead><tr><th>Co se stalo</th><th>Náhrada (domácnost, síť do 1 kV)</th><th>Lhůta pro žádost</th></tr></thead>
<tbody>
<tr><td>Vypnuto dříve, než bylo ohlášeno</td><td>10 % roční platby za distribuci, max. 6 000 Kč</td><td>60 kalendářních dnů ode dne následujícího po dni, kdy mělo přerušení začít</td></tr>
<tr><td>Zapnuto později, než bylo ohlášeno</td><td>10 % roční platby za distribuci, max. 6 000 Kč</td><td>60 kalendářních dnů ode dne následujícího po dni, kdy mělo přerušení skončit</td></tr>
</tbody>
</table>
<p>Náhrada se počítá z platby za <strong>distribuci</strong>, ne z celé faktury za elektřinu. Žádost se podává na formuláři podle přílohy vyhlášky, obvykle přes distributora nebo vašeho dodavatele, pokud máte smlouvu o sdružených službách. Nárok nevzniká v případech, které vyhláška vylučuje, například při živelních událostech nebo stavu nouze. Celý postup popisuje článek <a href="rada:nahrada-za-vypadek-elektriny">náhrada za výpadek elektřiny</a>.</p>
<p>Prakticky: když odstávka nekončí v ohlášený čas, <strong>poznamenejte si přesný čas</strong>, kdy proud skutečně naskočil, a uschovejte si oznámení (e-mail, SMS, snímek webu).</p>

<h2>Zranitelní zákazníci mají právo na adresné upozornění</h2>
<p>Energetický zákon od novely zavádí pojem <strong>zranitelná osoba</strong> – člověk, který doma používá přístroj, bez něhož nemůže zachovat základní životní funkce a který potřebuje nepřetržitou dodávku elektřiny. Pokud tento stav doloží dodavateli potvrzením lékaře, má podle § 29a mimo jiné právo na <strong>bezplatné adresné upozornění</strong> na plánovanou odstávku nejpozději 15 dní předem a také na upozornění na poruchu. Pokud se vás to týká, vyřiďte potvrzení dřív, než ho budete potřebovat.</p>

<h2>Časté chyby a mýty</h2>
<ul>
<li><strong>„Odstávku hlásí obchodník.“</strong> Ne – odstávky plánuje a oznamuje distributor. Obchodník o ní často ani neví.</li>
<li><strong>„Když vypnou proud, nic se nemůže stát.“</strong> Při práci na síti se nikdy nespoléhejte na to, že je vypnuto. Na domovní instalaci smí pracovat jen elektrikář s oprávněním.</li>
<li><strong>„Za odstávku mi zaplatí škodu.“</strong> Při řádně ohlášené odstávce zákon náhradu škody vylučuje. Náhrada podle vyhlášky přichází v úvahu jen při nedodržení ohlášeného času.</li>
<li><strong>„Elektrocentrálu prostě zapojím do zásuvky.“</strong> To je nebezpečné pro vás i pro montéry na vedení. Záložní zdroj se k domovní instalaci připojuje jen přes přepínač, který dům od sítě oddělí.</li>
</ul>`,
    faq: [
      ["Kolik dní předem musí být ohlášena odstávka elektřiny?", "Nejméně 15 dnů předem. Tak to stanoví § 25 odst. 5 energetického zákona. Distributor musí oznámit začátek i konec odstávky způsobem v místě obvyklým nebo elektronicky a zveřejnit je na svém webu. Výjimkou jsou nutné provozní manipulace do 20 minut."],
      ["Kde zjistím, jestli bude u nás odstávka elektřiny?", "Na webu svého distributora (ČEZ Distribuce, EG.D, PREdistribuce), na úřední desce obce nebo přes bezplatné upozornění e-mailem či SMS, které distributoři nabízejí po registraci odběrného místa podle kódu EAN."],
      ["Mám nárok na náhradu, když se odstávka protáhne?", "Ano, pokud distributor vypne dříve nebo zapne později, než ohlásil. Domácnost má podle vyhlášky č. 540/2005 Sb. nárok na 10 % roční platby za distribuci, nejvýše 6 000 Kč. Žádost je třeba podat do 60 kalendářních dnů."],
      ["Funguje fotovoltaika při plánované odstávce?", "Běžná síťová fotovoltaika ne. Střídač se při výpadku napětí v síti automaticky odpojí. Elektřinu dodává jen systém s baterií a střídačem, který umí záložní režim."],
      ["Může distributor odstávku zrušit nebo přesunout?", "Ano. Zrušení nezakládá nárok na náhradu. Nový termín musí distributor znovu oznámit nejméně 15 dní předem."],
    ],
  },
  en: {
    slug: "planned-power-outage-czech-republic",
    title: "Planned power outage in Czechia: notice, rules, preparing",
    h1: "Planned power outages in the Czech Republic: why they happen, how they are announced and how to prepare",
    desc: "When a Czech distribution operator must announce a planned power cut (15 days ahead), where to find the notice, how to prepare and what if the date changes.",
    lead: "A planned power outage (plánovaná odstávka) is not a fault: the distribution operator switches off part of the grid for repairs and maintenance and must announce it at least 15 days in advance. Here is where to find the notice, how to prepare for a few hours without power and what your rights are if it overruns.",
    body: `<h2>Why does the grid operator switch the power off?</h2>
<p>Your electricity is not delivered by the supplier who sends you the bill, but by the <strong>distribution system operator</strong> (provozovatel distribuční soustavy). In Czechia that mainly means ČEZ Distribuce, EG.D and PREdistribuce (the difference is explained in our article on distributors and suppliers). The distributor looks after overhead lines, cables, substations and street cabinets, and these need regular repairs, replacement and inspection. Much of this work cannot be done safely while the equipment is live, so part of the network is switched off for a few hours.</p>
<p>Section 25(3) of the Energy Act (zákon č. 458/2000 Sb., energetický zákon) allows the distributor to restrict or interrupt supply to the extent necessary, among other things <strong>when carrying out planned work on the distribution network or within its protection zone</strong>, in particular repairs, reconstruction, maintenance and inspections. Typical reasons include:</p>
<ul>
<li>replacing or repairing overhead lines, poles and insulators,</li>
<li>rebuilding a substation or replacing a transformer,</li>
<li>laying or rerouting cables, often because of road or building works,</li>
<li>connecting new customers and generators,</li>
<li>felling and trimming trees in the protection zone of a line,</li>
<li>routine inspections and maintenance.</li>
</ul>
<p>So a planned outage differs from a fault. Nobody knows about a fault in advance, whereas a planned outage is prepared weeks ahead and the distributor must tell you about it.</p>

<h2>How much notice must the distributor give?</h2>
<p>Under Section 25(5) of the Energy Act (as in force in December 2026), the distributor must announce <strong>both the start and the end</strong> of a planned interruption <strong>at least 15 days in advance</strong>. The notice must be given in the way customary in the locality or by electronic communication, and it must also be published on the distributor's website.</p>
<p>There is one exception. No notice is required for <strong>necessary switching operations</strong> where the interruption does not exceed 20 minutes. A short break while the network is reconfigured therefore need not be announced.</p>
<p>The Act also says (Section 25(6)) that supply must be restored immediately once the cause has been dealt with. One point matters if something gets damaged: for a properly announced outage, Section 25(7) excludes the right to compensation for damage. That exclusion does not apply if the distributor failed to give notice.</p>

<h2>Where will I find the outage notice?</h2>
<p>Do not expect paper notices on poles and front doors any more. ČEZ Distribuce, for example, stopped putting them up on 1 January 2021 and moved to electronic notices. Where to look instead:</p>
<ol>
<li><strong>The distributor's website.</strong> ČEZ Distribuce lists faults and planned outages on its "Nejde mi elektřina" (no electricity) page and in its outage section. PREdistribuce publishes the status of its network, and EG.D lets you search outages by address.</li>
<li><strong>E-mail or SMS alerts.</strong> Distributors offer free registration of your supply point. According to ČEZ Distribuce, you register with the 18-digit EAN code from your bill and your date of birth (a company ID for businesses), and alerts then arrive at least 15 days in advance. EG.D offers a similar service through its Distribuce24 portal.</li>
<li><strong>The municipal notice board (úřední deska).</strong> Distributors send outage information to the affected municipalities, which usually post it on the official notice board, their website, text-message service or social media.</li>
<li><strong>Your building manager or owners' association (SVJ).</strong> In blocks of flats the information often goes round on the noticeboard or by e-mail.</li>
<li><strong>Aggregators.</strong> The <a href="/en/power-outages">power outage overview</a> on vypadlo.cz brings some announced outages and faults together in one place, and you can switch on e-mail alerts for your address. It is an unofficial overview; the distributor's notice is always what counts.</li>
</ol>
<p>A notice usually gives the date, start and end time and the area affected: the municipality, streets, house numbers or a specific substation. If you are unsure whether it covers you, what matters is your supply point (EAN), so check with the distributor.</p>

<h2>Why am I affected when my neighbour is not?</h2>
<p>Outage boundaries follow the way the network is wired, not the street plan. A house on the same side of the street can be fed from a different substation or feeder from yours. That is why your flat may be dark while lights are on two doors down. How the network gets from the power station to your socket is explained in <a href="rada:jak-k-vam-jde-elektrina">how electricity reaches your home</a>.</p>

<h2>How to prepare for a planned outage</h2>
<p>The announced time is the window in which work takes place. If the crew finishes early, the distributor may switch the power back on before the announced end. So assume the power may return at any moment during the announced period, and do not leave on appliances that could cause damage or a fire when it does.</p>
<p>A planned outage usually lasts a few hours. Even so, it is worth going round your home to see what depends on electricity. A checklist:</p>
<h3>The day before</h3>
<ul>
<li><strong>Charge your phones, power banks and laptop</strong>, plus batteries for torches.</li>
<li><strong>Finish the washing and cooking, and charge your electric car</strong> or e-bike.</li>
<li><strong>Heating:</strong> gas boilers, heat pumps and the circulation pumps of stoves with a back boiler all need electricity. In winter, warm the home beforehand and have warm clothes ready.</li>
<li><strong>Water:</strong> in a house with its own well and pressure pump there is no water without power. In tall blocks, the booster pump for the upper floors may stop. Fill a few bottles.</li>
<li><strong>Medical devices</strong> such as an oxygen concentrator, home ventilator or adjustable bed need a backup supply or another place to stay. See <a href="rada:zdravotnicke-pristroje-vypadek-proudu">medical devices during a power cut</a>.</li>
<li><strong>Gates, garage doors and electric locks:</strong> find out how to release them by hand.</li>
<li><strong>Sump and cellar pumps:</strong> if flooding is a risk, plan an alternative.</li>
</ul>
<h3>Just before it starts</h3>
<ul>
<li><strong>Save your work and shut computers down</strong> properly rather than letting them lose power.</li>
<li><strong>Unplug sensitive electronics</strong> such as the TV, computer and games console. Transient effects can occur when power is restored, and an unplugged device is the safest.</li>
<li><strong>Switch off anything that heats</strong>: hob, oven, iron, electric heaters. Otherwise they come back on by themselves when the power returns, often when nobody is home.</li>
<li><strong>Avoid the lift</strong> shortly before the announced start time.</li>
<li><strong>Keep the fridge and freezer closed.</strong> A full, closed freezer lasts much longer without power than one that keeps being opened. More in our article on fridges and freezers during a power cut.</li>
</ul>
<h3>After the outage</h3>
<ul>
<li>Switch appliances back on gradually, not all at once.</li>
<li>Reset clocks on the oven, microwave and timers. Check the boiler, pumps and alarm system.</li>
<li>If your neighbours have power and you do not, check the breakers in your flat and the main breaker in front of the meter. Our guide <a href="/en/power-outage-what-to-do">power outage – what to do</a> helps too.</li>
</ul>

<h2>What if I have solar panels?</h2>
<p>An ordinary grid-connected solar PV system shuts down during an outage, even in full sun. Under the grid's technical rules, the inverter must stop generating as soon as the grid voltage disappears, so that it does not feed power into lines where crews are working. You will only have power from your roof if you have a battery and an inverter with a backup (island) mode. See our article on <a href="rada:zalozni-zdroje-elektriny">backup power for the home</a>.</p>

<h2>What if the outage date changes?</h2>
<p>Planned outages are cancelled or moved fairly often, because of weather, staff illness or delays on site. ČEZ Distribuce, for example, has cancelled planned outages during severe frosts in the past and usually schedules none over the Christmas holidays. What this means for you:</p>
<ul>
<li><strong>Outage cancelled:</strong> registered customers are usually told about the cancellation. No compensation is due, because supply was not interrupted.</li>
<li><strong>New date:</strong> a rescheduled outage is a new interruption, and the 15-day notice rule applies to it as well.</li>
<li><strong>Switched off earlier than announced, or back on later:</strong> this breaches a quality standard.</li>
</ul>

<h2>The outage overran: am I entitled to compensation?</h2>
<p>Decree No. 540/2005 Sb. of the Energy Regulatory Office (ERÚ) on the quality of electricity supply sets out, in Section 6, a <strong>standard for keeping to a planned interruption</strong>. The standard is breached if the distributor cuts supply <strong>earlier than announced</strong> or restores it <strong>later than announced</strong>.</p>
<table>
<thead><tr><th>What happened</th><th>Compensation (household, network up to 1 kV)</th><th>Deadline for claiming</th></tr></thead>
<tbody>
<tr><td>Power cut earlier than announced</td><td>10% of the annual distribution payment, max. CZK 6,000</td><td>60 calendar days from the day after the interruption was due to start</td></tr>
<tr><td>Power restored later than announced</td><td>10% of the annual distribution payment, max. CZK 6,000</td><td>60 calendar days from the day after the interruption was due to end</td></tr>
</tbody>
</table>
<p>Compensation is calculated from what you pay for <strong>distribution</strong>, not from your whole electricity bill. You claim on the form set out in the annex to the decree, usually through the distributor, or through your supplier if you have a combined-services contract (smlouva o sdružených službách). No compensation is due in cases the decree excludes, such as natural disasters or a state of emergency. The full procedure is covered in <a href="rada:nahrada-za-vypadek-elektriny">compensation for a power outage</a>.</p>
<p>In practice: if the outage does not end at the announced time, <strong>note the exact time</strong> the power actually came back, and keep the notice (e-mail, SMS or a screenshot of the website).</p>

<h2>Vulnerable customers are entitled to a personal notice</h2>
<p>An amendment to the Energy Act introduced the concept of a <strong>vulnerable person</strong> (zranitelná osoba): someone who uses a device at home that is essential to keep them alive and that needs an uninterrupted electricity supply. Once this is confirmed to the supplier with a doctor's certificate, Section 29a gives them, among other things, the right to a <strong>free personal notice</strong> of a planned outage at least 15 days ahead, and to be notified of faults. If this applies to you, sort out the certificate before you need it.</p>

<h2>Common mistakes and myths</h2>
<ul>
<li><strong>"My supplier announces outages."</strong> No. Outages are planned and announced by the distributor, and your supplier often does not even know about them.</li>
<li><strong>"Once the power is off, nothing can happen."</strong> Never assume a circuit is dead when working on wiring. Only a qualified, licensed electrician should work on a home installation.</li>
<li><strong>"They will pay for any damage."</strong> For a properly announced outage the law excludes compensation for damage. The decree's compensation applies only if the announced times are not kept.</li>
<li><strong>"I can just plug a generator into a socket."</strong> That is dangerous for you and for the crews working on the line. A backup source should only be connected to a home installation through a changeover switch that isolates the house from the grid.</li>
</ul>`,
    faq: [
      ["How much notice is required for a planned power outage in the Czech Republic?", "At least 15 days, under Section 25(5) of the Energy Act. The distributor must announce the start and end in the customary local way or electronically, and publish it on its website. Necessary switching operations lasting up to 20 minutes are exempt."],
      ["How do I find out about planned power cuts at my address?", "Check your distributor's website (ČEZ Distribuce, EG.D or PREdistribuce) or the municipal notice board. You can also register your supply point by its EAN code for the free e-mail or SMS alerts that distributors offer."],
      ["Do I get compensation if a planned outage overruns?", "Yes, if the distributor cuts power earlier or restores it later than announced. Under Decree No. 540/2005 Sb., a household gets 10% of its annual distribution payment, up to CZK 6,000. You must claim within 60 calendar days."],
      ["Will my solar panels work during a planned outage?", "A standard grid-tied system will not, because the inverter disconnects automatically when grid voltage is lost. Only a system with a battery and a backup-capable inverter keeps supplying the home."],
      ["Can the distributor cancel or reschedule a planned outage?", "Yes. A cancellation does not entitle you to compensation, and a new date must again be announced at least 15 days in advance."],
    ],
  },
};
