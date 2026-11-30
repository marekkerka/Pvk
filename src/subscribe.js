import { getData } from "./data.js";
import {
  newSubscription,
  computeState,
  summaryMessage,
  sendNotification,
  inCzechia,
  unsubscribeUrl,
  MAX_SUBS,
} from "./notify.js";
import { emailEnabled, isValidEmail, confirmEmail, sendEmail } from "./email.js";
import { isValidSubscription } from "./webpush.js";
import { storeFor } from "./store.js";
import { SPRITE, siteHeader, siteFooter } from "./icons.js";

export const pushEnabled = (env) => Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_JWK);

const MAX_PER_EMAIL = 5;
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

function page(title, bodyHtml, status = 200) {
  return new Response(
    `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} – vypadlo.cz</title><link rel="stylesheet" href="/style.css"></head>
<body>${SPRITE}${siteHeader()}<main><div class="wrap stack"><section class="card"><h1 style="font-size:var(--fs-xl)">${esc(title)}</h1>${bodyHtml}
<p><a href="/">Zpět na mapu</a></p></section></div></main>${siteFooter()}</body></html>`,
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
    if (!sub || sub.token !== token) return json({ active: false }, request.method === "GET" ? 200 : 404);
    if (request.method === "GET") {
      return json({ active: true, confirmed: sub.confirmed, channel: sub.channel, topic: sub.topic, email: sub.email, nazev: sub.nazev });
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
  const channel = ["push", "email", "ntfy"].includes(body.channel) ? body.channel : "push";
  const email = channel === "email" ? String(body.email || "").trim().toLowerCase() : null;
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const nazev = String(body.nazev || "").slice(0, 160);
  const plna = body.plna ? String(body.plna).slice(0, 200) : null; // plná adresa z RÚIAN (ulice, č. p., část obce)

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
      if (body.lang) dup.lang = body.lang === "en" ? "en" : "cs";
      await store.saveSub(dup);
      return json({ ok: true, channel, id: dup.id, token: dup.token, nazev, alreadyActive: true });
    }
    if (mine.length >= MAX_PER_DEVICE) return json({ error: `Na jednom zařízení lze hlídat nejvýš ${MAX_PER_DEVICE} adres.` }, 400);
  }
  if (channel === "email") {
    const mine = await store.findByEmail(email);
    const dup = mine.find((s) => s.nazev === nazev);
    if (dup && dup.confirmed) return json({ ok: true, alreadyActive: true, channel, nazev });
    if (!dup && mine.length >= MAX_PER_EMAIL) return json({ error: `Na jeden e-mail lze hlídat nejvýš ${MAX_PER_EMAIL} adres.` }, 400);
    if (dup) await store.deleteSub(dup.id); // znovu poslat potvrzení
  }

  const sub = newSubscription({ nazev, plna, lat, lon, origin, channel, email, subscription, lang: body.lang });
  await store.saveSub(sub);

  if (channel === "email") {
    try {
      const confirmUrl = `${origin}/api/confirm?id=${sub.id}&token=${sub.token}`;
      await sendEmail(env, { to: email, ...confirmEmail({ nazev, confirmUrl }) });
    } catch {
      await store.deleteSub(sub.id);
      return json({ error: "Potvrzovací e-mail se nepodařilo odeslat, zkuste to později." }, 502);
    }
    return json({ ok: true, pending: true, channel, id: sub.id, token: sub.token, nazev });
  }

  // Push: žádné upozornění hned po povolení (Android takové hlásí jako možný spam).
  // Potvrzení ukáže stránka; zkušební zprávu pošleme jen na výslovnou žádost (/api/test-push).
  if (channel === "ntfy") await sendWelcome(env, sub);
  await saveBaseline(store, sub);
  return json({ ok: true, channel, id: sub.id, token: sub.token, topic: sub.topic, nazev });
}

const testHits = new Map();

/** POST /api/test-push?id&token – zkušební upozornění, jen když o něj uživatel klepne (max. 1× za minutu). */
export async function handleTestPush(request, env, url) {
  if (request.method !== "POST") return json({ error: "Metoda není povolena" }, 405);
  const store = storeFor(env);
  const id = url.searchParams.get("id") || "";
  const sub = store ? await store.getSub(id) : null;
  if (!sub || sub.token !== (url.searchParams.get("token") || "") || sub.channel !== "push") return json({ error: "Odběr nenalezen" }, 404);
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

/** GET zobrazí tlačítko, POST potvrdí (odkazy v e-mailech otevírají i antispamové skenery). */
export async function handleConfirm(request, env, url) {
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const store = storeFor(env);
  const sub = store ? await store.getSub(id) : null;
  if (!sub || sub.token !== token) {
    return page("Odkaz neplatí", "<p>Odkaz vypršel nebo byl odběr zrušen. Přihlaste se prosím znovu.</p>", 404);
  }
  if (sub.confirmed) return page("Odběr je aktivní", `<p>Upozornění pro <strong>${esc(sub.nazev)}</strong> už chodí.</p>`);
  if (request.method !== "POST") {
    return page(
      "Potvrdit odběr",
      `<p>Posílat upozornění na výpadky vody a cisterny pro <strong>${esc(sub.nazev)}</strong> na <strong>${esc(sub.email)}</strong>?</p>
       <form method="post"><button type="submit" class="btn">Ano, potvrdit</button></form>`,
    );
  }
  sub.confirmed = true;
  sub.confirmedAt = new Date().toISOString();
  await store.saveSub(sub);
  await sendWelcome(env, sub);
  await saveBaseline(store, sub);
  return page(
    "Hotovo, odběr je aktivní",
    `<p>Upozornění pro <strong>${esc(sub.nazev)}</strong> budou chodit na ${esc(sub.email)}.
     Každý e-mail obsahuje odkaz na odhlášení.</p>`,
  );
}

/** GET zobrazí tlačítko, POST odhlásí (POST podporuje i one-click odhlášení v poštovních klientech). */
export async function handleUnsubscribe(request, env, url) {
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const store = storeFor(env);
  const sub = store ? await store.getSub(id) : null;
  if (!sub || sub.token !== token) return page("Odhlášeno", "<p>Tento odběr už neexistuje.</p>");
  if (request.method !== "POST") {
    return page(
      "Odhlásit upozornění",
      `<p>Zrušit upozornění pro <strong>${esc(sub.nazev)}</strong>?</p>
       <form method="post" action="${esc(unsubscribeUrl(sub).replace(sub.origin, ""))}"><button type="submit" class="btn">Odhlásit</button></form>`,
    );
  }
  await store.deleteSub(id);
  return page("Odhlášeno", `<p>Upozornění pro <strong>${esc(sub.nazev)}</strong> už chodit nebudou.</p>`);
}
