# 0019. Čtení popisů výpadků jazykovým modelem (Mistral Small 3.1)

- Stav: Přijato (vlastník souhlasil s Mistral Small 30. 11. 2026); rozšířeno ADR 0030 – model čte i popisy s ulicemi z pravidel
- Datum: 2026-11-30

## Kontext

Část zdrojů (VAS, SmVaK, KHP, Přerov, Náchod, menší vodárny) uvádí ulice jen ve volném textu popisu.
Výpadek pak párujeme jen podle obce/okolí. Pravidla (regexy) na volný text nestačí. Vyhodnocení
modelů Workers AI na sadě 17 skutečných textů (`docs/ai-vyhodnoceni.md`): Mistral Small 3.1 17/17,
ostatní dostupné zdarma horší (Gemma 4 14/17, GLM 4.7 Flash 3/17); GLM 5.3 a DeepSeek jen placený plán.

## Rozhodnutí

- Model `@cf/mistralai/mistral-small-3.1-24b-instruct` (bezplatná kvóta Workers AI, ~21 neuronů/text),
  zadání `EXTRACT_SYSTEM` v `src/ai-extract.js` (stejné jako ve vyhodnocení). Do vstupu přidáváme,
  že jde o oznámení výpadku, a termín ze zdroje – bez nich model krátký popis nepozná jako oznámení.
- **AI cron `3-59/10 * * * *`** (samostatné limity) přečte nejvýš 8 nových popisů za běh a uloží
  výsledek do D1 `ai_extract` podle otisku vstupu (stejný text jen jednou; neúspěch se uloží jako NULL).
- **Hlavní cron** výsledky jen načte (`applyAiExtract`, jedno čtení D1) a doplní `streets` jen
  výpadkům bez ulic a adres; příznak `aiStreets`. Párování zůstává přibližné podle ulice (bez čísel).
- Kontrola výstupu: každá ulice musí být ve zdrojovém textu (shoda i ve skloňovaném tvaru přes kmen),
  nesmí to být název obce; čísla jen ta, která v textu jsou. Výsledek nic nepřepisuje.
- Stejný AI cron spouští jednou za 6 hodin i úvody týdenních přehledů (ADR 0018).

## Důsledky

Lepší párování adres u zdrojů s ulicemi v textu, náklady v bezplatné kvótě. Čísla domů (např. vesnice
bez ulic „Ždírec č. 26, 27…“) zatím nepoužíváme – rozsahy („od č.p. 326 po 315“) a víc obcí v textu by
vedly k chybám; případně další ADR. Při změně modelu/zadání znovu spustit vyhodnocení.
