// Texty z Workers AI (bezplatná denní kvóta Cloudflare, viz docs/adr/0018-workers-ai-texty.md),
// volitelně placený model přes OpenRouter (ADR 0020).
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

/**
 * Placený model přes OpenRouter (ke-schvaleni #3, docs/ai-vyhodnoceni.md) – zapne se jen se secretem
 * `OPENROUTER_API_KEY` a proměnnou `TEXT_MODEL` (id modelu na OpenRouteru). Jinak bezplatná Gemma.
 */
export const textModel = (env) => (env?.OPENROUTER_API_KEY && env?.TEXT_MODEL ? env.TEXT_MODEL : AI_MODEL);

async function viaOpenRouter(env, messages, opts) {
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "HTTP-Referer": "https://vypadlo.cz", "X-Title": "vypadlo.cz" },
    body: JSON.stringify({ model: env.TEXT_MODEL, messages, max_tokens: opts.maxTokens || 1500, temperature: 0.3, reasoning: { effort: "low", exclude: true } }),
    signal: AbortSignal.timeout(45000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`OpenRouter ${r.status} ${JSON.stringify(j.error || "").slice(0, 120)}`);
  return j.choices?.[0]?.message?.content || "";
}

async function viaWorkersAi(env, messages, opts) {
  const r = await env.AI.run(AI_MODEL, {
    messages,
    max_tokens: opts.maxTokens || 600,
    temperature: 0.3,
    // bez „přemýšlení“: jinak Gemma 4 spotřebuje celý limit na reasoning_content a nevrátí text
    chat_template_kwargs: { enable_thinking: false },
  });
  return typeof r === "string" ? r : r?.response || r?.choices?.[0]?.message?.content || "";
}

/**
 * Zavolá model; vrátí {text, model} s ověřeným textem, nebo null (chyba, kvóta, neověřitelný výstup).
 * Placený model má přednost; když selže nebo neprojde kontrolou, zkusí se Gemma.
 */
export async function aiRewriteWithModel(env, facts, instruction, opts = {}) {
  const messages = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `${instruction}\n\nPodklady:\n${facts}` },
  ];
  const tries = [];
  if (textModel(env) !== AI_MODEL) tries.push([env.TEXT_MODEL, () => viaOpenRouter(env, messages, opts)]);
  if (env?.AI) tries.push([AI_MODEL, () => viaWorkersAi(env, messages, opts)]);
  for (const [model, call] of tries) {
    try {
      const text = validateAiText(await call(), facts, opts);
      if (text) return { text, model };
      console.log(JSON.stringify({ ai: "zamítnuto kontrolou", model }));
    } catch (err) {
      console.log(JSON.stringify({ ai: String(err.message || err).slice(0, 200), model }));
    }
  }
  return null;
}

/** Jen ověřený text (nebo null). */
export async function aiRewrite(env, facts, instruction, opts = {}) {
  return (await aiRewriteWithModel(env, facts, instruction, opts))?.text || null;
}
