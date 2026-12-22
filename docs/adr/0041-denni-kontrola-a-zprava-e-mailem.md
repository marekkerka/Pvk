# 0041. Denní kontrola projektu agentem a její zpráva e-mailem

- Stav: Přijato (rozhodnutí vlastníka 19. a 22. 12. 2026)
- Datum: 2026-12-22

## Kontext

Data přebíráme z desítek webů provozovatelů a úředních desek, které mění strukturu i adresy bez ohlášení.
Hlídač zdrojů (`src/watchdog.js`) pozná jen zdroj, který úplně selže; chybně přečtená data (obec „Přerušení Dodávky
Vody“, výpadek bez polohy, deska vracející 0 položek) nepozná.

## Rozhodnutí

- Na serveru vlastníka (VM `a1`) běží jednou denně v 6:15 agent Claude Code (`~/pvk-kontroly/kontrola.sh`, cron)
  s instrukcemi v `~/pvk-kontroly/prompt.md`: projde testy, `/api/health`, logy, D1 (jen čtení), všechny úřední desky
  (`scripts/kontrola-desek.mjs`) a zdroje. Malé a střední chyby rovnou opraví podle AGENTS.md (test, push do main);
  co potřebuje souhlas vlastníka, zapíše do `docs/ke-schvaleni.md`.
- Zprávu (Markdown) pošle na `POST /api/kontrola` (secret `KONTROLA_TOKEN`, Bearer, samostatný vedle `RELAY_TOKEN`);
  Worker ji odešle e-mailem z `MAIL_FROM` na `MAIL_REPLY_TO` – stejnou cestou jako hlídač zdrojů. Jiný adresát nejde.

## Důsledky

- Jeden e-mail denně z kvóty Email Service (3 000/měsíc, ADR 0027) – zanedbatelné.
- Token je jen v secretu Workeru a v `~/.vypadlo-kontrola` (práva 600) na serveru; necommituje se.
- Když server neběží, kontrola ani e-mail nepřijdou – chybějící ranní e-mail je sám znamením.
