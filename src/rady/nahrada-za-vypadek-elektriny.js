// Rada: náhrada za výpadek elektřiny – standardy kvality (vyhláška 540/2005 Sb.), výše, lhůty, škody na spotřebičích – zdroje ověřeny 7. 12. 2026
export default {
  id: "nahrada-za-vypadek-elektriny",
  category: "elektrina",
  sources: [
    { name: "Vyhláška ERÚ č. 540/2005 Sb., o kvalitě dodávek elektřiny a souvisejících služeb v elektroenergetice", url: "https://www.zakonyprolidi.cz/cs/2005-540" },
    { name: "ERÚ – přehled standardů a náhrad podle vyhlášky č. 540/2005 Sb.", url: "https://eru.gov.cz/sites/default/files/obsah/prilohy/vyhlaskaeruc5402005tabulka.pdf" },
    { name: "ERÚ – Přerušení dodávky, poruchy a kompenzace (aktualizováno 13. 4. 2026)", url: "https://eru.gov.cz/jak-je-stanovena-pozadovana-kvalita-dodavek-jak-uplatnim-nahrady-za-jeji-nedodrzeni" },
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 17 odst. 7, § 25) – aktuální znění", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "PREdistribuce – Hlášení poruchy", url: "https://www.predistribuce.cz/cs/kontakt/hlaseni-poruchy/" },
  ],
  cs: {
    slug: "nahrada-za-vypadek-elektriny",
    title: "Náhrada za výpadek elektřiny: kdy máte nárok a kolik",
    h1: "Náhrada za výpadek elektřiny: standardy kvality, výše kompenzace a jak o ni požádat",
    desc: "Kdy máte nárok na náhradu za výpadek proudu (18 h, v Praze 12 h), kolik distributor zaplatí, jak a do kdy o ni požádat a co se škodou na spotřebičích.",
    lead: "Když porucha na síti trvá déle, než povoluje vyhláška o kvalitě dodávek elektřiny, má domácnost nárok na náhradu až 6 000 Kč. Automaticky ale nepřijde – musíte o ni požádat do 60 dnů. Vysvětlujeme, kdy nárok vzniká, jak se počítá a jak je to se škodou na spotřebičích.",
    body: `<h2>Na co máte nárok a podle jakého předpisu</h2>
<p>Kvalitu dodávek elektřiny upravuje <strong>vyhláška Energetického regulačního úřadu č. 540/2005 Sb., o kvalitě dodávek elektřiny a souvisejících služeb v elektroenergetice</strong>. Platí i v prosinci 2026; ERÚ se na ni na svých stránkách pro spotřebitele odkazuje i v aktualizaci z dubna 2026. Vyhláška stanoví takzvané <strong>standardy</strong> – lhůty a povinnosti, které musí distributor nebo dodavatel dodržet. Když je poruší, náleží vám pevně daná <strong>náhrada</strong>.</p>
<p>Je dobré rozlišovat dvě věci:</p>
<ul>
<li><strong>Náhrada za nedodržení standardu</strong> – paušální částka podle vyhlášky. Nemusíte prokazovat žádnou škodu, stačí, že distributor nesplnil lhůtu.</li>
<li><strong>Náhrada škody</strong> – například za zničenou lednici nebo zkažené potraviny. Řídí se energetickým zákonem a občanským zákoníkem a je výrazně složitější (viz níže).</li>
</ul>

<h2>Jak dlouho smí výpadek trvat?</h2>
<p>Podle § 5 vyhlášky musí distributor neplánované přerušení dodávky (poruchu) ukončit v těchto lhůtách:</p>
<table>
<thead><tr><th>Síť</th><th>Mimo Prahu</th><th>Praha</th></tr></thead>
<tbody>
<tr><td>Nízké napětí do 1 kV (domácnosti, většina firem)</td><td>18 hodin</td><td>12 hodin</td></tr>
<tr><td>Vysoké napětí nad 1 kV</td><td>12 hodin</td><td>8 hodin</td></tr>
</tbody>
</table>
<p>Lhůta běží od chvíle, kdy se distributor o přerušení <strong>dozvěděl</strong>, nebo kdy se o něm dozvědět mohl a měl. U velké poruchy to bývá hned, protože ji zaznamená dispečink. U poruchy jen ve vaší ulici nebo domě ale může distributor tvrdit, že o ní nevěděl. Proto <strong>poruchu vždy nahlaste</strong> na poruchovou linku a poznamenejte si čas hovoru.</p>
<p>Několik krátkodobých výpadků způsobených stejnou událostí se posuzuje dohromady: standard je dodržen, jen pokud od začátku prvního do konce posledního přerušení uplyne méně než 18 (12) hodin. Za přerušení se počítá stav delší než 3 minuty.</p>

<h2>Kolik dostanete?</h2>
<table>
<thead><tr><th>Standard (§ vyhlášky)</th><th>Lhůta</th><th>Náhrada pro domácnost</th></tr></thead>
<tbody>
<tr><td>Ukončení poruchy (§ 5)</td><td>18 h, v Praze 12 h</td><td>10 % roční platby za distribuci, max. 6 000 Kč</td></tr>
<tr><td>Dodržení plánované odstávky (§ 6)</td><td>vypnuto ani zapnuto mimo ohlášený čas</td><td>10 % roční platby za distribuci, max. 6 000 Kč</td></tr>
<tr><td>Výměna poškozené pojistky v hlavní domovní skříni (§ 7)</td><td>6 h, v Praze 4 h od nahlášení</td><td>1 200 Kč</td></tr>
<tr><td>Vyřízení reklamace kvality napětí (§ 9)</td><td>písemná odpověď do 60 kalendářních dnů</td><td>1 200 Kč za den prodlení, max. 30 000 Kč</td></tr>
<tr><td>Odstranění příčin špatného napětí (§ 10)</td><td>30 dnů (jednoduché opatření), 6 nebo 24 měsíců (stavební úpravy)</td><td>1 200 Kč za den prodlení, max. 60 000 Kč</td></tr>
</tbody>
</table>
<p>Na sítích vysokého napětí je strop náhrady za poruchu 12 000 Kč, na velmi vysokém napětí 120 000 Kč.</p>
<p><strong>Příklad:</strong> zaplatíte-li za rok za distribuci (regulovanou část faktury, ne za samotnou elektřinu) 8 000 Kč, činí náhrada za porušený standard 800 Kč. Strop 6 000 Kč se týká jen odběratelů s velmi vysokou platbou za distribuci. Kolik platíte za distribuci, zjistíte z ročního vyúčtování.</p>
<p>Náhrada za výměnu pojistky se týká pojistek v <strong>hlavní domovní pojistkové nebo kabelové skříni</strong>, kterou spravuje distributor. Nevztahuje se na případ, kdy pojistku prokazatelně poškodilo vaše zařízení nebo společná instalace v domě.</p>

<h2>Kdy nárok nevzniká</h2>
<p>Vyhláška v § 3 odst. 2 vyjmenovává situace, kdy distributor standard neporuší, i když lhůtu nedodrží:</p>
<ul>
<li>dodržení standardu nelze spravedlivě požadovat, <strong>zejména kvůli živelním událostem nebo haváriím</strong> – typicky vichřice, ledovka, povodeň nebo sníh lámající stromy,</li>
<li>nastal <strong>stav nouze</strong> nebo se dělají kroky k jeho bezprostřednímu odvrácení,</li>
<li>zákazník sám projevil vůli, aby se věc řešila později, nebo neposkytl nezbytnou součinnost (například neumožnil přístup).</li>
</ul>
<p>Za přerušení se navíc vůbec nepovažuje stav, který způsobila vaše vlastní instalace nebo společná elektroinstalace v domě, jež nepatří distributorovi. Vypadlý jistič v bytě nebo vadné rozvody v domě tedy náhradu nezakládají.</p>
<p>V praxi to znamená, že u <strong>velkých kalamit</strong> s tisíci poruchami se náhrady často neposkytují, i když obnova trvá déle než 18 hodin. Jak obnova po kalamitě probíhá a proč trvá různě dlouho, vysvětluje článek <a href="rada:kalamita-obnova-dodavky">kalamita a obnova dodávky</a>. Pokud si myslíte, že výjimka uplatněna neprávem, můžete se bránit (viz poslední oddíl).</p>

<h2>Blikají světla nebo kolísá napětí? Reklamujte kvalitu</h2>
<p>Náhrada se netýká jen výpadků. Pokud vám doma opakovaně blikají světla, vypadávají citlivé spotřebiče nebo napětí zjevně kolísá, můžete distributorovi podat <strong>reklamaci kvality napětí</strong>. Distributor ji musí prověřit a písemně vám odpovědět do 60 kalendářních dnů (§ 9 vyhlášky). K prověření může u vás na několik dní nainstalovat záznamový měřicí přístroj. Pokud reklamaci uzná, musí příčinu odstranit: jednoduchým provozním opatřením do 30 dnů, stavební úpravou bez stavebního povolení do 6 měsíců a s povolením do 24 měsíců (§ 10). Za každý den prodlení vám náleží 1 200 Kč. Před reklamací ale nechte elektrikáře vyloučit závadu ve vlastní instalaci – uvolněný spoj v rozvaděči se projevuje velmi podobně.</p>
<p>Pro plyn platí obdobná pravidla podle samostatné vyhlášky ERÚ o kvalitě dodávek plynu (č. 545/2006 Sb.).</p>

<h2>Jak o náhradu požádat, krok za krokem</h2>
<ol>
<li><strong>Nahlaste poruchu</strong> distributorovi a zapište si datum a čas hovoru (případně číslo poruchy). Čísla linek: ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 800 823 823.</li>
<li><strong>Zaznamenejte si, kdy proud skutečně naskočil.</strong> Pomůže fotka hodin, záznam z chytrého zařízení nebo SMS od distributora.</li>
<li><strong>Vyplňte žádost.</strong> Podává se na tiskopisu, jehož vzor je v přílohách vyhlášky (zvlášť pro domácnosti, podnikatele a další). ERÚ ho zpřístupňuje i dálkově a distributoři mívají formulář na webu. Uveďte zejména identifikaci odběrného místa (kód EAN z faktury), adresu, datum a čas začátku a konce přerušení a číslo účtu.</li>
<li><strong>Pošlete ji správnému adresátovi.</strong> Máte-li smlouvu o sdružených službách (jednu smlouvu s obchodníkem na elektřinu i distribuci), podáváte žádost u svého <strong>obchodníka</strong>; událost můžete distributorovi nahlásit i přímo. Máte-li samostatnou smlouvu o distribuci, žádáte u <strong>distributora</strong>. Rozdíl vysvětluje článek <a href="rada:distributor-vs-obchodnik">distributor vs. obchodník</a>.</li>
<li><strong>Dodržte lhůtu 60 kalendářních dnů.</strong> Běží ode dne následujícího po dni, kdy uplynula lhůta standardu (u poruchy tedy po uplynutí 18, resp. 12 hodin). Po jejím uplynutí nárok zaniká.</li>
<li><strong>Schovejte si kopii</strong> žádosti a doklad o odeslání (datová schránka, doporučený dopis, potvrzení e-mailu).</li>
</ol>
<p><strong>Náhrada nechodí automaticky.</strong> Distributor ji vyplatí jen na základě žádosti. Vyhláška přitom nestanoví lhůtu, do kdy musí náhradu zaplatit. Pokud odpověď dlouho nepřichází, urgujte písemně.</p>

<h2>Škoda na spotřebičích a potravinách</h2>
<p>Tady je situace složitější. Energetický zákon v § 25 odst. 7 stanoví, že při přerušení dodávky z důvodů, které zákon dovoluje – tedy i při <strong>poruše na síti</strong>, stavu nouze nebo řádně ohlášené odstávce – je právo na náhradu škody <strong>vyloučeno</strong>. Výjimky jsou dvě:</p>
<ul>
<li>distributor <strong>nesplnil oznamovací povinnost</strong> u plánované odstávky (neohlásil ji 15 dní předem),</li>
<li>distributor poruchu <strong>prokazatelně zavinil</strong>.</li>
</ul>
<p>Za zkažené potraviny v mrazáku po bouřce tedy náhradu škody od distributora zpravidla nedostanete. Jiné je to u <strong>přepětí</strong>, kdy po poruše nebo při obnovení dodávky přijde do sítě vyšší napětí a zničí elektroniku. Když to zavinil distributor (třeba přerušený nulový vodič na jeho vedení), můžete škodu uplatnit. Doporučený postup:</p>
<ul>
<li>poškozené spotřebiče nevyhazujte a nenechávejte je opravovat bez dokumentace,</li>
<li>nechte si od servisu nebo revizního technika vystavit <strong>písemný posudek</strong> o příčině a rozsahu škody,</li>
<li>zjistěte, jestli přepětí zaznamenali i sousedé – hromadná škoda ukazuje na příčinu v síti,</li>
<li>pošlete distributorovi písemnou žádost o náhradu škody s fotografiemi, doklady o koupi a posudkem,</li>
<li>souběžně kontaktujte <strong>pojišťovnu</strong> – pojištění domácnosti často kryje i škody přepětím, záleží na podmínkách smlouvy.</li>
</ul>
<p>Obecná promlčecí lhůta podle občanského zákoníku je tři roky. Neotálejte ale – čím dřív škodu doložíte, tím snáz prokážete příčinu. Jak se před přepětím chránit, popisuje článek <a href="rada:jistic-chranic-prepetova-ochrana">jistič, chránič a přepěťová ochrana</a>.</p>

<h2>Co když distributor náhradu zamítne?</h2>
<ol>
<li><strong>Požádejte o písemné zdůvodnění.</strong> Často jde o uplatnění výjimky (živelní událost) nebo o spor, kdy se distributor o poruše dozvěděl.</li>
<li><strong>Podejte stížnost</strong> distributorovi nebo obchodníkovi a doložte čas nahlášení poruchy a čas obnovení.</li>
<li><strong>Obraťte se na Energetický regulační úřad.</strong> ERÚ podle § 17 odst. 7 energetického zákona na návrh spotřebitele rozhoduje spory mezi zákazníkem a držitelem licence o splnění povinností ze smluv o dodávce nebo distribuci elektřiny. Řízení je pro spotřebitele jednodušší než soud. ERÚ také dohlíží na dodržování vyhlášky a každoročně zveřejňuje zprávy o kvalitě dodávek.</li>
<li><strong>Soud</strong> zůstává poslední možností, typicky u vyšších škod na majetku.</li>
</ol>

<h2>Časté omyly</h2>
<ul>
<li><strong>„Náhrada mi přijde sama na fakturu.“</strong> Ne, musíte o ni požádat. Bez žádosti do 60 dnů nárok zaniká.</li>
<li><strong>„Dostanu zpět poměrnou část faktury.“</strong> Náhrada je 10 % roční platby za distribuci bez ohledu na to, jak dlouho výpadek přesně trval, s horní hranicí 6 000 Kč.</li>
<li><strong>„Výpadek trval 5 hodin, mám nárok.“</strong> Na nízkém napětí vzniká nárok až po 18 hodinách (v Praze po 12) – pokud nejde o plánovanou odstávku, která skončila později, než bylo ohlášeno.</li>
<li><strong>„Za kalamitu musí zaplatit.“</strong> Při živelních událostech vyhláška standardy nevymáhá a zákon náhradu škody vylučuje.</li>
</ul>
<p>Na <a href="/vypadky-proudu">přehledu výpadků proudu</a> na vypadlo.cz najdete aktuální poruchy a odstávky, které zveřejňují distributoři. Je to neoficiální přehled – rozhodující pro náhradu jsou záznamy distributora a vaše vlastní poznámky o čase.</p>`,
    faq: [
      ["Mám nárok na náhradu za výpadek proudu?", "Ano, pokud porucha na síti nízkého napětí trvá déle než 18 hodin (v Praze 12 hodin) od chvíle, kdy se o ní distributor dozvěděl, nebo pokud plánovaná odstávka začne dřív či skončí později, než bylo ohlášeno. Nárok nevzniká při živelních událostech a stavu nouze."],
      ["Kolik je náhrada za výpadek elektřiny?", "Domácnost dostane 10 % své roční platby za distribuci elektřiny, nejvýše 6 000 Kč. Za pozdní výměnu pojistky v hlavní domovní skříni je to 1 200 Kč."],
      ["Do kdy musím o náhradu za výpadek požádat?", "Do 60 kalendářních dnů ode dne následujícího po dni, kdy uplynula lhůta standardu. Žádost se podává na formuláři podle přílohy vyhlášky č. 540/2005 Sb. u obchodníka (sdružené služby) nebo u distributora."],
      ["Zaplatí distributor zkažené potraviny nebo zničenou lednici?", "Zpravidla ne. Energetický zákon náhradu škody při poruchách a ohlášených odstávkách vylučuje, pokud distributor poruchu prokazatelně nezavinil nebo neporušil oznamovací povinnost. U přepětí zaviněného distributorem lze škodu uplatnit; pomoci může i pojištění domácnosti."],
      ["Kam se obrátit, když distributor náhradu zamítne?", "Nejprve podejte písemnou stížnost. Pokud neuspějete, může spor mezi spotřebitelem a distributorem nebo obchodníkem na návrh rozhodnout Energetický regulační úřad, poslední možností je soud."],
    ],
  },
  en: {
    slug: "compensation-for-power-outage-czech",
    title: "Compensation for a power outage in Czechia: rules and amounts",
    h1: "Compensation for a power outage in the Czech Republic: quality standards, amounts and how to claim",
    desc: "When a Czech power cut entitles you to compensation (18 h, 12 h in Prague), how much the distributor pays, how and by when to claim, and appliance damage.",
    lead: "If a network fault lasts longer than the electricity supply quality decree allows, a household is entitled to compensation of up to CZK 6,000. It is not paid automatically, though: you must claim within 60 days. Here is when you qualify, how it is calculated and what happens with damaged appliances.",
    body: `<h2>What you are entitled to, and under which rules</h2>
<p>The quality of electricity supply is governed by <strong>Decree No. 540/2005 Sb. of the Energy Regulatory Office (ERÚ) on the quality of electricity supply and related services</strong> (vyhláška o kvalitě dodávek elektřiny). It is still in force in December 2026; ERÚ's consumer pages still refer to it in an update from April 2026. The decree sets out <strong>standards</strong>, meaning deadlines and obligations the distributor or supplier must meet. If they breach one, you are owed a fixed amount of <strong>compensation</strong>.</p>
<p>It helps to keep two things apart:</p>
<ul>
<li><strong>Compensation for breaching a standard</strong>: a flat amount under the decree. You do not have to prove any loss; it is enough that the distributor missed the deadline.</li>
<li><strong>Compensation for damage</strong>, for example a ruined fridge or spoiled food. This falls under the Energy Act and the Civil Code and is much harder to obtain (see below).</li>
</ul>

<h2>How long may an outage last?</h2>
<p>Under Section 5 of the decree, the distributor must end an unplanned interruption (a fault) within these limits:</p>
<table>
<thead><tr><th>Network</th><th>Outside Prague</th><th>Prague</th></tr></thead>
<tbody>
<tr><td>Low voltage up to 1 kV (households, most businesses)</td><td>18 hours</td><td>12 hours</td></tr>
<tr><td>High voltage above 1 kV</td><td>12 hours</td><td>8 hours</td></tr>
</tbody>
</table>
<p>The clock starts when the distributor <strong>learned</strong> of the interruption, or when it could and should have learned of it. For a large fault that is usually immediate, because the control room registers it. For a fault affecting only your street or building, however, the distributor may argue it did not know. So <strong>always report the fault</strong> to the fault line and note the time of the call.</p>
<p>Several short interruptions caused by the same event are assessed together: the standard is met only if less than 18 (or 12) hours pass between the start of the first and the end of the last. An interruption means a loss of supply lasting more than 3 minutes.</p>

<h2>How much will you get?</h2>
<table>
<thead><tr><th>Standard (section of the decree)</th><th>Deadline</th><th>Compensation for a household</th></tr></thead>
<tbody>
<tr><td>Ending a fault (s. 5)</td><td>18 h, 12 h in Prague</td><td>10% of the annual distribution payment, max. CZK 6,000</td></tr>
<tr><td>Keeping to a planned outage (s. 6)</td><td>not cut or restored outside the announced times</td><td>10% of the annual distribution payment, max. CZK 6,000</td></tr>
<tr><td>Replacing a blown fuse in the main service box (s. 7)</td><td>6 h, 4 h in Prague, from your report</td><td>CZK 1,200</td></tr>
<tr><td>Handling a voltage quality complaint (s. 9)</td><td>written reply within 60 calendar days</td><td>CZK 1,200 per day of delay, max. CZK 30,000</td></tr>
<tr><td>Fixing the cause of poor voltage (s. 10)</td><td>30 days (simple measures), 6 or 24 months (construction work)</td><td>CZK 1,200 per day of delay, max. CZK 60,000</td></tr>
</tbody>
</table>
<p>On high-voltage networks the cap for a fault is CZK 12,000, and on extra-high voltage CZK 120,000.</p>
<p><strong>Example:</strong> if you pay CZK 8,000 a year for distribution (the regulated part of the bill, not the electricity itself), compensation for a breached standard is CZK 800. The CZK 6,000 cap only matters for customers with very high distribution charges. Your annual statement shows how much you pay for distribution.</p>
<p>Compensation for fuse replacement concerns fuses in the <strong>main service fuse or cable box</strong> (hlavní domovní pojistková skříň) that the distributor looks after. It does not apply if the fuse was demonstrably damaged by your own equipment or by the building's shared wiring.</p>

<h2>When you are not entitled</h2>
<p>Section 3(2) of the decree lists situations in which the distributor does not breach a standard even if it misses the deadline:</p>
<ul>
<li>compliance cannot fairly be required, <strong>in particular because of natural events or accidents</strong>, typically windstorms, ice, floods or snow bringing down trees,</li>
<li>a <strong>state of emergency</strong> (stav nouze) has been declared, or steps are being taken to avert one imminently,</li>
<li>the customer asked for the matter to be dealt with later, or did not provide necessary cooperation (for example by not allowing access).</li>
</ul>
<p>In addition, a loss of supply caused by your own installation, or by shared wiring in the building that does not belong to the distributor, does not count as an interruption at all. A tripped breaker in your flat or faulty wiring in the building therefore gives no right to compensation.</p>
<p>In practice this means that after <strong>major storms</strong> with thousands of faults, compensation is often not paid even when restoration takes longer than 18 hours. How restoration works after a disaster and why it takes different lengths of time is explained in <a href="rada:kalamita-obnova-dodavky">storms and restoring supply</a>. If you think an exception was applied wrongly, you can challenge it (see the last section).</p>

<h2>Flickering lights or fluctuating voltage? Complain about quality</h2>
<p>Compensation is not only about outages. If your lights keep flickering, sensitive appliances keep cutting out or the voltage clearly fluctuates, you can make a <strong>voltage quality complaint</strong> (reklamace kvality napětí) to the distributor. It must investigate and reply in writing within 60 calendar days (Section 9 of the decree); to investigate, it may install a recording meter at your home for a few days. If the complaint is upheld, it must remove the cause: within 30 days by a simple operational measure, within 6 months by construction work not needing a building permit, and within 24 months if a permit is needed (Section 10). For each day of delay you are owed CZK 1,200. Before complaining, though, have an electrician rule out a fault in your own installation, because a loose connection in the consumer unit shows very similar symptoms.</p>
<p>Similar rules apply to gas under a separate ERÚ decree on the quality of gas supply (No. 545/2006 Sb.).</p>

<h2>How to claim, step by step</h2>
<ol>
<li><strong>Report the fault</strong> to the distributor and write down the date and time of the call (and any fault reference). Fault lines: ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 800 823 823.</li>
<li><strong>Record when the power actually came back.</strong> A photo of a clock, a log from a smart device or an SMS from the distributor all help.</li>
<li><strong>Fill in the claim.</strong> It is made on the form whose template is in the annexes to the decree (separate versions for households, businesses and others). ERÚ makes it available online, and distributors usually have the form on their websites. Give in particular the identification of your supply point (the EAN code from your bill), your address, the date and time the interruption started and ended, and your bank account number.</li>
<li><strong>Send it to the right place.</strong> If you have a combined-services contract (one contract with your supplier covering both electricity and distribution), you claim from your <strong>supplier</strong>; you may also report the event directly to the distributor. If you have a separate distribution contract, you claim from the <strong>distributor</strong>. The difference is explained in <a href="rada:distributor-vs-obchodnik">distributors and suppliers</a>.</li>
<li><strong>Keep to the 60-calendar-day deadline.</strong> It runs from the day after the standard's deadline passed (for a fault, after the 18 or 12 hours had elapsed). After that, the right lapses.</li>
<li><strong>Keep a copy</strong> of the claim and proof of sending (data box, registered letter, e-mail confirmation).</li>
</ol>
<p><strong>Compensation is not paid automatically.</strong> The distributor pays only on the basis of a claim, and the decree sets no deadline for payment. If you hear nothing for a long time, chase it in writing.</p>

<h2>Damage to appliances and food</h2>
<p>This is more complicated. Section 25(7) of the Energy Act says that when supply is interrupted for reasons the law permits (including a <strong>network fault</strong>, a state of emergency or a properly announced planned outage) the right to compensation for damage is <strong>excluded</strong>. There are two exceptions:</p>
<ul>
<li>the distributor <strong>failed to give notice</strong> of a planned outage (did not announce it 15 days in advance),</li>
<li>the distributor <strong>demonstrably caused</strong> the fault.</li>
</ul>
<p>So you will not normally get compensation from the distributor for spoiled food in the freezer after a storm. A <strong>surge</strong> is different: after a fault, or when supply is restored, a higher voltage can enter the network and destroy electronics. If the distributor was at fault (for example a broken neutral conductor on its line), you can claim for the damage. Recommended steps:</p>
<ul>
<li>do not throw damaged appliances away or have them repaired without documentation,</li>
<li>get a <strong>written report</strong> from a repair service or electrical inspector on the cause and extent of the damage,</li>
<li>find out whether neighbours also had a surge, because widespread damage points to a cause in the network,</li>
<li>send the distributor a written claim with photos, receipts and the report,</li>
<li>contact your <strong>insurer</strong> at the same time: home contents insurance often covers surge damage too, depending on the policy terms.</li>
</ul>
<p>The general limitation period under the Czech Civil Code is three years. Do not delay, though: the sooner you document the damage, the easier it is to prove the cause. How to protect yourself against surges is covered in <a href="rada:jistic-chranic-prepetova-ochrana">circuit breakers, RCDs and surge protection</a>.</p>

<h2>What if the distributor rejects your claim?</h2>
<ol>
<li><strong>Ask for the reasons in writing.</strong> Often the distributor is relying on an exception (a natural event) or disputes when it learned of the fault.</li>
<li><strong>Complain</strong> to the distributor or supplier, with evidence of when you reported the fault and when power returned.</li>
<li><strong>Turn to the Energy Regulatory Office.</strong> Under Section 17(7) of the Energy Act, ERÚ decides, at a consumer's request, disputes between customers and licence holders about obligations under contracts for the supply or distribution of electricity. For consumers this is simpler than going to court. ERÚ also supervises compliance with the decree and publishes annual reports on supply quality.</li>
<li><strong>Court</strong> remains the last resort, typically for larger property damage.</li>
</ol>

<h2>Common misconceptions</h2>
<ul>
<li><strong>"Compensation will appear on my bill automatically."</strong> No, you have to claim it. Without a claim within 60 days the right lapses.</li>
<li><strong>"I will get back a proportion of my bill."</strong> Compensation is 10% of the annual distribution payment regardless of exactly how long the outage lasted, capped at CZK 6,000.</li>
<li><strong>"The outage lasted 5 hours, so I am entitled."</strong> On the low-voltage network the right arises only after 18 hours (12 in Prague), unless a planned outage ended later than announced.</li>
<li><strong>"They have to pay for storm damage."</strong> For natural events the decree does not enforce the standards, and the law excludes compensation for damage.</li>
</ul>
<p>The <a href="/en/power-outages">power outage overview</a> on vypadlo.cz shows current faults and outages published by the distributors. It is an unofficial overview; for compensation, the distributor's records and your own notes of the times are what count.</p>`,
    faq: [
      ["Am I entitled to compensation for a power cut in the Czech Republic?", "Yes, if a fault on the low-voltage network lasts longer than 18 hours (12 hours in Prague) from when the distributor learned of it, or if a planned outage starts earlier or ends later than announced. There is no entitlement for natural events or a state of emergency."],
      ["How much is the compensation for a power outage?", "A household receives 10% of its annual electricity distribution payment, up to CZK 6,000. For late replacement of a fuse in the main service box it is CZK 1,200."],
      ["What is the deadline for claiming compensation?", "60 calendar days from the day after the standard's deadline passed. You claim on the form set out in the annex to Decree No. 540/2005 Sb., from your supplier (combined-services contract) or from the distributor."],
      ["Will the distributor pay for spoiled food or a broken fridge?", "Usually not. The Energy Act excludes compensation for damage from faults and announced outages unless the distributor demonstrably caused the fault or failed to give notice. Surge damage caused by the distributor can be claimed, and home insurance may also help."],
      ["What can I do if the distributor rejects my claim?", "First make a written complaint. If that fails, the Energy Regulatory Office (ERÚ) can decide the dispute at a consumer's request, and court is the last resort."],
    ],
  },
};
