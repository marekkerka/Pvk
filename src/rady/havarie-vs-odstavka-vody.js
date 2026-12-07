// Rada: havárie vodovodu vs. plánovaná odstávka – lhůty podle § 9 zákona 274/2001 Sb. – zdroje ověřeny 5. 12. 2026
export default {
  id: "havarie-vs-odstavka-vody",
  category: "voda",
  sources: [
    { name: "Zákon č. 274/2001 Sb., o vodovodech a kanalizacích (§ 9, § 15) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2001-274" },
    { name: "Krizport HZS ČR – Narušení dodávek pitné vody (leták)", url: "https://www.krizport.cz/system/files/files/download/29-pitna-voda-1.pdf" },
    { name: "SZÚ – Metodické doporučení: Nouzové zásobování pitnou vodou (2024)", url: "https://szu.gov.cz/wp-content/uploads/2024/11/Metod_doporuceni_NRC_pro_nouz_zasobovani_2024_final.pdf" },
    { name: "SZÚ – Zásady správné praxe při výstavbě a opravách vodovodní sítě", url: "https://szu.gov.cz/wp-content/uploads/2023/02/pece_o_sit.pdf" },
    { name: "Portál veřejné správy – Dodávky pitné vody a odvádění odpadních vod", url: "https://portal.gov.cz/informace/dodavky-pitne-vody-a-odvadeni-odpadnich-vod-INF-316" },
  ],
  cs: {
    slug: "havarie-vodovodu-nebo-planovana-odstavka",
    title: "Havárie vodovodu, nebo plánovaná odstávka vody? Rozdíl",
    h1: "Havárie vodovodu, nebo plánovaná odstávka? Jak je poznat, jak se oznamují a jak dlouho trvají",
    desc: "Kdy musí vodárna odstávku vody oznámit 15 dní předem, kdy smí vodu zavřít bez varování, jak dlouho opravy trvají a kdy přijede cisterna.",
    lead: "Voda přestane téct buď proto, že vodárna dopředu naplánovala práce na síti, nebo proto, že někde praskla trubka. Pro vás se liší hlavně v tom, zda jste měli šanci se připravit, a zákon na oba případy pamatuje jinak.",
    body: `<h2>Dva různé důvody, proč neteče voda</h2>
<p>Zákon č. 274/2001 Sb., o vodovodech a kanalizacích, rozlišuje přerušení dodávky vody podle toho, zda jde o něco, co provozovatel vodovodu (vodárenská společnost) mohl a měl dopředu naplánovat, nebo o událost, kterou předvídat nešlo. Celou úpravu najdete v <strong>§ 9</strong> zákona; platné znění k prosinci 2026 je účinné od 1. 7. 2025.</p>
<ul>
<li><strong>Plánovaná odstávka</strong> (v zákoně „přerušení nebo omezení dodávky při provádění plánovaných oprav, udržovacích a revizních prací“) – výměna potrubí, napojení nového řadu, výměna šoupat a hydrantů, čištění vodojemu. Vodárna ví předem, kde a kdy bude pracovat.</li>
<li><strong>Havárie</strong> – prasklý vodovodní řad nebo přípojka, porucha čerpací stanice, živelní pohroma, nebo situace, kdy hrozí ohrožení zdraví lidí či majetku (například podezření na kontaminaci vody). Tady se jedná okamžitě.</li>
</ul>
<p>Kromě toho smí provozovatel dodávku přerušit i z důvodů na straně odběratele – třeba když odběratel déle než 30 dnů neplatí vodné, brání přístupu k vodoměru nebo odebírá vodu neoprávněně. To jsou ale individuální případy jednoho domu, ne výpadky celé ulice. Podrobněji je popisuje článek <a href="rada:prava-odberatele-vody">o právech odběratele vody</a>.</p>

<h2>Jak dlouho dopředu musí vodárna odstávku oznámit?</h2>
<p>Lhůty stanoví § 9 odst. 7 zákona. Platí tato pravidla:</p>
<table>
<thead><tr><th>Důvod přerušení</th><th>Oznámení předem</th><th>Náhradní zásobování</th></tr></thead>
<tbody>
<tr><td>Plánované opravy, údržba, revize</td><td>nejméně <strong>15 dnů</strong>, včetně doby trvání prací</td><td>ano, v mezích technických možností a místních podmínek</td></tr>
<tr><td>Havárie vodovodu nebo přípojky, živelní pohroma, ohrožení zdraví či majetku</td><td>bez předchozího upozornění</td><td>ano, v mezích technických možností a místních podmínek</td></tr>
<tr><td>Důvody na straně odběratele (neplacení déle než 30 dnů, nevyhovující zařízení, nepřístupný vodoměr, neoprávněný odběr…)</td><td>nejméně <strong>3 dny</strong></td><td>zákon ho neukládá; náklady nese odběratel</td></tr>
</tbody>
</table>
<p>Důležitý detail: zákon ukládá oznámit přerušení <strong>odběrateli</strong>. Odběratelem je podle § 2 odst. 6 vlastník připojeného pozemku nebo stavby, u domů s byty v osobním vlastnictví společenství vlastníků. Nájemník nebo vlastník bytu tedy oznámení od vodárny často přímo nedostane – dostane ho správce domu nebo výbor SVJ, který by ho měl vyvěsit v domě. Vodárny proto odstávky navíc zveřejňují na svém webu, obce na úřední desce, v rozhlasu nebo přes SMS služby.</p>

<h3>Kde se o plánované odstávce dozvíte</h3>
<ul>
<li>na webu vaší vodárenské společnosti (sekce typu „Odstávky“, „Havárie a omezení“),</li>
<li>na vývěsce ve vchodu domu nebo na sloupu v ulici,</li>
<li>na webu, úřední desce nebo v mobilní aplikaci obce,</li>
<li>u správce domu nebo SVJ,</li>
<li>na přehledu <a href="/odstavky-vody">výpadků vody na vypadlo.cz</a>, kde můžete zkontrolovat konkrétní adresu a nastavit si upozornění e-mailem. Jde o neoficiální přehled sestavený z veřejných dat vodáren; závazné jsou vždy informace provozovatele.</li>
</ul>

<h2>Může vodárna zavřít vodu bez varování?</h2>
<p>Ano, ale jen v případech, které vyjmenovává § 9 odst. 5: živelní pohroma, havárie vodovodu, kanalizace nebo přípojky, možné ohrožení zdraví lidí nebo majetku a také vyhlášený stav nedostatku vody, kdy vodoprávní úřad omezí užívání vody. Pokud provozovatel přeruší dodávku kvůli havárii, musí o tom neprodleně informovat krajskou hygienickou stanici, vodoprávní úřad, nemocnice, operační středisko hasičů a dotčené obce. Výjimkou je porucha jen na jedné domovní přípojce.</p>
<p>Ani při havárii nemá vodárna volnou ruku v tom, jak dlouho bude voda vypnutá. Podle § 9 odst. 9 musí <strong>neprodleně odstranit příčinu</strong> a <strong>bezodkladně obnovit dodávku</strong>. Opravy prasklých řadů proto běžně probíhají i v noci a o víkendu.</p>

<h2>Jak poznáte, o který případ jde?</h2>
<ul>
<li><strong>Bylo to oznámené?</strong> Plánovaná odstávka má vždy oznámení s datem a časem. Pokud jste o žádném nevěděli, zeptejte se sousedů nebo správce, zda oznámení nevisí ve vchodu.</li>
<li><strong>Neteče jen vám, nebo celé ulici?</strong> Pokud teče sousedům v domě, ale ne vám, problém bude spíš ve vnitřním vodovodu (uzavřený ventil, porucha v bytě). Pokud neteče celému domu, ale sousednímu ano, může jít o přípojku nebo hlavní uzávěr domu. Pokud neteče celé ulici, jde o síť vodárny.</li>
<li><strong>Je venku vidět voda nebo výkop?</strong> Voda vytékající z vozovky či chodníku, propadlý asfalt nebo technika vodárny téměř vždy znamenají havárii.</li>
<li><strong>Teče slabě nebo zakaleně?</strong> Pokles tlaku a zákal často provázejí havárii v okolí nebo manipulaci se šoupaty.</li>
</ul>
<p>Když zjistíte únik vody na ulici nebo výpadek bez oznámení, zavolejte na <strong>poruchovou (dispečerskou) linku vaší vodárny</strong>. Číslo najdete na faktuře za vodné, na webu vodárny nebo na víčku vodoměrné šachty. Linky bývají v provozu nonstop. Postup krok za krokem popisuje návod <a href="/netece-voda-co-delat">Neteče voda – co dělat</a>.</p>

<h2>Jak dlouho trvá havárie a jak dlouho odstávka?</h2>
<p>Pevná zákonná lhůta pro opravu neexistuje – zákon žádá „neprodleně“ a „bezodkladně“. Z praxe vodáren a z oznámení, která zveřejňují, platí přibližně:</p>
<ul>
<li><strong>Havárie na menším řadu v ulici</strong> obvykle znamená výpadek v řádu hodin: lokalizace poruchy, uzavření úseku, výkop, výměna kusu potrubí nebo nasazení opravné spojky, proplach a napuštění. Leták Krizport HZS ČR k narušení dodávek vody uvádí u běžných havárií nápravu „v řádu hodin, maximálně několika hodin“.</li>
<li><strong>Havárie na velkém přiváděcím řadu</strong>, v zamrzlé půdě, pod frekventovanou silnicí nebo u tramvajové trati může trvat i přes den, protože se čeká na uzavírku, techniku nebo náhradní díly.</li>
<li><strong>Plánovaná odstávka</strong> mívá v oznámení uvedené přesné časové okno, často během pracovního dne. Délku práce vodárna zná předem a podle zákona ji musí v oznámení uvést.</li>
</ul>
<p>Po skončení opravy nemusí voda hned téct čistá. Metodika Státního zdravotního ústavu pro opravy sítě zdůrazňuje pomalé napouštění potrubí, odvzdušnění a proplach, dokud voda nebude čirá. U vás doma se to může projevit zákalem, hnědou barvou nebo „mléčnou“ vodou plnou vzduchu – co s tím, vysvětluje článek <a href="rada:zakalena-voda-po-oprave">o zakalené vodě po opravě vodovodu</a>.</p>

<h2>Kdy přijede cisterna?</h2>
<p>Při havárii i při plánované odstávce má provozovatel podle § 9 odst. 8 povinnost zajistit <strong>náhradní zásobování pitnou vodou</strong>, ovšem „v mezích technických možností a místních podmínek“. V praxi to znamená:</p>
<ul>
<li>u krátkých odstávek a rychle opravitelných havárií vodárna cisternu často nepřistaví – vyplatí se natočit si vodu do zásoby, pokud o odstávce víte;</li>
<li>u delších výpadků nebo u větších oblastí vodárna zpravidla přistaví cisternu nebo vodní vak a zveřejní jejich místo na webu;</li>
<li>přednostně se zásobují nemocnice, sociální zařízení a další citlivé odběratele.</li>
</ul>
<p>Metodika SZÚ k nouzovému zásobování doporučuje, aby u cisteren byl nápis, že vodu k pití je vhodné převařit, protože se může znečistit při přenosu a skladování v domácnosti. Jak s vodou z cisterny zacházet, rozebírá článek <a href="rada:cisterna-nahradni-zasobovani">o cisternách a náhradním zásobování</a>.</p>
<p>Odlišná situace je <strong>krizový stav</strong> (například po rozsáhlé povodni), kdy vodárna nezvládá situaci vlastními silami. Pak se spouští systém nouzového zásobování, který řídí kraj a obce. Podle letáku Krizport se voda vydává řízeně na určených místech a spotřeba se reguluje – v prvních dvou dnech 5 litrů na osobu a den, od třetího dne 15 litrů.</p>

<h2>Jak se na oznámenou odstávku připravit</h2>
<ol>
<li><strong>Natočte vodu</strong> – na pití a vaření počítejte asi 2–3 litry na osobu a den, na základní hygienu a splachování další desítky litrů (vana nebo kbelíky).</li>
<li><strong>Vypněte spotřebiče, které berou vodu</strong> – pračku, myčku a automatické zavlažování naplánujte mimo čas odstávky.</li>
<li><strong>Průtokový ohřívač a plynový kotel</strong> – u některých typů se doporučuje během odstávky vypnout ohřev, aby neběžel bez vody; řiďte se návodem výrobce.</li>
<li><strong>Po obnovení dodávky</strong> nechte nejdřív odtéct studenou vodu z kohoutku nejblíže hlavnímu uzávěru, dokud nebude čirá, a až potom pouštějte pračku, myčku a teplou vodu.</li>
<li><strong>Zkontrolujte vodoměr a ventily</strong> – při napouštění sítě se někdy uvolní nečistoty, které ucpou sítko před vodoměrem nebo perlátor.</li>
</ol>
<p>Pokud bydlíte v bytě a voda neteče jen ve vašem domě, užitečný je také článek <a href="rada:bez-vody-v-byte">Bez vody v bytě</a>.</p>

<h2>Co když odstávka trvá déle, než bylo oznámeno?</h2>
<p>U plánovaných prací se občas stane, že se při výkopu objeví další poškozené potrubí nebo že práce zdrží počasí. Oznámený čas konce je tedy odhad, ne záruka. Doporučený postup:</p>
<ul>
<li>podívejte se na web vodárny, zda nezveřejnila prodloužení nebo novou informaci o cisterně;</li>
<li>pokud nic nenajdete, zavolejte na zákaznickou nebo poruchovou linku a zeptejte se na předpokládaný konec – dispečink má aktuální informace z místa;</li>
<li>při výrazném prodloužení se ptejte i na náhradní zásobování; povinnost ho zajistit platí po celou dobu přerušení;</li>
<li>pokud máte doma člověka závislého na vodě ze zdravotních důvodů (dialýza, kojenec, ležící pacient), řekněte to dispečinku výslovně.</li>
</ul>
<p>Pokud máte pocit, že vodárna opakovaně nedodržuje lhůty nebo odstávky neoznamuje, můžete podat stížnost u provozovatele a následně u krajského úřadu, který vydává povolení k provozování vodovodu a projednává přestupky provozovatelů.</p>

<h2>Časté omyly</h2>
<ul>
<li><strong>„Odstávku mi musí vodárna oznámit osobně.“</strong> Zákon ukládá oznámení odběrateli, tedy vlastníkovi nemovitosti nebo SVJ, ne každému obyvateli. Hlídejte si web vodárny a vývěsky.</li>
<li><strong>„Při havárii musí být cisterna vždycky.“</strong> Povinnost platí jen v mezích technických možností a místních podmínek. U krátké opravy cisterna být nemusí.</li>
<li><strong>„Za škodu z výpadku vody mi vodárna zaplatí.“</strong> Podle § 15 odst. 3 vlastník ani provozovatel neodpovídá za ztráty způsobené nízkým tlakem při omezení dodávky kvůli poruše na vodovodu, výpadku elektřiny, nedostatku vody nebo z důvodů podle § 9 odst. 5 a 6. Jiné nároky posuzuje případ od případu soud nebo smlouva.</li>
<li><strong>„Po opravě je voda nepitná, dokud mi to někdo nepotvrdí.“</strong> Pokud vodárna nebo hygiena nevyhlásí zákaz pití či převařování, je voda po odtočení zákalu pitná. Při nařízení převařování platí pokyn až do jeho odvolání.</li>
</ul>`,
    faq: [
      ["Jak dlouho předem musí vodárna oznámit odstávku vody?", "Plánovanou odstávku kvůli opravám, údržbě nebo revizi musí provozovatel podle § 9 odst. 7 zákona č. 274/2001 Sb. oznámit nejméně 15 dnů předem a uvést i dobu trvání prací."],
      ["Může vodárna vypnout vodu bez oznámení?", "Ano, jen při havárii vodovodu nebo přípojky, živelní pohromě, možném ohrožení zdraví či majetku nebo vyhlášeném nedostatku vody. Příčinu pak musí neprodleně odstranit a dodávku bezodkladně obnovit."],
      ["Jak dlouho trvá oprava havárie vodovodu?", "Pevná lhůta neexistuje. Běžná havárie v ulici obvykle znamená výpadek v řádu hodin, oprava velkého řadu nebo v obtížném terénu může trvat i přes den."],
      ["Musí vodárna při havárii přistavit cisternu?", "Zákon ukládá provozovateli zajistit náhradní zásobování pitnou vodou při havárii i plánované odstávce, ale jen v mezích technických možností a místních podmínek. U krátkých oprav cisterna často nepřijede."],
      ["Komu vodárna oznamuje odstávku v bytovém domě?", "Odběratelem je vlastník domu nebo společenství vlastníků, takže oznámení obvykle dostane správce nebo výbor SVJ. Vodárny odstávky navíc zveřejňují na webu a obce na úřední desce."],
    ],
  },
  en: {
    slug: "water-main-burst-or-planned-water-shutoff",
    title: "Water main burst or planned water shutoff? The difference",
    h1: "Burst water main or planned shutoff? How to tell, how they are announced and how long they last",
    desc: "When a Czech water company must announce a shutoff 15 days ahead, when it may cut supply without warning, how long repairs take and when a tanker comes.",
    lead: "Your tap runs dry either because the water company planned work on the network in advance, or because a pipe burst somewhere. For you the main difference is whether you had a chance to prepare, and Czech law treats the two cases differently.",
    body: `<h2>Two different reasons why there is no water</h2>
<p>The Czech Water Supply and Sewerage Act (zákon č. 274/2001 Sb., o vodovodech a kanalizacích) distinguishes interruptions according to whether the operator of the water network – the water company, in Czech <em>provozovatel vodovodu</em> – could and should have planned them in advance, or whether they could not be foreseen. The rules are in <strong>section 9</strong> of the Act; the version in force in December 2026 has applied since 1 July 2025.</p>
<ul>
<li><strong>Planned shutoff</strong> (<em>plánovaná odstávka</em>; the Act speaks of interrupting supply “while carrying out planned repairs, maintenance and inspection work”) – replacing pipes, connecting a new main, replacing valves and hydrants, cleaning a reservoir. The water company knows in advance where and when it will work.</li>
<li><strong>Emergency</strong> (<em>havárie</em>) – a burst main or service pipe, a pumping station failure, a natural disaster, or a situation threatening people's health or property (for example suspected contamination). Action is taken immediately.</li>
</ul>
<p>The operator may also cut supply for reasons on the customer's side – for instance if the customer has not paid the water charge for more than 30 days, refuses access to the water meter or takes water without authorisation. These are individual cases affecting one building, not outages of a whole street. They are covered in more detail in the article <a href="rada:prava-odberatele-vody">on the rights of water customers</a>.</p>

<h2>How far in advance must a shutoff be announced?</h2>
<p>The notice periods are set by section 9(7) of the Act:</p>
<table>
<thead><tr><th>Reason for the interruption</th><th>Advance notice</th><th>Substitute supply</th></tr></thead>
<tbody>
<tr><td>Planned repairs, maintenance, inspections</td><td>at least <strong>15 days</strong>, including the expected duration</td><td>yes, within technical possibilities and local conditions</td></tr>
<tr><td>Burst main or service pipe, natural disaster, risk to health or property</td><td>no advance warning required</td><td>yes, within technical possibilities and local conditions</td></tr>
<tr><td>Reasons on the customer's side (unpaid bills over 30 days, unsuitable installation, inaccessible meter, unauthorised use…)</td><td>at least <strong>3 days</strong></td><td>not required by law; the customer bears the costs</td></tr>
</tbody>
</table>
<p>One important detail: the Act requires notice to be given to the <strong>customer</strong> (<em>odběratel</em>). Under section 2(6) the customer is the owner of the connected land or building; in blocks of owner-occupied flats it is the owners' association (<em>společenství vlastníků</em>, SVJ). Tenants and flat owners therefore often do not receive the notice directly – it goes to the building manager or the SVJ committee, who should put it up in the building. That is why water companies also publish shutoffs on their websites, and municipalities on their official notice boards, through local radio or SMS services.</p>

<h3>Where to find out about a planned shutoff</h3>
<ul>
<li>on your water company's website (sections such as <em>Odstávky</em> or <em>Havárie a omezení</em>),</li>
<li>on a notice at the entrance to your building or on a post in the street,</li>
<li>on the municipality's website, official notice board (<em>úřední deska</em>) or mobile app,</li>
<li>from your building manager or owners' association,</li>
<li>on the <a href="/en/water-outages">water outages overview on vypadlo.cz</a>, where you can check a specific address and set up email alerts. It is an unofficial overview compiled from public data published by water companies; the operator's information is always what counts.</li>
</ul>

<h2>Can the water company cut the water without warning?</h2>
<p>Yes, but only in the cases listed in section 9(5): a natural disaster, an emergency on the water main, sewer or service connection, a possible threat to people's health or property, and also a declared water shortage when the water authority restricts water use. When the operator cuts supply because of an emergency, it must immediately inform the regional public health authority (<em>krajská hygienická stanice</em>), the water authority, hospitals, the fire and rescue service's operations centre and the affected municipalities. A failure on a single house connection is the exception.</p>
<p>Even in an emergency the water company is not free to decide how long the water stays off. Under section 9(9) it must <strong>remove the cause without delay</strong> and <strong>restore supply promptly</strong>. That is why burst mains are routinely repaired at night and at weekends.</p>

<h2>How can you tell which one it is?</h2>
<ul>
<li><strong>Was it announced?</strong> A planned shutoff always comes with a notice giving the date and time. If you did not know about one, ask your neighbours or the building manager whether a notice is up in the entrance.</li>
<li><strong>Is it just you, or the whole street?</strong> If neighbours in your building have water and you do not, the problem is more likely in your internal plumbing (a closed valve, a fault in the flat). If the whole building is dry but the next one is not, it may be the service pipe or the building's main stop valve. If the whole street is affected, it is the water company's network.</li>
<li><strong>Can you see water or an excavation outside?</strong> Water coming up through the road or pavement, sunken tarmac or water company vehicles almost always mean an emergency.</li>
<li><strong>Is the water weak or cloudy?</strong> A drop in pressure and cloudiness often accompany a burst nearby or valve operations on the network.</li>
</ul>
<p>If you see water leaking in the street or lose supply without notice, call your <strong>water company's fault line</strong> (<em>poruchová</em> or <em>dispečerská linka</em>). You will find the number on your water bill, on the company's website or sometimes on the lid of the meter chamber. These lines usually run around the clock. A step-by-step guide is in <a href="/en/no-water-what-to-do">No water – what to do</a>.</p>

<h2>How long does an emergency last, and how long a planned shutoff?</h2>
<p>There is no fixed statutory deadline for a repair – the Act requires action “without delay” and “promptly”. Judging by water companies' practice and the notices they publish, roughly:</p>
<ul>
<li><strong>A burst on a smaller main in your street</strong> usually means an outage measured in hours: locating the leak, isolating the section, digging, replacing a piece of pipe or fitting a repair clamp, flushing and refilling. A leaflet on drinking water disruptions published on Krizport, the Czech Fire and Rescue Service's preparedness portal, says ordinary emergencies are fixed “within hours, at most several hours”.</li>
<li><strong>A burst on a large trunk main</strong>, in frozen ground, under a busy road or near a tram line can take more than a day, because a road closure, heavy equipment or spare parts are needed.</li>
<li><strong>A planned shutoff</strong> normally has an exact time window in the notice, often during a working day. The water company knows the length of the work in advance and the law requires it to state it.</li>
</ul>
<p>Once the repair is finished, the water may not run clear straight away. The National Institute of Public Health (<em>Státní zdravotní ústav</em>, SZÚ) guidance on network repairs stresses slow refilling, venting the air and flushing until the water is clear. At home this can show up as cloudy, brown or “milky” water full of air – the article <a href="rada:zakalena-voda-po-oprave">on cloudy water after a repair</a> explains what to do.</p>

<h2>When does a water tanker come?</h2>
<p>In an emergency as well as during a planned shutoff, section 9(8) obliges the operator to provide a <strong>substitute supply of drinking water</strong> (<em>náhradní zásobování</em>) – but only “within technical possibilities and local conditions”. In practice this means:</p>
<ul>
<li>for short shutoffs and quickly fixed bursts the water company often sends no tanker – if you know about a shutoff, it pays to fill some containers in advance;</li>
<li>for longer outages or larger areas the company usually brings a tanker (<em>cisterna</em>) or a water bag and publishes the location on its website;</li>
<li>hospitals, care homes and other vulnerable customers are supplied first.</li>
</ul>
<p>SZÚ guidance on emergency supply recommends a sign by the tanker saying that drinking water should preferably be boiled, because it can become contaminated while being carried and stored at home. How to handle tanker water is covered in the article <a href="rada:cisterna-nahradni-zasobovani">on water tankers and substitute supply</a>.</p>
<p>A <strong>declared crisis</strong> (for example after a major flood), when the water company can no longer cope on its own, is a different situation. An emergency supply system run by the region and municipalities is then activated. According to the Krizport leaflet, water is distributed at designated points and rationed – 5 litres per person per day for the first two days, 15 litres from the third day.</p>

<h2>How to prepare for an announced shutoff</h2>
<ol>
<li><strong>Fill containers</strong> – for drinking and cooking allow about 2–3 litres per person per day, plus a few dozen litres for basic hygiene and flushing the toilet (a bath or buckets).</li>
<li><strong>Plan around appliances that use water</strong> – schedule the washing machine, dishwasher and automatic irrigation outside the shutoff.</li>
<li><strong>Instantaneous water heaters and gas boilers</strong> – for some models it is recommended to switch off heating during the shutoff so it does not run dry; follow the manufacturer's instructions.</li>
<li><strong>When the water comes back</strong>, first run the cold tap closest to the main stop valve until the water is clear, and only then use the washing machine, dishwasher and hot water.</li>
<li><strong>Check the meter and taps</strong> – when the network is refilled, loosened debris can clog the strainer in front of the meter or the tap aerator.</li>
</ol>
<p>If you live in a flat and only your building is without water, the article <a href="rada:bez-vody-v-byte">No water in your flat</a> may also help.</p>

<h2>What if the shutoff lasts longer than announced?</h2>
<p>With planned work it sometimes happens that more damaged pipe turns up once the trench is open, or that the weather slows things down. The announced end time is an estimate, not a guarantee. What to do:</p>
<ul>
<li>check the water company's website for an extension or new information about a tanker;</li>
<li>if there is nothing, call the customer or fault line and ask for the expected end – the control room has live information from the site;</li>
<li>if the delay is significant, ask about substitute supply too; the duty to provide it applies for the whole interruption;</li>
<li>if someone in your household depends on water for medical reasons (home dialysis, a baby, a bedridden patient), tell the control room explicitly.</li>
</ul>
<p>If you feel the water company repeatedly fails to keep to the notice periods or does not announce shutoffs, you can complain to the operator and then to the regional authority (<em>krajský úřad</em>), which issues operating permits for water networks and deals with operators' offences.</p>

<h2>Common misconceptions</h2>
<ul>
<li><strong>“The water company has to tell me personally.”</strong> The Act requires notice to the customer, meaning the property owner or the owners' association, not every resident. Keep an eye on the company's website and on notices in your building.</li>
<li><strong>“There is always a tanker during an emergency.”</strong> The obligation applies only within technical possibilities and local conditions. For a short repair there may be none.</li>
<li><strong>“The water company will compensate me for an outage.”</strong> Under section 15(3) neither the owner nor the operator is liable for losses caused by low pressure when supply is restricted because of a network failure, a power cut, a water shortage or the reasons in section 9(5) and (6). Other claims depend on the contract or are decided case by case by the courts.</li>
<li><strong>“After a repair the water is unsafe until someone confirms otherwise.”</strong> Unless the water company or the public health authority announces a ban on drinking or a boil-water notice, the water is drinkable once any cloudiness has run off. A boil-water notice applies until it is withdrawn.</li>
</ul>`,
    faq: [
      ["How far in advance must a water shutoff be announced in the Czech Republic?", "A planned shutoff for repairs, maintenance or inspections must be announced at least 15 days in advance under section 9(7) of Act No. 274/2001 Sb., together with the expected duration of the work."],
      ["Can the water company cut off water without notice?", "Yes, but only in an emergency on the network or service pipe, a natural disaster, a possible threat to health or property, or a declared water shortage. It must then remove the cause without delay and restore supply promptly."],
      ["How long does it take to repair a burst water main?", "There is no fixed deadline. A typical burst in a street means an outage of a few hours; a large main or difficult location can take more than a day."],
      ["Does the water company have to send a water tanker?", "The law requires a substitute drinking water supply during emergencies and planned shutoffs, but only within technical possibilities and local conditions. For short repairs a tanker often does not come."],
      ["Who gets the shutoff notice in a block of flats?", "The legal customer is the building owner or the owners' association, so the notice usually goes to the building manager or committee. Water companies also publish shutoffs online and municipalities on their notice boards."],
    ],
  },
};
