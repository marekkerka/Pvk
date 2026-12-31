# vypadlo.cz (pvk-alert) – výpadky vody, proudu a tepla v Česku

Neoficiální přehled havárií, poruch a plánovaných odstávek vody, elektřiny a tepla s upozorněním
do telefonu. Zadáte adresu a uvidíte, jestli je na ní výpadek, do kdy má trvat a kde je nejbližší
cisterna. Zdroje a jednotný model výpadků: [docs/zdroje.md](docs/zdroje.md); věci čekající na
rozhodnutí majitele: [docs/ke-schvaleni.md](docs/ke-schvaleni.md).

Živě: **[vypadlo.cz](https://vypadlo.cz)** (záloha: [pvk.hook.workers.dev](https://pvk.hook.workers.dev)).

Projekt vlastní a spravuje [@marekkerka](https://github.com/marekkerka); kód je pod licencí [AGPL-3.0](LICENSE).

> Nejde o službu Pražských vodovodů a kanalizací. Závazné jsou vždy
> informace PVK (pvk.cz, linka 840 111 112).

## Funkce

- **Mapa a hledání adresy** – probíhající a plánované výluky, cisterny, stav konkrétní adresy
- **Upozornění e-mailem** – jediný kanál pro nové odběry ([ADR 0028](docs/adr/0028-email-misto-web-push.md), zabezpečení
  [ADR 0027](docs/adr/0027-email-upozorneni.md)): double opt-in, Turnstile, šifrovaný e-mail, odhlášení odkazem v každé zprávě.
  Zprávy: začátek výpadku, posun konce, cisterna v okolí (do 1,5 km), plánovaná výluka, obnovení dodávky.
  Stávající odběry Web Push a ntfy server dál obsluhuje (VAPID: `VAPID_PUBLIC_KEY` ve `wrangler.jsonc`, secret `VAPID_PRIVATE_JWK`), nové nevznikají.
- **Celá ČR** – adresy z RÚIAN (vyhledávací služba ČÚZK), data PVK + všech vodáren na mapě Veolie;
  pro adresy bez dat web poctivě řekne, že je zatím nemáme. Poloha jen po klepnutí („Zjistit stav podle mé polohy“).
- **SEO** – aktuální havárie vložené přímo do HTML; stránky městských částí `/praha/<mc>/` (všech 22 obvodů
  + další, kde byla havárie) a čtvrtí `/praha/<mc>/<čtvrť>/` s živým titulkem, plánovanými výlukami a historií;
  trvalé stránky havárií `/udalost/<id>-<slug>` s časovou osou (po vyřešení zůstávají, bez omezení dodávky
  `noindex`); návod `/netece-voda-co-delat`; sitemap s pravdivým `lastmod`; JSON-LD (WebPage, BreadcrumbList,
  AdministrativeArea); IndexNow při nové havárii (`INDEXNOW_KEY`, klíč na `/<klíč>.txt`). `/oblast/*` → 301.
- **Všechny služby** – voda (PVK, Veolia, SčVK, Vodárna Plzeň, BVK, OVAK, SmVaK, VAS, KHP, VaK Vyškov, Přerov, Náchod, Rychnov, CHEVAK, VaK Nymburk, VS Chrudim, VHOS), elektřina (PREdistribuce, ČEZ Distribuce – větší obce v 10 krajích),
  teplo (Veolia Energie vč. PTAS, Plzeňská teplárenská, Teplárny Brno, EOP, THHK Hradec Králové, DISTEP Frýdek-Místek, Energetika Třinec, Jihlavské kotelny); registr zdrojů s rozvrhem
  v `src/sources.js`, jednotná evidence v D1 (`vypadky`), datový článek ke každému výpadku `/vypadek/<id>-<slug>`.
- **Přehledy** – `/odstavky-vody`, `/vypadky-proudu`, `/vypadky-tepla`, obce `/obce` a `/obec/<slug>` (i anglicky);
  návody `/netece-voda-co-delat`, `/nejde-proud-co-delat`, `/netopi-teplo-co-delat`.
- **Widget pro weby obcí** – `/widget/obec/<slug>` (iframe; jediná cesta bez `X-Frame-Options: DENY`).
- **Hlídané adresy** – víc adres s upozorněním na jednom zařízení, rychlé přepínání na kartě adresy;
  připomínka plánované odstávky večer předem.
- **Statistiky** – `/statistiky`: kde a kdy bývají výpadky (historie v D1, všechny služby)
- **Pro agenty** – MCP server na `/mcp`, rozcestník `/llms.txt` (hromadná data nerozdáváme, ADR 0023)
- **Měření** – `Server-Timing` hlavičky, `/api/health` (latence a stáří zdrojů, počty odběrů, poslední cron)

## Odkud jsou data

| Co | Zdroj | Jak |
|---|---|---|
| Dotčené adresy, polygony, časy výluk | WFS za [mapou havárií a výluk](https://mapy.veoliavoda.cz/udalosti/?branch=PVK), vrstva `ppu_pu_om` | GeoJSON, OGC filtr `zdroj = PVK` |
| Plánované výluky (obvod, čtvrť, datum, čas) | [pvk.cz/aktuality/planovane-vyluky](https://www.pvk.cz/aktuality/planovane-vyluky/), první strana | parsování HTML, cache 10 min |
| Havárie a cisterny | [pvk.cz/aktuality/havarie](https://www.pvk.cz/aktuality/havarie/) + detaily `show=supply` | parsování HTML |
| Adresy, souřadnice, našeptávač | WFS vrstva `c_adresa` (omezeno na `*, Praha`) | OGC `<Filter>` |

- WAF na mapy.veoliavoda.cz odmítá `CQL_FILTER`, standardní OGC `<Filter>` projde.
- `hId` v odkazech PVK se mění při každém přegenerování přehledu, havárie se párují podle adresy.
- Vrstvy `nzv_pvk` / `nzv_movo` (cisterny) ve WFS bývají prázdné, cisterny se berou z pvk.cz.

Zdroje se stahují nejvýš jednou za minutu na isolate (paměťová cache, do 3 min stáří
stale-while-revalidate). Cron každé 2 minuty stahuje čerstvá data a rozesílá upozornění.

## API a agenti

| Endpoint | Popis |
|---|---|
| `GET /api/status?adresa=Bellušova 50` | teče voda?, výpadek, plánované výluky, nejbližší cisterny |
| `GET /api/data?compact=1` | **jen pro vlastní web** (obnova mapy); jiným webům a skriptům 404 (ADR 0023) |
| `GET /api/search?q=…` | našeptávač adres v celé ČR (RÚIAN); s `&obce=1` i obce a části obcí (`typ`), jejich střed vrátí `/api/address?key=…` |
| `GET /api/health` | stav a latence zdrojů, odběry, poslední cron |
| `POST /mcp` | MCP (Streamable HTTP): `check_address`, `list_water_tankers`, `list_outages` |
| `/llms.txt`, `/openapi.json` | strojový popis |

Připojení MCP do Claude: *Nastavení → Konektory → Přidat vlastní konektor* s URL `https://<doména>/mcp`.

## Struktura

```
src/index.js      router, cron
src/data.js       sloučení zdrojů, měření, cache
src/wfs.js        WFS Veolie (výluky, adresy, geokódování)
src/pvk.js        parsování stránek PVK
src/notify.js     stav adresy, rozdíly → zprávy, ntfy
src/email.js      e-maily přes Resend
src/subscribe.js  přihlášení, potvrzení, odhlášení
src/seo.js        SSR, /oblast/*, sitemap, robots, JSON-LD
src/agents.js     llms.txt, OpenAPI, /api/status, MCP
public/           frontend (Leaflet self-hosted + OpenStreetMap)
test/             testy (node --test)
docs/zdroje.md    průzkum dalších zdrojů (ČEZ, PRE, plyn…)
```

## Vývoj

Pokyny pro vývojáře a AI agenty: [AGENTS.md](AGENTS.md) · plán: [docs/plan.md](docs/plan.md) · rozhodnutí (ADR): [docs/adr/](docs/adr/README.md)

```sh
npm install
npm test
npm run dev                                     # http://localhost:8787
curl "localhost:8787/__scheduled?cron=*/2+*+*+*+*"   # ruční spuštění cronu (wrangler dev --test-scheduled)
```

## Nasazení na Cloudflare Workers

1. **Workers & Pages → Create → Import a repository**, vybrat `marekkerka/pvk`, deploy příkaz `npx wrangler deploy`.
   Worker se jmenuje `pvk` (musí odpovídat názvu v dashboardu) → `https://pvk.<subdomain>.workers.dev`.
2. KV namespace `pvk-cisterny` (binding `KV`) už existuje a je v `wrangler.jsonc`. Cron běží každé 2 minuty;
   bez potvrzených odběratelů jen jednou za hodinu (zdroje zbytečně nezatěžujeme).
3. Doména `vypadlo.cz` (+ `www` → přesměrování) je custom domain Workeru. Proměnná `CANONICAL_ORIGIN`
   ve `wrangler.jsonc` určuje adresu v canonical, sitemapě a odkazech v e-mailech; stránky na `*.workers.dev`
   na ni přesměrují (API a `/mcp` ne).
4. `SUBSCRIBE_LIMITER` (Workers Rate Limiting, 5 přihlášení/min z jedné IP) chrání denní limit zápisů do KV.
5. D1 databáze `vypadlo` (binding `DB`): historie havárií a výluk pro `/statistiky` a poslední stav dat jako
   záloha (když zdroj nejde, web ukáže poslední známá data). Schéma je v `migrations/`, nová migrace:
   `npx wrangler d1 migrations apply vypadlo --remote`. Lokálně: `--local`.

### Jak tečou data

Zdroje stahuje **jen cron** (každé 2 minuty; vodárny mimo PVK každých 6 minut – ~1,5 MB dat) a ukládá
výsledek do D1 (`snapshot`). Web, API i MCP čtou jen tento stav (cache 30 s), takže návštěvy jsou rychlé
a nestojí procesor; živě se stahuje, jen když stav chybí nebo je starší než 15 minut.

### Statistiky

Cron každé 2 minuty ukládá havárie z pvk.cz (jedna řádka = jedna epizoda; zmizí-li adresa na víc než
6 hodin, další výskyt je nová havárie) a výluky z WFS. Zápisy jen při změně nebo jednou za 10 minut
(free plán D1: 100 000 zapsaných řádků denně). `/statistiky` a `/api/stats?dni=7|30|90|365|3650`
ukazují počty podle městských částí, částí obce a ulic, mapu, denní dobu a dny v týdnu.

### E-mailová upozornění

Odesílá Cloudflare Email Service (binding `EMAIL`, Workers Paid; `MAIL_FROM` a `MAIL_REPLY_TO` ve `wrangler.jsonc`).
Secrety: `EMAIL_ENC_KEY`, `EMAIL_HASH_KEY`, `UNSUB_KEY` (záloha v 1Passwordu vlastníka, viz AGENTS.md), `TURNSTILE_SECRET`.
Volitelně beta: secret `EMAIL_ALLOW` (povolené adresy, web pak e-mail nenabízí). Záložně Resend (`RESEND_API_KEY`). Viz ADR 0027.

Úřední desky: naskenovaná oznámení (PDF bez textu) čte SubQ Savant – secret `SUBQ_API_KEY`, volitelně proměnná `SUBQ_MODEL` (výchozí `subq-savant-1.4`). Viz ADR 0031.

### Měření návštěvnosti a rychlosti (volitelné)

Cloudflare **Web Analytics** (bez cookies, včetně Core Web Vitals, ADR 0021): site v režimu „Enable with JS
Snippet installation“ (ne „excluding EU“ – to by Čechy neměřilo), veřejný token je ve `wrangler.jsonc`
(`CF_BEACON_TOKEN`). Logy a doby odpovědí jsou ve Workers Logs (observability je zapnutá).

### Výchozí měření (lokálně, Lighthouse mobil, 29. 11. 2026)

| Metrika | Hodnota |
|---|---|
| Performance / SEO / Accessibility / Best practices | 86 / 100 / 100 / 96 |
| TTFB (data v cache) | 20–340 ms |
| First Contentful Paint | 1,1 s |
| Largest Contentful Paint | 4,0 s (dlaždice OpenStreetMap) |
| Total Blocking Time / CLS | 110 ms / 0 |
| Stažení zdrojů (studená cache) | WFS ~1,4 s, pvk.cz ~1,6 s |

## Licence

Zdrojový kód je svobodný software pod licencí **GNU Affero General Public License v3.0 nebo novější**
([LICENSE](LICENSE), SPDX `AGPL-3.0-or-later`): smíte ho používat, upravovat a šířit; kdo upravenou verzi
provozuje jako službu pro ostatní (web, API), musí jim zpřístupnit i její zdrojový kód.

Licence se týká jen kódu v tomto repozitáři. **Data o výpadcích** pocházejí od provozovatelů (vodárny,
distributoři, teplárny, úřední desky) a řídí se jejich podmínkami – vypadlo.cz je nabízí jen na webu a přes
MCP ([ADR 0023](docs/adr/0023-data-jen-pro-web-a-mcp.md)). Knihovny třetích stran (Leaflet, písmo Plus Jakarta
Sans) mají vlastní licence. Viz [ADR 0032](docs/adr/0032-licence-agpl.md).
