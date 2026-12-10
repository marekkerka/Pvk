# ADR 0035: Zásobníky plynu v ČR z GIE AGSI+ ve Statistikách

- Stav: Přijato
- Datum: 2026-12-10

## Kontext

Průzkum živých statistik 10. 12. (docs/zdroje.md) hledal jednoduchá čísla, která doplní výpadky. Naplnění zásobníků
plynu lidé v zimě sledují a je snadno pochopitelné („plné na 57 %“). Oficiální zdroj pro ČR je platforma AGSI+ sdružení
Gas Infrastructure Europe; API vyžaduje bezplatný registrovaný klíč. Vlastník účet založil a schválil zapojení.

## Rozhodnutí

- AI cron (`3-59/10`) stáhne v 6:0x a 19:0x UTC posledních 8 dní a stejný den loni (2 požadavky), souhrn uloží do
  `meta` `gasStorage` (`src/gas-storage.js`). Klíč je v secretu Workeru `AGSI_API_KEY`.
- Statistiky ukazují samostatnou kartu (naplnění, změna za týden, proti loňsku, zásoba v % roční spotřeby, čárka cíle
  EU 90 %) **jen v topné sezóně** (říjen–duben). Na úvodní stránku ani k výpadkům nepatří – nesouvisí s adresou.
- U karty je vždy zdroj „GIE AGSI+“ (podmínka GIE, jinak může klíč zablokovat).

- Podstránka `/statistiky/zasobniky-plynu` (EN `/en/statistics/gas-storage`, 10. 12.): historie naplnění z `meta`
  `gasHistory` (poprvé 3 roky zpět po stránkách 300 dní, pak jen poslední týden při denním stažení) – graf po dnech v roce
  letos proti dvěma předchozím rokům, souhrn a tabulka k 1. dni měsíce. Odkaz z karty ve Statistikách.

## Důsledky

- Další externí účet (GIE, „All platforms“: AGSI, ALSI, IIP); používáme jen AGSI.
- Bez klíče nebo při chybě API karta ukazuje poslední uložený stav, bez dat se nezobrazí.
