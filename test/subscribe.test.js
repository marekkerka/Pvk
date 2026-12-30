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

let ipSeq = 0; // společné počítadlo: limit na IP v isolate se pak nesčítá napříč testy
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
  const env = { DB: db, RESEND_API_KEY: "test", MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", ...extraEnv };
  const post = async (body) => {
    // každý pokus z jiné IP – limit na IP (v rámci isolate) tu netestujeme
    const req = new Request(`${ORIGIN}/api/subscribe`, { method: "POST", body: JSON.stringify(body), headers: { "CF-Connecting-IP": `10.0.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}` } });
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

// ---------- omezení potvrzovacích e-mailů: přesné hranice (čas se posouvá přes Date.now) ----------
const MIN = 60 * 1000;
const clockOf = (t) => {
  const c = { now: Date.now() };
  t.mock.method(Date, "now", () => c.now);
  return c;
};
const rowCount = async (db) => (await db.prepare("SELECT COUNT(*) AS n FROM odbery").first()).n;

test("e-mail: opakování stejné adresy – do 10 minut ne, po 10 minutách ano a čekající odběr se nahradí", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  const clock = clockOf(t);
  const t0 = clock.now;
  const same = { ok: true, pending: true, channel: "email", nazev: "Dlouhá 1, Praha" };
  assert.deepEqual((await ctx.post(place("Dlouhá 1, Praha"))).body, same);
  assert.equal(ctx.sent.length, 1);
  clock.now = t0 + 10 * MIN - 1;
  assert.deepEqual((await ctx.post(place("Dlouhá 1, Praha"))).body, same, "stejná odpověď, i když se nic neposlalo");
  assert.equal(ctx.sent.length, 1, "o milisekundu dřív ještě ne");
  clock.now = t0 + 10 * MIN;
  assert.deepEqual((await ctx.post(place("Dlouhá 1, Praha"))).body, same);
  assert.equal(ctx.sent.length, 2, "přesně po 10 minutách znovu");
  assert.equal(await rowCount(ctx.db), 1, "starý čekající odběr nahrazen novým");
  const oldId = ctx.confirmLink(ctx.sent[0]).searchParams.get("id");
  assert.equal(await ctx.db.prepare("SELECT 1 FROM odbery WHERE id = ?").bind(oldId).first(), null);
  assert.notEqual(ctx.confirmLink(ctx.sent[1]).searchParams.get("id"), oldId);
  // starý odkaz z prvního e-mailu už neplatí, nový ano
  const oldLink = ctx.confirmLink(ctx.sent[0]);
  assert.equal((await handleConfirm(new Request(oldLink, { method: "POST" }), ctx.env, oldLink)).status, 404);
  const newLink = ctx.confirmLink(ctx.sent[1]);
  assert.equal((await handleConfirm(new Request(newLink, { method: "POST" }), ctx.env, newLink)).status, 200);
  assert.equal((await ctx.db.prepare("SELECT confirmed FROM odbery").first()).confirmed, 1);
});

test("e-mail: nejvýš 3 potvrzovací e-maily za 24 h na adresu (okno se posouvá), jiná adresa má vlastní limit", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  const clock = clockOf(t);
  const t0 = clock.now;
  const names = ["A 1, Praha", "B 2, Praha", "C 3, Praha", "D 4, Praha", "E 5, Praha"];
  for (const [i, n] of names.slice(0, 3).entries()) {
    clock.now = t0 + i * 11 * MIN;
    await ctx.post(place(n));
  }
  assert.equal(ctx.sent.length, 3);
  clock.now = t0 + 40 * MIN;
  await ctx.post(place(names[3]));
  assert.equal(ctx.sent.length, 3, "čtvrtý za den ne");
  assert.equal(await rowCount(ctx.db), 3, "ani se neuloží");
  // jiná schránka má vlastní počítadlo
  await ctx.post({ ...place(names[3]), email: "jina@example.cz" });
  assert.equal(ctx.sent.length, 4);
  // těsně před uplynutím 24 h od prvního e-mailu pořád ne, těsně po ano
  clock.now = t0 + 24 * 60 * MIN - 1;
  await ctx.post(place(names[3]));
  assert.equal(ctx.sent.length, 4);
  clock.now = t0 + 24 * 60 * MIN;
  await ctx.post(place(names[3]));
  assert.equal(ctx.sent.length, 5);
  assert.equal(ctx.sent[4].to[0], "obet@example.cz");
  assert.match(ctx.sent[4].subject, /D 4/);
  // ale pátý e-mail téhož dne už ne (v okně jsou 2. a 3. + nový = 3)
  clock.now = t0 + 24 * 60 * MIN + 2000;
  await ctx.post(place(names[4]));
  assert.equal(ctx.sent.length, 5);
});

test("e-mail: nejvýš 5 adres na jednu schránku, opakování už hlídané adresy ale projde", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  const clock = clockOf(t);
  const t0 = clock.now;
  const DAY = 24 * 60 * MIN;
  for (const [i, n] of ["A 1, Praha", "B 2, Praha", "C 3, Praha", "D 4, Praha", "E 5, Praha"].entries()) {
    clock.now = t0 + Math.floor(i / 3) * (DAY + MIN) + (i % 3) * 11 * MIN; // po třech se okno 24 h uvolní
    await ctx.post(place(n));
  }
  assert.equal(ctx.sent.length, 5);
  assert.equal(await rowCount(ctx.db), 5);
  clock.now = t0 + DAY + 40 * MIN; // čekající odběry se mažou až po 48 h (new Date() v odběru se neposouvá, počítá se od t0)
  const r = await ctx.post(place("F 6, Praha"));
  assert.deepEqual(r.body, { ok: true, pending: true, channel: "email", nazev: "F 6, Praha" });
  assert.equal(ctx.sent.length, 5, "šestá adresa ne");
  assert.equal(await rowCount(ctx.db), 5);
  await ctx.post(place("A 1, Praha")); // už hlídaná (čeká na potvrzení) – nové potvrzení
  assert.equal(ctx.sent.length, 6);
  assert.equal(await rowCount(ctx.db), 5);
});

test("e-mail: už potvrzený odběr zůstane potvrzený i po čase a nic se neposílá", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  const clock = clockOf(t);
  await ctx.post(place("Dlouhá 1, Praha"));
  const link = ctx.confirmLink(ctx.sent[0]);
  await handleConfirm(new Request(link, { method: "POST" }), ctx.env, link);
  const id = link.searchParams.get("id");
  const before = ctx.sent.length; // potvrzovací e-mail + uvítací zpráva
  clock.now += 3 * 24 * 60 * MIN;
  const again = await ctx.post(place("Dlouhá 1, Praha"));
  assert.deepEqual(again.body, { ok: true, pending: true, channel: "email", nazev: "Dlouhá 1, Praha" });
  assert.equal(ctx.sent.length, before);
  assert.equal(await rowCount(ctx.db), 1);
  const row = await ctx.db.prepare("SELECT id, confirmed FROM odbery").first();
  assert.deepEqual([row.id, row.confirmed], [id, 1], "tentýž odběr, stále potvrzený");
  // druhé kliknutí na odkaz: odběr je aktivní, nic se nemění
  const html = await (await handleConfirm(new Request(link), ctx.env, link)).text();
  assert.match(html, /Odběr je aktivní/);
  assert.match(html, /Dlouhá 1, Praha/);
});

test("e-mail: předmět potvrzení bez konců řádků a celý výstup přesně", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  await ctx.post(place("Dlouhá 1\r\nBcc: x@y.cz, Praha"));
  assert.equal(ctx.sent[0].subject, "Potvrďte upozornění na výpadky – Dlouhá 1 Bcc: x@y.cz");
  assert.deepEqual(ctx.sent[0].to, ["obet@example.cz"]);
  assert.equal(ctx.sent[0].from, "vypadlo.cz <upozorneni@vypadlo.cz>");
  const { sendEmail } = await import("../src/email.js");
  const got = [];
  const env = { MAIL_FROM: "a <a@b.cz>", EMAIL: { send: async (m) => got.push(m) } };
  await sendEmail(env, { to: "x@y.cz", subject: "A\r\n\r\nB\nC\rD", html: "h", text: "t" });
  await sendEmail(env, { to: "x@y.cz", subject: "x".repeat(300), html: "h", text: "t" });
  assert.equal(got[0].subject, "A B C D");
  assert.equal(got[1].subject.length, 200);
  assert.equal(got[0].replyTo, undefined);
  assert.equal(got[0].headers["List-Unsubscribe"], undefined);
});

test("sendEmail přes Resend: hlavičky, příjemce jako pole, chyba s kódem a začátkem odpovědi, bez konfigurace výjimka", async (t) => {
  const { sendEmail } = await import("../src/email.js");
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let seen;
  let status = 200;
  globalThis.fetch = async (url, init) => ((seen = { url, init, body: JSON.parse(init.body) }), new Response("y".repeat(400), { status }));
  const env = { RESEND_API_KEY: "klic", MAIL_FROM: "vypadlo.cz <upozorneni@vypadlo.cz>", MAIL_REPLY_TO: "r@vypadlo.cz" };
  await sendEmail(env, { to: "a@b.cz", subject: "Ahoj", html: "<p>h</p>", text: "t", unsubscribeUrl: "https://vypadlo.cz/u" });
  assert.equal(seen.url, "https://api.resend.com/emails");
  assert.equal(seen.init.method, "POST");
  assert.equal(seen.init.headers.Authorization, "Bearer klic");
  assert.equal(seen.init.headers["Content-Type"], "application/json");
  assert.deepEqual(seen.body, { from: "vypadlo.cz <upozorneni@vypadlo.cz>", to: ["a@b.cz"], subject: "Ahoj", html: "<p>h</p>", text: "t", headers: { "Auto-Submitted": "auto-generated", "List-Unsubscribe": "<https://vypadlo.cz/u>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }, reply_to: "r@vypadlo.cz" });
  await sendEmail({ ...env, MAIL_REPLY_TO: undefined }, { to: "a@b.cz", subject: "Ahoj", html: "h", text: "t" });
  assert.equal("reply_to" in seen.body, false);
  assert.equal("List-Unsubscribe" in seen.body.headers, false);
  status = 500;
  await assert.rejects(sendEmail(env, { to: "a@b.cz", subject: "x", html: "h", text: "t" }), (e) => e.message === `Resend 500: ${"y".repeat(200)}`);
  await assert.rejects(sendEmail({}, { to: "a@b.cz", subject: "x", html: "h", text: "t" }), /E-mail není nastavený/);
  // Email Service: chyba nese kód, přesný text a příznak zrušeného odběru
  const failing = (e) => ({ MAIL_FROM: "a <a@b.cz>", EMAIL: { send: async () => Promise.reject(e) } });
  const msg = { to: "x@y.cz", subject: "s", html: "h", text: "t" };
  await assert.rejects(sendEmail(failing(Object.assign(new Error("denní limit"), { code: "E_DAILY_LIMIT_EXCEEDED" })), msg), (e) => e.message === "Email Service E_DAILY_LIMIT_EXCEEDED: denní limit" && e.code === "E_DAILY_LIMIT_EXCEEDED" && e.gone === false);
  await assert.rejects(sendEmail(failing(new Error("bez kódu")), msg), (e) => e.message === "Email Service : bez kódu" && e.code === undefined && e.gone === false);
  await assert.rejects(sendEmail(failing(Object.assign(new Error("x".repeat(300)), { code: "E_X" })), msg), (e) => e.message === `Email Service E_X: ${"x".repeat(200)}`);
  await assert.rejects(sendEmail(failing(Object.assign(new Error("potlačeno"), { code: "E_RECIPIENT_SUPPRESSED" })), msg), (e) => e.gone === true);
  await assert.rejects(sendEmail(failing("holý text"), msg), (e) => e.message === "Email Service : holý text");
});

test("sameToken: shodné neprázdné řetězce, jinak ne (délka, jeden znak, předpona, prázdné, čísla)", () => {
  assert.equal(sameToken("abc", "abc"), true);
  assert.equal(sameToken("h:Zm9vYmFy", "h:Zm9vYmFy"), true);
  assert.equal(sameToken("ěščř", "ěščř"), true);
  assert.equal(sameToken("abc", "abd"), false);
  assert.equal(sameToken("abc", "xbc"), false, "liší se první znak");
  assert.equal(sameToken("abc", "abx"), false, "liší se poslední znak");
  assert.equal(sameToken("abc", "abcd"), false);
  assert.equal(sameToken("abcd", "abc"), false);
  assert.equal(sameToken("abc", "ab"), false, "předpona");
  assert.equal(sameToken("abc", "ABC"), false);
  assert.equal(sameToken("", ""), false);
  assert.equal(sameToken("", "x"), false);
  assert.equal(sameToken("x", ""), false);
  assert.equal(sameToken(undefined, undefined), false);
  assert.equal(sameToken(null, "null"), false);
  assert.equal(sameToken(undefined, "x"), false);
  assert.equal(sameToken(0, "0"), false, "0 je prázdná hodnota");
  assert.equal(sameToken(123, "123"), true);
  assert.equal(sameToken("a".repeat(500), "a".repeat(499) + "b"), false);
});

test("doména bez pošty: NXDOMAIN, bez MX i A, „null MX“ se odmítne; MX nebo jen A projde; chyba DNS neblokuje", async (t) => {
  const { domainAcceptsMail } = await import("../src/email.js");
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  const urls = [];
  let dns;
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    const u = new URL(url);
    const r = dns(u.searchParams.get("name"), u.searchParams.get("type"));
    if (r instanceof Error) throw r;
    return Response.json(r);
  };
  const mx = (data) => ({ Status: 0, Answer: [{ type: 15, data }] });
  dns = (name, type) => (name === "nx.example" ? { Status: 3 } : name === "mx.example" ? (type === "MX" ? mx("10 mail.example.") : { Status: 0 }) : name === "nullmx.example" ? mx("0 .") : name === "nullmx2.example" ? mx("0 ") : name === "onlya.example" ? (type === "MX" ? { Status: 0 } : { Status: 0, Answer: [{ type: 1, data: "1.2.3.4" }] }) : name === "cname.example" ? (type === "MX" ? { Status: 0 } : { Status: 0, Answer: [{ type: 5, data: "x." }] }) : name === "mixed.example" ? { Status: 0, Answer: [{ type: 15, data: "0 ." }, { type: 15, data: "10 m.example." }] } : name === "err.example" ? new Error("DNS padlo") : { Status: 0 });
  assert.equal(await domainAcceptsMail("a@nx.example"), false);
  assert.equal(await domainAcceptsMail("a@mx.example"), true);
  assert.equal(await domainAcceptsMail("a@onlya.example"), true, "bez MX stačí A záznam");
  assert.equal(await domainAcceptsMail("a@nullmx.example"), false, "null MX = „nepřijímáme poštu“");
  assert.equal(await domainAcceptsMail("a@mixed.example"), true, "null MX vedle skutečného MX");
  assert.equal(await domainAcceptsMail("a@nic.example"), false, "bez MX a bez A");
  assert.equal(await domainAcceptsMail("a@cname.example"), false, "jen CNAME bez A není adresa");
  assert.equal(await domainAcceptsMail("a@err.example"), true, "chyba DNS: kontrola je jen proti překlepům");
  assert.ok(urls[0].startsWith("https://cloudflare-dns.com/dns-query?name=nx.example&type=MX"));
  assert.ok(urls.some((u) => u.includes("name=onlya.example&type=A")));
  assert.ok(!urls.some((u) => u.includes("name=mx.example&type=A")), "s MX se na A neptá");
});

test("e-mail na doménu bez pošty: chyba 400 s vysvětlením, nic se neuloží ani neodešle", async (t) => {
  const ctx = await setup(t);
  if (!ctx) return;
  const r = await ctx.post({ ...place("Dlouhá 1, Praha"), email: "nekdo@neexistuje.invalid" });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, "Na tuto doménu nejde doručit e-mail – zkontrolujte prosím překlep.");
  assert.equal(ctx.sent.length, 0);
  assert.equal(await rowCount(ctx.db), 0);
  const bad = await ctx.post({ ...place("Dlouhá 1, Praha"), email: "bez-zavinace" });
  assert.deepEqual([bad.status, bad.body.error], [400, "Zadejte platný e-mail."]);
  const ok = await ctx.post({ ...place("Dlouhá 1, Praha"), email: "  Velke@Example.CZ " });
  assert.equal(ok.status, 200);
  assert.equal(ctx.sent[0].to[0], "velke@example.cz", "e-mail se ořízne a převede na malá písmena");
});

test("turnstileOk: neplatný token se ani neověřuje, ověření posílá tajný klíč, token a IP; chyba = zamítnuto", async (t) => {
  const { turnstileOk } = await import("../src/subscribe.js");
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let calls = [];
  let reply = { success: true };
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), form: Object.fromEntries(init.body.entries()), method: init.method });
    if (reply instanceof Error) throw reply;
    return typeof reply === "string" ? new Response(reply) : Response.json(reply);
  };
  const env = { TURNSTILE_SECRET: "tajne" };
  assert.equal(await turnstileOk(env, "tok", "1.2.3.4"), true);
  assert.deepEqual(calls[0], { url: "https://challenges.cloudflare.com/turnstile/v0/siteverify", method: "POST", form: { secret: "tajne", response: "tok", remoteip: "1.2.3.4" } });
  await turnstileOk(env, "tok", null);
  assert.deepEqual(calls[1].form, { secret: "tajne", response: "tok" }, "bez IP se remoteip neposílá");
  calls = [];
  for (const bad of [undefined, null, "", 123, {}, "x".repeat(2049)]) assert.equal(await turnstileOk(env, bad, "1.2.3.4"), false, String(bad).slice(0, 10));
  assert.equal(calls.length, 0, "neplatný token se neposílá Cloudflare");
  assert.equal(await turnstileOk(env, "x".repeat(2048), null), true, "2048 znaků je ještě v pořádku");
  reply = { success: false };
  assert.equal(await turnstileOk(env, "tok", null), false);
  reply = { success: "true" };
  assert.equal(await turnstileOk(env, "tok", null), false, "jen booleovské true");
  reply = {};
  assert.equal(await turnstileOk(env, "tok", null), false);
  reply = "ne-json";
  assert.equal(await turnstileOk(env, "tok", null), false);
  reply = new Error("síť");
  assert.equal(await turnstileOk(env, "tok", null), false);
});

test("Turnstile: odpověď s vysvětlením, bez klíče v prostředí se neověřuje, ověření dostane IP návštěvníka", async (t) => {
  const ctx = await setup(t, { TURNSTILE_SECRET: "ts-secret" });
  if (!ctx) return;
  const real = globalThis.fetch;
  const forms = [];
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("turnstile/v0/siteverify")) return (forms.push(Object.fromEntries(init.body.entries())), Response.json({ success: init.body.get("response") === "dobry" }));
    return real(url, init);
  };
  const r1 = await ctx.post({ ...place("Dlouhá 1, Praha"), turnstile: "spatny" });
  assert.deepEqual([r1.status, r1.body.error], [400, "Ověření, že nejste robot, se nepovedlo. Zkuste to prosím znovu."]);
  const r2 = await ctx.post(place("Dlouhá 1, Praha"));
  assert.equal(r2.status, 400);
  assert.equal(forms.length, 1, "bez tokenu se Cloudflare ani neptá");
  assert.equal(await rowCount(ctx.db), 0);
  const r3 = await ctx.post({ ...place("Dlouhá 1, Praha"), turnstile: "dobry" });
  assert.equal(r3.status, 200);
  assert.match(forms[1].remoteip, /^10\.0\.\d+\.\d+$/, "IP z hlavičky CF-Connecting-IP");
  assert.equal(forms[1].secret, "ts-secret");
  // bez TURNSTILE_SECRET se kontrola nespouští
  const plain = await setup(t);
  const r4 = await plain.post(place("Krátká 2, Praha"));
  assert.equal(r4.status, 200);
  assert.equal(forms.length, 2);
});

test("pushEnabled: potřeba oba klíče VAPID", async () => {
  const { pushEnabled } = await import("../src/subscribe.js");
  assert.equal(pushEnabled({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_JWK: "b" }), true);
  assert.equal(pushEnabled({ VAPID_PUBLIC_KEY: "a" }), false);
  assert.equal(pushEnabled({ VAPID_PRIVATE_JWK: "b" }), false);
  assert.equal(pushEnabled({}), false);
  assert.equal(pushEnabled({ VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_JWK: "b" }), false);
});
