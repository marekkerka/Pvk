# Ke schválení / rozhodnutí

Věci, na které je potřeba rozhodnutí nebo akce majitele. Průběžně doplňuje Claude při autonomní práci.

| # | Co | Proč | Co potřebuji |
|---|---|---|---|
| 1 | Ověření domény ve vyhledávačích | **Google hotovo 30. 11.** (doména ověřena) | **Google:** v Search Console → Soubory Sitemap → zadat `sitemap.xml` → Odeslat. **Bing:** bing.com/webmasters → Import z Google Search Console (1 klik). **Seznam:** reporter.seznam.cz/wm → Přidat web `https://vypadlo.cz` → ověření meta značkou → poslat obsah `content="…"` (vložím přes proměnnou `SEZNAM_WMT`). |
| 2 | E-maily (Resend) | záložní kanál upozornění | účet na resend.com + doména vypadlo.cz; pošlete API klíč – zapíšu DNS a secret |
| 3 | LLM klíč pro texty článků | lepší texty článků místo šablony | API klíč (Anthropic) jako secret Workeru; rozhodnout model a rozpočet |
| 4 | Placený Workers plán (5 USD/měsíc) | cron se stahováním všech zdrojů spotřebuje až ~300 ms CPU (free plán má limit 10 ms, zatím tolerováno); s dalšími zdroji poroste | jen pokud Cloudflare začne běhy omezovat (sleduji v logu); a při ~3 000+ odběratelích: cron čte všechny odběry a stavy každé 2 minuty → limit 5 mil. čtených řádků D1/den (už zavedeno: upozornění se počítají jen při změně dat nebo po 10 minutách, takže limit přijde až kolem ~15 000 odběratelů; pak placený plán) |
| 5 | Kontakt s distributory (EG.D, GasNet, Pražská plynárenská Distribuce, Mobilní rozhlas/Munipolis) | jejich weby blokují automatické čtení (WAF) | souhlas oslovit je s žádostí o přístup k datům / API |
| 6 | Smazání staré větve `branding-vypadlo` na GitHubu | proxy v sandboxu mazání nedovolí | smazat ručně na GitHubu |
| 7 | ~~ČEZ Distribuce (elektřina, 11 krajů)~~ | **schváleno 30. 11.: možnost A** – widget bezstavy.cz střídmě, viz [ADR 0012](adr/0012-cez-bezstavy.md) | – |
| 8 | ČHMÚ výstrahy (vítr, náledí, bouřky) jako „riziko výpadků“ | XML má ~1,6 MB a území je po ORP – zpracování každou hodinu může na free plánu narazit na limit CPU | **A)** zkusit levně (1× za hodinu, jen vítr/sníh/námraza/bouřky, malý výtah; při problémech vypnout) – doporučuji; **B)** jen odkaz na ČHMÚ; **C)** nedělat |
| 9 | ~~Lighthouse / PageSpeed~~ | **hotovo 30. 11.** – vlastník spustil PageSpeed: mobil výkon 85, přístupnost 100, postupy 96, SEO 100; desktop 88/100/100/100. Opraveno: blokující CSS (vloženo do HTML, Leaflet CSS asynchronně), data jako JSON | další běh po nasazení stačí poslat odkazem |
| 10 | Hlášení od lidí („nejde mi proud / neteče voda“) | pomohlo by tam, kde zdroje chybí (ČEZ, EG.D, plyn, internet) – ukázat „v okolí hlásí 3 lidé“ | rozhodnout, zda chcete veřejná hlášení (riziko zneužití, nutná ochrana proti spamu a jasné označení „neověřeno“); návrh připravím |
| 11 | EG.D (elektřina: jižní Čechy, jižní Morava, Vysočina) | egd.cz blokuje automatické dotazy (firewall Azure, 403) a formulář „Bezproudí“ je po adresách (tisíce dotazů). Veřejný strojový zdroj neexistuje. Plyn: GasNet za Cloudflare výzvou, veřejný seznam odstávek nemá (od 1. 1. 2027 přebírá i jižní Čechy). | **a)** v běžném prohlížeči otevřít `egd.cz/odstavky-elektrina` → DevTools → Network a zjistit, zda mapa stahuje jeden JSON pro celé území (pak rozhodnout jako u ČEZ, nový ADR); **b)** nebo napsat EG.D (info@egd.cz) o přístup/open data – návrh e-mailu připravím |
| 12 | Stránka „Soukromí“ | GA4 běží bez cookies ([ADR 0017](adr/0017-analytika-gtm-bez-cookies.md)), ale Google zpracovává IP a údaje o prohlížeči – krátká informace pro návštěvníky snižuje právní riziko | schválit text stránky o soukromí (připravím) |
