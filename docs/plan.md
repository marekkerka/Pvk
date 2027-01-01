# Plán vypadlo.cz

Živý plán práce pro lidi i agenty. **Před začátkem** si úkol zamluv: `[~] úkol (kdo, datum)` a pushni.
Po dokončení `[x]` a přesun do „Hotovo“ (stačí jeden řádek; detaily patří do commitu nebo ADR).
Pravidla a postupy: [AGENTS.md](../AGENTS.md), rozhodnutí: [adr/](adr/README.md),
čeká na vlastníka: [ke-schvaleni.md](ke-schvaleni.md).

## Cíle (podle vlastníka)

1. **Najít se ve vyhledávačích** – lidé hledají „neteče voda <obec>“, „výpadek proudu <obec>“; web
   musí mít indexovatelné stránky pro každou obec a výpadek a budovat publikum.
2. **Co nejvíc dat** – voda, elektřina, teplo (později plyn) v celé ČR, jen z veřejných zdrojů.
3. **Přehlednost a užitečnost** – na první pohled: „týká se to mé adresy, do kdy, kde je cisterna“,
   upozornění na změny.
4. Provoz zdarma (free plán Cloudflare) – viz [ADR 0001](adr/0001-cloudflare-free-plan.md).

## Rozpracováno

(nic)

## Na řadě (priorita shora)
- [ ] **Mezery podle zpráv (kontrola 14. 12.)**: (1) **poruchy elektřiny** – 11. 12. vítr: ČEZ Distribuce ráno ~12 500 odběrných míst bez proudu (Středočeský, Ústecký, Liberecký, KHK, KV kraj), EG.D ~7 000 domácností v jižních Čechách; nemáme nic (ČEZ poruchy za reCAPTCHA – ADR 0025, EG.D robots – ke-schvaleni #11) – největší mezera webu; průzkum 14. 12.: veřejný strojový zdroj poruch ČEZ ani EG.D neexistuje (tiskové zprávy jen při kalamitě, čísla jdou jen přes ČTK); **PRE: porucha většího rozsahu z banneru stránky stavu sítě zapojena 14. 12.** (`parsePreFault`, po městských částech, bez párování upozornění); ČEZ/EG.D jen se souhlasem distributora (ke-schvaleni #5, #11); (2) **AQUA SERVIS (skupinový vodovod Dobruška)** – od 11. 12. voda nepitná pro ~4 300 lidí (Dobruška a 10 obcí, pach z nátěru vodojemu Chlum); 14. 12. zapojen zdroj `aquaservis` (web je aquark.cz, ramjet) – havárie a odstávky; **zákaz pití** ale mapa nenese, jen novinky `aquark.cz/cs/novinky/` – zvážit druh „nepitná voda“ z novinek (AI jako u desek). Voda a teplo jinak sedí (Dolní Němčí/Šumice/Březolupy, Brno Valašská, Židlochovice, PT Háje 10. 12. – vše zobrazeno)

### Data
- [ ] **SčVK: záznamy z mapy, dokud mapa nejde** (kontrola 1. 1. 2027): výpadek z mapy smí ukončit jen mapa (ADR 0049, bod 9), a ta od
  28. 12. neodpovídá. Ústí n. L. (2397, konec 28. 12. 13:15) je proto pořád „Probíhá“, i když web SčVK hlásí „Havárie: nyní neevidujeme“,
  a odstávka Malé Březno 5. 1. je v přehledech dvakrát (1953 z mapy, 2532 z webu). Návrh: když se `scvkweb` načetl a mapa ne, smí web
  ukončit záznamy `scvk` z mapy po uplynutí konce a sloučit stejné (den, obec). Mění pravidlo ADR 0049 → rozhoduje vlastník, nový ADR.
- [ ] VaK Náchod: od 6. 12. ~18:50 z Workeru opakovaně „The operation was aborted“ (limit 15 s), z běžného připojení stránka
  `vakna.cz/info-centrum/poruchy-odstavky.php` odpoví do 0,1 s – zřejmě zpomalení/blokace sítě Cloudflare na straně vakna.cz.
  Sledovat; trvá-li, zjistit odpověď z Workeru (status, hlavičky) a případně požádat provozovatele (ADR 0002 – nic neobcházet)
- [ ] Po prvním větším výpadku s více odběry zkontrolovat v logu cronu `subreq`/`deferred`/`failed` (ADR 0014)
- [ ] SmVaK „Šenov, Václavovice …“ → má být obec Šenov – Václavovice; uložit vzorek, až se objeví (kontrola 30. 11.); místo/obec u událostí jen s body
- [ ] ČEZ: poruchy – u adresy jsou za reCAPTCHA (ADR 0025), po obcích chodí prázdné; sonda `cezd` hlídá `api.bezstavy.cz/cezd/api/outages` – až bude `probe:cezd:prvni` v D1, napsat parser. Jinak zbývá žádost o přístup u ČEZ Distribuce
- [ ] EG.D – 1. 12.: celé území je v jednom rozhraní `api.egd.cz/blackout`, ale robots `Disallow: /` → jen se souhlasem EG.D (ke-schvaleni #11, e-mail)
- [ ] Teplárna ČB, Šumavské VaK a Teplárna Písek v hlídání – parser podle první položky
- [ ] Teplo Zlín a CTZ Uherské Hradiště v hlídání (sondy `teplozlin`, `ctz`) – parser podle první položky; C-Energy Tábor a TSDB až potom (nízký užitek)
- [ ] GasNet – plyn ~80 % ČR: **7. 12. z Workeru dostupný** (úvodní stránka 200, ze sandboxu 403). V menu je stránka „Odstávky“
  (`/distribucni-soustava/odstavky`) – sonda `gasnet` ukládá její vzorek (další běh 18:03 UTC); podle něj napsat parser a zapojit (`utility: "plyn"`)
- [ ] PPD: měsíční XLSX „Plán odstávek“ (stavby po ulicích, přesnost měsíc; obsahuje jméno zpracovatelky – neukládat) – zvážit jako „plánované stavby“;
  CHEVAK: plánované opravy z příspěvků (Divi shortcodes, ulice v titulku); VS Chrudim: při prvním výpadku ověřit, že mapa nese celé území
- [ ] Další vodárny (viz zdroje.md, průzkum 30. 11.): Vsetín (JSON) – prázdné (kontrola 3. 12.), hlídá `src/probes.js`, zkusit znovu, až budou mít položku; VODAKVA plánované opravy (ruční text)
- [ ] Plyn – GasNet nemá veřejný seznam odstávek (průzkum 30. 11.). Od 3. 12. úřední desky ukládají oznámení o plynu jen jako vzorek
  (`desky.kind = 'plyn'`, text v `note`, bez osobních údajů); až jich bude pár, napsat parser a pustit na web
- [ ] ČEZ ESCO LDS (`cezlds`) zvážit – lokalita jen názvem areálu
- [ ] Teplo: Teplárna Otrokovice (jen termín a oblast – text má kontakty zaměstnanců); prázdné, ověřit později: Teplárna Liberec, SETEP, TEPO Kladno; voda: VaK Bruntál, VAK Jablonné (průzkum 1. 12. v zdroje.md)

- [~] **Elektřina v Česku teď** (11. 12.: hotová stránka `/elektrina` – spotřeba, výroba podle zdrojů, 24 h, mapa toků přes hranice, ADR 0039; mapa elektráren nad 100 MW z bloků ENTSO-E A71 s vedením 400 kV z OSM; **zbývá** výkon bloků teď: A73 pro ČR vrací za posledních 24 h prázdno – 11. 12. bez chyby, jen 0 bloků; zjistit, jestli ČEPS bloky do ENTSO-E vůbec posílá, jinak dotaz zrušit; 14. 12.: sonda našla bloky za 7. 12. (39) – ČEPS je posílá se zpožděním; jednou denně se hledá nejmenší zpoždění (meta `entsoeA73probe.lag`) a tabulka elektráren ukazuje „Výkon <datum čas>“ místo „Teď“ – hotovo, zbývá jen ověřit skutečné zpoždění v produkci): samostatná stránka – výroba,
  spotřeba a saldo (15 min), mapa elektráren nad 100 MW (barva podle zdroje, velikost podle výkonu; souřadnice z JRC open power
  plants DB, CC BY 4.0), velmi zjednodušená přenosová soustava 400 kV a přeshraniční toky po hranicích (DE 50Hertz/TenneT, AT, SK, PL)
  se šipkou ven/dovnitř podle salda. Ve Statistikách jen odkaz a jedno číslo. ČEPS jen se souhlasem (robots `Disallow: /`).

- [x] **Nový vzhled „mapa a karta“** ([ADR 0038](adr/0038-vzhled-mapa-a-karta.md), 10. 12.): písmo, paleta, úvodní stránka, karta adresy, serverové stránky (detail výpadku, obec, statistiky, přehledy, návody) jako bílý list bez krabiček

### Web a UX (zbytek z kontroly 30. 11.)

### SEO
- [ ] Rady (ADR 0033): po zveřejnění všech 30 projít v Search Console indexaci a dotazy; při změně předpisů (energetický zákon od 1. 1. 2027, vyhláška o pitné vodě) texty aktualizovat a doplnit `updated`
- [ ] Texty článků a přehledů z placeného modelu – kód hotov (ADR 0020, OpenRouter), čeká na trvalý klíč (ke-schvaleni #3); pak automatické články z dat


### Upozornění e-mailem ([ADR 0027](adr/0027-email-upozorneni.md), spuštěno 3. 12.)
- [ ] DMARC: ~17. 12. zkontrolovat hlášení (Email → DMARC Management) a přepnout `_dmarc` na `p=quarantine`, pak `p=reject` (ADR 0027 „Stav DNS“)

### Provoz
- [ ] **VaK Mladá Boleslav (`mb`) občas timeout z Workeru** (10. 12.: výpadky ~16:00–16:20 a 18:00–18:22 UTC, „The operation was aborted“ po 15 s; odsud stránka odpovídá za <1 s, pak se sama vzpamatuje). Zjistit, jestli jde o pomalou odpověď pro IP Cloudflare – zvážit delší timeout nebo jeden opakovaný pokus; watchdog hlásí až po 2 h. 13. 12. znovu od ~07:50 UTC. 14. 12.: bez dopadu na data (po chybě zůstávají minulá data, nový pokus za 10 min) – opakovaný pokus by cron prodloužil o 15 s; nechat, řešit až při výpadku nad 2 h
- [ ] **Úřední desky – Kralupy** (`mestokralupy.cz/eud/odt_kralupy_int.json`) 14. 12. vrací prázdný soubor (export ho přegeneroval prázdný; jiný výstup nemají) – prázdná odpověď už není chyba; když zůstane prázdný přes týden, napsat městu. **AOPK** – export má neescapované uvozovky a každou položku jako vlastní klíč „informace“ – opraveno tolerantním čtením (`parseBoardJson`), případně dát vědět AOPK
- [ ] Měsíční kontrola limitů D1/KV/CPU (GraphQL analytics)

## Čeká na rozhodnutí vlastníka

Viz [ke-schvaleni.md](ke-schvaleni.md): e-maily (Resend), LLM pro texty článků, placený plán,
kontakt na distributory, ČHMÚ výstrahy, Lighthouse, hlášení od lidí.
- [x] 7. 12. Zdroj s chybou (timeout, 429) se zkouší znovu až po svém intervalu (min. 10 min), ne každé 2 min – PPD prodlužovalo cron o 15 s, CHEVAK vracel 429; CHEVAK po 30 min
- [x] 8. 12. TTS energo Třebíč (`tts`) a Energo Příbram (`epribram`)
- [x] 8. 12. SATEZA (`sateza`, teplo Šumperk a Jeseník)
- [x] 8. 12. ČEZ ESCO – odstávky lokálních distribučních soustav (`cezlds`, elektřina, areály i rezidence)
- [x] 8. 12. Úřední desky: druh „voda“ z titulku (obec ze 6. pádu podle seznamu obcí ČEZ – EG.D území zatím ne)
- [x] 8. 12. Aquaconsult (`aqua`, obce u Prahy a u Nymburka)
- [x] 8. 12. VaK Jesenicka (`vakjes`)
- [x] 8. 12. VaK Trutnov (`vaktu`)
- [x] 8. 12. Pelhřimovská vodárenská (`pelhr`)
- [x] 8. 12. MěVaK Dvůr Králové (`mevakdk`)
- [x] 8. 12. Středočeská voda (`scvoda`, Brandýs, Lysá a obce severně od Prahy)
- [x] 8. 12. VS Táborsko (`vstab`, oznámení ČEVAK pro Tábor a Planou)
- [x] 8. 12. VHS Vrchlice-Maleč (`vhskh`, RSS Kutnohorsko a Čáslavsko)
- [x] 8. 12. Teplo Přerov (`tprerov`, RSS s adresami) a Tepelné hospodářství města Ústí n. L. (`thmu`, tabulka po adresách)
- [x] 8. 12. Havárie vodáren Veolia mimo PVK z webů: SVAS (`svash`), Vodárna Zlín (`vzh`), SMV (`smvh`); sloučení s mapou při shodě dne a místa
- [x] 8. 12. Průzkum zdrojů (docs/zdroje.md „Průzkum 8. 12.“): havárie Veolia mimo PVK jen na webech, ~16 nových použitelných zdrojů, sondy; zapojeno VHOS (ramjet); opraveny tiché chyby VAK Pardubice a DISTEP
- [x] 7. 12. Nové zdroje: CHEVAK Cheb, VS Chrudim (ramjet), VaK Nymburk, Jihlavské kotelny; jejich sondy zrušeny
- [x] 7. 12. Průzkum dalších zdrojů podle pokrytí (zdroje.md): PPD (plyn Praha), VS Chrudim, CHEVAK, GasNet – sondy `ppd`, `vschr`, `chevak`, `ted` (TERMO Děčín)
- [x] 7. 12. Hlídání zdrojů: historie vzorků při každé změně (20 na zdroj, 14 dní) a 5 nových sond – VaK Nymburk, Jihlavské kotelny, Teplárna Otrokovice, ČEZ ESCO LDS, GasNet
- [x] 7. 12. Zdroj: Energetika Třinec (teplo, ulice z ručně vložené výstrahy, `parseEtas`); sonda dál hlídá strukturovaný seznam odstávek
- [x] 4. 12. Desky: z oznámení i evidenční čísla (chaty), okres (geokódování obcí stejného jména), městská část a popis oblasti EG.D; oprava obce ze skenu a prohozené obce/části (ADR 0031, doplněk)
- [x] 4. 12. Naskenovaná oznámení z úředních desek čte SubQ Savant (PDF přímo, ověření bez textu, ADR 0031); dočasná routa `/api/_vision-test` pro srovnání s Mistral/Llama odstraněna

- [ ] **Review 14. 12. – zbývá (větší, rozmyslet; inventura 63 adaptérů v `codex_review.md` = náměty na testy „prázdné vs. neznámé“ u dalších zdrojů):**  oddělit stav zdrojů od jednoho snapshotu (web při poruše sběru ukáže stáří místo živého sběru na požadavku; návrh v ADR); společné testovací případy párování pro web, API a e-mail (klient a server mají vlastní implementace); dedup podle kódů RÚIAN místo blízkosti

- [ ] Kostomlaty nad Labem: až obec převezme vodovod od Aquaconsultu (oznámení 30. 12. 2026, termín sporný), číst `kostomlaty-obec.cz/aktuality/` – Aquaconsult pak o obci psát nebude (docs/zdroje.md, kontrola webů obcí 1. 1. 2027)

## Hotovo (nejnovější nahoře)

- [x] 31. 12. **ČEVAK – oznámení na stránkách obcí** (`cevakweb`, ADR 0052): havárie a odstávky z textu v záhlaví stránek ~340 obcí; jen začátek stránky (~47 kB z 740 kB), obce se střídají (hlídané 18 min, větší města 1 h, ostatní 6 h), ulice doplní AI. Hledání obcí a karta obce na mapě.
- [x] **Proud a teplo podle městských částí Prahy** (31. 12., ADR 0051): `/praha/praha-<n>/vypadky-proudu/` a `/vypadky-tepla/`, čtvrti podle
  správního i starého obvodu, odkazy z přehledů a mapa webu. Vyhodnotit koncem ledna 2027.
- [x] **SEO: stálé titulky a popisky** (31. 12., ADR 0050): obce, městské části, kraje a přehledy služeb bez počtů a „aktuálně bez výpadku“,
  slovy z dotazů v Search Console. Vyhodnotit CTR koncem ledna 2027.
- [x] **SEO: články z úvodní stránky a `nofollow` na `?q=`** (31. 12.): Search Console – `/clanky` a články „Discovered, not crawled“,
  ~800 adres `/?q=…` v procházení. Úvodní stránka má 5 nejnovějších rad (`radyHome`), odkazy na vyhledání adresy ve výpadcích `rel="nofollow"`.
- [x] **SčVK z webu jako záloha** (31. 12.): zdroj `scvkweb` čte `www.scvk.cz` (havárie a plánované odstávky, ulice z detailu
  „Upřesnění místa“, nejvýš 4 detaily za běh), okres z nadpisu jako střed hledání (Malé Březno – Most vs. Ústí n. L.). Po návratu
  mapy SčVK se kopie sloučí s událostí mapy (stejný den, do 3 km – `DAY_DUP` v `src/data.js`) a plánovaná odstávka se v upozorněních
  znovu neohlásí (kód mapy `SCVK` = poskytovatel `scvk`). Víc částí obce v nadpisu = bez upozornění podle celé obce.
- [x] **Zdroje rovnocenné (ADR 0049)** (Claude Code, 29. 12.; revize architektury): snapshot v každém běhu, jeden klíč
  a stav zdroje (`src/source-state.js`), nenačtená vodárna mapy převezme minulá data, upozornění / API / karta adresy /
  `/api/health` po zdrojích; párování adres v jednom modulu `public/match.js` (server i prohlížeč); výpadek ukončí jen
  jeho kanál (`vypadky.src`, migrace 0007); mapa Veolie převedená na `Outage` (`eventOutage`) a upozornění, API a
  pokrytí nad jedním seznamem `allOutages`; stav zdrojů v tabulce `source_state` (migrace 0008, zrušen `cezState`);
  `vyluky` se nezapisují (statistiky a pokrytí z `vypadky`), plánovaná zůstane plánovanou (287 záznamů opraveno),
  havárie PVK navázané na výpadek (`vypadek_id`, migrace 0009); prohlížeč i SEO výpis nad `Outage`.
- [x] **Pilot HTML úředních desek → celá ČR** (Claude Code, 22.–27. 12.; ADR 0042): pilot 400 desek za 5 dní bez chyb stahování, 7 použitelných oznámení navíc (3 EG.D – jiný zdroj pro EG.D nemáme), CPU a neurony zanedbatelné. 27. 12. rozšířeno na všechny obce s webem ve Wikidatech: 2 370 HTML desek (+1 986), 40 na běh po 6 souběžně, odkazy k adrese po přesměrování. Vyhodnotit znovu ~10. 1. (počet oznámení, chybné, délka běhu AI cronu).

- [x] 14. 12. **Relay pro weby nedostupné z IP Cloudflare** (ADR 0040): CHEVAK Cheb a PPD (plyn, Praha) zase zapojené – stránky stahuje VM vlastníka `a1` (`scripts/relay.sh`, cron 7,37 * * * *) a posílá na `/api/relay/<klíč>` (secret `RELAY_TOKEN`); sondy `chevak` a `ppd` zrušeny, plyn v Praze zpět na kartě adresy
- [x] 31. 12. **Relay pro zdroje Veolie z domácího připojení** (ADR 0040, doplněk): mapa Veolie (PVK), WFS SčVK, cisterny NZV a teplo VECR neodpovídají Cloudflaru ani Oracle, z domova ano – `scripts/relay.sh veolia` (cron */5) posílá JSON na `/api/relay/<klíč>`, Worker ho použije jen při selhání přímého stažení (max. 20 min staré). BVK doplněno odpoledne, stahuje Orange Pi.

- [x] 14. 12. Desky: dopis EG.D bez obce („Vypnutá oblast: ul. 9. května…“ na desce Třebíče) dostane obec desky – nejčastější obec z dřívějších rozpoznaných oznámení téže desky (aspoň 3 a 70 %; JSON-LD desky nese jen IČO), jen když je ulice v textu dopisu

- [x] 14. 12. Review – zbytky: `/api/health` má `stav` (ok / degraded / down) a `problemy` (stejná logika jako watchdog, ten už bral poslední pokus i stáří úspěchu – beze změny); e-maily o elektřině a teplu řeknou, když výpadek sedí jen podle ulice; PRE banner: bez `icon ok` i `icon ko` (změna webu) zůstane dřív hlášená porucha

- [x] 14. 12. Stabilní identita výpadků: když zdroj přepíše text, ze kterého je uid (KHP slug titulku, Kroměříž text místa, Veolia Energie / PT první odběrné místo), evidence převezme nové uid při jednoznačné shodě poskytovatel + druh + začátek + obec (článek zůstane, v časové ose „Provozovatel upravil popis“); upozornění takovou změnu nehlásí jako „obnoveno“ + „nový výpadek“ (elektřina, teplo, plánované výluky vody). SmVaK 14. 12. zase dostupný (15 výpadků), Náchod a Mladá Boleslav bez chyb

- [x] 14. 12. **Review – 2. a 3. průchod:** evidence po kanálech (`veolia:` jen mapa vodáren, výpadky selhaných zdrojů chráněné, voda z desek se ukončí); ČEZ nezahodí výpadek obce s neúspěšným dotazem; desky vyřazují známá oznámení ČEZ po obcích (uid), ne podle čísla; chyba obnovy dat na webu vydrží do úspěchu; ulice bez čísel ve verdiktu karty a v API (`omezeniVUlici`, `stavSluzeb`); ČHMÚ nesloučí různé stupně; HDO PRE mimo platnost bez stavu teď; AGSI jen číselná procenta; Ramjet/BVK/VAS bez seznamu = chyba; dohánění zdrojů po ztrátě stavu max. 8 za běh

- [x] 14. 12. **Review (`codex_review.md`) – ověřeno a opraveno:** (1) vodárna s nenačteným WFS neukončí výpadky v evidenci; (2) neznámý formát PVK, SVAS a ČEZ je chyba zdroje, ne prázdný seznam; (3) při výpadku mapy vodáren / přehledu PVK se voda převezme z minula, ale elektřina a teplo se dál ohlašují; (4) API/MCP `stavDodavky` a `stavDat`, `teceVoda` null bez dat, karta bez zdrojů vody neukáže zelenou; (5) chyba stažení PDF z desky se zkusí znovu (3×, po hodině); (7) otisk dat zachytí č. o., č. ev., délku, body mapy, ulice bez čísel a selhané dílčí zdroje, po chybě evidence se zneplatní; (8) OTE: null není nula, počet hodin podle dne, zítřek kalendářně, popisky hodin při změně času, záporné ceny; (9) ENTSO-E saldo toků jen ze společné čtvrthodiny. Neřešeno záměrně: `pragueToMs` (připomínka o hodinu jinak jen u startu 2–3 h v noci změny času)

- [x] 14. 12. Odstávky elektřiny: ulice jmenovaná bez čísel domů se neztratí – PRE „Modřanská parc. č. 91/5“ (dřív jen poznámka, místo „Praha 4 - Modřany“) a ČEZ ulice bez čísel / s nečitelnými čísly jdou do `streetsPart` a do textu místa; karta adresy je ukáže zvlášť „omezení jen pro některá místa ve vaší ulici“, upozornění kvůli nim nechodí (u dlouhé ulice planý poplach). Vzorek 130 obcí ČEZ 14. 12.: ulice bez čísel zatím žádná (pojistka). Poruchy po ulicích → ke-schvaleni #14

- [x] 14. 12. **Nízký tarif** `/nizky-tarif` (EN `/en/low-tariff`, `src/tariff-page.js`): program HDO PREdistribuce (76 povelů pro domácnosti, platnost 27. 11. 2026 – 31. 12. 2027, vč. svátků; data `src/hdo-pre.js` ze XLS skriptem `scripts/pre-hdo.py`), pevná pásma NT pro chytré elektroměry ČEZ (PDF), stav „teď“ v pražském čase; ČEZ a EG.D pro přijímače HDO jen odkaz na jejich vyhledávání (formulář, žádná veřejná data). **Údržba:** až PRE vydá nový program (nejpozději před 31. 12. 2027) nebo ČEZ nové PDF, přegenerovat. Vlastní kód (povel PRE nebo varianta ČEZ) si člověk uloží v prohlížeči (`localStorage` `vypadlo.hdo`), karta adresy pak ukáže „Váš kód 517: teď nízký tarif do 17:40“ (`/api/tarif`), jinak jen distributora obce (Praha a Roztoky PRE, okresy ČEZ, jinak zpravidla EG.D – podle `/api/cez`). Stav „teď“ pro celou obec záměrně ne – NT je podle odběrného místa, ne obce. Další krok: TOU tabulky PRE pro chytré elektroměry (xlsx na stejné stránce), změnové xlsx ČEZ (jen změněné povely – samostatně zavádějící)

- [x] 14. 12. Úřední desky: KHK a Slaný (v plánu omylem „Úslavy“) na nových adresách – NKOD má staré; Chvaleč (bez otevřených dat, HTML desku zakazuje robots) a Praha 2 (jen port 444, archiv 800 kB) vyřazeny; vadný JSON AOPK se čte tolerantně (44 položek místo chyby)
- [x] 14. 12. Ulice doplněné AI jsou i v textu místa („Dašická · Pardubice“); vstup modelu z původního textu (`placeSrc`), extrakce se neopakuje
- [x] 10. 12. Statistiky: podstránka historie naplnění zásobníků plynu (/statistiky/zasobniky-plynu, graf letos proti minulým rokům, tabulka po měsících)
- [x] 10. 12. Statistiky: ceny elektřiny na zítřek z OTE ([ADR 0037](adr/0037-ceny-elektriny-ote.md))
- [x] 10. 12. Výstrahy ČHMÚ u adresy a na stránce obce podle kraje ([ADR 0036](adr/0036-vystrahy-chmu.md))
- [x] 10. 12. Statistiky: zásobníky plynu v ČR z GIE AGSI+ (naplnění, týden, loňsko, cíl EU 90 %) jen v topné sezóně ([ADR 0035](adr/0035-zasobniky-plynu-gie-agsi.md)); návrh dalších statistik (Právě teď, výstrahy ČHMÚ, sucho, ceny OTE) v artefaktu a docs/zdroje.md
- [x] 10. 12. Mapa Veolie: víceleté události (začátek i konec víc než 90 dní od dneška, Příbram Čs. armády 2025–2028) se nezobrazují – rozhodnutí vlastníka ([ADR 0034](adr/0034-viceleta-udalost-neni-vypadek.md))
- [x] 10. 12. Zdroje: srovnáno 15 kandidátů (docs/zdroje.md, Průzkum 10. 12.), zapojeno 7 – havárie 1. SčV, VAK Jablonné n. O., TSDB (voda); TEPLO Kopřivnice, Teplárna Otrokovice, C-Energy Tábor, MěBP Kralupy (teplo); sonda Teplo Hranice
- [x] 7. 12. Články: 30 rad a vysvětlení (CZ + EN, připravenost, voda, elektřina, teplo a plyn, pojmy) v sekci Články, vycházejí postupně do 13. 3. 2027 podle `SCHEDULE` v `src/rady.js` (ADR 0033); odkaz Články v horním menu; poruchová linka PREdistribuce opravena na 800 823 823 (224 915 151 na pre.cz není)
- [x] 5. 12. Kontrola produkce: Náchod – titulek bez pomlčky za datem dával obec „Přerušení Dodávky Vody“; Hodonín – „Sudoměřice - ul. Dolní konec a Zámostí“ celé jako obec (bez polohy); úřední desky ČEZ – zalomený řádek čísel domů se lepil k další ulici („776Chelčického“) a čísla se ztrácela (parser + 3 záznamy v D1 opraveny); Slovácké VaK – ulice bez opakovaného názvu obce
- [x] 4. 12. AI doplňuje ulice i tam, kde je regexy našly jen zčásti (ADR 0030; SmVaK Opava „Dostojevského 1646/7 a část ul. Tolstého“)
- [x] 4. 12. AI agenti (ADR 0029): `robots.txt` Content Signals `ai-train=no`, `/.well-known/api-catalog`, MCP Server Card, hlavička `Link`
- [x] 3. 12. Zdroj: THHK – Tepelné hospodářství Hradec Králové (teplo, ulice / č. p. z věty na kartě, `src/sources.js` `parseThhk`)

- [x] 3. 12. Kontrola proti zdrojům (zbytek z 30. 11. a 1. 12.): SmVaK bez „parcela …“ v ulici; OVAK bez zdvojené „Ostrava – Ostrava“;
  geokódování textu s limitem vzdálenosti od obce zdroje (VAS 90 km, ostatní 40 km, `GEO_V` 4 přepočítá i `geoCoarse`); Přerov a další bez
  podpisů pracovníků; `/zdroje` stav podle zastaralosti cache jako `/api/health`; článek „první výpadek tepla/vody“ v rámci služby;
  ČEZ 429 – delší rozestup, po druhém 429 zbytek obcí příště; Rychnov – ulice z textu oznámení; hlídání zdrojů e-mailem provozovateli
  (`src/watchdog.js`, po 2 h, znovu za 24 h); úřední desky ověřené v produkci (134 oznámení z 62 desek, 101 rozpoznaných, 15 aktivních EG.D);
  `last_seen` havárií se přepisuje jen po `REFRESH_MS`; `lastCron` v health je hodinový záměrně (AI cron)

- [x] 3. 12. Zdroj: Slovácké VaK (Uherské Hradiště) přes pojmenované dotazy GIS aplikace; Přerov – víc obcí = víc výpadků, obec z názvu vodojemu; sloučené kopie KHP stav „sloucena“ (mimo statistiky, článek přesměruje); pojistka shody číslovek v AI úvodu přehledu
- [x] 3. 12. Zdroj: platforma „ramjet“ (Energie AG) – ČEVAK (jižní Čechy), VAK Beroun, Energie AG Kolín jedním parserem (`parseRamjet`); do hlídání Teplárna České Budějovice a Šumavské VaK, sonda ČEVAK zrušena
- [x] 3. 12. Upozornění e-mailem spuštěna pro všechny (ADR 0027, 0028): Cloudflare Email Service, šifrovaný e-mail, tokeny jako hash, podepsané odkazy, kontrola MX, Turnstile, sloučení zpráv + strop 6/den, roční ověření zájmu; web i API nabízí jen e-mail (push a ntfy jen stávající odběry)
- [x] 3. 12. E-mail: oprava double opt-in (potvrzení jen tokenem z e-mailu, odpověď bez id/tokenu a bez prozrazení odběru, limit potvrzovacích e-mailů), stránka `/soukromi`, Email Routing `postmaster@`/`abuse@`/`soukromi@` (ADR 0027)
- [x] 3. 12. DNS pro e-mail: Email Sending zapnutý pro vypadlo.cz (DKIM + SPF na `cf-bounce`), kořen `v=spf1 -all`, DMARC `p=none` s hlášeními do Cloudflare DMARC Management
- [x] 3. 12. KHP dvakrát (khp.cz i mapa Veolie): `mergeDuplicates` skryje kopii z khp.cz (stejný konec, stejný začátek nebo jen den, do 3 km), stávající záznam v D1 se neoznačí jako zrušený (`keepUids`); KHP ulice bez „pro čp. …“
- [x] 3. 12. Kontrola produkce: Vyškov – výměna vodoměrů se ukazovala jako odstávka vody na celý prosinec a popis měl telefon a e-mail pracovnice (ADR 0003) → parser ji vynechá, `noContacts` čistí popis, záznam z D1 smazán; úřední desky ČEZ – slepený řádek katastru jako obec („kat. území Růžďka … 5545Vsetín“) → `townName` i pro už uložená oznámení, chybný záznam smazán
- [x] 2. 12. VaK Bruntál zapojen podle první položky z hlídání (tabulka přehledu odstávek)
- [x] 2. 12. Nová značka (varianta A): špendlík = adresa, přerušená linka = výpadek čehokoli; favicon, ikony aplikace (192/512, maskable, apple-touch), odznak notifikace, logo v hlavičce, manifest „výpadky vody, elektřiny a tepla“
- [x] 2. 12. Karta adresy: pokrytí po službách („Na této adrese hlídáme: voda (BVK) · elektřina – EG.D jen částečně · teplo – v okolí nehlídáme“), `/api/address` vrací `sluzby`; odstup filtru služeb od přepínače Teď/Plánované
- [x] 2. 12. Úvodní stránka méně pražská: pryč „Havárie v Praze (PVK)“ a „Praha podle městských částí“ (stránky /praha zůstávají, odkaz z obce Praha), FAQ o statistikách obecně; patička bez odkazu na Prahu, „Pro AI agenty“ místo „Pro vývojáře a AI“
- [x] 2. 12. Úřední desky obcí (ADR 0026): 289 desek, PDF oznámení EG.D a ČEZ → výpadky s adresami (EG.D poprvé), zrušení, bez zdvojení ČEZ
- [x] 3. 12. VaK Hodonín: nový formát položek (titulek jen místo „Koryčany, Lískovec“, datum jen v přehledu, „v části obce“) – parser zvládá oba; porucha v Koryčanech se dřív nenačetla
- [x] 2. 12. VaK Hodonín zapojen podle první položky z hlídání (rozsah dní „1.-2.12.2026“ v `timesFromText`); Teplárna Liberec za Anubis a EG.D (403 i z Cloudflare) vyřazeny z hlídání
- [x] 1. 12. Průzkum větších zdrojů: ČEVAK má mapu celého území v každé stránce obce (sonda), EG.D má jedno rozhraní pro celé území, ale robots ho zakazuje
- [x] 1. 12. ČEZ: průzkum API bezstavy.cz (vlastník povolil celé API, ADR 0025) – plánovaná vypnutí jen po obcích (máme), poruchy jen za reCAPTCHA (neobcházíme), PROUD za přihlášením; sonda na `cezd/api/outages`
- [x] 1. 12. ČEZ: všechny obce území (4 256), 8 obcí navíc na běh, kolo ~17 h (ADR 0024, vlastník povolil víc dotazů); EG.D: web z IP sandboxu vrací 403 všude (i robots.txt) – přidán do hlídání z Workeru
- [x] 1. 12. Limity (GraphQL, 29. 11.–1. 12.): D1 čtení 1,3 mil./den (limit 5 mil.), zápis 19–31 tis./den (100 tis.), požadavky ~6–9 tis./den (100 tis.), KV zápisy ~3/den. 11× 503 `exceededResources` na `/api/data` (14:46–14:52) – hotový JSON se teď skládá jednou na stav dat
- [x] 1. 12. Články výpadků: NewsArticle doplněn o `temporalCoverage` (doba výpadku) a `about`; `Event` záměrně ne (Google ho bere jen pro akce s účastí – riziko ručního zásahu), `SpecialAnnouncement` Google už nezobrazuje
- [x] 1. 12. „Možné omezení“ (Náchod „může dojít“, nižší tlak; AI `mozne_omezeni`): na mapě a v seznamu, na kartě adresy mezi „v okolí“, bez push upozornění (článek zatím píše jako přerušení – sloupec v D1 chybí)
- [x] 1. 12. Menší vodárny: část obce uvedená jako obec („Staměřice“) se převede na obec a část (Dolní Újezd – Staměřice) podle RÚIAN
- [x] 1. 12. Hlídání 8 slibných, zatím prázdných zdrojů (`src/probes.js`): vzorek stránky do D1, až se objeví položka
- [x] 1. 12. SmVaK: porucha na přípojce s číslem domu se páruje jen s tím domem (dřív celá ulice)
- [x] 1. 12. Události mapy Veolie bez adres (jen polygon): obec podle polohy z RÚIAN místo „Místo neuvedeno“
- [x] 1. 12. Nový zdroj DISTEP (Frýdek-Místek): teplo, teplá a pitná voda po domech s č. p. (WordPress REST)
- [x] 1. 12. Rychnov: zpráva o odložení/zrušení vyřadí původní odstávku (stejná obec a den); PRE bez adres prověřeno (jen parcely a rozvaděče – ulici záměrně nepárujeme)
- [x] 1. 12. Havárie PVK bez konce v mapě: předpokládaný konec z upřesnění („předpoklad do 15:00“, „Do 2. 12. 2026, 15:00“)
- [x] 1. 12. Geokódování: ČÚZK vrací na „Kladno“, „Znojmo“ nejdřív těžiště okresu/ORP/POÚ (6 až desítky km od obce) – vyřazeno, staré polohy se přepočítají (`geoV`)
- [x] 1. 12. Teplo Plzeň a Brno: samotné číslo v adrese je č. o. (ověřeno v RÚIAN: Lábkova 16 = 921/16), párování upozornění podle č. o. a ulice
- [x] 1. 12. ČEZ č. ev. (chaty) v adresách a párování; adresa „č.ev. 211“ se už nepáruje s č. p. 211; přehledy bez zdvojené první věty pod AI úvodem
- [x] 1. 12. Data jen pro vlastní web a MCP (ADR 0023): `/api/data` jen ze stránek webu (jinak 404), bez Dataset a licence, `llms.txt` bez REST API
- [x] 1. 12. Licence dat CC BY 4.0 (ADR 0022): Dataset, hlavička /api/data, OpenAPI, llms.txt, /zdroje
- [x] 1. 12. Kontrola dat proti zdrojům: Veolia Energie – teplo a teplá voda na stejném místě a dni měly stejné uid (druhá chyběla v D1); KHP „HK“ → Hradec Králové; havárie PVK s adresou „X / Y“ dostávala náhradní událost navíc k události na mapě
- [x] 1. 12. Měření: GA4 bez souhlasu neukazovalo data (3 zobrazení za týden) → Cloudflare Web Analytics na všech stránkách, dřív vypnutý pro EU (ADR 0021); Dataset ve strukturovaných datech podle varování GSC (`spatialCoverage` Place, `creator`)
- [x] 1. 12. Test psaní českých textů přes OpenRouter (8 modelů, nejlépe Sonnet 5.5) a napojení v kódu se zálohou Gemma (ADR 0020)
- [x] 1. 12. AI úvody přehledů po prvním běhu: pravidla češtiny v zadání, jen uzavřené týdny, srovnání jen s celým sledovaným týdnem, přehledy jen od začátku sběru (169 → 2 týdny)
- [x] 1. 12. Teplo (PT Plzeň, EOP): adresa nenalezena → hrubá poloha obce (`geoCoarse`), neúspěch se pamatuje
- [x] 30. 11. Ulice z popisů výpadků přes Mistral Small 3.1 (ADR 0019, tabulka `ai_extract`, AI cron `3-59/10`); VODAKVA lokalita se středníkem
- [x] 30. 11. Workers AI (Gemma 4, zdarma): úvody týdenních přehledů s kontrolou čísel, cron `14 */6 * * *` (ADR 0018)
- [x] 30. 11. Redakční články `/clanky` (4 texty z dat D1: odstávky elektřiny, havárie vodovodů, plánované odstávky vody, teplo) – `src/editorial.js`; nový článek = položka v poli `EDITORIAL`, čísla ověřit dotazem do D1
- [x] 30. 11. Týdenní přehledy „co se dělo“ `/prehledy`, `/prehled/2026-t49` (+ EN) ze šablon a dat D1 (služby, kraje, obce, nejdelší výpadky, srovnání s minulým týdnem)
- [x] 30. 11. Nové vodárny: ŠPVS Šumperk, VaK Kroměříž, VaK Mladá Boleslav, VAK Pardubice, VaK Břeclav, VaK Havlíčkův Brod, VODAKVA Karlovy Vary (export dispečinku) (průzkum 25 provozovatelů v zdroje.md)
- [x] 30. 11. Stránky krajů, plánované odstávky po dnech, drobečková navigace obce › kraj
- [x] 30. 11. Stránky krajů `/kraje`, `/kraj/<slug>` (+ EN): kraj podle obce (sídla ORP) nebo nejbližšího sídla ORP (`src/kraje.js`), v sitemap, odkazy z obcí a přehledů
- [x] 30. 11. Stránky obcí s elektřinou ČEZ (odkazy z /vypadky-proudu, sitemap 1027 URL), titulek „Odstávky elektřiny <obec>“
- [x] 30. 11. Sdílení `?q=`: plná adresa v odkazu, shoda „ulice číslo, obec“; gramatika „jsou teď hlášeny 4 výpadky“; ČEZ pro hledané adresy (`/api/cez`)
- [x] 30. 11. Revize kódu ČEZ: část obce (celá shoda, castObce jen u jedné části), sloučení stavu, meta `cezState`, obnova dohledaných výpadků na webu
- [x] 30. 11. Výkon webu: CSS v HTML, data jako JSON, bez opakovaného Intl formátovače, data −12 %
- [x] 30. 11. Otisk dat: ID Veolie vyřazena; cron přeskakuje ~⅓ běhů, zbytek jsou skutečné změny (ČEZ obměna, SčVK/SCV), CPU medián ~86 ms, max ~150 ms
- [x] 30. 11. Kontrola dat proti zdrojům (3 kontroloři, 18 zdrojů): havárie PVK mimo mapu Veolie (ADR 0016), body bez adresy, ČEZ rozsahy čísel, Vyškov/Přerov chybějící odstávky, ulice SmVaK/VAS, KHP, BVK, Náchod, TB, „Nám.“, čerstvost ostatních vodáren, cisterny mimo Prahu v API
- [x] 30. 11. Audit dat a upozornění (ADR 0014): stabilní klíč výluk Veolie, rozpočet požadavků s odkladem a opakováním, výpadek dílčího zdroje, výpadky celé obce, ČEZ u hlídaných obcí, plná adresa starých odběrů
- [x] 30. 11. ČEZ: obce hlídaných adres mimo základní seznam (obec z RÚIAN podle polohy, meta `cezExtra`, ~1× za 16 min)
- [x] 30. 11. Otisk dat bez ID událostí Veolie (SčVK mění ID každých 6 min)
- [x] 30. 11. UX: anglické formáty, „Voda – …“ v seznamu, počty v obci jako na stránce obce, /zdroje jako karty na mobilu, patička 24 px
- [x] 30. 11. ČEZ Distribuce (bezstavy.cz): 152 ORP obcí, 3 na běh, okno 72 h, párování č. o. a částí obce
- [x] 3. 12. Vyhledávače: Google Search Console, Bing (import z GSC), Seznam Webmaster – ověřeno (vlastník)
- [x] 30. 11. Google Search Console – doména ověřena (vlastník)
- [x] 30. 11. AGENTS.md, ADR (0001–0012), tento plán
- [x] 30. 11. Opravy z kontroly UX (cisterna do 5 km, /en/ HTML, záhlaví, sdílení, našeptávač č. o., přístupnost mapy)
- [x] 30. 11. Otisk dat po částech + log `zmena`
- [x] 30. 11. CPU cronu: kvadratická deduplikace adres → Set, sdílený Collator (těžký běh 230–380 → ~130 ms)
- [x] 30. 11. Audit zobrazení dat (3 kontroloři) a ~25 oprav parserů a textů
- [x] 30. 11. Nové vodárny: Vyškov, Rychnov, Náchod, Přerov
- [x] 29.–30. 11. Registr zdrojů, teplo (Veolia, PT, Plzeň, Brno, EOP, ČEZ Teplárenská), PRE, BVK,
  OVAK, VAS, SmVaK, KHP; stránky obcí a služeb; návody; feed; widget; statistiky; EN verze; MCP
  (podrobně v [prehled-prace.md](prehled-prace.md))
