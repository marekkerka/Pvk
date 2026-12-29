import { getData } from "./data.js";
import {
  newSubscription,
  computeState,
  summaryMessage,
  sendNotification,
  inCzechia,
  MAX_SUBS,
} from "./notify.js";
import { emailEnabled, emailAllowed, isValidEmail, confirmEmail, sendEmail, emailFields, emailHash, subEmail, domainAcceptsMail } from "./email.js";
import { hmac, hashToken, tokenMatches, randomToken, sameString } from "./crypto.js";
import { isValidSubscription } from "./webpush.js";
import { storeFor } from "./store.js";
import { SPRITE, siteHeader, siteFooter } from "./icons.js";

export const pushEnabled = (env) => Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_JWK);

const MAX_PER_EMAIL = 5;
// potvrzovací e-maily na jednu adresu: nejvýš 1 za 10 min pro stejné místo a 3 za 24 h celkem (proti zahlcení cizí schránky, ADR 0027)
const CONFIRM_COOLDOWN_MS = 10 * 60 * 1000;
const CONFIRM_PER_DAY = 3;
const DAY_MS = 24 * 3600 * 1000;

/** Porovnání tokenů v konstantním čase. */
export const sameToken = sameString;

/** Ověří token Turnstile (siteverify, 1 požadavek). */
export async function turnstileOk(env, token, ip) {
  if (!token || typeof token !== "string" || token.length > 2048) return false;
  try {
    const form = new FormData();
    form.append("secret", env.TURNSTILE_SECRET);
    form.append("response", token);
    if (ip) form.append("remoteip", ip);
    // limit: návštěvník čeká na odpověď formuláře (ADR 0046)
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, signal: AbortSignal.timeout(5000) });
    const d = await r.json();
    return d.success === true;
  } catch {
    return false;
  }
}

/** Nový odběr: do D1 jde jen hash tokenu, prohlížeč dostane token čitelně (jen jednou, v odpovědi). */
async function protectToken(sub) {
  const raw = sub.token;
  sub.token = await hashToken(raw);
  return raw;
}
const MAX_PER_DEVICE = 10;
const IP_LIMIT = 10; // pokusů o přihlášení za hodinu z jedné IP (v rámci isolate)
const ipHits = new Map();

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * Potvrzení e-mailu v jiné kartě téhož prohlížeče: přepne uložený stav adresy v localStorage z „čeká na potvrzení“
 * na zapnuté (otevřená karta s mapou to zachytí událostí „storage“). Prohlížeč id e-mailového odběru nezná
 * (ADR 0027), takže stav jinak ověřit nejde – karta otevřená od přihlášení ukazovala „čeká“ i po potvrzení.
 */
export function markConfirmedScript(nazev) {
  const n = JSON.stringify(String(nazev)).replace(/</g, "\\u003c");
  return `<script>try{var k="pvk-alert:odbery",s=JSON.parse(localStorage.getItem(k)||"{}")||{},n=${n};if(s[n]&&s[n].channel==="email"&&s[n].pending){s[n].pending=false;localStorage.setItem(k,JSON.stringify(s))}}catch(e){}</script>`;
}

function page(title, bodyHtml, status = 200) {
  return new Response(
    `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} – vypadlo.cz</title><link rel="stylesheet" href="/style.css"></head>
<body>${SPRITE}${siteHeader()}<main><div class="wrap stack"><section class="card stack msg-page"><h1>${esc(title)}</h1>${bodyHtml}
<p class="msg-back"><a href="/">← Zpět na mapu</a></p></section></div></main>${siteFooter()}</body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

async function rateLimited(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  // globální limit Cloudflare (počítá se v rámci lokality, ne jen jednoho isolate)
  if (env.SUBSCRIBE_LIMITER) {
    try {
      const { success } = await env.SUBSCRIBE_LIMITER.limit({ key: ip });
      if (!success) return true;
    } catch {
      /* limiter nedostupný – zůstane limit v isolate */
    }
  }
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < 3600 * 1000);
  hits.push(now);
  ipHits.set(ip, hits);
  return hits.length > IP_LIMIT;
}

async function sendWelcome(env, sub) {
  try {
    const data = await getData();
    await sendNotification(env, sub, summaryMessage(sub, computeState(sub, data)));
  } catch {
    /* odběr platí i bez uvítací zprávy */
  }
}

/** Výchozí stav nového (potvrzeného) odběru – cron pak hlásí změny už od první minuty. */
async function saveBaseline(store, sub) {
  try {
    await store.saveStates({ [sub.id]: computeState(sub, await getData()) }, []);
  } catch {
    /* stav uloží první běh cronu */
  }
}

/**
 * POST /api/subscribe {channel: "push"|"email"|"ntfy", nazev, lat, lon, subscription?, email?}
 * GET /api/subscribe?id&token (stav), DELETE /api/subscribe?id&token
 */
export async function handleSubscribe(request, env, url, origin = url.origin) {
  const store = storeFor(env);
  if (!store) return json({ error: "Upozornění nejsou na tomto serveru zapnutá." }, 501);

  if (request.method === "GET" || request.method === "DELETE") {
    const id = url.searchParams.get("id") || "";
    const token = url.searchParams.get("token") || "";
    const sub = await store.getSub(id);
    if (!sub || !(await tokenMatches(sub.token, token))) return json({ active: false }, request.method === "GET" ? 200 : 404);
    if (request.method === "GET") {
      const email = sub.channel === "email" ? await subEmail(env, sub).catch(() => null) : null;
      return json({ active: true, confirmed: sub.confirmed, channel: sub.channel, topic: sub.topic, email, nazev: sub.nazev });
    }
    await store.deleteSub(id);
    return json({ active: false });
  }

  if (request.method !== "POST") return json({ error: "Metoda není povolena" }, 405);
  if (await rateLimited(request, env)) return json({ error: "Příliš mnoho pokusů, zkuste to později." }, 429);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Neplatný požadavek" }, 400);
  }
  // Jediný kanál pro nové odběry je e-mail (ADR 0028); stávající push a ntfy odběry dál fungují a jdou zrušit
  const channel = body.channel === "email" ? "email" : null;
  if (!channel) return json({ error: "Upozornění zasíláme jen e-mailem (channel: \"email\")." }, 400);
  const email = channel === "email" ? String(body.email || "").trim().toLowerCase() : null;
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const nazev = String(body.nazev || "").slice(0, 160);
  const plna = body.plna ? String(body.plna).slice(0, 200) : null; // plná adresa z RÚIAN (ulice, č. p., část obce)
  // kód adresního místa RÚIAN – adresa nezávislá na dodavatelích dat (ADR 0047), pro budoucí přesné párování
  const kod = /^\d{1,10}$/.test(String(body.kod ?? "")) ? Number(body.kod) : null;

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !inCzechia(lat, lon) || !nazev) {
    return json({ error: "Adresa musí být v Česku." }, 400);
  }
  if (channel === "push") {
    if (!pushEnabled(env)) return json({ error: "Push upozornění nejsou na tomto serveru zapnutá." }, 501);
    if (!isValidSubscription(body.subscription)) return json({ error: "Neplatný odběr push upozornění." }, 400);
  }
  if (channel === "email") {
    if (!emailEnabled(env)) return json({ error: "E-mailová upozornění zatím nejsou zapnutá." }, 501);
    if (!isValidEmail(email)) return json({ error: "Zadejte platný e-mail." }, 400);
    // Turnstile: robot nesmí rozesílat potvrzovací e-maily na cizí adresy (ADR 0027)
    if (env.TURNSTILE_SECRET && !(await turnstileOk(env, body.turnstile, request.headers.get("CF-Connecting-IP")))) {
      return json({ error: "Ověření, že nejste robot, se nepovedlo. Zkuste to prosím znovu." }, 400);
    }
    if (!(await domainAcceptsMail(email))) return json({ error: "Na tuto doménu nejde doručit e-mail – zkontrolujte prosím překlep." }, 400);
  }

  await store.prunePending();
  if ((await store.count()).total >= MAX_SUBS) return json({ error: "Kapacita upozornění je teď plná, zkuste to později." }, 503);

  const subscription = channel === "push" ? { endpoint: body.subscription.endpoint, keys: { p256dh: body.subscription.keys.p256dh, auth: body.subscription.keys.auth } } : null;

  if (channel === "push") {
    // stejné zařízení a stejná adresa -> jen obnovit klíče
    const mine = await store.findByEndpoint(subscription.endpoint);
    const dup = mine.find((s) => s.nazev === nazev);
    if (dup) {
      dup.subscription = subscription;
      if (plna) dup.plna = plna;
      if (kod) dup.kod = kod;
      if (body.lang) dup.lang = body.lang === "en" ? "en" : "cs";
      // nový token (v D1 je jen hash, starý zpět vrátit nejde)
      dup.token = randomToken();
      const raw = await protectToken(dup);
      await store.saveSub(dup);
      return json({ ok: true, channel, id: dup.id, token: raw, nazev, alreadyActive: true });
    }
    if (mine.length >= MAX_PER_DEVICE) return json({ error: `Na jednom zařízení lze hlídat nejvýš ${MAX_PER_DEVICE} adres.` }, 400);
  }
  if (channel === "email") return subscribeEmail(env, store, { nazev, plna, kod, lat, lon, origin, email, lang: body.lang });

  const sub = newSubscription({ nazev, plna, kod, lat, lon, origin, channel, email, subscription, lang: body.lang });
  const rawToken = await protectToken(sub);
  await store.saveSub(sub);

  // Push: žádné upozornění hned po povolení (Android takové hlásí jako možný spam).
  // Potvrzení ukáže stránka; zkušební zprávu pošleme jen na výslovnou žádost (/api/test-push).
  if (channel === "ntfy") await sendWelcome(env, sub);
  await saveBaseline(store, sub);
  return json({ ok: true, channel, id: sub.id, token: rawToken, topic: sub.topic, nazev });
}

/**
 * E-mailový odběr (double opt-in, ADR 0027). Odpověď je vždy stejná a bez id a tokenu – nesmí prozradit,
 * jestli e-mail už něco hlídá, a potvrdit odběr smí jen ten, kdo má přístup ke schránce (odkaz s
 * `confirmToken`, který jde jen e-mailem). Potvrzovacích e-mailů na jednu adresu je omezený počet.
 */
async function subscribeEmail(env, store, { nazev, plna, kod = null, lat, lon, origin, email, lang }) {
  const reply = json({ ok: true, pending: true, channel: "email", nazev });
  if (!emailAllowed(env, email)) return reply; // beta: mimo povolené adresy nic neposíláme
  const now = Date.now();
  const recent = (list) => (list || []).filter((t) => now - Date.parse(t) < DAY_MS);
  const mine = await store.findByEmail(email, await emailHash(env, email));
  const dup = mine.find((s) => s.nazev === nazev);
  if (dup?.confirmed) return reply;
  if (!dup && mine.length >= MAX_PER_EMAIL) return reply;
  if (mine.flatMap((s) => recent(s.confirmSends)).length >= CONFIRM_PER_DAY) return reply;
  if (dup && recent(dup.confirmSends).some((t) => now - Date.parse(t) < CONFIRM_COOLDOWN_MS)) return reply;

  // znovu poslat potvrzení = nový čekající odběr (nové datum pro mazání neověřených), historie odeslání zůstává
  if (dup) await store.deleteSub(dup.id);
  const sub = newSubscription({ nazev, plna, kod, lat, lon, origin, channel: "email", email, lang });
  try {
    Object.assign(sub, await emailFields(env, email)); // se secrety jen šifrovaně + slepý index
  } catch (err) {
    console.log(JSON.stringify({ subscribe: String(err.message || err).slice(0, 80) }));
    return json({ error: "E-mailová upozornění teď nejdou zapnout, zkuste to prosím později." }, 503);
  }
  await protectToken(sub); // token e-mailového odběru nikdo nedostane – odhlášení jde podepsaným odkazem
  const confirmRaw = randomToken();
  sub.confirmHash = await hashToken(confirmRaw);
  sub.confirmSends = [...recent(dup?.confirmSends), new Date(now).toISOString()];
  await store.saveSub(sub);
  try {
    const confirmUrl = `${origin}/api/confirm?id=${sub.id}&token=${confirmRaw}`;
    await sendEmail(env, { to: email, ...confirmEmail({ nazev, confirmUrl }) });
  } catch {
    await store.deleteSub(sub.id);
    return json({ error: "Potvrzovací e-mail se nepodařilo odeslat, zkuste to později." }, 502);
  }
  return reply;
}

const testHits = new Map();

/** POST /api/test-push?id&token – zkušební upozornění, jen když o něj uživatel klepne (max. 1× za minutu). */
export async function handleTestPush(request, env, url) {
  // upozornění v prohlížeči jsou vypnutá (ADR 0028)
  if (request) return json({ error: "Upozornění v prohlížeči už neposíláme – přihlaste se prosím e-mailem." }, 410);
  if (request.method !== "POST") return json({ error: "Metoda není povolena" }, 405);
  const store = storeFor(env);
  const id = url.searchParams.get("id") || "";
  const sub = store ? await store.getSub(id) : null;
  if (!sub || !(await tokenMatches(sub.token, url.searchParams.get("token"))) || sub.channel !== "push") return json({ error: "Odběr nenalezen" }, 404);
  const last = testHits.get(id) || 0;
  if (Date.now() - last < 60 * 1000) return json({ error: "Zkušební upozornění jde poslat jednou za minutu." }, 429);
  testHits.set(id, Date.now());
  const name = String(sub.nazev || "").replace(/, Praha$/, "");
  try {
    const r = await sendNotification(env, sub, {
      title: "Zkušební upozornění",
      message: `Funguje to. Takhle dáme vědět, když na adrese ${name} začne výpadek vody, změní se jeho konec nebo voda znovu poteče.`,
      tags: ["test"],
      priority: 3,
    });
    if (r?.gone) {
      await store.deleteSub(id);
      return json({ error: "Upozornění v tomto prohlížeči už neplatí, zapněte je prosím znovu." }, 410);
    }
  } catch {
    return json({ error: "Zkušební upozornění se nepodařilo odeslat." }, 502);
  }
  return json({ ok: true });
}

/**
 * GET zobrazí stránku, která potvrzení hned odešle JavaScriptem (POST) – pro člověka jeden klik z e-mailu.
 * Samotný GET nepotvrzuje: odkazy v e-mailech otevírají i antispamové skenery (bez JS); bez JS zůstává tlačítko.
 */
export async function handleConfirm(request, env, url) {
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const store = storeFor(env);
  const sub = store ? await store.getSub(id) : null;
  // potvrzuje jen jednorázový token z e-mailu (ne token, který zná prohlížeč)
  // starší čekající odběry mají potvrzovací token čitelně (confirmToken), nové jen hash (confirmHash)
  if (!sub || !(await tokenMatches(sub.confirmHash || sub.confirmToken, token))) {
    return page("Odkaz neplatí", "<p>Odkaz vypršel nebo byl odběr zrušen. Přihlaste se prosím znovu.</p>", 404);
  }
  if (sub.confirmed) return page("Odběr je aktivní", `<p>Upozornění pro <strong>${esc(sub.nazev)}</strong> už chodí.</p>${markConfirmedScript(sub.nazev)}`);
  if (request.method !== "POST") {
    return page(
      "Potvrdit odběr",
      `<dl class="msg-facts"><dt>Adresa</dt><dd>${esc(sub.nazev)}</dd><dt>E-mail</dt><dd>${esc(await subEmail(env, sub))}</dd></dl>
       <p>Pošleme vám zprávu, jen když se na adrese něco stane: začne výpadek vody, elektřiny nebo tepla, změní se odhad konce, přijede cisterna, nebo je ohlášená odstávka.</p>
       <form method="post" class="msg-actions" id="confirm-form"><button type="submit" class="btn">Ano, posílat upozornění</button></form>
       <p class="note">Odhlásit se můžete odkazem v každém e-mailu. <a href="/soukromi">Jak zacházíme s údaji</a></p>
       <script>document.getElementById("confirm-form").querySelector("button").textContent = "Potvrzuji…";document.getElementById("confirm-form").submit();</script>`,
    );
  }
  sub.confirmed = true;
  sub.confirmedAt = new Date().toISOString();
  sub.consentV = 1; // verze textu souhlasu (/soukromi)
  await store.saveSub(sub);
  await sendWelcome(env, sub);
  await saveBaseline(store, sub);
  return page(
    "Hotovo, odběr je aktivní",
    `<p>Upozornění pro <strong>${esc(sub.nazev)}</strong> budou chodit na <strong>${esc(await subEmail(env, sub))}</strong>.</p>
     <p class="note">Každý e-mail obsahuje odkaz na odhlášení.</p>${markConfirmedScript(sub.nazev)}`,
  );
}

/** Roční ověření zájmu: GET stránka odešle POST sama (jako potvrzení), POST prodlouží odběr o rok. */
export async function handleReconfirm(request, env, url) {
  const { reconfirmSig } = await import("./reconfirm.js");
  const id = url.searchParams.get("id") || "";
  const sig = url.searchParams.get("sig") || "";
  const store = storeFor(env);
  const sub = store ? await store.getSub(id) : null;
  const ok = sub && env.UNSUB_KEY && sameString(sig, await reconfirmSig(env, id));
  if (!ok) return page("Odkaz neplatí", "<p>Odběr už neexistuje – přihlaste se prosím znovu na mapě.</p>", 404);
  if (request.method !== "POST") {
    return page(
      "Posílat upozornění dál",
      `<dl class="msg-facts"><dt>Adresa</dt><dd>${esc(sub.nazev)}</dd></dl>
       <form method="post" class="msg-actions" id="confirm-form"><button type="submit" class="btn">Ano, posílejte dál</button></form>
       <script>document.getElementById("confirm-form").querySelector("button").textContent = "Potvrzuji…";document.getElementById("confirm-form").submit();</script>`,
    );
  }
  sub.reconfirmedAt = new Date().toISOString();
  delete sub.reconfirmAskedAt;
  await store.saveSub(sub);
  return page("Díky, upozornění budou chodit dál", `<p>Pro <strong>${esc(sub.nazev)}</strong> vám dál budeme psát. Znovu se zeptáme za rok.</p>`);
}

/** GET zobrazí tlačítko, POST odhlásí (POST podporuje i one-click odhlášení v poštovních klientech). */
export async function handleUnsubscribe(request, env, url) {
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const store = storeFor(env);
  const sub = store ? await store.getSub(id) : null;
  const sig = url.searchParams.get("sig") || "";
  const ok = sub && ((sig && env.UNSUB_KEY && sameString(sig, await hmac(env.UNSUB_KEY, `unsub:${sub.id}`))) || (token && (await tokenMatches(sub.token, token))));
  if (!ok) return page("Odhlášeno", "<p>Tento odběr už neexistuje.</p>");
  if (request.method !== "POST") {
    return page(
      "Odhlásit upozornění",
      `<p>Zrušit upozornění pro <strong>${esc(sub.nazev)}</strong>?</p>
       <form method="post" class="msg-actions" action="${esc(url.pathname + url.search)}"><button type="submit" class="btn">Odhlásit</button></form>`,
    );
  }
  await store.deleteSub(id);
  return page("Odhlášeno", `<p>Upozornění pro <strong>${esc(sub.nazev)}</strong> už chodit nebudou.</p>`);
}
