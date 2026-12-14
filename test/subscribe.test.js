import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { handleSubscribe, handleConfirm, sameToken } from "../src/subscribe.js";

// e-mailový odběr (ADR 0027): odpověď neprozradí existující odběr, potvrdit jde jen odkazem z e-mailu,
// potvrzovacích e-mailů na jednu adresu je omezený počet

const ORIGIN = "https://vypadlo.cz";
const place = (nazev) => ({ channel: "email", email: "obet@example.cz", nazev, lat: 50.08, lon: 14.42 });

// testovací klíče (32 bajtů base64url pro AES, libovolné řetězce pro HMAC)
const KEYS = { EMAIL_ENC_KEY: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8", EMAIL_HASH_KEY: "hash-test", UNSUB_KEY: "unsub-test" };

async function setup(t, extraEnv = {}) {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith("https://api.resend.com/")) {
      sent.push(JSON.parse(init.body));
      return new Response("{}", { status: 200 });
    }
    if (u.startsWith("https://cloudflare-dns.com/dns-query")) {
      // neexistuje.invalid = NXDOMAIN, ostatní domény mají MX
      if (u.includes("neexistuje.invalid")) return Response.json({ Status: 3 });
      return Response.json({ Status: 0, Answer: [{ type: 15, data: "10 mx.example.cz." }] });
    }
    throw new Error(`neočekávaný požadavek ${url}`);
  };
  t.after(() => (globalThis.fetch = realFetch));
  let ip = 0;
  const env = { DB: db, RESEND_API_KEY: "test", MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", ...extraEnv };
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

test("e-mail: stránka potvrzení přepne „čeká na potvrzení“ v localStorage (karta s mapou id odběru nezná)", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  await ctx.post(place("Dlouhá 1, Praha"));
  const link = ctx.confirmLink(ctx.sent[0]);
  const html = await (await handleConfirm(new Request(link, { method: "POST" }), ctx.env, link)).text();
  const js = /<script>(try\{var k="pvk-alert:odbery"[\s\S]*?)<\/script>/.exec(html)?.[1];
  assert.ok(js, "skript chybí");
  const store = new Map([["pvk-alert:odbery", JSON.stringify({ "Dlouhá 1, Praha": { channel: "email", pending: true, email: "a@b.cz" }, "Jiná 2, Praha": { channel: "email", pending: true } })]]);
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  new Function("localStorage", js)(localStorage);
  const subs = JSON.parse(store.get("pvk-alert:odbery"));
  assert.equal(subs["Dlouhá 1, Praha"].pending, false);
  assert.equal(subs["Jiná 2, Praha"].pending, true);
  // už potvrzený odkaz (druhé kliknutí) přepne stav taky
  assert.match(await (await handleConfirm(new Request(link), ctx.env, link)).text(), /pvk-alert:odbery/);
  // název adresy nesmí ukončit skript
  const { markConfirmedScript } = await import("../src/subscribe.js");
  assert.doesNotMatch(markConfirmedScript("</script><b>").slice(8, -9), /<\/script>/);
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


test("se secrety: e-mail ani tokeny nejsou v D1 čitelně, odhlášení podepsaným odkazem", async (t) => {
  const ctx = await setup(t, KEYS);
  if (!ctx) return;
  const { handleUnsubscribe } = await import("../src/subscribe.js");
  const { sendNotification, unsubscribeLink } = await import("../src/notify.js");
  await ctx.post(place("Dlouhá 1, Praha"));
  const rows = (await ctx.db.prepare("SELECT * FROM odbery").all()).results;
  assert.equal(rows.length, 1);
  assert.doesNotMatch(JSON.stringify(rows), /obet@example\.cz/);
  assert.match(rows[0].token, /^h:/);
  // potvrzení a stránka ukáže dešifrovaný e-mail
  const link = ctx.confirmLink(ctx.sent[0]);
  const page = await (await handleConfirm(new Request(link), ctx.env, link)).text();
  assert.match(page, /obet@example\.cz/);
  await handleConfirm(new Request(link, { method: "POST" }), ctx.env, link);
  // stejný e-mail znovu: najde se přes slepý index (žádný další e-mail)
  const before = ctx.sent.length;
  await ctx.post(place("Dlouhá 1, Praha"));
  assert.equal(ctx.sent.length, before);
  // upozornění jde na dešifrovanou adresu s podepsaným odkazem na odhlášení
  const sub = { ...JSON.parse(rows[0].data), id: rows[0].id, token: rows[0].token, channel: "email" };
  await sendNotification(ctx.env, sub, { title: "Bez vody", message: "Test" });
  const mail = ctx.sent.at(-1);
  assert.deepEqual(mail.to, ["obet@example.cz"]);
  const unsub = new URL(await unsubscribeLink(ctx.env, sub));
  assert.ok(unsub.searchParams.get("sig"));
  assert.equal(mail.headers["List-Unsubscribe"], `<${unsub}>`);
  // padělaný podpis neodhlásí, správný ano (POST = i one-click z poštovního klienta)
  const bad = new URL(unsub);
  const sig = unsub.searchParams.get("sig");
  bad.searchParams.set("sig", (sig[0] === "x" ? "y" : "x") + sig.slice(1)); // podpis začínající „x“ by jinak zůstal stejný
  await handleUnsubscribe(new Request(bad, { method: "POST" }), ctx.env, bad);
  assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM odbery").first()).n, 1);
  await handleUnsubscribe(new Request(unsub, { method: "POST" }), ctx.env, unsub);
  assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM odbery").first()).n, 0);
});

test("e-mail na doménu, která nepřijímá poštu, se odmítne hned", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  const r = await ctx.post({ ...place("Dlouhá 1, Praha"), email: "nekdo@neexistuje.invalid" });
  assert.equal(r.status, 400);
  assert.equal(ctx.sent.length, 0);
});

test("jen e-mail: nový push/ntfy odběr se odmítne, stávající push odběr jde dál najít a zrušit", async (t) => {
  const ctx = await setup(t, { VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_JWK: "y" });
  if (!ctx) return;
  const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } };
  for (const channel of ["push", "ntfy", undefined]) {
    const r = await ctx.post({ channel, subscription, nazev: "Dlouhá 1, Praha", lat: 50.08, lon: 14.42 });
    assert.equal(r.status, 400, String(channel));
  }
  // stávající odběry: starší s čitelným tokenem i nové s hashem
  const { hashToken } = await import("../src/crypto.js");
  const ins = (id, token) => ctx.db.prepare("INSERT INTO odbery (id, token, channel, endpoint, confirmed, created, data) VALUES (?, ?, 'push', 'e', 1, '2026-12-01T00:00:00Z', '{}')").bind(id, token).run();
  await ins("old1", "plaintok");
  await ins("new1", await hashToken("rawtok"));
  const get = async (id, token) => (await (await handleSubscribe(new Request(`${ORIGIN}/api/subscribe?id=${id}&token=${token}`), ctx.env, new URL(`${ORIGIN}/api/subscribe?id=${id}&token=${token}`), ORIGIN)).json()).active;
  assert.equal(await get("old1", "plaintok"), true);
  assert.equal(await get("new1", "rawtok"), true);
  assert.equal(await get("new1", await hashToken("rawtok")), false); // hash z D1 jako token neplatí
  const del = new URL(`${ORIGIN}/api/subscribe?id=new1&token=rawtok`);
  await handleSubscribe(new Request(del, { method: "DELETE" }), ctx.env, del, ORIGIN);
  assert.equal(await get("new1", "rawtok"), false);
});

test("Turnstile: bez platného tokenu se potvrzovací e-mail nepošle", async (t) => {
  const ctx = await setup(t, { TURNSTILE_SECRET: "ts-secret" });
  if (!ctx) return;
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("turnstile/v0/siteverify")) return Response.json({ success: init.body.get("response") === "dobry" });
    return real(url, init);
  };
  const r1 = await ctx.post({ ...place("Dlouhá 1, Praha"), turnstile: "spatny" });
  assert.equal(r1.status, 400);
  const r2 = await ctx.post({ ...place("Dlouhá 1, Praha") });
  assert.equal(r2.status, 400);
  assert.equal(ctx.sent.length, 0);
  const r3 = await ctx.post({ ...place("Dlouhá 1, Praha"), turnstile: "dobry" });
  assert.equal(r3.status, 200);
  assert.equal(ctx.sent.length, 1);
});

test("roční ověření zájmu: dotaz po roce, kliknutí prodlouží, bez odezvy do 30 dnů smazat", async (t) => {
  const ctx = await setup(t, KEYS);
  if (!ctx) return;
  const { runReconfirm, reconfirmLink } = await import("../src/reconfirm.js");
  const { handleReconfirm } = await import("../src/subscribe.js");
  const { d1Store } = await import("../src/store.js");
  const store = d1Store(ctx.db);
  await ctx.post(place("Dlouhá 1, Praha"));
  const link = ctx.confirmLink(ctx.sent[0]);
  await handleConfirm(new Request(link, { method: "POST" }), ctx.env, link);
  const id = link.searchParams.get("id");
  const DAY = 864e5;
  const t0 = Date.now();
  // za půl roku nic
  assert.deepEqual(await runReconfirm(ctx.env, store, t0 + 180 * DAY), { asked: 0, removed: 0 });
  const before = ctx.sent.length;
  // po roce dotaz
  assert.deepEqual(await runReconfirm(ctx.env, store, t0 + 366 * DAY), { asked: 1, removed: 0 });
  assert.equal(ctx.sent.length, before + 1);
  assert.match(ctx.sent.at(-1).subject, /Chcete dál/);
  assert.deepEqual(ctx.sent.at(-1).to, ["obet@example.cz"]);
  // druhý běh se neptá znovu
  assert.deepEqual(await runReconfirm(ctx.env, store, t0 + 367 * DAY), { asked: 0, removed: 0 });
  // kliknutí (POST) prodlouží; padělaný podpis ne
  const sub = await store.getSub(id);
  const u = new URL(await reconfirmLink(ctx.env, sub));
  const bad = new URL(u);
  bad.searchParams.set("sig", "x");
  assert.equal((await handleReconfirm(new Request(bad, { method: "POST" }), ctx.env, bad)).status, 404);
  await handleReconfirm(new Request(u, { method: "POST" }), ctx.env, u);
  const after = await store.getSub(id);
  assert.ok(after.reconfirmedAt);
  assert.equal(after.reconfirmAskedAt, undefined);
  // bez odezvy: nový dotaz za další rok, po 30 dnech smazat
  const t1 = Date.parse(after.reconfirmedAt);
  await runReconfirm(ctx.env, store, t1 + 366 * DAY);
  assert.deepEqual(await runReconfirm(ctx.env, store, t1 + 397 * DAY), { asked: 0, removed: 1 });
  assert.equal(await store.getSub(id), null);
});

test("e-mail: v produkci bez šifrovacích klíčů se adresa čitelně neuloží (review 14. 12.)", async () => {
  const { emailFields } = await import("../src/email.js");
  await assert.rejects(() => emailFields({ CANONICAL_ORIGIN: "https://vypadlo.cz" }, "a@b.cz"), /klíč/);
  assert.deepEqual(await emailFields({}, "a@b.cz"), { email: "a@b.cz" });
});
