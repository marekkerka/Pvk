# Architecture Decision Records (ADR)

Krátké záznamy o důležitých rozhodnutích: **co jsme rozhodli, proč a co z toho plyne**. Slouží lidem
i AI agentům, aby nepřepisovali věci, které mají dobrý důvod, a aby znali kompromisy (hlavně limity
free plánu Cloudflare a pravidla pro data).

## Kdy psát ADR

- nová služba, závislost nebo placený plán; změna datového modelu nebo D1 schématu;
- pravidlo pro data (co smíme stahovat, co neukládáme);
- kompromis kvůli výkonu nebo limitům; cokoli, co by další agent mohl „opravit“ špatně.

Drobné opravy a nové zdroje podle existujícího postupu ADR nepotřebují.

## Jak

1. Zkopíruj [0000-sablona.md](0000-sablona.md) jako `NNNN-kratky-nazev.md` (další volné číslo).
2. Vyplň, stav `Navrženo` (čeká na vlastníka) nebo `Přijato`. ADR commitni **se stejným commitem jako kód**.
3. Přidej řádek do tabulky níže.
4. Přijatý ADR se už nepřepisuje. Když se rozhodnutí změní, napiš nový ADR se stavem `Přijato` a u
   starého změň stav na `Nahrazeno NNNN` (jediná povolená úprava).

Formát je zjednodušený [MADR](https://adr.github.io/madr/): kontext → rozhodnutí → důsledky → zvážené možnosti.

## Seznam

| # | Rozhodnutí | Stav |
|---|---|---|
| [0001](0001-cloudflare-free-plan.md) | Běh na Cloudflare Workers (free plán), D1 + KV | Přijato |
| [0002](0002-jen-verejna-data.md) | Jen veřejná data, žádné obcházení ochran ani neveřejná API bez souhlasu | Přijato |
| [0003](0003-zadne-osobni-udaje.md) | Osobní údaje ze zdrojů neukládáme ani nezobrazujeme | Přijato |
| [0004](0004-registr-zdroju.md) | Registr zdrojů s vlastním rozvrhem a převzetím ze snapshotu | Přijato |
| [0005](0005-jednotny-model-outage.md) | Jednotný model výpadku `Outage` pro všechny služby | Přijato |
| [0006](0006-parovani-adres.md) | Párování adres po úrovních přesnosti, „přibližně“ u zdrojů bez čísel | Přijato, doplňuje 0014 (obec) |
| [0007](0007-web-push-a-baseline.md) | Upozornění přes Web Push/ntfy, bez zprávy hned po přihlášení | Přijato, kanály upravuje 0015 |
| [0008](0008-otisk-dat-cron.md) | Otisk dat: cron přeskočí práci, když se data nezměnila | Přijato |
| [0009](0009-main-bez-vetvi.md) | Práce přímo v `main`, push = nasazení | Přijato |
| [0010](0010-seo-server-render.md) | SEO: stránky renderované na serveru, CZ + EN, IndexNow | Přijato |
| [0011](0011-geokodovani-ruian.md) | Geokódování přes RÚIAN s rozpočtem na běh | Přijato |
| [0012](0012-cez-bezstavy.md) | ČEZ Distribuce přes widget bezstavy.cz (střídmě) | Přijato |
| [0013](0013-cez-okno-a-obmena.md) | ČEZ: obměna obcí, okno 72 h, úsporné adresy, dohledání po výběru adresy | Přijato |
| [0014](0014-spolehlive-upozorneni.md) | Spolehlivé upozornění: stabilní klíče výluk, rozpočet požadavků a odklad, výpadek dílčího zdroje, ČEZ u hlídaných obcí, výpadky celé obce | Přijato |
| [0015](0015-jen-web-push.md) | Web nabízí jen Web Push (ntfy ne – vyžaduje aplikaci) | Nahrazeno 0028 |
| [0016](0016-havarie-pvk-bez-mapy.md) | Havárie PVK bez události na mapě Veolie: náhradní událost ze seznamu dotčených adres | Přijato |
| [0017](0017-analytika-gtm-bez-cookies.md) | Analytika: GA4 bez cookies (`client_storage: none`), bez cookie lišty, události bez osobních údajů | Nahrazeno 0021 |
| [0018](0018-workers-ai-texty.md) | Texty z Workers AI (Gemma 4, bezplatná kvóta) jen z podkladů, s kontrolou čísel, samostatný cron | Přijato |
| [0019](0019-ai-cteni-popisu.md) | Čtení popisů výpadků Mistral Small 3.1 – ulice z textu, ověřené proti zdroji, AI cron | Přijato (rozšířeno 0030) |
| [0020](0020-openrouter-texty.md) | Volitelně placený model pro redakční texty přes OpenRouter (secret + `TEXT_MODEL`), záloha Gemma a šablona | Navrženo |
| [0021](0021-cloudflare-web-analytics.md) | Měření návštěvnosti: Cloudflare Web Analytics (bez cookies) místo GA4, které bez souhlasu neukazovalo data | Přijato |
| [0022](0022-licence-dat-cc-by.md) | Licence dat CC BY 4.0 (naše zpracování; údaje od provozovatelů viz /zdroje) | Nahrazeno 0023 |
| [0023](0023-data-jen-pro-web-a-mcp.md) | Data jen pro vlastní web a MCP: `/api/data` jen ze stránek webu, bez Dataset, bez licence, `llms.txt` jako rozcestník | Přijato |
| [0024](0024-cez-vsechny-obce.md) | ČEZ: všechny obce území (4 104 + 152 ORP), 8 obcí navíc na běh, kolo ~17 h | Přijato |
| [0025](0025-bezstavy-api-povoleno.md) | API bezstavy.cz smíme číst celé (cesty bez captchy, přihlášení a klíče); poruchy ČEZ jsou za reCAPTCHA – neobcházíme, `cezd/api/outages` hlídá sonda | Přijato |
| [0026](0026-uredni-desky.md) | Úřední desky obcí (OFN, NKOD) jako zdroj oznámení EG.D a ČEZ – PDF přes toMarkdown, parser šablon | Přijato |
| [0027](0027-email-upozorneni.md) | Upozornění e-mailem: šifrovaný e-mail + slepý index, tokeny jako hash, double opt-in bez prozrazení odběru, Turnstile, SPF/DKIM/DMARC, odhlášení jedním klikem; doporučen Cloudflare Email Service (Workers Paid) | Přijato |
| [0028](0028-email-misto-web-push.md) | Web nabízí jen upozornění e-mailem; Web Push skrytý (stávající odběry dál fungují) | Přijato |
| [0029](0029-ai-agenti-content-signals.md) | Content Signals `ai-train=no` (vyhledávání a odpovědi AI ano); API katalog, MCP Server Card a hlavička `Link` vedou agenty na MCP | Přijato |
| [0030](0030-ai-doplnuje-ulice.md) | Model čte i popisy, kde pravidla ulice našla; ulice se sjednotí, typ od modelu jen bez ulic z pravidel; nové regexy na volný text už ne | Přijato |
| [0031](0031-skeny-subq-savant.md) | Naskenovaná oznámení z desek (PDF bez textu) čte SubQ Savant – PDF přímo, kontrola bez textu (číslo, datum a obec z titulku), klíč `SUBQ_API_KEY` | Přijato |
| [0032](0032-licence-agpl.md) | Licence kódu AGPL-3.0-or-later (síťová služba – upravené verze musí zveřejnit kód); data se řídí ADR 0023 | Přijato |
| [0033](0033-rady-postupne-zverejneni.md) | Rady a vysvětlení (CZ + EN) v sekci Články, zveřejňované postupně podle rozvrhu s pravdivým datem (ne zpětně) | Přijato |
| [0034](0034-viceleta-udalost-neni-vypadek.md) | Událost mapy Veolie se začátkem i koncem víc než 90 dní od dneška (Příbram 2025–2028) se nezobrazuje – není to výpadek | Přijato |
| [0035](0035-zasobniky-plynu-gie-agsi.md) | Naplnění zásobníků plynu v ČR z GIE AGSI+ (klíč `AGSI_API_KEY`) jako karta ve Statistikách jen v topné sezóně, vždy se zdrojem | Přijato |
| [0036](0036-vystrahy-chmu.md) | Výstrahy ČHMÚ (CAP) v kartě adresy a na stránce obce, když platí pro jejich kraj; stahování v AI cronu jen nového souboru | Přijato |
| [0037](0037-ceny-elektriny-ote.md) | Hodinové ceny elektřiny z denního trhu OTE jako karta „Kdy zítra nejlevněji“ ve Statistikách, se zdrojem | Přijato |
| [0038](0038-vzhled-mapa-a-karta.md) | Nový vzhled „mapa a karta“: Atkinson Hyperlegible, paleta podle mapy, úvodní stránka mapa + vysouvací karta / panel vlevo | Přijato |
| [0039](0039-elektrina-v-cesku-entsoe.md) | Elektřina v Česku teď (`/elektrina`): spotřeba, výroba podle zdrojů a toky přes hranice z ENTSO-E (secret `ENTSOE_TOKEN`), AI cron po 30 min | Přijato |
| [0040](0040-relay-z-vlastniho-serveru.md) | Stránky nedostupné z IP adres Cloudflare (CHEVAK, PPD) stahuje vlastní server vlastníka a posílá je na `/api/relay` (secret `RELAY_TOKEN`) | Přijato |
| [0041](0041-denni-kontrola-a-zprava-e-mailem.md) | Denní kontrola projektu agentem na serveru vlastníka; zprávu posílá na `/api/kontrola` (secret `KONTROLA_TOKEN`) a Worker ji odešle e-mailem na `MAIL_REPLY_TO` | Přijato |
| [0042](0042-html-uredni-desky-pilot.md) | Pilot: 400 HTML úředních desek obcí bez otevřených dat (EG.D území), oznámení podle textu odkazu bez LLM, 10 desek na běh | Přijato |
| [0043](0043-neverejna-stranka-stavu-desek.md) | Neveřejná stránka `/desky-stav` pro vlastníka (Cloudflare Access + ověření JWT ve Workeru, jinak 404): stav stažení desek a co jsme z oznámení vytáhli | Přijato |
| [0044](0044-hlidac-zdroju-jednou-za-tyden.md) | Hlídač zdrojů: e-mail o témže zdroji nejvýš jednou za 7 dní, i když mezitím krátce naběhne (trvající problémy hlásí denní kontrola) | Přijato |
| [0045](0045-otevrena-data-desek-a-robots.md) | Exporty otevřených dat úředních desek (OFN) čteme i při zákazu v robots.txt; HTML desky a weby robots.txt dodržují | Přijato |
| [0046](0046-zakladni-funkce-bez-cekani-na-dodavatele.md) | Základní funkce webu (adresa, poloha, výpadky) nečekají na dodavatele: jistič mapy Veolie, souběžná poloha, párování podle čísla domu, hodinový test rychlosti | Přijato |
| [0047](0047-adresa-nezavisla-na-dodavatelich.md) | Adresa je nezávislá na dodavatelích dat: hledání, výběr i poloha jen z RÚIAN (kód adresního místa), párování se zdroji až při porovnání | Přijato |
| [0048](0048-casova-osa-bez-sumu-zdroju.md) | Časová osa výpadku bez šumu zdrojů (krátké návraty, kolísání konce, opakované sloučení) a recyklované uid po 3 dnech = nový výpadek | Přijato |
| [0049](0049-zdroje-rovnocenne.md) | Zdroje dat jsou rovnocenné: jeden klíč a stav zdroje, snapshot v každém běhu, nenačtená vodárna mapy převezme minulá data, upozornění, API a zdraví webu po zdrojích | Přijato |
| [0050](0050-titulky-bez-okamziteho-stavu.md) | Titulky a popisky stránek míst bez okamžitého stavu (Google je ukazuje z poslední návštěvy), slovy z vyhledávání | Přijato |
| [0051](0051-proud-a-teplo-podle-mestskych-casti.md) | Stránky proudu a tepla podle městských částí Prahy, čtvrti podle správního i starého obvodu | Přijato |
| [0052](0052-cevak-oznameni-obci.md) | ČEVAK: oznámení ze záhlaví stránek obcí – jen začátek stránky, obce se střídají podle hlídaných adres a velikosti | Přijato |
