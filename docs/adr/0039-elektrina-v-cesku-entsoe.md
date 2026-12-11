# ADR 0039: Elektřina v Česku teď – spotřeba, výroba a toky přes hranice z ENTSO-E

- Stav: Přijato
- Datum: 2026-12-11

## Kontext

Vlastník 10. 12. chtěl samostatnou stránku „Elektřina v Česku teď“ (výroba, spotřeba, saldo, toky přes hranice). ČEPS má
v robots.txt `Disallow: /` (ADR 0002), proto data z ENTSO-E Transparency Platform – veřejná data provozovatelů přenosových
soustav, REST API s osobním tokenem. Vlastník si účet založil a 11. 12. uložil token jako secret Workeru `ENTSOE_TOKEN`.

## Rozhodnutí

- `src/entsoe.js`: AI cron každých 30 minut (běhy v :13 a :43) stáhne posledních 25 h v mřížce 15 minut – skutečnou
  spotřebu (A65), skutečnou výrobu podle zdrojů (A75) a fyzické toky (A11) na pěti hranicích v obou směrech
  (50Hertz, TenneT, PSE, SEPS, APG) = 12 dotazů. Uloženo v `meta` `entsoe`; když nepřijde spotřeba ani výroba,
  starý stav se nepřepíše.
- Token je v URL dotazu: chyby se před zápisem do výsledku cronu zbaví URL i tokenu (test hlídá).
- Zdroje sloučené do 8 skupin (jádro, uhlí, voda, plyn, vítr, slunce, ostatní, biomasa a bioplyn); čerpání
  přečerpávacích elektráren se do výroby nepočítá. Pořadí vrstev a barvy ověřené validátorem palety na rozlišitelnost
  i pro barvoslepé (světlý i tmavý režim); každý graf má i tabulku s čísly.
- Stránka `/elektrina` (EN `/en/electricity`): čísla teď, z čeho se vyrábí, 24 h (skládané plochy + čára spotřeby),
  mapa toků přes hranice na skutečném obrysu (Natural Earth, volné dílo; `src/cz-map.js`, Bavorsko = TenneT, zbytek
  výřezu Německa = 50Hertz). Saldo z fyzických toků, když jsou všechny hranice, jinak výroba − spotřeba.
  Ve Statistikách jen odkaz a jedno číslo.

## Důsledky

- ENTSO-E zveřejňuje s ~1 h zpožděním; stránka ukazuje čtvrthodinu, ke které čísla jsou.
- Mapa velkých elektráren (11. 12.): seznam bloků nad 100 MW s instalovaným výkonem z ENTSO-E (A71, jednou týdně,
  meta `entsoeUnits`) – aktuální a oficiální, místo podkladů JRC z roku 2019; výkon bloků teď z A73. Poloha elektrárny
  podle kódu bloku je v `src/power-plants.js` (ověřeno proti OpenStreetMap); bloky bez ověřené polohy (EPLE, EPRJ)
  jen v tabulce. Podklad: vedení 400 kV z OpenStreetMap (ODbL, s uvedením „© přispěvatelé OpenStreetMap“), statický
  výřez v `src/cz-map.js`. Nový blok v A71 bez záznamu v `power-plants.js` se ukáže v tabulce „bez polohy“.
