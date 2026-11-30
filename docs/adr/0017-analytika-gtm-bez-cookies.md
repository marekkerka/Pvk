# 0017. Analytika: Google Tag Manager v Consent Mode „odmítnuto“, bez cookie lišty

- Stav: Přijato
- Datum: 2026-11-30
- Autor: vlastník projektu + Claude (data)

## Kontext

Vlastník chce Google Analytics (kontejner GTM `GTM-P3JMFGR9`) včetně událostí, ale **bez cookie
lišty**. V ČR (zákon o elektronických komunikacích od 1. 1. 2022) vyžadují analytické cookies
předchozí souhlas. Cloudflare Web Analytics (bez cookies) už web může mít (`CF_BEACON_TOKEN`).

## Rozhodnutí

- GTM se vkládá na všechny HTML stránky hned za `<head>` (HTMLRewriter ve `withSecurityHeaders`,
  `src/index.js`), ne do widgetu pro cizí weby. ID je v proměnné `GTM_ID` (prázdné = bez analytiky).
- Před načtením GTM se nastaví **Consent Mode v2 – vše „denied“** (`analytics_storage`, `ad_*`,
  `functionality_storage`, `personalization_storage`) a `ads_data_redaction`. GA4 pak neukládá
  cookies ani identifikátory zařízení a posílá jen anonymní pingy bez souhlasu; návštěvnost
  dopočítává (modelování). Proto **žádná cookie lišta** a souhlas se nikdy neudělí.
- Vlastní události do `dataLayer` (`track()` v `public/app.js`) **bez osobních údajů** – žádné
  adresy ani hledané texty: `address_select` (covered, outage_now), `address_not_found`,
  `locate_me`/`locate_me_error`, `alerts_on`/`alerts_error`/`alerts_test`/`alerts_off`,
  `list_view`, `utility_filter`, `share`, `map_fly`. Parametr `lang` u všech.
- V GTM je potřeba: značka Google (GA4, measurement ID) se spouštěním „Initialization – All Pages“
  a značka „GA4 Event“ se spouštěčem *Custom Event* (regex `.*`, mimo `gtm.*`), název `{{Event}}`.

## Důsledky

- Méně přesná čísla (bez vracejících se uživatelů, sessions modelované), ale bez lišty a bez cookies.
- Pingy přesto zpracovávají IP adresu a údaje o prohlížeči u Googlu – právní riziko je nízké, ne
  nulové; web by měl mít krátkou stránku o soukromí (ke-schvaleni.md #12).
- Přibude ~100 kB skriptu GTM (async) – sledovat PageSpeed.
- Kdo nastaví v GTM značku, která consent ignoruje (např. Meta Pixel), poruší toto rozhodnutí.

## Zvážené možnosti

- GA4 s cookies a cookie lištou – vlastník lištu nechce.
- Jen Cloudflare Web Analytics – bez vlastních událostí a bez napojení na Google.
- Vlastní měření událostí do D1 – zápisy D1 (limit free plánu) a další práce.
