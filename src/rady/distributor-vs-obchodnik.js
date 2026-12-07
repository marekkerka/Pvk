// Rada: distributor vs. obchodník s elektřinou a plynem – kdo za co odpovídá, komu volat, náhrady – zdroje ověřeny 7. 12. 2026
export default {
  id: "distributor-vs-obchodnik",
  category: "elektrina",
  sources: [
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 12a, § 17, § 25, § 28, § 59) – aktuální znění", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "Vyhláška ERÚ č. 540/2005 Sb., o kvalitě dodávek elektřiny (§ 4 – uplatnění náhrad)", url: "https://www.zakonyprolidi.cz/cs/2005-540" },
    { name: "ČEZ – slovníček pojmů: distributor", url: "https://www.cez.cz/cs/slovnicek-pojmu/distributor-189335" },
    { name: "ČEZ – hlášení poruch (elektřina a plyn)", url: "https://www.cez.cz/cs/podnikatele/podpora/hlaseni-poruch" },
    { name: "PREdistribuce – Hlášení poruchy", url: "https://www.predistribuce.cz/cs/kontakt/hlaseni-poruchy/" },
    { name: "TZB-info – GasNet přebírá od ledna distribuci plynu v jižních Čechách a části Vysočiny (28. 11. 2026)", url: "https://www.tzb-info.cz/30720-gasnet-prebira-od-ledna-distribuci-plynu-v-jiznich-cechach-a-casti-vysociny" },
  ],
  cs: {
    slug: "distributor-vs-obchodnik-s-elektrinou",
    title: "Distributor vs. obchodník s elektřinou: komu volat a proč",
    h1: "Distributor, nebo obchodník? Kdo za co odpovídá u elektřiny a plynu a komu volat při poruše",
    desc: "Rozdíl mezi distributorem a obchodníkem s elektřinou a plynem: komu volat při poruše, kdo řeší fakturu a náhrady, jak zjistit distributora podle adresy a EAN.",
    lead: "Fakturu vám posílá obchodník, ale proud do domu vede distributor. Když nejde elektřina, obchodník vám nepomůže – volat je potřeba poruchovou linku distributora. Vysvětlujeme, kdo za co odpovídá, jak zjistit svého distributora a komu poslat žádost o náhradu.",
    body: `<h2>Dva hráči, jedna faktura</h2>
<p>Trh s elektřinou i plynem je v Česku rozdělený. Na jedné straně stojí <strong>distributor</strong> (přesněji provozovatel distribuční soustavy), který vlastní a provozuje dráty, kabely, trafostanice, plynovody a měřidla. Na druhé straně je <strong>obchodník</strong> (dodavatel), který elektřinu nebo plyn nakupuje a prodává vám ji.</p>
<p>Většina domácností má se svým obchodníkem <strong>smlouvu o sdružených službách dodávky</strong>. Jednou smlouvou tak kupujete samotnou energii i její dopravu: obchodník za vás distribuci objedná a zaplatí a vy dostáváte jednu fakturu. Proto mnoho lidí ani neví, kdo je jejich distributor – a při výpadku volají na špatné číslo.</p>
<p>Zásadní rozdíl: <strong>obchodníka si můžete vybrat a změnit, distributora ne.</strong> Distributor má od Energetického regulačního úřadu (ERÚ) licenci pro vymezené území a ceny za distribuci mu reguluje stát. Ať nakupujete od kohokoli, elektřina k vám poteče stejnými dráty.</p>
<h2>Proč je to rozdělené?</h2>
<p>Rozdělení vychází z evropských pravidel pro trh s energiemi. Síť je přirozený monopol – nedává smysl, aby do každého domu vedlo několik konkurenčních kabelů. Prodej energie naopak může být soutěž. Aby distributor nezvýhodňoval „své“ obchodníky, zákon obě činnosti odděluje: podle § 25 odst. 2 energetického zákona nesmí distributor, k jehož síti je připojeno více než 90 000 odběrných míst, zároveň držet licenci na obchod s elektřinou nebo plynem. Proto vedle sebe existují například ČEZ Distribuce a ČEZ Prodej – patří do stejné skupiny, ale jsou to oddělené firmy s jinými povinnostmi.</p>

<h2>Co na faktuře platíte komu</h2>
<p>Vyúčtování se skládá ze dvou částí. <strong>Regulovaná část</strong> – platba za distribuci podle distribuční sazby a jističe, systémové služby a další položky – má ceny stanovené cenovým rozhodnutím ERÚ a je stejná, ať nakupujete od kohokoli. Obchodník ji jen vybírá a posílá dál. <strong>Neregulovaná část</strong> – cena silové elektřiny nebo plynu a stálý měsíční plat – je věcí vaší smlouvy s obchodníkem a tady se vyplatí srovnávat nabídky. Změnou dodavatele tedy ovlivníte jen část účtu.</p>

<h2>Elektroměr a odečty řeší distributor</h2>
<p>Měřidlo instaluje, vlastní a odečítá distributor a údaje předává obchodníkovi pro fakturaci. Pokud máte pochybnost o správnosti měření, energetický zákon (§ 49) ukládá distributorovi na vaši písemnou žádost do 15 dnů vyměnit měřicí zařízení a do 60 dnů zajistit ověření správnosti měření. Žádost můžete poslat i přes obchodníka. Počítejte ale s tím, že podle § 49 odst. 11 platí přezkoušení distributor jen tehdy, když se na měřidle najde závada. Pokud měří správně, náklady hradí ten, kdo o ověření písemně požádal.</p>


<h2>Kdo za co odpovídá</h2>
<table>
<thead><tr><th>Situace</th><th>Distributor</th><th>Obchodník</th></tr></thead>
<tbody>
<tr><td>Nejde proud nebo plyn, porucha v síti</td><td>Ano – poruchová linka</td><td>Ne</td></tr>
<tr><td>Plánovaná odstávka</td><td>Ano – plánuje a oznamuje</td><td>Ne</td></tr>
<tr><td>Kolísání napětí, blikání světel, přepětí</td><td>Ano – reklamace kvality napětí</td><td>Jen předá dál</td></tr>
<tr><td>Elektroměr, plynoměr, odečty, plomby</td><td>Ano – měřidla jsou jeho</td><td>Ne</td></tr>
<tr><td>Připojení nového domu, navýšení jističe</td><td>Ano – technické podmínky</td><td>Často zprostředkuje žádost</td></tr>
<tr><td>Cena energie, tarif, zálohy, faktura</td><td>Jen cena distribuce (regulovaná)</td><td>Ano</td></tr>
<tr><td>Smlouva, výpověď, změna dodavatele</td><td>Ne</td><td>Ano</td></tr>
<tr><td>Náhrada za dlouhý výpadek</td><td>Platí ji</td><td>U sdružených služeb přes něj podáváte žádost</td></tr>
</tbody>
</table>

<h2>Komu volat, když nejde elektřina</h2>
<p>Poruchu vždy hlaste <strong>distributorovi</strong>. Než zavoláte, zkontrolujte jističe v bytě a hlavní jistič před elektroměrem a podívejte se, jestli svítí sousedé. Pokud jde o rozsáhlejší výpadek, PREdistribuce doporučuje počkat 20–30 minut – linka pak už má o poruše informace. Podrobný postup najdete v návodu <a href="/nejde-proud-co-delat">nejde proud – co dělat</a>.</p>
<table>
<thead><tr><th>Distributor elektřiny</th><th>Území (zjednodušeně)</th><th>Poruchová linka</th></tr></thead>
<tbody>
<tr><td>ČEZ Distribuce</td><td>většina Čech a severní a střední Morava (zbytek území ČR)</td><td>800 850 860</td></tr>
<tr><td>EG.D</td><td>převážně Jihočeský a Jihomoravský kraj, části Vysočiny, Zlínského a Olomouckého kraje</td><td>800 22 55 77</td></tr>
<tr><td>PREdistribuce</td><td>Praha a Roztoky</td><td>800 823 823 (při ohrožení života 224 919 473)</td></tr>
</tbody>
</table>
<p>ČEZ Distribuce má navíc online stránku „Nejde mi elektřina“, kde ověříte, zda je ve vaší lokalitě nahlášená porucha nebo probíhá plánovaná odstávka. Při ohrožení života (hořící vedení, spadlý drát, úraz elektřinou) volejte nejdřív <strong>112</strong> nebo <strong>150</strong> (hasiči), případně <strong>155</strong> (záchranná služba).</p>
<p>Kromě tří velkých distributorů existují <strong>lokální distribuční soustavy</strong> (LDS) – například v průmyslových areálech, obchodních centrech nebo některých bytových komplexech. Pokud je vaše odběrné místo připojené k LDS, poruchy hlásíte jejímu provozovateli. Kontakt najdete na faktuře nebo ve smlouvě.</p>

<h2>A u plynu?</h2>
<p>U plynu je rozdělení stejné. Pro únik plynu a poruchy platí jednotná <strong>pohotovostní linka 1239</strong>, kterou uvádějí všichni hlavní distributoři. Funguje nonstop.</p>
<table>
<thead><tr><th>Distributor plynu</th><th>Území</th><th>Pohotovost</th></tr></thead>
<tbody>
<tr><td>GasNet</td><td>většina území ČR</td><td>1239</td></tr>
<tr><td>Gas Distribution</td><td>jižní Čechy a část Vysočiny; od 1. 1. 2027 tuto oblast přebírá GasNet</td><td>1239</td></tr>
<tr><td>Pražská plynárenská Distribuce</td><td>Praha</td><td>1239</td></tr>
</tbody>
</table>
<p>Distribuci plynu v jižních Čechách a části Vysočiny dříve zajišťovala EG.D. Od roku 2025 ji provozuje společnost Gas Distribution, která se k 31. 12. 2026 slučuje s GasNetem. Smlouvy zákazníků podle informací distributora platí dál a obchodník se nemění.</p>
<p>Když cítíte plyn, nevolejte obchodníkovi a nehledejte kontakt na faktuře. Nepoužívejte vypínače, zavřete hlavní uzávěr, vyvětrejte, odejděte a volejte 1239 nebo 150 z bezpečné vzdálenosti. Více v článku <a href="rada:unik-plynu-co-delat">únik plynu – co dělat</a>.</p>
<p>Plánované přerušení distribuce plynu musí distributor podle § 59 energetického zákona oznámit nejméně 15 dnů předem, pokud se se zákazníky nedohodne na kratší lhůtě. Plánované stavební úpravy, přeložky a opravy v době od 1. září do 31. května lze dělat jen po písemném oznámení dotčeným zákazníkům.</p>

<h2>Jak zjistit svého distributora</h2>
<ol>
<li><strong>Faktura nebo vyúčtování.</strong> Na vyúčtování je vždy uveden distributor a distribuční sazba, protože obchodník platbu za distribuci rozepisuje zvlášť.</li>
<li><strong>EAN (elektřina).</strong> Každé odběrné místo elektřiny má 18místný identifikační kód EAN. Najdete ho na faktuře a ve smlouvě. Distributor podle něj dohledá vaše odběrné místo, hodí se pro registraci k upozorněním na odstávky i pro žádost o náhradu.</li>
<li><strong>EIC (plyn).</strong> Odběrné místo plynu má 16místný kód EIC začínající na 27ZG, rovněž uvedený na každé faktuře za plyn.</li>
<li><strong>Elektroměr.</strong> Měřidlo patří distributorovi a bývá na něm jeho označení nebo štítek.</li>
<li><strong>Podle adresy.</strong> V Praze je to PREdistribuce, na jihu Čech a Moravy obvykle EG.D, jinde většinou ČEZ Distribuce. Hranice ale nesledují přesně kraje, proto se vyplatí ověřit si to na faktuře.</li>
</ol>

<h2>Kdo platí náhradu za výpadek a škody</h2>
<p><strong>Za dodávku po drátech odpovídá distributor</strong>, a proto také platí náhrady za nedodržení standardů kvality. Vyhláška ERÚ č. 540/2005 Sb. stanoví například, že výpadek na síti nízkého napětí musí skončit do 18 hodin (v Praze do 12 hodin). Jinak má domácnost nárok na 10 % roční platby za distribuci, nejvýše 6 000 Kč.</p>
<p>Kam žádost poslat:</p>
<ul>
<li>Máte-li <strong>smlouvu o sdružených službách</strong> (většina domácností), uplatňujete náhradu podle § 4 vyhlášky u svého <strong>obchodníka</strong>. Ten ji předá distributorovi. Událost týkající se doby trvání poruchy, výměny pojistky nebo kvality napětí můžete distributorovi nahlásit i přímo.</li>
<li>Máte-li <strong>samostatnou smlouvu o distribuci</strong>, žádáte přímo u distributora.</li>
<li>Žádost se podává na formuláři podle přílohy vyhlášky, obvykle <strong>do 60 kalendářních dnů</strong> od uplynutí lhůty standardu.</li>
</ul>
<p>Podrobnosti, výše náhrad a výjimky (živelní pohromy, stav nouze) popisuje článek <a href="rada:nahrada-za-vypadek-elektriny">náhrada za výpadek elektřiny</a>.</p>
<p>Jiná věc je <strong>škoda na spotřebičích</strong>, například po přepětí. Ta se neřídí paušální náhradou z vyhlášky, ale obecnými pravidly o náhradě škody. Uplatňuje se písemně u distributora, nejlépe s posudkem servisu. Při řádně ohlášené plánované odstávce nebo při poruše, kterou distributor nezavinil, energetický zákon náhradu škody vylučuje (§ 25 odst. 7). Vyplatí se proto zkontrolovat i pojištění domácnosti.</p>

<h2>Co když se s distributorem nebo obchodníkem nedohodnete?</h2>
<p>Nejprve podejte písemnou reklamaci nebo stížnost přímo firmě. Pokud neuspějete, rozhoduje spory mezi spotřebitelem a držitelem licence – tedy distributorem i obchodníkem – <strong>Energetický regulační úřad</strong>. Podle § 17 odst. 7 energetického zákona rozhoduje na návrh spotřebitele spory o splnění povinností ze smluv o dodávce nebo distribuci elektřiny, plynu a tepla. Je to levnější a jednodušší cesta než soud.</p>

<h2>Co když obchodník zkrachuje?</h2>
<p>Proud ani plyn vám nevypnou. Pokud obchodník přijde o možnost dodávat, nastupuje ze zákona <strong>dodavatel poslední instance</strong> (§ 12a energetického zákona) – velký obchodník určený pro dané území. Distribuce běží dál beze změny, protože síť patří distributorovi. Dodávka poslední instance ale bývá dražší, a proto je vhodné co nejdřív uzavřít novou smlouvu s obchodníkem podle vlastního výběru.</p>

<h2>Časté omyly</h2>
<ul>
<li><strong>„Volal jsem svému dodavateli, že nejde proud.“</strong> Obchodník poruchu neopraví a často o ní ani neví. Volejte poruchovou linku distributora.</li>
<li><strong>„Když změním dodavatele, změní se i dráty.“</strong> Ne. Změna obchodníka nemá vliv na spolehlivost dodávky ani na to, kdo opravuje poruchy.</li>
<li><strong>„Elektroměr je můj.“</strong> Měřidlo patří distributorovi. Na plomby a neměřenou část instalace před elektroměrem nesmíte bez jeho souhlasu sahat (§ 28 odst. 3 energetického zákona). Co smíte s hlavním jističem, vysvětluje článek <a href="rada:jistic-chranic-prepetova-ochrana">jistič, chránič a přepěťová ochrana</a>.</li>
<li><strong>„Odstávku mi oznámí obchodník.“</strong> Odstávky oznamuje distributor – na svém webu, přes obec nebo e-mailem a SMS po registraci odběrného místa. Aktuální výpadky na jednom místě ukazuje i <a href="/vypadky-proudu">přehled výpadků proudu</a> na vypadlo.cz (neoficiálně; rozhodující jsou informace distributora).</li>
</ul>`,
    faq: [
      ["Komu volat, když nejde elektřina – dodavateli, nebo distributorovi?", "Distributorovi. Poruchy opravuje provozovatel distribuční soustavy: ČEZ Distribuce (800 850 860), EG.D (800 22 55 77) nebo PREdistribuce (800 823 823). Obchodník, který vám posílá fakturu, poruchy neřeší."],
      ["Jak zjistím, kdo je můj distributor elektřiny?", "Podívejte se na vyúčtování: distributor a distribuční sazba jsou na něm uvedeny vždy. Pomůže i 18místný kód EAN odběrného místa. V Praze je to PREdistribuce, na jihu Čech a Moravy obvykle EG.D, jinde většinou ČEZ Distribuce."],
      ["Jaké je číslo na plynovou pohotovost?", "Jednotné číslo 1239 platí pro distributory GasNet, Gas Distribution i Pražskou plynárenskou Distribuci a funguje nonstop. Při bezprostředním nebezpečí volejte také 150 nebo 112."],
      ["Kdo platí náhradu za dlouhý výpadek proudu?", "Distributor, protože odpovídá za dopravu elektřiny. Domácnost se sdruženou smlouvou ale žádost podle vyhlášky č. 540/2005 Sb. podává u svého obchodníka, a to do 60 kalendářních dnů."],
      ["Můžu si vybrat distributora?", "Ne. Distributor má licenci pro vymezené území a ceny distribuce reguluje ERÚ. Vybrat a změnit si můžete jen obchodníka; dráty i opravy poruch zůstávají stejné."],
    ],
  },
  en: {
    slug: "distributor-vs-supplier-electricity",
    title: "Electricity distributor vs supplier in Czechia: who to call",
    h1: "Distributor or supplier? Who is responsible for what with electricity and gas in Czechia, and who to call in an outage",
    desc: "The difference between a Czech energy distributor and supplier: who to call in an outage, who handles bills and compensation, how to find your distributor.",
    lead: "Your bill comes from the supplier, but the power reaches your home through the distributor. When the electricity goes off, your supplier cannot help: you need the distributor's fault line. Here is who is responsible for what, how to find your distributor and where to send a compensation claim.",
    body: `<h2>Two players, one bill</h2>
<p>The Czech electricity and gas markets are split in two. On one side is the <strong>distributor</strong>, formally the distribution system operator (provozovatel distribuční soustavy), which owns and runs the wires, cables, substations, gas pipes and meters. On the other side is the <strong>supplier</strong> (obchodník or dodavatel), which buys electricity or gas and sells it to you.</p>
<p>Most households have a <strong>combined-services contract</strong> (smlouva o sdružených službách dodávky) with their supplier. With one contract you buy both the energy and its delivery: the supplier orders and pays for distribution on your behalf, and you get a single bill. That is why many people do not even know who their distributor is, and ring the wrong number during an outage.</p>
<p>The key difference is that <strong>you can choose and switch your supplier, but not your distributor.</strong> The distributor holds a licence from the Energy Regulatory Office (Energetický regulační úřad, ERÚ) for a defined area, and its distribution charges are regulated. Whoever you buy from, your electricity flows through the same wires.</p>
<h2>Why is it split?</h2>
<p>The split comes from EU energy market rules. The network is a natural monopoly: it makes no sense to run several competing cables to every house. Selling energy, on the other hand, can be competitive. So that a distributor does not favour "its own" suppliers, the law separates the two activities. Under Section 25(2) of the Energy Act, a distributor with more than 90,000 connected supply points may not also hold a licence to trade in electricity or gas. That is why, for example, ČEZ Distribuce and ČEZ Prodej exist side by side: they belong to the same group but are separate companies with different obligations.</p>

<h2>Which part of the bill goes to whom</h2>
<p>Your bill has two parts. The <strong>regulated part</strong> (the distribution charge based on your distribution tariff and main breaker size, system services and other items) has prices set by an ERÚ price decision and is the same whoever you buy from. The supplier merely collects it and passes it on. The <strong>unregulated part</strong> (the price of the electricity or gas itself and a fixed monthly fee) is a matter for your contract with the supplier, and this is where comparing offers pays off. Switching supplier therefore affects only part of your bill.</p>

<h2>Meters and readings are the distributor's job</h2>
<p>The meter is installed, owned and read by the distributor, which passes the data to your supplier for billing. If you doubt that your meter is accurate, Section 49 of the Energy Act requires the distributor, on your written request, to replace the meter within 15 days and have its accuracy verified within 60 days. You can also send the request through your supplier. Bear in mind, though, that under Section 49(11) the distributor pays for the test only if a defect is found. If the meter is accurate, the cost is borne by whoever requested the check in writing.</p>


<h2>Who is responsible for what</h2>
<table>
<thead><tr><th>Situation</th><th>Distributor</th><th>Supplier</th></tr></thead>
<tbody>
<tr><td>No power or gas, network fault</td><td>Yes: fault line</td><td>No</td></tr>
<tr><td>Planned outage</td><td>Yes: plans and announces it</td><td>No</td></tr>
<tr><td>Voltage fluctuation, flickering lights, surges</td><td>Yes: voltage quality complaint</td><td>Only passes it on</td></tr>
<tr><td>Electricity or gas meter, readings, seals</td><td>Yes: the meters are its property</td><td>No</td></tr>
<tr><td>Connecting a new house, upgrading the main breaker</td><td>Yes: technical conditions</td><td>Often forwards the request</td></tr>
<tr><td>Energy price, tariff, advance payments, bill</td><td>Only the (regulated) distribution charge</td><td>Yes</td></tr>
<tr><td>Contract, termination, switching supplier</td><td>No</td><td>Yes</td></tr>
<tr><td>Compensation for a long outage</td><td>Pays it</td><td>Combined-contract customers claim through the supplier</td></tr>
</tbody>
</table>

<h2>Who to call when the power goes off</h2>
<p>Always report a fault to the <strong>distributor</strong>. Before you call, check the breakers in your flat and the main breaker in front of the meter, and see whether your neighbours have power. For a wider outage, PREdistribuce suggests waiting 20 to 30 minutes, by which time the line will have information about the fault. A step-by-step guide is in <a href="/en/power-outage-what-to-do">power outage – what to do</a>.</p>
<table>
<thead><tr><th>Electricity distributor</th><th>Area (simplified)</th><th>Fault line</th></tr></thead>
<tbody>
<tr><td>ČEZ Distribuce</td><td>most of Bohemia plus northern and central Moravia (the rest of the country)</td><td>800 850 860</td></tr>
<tr><td>EG.D</td><td>mainly the South Bohemian and South Moravian regions, plus parts of Vysočina, Zlín and Olomouc regions</td><td>800 22 55 77</td></tr>
<tr><td>PREdistribuce</td><td>Prague and Roztoky</td><td>800 823 823 (if life is at risk: 224 919 473)</td></tr>
</tbody>
</table>
<p>ČEZ Distribuce also has an online page, "Nejde mi elektřina" (no electricity), where you can check whether a fault has been reported or a planned outage is under way in your area. If life is at risk (a burning line, a fallen wire, an electric shock), call <strong>112</strong> or <strong>150</strong> (fire and rescue) first, or <strong>155</strong> (ambulance).</p>
<p>Besides the three big distributors there are <strong>local distribution systems</strong> (lokální distribuční soustavy, LDS), for example in industrial estates, shopping centres and some residential complexes. If your supply point is connected to an LDS, report faults to its operator. You will find the contact on your bill or contract.</p>

<h2>And gas?</h2>
<p>Gas is split the same way. For gas leaks and faults there is a single <strong>emergency line, 1239</strong>, listed by all the main distributors. It runs around the clock.</p>
<table>
<thead><tr><th>Gas distributor</th><th>Area</th><th>Emergency</th></tr></thead>
<tbody>
<tr><td>GasNet</td><td>most of the country</td><td>1239</td></tr>
<tr><td>Gas Distribution</td><td>South Bohemia and part of Vysočina; GasNet takes over this area from 1 January 2027</td><td>1239</td></tr>
<tr><td>Pražská plynárenská Distribuce</td><td>Prague</td><td>1239</td></tr>
</tbody>
</table>
<p>Gas distribution in South Bohemia and part of Vysočina used to be run by EG.D. Since 2025 it has been operated by Gas Distribution, which merges into GasNet on 31 December 2026. According to the distributor, customers' contracts remain valid and their supplier does not change.</p>
<p>If you smell gas, do not call your supplier or hunt for a number on your bill. Do not touch light switches; close the main valve, ventilate, leave and call 1239 or 150 from a safe distance. More in <a href="rada:unik-plynu-co-delat">gas leak – what to do</a>.</p>
<p>Under Section 59 of the Energy Act, a planned interruption of gas distribution must be announced at least 15 days in advance, unless a shorter period is agreed with the customers affected. Planned construction work, diversions and repairs between 1 September and 31 May may only be carried out after written notice to the customers affected.</p>

<h2>How to find out who your distributor is</h2>
<ol>
<li><strong>Your bill or annual statement.</strong> It always names the distributor and the distribution tariff, because the supplier itemises the distribution charge separately.</li>
<li><strong>EAN (electricity).</strong> Every electricity supply point has an 18-digit identification code called the EAN. It is on your bill and contract. The distributor uses it to identify your supply point, and you need it to register for outage alerts or to claim compensation.</li>
<li><strong>EIC (gas).</strong> A gas supply point has a 16-character EIC code beginning with 27ZG, also printed on every gas bill.</li>
<li><strong>The meter.</strong> The meter belongs to the distributor and usually carries its name or label.</li>
<li><strong>By address.</strong> In Prague it is PREdistribuce, in southern Bohemia and southern Moravia usually EG.D, and elsewhere mostly ČEZ Distribuce. The boundaries do not follow regional borders exactly, so check your bill.</li>
</ol>

<h2>Who pays compensation for outages and damage</h2>
<p><strong>The distributor is responsible for delivery through the wires</strong>, so it also pays compensation when quality standards are not met. ERÚ Decree No. 540/2005 Sb. says, for example, that an outage on the low-voltage network must end within 18 hours (12 hours in Prague). Otherwise a household is entitled to 10% of its annual distribution payment, up to CZK 6,000.</p>
<p>Where to send the claim:</p>
<ul>
<li>If you have a <strong>combined-services contract</strong> (most households), you claim from your <strong>supplier</strong> under Section 4 of the decree, and it passes the claim to the distributor. You may also report events concerning fault duration, fuse replacement or voltage quality directly to the distributor.</li>
<li>If you have a <strong>separate distribution contract</strong>, you claim directly from the distributor.</li>
<li>Claims are made on the form set out in the annex to the decree, usually <strong>within 60 calendar days</strong> after the standard's deadline passed.</li>
</ul>
<p>Details, amounts and exceptions (natural disasters, a state of emergency) are covered in <a href="rada:nahrada-za-vypadek-elektriny">compensation for a power outage</a>.</p>
<p><strong>Damage to appliances</strong>, for example after a surge, is a different matter. It is not covered by the decree's flat-rate compensation but by the general rules on liability for damage. You claim it in writing from the distributor, ideally with a repair technician's report. For a properly announced planned outage, or a fault the distributor did not cause, the Energy Act excludes compensation for damage (Section 25(7)). It is therefore worth checking your home contents insurance as well.</p>

<h2>What if you cannot reach agreement with the distributor or supplier?</h2>
<p>First make a written complaint directly to the company. If that fails, disputes between a consumer and a licence holder (distributor or supplier alike) are decided by the <strong>Energy Regulatory Office (ERÚ)</strong>. Under Section 17(7) of the Energy Act, at a consumer's request it decides disputes about obligations under contracts for the supply or distribution of electricity, gas and heat. It is a cheaper and simpler route than going to court.</p>

<h2>What if my supplier goes bust?</h2>
<p>Your power and gas will not be cut off. If a supplier loses the ability to supply, a <strong>supplier of last resort</strong> (dodavatel poslední instance) steps in by law under Section 12a of the Energy Act. This is a large supplier designated for each area. Distribution carries on unchanged, because the network belongs to the distributor. Supply of last resort tends to be more expensive, though, so sign a new contract with a supplier of your choice as soon as possible.</p>

<h2>Common misconceptions</h2>
<ul>
<li><strong>"I rang my supplier to say the power is off."</strong> The supplier cannot fix faults and often does not even know about them. Call the distributor's fault line.</li>
<li><strong>"If I switch supplier, the wires change too."</strong> No. Changing supplier has no effect on the reliability of supply or on who repairs faults.</li>
<li><strong>"The meter is mine."</strong> The meter belongs to the distributor. You must not touch the seals or the unmetered part of the installation in front of the meter without its consent (Section 28(3) of the Energy Act). What you may do with the main breaker is explained in <a href="rada:jistic-chranic-prepetova-ochrana">circuit breakers, RCDs and surge protection</a>.</li>
<li><strong>"My supplier will tell me about planned outages."</strong> Outages are announced by the distributor, on its website, through the municipality, or by e-mail and SMS once you register your supply point. The <a href="/en/power-outages">power outage overview</a> on vypadlo.cz also shows current outages in one place (unofficially; the distributor's information is what counts).</li>
</ul>`,
    faq: [
      ["Who do I call when the power is off in the Czech Republic, my supplier or the distributor?", "The distributor. Faults are fixed by the distribution system operator: ČEZ Distribuce (800 850 860), EG.D (800 22 55 77) or PREdistribuce (800 823 823). The supplier who sends your bill does not deal with faults."],
      ["How do I find out who my electricity distributor is?", "Look at your bill or annual statement, which always names the distributor and the distribution tariff. The 18-digit EAN code of your supply point also helps. Prague is PREdistribuce, southern Bohemia and Moravia usually EG.D, and elsewhere mostly ČEZ Distribuce."],
      ["What is the gas emergency number in the Czech Republic?", "The single number 1239 covers the distributors GasNet, Gas Distribution and Pražská plynárenská Distribuce and runs around the clock. In immediate danger, also call 150 or 112."],
      ["Who pays compensation for a long power cut?", "The distributor, because it is responsible for delivering the electricity. A household with a combined-services contract, however, submits the claim under Decree No. 540/2005 Sb. to its supplier, within 60 calendar days."],
      ["Can I choose my electricity distributor?", "No. The distributor is licensed for a defined area and its charges are regulated by ERÚ. You can only choose and switch your supplier; the wires and fault repairs stay the same."],
    ],
  },
};
