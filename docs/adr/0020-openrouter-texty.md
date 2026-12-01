# 0020. Placený model pro redakční texty přes OpenRouter (volitelně)

- Stav: Navrženo – kód připraven, zapne vlastník trvalým klíčem (ke-schvaleni #3)
- Datum: 2026-12-01

## Kontext

Úvody týdenních přehledů píše bezplatná Gemma 4 ve Workers AI (ADR 0018). Čísla drží (kontrola
`validateAiText`), ale čeština je slabší – první texty měly chyby ve shodě („byly evidovány 236 výpadků“)
a pomohla až pravidla v zadání. Na delší články nestačí. Test 1. 12. přes OpenRouter (docs/ai-vyhodnoceni.md,
dočasný klíč vlastníka, 1 USD): Claude Sonnet 5.5 nejlepší čeština, 9/9 textů prošlo kontrolou čísel,
~0,01 USD za článek; Claude Haiku 5.5 9/9, ~0,001 USD, výčtovější styl. GLM 5.3 vložil čínské znaky.

## Rozhodnutí

- `aiRewriteWithModel` (src/ai-text.js) volá **placený model přes OpenRouter**, jen když má Worker secret
  `OPENROUTER_API_KEY` a proměnnou `TEXT_MODEL` (id modelu na OpenRouteru; v kódu žádný výchozí placený model).
- Výstup prochází stejnou kontrolou jako u Gemmy; když placený model selže nebo text zamítne kontrola,
  použije se Gemma, pak šablona. Do `meta` se ukládá, který model text napsal; po změně modelu se texty
  přepíší i beze změny dat.
- OpenRouter místo přímého API: jeden klíč, model jde vyměnit proměnnou bez nasazení kódu.
  Posíláme jen agregovaná veřejná data (počty, obce, termíny) – žádné osobní údaje.
- Čtení ulic z popisů zůstává na bezplatném Mistralu (ADR 0019).

## Důsledky

Náklady v centech měsíčně (týdenní přehledy, později články); strop útraty nastavit v OpenRouteru.
Bez klíče se nic nemění. Zapnutí: `npx wrangler secret put OPENROUTER_API_KEY` a `TEXT_MODEL` ve `vars`
(nebo jako secret). Závislost na externí službě – výpadek OpenRouteru = text od Gemmy nebo šablona.
