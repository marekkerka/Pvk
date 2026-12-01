# 0021. Měření návštěvnosti: Cloudflare Web Analytics místo GA4

- Stav: Přijato (nahrazuje [ADR 0017](0017-analytika-gtm-bez-cookies.md))
- Datum: 2026-12-01
- Autor: vlastník projektu + Claude

## Kontext

ADR 0017 počítal s GA4 přes `gtag.js` se souhlasem `analytics_storage: granted` a `client_storage: 'none'`.
V provozu se ukázalo (30. 11.), že GA4 `client_storage` nerespektuje a zapisuje cookies `_ga`, takže se
kód vrátil na souhlas „odmítnuto“ (`gcs=G100`). Takové pingy GA4 v přehledech neukazuje: kontrola 1. 12.
našla v „V reálném čase“ 0 uživatelů i při ověřené návštěvě a za 25. 11.–1. 12. celkem 3 zobrazení.
GA tedy prakticky neměřilo.

Cloudflare Web Analytics pro vypadlo.cz existoval (automatické vkládání), ale v režimu „Enable, excluding
visitor data in the EU“, takže se beacon českým návštěvníkům nevkládal vůbec.

## Rozhodnutí

- Měří **Cloudflare Web Analytics**: v dashboardu přepnuto na „Enable with JS Snippet installation“,
  veřejný token webu je ve `wrangler.jsonc` (`CF_BEACON_TOKEN`). Beacon vkládá `analyticsSnippet`
  (`src/index.js`) do všech HTML stránek kromě widgetu pro cizí weby.
- Beacon nic neukládá do prohlížeče (žádné cookies ani localStorage), proto bez cookie lišty.
- GA4 je vypnuté (`GA_ID` prázdné). Kód pro GA/GTM zůstává volitelný pro případ, že by vlastník
  později chtěl GA s cookie lištou.

## Důsledky

- Návštěvnost, stránky, odkazující weby, země, zařízení a Core Web Vitals v Cloudflare (Analytics →
  Web analytics). Na free plánu bez filtrovacích pravidel.
- **Nejsou vlastní události** (`address_select`, `alerts_on`…); `track()` v `public/app.js` bez GA nic
  neodesílá. Kdyby byly potřeba, dají se počítat na serveru (Workers Analytics Engine) – samostatné rozhodnutí.
- Propojení GA se Search Console ztrácí smysl; vyhledávací dotazy se čtou přímo v Search Console.

## Zvážené možnosti

- GA4 přes vlastní endpoint a Measurement Protocol (bez cookies, s událostmi) – víc práce, vlastník
  zvolil jednodušší řešení.
- GA4 s cookie lištou – vlastník lištu nechce.
- Ponechat stav – GA bez dat.
