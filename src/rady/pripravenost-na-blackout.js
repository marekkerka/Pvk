// Rada: domácí plán na dlouhý výpadek proudu (blackout) – zdroje ověřeny 5. 12. 2026
export default {
  id: "pripravenost-na-blackout",
  category: "pripravenost",
  sources: [
    { name: "72h.gov.cz (MV ČR, HZS ČR) – Když vypadne elektrický proud", url: "https://www.72h.gov.cz/cs/bez-elektriny" },
    { name: "72h.gov.cz – Nouzové zásoby na 72 hodin", url: "https://www.72h.gov.cz/cs/nouzove-zasoby" },
    { name: "72h.gov.cz – Pomoc sousedům", url: "https://www.72h.gov.cz/cs/sousedi" },
    { name: "MV ČR – Příručka 72 hodin v každé domovní schránce", url: "https://archiv.mv.gov.cz/clanek/prirucka-72-hodin-v-kazde-domovni-schrance-uvodni-faze-informacni-kampane-pro-posileni-pripravenosti-obyvatelstva-skoncila.aspx" },
    { name: "ERÚ – Závěrečná zpráva pracovní skupiny k výpadku elektřiny 4. 7. 2025", url: "https://eru.gov.cz/sites/default/files/obsah/prilohy/zaverecna-zprava-vypadek-elektrinyfinal23062026.pdf" },
  ],
  cs: {
    slug: "jak-se-pripravit-na-blackout",
    title: "Jak se připravit na blackout: plán domácnosti na 72 hodin",
    h1: "Jak se připravit na blackout: domácí plán na 72 hodin a déle",
    desc: "Co při dlouhém výpadku proudu přestane fungovat, co mít doma na 72 hodin, jak se domluvit s rodinou a sousedy a kde hledat informace bez internetu.",
    lead: "Rozsáhlý výpadek elektřiny je vzácný, ale když přijde, nefunguje toho mnohem víc než jen světlo. Tady je praktický plán podle doporučení Ministerstva vnitra a hasičů (kampaň 72 hodin): co se zastaví, co mít připravené a co udělat v první hodině.",
    body: `<h2>Proč se připravovat právě na 72 hodin</h2>
<p>Běžný výpadek proudu po bouřce nebo při poruše na vedení se obvykle vyřeší za několik hodin. Blackout je jiná situace: elektřina chybí na velkém území, často v několika krajích najednou, a s ní se postupně zastavují i služby, které na ní závisejí. Jak takový rozpad soustavy vzniká a jak se síť znovu spouští, vysvětluje článek <a href="rada:blackout-prenosova-soustava">Blackout a přenosová soustava</a>.</p>
<p>Že nejde o teorii, ukázal 4. července 2025. Podle závěrečné zprávy Energetického regulačního úřadu (ERÚ) začala porucha v přenosové soustavě v 11:51 a vedla ke ztrátě přibližně 28 % tehdejší spotřeby Česka. Bez proudu zůstala část Prahy a Libereckého, Ústeckého, Královéhradeckého, Pardubického, Středočeského a Olomouckého kraje. Všechny rozvodny přenosové soustavy byly pod napětím ve 14:09, koncoví zákazníci měli dodávky plně obnovené v 17:35. Přesto už asi po 90 minutách přestaly v zasažené oblasti fungovat mobilní sítě, protože záložní zdroje vysílačů mají omezenou kapacitu.</p>
<p>Kampaň Ministerstva vnitra a HZS ČR <strong>72 hodin</strong> vychází z toho, že nejnáročnější bývají první tři dny krize. Pravidlo říká, že by každá domácnost měla zvládnout tři dny bez pomoci záchranných složek, jen s tím, co má doma. Neplatí to ovšem při přímém ohrožení života – úraz nebo akutní zdravotní problém hlaste vždy na 155 nebo 112.</p>

<h2>Co přestane fungovat, když vypadne proud</h2>
<p>Většina lidí počítá se tmou a studenou lednicí. Při delším výpadku se ale zastaví i věci, na které se nemyslí. Příručka 72 hodin výslovně uvádí, že nemusí téct voda, nezaplatíte kartou, nenatankujete a přestane jezdit hromadná doprava.</p>
<table>
<thead><tr><th>Co</th><th>Co se stane</th><th>Jak se připravit</th></tr></thead>
<tbody>
<tr><td>Voda</td><td>V domech, kde vodu do vyšších pater tlačí domovní čerpadlo, a u studní s ponorným čerpadlem voda přestane téct hned. Při delším plošném výpadku může dodávka slábnout i jinde.</td><td>Zásoba balené vody, kanystry na vodu z cisteren; toaletu lze spláchnout jen jednou.</td></tr>
<tr><td>Teplá voda a topení</td><td>Plynové kotle s elektronikou a oběhová čerpadla se zastaví. V domech s dálkovým vytápěním může být teplá voda podle příručky 72 hodin nebezpečně horká až vroucí.</td><td>Teplé oblečení, deky, jedna vytápěná místnost; opatrně s horkou vodou z kohoutku.</td></tr>
<tr><td>Výtahy</td><td>Zastaví se, i mezi patry.</td><td>Při hrozícím výpadku jezděte po schodech; uvízlí volají číslo uvedené v kabině, případně 112.</td></tr>
<tr><td>Platby a peníze</td><td>Platební terminály a bankomaty nefungují.</td><td>Hotovost v mincích a menších bankovkách.</td></tr>
<tr><td>Čerpací stanice</td><td>Stojany bez proudu nenačerpají palivo.</td><td>Udržujte nádrž auta aspoň z poloviny, elektromobil nabitý.</td></tr>
<tr><td>Mobilní síť a internet</td><td>Wi-Fi router zhasne hned, vysílače vydrží na baterie jen omezenou dobu.</td><td>Rádio na baterie, nabitá powerbanka, důležitá čísla na papíře.</td></tr>
<tr><td>Lednice a mrazák</td><td>Postupně se ohřívají.</td><td>Neotvírat; viz <a href="rada:lednice-mrazak-vypadek">co s potravinami při výpadku</a>.</td></tr>
<tr><td>Dveře a zvonky</td><td>Elektrické zámky, domovní zvonky, garážová vrata a brány nefungují.</td><td>Zjistěte, jak se odemykají ručně, a mějte klíče.</td></tr>
<tr><td>Doprava</td><td>Metro, tramvaje, trolejbusy a semafory se zastaví.</td><td>Domluvte se předem, kdo vyzvedne děti a kde se sejdete.</td></tr>
</tbody>
</table>
<p>Pokud někdo v domácnosti používá zdravotnický přístroj na elektřinu (kyslíkový koncentrátor, domácí ventilaci, polohovací lůžko), řešte zálohu napájení s lékařem a dodavatelem přístroje předem. Podrobněji v článku <a href="rada:zdravotnicke-pristroje-vypadek-proudu">Zdravotnické přístroje při výpadku proudu</a>.</p>

<h2>Kontrolní seznam: co mít doma na 72 hodin</h2>
<p>Základ podle webu 72h.gov.cz tvoří šest položek. Nemusíte nic kupovat najednou – zásoby můžete skládat postupně z běžných trvanlivých potravin a průběžně je obměňovat.</p>
<ul>
<li><strong>Balená voda na pití</strong> – nouzově vystačí dospělému 2 litry denně; s vařením a základní hygienou počítejte s 10 až 15 litry na osobu a den. Výpočet a skladování: <a href="rada:zasoba-pitne-vody">Zásoba pitné vody doma</a>.</li>
<li><strong>Nádoby na vodu</strong> – kanystry nebo jiné uzavíratelné nádoby pro vodu z cisteren a výdejních míst.</li>
<li><strong>Trvanlivé jídlo</strong>, které se nemusí vařit: konzervy, trvanlivé pečivo, ořechy, sušené ovoce a maso, müsli, tyčinky. Rýže a těstoviny potřebují hodně vody i energie.</li>
<li><strong>Lékárnička a léky na týden</strong> včetně těch, které berete pravidelně, s poznámkou, jak se užívají.</li>
<li><strong>Rádio a svítilna na baterie</strong> a náhradní baterie.</li>
<li><strong>Hotovost</strong> – mince a bankovky různé hodnoty.</li>
</ul>
<p>Doplňkově příručka doporučuje: nabitou powerbanku a kabely, kopie důležitých dokumentů, plynový vařič a zápalky, dezinfekci na ruce, toaletní papír a hygienické potřeby, pytle na odpadky, pevnou lepicí pásku, multifunkční nůž, krmivo pro zvířata, hasicí přístroj nebo hasicí deku, autonomní hlásiče kouře a detektory plynů (oxid uhelnatý, propan-butan) a plnou nádrž v autě. K tomu teplé oblečení, obuv a přikrývky pro všechny.</p>
<p>Pokud uvažujete o záložním zdroji – powerbance, nabíjecí stanici nebo elektrocentrále – přečtěte si nejdřív <a href="rada:zalozni-zdroje-elektriny">Záložní zdroje elektřiny pro domácnost</a>. Elektrocentrála nikdy nesmí běžet v bytě, sklepě ani garáži.</p>
<h2>Jak zásoby skladovat a obměňovat</h2>
<p>Nouzové zásoby nemusí ležet zvlášť ve sklepě. Příručka 72 hodin doporučuje skladovat je společně s ostatními potravinami a doplňovat je při běžných nákupech: co spotřebujete, koupíte znovu a nové kusy dáte dozadu. Tak se nic nezkazí a nemusíte hlídat data na desítkách konzerv.</p>
<ul>
<li>Jednou za půl roku projděte léky, baterie a powerbanky; baterie ve svítilně a rádiu vyzkoušejte.</li>
<li>Pamatujte na alergie a diety v rodině a na krmivo pro zvířata.</li>
<li>Rádio, svítilnu, zápalky, hotovost a lístek s čísly mějte pohromadě na místě, které najdete i potmě.</li>
<li>V zimě lze část potravin uložit venku – chráněné před zvěří, vlhkostí a sluncem.</li>
</ul>

<h2>Rodinný plán: na čem se domluvit předem</h2>
<p>Blackout může zastihnout rodinu na různých místech a telefony nemusí fungovat. Příručka 72 hodin doporučuje tři věci:</p>
<ol>
<li>Domluvit se, kde se všichni sejdete, a kam půjdete, kdyby bylo nutné opustit domov.</li>
<li>Určit, kdo a jak se postará o členy rodiny se zvláštními potřebami – malé děti, seniory, lidi se zdravotním postižením.</li>
<li>Uložit si do telefonu důležitá čísla a kopie dokumentů a čísla blízkých mít i <strong>na papíře</strong>.</li>
</ol>
<p>Prakticky se vyplatí probrat i to, jak se děti dostanou ze školy domů, když nepojede tramvaj, kdo má klíče od bytu prarodičů a kdo z rodiny bydlí jinde a může sloužit jako kontaktní osoba. Domluvu si zapište a lístek nechte u nouzových zásob.</p>

<h2>Co udělat v první hodině výpadku</h2>
<ol>
<li><strong>Zjistěte rozsah.</strong> Svítí sousedům, veřejné osvětlení, okolní domy? Pokud ne, nejde o váš jistič. Postup krok za krokem je v návodu <a href="/nejde-proud-co-delat">Nejde proud – co dělat</a>.</li>
<li><strong>Vypněte spotřebiče.</strong> Nejjednodušší je vypnout hlavní jistič, případně vytáhnout ze zásuvek citlivou elektroniku. Ochráníte ji před výkyvy při obnovení dodávky. Nechte zapnuté jedno světlo, abyste poznali, že proud je zpátky.</li>
<li><strong>Lednici a mrazák nechte zavřené.</strong> Přesunutím pár věcí z mrazáku do lednice v ní udržíte chlad déle.</li>
<li><strong>Pokud ještě teče voda, napusťte ji</strong> do čistých uzavíratelných nádob. Nevíte, jak dlouho tlak vydrží.</li>
<li><strong>Šetřete telefon.</strong> Omezte data a hovory, zapněte úsporný režim. Síť může být přetížená a vysílače vypnou, až jim dojdou baterie.</li>
<li><strong>Zapněte rádio</strong> a sledujte pokyny úřadů.</li>
<li><strong>Zkontrolujte sousedy</strong>, kteří by mohli potřebovat pomoc.</li>
</ol>
<p>Na tísňové linky volejte jen v ohrožení života, zdraví nebo majetku, ne kvůli informacím o výpadku. Poruchu bez proudu můžete nahlásit distributorovi: PREdistribuce 800 823 823 (Praha), ČEZ Distribuce 800 850 860, EG.D 800 22 55 77 (jižní Morava a jižní Čechy).</p>

<h2>Jak se dozvědět, co se děje, když nejde internet</h2>
<p>Příručka 72 hodin doporučuje spoléhat na zdroje, které mají povinnost informovat: Český rozhlas a Českou televizi, regionální média, obecní rozhlas a elektronické sirény, úřední desky obcí a krajů a zprávy hasičů a policie. Když vypadne elektřina na velkém území, přestanou fungovat i mobily a internet – proto je klíčové <strong>rádio na baterie</strong> (nebo autorádio). Jak dlouho vydrží mobilní síť a co dělat, když zmizí signál, popisuje článek <a href="rada:mobilni-sit-pri-blackoutu">Mobilní síť při blackoutu</a>.</p>
<p>Dokud internet funguje, můžete stav sledovat na webech distributorů a na <a href="/vypadky-proudu">přehledu výpadků proudu</a> na vypadlo.cz; závazné jsou vždy informace provozovatele. Ověřujte zprávy z více zdrojů a nesdílejte nepotvrzené fámy.</p>
<p>Obce mohou při delším výpadku přistavit náhradní zdroje (dieselagregáty), u kterých se dá dobít telefon nebo powerbanka. Sledujte obecní rozhlas, kde budou.</p>

<h2>Sousedé a lidé, kteří potřebují pomoc</h2>
<p>V domě nebo ulici obvykle žije někdo, kdo si sám neporadí: starší člověk, rodina s malými dětmi, člověk s handicapem nebo cizinec, který nerozumí česky. Podle webu 72h.gov.cz jim může docházet jídlo nebo léky, mohou mít potíže dojít k cisterně a nemusí vědět, proč nejde proud. Nabídněte pomoc s nákupem a vodou, předávejte jim informace a v naléhavých případech zavolejte pomoc. Nejlepší je seznámit se už teď, ne až za tmy.</p>

<h2>Teplo, světlo a vaření bez elektřiny</h2>
<p>V zimě je největším rizikem prochladnutí. Topte jen v jedné místnosti, zavřete dveře do ostatních, okna zakryjte závěsy nebo dekami, na podlahu dejte koberce a spěte všichni v jedné místnosti. Alkohol zahřeje jen krátce a zhoršuje úsudek. Svítilny na baterie jsou bezpečnější než svíčky. Plynový vařič a gril patří ven, protože při spalování vzniká jedovatý oxid uhelnatý. Podrobně v článku <a href="rada:svetlo-vareni-teplo-bez-proudu">Svícení, vaření a topení bez proudu</a>.</p>

<h2>Když se proud vrátí</h2>
<ul>
<li>Zkontrolujte, že není zapnutý sporák, žehlička nebo jiný spotřebič, který by mohl způsobit požár.</li>
<li>Spotřebiče zapínejte postupně, ne všechny najednou.</li>
<li>Prověřte potraviny v lednici a mrazáku – co se ohřálo příliš dlouho, vyhoďte.</li>
<li>Doplňte, co jste ze zásob spotřebovali, a dobijte powerbanky a baterie.</li>
</ul>

<h2>Časté chyby</h2>
<ul>
<li><strong>Elektrocentrála, gril nebo plynový vařič uvnitř.</strong> Otravy oxidem uhelnatým patří k nejvážnějším následkům výpadků proudu.</li>
<li><strong>Svíčky bez dozoru</strong> a blízko záclon.</li>
<li><strong>Vybitý telefon v první hodině</strong> kvůli zbytečnému prohlížení internetu.</li>
<li><strong>Žádná hotovost</strong> – s kartou si v obchodě bez proudu nekoupíte nic.</li>
<li><strong>Časté otevírání mrazáku</strong> „na kontrolu“.</li>
<li><strong>Zásoby, které se nedají sníst bez vaření</strong> – pytel rýže vám bez sporáku nepomůže.</li>
</ul>`,
    faq: [
      ["Co dělat při blackoutu jako první?", "Ověřte, zda nejde jen o váš jistič, vypněte spotřebiče nebo hlavní jistič, nechte zavřenou lednici a mrazák, napusťte vodu, dokud teče, šetřete telefon a zapněte rádio na baterie."],
      ["Kolik vody mít doma na blackout?", "Podle MV a HZS vystačí dospělému nouzově 2 litry pitné vody denně, na tři dny tedy aspoň 6 litrů na osobu. S vařením a hygienou počítejte s 10 až 15 litry na osobu a den."],
      ["Jak dlouho funguje mobilní síť při výpadku proudu?", "Jen omezeně. Při výpadku 4. července 2025 přestaly podle ERÚ v zasažené oblasti fungovat mobilní služby zhruba po 90 minutách, protože záložní baterie vysílačů mají omezenou kapacitu."],
      ["Teče při výpadku elektřiny voda?", "Často ještě nějakou dobu ano, ale v domech s čerpadlem pro vyšší patra a u studní s čerpadlem přestane téct hned. Mějte zásobu balené vody a nádoby na vodu z cisteren."],
      ["Funguje při blackoutu platba kartou?", "Ne. Platební terminály ani bankomaty bez proudu nefungují, proto doporučuje příručka 72 hodin mít doma hotovost v mincích a bankovkách různé hodnoty."],
    ],
  },
  en: {
    slug: "how-to-prepare-for-a-blackout",
    title: "How to prepare for a blackout: a 72-hour household plan",
    h1: "How to prepare for a blackout: a household plan for 72 hours and longer",
    desc: "What stops working in a long power cut in Czechia, what to keep at home for 72 hours, how to plan with family and neighbours and where to get news offline.",
    lead: "A large-scale power cut is rare, but when it happens far more than the lights go out. This is a practical plan based on the Czech Ministry of the Interior and Fire Rescue Service 72 Hours campaign: what stops, what to have ready and what to do in the first hour.",
    body: `<h2>Why prepare for 72 hours</h2>
<p>An ordinary power cut after a storm or a fault on a line is usually fixed within a few hours. A blackout is different: electricity is missing over a large area, often several regions at once, and the services that depend on it gradually shut down too. How a grid collapse happens and how the system is restarted is explained in <a href="rada:blackout-prenosova-soustava">Blackout and the transmission system</a>.</p>
<p>This is not theory. On 4 July 2025, according to the final report of ERÚ (Energetický regulační úřad, the Czech energy regulator), a fault in the transmission system began at 11:51 and led to the loss of roughly 28% of Czech consumption at the time. Parts of Prague and the Liberec, Ústí, Hradec Králové, Pardubice, Central Bohemian and Olomouc regions lost power. All transmission substations were live again by 14:09 and supply to end customers was fully restored by 17:35. Even so, mobile networks in the affected area stopped working after about 90 minutes, because the backup power at mast sites has limited capacity.</p>
<p>The <strong>72 hodin</strong> (72 Hours) campaign run by the Ministry of the Interior and HZS ČR (Hasičský záchranný sbor, the Fire Rescue Service) starts from the observation that the first three days of a crisis are usually the hardest. The rule says every household should be able to manage three days without help from the emergency services, using only what it has at home. It does not apply when life is directly at risk: always report injuries and acute health problems on 155 or 112.</p>

<h2>What stops working when the power goes</h2>
<p>Most people expect darkness and a warm fridge. In a longer outage, things you rarely think about also stop. The 72 Hours handbook says explicitly that taps may run dry, cards will not work, you will not be able to buy fuel and public transport will stop.</p>
<table>
<thead><tr><th>What</th><th>What happens</th><th>How to prepare</th></tr></thead>
<tbody>
<tr><td>Water</td><td>In buildings where a pump pushes water to the upper floors, and at wells with a submersible pump, water stops at once. In a long, widespread outage the supply can weaken elsewhere too.</td><td>Bottled water, canisters for water from tankers; the toilet can be flushed only once.</td></tr>
<tr><td>Hot water and heating</td><td>Gas boilers with electronic controls and circulation pumps stop. In buildings on district heating, the handbook warns that hot water can become dangerously hot, even boiling.</td><td>Warm clothes, blankets, one heated room; take care with hot water from the tap.</td></tr>
<tr><td>Lifts</td><td>They stop, even between floors.</td><td>Take the stairs when an outage is likely; if stuck, call the number in the lift car or 112.</td></tr>
<tr><td>Payments</td><td>Card terminals and cash machines do not work.</td><td>Cash in coins and small notes.</td></tr>
<tr><td>Petrol stations</td><td>Pumps cannot dispense fuel without power.</td><td>Keep the car at least half full, an electric car charged.</td></tr>
<tr><td>Mobile network and internet</td><td>Your Wi-Fi router dies immediately; masts run on batteries for a limited time.</td><td>Battery radio, charged power bank, key numbers on paper.</td></tr>
<tr><td>Fridge and freezer</td><td>They slowly warm up.</td><td>Keep them closed; see <a href="rada:lednice-mrazak-vypadek">food safety in a power cut</a>.</td></tr>
<tr><td>Doors and bells</td><td>Electric locks, entry phones, garage doors and gates stop.</td><td>Find out how to open them manually and keep keys handy.</td></tr>
<tr><td>Transport</td><td>Metro, trams, trolleybuses and traffic lights stop.</td><td>Agree in advance who collects the children and where you will meet.</td></tr>
</tbody>
</table>
<p>If anyone at home relies on an electrical medical device (an oxygen concentrator, home ventilation, a powered bed), arrange backup power with the doctor and the device supplier in advance. More in <a href="rada:zdravotnicke-pristroje-vypadek-proudu">Medical devices during a power cut</a>.</p>

<h2>Checklist: what to keep at home for 72 hours</h2>
<p>According to 72h.gov.cz, the core consists of six items. You do not need to buy everything at once: build the stock gradually from ordinary long-life food and rotate it.</p>
<ul>
<li><strong>Bottled drinking water</strong>: in an emergency an adult can manage on 2 litres a day; with cooking and basic hygiene, count on 10 to 15 litres per person per day. Calculations and storage: <a href="rada:zasoba-pitne-vody">Storing drinking water at home</a>.</li>
<li><strong>Water containers</strong>: canisters or other sealable containers for water from tankers and distribution points.</li>
<li><strong>Long-life food</strong> that needs no cooking: tins, crispbread, nuts, dried fruit and meat, muesli, cereal bars. Rice and pasta need a lot of water and energy.</li>
<li><strong>First-aid kit and a week of medicines</strong>, including those you take regularly, with a note on how to take them.</li>
<li><strong>Battery radio and torch</strong>, plus spare batteries.</li>
<li><strong>Cash</strong>: coins and notes of different values.</li>
</ul>
<p>The handbook also recommends a charged power bank and cables, copies of important documents, a gas camping stove and matches, hand sanitiser, toilet paper and toiletries, bin bags, strong tape, a multi-tool, pet food, a fire extinguisher or fire blanket, stand-alone smoke alarms and gas detectors (carbon monoxide, LPG) and a full tank in the car. Add warm clothing, footwear and blankets for everyone.</p>
<p>If you are considering a backup source such as a power bank, a portable power station or a generator, read <a href="rada:zalozni-zdroje-elektriny">Backup power for the home</a> first. A generator must never run in a flat, cellar or garage.</p>
<h2>How to store and rotate supplies</h2>
<p>Emergency supplies do not need a separate shelf in the cellar. The 72 Hours handbook suggests keeping them with your other food and topping them up during normal shopping: whatever you use, you buy again and put the new items at the back. Nothing goes off, and you do not have to track dates on dozens of tins.</p>
<ul>
<li>Every six months, check medicines, batteries and power banks, and test the batteries in the torch and radio.</li>
<li>Remember allergies and special diets in the family, and pet food.</li>
<li>Keep the radio, torch, matches, cash and the list of numbers together in a place you can find in the dark.</li>
<li>In winter, some food can be stored outdoors, protected from animals, damp and sunlight.</li>
</ul>

<h2>Family plan: what to agree in advance</h2>
<p>A blackout may catch your family in different places, and phones may not work. The 72 Hours handbook recommends three things:</p>
<ol>
<li>Agree where you will all meet, and where you will go if you have to leave home.</li>
<li>Decide who will look after family members with special needs: small children, older people, people with disabilities.</li>
<li>Save important numbers and copies of documents in your phone, and keep relatives' numbers <strong>on paper</strong> as well.</li>
</ol>
<p>In practice it also helps to agree how the children will get home from school if the trams are not running, who has keys to the grandparents' flat, and which relative living elsewhere can act as a contact person. Write the plan down and keep it with your emergency supplies.</p>

<h2>What to do in the first hour</h2>
<ol>
<li><strong>Check how widespread it is.</strong> Do the neighbours, street lights and nearby buildings have power? If not, it is not your own circuit breaker. Our step-by-step guide is <a href="/en/power-outage-what-to-do">Power outage: what to do</a>.</li>
<li><strong>Switch appliances off.</strong> The simplest way is the main breaker, or at least unplug sensitive electronics, to protect them from surges when supply returns. Leave one light switched on so you notice when power is back.</li>
<li><strong>Keep the fridge and freezer closed.</strong> Moving a few frozen items into the fridge keeps it cold for longer.</li>
<li><strong>If water is still running, fill</strong> clean sealable containers. You do not know how long the pressure will last.</li>
<li><strong>Save your phone battery.</strong> Limit data and calls and turn on power saving. The network may be overloaded, and masts shut down once their batteries run out.</li>
<li><strong>Turn on the radio</strong> and follow official instructions.</li>
<li><strong>Check on neighbours</strong> who may need help.</li>
</ol>
<p>Call emergency numbers only when life, health or property is at risk, not to ask about the outage. You can report a loss of supply to the distribution system operator: PREdistribuce 800 823 823 (Prague), ČEZ Distribuce 800 850 860, EG.D 800 22 55 77 (South Moravia and South Bohemia).</p>

<h2>How to get news when the internet is down</h2>
<p>The handbook advises relying on sources that are obliged to inform the public: Český rozhlas (Czech Radio) and Česká televize (Czech Television), regional media, municipal loudspeakers and electronic sirens, official notice boards of municipalities and regions, and messages from the fire service and police. When power fails over a large area, mobile phones and the internet stop too, so a <strong>battery radio</strong> (or a car radio) is essential. How long the mobile network lasts and what to do when the signal disappears is covered in <a href="rada:mobilni-sit-pri-blackoutu">Mobile networks during a blackout</a>.</p>
<p>While the internet works, you can follow distribution operators' websites and the <a href="/en/power-outages">power outage overview</a> on vypadlo.cz; the operator's information is always authoritative. Check news in more than one source and do not share unconfirmed rumours.</p>
<p>During a longer outage, municipalities may set up diesel generators where you can charge a phone or power bank. Listen to the municipal announcements to find out where.</p>

<h2>Neighbours and people who need help</h2>
<p>Most buildings or streets have someone who will struggle alone: an older person, a family with small children, someone with a disability or a foreigner who does not understand Czech. According to 72h.gov.cz they may run short of food or medicine, find it hard to reach a water tanker and not know why the power is off. Offer help with shopping and water, pass on information and call for help in an emergency. It is best to get to know them now, not in the dark.</p>

<h2>Heat, light and cooking without electricity</h2>
<p>In winter the biggest risk is getting cold. Heat only one room, close the doors to the others, cover windows with curtains or blankets, put rugs on the floor and have everyone sleep in the same room. Alcohol warms you only briefly and impairs judgement. Battery torches are safer than candles. Gas stoves and barbecues belong outdoors, because burning fuel produces poisonous carbon monoxide. Details in <a href="rada:svetlo-vareni-teplo-bez-proudu">Lighting, cooking and heating without power</a>.</p>

<h2>When the power comes back</h2>
<ul>
<li>Make sure the cooker, iron or any other appliance that could start a fire is not switched on.</li>
<li>Switch appliances on gradually, not all at once.</li>
<li>Check the food in the fridge and freezer, and throw away anything that has been warm for too long.</li>
<li>Replace what you used from your supplies and recharge power banks and batteries.</li>
</ul>

<h2>Common mistakes</h2>
<ul>
<li><strong>Running a generator, barbecue or gas stove indoors.</strong> Carbon monoxide poisoning is among the most serious consequences of power cuts.</li>
<li><strong>Leaving candles unattended</strong> or near curtains.</li>
<li><strong>A flat phone within the first hour</strong> from needless browsing.</li>
<li><strong>No cash</strong>: a shop without power cannot take your card.</li>
<li><strong>Opening the freezer</strong> repeatedly just to check.</li>
<li><strong>Supplies that cannot be eaten without cooking</strong>: a bag of rice is no help without a cooker.</li>
</ul>`,
    faq: [
      ["What should I do first in a blackout?", "Check it is not just your own breaker, switch off appliances or the main breaker, keep the fridge and freezer closed, fill containers while water still runs, save your phone battery and turn on a battery radio."],
      ["How much water should I store for a blackout?", "The Czech Ministry of the Interior and Fire Rescue Service say an adult can manage on 2 litres of drinking water a day in an emergency, so at least 6 litres per person for three days. With cooking and hygiene, count on 10 to 15 litres per person per day."],
      ["How long does the mobile network work in a power cut?", "Only for a limited time. During the Czech outage on 4 July 2025, the energy regulator ERÚ reports that mobile services in the affected area failed after about 90 minutes because mast backup batteries have limited capacity."],
      ["Does tap water keep running during a power cut?", "Often for a while, but in buildings that pump water to upper floors and at wells with electric pumps it stops immediately. Keep bottled water and containers for water from tankers."],
      ["Can I pay by card during a blackout?", "No. Card terminals and cash machines do not work without power, which is why the 72 Hours handbook recommends keeping cash at home in coins and notes of different values."],
    ],
  },
};
