import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { handleRelay, loadRelay } from "../src/relay.js";
import { loadChevak, loadPpd } from "../src/sources.js";

const req = (url, body, token = "tajny") => new Request(`https://vypadlo.cz${url}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });

test("relay: zápis jen s tokenem, CHEVAK projde parserem z uložené stránky (ADR 0040)", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db, RELAY_TOKEN: "tajny" };
  const html = '<table class="aktualni-poruchy"><thead><tr><th>x</th></tr></thead><tr><td>14.12.2026 8:00:00</td><td>31.12.2099 15:00:00</td><td>Cheb</td><td>Obrněné brigády</td><td>havárie</td></tr></table>';
  assert.equal((await handleRelay(req("/api/relay/chevak", html, "spatny"), env, "chevak")).status, 401);
  assert.equal((await handleRelay(req("/api/relay/nic", html), env, "nic")).status, 404);
  assert.equal((await handleRelay(req("/api/relay/chevak", html), env, "chevak")).status, 200);
  const relay = await loadRelay(db);
  assert.equal(relay.chevak.body, html);
  const list = await loadChevak({ relay, geo: { left: 0 } });
  assert.equal(list[0].obec, "Cheb");
  await assert.rejects(() => loadChevak({ relay: { chevak: { at: "2026-01-01T00:00:00Z", body: html } } }), /starší než 3 h/);
  await assert.rejects(() => loadChevak({}), /nic nepřišlo/);
});

test("relay: PPD – seznam vrátí detaily ke stažení, cizí URL detailu se odmítne", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db, RELAY_TOKEN: "tajny" };
  const r = await handleRelay(req("/api/relay/ppd", "<html><p>žádné karty</p></html>"), env, "ppd");
  assert.deepEqual(await r.json(), { ok: true, want: [] });
  assert.equal((await handleRelay(req("/api/relay/ppd-detail?url=https://evil.example/x", "<p>x</p>"), env, "ppd-detail")).status, 400);
  const relay = await loadRelay(db);
  assert.deepEqual(await loadPpd({ relay, geo: { left: 0 } }), []);
});
