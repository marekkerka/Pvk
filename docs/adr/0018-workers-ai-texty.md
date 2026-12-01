# 0018. Texty z Workers AI (bezplatná kvóta) s kontrolou čísel

- Stav: Přijato
- Datum: 2026-11-30

## Kontext

Vlastník chce redakční texty („co se dělo“) pro SEO. OAuth token z předplatného Claude podmínky
Anthropicu pro služby nepovolují (jen API klíč – `docs/ke-schvaleni.md` #3). Cloudflare Workers AI
má i na bezplatném plánu 10 000 neuronů denně; otevřené modely (Gemma 4 26B) píšou česky slušně, ale
mohou si vymýšlet.

## Rozhodnutí

- Model `@cf/google/gemma-4-26b-a4b-it` přes vazbu `env.AI`, bez „přemýšlení“
  (`chat_template_kwargs: { enable_thinking: false }` – jinak spotřebuje limit na reasoning a nevrátí text).
- Model jen **přeformuluje podklady** (šablonový úvod a seznamy z D1). Výstup projde kontrolou
  (`validateAiText`): délka, čeština, žádné odkazy/markdown a **každé číslo musí být v podkladech** –
  jinak se zahodí a stránka použije šablonu.
- Generuje se v **samostatném cronu** `14 */6 * * *` (vlastní limity požadavků), jen když se změnily
  podklady (otisk `factsHash`), a ukládá do D1 `meta` (`digestAi:<rok>-<týden>`). Stránka text jen čte
  a zobrazí ho jen tehdy, když otisk odpovídá aktuálním datům; text je označený jako připravený AI.
- Zatím jen úvody týdenních přehledů (`/prehled/…`, česky). Delší redakční články píše člověk/Claude
  Code ručně (`src/editorial.js`).

## Důsledky

Náklady nulové (~10 neuronů na text, pár textů denně). Po vyčerpání kvóty volání selže a zůstane
šablona. Při přechodu na API klíč Claude (ke-schvaleni #3) stačí vyměnit `aiRewrite`.

## Doplněno 1. 12. 2026 (po prvním běhu)

- Cron je teď součástí AI cronu `3-59/10` (v hodinách dělitelných 6), viz ADR 0019.
- **Jen uzavřené týdny.** U probíhajícího týdne se čísla mění každých pár minut, text by hned neodpovídal
  otisku a stránka by ho stejně neukázala.
- **Pravidla češtiny v zadání** (shoda číslovky, činný rod, pády obcí): první texty měly „byly evidovány
  236 výpadků“, „1 výpadku tepla“. Mistral Small 3.1 jsme pro prózu zkusili – chyboval víc než Gemma.
- **Srovnání s minulým týdnem jen u celého sledovaného týdne** (`full` v `digestWeeks`, začátek sběru
  = nejstarší `first_seen`); dřív vzniklo „+1500 %“ proti týdnu, kdy sběr ještě neběžel. Přehledy se
  nabízejí nejvýš od týdne před začátkem sběru (dřív 169 téměř prázdných týdnů od roku 2023).
