# 0009. Práce přímo v `main`, push = nasazení

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Projekt vede jeden vlastník s pomocí AI agentů; review cyklus přes PR by zdržoval opravy výpadků
v reálném čase.

## Rozhodnutí

Commity jdou rovnou do `main`; Cloudflare Workers Builds po pushi spustí testy a nasadí. Ochranou je
`npm test` před pushem (a `wrangler deploy --dry-run` u konfigurace), malé commity a kontrola
produkce po nasazení. Víc agentů najednou: `git pull --rebase` před prací i před pushem, úkoly si
zamlouvat v `docs/plan.md`.

## Důsledky

Rozbitý commit se dostane do produkce – opravit hned novým commitem (případně `git revert`).
Migrace D1 musí být na produkci dřív než kód, který je potřebuje.
