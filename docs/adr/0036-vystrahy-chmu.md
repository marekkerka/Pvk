# ADR 0036: Výstrahy ČHMÚ u adresy a na stránce obce

- Stav: Přijato
- Datum: 2026-12-10

## Kontext

Vítr, náledí, sníh nebo bouřky jsou nejčastější příčinou výpadků proudu a mráz poruch vodovodu. Vlastník chce výstrahu
ČHMÚ vidět po zadání adresy a na stránce obce, pokud pro její kraj platí (průzkum statistik 10. 12., docs/zdroje.md).
ČHMÚ zveřejňuje výstrahy jako CAP 1.2 XML na `opendata.chmi.cz/meteorology/weather/alerts/cap/` (bez klíče; uvést zdroj).

## Rozhodnutí

- AI cron každých 30 minut najde ve výpisu adresáře nejnovější `alert_cap_50_*.xml` (~2 MB) a stáhne ho jen, když je
  nový; do `meta` `chmuAlerts` uloží jen skutečné výstrahy se stupněm žlutá/oranžová/červená (`awareness_level`),
  bez „Žádná výstraha…“ a bez výstrah jen pro zdraví nebo ovzduší (`src/chmu-alerts.js`).
- Párování podle kraje z `areaDesc` („Jihočeský kraj (Dačice, …)“ = vyjmenované ORP, jinak celý kraj). Kraj adresy či
  obce dává `krajOf` (název sídla ORP nebo nejbližší sídlo). U výstrahy ukazujeme, pro která ORP platí.
- Zobrazení: karta adresy (`/api/vystrahy`, klient max. 1× za 10 min) a stránka obce, jen když výstraha platí;
  jinak nic. Úvodní stránka a seznamy výpadků beze změny.

## Důsledky

- Kraj určený nejbližším sídlem ORP může u hranice kraje výjimečně minout; výstraha je proto „v kraji“ a vypisuje ORP.
- Další datový tok bez klíče a bez vlivu na cron výpadků (AI cron má vlastní limity).
