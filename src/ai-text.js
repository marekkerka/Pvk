// Texty z Workers AI (bezplatná denní kvóta Cloudflare, viz docs/adr/0018-workers-ai-texty.md).
// Model jen přeformuluje fakta, která mu dáme – každé číslo ve výstupu musí být v podkladech,
// jinak text zahodíme a stránka použije šablonu. Generuje se v samostatném cronu, ne při zobrazení.

export const AI_MODEL = "@cf/google/gemma-4-26b-a4b-it";

const SYSTEM = [
  "Jsi redaktor českého zpravodajského webu o výpadcích vody, elektřiny a tepla.",
  "Píšeš věcně, srozumitelně a gramaticky správně česky, bez nadpisů, odrážek a emoji.",
  "Používej POUZE fakta a čísla z podkladů. Nic nepřidávej, neodhaduj, nehodnoť příčiny a nepiš rady.",
  "Každé číslo opiš přesně tak, jak je v podkladech.",
].join(" ");

/** Čísla v textu („7,5“, „1 736“, „23.“) normalizovaná na řetězce číslic (bez mezer, s tečkou místo čárky). */
export function numbersIn(text) {
  return [...String(text).matchAll(/\d[\d\s ]*(?:[.,]\d+)?/g)].map((m) => m[0].replace(/[\s ]/g, "").replace(",", ".").replace(/\.$/, ""));
}

/** Projde výstup modelu: délka, žádné odkazy ani markdown, všechna čísla jsou v podkladech. */
export function validateAiText(text, facts, { minChars = 120, maxChars = 900 } = {}) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length < minChars || t.length > maxChars) return null;
  if (/https?:|www\.|[#*_`>|]|\bAs an AI\b|Jako AI/i.test(t)) return null;
  if (!/[ěščřžýáíéůú]/i.test(t)) return null; // musí být česky
  if (/[\u0400-\u04ff\u0590-\u06ff\u3040-\u9fff\uac00-\ud7af]/.test(t)) return null; // vložená jiná písma (GLM 5.3: „s开始“)
  const allowed = new Set(numbersIn(facts));
  for (const n of numbersIn(t)) if (!allowed.has(n)) return null;
  return t;
}

/** Zavolá model; vrátí ověřený text, nebo null (chyba, kvóta, neověřitelný výstup). */
export async function aiRewrite(env, facts, instruction, opts = {}) {
  if (!env?.AI) return null;
  try {
    const r = await env.AI.run(AI_MODEL, {
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `${instruction}\n\nPodklady:\n${facts}` },
      ],
      max_tokens: opts.maxTokens || 600,
      temperature: 0.3,
      // bez „přemýšlení“: jinak Gemma 4 spotřebuje celý limit na reasoning_content a nevrátí text
      chat_template_kwargs: { enable_thinking: false },
    });
    const text = typeof r === "string" ? r : r?.response || r?.choices?.[0]?.message?.content || "";
    return validateAiText(text, facts, opts);
  } catch (err) {
    console.log(JSON.stringify({ ai: String(err.message || err) }));
    return null;
  }
}
