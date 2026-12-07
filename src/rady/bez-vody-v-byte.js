// Rada: bez vody v bytě – co dělat při výpadku vody a po jeho obnovení – zdroje ověřeny 7. 12. 2026
export default {
  id: "bez-vody-v-byte",
  category: "voda",
  sources: [
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích (§ 9 – přerušení dodávky, náhradní zásobování)", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "HZS ČR – leták Připravenost zachraňuje životy (zásoby na 72 hodin)", url: "https://archiv.hzscr.gov.cz/soubor/pripravenost-zachranuje-zivoty-72h-pdf.aspx" },
    { name: "TZB-info podle SZÚ – Nebojte se bílého zabarvení vody", url: "https://www.tzb-info.cz/102233-nebojte-se-bileho-zabarveni-vody" },
  ],
  cs: {
    slug: "bez-vody-v-byte-co-delat",
    title: "Bez vody v bytě: co dělat při výpadku vody krok za krokem",
    h1: "Bez vody v bytě: jak zvládnout výpadek vody a co udělat, když zase poteče",
    desc: "Neteče voda? Kolik vody odložit, jak splachovat kbelíkem, mýt se a vařit, co kotel a bojler a jak po obnovení odpustit vzduch a kal z potrubí.",
    lead: "Výpadek vody v bytě obvykle trvá hodiny, ne dny, ale i tak dokáže zkomplikovat vaření, hygienu i splachování. Tady je praktický postup na dobu bez vody i na první minuty po jejím návratu.",
    body: `<p>Když z kohoutku přestane téct voda, je dobré nejdřív zjistit, jestli jde o problém jen vašeho bytu, celého domu, nebo ulice. Podle toho se liší, komu volat a jak dlouho výpadek nejspíš potrvá. Zbytek článku pak popisuje, jak doma vyjít s omezeným množstvím vody a na co nezapomenout, až se dodávka obnoví.</p>

<h2>Neteče voda: týká se to jen mě, nebo celé ulice?</h2>
<p>Zkuste několik rychlých kroků:</p>
<ol>
<li><strong>Zkontrolujte více kohoutků</strong> – studenou i teplou vodu, v kuchyni i v koupelně. Když teče jen studená, problém bývá v ohřevu, ne v dodávce.</li>
<li><strong>Zeptejte se sousedů</strong> nebo se podívejte do domovní skupiny. Pokud nejde voda nikomu v domě, ale v sousedním domě ano, může jít o závadu na domovní přípojce nebo o zavřený hlavní uzávěr.</li>
<li><strong>Podívejte se na hlavní uzávěr a vodoměr</strong> – zda je uzávěr otevřený a jestli někdo nedělá opravu. Jak uzávěr najít, popisuje článek Hlavní uzávěr vody a vodoměr.</li>
<li><strong>Ověřte hlášené odstávky a havárie</strong> u svého provozovatele vodovodu (web, poruchová linka, SMS služba obce). Přehled hlášených výpadků z veřejných zdrojů najdete i na stránce <a href="/odstavky-vody">výpadky vody</a> na vypadlo.cz; závazné jsou ale vždy informace vodárny.</li>
</ol>
<p>Rozdíl mezi plánovanou odstávkou a havárií je podstatný. Plánované přerušení kvůli opravám musí provozovatel podle § 9 zákona o vodovodech a kanalizacích oznámit <strong>alespoň 15 dnů předem</strong> i s dobou trvání. Při havárii nebo živelní pohromě smí dodávku přerušit bez upozornění. V obou případech má zajistit <strong>náhradní zásobování pitnou vodou</strong> „v mezích technických možností a místních podmínek“ – typicky cisternu nebo balenou vodu. Podrobnosti najdete v článcích Havárie, nebo odstávka vody a <a href="rada:cisterna-nahradni-zasobovani">Cisterna a náhradní zásobování</a>.</p>

<h2>Co udělat hned, jak voda přestane téct</h2>
<ul>
<li><strong>Zavřete otevřené kohoutky.</strong> Když se voda vrátí a vy nebudete doma, otevřený kohoutek může vytopit byt i sousedy pod vámi.</li>
<li><strong>Vypněte pračku a myčku</strong>, pokud právě běží. Bez přítoku vody hlásí chybu nebo stojí uprostřed cyklu; po obnovení dodávky by nasály zakalenou vodu.</li>
<li><strong>Nenechávejte puštěný průtokový ohřívač</strong> (elektrický i plynový) na teplou vodu. Bez průtoku se obvykle sám nezapne, ale je bezpečnější ho vypnout, dokud voda nepoteče plynule.</li>
<li><strong>Nevylévejte vodu, kterou ještě máte</strong> – v rychlovarné konvici, v nádržce WC, v bojleru. Je to vaše první rezerva.</li>
</ul>

<h2>Kolik vody si odložit a kde ji vzít</h2>
<p>Podle letáku HZS ČR k přípravě na 72 hodin si dospělý člověk <strong>nouzově vystačí se dvěma litry pitné vody denně</strong>. To je ale jen pití. Na vaření, mytí rukou a nádobí počítejte spíš s dalšími několika litry na osobu a den; na splachování WC je potřeba ještě víc.</p>
<table>
<thead><tr><th>Účel</th><th>Orientačně na osobu a den</th><th>Jaká voda</th></tr></thead>
<tbody>
<tr><td>Pití</td><td>2 l (nouzové minimum podle HZS)</td><td>balená nebo pitná z cisterny</td></tr>
<tr><td>Vaření, čaj, mytí ovoce</td><td>1–2 l</td><td>pitná</td></tr>
<tr><td>Mytí rukou a základní hygiena</td><td>2–4 l</td><td>pitná nebo užitková</td></tr>
<tr><td>Splachování WC</td><td>podle počtu použití, jedno spláchnutí zhruba 4–9 l</td><td>jakákoli užitková</td></tr>
</tbody>
</table>
<p>Hodnoty v tabulce kromě pitné vody jsou orientační – záleží na tom, jak moc šetříte. Pokud víte o plánované odstávce předem, napusťte si den předtím několik čistých kanystrů nebo lahví pitné vody a vanu či kbelíky užitkové vody na splachování. Jak dlouho lze vodu skladovat a v čem, rozebírá článek <a href="rada:zasoba-pitne-vody">Zásoba pitné vody doma</a>.</p>
<p>K cisterně si berte <strong>čisté nádoby s víčkem</strong> – kanystry na pitnou vodu, PET lahve od vody. Nepoužívejte nádoby po chemikáliích, nafě nebo čisticích prostředcích. Cisterny bývají přistavené na místech, která vodárna zveřejní, a často jen na určitou dobu.</p>

<h2>Jak splachovat WC bez vody</h2>
<p>Záchod funguje i bez vodovodu, pokud funguje kanalizace. Stačí do mísy rychle vylít kbelík vody:</p>
<ol>
<li>Připravte si kbelík s 4–6 litry užitkové vody (z vany, z deště, voda po oplachování).</li>
<li>Lijte vodu <strong>najednou a rázně</strong> přímo do mísy, ne pomalu. Rychlý proud vytvoří spád, který obsah odplaví.</li>
<li>Na malou potřebu nesplachujte pokaždé – stačí jednou za několik použití. Toaletní papír můžete odkládat do koše s víkem, šetří to vodu.</li>
</ol>
<p>Vodu do nádržky dolévat jde také, ale je to pomalejší a vyplatí se jen tehdy, když máte vody dost. Pozor: pokud výpadek vody souvisí s havárií kanalizace nebo s povodní, vodárna může požádat o omezení vypouštění vody – pak se řiďte jejími pokyny.</p>

<h2>Hygiena bez tekoucí vody</h2>
<ul>
<li><strong>Mytí rukou</strong> je priorita, hlavně po WC a před jídlem. Postavte si k umyvadlu láhev s vodou nebo kanystr s kohoutkem a misku pod něj. Doplňkem je dezinfekční gel na ruce.</li>
<li><strong>Osobní hygiena</strong> zvládnete s lavorem a žínkou; stačí 2–3 litry vody, ohřáté v konvici. Vlhčené ubrousky pomohou, ale nesplachujte je do WC – ucpávají kanalizaci.</li>
<li><strong>Čištění zubů</strong> pitnou vodou z lahve, kelímek vody na vypláchnutí stačí.</li>
<li><strong>Malé děti</strong> – na přípravu kojenecké výživy používejte balenou vodu vhodnou pro kojence nebo převařenou pitnou vodu, nikdy užitkovou. Na přebalování mějte vlhčené ubrousky a jednorázové podložky.</li>
<li><strong>Senioři a lidé s omezenou pohyblivostí</strong> často sami pro vodu k cisterně nedojdou. Domluvte se se sousedy, kdo jim vodu přinese, a hlídejte, aby dostatečně pili.</li>
</ul>

<h2>Vaření a nádobí, když neteče voda</h2>
<p>Volte jídla, která potřebují málo vody nebo žádnou: pečivo, sýry, konzervy, jogurty, ovoce. Těstoviny a rýže na vodu náročné jsou. Pokud vaříte, použijte jen tolik vody, kolik spotřebujete (třeba polévku).</p>
<p>Nádobí mějte co nejméně: jeden hrnec, prkénko, nůž. Na dobu výpadku pomohou papírové talíře. Nádobí myjte ve dvou miskách – v jedné s trochou saponátu, v druhé oplach – a pořadí volte od nejméně špinavého. Mastné nádobí nejprve otřete papírovou utěrkou. Voda po oplachu se hodí na splachování WC.</p>

<h2>Plynový kotel a bojler bez vody: je to bezpečné?</h2>
<p><strong>Ústřední topení</strong> výpadek vody z vodovodu většinou neovlivní. Otopná soustava je uzavřený okruh, který s vodovodem souvisí jen při dopouštění. Kombinovaný plynový kotel bude dál topit, jen nepřipraví teplou vodu do kohoutku. Pokud kotel hlásí nízký tlak v systému, souvisí to s otopnou soustavou, ne s vodovodem – řiďte se návodem nebo zavolejte servis.</p>
<p><strong>Elektrický zásobníkový bojler</strong> zůstane při výpadku obvykle plný, protože na přívodu má zpětnou klapku (součást pojistného ventilu) a voda z něj neodteče zpět do sítě. Topné těleso je tak dál ponořené a bojler může běžet. Teplou vodu z bojleru ale <strong>neodebírejte</strong> – bez přítoku studené vody se nedoplní. Pokud byste bojler kvůli opravě vypouštěli nebo máte podezření, že je prázdný, odpojte ho od elektřiny (jistič nebo vypínač) a znovu zapněte až po úplném napuštění. Topné těleso zapnuté na sucho se může poškodit. U konkrétního typu platí návod výrobce.</p>

<h2>Bytový dům vs. rodinný dům s vlastním čerpadlem</h2>
<p>V <strong>bytovém domě</strong> se může stát, že při poklesu tlaku v síti voda přestane téct jen ve vyšších patrech, zatímco v přízemí ještě kape. Některé vyšší domy mají domovní tlakovou (posilovací) stanici – ta potřebuje elektřinu, takže při výpadku proudu může vypadnout i voda. Pokud vypadla voda jen ve vašem domě, ozvěte se správci nebo výboru SVJ; ten ví, kde je hlavní uzávěr a kdo má na starosti domovní rozvod.</p>
<p>V <strong>rodinném domě na vodovodu</strong> platí stejný postup jako v bytě, jen hlavní uzávěr a vodoměr máte typicky ve sklepě nebo ve vodoměrné šachtě. U domu s <strong>vlastní studnou a čerpadlem</strong> je situace jiná: voda „nevypadne“ kvůli vodárně, ale kvůli výpadku proudu, poruše čerpadla nebo poklesu hladiny ve studni. Tlaková nádoba vydrží jen na několik litrů. Pokud často bývají výpadky proudu, zvažte záložní zdroj pro čerpadlo – viz Záložní zdroje elektřiny.</p>

<h2>Voda zase teče: co udělat jako první</h2>
<ol>
<li><strong>Otevřete jeden kohoutek se studenou vodou</strong>, nejlépe vanový nebo nejbližší k vodoměru, a nechte vodu volně téct, dokud není čirá a neteče plynulým proudem. Typicky to trvá několik minut.</li>
<li><strong>Vzduch v potrubí</strong> se projeví syčením a „střílením“ vody. Je to po opravách běžné. Mléčně bílá voda, která se ve sklenici během pár minut vyčeří odspodu nahoru, obsahuje jen rozpuštěný vzduch a podle SZÚ nemá vliv na zdraví ani chuť.</li>
<li><strong>Hnědá nebo zakalená voda</strong> obsahuje usazeniny zvířené v potrubí. Nepijte ji a nepoužívejte na vaření, dokud se nevyčistí. Pokud zákal neustupuje ani po delším odpouštění, kontaktujte vodárnu. Víc v článku <a href="rada:zakalena-voda-po-oprave">Zakalená voda po opravě</a>.</li>
<li><strong>Vyčistěte perlátory</strong> (sítka na koncích kohoutků) a sítko ve sprše. Zachytávají písek a rez a zanesený perlátor zakalení zhoršuje.</li>
<li><strong>Pračku a myčku pusťte až po vyčištění vody.</strong> Jinak nasají kal, který může ucpat sítko na přívodní hadici nebo zabarvit prádlo. Pokud stroj hlásí slabý přítok, sítko na přívodní hadici vyčistěte.</li>
<li><strong>Bojler a průtokový ohřívač</strong> zapínejte, až teče čistá studená voda. Teplou vodu pak nechte chvíli odtéct, aby z rozvodu odešel vzduch.</li>
</ol>

<h2>Časté chyby</h2>
<ul>
<li>Nechat otevřený kohoutek a odejít z domu – po obnovení dodávky hrozí vytopení.</li>
<li>Pít vodu z cisterny nalitou do nádob po chemii nebo bez víčka.</li>
<li>Splachovat vlhčené ubrousky a tím ucpat kanalizaci, která v tu chvíli „jede“ jen na kbelíky.</li>
<li>Spustit pračku hned po obnovení dodávky, když teče kal.</li>
<li>Zapomenout na sousedy, kteří si sami vodu nepřinesou.</li>
</ul>
<p>Pokud bydlíte v místě, kde výpadky vody bývají častěji, můžete si na <a href="/">vypadlo.cz</a> nechat posílat upozornění e-mailem pro svou adresu. Je to neoficiální přehled z veřejných dat provozovatelů, takže i nadále sledujte informace své vodárny.</p>`,
    faq: [
      ["Neteče voda, co mám dělat jako první?", "Zjistěte, jestli voda neteče i sousedům, zkontrolujte hlavní uzávěr a ověřte u vodárny, zda jde o havárii nebo plánovanou odstávku. Zavřete otevřené kohoutky a vypněte pračku či myčku, aby po obnovení dodávky nevytopily byt."],
      ["Jak spláchnout záchod, když neteče voda?", "Do mísy rychle a najednou vylijte kbelík se 4 až 6 litry užitkové vody. Prudký proud obsah odplaví stejně jako splachovač, pokud funguje kanalizace."],
      ["Musí vodárna při výpadku vody zajistit cisternu?", "Při plánované odstávce i havárii musí provozovatel podle zákona o vodovodech a kanalizacích zajistit náhradní zásobování pitnou vodou v mezích technických možností a místních podmínek. Obvykle jde o cisternu nebo balenou vodu."],
      ["Může bojler běžet, když neteče voda?", "Zásobníkový bojler zůstává obvykle plný díky zpětné klapce, takže topné těleso je ponořené. Teplou vodu z něj ale neodebírejte, a pokud by mohl být prázdný, odpojte ho od elektřiny až do úplného napuštění."],
      ["Proč teče po obnovení dodávky bílá nebo hnědá voda?", "Bílá voda obsahuje rozpuštěný vzduch a během pár minut se vyčeří. Hnědá voda nese usazeniny z potrubí, nechte ji odtéct, než bude čirá, a pokud zákal neustupuje, kontaktujte vodárnu."],
    ],
  },
  en: {
    slug: "no-water-in-flat-what-to-do",
    title: "No water in your flat: what to do during a water outage",
    h1: "No water in your flat: how to cope with a water outage and what to do when it comes back",
    desc: "Taps have run dry? How much water to set aside, flushing the toilet with a bucket, washing and cooking, boilers, and clearing air and sediment afterwards.",
    lead: "A water outage in a flat usually lasts hours rather than days, but it still makes cooking, washing and flushing the toilet awkward. Here is a practical routine for the time without water and for the first minutes after it returns.",
    body: `<p>When the tap stops running, first work out whether the problem affects only your flat, the whole building or the whole street. That tells you who to call and roughly how long the outage is likely to last. The rest of this article explains how to manage with a limited amount of water and what to remember once the supply is restored.</p>

<h2>No water: is it just me or the whole street?</h2>
<p>Run through a few quick checks:</p>
<ol>
<li><strong>Try several taps</strong> – cold and hot, kitchen and bathroom. If only the cold runs, the problem is usually your water heating, not the supply.</li>
<li><strong>Ask the neighbours</strong> or check the building's group chat. If nobody in your building has water but the building next door does, the cause may be a fault on your building's service connection or a closed main stopcock.</li>
<li><strong>Look at the main stopcock and the water meter</strong> – check the valve is open and that nobody is doing repairs. How to find the stopcock is explained in The main stopcock and water meter.</li>
<li><strong>Check announced shutdowns and burst mains</strong> with your water operator (website, fault line, the municipality's SMS service). An overview of reported outages from public sources is also on the <a href="/en/water-outages">water outages</a> page of vypadlo.cz, but the water company's information always takes precedence.</li>
</ol>
<p>The difference between a planned shutdown and a burst main matters. Under Section 9 of the Czech Water Supply and Sewerage Act (zákon o vodovodech a kanalizacích), the operator must announce a planned interruption for repairs <strong>at least 15 days in advance</strong>, together with its expected duration. In the event of a burst main or a natural disaster it may cut the supply without warning. In both cases it has to arrange an <strong>alternative supply of drinking water</strong> "within the limits of technical possibilities and local conditions" – typically a water tanker (cisterna) or bottled water. See Burst main or planned shutdown and <a href="rada:cisterna-nahradni-zasobovani">Water tankers and alternative supply</a>.</p>

<h2>What to do as soon as the water stops</h2>
<ul>
<li><strong>Turn off any open taps.</strong> If the water comes back while you are out, an open tap can flood your flat and the one below.</li>
<li><strong>Switch off the washing machine and dishwasher</strong> if they are running. Without an inflow they show an error or stop mid-cycle, and when the supply returns they would draw in cloudy water.</li>
<li><strong>Do not leave an instantaneous water heater switched on</strong> (electric or gas). Without flow it usually will not fire, but it is safer to turn it off until the water runs steadily again.</li>
<li><strong>Do not pour away the water you still have</strong> – in the kettle, the toilet cistern or the hot water tank. That is your first reserve.</li>
</ul>

<h2>How much water to set aside and where to get it</h2>
<p>According to the Czech Fire and Rescue Service (HZS ČR) leaflet on preparing for 72 hours, an adult can <strong>get by in an emergency on two litres of drinking water a day</strong>. That covers drinking only. For cooking, washing hands and dishes, allow several more litres per person per day; flushing the toilet needs even more.</p>
<table>
<thead><tr><th>Use</th><th>Rough amount per person per day</th><th>Type of water</th></tr></thead>
<tbody>
<tr><td>Drinking</td><td>2 l (emergency minimum according to HZS)</td><td>bottled, or drinking water from a tanker</td></tr>
<tr><td>Cooking, tea, rinsing fruit</td><td>1–2 l</td><td>drinking water</td></tr>
<tr><td>Hand washing and basic hygiene</td><td>2–4 l</td><td>drinking or non-drinking water</td></tr>
<tr><td>Flushing the toilet</td><td>depends on use; one flush is roughly 4–9 l</td><td>any non-drinking water</td></tr>
</tbody>
</table>
<p>Apart from drinking water, the figures are only a guide; it depends how carefully you economise. If you know about a planned shutdown in advance, fill several clean canisters or bottles with drinking water the day before, and fill the bath or a few buckets with water for flushing. How long water keeps and what to store it in is covered in <a href="rada:zasoba-pitne-vody">Storing drinking water at home</a>.</p>
<p>Take <strong>clean containers with lids</strong> to the tanker – drinking-water canisters or PET bottles that held water. Never use containers that held chemicals, diesel or cleaning products. Tankers are parked at places the water company announces, often only for a limited time.</p>

<h2>How to flush the toilet without running water</h2>
<p>A toilet still works without mains water as long as the sewer works. All you need is a bucket of water poured quickly into the bowl:</p>
<ol>
<li>Prepare a bucket with 4–6 litres of non-drinking water (from the bath, rainwater, rinse water).</li>
<li>Pour it <strong>in one go and forcefully</strong> straight into the bowl, not slowly. The fast flow creates the siphon effect that carries the contents away.</li>
<li>For urine, you do not need to flush every time – once every few uses is enough. Putting toilet paper in a lidded bin also saves water.</li>
</ol>
<p>You can refill the cistern instead, but that is slower and only worth it if you have plenty of water. Note: if the water outage is linked to a sewer failure or flooding, the operator may ask people to limit what they pour away – follow its instructions.</p>

<h2>Personal hygiene without running water</h2>
<ul>
<li><strong>Hand washing</strong> is the priority, especially after the toilet and before eating. Put a bottle or a canister with a tap by the basin, with a bowl underneath. Hand sanitiser gel is a useful extra.</li>
<li><strong>Washing yourself</strong> works with a basin and a flannel; 2–3 litres of water warmed in the kettle is enough. Wet wipes help, but do not flush them – they block sewers.</li>
<li><strong>Brushing teeth</strong> needs only a cup of bottled drinking water.</li>
<li><strong>Babies</strong> – prepare formula with bottled water suitable for infants or boiled drinking water, never non-drinking water. Keep wet wipes and disposable changing mats handy.</li>
<li><strong>Older people and those with limited mobility</strong> often cannot carry water from the tanker themselves. Agree with neighbours who will bring them water, and make sure they keep drinking enough.</li>
</ul>

<h2>Cooking and washing up when the taps are dry</h2>
<p>Choose food that needs little or no water: bread, cheese, tinned food, yoghurt, fruit. Pasta and rice use a lot of water. If you do cook, use only as much water as you will eat, such as a soup.</p>
<p>Keep the washing-up to a minimum: one pan, one chopping board, one knife. Paper plates help for the duration. Wash up in two bowls – one with a little washing-up liquid, one for rinsing – starting with the least dirty items. Wipe greasy dishes with kitchen paper first. The rinse water can then be used to flush the toilet.</p>

<h2>Gas boiler and hot water tank without water: is it safe?</h2>
<p><strong>Central heating</strong> is usually unaffected by a mains water outage. The heating system is a closed circuit that only connects to the mains when it is topped up. A combi gas boiler will keep heating the radiators; it just will not provide hot water at the tap. If the boiler reports low system pressure, that concerns the heating circuit, not the mains – follow the manual or call a service engineer.</p>
<p>An <strong>electric hot water tank</strong> (bojler) normally stays full during an outage, because the inlet has a non-return valve (part of the safety valve), so the water cannot flow back into the mains. The heating element stays submerged and the tank can keep running. <strong>Do not draw</strong> hot water from it, though – without cold water coming in it will not refill. If you drain the tank for repairs or suspect it may be empty, disconnect it from the power (circuit breaker or switch) and switch it back on only once it is completely full again. An element switched on dry can be damaged. The manufacturer's manual for your model takes precedence.</p>

<h2>Block of flats vs. a house with its own pump</h2>
<p>In a <strong>block of flats</strong>, when pressure in the network drops, the upper floors may lose water while the ground floor still has a trickle. Some taller buildings have a booster pump station, which needs electricity, so a power cut can also cut the water. If only your building has no water, contact the building manager or the owners' association (SVJ) committee, who will know where the main stopcock is and who is responsible for the internal pipework.</p>
<p>In a <strong>house on the mains</strong> the same steps apply as in a flat, except that the main stopcock and meter are typically in the cellar or an outdoor meter pit. A house with <strong>its own well and pump</strong> is different: the water does not fail because of the water company, but because of a power cut, a pump fault or a falling water level in the well. The pressure vessel holds only a few litres. If power cuts are frequent where you live, consider a backup supply for the pump – see Backup power sources.</p>

<h2>The water is back: what to do first</h2>
<ol>
<li><strong>Open one cold tap</strong>, ideally the bath tap or the one closest to the meter, and let the water run freely until it is clear and flows steadily. This typically takes a few minutes.</li>
<li><strong>Air in the pipes</strong> shows up as hissing and spluttering. That is normal after repairs. Milky white water that clears from the bottom up within a few minutes in a glass contains only dissolved air and, according to the National Institute of Public Health (SZÚ), does not affect health or taste.</li>
<li><strong>Brown or cloudy water</strong> carries sediment stirred up in the pipes. Do not drink it or cook with it until it runs clear. If the discolouration does not go away after running the tap for longer, contact the water company. More in <a href="rada:zakalena-voda-po-oprave">Cloudy water after repairs</a>.</li>
<li><strong>Clean the aerators</strong> (the little screens at the end of the taps) and the shower head filter. They catch sand and rust, and a clogged aerator makes cloudiness worse.</li>
<li><strong>Run the washing machine and dishwasher only once the water is clear.</strong> Otherwise they draw in sediment, which can clog the filter on the inlet hose or stain your laundry. If the machine reports a weak inflow, clean the inlet hose filter.</li>
<li><strong>Switch the hot water tank or instantaneous heater back on</strong> once clean cold water is flowing. Then let the hot water run for a while to clear air from the pipes.</li>
</ol>

<h2>Common mistakes</h2>
<ul>
<li>Leaving a tap open and going out – when the supply returns, the flat may flood.</li>
<li>Drinking tanker water poured into containers that held chemicals, or left without a lid.</li>
<li>Flushing wet wipes and blocking a sewer that is running only on bucket flushes.</li>
<li>Starting the washing machine right after the supply returns, while sediment is still coming through.</li>
<li>Forgetting neighbours who cannot fetch water themselves.</li>
</ul>
<p>If water outages are frequent where you live, you can sign up on <a href="/en/">vypadlo.cz</a> for email alerts for your address. It is an unofficial overview built from public operator data, so keep following your water company's announcements too.</p>`,
    faq: [
      ["The water has stopped, what should I do first?", "Check whether your neighbours have water, look at the main stopcock, and find out from the water company whether it is a burst main or a planned shutdown. Turn off open taps and switch off the washing machine and dishwasher so they do not flood the flat when the water returns."],
      ["How do I flush the toilet when there is no water?", "Pour a bucket of 4 to 6 litres of non-drinking water quickly and in one go into the bowl. The strong flow carries the contents away just like the cistern does, as long as the sewer is working."],
      ["Does the water company have to provide a tanker during an outage?", "For both planned shutdowns and burst mains, Czech law requires the operator to arrange an alternative supply of drinking water within the limits of technical possibilities and local conditions. This is usually a water tanker or bottled water."],
      ["Can the hot water tank stay on when there is no water?", "An electric storage tank usually stays full thanks to the non-return valve, so the element remains submerged. Do not draw hot water from it, and if it might be empty, disconnect it from the power until it is completely refilled."],
      ["Why is the water white or brown after the supply is restored?", "White water contains dissolved air and clears within a few minutes. Brown water carries sediment from the pipes, so let it run until it is clear, and contact the water company if the discolouration persists."],
    ],
  },
};
