# Přehled autonomní práce (30. 11. 2026)

Co přibylo, zatímco jste byl pryč. Vše je v `main` a nasazené na vypadlo.cz; testy: `npm test` (46).
Věci, které potřebují vaše rozhodnutí, jsou v [ke-schvaleni.md](ke-schvaleni.md). Plán a rozpracované úkoly: [plan.md](plan.md), rozhodnutí: [adr/](adr/README.md), pokyny pro agenty: [AGENTS.md](../AGENTS.md).

## Nová data (registr zdrojů `src/sources.js`)

| Služba | Zdroj | Území |
|---|---|---|
| Voda | BVK | Brno |
| Voda | OVAK | Ostrava |
| Voda | VAS | Brno-venkov, Znojemsko, Třebíčsko, Žďársko |
| Voda | SmVaK | Moravskoslezsko mimo Ostravu |
| Voda | KHP | Hradecko (aktuální havárie i plánované výluky) |
| Voda | cisterny z mapy Veolie (`nzv_movo`) | Zlínsko a další |
| Elektřina | PREdistribuce – plánovaná vypínání (bez jmen a telefonů zhotovitelů) | Praha |
| Teplo | Veolia Energie vč. Pražské teplárenské a OLTERM | Praha, Olomouc, Ostravsko… |
| Teplo | Plzeňská teplárenská, Teplárny Brno, EOP | Plzeň, Brno, Pardubice, Hradec Králové |
| Teplo | ČEZ Teplárenská (jen čísla popisná – párování obec + č. p.) | Chomutov, Ústí, Hodonín, Mělník… |

Každý zdroj má vlastní rozvrh (6–30 min), mezi staženími se bere z uloženého stavu, chyba zdroje nechá
minulá data. Poloha adres z RÚIAN (nejvýš 12 dotazů na běh, paměť mezi běhy). Limit 50 požadavků na běh hlídán.

## Web

- Seznam „Výpadky“ s filtrem služby (voda / teplo / elektřina), filtr platí i pro mapu; proud a teplo
  mají na mapě značku s ikonou.
- Karta adresy pozná výpadek tepla a proudu podle ulice a č. p.; u zdrojů bez adres ukáže výpadky v okolí.
- Nové stránky: `/odstavky-vody`, `/vypadky-proudu`, `/vypadky-tepla`, `/obce`, `/obec/<slug>` (i anglicky),
  městské části Prahy ukazují i proud a teplo; odkazy z patičky, článků a úvodní stránky.
- Návody „Nejde proud – co dělat“ a „Netopí topení – co dělat“ (cs/en) s aktuálním počtem výpadků.
- Hlídané adresy: víc adres s upozorněním, přepínání jedním klepnutím na kartě adresy.
- Stránka „Zdroje dat“ `/zdroje` (stav všech zdrojů); v menu „Obce“ místo „Praha“.
- Atom feed nových výpadků (`/feed.xml`, za obec `/obec/<slug>/feed.xml`).
- Widget pro weby obcí `/widget/obec/<slug>` (kód pro vložení je na stránce obce) – zpětné odkazy pro SEO.
- Obrázek pro sdílení na sociálních sítích (og:image, česky i anglicky).
- Statistiky: sekce „Voda, proud a teplo v celém Česku“ (služby, obce, provozovatelé, kdy začínají poruchy).
- Úvodní stránka: pokrytí podle služeb, odkazy na obce s daty, kratší titulek a popis, menší data
  (HTML 452 → 381 kB, komprimovaně ~89 → ~70 kB; souřadnice zaokrouhlené, adresy v kompaktním tvaru).

## Upozornění

- Teplo, elektřina a vodárny s vlastním zdrojem; zprávy v jazyce odběru (cs/en).
- Připomínka plánované odstávky večer předem (~14 h před začátkem).
- Po nasazení se nic hromadně neposílá (první běh jen uloží stav).

## Opravy

- Vodárna Zlín (VZ) mění při přegenerování mapy čísla hlášenek → stejné odstávky se zakládaly znovu
  (48 falešných „zrušených“ výpadků, 75 duplicit ve statistikách). Opraveno párováním podle obsahu,
  data v D1 vyčištěna.
- Data vložená do HTML se hned spojují s výpadky tepla a proudu (dřív až po minutě).
- Gramatika v článcích, rok u dat v jiném roce, trvání v letním čase; probíhající plánovaná odstávka
  má vlastní text a rady „během výpadku“.
- Dvě nezávislé revize kódu (server i klient) → opraveno párování podle ulice (stejnojmenné obce, části
  obce, poloha jen obce), náhradní zásobování u nových vodáren, MCP instrukce a ošetření neplatných dávek.

## Výkon a škálování

- Upozornění: předvýběr výpadků podle oblasti (16× rychlejší pro tisíce odběrů), přepočet jen při změně
  dat nebo po 10 minutách (méně čtení D1), výchozí stav nového odběru se uloží hned při potvrzení.

## Pro agenty

- MCP `list_outages` umí elektřinu a teplo a filtr podle obce a služby; `check_address` / `/api/status`
  vrací `ostatniSluzby`. `llms.txt`, README a `/api/health` (stav všech zdrojů) aktualizované.

## Provoz

- Cron: medián ~65 ms CPU, maximum ~300 ms (free plán toleruje, viz ke-schvaleni #4).
- D1: ~2 tis. zapsaných řádků za hodinu (limit 100 tis./den).

## Audit zobrazení dat (30. 11., 3 nezávislí kontroloři)

Porovnání originálních zdrojů s tím, co ukazuje web: **všechny aktuální položky všech zdrojů na webu
jsou, časy sedí přesně** (PVK 33 havárií, mapa Veolie 41 událostí, BVK 11, SmVaK 30, VAS 10, SčVK 14,
Plzeň 8, PRE 69, teplárny 14…), žádné osobní údaje zhotovitelů PRE neunikají. Opraveno, co našli:

- vesnice „Držkov 1“ se ukazovaly jako ulice v obci „Česko“; staré záznamy Veolie bez data konce
  (i z roku 2023) jako probíhající; BVK „dodávka nepřerušena“ jako výpadek;
- výpadek PVK zmizelý z mapy Veolie se ukazoval jako obnovený, i když ho PVK dál hlásí;
- chyběla 2. strana plánovaných výluk PVK; Zbraslav/Sobín ve špatném obvodu; dvojí řádek havárie;
- PRE: falešné „ulice“ (zastávky, objekty), ztracená čísla na pokračovacích řádcích;
- EOP závisel na zakomentované buňce v HTML (riziko tichého výpadku zdroje);
- texty: budoucí havárie v přítomném čase, rady „berte vodu z cisterny“ bez cisterny, „0 adres“,
  „v ulicích“ u jedné ulice, teplá voda označená jako teplo, gramatika čísel.

## Výkon (CPU)

Cloudflare 3× za 3 hodiny ukončil běh cronu pro překročení CPU. Příčina: kvadratické odstraňování
duplicitních adres (událost s 1 736 adresami) a pomalé řazení – zpracování mapy Veolie 128 ms → 11 ms.

## 30. 11. odpoledne

- **Elektřina ČEZ Distribuce** (schváleno, [ADR 0012](adr/0012-cez-bezstavy.md)): 152 větších obcí v 10 krajích
  dokola (3 obce na běh, každá ~1× za 1,5 h), plánovaná vypnutí 72 h dopředu; obce hlídaných adres navíc
  (~1× za 16 min); po výběru adresy kdekoli v oblasti ČEZ web hned dohledá vypnutí v její obci (`/api/cez`).
- **Pro další agenty:** `AGENTS.md`, záznamy rozhodnutí `docs/adr/` (0001–0012), plán `docs/plan.md`.
- **Opravy z kontroly UX:** cisterna nabízená přes 200 km (jen do 5 km), anglická úvodní stránka ukazovala
  HTML jako text, záhlaví zakrývalo verdikt, sdílení jen o vodě, našeptávač (č. o. před č. p.), přístupnost
  mapy a vyhledávání, anglické formáty, /zdroje na mobilu, patička.
- **Cron:** otisk dat se měnil každých 6 minut, protože mapa Veolie dává událostem SčVK pokaždé nová ID –
  opraveno (cron teď opravdu přeskakuje běhy beze změny; log `zmena` ukazuje, co se změnilo).
- **Incident ~11:32–11:35 UTC:** web vracel 500 (řádek z cronu omylem i v obsluze webu). Opraveno do 3 minut,
  přidán kouřový test `test/smoke.test.js`.

## 30. 11. večer – audit dat a upozornění (Claude – data, [ADR 0014](adr/0014-spolehlive-upozorneni.md))

Ověřeno na produkci: všechny zdroje `ok`, stáří dat odpovídá rozvrhu; párování adres na živých datech
(35 vzorků z 18 zdrojů dohledaných jako na webu) – bez skutečné chyby. Opraveno:

- **Opakovaná „Plánovaná výluka“**: mapa Veolie mění ID událostí, stav odběru je teď páruje podle
  čísla hlášenky. Starý stav se po nasazení převedl bez odeslání zpráv.
- **Ztracené zprávy při limitu 50 požadavků**: rozesílání dostane zbytek rozpočtu běhu, co se nevejde,
  odejde o 2 minuty později; neodeslané zprávy se zkusí znovu (max. 3×). Log cronu: `subreq`, `deferred`, `failed`.
- **Falešné „voda teče“** při výpadku serveru SčVK / Vodárny Plzeň / mapy Veolie – stav se převezme z minula.
- **Výpadky vody jen pro obec** (VAS, SmVaK, Náchod, Vyškov… ~20 z ~50 regionálních) dřív nikoho
  neupozornily; teď „⚠️ Možný výpadek vody“, když adresa leží v té obci/části (popis s ulicemi či č. p. musí sedět).
- **ČEZ u hlídaných adres**: obec se obnovuje každých 8–40 min (dřív až ~100 min); porucha nezmizí jen
  proto, že uplynul odhad opravy.
- Drobnosti: SmVaK „Berounská 353: neteče voda*“ → Berounská; „M. Pujmanové“ = Marie Pujmanové;
  přesný letní čas u připomínek; jazyk push notifikace; starší odběry dostanou plnou adresu z RÚIAN.

### Kontrola dat proti zdrojům (30. 11. večer, 3 nezávislí kontroloři, 18 zdrojů)

Sedí: havárie PVK 33/33, plánované výluky PVK 13/13, mapa Veolie + SčVK + Plzeň 46/46, PRE 64/64,
ČEZ (3 obce) přesně, Veolia Energie, Plzeňská teplárenská, EOP, Teplárny Brno, BVK, OVAK, VAS, SmVaK.
Osobní údaje v datech nejsou. Opraveno:

- **Letňany**: PVK hlásila 80 dotčených adres, mapa Veolie nic → web i upozornění „voda teče“.
  Teď náhradní událost ze seznamu adres PVK ([ADR 0016](adr/0016-havarie-pvk-bez-mapy.md)).
- **Olomouc-Droždín**: 61 dotčených bodů bez adresy se zahazovalo → párují se podle vzdálenosti.
- **ČEZ**: rozsahy „Jiráskova 1-11“ se zahazovaly (Ústí: chybělo 60 ze 101 adres).
- **Chybějící odstávky**: Vyškov (Pustiměř 1. 12. – web změnil HTML), Přerov (Kojetín 3. 12. – překlep v datu);
  Přerov: správné obce místo „Přerov“ všude.
- **Ulice**: SmVaK z „dotčené oblasti“ (Petřvald +9 ulic, Příbor +8), VAS z titulku, BVK „Drobného sudá“,
  KHP (obce za čárkou nejsou ulice), PRE „Nám.“ = náměstí.
- **Čerstvost**: ostatní vodárny mapy Veolie byly v cronu 6–12 min staré (SWR) → teď do 6 min.
- API/MCP: cisterny mimo Prahu (do 5 km); jména vodáren Veolie v článcích a upozorněních.
- Zbytek s nízkou závažností je v [plan.md](plan.md).

## 30. 11. večer

- **Revize kódu ČEZ** (nezávislý kontrolor): opraveno 5 chyb – část obce u výpadku přes více částí,
  porovnání části obce celým názvem („Frýdlant“ × „Frýdlant nad Ostravicí“), mizení skončených poruch,
  obměna obcí při nečerstvém snapshotu (meta `cezState`), obnova dohledaných výpadků na webu.
- **Výkon:** CSS v HTML, data jako JSON, bez opakovaného vytváření formátovače času (−160 ms na pomalém
  telefonu), data úvodní stránky −12 %. PageSpeed před úpravami: mobil 85/100/96/100, desktop 88/100/100/100.
- **SEO:** stránky krajů `/kraje` a `/kraj/<kraj>` (česky i anglicky), odkazy z úvodní stránky, obcí a přehledů;
  titulek obcí „Odstávky elektřiny <obec>“; sitemap ~1 060 URL.
- **Sdílení:** odkaz s plnou adresou otevře rovnou kartu adresy.
- **EG.D a plyn:** veřejný strojový zdroj neexistuje (egd.cz blokuje automatické dotazy, GasNet za
  Cloudflare výzvou) – ke-schvaleni #11.
