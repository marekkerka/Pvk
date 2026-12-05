# 0031. Naskenovaná oznámení z úředních desek čte SubQ Savant (PDF přímo)

- Stav: Přijato (rozšiřuje ADR 0026)
- Datum: 2026-12-04
- Autor: vlastník projektu + Claude Code

## Kontext

Část oznámení ČEZ a EG.D na úředních deskách je vyvěšena jako sken bez textové vrstvy (Zlín, Boskovice,
Přeštice, Mariánské Hory, Žatec, Karlovy Vary…). `env.AI.toMarkdown` vrátí prázdný text, parser šablon ani
textový LLM pak nemají z čeho číst – v D1 `desky` zůstávaly s poznámkou „prázdný text (sken?)“.

Vyhodnocení 4. 12. na 10 skutečných skenech ([ai-vyhodnoceni.md](../ai-vyhodnoceni.md)): SubQ Savant 1.4 s PDF
jako souborem 10/10 čísel a termínů, adresy 100 % (2× chyba v diakritice); Mistral Small 3.1 se stránkami jako
obrázky 10/10 čísel, ale adresy jen ~69 % (dlouhé seznamy, ulice v poli části obce); Llama 4 Scout horší,
Gemma 3 obrázky nečte. Vlastník 4. 12.: Savant na PDF pustit, klíč uložit do Cloudflare.

## Rozhodnutí

- Když z PDF nevyjde text (≤ 80 znaků po odstranění metadat), AI cron pošle **PDF přímo** do SubQ
  (`api.subq.ai/v1/chat/completions`, model `subq-savant-1.4`, `type: "file"`), zadání `NOTICE_SYSTEM`.
  Nejvýš `SCAN_PER_RUN` = 3 skeny na běh (od 5. 12.; se 2 čekal třetí sken z téže desky ~10 h na další kolo), `max_tokens` 20 000 (uvažování nejde vypnout), limit 120 s.
- Klíč jen v secretu Workeru `SUBQ_API_KEY` (bez něj se skeny přeskočí jako dřív); model jde změnit
  proměnnou `SUBQ_MODEL`.
- **Kontrola bez textu** (`validateScan`): číslo ve tvaru ČEZ (`110…`, 12 číslic) nebo EG.D (`26…`, 9 číslic)
  a shodné s číslem v titulku desky, je-li tam; den začátku shodný s datem v titulku (chytí prohozený den
  a měsíc) a v okně −14 až +120 dní; obec musí být v titulku nebo v adrese desky; čísla domů jen číselná,
  „0“ ne. Ulice se berou, jak jsou – nepřesný název (diakritika) nenajde geokódování a adresa jen nebude na mapě.
  Oznámení PRE (bez čísla) se nepřebírají – PRE je samostatný zdroj.
- Výpadek služby (429, 5xx, vyčerpané tokeny) se nezapíše – PDF se zkusí v dalším běhu. Dřívější řádky
  „prázdný text“ se s klíčem zpracují jednou znovu.
- Výsledek se ukládá do D1 `desky` jako ostatní (`via: "pdf"`) a dál jde stejnou cestou (uid, párování, upozornění).

## Důsledky

- Nová placená služba třetí strany (~0,001–0,004 USD za sken; desítky skenů měsíčně = centy). Preview služba
  občas vrací 502 – skeny se jen zpozdí.
- Do SubQ odchází celý veřejný dokument z úřední desky (může obsahovat razítko a jméno úředníka); z výstupu
  bereme jen čísla, termíny a adresy, osobní údaje se neukládají (ADR 0003).
- Textová oznámení dál čte parser šablon a Mistral ve Workers AI (ADR 0026); Savant jen tam, kde text chybí.
- PDF s textovou vrstvou, ze které `toMarkdown` vrátí jen metadata (Žatec), teď také jdou přes Savant.

## Doplněk 4. 12. 2026 – víc údajů z oznámení

Zadání `NOTICE_SYSTEM` (text i sken) nově chce i **evidenční čísla** (chaty, zahrádky – dřív se vynechávala,
párování upozornění je přitom umí), **okres**, **městskou část** a **popis vypnuté oblasti** (EG.D). Šablona ČEZ
z textu bere okres a městskou část také. Použití: evidenční čísla jako adresy (`ce`), městská část do
`mestskaCast` výpadku, popis oblasti do `description` (jen EG.D, ne „Viz seznam v příloze“), okres pro
geokódování – `locateAddresses` hledá obec a adresy u středu okresu (RÚIAN typ „Okres“), takže „Lhota“
v okrese Kladno neskončí u Zlína; paměť poloh rozlišuje obec + okres. Obec ze skenu se opraví podle seznamu
obcí ČEZ („Přestice“ → Přeštice); prohozená obec a část obce z řádku EG.D („Vimperk, Bořanovice, Čp. 10“) se
u textu opraví podle pořadí v textu. Ověření: textové vzorky 44/45 adres bez navíc (dřív 42/45), skeny 8/10
(odmítnuty jen parcela bez adresy a PRE bez čísla), Žatec +42 evidenčních čísel, Boskovice 15/15 ev. čísel.
