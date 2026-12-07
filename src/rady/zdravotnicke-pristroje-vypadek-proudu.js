// Rada: výpadek proudu a zdravotnické přístroje doma – plán, záloha, inzulin, kdy volat 155 – zdroje ověřeny 7. 12. 2026
export default {
  id: "zdravotnicke-pristroje-vypadek-proudu",
  category: "elektrina",
  sources: [
    { name: "Linde Gas – Tlaková LIV lahev s kyslíkem pro dýchání (informace pro pacienty v domácí péči)", url: "https://static.prd.echannel.linde.com/wcsstore/CZ_RME_Industrial_Gas_Store/Linde/Zdravotnictvi/Hortonuv%20syndrom/Tlakov%C3%A1%20LIV%20lahev%20s%20kysl%C3%ADkem%20pro%20d%C3%BDch%C3%A1n%C3%AD_tcm79-682144.pdf" },
    { name: "U.S. FDA – Insulin storage and switching between products in an emergency", url: "https://www.fda.gov/drugs/emergency-preparedness-drugs/information-regarding-insulin-storage-and-switching-between-products-emergency" },
    { name: "CDC – Managing insulin in an emergency", url: "https://www.cdc.gov/diabetes/articles/managing-insulin-in-emergency.html" },
    { name: "MSD Manual – Peritoneal dialysis", url: "https://www.msdmanuals.com/professional/genitourinary-disorders/renal-replacement-therapy/peritoneal-dialysis" },
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 25 odst. 5 – oznámení plánovaného přerušení)", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "ČEZ Distribuce – obnova dodávek po povodních, nasazení záložních zdrojů podle priorit obce (18. 9. 2024)", url: "https://www.cez.cz/cs/pro-media/tiskove-zpravy/cez-distribuce-napina-sily-na-morave-chce-obnovit-dodavky-elektriny-v-co-nejkratsim-case-199920" },
    { name: "HZS ČR – leták Připravenost zachraňuje životy (72 hodin)", url: "https://archiv.hzscr.gov.cz/soubor/pripravenost-zachranuje-zivoty-72h-pdf.aspx" },
  ],
  cs: {
    slug: "vypadek-proudu-zdravotnicke-pristroje-doma",
    title: "Výpadek proudu a zdravotnické přístroje doma: krizový plán",
    h1: "Výpadek proudu a zdravotnické přístroje doma: kyslík, ventilace, dialýza i inzulin",
    desc: "Co dělat, když doma používáte kyslíkový koncentrátor, ventilátor nebo dialýzu a vypadne proud: plán s lékařem, záložní zdroje, inzulin a kdy volat 155.",
    lead: "Pro většinu domácností je výpadek proudu nepříjemnost. Pro člověka na domácím kyslíku, ventilaci nebo dialýze může jít o zdraví. Rozhodující je plán připravený předem – s lékařem, dodavatelem přístroje i rodinou.",
    body: `<p>Tento článek je obecný přehled. Konkrétní postup pro vašeho blízkého musí vždy určit ošetřující lékař a dodavatel přístroje, protože přístroje i zdravotní stavy se liší. Následující body vám pomohou připravit správné otázky a nic podstatného nevynechat.</p>

<h2>Které přístroje jsou na elektřině závislé</h2>
<table>
<thead><tr><th>Přístroj</th><th>Co se stane bez proudu</th><th>Co si zjistit předem</th></tr></thead>
<tbody>
<tr><td>Kyslíkový koncentrátor (stacionární)</td><td>přestane vyrábět kyslík, obvykle spustí alarm</td><td>záložní tlaková lahev, jak dlouho vydrží při předepsaném průtoku</td></tr>
<tr><td>Přenosný koncentrátor</td><td>běží na vlastní baterii, pak se vypne</td><td>výdrž baterie při vašem nastavení, náhradní baterie, nabíjení z auta</td></tr>
<tr><td>Domácí plicní ventilace (DUPV), CPAP/BiPAP</td><td>ventilátor přejde na interní baterii (má-li ji), jinak se zastaví</td><td>výdrž interní a externí baterie, ruční dýchací vak, kdy volat pomoc</td></tr>
<tr><td>Odsávačka</td><td>bez proudu nefunguje, pokud nemá baterii</td><td>bateriová nebo ruční odsávačka jako záloha</td></tr>
<tr><td>Domácí dialýza – automatický cykler (APD)</td><td>cykler se zastaví</td><td>jak přejít na ruční výměny, zásoba roztoků</td></tr>
<tr><td>Polohovací lůžko, antidekubitní matrace</td><td>lůžko nejde ovládat, vzduchová matrace může ztrácet tlak</td><td>nouzové spuštění lůžka, jak dlouho matrace drží tlak</td></tr>
<tr><td>Infuzní a enterální pumpy</td><td>přejdou na baterii, pak se zastaví</td><td>výdrž baterie, náhradní postup</td></tr>
<tr><td>Inzulin a další léky v lednici</td><td>lednice se postupně ohřívá</td><td>jak dlouho lék vydrží mimo chladničku podle příbalového letáku</td></tr>
<tr><td>Tísňové tlačítko, telemonitoring</td><td>závisí na baterii a mobilní síti</td><td>jak se chová při výpadku proudu a sítě</td></tr>
</tbody>
</table>

<h2>Krok 1: plán s lékařem a dodavatelem přístroje</h2>
<p>Domluvte si schůzku nebo telefonát s ošetřujícím lékařem (pneumolog, nefrolog, diabetolog, praktický lékař) a s firmou, která přístroj dodala a servisuje. Zeptejte se na:</p>
<ul>
<li><strong>Jak dlouho může pacient bez přístroje bezpečně vydržet</strong> – minuty, hodiny, nebo vůbec? Od toho se odvíjí celý plán.</li>
<li><strong>Jaká je náhradní varianta</strong> – tlaková lahev místo koncentrátoru, ruční dýchací vak, ruční výměny dialýzy, mechanická odsávačka.</li>
<li><strong>Výdrž baterií</strong> přístroje při skutečném nastavení (ne katalogovou hodnotu) a zda lze dokoupit externí nebo náhradní baterii.</li>
<li><strong>Zda přístroj smí běžet ze záložního zdroje</strong> (UPS, bateriová stanice, elektrocentrála) a jaký výkon a typ výstupu potřebuje.</li>
<li><strong>Nonstop kontakt</strong> na dodavatele pro poruchy a výměnu přístroje – a zda dodavatel umí při delším výpadku dovézt lahve nebo náhradní přístroj.</li>
<li><strong>Kdy jet do nemocnice</strong> – při jak dlouhém výpadku a jakých příznacích má pacient raději odjet na lůžko, a kam.</li>
</ul>
<p>Plán si sepište na papír (ne jen do telefonu) a dejte kopii všem, kdo o pacienta pečují. Uveďte v něm diagnózu, nastavení přístrojů, léky, kontakty a postup krok za krokem.</p>

<h2>Kyslík: koncentrátor a záložní lahev</h2>
<p>Koncentrátor vyrábí kyslík ze vzduchu a bez elektřiny nefunguje. Zálohou bývá <strong>tlaková lahev s kyslíkem</strong>. Například Linde Gas nabízí pacientům v domácí péči lahve LIV o objemu 2 a 10 litrů a uvádí orientační výdrž:</p>
<table>
<thead><tr><th>Předepsaný průtok</th><th>Lahev 2 l</th><th>Lahev 10 l</th></tr></thead>
<tbody>
<tr><td>2 l/min</td><td>3 h 20 min</td><td>16 h 40 min</td></tr>
<tr><td>3 l/min</td><td>2 h</td><td>11 h</td></tr>
<tr><td>4 l/min</td><td>1 h 40 min</td><td>8 h 20 min</td></tr>
</tbody>
</table>
<p>Podle stejného letáku je pro první výdej potřeba doporučení odborného lékaře, lahve se pronajímají, zdravotní pojišťovny je nehradí a mimo pracovní dobu, o víkendech a svátcích je nelze získat. Zálohu si proto zajistěte předem, ne až při výpadku. Průtok nikdy nezvyšujte nad předepsanou hodnotu – výrobce upozorňuje, že to může dýchací obtíže zhoršit.</p>
<p>Lahev skladujte vestoje nebo zajištěnou proti pádu, daleko od ohně, kamen a svíček, a v její blízkosti nekuřte. Kyslík podporuje hoření – to je důležité právě při výpadku, kdy lidé svítí svíčkami a topí v kamnech.</p>

<h2>Domácí ventilace a odsávání</h2>
<p>Domácí ventilátory mají obvykle interní baterii a často lze připojit externí. Výdrž ale závisí na nastavení a stáří baterie. Ověřte:</p>
<ul>
<li>kolik hodin vydrží interní a externí baterie <strong>u vašeho pacienta</strong> a jak se baterie nabíjí (ze sítě, z auta);</li>
<li>zda máte doma <strong>ruční dýchací vak</strong> a všichni pečující umí s ním zacházet;</li>
<li>zda máte <strong>bateriovou nebo ruční odsávačku</strong>;</li>
<li>jak se ventilátor ozve, když přejde na baterii, a jak poznáte, že se baterie vybíjí.</li>
</ul>
<p>Baterie udržujte nabité a jednou za čas vyzkoušejte, že přístroj na baterii opravdu běží. U ventilace je čas rozhodujícím faktorem – pokud výpadek hrozí trvat déle, než vydrží baterie, jednejte včas podle plánu (přesun, náhradní zdroj, záchranná služba).</p>

<h2>Domácí dialýza</h2>
<p>U <strong>peritoneální dialýzy</strong> je rozdíl mezi ruční a automatickou metodou. Ruční výměny (CAPD) podle MSD Manual nepotřebují k provedení stroj. Automatická dialýza probíhá pomocí cykleru, který bez elektřiny nepracuje. Pokud používáte cykler, domluvte se s dialyzačním centrem, <strong>jak přejít na ruční výměny</strong>, mějte doma potřebný materiál a zásobu roztoků a nácvik si zopakujte. Při domácí hemodialýze postupujte výhradně podle pokynů centra.</p>
<p>Při výpadku dodržujte aseptický postup stejně jako jindy – ruce si umyjte nebo dezinfikujte, i když neteče teplá voda. Pokud vypadne i voda, mějte připravenou zásobu (viz <a href="rada:pripravenost-na-blackout">Jak se připravit na blackout</a>).</p>

<h2>Polohovací lůžko a antidekubitní matrace</h2>
<p>Elektrické polohovací lůžko bez proudu zůstane v poslední poloze. Zjistěte u dodavatele, zda má nouzové (ruční nebo bateriové) spuštění a jak se ovládá. Před ohlášenou odstávkou nastavte lůžko do bezpečné polohy pro delší dobu.</p>
<p>Vzduchové antidekubitní matrace s kompresorem mohou bez proudu ztrácet tlak. Některé mají režim, který vzduch udrží – zeptejte se, jak dlouho. Pokud matrace splaskne, pacienta častěji polohujte a sledujte místa ohrožená proleženinami.</p>

<h2>Inzulin a léky v lednici</h2>
<p>Lednice udrží chlad, dokud je zavřená, obvykle několik hodin. U inzulinu platí:</p>
<ul>
<li>Americký úřad FDA uvádí, že lahvičky a náplně inzulinu (otevřené i neotevřené) lze ponechat mimo chladničku <strong>při 15–30 °C až 28 dní</strong> a stále účinkují. Rozhodující je ale <strong>příbalový leták vašeho přípravku</strong> – doby se liší podle typu.</li>
<li><strong>Inzulin nesmí zmrznout.</strong> Zmrzlý inzulin nepoužívejte. Pokud ho chladíte ledem nebo chladicí vložkou, nedávejte ho přímo na led.</li>
<li>Chraňte ho před přímým sluncem a zdrojem tepla (kamna, radiátor).</li>
<li>Pokud musíte použít inzulin, který byl vystaven vyšší teplotě, častěji si měřte glykemii a po skončení výpadku se poraďte s lékařem.</li>
</ul>
<p>Stejně postupujte u dalších léků vyžadujících chlad: řiďte se příbalovým letákem a v případě pochybností se zeptejte lékárníka. HZS ČR mezi základní zásoby řadí <strong>potřebné léky na týden</strong>. Víc o potravinách a chladničce při výpadku najdete v článku <a href="rada:lednice-mrazak-vypadek">Lednice a mrazák při výpadku proudu</a>.</p>

<h2>Záložní zdroj elektřiny: co vybrat a na co dát pozor</h2>
<ul>
<li><strong>UPS</strong> (záložní zdroj s baterií) překlene krátké výpadky a dá čas na přepnutí na jinou zálohu. Výdrž bývá desítky minut, záleží na kapacitě a odběru.</li>
<li><strong>Bateriová stanice</strong> (přenosná, s výstupem 230 V) vydrží déle a lze ji dobíjet ze solárního panelu nebo z auta. Ověřte, že výkon i kapacita stačí pro váš přístroj, a že výstup je pro zdravotnický přístroj vhodný (zeptejte se dodavatele přístroje).</li>
<li><strong>Elektrocentrála</strong> zvládne i dlouhý výpadek, ale <strong>nikdy ji nespouštějte uvnitř</strong>, v garáži ani u otevřeného okna – výfukové plyny obsahují oxid uhelnatý, který zabíjí. Zdravotnické přístroje připojujte jen tak, jak připouští výrobce.</li>
<li><strong>Auto</strong> – nabíjení baterií přístroje z auta je běžná záloha, ale jen s motorem běžícím venku, nikdy v uzavřené garáži.</li>
</ul>
<p>Přehled záložních zdrojů pro domácnost a jejich bezpečné připojení popisuje článek <a href="rada:zalozni-zdroje-elektriny">Záložní zdroje elektřiny</a>.</p>

<h2>Distributor, obec a sousedé: koho informovat</h2>
<p><strong>Plánované odstávky</strong> musí distributor podle § 25 odst. 5 energetického zákona oznámit nejméně 15 dnů předem způsobem v místě obvyklým nebo elektronicky a zveřejnit je na svém webu. Zaregistrujte se k upozorněním svého distributora (ČEZ Distribuce, EG.D, PREdistribuce nabízejí informace na webu a v aplikacích) a sledujte obecní vývěsky. Jakmile se o odstávce dozvíte, domluvte s lékařem nebo dodavatelem náhradní řešení – 15 dní na to obvykle stačí.</p>
<p>Ověřit se nám nepodařilo, že by distributoři v Česku vedli veřejně nabízenou evidenci domácností se zdravotními přístroji, která by zaručovala přednostní obnovu dodávky nebo zvláštní upozornění. <strong>Nepočítejte proto s tím, že o vás distributor ví.</strong> Zeptejte se ho přímo na zákaznické lince, jestli nějakou takovou možnost nabízí. Při poruše proud obnovuje podle technických možností, ne podle jednotlivých odběratelů.</p>
<p>Má smysl informovat <strong>obecní úřad</strong>. Při rozsáhlých výpadcích se mobilní záložní zdroje nasazují ve spolupráci s obcemi a hasiči – například při povodních v roce 2024 ČEZ Distribuce uvedla, že v Jeseníku bude záložní zdroje nasazovat podle priorit, které určí starosta. Obec, která o vás ví, vás může do priorit zahrnout nebo pomoci s přesunem. Domluvte se i se <strong>sousedy</strong>, kdo zkontroluje pacienta, když pečující nebude doma.</p>
<p>Výpadek proudu hlaste poruchové lince: ČEZ Distribuce <strong>800 850 860</strong>, EG.D <strong>800 22 55 77</strong>, PREdistribuce <strong>800 823 823</strong>. Aktuálně hlášené výpadky z veřejných zdrojů najdete také na stránce <a href="/vypadky-proudu">výpadky proudu</a>; na vypadlo.cz si můžete nastavit e-mailová upozornění pro svou adresu. Jde o neoficiální přehled – závazné jsou informace distributora.</p>

<h2>Kdy volat 155</h2>
<p>Záchrannou službu (<strong>155</strong>, případně <strong>112</strong>) volejte, když jde o zdraví a nemůžete situaci vyřešit podle plánu:</p>
<ul>
<li>pacient má <strong>dušnost</strong>, modrají mu rty, je zmatený, ospalý nebo nereaguje;</li>
<li>ventilátor nebo kyslík přestal fungovat, <strong>záloha se vyčerpala</strong> a pacient bez přístroje nemůže být;</li>
<li>výrazně se zhoršil stav diabetika (velmi vysoká nebo nízká glykemie, porucha vědomí);</li>
<li>u dialyzovaného pacienta se objeví závažné příznaky, o kterých vám centrum řeklo, že jsou důvodem k akutní pomoci.</li>
</ul>
<p>Nečekejte do poslední chvíle: pokud víte, že baterie vydrží hodinu a proud se nevrátí, volejte dřív, než se pacientovi přitíží. Operátorovi řekněte, jaký přístroj pacient používá a jak dlouho ještě vydrží záloha.</p>
<p>Naopak samotný výpadek proudu bez zdravotních potíží na linku 155 nehlaste – volejte distributora a postupujte podle plánu (dodavatel přístroje, lékař, přesun k příbuzným).</p>

<h2>Kontrolní seznam</h2>
<ul>
<li>Písemný plán od lékaře a dodavatele přístroje, kopie u všech pečujících.</li>
<li>Nabité baterie přístrojů, náhradní baterie, nabíječka do auta.</li>
<li>Záložní kyslíková lahev nebo jiná náhradní varianta podle lékaře.</li>
<li>Léky na týden, inzulin s informací, jak dlouho vydrží mimo lednici.</li>
<li>Svítilna (ne svíčky u kyslíku), rádio na baterie, nabitý telefon a powerbanka.</li>
<li>Papírový seznam kontaktů: lékař, dodavatel přístroje (nonstop), distributor, obec, sousedé.</li>
<li>Přihlášená upozornění na plánované odstávky.</li>
</ul>`,
    faq: [
      ["Co dělat s kyslíkovým koncentrátorem při výpadku proudu?", "Přepněte na záložní tlakovou lahev s předepsaným průtokem nebo na baterii přenosného koncentrátoru. Zálohu si zajistěte předem s lékařem a dodavatelem a znejte, jak dlouho vydrží; například 10litrová lahev Linde vydrží při 2 l/min asi 16 hodin."],
      ["Jak dlouho vydrží inzulin bez lednice?", "Podle americké FDA lze lahvičky a náplně inzulinu ponechat mimo chladničku při 15 až 30 °C až 28 dní, ale rozhodující je příbalový leták konkrétního přípravku. Inzulin nesmí zmrznout a nesmí být na slunci."],
      ["Vede distributor elektřiny seznam lidí se zdravotními přístroji?", "Veřejně nabízenou evidenci, která by v Česku zaručovala přednostní obnovu dodávky, se nám ověřit nepodařilo. Zeptejte se svého distributora přímo a informujte také obecní úřad, který se podílí na nasazení záložních zdrojů při kalamitách."],
      ["Kdy volat záchranku při výpadku proudu?", "Volejte 155 nebo 112, když má pacient dušnost nebo poruchu vědomí, nebo když se vyčerpala záloha přístroje, bez kterého nemůže být. Nečekejte do poslední chvíle a operátorovi řekněte, jaký přístroj pacient používá."],
      ["Můžu zdravotnický přístroj připojit k elektrocentrále?", "Jen pokud to připouští výrobce přístroje, proto se zeptejte dodavatele na vhodný typ záložního zdroje. Elektrocentrálu nikdy nespouštějte uvnitř ani v garáži kvůli oxidu uhelnatému."],
    ],
  },
  en: {
    slug: "power-cut-home-medical-equipment",
    title: "Power cuts and home medical equipment: an emergency plan",
    h1: "Power cuts and home medical equipment: oxygen, ventilation, dialysis and insulin",
    desc: "Power cut with an oxygen concentrator, ventilator or home dialysis: a plan with the doctor, backup power, keeping insulin safe and when to call 155.",
    lead: "For most households a power cut is an inconvenience. For someone on home oxygen, ventilation or dialysis it can be a matter of health. What matters most is a plan prepared in advance – with the doctor, the equipment supplier and the family.",
    body: `<p>This article is a general overview. The specific plan for your relative must always be set by the treating doctor and the equipment supplier, because both devices and health conditions differ. The points below will help you ask the right questions and not miss anything important.</p>

<h2>Which devices depend on electricity</h2>
<table>
<thead><tr><th>Device</th><th>What happens without power</th><th>What to find out in advance</th></tr></thead>
<tbody>
<tr><td>Oxygen concentrator (stationary)</td><td>stops producing oxygen, usually sounds an alarm</td><td>a backup oxygen cylinder and how long it lasts at the prescribed flow</td></tr>
<tr><td>Portable concentrator</td><td>runs on its own battery, then switches off</td><td>battery life at your setting, spare batteries, charging from the car</td></tr>
<tr><td>Home mechanical ventilation, CPAP/BiPAP</td><td>the ventilator switches to its internal battery (if it has one), otherwise stops</td><td>internal and external battery life, a manual resuscitation bag, when to call for help</td></tr>
<tr><td>Suction unit</td><td>does not work without power unless it has a battery</td><td>a battery or manual suction unit as backup</td></tr>
<tr><td>Home dialysis – automated cycler (APD)</td><td>the cycler stops</td><td>how to switch to manual exchanges, a supply of solution</td></tr>
<tr><td>Adjustable bed, pressure-relief mattress</td><td>the bed cannot be adjusted, an air mattress may lose pressure</td><td>emergency lowering of the bed, how long the mattress holds pressure</td></tr>
<tr><td>Infusion and feeding pumps</td><td>switch to battery, then stop</td><td>battery life, alternative procedure</td></tr>
<tr><td>Insulin and other medicines in the fridge</td><td>the fridge gradually warms up</td><td>how long the medicine keeps outside the fridge according to the leaflet</td></tr>
<tr><td>Personal alarm, telemonitoring</td><td>depends on the battery and the mobile network</td><td>how it behaves without power and without network</td></tr>
</tbody>
</table>

<h2>Step 1: a plan with the doctor and the equipment supplier</h2>
<p>Arrange an appointment or a phone call with the treating doctor (respiratory specialist, nephrologist, diabetologist or GP) and with the company that supplied and services the device. Ask:</p>
<ul>
<li><strong>How long the patient can safely manage without the device</strong> – minutes, hours, or not at all? The whole plan depends on this.</li>
<li><strong>What the alternative is</strong> – an oxygen cylinder instead of a concentrator, a manual resuscitation bag, manual dialysis exchanges, a mechanical suction unit.</li>
<li><strong>Battery life</strong> of the device at the actual setting (not the catalogue figure) and whether you can buy an external or spare battery.</li>
<li><strong>Whether the device may run from a backup supply</strong> (UPS, portable power station, generator) and what power and type of output it needs.</li>
<li><strong>A 24-hour contact</strong> at the supplier for faults and device replacement – and whether the supplier can deliver cylinders or a replacement device during a longer outage.</li>
<li><strong>When to go to hospital</strong> – after how long an outage and with which symptoms the patient should rather go to a hospital bed, and where.</li>
</ul>
<p>Write the plan down on paper (not just in your phone) and give a copy to everyone who cares for the patient. Include the diagnosis, device settings, medicines, contacts and a step-by-step procedure.</p>

<h2>Oxygen: concentrator and backup cylinder</h2>
<p>A concentrator produces oxygen from the air and does not work without electricity. The usual backup is a <strong>compressed oxygen cylinder</strong>. For example, Linde Gas offers home-care patients LIV cylinders of 2 and 10 litres and gives these approximate durations:</p>
<table>
<thead><tr><th>Prescribed flow</th><th>2 l cylinder</th><th>10 l cylinder</th></tr></thead>
<tbody>
<tr><td>2 l/min</td><td>3 h 20 min</td><td>16 h 40 min</td></tr>
<tr><td>3 l/min</td><td>2 h</td><td>11 h</td></tr>
<tr><td>4 l/min</td><td>1 h 40 min</td><td>8 h 20 min</td></tr>
</tbody>
</table>
<p>According to the same leaflet, the first issue requires a specialist's recommendation, the cylinders are rented, health insurers do not pay for them, and they cannot be obtained outside working hours, at weekends or on public holidays. So arrange the backup in advance, not during the outage. Never increase the flow above the prescribed rate – the supplier warns this can make breathing problems worse.</p>
<p>Keep the cylinder upright or secured against falling, away from fire, stoves and candles, and never smoke near it. Oxygen feeds fire – which matters precisely during a power cut, when people use candles and wood stoves.</p>

<h2>Home ventilation and suction</h2>
<p>Home ventilators usually have an internal battery, and an external one can often be connected. Battery life depends on the settings and the age of the battery. Check:</p>
<ul>
<li>how many hours the internal and external batteries last <strong>for your patient</strong> and how they are charged (mains, car);</li>
<li>whether you have a <strong>manual resuscitation bag</strong> at home and all carers know how to use it;</li>
<li>whether you have a <strong>battery or manual suction unit</strong>;</li>
<li>how the ventilator signals that it has switched to battery, and how you will know the battery is running down.</li>
</ul>
<p>Keep the batteries charged and test from time to time that the device really runs on battery. With ventilation, time is the deciding factor – if the outage threatens to last longer than the batteries, act early according to the plan (moving the patient, a backup supply, the ambulance service).</p>

<h2>Home dialysis</h2>
<p>With <strong>peritoneal dialysis</strong> there is a difference between the manual and automated methods. According to the MSD Manual, manual exchanges (CAPD) do not require a machine. Automated dialysis uses a cycler, which does not work without electricity. If you use a cycler, agree with your dialysis centre <strong>how to switch to manual exchanges</strong>, keep the necessary supplies and a stock of solution at home, and practise the procedure again. For home haemodialysis, follow your centre's instructions only.</p>
<p>During an outage keep to the aseptic technique as usual – wash or disinfect your hands even if there is no hot water. If the water also fails, have a supply ready (see <a href="rada:pripravenost-na-blackout">How to prepare for a blackout</a>).</p>

<h2>Adjustable bed and pressure-relief mattress</h2>
<p>An electric adjustable bed stays in its last position without power. Ask the supplier whether it has emergency (manual or battery) lowering and how to operate it. Before an announced shutdown, set the bed in a position that is safe for a longer period.</p>
<p>Air pressure-relief mattresses with a compressor may lose pressure without power. Some have a mode that retains the air – ask for how long. If the mattress deflates, reposition the patient more often and watch the areas at risk of pressure sores.</p>

<h2>Insulin and medicines in the fridge</h2>
<p>A fridge stays cold as long as the door stays shut, usually for several hours. For insulin:</p>
<ul>
<li>The U.S. Food and Drug Administration (FDA) says vials and cartridges of insulin (opened or unopened) may be left unrefrigerated <strong>at 15–30 °C for up to 28 days</strong> and still work. What counts, though, is <strong>the patient information leaflet of your product</strong> – the times differ by type.</li>
<li><strong>Insulin must not freeze.</strong> Do not use insulin that has been frozen. If you cool it with ice or an ice pack, do not put it directly on the ice.</li>
<li>Keep it out of direct sunlight and away from heat sources (stoves, radiators).</li>
<li>If you have to use insulin that has been exposed to higher temperatures, check blood glucose more often and consult your doctor once the outage is over.</li>
</ul>
<p>Do the same with other medicines that need refrigeration: follow the leaflet and, if in doubt, ask a pharmacist. The Czech Fire and Rescue Service (HZS ČR) lists <strong>the medicines you need for a week</strong> among the basic supplies. More about food and the fridge during an outage is in <a href="rada:lednice-mrazak-vypadek">Fridge and freezer in a power cut</a>.</p>

<h2>Backup power: what to choose and what to watch out for</h2>
<ul>
<li>A <strong>UPS</strong> (battery backup unit) bridges short outages and gives time to switch to another backup. It typically lasts tens of minutes, depending on capacity and load.</li>
<li>A <strong>portable power station</strong> (with a 230 V output) lasts longer and can be recharged from a solar panel or a car. Make sure its power and capacity are enough for your device and that its output is suitable for medical equipment (ask the device supplier).</li>
<li>A <strong>generator</strong> can cope with long outages, but <strong>never run it indoors</strong>, in a garage or near an open window – exhaust fumes contain carbon monoxide, which kills. Connect medical devices only in the way the manufacturer allows.</li>
<li>A <strong>car</strong> – charging device batteries from the car is a common backup, but only with the engine running outdoors, never in a closed garage.</li>
</ul>
<p>An overview of household backup power and how to connect it safely is in <a href="rada:zalozni-zdroje-elektriny">Backup power sources</a>.</p>

<h2>The distributor, the municipality and neighbours: who to tell</h2>
<p>Under Section 25(5) of the Czech Energy Act (energetický zákon), the distribution system operator must announce <strong>planned outages</strong> at least 15 days in advance, in the customary local way or electronically, and publish them on its website. Sign up for your distributor's notifications (ČEZ Distribuce, EG.D and PREdistribuce publish information on their websites and apps) and watch the municipal noticeboards. As soon as you learn about a shutdown, arrange an alternative with the doctor or supplier – 15 days is usually enough.</p>
<p>We have not been able to confirm that Czech distributors keep a publicly offered register of households with medical devices that would guarantee priority restoration or special notice. <strong>So do not assume the distributor knows about you.</strong> Ask them directly on their customer line whether they offer anything like this. During a fault, power is restored according to technical possibilities, not customer by customer.</p>
<p>It is worth telling the <strong>municipal office</strong> (obecní úřad). In widespread outages, mobile backup generators are deployed together with municipalities and the fire brigade – during the 2024 floods, for example, ČEZ Distribuce said that in Jeseník it would deploy backup generators according to priorities set by the mayor. A municipality that knows about you can include you in its priorities or help with moving the patient. Also agree with <strong>neighbours</strong> who will check on the patient when the carer is not at home.</p>
<p>Report a power cut to the fault line: ČEZ Distribuce <strong>800 850 860</strong>, EG.D <strong>800 22 55 77</strong>, PREdistribuce <strong>800 823 823</strong> (Prague). Currently reported outages from public sources are also on the <a href="/en/power-outages">power outages</a> page, and on vypadlo.cz you can set up email alerts for your address. It is an unofficial overview – the distributor's information is what counts.</p>

<h2>When to call 155</h2>
<p>Call the ambulance service (<strong>155</strong>, or <strong>112</strong>, where operators also speak English) when health is at stake and you cannot resolve the situation according to the plan:</p>
<ul>
<li>the patient is <strong>short of breath</strong>, has blue lips, is confused, drowsy or unresponsive;</li>
<li>the ventilator or oxygen has stopped, <strong>the backup is exhausted</strong> and the patient cannot be without the device;</li>
<li>a person with diabetes has deteriorated significantly (very high or low blood glucose, impaired consciousness);</li>
<li>a dialysis patient develops serious symptoms that the centre told you require urgent help.</li>
</ul>
<p>Do not wait until the last moment: if you know the battery will last an hour and the power is not coming back, call before the patient gets worse. Tell the operator which device the patient uses and how long the backup will last.</p>
<p>On the other hand, do not report a power cut alone, with no health problems, to 155 – call the distributor and follow the plan (equipment supplier, doctor, moving to relatives).</p>

<h2>Checklist</h2>
<ul>
<li>A written plan from the doctor and the equipment supplier, with a copy for every carer.</li>
<li>Charged device batteries, spare batteries, a car charger.</li>
<li>A backup oxygen cylinder or another alternative agreed with the doctor.</li>
<li>A week's supply of medicines, insulin with information on how long it keeps outside the fridge.</li>
<li>A torch (no candles near oxygen), a battery radio, a charged phone and power bank.</li>
<li>A paper list of contacts: doctor, equipment supplier (24 hours), distributor, municipality, neighbours.</li>
<li>Notifications of planned outages switched on.</li>
</ul>`,
    faq: [
      ["What should I do with an oxygen concentrator during a power cut?", "Switch to the backup oxygen cylinder at the prescribed flow, or to the battery of a portable concentrator. Arrange the backup in advance with the doctor and supplier and know how long it lasts; a 10-litre Linde cylinder, for example, lasts about 16 hours at 2 l/min."],
      ["How long does insulin keep without a fridge?", "According to the U.S. FDA, insulin vials and cartridges can be kept unrefrigerated at 15 to 30 °C for up to 28 days, but the leaflet for your specific product is what counts. Insulin must not freeze or be left in the sun."],
      ["Does the electricity distributor keep a list of people with medical devices?", "We could not confirm any publicly offered register in the Czech Republic that guarantees priority restoration. Ask your distributor directly and also inform the municipal office, which is involved in deploying backup generators during major outages."],
      ["When should I call an ambulance during a power cut?", "Call 155 or 112 if the patient is short of breath or has impaired consciousness, or if the backup for a device they cannot do without is exhausted. Do not wait until the last moment, and tell the operator which device the patient uses."],
      ["Can I connect a medical device to a generator?", "Only if the device manufacturer allows it, so ask the supplier which type of backup supply is suitable. Never run a generator indoors or in a garage because of carbon monoxide."],
    ],
  },
};
