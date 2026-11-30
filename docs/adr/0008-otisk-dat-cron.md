# 0008. Otisk dat: cron přeskočí práci, když se data nezměnila

- Stav: Přijato
- Datum: 2026-11-30

## Kontext

Cron běží každé 2 minuty, ale data se mění zřídka. Přepočet upozornění a zápis evidence výpadků při
každém běhu stál CPU i čtení/zápisy D1 (viz limity v ADR 0001).

## Rozhodnutí

`notifyFingerprint(data)` v `src/index.js` spočítá otisk z polí, na kterých závisí upozornění a
evidence (výpadky, konce, adresy, cisterny, stav zdrojů), **po částech podle zdroje**
(`E…|X<zdroj>|H|C|T|S`). Když se otisk shoduje s uloženým (`meta.notifyFp`) a není desetiminutová
kontrola (`minute % 10 === 0`, kvůli připomínkám podle času), přeskočí se `runNotifications` i
`recordOutages`. Log `cron {…}` uvádí v `zmena`, které části se změnily.

## Důsledky

Pole, které se mění při každém běhu (časové značky, postupně doplňované souřadnice), do otisku
nepatří, jinak se přeskakování neuplatní. Nové pole ovlivňující upozornění do otisku přidat.
