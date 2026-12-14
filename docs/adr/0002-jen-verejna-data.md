# 0002. Jen veřejná data, žádné obcházení ochran ani neveřejná API bez souhlasu

- Stav: Přijato (zapsáno zpětně); pro api.bezstavy.cz upřesněno v [0025](0025-bezstavy-api-povoleno.md), weby nedostupné z IP Cloudflare v [0040](0040-relay-z-vlastniho-serveru.md)
- Datum: 2026-11-30

## Kontext

Web agreguje data desítek provozovatelů. Některá data jsou jen za ochranou (WAF, captcha), v mobilních
aplikacích nebo v nezdokumentovaných API widgetů. Projekt nesmí riskovat právní spor ani zablokování
a má být vůči provozovatelům férový.

## Rozhodnutí

- Stahujeme jen veřejně dostupné stránky, RSS, otevřená data a veřejné mapové služby.
- Neobcházíme WAF, captchu, přihlášení ani blokace; nereverse-engineerujeme neveřejná API aplikací.
- Nezdokumentované API (např. widget bezstavy.cz u ČEZ) použijeme jen se souhlasem vlastníka projektu
  a vlastním ADR (viz 0012).
- Identifikujeme se User-Agentem `vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)`
  a dotazujeme se střídmě (rozvrh 2–30 min podle zdroje, paměť mezi běhy).
- Web je zřetelně označený jako neoficiální a u každého výpadku odkazuje na zdroj.

## Důsledky

Některé oblasti (ČEZ, EG.D, plyn) zatím chybí. Řešení hledáme přes oficiální přístup nebo open data;
nové zdroje nejprve ověřit a sporné zapsat do `docs/ke-schvaleni.md`.
