# 0022. Licence dat: CC BY 4.0

- Stav: **Nahrazeno [ADR 0023](0023-data-jen-pro-web-a-mcp.md)** (týž den – vlastník data nechce rozdávat)
- Datum: 2026-12-01
- Autor: vlastník projektu + Claude

## Kontext

Search Console u strukturovaných dat Dataset hlásilo „Missing field 'license'“. Data jsou veřejná přes
`/api/data`, MCP a stránky, ale nebylo řečeno, jak je smí ostatní převzít.

## Rozhodnutí

- Naše zpracování dat (sjednocení zdrojů, polohy, texty článků) je pod licencí
  **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**: převzetí i komerčně, s uvedením „vypadlo.cz“ a odkazem.
- Licence se netýká samotných údajů provozovatelů (fakta z jejich veřejných stránek) – u licence vždy
  odkaz na `/zdroje`.
- Uvedeno v: `license` u Dataset (`src/seo.js`), hlavička `Link: rel="license"` u `/api/data` (tvar JSON
  beze změny), `info.license` v OpenAPI, `llms.txt`, stránka `/zdroje`.

## Důsledky

- Převzetí dat médii a aplikacemi s odkazem pomáhá zviditelnění webu.
- Licenci nelze zpětně odvolat pro už převzatá data; zpřísnit jde jen do budoucna.

## Zvážené možnosti

- CC BY-NC 4.0 – jen nekomerčně, méně převzetí.
- Bez licence – zůstává varování v Search Console, právně nejasné pro uživatele API.
