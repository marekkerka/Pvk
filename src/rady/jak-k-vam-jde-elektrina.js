// Rada: cesta elektřiny od elektrárny po zásuvku, kdo vlastní co – zdroje ověřeny 7. 12. 2026
export default {
  id: "jak-k-vam-jde-elektrina",
  category: "pojmy",
  sources: [
    { name: "ČEPS – Údaje o přenosové soustavě (stav k 31. 5. 2026)", url: "https://www.ceps.cz/cs/udaje-o-ps" },
    { name: "Zákon č. 458/2000 Sb., energetický zákon (§ 2, § 45, § 49) – Zákony pro lidi", url: "https://www.zakonyprolidi.cz/cs/2000-458" },
    { name: "ČEZ Distribuce – Plán rozvoje regionální distribuční soustavy 2026–2035 (červen 2026)", url: "https://www.cezdistribuce.cz/file/edee/dist/vkp/2026.06.26_cezd_plan.rozvoje.regionalni.distribucni.soustavy.2026-35_final.pdf" },
    { name: "ČEPS – Profil společnosti", url: "https://www.ceps.cz/cs/profil-spolecnosti" },
  ],
  cs: {
    slug: "jak-k-vam-jde-elektrina-prenosova-distribucni-soustava",
    title: "Jak k vám jde elektřina: přenos, distribuce, trafostanice",
    h1: "Jak k vám jde elektřina: od elektrárny přes rozvodny a trafostanici až do zásuvky",
    desc: "Přenosová soustava ČEPS, distribuce 110 kV, 22 kV a 0,4 kV, rozvodny, trafostanice, přípojka a elektroměr: kdo co vlastní a proč porucha vn vypne celou obec.",
    lead: "Elektřina urazí cestu přes několik napěťových hladin a provozovatelů, než se dostane do vaší zásuvky. Když víte, jak síť vypadá, snáz pochopíte, proč jedna porucha vypne dvě ulice a jiná celý okres, a koho kvůli čemu kontaktovat.",
    body: `<p>Elektrizační soustava je podle energetického zákona propojený soubor zařízení pro výrobu, přenos, transformaci a distribuci elektřiny, včetně přípojek. Pro běžného odběratele je užitečné rozdělit ji na pět částí: výroba, přenosová soustava, distribuční soustava, přípojka a odběrné místo s elektroměrem. Každou část provozuje někdo jiný a každá porucha se projeví jinak.</p>

<h2>Proč se elektřina přenáší na vysokém napětí</h2>
<p>Při přenosu elektřiny se část energie ztrácí ohřevem vodičů. Ztráty rostou s druhou mocninou proudu. Stejný výkon lze přenést buď velkým proudem při nízkém napětí, nebo malým proudem při vysokém napětí. Proto se elektřina na dlouhé vzdálenosti vede při stovkách tisíc voltů a teprve blízko spotřebitelů se postupně transformuje dolů. Transformátor funguje jen se střídavým proudem, a proto se v Evropě používá střídavá soustava s frekvencí 50 Hz.</p>

<h2>1. Výroba: elektrárny</h2>
<p>Velké elektrárny (jaderné, uhelné, paroplynové a velké vodní) vyrábějí elektřinu v generátorech a blokové transformátory ji zvyšují na napětí přenosové soustavy. Menší zdroje, jako jsou větrné parky, bioplynové stanice a menší fotovoltaiky, se připojují do distribuční soustavy na 110 kV nebo 22 kV. Střešní fotovoltaika na rodinném domě je připojená na nízké napětí, tedy úplně na konci sítě. Elektřina proto dnes neteče jen „shora dolů“: za slunečného dne může z ulice s mnoha střešními elektrárnami téct zpět do vyšších hladin.</p>

<h2>2. Přenosová soustava: „dálnice“ ČEPS</h2>
<p>Přenosovou soustavu tvoří podle zákona vedení a zařízení <strong>400 kV a 220 kV</strong> a vybraná vedení 110 kV. Provozuje ji jediná společnost, státní ČEPS, a.s. Ta také v každém okamžiku udržuje rovnováhu mezi výrobou a spotřebou a řídí přeshraniční toky.</p>
<p>Podle údajů ČEPS (stav k 31. 5. 2026) tvoří přenosovou soustavu:</p>
<table>
<thead><tr><th>Zařízení</th><th>Rozsah</th></tr></thead>
<tbody>
<tr><td>Vedení 400 kV</td><td>4 220 km</td></tr>
<tr><td>Vedení 220 kV</td><td>1 539 km</td></tr>
<tr><td>Rozvodny 400 kV / 220 kV</td><td>31 / 13</td></tr>
<tr><td>Transformátory 400/110 kV a 220/110 kV</td><td>58 a 14</td></tr>
<tr><td>Přeshraniční vedení 400 kV / 220 kV</td><td>11 / 5</td></tr>
</tbody>
</table>
<p>Přenosová soustava je zokruhovaná a dimenzovaná tak, aby výpadek jednoho prvku (vedení, transformátoru, bloku elektrárny) nezpůsobil přerušení dodávky. Odborně se tomu říká kritérium N-1. Když přesto selže víc prvků najednou, může dojít k rozsáhlému výpadku. Tak to bylo 4. července 2025, kdy se po pádu vodiče na vedení 400 kV a souběhu dalších událostí odpojila část soustavy. Podrobně to popisuje článek o <a href="rada:blackout-prenosova-soustava">blackoutu a přenosové soustavě</a>.</p>

<h2>3. Distribuční soustava: od 110 kV po 230 V</h2>
<p>Na přenosovou soustavu navazují <strong>regionální distribuční soustavy</strong>. Největší jsou tři: ČEZ Distribuce (většina území Čech a severní Moravy a Slezska), EG.D (jih Čech a Moravy) a PREdistribuce (Praha). Vedle nich existují menší lokální distribuční soustavy, například v průmyslových areálech. Distribuční soustava má tři hlavní napěťové hladiny:</p>
<table>
<thead><tr><th>Hladina</th><th>Napětí</th><th>K čemu slouží</th></tr></thead>
<tbody>
<tr><td>vvn – velmi vysoké napětí</td><td>110 kV</td><td>rozvod v rámci regionu, napájí transformovny 110 kV / vn a velké podniky</td></tr>
<tr><td>vn – vysoké napětí</td><td>nejčastěji 22 kV, místy 35 kV, 10 kV nebo 6 kV</td><td>rozvod v rámci okresu, vedení mezi obcemi, napájí trafostanice a středně velké odběratele</td></tr>
<tr><td>nn – nízké napětí</td><td>0,4 kV (400/230 V)</td><td>rozvod v ulicích, napájí domácnosti a menší firmy</td></tr>
</tbody>
</table>
<p>Pro představu o velikosti: ČEZ Distribuce podle svého plánu rozvoje (červen 2026) zásobuje přibližně 3,8 milionu odběrných míst na zhruba dvou třetinách území ČR. Provozuje přes 170 tisíc km vedení (z toho asi 10 tisíc km na 110 kV, 52 tisíc km na vn a 109 tisíc km na nn), 284 transformoven a přes 48 tisíc trafostanic vn/nn.</p>

<h2>Rozvodna, transformovna, trafostanice: jaký je rozdíl</h2>
<ul>
<li><strong>Rozvodna</strong> je uzel, ve kterém se vedení spojují a rozdělují pomocí vypínačů a odpojovačů. Často je spojená s transformací, proto se mluví o rozvodnách a transformovnách současně.</li>
<li><strong>Transformovna</strong> (v hovoru „rozvodna 110 kV“) mění napětí mezi vyššími hladinami, typicky 400/110 kV (na rozhraní přenosu a distribuce) nebo 110/22 kV (napájí vn síť pro okolí). Výpadek transformovny 110/22 kV může vypnout tisíce až desetitisíce odběratelů.</li>
<li><strong>Trafostanice</strong> (transformační stanice vn/nn) je poslední stupeň: mění 22 kV na 400/230 V. Na vesnici to bývá stožárová trafostanice na sloupu, ve městě zděný domek nebo kontejner, případně místnost v suterénu domu. Jedna trafostanice napájí jednotky až stovky odběrných míst. U ČEZ Distribuce připadá v průměru zhruba 80 odběrných míst na jednu trafostanici.</li>
</ul>

<h2>4. Přípojka: kde končí síť a začíná váš dům</h2>
<p>Elektrická přípojka podle energetického zákona začíná odbočením od vedení distribuční soustavy a slouží k připojení odběrného zařízení. U nízkého napětí platí:</p>
<ul>
<li>Přípojka <strong>končí hlavní domovní pojistkovou skříní</strong> (u venkovního vedení) nebo <strong>hlavní domovní kabelovou skříní</strong> (u kabelového vedení). Skříň je součástí přípojky a umisťuje se na objektu, na hranici pozemku nebo v její blízkosti.</li>
<li>V zastavěném území zřizuje přípojku nn na své náklady <strong>distributor</strong>. Mimo zastavěné území platí distributor přípojku do 50 m, delší si hradí žadatel.</li>
<li><strong>Vlastníkem přípojky je ten, kdo zaplatil její zřízení.</strong> Vlastník musí zajistit její provoz, údržbu a opravy. Distributor je povinen ji za úplatu provozovat a opravovat, pokud o to vlastník písemně požádá.</li>
</ul>
<p>Prakticky: na většině novějších přípojek ve městech a obcích je vlastníkem distributor. U starších přípojek nebo přípojek k samotám to může být jinak. Pokud jste si nejste jistí, informaci najdete ve smlouvě o připojení nebo ji získáte od distributora.</p>

<h2>5. Elektroměr a domovní instalace</h2>
<p>Za hlavní domovní skříní následuje <strong>elektroměrový rozvaděč</strong> s hlavním jističem před elektroměrem a elektroměrem samotným. Měření v distribuční soustavě zajišťuje podle zákona distributor. Elektroměr osazuje a spravuje on a hlavní jistič i elektroměr zajišťuje plombami proti neoprávněné manipulaci. Zákazník musí na své náklady zajistit technické podmínky pro instalaci měření, tedy vhodný rozvaděč, a jakýkoli zásah do měřicího zařízení bez souhlasu distributora zákon zakazuje.</p>
<p>Za elektroměrem začíná <strong>odběrné elektrické zařízení</strong>: rozvody v domě, bytový rozvaděč s jističi a chrániči, zásuvky a spotřebiče. To je věc vlastníka domu, v bytovém domě SVJ nebo družstva (společné prostory a stoupačky) a vlastníka nebo nájemce bytu (rozvody v bytě). Rozdíl mezi jističem, chráničem a přepěťovou ochranou vysvětluje článek <a href="rada:jistic-chranic-prepetova-ochrana">jistič, chránič a přepěťová ochrana</a>.</p>

<h2>Kdo je za co odpovědný</h2>
<table>
<thead><tr><th>Část</th><th>Kdo ji provozuje</th><th>Na koho se obrátit při problému</th></tr></thead>
<tbody>
<tr><td>Přenosová soustava 400/220 kV</td><td>ČEPS</td><td>odběratel přímo ne, řeší distributor</td></tr>
<tr><td>Distribuční soustava 110 kV, vn, nn, trafostanice</td><td>distributor podle území</td><td>poruchová linka distributora</td></tr>
<tr><td>Přípojka a hlavní domovní skříň</td><td>vlastník přípojky, nejčastěji distributor</td><td>distributor</td></tr>
<tr><td>Elektroměr, hlavní jistič (plomba)</td><td>distributor</td><td>distributor</td></tr>
<tr><td>Rozvody za elektroměrem</td><td>vlastník domu nebo bytu, SVJ</td><td>elektrikář, správce domu</td></tr>
<tr><td>Smlouva a faktura za elektřinu</td><td>obchodník (dodavatel)</td><td>obchodník</td></tr>
</tbody>
</table>
<p>Obchodník s elektřinou, kterému platíte fakturu, síť nevlastní a poruchy neopravuje. Proč je to tak a koho kdy kontaktovat, popisuje článek <a href="rada:distributor-vs-obchodnik">distributor vs. obchodník</a>. Poruchové linky distributorů: ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 224 915 151.</p>

<h2>Proč odstávka nn vypne jen pár ulic a porucha vn celou obec</h2>
<p>Síť je stromová: z jedné transformovny 110/22 kV vychází několik vn vedení, na každém visí desítky trafostanic a z každé trafostanice vede několik nn vývodů do ulic. Kde ve stromu porucha vznikne, tolik odběratelů vypadne:</p>
<ul>
<li><strong>Porucha nebo práce na nn vývodu</strong> (kabel v ulici, pojistka ve skříni): bez proudu je část ulice nebo několik domů.</li>
<li><strong>Porucha nebo odstávka trafostanice</strong>: bez proudu jsou všichni, které tato trafostanice napájí. V obci to může být jedna čtvrť, ve městě několik domů nebo bloků.</li>
<li><strong>Porucha vn vedení</strong> (strom na vedení 22 kV, poškozený kabel): ochrany vypnou celý vývod a s ním všechny trafostanice na něm. Bez proudu bývá celá obec nebo několik obcí. Distributor pak vadný úsek dálkově nebo ručně odpojí a zbytek znovu zapne, často ze sousedního vedení. Proto proud u mnoha lidí naskočí za pár minut až desítek minut, zatímco v postiženém úseku se čeká na opravu.</li>
<li><strong>Výpadek transformovny 110 kV nebo přenosové soustavy</strong>: bez proudu jsou celé okresy či regiony.</li>
</ul>
<p>Plánované odstávky se proto plánují po trafostanicích nebo úsecích nn: distributor vypne jen nezbytnou část. Jak se na odstávku připravit, popisuje článek <a href="rada:planovana-odstavka-elektriny">plánovaná odstávka elektřiny</a>.</p>

<h2>Jak poznat, kde je problém</h2>
<ul>
<li><strong>Nejde proud jen vám</strong> a sousedé ho mají: zkontrolujte jističe a chránič v bytovém rozvaděči. Pokud je vše zapnuté, může jít o hlavní jistič nebo pojistky v domovní skříni. Volejte distributora.</li>
<li><strong>Nejde celý dům nebo ulice:</strong> nejspíš porucha nn nebo trafostanice. Ověřte, jestli o ní distributor ví (jeho mapa poruch), a případně ji nahlaste.</li>
<li><strong>Nejde celá obec nebo město:</strong> porucha vn nebo vyšší. Distributor o ní ví z dispečinku, není nutné volat všem.</li>
<li><strong>Svítí slabě, spotřebiče se chovají divně, jedna fáze nejde:</strong> může jít o přerušený nulový vodič, což je nebezpečné. Vypněte citlivé spotřebiče a volejte distributora.</li>
</ul>
<p>Postup krok za krokem najdete v návodu <a href="/nejde-proud-co-delat">nejde proud, co dělat</a>. Aktuální poruchy a plánované odstávky distributorů zobrazujeme na stránce <a href="/vypadky-proudu">výpadky proudu</a>. Na vypadlo.cz si můžete zkontrolovat svou adresu. Údaje přebíráme z veřejných zdrojů distributorů, závazné jsou vždy informace distributora.</p>`,
    faq: [
      ["Jaký je rozdíl mezi přenosovou a distribuční soustavou?", "Přenosová soustava (400 kV, 220 kV a vybraná 110 kV vedení) přenáší elektřinu po celé republice a provozuje ji ČEPS. Distribuční soustava (110 kV, vn a nn) ji rozvádí v regionech až k odběratelům a provozují ji distributoři jako ČEZ Distribuce, EG.D a PREdistribuce."],
      ["Kdo vlastní elektrickou přípojku?", "Podle energetického zákona je vlastníkem přípojky ten, kdo uhradil náklady na její zřízení. Přípojky nízkého napětí v zastavěném území zřizuje na své náklady distributor, takže je obvykle vlastní on."],
      ["Kde končí přípojka elektřiny?", "Přípojka nízkého napětí končí hlavní domovní pojistkovou skříní u venkovního vedení nebo hlavní domovní kabelovou skříní u kabelu. Skříň je součástí přípojky, za ní začíná elektroměrový rozvaděč a odběrné zařízení."],
      ["Co je trafostanice?", "Trafostanice mění vysoké napětí, typicky 22 kV, na nízké napětí 400/230 V pro domácnosti. Jedna trafostanice napájí jednotky až stovky odběrných míst, proto její výpadek postihne jen část obce."],
      ["Proč při poruše vypadne proud v celé obci?", "Při poruše na vedení vysokého napětí ochrany vypnou celý vývod se všemi trafostanicemi, které na něm visí. Distributor pak poškozený úsek odpojí a zbytek obvykle během minut až desítek minut znovu zapne."],
    ],
  },
  en: {
    slug: "how-electricity-reaches-your-home",
    title: "How electricity reaches your home in Czechia: the grid",
    h1: "How electricity reaches your home: from power station through substations to your socket",
    desc: "The ČEPS transmission grid, distribution at 110 kV, 22 kV and 0.4 kV, substations, transformer stations, connection and meter: who owns what in Czechia.",
    lead: "Electricity passes through several voltage levels and several companies before it reaches your socket. Knowing how the grid is laid out makes it easier to understand why one fault cuts off two streets and another a whole district, and whom to contact about what.",
    body: `<p>Under the Czech Energy Act, the power system is an interconnected set of facilities for generating, transmitting, transforming and distributing electricity, including service connections. For a household it is useful to divide it into five parts: generation, the transmission system, the distribution system, the service connection, and the supply point with its meter. Each part is run by someone else, and a fault in each shows up differently.</p>

<h2>Why electricity is transmitted at high voltage</h2>
<p>Some energy is always lost as heat in the conductors, and these losses grow with the square of the current. The same power can be carried either by a large current at low voltage or by a small current at high voltage. That is why electricity travels long distances at hundreds of thousands of volts and is stepped down only close to the consumer. Transformers work only with alternating current, which is why Europe uses an AC system at 50 Hz.</p>

<h2>1. Generation: power stations</h2>
<p>Large power stations (nuclear, coal, gas and large hydro) generate electricity in generators, and step-up transformers raise it to transmission voltage. Smaller sources such as wind farms, biogas plants and smaller solar parks connect to the distribution system at 110 kV or 22 kV. Rooftop solar on a family house is connected at low voltage, right at the end of the grid. Electricity therefore no longer flows only "downhill": on a sunny day, a street with many rooftop systems can push power back up into higher voltage levels.</p>

<h2>2. The transmission system: the ČEPS "motorways"</h2>
<p>By law, the transmission system consists of <strong>400 kV and 220 kV</strong> lines and equipment plus selected 110 kV lines. It is run by a single state-owned company, ČEPS, a.s., which also keeps generation and consumption in balance at every moment and manages cross-border flows.</p>
<p>According to ČEPS (data as of 31 May 2026), the transmission system includes:</p>
<table>
<thead><tr><th>Equipment</th><th>Extent</th></tr></thead>
<tbody>
<tr><td>400 kV lines</td><td>4,220 km</td></tr>
<tr><td>220 kV lines</td><td>1,539 km</td></tr>
<tr><td>400 kV / 220 kV substations</td><td>31 / 13</td></tr>
<tr><td>400/110 kV and 220/110 kV transformers</td><td>58 and 14</td></tr>
<tr><td>Cross-border 400 kV / 220 kV lines</td><td>11 / 5</td></tr>
</tbody>
</table>
<p>The transmission grid is meshed and designed so that the loss of any single element (a line, a transformer, a generating unit) does not interrupt supply. Engineers call this the N-1 criterion. If several elements fail at once, a large outage can still happen. That is what occurred on 4 July 2025, when a conductor fell on a 400 kV line and, combined with other events, part of the grid was disconnected. See our article on <a href="rada:blackout-prenosova-soustava">blackouts and the transmission system</a>.</p>

<h2>3. The distribution system: from 110 kV down to 230 V</h2>
<p>The transmission system feeds the <strong>regional distribution systems</strong>. There are three big ones: ČEZ Distribuce (most of Bohemia, northern Moravia and Silesia), EG.D (the south of Bohemia and Moravia) and PREdistribuce (Prague). There are also smaller local distribution systems, for example in industrial estates. The distribution system has three main voltage levels:</p>
<table>
<thead><tr><th>Level</th><th>Voltage</th><th>What it does</th></tr></thead>
<tbody>
<tr><td>vvn – extra-high voltage</td><td>110 kV</td><td>regional backbone, feeds 110 kV / high-voltage substations and large factories</td></tr>
<tr><td>vn – high voltage</td><td>usually 22 kV, in places 35 kV, 10 kV or 6 kV</td><td>distribution within a district, lines between villages, feeds transformer stations and medium-sized customers</td></tr>
<tr><td>nn – low voltage</td><td>0.4 kV (400/230 V)</td><td>street network, supplies homes and small businesses</td></tr>
</tbody>
</table>
<p>For a sense of scale: according to its development plan (June 2026), ČEZ Distribuce supplies about 3.8 million supply points across roughly two thirds of Czechia. It operates more than 170,000 km of lines (about 10,000 km at 110 kV, 52,000 km at high voltage and 109,000 km at low voltage), 284 substations and more than 48,000 transformer stations.</p>

<h2>Switching station, substation, transformer station: what is the difference</h2>
<ul>
<li>A <strong>switching station</strong> (<em>rozvodna</em>) is a node where lines are connected and separated with circuit breakers and disconnectors. It is often combined with transformation, so Czechs use the word loosely for both.</li>
<li>A <strong>substation</strong> (<em>transformovna</em>, colloquially "the 110 kV substation") converts between the higher levels, typically 400/110 kV at the boundary of transmission and distribution, or 110/22 kV to feed the local high-voltage network. Losing a 110/22 kV substation can cut off thousands to tens of thousands of customers.</li>
<li>A <strong>transformer station</strong> (<em>trafostanice</em>) is the last step, converting 22 kV to 400/230 V. In villages it is often a pole-mounted unit; in towns a small brick building, a kiosk, or a room in a basement. One transformer station supplies anywhere from a handful to hundreds of supply points; at ČEZ Distribuce the average works out at about 80 per station.</li>
</ul>

<h2>4. The service connection: where the grid ends and your building begins</h2>
<p>Under the Energy Act, the service connection (<em>elektrická přípojka</em>) starts where it branches off the distribution line and serves to connect the customer's installation. For low voltage:</p>
<ul>
<li>The connection <strong>ends at the main service fuse box</strong> (<em>hlavní domovní pojistková skříň</em>, for overhead lines) or the <strong>main service cable box</strong> (<em>hlavní domovní kabelová skříň</em>, for underground cables). The box is part of the connection and is placed on the building, on the property boundary or close to it.</li>
<li>In built-up areas, the low-voltage connection is built at the <strong>distributor's</strong> expense. Outside built-up areas the distributor pays for up to 50 m; longer connections are paid for by the applicant.</li>
<li><strong>The connection belongs to whoever paid for it.</strong> The owner must ensure its operation, maintenance and repair. The distributor must operate and repair it for a fee if the owner asks in writing.</li>
</ul>
<p>In practice, most newer connections in towns and villages are owned by the distributor. Older connections or those to isolated houses may be different. If you are not sure, check your connection agreement or ask the distributor.</p>

<h2>5. The meter and the building's wiring</h2>
<p>After the main service box comes the <strong>meter cabinet</strong> (<em>elektroměrový rozvaděč</em>) with the main circuit breaker before the meter and the meter itself. By law, metering in the distribution system is the distributor's job. The distributor installs and manages the meter and seals both the main breaker and the meter against tampering. The customer must provide, at their own cost, suitable conditions for the meter, meaning an appropriate cabinet, and the law forbids any interference with the metering equipment without the distributor's consent.</p>
<p>Beyond the meter is the <strong>customer's installation</strong>: wiring in the building, the consumer unit with circuit breakers and RCDs, sockets and appliances. That is the responsibility of the building owner; in a block of flats, the owners' association (SVJ) or housing cooperative for common areas and risers, and the flat owner or tenant for wiring inside the flat. The difference between a circuit breaker, an RCD and a surge protector is explained in <a href="rada:jistic-chranic-prepetova-ochrana">breakers, RCDs and surge protection</a>.</p>

<h2>Who is responsible for what</h2>
<table>
<thead><tr><th>Part</th><th>Who runs it</th><th>Whom to contact</th></tr></thead>
<tbody>
<tr><td>Transmission system 400/220 kV</td><td>ČEPS</td><td>not customers directly; the distributor deals with it</td></tr>
<tr><td>Distribution 110 kV, high and low voltage, transformer stations</td><td>the distributor for your area</td><td>the distributor's fault line</td></tr>
<tr><td>Service connection and main service box</td><td>the owner of the connection, usually the distributor</td><td>the distributor</td></tr>
<tr><td>Meter, main circuit breaker (sealed)</td><td>the distributor</td><td>the distributor</td></tr>
<tr><td>Wiring beyond the meter</td><td>the building or flat owner, SVJ</td><td>an electrician, the building manager</td></tr>
<tr><td>Contract and electricity bill</td><td>the supplier (retailer)</td><td>the supplier</td></tr>
</tbody>
</table>
<p>The supplier you pay your bill to does not own the grid and does not repair faults. Why that is and whom to call when is explained in <a href="rada:distributor-vs-obchodnik">distributor vs supplier</a>. Distributor fault lines: ČEZ Distribuce 800 850 860, EG.D 800 22 55 77, PREdistribuce 224 915 151.</p>

<h2>Why low-voltage work cuts off a few streets but a high-voltage fault cuts off a whole village</h2>
<p>The distribution network is shaped like a tree: several high-voltage feeders leave each 110/22 kV substation, each feeder carries dozens of transformer stations, and several low-voltage cables run from each transformer station into the streets. Where in the tree the fault happens decides how many customers lose power:</p>
<ul>
<li><strong>A fault or work on a low-voltage cable</strong> (a street cable, a fuse in a cabinet): part of a street or a few buildings are off.</li>
<li><strong>A fault or planned work at a transformer station</strong>: everyone that station supplies is off. In a village that can be a whole neighbourhood; in a town a few buildings or blocks.</li>
<li><strong>A fault on a high-voltage line</strong> (a tree on a 22 kV line, a damaged cable): protection trips the entire feeder and every transformer station on it. A whole village or several villages go dark. The distributor then isolates the faulty section, remotely or by hand, and re-energises the rest, often from a neighbouring feeder. That is why many people get power back within minutes to tens of minutes, while the affected section waits for repair.</li>
<li><strong>Loss of a 110 kV substation or the transmission system</strong>: whole districts or regions are off.</li>
</ul>
<p>Planned shutdowns are therefore organised by transformer station or low-voltage section, so the distributor switches off only what is necessary. How to prepare is covered in <a href="rada:planovana-odstavka-elektriny">planned electricity shutdowns</a>.</p>

<h2>How to tell where the problem is</h2>
<ul>
<li><strong>Only you have no power</strong> and the neighbours do: check the breakers and RCD in your consumer unit. If everything is on, it may be the main breaker or the fuses in the service box. Call the distributor.</li>
<li><strong>The whole building or street is off:</strong> probably a low-voltage or transformer station fault. Check whether the distributor knows about it (its outage map) and report it if not.</li>
<li><strong>The whole village or town is off:</strong> a high-voltage or higher fault. The distributor's control room already knows; there is no need for everyone to call.</li>
<li><strong>Lights are dim, appliances behave oddly, one phase is missing:</strong> this may be a broken neutral conductor, which is dangerous. Switch off sensitive appliances and call the distributor.</li>
</ul>
<p>A step-by-step guide is in <a href="/en/power-outage-what-to-do">power outage: what to do</a>. Current faults and planned shutdowns published by distributors are shown on the <a href="/en/power-outages">power outages</a> page, where you can also check your address. We take the data from distributors' public sources; the distributor's information is always authoritative.</p>`,
    faq: [
      ["What is the difference between transmission and distribution in Czechia?", "The transmission system (400 kV, 220 kV and some 110 kV lines) carries electricity across the country and is run by ČEPS. The distribution system (110 kV, high and low voltage) delivers it regionally to customers and is run by distributors such as ČEZ Distribuce, EG.D and PREdistribuce."],
      ["Who owns the electricity service connection to my house?", "Under the Czech Energy Act, the connection belongs to whoever paid for it. Low-voltage connections in built-up areas are built at the distributor's expense, so the distributor usually owns them."],
      ["Where does the electricity connection end?", "A low-voltage connection ends at the main service fuse box for overhead lines or the main service cable box for underground cables. The box is part of the connection; the meter cabinet and the customer's installation come after it."],
      ["What is a trafostanice?", "A trafostanice is a transformer station that converts high voltage, typically 22 kV, to the 400/230 V used in homes. One station supplies from a handful to hundreds of supply points, so its failure affects only part of a town or village."],
      ["Why does a fault cut power to a whole village?", "When a high-voltage line develops a fault, protection switches off the entire feeder with every transformer station on it. The distributor then isolates the damaged section and usually restores the rest within minutes to tens of minutes."],
    ],
  },
};
