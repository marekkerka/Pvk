# Vyhodnocení modelů Workers AI pro čtení oznámení vodáren (30. 11. 2026)

Úloha: z volného textu oznámení (článek, popis výpadku) vytáhnout JSON
`{typ, obce, ulice, cisla, od, do, nahradni}`. Sada 17 skutečných textů z 8 vodáren
(Pardubice, Havlíčkův Brod, Břeclav, CHEVAK, VAS, SmVaK, Přerov, Náchod) s ručně ověřenou správnou
odpovědí: `test/fixtures/ai-extract-eval.json`. Hodnotí se 7 polí na text (přesná shoda; seznamy
jako množiny bez ohledu na velikost písmen).

## Výsledky (Workers Free plán, teplota 0, `response_format: json_object`)

| Model | Přesnost polí | Texty bez chyby | Neurony / text | Závažné chyby |
|---|---|---|---|---|
| **Mistral Small 3.1 24B** (`@cf/mistralai/mistral-small-3.1-24b-instruct`) | 98,3 % → **100 %** po úpravě zadání (2 běhy) | 16/17 → **17/17** | ~21 | žádné |
| Qwen 3.8 27B | 96,6 % | 14/17 | ~57 | – |
| Gemma 4 26B (bez reasoning) | 95 % → 97,5 % po úpravě | 13/17 → 14/17 | ~7 | „Sladovní ulici“ → „Sladovna“ (opraveno zadáním); „montážní práce, nižší tlak“ jako plánovaná odstávka |
| gpt-oss-120b (reasoning low) | 95,8 % | 13/17 | ~29 | vynechaná čísla domů; část obce jako obec |
| Llama 3.3 70B fp8 | 95 % | 12/17 | ~29 | „Karla IV“ → „Karlova“ |
| GLM 4.7 Flash (bez reasoning) | 82,4 % | 3/17 | ~6 | názvy nepřevádí do 1. pádu („Pardubicích“, „Znojmě“), vymyšlená cisterna, „nižší tlak“ jako odstávka |
| GLM 5.3 Flash | – | – | – | Cloudflare model vyřadil 20. 11. 2026; mimo Cloudflare viz níže |
| GLM 5.3 | – | – | – | jen placený plán Workers |
| DeepSeek V4.1 Flash | – | – | – | jen placený plán Workers |
| EuroLLM 9B | – | – | – | chyba konfigurace na straně Cloudflare |
| Clairic Flash | – | – | – | jiné API (`model`, `fields`), netestováno |

### Mimo Cloudflare (1. 12. 2026, stejná sada a zadání)

| Model / poskytovatel | Přesnost polí | Texty bez chyby | Latence (medián) | Poznámka |
|---|---|---|---|---|
| GLM 5.3 Flash – bezplatný endpoint NVIDIA (`z-ai/glm-5.3-flash`) | 97,5 % | 14/17 | **79 s** | reasoning nejde vypnout (`enable_thinking`, `thinking`, `reasoning_effort` ignoruje, ~410 reasoning tokenů na text); chyby jen hraniční: „Karla IV.“ s tečkou (text bez tečky), u Přerova „žádá o zajištění zásoby“ → `nahradni: false` místo null |
| GLM 5.3 Flash – OrcaRouter free | – | – | – | bez volné kapacity, žádná odpověď |

Kvalitou je GLM 5.3 Flash srovnatelný (chyby by z velké části prošly ověřením), ale proti Mistralu
ve Workers AI nic nepřináší: externí služba s klíčem a limity bez záruky, ~80 s na text, data z oznámení
by odcházela mimo Cloudflare. **Zůstává Mistral Small 3.1.**

Úprava zadání, která pomohla všem: „Údaj jen v měsících (např. ‚od října do prosince‘) není termín → null.“

## Závěr

- Na čtení oznámení **stačí Mistral Small 3.1** (100 % na sadě, ~21 neuronů → ~400 textů denně
  v bezplatné kvótě 10 000 neuronů, sdílené s úvody přehledů).
- Sada je malá a zadání bylo laděno na ní – v provozu proto každou hodnotu ověřujeme proti zdroji
  (ulice a čísla musí být v textu, časy musí jít rozparsovat) a AI výsledek jen **doplňuje** pravidla,
  nenahrazuje je.
- Při změně modelu nebo zadání sadu znovu spustit a výsledek zapsat sem.

## Psaní českých textů přes OpenRouter (1. 12. 2026)

Dočasný testovací klíč vlastníka (limit 50 USD, 7 dní). Dvě úlohy z reálných dat: úvod týdenního přehledu
(týden 48) a krátký článek „plánované odstávky vody v prosinci“ (40 odstávek, kraje, provozovatelé, příklady).
Stejné systémové zadání jako v provozu, teplota 0,3, kontrola čísel `validateAiText`, češtinu hodnotil Claude Code.

| Model | Čísla | Čeština a styl | Cena článku | Čas |
|---|---|---|---|---|
| **Claude Sonnet 5.5** | ✔ | nejlepší – přirozený zpravodajský text, správné pády („ve Frenštátu“, „v Ostravě – Polance“), „osmkrát“ | ~0,010 USD | 6 s |
| Claude Haiku 5.5 | ✔ | dobrá; drobnosti („v Ostravě – Polanka nad Odrou“, „nejdelším výpadkem byl Šenov“) | ~0,001 USD | 9 s |
| GPT-5.6 Luna | ✔ | dobrá; přidává nepodložené („nejméně 40“, „na začátek prosince“) | ~0,001 USD | 11 s |
| Gemini 3.8 Flash | ✔ | dobrá; „ve Frenštátě“, „8. prosinec se 7 případy“ | ~0,003 USD | 5 s |
| DeepSeek V4.1 Flash | ✔ | správně, ale suché, výčtové | ~0,003 USD | 5 s |
| GLM 5.3 | ✔ | plynulé, ale **vložené čínské znaky** („s开始“) – nově odmítá `validateAiText` | ~0,004 USD | 3 s |
| Mistral Large 4 | ✘ | vyčerpal 4 000 tokenů bez textu | – | 28–113 s |
| Qwen 3.8 Flash | – | 429 (limit u poskytovatele) | – | – |

Závěr: na redakční texty (přehledy, články) je nejlepší **Claude Sonnet 5.5** – i při 30 článcích měsíčně
jde o desítky centů. Levná varianta Claude Haiku 5.5. Čtení ulic zůstává na bezplatném Mistralu ve Workers AI.
Do provozu jen s trvalým klíčem (secret Workeru) a stropem útraty – viz ke-schvaleni #3.

Opakovaný test (3 běhy × 3 úlohy, + článek o 146 odstávkách elektřiny): Sonnet 5.5 9/9 a Haiku 5.5 9/9 prošlo
kontrolou čísel; Sonnet ~0,0075 USD za text, Haiku ~0,001 USD. Sonnet občas zopakuje údaj (EG.D dvakrát).
Celý test stál ~0,13 USD.


## SubQ Savant 1.4 (4. 12. 2026)

Testovací klíč vlastníka (api.subq.ai, OpenAI-kompatibilní, jen `temperature: 1`, uvažování nejde vypnout;
`subq-snap-*` chat nepodporuje). Stejné zadání a kontroly jako v provozu.

| Úloha | Výsledek | Čas | Pozn. |
|---|---|---|---|
| Ulice z popisů vody (17 textů, `EXTRACT_SYSTEM`) | 16/17 bez chyby, přesnost 0,992 – stejně ve 3 bězích | medián 2 s | jediný „rozdíl“: Tovačov bez Anníně – Annín je část Tovačova, model tedy správně |
| Oznámení z úředních desek (5 vzorků, `NOTICE_SYSTEM` + `validateNotice`) | 4/5 napoprvé; Vimperk napoprvé bez odpovědi (uvažování vyčerpalo 6 000 tokenů), znovu 15/15 adres | 2–56 s | 1× „č. p. 0“ navíc (Třeboň); celá část obce bez čísel neprojde validací (omezení `validateNotice`, ne modelu) |

Podle dokumentace (`docs.subq.ai/endpoints/chat-completions-api`): `reasoning_effort` low/high (výchozí)/max,
doporučeno `max_tokens` > 16 000, strukturovaný výstup přes JSON Schema, PDF jde poslat přímo jako soubor. Opakovaný test
4. 12.: **`low` je horší a ne rychlejší** (voda 14–16/17, medián 5–6 s; Vimperk – prohozená obec a část obce),
**`high` desky 42/45 adres** (zbytek: evidenční čísla, která zadání vynechává, a „č. p. 0“ – nově odmítá `validateNotice`).
Služba (preview) vrátila 3× z ~20 volání 502 „temporarily unavailable“ – nutný záložní model (v kódu je Mistral).

Uvažování kolísá 2 700–14 000 tokenů na oznámení (~0,001–0,007 USD); do provozu by chtělo `max_tokens` ≥ 16 000
a časový limit ~90 s. Kvalitou na úrovni Mistral Small 3.1 (17/17) a lepší než GLM 5.3 Flash (14/17).

### Naskenovaná oznámení z desek – SubQ Savant vs. Mistral (4. 12. 2026)

10 PDF z D1 `desky` s poznámkou „prázdný text (sken?)“ (Zlín 3×, Boskovice 2×, Přeštice, Mariánské Hory, Žatec,
Praha 11, Karlovy Vary). Dnes z nich nemáme nic: `toMarkdown` vrátí prázdný text, takže **Mistral dostane prázdný
vstup – 0/10**. (Mistral Small 3.1 umí obrázky, test se stránkami jako obrázky by ale potřeboval klíč k Workers AI
v shellu nebo testovací endpoint ve Workeru.) Savant dostal PDF přímo jako soubor (`type: "file"`), zadání `NOTICE_SYSTEM`.

| | Savant 1.4 |
|---|---|
| Přečteno | 10/10, 4–37 s, ~1,3–4,6 tis. tokenů vstup, 0,4–7,6 tis. výstup (≤ 0,004 USD/PDF) |
| Ověřeno ručně proti skenu (7 PDF) | čísla odstávek, termíny, ulice a čísla domů správně – i 4stránkový seznam Boskovic |
| Chyby | diakritika v názvech částí/ulic („Prstné“/„Prístné“ místo Prštné, „Stojanovo námeští“); č. p./č. o. ve dvou seznamech (párování 859/7 se ztratí) |
| Osobní údaje | jméno a telefon zhotovitele (PRE, Praha 11) model nevrátil |

Do provozu by bylo potřeba: ověření bez textu (`validateNotice` dnes kontroluje vše proti textu PDF) – např. obec
= obec desky, číslo ve tvaru ČEZ/EG.D, datum v titulku, je-li tam, a ulice proti RÚIAN obce (opraví i diakritiku);
oznámení PRE nemají číslo (PRE je zvlášť jako zdroj). Žatec má textovou vrstvu (pdftotext 3 000 znaků), kterou
`toMarkdown` nevrátil – samostatná oprava.

**Mistral a další modely Workers AI se stránkami jako obrázky** (dočasná routa `/api/_vision-test`, stránky JPEG 110 dpi,
stejné zadání). Reference = ručně ověřený přepis všech 10 skenů (1. strany zkontrolovány proti obrázku). Adresy jako
dvojice název + číslo (č. p. a č. o. dohromady, rozsahy rozvinuté):

| Model | Číslo + termín | Adresy nalezené / správné | Ulice jako část obce | Čas |
|---|---|---|---|---|
| **SubQ Savant 1.4** (PDF) | 10/10 | 100 % / 100 % | 0 | 4–37 s |
| Mistral Small 3.1 (obrázky) | 10/10 | 69 % / 68 % | 10× | 3–14 s |
| Llama 4 Scout (obrázky) | 9/10 (Boskovice 12. 10. místo 10. 12.) | 65 % / 56 % | 2× | 4–30 s |
| Gemma 3 12B | – (prázdná odpověď na obrázky) | – | – | – |

Mistral krátká oznámení (Zlín, Přeštice, Mariánské Hory, Karlovy Vary, Praha 11) přečte bez chyby a s lepší
diakritikou (Prštné), na dlouhých seznamech chybuje: „Podhradní“ místo Podhradí, evidenční čísla Žatce navíc
(zadání je vylučuje), ulice v poli části obce, č. 590835 osvětlení přechodu jako číslo domu. Savant: 2× diakritika.
Text z `toMarkdown` u Žatce (PDF s textovou vrstvou) = jen metadata (455 znaků).
