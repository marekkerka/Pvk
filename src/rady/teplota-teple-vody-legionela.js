// Rada: teplota teplé vody a legionela – předpisy (194/2007, 252/2004), proč 50–55 °C, legionelóza, odstávky, dezinfekce, bojler – zdroje ověřeny 5. 12. 2026
export default {
  id: "teplota-teple-vody-legionela",
  category: "teplo",
  sources: [
    { name: "Vyhláška č. 252/2004 Sb., hygienické požadavky na pitnou a teplou vodu (znění od 12. 1. 2026) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2004-252" },
    { name: "Vyhláška č. 194/2007 Sb., pravidla pro vytápění a dodávku teplé vody – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2007-194" },
    { name: "SZÚ – Legionelóza: základní informace o onemocnění (2025)", url: "https://szu.gov.cz/wp-content/uploads/2025/06/Legioneloza-zakladni-informace-o-onemocneni.pdf" },
    { name: "SZÚ – Metodické doporučení ke kontrole jakosti teplé vody s ohledem na legionely (4. 9. 2025)", url: "https://szu.gov.cz/wp-content/uploads/2025/09/Doporuceni_SZU_kontrola-teple-vody_20250904.pdf" },
    { name: "SZÚ – Zdravotní rizika z vnitřních vodovodů a povinnosti jejich vlastníků (20. 6. 2025)", url: "https://khsstc.cz/wp-content/uploads/2025/06/Doporuceni_SZU_pece_o_vnitrni_vodovody_20250620.pdf" },
    { name: "Státní energetická inspekce – Směrnice č. 09/2023, měření teplot teplé vody", url: "https://sei.gov.cz/wp-content/uploads/A_Smernice-c.-09-2023-Postup-pro-mereni-teplot.pdf" },
  ],
  cs: {
    slug: "teplota-teple-vody-legionela",
    title: "Teplota teplé vody a legionela: kolik °C musí mít z kohoutku",
    h1: "Teplota teplé vody a legionela: jaké teploty říkají předpisy a jak se chránit",
    desc: "Kolik stupňů musí mít teplá voda podle vyhlášek 194/2007 a 252/2004 Sb., proč 50–55 °C chrání před legionelou, rizika po odstávce a jak nastavit bojler.",
    lead: "Teplá voda z kohoutku má mít podle energetických pravidel 45 až 60 °C, hygienický předpis ale doporučuje nejméně 50 °C, optimálně přes 55 °C. Důvodem jsou legionely – bakterie, které se množí ve vlažné vodě a v roce 2024 způsobily v Česku 620 onemocnění.",
    body: `<p>Teplota teplé vody není jen otázka pohodlí. Ve vlažné vodě se množí bakterie <strong>Legionella</strong>, které mohou při vdechnutí drobných kapiček – typicky ve sprše – způsobit těžký zápal plic. V Česku přitom platí dvě různá pravidla pro teplotu teplé vody a je dobré vědět, co které říká.</p>

<h2>Kolik stupňů musí mít teplá voda podle předpisů?</h2>

<table>
<thead><tr><th>Předpis</th><th>Co stanoví</th><th>Pro koho</th></tr></thead>
<tbody>
<tr><td>Vyhláška č. 194/2007 Sb. (pravidla pro vytápění a dodávku teplé vody)</td><td>Na výtoku u spotřebitele <strong>45 až 60 °C</strong>, denně nejméně od 6 do 22 hodin, krátkodobý pokles povolen jen ve špičce</td><td>dodávka teplé vody v domech s centrální přípravou (teplárna, domovní kotelna)</td></tr>
<tr><td>Vyhláška č. 252/2004 Sb. (hygienické požadavky na pitnou a teplou vodu), příloha č. 2</td><td>Doporučená hodnota <strong>55 °C</strong>; teplota po odtočení by <strong>neměla klesnout pod 50 °C (optimálně nad 55 °C)</strong> kvůli omezení rozvoje legionel</td><td>teplá voda vyráběná z pitné vody jako součást podnikání nebo činnosti právnické osoby</td></tr>
</tbody>
</table>

<p>Vyhláška č. 252/2004 Sb. stále platí – aktuální znění je účinné od 12. ledna 2026. V roce 2023 ji novela č. 371/2023 Sb. doplnila o posuzování rizik legionel ve vnitřních vodovodech. Zákon o ochraně veřejného zdraví (č. 258/2000 Sb.) říká, že za splnění hygienických limitů teplé vody odpovídá <strong>výrobce teplé vody</strong> – v domě na dálkovém vytápění tedy ten, kdo vodu ohřívá v předávací stanici (teplárna, nebo dům, pokud stanici vlastní). Jak je celý systém uspořádaný, popisuje článek <a href="rada:jak-funguje-dalkove-vytapeni">Jak funguje dálkové vytápění</a>.</p>

<p>Z tabulky plyne praktický závěr: voda o teplotě 45 °C je z hlediska pravidel vytápění ještě v normě, ale z hlediska hygieny je to málo. <strong>Bezpečný cíl je, aby z kohoutku po krátkém odtočení tekla voda nejméně 50 °C teplá</strong> a v ohřívači měla 55–60 °C.</p>

<h3>Limit pro legionely</h3>

<p>Pro teplou vodu vyrobenou z pitné vody stanoví vyhláška limit <strong>100 KTJ (kolonií tvořících jednotek) Legionella spp. ve 100 ml</strong>. Jako závazná mezní hodnota platí ve zdravotnických zařízeních, v pobytových sociálních službách, v ubytovacích zařízeních a pro sprchy na koupalištích. Pro ostatní objekty, včetně bytových domů, je to doporučená hodnota, o kterou je třeba technickými opatřeními usilovat. Na odděleních nemocnic s pacienty s velmi oslabenou imunitou je limit nulový. SZÚ upozorňuje, že 100 KTJ není zdravotně odvozená hranice, ale dohodnutá indikátorová hodnota, od které se vyžadují nápravná opatření.</p>

<h2>Proč právě 50–55 °C: jak teplota působí na legionely</h2>

<p>Podle Státního zdravotního ústavu legionely běžně přežívají a množí se při <strong>25 až 45 °C</strong>, nejlépe při <strong>32 až 42 °C</strong> – tedy přesně při teplotě vlažné vody v potrubí, kde voda stojí. Vytvářejí slizký biofilm na stěnách potrubí, ve kterém jsou chráněné i před dezinfekcí.</p>

<table>
<thead><tr><th>Teplota vody</th><th>Účinek na legionely (podle SZÚ)</th></tr></thead>
<tbody>
<tr><td>25–45 °C</td><td>přežívají a množí se, optimum 32–42 °C</td></tr>
<tr><td>55 °C</td><td>hynou během 5 až 6 hodin</td></tr>
<tr><td>60 °C</td><td>hynou během 32 minut</td></tr>
<tr><td>66 °C</td><td>hynou během 2 minut</td></tr>
<tr><td>70–80 °C</td><td>hynou ihned (tepelná dezinfekce)</td></tr>
</tbody>
</table>

<p>Teplota 55–60 °C proto legionely spolehlivě nezničí okamžitě, ale brání jejich množení. Světová zdravotnická organizace podle SZÚ doporučuje udržovat teplou vodu v systému nad 50 °C (odpovídá teplotě na výstupu ze zdroje nejméně 60 °C) a studenou vodu ideálně pod 20 °C.</p>

<h2>Legionelóza: co to je a koho ohrožuje</h2>

<p>Legionelóza má dvě podoby:</p>
<ul>
<li><strong>Legionářská nemoc</strong> – zápal plic, často začíná suchým kašlem, horečkou, bolestmi svalů a hlavy, může postihnout ledviny a nervový systém, někdy se objeví průjem nebo zmatenost. Inkubační doba je <strong>2 až 10 dní</strong>, nejčastěji 5–6 dní.</li>
<li><strong>Pontiacká horečka</strong> – lehčí forma podobná chřipce, příznaky za 5 až 72 hodin, obvykle se do 2–5 dní sama vyléčí.</li>
</ul>

<p><strong>Jak se nakazíte:</strong> vdechnutím aerosolu s legionelami – při sprchování, z vířivky, zvlhčovače nebo klimatizace. Vzácně vdechnutím vody při polykacích obtížích. <strong>Pitím vody se nakazit nelze</strong> a nemoc se <strong>nešíří z člověka na člověka</strong>.</p>

<p><strong>Kdo je ohrožený:</strong> lidé starší 50 let, s oslabenou imunitou, s chronickým onemocněním plic nebo ledvin, s cukrovkou či nádorovým onemocněním, lidé léčení kortikoidy nebo imunosupresivy a kuřáci; častěji onemocní muži. Úmrtnost je podle SZÚ přibližně 5–15 % podle věku a zdravotního stavu.</p>

<p><strong>Kolik případů je v Česku:</strong> počet onemocnění má rostoucí trend. V roce 2024 bylo zaznamenáno <strong>620 případů, z toho 95 úmrtí</strong>; nejvíce ve věkové skupině nad 75 let (331 případů, 60 úmrtí). SZÚ dává rostoucí riziko do souvislosti i se snahou šetřit na vodě a energiích – tedy se snižováním teploty teplé vody.</p>

<h2>Největší riziko: stojící voda po odstávce a dovolené</h2>

<p>Legionely se nejvíc množí tam, kde voda stojí a chladne: v rozvodech po odstávce teplé vody, v bytě po dovolené, v málo používaných kohoutcích a slepých větvích potrubí. SZÚ proto mezi prevenci řadí <strong>odtáčení vody nejen před použitím, ale například i po návratu z dovolené</strong>.</p>

<p>Doporučený postup po odstávce nebo delší nepřítomnosti:</p>
<ol>
<li>Postupně otevřete teplou vodu na všech kohoutcích, ve sprše a ve vaně a nechte ji téct, dokud není horká a teplota se ustálí – obvykle 1 až 3 minuty, u vzdálených výtoků déle.</li>
<li>Sprchu odpouštějte s hlavicí položenou na dně vany nebo vaničky, aby se netvořila mlha, a mezitím vyvětrejte.</li>
<li>Totéž udělejte se studenou vodou, která v potrubí mohla zteplat.</li>
<li>Málo používaný kohoutek (například v pokoji pro hosty) proplachujte alespoň jednou týdně – to doporučuje i WHO.</li>
</ol>
<p>Co přesně se při letních odstávkách děje a jak je přečkat, popisuje článek <a href="rada:letni-odstavka-teple-vody">Letní odstávka teplé vody</a>.</p>

<h2>Tepelná dezinfekce a další opatření v domě</h2>

<p>Za rozvody teplé vody v domě odpovídá vlastník nebo provozovatel budovy, ne vodárna či teplárna. SZÚ pro provozovatele rozvodů doporučuje mimo jiné:</p>
<ul>
<li>voda na výstupu z ohřevu <strong>nejméně 55 °C (ideálně 60 °C)</strong>, po odtočení na kohoutku <strong>nejméně 50 °C</strong>;</li>
<li>teplota vody vracející se z cirkulace by neměla klesnout o víc než <strong>5 °C</strong> proti výstupu z ohřevu;</li>
<li>studená voda by po dvou minutách odtáčení neměla mít víc než <strong>20 °C</strong>;</li>
<li>odpojit slepá a nepoužívaná potrubí a zásobníky, pravidelně odkalovat zásobníky.</li>
</ul>

<p><strong>Tepelná dezinfekce (teplotní šok)</strong> znamená zvýšení teploty teplé vody na <strong>70–80 °C</strong> a její oběh celým systémem až po dobu 3 dnů, přičemž na výtocích nesmí teplota klesnout pod 65 °C a každý kohoutek se postupně odpouští nejméně 5 minut při plné teplotě. SZÚ upozorňuje, že účinek je jen krátkodobý a ne všechna potrubí to snesou bez poškození; dnes se proto používá méně a doplňuje ho chemická dezinfekce (chlor, oxid chloričitý). Státní energetická inspekce krátkodobé přehřátí za účelem likvidace legionel nepovažuje za porušení pravidel dodávky, pokud je v provozním řádu a odběratelé o něm vědí. <strong>Pokud dům ohlásí dezinfekci, dejte pozor na opaření</strong> – hlavně u dětí a seniorů.</p>

<p>Pro nemocnice, pobytová sociální zařízení a vybraná ubytovací zařízení (tzv. prioritní prostory) zákon nově ukládá zpracovat posouzení a řízení rizik vnitřního vodovodu a předložit ho krajské hygienické stanici <strong>do 30. června 2028</strong>. SZÚ stejný postup doporučuje i ostatním budovám.</p>

<h2>Sprchové hlavice a perlátory</h2>

<p>Na sprchových hlavicích, hadicích a perlátorech se usazuje vodní kámen a biofilm, ve kterém se bakterie dobře drží. Proto:</p>
<ul>
<li>hlavice a perlátory pravidelně odvápňujte (například octem nebo přípravkem na vodní kámen) a důkladně opláchněte horkou vodou;</li>
<li>silně zanesené nebo poškozené hlavice a hadice vyměňte;</li>
<li>osobám s výrazně oslabenou imunitou SZÚ doporučuje dávat přednost koupeli před sprchou, pravidelně měnit nebo dezinfikovat hlavice a perlátory, čistit zvlhčovače vzduchu a klimatizace a vyhýbat se vířivkám.</li>
</ul>

<h2>Vlastní bojler nebo ohřívač: jak ho nastavit</h2>

<ul>
<li><strong>Zásobníkový ohřívač (bojler)</strong> nastavte tak, aby voda v zásobníku měla <strong>kolem 60 °C</strong>. Úsporné režimy s trvalou teplotou kolem 40–45 °C vytvářejí ideální podmínky pro legionely.</li>
<li>Pokud chcete kvůli úsporám topit níž, využijte <strong>funkci proti legionele</strong>, kterou mnoho ohřívačů a tepelných čerpadel má – pravidelně (třeba jednou týdně) ohřeje zásobník na vyšší teplotu. Podrobnosti najdete v návodu výrobce.</li>
<li><strong>Průtokový ohřívač</strong> vodu neskladuje; vyhláška riziko legionel u ohřevu v místě spotřeby průtokovými ohřívači považuje za nízké.</li>
<li><strong>Opaření:</strong> při 60 °C v zásobníku chraňte děti a seniory termostatickou baterií nebo směšovacím ventilem, který omezí teplotu na výtoku.</li>
<li>Zásobník pravidelně odkalujte a nechte servisovat podle návodu.</li>
</ul>

<h2>Jak zjistit, jestli máte teplou vodu v pořádku</h2>

<ol>
<li><strong>Změřte teplotu.</strong> Nechte teplou vodu téct 1 minutu (stejně se odebírají vzorky podle vyhlášky) a změřte ji kuchyňským teploměrem v hrnku. Pod 50 °C je to hygienicky málo, pod 45 °C mezi 6. a 22. hodinou i porušení pravidel dodávky.</li>
<li><strong>Nahlaste to správci domu nebo SVJ</strong> s naměřenými hodnotami a časy. Často jde o nevyváženou cirkulaci nebo nastavení předávací stanice.</li>
<li><strong>Rozbor na legionely</strong> provádí akreditovaná laboratoř. Výsledek má smysl jen se znalostí místa a způsobu odběru – domluvte ho přes správce, ne samostatně.</li>
<li>Dodržování teplot dodávky kontroluje Státní energetická inspekce, kvalitu vody ve veřejných budovách krajská hygienická stanice. Pravidla vytápění shrnuje článek <a href="rada:topna-sezona-pravidla">Topná sezóna: pravidla a teploty</a>.</li>
</ol>

<p>Pokud teplá voda neteče vůbec, postupujte podle návodu <a href="/netopi-teplo-co-delat">Netopí nebo neteče teplá voda</a>.</p>

<h2>Časté omyly</h2>
<ul>
<li><strong>„Legionelu chytím, když se napiju teplé vody.“</strong> Ne, nakazit se lze jen vdechnutím aerosolu.</li>
<li><strong>„Úspornější je mít bojler na 40 °C.“</strong> Ušetříte, ale vytváříte ideální prostředí pro legionely.</li>
<li><strong>„Studená voda je bez rizika.“</strong> Pokud se v potrubí ohřeje nad 20–25 °C, může být rizikem také.</li>
<li><strong>„Za legionely v bytě může teplárna.“</strong> Za rozvody v domě odpovídá vlastník budovy, za ohřev výrobce teplé vody.</li>
</ul>`,
    faq: [
      ["Jakou teplotu musí mít teplá voda z kohoutku?", "Podle vyhlášky č. 194/2007 Sb. 45 až 60 °C na výtoku, denně nejméně od 6 do 22 hodin. Hygienická vyhláška č. 252/2004 Sb. doporučuje, aby po odtočení neklesla pod 50 °C, optimálně byla nad 55 °C."],
      ["Při jaké teplotě hyne legionela?", "Podle SZÚ se legionely množí hlavně při 25–45 °C. Při 55 °C hynou za 5 až 6 hodin, při 60 °C za 32 minut, při 66 °C za 2 minuty a při 70–80 °C okamžitě."],
      ["Můžu se nakazit legionelou pitím vody?", "Ne. Legionelóza se přenáší vdechnutím drobných kapiček vody, typicky ve sprše, vířivce nebo ze zvlhčovače. Pitím vody se nakazit nelze a nemoc se nešíří z člověka na člověka."],
      ["Na kolik stupňů nastavit bojler kvůli legionele?", "Doporučuje se, aby voda v zásobníku měla kolem 60 °C a z kohoutku tekla nejméně 50 °C. Pokud topíte níž, využijte funkci proti legionele, která zásobník pravidelně přehřeje."],
      ["Co dělat s teplou vodou po návratu z dovolené?", "Nechte teplou i studenou vodu na všech kohoutcích a ve sprše odtéct, dokud se teplota neustálí, obvykle 1 až 3 minuty. Sprchovou hlavici držte nízko, aby se netvořila mlha, a koupelnu vyvětrejte."],
    ],
  },
  en: {
    slug: "hot-water-temperature-legionella",
    title: "Hot water temperature and Legionella: how hot should taps be",
    h1: "Hot water temperature and Legionella: what Czech rules require and how to protect yourself",
    desc: "How hot tap water must be under Czech Decrees 194/2007 and 252/2004, why 50–55 °C protects against Legionella, risks after shutdowns and boiler settings.",
    lead: "Under the Czech heating rules hot water should reach 45 to 60 °C at the tap, but the hygiene regulation recommends at least 50 °C, ideally over 55 °C. The reason is Legionella – bacteria that multiply in lukewarm water and caused 620 cases of illness in Czechia in 2024.",
    body: `<p>Hot water temperature is not just a matter of comfort. <strong>Legionella</strong> bacteria multiply in lukewarm water and, when tiny droplets are inhaled – typically in the shower – they can cause severe pneumonia. Czechia has two different rules on hot water temperature, and it helps to know what each says.</p>

<h2>How hot must hot water be under Czech rules?</h2>

<table>
<thead><tr><th>Regulation</th><th>What it requires</th><th>Applies to</th></tr></thead>
<tbody>
<tr><td>Decree No. 194/2007 Coll. (rules for heating and hot water supply)</td><td><strong>45 to 60 °C</strong> at the consumer's tap, daily at least from 6:00 to 22:00; short drops allowed only at peak times</td><td>hot water supply in buildings with central preparation (district heating, building boiler house)</td></tr>
<tr><td>Decree No. 252/2004 Coll. (hygiene requirements for drinking and hot water), Annex 2</td><td>Recommended value <strong>55 °C</strong>; after running the tap the temperature <strong>should not fall below 50 °C (ideally above 55 °C)</strong> to limit Legionella growth</td><td>hot water made from drinking water as part of a business or the activity of a legal entity</td></tr>
</tbody>
</table>

<p>Decree No. 252/2004 Coll. is still in force – the current version has applied since 12 January 2026. In 2023 amendment No. 371/2023 Coll. added Legionella risk assessment for building water systems. The Public Health Protection Act (No. 258/2000 Coll.) makes the <strong>hot water producer</strong> responsible for meeting hot water hygiene limits – in a building on district heating, whoever heats the water in the substation (the heat company, or the building if it owns the substation). How the system is organised is explained in <a href="rada:jak-funguje-dalkove-vytapeni">How district heating works</a>.</p>

<p>The practical conclusion: water at 45 °C still meets the heating rules but is too cool from a hygiene point of view. <strong>A safe target is at least 50 °C at the tap after briefly running it</strong>, and 55–60 °C in the heater or tank.</p>

<h3>The Legionella limit</h3>

<p>For hot water made from drinking water the decree sets a limit of <strong>100 CFU (colony-forming units) of Legionella spp. per 100 ml</strong>. It is a binding limit in healthcare facilities, residential social care, accommodation facilities and swimming pool showers. For other buildings, including blocks of flats, it is a recommended value to be pursued by technical measures. In hospital wards with severely immunocompromised patients the limit is zero. The National Institute of Public Health (Státní zdravotní ústav, SZÚ) points out that 100 CFU is not a health-based threshold but an agreed indicator value above which corrective action is required.</p>

<h2>Why 50–55 °C: how temperature affects Legionella</h2>

<p>According to SZÚ, Legionella normally survive and multiply at <strong>25 to 45 °C</strong>, best at <strong>32 to 42 °C</strong> – exactly the temperature of lukewarm water standing in pipes. They form a slimy biofilm on pipe walls that protects them even from disinfection.</p>

<table>
<thead><tr><th>Water temperature</th><th>Effect on Legionella (per SZÚ)</th></tr></thead>
<tbody>
<tr><td>25–45 °C</td><td>survive and multiply, optimum 32–42 °C</td></tr>
<tr><td>55 °C</td><td>die within 5 to 6 hours</td></tr>
<tr><td>60 °C</td><td>die within 32 minutes</td></tr>
<tr><td>66 °C</td><td>die within 2 minutes</td></tr>
<tr><td>70–80 °C</td><td>die instantly (thermal disinfection)</td></tr>
</tbody>
</table>

<p>So 55–60 °C does not kill Legionella instantly, but it prevents them from multiplying. SZÚ cites the World Health Organization's recommendation to keep hot water in the system above 50 °C (equivalent to at least 60 °C leaving the heater) and cold water ideally below 20 °C.</p>

<h2>Legionellosis: what it is and who is at risk</h2>

<p>Legionellosis takes two forms:</p>
<ul>
<li><strong>Legionnaires' disease</strong> – pneumonia, often starting with a dry cough, fever, muscle aches and headache; it can affect the kidneys and nervous system, sometimes with diarrhoea or confusion. The incubation period is <strong>2 to 10 days</strong>, usually 5–6.</li>
<li><strong>Pontiac fever</strong> – a milder, flu-like form with symptoms after 5 to 72 hours, usually clearing up on its own within 2–5 days.</li>
</ul>

<p><strong>How you get infected:</strong> by inhaling aerosol containing Legionella – in the shower, from a hot tub, humidifier or air conditioning. Rarely by inhaling water when someone has swallowing difficulties. <strong>You cannot catch it by drinking water</strong>, and it <strong>does not spread from person to person</strong>.</p>

<p><strong>Who is at risk:</strong> people over 50, those with weakened immunity, chronic lung or kidney disease, diabetes or cancer, people treated with corticosteroids or immunosuppressants, and smokers; men are affected more often. SZÚ puts the fatality rate at roughly 5–15 % depending on age and health.</p>

<p><strong>How many cases in Czechia:</strong> the number is rising. In 2024 there were <strong>620 cases, including 95 deaths</strong>, most in the 75+ age group (331 cases, 60 deaths). SZÚ links the rising risk partly to efforts to save on water and energy – that is, to lowering hot water temperatures.</p>

<h2>The biggest risk: standing water after shutdowns and holidays</h2>

<p>Legionella multiply most where water stands and cools: in pipes after a hot water shutdown, in a flat after a holiday, in rarely used taps and dead-end pipes. SZÚ therefore includes <strong>running the water not only before use but also, for example, after returning from holiday</strong> among its prevention measures.</p>

<p>Recommended steps after a shutdown or a longer absence:</p>
<ol>
<li>Open the hot water at every tap, shower and bath in turn and let it run until it is hot and the temperature is steady – usually 1 to 3 minutes, longer for distant outlets.</li>
<li>Run the shower with the head lying in the bottom of the tub or tray so that no mist forms, and ventilate the room.</li>
<li>Do the same with cold water, which may have warmed up in the pipes.</li>
<li>Flush a rarely used tap (in a guest room, say) at least once a week – as the WHO also recommends.</li>
</ol>
<p>What happens during summer shutdowns and how to get through them is covered in <a href="rada:letni-odstavka-teple-vody">Summer hot water shutdowns</a>.</p>

<h2>Thermal disinfection and other measures in the building</h2>

<p>The owner or operator of the building, not the water or heat company, is responsible for the hot water pipes inside it. For operators SZÚ recommends, among other things:</p>
<ul>
<li>water leaving the heater at <strong>at least 55 °C (ideally 60 °C)</strong> and <strong>at least 50 °C</strong> at the tap after running;</li>
<li>water returning from the circulation loop should not be more than <strong>5 °C</strong> cooler than water leaving the heater;</li>
<li>cold water should not exceed <strong>20 °C</strong> after running for two minutes;</li>
<li>disconnecting dead-end and unused pipes and tanks, and regularly flushing sediment out of tanks.</li>
</ul>

<p><strong>Thermal disinfection (thermal shock)</strong> means raising the hot water temperature to <strong>70–80 °C</strong> and circulating it through the whole system for up to 3 days, with outlet temperatures not falling below 65 °C and each tap run for at least 5 minutes at full temperature. SZÚ notes that the effect is only short-lived and not all pipes withstand it without damage, so it is used less today and supplemented with chemical disinfection (chlorine, chlorine dioxide). The State Energy Inspection (Státní energetická inspekce, SEI) does not consider short-term overheating to kill Legionella a breach of the supply rules if it is set out in the operating rules and customers are informed. <strong>If your building announces disinfection, beware of scalding</strong> – especially children and elderly people.</p>

<p>Hospitals, residential social care facilities and selected accommodation facilities (so-called priority premises) are now required by law to carry out a risk assessment of their internal water systems and submit it to the regional public health authority (krajská hygienická stanice) <strong>by 30 June 2028</strong>. SZÚ recommends the same approach for other buildings.</p>

<h2>Shower heads and tap aerators</h2>

<p>Limescale and biofilm build up on shower heads, hoses and tap aerators, giving bacteria a foothold. So:</p>
<ul>
<li>descale shower heads and aerators regularly (with vinegar or a descaler, for example) and rinse thoroughly with hot water;</li>
<li>replace heavily scaled or damaged heads and hoses;</li>
<li>for people with severely weakened immunity SZÚ recommends baths rather than showers, regularly replacing or disinfecting shower heads and aerators, cleaning humidifiers and air conditioning, and avoiding hot tubs.</li>
</ul>

<h2>Your own boiler or water heater: how to set it</h2>

<ul>
<li>Set a <strong>storage water heater</strong> so that water in the tank is <strong>around 60 °C</strong>. Eco modes that keep the water permanently at around 40–45 °C create ideal conditions for Legionella.</li>
<li>If you want to run it cooler to save energy, use the <strong>anti-Legionella function</strong> found on many heaters and heat pumps, which periodically (for example weekly) heats the tank to a higher temperature. See the manufacturer's manual.</li>
<li>An <strong>instantaneous water heater</strong> does not store water; the decree regards the Legionella risk of point-of-use instantaneous heaters as low.</li>
<li><strong>Scalding:</strong> with 60 °C in the tank, protect children and elderly people with a thermostatic mixer tap or valve that limits the outlet temperature.</li>
<li>Flush sediment out of the tank regularly and have it serviced according to the manual.</li>
</ul>

<h2>How to check your hot water</h2>

<ol>
<li><strong>Measure the temperature.</strong> Let the hot water run for 1 minute (the same way official samples are taken) and measure it with a kitchen thermometer in a mug. Below 50 °C is too low from a hygiene point of view; below 45 °C between 6:00 and 22:00 also breaches the supply rules.</li>
<li><strong>Report it to the building manager or owners' association (SVJ)</strong> with your readings and times. The cause is often an unbalanced circulation loop or the substation settings.</li>
<li><strong>Legionella testing</strong> is done by an accredited laboratory. Results only make sense if you know where and how the sample was taken – arrange it through the building manager rather than on your own.</li>
<li>Compliance with supply temperatures is checked by the State Energy Inspection; water quality in public buildings by the regional public health authority. The heating rules are summarised in <a href="rada:topna-sezona-pravidla">Heating season rules and temperatures</a>.</li>
</ol>

<p>If there is no hot water at all, follow <a href="/en/no-heating-what-to-do">No heating or hot water – what to do</a>.</p>

<h2>Common misconceptions</h2>
<ul>
<li><strong>"I can catch Legionella by drinking hot water."</strong> No, infection only happens by inhaling aerosol.</li>
<li><strong>"Setting the boiler to 40 °C is more economical."</strong> It saves energy but creates ideal conditions for Legionella.</li>
<li><strong>"Cold water carries no risk."</strong> If it warms above 20–25 °C in the pipes, it can be a risk too.</li>
<li><strong>"The heating plant is to blame for Legionella in my flat."</strong> The building owner is responsible for the pipes inside, and the hot water producer for the heating.</li>
</ul>`,
    faq: [
      ["How hot should hot water from the tap be in Czechia?", "Decree No. 194/2007 Coll. requires 45 to 60 °C at the tap, daily at least from 6:00 to 22:00. The hygiene Decree No. 252/2004 Coll. recommends that it should not fall below 50 °C after running, ideally above 55 °C."],
      ["At what temperature does Legionella die?", "According to SZÚ, Legionella multiply mainly at 25–45 °C. At 55 °C they die within 5 to 6 hours, at 60 °C within 32 minutes, at 66 °C within 2 minutes and at 70–80 °C instantly."],
      ["Can you catch Legionella from drinking water?", "No. Legionellosis is caught by inhaling tiny water droplets, typically in a shower, hot tub or from a humidifier. You cannot catch it by drinking water and it does not spread from person to person."],
      ["What temperature should I set my boiler to because of Legionella?", "The water in the tank should be around 60 °C and at least 50 °C at the tap. If you run it cooler, use the anti-Legionella function that periodically heats the tank to a higher temperature."],
      ["What should I do with the water after coming back from holiday?", "Run both hot and cold water at every tap and shower until the temperature is steady, usually 1 to 3 minutes. Keep the shower head low so that no mist forms, and air the bathroom."],
    ],
  },
};
