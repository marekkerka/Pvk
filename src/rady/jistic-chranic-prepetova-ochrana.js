// Rada: jistič, proudový chránič a přepěťová ochrana – co dělají, proč vypadávají, síť vs. byt, hlavní jistič, revize – zdroje ověřeny 7. 12. 2026
export default {
  id: "jistic-chranic-prepetova-ochrana",
  category: "elektrina",
  sources: [
    { name: "PREdistribuce – Hlášení poruchy (co zkontrolovat před nahlášením)", url: "https://www.predistribuce.cz/cs/kontakt/hlaseni-poruchy/" },
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 28 – povinnosti zákazníka) – aktuální znění", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "Vyhláška ERÚ č. 540/2005 Sb., o kvalitě dodávek elektřiny (§ 2, § 7 – výměna pojistky)", url: "https://www.zakonyprolidi.cz/cs/2005-540" },
    { name: "Schneider Electric – Proudové chrániče (tisková zpráva)", url: "https://www.se.com/cz/cs/about-us/newsroom/news/press-releases/proudov%C3%A9-chr%C3%A1ni%C4%8De-634975ff7bb43f4a620b1a47" },
    { name: "MMR – Revize a kontroly vybraných technických zařízení v bytových domech (stav k 14. 2. 2024)", url: "https://mmr.gov.cz/getmedia/4ba02eb8-0f39-44e8-8e83-df046a198742/Revize-a-kontroly-vybranych-technickych-zarizeni-v-bytovych-domech.pdf.aspx?ext=.pdf" },
    { name: "TZB-info – ČSN 33 2000-4-443 ed. 3: ochrana před přechodným přepětím", url: "https://www.tzb-info.cz/normy/csn-33-2000-4-443-ed-3-2016-11" },
  ],
  cs: {
    slug: "jistic-chranic-prepetova-ochrana",
    title: "Jistič, chránič a přepěťová ochrana: proč vypadává proud",
    h1: "Jistič, proudový chránič a přepěťová ochrana: co dělají, proč vypadávají a kdy volat elektrikáře",
    desc: "Co dělá jistič, proudový chránič a přepěťová ochrana, proč vypadávají, jak poznat výpadek v síti od závady v bytě a kdo smí sahat na hlavní jistič.",
    lead: "Když zhasne světlo, nemusí jít o výpadek v síti – často jen zapůsobil jistič nebo chránič ve vašem bytě. Vysvětlujeme, co který přístroj dělá, jak během pár minut zjistit, kde je problém, a co smíte udělat sami a co patří elektrikáři nebo distributorovi.",
    body: `<h2>Tři přístroje, tři různé úkoly</h2>
<p>V domovním rozvaděči (rozvodnici) bývá řada podobně vypadajících přístrojů s páčkami. Každý ale chrání před něčím jiným:</p>
<table>
<thead><tr><th>Přístroj</th><th>Před čím chrání</th><th>Typické označení</th><th>Proč vypadne</th></tr></thead>
<tbody>
<tr><td>Jistič</td><td>přetížení a zkrat – chrání vedení před přehřátím a požárem</td><td>např. B16, B10 (charakteristika a proud v ampérech)</td><td>příliš mnoho spotřebičů na jednom okruhu, zkrat ve spotřebiči nebo v kabelu</td></tr>
<tr><td>Proudový chránič</td><td>úraz elektrickým proudem – unik proudu mimo vodiče, třeba přes člověka</td><td>např. 40 A / 30 mA, tlačítko T</td><td>vadná izolace, vlhkost, poškozený spotřebič, voda v zásuvce</td></tr>
<tr><td>Přepěťová ochrana (svodič přepětí)</td><td>krátké napěťové špičky z blesku nebo spínání v síti</td><td>typ 1, typ 2, typ 3 (dříve B, C, D)</td><td>obvykle nevypíná – svede špičku do uzemnění; po zásahu může signalizovat poruchu</td></tr>
</tbody>
</table>

<h2>Jistič: ochrana vedení před přetížením</h2>
<p>Jistič hlídá, aby vodiči netekl větší proud, než vydrží. Při mírném dlouhodobém přetížení (rychlovarná konvice, trouba a přímotop na jednom okruhu) vypne tepelná spoušť po chvíli. Při zkratu vypne elektromagnetická spoušť okamžitě. Číslo na jističi udává jmenovitý proud, písmeno charakteristiku – v bytech se obvykle používá charakteristika B.</p>
<p><strong>Co dělat, když jistič vypadne:</strong></p>
<ol>
<li>Vypněte nebo odpojte spotřebiče, které byly na okruhu zapnuté.</li>
<li>Jistič zapněte.</li>
<li>Pokud drží, zapínejte spotřebiče postupně. Vypadne-li při konkrétním spotřebiči, je vadný nebo je okruh přetížený.</li>
<li>Pokud jistič vypadne okamžitě i bez spotřebičů, jde pravděpodobně o zkrat v instalaci. Nezkoušejte ho zapínat opakovaně a volejte elektrikáře.</li>
</ol>
<p>Nikdy jistič nenahrazujte větším, „aby nevypadával“. Vodiče by pak nebyly chráněné a hrozí požár.</p>

<h2>Proudový chránič: ochrana života</h2>
<p>Chránič porovnává proud, který do okruhu přitéká, s proudem, který se vrací. Když se liší – část proudu uniká jinudy, například přes poškozenou izolaci, vodu nebo lidské tělo – okruh během zlomku sekundy odpojí. Pro ochranu osob se používají chrániče se jmenovitým reziduálním proudem <strong>30 mA</strong>.</p>
<p>Podle normy ČSN 33 2000-4-41 se u nových a rekonstruovaných instalací chráničem jistí všechny zásuvkové obvody a novější vydání normy rozšířilo požadavek i na světelné obvody v domácnostech. Ve starších bytech chránič často chybí – pak se vyplatí ho doplnit.</p>
<p><strong>Proč chránič vypadává:</strong></p>
<ul>
<li>vadný spotřebič s únikem proudu – typicky pračka, myčka, bojler nebo trouba s poškozeným topným tělesem,</li>
<li>vlhkost ve venkovní zásuvce, ve svítidle v koupelně nebo po vytopení,</li>
<li>poškozený prodlužovací kabel,</li>
<li>součet malých svodových proudů mnoha elektronických spotřebičů na jednom chrániči,</li>
<li>bouřka nebo rušení v síti (odolnější jsou chrániče typu A-SI).</li>
</ul>
<p><strong>Jak hledat příčinu:</strong> vytáhněte ze zásuvek všechny spotřebiče na postiženém okruhu, zapněte chránič a spotřebiče připojujte jeden po druhém. Pokud chránič vypadne i bez spotřebičů, je problém v instalaci a patří to elektrikáři.</p>
<p><strong>Testovací tlačítko T</strong> slouží k ověření, že mechanismus funguje. Podle výrobců by se mělo stisknout pravidelně, obvykle jednou za půl roku až rok podle návodu. Chránič musí po stisku vypnout. Pokud nevypne, nechte ho vyměnit.</p>

<h2>Přepěťová ochrana: proti špičkám z blesku a sítě</h2>
<p>Přepětí je krátkodobé zvýšení napětí, které může zničit elektroniku. Vzniká při úderu blesku do vedení nebo do okolí, při spínání v síti a při poruchách. Norma ČSN 33 2000-4-443 se zabývá ochranou instalací nízkého napětí před přechodným přepětím atmosférického původu nebo vzniklým spínáním. Ochrana se staví stupňovitě:</p>
<ul>
<li><strong>typ 1</strong> – na vstupu do budovy, hlavně u domů s hromosvodem nebo venkovní přípojkou,</li>
<li><strong>typ 2</strong> – v domovním rozvaděči,</li>
<li><strong>typ 3</strong> – u citlivých spotřebičů, například jako přepěťová zásuvka nebo lišta.</li>
</ul>
<p>Samotná přepěťová lišta bez ochran typu 1 a 2 zvládne jen menší špičky. Návrh ochrany patří projektantovi nebo elektrikáři. Při bouřce je nejspolehlivější citlivou elektroniku vytáhnout ze zásuvky, včetně anténního a síťového kabelu.</p>

<h2>Výpadek v síti, nebo závada v bytě? Kontrola za pět minut</h2>
<p>Než zavoláte na poruchovou linku, projděte si tento postup. Vychází z doporučení distributora PREdistribuce a funguje kdekoli:</p>
<ol>
<li><strong>Svítí sousedé, lampy na ulici, světlo na chodbě?</strong> Pokud je tma všude, jde téměř jistě o výpadek v síti. Pokud ne, hledejte u sebe.</li>
<li><strong>Rozvodnice v bytě:</strong> je některý jistič nebo chránič dole? Zkuste ho zapnout podle postupu výše.</li>
<li><strong>Hlavní jistič před elektroměrem</strong> (v bytovém domě obvykle v rozvaděči na chodbě): je vypnutý? PREdistribuce doporučuje zkusit ho vypnout a znovu zapnout.</li>
<li><strong>Elektroměr:</strong> digitální elektroměr by měl mít rozsvícený displej. Třífázový digitální elektroměr ukazuje symboly L1, L2, L3 – chybějící symbol znamená výpadek jedné fáze.</li>
<li><strong>Funguje jen část bytu?</strong> Pokud nejdou jen některé zásuvky a jističe jsou nahoře, může chybět jedna fáze. Příčina může být v síti i v domě. Vypněte třífázové spotřebiče (sporák, čerpadlo, tepelné čerpadlo) a volejte distributora.</li>
<li><strong>Online kontrola:</strong> podívejte se na web distributora nebo na <a href="/vypadky-proudu">přehled výpadků proudu</a>. Při rozsáhlém výpadku PREdistribuce doporučuje počkat 20–30 minut, než zavoláte.</li>
</ol>
<p>Co dělat při výpadku v síti, popisuje návod <a href="/nejde-proud-co-delat">nejde proud – co dělat</a>.</p>

<h2>Hlavní jistič a plomby: na co smíte sáhnout</h2>
<p>Hlavní jistič před elektroměrem omezuje, kolik proudu může odběrné místo odebírat (například 3×25 A). Podle jeho hodnoty se platí stálá složka za distribuci. Bývá umístěn pod <strong>plombovaným krytem</strong>, ale ovládací páčka je přístupná.</p>
<ul>
<li><strong>Vypnout a zapnout páčkou</strong> hlavní jistič smíte. Distributor to sám doporučuje jako první krok při výpadku.</li>
<li><strong>Kryt s plombou neotvírejte.</strong> Prostor před elektroměrem je neměřená část instalace a podle § 28 odst. 3 energetického zákona na ní nesmí být prováděny žádné zásahy bez předchozího souhlasu distributora. Porušená plomba může být posouzena jako neoprávněný odběr.</li>
<li><strong>Výměna hlavního jističe</strong> (například navýšení na 3×32 A) vyžaduje žádost u distributora a montáž elektrikářem, který si plombování domluví s distributorem.</li>
<li><strong>Pojistky v hlavní domovní pojistkové skříni</strong> (na fasádě nebo v přízemí domu) patří distributorovi. Při jejich přepálení volejte poruchovou linku. Podle § 7 vyhlášky č. 540/2005 Sb. musí distributor poškozenou pojistku vyměnit do 6 hodin od nahlášení (v Praze do 4 hodin), jinak vám náleží náhrada 1 200 Kč. Výjimkou je případ, kdy pojistku prokazatelně poškodilo vaše zařízení.</li>
</ul>
<p>Pokud se hlavní jistič vypíná opakovaně, je odběr příliš vysoký (souběh sporáku, bojleru, přímotopů) nebo je někde zkrat. Řešením je rozložit spotřebu v čase nebo navýšit jistič – ne ho přetěžovat.</p>

<h2>Přepětí po obnovení dodávky a přerušený nulový vodič</h2>
<p>Při obnovení dodávky po výpadku mohou v síti vzniknout přechodové jevy. Rozumná prevence před ohlášenou odstávkou je proto vytáhnout citlivou elektroniku ze zásuvek a zapínat spotřebiče postupně.</p>
<p>Nebezpečnější je <strong>přerušený nulový vodič</strong> (takzvaný nulák) v přípojce nebo v domě. Napětí mezi fázemi se pak rozdělí nerovnoměrně a v některých zásuvkách může vystoupat výrazně nad 230 V. Varovné příznaky:</p>
<ul>
<li>některá světla svítí nápadně jasně a jiná slabě,</li>
<li>spotřebiče najednou bzučí, zapáchají nebo se samy vypínají,</li>
<li>problém se mění podle toho, co je zapnuté.</li>
</ul>
<p>V takovém případě <strong>okamžitě vypněte hlavní jistič</strong> a volejte poruchovou linku distributora a elektrikáře. Pokud je příčina v síti distributora a zničí vám spotřebiče, můžete škodu uplatnit – viz článek <a href="rada:nahrada-za-vypadek-elektriny">náhrada za výpadek elektřiny</a>.</p>

<h2>Revize elektroinstalace: kdy a proč</h2>
<p>Revize je odborná kontrola, při které revizní technik prověří stav instalace, měří izolační odpory a impedanci smyčky a vystaví revizní zprávu. Kdy se dělá:</p>
<ul>
<li><strong>výchozí revize</strong> – po dokončení nové instalace nebo rekonstrukce,</li>
<li><strong>pravidelná revize společných prostor bytových domů</strong> – podle přehledu MMR jednou za 5 let podle ČSN 33 1500 (zajišťuje vlastník domu nebo SVJ); hromosvody vizuální kontrola jednou za 2 roky a revize jednou za 4 roky,</li>
<li><strong>u bytu nebo rodinného domu</strong> – revizi často požaduje pojišťovna, kupující nebo nájemce. Rozumné je ji nechat udělat i u starší instalace, kterou neznáte, a po požáru nebo vytopení.</li>
</ul>
<p>Odbornou způsobilost elektrikářů a revizních techniků upravuje nařízení vlády č. 194/2022 Sb. Práce na pevné instalaci – výměnu zásuvek, jističů, přidání chrániče – by měl dělat elektrikář s příslušnou kvalifikací.</p>

<h2>Časté chyby a mýty</h2>
<ul>
<li><strong>„Chránič pořád vypadává, tak ho vyřadím.“</strong> Tím odstraníte ochranu před úrazem, ne závadu. Častý vypínací chránič je varování, že někde uniká proud.</li>
<li><strong>„Přepěťová lišta ochrání celý dům.“</strong> Lišta chrání jen to, co je do ní zapojené, a jen před menšími špičkami. Proti blesku pomáhá stupňovitá ochrana v rozvaděči.</li>
<li><strong>„Když je jistič vypnutý, můžu bezpečně měnit zásuvku.“</strong> Okruhy bývají v rozvodnici popsané nepřesně a ve starších domech se vodiče mohou křížit. Bez zkoušečky a znalostí to riskantní je.</li>
<li><strong>„Elektroměr nesvítí, takže ho mám rozbitý.“</strong> Prázdný displej většinou znamená, že k elektroměru nepřichází napětí – tedy výpadek nebo vypnutý hlavní jistič, ne vadné měřidlo.</li>
</ul>

<h2>Kdy volat elektrikáře, kdy distributora a kdy 112</h2>
<table>
<thead><tr><th>Situace</th><th>Komu volat</th></tr></thead>
<tbody>
<tr><td>Tma v celé ulici, nesvítí sousedé</td><td>Poruchová linka distributora (ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 800 823 823)</td></tr>
<tr><td>Přepálené pojistky v hlavní domovní skříni, chybí fáze</td><td>Distributor</td></tr>
<tr><td>Jistič nebo chránič vypadává i bez spotřebičů</td><td>Elektrikář</td></tr>
<tr><td>Teplé nebo zčernalé zásuvky, zápach spáleniny, jiskření</td><td>Vypnout hlavní jistič, elektrikář</td></tr>
<tr><td>Kouř, oheň, úraz elektrickým proudem, spadlý drát</td><td>112 nebo 150 (hasiči), 155 (záchranka)</td></tr>
</tbody>
</table>
<p>Kdo je váš distributor a proč nevolat obchodníkovi, vysvětluje článek <a href="rada:distributor-vs-obchodnik">distributor vs. obchodník</a>.</p>`,
    faq: [
      ["Proč mi vypadává jistič?", "Nejčastěji kvůli přetížení okruhu (několik výkonných spotřebičů najednou) nebo zkratu ve spotřebiči či kabelu. Odpojte spotřebiče a jistič zapněte; pokud vypadne i bez nich, volejte elektrikáře. Jistič nikdy nenahrazujte větším."],
      ["Proč vypadává proudový chránič?", "Chránič reaguje na únik proudu: typicky vadná pračka, bojler nebo trouba, vlhkost ve venkovní zásuvce či poškozený kabel. Odpojte všechny spotřebiče, chránič zapněte a připojujte je postupně, abyste viníka našli."],
      ["Smím sám zapnout hlavní jistič před elektroměrem?", "Ano, páčkou hlavní jistič vypnout a zapnout smíte, distributor to doporučuje jako první krok při výpadku. Plombovaný kryt ale bez souhlasu distributora otevírat nesmíte."],
      ["Jak poznám, jestli je výpadek v síti nebo jen u mě?", "Podívejte se, jestli svítí sousedé, lampy na ulici a světlo na chodbě, zkontrolujte jističe v bytě, hlavní jistič a displej elektroměru. Když je tma všude, jde o výpadek v síti a hlásí se distributorovi."],
      ["Jak často testovat proudový chránič?", "Testovacím tlačítkem T obvykle jednou za půl roku až rok podle návodu výrobce. Chránič musí po stisku vypnout; pokud nevypne, nechte ho elektrikářem vyměnit."],
    ],
  },
  en: {
    slug: "circuit-breaker-rcd-surge-protection",
    title: "Circuit breakers, RCDs and surge protection: why power trips",
    h1: "Circuit breakers, RCDs and surge protection: what they do, why they trip and when to call an electrician",
    desc: "What circuit breakers, RCDs and surge protectors do, why they trip, how to tell a grid outage from a fault in your flat, and who may touch the main breaker.",
    lead: "When the lights go out, it is not always a grid outage. Often a breaker or RCD in your own flat has tripped. Here is what each device does, how to work out within minutes where the problem lies, and what you can do yourself and what belongs to an electrician or the distributor.",
    body: `<h2>Three devices, three different jobs</h2>
<p>A home consumer unit (rozvodnice) holds a row of similar-looking devices with switches. Each one protects against something different:</p>
<table>
<thead><tr><th>Device</th><th>Protects against</th><th>Typical marking</th><th>Why it trips</th></tr></thead>
<tbody>
<tr><td>Circuit breaker (jistič)</td><td>overload and short circuit: stops cables overheating and catching fire</td><td>e.g. B16, B10 (curve and current in amps)</td><td>too many appliances on one circuit, a short circuit in an appliance or cable</td></tr>
<tr><td>Residual current device, RCD (proudový chránič)</td><td>electric shock: current leaking outside the conductors, for example through a person</td><td>e.g. 40 A / 30 mA, test button T</td><td>faulty insulation, damp, a damaged appliance, water in a socket</td></tr>
<tr><td>Surge protective device, SPD (přepěťová ochrana, svodič přepětí)</td><td>short voltage spikes from lightning or switching in the grid</td><td>type 1, type 2, type 3 (formerly B, C, D in Czech practice)</td><td>usually does not switch off: it diverts the spike to earth and may show a fault indicator afterwards</td></tr>
</tbody>
</table>

<h2>Circuit breakers: protecting cables from overload</h2>
<p>A circuit breaker makes sure a cable never carries more current than it can handle. For a moderate, lasting overload (a kettle, oven and electric heater on one circuit) the thermal trip opens after a while. For a short circuit the magnetic trip opens instantly. The number on the breaker is its rated current and the letter its tripping curve; Czech flats usually use curve B.</p>
<p><strong>What to do when a breaker trips:</strong></p>
<ol>
<li>Switch off or unplug the appliances that were running on that circuit.</li>
<li>Switch the breaker back on.</li>
<li>If it holds, switch the appliances on one at a time. If it trips with a particular appliance, that appliance is faulty or the circuit is overloaded.</li>
<li>If the breaker trips immediately even with nothing plugged in, there is probably a short circuit in the wiring. Do not keep switching it on; call an electrician.</li>
</ol>
<p>Never replace a breaker with a higher-rated one "so it stops tripping". The cables would then be unprotected, and that is a fire risk.</p>

<h2>RCDs: protecting lives</h2>
<p>An RCD compares the current flowing into a circuit with the current coming back. If they differ (some current is escaping another way, through damaged insulation, water or a human body) it disconnects the circuit within a fraction of a second. Devices with a rated residual current of <strong>30 mA</strong> are used to protect people.</p>
<p>Under the Czech standard ČSN 33 2000-4-41, all socket circuits in new and refurbished installations must be protected by an RCD, and a newer edition of the standard extended this to lighting circuits in homes. Older flats often have no RCD at all, in which case adding one is worthwhile.</p>
<p><strong>Why an RCD trips:</strong></p>
<ul>
<li>a faulty appliance leaking current, typically a washing machine, dishwasher, water heater or oven with a damaged heating element,</li>
<li>damp in an outdoor socket, a bathroom light fitting or after a flood,</li>
<li>a damaged extension lead,</li>
<li>small leakage currents from many electronic devices adding up on one RCD,</li>
<li>a thunderstorm or interference in the grid (type A-SI RCDs are more resistant).</li>
</ul>
<p><strong>How to find the cause:</strong> unplug every appliance on the affected circuit, switch the RCD on, then plug the appliances back in one by one. If the RCD trips even with nothing connected, the problem is in the wiring and needs an electrician.</p>
<p><strong>The test button T</strong> checks that the mechanism works. Manufacturers say it should be pressed regularly, usually every six months to a year according to the instructions. The RCD must switch off when you press it. If it does not, have it replaced.</p>

<h2>Surge protection: against spikes from lightning and the grid</h2>
<p>A surge is a brief rise in voltage that can destroy electronics. It is caused by lightning striking a line or nearby, by switching in the grid and by faults. The Czech standard ČSN 33 2000-4-443 deals with protecting low-voltage installations against transient overvoltages of atmospheric origin or caused by switching. Protection is built up in stages:</p>
<ul>
<li><strong>type 1</strong>: at the building's service entrance, mainly for houses with a lightning conductor or an overhead supply,</li>
<li><strong>type 2</strong>: in the consumer unit,</li>
<li><strong>type 3</strong>: next to sensitive equipment, for example as a surge-protected socket or extension strip.</li>
</ul>
<p>A surge-protected strip on its own, without type 1 and type 2 protection, copes only with small spikes. Designing the protection is a job for an electrical designer or electrician. During a thunderstorm, the most reliable step is to unplug sensitive electronics, including aerial and network cables.</p>

<h2>Grid outage or a fault in your flat? A five-minute check</h2>
<p>Before you ring the fault line, go through these steps. They are based on advice from the distributor PREdistribuce and work anywhere:</p>
<ol>
<li><strong>Do your neighbours, the street lights and the stairwell light have power?</strong> If it is dark everywhere, it is almost certainly a grid outage. If not, look closer to home.</li>
<li><strong>Your consumer unit:</strong> is any breaker or RCD down? Try switching it back on as described above.</li>
<li><strong>The main breaker in front of the meter</strong> (in blocks of flats usually in a cabinet in the corridor): is it off? PREdistribuce suggests switching it off and on again.</li>
<li><strong>The meter:</strong> a digital meter should have a lit display. A three-phase digital meter shows the symbols L1, L2 and L3; a missing symbol means one phase is down.</li>
<li><strong>Only part of the flat is dead?</strong> If only some sockets are off while all breakers are up, a phase may be missing. The cause can be in the grid or in the building. Switch off three-phase appliances (cooker, pump, heat pump) and call the distributor.</li>
<li><strong>Check online:</strong> look at the distributor's website or the <a href="/en/power-outages">power outage overview</a>. For a wider outage PREdistribuce suggests waiting 20 to 30 minutes before calling.</li>
</ol>
<p>What to do during a grid outage is covered in <a href="/en/power-outage-what-to-do">power outage – what to do</a>.</p>

<h2>The main breaker and seals: what you may touch</h2>
<p>The main breaker in front of the meter (hlavní jistič) limits how much current the supply point can draw, for example 3×25 A. Its rating determines the fixed part of your distribution charge. It usually sits under a <strong>sealed cover</strong>, but the switch lever is accessible.</p>
<ul>
<li><strong>You may switch the main breaker off and on</strong> with its lever. The distributor itself recommends this as a first step in an outage.</li>
<li><strong>Do not open the sealed cover.</strong> The area in front of the meter is the unmetered part of the installation, and under Section 28(3) of the Energy Act no work may be done on it without the distributor's prior consent. A broken seal may be treated as unauthorised consumption.</li>
<li><strong>Replacing the main breaker</strong> (for example upgrading to 3×32 A) requires an application to the distributor and fitting by an electrician, who arranges the sealing with the distributor.</li>
<li><strong>Fuses in the main service fuse box</strong> (on the façade or on the ground floor of the building) belong to the distributor. If they blow, call the fault line. Under Section 7 of Decree No. 540/2005 Sb., the distributor must replace a damaged fuse within 6 hours of your report (4 hours in Prague); otherwise you are owed CZK 1,200. The exception is when your own equipment demonstrably damaged the fuse.</li>
</ul>
<p>If the main breaker keeps tripping, either demand is too high (cooker, water heater and electric heaters running together) or there is a short circuit somewhere. The answer is to spread your consumption over time or upgrade the breaker, not to overload it.</p>

<h2>Surges when power returns, and a broken neutral</h2>
<p>When supply is restored after an outage, transient effects can occur in the network. Before an announced outage it is therefore sensible to unplug sensitive electronics and to switch appliances back on gradually.</p>
<p>A more dangerous fault is a <strong>broken neutral conductor</strong> in the service cable or in the building. The voltage between phases then divides unevenly, and some sockets can rise well above 230 V. Warning signs:</p>
<ul>
<li>some lights are noticeably bright while others are dim,</li>
<li>appliances suddenly hum, smell or switch themselves off,</li>
<li>the problem changes depending on what is switched on.</li>
</ul>
<p>If you see this, <strong>switch off the main breaker immediately</strong> and call the distributor's fault line and an electrician. If the cause lies in the distributor's network and your appliances are destroyed, you can claim for the damage; see <a href="rada:nahrada-za-vypadek-elektriny">compensation for a power outage</a>.</p>

<h2>Electrical inspections: when and why</h2>
<p>An inspection (revize) is a professional check in which an electrical inspector examines the installation, measures insulation resistance and loop impedance, and issues an inspection report. When it is done:</p>
<ul>
<li><strong>initial inspection</strong>: after a new installation or refurbishment is completed,</li>
<li><strong>periodic inspection of common areas in blocks of flats</strong>: according to an overview by the Ministry for Regional Development (MMR), once every 5 years under ČSN 33 1500, arranged by the building owner or owners' association; lightning conductors need a visual check every 2 years and an inspection every 4 years,</li>
<li><strong>flats and houses</strong>: an inspection is often required by insurers, buyers or tenants. It is also sensible for older wiring you do not know, and after a fire or flood.</li>
</ul>
<p>The qualifications of electricians and inspectors are governed by Government Regulation No. 194/2022 Sb. Work on fixed wiring (replacing sockets or breakers, adding an RCD) should be done by an appropriately qualified electrician.</p>

<h2>Common mistakes and myths</h2>
<ul>
<li><strong>"The RCD keeps tripping, so I will bypass it."</strong> That removes your protection against electric shock, not the fault. An RCD that trips often is warning you that current is leaking somewhere.</li>
<li><strong>"A surge strip protects the whole house."</strong> A strip protects only what is plugged into it, and only against small spikes. Against lightning, staged protection in the consumer unit helps.</li>
<li><strong>"With the breaker off, I can safely change a socket."</strong> Circuits are often labelled inaccurately in the consumer unit, and in older buildings wires may cross between circuits. Without a voltage tester and know-how it is risky.</li>
<li><strong>"The meter display is blank, so the meter is broken."</strong> A blank display usually means no voltage is reaching the meter: an outage or a switched-off main breaker, not a faulty meter.</li>
</ul>

<h2>When to call an electrician, the distributor or 112</h2>
<table>
<thead><tr><th>Situation</th><th>Who to call</th></tr></thead>
<tbody>
<tr><td>The whole street is dark, neighbours have no power</td><td>The distributor's fault line (ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 800 823 823)</td></tr>
<tr><td>Blown fuses in the main service box, a missing phase</td><td>The distributor</td></tr>
<tr><td>A breaker or RCD trips even with nothing plugged in</td><td>An electrician</td></tr>
<tr><td>Warm or blackened sockets, a burning smell, sparking</td><td>Switch off the main breaker, call an electrician</td></tr>
<tr><td>Smoke, fire, electric shock, a fallen wire</td><td>112 or 150 (fire and rescue), 155 (ambulance)</td></tr>
</tbody>
</table>
<p>Who your distributor is, and why you should not call your supplier, is explained in <a href="rada:distributor-vs-obchodnik">distributors and suppliers</a>.</p>`,
    faq: [
      ["Why does my circuit breaker keep tripping?", "Most often because the circuit is overloaded (several powerful appliances at once) or there is a short circuit in an appliance or cable. Unplug the appliances and switch the breaker on; if it trips with nothing connected, call an electrician. Never fit a higher-rated breaker."],
      ["Why does my RCD keep tripping?", "An RCD reacts to leaking current: typically a faulty washing machine, water heater or oven, damp in an outdoor socket or a damaged cable. Unplug everything, switch the RCD on and reconnect appliances one by one to find the culprit."],
      ["Am I allowed to switch the main breaker in front of the meter back on?", "Yes, you may switch the main breaker off and on with its lever; distributors recommend it as a first step in an outage. You must not open the sealed cover without the distributor's consent."],
      ["How can I tell whether the outage is in the grid or just in my home?", "Check whether neighbours, street lights and the stairwell have power, then check the breakers in your flat, the main breaker and the meter display. If it is dark everywhere, it is a grid outage and should be reported to the distributor."],
      ["How often should I test an RCD?", "Press the test button T usually every six months to a year, as the manufacturer's instructions say. The RCD must switch off; if it does not, have an electrician replace it."],
    ],
  },
};
