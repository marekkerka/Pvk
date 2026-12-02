# 0026. Úřední desky obcí jako zdroj oznámení distributorů elektřiny (EG.D, ČEZ)

- Stav: Přijato (vlastník 2. 12. 2026: „zajímá mě, jak moc úřední desky mohou být užitečné… detail z PDF převzít“)
- Datum: 2026-12-02

## Kontext

EG.D (jižní Čechy, jižní Morava, Vysočina) nemá veřejný strojově čitelný zdroj – egd.cz vrací 403 ze
sandboxu i ze sítě Cloudflare. ČEZ máme po obcích z bezstavy.cz jen 72 h dopředu. Distributor ale ze zákona
(§ 25 odst. 5 energetického zákona) oznamuje plánované přerušení ≥ 15 dní předem „způsobem v místě obvyklém“
a obce oznámení vyvěšují na úřední desce. 289 obcí a měst ji publikuje jako otevřená data (OFN úřední desky,
katalog NKOD). Průzkum 2. 12.: ve vzorku 183 desek 202 oznámení o elektřině od 1. 11. (148 ČEZ, EG.D z ČB,
Třeboně, Vimperka, Zlína…), 7 z 10 PDF je textových s pevnou šablonou (EG.D: „Odstávka číslo“, „Vypnuté
adresy: Obec, Část, Ulice, Čp. N“; ČEZ: „UPOZORNĚNÍ na odstávku elektřiny č.“, lokality, „Ulice: č. o. 2, 4-17“).

## Rozhodnutí

- Seznam desek v `src/desky-list.js` (SPARQL nad NKOD, bez soudů, ministerstev a krajů).
- AI cron (10 min): 5 desek na běh (každá ~10 h), oznámení o elektřině z posledních 30 dní podle titulku
  (bez ořezů dřevin, staveb…), nejvýš 3 nová PDF na běh. Text z PDF: Workers AI `toMarkdown`; rozpoznání
  regulárními výrazy (`parseEgdNotice`, `parseCezNotice`). Výsledek v D1 `desky` (i nerozpoznané, s poznámkou).
- Hlavní cron: oznámení -> výpadky po obcích (`src = desky`, provider `egd` / `cezd`), adresy s č. p./č. o. →
  upozornění na dům. Zrušení (titulek „zrušení“ se stejným číslem) oznámení vyřadí. ČEZ, které už máme
  z bezstavy.cz (stejné číslo vypnutí), se nezdvojí.
- Naskenovaná PDF zatím vynecháváme (OCR později); LLM jen jako případná záloha pro jiné šablony.

## Důsledky

EG.D částečně (města s deskou v otevřených datech), ČEZ ve městech s deskou až 15 dní předem a s přesnými
adresami. Pokrytí závisí na obcích; seznam desek obnovovat. Závislost na `toMarkdown` (Workers AI) – když
nepůjde, oznámení se uloží s chybou a nic se nezobrazí. Jen veřejná data, žádné osobní údaje (oznámení
distributorů je neobsahují; ukládáme jen čísla, termíny a adresy).
