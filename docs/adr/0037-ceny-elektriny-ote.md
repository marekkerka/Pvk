# ADR 0037: Ceny elektřiny z denního trhu OTE ve Statistikách

- Stav: Přijato
- Datum: 2026-12-10

## Kontext

Průzkum živých statistik 10. 12. (docs/zdroje.md, artefakt s návrhem): „Kdy zítra nejlevněji“ zajímá lidi se spotovým
tarifem a přivádí návštěvy z vyhledávání. OTE zveřejňuje výsledky denního trhu kolem 13:00 na další den, JSON grafu
(`pw-data/chart-data/01`) je bez klíče a robots.txt ho nezakazuje; OTE žádá uvedení zdroje. Vlastník souhlasil s kartou
ve Statistikách (ne na úvodní stránce).

## Rozhodnutí

- AI cron jednou za hodinu (`src/ote-prices.js`) stáhne dnešní a zítřejší hodinové ceny, dokud zítřejší nemá; pak už
  nestahuje nic. Uloženo v `meta` `otePrices`.
- Statistiky: karta se sloupci po hodinách, nejlevnější a nejdražší hodina, zelená nejlevnější čtvrtina; zítřek, je-li
  zveřejněný, jinak dnešek. Ceny v EUR/MWh bez přepočtu (velkoobchod bez distribuce a DPH), vždy se zdrojem „OTE, a.s.“.

## Důsledky

- Dny přechodu času mají 23/25 hodin – popisky hodin jsou pak posunuté o hodinu (vzácné, nevadí).
