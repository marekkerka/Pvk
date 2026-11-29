// Odběr upozornění pro jednu adresu a jejich rozesílání e-mailem (Resend) nebo přes ntfy.sh.
//
// KV klíče:
//   subs   – {[id]: {id, token, channel, email?, topic?, confirmed, nazev, lat, lon, origin, created}}  (mění jen API)
//   states – {[id]: stav z computeState()}                                  (mění jen cron)
// Dva oddělené klíče, aby se API a cron nepřepisovaly.

import { alertEmail, sendEmail } from "./email.js";

export const TANKER_RADIUS_M = 1500;
export const MAX_SUBS = 1000;
const NTFY = "https://ntfy.sh/";

// hrubý obdélník Prahy a okolí (PVK zásobuje i část Středočeského kraje)
const BBOX = { minLat: 49.85, maxLat: 50.3, minLon: 14.1, maxLon: 14.85 };

export function inPragueArea(lat, lon) {
  return lat >= BBOX.minLat && lat <= BBOX.maxLat && lon >= BBOX.minLon && lon <= BBOX.maxLon;
}

export function distanceM(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function fmtDist(m) {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

export function fmtTime(iso) {
  if (!iso) return "neuvedeno";
  const [d, t] = iso.split("T");
  const [, mo, da] = d.split("-");
  return `${Number(da)}. ${Number(mo)}.${t && t !== "00:00" ? ` ${t}` : ""}`;
}

/** Texty podle druhu události (zákal a nepitná voda nejsou výpadek dodávky). */
const KIND_TEXT = {
  probiha: { title: "🚱 Bez vody", what: "přerušení dodávky vody" },
  zakal: { title: "⚠️ Zakalená voda", what: "zákal vody (voda teče, ale může být zakalená)" },
  nepitna: { title: "⚠️ Nepitná voda", what: "nepitnou vodu (nepoužívejte ji k pití ani vaření)" },
};

/** Konec výluky do věty: „konec 26. 11. 15:00“ / „konec zatím neuvedený“. */
const endText = (iso) => (iso ? fmtTime(iso) : "zatím neuvedený");

const cleanAddr = (s) => String(s || "").replace(/^P\d+,\s*/, "");

function randomString(len) {
  const alphabet = "abcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

export function newSubscription({ nazev, lat, lon, origin, channel = "ntfy", email = null }) {
  return {
    id: randomString(12),
    token: randomString(24),
    channel,
    email: channel === "email" ? email : null,
    topic: channel === "ntfy" ? `vypadlo-${randomString(20)}` : null,
    // ntfy téma zná jen ten, kdo si ho vytvořil, e-mail je potřeba potvrdit (double opt-in)
    confirmed: channel === "ntfy",
    nazev,
    lat,
    lon,
    origin,
    created: new Date().toISOString(),
  };
}

export function unsubscribeUrl(sub) {
  return `${sub.origin}/api/unsubscribe?id=${sub.id}&token=${sub.token}`;
}

export async function sendNotification(env, sub, msg) {
  if (sub.channel === "email") {
    const mail = alertEmail({ msg, unsubscribeUrl: unsubscribeUrl(sub), siteUrl: sub.origin });
    return sendEmail(env, { to: sub.email, ...mail, unsubscribeUrl: unsubscribeUrl(sub) });
  }
  return sendNtfy(sub, msg);
}

/** Stav jedné adresy vůči aktuálním datům. */
export function computeState(sub, data) {
  const here = { lat: sub.lat, lon: sub.lon };
  const isPoint = !sub.nazev || sub.nazev === "Moje poloha";

  let running = null;
  const planned = [];
  for (const ev of data.events || []) {
    const hit = isPoint
      ? ev.addresses.some((a) => distanceM(here, a) < 40)
      : ev.addresses.some((a) => a.adresa === sub.nazev);
    if (!hit) continue;
    if (ev.kind === "planovana") planned.push({ id: ev.id, start: ev.start, end: ev.end });
    else if (!running) running = { id: ev.id, end: ev.end, nzv: ev.nzv, kind: ev.kind };
  }

  const tankers = [];
  for (const h of data.havarie || []) {
    for (const c of h.cisterny || []) {
      if (typeof c.lat !== "number") continue;
      const dist = distanceM(here, c);
      if (dist > TANKER_RADIUS_M) continue;
      tankers.push({ key: cleanAddr(c.adresa), adresa: cleanAddr(c.adresa), typ: c.typ, instalovano: !!c.instalovano, dist: Math.round(dist), lat: c.lat, lon: c.lon });
    }
  }
  tankers.sort((a, b) => a.dist - b.dist);

  return { running, planned, tankers };
}

function tankerLine(t) {
  return `${t.adresa} (${t.instalovano ? "na místě" : "na cestě"}, ${fmtDist(t.dist)})`;
}

/** Porovná předchozí a nový stav a vrátí seznam zpráv k odeslání. */
export function diffStates(sub, prev, cur) {
  const msgs = [];
  const name = sub.nazev && sub.nazev !== "Moje poloha" ? sub.nazev.replace(/, Praha$/, "") : "vaše poloha";

  // výluka na adrese
  if (!prev.running && cur.running) {
    const near = cur.tankers[0];
    const k = KIND_TEXT[cur.running.kind] || KIND_TEXT.probiha;
    msgs.push({
      title: `${k.title}: ${name}`,
      message:
        `PVK hlásí ${k.what}, předpokládaný konec ${endText(cur.running.end)}.` +
        (near ? ` Nejbližší cisterna: ${tankerLine(near)}.` : cur.running.nzv ? " Náhradní zásobování má být zajištěno." : ""),
      tags: ["droplet", "warning"],
      priority: 4,
    });
  } else if (prev.running && !cur.running) {
    msgs.push({
      title: `💧 Voda by měla téct: ${name}`,
      message: "Výluka už není v přehledu PVK. Po napuštění může voda chvíli téct zakalená – nechte ji odtéct.",
      tags: ["droplet", "white_check_mark"],
      priority: 3,
    });
  } else if (prev.running && cur.running && prev.running.end !== cur.running.end && cur.running.end) {
    msgs.push({
      title: `⏱️ Nový odhad konce výluky: ${name}`,
      message: `PVK teď uvádí konec ${fmtTime(cur.running.end)} (dříve ${fmtTime(prev.running.end)}).`,
      tags: ["hourglass"],
      priority: 3,
    });
  }

  // plánované výluky
  const prevPlanned = new Set((prev.planned || []).map((p) => p.id));
  for (const p of cur.planned) {
    if (prevPlanned.has(p.id)) continue;
    msgs.push({
      title: `📅 Plánovaná výluka: ${name}`,
      message: `PVK plánuje přerušení dodávky od ${fmtTime(p.start)} do ${fmtTime(p.end)}.`,
      tags: ["calendar"],
      priority: 3,
    });
  }

  // cisterny v okolí – hlásíme jen když je na adrese výluka
  if (cur.running) {
    const prevT = new Map((prev.tankers || []).map((t) => [t.key, t]));
    const curT = new Map(cur.tankers.map((t) => [t.key, t]));
    for (const t of cur.tankers) {
      const before = prevT.get(t.key);
      if (!before) {
        msgs.push({
          title: `🚰 Cisterna ${fmtDist(t.dist)} od vás`,
          message: `${t.adresa} – ${t.instalovano ? "na místě" : "na cestě, zatím nepotvrzeno"}. ${t.typ === "Rozvoz" ? "Rozvozová cisterna objíždí okolí, adresa je orientační." : ""}`.trim(),
          tags: ["potable_water"],
          priority: 4,
          lat: t.lat,
          lon: t.lon,
        });
      } else if (!before.instalovano && t.instalovano) {
        msgs.push({
          title: `🚰 Cisterna je na místě (${fmtDist(t.dist)})`,
          message: `${t.adresa} – řidič potvrdil přistavení.`,
          tags: ["potable_water"],
          priority: 4,
          lat: t.lat,
          lon: t.lon,
        });
      }
    }
    for (const [key, t] of prevT) {
      if (!curT.has(key) && t.instalovano) {
        msgs.push({
          title: `Cisterna odjela: ${t.adresa}`,
          message: cur.tankers.length ? `Další v okolí: ${tankerLine(cur.tankers[0])}.` : "V okolí teď PVK žádnou další cisternu neuvádí.",
          tags: ["truck"],
          priority: 3,
        });
      }
    }
  }

  return msgs;
}

/** Krátké shrnutí stavu pro uvítací zprávu. */
export function summaryMessage(sub, state) {
  const name = sub.nazev && sub.nazev !== "Moje poloha" ? sub.nazev.replace(/, Praha$/, "") : "vaši polohu";
  let text = `Upozornění pro ${name} jsou zapnutá. `;
  if (state.running) {
    text += `Teď tu PVK hlásí ${(KIND_TEXT[state.running.kind] || KIND_TEXT.probiha).what}, konec ${endText(state.running.end)}.`;
    if (state.tankers[0]) text += ` Nejbližší cisterna: ${tankerLine(state.tankers[0])}.`;
  } else {
    text += "PVK tu teď žádnou výluku nehlásí.";
  }
  if (state.planned.length) text += ` Plánováno: ${fmtTime(state.planned[0].start)} – ${fmtTime(state.planned[0].end)}.`;
  return { title: "🔔 vypadlo.cz – odběr aktivní", message: text, tags: ["bell"], priority: 3 };
}

export async function sendNtfy(sub, msg) {
  const click = msg.lat
    ? `https://www.google.com/maps/dir/?api=1&destination=${msg.lat},${msg.lon}&travelmode=walking`
    : sub.origin || undefined;
  const res = await fetch(NTFY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      topic: sub.topic,
      title: msg.title,
      message: msg.message,
      tags: msg.tags,
      priority: msg.priority,
      click,
      actions: sub.origin ? [{ action: "view", label: "Otevřít mapu", url: sub.origin }] : undefined,
    }),
  });
  if (!res.ok) throw new Error(`ntfy ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export async function readJson(kv, key) {
  return (await kv.get(key, "json")) || {};
}

/** Jeden běh cronu: spočítá stavy všech odběrů a pošle změny. */
export async function runNotifications(env, data, log = console.log) {
  if (!env.KV) return { skipped: "no KV" };
  const subs = await readJson(env.KV, "subs");
  const states = await readJson(env.KV, "states");
  // zdroj ze zálohy (D1) nebo jen z cache = stará data, porovnávat nemá smysl
  const live = (x) => x?.ok && !x.archived;
  const sourcesOk = live(data.sources?.events) && live(data.sources?.havarie);

  let sent = 0;
  let changed = false;
  for (const sub of Object.values(subs)) {
    if (!sub.confirmed) continue;
    const cur = computeState(sub, data);
    const prev = states[sub.id];
    if (!prev) {
      states[sub.id] = cur;
      changed = true;
      continue;
    }
    // když některý zdroj nejde, nic neporovnávej (falešné „voda teče“ / „cisterna odjela“)
    if (!sourcesOk) continue;
    // neúplný seznam cisteren (nenačtený detail nebo poloha) – cisterny necháme podle minula
    if (data.sources.havarie.tankersComplete === false) cur.tankers = prev.tankers || [];
    const msgs = diffStates(sub, prev, cur);
    for (const m of msgs) {
      try {
        await sendNotification(env, sub, m);
        sent++;
      } catch (err) {
        log(`chyba odeslání (${sub.channel}) pro ${sub.id}: ${err.message}`);
      }
    }
    if (JSON.stringify(prev) !== JSON.stringify(cur)) {
      states[sub.id] = cur;
      changed = true;
    }
  }
  // stavy smazaných a nepotvrzených odběrů
  for (const id of Object.keys(states)) {
    if (!subs[id] || !subs[id].confirmed) {
      delete states[id];
      changed = true;
    }
  }
  if (changed) await env.KV.put("states", JSON.stringify(states));
  return { subs: Object.keys(subs).length, sent, wrote: changed };
}
