import { test } from "node:test";
import assert from "node:assert/strict";
import { handleDeskyStav, noticeSummary } from "../src/desky-stav.js";
import { saveDeskyStav } from "../src/desky.js";
import { DESKY_HTML } from "../src/desky-html-list.js";

test("desky-stav: souhrn vytažených dat z oznámení", () => {
  const s = noticeSummary(JSON.stringify([{ distributor: "egd", id: "260540364", start: "2026-12-11T08:00", end: "2026-12-11T14:00", towns: ["Třeboň"], part: "Třeboň II", addresses: [{}, {}], via: "llm" }]));
  assert.equal(s, "EGD · č. 260540364 · 2026-12-11 08:00 – 14:00 · Třeboň · Třeboň II · 2 adres · (llm)");
});

const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
async function accessKit() {
  const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
  const sign = async (claims, kid = "k1", key = kp.privateKey) => {
    const hp = `${enc({ alg: "RS256", kid })}.${enc(claims)}`;
    const sig = Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(hp))).toString("base64url");
    return `${hp}.${sig}`;
  };
  return { sign, getCerts: async () => [jwk], other: (await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign"])).privateKey };
}

test("desky-stav: jen s platným JWT Cloudflare Access, jinak 404; stránka se stavem a oznámeními (ADR 0043)", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  const now = new Date("2026-12-22T12:00:00Z");
  const env = { DB: db, ACCESS_AUD: "aud123", ACCESS_TEAM_DOMAIN: "https://tym.cloudflareaccess.com" };
  const { sign, getCerts, other } = await accessKit();
  const good = { aud: ["aud123"], iss: env.ACCESS_TEAM_DOMAIN, exp: now.getTime() / 1000 + 600, email: "x@example.com" };
  const req = (jwt) => new Request("https://vypadlo.cz/desky-stav", { headers: jwt ? { "Cf-Access-Jwt-Assertion": jwt } : {} });
  const status = async (jwt, e = env) => (await handleDeskyStav(req(jwt), e, now, { getCerts })).status;
  assert.equal(await status(null), 404, "bez Access");
  assert.equal(await status(await sign({ ...good, aud: ["jina"] })), 404, "jiná aplikace");
  assert.equal(await status(await sign({ ...good, iss: "https://cizi.cloudflareaccess.com" })), 404, "jiný tým");
  assert.equal(await status(await sign({ ...good, exp: now.getTime() / 1000 - 1 })), 404, "prošlý");
  assert.equal(await status(await sign(good, "k1", other)), 404, "cizí podpis");
  assert.equal(await status(await sign(good), { DB: db }), 404, "bez nastavení Access nikdy");
  const board = DESKY_HTML[0].u;
  await saveDeskyStav(db, { [board]: { at: "2026-12-22T10:00:00Z", ok: 1, n: 2 } });
  await db.prepare("INSERT INTO desky (hash, board, url, title, vyveseno, kind, data, note, at) VALUES ('h1', ?, 'https://x.cz/a.pdf', 'EG.D odstávka <b>', '2026-12-20', 'el', ?, NULL, '2026-12-22T10:00:00Z')")
    .bind(board, JSON.stringify([{ distributor: "egd", start: "2027-01-13T08:00", towns: ["Troubsko"], addresses: [{}] }]))
    .run();
  const page = await handleDeskyStav(req(await sign(good)), env, now, { getCerts });
  assert.equal(page.status, 200);
  assert.match(page.headers.get("X-Robots-Tag"), /noindex/);
  const html = await page.text();
  assert.ok(html.includes(DESKY_HTML[0].obec));
  assert.ok(html.includes("EG.D odstávka &lt;b&gt;"), "escapování");
  assert.ok(html.includes("Troubsko · 1 adres"));
});

test("desky-stav: stav desek vyřazených ze seznamů se zahodí", async () => {
  const { memoryD1 } = await import("./d1.js");
  const db = await memoryD1();
  if (!db) return;
  await db.prepare("INSERT INTO meta (k, v) VALUES ('deskyStav', ?)").bind(JSON.stringify({ "https://vyrazena.cz/deska": { at: "x", ok: 0, err: "HTTP 404" } })).run();
  await saveDeskyStav(db, { [DESKY_HTML[0].u]: { at: "y", ok: 1, n: 0 } });
  const all = JSON.parse((await db.prepare("SELECT v FROM meta WHERE k = 'deskyStav'").first()).v);
  assert.deepEqual(Object.keys(all), [DESKY_HTML[0].u]);
});
