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
