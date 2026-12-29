# 0046. Základní funkce webu nečekají na dodavatele

- Stav: Přijato, část o mapě Veolie u adres nahradilo ADR 0047 (podnět vlastníka 29. 12. 2026: „výpadek jednoho dodavatele nemůže ovlivnit základní funkci stránky“)
- Datum: 2026-12-29

## Kontext

Výpadky web bere z vlastního stavu, který každé 2 minuty ukládá cron do D1. Návštěvník proto na zdroje nečeká.
Výjimkou byl výběr adresy a „Moje poloha“. K adrese z RÚIAN jsme se navíc ptali adresní vrstvy mapy Veolie
na název domu v jejich datech (aby přesně seděl na adresy v jejich výpadcích). Mapa Veolie od 22. 12.
střídavě neodpovídá. Výběr adresy pak trval 15 s a „Moje poloha“ končila chybou 500 (RÚIAN se ptala až po Veolii).
Denní kontrola 29. 12. zkrátila čekání na 4 s, ale web se Veolie ptal dál při každé adrese.

Název z mapy Veolie párování jen zpřesňuje. Stránka i upozornění párují dům i podle polohy (do 12 m). Ověření
na 78 adresách z aktuálních výpadků Veolie (PVK, KHP, RAVOS, SVAS, VODASOK, Příbram) 29. 12.: bod adresy
z RÚIAN ležel do 12 m u 77, jedna (KHP, Sedláčkova 12) 25 m.

## Rozhodnutí

- **Zásada:** výběr adresy, poloha a zobrazení výpadků nečekají synchronně na žádného dodavatele. Z vnějších
  služeb smí návštěvník čekat jen na RÚIAN (ČÚZK), s limitem do 6 s. Data dodavatelů jsou ze stavu
  z cronu, nebo jen jako zpřesnění s krátkým limitem a jističem.
- **Jistič mapy Veolie** (`src/wfs.js`): návštěvnické dotazy (adresní vrstva, náhradní našeptávač) mají limit
  1,5 s (našeptávač 3 s). Po chybě se v témže isolate mapa 5 minut neptá. Když cron mapu naposledy nenačetl
  (stav `events` v D1), neptá se vůbec.
- **„Moje poloha“** se ptá RÚIAN a Veolie souběžně. Když nejde ani jedno, vrací `null` (stránka páruje podle polohy)
  místo chyby.
- **Adresa bez názvu z Veolie** je v paměti Workeru i prohlížeče jen 5 minut, ať se po obnově mapy zpřesní.
- **Párování podle čísla domu** (`sameVeoliaHouse` v `src/notify.js`, kopie v `public/app.js`, test hlídá shodu):
  adresa z RÚIAN je týž dům jako adresa mapy Veolie při stejném č. o. (jinak č. p.), ulici a obci do 150 m.
- **Starý stav z cronu** (cron neběží nebo nejdou hlavní zdroje přes 15 min): návštěva čeká na živé stažení
  nejvýš 3 s, pak dostane starý stav (jeho stáří je vidět) a stažení doběhne na pozadí.
- **Test rychlosti** (`src/selftest.js`): AI cron jednou za hodinu zkusí hledání, výběr adresy a „Moje poloha“
  stejnou cestou jako návštěvník. Výsledek je v `/api/health` (`rychlost`); nad 2 s nebo při chybě přidá
  problém `web` (stav `degraded`) a uvede ho denní kontrola.

- **Výpadky ČEZ pro adresu** (`/api/cez`, karta adresy mimo Prahu): limit 4 s (dřív 8 s) a jistič (`breaker()`
  v `src/cache.js`). Když ČEZ neodpoví, odpověď nese `nedostupne: true` a karta napíše „zdroj teď neodpovídá“
  místo „nic nehlášeno“.
- **Karta adresy podle stavu zdroje:** `/api/address` vrací u služby klíč zdroje (`sluzby.voda.zdroj` apod.). Když
  ten zdroj podle stavu z cronu nejde (mapa Veolie, `data.extra.meta[zdroj].ok === false`), karta napíše
  „zdroj teď neodpovídá“. Hlášené výpadky z posledního stavu zůstávají vidět.
- **Přihlášení k upozorněním:** limity pro Turnstile (5 s), kontrolu domény e-mailu (3 s, při chybě projde), odeslání
  e-mailu přes Resend (10 s) a push (10 s). Dřív bez limitu.
- **Prověřené a v pořádku:** ostatní stránky a API berou data z D1 (statistiky, elektřina, výstrahy ČHMÚ, obce,
  kraje). Mapové dlaždice OpenStreetMap načítá prohlížeč sám: když nejdou, zmizí jen podklad mapy, seznamy fungují.

## Důsledky

- Při výpadku mapy Veolie se adresa vybere za dobu odpovědi RÚIAN (do 1 s), dřív 4–15 s.
- Adresa vybraná při výpadku má název z RÚIAN místo názvu Veolie. Párování podle polohy a čísla domu to pokrývá.
  Případ bez polohy do 150 m a bez stejného čísla by shodu minul; ověření to u žádné z 78 adres nenašlo.
- Hodinový test přidá 3–4 dotazy na RÚIAN (a Veolii, když jde) za hodinu.
- Nový zdroj, na který by čekal návštěvník, má mít stejný jistič. Nová základní funkce patří do testu rychlosti.
