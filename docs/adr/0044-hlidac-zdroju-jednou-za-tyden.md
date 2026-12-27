# 0044. Hlídač zdrojů: týž zdroj nejvýš jednou za 7 dní

- Stav: Přijato (podnět vlastníka 27. 12. 2026: „pořád mi chodí maily o nedostupnosti zdrojů“)
- Datum: 2026-12-27

## Kontext

Hlídač (`src/watchdog.js`) posílal e-mail, když zdroj nešel přes 2 h, a týž problém připomínal po 24 h. Stav
problému se ale mazal hned, jak zdroj jednou naběhl. Mapa Veolie od 22. 12. střídavě jde a nejde, web VaK Trutnov
každou noc vypadne – každý takový návrat byl „nový“ problém. Za 23.–27. 12. přišlo 19 e-mailů (3–6 denně), skoro
všechny o týchž zdrojích. Trvající problémy přitom od 22. 12. uvádí i ranní zpráva denní kontroly (ADR 0041).

## Rozhodnutí

- E-mail o témže zdroji nejvýš jednou za 7 dní. Čas posledního e-mailu se pamatuje i po návratu zdroje
  (meta `watchdog`: `{alertedAt}`), smaže se po 7 dnech.
- Práh 2 h zůstává – nový problém se dozvíte do 3 h.

## Důsledky

- Opakovaně padající zdroj ohlásí hlídač jednou; o dalších dnech se vlastník dozví z denní kontroly.
- Když zdroj padne znovu do týdne z jiné příčiny, e-mail hlídače nepřijde (jen denní kontrola).
