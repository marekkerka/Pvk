import { test } from "node:test";
import assert from "node:assert/strict";
import { handleKontrola, kontrolaEmail } from "../src/kontrola.js";

const md = `# Kontrola vypadlo.cz – 22. 12. 2026, 05:10–05:35 UTC

**Celkový stav: drobnosti.** Produkce běží a \`/api/health\` hlásí \`ok\`.

## Co jsem opravil
- **a45e050** – VaK Náchod: <script>x</script>
  - vnořený bod
exit=0`;

test("kontrola: e-mail ze zprávy – stav v předmětu, escapovaný HTML, bez exit=", () => {
  const e = kontrolaEmail(md);
  assert.equal(e.subject, "Kontrola vypadlo.cz – 22. 12. 2026, 05:10–05:35 UTC – drobnosti");
  assert.ok(e.html.includes("<strong>a45e050</strong>"));
  assert.ok(e.html.includes("&lt;script&gt;") && !e.html.includes("<script>"));
  assert.ok(!e.text.includes("exit=0"));
});

test("kontrola: odeslání jen s tokenem KONTROLA_TOKEN (ADR 0041)", async () => {
  const sent = [];
  const env = { KONTROLA_TOKEN: "tajne", RELAY_TOKEN: "jine", MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", MAIL_REPLY_TO: "soukromi@vypadlo.cz", EMAIL: { send: async (m) => sent.push(m) } };
  const req = (token, body = md, method = "POST") => new Request("https://vypadlo.cz/api/kontrola", { method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(method === "POST" ? { body } : {}) });
  assert.equal((await handleKontrola(req("jine"), env)).status, 401);
  assert.equal((await handleKontrola(req(null), env)).status, 401);
  assert.equal((await handleKontrola(req("tajne", null, "GET"), env)).status, 405);
  assert.equal((await handleKontrola(req("tajne", "  "), env)).status, 413);
  assert.equal(sent.length, 0);
  const r = await handleKontrola(req("tajne"), env);
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "soukromi@vypadlo.cz");
  assert.match(sent[0].subject, /drobnosti$/);
});
