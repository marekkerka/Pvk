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
- **Jen pro vlastníka:** před `/desky-stav` stojí **Cloudflare Access** (Zero Trust, tým `mlaicfacessteamname`, aplikace
  „vypadlo.cz – neveřejné stránky provozovatele“, pravidlo „Jen vlastník“ = e-mail osobního účtu, přihlášení
  jednorázovým kódem e-mailem, session 30 dní). Worker navíc ověří podpis JWT z `Cf-Access-Jwt-Assertion` (RS256,
  klíče z `<tým>/cdn-cgi/access/certs`, `aud` = `ACCESS_AUD`, `iss` = `ACCESS_TEAM_DOMAIN`, platnost) – bez něj **404**,
  i kdyby pravidlo v Access chybělo. Žádný odkaz z webu, ne v sitemap ani robots.txt, `noindex`, bez analytiky.
  (První verze téhož dne s vlastním klíčem `ADMIN_TOKEN` a cookie nahrazena; secret smazán.)
- AI cron ukládá stav stažení desek do D1 `meta` „deskyStav“ (jeden zápis za běh, ~4 300 měsíčně).

## Důsledky

- Další neveřejné stránky provozovatele: přidat cestu do téže aplikace Access (pole destinations) a volat `accessOk()`.
- Přihlášení přes Google v Zero Trust je rozbité (smazaný OAuth klient) – aplikace ho nepoužívá.
