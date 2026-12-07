// Rada: topná sezóna – začátek a konec (pravidlo 13 °C), teploty v místnostech, noční útlum, teplá voda, co když netopí – zdroje ověřeny 5. 12. 2026
export default {
  id: "topna-sezona-pravidla",
  category: "teplo",
  sources: [
    { name: "Vyhláška č. 194/2007 Sb., pravidla pro vytápění a dodávku teplé vody – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2007-194" },
    { name: "TZB-info – plné znění vyhlášky č. 194/2007 Sb. včetně přílohy č. 1", url: "https://www.tzb-info.cz/pravni-predpisy/vyhlaska-c-194-2007-sb-kterou-se-stanovi-pravidla-pro-vytapeni-a-dodavku-teple-vody" },
    { name: "Státní energetická inspekce – Směrnice č. 09/2023, postup pro měření teplot vnitřního vzduchu a teplé vody", url: "https://sei.gov.cz/wp-content/uploads/A_Smernice-c.-09-2023-Postup-pro-mereni-teplot.pdf" },
    { name: "TZB-info – Kdy začne topná sezóna a jaké budou náklady na vytápění", url: "https://vytapeni.tzb-info.cz/30220-kdy-zacne-topna-sezona-a-jake-budou-naklady-na-vytapeni" },
  ],
  cs: {
    slug: "topna-sezona-pravidla",
    title: "Topná sezóna: kdy začíná, pravidlo 13 °C a teploty v bytě",
    h1: "Topná sezóna: kdy se začíná topit, jaké teploty musí být v bytě a co dělat, když netopí",
    desc: "Topná sezóna podle vyhlášky 194/2007 Sb.: od 1. 9. do 31. 5., pravidlo 13 °C, tabulka teplot v místnostech, noční útlum, teplá voda a postup, když netopí.",
    lead: "Topit se smí od 1. září do 31. května, ale skutečný začátek určuje venkovní teplota: dva dny pod 13 °C. Vyhláška č. 194/2007 Sb. stanoví i teploty, které má byt mít, a časy, kdy smí topení ztlumit.",
    body: `<p>Pravidla topné sezóny v bytových domech s ústředním vytápěním upravuje <strong>vyhláška č. 194/2007 Sb.</strong>, kterou se stanoví pravidla pro vytápění a dodávku teplé vody. Vydalo ji Ministerstvo průmyslu a obchodu k zákonu o hospodaření energií a platí od 1. září 2007, novelizovaná byla v roce 2014 (vyhláškou č. 237/2014 Sb., která se týkala měřidel). Pravidla se týkají hlavně domů zásobovaných z teplárny nebo ze společné kotelny. Kdo topí vlastním kotlem v bytě nebo rodinném domě, určuje si topnou sezónu sám.</p>

<h2>Kdy začíná a končí topná sezóna</h2>

<p>Vyhláška rozlišuje dvě věci: <strong>otopné období</strong>, tedy rámec, kdy se smí topit, a <strong>skutečné zahájení dodávky tepla</strong>, které závisí na počasí.</p>

<ul>
<li><strong>Otopné období</strong> trvá od <strong>1. září do 31. května</strong> následujícího roku.</li>
<li><strong>Dodávka tepla se zahajuje</strong>, když průměrná denní teplota venkovního vzduchu klesne v místě pod <strong>13 °C ve dvou po sobě jdoucích dnech</strong> a podle vývoje počasí nelze očekávat, že by teplota následující den stoupla nad tuto hranici.</li>
<li><strong>Vytápění se omezuje nebo přerušuje</strong>, když průměrná denní teplota vystoupí nad 13 °C ve dvou po sobě jdoucích dnech a podle předpovědi se neočekává pokles. Jakmile teplota znovu klesne pod 13 °C, topení se obnoví.</li>
</ul>

<p>V praxi to znamená, že topná sezóna nezačíná 1. září automaticky. V teplém podzimu může začít až v říjnu, v chladném září už v polovině měsíce. Například ČEZ Teplárenská zahájila sezónu 2025/26 v některých městech už v polovině září, jinde o týden či dva později. Na jaře se topení obvykle postupně omezuje a může se několikrát vypnout a znovu zapnout.</p>

<h3>Jak se počítá průměrná denní teplota</h3>

<p>Průměrná denní teplota podle vyhlášky není jednoduchý průměr. Je to <strong>čtvrtina součtu venkovních teplot naměřených ve stínu v 7, 14 a 21 hodin, přičemž teplota ve 21 hodin se počítá dvakrát</strong>:</p>

<blockquote>průměrná denní teplota = (t 7:00 + t 14:00 + 2 × t 21:00) / 4</blockquote>

<p>Příklad: ráno v 7 hodin je 8 °C, odpoledne ve 14 hodin 16 °C a večer ve 21 hodin 11 °C. Průměr je (8 + 16 + 2 × 11) / 4 = 46 / 4 = <strong>11,5 °C</strong>, tedy pod hranicí 13 °C. Pokud je to tak i další den a předpověď nehlásí oteplení, splňuje se podmínka pro zahájení topení – i když odpoledne bylo příjemných 16 °C.</p>

<h2>Kdo rozhoduje o zahájení topení</h2>

<p>Vyhláška stanoví podmínky, ale o tom, kdy přesně se v domě začne topit, rozhoduje konkrétní uspořádání:</p>

<ul>
<li><strong>Dům napojený na teplárnu</strong> – povinnost zahájit dodávku vzniká dodavateli tepla po splnění podmínky 13 °C. Dodavatel může zahájit i dříve, pokud to považuje za vhodné, a dům (odběratel) se s ním může na dřívějším začátku dohodnout ve smlouvě nebo požádat o zahájení. Jednotlivý byt smlouvu s teplárnou obvykle nemá – žádost podává správce domu, SVJ nebo družstvo.</li>
<li><strong>Dům s vlastní kotelnou</strong> (SVJ, družstvo) – vlastníci si mohou stanovit vlastní pravidla, ale musí dodržet podmínky vyhlášky.</li>
<li><strong>Vlastní zdroj v bytě nebo domě</strong> (plynový či elektrický kotel, tepelné čerpadlo) – topnou sezónu si určuje uživatel sám.</li>
</ul>

<p>I po zahájení dodávky si v bytě můžete teplotu regulovat termostatickými hlavicemi na radiátorech. Hlavice ale nemohou dodat teplo, které do domu nepřichází.</p>

<h2>Jaké teploty musí být v bytě</h2>

<p>V otopném období se byty vytápějí <strong>od 6 do 22 hodin</strong> tak, aby dosažené průměrné teploty v místnostech odpovídaly vyhlášce. Hodnoty jsou v její příloze č. 1 jako tzv. výpočtové teploty vnitřního vzduchu:</p>

<table>
<thead><tr><th>Místnost v obytné budově</th><th>Výpočtová teplota</th><th>Relativní vlhkost (informativně)</th></tr></thead>
<tbody>
<tr><td>Obývací pokoj, ložnice, jídelna, pracovna</td><td>20 °C</td><td>50 %</td></tr>
<tr><td>Kuchyně</td><td>20 °C</td><td>50 %</td></tr>
<tr><td>Koupelna</td><td>24 °C</td><td>proměnlivá</td></tr>
<tr><td>Záchod</td><td>20 °C</td><td>50 %</td></tr>
<tr><td>Vytápěné vedlejší místnosti (předsíň, chodba)</td><td>15 °C</td><td>50 %</td></tr>
<tr><td>Vytápěné schodiště</td><td>10 °C</td><td>50 %</td></tr>
</tbody>
</table>

<p>Pro jiné budovy platí jiné hodnoty. Například kanceláře a učebny 20 °C, herny a ložnice v mateřských školách 22 °C, nemocniční pokoje 22 °C, ordinace a vyšetřovny 24 °C, tělocvičny 15 °C.</p>

<h3>Proč může být v pokoji tepleji než 20 °C</h3>

<p>Výpočtová teplota zohledňuje i chladné sálání stěn a oken. Státní energetická inspekce proto vyžaduje, aby průměrná teplota vzduchu v pokoji s radiátorem byla oproti výpočtové hodnotě:</p>
<ul>
<li>vyšší o <strong>1 °C</strong> v místnosti s jednou venkovní stěnou,</li>
<li>vyšší o <strong>1,5 °C</strong> se dvěma venkovními stěnami,</li>
<li>vyšší o <strong>2 °C</strong> se třemi a více venkovními stěnami,</li>
<li>a navíc o <strong>1 °C</strong>, pokud okna tvoří víc než polovinu plochy venkovních stěn a stropu.</li>
</ul>
<p>Rohový obývák se dvěma venkovními stěnami by tedy měl mít v průměru zhruba 21,5 °C.</p>

<h3>Horní hranice a vyšší teploty na přání</h3>

<p>Byty lze vytápět na vyšší teploty, pokud o to požádají <strong>víc než dvě třetiny nájemníků nebo vlastníků</strong>. Nepřekročitelnou hranicí je výpočtová teplota zvýšená o 2 °C. Opačně to nejde: vyhláška podle SEI <strong>nepřipouští dohodu většiny na nižších teplotách</strong>, než stanoví.</p>

<h2>Noční útlum: co smí a nesmí</h2>

<p>Od <strong>22 do 6 hodin</strong> se vytápění obytných místností omezuje nebo krátkodobě přerušuje podle potřeby tak, aby byla zachována tepelná stabilita místností. Noční útlum je tedy výslovně povolený. Neznamená ale, že se může topení vypnout úplně na celou noc bez ohledu na teplotu – byt nesmí vychladnout tak, aby se ráno v 6 hodin nedal rychle vytopit.</p>

<p>Společné prostory domu (schodiště, chodby) a nebytové prostory se vytápějí na předepsané teploty v době jejich provozu. Nebytové prostory se ve dnech, kdy nejsou v provozu, vytápějí jen omezeně.</p>

<h2>Teplá voda během topné sezóny i mimo ni</h2>

<p>Teplá voda se dodává <strong>celoročně</strong> tak, aby měla na výtoku u spotřebitele <strong>45 až 60 °C</strong>, a to denně nejméně <strong>od 6 do 22 hodin</strong>. Krátkodobý pokles je povolený jen ve špičce odběru. Proč by voda neměla být chladnější než zhruba 50 °C, vysvětluje článek <a href="rada:teplota-teple-vody-legionela">Teplota teplé vody a legionela</a>.</p>

<p>Plánované opravy a revize, které by mohly omezit vytápění, se mají dělat <strong>mimo otopné období</strong>. Proto teplárny odstavují v létě a v zimě by výpadky měly být jen havarijní nebo krátké provozní manipulace. Jak dálkové vytápění funguje a kdo za co odpovídá, popisuje článek <a href="rada:jak-funguje-dalkove-vytapeni">Jak funguje dálkové vytápění</a>.</p>

<h2>Jak v topné sezóně správně větrat a regulovat</h2>

<p>Předepsané teploty jsou jedna věc, rozumné zacházení s teplem v bytě druhá. Několik zásad, které pomáhají k teplu i k nižšímu vyúčtování:</p>
<ul>
<li><strong>Větrejte krátce a intenzivně</strong> – několik minut otevřeným oknem, ideálně průvanem. Okno trvale na ventilačku ochlazuje stěny a teplo uniká, aniž by se vzduch pořádně vyměnil.</li>
<li><strong>Při větrání zavřete termostatickou hlavici</strong>, jinak radiátor začne naplno hřát do otevřeného okna.</li>
<li><strong>Hlavice nenastavujte na maximum</strong> v naději, že se místnost vytopí rychleji. Ventil se otevře stejně, jen pak místnost přetopíte. Každá hlavice reguluje podle teploty vzduchu kolem sebe – nezakrývejte ji.</li>
<li><strong>Nesušte prádlo na radiátorech</strong> a nezakrývejte je nábytkem; zvyšuje to vlhkost a brání to sdílení tepla.</li>
<li><strong>V nepoužívaných místnostech nenechte teplotu klesnout příliš nízko</strong> – chladné stěny vedle teplých místností přitahují vlhkost a hrozí plísně.</li>
</ul>

<h2>Netopí nebo je zima? Postup krok za krokem</h2>

<ol>
<li><strong>Ověřte, zda nejde o výpadek.</strong> Zeptejte se sousedů a podívejte se na <a href="/vypadky-tepla">přehled výpadků tepla</a> – může jít o havárii horkovodu nebo poruchu výměníkové stanice. Závazné jsou informace dodavatele tepla.</li>
<li><strong>Zkontrolujte radiátory.</strong> Je termostatická hlavice otevřená (třeba na stupeň 3)? Není radiátor nahoře studený a dole teplý? Pak ho odvzdušněte. Nezakrývejte radiátory nábytkem ani dlouhými závěsy.</li>
<li><strong>Změřte teplotu správně.</strong> SEI měří teploměrem uprostřed místnosti ve výšce <strong>1 m nad podlahou</strong>, v <strong>8, 12, 16 a 21 hodin</strong>, a výsledkem je průměr čtyř hodnot. Teploměr nesmí být na přímém slunci, u radiátoru ani u studeného okna. Zapisujte si hodnoty několik dní.</li>
<li><strong>Nahlaste to správci domu nebo SVJ.</strong> Písemně, s naměřenými hodnotami. Správce kontaktuje dodavatele tepla nebo servis kotelny, případně zajistí vyvážení soustavy.</li>
<li><strong>Nájemníci</strong> se obracejí na pronajímatele, který odpovídá za služby spojené s užíváním bytu. Při dlouhodobé vadě lze podle občanského zákoníku žádat přiměřenou slevu z nájemného – detaily řešte s pronajímatelem, případně s poradnou.</li>
<li><strong>Nepomůže-li nic,</strong> můžete podat podnět Státní energetické inspekci (územnímu inspektorátu). SEI při kontrole měří teploty ověřeným teploměrem a k celkové chybě měření přičítá toleranci ±2 °C, u domovních kotelen na tuhá paliva ±3 °C.</li>
</ol>

<p>Podrobný návod pro případ, že netopí celý dům nebo neteče teplá voda, najdete na stránce <a href="/netopi-teplo-co-delat">Netopí – co dělat</a>. Při chladu nikdy netopte plynovým sporákem nebo troubou – hrozí otrava oxidem uhelnatým. Bezpečné způsoby, jak se zahřát při výpadku, popisuje článek <a href="rada:svetlo-vareni-teplo-bez-proudu">Světlo, vaření a teplo bez proudu</a>.</p>

<h2>Časté omyly o topné sezóně</h2>

<ul>
<li><strong>„Topná sezóna začíná 15. září.“</strong> Žádné takové datum vyhláška nemá. Rámec je od 1. září a rozhoduje pravidlo 13 °C.</li>
<li><strong>„V bytě musí být 22 °C.“</strong> Výpočtová teplota pro obytné místnosti je 20 °C; s korekcí na venkovní stěny může být průměr 21–22 °C. V koupelně je to 24 °C.</li>
<li><strong>„V noci se nesmí topit méně.“</strong> Noční útlum od 22 do 6 hodin vyhláška výslovně povoluje.</li>
<li><strong>„Když je odpoledne teplo, topit se nemusí.“</strong> Rozhoduje průměrná denní teplota s dvojnásobnou vahou večerního měření, ne odpolední maximum.</li>
<li><strong>„Většina v domě může odhlasovat úsporných 18 °C.“</strong> Vyšší teploty na přání dvou třetin ano, nižší než vyhláška podle SEI ne.</li>
</ul>`,
    faq: [
      ["Kdy začíná topná sezóna?", "Otopné období trvá od 1. září do 31. května. Topit se začne, když průměrná denní venkovní teplota klesne pod 13 °C dva dny po sobě a předpověď neslibuje oteplení. Dodavatel může začít i dříve."],
      ["Jaká má být teplota v bytě v zimě?", "Podle vyhlášky č. 194/2007 Sb. je výpočtová teplota pro obývací pokoj, ložnici a kuchyni 20 °C, pro koupelnu 24 °C a pro předsíň 15 °C. Kvůli venkovním stěnám může být skutečný průměr o 1–2 °C vyšší."],
      ["Smí se v noci topit méně?", "Ano. Od 22 do 6 hodin se vytápění obytných místností může omezit nebo krátce přerušit, ale tak, aby byla zachována tepelná stabilita místností a byt šlo ráno vytopit."],
      ["Kdo rozhoduje o zahájení topné sezóny v paneláku?", "U domu na teplárně musí dodavatel začít topit po splnění pravidla 13 °C, na dřívějším začátku se s ním dům může dohodnout. Žádost podává správce domu, SVJ nebo družstvo, ne jednotlivý byt."],
      ["Kam si stěžovat, když v bytě netopí dost?", "Nejdřív písemně správci domu nebo SVJ s naměřenými teplotami, nájemník pronajímateli. Pokud to nepomůže, můžete podat podnět Státní energetické inspekci, která dodržování pravidel vytápění kontroluje."],
    ],
  },
  en: {
    slug: "heating-season-rules",
    title: "Heating season in Czechia: start date, 13 °C rule, room temps",
    h1: "The Czech heating season: when the heating goes on, required room temperatures and what to do if it is cold",
    desc: "Czech heating season under Decree 194/2007: 1 Sept to 31 May, the 13 °C rule, required room temperatures, night setback and what to do if it is cold.",
    lead: "Heating may run from 1 September to 31 May, but the actual start depends on the weather: two days below 13 °C. Decree No. 194/2007 Coll. also sets the temperatures your flat should reach and when heating may be turned down.",
    body: `<p>The heating season in apartment buildings with central heating is governed by <strong>Decree No. 194/2007 Coll.</strong> (vyhláška), which sets the rules for space heating and hot water supply. It was issued by the Ministry of Industry and Trade under the Energy Management Act (zákon o hospodaření energií), has applied since 1 September 2007 and was amended in 2014 (by Decree No. 237/2014 Coll., which concerned meters). The rules apply mainly to buildings supplied from a heating plant or a shared boiler house. If you heat with your own boiler in a flat or house, you set your own heating season.</p>

<h2>When does the heating season start and end?</h2>

<p>The decree distinguishes two things: the <strong>heating period</strong> (otopné období), i.e. the window in which heating may run, and the <strong>actual start of heat supply</strong>, which depends on the weather.</p>

<ul>
<li>The <strong>heating period</strong> runs from <strong>1 September to 31 May</strong> of the following year.</li>
<li><strong>Heat supply starts</strong> when the average daily outdoor temperature falls below <strong>13 °C on two consecutive days</strong> and the weather outlook does not suggest it will rise above that the next day.</li>
<li><strong>Heating is reduced or stopped</strong> when the average daily temperature rises above 13 °C on two consecutive days and no drop is expected. As soon as it falls below 13 °C again, heating resumes.</li>
</ul>

<p>In practice the heating season does not start automatically on 1 September. In a warm autumn it may start only in October; in a cold September, by the middle of the month. For example, ČEZ Teplárenská started the 2025/26 season in some towns in mid-September and in others a week or two later. In spring heating is usually reduced gradually and may switch off and on several times.</p>

<h3>How the average daily temperature is calculated</h3>

<p>The decree's daily average is not a simple mean. It is <strong>a quarter of the sum of outdoor temperatures measured in the shade at 7:00, 14:00 and 21:00, with the 21:00 reading counted twice</strong>:</p>

<blockquote>daily average = (t 7:00 + t 14:00 + 2 × t 21:00) / 4</blockquote>

<p>Example: 8 °C at 7:00, 16 °C at 14:00 and 11 °C at 21:00. The average is (8 + 16 + 2 × 11) / 4 = 46 / 4 = <strong>11.5 °C</strong>, below the 13 °C threshold. If the next day is similar and no warming is forecast, the condition for starting the heating is met – even though the afternoon was a pleasant 16 °C.</p>

<h2>Who decides when the heating goes on?</h2>

<p>The decree sets the conditions, but when your building actually starts heating depends on how it is supplied:</p>

<ul>
<li><strong>Building connected to a heating plant</strong> – the heat supplier becomes obliged to start once the 13 °C condition is met. The supplier may start earlier if it considers it appropriate, and the building (the customer) can agree an earlier start in the contract or ask for one. Individual flats usually have no contract with the plant – the request goes through the building manager (správce domu), the owners' association (SVJ) or the housing cooperative (družstvo).</li>
<li><strong>Building with its own boiler house</strong> (SVJ, cooperative) – the owners can set their own rules but must comply with the decree.</li>
<li><strong>Your own heat source</strong> (gas or electric boiler, heat pump) – you decide your own heating season.</li>
</ul>

<p>Once the supply has started, you can control the temperature in your flat with the thermostatic valves on the radiators. They cannot, however, deliver heat that is not reaching the building.</p>

<h2>What temperature must your flat reach?</h2>

<p>During the heating period, flats are heated <strong>from 6:00 to 22:00</strong> so that average room temperatures meet the decree. The values are in Annex 1 as design indoor temperatures:</p>

<table>
<thead><tr><th>Room in a residential building</th><th>Design temperature</th><th>Relative humidity (indicative)</th></tr></thead>
<tbody>
<tr><td>Living room, bedroom, dining room, study</td><td>20 °C</td><td>50 %</td></tr>
<tr><td>Kitchen</td><td>20 °C</td><td>50 %</td></tr>
<tr><td>Bathroom</td><td>24 °C</td><td>variable</td></tr>
<tr><td>Toilet</td><td>20 °C</td><td>50 %</td></tr>
<tr><td>Heated secondary rooms (hall, corridor)</td><td>15 °C</td><td>50 %</td></tr>
<tr><td>Heated staircase</td><td>10 °C</td><td>50 %</td></tr>
</tbody>
</table>

<p>Other buildings have other values: for example offices and classrooms 20 °C, nursery school playrooms and bedrooms 22 °C, hospital wards 22 °C, consulting and examination rooms 24 °C, gyms 15 °C.</p>

<h3>Why your room may be warmer than 20 °C</h3>

<p>The design temperature also accounts for cold radiation from walls and windows. The State Energy Inspection (Státní energetická inspekce, SEI) therefore requires the average air temperature in a room with a radiator to be higher than the design value by:</p>
<ul>
<li><strong>1 °C</strong> in a room with one external wall,</li>
<li><strong>1.5 °C</strong> with two external walls,</li>
<li><strong>2 °C</strong> with three or more external walls,</li>
<li>plus a further <strong>1 °C</strong> if windows make up more than half of the area of external walls and ceiling.</li>
</ul>
<p>A corner living room with two external walls should therefore average about 21.5 °C.</p>

<h3>Upper limit and warmer flats on request</h3>

<p>Flats may be heated to higher temperatures if <strong>more than two thirds of tenants or owners</strong> ask for it. The absolute ceiling is the design temperature plus 2 °C. It does not work the other way: according to SEI, the decree <strong>does not allow a majority to agree on lower temperatures</strong> than it sets.</p>

<h2>Night setback: what is allowed</h2>

<p>From <strong>22:00 to 6:00</strong>, heating of living rooms is reduced or briefly interrupted as needed while keeping the rooms thermally stable. Night setback is therefore explicitly allowed. It does not mean the heating may be switched off for the whole night regardless of temperature – the flat must not cool so much that it cannot be warmed quickly at 6:00.</p>

<p>Common areas (staircases, corridors) and non-residential spaces are heated to the required temperatures during their operating hours, and non-residential spaces only to a limited extent on days they are closed.</p>

<h2>Hot water in and out of the heating season</h2>

<p>Hot water is supplied <strong>all year round</strong> so that it reaches <strong>45 to 60 °C</strong> at the consumer's tap, daily at least <strong>from 6:00 to 22:00</strong>. Short drops are allowed only at peak demand. Why water should not be cooler than about 50 °C is explained in <a href="rada:teplota-teple-vody-legionela">Hot water temperature and Legionella</a>.</p>

<p>Planned repairs and inspections that could limit heating should be carried out <strong>outside the heating period</strong>. That is why heating plants shut down in summer, and in winter outages should only be breakdowns or short operational switching. How district heating works and who is responsible for what is described in <a href="rada:jak-funguje-dalkove-vytapeni">How district heating works</a>.</p>

<h2>How to ventilate and use the controls during the heating season</h2>

<p>Required temperatures are one thing; using heat sensibly in your flat is another. A few principles help keep you warm and the bill lower:</p>
<ul>
<li><strong>Ventilate briefly and intensively</strong> – a few minutes with the window wide open, ideally with a cross-draught. A window left permanently tilted cools the walls and loses heat without properly replacing the air.</li>
<li><strong>Close the thermostatic valve while airing</strong>, otherwise the radiator will heat at full power straight out of the window.</li>
<li><strong>Do not turn valves to maximum</strong> hoping the room will warm faster. The valve opens the same way; you will only overheat the room later. Each valve responds to the air temperature around it – do not cover it.</li>
<li><strong>Do not dry laundry on radiators</strong> or block them with furniture; it raises humidity and stops heat spreading.</li>
<li><strong>Do not let unused rooms get too cold</strong> – cold walls next to warm rooms attract moisture and can lead to mould.</li>
</ul>

<h2>No heating or too cold? Step by step</h2>

<ol>
<li><strong>Check whether it is an outage.</strong> Ask neighbours and look at the <a href="/en/heating-outages">heating outages overview</a> – it may be a burst main or a substation fault. The heat supplier's information is always binding.</li>
<li><strong>Check the radiators.</strong> Is the thermostatic valve open (say, at 3)? Is the radiator cold at the top and warm at the bottom? Then bleed it. Do not block radiators with furniture or long curtains.</li>
<li><strong>Measure correctly.</strong> SEI measures in the middle of the room <strong>1 m above the floor</strong> at <strong>8:00, 12:00, 16:00 and 21:00</strong>, and the result is the average of the four readings. The thermometer must not be in direct sun, next to a radiator or by a cold window. Keep a record for several days.</li>
<li><strong>Report it to the building manager or SVJ</strong> in writing, with your readings. The manager will contact the heat supplier or the boiler-house service, or have the system balanced.</li>
<li><strong>Tenants</strong> should contact their landlord, who is responsible for services connected with the use of the flat. For a long-lasting defect, the Civil Code allows a reasonable rent reduction – discuss details with the landlord or an advice centre.</li>
<li><strong>If nothing helps,</strong> you can file a complaint with the State Energy Inspection (its regional inspectorate). SEI measures with a verified thermometer and allows an overall measurement tolerance of ±2 °C (±3 °C for building boiler houses burning solid fuel).</li>
</ol>

<p>A detailed guide for when the whole building has no heating or hot water is at <a href="/en/no-heating-what-to-do">No heating – what to do</a>. Never heat with a gas cooker or oven – there is a risk of carbon monoxide poisoning. Safe ways to keep warm during an outage are covered in <a href="rada:svetlo-vareni-teplo-bez-proudu">Light, cooking and heat without power</a>.</p>

<h2>Common misconceptions</h2>

<ul>
<li><strong>"The heating season starts on 15 September."</strong> The decree has no such date. The window opens on 1 September and the 13 °C rule decides.</li>
<li><strong>"My flat must be 22 °C."</strong> The design temperature for living rooms is 20 °C; with the external-wall correction the average may be 21–22 °C. Bathrooms are 24 °C.</li>
<li><strong>"Heating may not be reduced at night."</strong> Night setback from 22:00 to 6:00 is explicitly allowed.</li>
<li><strong>"If the afternoon is warm, there is no need to heat."</strong> The deciding figure is the daily average with double weight on the evening reading, not the afternoon maximum.</li>
<li><strong>"A majority in the building can vote for an energy-saving 18 °C."</strong> Higher temperatures at the request of two thirds – yes; lower than the decree, according to SEI – no.</li>
</ul>`,
    faq: [
      ["When does the heating season start in Czechia?", "The heating period runs from 1 September to 31 May. Heating starts when the average daily outdoor temperature falls below 13 °C on two consecutive days and no warming is forecast. The supplier may also start earlier."],
      ["What temperature should a flat be in winter in Czechia?", "Under Decree No. 194/2007 Coll., the design temperature is 20 °C for living rooms, bedrooms and kitchens, 24 °C for bathrooms and 15 °C for halls. Because of external walls, the actual average may be 1–2 °C higher."],
      ["Can the heating be turned down at night?", "Yes. From 22:00 to 6:00 heating of living rooms may be reduced or briefly interrupted, provided the rooms stay thermally stable and the flat can be warmed up again in the morning."],
      ["Who decides when the heating starts in an apartment block?", "For a building on district heating, the supplier must start once the 13 °C rule is met, and the building can agree an earlier start. The request comes from the building manager, owners' association or cooperative, not an individual flat."],
      ["Where can I complain if my flat is not warm enough?", "First write to the building manager or owners' association with your temperature readings; tenants contact their landlord. If that fails, you can file a complaint with the State Energy Inspection, which checks compliance with the heating rules."],
    ],
  },
};
