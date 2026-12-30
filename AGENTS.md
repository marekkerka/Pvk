# AGENTS.md – pokyny pro AI agenty (a lidi) pracující na vypadlo.cz

Tento soubor čte každý agent (Claude Code, Codex, Cursor, Copilot…) **před začátkem práce**.
`CLAUDE.md` ho jen importuje. Když něco z tohoto souboru přestane platit, oprav ho ve stejném commitu.

## Projekt v jedné větě

vypadlo.cz je neoficiální přehled výpadků vody, elektřiny a tepla v Česku: Cloudflare Worker každé
2 minuty stáhne veřejná data provozovatelů, sjednotí je, uloží do D1 a ukáže na webu (mapa, karta
adresy, stránky obcí, články), posílá upozornění (Web Push, ntfy) a nabízí API a MCP pro agenty.

## Než začneš

1. `git pull --rebase origin main` – na repu může pracovat víc agentů najednou.
   **4. 12. 2026 byla přepsána historie** (autor starších commitů → osobní účet vlastníka, obsah beze změny).
   Klon z doby před tím: ulož si rozdělanou práci a pak `git fetch origin && git reset --hard origin/main`
   (ne `pull --rebase` – přehrál by staré commity znovu).
2. Přečti [docs/plan.md](docs/plan.md) (co je rozpracované a co je na řadě) a
   [docs/adr/](docs/adr/README.md) (proč je to postavené takhle). Rozhodnutí v ADR neměň potichu –
   napiš nový ADR, který ho nahradí.
3. Úkol, na kterém začínáš, si v `docs/plan.md` označ `[~] … (agent/relace, datum)` a pushni, ať ho
   nedělá někdo další. Po dokončení `[x]` a přesun do „Hotovo“.

## Pravidla (nepřekračovat)

- **Commituj a pushuj rovnou do `main`, žádné větve.** Push = automatický deploy (Workers Builds).
- Před pushem: `npm test` musí projít; u změn `wrangler.jsonc` i `npx wrangler deploy --dry-run`.
- Malé commity s českou zprávou „Oblast: co a proč“. Po pushi ověř produkci (`/api/health`, logy).
- Commity za vlastníka podepisuj jeho **osobním** účtem GitHub `marekkerka`
  (`Marek Keřka <748956+marekkerka@users.noreply.github.com>`), nikdy pracovním účtem ani pracovním e-mailem.
- Hromadné úpravy skriptem (`str.replace` bez počtu, `sed`) kontroluj na **všechny výskyty** – 30. 11. tak
  řádek z cronu omylem skončil i v obsluze webu a web vracel 500. Kouřový test `test/smoke.test.js` to teď hlídá.
- **Jen veřejná data.** Neobcházet WAF, captchu, přihlášení ani blokace; nepoužívat neveřejná API
  aplikací bez souhlasu vlastníka (viz [ADR 0002](docs/adr/0002-jen-verejna-data.md)).
  User-Agent `vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)`, dotazovat se střídmě.
- **Žádné osobní údaje ze zdrojů** – jména a telefony zhotovitelů, podpisy pracovníků, jména v
  poznámkách se neukládají ani nezobrazují ([ADR 0003](docs/adr/0003-zadne-osobni-udaje.md)).
- Tajné klíče (`VAPID_PRIVATE_JWK`, `EMAIL_ENC_KEY`, `TURNSTILE_SECRET`, `AGSI_API_KEY`…) jsou jen v secretech Workeru, nikdy je nevypisuj
  ani necommituj. `.dev.vars` je v `.gitignore`. Záloha klíčů e-mailových odběrů (`EMAIL_ENC_KEY`, `EMAIL_HASH_KEY`,
  `UNSUB_KEY`) je v 1Passwordu vlastníka: **osobní účet (my.1password.eu), trezor `Private`, položka
  „vypadlo.cz – klíče e-mailových odběrů (Cloudflare Worker pvk)“** – viz [ADR 0027](docs/adr/0027-email-upozorneni.md).
- Nová D1 migrace → `migrations/NNNN_nazev.sql` a **aplikovat na produkci před pushem kódu**, který ji
  potřebuje (`npx wrangler d1 migrations apply vypadlo --remote` nebo přes Cloudflare API).
- Od 3. 12. **Workers Paid** (5 USD/měs., vlastník nastavil strop doplatku 1 USD): kód dál drží úsporné limity
  free plánu (D1 zápisy, požadavky ven, CPU cronu – [ADR 0001](docs/adr/0001-cloudflare-free-plan.md)), aby se
  nedoplácelo; e-maily: 3 000/měsíc v ceně (ADR 0027).
- Texty webu česky (anglická verze pod `/en/`), SEO je priorita ([ADR 0010](docs/adr/0010-seo-server-render.md)).
- Co potřebuje souhlas vlastníka (peníze, nové účty, neveřejná data, právní riziko), nedělej –
  zapiš do [docs/ke-schvaleni.md](docs/ke-schvaleni.md) a pokračuj jinde.

## Cloudflare

Worker `pvk`, účet `34276421d349f29e8d1de60554a68214`, zóna `vypadlo.cz` (`9dc8fa6fab0456e34f0cc6056cfa7f8b`),
KV `pvk-cisterny`, D1 `vypadlo` (`19c2f164-018c-415b-9db5-e83e1d7bead1`), cron `*/2 * * * *`.
Logy: Workers Observability (telemetry query API), každý běh cronu loguje řádek `cron {…}`
(čas, `skipped`, `zmena` = které části otisku dat se změnily, `history`, `outages`).

## Mapa kódu

| Soubor | Co dělá |
|---|---|
| `src/index.js` | routy (web, API, stránky), `scheduled` (cron), otisk dat `notifyFingerprint` |
| `src/data.js` | `buildData` – PVK havárie + mapa Veolie + registr zdrojů → jeden objekt dat |
| `src/pvk.js`, `src/wfs.js` | PVK (havárie, cisterny, plánované výluky), mapa Veolie (WFS) |
| `src/sources.js` | **registr dalších zdrojů** `SOURCES` (BVK, OVAK, VAS, SmVaK, teplárny, PRE…), parsery, geokódování |
| `src/ruian.js` | RÚIAN: našeptávač adres, souřadnice, geokódování textu |
| `src/outages.js` | jednotný model `Outage` ([ADR 0005](docs/adr/0005-jednotny-model-outage.md)), zápis do D1 `vypadky` |
| `src/history.js` | historie havárií a výluk, snapshot posledních dat, statistiky |
| `src/notify.js`, `src/subscribe.js`, `src/webpush.js` | upozornění: rozdíly stavů, odběry, Web Push |
| `public/match.js` | **párování adresy s výpadkem** a převod události mapy Veolie na `Outage` – jediná implementace pro server i prohlížeč (ADR 0049); při změně zvyš `?v=` v importu v `public/app.js` |
| `public/karty.js` | **zobrazovací logika karet výpadků** (popisky, čas, vzdálenost, řazení, překlad typů cisteren; bez DOM, jazyk a čas přes parametry) – testy `test/karty.test.js`; při změně zvyš `?v=` v importu v `public/app.js` |
| `src/source-state.js` | jeden klíč a stav zdroje (kód mapy Veolie / poskytovatel / klíč registru), ADR 0049 |
| `src/articles.js` | datové články ke každému výpadku (`/vypadek/…`) |
| `src/rady.js`, `src/rady/*.js` | rady a vysvětlení v sekci Články (`/clanky/…`, `/en/articles/…`), rozvrh postupného zveřejnění ([ADR 0033](docs/adr/0033-rady-postupne-zverejneni.md)) |
| `src/towns.js`, `src/pages.js`, `src/guides.js`, `src/sources-page.js`, `src/stats-page.js` | SEO stránky |
| `src/seo.js`, `src/shell.js`, `src/icons.js`, `src/i18n.js` | HTML úvodní stránky, hlavička/patička, překlady |
| `src/agents.js` | MCP server, `llms.txt`, objevení pro agenty (`/.well-known/api-catalog`, MCP Server Card, hlavička `Link`) |
| `public/app.js`, `public/index.html`, `public/style.css` | klient (mapa Leaflet, karta adresy, seznamy) |
| `test/*.test.js` | `node:test`; `test/d1.js` = D1 v paměti nad `node:sqlite` |

Podrobnosti o zdrojích a modelu: [docs/zdroje.md](docs/zdroje.md). Funkce a API: [README.md](README.md).

## Jak přidat nový zdroj

1. Ověř, že data jsou veřejná a smí se strojově číst (robots, podmínky). Jinak → `ke-schvaleni.md`.
2. Parser v `src/sources.js` vrací pole `Outage` (uid, provider, src, utility, kind, status, place,
   obec, streets/addresses, start, endEst…). Žádné osobní údaje.
3. Záznam do `SOURCES` (`key`, `name`, `nameEn`, `utility`, `providers`, `every`, `offset`, `load`, `url`).
   Rozvrh volit tak, aby se zdroje nesešly v jednom běhu (limit 50 požadavků a CPU).
4. Test s uloženým vzorkem HTML/JSON v `test/sources.test.js`.
5. Doplnit provozovatele do `PROVIDER` (`src/articles.js`), `WHO` (`src/notify.js`), texty pokrytí
   (`public/index.html`, `src/seo.js`), `docs/zdroje.md` a `docs/plan.md`.
6. Po nasazení zkontrolovat `/zdroje` a `/api/health`, porovnat pár položek s originálem.

## Dokumentace a rozhodnutí

- [docs/plan.md](docs/plan.md) – plán, rozpracované úkoly, backlog. **Udržuj aktuální.**
- [docs/adr/](docs/adr/README.md) – Architecture Decision Records. Každé netriviální rozhodnutí
  (nová služba/závislost, změna datového modelu, kompromis kvůli limitům, pravidlo pro data) =
  nový ADR ve stejném commitu jako kód.
- [docs/ke-schvaleni.md](docs/ke-schvaleni.md) – co čeká na rozhodnutí vlastníka.
- [docs/prehled-prace.md](docs/prehled-prace.md) – deník větších bloků práce (pro vlastníka).
