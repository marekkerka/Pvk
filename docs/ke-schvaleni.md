# Ke schválení / rozhodnutí

Věci, na které je potřeba rozhodnutí nebo akce majitele. Průběžně doplňuje Claude při autonomní práci.

| # | Co | Proč | Co potřebuji |
|---|---|---|---|
| 1 | Ověření domény ve vyhledávačích | Google Search Console, Bing Webmaster Tools, Seznam Webmaster – rychlejší indexace, přehled dotazů | **Google:** search.google.com/search-console → Přidat službu → *Doména* `vypadlo.cz` → zkopírovat TXT `google-site-verification=…` a poslat (zapíšu do DNS přes Cloudflare). **Seznam:** reporter.seznam.cz/wm → Přidat web `https://vypadlo.cz` → ověření *meta značkou* → poslat obsah `content="…"` (web ho umí vložit, proměnná `SEZNAM_WMT`). **Bing:** po ověření Google stačí v Bing Webmaster „Import z GSC“. Sitemapa: `https://vypadlo.cz/sitemap.xml`. Claude in Chrome v cloudové relaci nebyl připojený, proto to nešlo udělat přímo. |
| 2 | E-maily (Resend) | záložní kanál upozornění | účet na resend.com + doména vypadlo.cz; pošlete API klíč – zapíšu DNS a secret |
| 3 | LLM klíč pro texty článků | lepší texty článků místo šablony | API klíč (Anthropic) jako secret Workeru; rozhodnout model a rozpočet |
| 4 | Placený Workers plán (5 USD/měsíc) | cron se stahováním všech zdrojů spotřebuje až ~300 ms CPU (free plán má limit 10 ms, zatím tolerováno); s dalšími zdroji poroste | jen pokud Cloudflare začne běhy omezovat (sleduji v logu); a při ~3 000+ odběratelích: cron čte všechny odběry a stavy každé 2 minuty → limit 5 mil. čtených řádků D1/den (už zavedeno: upozornění se počítají jen při změně dat nebo po 10 minutách, takže limit přijde až kolem ~15 000 odběratelů; pak placený plán) |
| 5 | Kontakt s distributory (EG.D, GasNet, Pražská plynárenská Distribuce, Mobilní rozhlas/Munipolis) | jejich weby blokují automatické čtení (WAF) | souhlas oslovit je s žádostí o přístup k datům / API |
| 6 | Smazání staré větve `branding-vypadlo` na GitHubu | proxy v sandboxu mazání nedovolí | smazat ručně na GitHubu |
| 7 | ČEZ Distribuce (elektřina, 11 krajů) | data jsou jen ve widgetu bezstavy.cz (`api.bezstavy.cz`), není to zveřejněné API – bez souhlasu ho nepoužívám | souhlas použít widget střídmě (jen obce s odběrateli, nejvýš jednou za 15 min), nebo raději požádat ČEZ o přístup / open data |
| 8 | ČHMÚ výstrahy (vítr, náledí, bouřky) jako „riziko výpadků“ | XML má ~1,6 MB a území je po ORP – zpracování každou hodinu by na free plánu ukrojilo CPU | rozhodnout, zda to stojí za to (případně až s placeným plánem), nebo jen odkaz na ČHMÚ |
| 9 | Lighthouse / audit přes `npx lighthouse` | v sandboxu nepovoleno stahovat a spouštět balíček; základní kontrolu přístupnosti a výkonu jsem udělal přes Playwright | případně povolit, nebo spustit PageSpeed Insights ručně |
| 10 | Hlášení od lidí („nejde mi proud / neteče voda“) | pomohlo by tam, kde zdroje chybí (ČEZ, EG.D, plyn, internet) – ukázat „v okolí hlásí 3 lidé“ | rozhodnout, zda chcete veřejná hlášení (riziko zneužití, nutná ochrana proti spamu a jasné označení „neověřeno“); návrh připravím |
