// Rada: lednice a mrazák při výpadku proudu, co sníst a co vyhodit – zdroje ověřeny 5. 12. 2026
export default {
  id: "lednice-mrazak-vypadek",
  category: "pripravenost",
  sources: [
    { name: "FoodSafety.gov (USDA) – Food Safety During Power Outage", url: "https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage" },
    { name: "CDC – Keep Food Safe After a Disaster or Emergency", url: "https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html" },
    { name: "Food Standards Agency (GOV.UK) – Food safety in a power cut", url: "https://www.gov.uk/government/publications/food-safety-in-a-power-cut-advice-for-consumers/food-safety-in-a-power-cut-advice-for-consumers" },
    { name: "WHO Europe – Public health advice on food safety during summer", url: "https://www.who.int/europe/news-room/fact-sheets/item/public-health-advice-on-food-safety-during-summer" },
    { name: "72h.gov.cz (MV ČR, HZS ČR) – Když vypadne elektrický proud", url: "https://www.72h.gov.cz/cs/bez-elektriny" },
    { name: "Ready.gov (FEMA) – Food", url: "https://www.ready.gov/food" },
  ],
  cs: {
    slug: "lednice-mrazak-pri-vypadku-proudu",
    title: "Lednice a mrazák při výpadku proudu: co sníst a co vyhodit",
    h1: "Lednice a mrazák při výpadku proudu: jak dlouho vydrží a co je bezpečné sníst",
    desc: "Jak dlouho udrží lednice a plný či poloprázdný mrazák chlad, hranice 5 °C, co sníst a co vyhodit, kdy lze potraviny znovu zamrazit a proč neochutnávat.",
    lead: "Zavřená lednice udrží chlad asi 4 hodiny, plný mrazák zhruba 48 hodin a poloprázdný 24 hodin. Co dělat během výpadku, podle čeho poznat, co je ještě bezpečné, a které potraviny po delším výpadku patří do koše.",
    body: `<h2>Jak dlouho vydrží lednice a mrazák bez proudu</h2>
<p>Americké úřady (USDA, CDC) i britská Food Standards Agency uvádějí stejná orientační čísla. Platí jen tehdy, když dvířka <strong>zůstanou zavřená</strong>:</p>
<table>
<thead><tr><th>Spotřebič</th><th>Jak dlouho udrží bezpečnou teplotu</th></tr></thead>
<tbody>
<tr><td>Lednice</td><td>asi 4 hodiny</td></tr>
<tr><td>Plný mrazák</td><td>asi 48 hodin</td></tr>
<tr><td>Poloprázdný mrazák</td><td>asi 24 hodin</td></tr>
</tbody>
</table>
<p>Jde o odhady. Dobu zkracuje každé otevření dveří, teplá místnost, slunce na spotřebiči a starší, hůř těsnící dvířka. Plný mrazák vydrží déle, protože zmrzlé potraviny se navzájem chladí – proto se vyplatí mít v mrazáku i lahve s vodou, které vyplní prázdné místo. Přesnější údaj pro konkrétní model může uvádět návod výrobce.</p>
<p>Krátký výpadek do 4 hodin podle britské FSA potraviny v lednici ani mrazáku obvykle neohrozí. Rozhodovat se musíte až u delších výpadků.</p>

<h2>Hranice 5 °C: proč na teplotě záleží</h2>
<p>Bakterie, které způsobují otravy z jídla, se v chladu množí pomalu, při pokojové teplotě ale velmi rychle. Světová zdravotnická organizace (WHO) uvádí, že lednice nastavená <strong>pod 5 °C</strong> ochrání většinu potravin, i když ne neomezeně dlouho, a že uvařené jídlo nemá zůstat při pokojové teplotě déle než <strong>2 hodiny</strong>.</p>
<p>Jednotlivé úřady pracují s mírně odlišnými hranicemi:</p>
<ul>
<li><strong>USDA a CDC (USA):</strong> potraviny podléhající zkáze vyhoďte, pokud byly déle než 2 hodiny při teplotě 4 °C (40 °F) nebo vyšší.</li>
<li><strong>FSA (Velká Británie):</strong> běžně má lednice mít 5 °C nebo méně; při výpadku jsou chlazené potraviny v pořádku pod 8 °C. Když teplota vystoupí na 8 °C a víc, chlazené potraviny do 4 hodin snězte, nebo vyhoďte.</li>
</ul>
<p>Prakticky: <strong>pokud byly maso, ryby, mléčné výrobky nebo hotová jídla déle než 2 hodiny nad 5 °C, vyhoďte je.</strong> Je to opatrnější varianta, která se vyplatí hlavně tam, kde jedí malé děti, těhotné, senioři nebo nemocní.</p>

<h2>Co udělat hned, jak vypadne proud</h2>
<ol>
<li><strong>Nechte lednici i mrazák zavřené.</strong> Každé otevření pustí dovnitř teplý vzduch. Doporučují to MV a HZS na webu 72h.gov.cz i zahraniční úřady.</li>
<li><strong>Přesuňte několik zmrazených věcí do lednice.</strong> Podle příručky 72 hodin pomohou udržet v ní chlad. Udělejte to najednou, rychle, a vyberte to, co budete jíst nejdřív.</li>
<li><strong>Zjistěte, jak dlouho výpadek potrvá.</strong> U plánované odstávky zná distributor čas ukončení; u poruchy sledujte informace provozovatele nebo <a href="/vypadky-proudu">přehled výpadků proudu</a>. Na vypadlo.cz si můžete nastavit upozornění e-mailem pro svou adresu.</li>
<li><strong>Zaznamenejte si čas</strong>, kdy proud vypadl. Bez toho později nepoznáte, jak dlouho byly potraviny v teple.</li>
<li><strong>Hlídejte podlahu.</strong> Z tajícího mrazáku může vytékat voda.</li>
</ol>
<p>Pokud nejde jen o vaši domácnost, postupujte podle návodu <a href="/nejde-proud-co-delat">Nejde proud – co dělat</a>.</p>

<h2>Jak prodloužit dobu, kdy potraviny zůstanou chladné</h2>
<ul>
<li><strong>Chladicí box s ledem nebo chladicími vložkami.</strong> Po 4 hodinách bez proudu doporučuje CDC přendat chlazené potraviny podléhající zkáze do chladicího boxu s ledem nebo zmrazenými gelovými vložkami, aby zůstaly na 4 °C nebo níž.</li>
<li><strong>Zmražené lahve s vodou.</strong> Web 72h.gov.cz radí mít část zásoby vody zmraženou v plastových lahvích (ne po okraj). Chladí a po roztátí se dají pít.</li>
<li><strong>Venku v zimě.</strong> Když je venku pod 8 °C, lze podle FSA i příručky 72 hodin uložit potraviny ven do uzavřené krabice, chráněné před sluncem, vlhkem a zvířaty. Pozor na slunce na balkoně, které krabici rychle ohřeje.</li>
<li><strong>Suchý led.</strong> Pokud je k dispozici, udrží mrazák pod bodem mrazu i několik dní. Manipulujte s ním v rukavicích, nikdy holou rukou, a jen ve větraném prostoru.</li>
<li><strong>Nejdřív jezte to nejrychleji se kazící.</strong> FSA doporučuje pořadí: chlazené potraviny, rozmrazené potraviny, které není třeba vařit, a teprve pak trvanlivé zásoby z konzerv a sáčků. Co nesníte, můžete nabídnout sousedům.</li>
</ul>

<h2>Teploměr v lednici a mrazáku</h2>
<p>Nejspolehlivější vodítko je teploměr. CDC doporučuje mít v lednici i mrazáku teploměr na spotřebiče, které stojí pár desítek korun. Po obnovení dodávky zjistíte skutečnou teplotu, místo abyste odhadovali. Lednice má mít nejvýše 4–5 °C, mrazák −18 °C nebo méně. Pokud teploměr nemáte a nevíte, jak dlouho výpadek trval, počítejte s horší variantou.</p>

<h2>Lednice: co vyhodit a co si nechat</h2>
<p>Přehled vychází z tabulky FoodSafety.gov pro potraviny, které byly <strong>déle než 2 hodiny při 4 °C a víc</strong>:</p>
<table>
<thead><tr><th>Vyhodit</th><th>Obvykle lze ponechat</th></tr></thead>
<tbody>
<tr><td>Syrové i tepelně upravené maso, drůbež, ryby, mořské plody, rozmrazující se maso</td><td>Tvrdé sýry (čedar, ementál, parmazán), tavené sýry, strouhaný parmazán v dóze</td></tr>
<tr><td>Uzeniny, šunka, salámy, párky, slanina</td><td>Máslo a margarín</td></tr>
<tr><td>Mléko, smetana, zakysaná smetana, jogurty, kefír</td><td>Celé neporušené ovoce a zelenina, houby, bylinky</td></tr>
<tr><td>Měkké a čerstvé sýry (mozzarella, brie, hermelín, tvaroh, žervé), strouhané sýry, sýry se sníženým tukem</td><td>Otevřené ovocné džusy, ovocné kompoty</td></tr>
<tr><td>Vejce a pokrmy z vajec, pudinky, krémy</td><td>Džemy, med, hořčice, kečup, okurky, olivy, sójová omáčka</td></tr>
<tr><td>Saláty s majonézou, otevřená majonéza a krémové dresinky (pokud byly nad 10 °C déle než 8 hodin)</td><td>Dresinky na bázi octa, arašídové máslo</td></tr>
<tr><td>Uvařené těstoviny, rýže, brambory, polévky, omáčky, guláše, zbytky jídel</td><td>Chléb, pečivo, koláče bez krémové náplně, ovocné koláče</td></tr>
<tr><td>Nakrájené ovoce a zelenina, balené omyté saláty, vařená zelenina, tofu</td><td></td></tr>
<tr><td>Otevřené kojenecké mléko, dorty s krémem, cheesecake, pizza</td><td></td></tr>
</tbody>
</table>
<p>Cokoli, co neobvykle voní, má divnou barvu nebo konzistenci, vyhoďte vždy, i když by podle tabulky mělo být v pořádku.</p>

<h2>Mrazák: co znovu zamrazit a co vyhodit</h2>
<p>Podle FoodSafety.gov lze potraviny bezpečně znovu zamrazit, pokud <strong>ještě obsahují krystalky ledu nebo mají 4 °C či méně</strong>. Kvalita (chuť, konzistence) se může zhoršit, ale bezpečnost ne.</p>
<table>
<thead><tr><th>Potravina</th><th>Má krystalky ledu, studí jako z lednice</th><th>Byla déle než 2 h nad 4 °C</th></tr></thead>
<tbody>
<tr><td>Maso, drůbež, ryby, guláše, polévky</td><td>znovu zamrazit</td><td>vyhodit</td></tr>
<tr><td>Hotová jídla, pizza, polotovary</td><td>znovu zamrazit</td><td>vyhodit</td></tr>
<tr><td>Zmrzlina, mražený jogurt</td><td>vyhodit</td><td>vyhodit</td></tr>
<tr><td>Měkké sýry, strouhané sýry</td><td>znovu zamrazit (horší konzistence)</td><td>vyhodit</td></tr>
<tr><td>Tvrdé sýry</td><td>znovu zamrazit</td><td>znovu zamrazit</td></tr>
<tr><td>Zelenina</td><td>znovu zamrazit</td><td>vyhodit, pokud byla nad 4 °C déle než 6 h</td></tr>
<tr><td>Ovoce, ovocné šťávy</td><td>znovu zamrazit</td><td>znovu zamrazit, pokud nezačne plesnivět, kvasit nebo slizovatět</td></tr>
<tr><td>Chléb, pečivo, mouka, ořechy</td><td>znovu zamrazit</td><td>znovu zamrazit</td></tr>
<tr><td>Koláče s krémovou nebo tvarohovou náplní</td><td>znovu zamrazit</td><td>vyhodit</td></tr>
</tbody>
</table>
<p>Příručka 72 hodin doporučuje rozmrazené potraviny spotřebovat co nejdřív, a pokud je chcete znovu zamrazit, nejdřív je <strong>tepelně zpracovat</strong>. To je jednoduché pravidlo pro maso, které už úplně roztálo, ale je pořád studené: uvařte z něj jídlo, snězte ho, nebo hotové jídlo po vychladnutí zamrazte.</p>

<h2>Dva příklady z praxe</h2>
<p><strong>Výpadek na 6 hodin, lednice zůstala zavřená.</strong> Mrazák je v pořádku, potraviny v něm jsou dál zmrzlé. V lednici se teplota po zhruba 4 hodinách začne zvedat nad bezpečnou hranici. Pokud máte teploměr a ukazuje nejvýš 5 °C, je vše v pořádku. Pokud ukazuje víc, nebo teploměr nemáte, vyhoďte otevřené mléčné výrobky, uzeniny, syrové maso, zbytky jídel a měkké sýry; máslo, tvrdé sýry, zeleninu, ovoce a omáčky v lahvích si nechte.</p>
<p><strong>Výpadek na 2 dny, mrazák byl plný jen napůl.</strong> Poloprázdný mrazák udrží bezpečnou teplotu asi 24 hodin, takže po dvou dnech je velká část obsahu rozmražená. Projděte balení jedno po druhém: co má ještě krystalky ledu, můžete znovu zamrazit nebo hned uvařit. Maso, ryby a hotová jídla, která jsou měkká a teplejší než z lednice, patří do koše. Obsah lednice po dvou dnech bez chlazení vyhoďte téměř celý, kromě položek z pravého sloupce tabulky.</p>

<h2>Mýty o rozmrazování a znovuzmrazení</h2>
<ul>
<li><strong>„Co jednou roztálo, se nesmí zamrazit.“</strong> Neplatí obecně. Pokud potravina zůstala chladná (krystalky ledu, nejvýš 4 °C), opětovné zmrazení podle USDA bezpečné je; zhorší se jen kvalita. Problém je doba strávená v teple, ne zmrazení samo.</li>
<li><strong>„Když to nevoní, je to v pořádku.“</strong> Neplatí. Bakterie, které způsobují otravy, často chuť ani vůni nezmění. CDC výslovně varuje: <strong>nikdy neochutnávejte</strong>, abyste zjistili, zda je jídlo bezpečné.</li>
<li><strong>„Převařením se všechno spraví.“</strong> Neplatí. Některé bakterie vytvářejí jedy (toxiny), které teplo nezničí. Jídlo, které bylo dlouho v teple, vyhoďte.</li>
<li><strong>„V lednici se nic nemnoží.“</strong> Neplatí. WHO upozorňuje, že některé nebezpečné mikroorganismy rostou i pod 5 °C, proto mají i potraviny v lednici omezenou trvanlivost.</li>
</ul>

<h2>Kdo má být zvlášť opatrný</h2>
<p>Britská FSA připomíná zvýšenou opatrnost u malých dětí, těhotných žen, starších lidí a lidí s oslabenou imunitou nebo chronickým onemocněním. Pro ně platí: jídlo musí být důkladně propečené a horké, žádné potraviny po datu použitelnosti a v případě pochybností raději vyhodit. Otevřené kojenecké mléko po výpadku vyhoďte vždy.</p>

<h2>Když proud naskočí</h2>
<ol>
<li>Podívejte se na teploměr v lednici a mrazáku, případně na kontrolku teploty na displeji.</li>
<li>Projděte potraviny podle tabulek výše, nejdřív maso, ryby, mléčné výrobky a hotová jídla.</li>
<li>Vyhozené potraviny zabalte, aby nezapáchaly, a lednici omyjte. Rozteklou vodu z mrazáku vytřete.</li>
<li>Nechte spotřebiče vychladit na provozní teplotu, než do nich vrátíte potraviny ve velkém.</li>
<li>Pokud byla škoda větší, potraviny vyfoťte a podívejte se do pojistné smlouvy domácnosti – některé pojistky škody na obsahu mrazáku po výpadku kryjí. Zda máte nárok na náhradu od distributora, vysvětluje článek <a href="rada:nahrada-za-vypadek-elektriny">Náhrada za výpadek elektřiny</a>.</li>
</ol>

<h2>Jak se připravit na příští výpadek</h2>
<ul>
<li>Pořiďte si do lednice i mrazáku teploměr.</li>
<li>Mějte v mrazáku několik lahví s vodou nebo chladicích vložek.</li>
<li>Mrazák udržujte spíš plný; prázdné místo vyplňte vodou.</li>
<li>Mějte zásobu jídla, které nepotřebuje chlad ani vaření. Celý kontrolní seznam je v článku <a href="rada:pripravenost-na-blackout">Jak se připravit na blackout</a>, vodu řeší článek <a href="rada:zasoba-pitne-vody">Zásoba pitné vody doma</a>.</li>
</ul>`,
    faq: [
      ["Jak dlouho vydrží mrazák bez proudu?", "Podle USDA a CDC udrží plný mrazák bezpečnou teplotu asi 48 hodin a poloprázdný asi 24 hodin, pokud zůstane zavřený. Každé otevření tuto dobu zkracuje."],
      ["Jak dlouho vydrží jídlo v lednici při výpadku proudu?", "Zavřená lednice udrží chlad asi 4 hodiny. Maso, ryby, mléčné výrobky a hotová jídla, která byla déle než 2 hodiny nad 4 až 5 °C, je bezpečnější vyhodit."],
      ["Můžu znovu zamrazit rozmražené maso?", "Ano, pokud ještě obsahuje krystalky ledu nebo má nejvýš 4 °C. Úplně rozmražené maso nejdřív tepelně upravte; maso, které bylo déle než 2 hodiny v teple, vyhoďte."],
      ["Které potraviny po výpadku proudu vyhodit?", "Maso, uzeniny, ryby, mléko, jogurty, měkké sýry, vejce, saláty s majonézou, uvařené těstoviny a rýži a zbytky jídel, pokud byly déle než 2 hodiny nad 4 °C. Tvrdé sýry, máslo, celé ovoce a zelenina a pečivo obvykle vydrží."],
      ["Poznám zkažené jídlo podle čichu?", "Ne spolehlivě. Bakterie způsobující otravy často nemění vůni ani chuť, proto CDC radí nikdy neochutnávat a v případě pochybností jídlo vyhodit."],
    ],
  },
  en: {
    slug: "fridge-freezer-food-safety-power-cut",
    title: "Fridge and freezer in a power cut: what to keep or throw out",
    h1: "Fridge and freezer in a power cut: how long they last and what is safe to eat",
    desc: "How long a fridge and a full or half-full freezer stay cold, the 5 °C limit, what to keep or discard, when food can be refrozen and why never to taste it.",
    lead: "A closed fridge stays cold for about 4 hours, a full freezer for about 48 hours and a half-full one for 24 hours. What to do during the outage, how to tell what is still safe, and which foods belong in the bin after a longer power cut.",
    body: `<h2>How long a fridge and freezer last without power</h2>
<p>US authorities (USDA, CDC) and the UK Food Standards Agency give the same rough figures. They apply only if the doors <strong>stay closed</strong>:</p>
<table>
<thead><tr><th>Appliance</th><th>How long it keeps a safe temperature</th></tr></thead>
<tbody>
<tr><td>Fridge</td><td>about 4 hours</td></tr>
<tr><td>Full freezer</td><td>about 48 hours</td></tr>
<tr><td>Half-full freezer</td><td>about 24 hours</td></tr>
</tbody>
</table>
<p>These are estimates. Every opening of the door shortens the time, as do a warm room, sunlight on the appliance and older, poorly sealing doors. A full freezer lasts longer because the frozen items keep each other cold, which is why it pays to fill empty space with bottles of water. The manufacturer's manual may give a more precise figure for your model.</p>
<p>According to the UK FSA, a short cut of up to 4 hours is unlikely to affect food in the fridge or freezer. You only need to make decisions after longer outages.</p>

<h2>The 5 °C limit: why temperature matters</h2>
<p>The bacteria that cause food poisoning multiply slowly in the cold but very quickly at room temperature. The World Health Organization (WHO) says a fridge set <strong>below 5 °C</strong> protects most foods, though not indefinitely, and that cooked food should not be left at room temperature for more than <strong>2 hours</strong>.</p>
<p>Different authorities use slightly different limits:</p>
<ul>
<li><strong>USDA and CDC (US):</strong> throw out perishable food that has been at 4 °C (40 °F) or above for more than 2 hours.</li>
<li><strong>FSA (UK):</strong> a fridge should normally be at 5 °C or below; during a power cut, chilled food is fine below 8 °C. Once the temperature reaches 8 °C or more, eat chilled food within 4 hours or throw it away.</li>
</ul>
<p>In practice: <strong>if meat, fish, dairy products or cooked meals have been above 5 °C for more than 2 hours, throw them out.</strong> It is the more cautious option and is worth following especially where small children, pregnant women, older people or anyone ill will eat the food.</p>

<h2>What to do as soon as the power goes</h2>
<ol>
<li><strong>Keep the fridge and freezer closed.</strong> Every opening lets in warm air. This is advised by the Czech Ministry of the Interior and fire service on 72h.gov.cz as well as by foreign agencies.</li>
<li><strong>Move a few frozen items into the fridge.</strong> According to the 72 Hours handbook, they help keep it cold. Do it in one go, quickly, choosing what you will eat first.</li>
<li><strong>Find out how long the outage will last.</strong> For a planned outage the distribution system operator knows the end time; for a fault, follow the operator's updates or the <a href="/en/power-outages">power outage overview</a>. On vypadlo.cz you can set up email alerts for your address.</li>
<li><strong>Note the time</strong> the power went off. Without it you will not know later how long food was warm.</li>
<li><strong>Watch the floor.</strong> A thawing freezer may leak water.</li>
</ol>
<p>If the outage affects more than your home, follow the guide <a href="/en/power-outage-what-to-do">Power outage: what to do</a>.</p>

<h2>How to keep food cold for longer</h2>
<ul>
<li><strong>A cool box with ice or ice packs.</strong> After 4 hours without power, the CDC advises moving perishable chilled food into a cooler with ice or frozen gel packs to keep it at 4 °C or below.</li>
<li><strong>Frozen bottles of water.</strong> 72h.gov.cz recommends keeping part of your water stock frozen in plastic bottles (not filled to the brim). They cool the fridge and can be drunk once melted.</li>
<li><strong>Outdoors in winter.</strong> When it is below 8 °C outside, the FSA and the 72 Hours handbook say food can be stored outdoors in a sealed box, protected from sun, damp and animals. Beware of sunshine on a balcony, which warms a box quickly.</li>
<li><strong>Dry ice.</strong> If available, it can keep a freezer below freezing for several days. Handle it with gloves, never bare hands, and only in a ventilated space.</li>
<li><strong>Eat the most perishable food first.</strong> The FSA suggests this order: chilled food, thawed food that needs no cooking, and only then shelf-stable tins and packets. Offer neighbours what you cannot eat.</li>
</ul>

<h2>A thermometer in the fridge and freezer</h2>
<p>The most reliable guide is a thermometer. The CDC recommends appliance thermometers in both the fridge and the freezer; they cost very little. When the power returns, you will know the actual temperature instead of guessing. A fridge should be at 4–5 °C at most, a freezer at −18 °C or lower. If you have no thermometer and do not know how long the outage lasted, assume the worst.</p>

<h2>Fridge: what to throw out and what to keep</h2>
<p>This overview follows the FoodSafety.gov chart for food that has been <strong>at 4 °C or above for more than 2 hours</strong>:</p>
<table>
<thead><tr><th>Throw out</th><th>Usually safe to keep</th></tr></thead>
<tbody>
<tr><td>Raw or cooked meat, poultry, fish, seafood, thawing meat</td><td>Hard cheeses (Cheddar, Emmental, Parmesan), processed cheese, grated Parmesan in a tub</td></tr>
<tr><td>Cold cuts, ham, salami, sausages, bacon</td><td>Butter and margarine</td></tr>
<tr><td>Milk, cream, sour cream, yoghurt, kefir</td><td>Whole uncut fruit and vegetables, mushrooms, herbs</td></tr>
<tr><td>Soft and fresh cheeses (mozzarella, brie, Camembert-style hermelín, tvaroh quark, cream cheese), shredded cheese, low-fat cheese</td><td>Opened fruit juices, tinned fruit</td></tr>
<tr><td>Eggs and egg dishes, custards and puddings</td><td>Jam, honey, mustard, ketchup, pickles, olives, soy sauce</td></tr>
<tr><td>Mayonnaise salads, opened mayonnaise and creamy dressings (if above 10 °C for more than 8 hours)</td><td>Vinegar-based dressings, peanut butter</td></tr>
<tr><td>Cooked pasta, rice, potatoes, soups, sauces, stews, leftovers</td><td>Bread, rolls, cakes without cream fillings, fruit pies</td></tr>
<tr><td>Cut fruit and vegetables, bagged pre-washed salads, cooked vegetables, tofu</td><td></td></tr>
<tr><td>Opened infant formula, cream cakes, cheesecake, pizza</td><td></td></tr>
</tbody>
</table>
<p>Always throw out anything with an unusual smell, colour or texture, even if the table says it should be fine.</p>

<h2>Freezer: what to refreeze and what to throw out</h2>
<p>According to FoodSafety.gov, food can be safely refrozen if it <strong>still contains ice crystals or is at 4 °C or below</strong>. Quality (taste, texture) may suffer, but safety does not.</p>
<table>
<thead><tr><th>Food</th><th>Has ice crystals, feels fridge-cold</th><th>Above 4 °C for more than 2 hours</th></tr></thead>
<tbody>
<tr><td>Meat, poultry, fish, stews, soups</td><td>refreeze</td><td>throw out</td></tr>
<tr><td>Ready meals, pizza, convenience food</td><td>refreeze</td><td>throw out</td></tr>
<tr><td>Ice cream, frozen yoghurt</td><td>throw out</td><td>throw out</td></tr>
<tr><td>Soft cheeses, shredded cheese</td><td>refreeze (texture suffers)</td><td>throw out</td></tr>
<tr><td>Hard cheeses</td><td>refreeze</td><td>refreeze</td></tr>
<tr><td>Vegetables</td><td>refreeze</td><td>throw out if above 4 °C for more than 6 hours</td></tr>
<tr><td>Fruit, fruit juices</td><td>refreeze</td><td>refreeze unless mould, a yeasty smell or sliminess develops</td></tr>
<tr><td>Bread, pastries, flour, nuts</td><td>refreeze</td><td>refreeze</td></tr>
<tr><td>Cakes with custard or cheese filling</td><td>refreeze</td><td>throw out</td></tr>
</tbody>
</table>
<p>The Czech 72 Hours handbook advises eating thawed food as soon as possible and, if you want to refreeze it, <strong>cooking it first</strong>. That is a simple rule for meat that has fully thawed but is still cold: cook it and eat it, or freeze the cooked dish once it has cooled.</p>

<h2>Two practical examples</h2>
<p><strong>A 6-hour outage, fridge kept closed.</strong> The freezer is fine and its contents are still frozen. In the fridge, the temperature starts rising above the safe limit after about 4 hours. If you have a thermometer and it shows 5 °C or less, everything is fine. If it shows more, or you have no thermometer, throw out opened dairy products, cold cuts, raw meat, leftovers and soft cheeses; keep butter, hard cheese, vegetables, fruit and bottled sauces.</p>
<p><strong>A 2-day outage, freezer only half full.</strong> A half-full freezer keeps a safe temperature for about 24 hours, so after two days much of it has thawed. Go through the packs one by one: anything that still has ice crystals can be refrozen or cooked straight away. Meat, fish and ready meals that are soft and warmer than fridge-cold belong in the bin. After two days without cooling, throw out almost everything in the fridge except the items in the right-hand column of the table.</p>

<h2>Myths about thawing and refreezing</h2>
<ul>
<li><strong>“Once thawed, never refreeze.”</strong> Not as a general rule. If food stayed cold (ice crystals, 4 °C at most), refreezing is safe according to the USDA; only quality suffers. The problem is time spent warm, not freezing itself.</li>
<li><strong>“If it smells fine, it is fine.”</strong> Not true. The bacteria that cause food poisoning often do not change smell or taste. The CDC is explicit: <strong>never taste food</strong> to find out whether it is safe.</li>
<li><strong>“Cooking will fix it.”</strong> Not true. Some bacteria produce toxins that heat does not destroy. Throw away food that has been warm for a long time.</li>
<li><strong>“Nothing grows in the fridge.”</strong> Not true. The WHO notes that some dangerous microorganisms grow even below 5 °C, which is why chilled food has a limited shelf life.</li>
</ul>

<h2>Who needs to take extra care</h2>
<p>The UK FSA advises extra caution for young children, pregnant women, older people and anyone with weakened immunity or a long-term illness. For them: food must be thoroughly cooked and steaming hot, nothing past its use-by date, and when in doubt, throw it out. Always discard opened infant formula after a power cut.</p>

<h2>When the power comes back</h2>
<ol>
<li>Check the thermometer in the fridge and freezer, or the temperature indicator on the display.</li>
<li>Go through the food using the tables above, starting with meat, fish, dairy and cooked meals.</li>
<li>Wrap discarded food so it does not smell, and wash the fridge. Mop up meltwater from the freezer.</li>
<li>Let the appliances cool down to operating temperature before putting large amounts of food back.</li>
<li>If the loss was significant, photograph the food and check your home contents insurance; some policies cover freezer contents after a power cut. Whether you are entitled to compensation from the distribution system operator is explained in <a href="rada:nahrada-za-vypadek-elektriny">Compensation for a power outage</a>.</li>
</ol>

<h2>How to prepare for the next outage</h2>
<ul>
<li>Get a thermometer for the fridge and the freezer.</li>
<li>Keep a few bottles of water or ice packs in the freezer.</li>
<li>Keep the freezer fairly full; fill empty space with water.</li>
<li>Keep a stock of food that needs neither cooling nor cooking. The full checklist is in <a href="rada:pripravenost-na-blackout">How to prepare for a blackout</a>, and water is covered in <a href="rada:zasoba-pitne-vody">Storing drinking water at home</a>.</li>
</ul>`,
    faq: [
      ["How long does a freezer last without power?", "According to the USDA and CDC, a full freezer keeps a safe temperature for about 48 hours and a half-full one for about 24 hours if it stays closed. Every opening shortens that time."],
      ["How long does food last in the fridge during a power cut?", "A closed fridge stays cold for about 4 hours. Meat, fish, dairy and cooked meals that have been above 4 to 5 °C for more than 2 hours are safer thrown out."],
      ["Can I refreeze thawed meat?", "Yes, if it still contains ice crystals or is at 4 °C or below. Cook fully thawed meat first; throw away meat that has been warm for more than 2 hours."],
      ["What food should I throw away after a power cut?", "Meat, cold cuts, fish, milk, yoghurt, soft cheeses, eggs, mayonnaise salads, cooked pasta and rice and leftovers if they were above 4 °C for more than 2 hours. Hard cheese, butter, whole fruit and vegetables and bread usually keep."],
      ["Can I tell spoiled food by smell?", "Not reliably. The bacteria that cause food poisoning often do not change smell or taste, so the CDC advises never tasting food and throwing it out when in doubt."],
    ],
  },
};
