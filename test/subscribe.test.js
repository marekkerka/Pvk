import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { handleSubscribe, handleConfirm, sameToken } from "../src/subscribe.js";

// e-mailový odběr (ADR 0027): odpověď neprozradí existující odběr, potvrdit jde jen odkazem z e-mailu,
// potvrzovacích e-mailů na jednu adresu je omezený počet

const ORIGIN = "https://vypadlo.cz";
const place = (nazev) => ({ channel: "email", email: "obet@example.cz", nazev, lat: 50.08, lon: 14.42 });

async function setup(t) {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith("https://api.resend.com/")) {
      sent.push(JSON.parse(init.body));
      return new Response("{}", { status: 200 });
    }
    throw new Error(`neočekávaný požadavek ${url}`);
  };
  t.after(() => (globalThis.fetch = realFetch));
  let ip = 0;
  const env = { DB: db, RESEND_API_KEY: "test", MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>" };
  const post = async (body) => {
    // každý pokus z jiné IP – limit na IP (v rámci isolate) tu netestujeme
    const req = new Request(`${ORIGIN}/api/subscribe`, { method: "POST", body: JSON.stringify(body), headers: { "CF-Connecting-IP": `10.0.0.${++ip}` } });
    const res = await handleSubscribe(req, env, new URL(req.url), ORIGIN);
    return { status: res.status, body: await res.json() };
  };
  const confirmLink = (mail) => new URL(/https:\/\/vypadlo\.cz\/api\/confirm\?[^"\s<]+/.exec(mail.text)[0].replace(/&amp;/g, "&"));
  return { db, env, sent, post, confirmLink };
}

test("e-mail: odpověď bez id a tokenu – potvrdit jde jen odkazem z e-mailu", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  const r = await ctx.post(place("Dlouhá 1, Praha"));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, pending: true, channel: "email", nazev: "Dlouhá 1, Praha" });
  assert.equal(ctx.sent.length, 1);

  const link = ctx.confirmLink(ctx.sent[0]);
  const id = link.searchParams.get("id");
  const row = await ctx.db.prepare("SELECT token FROM odbery WHERE id = ?").bind(id).first();
  // token, který by znal prohlížeč, odběr nepotvrdí
  const bad = new URL(`${ORIGIN}/api/confirm?id=${id}&token=${row.token}`);
  const r1 = await handleConfirm(new Request(bad, { method: "POST" }), ctx.env, bad);
  assert.equal(r1.status, 404);
  assert.equal((await ctx.db.prepare("SELECT confirmed FROM odbery WHERE id = ?").bind(id).first()).confirmed, 0);
  // odkaz z e-mailu: GET jen ukáže tlačítko (antispamové skenery), POST potvrdí
  assert.equal((await handleConfirm(new Request(link), ctx.env, link)).status, 200);
  assert.equal((await ctx.db.prepare("SELECT confirmed FROM odbery WHERE id = ?").bind(id).first()).confirmed, 0);
  await handleConfirm(new Request(link, { method: "POST" }), ctx.env, link);
  assert.equal((await ctx.db.prepare("SELECT confirmed FROM odbery WHERE id = ?").bind(id).first()).confirmed, 1);
});

test("e-mail: už potvrzený odběr – stejná odpověď, žádný e-mail navíc", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  await ctx.post(place("Dlouhá 1, Praha"));
  const link = ctx.confirmLink(ctx.sent[0]);
  await handleConfirm(new Request(link, { method: "POST" }), ctx.env, link);
  const before = ctx.sent.length;
  const again = await ctx.post(place("Dlouhá 1, Praha"));
  assert.deepEqual(again.body, { ok: true, pending: true, channel: "email", nazev: "Dlouhá 1, Praha" });
  assert.equal(ctx.sent.length, before);
});

test("e-mail: proti zahlcení schránky – opakování do 10 min a víc než 3 za den se neposílá", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  await ctx.post(place("Dlouhá 1, Praha"));
  await ctx.post(place("Dlouhá 1, Praha")); // hned znovu – nic
  assert.equal(ctx.sent.length, 1);
  await ctx.post(place("Krátká 2, Praha"));
  await ctx.post(place("Široká 3, Praha"));
  const r = await ctx.post(place("Úzká 4, Praha")); // čtvrtý potvrzovací e-mail za den – nic, ale stejná odpověď
  assert.equal(ctx.sent.length, 3);
  assert.equal(r.status, 200);
  assert.equal(r.body.pending, true);
});

test("e-mail: předmět bez konců řádků", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  await ctx.post(place("Dlouhá 1\r\nBcc: x@y.cz, Praha"));
  assert.doesNotMatch(ctx.sent[0].subject, /[\r\n]/);
});

test("sameToken", () => {
  assert.equal(sameToken("abc", "abc"), true);
  assert.equal(sameToken("abc", "abd"), false);
  assert.equal(sameToken("", ""), false);
  assert.equal(sameToken(undefined, "x"), false);
});

test("Email Service: binding EMAIL, odesílatel, Reply-To, hlavičky; potlačená adresa = zaniklý odběr", async () => {
  const { sendEmail, emailAllowed, emailPublic, parseAddress } = await import("../src/email.js");
  const { sendNotification } = await import("../src/notify.js");
  const calls = [];
  const env = { MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", MAIL_REPLY_TO: "soukromi@vypadlo.cz", EMAIL: { send: async (m) => (calls.push(m), { messageId: "x" }) } };
  await sendEmail(env, { to: "a@b.cz", subject: "Ahoj\nBcc: x", html: "<p>x</p>", text: "x", unsubscribeUrl: "https://vypadlo.cz/api/unsubscribe?id=1&token=2" });
  assert.deepEqual(calls[0].from, { name: "vypadlo.cz", email: "upozorneni@vypadlo.cz" });
  assert.equal(calls[0].replyTo, "soukromi@vypadlo.cz");
  assert.equal(calls[0].subject, "Ahoj Bcc: x");
  assert.equal(calls[0].headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.equal(calls[0].headers["Auto-Submitted"], "auto-generated");
  assert.deepEqual(parseAddress("x@y.cz"), "x@y.cz");

  const suppressed = { ...env, EMAIL: { send: async () => Promise.reject(Object.assign(new Error("suppressed"), { code: "E_RECIPIENT_SUPPRESSED" })) } };
  const sub = { id: "s1", token: "t", channel: "email", email: "a@b.cz", origin: "https://vypadlo.cz", lang: "cs" };
  assert.deepEqual(await sendNotification(suppressed, sub, { title: "Bez vody", message: "…" }), { gone: true });
  const limit = { ...env, EMAIL: { send: async () => Promise.reject(Object.assign(new Error("limit"), { code: "E_DAILY_LIMIT_EXCEEDED" })) } };
  await assert.rejects(sendNotification(limit, sub, { title: "Bez vody", message: "…" }), /E_DAILY_LIMIT_EXCEEDED/);

  // beta: web e-mail nenabízí, posílat jen povoleným
  const beta = { ...env, EMAIL_ALLOW: "ja@example.cz, druhy@example.cz" };
  assert.equal(emailPublic(beta), false);
  assert.equal(emailPublic(env), true);
  assert.equal(emailAllowed(beta, "Druhy@example.cz"), true);
  assert.equal(emailAllowed(beta, "cizi@example.cz"), false);
});
