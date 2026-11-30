# 0011. Geokódování přes RÚIAN s rozpočtem na běh

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Mnoho zdrojů uvádí jen text („Brno, Nálepkova 70“, „ul. Hlavní – část“). Pro mapu a párování
potřebujeme souřadnice. Komerční geokodéry jsou placené nebo mají restriktivní podmínky.

## Rozhodnutí

Používáme veřejnou vyhledávací službu RÚIAN (ČÚZK) – našeptávač i geokódování. V jednom běhu cronu
nejvýš 12 dotazů (5 v „těžkém“ běhu), sdílený rozpočet `takeGeo` pro všechny zdroje; výsledky se
pamatují mezi běhy ve snapshotu. Neúspěch se značí `geoMiss` a zkouší se znovu jen omezeně; nouzově
poloha části obce/obce (`geoCoarse`).

## Důsledky

Nový velký zdroj se geokóduje postupně (může to trvat několik běhů). Změna souřadnic během
doplňování nesmí zbytečně měnit otisk dat (ADR 0008).
