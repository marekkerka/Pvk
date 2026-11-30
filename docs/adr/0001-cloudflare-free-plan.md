# 0001. Běh na Cloudflare Workers (free plán), D1 + KV

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Web je neoficiální projekt bez rozpočtu. Potřebujeme pravidelné stahování (cron), databázi pro
historii a odběry, rychlé stránky pro SEO a nulové náklady na provoz.

## Rozhodnutí

Vše běží v jednom Cloudflare Workeru `pvk` na free plánu: cron `*/2 * * * *`, D1 `vypadlo`
(historie, výpadky, odběry, snapshot posledních dat, meta), KV `pvk-cisterny` (malá cache), statické
soubory z `public/`. Kód je čisté JS bez build kroku.

## Důsledky

Každá změna musí respektovat limity free plánu:
- **50 požadavků ven na jeden běh** → zdroje mají rozvrh (ADR 0004), geokódování rozpočet (ADR 0011);
- **CPU na běh** – Cloudflare běhy přes limit ukončuje (`exceededCpu`); pozor na kvadratické algoritmy
  nad tisíci adres, `localeCompare` s volbami (používat sdílený `Intl.Collator`) a opakované
  vytváření `Intl.DateTimeFormat`; práci beze změny dat přeskakujeme (ADR 0008);
- **D1: 100 000 zapsaných řádků/den, 5 M čtených** → zapisovat jen změny, snapshot jeden řádek;
- **KV: 1000 zápisů/den** → KV jen pro řídké zápisy.

Placený plán (5 USD/měsíc) by limity uvolnil – rozhoduje vlastník (`docs/ke-schvaleni.md`).

## Zvážené možnosti

- VPS/serverless jinde – placené, víc údržby.
- Statický web + GitHub Actions cron – málo častý cron, žádná databáze pro odběry.
