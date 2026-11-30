# 0003. Osobní údaje ze zdrojů neukládáme ani nezobrazujeme

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Některé zdroje uvádějí u odstávek jména a telefony lidí: zhotovitele u PREdistribuce, podpisy
pracovníků u VaK Přerov, jména v závorkách v poznámkách BVK. Pro účel webu nejsou potřeba a jejich
šíření (a indexace vyhledávači) by bylo zbytečné zpracování osobních údajů.

## Rozhodnutí

Parsery tyto údaje odstraní před uložením; do D1, snapshotu, API ani HTML se nedostanou. Veřejná
kontaktní čísla provozovatelů (poruchové linky) zobrazovat smíme. E-maily a polohy odběratelů
upozornění neposíláme třetím stranám a nezobrazujeme.

## Důsledky

Nový parser musí mít test, že jména/telefony z ukázkových dat ve výstupu nejsou. Při auditu
zobrazení dat se kontroluje i únik osobních údajů.
