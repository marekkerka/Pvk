// Web Push bez knihoven (WebCrypto): VAPID (RFC 8292) a šifrování obsahu aes128gcm (RFC 8291 + RFC 8188).
//
// Proměnné: VAPID_PUBLIC_KEY (base64url, 65 B nekomprimovaný bod P-256) ve wrangler.jsonc,
//           VAPID_PRIVATE_JWK (secret, JWK soukromého klíče ECDSA P-256).

const enc = new TextEncoder();

export function b64uEncode(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of u8) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64uDecode(str) {
  const s = String(str).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "=".repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

/** Push služby, kam smíme posílat (žádné libovolné URL od klientů). */
const PUSH_HOSTS = [/\.googleapis\.com$/, /\.mozilla\.com$/, /\.mozaws\.net$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

export function isValidSubscription(s) {
  try {
    const u = new URL(s?.endpoint);
    if (u.protocol !== "https:" || !PUSH_HOSTS.some((re) => re.test(u.hostname))) return false;
    return b64uDecode(s.keys?.p256dh).length === 65 && b64uDecode(s.keys?.auth).length === 16;
  } catch {
    return false;
  }
}

/** VAPID JWT (ES256) pro danou push službu. */
export async function vapidAuth(endpoint, { publicKey, privateJwk, subject }) {
  const aud = new URL(endpoint).origin;
  const header = b64uEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64uEncode(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey("jwk", privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  // WebCrypto vrací podpis rovnou ve tvaru r||s, jak ho chce JWS
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64uEncode(sig)}, k=${publicKey}`;
}

/**
 * Zašifruje zprávu pro odběratele (aes128gcm, jeden záznam).
 * Volitelně `serverKeys`/`salt` pro testy.
 */
export async function encryptPayload(subscription, payload, { serverKeys, salt } = {}) {
  const uaPublic = b64uDecode(subscription.keys.p256dh);
  const authSecret = b64uDecode(subscription.keys.auth);
  const as = serverKeys || (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]));
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));

  // RFC 8291 §3.4: IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info" || 0 || ua_public || as_public, 32)
  const prkKey = await hmac(authSecret, ecdhSecret);
  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hmac(prkKey, concat(keyInfo, new Uint8Array([1])));

  // RFC 8188: CEK a nonce z náhodné soli
  const s = salt || crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(s, ikm);
  const cek = (await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);

  const plaintext = concat(enc.encode(payload), new Uint8Array([2])); // 0x02 = poslední záznam
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plaintext));

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(s, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, ciphertext);
}

/**
 * Pošle push zprávu. Vrací {ok, gone} – gone = odběr už neexistuje (404/410), smazat.
 * msg: libovolný objekt, service worker z něj udělá notifikaci.
 */
export async function sendPush(env, subscription, msg, { ttl = 24 * 3600, urgency = "high" } = {}) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_JWK) throw new Error("Push není nastavený (VAPID)");
  const privateJwk = typeof env.VAPID_PRIVATE_JWK === "string" ? JSON.parse(env.VAPID_PRIVATE_JWK) : env.VAPID_PRIVATE_JWK;
  const body = await encryptPayload(subscription, JSON.stringify(msg));
  const res = await fetch(subscription.endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(10000), // push služba prohlížeče (test z karty čeká návštěvník; rozesílání nezasekne)
    headers: {
      Authorization: await vapidAuth(subscription.endpoint, { publicKey: env.VAPID_PUBLIC_KEY, privateJwk, subject: env.CANONICAL_ORIGIN || "https://vypadlo.cz" }),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(ttl),
      Urgency: urgency,
    },
    body,
  });
  if (res.status === 404 || res.status === 410) return { ok: false, gone: true };
  if (!res.ok) throw new Error(`push ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { ok: true };
}
