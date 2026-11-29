import { buildData } from "./data.js";
import {
  newSubscription,
  computeState,
  summaryMessage,
  sendNotification,
  readJson,
  inPragueArea,
  unsubscribeUrl,
  MAX_SUBS,
} from "./notify.js";
import { emailEnabled, isValidEmail, confirmEmail, sendEmail } from "./email.js";

const PENDING_TTL_MS = 48 * 3600 * 1000;
const MAX_PER_EMAIL = 5;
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
<body><header class="top"><h1><a href="/" style="color:#fff;text-decoration:none">💧 vypadlo.cz</a></h1></header><main><section class="card"><h2>${esc(title)}</h2>${bodyHtml}
<p><a href="/">Zpět na mapu</a></p></section></main></body></html>`,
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

function prune(subs) {
  const now = Date.now();
  for (const [id, s] of Object.entries(subs)) {
    if (!s.confirmed && now - Date.parse(s.created) > PENDING_TTL_MS) delete subs[id];
  }
}

async function sendWelcome(env, sub) {
  try {
    const data = await buildData();
    await sendNotification(env, sub, summaryMessage(sub, computeState(sub, data)));
  } catch {
    /* odběr platí i bez uvítací zprávy */
  }
}

/** POST /api/subscribe, GET /api/subscribe?id&token (stav), DELETE /api/subscribe?id&token */
export async function handleSubscribe(request, env, url, origin = url.origin) {
  if (!env.KV) return json({ error: "Upozornění nejsou na tomto serveru zapnutá." }, 501);

  if (request.method === "GET" || request.method === "DELETE") {
    const id = url.searchParams.get("id") || "";
    const token = url.searchParams.get("token") || "";
    const subs = await readJson(env.KV, "subs");
    const sub = subs[id];
    if (!sub || sub.token !== token) return json({ active: false }, request.method === "GET" ? 200 : 404);
    if (request.method === "GET") {
      return json({ active: true, confirmed: sub.confirmed, channel: sub.channel, topic: sub.topic, email: sub.email, nazev: sub.nazev });
    }
    delete subs[id];
    await env.KV.put("subs", JSON.stringify(subs));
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
  const channel = body.channel === "email" ? "email" : "ntfy";
  const email = channel === "email" ? String(body.email || "").trim().toLowerCase() : null;
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const nazev = String(body.nazev || "").slice(0, 120);

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !inPragueArea(lat, lon) || !nazev) {
    return json({ error: "Adresa musí být v oblasti, kterou zásobuje PVK." }, 400);
  }
  if (channel === "email") {
    if (!emailEnabled(env)) return json({ error: "E-mailová upozornění zatím nejsou zapnutá. Zkuste aplikaci ntfy." }, 501);
    if (!isValidEmail(email)) return json({ error: "Zadejte platný e-mail." }, 400);
  }

  const subs = await readJson(env.KV, "subs");
  prune(subs);
  if (Object.keys(subs).length >= MAX_SUBS) return json({ error: "Kapacita upozornění je teď plná, zkuste to později." }, 503);

  if (channel === "email") {
    const mine = Object.values(subs).filter((s) => s.email === email);
    const dup = mine.find((s) => s.nazev === nazev);
    if (dup && dup.confirmed) return json({ ok: true, alreadyActive: true, channel, nazev });
    if (!dup && mine.length >= MAX_PER_EMAIL) return json({ error: `Na jeden e-mail lze hlídat nejvýš ${MAX_PER_EMAIL} adres.` }, 400);
    if (dup) delete subs[dup.id]; // znovu poslat potvrzení
  }

  const sub = newSubscription({ nazev, lat, lon, origin, channel, email });
  subs[sub.id] = sub;
  await env.KV.put("subs", JSON.stringify(subs));

  if (channel === "email") {
    try {
      const confirmUrl = `${origin}/api/confirm?id=${sub.id}&token=${sub.token}`;
      await sendEmail(env, { to: email, ...confirmEmail({ nazev, confirmUrl }) });
    } catch (err) {
      delete subs[sub.id];
      await env.KV.put("subs", JSON.stringify(subs));
      return json({ error: "Potvrzovací e-mail se nepodařilo odeslat, zkuste to později." }, 502);
    }
    return json({ ok: true, pending: true, channel, id: sub.id, token: sub.token, nazev });
  }

  await sendWelcome(env, sub);
  return json({ ok: true, channel, id: sub.id, token: sub.token, topic: sub.topic, nazev });
}

/** GET zobrazí tlačítko, POST potvrdí (odkazy v e-mailech otevírají i antispamové skenery). */
export async function handleConfirm(request, env, url) {
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const subs = env.KV ? await readJson(env.KV, "subs") : {};
  const sub = subs[id];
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
  await env.KV.put("subs", JSON.stringify(subs));
  await sendWelcome(env, sub);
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
  const subs = env.KV ? await readJson(env.KV, "subs") : {};
  const sub = subs[id];
  if (!sub || sub.token !== token) return page("Odhlášeno", "<p>Tento odběr už neexistuje.</p>");
  if (request.method !== "POST") {
    return page(
      "Odhlásit upozornění",
      `<p>Zrušit upozornění pro <strong>${esc(sub.nazev)}</strong>?</p>
       <form method="post" action="${esc(unsubscribeUrl(sub).replace(sub.origin, ""))}"><button type="submit" class="btn">Odhlásit</button></form>`,
    );
  }
  delete subs[id];
  await env.KV.put("subs", JSON.stringify(subs));
  return page("Odhlášeno", `<p>Upozornění pro <strong>${esc(sub.nazev)}</strong> už chodit nebudou.</p>`);
}
