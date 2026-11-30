# Přehled autonomní práce (30. 11. 2026)

Co přibylo, zatímco jste byl pryč. Vše je v `main` a nasazené na vypadlo.cz; testy: `npm test` (46).
Věci, které potřebují vaše rozhodnutí, jsou v [ke-schvaleni.md](ke-schvaleni.md).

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
