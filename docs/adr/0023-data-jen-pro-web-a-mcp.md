# 0023. Data jen pro vlastní web a MCP, bez veřejného hromadného API a bez licence

- Stav: Přijato (nahrazuje [ADR 0022](0022-licence-dat-cc-by.md))
- Datum: 2026-12-01
- Autor: vlastník projektu + Claude

## Kontext

`/api/data` vracelo všechna sjednocená data (výpadky s adresami, polygony, cisterny) komukoli, s CORS `*`,
a web to sám propagoval: `<link rel="alternate">` v hlavičce, strukturovaná data Dataset s `DataDownload`,
OpenAPI, `llms.txt`, stránka `/zdroje` a FAQ. Licence CC BY 4.0 (ADR 0022, platila ~30 minut) výslovně
dovolovala data převzít a šířit. Vlastník data tak snadno rozdávat nechce; MCP server je pod kontrolou
(odpovídá na konkrétní dotazy) a zůstává.

## Rozhodnutí

- `/api/data` není veřejné API: odpoví jen `?compact=1` a jen požadavku ze stránek vypadlo.cz
  (`Sec-Fetch-Site: same-origin`, u starších prohlížečů `Origin`/`Referer`), bez CORS, `private, no-store`,
  `X-Robots-Tag: noindex`; jinak 404. Zakázáno v `robots.txt`. Adresa zůstala kvůli prohlížečům se
  starším `app.js` v mezipaměti.
- Odstraněno: Dataset ze strukturovaných dat (i s licencí), odkaz na data z hlavičky stránek, `/api/data`
  z OpenAPI, výčet REST API a licence z `llms.txt`, „Data pro vlastní použití“ a licence z `/zdroje`, FAQ
  nabízí jen MCP.
- Licence CC BY 4.0 stažena; data nemají otevřenou licenci.
- `llms.txt` zůstává jako rozcestník (popis webu, stránky, MCP). Přínos je malý – podle studie Ahrefs
  (137 tis. webů, 5/2026) 97 % souborů `llms.txt` nedostalo žádný požadavek a žádný velký provozovatel AI
  nepotvrdil, že ho čte –, ale nic neprozrazuje a stojí jen pár řádků kódu.

## Důsledky

- Odhodlaný scraper data získá dál (jsou v HTML úvodní stránky a hlavičky lze podvrhnout); jde o to
  přestat je nabízet a ztížit hromadné převzetí.
- Kdo `/api/data` už používal, dostane 404.
- Search Console přestane hlásit varování Dataset (strukturovaná data zmizí).
- Další veřejné endpointy zůstávají: `/api/status` (jedna adresa), `/api/search`, `/api/stats`,
  `/api/cez`, Atom feedy, `/openapi.json`, MCP.

## Zvážené možnosti

- Jen přestat propagovat – endpoint by dál rozdával vše.
- Zavřít i `llms.txt` – přínos malý, ale bez rizika.
