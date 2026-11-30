# 0010. SEO: stránky renderované na serveru, čeština + angličtina, IndexNow

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Návštěvníci mají web najít ve vyhledávači („neteče voda Brno“, „výpadek proudu Praha 4“). Klientská
aplikace s daty načítanými JS se indexuje špatně.

## Rozhodnutí

Každá stránka je plnohodnotné HTML z Workeru: úvodní stránka s vloženými daty, stránky obcí
(`/obec/<slug>`), přehledy služeb, články ke každému výpadku, návody, `/zdroje`, statistiky; anglická
verze pod `/en/` s `hreflang`. Sitemap, Atom feedy, widget pro weby obcí (zpětné odkazy), og:image.
Nové a ukončené výpadky se hlásí přes IndexNow (Seznam, Bing). Ověřovací kódy vyhledávačů jsou
proměnné Workeru (`GOOGLE_SITE_VERIFICATION`, `SEZNAM_WMT`, `BING_MSVALIDATE`).

## Důsledky

Texty musí být gramaticky správně česky (plurály, rody) – generují se ze šablon. Nová stránka =
přidat do sitemap a do odkazů (patička, obce).
