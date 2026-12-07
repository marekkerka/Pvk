// Rada: evakuační zavazadlo a domácí nouzová zásoba na 72 hodin – zdroje ověřeny 5. 12. 2026
export default {
  id: "nouzove-zavazadlo",
  category: "pripravenost",
  sources: [
    { name: "72h.gov.cz (MV ČR, HZS ČR) – Evakuace a evakuační zavazadlo", url: "https://www.72h.gov.cz/cs/evakuace" },
    { name: "72h.gov.cz – Nouzové zásoby na 72 hodin", url: "https://www.72h.gov.cz/cs/nouzove-zasoby" },
    { name: "72h.gov.cz – Pomoc sousedům", url: "https://www.72h.gov.cz/cs/sousedi" },
    { name: "HZS Kraje Vysočina – Evakuace (rady a doporučení)", url: "https://archiv.hzscr.gov.cz/soubor/ochrana-obyvatelstva-rady-a-doporuceni--evakuace-pdf.aspx" },
    { name: "Policie ČR – Evakuace a evakuační zavazadlo", url: "https://policie.gov.cz/evakuace-a-evakuacni-zavazadlo" },
  ],
  cs: {
    slug: "evakuacni-zavazadlo-co-sbalit",
    title: "Evakuační zavazadlo: co sbalit a jak mít zásoby na 72 hodin",
    h1: "Evakuační zavazadlo a domácí nouzová zásoba na 72 hodin: co sbalit a kde je mít",
    desc: "Rozdíl mezi evakuačním zavazadlem a domácí zásobou, přehledná tabulka obsahu, doklady, léky, věci pro děti, seniory a zvířata podle doporučení HZS ČR.",
    lead: "Evakuační zavazadlo je batoh, se kterým během pár minut odejdete z domova. Domácí nouzová zásoba vám pomůže přečkat tři dny doma bez proudu, vody nebo obchodů. Co do kterého patří podle Ministerstva vnitra a hasičů a jak na to s dětmi, seniory a zvířaty.",
    body: `<h2>Evakuační zavazadlo a nouzová zásoba: v čem je rozdíl</h2>
<p>Doporučení kampaně <strong>72 hodin</strong>, kterou připravilo Ministerstvo vnitra s Hasičským záchranným sborem ČR, počítá se dvěma různými situacemi. V té častější zůstáváte doma, jen nefunguje elektřina, voda nebo topení – pak potřebujete <strong>domácí nouzovou zásobu</strong>. V té vzácnější musíte domov rychle opustit, například při povodni, požáru nebo úniku nebezpečné látky – pak potřebujete <strong>evakuační zavazadlo</strong>.</p>
<table>
<thead><tr><th></th><th>Evakuační zavazadlo</th><th>Domácí nouzová zásoba</th></tr></thead>
<tbody>
<tr><td>K čemu</td><td>Rychlý odchod z domova na neznámou dobu</td><td>Přečkat doma 72 hodin bez základních služeb</td></tr>
<tr><td>Forma</td><td>Batoh nebo taška, kterou unesete</td><td>Zásoby ve spíži, skříni, sklepě</td></tr>
<tr><td>Jídlo a voda</td><td>Trvanlivé jídlo na den, voda na pití</td><td>Jídlo pro celou domácnost na 72 hodin, voda na pití i hygienu</td></tr>
<tr><td>Doklady a peníze</td><td>Originály dokladů, kopie, hotovost, karty</td><td>Hotovost, kopie dokumentů</td></tr>
<tr><td>Kde</td><td>U východu, aby se dal hned vzít</td><td>Kdekoli doma, obměňovat při běžných nákupech</td></tr>
</tbody>
</table>
<p>Obojí se doplňuje: z domácí zásoby si při evakuaci vezmete vodu a jídlo do batohu, rádio a svítilnu můžete používat doma i na cestě.</p>

<h2>Co patří do evakuačního zavazadla</h2>
<p>Seznam vychází z kontrolního seznamu na webu 72h.gov.cz. Zavazadlo označte štítkem se jménem a telefonním číslem majitele.</p>
<table>
<thead><tr><th>Skupina</th><th>Co zabalit</th></tr></thead>
<tbody>
<tr><td>Doklady a peníze</td><td>Občanský průkaz, pas, kartička zdravotní pojišťovny; kopie důležitých dokumentů (rodný a oddací list, důležité smlouvy); klíče; hotovost v mincích a bankovkách různé hodnoty, platební karty</td></tr>
<tr><td>Elektronika</td><td>Telefon s nabíječkou, nabitá powerbanka, náhradní baterie a kabely, rádio a svítilna na baterie; telefonní čísla blízkých na papíře</td></tr>
<tr><td>Zdraví a hygiena</td><td>Lékárnička a pravidelně užívané léky na týden, brýle nebo kontaktní čočky, dezinfekce na ruce, toaletní papír a hygienické potřeby, ručník</td></tr>
<tr><td>Jídlo a pití</td><td>Balená voda na pití (nouzově 2 litry na dospělého a den), trvanlivé jídlo na den, hrnek, miska, příbor, multifunkční nůž</td></tr>
<tr><td>Oblečení a spaní</td><td>Pevná obuv, pláštěnka, náhradní oblečení a prádlo, spacák nebo deka, karimatka</td></tr>
<tr><td>Domácí zvířata</td><td>Krmivo, léky, misky, přepravka, náhubek, vodítko</td></tr>
<tr><td>Zábava</td><td>Tužka a papír, kniha, časopis nebo společenská hra, hračky pro děti</td></tr>
</tbody>
</table>
<p>Starší leták HZS Kraje Vysočina a stránka Policie ČR uvádějí navíc otvírák na konzervy, zápalky, šicí potřeby, pojistné smlouvy a cennosti. Konkrétní obsah vždy přizpůsobte situaci: při povodni se hodí holínky a nepromokavé obaly, v zimě čepice, rukavice a teplá vrstva navíc.</p>

<h2>Jak velké má zavazadlo být</h2>
<p>Zavazadlo musíte unést pěšky, případně i do schodů nebo k autobusu na shromaždišti. Batoh je praktičtější než kufr, protože máte volné ruce pro děti nebo zvíře. Těžké věci dejte ke zádům, doklady a léky do horní nebo vnitřní kapsy, kde je najdete bez vybalování. Pokud to jde, má mít každý dospělý svůj batoh a větší děti menší batoh s vlastními věcmi. Před uložením si ho zkuste nasadit a ujít s ním pár set metrů.</p>

<h2>Doklady: originály, kopie a zálohy</h2>
<ul>
<li><strong>Originály</strong> dokladů, které nosíte běžně (občanský průkaz, kartičku pojišťovny), přibalíte při odchodu. Do zavazadla rovnou uložte to, co doma jen leží: pas, rodné listy dětí, oddací list.</li>
<li><strong>Kopie</strong> důležitých smluv (pojištění domácnosti a nemovitosti, nájemní nebo kupní smlouva), technického průkazu auta a zdravotních zpráv dejte do uzavíratelného sáčku, aby nezvlhly.</li>
<li><strong>Digitální kopie</strong> si podle doporučení 72 hodin uložte i do telefonu. Pamatujte, že bez proudu a signálu se k cloudu nedostanete – fotky mějte přímo v zařízení.</li>
<li><strong>Kontakty na papíře.</strong> Telefony rodiny, lékaře, pojišťovny, zaměstnavatele a školy. Vybitý telefon je bez nich k ničemu.</li>
</ul>

<h2>Léky a zdravotní pomůcky</h2>
<p>Příručka 72 hodin doporučuje mít pravidelně užívané léky na týden, a to <strong>včetně popisu, jak je užíváte</strong>. Při evakuaci se můžete dostat k jinému lékaři, který vaši léčbu nezná.</p>
<ul>
<li>Seznam léků s dávkováním, diagnózami a alergiemi, nejlépe s kopií poslední lékařské zprávy.</li>
<li>Léky, které je nutné uchovávat v chladu (například inzulin), si připravte do chladicí tašky až při odchodu.</li>
<li>Zdravotní pomůcky: brýle, kontaktní čočky a roztok, naslouchadla s náhradními bateriemi, glukometr, inhalátor, inkontinenční pomůcky.</li>
<li>Základ lékárničky podle 72h.gov.cz: léky proti bolesti, horečce a průjmu, obvazy a náplasti, jednorázové rukavice, škrtidlo, dezinfekce na rány a ruce, záchranářská fólie, respirátory, teploměr, pinzeta a nůžky.</li>
</ul>
<p>Léky v zavazadle obměňujte podle data expirace. Pokud lékař předepisuje léky jen na měsíc, domluvte se s ním, jak si vytvořit malou rezervu.</p>

<h2>Děti</h2>
<ul>
<li>Dětem a dalším zranitelným osobám dejte při evakuaci do kapsy <strong>kartičku se jménem, adresou a kontaktem na příbuzné</strong>. Doporučují to MV, hasiči i policie.</li>
<li>Přibalte malou oblíbenou hračku, knížku nebo hru. Pomáhá dítěti zvládnout stres.</li>
<li>Pro malé děti: pleny, vlhčené ubrousky, náhradní oblečení, kojeneckou výživu a vodu vhodnou pro kojence, lahev a dudlík.</li>
<li>Mluvte s dětmi přiměřeně věku a klidně. Podle příručky 72 hodin děti zrcadlí naše emoce; pomáhá zdůraznit, že situaci řeší odborníci a že budete spolu.</li>
<li>Domluvte se se školou nebo školkou, jak postupuje při mimořádné události a kdo smí dítě vyzvednout.</li>
</ul>

<h2>Senioři a lidé se zvláštními potřebami</h2>
<p>Pokud se staráte o člověka ve vyšším věku nebo se zdravotním postižením, připravte zavazadlo i pro něj: léky na delší dobu, specifické potraviny, pomůcky (chodítko, hůl, naslouchadla) a kontakt na pečovatelskou službu. Domluvte se, kdo pro něj při evakuaci přijde. Web 72h.gov.cz připomíná, že sousedé ve vyšším věku nebo s handicapem mohou mít potíže dostat se k vodě a informacím – upozorněte je na evakuaci a nabídněte pomoc.</p>

<h2>Domácí zvířata</h2>
<p>Psy a kočky si podle HZS a policie vezměte s sebou v uzavřené přepravce, psa na vodítku a s náhubkem. Na shromaždišti a v náhradním ubytování bude hodně lidí a zvíře bude ve stresu. Do zavazadla patří krmivo a voda na několik dní, misky, léky, očkovací průkaz a fotografie zvířete pro případ, že by se ztratilo. Starší leták HZS doporučuje ostatní zvířata, která nelze přepravit, nechat doma s dostatečnou zásobou vody a krmiva.</p>

<h2>Kde zavazadlo mít a jak ho udržovat</h2>
<ul>
<li>Na místě, kde ho v noci a ve spěchu najdete, ideálně u vchodových dveří nebo v předsíni. Ne ve sklepě, který může zatopit voda.</li>
<li>Všichni v domácnosti musí vědět, kde je.</li>
<li>Jednou za půl roku zkontrolujte trvanlivost jídla, vody a léků, nabijte powerbanku, vyměňte baterie a vyměňte oblečení podle ročního období a velikosti dětí.</li>
<li>Co lze mít připravené předem, mějte; co používáte denně (léky, nabíječku, klíče), si zapište na lístek, který leží navrchu.</li>
</ul>

<h2>Jak zavazadlo sbalit za jeden večer</h2>
<ol>
<li>Vyberte batoh, který už doma máte, a položte vedle něj vytištěný kontrolní seznam.</li>
<li>Nejdřív doklady a kopie: projděte šuplíky, nafoťte smlouvy a zdravotní zprávy, kopie vložte do sáčku.</li>
<li>Pak léky: týdenní dávka, seznam s dávkováním, základ lékárničky.</li>
<li>Elektronika: nabijte powerbanku, vložte nové baterie do svítilny a rádia a vyzkoušejte je.</li>
<li>Oblečení na jeden den a noc, pláštěnka, deka nebo spacák.</li>
<li>Voda a trvanlivé jídlo na den, hrnek, příbor, nůž.</li>
<li>Co chybí, napište na nákupní seznam a doplňte během týdne.</li>
<li>Batoh označte jménem a telefonem, uložte na domluvené místo a do kalendáře si zapište kontrolu za šest měsíců.</li>
</ol>
<p>Pokud v domě žijí cizinci, kteří nerozumí dobře česky, upozorněte je, že při evakuaci budou pokyny hlavně v češtině, a nabídněte jim, že jim je přetlumočíte. Příručka 72 hodin je k dispozici i v angličtině a ukrajinštině.</p>

<h2>Domácí nouzová zásoba na 72 hodin</h2>
<p>Pro situace, kdy zůstáváte doma, doporučuje 72h.gov.cz šest základních položek: balenou vodu na pití, nádoby na vodu, trvanlivé jídlo pro celou domácnost na 72 hodin, lékárničku a léky na týden, rádio a svítilnu na baterie a hotovost. Doplnit je vhodné powerbanku, kopie dokumentů, plynový vařič a zápalky, dezinfekci, hygienické potřeby, krmivo pro zvířata, multifunkční nůž, hasicí přístroj nebo hasicí deku, lepicí pásku, pytle na odpadky, hlásiče kouře a detektory plynů a plnou nádrž v autě.</p>
<p>Kolik vody na osobu a jak ji skladovat, rozebírá článek <a href="rada:zasoba-pitne-vody">Zásoba pitné vody doma</a>. Co při dlouhém výpadku proudu přestane fungovat a jak si udělat rodinný plán, najdete v článku <a href="rada:pripravenost-na-blackout">Jak se připravit na blackout</a>.</p>

<h2>Když přijde výzva k evakuaci</h2>
<p>O evakuaci rozhodují úřady a informují o ní veřejnoprávní a regionální média, obecní rozhlas, sirény a záchranné složky. Výzvu je nutné uposlechnout. Před odchodem podle 72h.gov.cz:</p>
<ol>
<li>Uhaste oheň v kamnech nebo krbu.</li>
<li>Vypněte elektrické spotřebiče kromě lednice a mrazáku.</li>
<li>Zavřete okna a dveře, vypněte ventilaci a klimatizaci.</li>
<li>Uzavřete vodu a plyn.</li>
<li>Upozorněte sousedy a nabídněte jim pomoc.</li>
<li>Vezměte evakuační zavazadlo, zamkněte byt a na dveře nalepte lístek, kdy a kam jste odešli, se jmény a kontaktem. Pokud jdete k příbuzným, uveďte jejich adresu.</li>
<li>Dostavte se na určené místo a řiďte se pokyny. Před odjezdem autem zvažte počasí a palivo.</li>
</ol>
<p>Pozor na rozdíl: siréna s kolísavým tónem po dobu 140 sekund (<strong>všeobecná výstraha</strong>) neznamená evakuaci, ale pokyn okamžitě se ukrýt v nejbližší pevné budově, zavřít okna, vypnout ventilaci a poslouchat rádio nebo televizi.</p>
<p>Během mimořádné události se může přerušit i dodávka vody nebo elektřiny v okolí. Po návratu domů zkontrolujte, zda už provozovatel dodávky obnovil; přehled výpadků a kontrolu adresy najdete na <a href="/">úvodní stránce vypadlo.cz</a>, závazné jsou informace provozovatele.</p>

<h2>Časté chyby</h2>
<ul>
<li><strong>Zavazadlo, které neunesete</strong>, nebo kufr na kolečkách do bláta a schodů.</li>
<li><strong>Doklady jen v telefonu.</strong> Bez proudu a signálu se k nim nedostanete.</li>
<li><strong>Prošlé léky a vybité baterie</strong> v batohu, který léta nikdo neotevřel.</li>
<li><strong>Zapomenuté zvíře</strong> – přepravka, vodítko a krmivo patří k zavazadlu.</li>
<li><strong>Odchod bez vzkazu.</strong> Lístek na dveřích usnadní záchranářům kontrolu evakuované oblasti.</li>
</ul>`,
    faq: [
      ["Co má obsahovat evakuační zavazadlo?", "Podle MV a HZS doklady, kopie dokumentů, klíče, hotovost a karty, telefon s nabíječkou a powerbankou, rádio a svítilnu, léky na týden a lékárničku, hygienu, vodu a jídlo na den, náhradní oblečení, pláštěnku, spacák nebo deku a věci pro děti a zvířata."],
      ["Jaký je rozdíl mezi evakuačním zavazadlem a nouzovou zásobou?", "Evakuační zavazadlo je batoh pro rychlý odchod z domova. Domácí nouzová zásoba slouží k přečkání 72 hodin doma bez proudu, vody nebo obchodů a obsahuje víc vody a jídla pro celou domácnost."],
      ["Kde mít evakuační zavazadlo?", "Na místě, kde ho rychle najdete i potmě, například v předsíni u vchodových dveří, ne ve sklepě. Všichni v domácnosti by měli vědět, kde je."],
      ["Co dát dětem při evakuaci?", "Do kapsy kartičku se jménem, adresou a kontaktem na příbuzné, do zavazadla oblíbenou hračku, náhradní oblečení a u malých dětí pleny, výživu a vodu vhodnou pro kojence."],
      ["Co udělat s domácím zvířetem při evakuaci?", "Psy a kočky vezměte s sebou v uzavřené přepravce, psa na vodítku a s náhubkem. Přibalte krmivo, vodu, misky, léky a očkovací průkaz."],
    ],
  },
  en: {
    slug: "emergency-grab-bag-what-to-pack",
    title: "Emergency grab bag: what to pack and a 72-hour home supply",
    h1: "Evacuation bag and 72-hour home emergency supply: what to pack and where to keep it",
    desc: "The difference between an evacuation bag and a home emergency supply, a clear packing table, documents, medicines, children, older people and pets.",
    lead: "An evacuation bag is the backpack you leave home with in a few minutes. A home emergency supply helps you get through three days at home without power, water or shops. What goes into each according to the Czech Ministry of the Interior and fire service, and how to plan for children, older people and pets.",
    body: `<h2>Evacuation bag and emergency supply: what is the difference</h2>
<p>The <strong>72 hodin</strong> (72 Hours) campaign, prepared by the Ministry of the Interior with HZS ČR (Hasičský záchranný sbor, the Fire Rescue Service), covers two different situations. In the more common one you stay at home while electricity, water or heating is down, and you need a <strong>home emergency supply</strong>. In the rarer one you have to leave home quickly, for example because of a flood, fire or chemical leak, and you need an <strong>evacuation bag</strong> (<em>evakuační zavazadlo</em>).</p>
<table>
<thead><tr><th></th><th>Evacuation bag</th><th>Home emergency supply</th></tr></thead>
<tbody>
<tr><td>Purpose</td><td>Leaving home quickly for an unknown time</td><td>Staying at home for 72 hours without basic services</td></tr>
<tr><td>Form</td><td>A backpack or bag you can carry</td><td>Supplies in the pantry, cupboard or cellar</td></tr>
<tr><td>Food and water</td><td>Long-life food for a day, drinking water</td><td>Food for the whole household for 72 hours, water for drinking and hygiene</td></tr>
<tr><td>Documents and money</td><td>Original documents, copies, cash, cards</td><td>Cash, copies of documents</td></tr>
<tr><td>Where</td><td>By the door, ready to grab</td><td>Anywhere at home, rotated with normal shopping</td></tr>
</tbody>
</table>
<p>The two complement each other: in an evacuation you take water and food from the home supply, and the radio and torch work both at home and on the move.</p>

<h2>What to pack in an evacuation bag</h2>
<p>This list follows the checklist on 72h.gov.cz. Label the bag with the owner's name and phone number.</p>
<table>
<thead><tr><th>Category</th><th>What to pack</th></tr></thead>
<tbody>
<tr><td>Documents and money</td><td>Identity card (<em>občanský průkaz</em>) or residence permit, passport, health insurance card; copies of important documents (birth and marriage certificates, key contracts); keys; cash in coins and notes of different values, payment cards</td></tr>
<tr><td>Electronics</td><td>Phone and charger, charged power bank, spare batteries and cables, battery radio and torch; relatives' phone numbers on paper</td></tr>
<tr><td>Health and hygiene</td><td>First-aid kit and a week of regular medicines, glasses or contact lenses, hand sanitiser, toilet paper and toiletries, towel</td></tr>
<tr><td>Food and drink</td><td>Bottled drinking water (2 litres per adult per day in an emergency), long-life food for a day, mug, bowl, cutlery, multi-tool</td></tr>
<tr><td>Clothing and sleeping</td><td>Sturdy shoes, rain jacket, spare clothes and underwear, sleeping bag or blanket, sleeping mat</td></tr>
<tr><td>Pets</td><td>Food, medicines, bowls, carrier, muzzle, lead</td></tr>
<tr><td>Something to do</td><td>Pencil and paper, a book, magazine or board game, toys for children</td></tr>
</tbody>
</table>
<p>An older leaflet from HZS Kraje Vysočina (the Vysočina regional fire service) and the Czech Police page also list a tin opener, matches, a sewing kit, insurance policies and valuables. Always adapt the contents to the situation: in a flood, wellies and waterproof bags help; in winter, a hat, gloves and an extra warm layer.</p>

<h2>How big should the bag be</h2>
<p>You have to carry the bag on foot, possibly up stairs or to a bus at the assembly point. A backpack is more practical than a suitcase because it leaves your hands free for children or a pet. Put heavy items close to your back and documents and medicines in a top or inside pocket where you can reach them without unpacking. If possible, every adult should have their own backpack and older children a smaller one with their own things. Before you put it away, try it on and walk a few hundred metres with it.</p>

<h2>Documents: originals, copies and backups</h2>
<ul>
<li><strong>Originals</strong> you carry every day (ID or residence card, insurance card) go in when you leave. Put the documents that otherwise sit in a drawer straight into the bag: passport, children's birth certificates, marriage certificate.</li>
<li><strong>Copies</strong> of important contracts (home and property insurance, tenancy or purchase agreement), the car registration document and medical reports belong in a sealable bag so they stay dry.</li>
<li><strong>Digital copies</strong>: the 72 Hours guidance recommends saving them on your phone. Without power and signal you cannot reach the cloud, so keep the photos on the device itself.</li>
<li><strong>Contacts on paper</strong>: numbers for family, your doctor, insurer, employer and school. A flat phone is useless without them.</li>
</ul>
<p>Foreign residents should also keep a copy of their passport page with the Czech visa or residence permit, and the number of their embassy.</p>

<h2>Medicines and medical aids</h2>
<p>The 72 Hours handbook recommends a week's supply of regular medicines <strong>together with a description of how you take them</strong>. In an evacuation you may see a different doctor who does not know your treatment.</p>
<ul>
<li>A list of medicines with doses, diagnoses and allergies, ideally with a copy of your latest medical report.</li>
<li>Medicines that must be kept cold (such as insulin) go into a cool bag only when you leave.</li>
<li>Medical aids: glasses, contact lenses and solution, hearing aids with spare batteries, glucose meter, inhaler, incontinence products.</li>
<li>The basic first-aid kit according to 72h.gov.cz: painkillers and medicines for fever and diarrhoea, dressings and plasters, disposable gloves, a tourniquet, disinfectant for wounds and hands, a rescue blanket, respirators, a thermometer, tweezers and scissors.</li>
</ul>
<p>Rotate the medicines in the bag by expiry date. If your doctor prescribes only a month at a time, ask how to build a small reserve.</p>

<h2>Children</h2>
<ul>
<li>In an evacuation, put a <strong>card with the child's name, address and a relative's contact</strong> in their pocket, and do the same for other vulnerable people. The ministry, fire service and police all recommend this.</li>
<li>Pack a small favourite toy, book or game. It helps a child cope with stress.</li>
<li>For small children: nappies, wet wipes, spare clothes, baby food and water suitable for infants, a bottle and a dummy.</li>
<li>Talk to children calmly and in a way that suits their age. The 72 Hours handbook notes that children mirror our emotions; it helps to stress that experts are dealing with the situation and that you will stay together.</li>
<li>Ask the school or nursery how they handle emergencies and who is allowed to collect your child.</li>
</ul>

<h2>Older people and people with special needs</h2>
<p>If you care for an older person or someone with a disability, pack a bag for them too: medicines for a longer period, special foods, aids (walking frame, stick, hearing aids) and the contact for their care service. Agree who will come for them in an evacuation. 72h.gov.cz points out that older or disabled neighbours may struggle to reach water and information, so let them know about an evacuation and offer help.</p>

<h2>Pets</h2>
<p>According to the fire service and police, take dogs and cats with you in a closed carrier, dogs on a lead and muzzled. Assembly points and emergency accommodation will be crowded and the animal will be stressed. Pack food and water for several days, bowls, medicines, the vaccination record and a photo of the animal in case it gets lost. The older fire-service leaflet advises leaving other animals that cannot be transported at home with plenty of water and food.</p>

<h2>Where to keep the bag and how to maintain it</h2>
<ul>
<li>Somewhere you can find it at night and in a hurry, ideally by the front door or in the hall. Not in a cellar that may flood.</li>
<li>Everyone in the household must know where it is.</li>
<li>Every six months, check the dates on food, water and medicines, charge the power bank, replace batteries and swap clothes for the season and the children's sizes.</li>
<li>Prepare whatever you can in advance; for things you use every day (medicines, charger, keys), keep a note on top of the bag.</li>
</ul>

<h2>How to pack the bag in one evening</h2>
<ol>
<li>Pick a backpack you already have and put the printed checklist next to it.</li>
<li>Start with documents and copies: go through the drawers, photograph contracts and medical reports, put the copies in a sealable bag.</li>
<li>Then medicines: a week's supply, a list with doses, the basic first-aid kit.</li>
<li>Electronics: charge the power bank, put new batteries in the torch and radio and test them.</li>
<li>Clothes for a day and a night, a rain jacket, a blanket or sleeping bag.</li>
<li>Water and long-life food for a day, a mug, cutlery, a knife.</li>
<li>Write what is missing on your shopping list and add it during the week.</li>
<li>Label the bag with your name and phone number, store it in the agreed place and put a check-up in your calendar for six months' time.</li>
</ol>
<p>Official instructions during an evacuation will mostly be in Czech. If you do not speak Czech well, ask a neighbour in advance to pass on information. The 72 Hours handbook is also available in English and Ukrainian on 72h.gov.cz.</p>

<h2>Home emergency supply for 72 hours</h2>
<p>For staying at home, 72h.gov.cz recommends six basic items: bottled drinking water, water containers, long-life food for the whole household for 72 hours, a first-aid kit and a week of medicines, a battery radio and torch, and cash. Useful additions are a power bank, copies of documents, a gas camping stove and matches, sanitiser, toiletries, pet food, a multi-tool, a fire extinguisher or fire blanket, tape, bin bags, smoke alarms and gas detectors, and a full tank in the car.</p>
<p>How much water per person and how to store it is covered in <a href="rada:zasoba-pitne-vody">Storing drinking water at home</a>. What stops working in a long power cut and how to make a family plan is in <a href="rada:pripravenost-na-blackout">How to prepare for a blackout</a>.</p>

<h2>When an evacuation is called</h2>
<p>Evacuations are ordered by the authorities and announced by public and regional media, municipal loudspeakers, sirens and the emergency services. You must follow the order. Before leaving, according to 72h.gov.cz:</p>
<ol>
<li>Put out the fire in a stove or fireplace.</li>
<li>Switch off electrical appliances except the fridge and freezer.</li>
<li>Close windows and doors, switch off ventilation and air conditioning.</li>
<li>Turn off the water and gas.</li>
<li>Warn your neighbours and offer help.</li>
<li>Take the evacuation bag, lock up and stick a note on the door saying when and where you went, with names and a contact. If you go to relatives, give their address.</li>
<li>Go to the designated place and follow instructions. Before leaving by car, consider the weather and fuel.</li>
</ol>
<p>Note the difference: a siren with a rising and falling tone for 140 seconds (<strong>všeobecná výstraha</strong>, the general warning) does not mean evacuate. It means take shelter immediately in the nearest solid building, close windows, switch off ventilation and listen to the radio or television.</p>
<p>An emergency can also interrupt water or electricity supply in the area. When you return home, check whether supply has been restored; the outage overview and address check are on the <a href="/en/">vypadlo.cz home page</a>, but the operator's information is always authoritative.</p>

<h2>Common mistakes</h2>
<ul>
<li><strong>A bag you cannot carry</strong>, or a wheeled suitcase for mud and stairs.</li>
<li><strong>Documents only on your phone.</strong> Without power and signal you cannot reach them.</li>
<li><strong>Expired medicines and flat batteries</strong> in a bag nobody has opened for years.</li>
<li><strong>Forgetting the pet</strong>: carrier, lead and food belong with the bag.</li>
<li><strong>Leaving without a note.</strong> A note on the door makes it easier for rescuers to check the evacuated area.</li>
</ul>`,
    faq: [
      ["What should an emergency evacuation bag contain?", "According to the Czech Ministry of the Interior and Fire Rescue Service: documents, copies, keys, cash and cards, a phone with charger and power bank, battery radio and torch, a week of medicines and a first-aid kit, toiletries, water and food for a day, spare clothes, a rain jacket, a sleeping bag or blanket, and items for children and pets."],
      ["What is the difference between a grab bag and an emergency supply?", "The evacuation bag is a backpack for leaving home quickly. The home emergency supply is for staying at home for 72 hours without power, water or shops and holds more water and food for the whole household."],
      ["Where should I keep my evacuation bag?", "Somewhere you can find it quickly even in the dark, such as the hall by the front door, not in the cellar. Everyone in the household should know where it is."],
      ["What should children carry in an evacuation?", "A card in their pocket with their name, address and a relative's contact, plus a favourite toy, spare clothes and, for small children, nappies, baby food and water suitable for infants."],
      ["What do I do with my pet in an evacuation?", "Take dogs and cats with you in a closed carrier, dogs on a lead and muzzled. Pack food, water, bowls, medicines and the vaccination record."],
    ],
  },
};
