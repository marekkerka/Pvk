# 0004. Registr zdrojů s vlastním rozvrhem a převzetím ze snapshotu

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Kromě PVK a mapy Veolie máme 16+ dalších zdrojů (vodárny, teplárny, PRE). Stahovat všechny každé
2 minuty by překročilo limit 50 požadavků i CPU a zbytečně zatěžovalo provozovatele.

## Rozhodnutí

`SOURCES` v `src/sources.js` je registr: každý zdroj má `every` (interval v minutách) a `offset`
(rozložení do různých běhů). `loadSources` stáhne jen zdroje na řadě, ostatní převezme z posledního
snapshotu (`extraPrev`); chyba zdroje ponechá minulá data a stav uvidí `/zdroje` a `/api/health`.
`refreshStatus` mezi staženími přepíná plánované výpadky na probíhající podle času a skončené zahodí.

## Důsledky

Nový zdroj = jeden záznam v registru + parser + test (postup v AGENTS.md). Data zdroje mohou být až
`every` minut stará. Snapshot musí obsahovat vše, co se má převzít.
