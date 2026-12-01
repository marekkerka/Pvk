# 0017. Analytika: Google Analytics 4 bez cookies, bez cookie lišty

- Stav: **Nahrazeno [ADR 0021](0021-cloudflare-web-analytics.md)** (1. 12.: `client_storage: 'none'` GA4 nerespektuje, kód se vrátil na „odmítnuto“ a GA neukazovalo data)
- Datum: 2026-11-30
- Autor: vlastník projektu + Claude (data)

## Kontext

Vlastník chce Google Analytics včetně událostí, ale **bez cookie lišty**. V ČR (zákon o elektronických
komunikacích od 1. 1. 2022) vyžadují analytické cookies předchozí souhlas.

První verze (GTM `GTM-P3JMFGR9` v Consent Mode v2, vše „denied“) nefungovala: odmítnuté (cookieless)
pingy se v přehledech GA4 neukazují, dokud služba nesplní podmínky modelování – mimo jiné 1 000
uživatelů denně **se souhlasem** 7 z 28 dnů, což bez lišty nenastane. Ověřeno 30. 11.: přehled
„V reálném čase“ ukazoval 0, po ručním udělení souhlasu v testovacím prohlížeči se návštěva objevila
do 2 minut. Kontejner GTM navíc není vidět v žádném přihlášeném účtu (vytvořen jako značka Google z GA),
takže v něm nejde nastavit `client_storage`; `gtag('set', {client_storage: 'none'})` ze stránky
kontejnerová značka nerespektovala (cookies `_ga` vznikly).

## Rozhodnutí

- GA4 přímo přes `gtag.js` (`GA_ID` = `G-486YDWRGQS` ve `wrangler.jsonc`), vkládá se za `<head>` všech
  HTML stránek (`analyticsSnippet` v `src/index.js`), ne do widgetu pro cizí weby.
- `gtag('config', GA_ID, {client_storage: 'none', allow_google_signals: false,
  allow_ad_personalization_signals: false})` a souhlas: `analytics_storage: granted`, všechna reklamní
  a ostatní úložiště `denied`, `ads_data_redaction`. **Do prohlížeče se nic neukládá** (žádné cookies,
  localStorage), ID návštěvníka platí jen pro jedno načtení stránky.
- GTM (`GTM_ID`) je v kódu volitelný a **vypnutý** – kontejner obsahuje značku GA s cookies; zapnout jen
  s kontejnerem bez GA.
- Vlastní události přes `gtag('event', …)` (`track()` v `public/app.js`) **bez osobních údajů** – žádné
  adresy ani hledané texty: `address_select` (covered, outage_now), `address_not_found`,
  `locate_me`/`locate_me_error`, `alerts_on`/`alerts_error`/`alerts_test`/`alerts_off`, `list_view`,
  `utility_filter`, `share`, `map_fly`; u všech `lang`.
- Search Console je s GA propojená (vyhledávací dotazy v přehledech GA).

## Důsledky

- Přehledy fungují hned (stránky, zdroje návštěv, události, země, zařízení). Počty **uživatelů a relací
  jsou nadsazené** (každé načtení stránky = nový uživatel), vracející se uživatelé nejsou; pro trendy
  stačí zobrazení stránek a události.
- Google zpracovává IP adresu a údaje o prohlížeči – bez ukládání do zařízení je souhlas podle ePrivacy
  sporný jen málo, zpracování podle GDPR stojí na oprávněném zájmu; web by měl mít krátkou stránku
  o soukromí (ke-schvaleni.md #12).
- ~90 kB skriptu `gtag.js` (async) – sledovat PageSpeed.

## Zvážené možnosti

- Consent Mode „odmítnuto“ (první verze) – v GA prakticky žádná data.
- GA4 s cookies a cookie lištou – vlastník lištu nechce.
- Jen Cloudflare Web Analytics – bez vlastních událostí a bez napojení na Search Console.
