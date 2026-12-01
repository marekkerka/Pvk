# 0025. API bezstavy.cz (ČEZ Distribuce) smíme používat obecně, captcha zůstává hranicí

- Stav: Přijato – vlastník 1. 12. 2026
- Datum: 2026-12-01
- Autor: agent (Claude Code), relace 1. 12.
- Mění [ADR 0002](0002-jen-verejna-data.md) pro jeden zdroj, navazuje na [0012](0012-cez-bezstavy.md) a [0024](0024-cez-vsechny-obce.md)

## Kontext

ADR 0002 zakazuje nezdokumentovaná API bez souhlasu vlastníka. ADR 0012 a 0024 povolily jen jedno volání
widgetu (`cezd/api/inspecttown/<kód obce>`). Plánovaná vypnutí ČEZ tak máme ze všech 4 256 obcí území,
**poruchy ale ne**: do 1. 12. v D1 ani jedna porucha ČEZ (`provider = cezd`), jen plánovaná vypnutí.

Průzkum 1. 12. (widget `cdn.bezstavy.cz/assets/juiceless-widget.js`, web `cezdistribuce.cz/nejde-mi-elektrina`):

- `cezd/api/inspecttown`, `inspecttowndistrict`, `inspectaddress`: ověření **plánovaných** odstávek, bez captchy.
- `frontend/api/inspectaddress/<id adresy>`: poruchy u adresy („Nejde mi elektřina“) – **reCAPTCHA**.
  Ověřeno v Chromu vlastníka 1. 12.: stránka pošle token reCAPTCHA (`X-Recaptcha`) na `POST frontend/auth`,
  dostane klíč relace `X-Key` a teprve s ním odpoví `inspectaddress` (bez klíče 403; bez poruchy
  `{"status":"OK"}`). Proto `outages` v odpovědi po obcích zůstává prázdné.
- Našeptávač stránky ČEZ: `address/search?q=` (bez captchy).
- `cezd/api/outages`: odpovídá 200 a `[]`, widget ho nevolá – možná souhrn poruch za celé území, zatím neověřeno.
- `address/addressesAndTowns`, `address/geosearch/group`: našeptávač adres widgetu.
- `egd/…`, `pre/…`: přesměrování na bezstavy.cz → web ČEZ; jiní distributoři tu nejsou.
- Hromadný seznam plánovaných vypnutí (kraj, okres, RSS) API nemá; web ČEZ jen vkládá stejný widget.

Vlastník 1. 12.: „jsme ochotni využít API na bezstavy.cz“.

## Rozhodnutí

- Všechny cesty `api.bezstavy.cz`, které odpovídají **bez captchy, přihlášení a klíče**, smíme číst
  pro výpadky ČEZ Distribuce. Jde i o nezdokumentované cesty, které widget nevolá (např. `cezd/api/outages`).
- Dál platí z ADR 0002:
  - **neobcházíme reCAPTCHA** (`frontend/api/…`) ani jinou ochranu;
  - nepodvrhujeme hlavičky prohlížeče;
  - posíláme náš User-Agent;
  - dotazujeme se postupně a při 429 nebo blokaci ustoupíme;
  - neukládáme osobní údaje.
- `cezd/api/outages` hlídáme sondou (`src/probes.js`, klíč `cezd`, 1 dotaz za 6 h). První neprázdnou
  odpověď uloží D1 do `meta` jako `probe:cezd:prvni`. Podle ní napíšeme parser poruch a rozhodneme o častějším dotazování.
- Klíč `X-Key` získaný v prohlížeči člověka (po reCAPTCHA) v cronu **nepoužíváme**. Bylo by to obcházení
  captchy, i kdyby klíč nějakou dobu platil.
- Mobilní aplikace ČEZ PROUD (`cz.kpmg.cda`) do tohoto souhlasu nespadá: poruchy ukazuje k odběrným místům
  přihlášeného zákazníka, tedy za přihlášením.

## Důsledky

- Nové cesty bezstavy.cz můžeme zkoušet bez dalšího schvalování, pokud nejsou za ochranou.
- Pokud `cezd/api/outages` poruchy nevrací, poruchy ČEZ dál nemáme. Zbývá požádat ČEZ Distribuce o přístup
  (možnost B v ADR 0012).
- Riziko zůstává stejné jako u ADR 0012: nezdokumentované API se může kdykoli změnit nebo zavřít.

## Zvážené možnosti

- Vyplnit reCAPTCHA automaticky nebo přes službu, která ji řeší: zamítnuto, je to obcházení ochrany (ADR 0002).
- Ptát se po adresách (`inspectaddress`) na poruchy: tato cesta je za captchou. Plánovaná vypnutí po
  adresách nic nepřidají proti dotazu po obcích.
- Jen odkazovat na web ČEZ u poruch: platí, dokud nemáme zdroj. Karta adresy už na „Nejde mi elektřina“ odkazuje.
