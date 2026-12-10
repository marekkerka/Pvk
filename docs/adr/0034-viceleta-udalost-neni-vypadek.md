# ADR 0034: Víceletá událost z mapy Veolie se nezobrazuje

- Stav: Přijato
- Datum: 2026-12-10

## Kontext

Mapa Veolie (WFS) drží u Příbrami „poruchu“ v ulici Čs. armády s termínem 14. 10. 2025 – 9. 11. 2028 (hlášenka 825000057).
`filterCurrentEvents` bral každou událost s koncem v budoucnu jako probíhající, takže web ukazoval výpadek vody na tři roky
a odběratel s adresou v ulici by dostal upozornění. Jde spíš o dlouhodobé omezení nebo neuzavřený záznam než o výpadek.
Pro události bez konce už platí podobné pravidlo (déle než 21 dní od začátku = stará, viz kód).

## Rozhodnutí

Událost, jejíž začátek je víc než 90 dní v minulosti **a** konec víc než 90 dní v budoucnosti, se nezobrazuje ani nezapisuje
(`filterCurrentEvents` v `src/wfs.js`). Dlouhé události, které nedávno začaly nebo brzy skončí, zůstávají. Rozhodl vlastník
po vysvětlení variant (skrýt / ukázat jako dlouhodobé omezení / nechat).

## Důsledky

- Zmizí záznamy, které provozovatel nechal otevřené na roky; skutečně víceměsíční omezení (vzácné) se také skryje.
- Varianta „dlouhodobé omezení“ jako samostatný stav se dá doplnit později, kdyby takových záznamů přibylo.
