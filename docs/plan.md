# Plán vypadlo.cz

Živý plán práce pro lidi i agenty. **Před začátkem** si úkol zamluv: `[~] úkol (kdo, datum)` a pushni.
Po dokončení `[x]` a přesun do „Hotovo“ (stačí jeden řádek; detaily patří do commitu nebo ADR).
Pravidla a postupy: [AGENTS.md](../AGENTS.md), rozhodnutí: [adr/](adr/README.md),
čeká na vlastníka: [ke-schvaleni.md](ke-schvaleni.md).

## Cíle (podle vlastníka)

1. **Najít se ve vyhledávačích** – lidé hledají „neteče voda <obec>“, „výpadek proudu <obec>“; web
   musí mít indexovatelné stránky pro každou obec a výpadek a budovat publikum.
2. **Co nejvíc dat** – voda, elektřina, teplo (později plyn) v celé ČR, jen z veřejných zdrojů.
3. **Přehlednost a užitečnost** – na první pohled: „týká se to mé adresy, do kdy, kde je cisterna“,
   upozornění na změny.
4. Provoz zdarma (free plán Cloudflare) – viz [ADR 0001](adr/0001-cloudflare-free-plan.md).

## Rozpracováno

- [~] Diagnostika otisku dat: proč cron často nepřeskočí běh beze změny (log `zmena`) → stabilizovat
  pole, snížit CPU lehkých běhů ([ADR 0008](adr/0008-otisk-dat-cron.md)) (Claude, 30. 11.)

## Na řadě (priorita shora)

### Data
- [ ] ČEZ: obce mimo 152 ORP – na vyžádání podle hlídaných adres a adres hledaných na webu (kód obce z RÚIAN podle polohy), max. 1× za 15 min na obec
- [ ] ČEZ: poruchy (`outages`) – ověřit tvar dat, až nějaká bude (zatím jen předpoklad stejného tvaru)
- [ ] EG.D (elektřina, jižní Čechy a Morava) – zjistit veřejný zdroj plánovaných odstávek
- [ ] Další vodárny: Vsetín, Hodonín, Mladá Boleslav (až budou mít data), Břeclav (vyžaduje detail)
- [ ] Plyn (GasNet, EG.D plyn, PDS) – průzkum veřejných zdrojů
- [ ] Teplo: další teplárny (Olomouc mimo Veolii, Liberec, Zlín…)

### Web a UX (zbytek z kontroly 30. 11.)
- [ ] /en/: data a čísla v anglickém formátu („30 Nov 2026“, „210.7 km“), „a další“ → „and more“
- [ ] Řádky vody v seznamu nadepsat „Voda – přerušení dodávky“ (jako u tepla a proudu)
- [ ] Karta adresy: „V obci X je teď hlášeno N…“ počítá i plánované – sjednotit se stránkou obce
- [ ] /zdroje na mobilu: tabulka se nevejde, sloupec „Stav“ mimo obrazovku – přeskládat na karty
- [ ] Odkazy v patičce: cíl dotyku ≥ 24 px
- [ ] Ověřit sdílení s `?q=` adresou v produkci (otevře kartu adresy)

### SEO
- [ ] Seznam Webmaster a Bing (import z GSC) – čeká na vlastníka (ke-schvaleni #1); v GSC odeslat sitemapu
- [ ] Stránky obcí pro elektřinu ČEZ (po zapojení zdroje) a jejich odkazy z přehledu
- [ ] Strukturovaná data (schema.org `Event`/`SpecialAnnouncement`) u článků – ověřit v Rich Results

### Provoz
- [ ] Hlídání zdrojů: upozornit (log/health), když zdroj dlouho nic nevrací nebo změní formát
- [ ] Měsíční kontrola limitů D1/KV/CPU (GraphQL analytics)

## Čeká na rozhodnutí vlastníka

Viz [ke-schvaleni.md](ke-schvaleni.md): e-maily (Resend), LLM pro texty článků, placený plán,
kontakt na distributory, ČHMÚ výstrahy, Lighthouse, hlášení od lidí.

## Hotovo (nejnovější nahoře)

- [x] 30. 11. ČEZ Distribuce (bezstavy.cz): 152 ORP obcí, 3 na běh, okno 72 h, párování č. o. a částí obce
- [x] 30. 11. Google Search Console – doména ověřena (vlastník)
- [x] 30. 11. AGENTS.md, ADR (0001–0012), tento plán
- [x] 30. 11. Opravy z kontroly UX (cisterna do 5 km, /en/ HTML, záhlaví, sdílení, našeptávač č. o., přístupnost mapy)
- [x] 30. 11. Otisk dat po částech + log `zmena`
- [x] 30. 11. CPU cronu: kvadratická deduplikace adres → Set, sdílený Collator (těžký běh 230–380 → ~130 ms)
- [x] 30. 11. Audit zobrazení dat (3 kontroloři) a ~25 oprav parserů a textů
- [x] 30. 11. Nové vodárny: Vyškov, Rychnov, Náchod, Přerov
- [x] 29.–30. 11. Registr zdrojů, teplo (Veolia, PT, Plzeň, Brno, EOP, ČEZ Teplárenská), PRE, BVK,
  OVAK, VAS, SmVaK, KHP; stránky obcí a služeb; návody; feed; widget; statistiky; EN verze; MCP
  (podrobně v [prehled-prace.md](prehled-prace.md))
