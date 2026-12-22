# 0043. Neveřejná stránka stavu úředních desek pro provozovatele

- Stav: Přijato (rozhodnutí vlastníka 22. 12. 2026)
- Datum: 2026-12-22

## Kontext

U úředních desek (ADR 0026, pilot HTML desek ADR 0042) nebylo vidět, kdy se která deska stáhla, s jakým výsledkem a co
z oznámení vzniklo – jen souhrnná čísla v logu AI cronu (a nejvýš 3 chyby za běh). Pro vyhodnocení pilotu to nestačí.

## Rozhodnutí

- `GET /desky-stav`: přehled desek (OFN i HTML: naposledy staženo, výsledek / chyba, počet oznámení) a posledních 500
  oznámení (název s odkazem, vyvěšeno, zpracováno, co jsme vytáhli: distributor, číslo, termín, obce, počet adres,
  parser/LLM; u nerozpoznaných důvod – text bez osobních údajů přes `scrubPii`, nejvýš 220 znaků).
- **Jen pro vlastníka:** secret `ADMIN_TOKEN`; `/desky-stav?klic=<token>` nastaví cookie (otisk tokenu, HttpOnly,
  Secure, SameSite=Strict, jen pro tuto cestu) a přesměruje bez klíče v adrese. Bez platného klíče/cookie **404**.
  Žádný odkaz z webu, ne v sitemap ani robots.txt, `noindex`, bez analytiky.
- AI cron ukládá stav stažení desek do D1 `meta` „deskyStav“ (jeden zápis za běh, ~4 300 měsíčně).

## Důsledky

- Token je jen v secretu Workeru a v `~/.vypadlo-admin` (práva 600) na serveru vlastníka; necommituje se.
- Další neveřejné přehledy pro provozovatele můžou použít stejný `ADMIN_TOKEN` a cookie s vlastní cestou.
