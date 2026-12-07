// Rada: zakalená, hnědá a bílá voda po opravě vodovodu – zdroje ověřeny 5. 12. 2026
export default {
  id: "zakalena-voda-po-oprave",
  category: "voda",
  sources: [
    { name: "Vyhláška č. 252/2004 Sb., hygienické požadavky na pitnou a teplou vodu – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2004-252" },
    { name: "SZÚ – Zásady správné praxe při výstavbě a opravách vodovodní sítě", url: "https://szu.gov.cz/wp-content/uploads/2023/02/pece_o_sit.pdf" },
    { name: "SZÚ – Informace pro veřejnost: převařování pitné vody", url: "https://szu.gov.cz/wp-content/uploads/2023/02/prevarovani_vody_verejnost.pdf" },
    { name: "SZÚ – Doporučení k péči o vnitřní vodovody (2025, zveřejnila KHS Středočeského kraje)", url: "https://khsstc.cz/wp-content/uploads/2025/06/Doporuceni_SZU_pece_o_vnitrni_vodovody_20250620.pdf" },
    { name: "TZB-info – Nebojte se bílého zabarvení vody (stanovisko SZÚ)", url: "https://www.tzb-info.cz/102233-nebojte-se-bileho-zabarveni-vody" },
    { name: "Drinking Water Inspectorate (UK) – Discoloured water", url: "https://www.dwi.gov.uk/?p=29161" },
  ],
  cs: {
    slug: "zakalena-voda-po-oprave-vodovodu",
    title: "Zakalená, hnědá nebo bílá voda po opravě vodovodu",
    h1: "Zakalená, hnědá nebo bílá voda z kohoutku po opravě vodovodu: proč to je a co dělat",
    desc: "Proč po havárii teče hnědá nebo mléčně bílá voda, zda je pitná, jak dlouho ji odpouštět, co s pračkou a bojlerem a kdy volat vodárnu.",
    lead: "Po opravě vodovodu nebo po obnovení dodávky často teče voda hnědá, žlutá nebo mléčně bílá. Většinou jde o usazeniny nebo vzduch, které po chvíli odtečou, ale je dobré vědět, jak postupovat, abyste si nezničili prádlo ani bojler.",
    body: `<h2>Proč teče po opravě vodovodu zakalená voda?</h2>
<p>Ve vodovodním potrubí se za roky provozu usazují jemné částice – hlavně sloučeniny železa a manganu, zbytky koroze ze starších litinových a ocelových trubek a drobný písek. Za běžného provozu leží v klidu na dně potrubí. Jakmile se ale změní rychlost nebo směr proudění vody, usazeniny se zvíří a voda je odnese až do vašeho kohoutku.</p>
<p>Přesně to se děje při havárii a opravě: úsek sítě se uzavře, vypustí, opraví a znovu napustí. Při napouštění voda proudí jinudy a rychleji než obvykle, v potrubí jsou vzduchové kapsy a vznikají tlakové rázy. Metodika Státního zdravotního ústavu (SZÚ) pro proplachování sítí uvádí, že usazené sloučeniny železa se začínají vyplavovat už při rychlosti proudění kolem 0,3 m/s, tedy při úplně běžných změnách provozu. Proto se zákal může objevit i v ulicích, kde se přímo neopravovalo – stačí manipulace se šoupaty v okolí.</p>
<p>Další možné příčiny:</p>
<ul>
<li><strong>rez z vašeho vlastního rozvodu</strong> – staré pozinkované ocelové trubky v domě korodují a po odstávce, kdy potrubí vyschne a znovu se napustí, se uvolní více rzi;</li>
<li><strong>zemina nebo písek z výkopu</strong> – vodárny se snaží, aby se dovnitř potrubí nic nedostalo, a po opravě úsek proplachují; drobné zbytky ale mohou doputovat k odběratelům;</li>
<li><strong>vzduch</strong> – po napuštění sítě je ve vodě hodně rozpuštěného vzduchu, který způsobuje mléčně bílé zakalení.</li>
</ul>

<h2>Bílá, hnědá, žlutá: co která barva znamená</h2>
<table>
<thead><tr><th>Jak voda vypadá</th><th>Nejčastější příčina</th><th>Co dělat</th></tr></thead>
<tbody>
<tr><td>Mléčně bílá, ve sklenici se vyčeří během minuty či dvou odspodu nahoru</td><td>rozpuštěný vzduch</td><td>nic, vodu nechte chvíli odstát; je pitná</td></tr>
<tr><td>Žlutá až hnědá, „rezavá“</td><td>sloučeniny železa a manganu z potrubí</td><td>odpouštět studenou vodu, dokud nebude čirá; zatím nepít, neprat</td></tr>
<tr><td>Šedá nebo černá, s částicemi</td><td>usazeniny manganu, písek, zbytky z opravy</td><td>odpouštět; pokud nepřestane, volat vodárnu</td></tr>
<tr><td>Zakalená a s neobvyklým pachem (např. po naftě, plísni, kanalizaci)</td><td>možné znečištění</td><td>nepít, ihned volat vodárnu</td></tr>
<tr><td>Silnější pach chloru</td><td>vodárna po opravě posílila dezinfekci</td><td>vodu nechat odstát v otevřené nádobě; je pitná, pokud vodárna neuvádí jinak</td></tr>
</tbody>
</table>

<h3>Jednoduchý test sklenicí</h3>
<p>Natočte studenou vodu do čisté průhledné sklenice a postavte ji na bílý papír. Pokud se voda vyčeří <strong>zdola nahoru</strong> a nahoře mizí bublinky, jde o vzduch. Podle stanoviska SZÚ bílé zakalení způsobuje vzduch rozpuštěný ve vodě, ne chlor, a nemá vliv na chuť ani zdraví – stačí vodu několik minut nechat odstát. Pokud se voda čistí <strong>shora dolů</strong> nebo na dně zůstává usazenina, jde o pevné částice. Kontrolu sklenicí proti bílému pozadí ostatně doporučuje i metodika SZÚ jako nejjednodušší první posouzení zákalu po havarijních opravách.</p>

<h2>Je zakalená voda pitná?</h2>
<p>Požadavky na pitnou vodu stanoví <strong>vyhláška č. 252/2004 Sb.</strong>, kterou se stanoví hygienické požadavky na pitnou a teplou vodu. Je stále platná; poslední změna (vyhláška č. 371/2023 Sb.) zavedla mimo jiné nové ukazatele podle evropské směrnice o pitné vodě a část z nich se uplatňuje od 12. 1. 2026. Pro ukazatele, které souvisejí se zákalem a barvou, vyhláška stanoví:</p>
<table>
<thead><tr><th>Ukazatel</th><th>Hodnota</th><th>Typ limitu</th></tr></thead>
<tbody>
<tr><td>Zákal</td><td>5 ZF(n)</td><td>mezní hodnota</td></tr>
<tr><td>Barva</td><td>20 mg/l Pt</td><td>mezní hodnota</td></tr>
<tr><td>Železo</td><td>0,20 mg/l</td><td>mezní hodnota</td></tr>
<tr><td>Mangan</td><td>0,050 mg/l</td><td>mezní hodnota</td></tr>
</tbody>
</table>
<p><strong>Mezní hodnota</strong> je podle vyhlášky limit, jehož překročení obvykle nepředstavuje akutní zdravotní riziko. Železo a mangan v takovém množství, jaké se po opravě uvolní, jsou tedy hlavně estetický problém – voda nevypadá ani nechutná dobře a barví prádlo a sanitu.</p>
<p>Přesto viditelně zakalenou vodu <strong>nepijte a nepoužívejte na vaření</strong>, dokud neodteče. Důvody jsou dva. Zaprvé nevíte s jistotou, co zákal tvoří – po opravě v něm mohou být i zbytky zeminy. Zadruhé SZÚ upozorňuje, že v zakalené vodě nemůže být dezinfekční přípravek v potrubí plně účinný, protože částice chrání mikroorganismy. Po odtečení, kdy je voda čirá a bez neobvyklého pachu a chuti, ji můžete normálně pít.</p>
<p>Jiná situace nastane, když vodárna nebo krajská hygienická stanice vyhlásí <strong>zákaz pití</strong> nebo <strong>nařízení převařovat</strong>. Pak platí jejich pokyn až do odvolání bez ohledu na to, jak voda vypadá. Převaření ale řeší jen mikrobiologické riziko, ne chemické látky – zakalenou vodu převařením „nevyčistíte“.</p>

<h2>Jak dlouho vodu odpouštět?</h2>
<p>Univerzální čas neexistuje, záleží na délce potrubí, množství usazenin a na tom, zda vodárna ještě proplachuje síť. Osvědčený postup:</p>
<ol>
<li><strong>Začněte studenou vodou</strong> u kohoutku nejblíže místu, kde voda vstupuje do domu nebo bytu (často ve sklepě, v koupelně nebo kuchyni u stoupačky). Nejlépe výtok do vany nebo výlevky bez perlátoru, aby se sítko neucpalo.</li>
<li><strong>Pusťte silnější proud</strong> a sledujte barvu ve sklenici nebo v bílém umyvadle.</li>
<li><strong>Jakmile je voda čirá</strong>, nechte ji téct ještě chvíli a pak postupně propláchněte ostatní kohoutky studenou vodou, včetně venkovního.</li>
<li><strong>Teplou vodu zatím nepouštějte</strong> (viz níže bojler).</li>
</ol>
<p>Pro orientaci: metodika SZÚ uvádí pro proplach nově zprovozněné přípojky „do té doby, než bude voda čirá“, a pokud je čirá od začátku, nejméně 5 minut. Po odvolání nařízení převařovat SZÚ doporučuje nechat odtéct studenou vodu jednu až pět minut, nejméně do ustálení teploty. V domácnosti se zákal po opravě obvykle ztratí během několika minut.</p>
<p>Pokud voda není čirá ani po 15–20 minutách, další odpouštění většinou nepomůže – usazeniny se pořád přivádějí z ulice. Kohoutek zavřete, počkejte hodinu či dvě, než vodárna síť dočistí, a zkuste to znovu. Zbytečně tak neplatíte vodné a stočné za vodu, která jen protéká do kanalizace.</p>

<h2>Pračka, myčka a perlátory</h2>
<p>Nejdražší chybou bývá pustit pračku s bílým prádlem hned po obnovení dodávky. Rezavá voda z potrubí nateče do bubnu a na prádle zanechá žluté až hnědé skvrny.</p>
<ul>
<li><strong>Pračku a myčku spusťte až po propláchnutí</strong> studené vody do čira. Pokud máte pračku s odloženým startem, zkontrolujte, zda se nespustí sama během odstávky nebo těsně po ní.</li>
<li><strong>Když se prádlo zabarví</strong>, nesušte ho v sušičce ani nežehlete, teplo skvrny od rzi zafixuje. Přeperte ho v čisté vodě, případně použijte přípravek na rezavé skvrny podle návodu výrobce. Na rez nepoužívejte chlorové bělidlo – skvrny může naopak ztmavit.</li>
<li><strong>Vyčistěte sítka</strong> na přívodní hadici pračky a myčky, pokud po odstávce teče málo vody nebo spotřebič hlásí chybu přívodu.</li>
<li><strong>Perlátory na kohoutcích</strong> odšroubujte a propláchněte. Zanesený perlátor navíc zesiluje bílé „mléčné“ zakalení.</li>
<li><strong>Domovní filtr před vodoměrem nebo za ním</strong> zkontrolujte – po napuštění sítě se v něm často zachytí rez a písek a začne klesat tlak.</li>
</ul>

<h2>Bojler a ohřev teplé vody</h2>
<p>Pokud pustíte teplou vodu dřív, než studená odteče čirá, natáhne zásobníkový ohřívač (bojler) zakalenou vodu do sebe. Usazeniny klesnou na dno nádrže, kde se mohou pomalu uvolňovat ještě dny, a přispívají k usazování vodního kamene.</p>
<ul>
<li>Teplou vodu pouštějte, až když studená teče čirá.</li>
<li>Pokud už zákal do bojleru natekl, odpouštějte teplou vodu z nejbližšího kohoutku, dokud nebude čistá. Zásobník s vypouštěcím ventilem lze podle návodu výrobce odkalit; elektrický bojler během vypouštění vypněte.</li>
<li>U průtokových ohřívačů a kombinovaných kotlů stačí propláchnout teplou větev kohoutků.</li>
<li>Pokud byla vyhlášena kontaminace a později odvolána, SZÚ doporučuje bojlery nastavené pod 50 °C vypustit a naplnit novou vodou.</li>
</ul>
<p>V bytových domech s centrální přípravou teplé vody se o zásobník stará správce nebo dodavatel tepla. Pokud teplá voda zůstává zakalená, i když studená je čirá, nahlaste to správci domu.</p>

<h2>Kdy volat vodárnu a kdy instalatéra</h2>
<p>Nejdřív zjistěte, jestli se problém týká jen vás. Zeptejte se sousedů nebo se podívejte na web vodárny, zda v okolí neprobíhá oprava či proplach – na mapě výpadků na <a href="/odstavky-vody">vypadlo.cz</a> uvidíte havárie a odstávky v okolí své adresy.</p>
<ul>
<li><strong>Zakalenou vodu mají i sousedé</strong> – jde o síť vodárny. Pokud zákal neustupuje ani po několika hodinách nebo se opakuje, volejte poruchovou linku vodárny.</li>
<li><strong>Zakalená voda teče jen u vás</strong>, u sousedů ne – příčina je pravděpodobně ve vnitřním vodovodu (rez ze starých trubek, uvolněné usazeniny ve filtru). Za vnitřní rozvod odpovídá vlastník domu; obraťte se na správce nebo instalatéra.</li>
<li><strong>Voda zapáchá</strong> po ropných látkách, kanalizaci, plísni nebo má výrazně neobvyklou chuť – nepijte ji a volejte vodárnu hned.</li>
<li><strong>Po pití vody se objevily zdravotní potíže</strong> – vyhledejte lékaře a informujte vodárnu i krajskou hygienickou stanici.</li>
</ul>
<p>Doporučení britské inspekce pro pitnou vodu (DWI) je užitečné i u nás: <strong>uschovejte vzorek</strong> zakalené vody v čisté, uzavřené skleněné nádobě v lednici a zapište si datum a čas, kdy se problém objevil. Pokud budete jakost vody reklamovat, vzorek a záznam vám pomohou. Postup reklamace stanoví reklamační řád provozovatele, který musí být zveřejněný.</p>
<p>Zákal po opravě souvisí se stavem potrubí. Pokud vás zajímá, jak síť funguje, přečtěte si článek <a href="rada:vodovodni-sit-pojmy">o pojmech vodovodní sítě</a>; rozdíl mezi havárií a plánovanou odstávkou vysvětluje článek <a href="rada:havarie-vs-odstavka-vody">Havárie vodovodu, nebo plánovaná odstávka?</a></p>

<h2>Časté chyby</h2>
<ul>
<li><strong>Pustit nejdřív teplou vodu</strong> – zákal skončí v bojleru.</li>
<li><strong>Spustit pračku s bílým prádlem</strong> hned po obnovení dodávky.</li>
<li><strong>Nechat téct vodu hodinu naplno</strong> – pokud se síť ještě proplachuje, je lepší chvíli počkat.</li>
<li><strong>Myslet si, že bílá voda je „přechlorovaná“</strong> – bílé zakalení je vzduch.</li>
<li><strong>Převařovat zakalenou vodu místo odpuštění</strong> – var neodstraní železo ani písek.</li>
</ul>`,
    faq: [
      ["Proč teče z kohoutku bílá voda?", "Mléčně bílou barvu obvykle způsobuje vzduch rozpuštěný ve vodě, zvlášť po opravě nebo napuštění sítě. Pokud se voda ve sklenici během minuty či dvou vyčeří odspodu nahoru, je pitná a nic dělat nemusíte."],
      ["Je hnědá voda z kohoutku pitná?", "Hnědou barvu způsobují hlavně sloučeniny železa a manganu z potrubí, jejichž limity jsou mezní hodnoty bez akutního zdravotního rizika. Přesto ji nepijte a odpusťte studenou vodu, dokud nebude čirá."],
      ["Jak dlouho mám pouštět vodu po havárii?", "Pouštějte studenou vodu, dokud nebude čirá, obvykle několik minut. Pokud se nevyčistí ani po 15–20 minutách, počkejte hodinu či dvě, než vodárna síť propláchne, a zkuste to znovu."],
      ["Můžu po obnovení dodávky vody prát?", "Pračku spusťte až po propláchnutí studené vody do čira. Jinak hrozí rezavé skvrny na prádle, které se teplem v sušičce nebo žehličkou zafixují."],
      ["Kdy mám zakalenou vodu nahlásit vodárně?", "Když zákal trvá několik hodin, opakuje se, týká se i sousedů nebo když voda neobvykle zapáchá. Pokud teče zakalená voda jen vám, příčina je spíš ve vnitřním rozvodu domu."],
    ],
  },
  en: {
    slug: "cloudy-brown-water-after-water-main-repair",
    title: "Cloudy, brown or white tap water after a water main repair",
    h1: "Cloudy, brown or white tap water after a water main repair: why it happens and what to do",
    desc: "Why tap water turns brown or milky white after a burst main, whether it is safe to drink, how long to run it and what to do about laundry and the boiler.",
    lead: "After a water main repair, or when supply comes back after a shutoff, tap water is often brown, yellow or milky white. It is usually sediment or air that clears after a while, but it helps to know what to do so you do not ruin your laundry or your hot water cylinder.",
    body: `<h2>Why is tap water cloudy after a water main repair?</h2>
<p>Over years of operation, fine particles settle inside water mains – mostly iron and manganese compounds, corrosion residue from older cast iron and steel pipes, and fine sand. In normal operation they lie still at the bottom of the pipe. As soon as the speed or direction of the flow changes, the deposits are stirred up and carried all the way to your tap.</p>
<p>That is exactly what happens during a burst and its repair: a section of the network is isolated, drained, repaired and refilled. While refilling, water flows along different routes and faster than usual, there are air pockets in the pipes and pressure surges occur. The flushing guidance of the Czech National Institute of Public Health (<em>Státní zdravotní ústav</em>, SZÚ) states that settled iron compounds start to be washed out at flow speeds of around 0.3 m/s – in other words during entirely ordinary changes in operation. This is why discoloured water can appear even in streets where no repair took place: operating valves nearby is enough.</p>
<p>Other possible causes:</p>
<ul>
<li><strong>rust from your own plumbing</strong> – old galvanised steel pipes in the building corrode, and after a shutoff, when the pipes dry out and refill, more rust is released;</li>
<li><strong>soil or sand from the excavation</strong> – water companies try to keep anything from getting inside the pipe and flush the section after a repair, but small residues can still reach customers;</li>
<li><strong>air</strong> – after the network is refilled the water contains a lot of dissolved air, which causes milky white cloudiness.</li>
</ul>

<h2>White, brown, yellow: what each colour means</h2>
<table>
<thead><tr><th>What the water looks like</th><th>Most common cause</th><th>What to do</th></tr></thead>
<tbody>
<tr><td>Milky white, clears in a glass within a minute or two from the bottom up</td><td>dissolved air</td><td>nothing, let it stand for a moment; it is safe to drink</td></tr>
<tr><td>Yellow to brown, “rusty”</td><td>iron and manganese compounds from the pipes</td><td>run the cold tap until clear; do not drink it or do laundry yet</td></tr>
<tr><td>Grey or black, with particles</td><td>manganese deposits, sand, residue from the repair</td><td>run the tap; if it does not clear, call the water company</td></tr>
<tr><td>Cloudy with an unusual smell (diesel, mould, sewage)</td><td>possible contamination</td><td>do not drink it, call the water company immediately</td></tr>
<tr><td>Stronger smell of chlorine</td><td>the water company increased disinfection after the repair</td><td>let it stand in an open jug; it is safe unless the company says otherwise</td></tr>
</tbody>
</table>

<h3>A simple glass test</h3>
<p>Fill a clean clear glass with cold water and stand it on a sheet of white paper. If the water clears <strong>from the bottom up</strong> and bubbles disappear at the surface, it is air. According to SZÚ, white cloudiness is caused by air dissolved in the water, not by chlorine, and it has no effect on taste or health – just let the water stand for a few minutes. The UK Drinking Water Inspectorate (DWI) gives the same advice. If the water clears <strong>from the top down</strong>, or sediment remains at the bottom, it contains solid particles. SZÚ guidance also recommends checking water in a clear glass against a white background as the simplest first assessment of turbidity after emergency repairs.</p>

<h2>Is cloudy water safe to drink?</h2>
<p>Drinking water standards in the Czech Republic are set by <strong>Decree No. 252/2004 Sb.</strong> on hygiene requirements for drinking and hot water (<em>vyhláška o hygienických požadavcích na pitnou a teplou vodu</em>). It remains in force; its latest amendment (Decree No. 371/2023 Sb.) introduced new parameters under the EU Drinking Water Directive, some of which apply from 12 January 2026. For parameters linked to cloudiness and colour, the decree sets:</p>
<table>
<thead><tr><th>Parameter</th><th>Value</th><th>Type of limit</th></tr></thead>
<tbody>
<tr><td>Turbidity</td><td>5 FNU (ZF(n))</td><td>indicator limit (<em>mezní hodnota</em>)</td></tr>
<tr><td>Colour</td><td>20 mg/l Pt</td><td>indicator limit</td></tr>
<tr><td>Iron</td><td>0.20 mg/l</td><td>indicator limit</td></tr>
<tr><td>Manganese</td><td>0.050 mg/l</td><td>indicator limit</td></tr>
</tbody>
</table>
<p>Under the decree, an <strong>indicator limit</strong> (<em>mezní hodnota</em>) is one whose exceedance does not usually pose an acute health risk. Iron and manganese in the amounts released after a repair are therefore mainly an aesthetic problem – the water looks and tastes unpleasant and stains laundry and sanitary ware.</p>
<p>Even so, <strong>do not drink visibly cloudy water or cook with it</strong> until it has run clear. There are two reasons. First, you cannot be sure what the cloudiness consists of – after a repair it may include traces of soil. Second, SZÚ points out that disinfectant in the pipes cannot be fully effective in cloudy water, because particles shield microorganisms. Once the water is clear and has no unusual smell or taste, you can drink it normally.</p>
<p>The situation is different if the water company or the regional public health authority (<em>krajská hygienická stanice</em>) announces a <strong>do-not-drink notice</strong> or a <strong>boil-water notice</strong>. Their instructions then apply until withdrawn, whatever the water looks like. Boiling only deals with microbiological risk, not chemicals – you cannot “clean” cloudy water by boiling it.</p>

<h2>How long should you run the tap?</h2>
<p>There is no universal time; it depends on the length of the pipes, the amount of sediment and whether the water company is still flushing the network. A tried and tested approach:</p>
<ol>
<li><strong>Start with cold water</strong> at the tap closest to where water enters the house or flat (often in the cellar, bathroom or kitchen near the riser). Ideally use the bath spout or a utility sink without an aerator, so the strainer does not clog.</li>
<li><strong>Run a strong flow</strong> and watch the colour in a glass or a white basin.</li>
<li><strong>Once the water is clear</strong>, let it run a little longer, then flush the other cold taps one by one, including any outside tap.</li>
<li><strong>Do not use hot water yet</strong> (see the boiler section below).</li>
</ol>
<p>For guidance: SZÚ recommends flushing a newly connected service pipe “until the water is clear”, and for at least 5 minutes if it is clear from the start. After a boil-water notice is lifted, SZÚ recommends running the cold water for one to five minutes, at least until its temperature stabilises. In a home, cloudiness after a repair usually disappears within a few minutes.</p>
<p>If the water is still not clear after 15–20 minutes, running it longer rarely helps – sediment is still coming in from the street. Turn the tap off, wait an hour or two while the water company finishes flushing the network, and try again. That way you do not pay water and sewage charges for water that just goes down the drain.</p>

<h2>Washing machine, dishwasher and aerators</h2>
<p>The most expensive mistake is starting a wash of white laundry as soon as supply returns. Rusty water from the pipes flows into the drum and leaves yellow to brown stains.</p>
<ul>
<li><strong>Start the washing machine and dishwasher only after flushing</strong> the cold water until clear. If your machine has a delayed start, check it will not start on its own during or just after the shutoff.</li>
<li><strong>If laundry is stained</strong>, do not tumble dry or iron it – heat sets rust stains. Rewash it in clean water, or use a rust stain remover according to the manufacturer's instructions. Do not use chlorine bleach on rust; it can make the stains darker.</li>
<li><strong>Clean the strainers</strong> in the inlet hoses of the washing machine and dishwasher if little water comes in after the shutoff or the appliance reports an inlet error.</li>
<li><strong>Unscrew and rinse the tap aerators.</strong> A clogged aerator also makes milky white cloudiness worse.</li>
<li><strong>Check any household filter</strong> before or after the water meter – after the network is refilled it often catches rust and sand, and pressure starts to drop.</li>
</ul>

<h2>Hot water cylinder and water heating</h2>
<p>If you turn on the hot tap before the cold water runs clear, a storage water heater (in Czech <em>bojler</em>) draws the cloudy water in. The sediment sinks to the bottom of the tank, where it can keep being released for days and contributes to limescale build-up.</p>
<ul>
<li>Use hot water only once the cold water runs clear.</li>
<li>If cloudy water has already got into the cylinder, run the nearest hot tap until it is clear. A tank with a drain valve can be flushed out according to the manufacturer's instructions; switch off an electric heater while draining.</li>
<li>With instantaneous heaters and combi boilers it is enough to flush the hot side of the taps.</li>
<li>If contamination was declared and later lifted, SZÚ recommends draining and refilling cylinders set below 50 °C.</li>
</ul>
<p>In blocks of flats with central hot water, the building manager or heat supplier looks after the storage tank. If hot water stays cloudy while the cold water is clear, report it to the building manager.</p>

<h2>When to call the water company and when a plumber</h2>
<p>First find out whether the problem affects only you. Ask your neighbours or check the water company's website for repairs or flushing in your area – the outage map on <a href="/en/water-outages">vypadlo.cz</a> shows bursts and shutoffs around your address.</p>
<ul>
<li><strong>Neighbours have cloudy water too</strong> – it is the water company's network. If the cloudiness does not go away within a few hours, or keeps coming back, call the water company's fault line.</li>
<li><strong>Only your tap is cloudy</strong>, not your neighbours' – the cause is probably in your internal plumbing (rust from old pipes, sediment released from a filter). The building owner is responsible for internal plumbing; contact the building manager or a plumber.</li>
<li><strong>The water smells</strong> of petroleum, sewage or mould, or tastes markedly unusual – do not drink it and call the water company straight away.</li>
<li><strong>Someone became unwell after drinking the water</strong> – see a doctor and inform both the water company and the regional public health authority.</li>
</ul>
<p>The DWI's advice is useful in the Czech Republic too: <strong>keep a sample</strong> of the discoloured water in a clean, sealed glass jar in the fridge, and note the date and time when the problem occurred. If you make a complaint about water quality, the sample and your notes will help. The complaints procedure is set out in the operator's published complaints rules (<em>reklamační řád</em>).</p>
<p>Cloudiness after repairs is linked to the condition of the pipes. To understand how the network works, read the article <a href="rada:vodovodni-sit-pojmy">on water network terms</a>; the difference between a burst and a planned shutoff is explained in <a href="rada:havarie-vs-odstavka-vody">Burst water main or planned shutoff?</a></p>

<h2>Common mistakes</h2>
<ul>
<li><strong>Running the hot tap first</strong> – the sediment ends up in the cylinder.</li>
<li><strong>Washing white laundry</strong> straight after supply returns.</li>
<li><strong>Letting the tap run at full blast for an hour</strong> – if the network is still being flushed, it is better to wait.</li>
<li><strong>Thinking white water is “over-chlorinated”</strong> – white cloudiness is air.</li>
<li><strong>Boiling cloudy water instead of running it off</strong> – boiling does not remove iron or sand.</li>
</ul>`,
    faq: [
      ["Why is my tap water milky white?", "Milky white water is usually caused by air dissolved in the water, especially after repairs or refilling the network. If it clears in a glass within a minute or two from the bottom up, it is safe to drink and you need do nothing."],
      ["Is brown tap water safe to drink?", "Brown colour comes mainly from iron and manganese compounds from the pipes, which have indicator limits without acute health risk. Still, do not drink it; run the cold tap until the water is clear."],
      ["How long should I run the tap after a water main burst?", "Run the cold tap until the water is clear, usually a few minutes. If it has not cleared after 15–20 minutes, wait an hour or two while the water company flushes the network, then try again."],
      ["Can I use the washing machine after the water comes back on?", "Only after you have flushed the cold water until clear. Otherwise rust can stain your laundry, and tumble drying or ironing will set the stains."],
      ["When should I report cloudy water to the water company?", "When the cloudiness lasts several hours, keeps returning, affects your neighbours too or the water smells unusual. If only your tap is affected, the cause is more likely the building's internal plumbing."],
    ],
  },
};
