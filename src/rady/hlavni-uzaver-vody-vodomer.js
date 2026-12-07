// Rada: hlavní uzávěr vody, vodoměr a vodovodní přípojka – co je čí a co dělat při úniku – zdroje ověřeny 5. 12. 2026
export default {
  id: "hlavni-uzaver-vody-vodomer",
  category: "voda",
  sources: [
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích (§ 2, 3, 8, 10, 16, 17) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "Vyhláška č. 428/2001 Sb., kterou se provádí zákon o vodovodech a kanalizacích – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-428" },
    { name: "Statutární město Olomouc – Ochrana vodoměru před poškozením (rady Středomoravské vodárenské)", url: "https://www.olomouc.eu/aktualni-informace/aktuality/4933" },
    { name: "SZÚ – Doporučení k péči o vnitřní vodovody (2025, zveřejnila KHS Středočeského kraje)", url: "https://khsstc.cz/wp-content/uploads/2025/06/Doporuceni_SZU_pece_o_vnitrni_vodovody_20250620.pdf" },
  ],
  cs: {
    slug: "hlavni-uzaver-vody-vodomer-pripojka",
    title: "Hlavní uzávěr vody a vodoměr: kde je najdete a co je čí",
    h1: "Hlavní uzávěr vody, vodoměr a vodovodní přípojka: kde je najdete, jak je zavřít a kdo za co odpovídá",
    desc: "Kde je hlavní uzávěr vody v domě i v bytě, jak ho zavřít při prasklé trubce, komu patří vodoměr a přípojka, jak protáčet ventily a poznat únik vody.",
    lead: "Když praskne trubka, rozhodují minuty. Vyplatí se vědět předem, kde máte hlavní uzávěr vody, jak ho zavřít a co z vodovodního zařízení patří vám a co vodárně.",
    body: `<h2>Co je čí: přípojka, vodoměr, vnitřní vodovod</h2>
<p>Cesta vody z ulice do vašeho kohoutku má tři části a zákon č. 274/2001 Sb., o vodovodech a kanalizacích, u každé určuje, komu patří a kdo se o ni stará:</p>
<table>
<thead><tr><th>Část</th><th>Co to je</th><th>Komu patří</th><th>Kdo opravuje</th></tr></thead>
<tbody>
<tr><td>Vodovodní řad</td><td>potrubí v ulici</td><td>vlastník vodovodu (obec, svazek obcí, vodárenská společnost)</td><td>provozovatel</td></tr>
<tr><td>Vodovodní přípojka</td><td>úsek od odbočení z řadu k vodoměru, a není-li vodoměr, k vnitřnímu uzávěru (§ 3 odst. 1)</td><td>u přípojek zřízených od roku 2002 ten, kdo ji na své náklady pořídil – obvykle odběratel (§ 3 odst. 6); u starších vlastník připojeného pozemku nebo stavby, neprokáže-li se opak (§ 3 odst. 3)</td><td>v pozemcích veřejného prostranství (chodník, silnice) provozovatel ze svých nákladů (§ 3 odst. 7); na vašem pozemku vlastník přípojky</td></tr>
<tr><td>Vodoměr</td><td>stanovené měřidlo na konci přípojky</td><td>vlastník vodovodu (§ 16 odst. 2)</td><td>osazení, údržbu a výměnu provádí provozovatel (§ 16 odst. 3)</td></tr>
<tr><td>Vnitřní vodovod</td><td>potrubí na pozemku nebo ve stavbě, které navazuje na konec přípojky (§ 2 odst. 7)</td><td>vlastník nemovitosti</td><td>vlastník nemovitosti (instalatér na jeho náklady)</td></tr>
</tbody>
</table>
<p>Ještě dvě drobnosti ze zákona: materiál na odbočení přípojky a <strong>uzávěr vodovodní přípojky</strong> hradí vlastník vodovodu (§ 8 odst. 5). Uzávěr přípojky v ulici – šoupě pod malým litinovým poklopem v chodníku nebo silnici – obsluhuje vodárna a odběratel s ním manipulovat nemá. Druhá drobnost: vodoměr je majetek vodárny, ale <strong>chránit ho před poškozením musíte vy</strong>, a to i před mrazem (§ 17 odst. 2). Nedostatečná ochrana vodoměru se podle § 10 dokonce považuje za neoprávněný odběr.</p>
<p>V bytových domech bývají v jednotlivých bytech ještě <strong>bytové (podružné) vodoměry</strong>. Ty nepatří vodárně, ale vlastníkovi domu a slouží jen k rozúčtování nákladů mezi byty. Vodárna účtuje podle hlavního domovního vodoměru.</p>

<h2>Jak vypadá vodoměrná sestava</h2>
<p>Hlavní vodoměr obvykle není jen samotné měřidlo, ale sestava několika dílů za sebou ve směru toku vody:</p>
<ol>
<li><strong>uzávěr před vodoměrem</strong> (hlavní uzávěr),</li>
<li>případně <strong>filtr</strong>, který zachytává písek a rez,</li>
<li><strong>vodoměr</strong> s plombou,</li>
<li><strong>uzávěr za vodoměrem</strong> s vypouštěcím ventilem,</li>
<li><strong>zpětná klapka</strong>, která brání zpětnému toku vody z domu do sítě.</li>
</ol>
<p>Rady Středomoravské vodárenské, které zveřejnilo město Olomouc, popisují smysl jednotlivých dílů: filtr chrání vodoměr i vnitřní rozvod před mechanickými nečistotami (zanesený filtr se projeví poklesem tlaku) a zpětná klapka chrání vodoměr před poškozením horkou vodou při zpětném toku. Konkrétní podobu sestavy a umístění vodoměru stanoví technické podmínky vaší vodárny; podle § 17 odst. 1 zákona musí odběratel podmínky umístění vodoměru dodržet.</p>

<h2>Kde najdete hlavní uzávěr vody</h2>
<h3>V rodinném domě</h3>
<ul>
<li><strong>ve sklepě nebo technické místnosti</strong>, obvykle u obvodové zdi směrem k ulici, kudy přípojka vstupuje do domu;</li>
<li><strong>ve vodoměrné šachtě</strong> na pozemku, pokud je dům daleko od ulice nebo nemá vhodný prostor uvnitř – šachta bývá u plotu nebo za vstupní brankou, kryje ji poklop;</li>
<li><strong>v garáži, kotelně nebo pod schody</strong> u novějších domů;</li>
<li>ve výklenku ve zdi za dvířky.</li>
</ul>
<h3>V bytovém domě</h3>
<ul>
<li><strong>hlavní uzávěr domu</strong> je u domovního vodoměru, nejčastěji ve sklepě nebo v suterénu; klíč od místnosti mívá správce nebo výbor SVJ;</li>
<li><strong>uzávěry vašeho bytu</strong> jsou obvykle v instalačním jádru nebo šachtě za dvířky v koupelně, na WC nebo v kuchyni, u bytových vodoměrů studené a teplé vody;</li>
<li><strong>místní uzávěry</strong> – rohové ventily pod umyvadlem a dřezem, u WC nádržky, pračky, myčky a bojleru. Pokud uniká voda jen z jednoho spotřebiče, stačí zavřít ten.</li>
</ul>
<p>Udělejte si to hned: najděte uzávěry, vyzkoušejte je a ukažte je všem v domácnosti. Pokud jsou v zamčené místnosti, zjistěte, kde je klíč. Když voda zaplavuje byt, nebudete mít čas hledat.</p>

<h2>Jak zavřít vodu při prasklé trubce</h2>
<ol>
<li><strong>Zavřete nejbližší uzávěr</strong> před místem úniku. Pokud nevíte, kde uniká, zavřete uzávěr bytu, případně hlavní uzávěr domu nebo uzávěr za vodoměrem.</li>
<li><strong>Kulový ventil s pákou</strong> zavřete otočením o čtvrt otáčky; páka napříč potrubí znamená zavřeno, po směru potrubí otevřeno.</li>
<li><strong>Ventil nebo šoupě s kolečkem</strong> zavírejte otáčením doprava (ve směru hodinových ručiček) až na doraz. Nepřetahujte silou ani klíčem – staré ventily se dají ulomit.</li>
<li><strong>Vypněte elektřinu</strong> v zasažené části bytu, pokud voda teče k zásuvkám, svítidlům nebo spotřebičům. Do vody u elektrických zařízení nesahejte.</li>
<li><strong>Vypněte ohřev vody</strong> – bojler nebo kotel bez přívodu vody by neměl dále hřát; řiďte se návodem.</li>
<li><strong>Otevřete kohoutek</strong> v nejnižším místě, aby z potrubí odtekla zbývající voda a klesl tlak.</li>
<li><strong>Zavolejte instalatéra</strong>, v bytovém domě také správce a varujte sousedy pod vámi.</li>
<li><strong>Zdokumentujte škodu</strong> – fotografie, video, stav vodoměru – a co nejdřív ji nahlaste pojišťovně.</li>
</ol>
<p>Pokud se uzávěr nedá zavřít nebo stále protéká, zavřete další uzávěr blíž k vodoměru. Pokud uniká voda <strong>před vodoměrem</strong> nebo na přípojce a nemáte uzávěr, kterým ji zastavíte, volejte <strong>poruchovou linku vodárny</strong> – uzavře přípojku v ulici.</p>
<p>Pokud voda neteče vůbec a nevíte proč, projděte návod <a href="/netece-voda-co-delat">Neteče voda – co dělat</a>; pro byty je určen článek <a href="rada:bez-vody-v-byte">Bez vody v bytě</a>.</p>

<h2>Údržba: proč ventily protáčet</h2>
<p>Ventily, se kterými se roky nehýbe, zarostou vodním kamenem a rzí. Ve chvíli, kdy je potřebujete, se nedají zavřít nebo po zavření protékají či se ulomí. Proto:</p>
<ul>
<li><strong>pravidelně uzávěry zavřete a otevřete</strong>. Středomoravská vodárenská doporučuje uzávěry před vodoměrem i za ním otevřít a zavřít alespoň jednou za měsíc; pokud se vám to zdá často, udělejte to aspoň několikrát do roka, třeba při střídání letního a zimního času;</li>
<li>ventil s kolečkem po úplném otevření vraťte o čtvrt až půl otáčky zpět, aby se nezadřel v krajní poloze (běžná instalatérská praxe);</li>
<li><strong>zpětnou klapku kontrolujte alespoň jednou ročně</strong>: podle rad vodárny zavřete uzávěr za vodoměrem a otevřete jeho vypouštění – pokud z vnitřního vodovodu nevyteče voda, klapka funguje;</li>
<li>když po letech klesne tlak v celém domě, může být zanesený <strong>filtr</strong> u vodoměru. Filtr před vodoměrem bývá součástí vodoměrné sestavy vodárny – nahlaste to jí; filtr za vodoměrem můžete vyčistit sami;</li>
<li>ztuhlý nebo protékající ventil za vodoměrem nechte vyměnit instalatérem. Výměna ventilu před vodoměrem vyžaduje uzavření přípojky, domluvte ji s vodárnou.</li>
</ul>

<h2>Vodoměrná šachta</h2>
<p>Vodoměrná šachta je podzemní prostor na pozemku odběratele, kde je osazen vodoměr, pokud ho nelze umístit v budově. Požadavky na ni (rozměry, vstup, hloubku) stanoví technické podmínky provozovatele; vyhláška č. 428/2001 Sb. v § 36a ukládá, aby informace pro odběratele obsahovaly i požadavky na vodoměrnou šachtu. Šachtu obvykle buduje a udržuje vlastník nemovitosti.</p>
<p>Na co dbát:</p>
<ul>
<li><strong>šachta musí být přístupná</strong> – nezastavujte poklop, nezasypávejte ho zeminou a neparkujte na něm; vodárna musí mít k vodoměru přístup;</li>
<li><strong>chraňte ji před mrazem</strong> – podle rad Středomoravské vodárenské pomůže deska z polystyrenu připevněná na spodní stranu víka, minerální vata (ne skelná) nebo igelitový pytel s drceným polystyrenem; nepoužívejte materiály, které snadno hnijí;</li>
<li><strong>šachta má být suchá a těsně uzavřená</strong>, vstup chráněný před vnikáním povrchové vody;</li>
<li>v šachtě se mohou hromadit plyny a chybí v ní kyslík; do hluboké šachty sami nelezte, pokud nevíte, že je bezpečná.</li>
</ul>
<p>Zamrzlý vodoměr je jednou z nejčastějších zimních poruch. Co dělat, když zamrzne, a jak tomu předejít, popisuje článek <a href="rada:zamrzle-potrubi-vodomer">Zamrzlé potrubí a vodoměr</a>.</p>

<h2>Jak poznat skrytý únik vody</h2>
<ol>
<li>Zavřete všechny kohoutky a vypněte spotřebiče, které berou vodu (pračka, myčka, změkčovač).</li>
<li>Podívejte se na vodoměr. Většina vodoměrů má malé rychle se točící kolečko nebo hvězdičku – pokud se točí, voda někde teče.</li>
<li>Pro jistotu si večer zapište stav vodoměru a ráno, než kdokoli pustí vodu, ho porovnejte.</li>
<li>Pokud vodoměr točí, zavřete uzávěr za vodoměrem. Když se zastaví, únik je ve vnitřním vodovodu. Pak hledejte po jednotlivých větvích – nejčastěji protéká WC nádržka (poznáte podle stékající vody v míse) nebo kapající kohoutek.</li>
</ol>
<p>Únik <strong>za vodoměrem</strong> projde měřidlem a zaplatíte ho ve vodném i stočném. Únik <strong>na přípojce před vodoměrem</strong> vodoměr nezaznamená, ale poznáte ho podle mokrého místa na pozemku, propadlé zeminy nebo hluku proudící vody; nahlaste ho vodárně. Opravu přípojky na vašem pozemku platí vlastník přípojky, opravu ve veřejném prostranství provozovatel.</p>

<h2>Když odjíždíte</h2>
<ul>
<li>Na delší dobu zavřete uzávěr za vodoměrem nebo uzávěr bytu. Pojišťovny u škod způsobených vodou během nepřítomnosti často zkoumají, zda jste vodu zavřeli; podívejte se do pojistných podmínek.</li>
<li>V zimě v nevytápěném objektu (chata, chalupa) zavřete uzávěr před vodoměrem a vnitřní rozvod vypusťte – to doporučuje i Středomoravská vodárenská.</li>
<li>Po návratu nechte nejprve odtéct studenou vodu, dokud nebude chladná. SZÚ upozorňuje, že déletrvající stagnace vody v potrubí zvyšuje riziko mikrobiální kontaminace.</li>
</ul>

<h2>Časté omyly</h2>
<ul>
<li><strong>„Vodoměr je můj.“</strong> Ne, patří vlastníkovi vodovodu, vy ho jen chráníte. Zásahy do vodoměru a porušení plomby jsou zakázané.</li>
<li><strong>„Přípojka je vodárny.“</strong> Většinou ne – patří vlastníkovi připojené nemovitosti nebo tomu, kdo ji pořídil. Vodárna opravuje jen část ve veřejném prostranství.</li>
<li><strong>„Ventil zavřu, až bude potřeba.“</strong> Neprotáčený ventil v nouzi často nejde zavřít.</li>
<li><strong>„Vypouštěcí ventil za vodoměrem je zbytečný.“</strong> Slouží k vypuštění rozvodu před mrazem i ke kontrole zpětné klapky.</li>
</ul>
<p>Vaše práva vůči vodárně včetně přezkoušení vodoměru shrnuje článek <a href="rada:prava-odberatele-vody">Práva odběratele vody</a>.</p>`,
    faq: [
      ["Kde najdu hlavní uzávěr vody?", "V rodinném domě obvykle ve sklepě nebo technické místnosti u zdi směrem k ulici, případně ve vodoměrné šachtě na pozemku. V bytovém domě je hlavní uzávěr u domovního vodoměru ve sklepě, uzávěry bytu bývají v instalační šachtě v koupelně nebo na WC."],
      ["Komu patří vodovodní přípojka?", "Přípojky zřízené od roku 2002 patří tomu, kdo je na své náklady pořídil, obvykle vlastníkovi nemovitosti. U starších přípojek je vlastníkem vlastník připojeného pozemku nebo stavby. Část ve veřejném prostranství opravuje provozovatel."],
      ["Komu patří vodoměr?", "Hlavní vodoměr patří vlastníkovi vodovodu a osazuje ho, udržuje a vyměňuje provozovatel. Odběratel ho musí chránit před poškozením a mrazem a nesmí do něj zasahovat."],
      ["Jak často protáčet hlavní uzávěr vody?", "Středomoravská vodárenská doporučuje uzávěry otevřít a zavřít alespoň jednou za měsíc. Minimálně to udělejte několikrát do roka, jinak ventil v nouzi nemusí jít zavřít."],
      ["Jak poznám únik vody za vodoměrem?", "Zavřete všechny kohoutky a sledujte malé kolečko nebo hvězdičku na vodoměru. Pokud se točí, voda někde uniká. Porovnejte také stav vodoměru večer a ráno."],
    ],
  },
  en: {
    slug: "main-stop-valve-water-meter-service-pipe",
    title: "Main water stop valve and meter: where they are, who owns what",
    h1: "Main stop valve, water meter and service pipe: where to find them, how to shut off the water and who is responsible for what",
    desc: "Where the main water stop valve is in a house or flat, how to shut it when a pipe bursts, who owns the meter and service pipe, and how to spot a hidden leak.",
    lead: "When a pipe bursts, minutes matter. It is worth knowing in advance where your main stop valve is, how to close it, and which parts of the water installation belong to you and which to the water company.",
    body: `<h2>Who owns what: service pipe, meter, internal plumbing</h2>
<p>Water travels from the street to your tap in three stages, and the Czech Water Supply and Sewerage Act (zákon č. 274/2001 Sb., o vodovodech a kanalizacích) sets out who owns and looks after each one:</p>
<table>
<thead><tr><th>Part</th><th>What it is</th><th>Who owns it</th><th>Who repairs it</th></tr></thead>
<tbody>
<tr><td>Water main (<em>vodovodní řad</em>)</td><td>the pipe in the street</td><td>the network owner (municipality, association of municipalities, water company)</td><td>the operator</td></tr>
<tr><td>Service pipe (<em>vodovodní přípojka</em>)</td><td>the section from the branch off the main to the water meter, or to the internal stop valve if there is no meter (section 3(1))</td><td>for connections built since 2002, whoever paid for it – usually the customer (section 3(6)); for older ones, the owner of the connected land or building unless proven otherwise (section 3(3))</td><td>in public spaces (pavement, road) the operator at its own cost (section 3(7)); on your land, the owner of the service pipe</td></tr>
<tr><td>Water meter (<em>vodoměr</em>)</td><td>a legally controlled meter at the end of the service pipe</td><td>the network owner (section 16(2))</td><td>installed, maintained and replaced by the operator (section 16(3))</td></tr>
<tr><td>Internal plumbing (<em>vnitřní vodovod</em>)</td><td>pipes on the property or in the building, starting where the service pipe ends (section 2(7))</td><td>the property owner</td><td>the property owner (a plumber at their cost)</td></tr>
</tbody>
</table>
<p>Two more details from the Act. The fittings for the branch and the <strong>service pipe stop valve</strong> are paid for by the network owner (section 8(5)). The service valve in the street – a gate valve under a small cast iron cover in the pavement or road – is operated by the water company, and customers should not touch it. Second, the meter belongs to the water company, but <strong>you must protect it from damage</strong>, including frost (section 17(2)). Under section 10, failing to protect the meter adequately even counts as unauthorised water use.</p>
<p>Blocks of flats often also have <strong>individual flat meters</strong> (sub-meters, <em>podružné vodoměry</em>). These do not belong to the water company but to the building owner and are used only to split costs between flats. The water company bills according to the main building meter.</p>

<h2>What a meter assembly looks like</h2>
<p>The main meter is usually not just the meter itself, but an assembly of several parts in the direction of flow:</p>
<ol>
<li>a <strong>stop valve before the meter</strong> (the main stop valve),</li>
<li>sometimes a <strong>strainer</strong> that catches sand and rust,</li>
<li>the <strong>meter</strong> with a seal,</li>
<li>a <strong>stop valve after the meter</strong> with a drain cock,</li>
<li>a <strong>non-return valve</strong> that stops water flowing back from the building into the network.</li>
</ol>
<p>Advice from the water company Středomoravská vodárenská, published by the city of Olomouc, explains the purpose of the parts: the strainer protects the meter and internal plumbing from debris (a clogged strainer shows up as a drop in pressure), and the non-return valve protects the meter from hot water damage if water flows backwards. The exact layout and meter location are set by your water company's technical conditions; under section 17(1) of the Act the customer must comply with them.</p>

<h2>Where to find the main stop valve</h2>
<h3>In a house</h3>
<ul>
<li><strong>in the cellar or utility room</strong>, usually by the outside wall facing the street, where the service pipe enters the building;</li>
<li><strong>in a meter chamber</strong> (<em>vodoměrná šachta</em>) on the property if the house is far from the street or has no suitable space inside – usually near the fence or garden gate, under a cover;</li>
<li><strong>in the garage, boiler room or under the stairs</strong> in newer houses;</li>
<li>in a wall recess behind a small door.</li>
</ul>
<h3>In a block of flats</h3>
<ul>
<li>the <strong>building's main stop valve</strong> is next to the building meter, usually in the cellar or basement; the building manager or owners' association committee normally has the key;</li>
<li><strong>your flat's stop valves</strong> are usually in the service duct behind a small door in the bathroom, toilet or kitchen, next to the flat's cold and hot water meters;</li>
<li><strong>local valves</strong> – angle valves under the basin and sink, at the toilet cistern, washing machine, dishwasher and water heater. If only one appliance is leaking, closing its valve is enough.</li>
</ul>
<p>Do it now: find the valves, try them and show everyone in the household. If they are in a locked room, find out where the key is. When water is flooding the flat, there will be no time to search.</p>

<h2>How to shut off the water when a pipe bursts</h2>
<ol>
<li><strong>Close the nearest valve</strong> upstream of the leak. If you do not know where it is leaking, close the flat's valve, or the building's main valve or the valve after the meter.</li>
<li><strong>A lever ball valve</strong> closes with a quarter turn; the lever across the pipe means closed, along the pipe means open.</li>
<li><strong>A valve with a round handle</strong> closes clockwise until it stops. Do not force it or use a wrench – old valves can snap.</li>
<li><strong>Switch off the electricity</strong> in the affected part of the flat if water is reaching sockets, lights or appliances. Do not touch water near electrical equipment.</li>
<li><strong>Switch off water heating</strong> – a water heater or boiler should not keep heating without a water supply; follow the instructions.</li>
<li><strong>Open a tap</strong> at the lowest point so the remaining water drains and the pressure drops.</li>
<li><strong>Call a plumber</strong>; in a block of flats also call the building manager and warn the neighbours below.</li>
<li><strong>Document the damage</strong> – photos, video, the meter reading – and report it to your insurer as soon as possible.</li>
</ol>
<p>If the valve will not close or still lets water through, close the next valve closer to the meter. If water is leaking <strong>before the meter</strong> or from the service pipe and you have no valve to stop it, call the <strong>water company's fault line</strong> – it will close the service valve in the street.</p>
<p>If there is no water at all and you do not know why, follow the guide <a href="/en/no-water-what-to-do">No water – what to do</a>; for flats there is also the article <a href="rada:bez-vody-v-byte">No water in your flat</a>.</p>

<h2>Maintenance: why valves need exercising</h2>
<p>Valves that are not moved for years seize up with limescale and rust. When you need them, they will not close, let water through when closed, or snap. So:</p>
<ul>
<li><strong>close and open the valves regularly</strong>. Středomoravská vodárenská recommends opening and closing the valves before and after the meter at least once a month; if that seems too often, do it at least a few times a year, for example when the clocks change;</li>
<li>after fully opening a valve with a round handle, turn it back a quarter to half a turn so it does not stick in the end position (common plumbing practice);</li>
<li><strong>check the non-return valve at least once a year</strong>: according to the water company's advice, close the valve after the meter and open its drain cock – if no water flows back out of the internal plumbing, the non-return valve works;</li>
<li>if, after some years, pressure drops throughout the building, the <strong>strainer</strong> by the meter may be clogged. A strainer before the meter is usually part of the water company's meter assembly – report it to them; you can clean a strainer after the meter yourself;</li>
<li>have a stiff or leaking valve after the meter replaced by a plumber. Replacing the valve before the meter means shutting off the service pipe, so arrange it with the water company.</li>
</ul>

<h2>Meter chamber</h2>
<p>A meter chamber is an underground pit on the customer's land where the meter is installed when it cannot be placed in the building. Its requirements (size, access, depth) are set by the operator's technical conditions; section 36a of Decree No. 428/2001 Sb. requires the information for customers to include requirements for the meter chamber. The chamber is usually built and maintained by the property owner.</p>
<p>What to watch out for:</p>
<ul>
<li><strong>keep the chamber accessible</strong> – do not build over or bury the cover or park on it; the water company must be able to reach the meter;</li>
<li><strong>protect it from frost</strong> – Středomoravská vodárenská's advice is a polystyrene board fixed to the underside of the lid, mineral wool (not glass wool) or a plastic bag filled with crushed polystyrene; avoid materials that rot easily;</li>
<li><strong>the chamber should be dry and tightly closed</strong>, with the entrance protected against surface water;</li>
<li>gases can accumulate in a chamber and oxygen may be lacking; do not climb into a deep chamber unless you know it is safe.</li>
</ul>
<p>A frozen meter is one of the most common winter faults. What to do when it freezes, and how to prevent it, is covered in <a href="rada:zamrzle-potrubi-vodomer">Frozen pipes and water meters</a>.</p>

<h2>How to spot a hidden leak</h2>
<ol>
<li>Turn off all taps and switch off appliances that use water (washing machine, dishwasher, water softener).</li>
<li>Look at the meter. Most meters have a small, fast-turning wheel or star – if it is moving, water is flowing somewhere.</li>
<li>To be sure, note the meter reading in the evening and compare it in the morning before anyone uses water.</li>
<li>If the meter is turning, close the valve after the meter. If it stops, the leak is in the internal plumbing. Then check branch by branch – most often it is a running toilet cistern (you can see water trickling into the bowl) or a dripping tap.</li>
</ol>
<p>A leak <strong>after the meter</strong> passes through it and you pay for it in both the water and sewage charges. A leak <strong>on the service pipe before the meter</strong> is not recorded, but you can spot it by a wet patch on your land, sunken soil or the sound of running water; report it to the water company. Repairs to the service pipe on your land are paid for by its owner, repairs in public spaces by the operator.</p>

<h2>When you go away</h2>
<ul>
<li>For longer absences, close the valve after the meter or your flat's valve. In water damage claims during absences, insurers often check whether you shut off the water; read your policy terms.</li>
<li>In winter, in an unheated property (a cottage, for example), close the valve before the meter and drain the internal pipes – Středomoravská vodárenská recommends this too.</li>
<li>When you return, run the cold water first until it is cold. SZÚ, the National Institute of Public Health (<em>Státní zdravotní ústav</em>), notes that water standing in pipes for a long time increases the risk of microbial contamination.</li>
</ul>

<h2>Common misconceptions</h2>
<ul>
<li><strong>“The meter is mine.”</strong> No, it belongs to the network owner; you just protect it. Interfering with the meter or breaking the seal is prohibited.</li>
<li><strong>“The service pipe belongs to the water company.”</strong> Usually not – it belongs to the owner of the connected property or whoever paid for it. The water company repairs only the part in public spaces.</li>
<li><strong>“I'll close the valve when I need to.”</strong> A valve that is never exercised often will not close in an emergency.</li>
<li><strong>“The drain cock after the meter is pointless.”</strong> It is used to drain the plumbing before frost and to check the non-return valve.</li>
</ul>
<p>Your rights towards the water company, including meter testing, are summarised in <a href="rada:prava-odberatele-vody">Water customer rights</a>.</p>`,
    faq: [
      ["Where is the main water stop valve in a Czech house or flat?", "In a house it is usually in the cellar or utility room by the wall facing the street, or in a meter chamber on the property. In a block of flats the main valve is by the building meter in the cellar, and the flat's valves are usually in the service duct in the bathroom or toilet."],
      ["Who owns the water service pipe?", "Service pipes built since 2002 belong to whoever paid for them, usually the property owner. Older ones belong to the owner of the connected land or building. The part in public spaces is repaired by the operator."],
      ["Who owns the water meter?", "The main water meter belongs to the network owner and is installed, maintained and replaced by the operator. The customer must protect it from damage and frost and must not interfere with it."],
      ["How often should I turn the main stop valve?", "Středomoravská vodárenská recommends opening and closing the valves at least once a month. At the very least do it a few times a year, otherwise the valve may not close in an emergency."],
      ["How can I tell if water is leaking after the meter?", "Turn off all taps and watch the small wheel or star on the meter. If it turns, water is leaking somewhere. You can also compare the meter reading in the evening and the morning."],
    ],
  },
};
