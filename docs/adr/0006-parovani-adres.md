# 0006. Párování adres po úrovních přesnosti

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

„Týká se výpadek mé adresy?“ je hlavní otázka webu i upozornění. Zdroje ale dávají různou přesnost
a falešný poplach i přehlédnutý výpadek jsou drahé.

## Rozhodnutí

Párujeme od nejpřesnějšího:
1. bod adresy do 12 m (moje poloha 40 m) / polygon výluky;
2. ulice + č. p. (nebo č. o.);
3. jen č. p. + obec (ČEZ Teplárenská);
4. jen ulice (zdroje bez čísel domů): nutná poloha výpadku, shoda obce i části obce a vzdálenost do
   3 km (12 km při hrubé poloze `geoCoarse`). Výsledek je označený jako **přibližný** („zdroj neuvádí
   čísla domů“) na webu i v upozornění.
Výpadky bez adres ukazujeme jen jako „v okolí“ (do 1,5 km), ne jako zásah adresy.

## Důsledky

Stejná logika je v `src/notify.js` (server) a `public/app.js` (klient) – měnit obě místa a testy.
