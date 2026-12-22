import { test } from "node:test";
import assert from "node:assert/strict";
import { handleDeskyStav, noticeSummary } from "../src/desky-stav.js";
import { saveDeskyStav } from "../src/desky.js";
import { DESKY_HTML } from "../src/desky-html-list.js";

test("desky-stav: souhrn vytažených dat z oznámení", () => {
  const s = noticeSummary(JSON.stringify([{ distributor: "egd", id: "260540364", start: "2026-12-11T08:00", end: "2026-12-11T14:00", towns: ["Třeboň"], part: "Třeboň II", addresses: [{}, {}], via: "llm" }]));
  assert.equal(s, "EGD · č. 260540364 · 2026-12-11 08:00 – 14:00 · Třeboň · Třeboň II · 2 adres · (llm)");
});

test("desky-stav: bez klíče 404, klíč nastaví cookie, s cookie stránka se stavem a oznámeními (ADR 0043)", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const env = { DB: db, ADMIN_TOKEN: "tajny-klic" };
  const req = (path, cookie) => new Request(`https://vypadlo.cz${path}`, { headers: cookie ? { Cookie: cookie } : {} });
  assert.equal((await handleDeskyStav(req("/desky-stav"), env)).status, 404);
  assert.equal((await handleDeskyStav(req("/desky-stav?klic=spatny"), env)).status, 404);
  assert.equal((await handleDeskyStav(req("/desky-stav"), { DB: db })).status, 404, "bez secretu nikdy");
  const r = await handleDeskyStav(req("/desky-stav?klic=tajny-klic"), env);
  assert.equal(r.status, 302);
  const cookie = r.headers.get("Set-Cookie");
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  assert.ok(!cookie.includes("tajny-klic"), "cookie nesmí nést token");
  assert.equal((await handleDeskyStav(req("/desky-stav", "vypadlo_admin=podvrh"), env)).status, 404);
  const board = DESKY_HTML[0].u;
  await saveDeskyStav(db, { [board]: { at: "2026-12-22T10:00:00Z", ok: 1, n: 2 } });
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h1', ?, 'https://x.cz/a.pdf', 'EG.D odstávka <b>', '2026-12-20', 'el', ?, NULL, '2026-12-22T10:00:00Z')")
    .bind(board, JSON.stringify([{ distributor: "egd", start: "2027-01-13T08:00", towns: ["Troubsko"], addresses: [{}] }]))
    .run();
  const page = await handleDeskyStav(req("/desky-stav", cookie.split(";")[0]), env, new Date("2026-12-22T12:00:00Z"));
  assert.equal(page.status, 200);
  assert.match(page.headers.get("X-Robots-Tag"), /noindex/);
  const html = await page.text();
  assert.ok(html.includes(DESKY_HTML[0].obec));
  assert.ok(html.includes("EG.D odstávka &lt;b&gt;"), "escapování");
  assert.ok(html.includes("Troubsko · 1 adres"));
});
