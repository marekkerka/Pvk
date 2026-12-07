// Rada: vichřice, námraza, sníh – proč po kalamitě vypadne proud a obnova trvá dny – zdroje ověřeny 7. 12. 2026
export default {
  id: "kalamita-obnova-dodavky",
  category: "elektrina",
  sources: [
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 25 práva a povinnosti distributora, § 46 ochranná pásma)", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "ČEZ – Rok od ničivého orkánu Herwart (2018)", url: "https://www.cez.cz/nextcez/cs/pro-media/tiskove-zpravy/rok-od-niciveho-orkanu-herwart-43633" },
    { name: "ČEZ – Orkán Sabine: 306 tisíc odběratelů bez elektřiny, 2755 poruch (2020)", url: "https://www.cez.cz/cs/pro-media/tiskove-zpravy/orkan-sabine-306-tisic-odberatelu-bez-elektriny-2755-poruch-skody-za-25-milionu-korun-1-81049" },
    { name: "ČEZ Distribuce – obnova dodávek na Moravě po povodních (18. 9. 2024)", url: "https://www.cez.cz/cs/pro-media/tiskove-zpravy/cez-distribuce-napina-sily-na-morave-chce-obnovit-dodavky-elektriny-v-co-nejkratsim-case-199920" },
    { name: "ČEZ – Bezpečnost a první pomoc při zásahu elektrickým proudem", url: "https://www.cez.cz/cs/clanky/bezpecnost-a-prvni-pomoc-pri-zasahu-elektrickym-proudem-163506" },
    { name: "HZS ČR – Bojový řád jednotek PO, metodický list N14 Nebezpečí úrazu elektrickým proudem", url: "https://archiv.hzscr.gov.cz/soubor/ml-n14-pdf.aspx" },
    { name: "HZS JMK, Portál krizového řízení – výstrahy SIVS ČHMÚ a stupně nebezpečí", url: "https://www.krizport.cz/pdf-generator/777/single" },
  ],
  cs: {
    slug: "kalamita-vypadek-proudu-obnova-dodavky",
    title: "Kalamita a výpadek proudu: proč obnova trvá i několik dní",
    h1: "Vichřice, námraza, sníh: proč po kalamitě vypadne proud v desítkách obcí a obnova trvá i dny",
    desc: "Jak distributor po vichřici obnovuje dodávku, proč se čeká i dny, co hlásit a co ne, proč se nepřibližovat ke spadlému vedení a kdo musí kácet stromy u drátů.",
    lead: "Po silné vichřici nebo námraze bývají bez proudu statisíce odběrných míst. Většinu distributor připojí během hodin, ale poslední obce a samoty se dočkají i za několik dní. Vysvětlujeme proč, jak obnova probíhá a jak se zachovat bezpečně.",
    body: `<p>Rozsáhlé výpadky elektřiny v Česku nezpůsobuje nejčastěji selhání elektráren, ale počasí. Silný vítr, mokrý sníh, námraza a ledovka poškozují venkovní vedení, která vedou krajinou, lesy a alejemi. Následující přehled vychází z toho, jak kalamity popisují samotní distributoři a jak povinnosti nastavuje energetický zákon.</p>

<h2>Proč po vichřici vypadne proud v tolika obcích najednou</h2>
<p>Elektřina k vám jde přes několik napěťových úrovní: z přenosové soustavy (velmi vysoké napětí) přes rozvodny na <strong>vysoké napětí (vn, typicky 22 kV)</strong> a z trafostanic na <strong>nízké napětí (nn, 400/230 V)</strong> do domů. Podrobněji to vysvětluje článek <a href="rada:jak-k-vam-jde-elektrina">Jak k vám jde elektřina</a>.</p>
<p>Klíčové je, že jedno vedení vn napájí mnoho trafostanic a s nimi celé vesnice. Když na něj spadne strom, ochrana v rozvodně vedení vypne – a bez proudu jsou najednou všechny obce na tomto vývodu. Při vichřici takových poruch vznikají stovky během několika hodin.</p>
<p>Distributoři uvádějí, že nejčastější příčinou škod jsou <strong>padající stromy a větve</strong>. Po orkánu Herwart (29. 10. 2017) ČEZ Distribuce popsala, že pády stromů přetrhaly vodiče a vyvrátily nebo zlomily sloupy, poškozeny byly i konzoly, izolátory a trafostanice. Roli hrála i podmáčená půda, ve které stromy snáz padají. U orkánu Sabine (10. 2. 2020) firma kromě stromů zmínila poškozené izolátory a zlomené nebo stržené sloupy na všech napěťových hladinách.</p>
<p><strong>Námraza a mokrý sníh</strong> působí jinak: vrstva ledu nebo sněhu na vodičích a větvích mnohonásobně zvýší jejich hmotnost. Větve se lámou do vedení, vodiče se prověšují, dotýkají se a praskají, v horších případech se lámou sloupy. Takové škody bývají rozptýlené po velkém území a jejich hledání je pomalé.</p>

<h2>Jak velké kalamity bývají: příklady z ČEZ Distribuce</h2>
<table>
<thead><tr><th>Událost</th><th>Bez proudu (maximum)</th><th>Poruchy</th><th>Poznámka</th></tr></thead>
<tbody>
<tr><td>Orkán Herwart, 29. 10. 2017</td><td>628 tisíc odběrných míst</td><td>3 571 (6 vvn, 1 121 vn, 2 444 nn)</td><td>kalamitní stav v 8 krajích trval 62,5 hodiny; půl milionu odběratelů připojeno do 18 hodin</td></tr>
<tr><td>Orkán Sabine, 10. 2. 2020</td><td>306 tisíc odběratelů</td><td>2 755 (3 vvn, 869 vn, 1 742 nn)</td><td>kalamitní stav v 7 krajích, ve 23 h ještě asi 25 tisíc bez proudu</td></tr>
<tr><td>Povodně, září 2024</td><td>216 tisíc domácností</td><td>240 poruch na vn v nejhorší chvíli</td><td>zaplavená zařízení šlo zapnout až po opravě či výměně</td></tr>
</tbody>
</table>
<p>Z čísel je vidět typický průběh: většina odběratelů je zpět během prvního dne, ale posledních několik procent čeká výrazně déle. Po Herwartovi bylo v pondělí v 6 hodin ráno, tedy zhruba den po orkánu, stále bez proudu asi 120 tisíc odběratelů.</p>

<h2>Proč obnova trvá hodiny až dny</h2>
<ol>
<li><strong>Nejdřív se obnovuje vn.</strong> Dispečink se snaží co nejrychleji vrátit do provozu vedení vysokého napětí, protože jedna oprava tam připojí tisíce lidí. Část odběratelů lze připojit i dálkovým přepnutím na jiné vedení (tzv. zkruhování), pokud je k dispozici.</li>
<li><strong>Poruchy se musí najít.</strong> Vedení vede často lesem a polem. Technici musí trasu projít nebo projet, a to i v noci, v dešti a se spadlými stromy přes cesty.</li>
<li><strong>Bezpečnost má přednost.</strong> Do vedení, na kterém leží strom, nelze pustit proud. Opravu musí často předcházet odklizení stromů, někdy ve spolupráci s hasiči.</li>
<li><strong>Kapacita čet je omezená.</strong> Při Herwartovi se na odstraňování následků podílela zhruba tisícovka pracovníků v terénu, na dispečinku a call centru, při Sabine asi 500. Přesto stovky poruch nejde opravit najednou.</li>
<li><strong>Nakonec přicházejí na řadu nn a jednotlivé domy.</strong> Když už je vn v pořádku, mohou zůstat poškozená vedení nn v obci, přípojky nebo pojistky. Tyto jednotlivé poruchy se často objeví až po obnovení vn – proto se i po hlášení „obec připojena“ vyplatí poruchu u svého domu nahlásit.</li>
<li><strong>Zničená zařízení se musí vyměnit.</strong> Zlomený sloup nebo zaplavená trafostanice se nedá jen zapnout. Po povodních v roce 2024 ČEZ Distribuce uvedla, že u zaplavených objektů obnoví dodávku jen tam, kde je to technicky možné a bezpečné, jinak až po opravě či výměně zařízení.</li>
</ol>
<p>Distributor při velkém rozsahu škod vyhlašuje <strong>kalamitní stav</strong> – interní režim, kdy posiluje dispečink, call centrum a čety a zve externí dodavatele. Do postižených míst může nasadit i <strong>mobilní záložní zdroje (agregáty)</strong>; jejich počet je ale omezený. Při povodních 2024 ČEZ Distribuce uvedla, že v Jeseníku bude záložní zdroje ve spolupráci s hasiči nasazovat podle priorit, které určí starosta.</p>

<h2>Spadlé vedení: nepřibližovat se, nesahat, volat</h2>
<p>Spadlý nebo přetržený vodič může být pod napětím, i když se zdá, že „nejde proud“ – vedení se může znovu zapnout automaticky nebo z dispečinku. ČEZ upozorňuje: spadlý vodič se nikdy nedotýkejte a místo urychleně opusťte.</p>
<ul>
<li><strong>Držte velký odstup.</strong> Kolem vodiče ležícího na zemi vzniká tzv. krokové napětí: mezi dvěma body na zemi je rozdíl napětí a při rozkročení jím může projít proud. Hasičský bojový řád počítá s krokovým napětím <strong>až do 20 metrů</strong> od spadlých vodičů, zvlášť u vysokého a velmi vysokého napětí. Držte se proto aspoň 20 metrů daleko a odveďte i děti a psy.</li>
<li><strong>Když jste blízko, odcházejte drobnými krůčky</strong> s nohama u sebe nebo poskoky snožmo – nikdy dlouhými kroky.</li>
<li><strong>Nesahejte</strong> na vodič ani na nic, co se ho dotýká (strom, plot, auto, kovové předměty), ani klackem, který považujete za nevodivý.</li>
<li><strong>Nahlaste to hned distributorovi</strong>: ČEZ Distribuce <strong>800 850 860</strong>, EG.D <strong>800 22 55 77</strong>, PREdistribuce <strong>800 823 823</strong>. Pokud vedení leží na silnici, hoří, nebo je někdo zraněný, volejte <strong>112</strong>.</li>
<li><strong>Pokud na auto spadl vodič</strong>, zůstaňte uvnitř a nechte si poradit od záchranářů. Z vozu vystupujte jen v případě požáru – výskokem snožmo, bez současného dotyku auta a země.</li>
<li><strong>Při úrazu elektřinou</strong> se zraněného nedotýkejte, dokud není vypnutý proud. Volejte 155 nebo 112 – vyšetření lékařem je nutné, i když zraněný dýchá a mluví.</li>
</ul>

<h2>Co hlásit a co ne</h2>
<p><strong>Hlaste:</strong></p>
<ul>
<li>spadlé nebo nízko visící vodiče, strom opřený o vedení, zlomený nebo nakloněný sloup, jiskření, hořící zařízení;</li>
<li>výpadek u vás, pokud ho distributor neeviduje (zkontrolujte jeho mapu poruch nebo web) – zvlášť když okolní domy už proud mají;</li>
<li>poškozenou přípojku nebo skříň na domě.</li>
</ul>
<p><strong>Nehlaste opakovaně:</strong> výpadek, který distributor už eviduje a ukazuje na mapě. Při kalamitě volají desetitisíce lidí – po Sabine call centrum ČEZ za tři dny vyřídilo přes 30 tisíc hovorů. Každé zbytečné volání zdrží někoho, kdo hlásí nebezpečí. ČEZ Distribuce nabízí pro hlášení a sledování web bezstavy.cz a aplikaci PROUD; ostatní distributoři mají vlastní mapy a aplikace. Neoficiální souhrn hlášených výpadků najdete také na stránce <a href="/vypadky-proudu">výpadky proudu</a>.</p>
<p>Než zavoláte, ověřte, že problém není ve vašem domě: podívejte se na hlavní jistič a chránič a zeptejte se sousedů. Postup najdete v návodu <a href="/nejde-proud-co-delat">Nejde proud – co dělat</a>.</p>

<h2>Stromy u vedení a ochranné pásmo: co musí vlastník pozemku</h2>
<p>Energetický zákon (§ 46) chrání venkovní vedení <strong>ochranným pásmem</strong> – prostorem po obou stranách vedení měřeným od krajního vodiče. U vedení postavených podle současné úpravy činí:</p>
<table>
<thead><tr><th>Vedení</th><th>Šířka ochranného pásma od krajního vodiče na každou stranu</th></tr></thead>
<tbody>
<tr><td>nad 1 kV do 35 kV, vodiče bez izolace (běžné vn 22 kV)</td><td>7 m</td></tr>
<tr><td>nad 1 kV do 35 kV, vodiče se základní izolací</td><td>2 m</td></tr>
<tr><td>nad 1 kV do 35 kV, závěsné kabelové vedení</td><td>1 m</td></tr>
<tr><td>nad 35 kV do 110 kV, bez izolace / se základní izolací</td><td>12 m / 5 m</td></tr>
<tr><td>nad 110 kV do 220 kV</td><td>15 m</td></tr>
<tr><td>nad 220 kV do 400 kV</td><td>20 m</td></tr>
<tr><td>nad 400 kV</td><td>30 m</td></tr>
</tbody>
</table>
<p>U starších vedení mohou platit šířky podle předpisů účinných v době jejich výstavby. Přesné podmínky pro konkrétní vedení vám sdělí distributor.</p>
<p>Co z toho plyne pro vlastníky pozemků:</p>
<ul>
<li>V ochranném pásmu nadzemního vedení je podle § 46 odst. 9 <strong>zakázáno nechávat růst porosty nad výšku 3 m</strong> a vysazovat chmelnice.</li>
<li>Bez souhlasu vlastníka vedení se v ochranném pásmu nesmí stavět, skladovat hořlaviny ani provádět činnosti ohrožující bezpečnost provozu.</li>
<li>Distributor má podle § 25 odst. 3 písm. g) právo <strong>odstraňovat a oklešťovat stromy a jiné porosty</strong>, které ohrožují bezpečný a spolehlivý provoz zařízení, pokud to po předchozím upozornění a stanovení rozsahu neudělal sám vlastník či uživatel pozemku. Po zásahu musí na svůj náklad zlikvidovat klest a zbytky po těžbě.</li>
<li>V lesních průsecích udržuje distributor na vlastní náklad volný pruh (4 m po jedné straně základů podpěrných bodů u vybraných typů vedení).</li>
</ul>
<p>Pokud vám roste strom do drátů nebo hrozí pádem na vedení, nekácejte ho sami v blízkosti vodičů – je to životu nebezpečné. Kontaktujte distributora, který zajistí vypnutí vedení nebo zásah odborné firmy. Výzvy distributora k ořezu neberte na lehkou váhu: prořezaná trasa je nejlevnější prevence výpadků.</p>

<h2>Sledujte výstrahy ČHMÚ</h2>
<p>Český hydrometeorologický ústav vydává v rámci Systému integrované výstražné služby (SIVS) výstrahy na silný vítr, sněhové jazyky, námrazu, ledovku, přívalové srážky a další jevy. Každá výstraha má jeden ze tří stupňů nebezpečí:</p>
<ul>
<li><strong>Nízký (žlutá)</strong> – potenciální nebezpečí, neočekává se neobvyklý jev; věnujte pozornost počasí.</li>
<li><strong>Vysoký (oranžová)</strong> – předpovídán nebo pozorován nebezpečný jev; lze očekávat materiální škody na větším území.</li>
<li><strong>Extrémní (červená)</strong> – výjimečně intenzivní jev; značné škody na velkém území, ohrožení životů.</li>
</ul>
<p>Při oranžové nebo červené výstraze na vítr či námrazu počítejte s možným výpadkem proudu a připravte se: nabijte telefony a powerbanky, připravte svítilny a rádio na baterie, natočte vodu (pokud máte domácí čerpadlo), naplánujte, jak budete topit bez elektřiny, a zkontrolujte, zda nikdo z blízkých nepotřebuje pro zdraví elektřinu. Podrobně v článku <a href="rada:pripravenost-na-blackout">Jak se připravit na blackout</a>.</p>

<h2>Dostanu náhradu, když výpadek trval dlouho?</h2>
<p>Energetický zákon v § 25 odst. 7 vylučuje náhradu škody za přerušení dodávky při poruchách a jejich odstraňování, s výjimkou případů, kdy poruchu prokazatelně zavinil distributor. Za překročení stanovených standardů kvality (např. doby obnovení) ale může vzniknout nárok na kompenzaci podle vyhlášky o kvalitě dodávek; pravidla a výjimky pro kalamity rozebírá článek <a href="rada:nahrada-za-vypadek-elektriny">Náhrada za výpadek elektřiny</a>.</p>`,
    faq: [
      ["Proč po vichřici trvá obnova dodávky elektřiny tak dlouho?", "Jedna porucha na vedení vysokého napětí odpojí celé obce a při kalamitě jich vznikají stovky. Technici je musí najít, odklidit stromy a vyměnit zničené sloupy, a nakonec opravit jednotlivá vedení nízkého napětí a přípojky."],
      ["Jak daleko se držet od spadlého elektrického vedení?", "Nepřibližujte se a ničeho se nedotýkejte. Hasičská metodika počítá s krokovým napětím až do 20 metrů od spadlých vodičů, proto se držte aspoň tak daleko, odcházejte drobnými krůčky a volejte distributora nebo 112."],
      ["Komu nahlásit spadlé vedení nebo strom na drátech?", "Poruchové lince distributora: ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 800 823 823. Pokud hrozí bezprostřední nebezpečí nebo je někdo zraněný, volejte 112."],
      ["Musím ořezat stromy pod elektrickým vedením na svém pozemku?", "V ochranném pásmu nadzemního vedení zákon zakazuje nechávat růst porosty nad 3 metry. Pokud vlastník po upozornění porost neodstraní, může to udělat distributor, který pak na svůj náklad zlikviduje klest."],
      ["Jak široké je ochranné pásmo vedení 22 kV?", "U vedení nad 1 kV do 35 kV s neizolovanými vodiči je to podle současného energetického zákona 7 metrů od krajního vodiče na každou stranu. U starších vedení mohou platit šířky podle dřívějších předpisů."],
    ],
  },
  en: {
    slug: "storm-power-outage-restoration",
    title: "Storm power cuts: why restoring supply can take days",
    h1: "Windstorms, ice and snow: why a storm cuts power to dozens of villages and restoration can take days",
    desc: "How the distributor restores power after a storm, why it can take days, what to report, why to avoid fallen lines and who must clear trees near the wires.",
    lead: "After a severe windstorm or icing, hundreds of thousands of supply points can lose power. The distributor reconnects most within hours, but the last villages and isolated homes may wait several days. Here is why, how restoration works and how to stay safe.",
    body: `<p>Widespread power cuts in the Czech Republic are most often caused not by power station failures but by the weather. Strong winds, wet snow, rime ice and freezing rain damage overhead lines running through countryside, forests and tree-lined roads. This overview is based on how the distribution system operators themselves describe these events and on the duties set by the Czech Energy Act (energetický zákon).</p>

<h2>Why a storm cuts power to so many villages at once</h2>
<p>Electricity reaches you through several voltage levels: from the transmission system (extra-high voltage) via substations to the <strong>high-voltage distribution network (vn, typically 22 kV)</strong>, and from transformer stations to <strong>low voltage (nn, 400/230 V)</strong> in homes. This is explained in more detail in <a href="rada:jak-k-vam-jde-elektrina">How electricity reaches you</a>.</p>
<p>The key point is that one 22 kV line feeds many transformer stations, and with them whole villages. When a tree falls on it, the protection at the substation trips the line – and every village on that feeder loses power at once. In a windstorm, hundreds of such faults can appear within a few hours.</p>
<p>The distributors say the most common cause of damage is <strong>falling trees and branches</strong>. After the Herwart storm (29 October 2017), ČEZ Distribuce (the distribution system operator for most of Bohemia and North Moravia) described how falling trees snapped conductors and toppled or broke poles, and also damaged crossarms, insulators and transformer stations. Waterlogged soil, in which trees fall more easily, played a part. For the Sabine storm (10 February 2020) the company mentioned, besides trees, damaged insulators and broken or torn-down poles at all voltage levels.</p>
<p><strong>Rime ice and wet snow</strong> work differently: a layer of ice or snow on conductors and branches multiplies their weight. Branches break onto the lines, conductors sag, touch each other and snap, and in worse cases poles break. Such damage tends to be scattered over a large area and is slow to locate.</p>

<h2>How big storms get: examples from ČEZ Distribuce</h2>
<table>
<thead><tr><th>Event</th><th>Without power (peak)</th><th>Faults</th><th>Note</th></tr></thead>
<tbody>
<tr><td>Storm Herwart, 29 Oct 2017</td><td>628,000 supply points</td><td>3,571 (6 extra-high, 1,121 high, 2,444 low voltage)</td><td>emergency mode in 8 regions lasted 62.5 hours; half a million customers reconnected within 18 hours</td></tr>
<tr><td>Storm Sabine, 10 Feb 2020</td><td>306,000 customers</td><td>2,755 (3 extra-high, 869 high, 1,742 low voltage)</td><td>emergency mode in 7 regions; about 25,000 still without power at 11 pm</td></tr>
<tr><td>Floods, September 2024</td><td>216,000 households</td><td>240 high-voltage faults at the worst point</td><td>flooded equipment could only be switched on after repair or replacement</td></tr>
</tbody>
</table>
<p>The figures show the typical pattern: most customers are back within the first day, but the last few per cent wait considerably longer. After Herwart, at 6 am on the Monday – roughly a day after the storm – about 120,000 customers were still without power.</p>

<h2>Why restoration takes hours or even days</h2>
<ol>
<li><strong>High voltage comes first.</strong> The control centre tries to bring the 22 kV lines back as fast as possible, because one repair there reconnects thousands of people. Some customers can also be reconnected by remotely switching them to another line, where an alternative feed exists.</li>
<li><strong>Faults have to be found.</strong> Lines often run through woods and fields. Crews have to walk or drive the route, at night, in the rain and with fallen trees across the roads.</li>
<li><strong>Safety comes first.</strong> Power cannot be switched back onto a line with a tree lying on it. Repairs often have to wait until trees are cleared, sometimes together with the fire brigade.</li>
<li><strong>Crew capacity is limited.</strong> Around a thousand staff in the field, the control centre and the call centre dealt with Herwart, and about 500 with Sabine. Even so, hundreds of faults cannot all be repaired at once.</li>
<li><strong>Low-voltage lines and individual homes come last.</strong> Once the high-voltage network is fixed, damaged low-voltage lines in a village, service cables or fuses may remain. These individual faults often show up only after the high voltage is restored – so even after a "village reconnected" message, it is worth reporting a fault at your own house.</li>
<li><strong>Destroyed equipment has to be replaced.</strong> A broken pole or a flooded transformer station cannot simply be switched back on. After the 2024 floods, ČEZ Distribuce said it would restore supply to flooded buildings only where technically possible and safe, otherwise only after equipment had been repaired or replaced.</li>
</ol>
<p>When damage is extensive, the distributor declares a <strong>kalamitní stav</strong> (emergency mode) – an internal regime in which it reinforces the control centre, call centre and crews and brings in external contractors. It can also deploy <strong>mobile backup generators</strong> to affected places, though their number is limited. During the 2024 floods ČEZ Distribuce said that in Jeseník it would deploy backup generators with the fire brigade according to priorities set by the mayor.</p>

<h2>Fallen power lines: keep away, do not touch, call</h2>
<p>A fallen or snapped conductor may be live even if "the power seems to be off" – the line can be re-energised automatically or from the control centre. ČEZ warns: never touch a fallen conductor and leave the area quickly.</p>
<ul>
<li><strong>Keep well back.</strong> Around a conductor lying on the ground, so-called step voltage arises: there is a voltage difference between two points on the ground, and with your feet apart current can flow through your body. The fire brigade's operational manual assumes step voltage <strong>up to 20 metres</strong> from fallen conductors, especially on high and extra-high voltage lines. Stay at least 20 metres away and keep children and dogs back too.</li>
<li><strong>If you are close, move away with tiny shuffling steps</strong>, feet together, or with two-footed hops – never with long strides.</li>
<li><strong>Do not touch</strong> the conductor or anything in contact with it (a tree, fence, car, metal objects), not even with a stick you believe to be non-conductive.</li>
<li><strong>Report it to the distributor at once</strong>: ČEZ Distribuce <strong>800 850 860</strong>, EG.D <strong>800 22 55 77</strong>, PREdistribuce <strong>800 823 823</strong> (Prague). If the line is lying across a road, is burning, or someone is injured, call <strong>112</strong>.</li>
<li><strong>If a line falls on your car</strong>, stay inside and follow the advice of the emergency services. Get out only if the car is on fire – by jumping clear with your feet together, without touching the car and the ground at the same time.</li>
<li><strong>In an electrical injury</strong>, do not touch the casualty until the power is off. Call 155 or 112 – a medical check is needed even if the person is breathing and talking.</li>
</ul>

<h2>What to report and what not to</h2>
<p><strong>Do report:</strong></p>
<ul>
<li>fallen or low-hanging conductors, a tree leaning on a line, a broken or leaning pole, sparking, equipment on fire;</li>
<li>an outage at your place if the distributor has not registered it (check its fault map or website) – especially when neighbouring houses already have power;</li>
<li>a damaged service cable or meter box on your house.</li>
</ul>
<p><strong>Do not report again and again</strong> an outage that the distributor already shows on its map. During a storm tens of thousands of people call – after Sabine the ČEZ call centre handled over 30,000 calls in three days. Every unnecessary call delays someone reporting a danger. ČEZ Distribuce offers the bezstavy.cz website and the PROUD app for reporting and following outages; the other distributors have their own maps and apps. An unofficial overview of reported outages is also on the <a href="/en/power-outages">power outages</a> page.</p>
<p>Before you call, check the problem is not inside your home: look at the main circuit breaker and residual current device, and ask the neighbours. The steps are in <a href="/en/power-outage-what-to-do">Power outage – what to do</a>.</p>

<h2>Trees near lines and the protection zone: what landowners must do</h2>
<p>The Energy Act (Section 46) protects overhead lines with a <strong>protection zone</strong> (ochranné pásmo) – a strip on both sides of the line measured from the outermost conductor. For lines built under the current rules it is:</p>
<table>
<thead><tr><th>Line</th><th>Width of the protection zone from the outermost conductor on each side</th></tr></thead>
<tbody>
<tr><td>over 1 kV up to 35 kV, bare conductors (typical 22 kV line)</td><td>7 m</td></tr>
<tr><td>over 1 kV up to 35 kV, conductors with basic insulation</td><td>2 m</td></tr>
<tr><td>over 1 kV up to 35 kV, aerial bundled cable</td><td>1 m</td></tr>
<tr><td>over 35 kV up to 110 kV, bare / basic insulation</td><td>12 m / 5 m</td></tr>
<tr><td>over 110 kV up to 220 kV</td><td>15 m</td></tr>
<tr><td>over 220 kV up to 400 kV</td><td>20 m</td></tr>
<tr><td>over 400 kV</td><td>30 m</td></tr>
</tbody>
</table>
<p>For older lines, the widths set by the rules in force when they were built may apply. The distributor can tell you the exact conditions for a particular line.</p>
<p>What this means for landowners:</p>
<ul>
<li>Under Section 46(9), within the protection zone of an overhead line it is <strong>forbidden to let vegetation grow above 3 m</strong> or to plant hop gardens.</li>
<li>Without the line owner's consent you may not build, store flammable materials, or carry out activities that endanger safe operation within the zone.</li>
<li>Under Section 25(3)(g), the distributor has the right to <strong>remove and cut back trees and other vegetation</strong> that endanger the safe and reliable operation of its equipment, if the owner or user of the land has not done so after prior notice and a definition of the extent. Afterwards it must dispose of the branches and felling residue at its own cost.</li>
<li>In forest rides, the distributor maintains a clear strip at its own cost (4 m on one side of the pole foundations for certain types of line).</li>
</ul>
<p>If a tree is growing into the wires or threatens to fall on a line, do not fell it yourself near the conductors – that is life-threatening. Contact the distributor, who will arrange for the line to be switched off or for a specialist firm. Take the distributor's notices to cut back trees seriously: a cleared route is the cheapest way to prevent outages.</p>

<h2>Watch the ČHMÚ weather warnings</h2>
<p>The Czech Hydrometeorological Institute (ČHMÚ) issues warnings under its Integrated Warning Service System (SIVS) for strong wind, snowdrifts, rime ice, freezing rain, torrential rain and other hazards. Each warning has one of three levels:</p>
<ul>
<li><strong>Low (yellow)</strong> – potential danger, no unusual event expected; pay attention to the weather.</li>
<li><strong>High (orange)</strong> – a dangerous event is forecast or observed; material damage over a wider area can be expected.</li>
<li><strong>Extreme (red)</strong> – an exceptionally intense event; considerable damage over a large area and a threat to life.</li>
</ul>
<p>With an orange or red warning for wind or icing, expect a possible power cut and prepare: charge phones and power banks, get torches and a battery radio ready, store some water (if you have a domestic pump), plan how you will heat without electricity, and check whether anyone close to you depends on electricity for their health. See <a href="rada:pripravenost-na-blackout">How to prepare for a blackout</a>.</p>

<h2>Will I get compensation if the outage lasted a long time?</h2>
<p>Section 25(7) of the Energy Act excludes compensation for damage caused by interruptions during faults and their repair, except where the fault was demonstrably caused by the distributor. However, exceeding the set quality standards (such as restoration times) may give rise to compensation under the decree on supply quality; the rules and the exceptions for storms are covered in <a href="rada:nahrada-za-vypadek-elektriny">Compensation for a power outage</a>.</p>`,
    faq: [
      ["Why does it take so long to restore power after a storm?", "One fault on a high-voltage line disconnects whole villages, and a storm causes hundreds of them. Crews have to find them, clear trees and replace broken poles, and finally repair individual low-voltage lines and service cables."],
      ["How far should I stay from a fallen power line?", "Keep away and touch nothing. The Czech fire brigade's manual assumes step voltage up to 20 metres from fallen conductors, so stay at least that far away, move off with tiny steps and call the distributor or 112."],
      ["Who do I report a fallen power line or a tree on the wires to?", "The distributor's fault line: ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 800 823 823. If there is immediate danger or someone is injured, call 112."],
      ["Do I have to cut back trees under a power line on my land?", "Within the protection zone of an overhead line, Czech law forbids letting vegetation grow above 3 metres. If the owner does not remove it after notice, the distributor may do so and then dispose of the branches at its own cost."],
      ["How wide is the protection zone of a 22 kV line?", "For lines over 1 kV up to 35 kV with bare conductors, the current Energy Act sets 7 metres from the outermost conductor on each side. For older lines, widths under earlier regulations may apply."],
    ],
  },
};
