# 0012. ČEZ Distribuce přes widget bezstavy.cz

- Stav: Přijato – vlastník zvolil možnost A (30. 11. 2026)
- Datum: 2026-11-30

## Kontext

ČEZ Distribuce pokrývá elektřinu v 11 krajích – největší chybějící zdroj. Výpadky zveřejňuje jen ve
widgetu bezstavy.cz, který čte nezdokumentované API `api.bezstavy.cz`. Podle ADR 0002 ho bez souhlasu
nepoužíváme.

## Rozhodnutí

Možnost A (schváleno vlastníkem): číst widget střídmě – jen obce, kde někdo hlídá adresu (a obce
stránek s návštěvností), nejvýš jednou za 15 minut na obec, s naším User-Agentem; při blokaci
okamžitě přestat. Souběžně možnost B: požádat ČEZ o oficiální přístup / open data.

## Důsledky

A: rychle pokryje většinu ČR, ale může kdykoli přestat fungovat a je to šedá zóna.
B: čisté a trvalé, ale nejisté a pomalé.

## Zvážené možnosti

- Nic nedělat, odkazovat na bezstavy.cz – bezpečné, ale web zůstane bez elektřiny mimo Prahu.
