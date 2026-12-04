// DOČASNÉ (4. 12. 2026): test čtení naskenovaných oznámení z úředních desek modely Workers AI s obrázky
// (srovnání se SubQ Savant, docs/ai-vyhodnoceni.md). Chráněno tokenem (v kódu jen jeho SHA-256).
// Po vyhodnocení smazat i s routou v src/index.js.
import { NOTICE_SYSTEM } from "./desky.js";
import { EXTRACT_MODEL } from "./ai-extract.js";

const TOKEN_SHA256 = "679b8aa35fd2116eca503fe1d7359ca2fca7783cd32114cd07e9b825359ea1d1";
const MODELS = new Set([EXTRACT_MODEL, "@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/google/gemma-3-12b-it"]);

async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const b64bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** POST {title, images: [base64 JPEG/PNG], pdf?: base64, models?: [..]} -> surové odpovědi modelů a text z toMarkdown. */
export async function handleVisionTest(request, env) {
  const auth = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (request.method !== "POST" || !auth || (await sha256(auth)) !== TOKEN_SHA256) return json({ error: "not found" }, 404);
  if (Number(request.headers.get("Content-Length") || 0) > 20e6) return json({ error: "too large" }, 413);
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: "bad json" }, 400);
  const out = {};
  if (body.pdf) {
    const t0 = Date.now();
    try {
      const [r] = await env.AI.toMarkdown([{ name: "oznameni.pdf", blob: new Blob([b64bytes(body.pdf)], { type: "application/pdf" }) }]);
      out.toMarkdown = { ms: Date.now() - t0, len: (r?.data || "").length, text: String(r?.data || "").slice(0, 1500), error: r?.error };
    } catch (err) {
      out.toMarkdown = { error: String(err.message || err) };
    }
  }
  const images = (Array.isArray(body.images) ? body.images : []).slice(0, 6);
  if (images.length) {
    out.models = {};
    for (const model of (body.models || [EXTRACT_MODEL]).filter((m) => MODELS.has(m))) {
      const t0 = Date.now();
      try {
        const r = await env.AI.run(model, {
          messages: [
            { role: "system", content: NOTICE_SYSTEM },
            { role: "user", content: [{ type: "text", text: `Titulek z úřední desky: ${body.title || ""}\nOznámení je na přiložených obrázcích (sken).` }, ...images.map((b) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${b}` } }))] },
          ],
          max_tokens: 3000,
          temperature: 0,
        });
        out.models[model] = { ms: Date.now() - t0, response: typeof r === "string" ? r : r?.response ?? r?.choices?.[0]?.message?.content ?? r, usage: r?.usage };
      } catch (err) {
        out.models[model] = { ms: Date.now() - t0, error: String(err.message || err).slice(0, 300) };
      }
    }
  }
  return json(out);
}
