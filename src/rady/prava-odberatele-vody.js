// Rada: práva odběratele vody – lhůty, náhradní zásobování, vodoměr, reklamace, stížnosti – zdroje ověřeny 5. 12. 2026
export default {
  id: "prava-odberatele-vody",
  category: "voda",
  sources: [
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "Vyhláška č. 428/2001 Sb., kterou se provádí zákon o vodovodech a kanalizacích – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-428" },
    { name: "Portál veřejné správy – Dodávky pitné vody a odvádění odpadních vod", url: "https://portal.gov.cz/informace/dodavky-pitne-vody-a-odvadeni-odpadnich-vod-INF-316" },
    { name: "Portál veřejné správy – Řešení spotřebitelských sporů Českou obchodní inspekcí", url: "https://portal.gov.cz/sluzby-vs/S6120" },
  ],
  cs: {
    slug: "prava-odberatele-vody",
    title: "Práva odběratele vody: odstávky, cisterny, reklamace",
    h1: "Práva odběratele vody: co vám vodárna musí oznámit, zajistit a kam si stěžovat",
    desc: "Lhůty pro oznámení odstávky vody, náhradní zásobování, přezkoušení vodoměru, reklamace a kam si stěžovat: krajský úřad, hygiena, ČOI, ministerstvo.",
    lead: "Dodávku pitné vody upravuje zákon č. 274/2001 Sb., o vodovodech a kanalizacích, a jeho prováděcí vyhláška č. 428/2001 Sb. Přehled toho, na co máte jako odběratel nárok, co musíte dodržet vy a kam se obrátit, když něco nefunguje.",
    body: `<h2>Kdo je kdo: vlastník, provozovatel, odběratel</h2>
<p>Ve vodárenství vystupují tři strany a je dobré je rozlišovat, protože každá má jiné povinnosti:</p>
<ul>
<li><strong>Vlastník vodovodu</strong> – často obec, město nebo svazek obcí, někdy soukromá společnost. Vlastníkovi patří síť i vodoměry a má právo na úplatu za dodanou vodu (vodné) a za odvádění odpadních vod (stočné).</li>
<li><strong>Provozovatel</strong> – vodárenská společnost, která síť každodenně provozuje, opravuje, odečítá vodoměry a fakturuje. K provozování potřebuje povolení, které podle § 6 zákona vydává <strong>krajský úřad</strong>. Někdy je vlastník i provozovatel stejná firma.</li>
<li><strong>Odběratel</strong> – podle § 2 odst. 6 zákona vlastník pozemku nebo stavby připojené na vodovod. U domů, kde jsou byty ve vlastnictví jednotlivých vlastníků, je odběratelem <strong>společenství vlastníků</strong> (SVJ).</li>
</ul>
<p>Z toho plyne praktický důsledek: <strong>nájemník ani vlastník bytu v domě se SVJ zpravidla není odběratelem</strong>. Smlouvu s vodárnou má vlastník domu nebo SVJ, a vy platíte za vodu v záloze na služby podle rozúčtování. Většina práv popsaných níže proto patří vlastníkovi domu nebo SVJ; jako nájemník je uplatňujete přes pronajímatele nebo správce.</p>
<p>Dodavatele vody si navíc nemůžete vybrat. Portál veřejné správy výslovně uvádí, že odběratel nemá možnost volby dodavatele – vodu dodává ten, kdo provozuje vodovod ve vaší obci.</p>

<h2>Smlouva o dodávce vody</h2>
<ul>
<li>Vlastník vodovodu, případně jím zmocněný provozovatel, <strong>musí uzavřít písemnou smlouvu</strong> s odběratelem (§ 8 odst. 6).</li>
<li>Pokud je nemovitost připojena v souladu se zákonem, má odběratel <strong>na uzavření smlouvy právo</strong> (§ 36 odst. 1).</li>
<li>Připojení ani uzavření smlouvy podle Portálu veřejné správy nesmí být podmiňováno finančními nebo jinými plněními.</li>
<li>Vlastník ani provozovatel nesmí při uzavírání smluv jednat v rozporu s dobrými mravy, zejména nesmí odběratele diskriminovat (§ 36 odst. 2).</li>
<li>Odběr vody bez písemné smlouvy nebo v rozporu s ní je neoprávněný odběr (§ 10).</li>
</ul>
<p>Při prodeji domu nebo pozemku to vodárně včas oznamte a nechte si k datu předání odečíst vodoměr. Odběratelem se stává nový vlastník a smluvní vztah s ním vodárna upraví podle svých obchodních podmínek.</p>

<h2>Odstávka vody: na jaké oznámení máte nárok</h2>
<p>Podle § 9 zákona platí tyto lhůty:</p>
<table>
<thead><tr><th>Situace</th><th>Oznámení</th><th>Náhradní zásobování</th><th>Kdo nese náklady</th></tr></thead>
<tbody>
<tr><td>Plánované opravy, údržba, revize</td><td>nejméně 15 dnů předem, s dobou trvání</td><td>ano, v mezích technických možností</td><td>provozovatel</td></tr>
<tr><td>Havárie, živelní pohroma, ohrožení zdraví nebo majetku</td><td>bez předchozího upozornění</td><td>ano, v mezích technických možností</td><td>provozovatel</td></tr>
<tr><td>Prodlení s platbou vodného nebo stočného delší než 30 dnů</td><td>nejméně 3 dny předem</td><td>ne</td><td>odběratel</td></tr>
<tr><td>Nevyhovující zařízení odběratele, nepřístupný vodoměr po opakované písemné výzvě, neoprávněné připojení nebo odběr, neodstraněné závady na přípojce</td><td>nejméně 3 dny předem</td><td>ne</td><td>odběratel</td></tr>
</tbody>
</table>
<p>Po havárii nebo plánovaných pracích musí provozovatel <strong>neprodleně odstranit příčinu a bezodkladně obnovit dodávku</strong> (§ 9 odst. 9). Podrobný výklad rozdílu mezi havárií a odstávkou najdete v článku <a href="rada:havarie-vs-odstavka-vody">Havárie vodovodu, nebo plánovaná odstávka?</a></p>
<p>Oznámení dostává odběratel, tedy vlastník domu nebo SVJ. Pokud chcete mít jistotu, že se o odstávce dozvíte i jako nájemník, sledujte web vodárny a obce, nebo si na <a href="/">vypadlo.cz</a> nastavte upozornění e-mailem pro svou adresu. Jde o neoficiální přehled z veřejných dat vodáren; rozhodující je vždy informace provozovatele.</p>

<h2>Náhradní zásobování a platba za vodu z cisterny</h2>
<p>Při havárii a plánované odstávce musí provozovatel zajistit <strong>náhradní zásobování pitnou vodou</strong> v mezích technických možností a místních podmínek (§ 9 odst. 8). Zákon nestanoví, kdy přesně musí cisterna přijet; u krátkých oprav ji vodárny často neposílají.</p>
<p><strong>Za vodu z cisterny při havárii nebo odstávce neplatíte.</strong> Náhradní zásobování je povinnost provozovatele a vodné se účtuje podle vodoměru (§ 16 odst. 1), kterým voda z cisterny neprochází. Náklady na přerušení dodávky nese odběratel jen v případech, kdy ho způsobil sám – neplacením, neoprávněným odběrem, závadou na svém zařízení a podobně (§ 9 odst. 10). Jak s vodou z cisterny zacházet, popisuje článek <a href="rada:cisterna-nahradni-zasobovani">Cisterna s pitnou vodou</a>.</p>

<h2>Náhrada škody za výpadek vody</h2>
<p>Tady je zákon k odběratelům spíš přísný. Podle § 15 odst. 3 vlastník ani provozovatel neodpovídá za ztráty vzniklé nedostatečným tlakem vody při omezení dodávky kvůli poruše na vodovodu, přerušení dodávky elektřiny, nedostatku vody nebo z důvodů podle § 9 odst. 5 a 6. Jiné škody – například způsobené nedbalou prací vodárny na vašem pozemku – se posuzují podle občanského zákoníku a smlouvy. Škodu vždy zdokumentujte (fotografie, datum, čas, svědci) a uplatněte ji písemně u provozovatele.</p>

<h2>Vodoměr: odečty, výměna a přezkoušení</h2>
<ul>
<li>Vodoměr je stanovené měřidlo, jehož údaj je podkladem pro vyúčtování (§ 16 odst. 1). <strong>Vlastníkem vodoměru je vlastník vodovodu</strong>, osazení, údržbu a výměnu provádí provozovatel (§ 16 odst. 2 a 3).</li>
<li>Výměnu vodoměru musí provozovatel oznámit nejméně <strong>15 dnů předem</strong> (§ 16 odst. 3).</li>
<li>Vy musíte umožnit přístup k vodoměru, chránit ho před poškozením (i mrazem) a bez zbytečného odkladu hlásit závady v měření; jakýkoli zásah do vodoměru bez souhlasu provozovatele je nepřípustný (§ 17 odst. 2). Nedostatečná ochrana vodoměru může být posouzena jako neoprávněný odběr (§ 10).</li>
</ul>
<h3>Když máte pochybnost o správnosti vodoměru</h3>
<ol>
<li>Požádejte provozovatele <strong>písemně</strong> o přezkoušení vodoměru. Právo můžete uplatnit nejpozději při jeho výměně.</li>
<li>Provozovatel musí do <strong>30 dnů</strong> od doručení žádosti zajistit přezkoušení u subjektu oprávněného k ověřování měřidel a výsledek vám písemně oznámit (§ 17 odst. 3).</li>
<li>Pokud vodoměr <strong>nevyhovuje</strong>, náklady na výměnu a přezkoušení hradí provozovatel a spotřeba se stanoví náhradním způsobem, obvykle podle stejného období předchozího roku (§ 17 odst. 4).</li>
<li>Pokud vodoměr <strong>vyhovuje</strong>, náklady na výměnu a přezkoušení zaplatíte vy.</li>
</ol>
<p>Kde vodoměr najdete, co vám patří a co vodárně, popisuje článek <a href="rada:hlavni-uzaver-vody-vodomer">Hlavní uzávěr vody, vodoměr a přípojka</a>.</p>

<h2>Na jaké informace máte právo</h2>
<ul>
<li>Vlastník nebo provozovatel musí obci předat pro odběratele aktuální informace mimo jiné o jakosti a tlaku vody, způsobu měření, technických požadavcích na přípojky, způsobu vyúčtování, <strong>reklamačním řádu</strong>, možném přerušení dodávky a <strong>způsobu náhradního zásobování</strong> (§ 36 odst. 3). Obec je zpřístupní veřejnosti.</li>
<li>Provozovatel musí tyto informace a rady pro odběratele zveřejnit na svém webu nebo jiným obvyklým způsobem (§ 36 odst. 9).</li>
<li>Do <strong>30. dubna</strong> každého roku musí vlastník nebo provozovatel zveřejnit porovnání kalkulované ceny vodného a stočného se skutečností za předchozí rok; rozdíl vyšší než 5 % musí zdůvodnit (§ 36 odst. 5).</li>
<li>Nejméně jednou ročně musí odběratele informovat o vodném a stočném, například ve vyúčtování (§ 36 odst. 10).</li>
<li>Na žádost obce předá provozovatel do 30 dnů souhrnné výsledky rozborů jakosti vody za předchozí rok (§ 9 odst. 3).</li>
</ul>

<h2>Reklamace: jak postupovat</h2>
<p>Reklamovat můžete vyúčtování, odečet, jakost vody nebo tlak. Postup stanoví <strong>reklamační řád</strong> provozovatele. Vyhláška č. 428/2001 Sb. v § 36a požaduje, aby informace o reklamačním řádu obsahovaly kde, jakou formou a v jaké lhůtě reklamaci podat, jak se vyřizuje a jak budete informováni; podle § 36b musí faktura na reklamační postup odkazovat.</p>
<ol>
<li><strong>Reklamujte písemně</strong> (e-mailem, dopisem, přes zákaznický portál) a uveďte číslo odběrného místa, popis problému a co požadujete.</li>
<li><strong>Přiložte důkazy</strong> – fotografie vodoměru se stavem a datem, kopii faktury, u jakosti vody vzorek v čisté uzavřené lahvi v lednici a záznam, kdy se problém objevil.</li>
<li><strong>Uschovejte si potvrzení</strong> o podání a lhůty hlídejte.</li>
<li>Pokud provozovatel reklamaci zamítne a nesouhlasíte, obraťte se na dozorové orgány nebo na Českou obchodní inspekci (viz níže).</li>
</ol>

<h2>Kam si stěžovat</h2>
<table>
<thead><tr><th>Problém</th><th>Kam se obrátit</th></tr></thead>
<tbody>
<tr><td>Cokoli – jako první krok</td><td>provozovatel (zákaznická linka, písemná reklamace), případně vlastník vodovodu (často obec)</td></tr>
<tr><td>Provozovatel neoznamuje odstávky, nezajišťuje náhradní zásobování, porušuje zákon</td><td><strong>krajský úřad</strong> – vydává povolení k provozování a projednává přestupky provozovatelů; pokuta může dosáhnout až 1 000 000 Kč (§ 33 a 34)</td></tr>
<tr><td>Rozhodnutí krajského úřadu, celostátní dozor</td><td><strong>Ministerstvo zemědělství</strong> – ústřední orgán pro vodovody a kanalizace, odvolací orgán proti rozhodnutím krajských úřadů (§ 29)</td></tr>
<tr><td>Jakost a zdravotní nezávadnost vody</td><td><strong>krajská hygienická stanice</strong></td></tr>
<tr><td>Spor o vyúčtování, nekalé obchodní praktiky</td><td><strong>Česká obchodní inspekce</strong> – dozor nad ochranou spotřebitele a mimosoudní řešení spotřebitelských sporů</td></tr>
<tr><td>Cena vodného a stočného</td><td>cena je věcně usměrňovaná výměrem Ministerstva financí v Cenovém věstníku; dozor nad cenami podle Portálu veřejné správy vykonává Ministerstvo financí a Specializovaný finanční úřad</td></tr>
<tr><td>Náhrada škody, zásadní spor</td><td>soud</td></tr>
</tbody>
</table>
<h3>Mimosoudní řešení sporu u ČOI</h3>
<p>Česká obchodní inspekce rozhoduje spotřebitelské spory, pro které není příslušný jiný subjekt (u elektřiny a plynu je to Energetický regulační úřad, u vody takový specializovaný subjekt není). Podmínky podle Portálu veřejné správy:</p>
<ul>
<li>návrh může podat spotřebitel – nepodnikající fyzická osoba;</li>
<li>nejdřív musíte zkusit spor vyřešit přímo s dodavatelem a doložit to;</li>
<li>návrh je třeba podat <strong>nejpozději do 1 roku</strong> ode dne, kdy jste právo u dodavatele poprvé uplatnili;</li>
<li>návrh lze podat elektronicky (formulář, datová schránka, e-mail s uznávaným podpisem), poštou nebo osobně.</li>
</ul>
<p>Pozor: pokud je odběratelem SVJ, je spotřebitelem v tomto smyslu sporné postavení; v praxi bývá jednodušší, když spor vede výbor SVJ přímo s provozovatelem nebo přes dozorové orgány.</p>

<h2>Vaše povinnosti jako odběratele</h2>
<ul>
<li>platit vodné a stočné podle smlouvy – při prodlení delším než 30 dnů hrozí přerušení dodávky;</li>
<li>umožnit přístup k vodoměru a přípojce, chránit vodoměr před poškozením a mrazem;</li>
<li>udržovat přípojku a vnitřní vodovod tak, aby nemohlo dojít ke znečištění vody ve vodovodu (§ 3 odst. 4);</li>
<li>odebírat vodu jen k účelům sjednaným ve smlouvě (§ 15 odst. 2);</li>
<li>dodržet podmínky umístění vodoměru stanovené vlastníkem nebo provozovatelem (§ 17 odst. 1);</li>
<li>respektovat případné opatření obecné povahy, kterým vodoprávní úřad při nedostatku vody omezí užívání pitné vody (§ 15 odst. 4), například zákaz zalévání a napouštění bazénů.</li>
</ul>

<h2>Shrnutí</h2>
<ul>
<li>Plánovanou odstávku musí vodárna oznámit nejméně 15 dnů předem, při havárii smí vodu zavřít okamžitě.</li>
<li>Náhradní zásobování je povinnost provozovatele, za vodu z cisterny neplatíte.</li>
<li>Přezkoušení vodoměru musí provozovatel zajistit do 30 dnů od písemné žádosti.</li>
<li>Stížnosti na provozovatele řeší krajský úřad, jakost vody hygiena, spotřebitelské spory ČOI.</li>
</ul>`,
    faq: [
      ["Kolik dní předem musí vodárna oznámit odstávku vody?", "Plánovanou odstávku kvůli opravám nebo údržbě nejméně 15 dnů předem včetně doby trvání prací. Při havárii, živelní pohromě nebo ohrožení zdraví smí dodávku přerušit bez předchozího upozornění."],
      ["Platí se za vodu z cisterny?", "Při havárii nebo plánované odstávce ne. Náhradní zásobování je povinnost provozovatele a vodné se účtuje podle vodoměru. Náklady nese odběratel jen tehdy, když přerušení dodávky zavinil sám."],
      ["Jak reklamovat vodoměr?", "Písemně požádejte provozovatele o přezkoušení. Musí ho zajistit do 30 dnů. Když vodoměr nevyhovuje, náklady platí provozovatel; když vyhovuje, platíte je vy."],
      ["Kam si stěžovat na vodárnu?", "Nejdřív u provozovatele. Porušení zákona o vodovodech a kanalizacích řeší krajský úřad, jakost vody krajská hygienická stanice a spotřebitelské spory Česká obchodní inspekce."],
      ["Je nájemník odběratelem vody?", "Zpravidla ne. Odběratelem je vlastník domu nebo společenství vlastníků, které má smlouvu s vodárnou. Nájemník platí vodu v zálohách a svá práva uplatňuje přes pronajímatele."],
    ],
  },
  en: {
    slug: "water-customer-rights-czech-republic",
    title: "Water customer rights in Czechia: shutoffs and complaints",
    h1: "Water customer rights in the Czech Republic: what the water company must announce and provide, and where to complain",
    desc: "Notice periods for water shutoffs, substitute supply, meter testing, complaints and where to turn: regional authority, public health office, ČOI, ministry.",
    lead: "Drinking water supply in the Czech Republic is governed by the Water Supply and Sewerage Act (No. 274/2001 Sb.) and its implementing Decree No. 428/2001 Sb. Here is what you are entitled to as a customer, what you must do yourself and where to turn when something goes wrong.",
    body: `<h2>Who is who: owner, operator, customer</h2>
<p>Three parties are involved in water supply, and it pays to tell them apart because each has different duties:</p>
<ul>
<li><strong>The owner of the water network</strong> (<em>vlastník vodovodu</em>) – often a municipality, town or association of municipalities, sometimes a private company. The owner owns the network and the water meters and is entitled to payment for water supplied (<em>vodné</em>) and for wastewater collection (<em>stočné</em>).</li>
<li><strong>The operator</strong> (<em>provozovatel</em>) – the water company that runs the network day to day, repairs it, reads meters and issues bills. It needs an operating permit, which under section 6 of the Act is issued by the <strong>regional authority</strong> (<em>krajský úřad</em>). Sometimes the owner and operator are the same company.</li>
<li><strong>The customer</strong> (<em>odběratel</em>) – under section 2(6) of the Act, the owner of the land or building connected to the network. In buildings where flats are individually owned, the customer is the <strong>owners' association</strong> (<em>společenství vlastníků</em>, SVJ).</li>
</ul>
<p>This has a practical consequence: <strong>a tenant, or a flat owner in a building with an SVJ, is usually not the customer</strong>. The building owner or SVJ has the contract with the water company, and you pay for water through your service charge advances according to the building's cost allocation. Most of the rights described below therefore belong to the building owner or SVJ; as a tenant you exercise them through your landlord or building manager.</p>
<p>You also cannot choose your water supplier. The Czech public administration portal states explicitly that customers have no choice of supplier – water is supplied by whoever operates the network in your municipality.</p>

<h2>The water supply contract</h2>
<ul>
<li>The network owner, or an operator it has authorised, <strong>must conclude a written contract</strong> with the customer (section 8(6)).</li>
<li>If a property is lawfully connected, the customer <strong>has a right to a contract</strong> (section 36(1)).</li>
<li>According to the public administration portal, connection and the contract must not be made conditional on payments or other consideration.</li>
<li>The owner and operator must not act contrary to good morals when concluding contracts and in particular must not discriminate against customers (section 36(2)).</li>
<li>Taking water without a written contract, or in breach of it, counts as unauthorised use (section 10).</li>
</ul>
<p>When you sell a house or plot, tell the water company in good time and have the meter read on the handover date. The new owner becomes the customer, and the water company sorts out the contract with them under its terms and conditions.</p>

<h2>Shutoffs: what notice are you entitled to?</h2>
<p>Section 9 of the Act sets the following rules:</p>
<table>
<thead><tr><th>Situation</th><th>Notice</th><th>Substitute supply</th><th>Who bears the costs</th></tr></thead>
<tbody>
<tr><td>Planned repairs, maintenance, inspections</td><td>at least 15 days ahead, with the expected duration</td><td>yes, within technical possibilities</td><td>operator</td></tr>
<tr><td>Burst main, natural disaster, risk to health or property</td><td>no advance warning</td><td>yes, within technical possibilities</td><td>operator</td></tr>
<tr><td>Water or sewage charges more than 30 days overdue</td><td>at least 3 days ahead</td><td>no</td><td>customer</td></tr>
<tr><td>Unsuitable customer installation, meter inaccessible after repeated written requests, unauthorised connection or use, unrepaired defects on the service pipe</td><td>at least 3 days ahead</td><td>no</td><td>customer</td></tr>
</tbody>
</table>
<p>After a burst or planned work, the operator must <strong>remove the cause without delay and restore supply promptly</strong> (section 9(9)). The difference between bursts and planned shutoffs is explained in detail in <a href="rada:havarie-vs-odstavka-vody">Burst water main or planned shutoff?</a></p>
<p>Notice goes to the customer, i.e. the building owner or SVJ. If you want to be sure you hear about a shutoff as a tenant, follow the water company's and municipality's websites, or set up email alerts for your address on <a href="/en/">vypadlo.cz</a>. It is an unofficial overview based on public data from water companies; the operator's information is always what counts.</p>

<h2>Substitute supply and paying for tanker water</h2>
<p>During bursts and planned shutoffs the operator must provide a <strong>substitute drinking water supply</strong> within technical possibilities and local conditions (section 9(8)). The law does not say exactly when a tanker must arrive; for short repairs water companies often do not send one.</p>
<p><strong>You do not pay for tanker water during a burst or shutoff.</strong> Substitute supply is the operator's duty, and the water charge is billed by the meter (section 16(1)), which tanker water does not pass through. The customer bears the costs of an interruption only where they caused it – by not paying, unauthorised use, a defect in their own installation and so on (section 9(10)). How to handle tanker water is covered in <a href="rada:cisterna-nahradni-zasobovani">Drinking water tankers</a>.</p>

<h2>Compensation for a water outage</h2>
<p>Here the law is rather strict towards customers. Under section 15(3) neither the owner nor the operator is liable for losses caused by insufficient water pressure when supply is restricted because of a network failure, a power cut, a water shortage or the reasons in section 9(5) and (6). Other damage – for example caused by careless work by the water company on your land – is assessed under the Civil Code and the contract. Always document damage (photos, date, time, witnesses) and claim it in writing from the operator.</p>

<h2>Water meter: readings, replacement and testing</h2>
<ul>
<li>The water meter is a legally controlled measuring instrument whose reading is the basis for billing (section 16(1)). <strong>The meter belongs to the owner of the network</strong>; the operator installs, maintains and replaces it (section 16(2) and (3)).</li>
<li>The operator must announce a meter replacement at least <strong>15 days in advance</strong> (section 16(3)).</li>
<li>You must allow access to the meter, protect it from damage (including frost) and report measurement faults without undue delay; any interference with the meter without the operator's consent is prohibited (section 17(2)). Failing to protect the meter adequately can be treated as unauthorised use (section 10).</li>
</ul>
<h3>If you doubt the meter is accurate</h3>
<ol>
<li>Ask the operator <strong>in writing</strong> to have the meter tested. You can do so at the latest when it is replaced.</li>
<li>The operator must arrange testing by an authorised verification body within <strong>30 days</strong> of receiving your request and tell you the result in writing (section 17(3)).</li>
<li>If the meter <strong>fails</strong>, the operator pays for its replacement and testing, and consumption is estimated by a substitute method, usually from the same period of the previous year (section 17(4)).</li>
<li>If the meter <strong>passes</strong>, you pay for the replacement and testing.</li>
</ol>
<p>Where to find the meter and what belongs to you and what to the water company is covered in <a href="rada:hlavni-uzaver-vody-vodomer">Main stop valve, water meter and service pipe</a>.</p>

<h2>What information are you entitled to?</h2>
<ul>
<li>The owner or operator must give the municipality up-to-date information for customers on, among other things, water quality and pressure, metering, technical requirements for connections, billing, the <strong>complaints procedure</strong> (<em>reklamační řád</em>), possible interruptions and <strong>how substitute supply works</strong> (section 36(3)). The municipality makes it available to the public.</li>
<li>The operator must publish this information and advice for customers on its website or in another customary way (section 36(9)).</li>
<li>By <strong>30 April</strong> each year, the owner or operator must publish a comparison of the calculated water and sewage price with actual results for the previous year; differences of more than 5% must be justified (section 36(5)).</li>
<li>At least once a year it must inform customers about water and sewage charges, for example in the bill (section 36(10)).</li>
<li>At the municipality's request, the operator must provide a summary of water quality results for the previous year within 30 days (section 9(3)).</li>
</ul>

<h2>Complaints: how to proceed</h2>
<p>You can complain about a bill, a meter reading, water quality or pressure. The procedure is set by the operator's <strong>complaints rules</strong>. Section 36a of Decree No. 428/2001 Sb. requires the published information to state where, in what form and within what time limit a complaint is made, how it is handled and how you will be informed; under section 36b the invoice must refer to the complaints procedure.</p>
<ol>
<li><strong>Complain in writing</strong> (email, letter, customer portal), giving your supply point number, a description of the problem and what you are asking for.</li>
<li><strong>Attach evidence</strong> – photos of the meter showing the reading and date, a copy of the bill, and for water quality a sample in a clean sealed bottle kept in the fridge, plus a note of when the problem occurred.</li>
<li><strong>Keep proof</strong> that you submitted the complaint and keep track of deadlines.</li>
<li>If the operator rejects the complaint and you disagree, turn to the supervisory authorities or the Czech Trade Inspection Authority (see below).</li>
</ol>

<h2>Where to complain</h2>
<table>
<thead><tr><th>Problem</th><th>Where to turn</th></tr></thead>
<tbody>
<tr><td>Anything – first step</td><td>the operator (customer line, written complaint), or the network owner (often the municipality)</td></tr>
<tr><td>The operator does not announce shutoffs, provides no substitute supply, breaks the law</td><td><strong>regional authority</strong> (<em>krajský úřad</em>) – issues operating permits and deals with operators' offences; fines can reach CZK 1,000,000 (sections 33 and 34)</td></tr>
<tr><td>Decisions of the regional authority, national oversight</td><td><strong>Ministry of Agriculture</strong> (<em>Ministerstvo zemědělství</em>) – the central authority for water supply and sewerage and the appeal body against regional authority decisions (section 29)</td></tr>
<tr><td>Water quality and safety</td><td><strong>regional public health authority</strong> (<em>krajská hygienická stanice</em>)</td></tr>
<tr><td>Billing disputes, unfair commercial practices</td><td><strong>Czech Trade Inspection Authority</strong> (<em>Česká obchodní inspekce</em>, ČOI) – consumer protection supervision and out-of-court resolution of consumer disputes</td></tr>
<tr><td>Water and sewage prices</td><td>prices are regulated by a Ministry of Finance decision published in the Price Bulletin (<em>Cenový věstník</em>); according to the public administration portal, price supervision lies with the Ministry of Finance and the Specialised Tax Office (<em>Specializovaný finanční úřad</em>)</td></tr>
<tr><td>Compensation, major disputes</td><td>the courts</td></tr>
</tbody>
</table>
<h3>Out-of-court dispute resolution with ČOI</h3>
<p>ČOI decides consumer disputes for which no other body is competent (for electricity and gas this is the Energy Regulatory Office, ERÚ; there is no such specialised body for water). According to the public administration portal:</p>
<ul>
<li>the application can be made by a consumer – a private individual not acting in business;</li>
<li>you must first try to resolve the dispute directly with the supplier and be able to prove it;</li>
<li>the application must be filed <strong>within 1 year</strong> of the date you first raised the claim with the supplier;</li>
<li>it can be submitted electronically (online form, data box, email with a recognised electronic signature), by post or in person.</li>
</ul>
<p>Note: where the customer is an owners' association, whether it counts as a consumer is debatable; in practice it is often simpler for the SVJ committee to pursue the dispute directly with the operator or through the supervisory authorities.</p>

<h2>Your obligations as a customer</h2>
<ul>
<li>pay water and sewage charges under the contract – if you are more than 30 days late, supply may be cut;</li>
<li>allow access to the meter and service pipe, and protect the meter from damage and frost;</li>
<li>keep the service pipe and internal plumbing in a state that cannot contaminate the public water supply (section 3(4));</li>
<li>use water only for the purposes agreed in the contract (section 15(2));</li>
<li>follow the meter location requirements set by the owner or operator (section 17(1));</li>
<li>respect any general measure by which the water authority restricts drinking water use during a shortage (section 15(4)), such as a ban on watering gardens or filling pools.</li>
</ul>

<h2>In brief</h2>
<ul>
<li>A planned shutoff must be announced at least 15 days in advance; in an emergency the water can be cut immediately.</li>
<li>Substitute supply is the operator's duty, and you do not pay for tanker water.</li>
<li>The operator must arrange meter testing within 30 days of a written request.</li>
<li>Complaints about the operator go to the regional authority, water quality to the public health authority, consumer disputes to ČOI.</li>
</ul>`,
    faq: [
      ["How many days' notice must a Czech water company give before a shutoff?", "At least 15 days for a planned shutoff for repairs or maintenance, including the expected duration. In an emergency, natural disaster or threat to health it may cut supply without warning."],
      ["Do I pay for water from a tanker?", "Not during a burst or planned shutoff. Substitute supply is the operator's duty and the water charge is billed by the meter. The customer pays costs only if they caused the interruption."],
      ["How do I dispute a water meter reading?", "Ask the operator in writing to test the meter. It must arrange testing within 30 days. If the meter fails, the operator pays the costs; if it passes, you pay them."],
      ["Where can I complain about a water company in the Czech Republic?", "First to the operator. Breaches of the Water Supply and Sewerage Act are handled by the regional authority, water quality by the regional public health authority and consumer disputes by the Czech Trade Inspection Authority."],
      ["Is a tenant the water customer?", "Usually not. The customer is the building owner or owners' association with the contract. Tenants pay for water through service charges and exercise their rights through the landlord."],
    ],
  },
};
