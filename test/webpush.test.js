import { test } from "node:test";
import assert from "node:assert/strict";
import { encryptPayload, vapidAuth, b64uDecode, b64uEncode, isValidSubscription, sendPush } from "../src/webpush.js";

const subtle = globalThis.crypto.subtle;
const ecJwk = (pubB64u, dB64u) => {
  const pub = b64uDecode(pubB64u);
  return { kty: "EC", crv: "P-256", x: b64uEncode(pub.slice(1, 33)), y: b64uEncode(pub.slice(33, 65)), d: dB64u, ext: true };
};

// RFC 8291, příloha A
const V = {
  plaintext: "When I grow up, I want to be a watermelon",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  uaPublic: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  uaPrivate: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94",
  asPublic: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  body: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

test("šifrování podle testovacího vektoru RFC 8291", async () => {
  const priv = await subtle.importKey("jwk", ecJwk(V.asPublic, V.asPrivate), { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pubJwk = ecJwk(V.asPublic); delete pubJwk.d;
  const pub = await subtle.importKey("jwk", pubJwk, { name: "ECDH", namedCurve: "P-256" }, true, []);
  const body = await encryptPayload({ keys: { p256dh: V.uaPublic, auth: V.auth } }, V.plaintext, { serverKeys: { privateKey: priv, publicKey: pub }, salt: b64uDecode(V.salt) });
  assert.equal(b64uEncode(body), V.body);
});

test("příjemce zprávu dešifruje (náhodné klíče)", async () => {
  const ua = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const uaPub = new Uint8Array(await subtle.exportKey("raw", ua.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const msg = JSON.stringify({ title: "🚱 Bez vody: Dykova 2", body: "Předpokládaný konec 22:00" });
  const body = await encryptPayload({ keys: { p256dh: b64uEncode(uaPub), auth: b64uEncode(auth) } }, msg);
  // dešifrování (strana prohlížeče)
  const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
  const h = async (k, d) => new Uint8Array(await subtle.sign("HMAC", await subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), d));
  const e = new TextEncoder();
  const cat = (...a) => Uint8Array.from(a.flatMap((x) => [...x]));
  const ikm = await h(await h(auth, ecdh), cat(e.encode("WebPush: info\0"), uaPub, asPub, [1]));
  const prk = await h(salt, ikm);
  const cek = (await h(prk, cat(e.encode("Content-Encoding: aes128gcm\0"), [1]))).slice(0, 16);
  const nonce = (await h(prk, cat(e.encode("Content-Encoding: nonce\0"), [1]))).slice(0, 12);
  const pt = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, await subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), ct));
  assert.equal(pt[pt.length - 1], 2);
  assert.equal(new TextDecoder().decode(pt.slice(0, -1)), msg);
});

test("VAPID podpis ověřitelný veřejným klíčem", async () => {
  const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const publicKey = b64uEncode(new Uint8Array(await subtle.exportKey("raw", kp.publicKey)));
  const privateJwk = await subtle.exportKey("jwk", kp.privateKey);
  const h = await vapidAuth("https://fcm.googleapis.com/fcm/send/abc", { publicKey, privateJwk, subject: "https://vypadlo.cz" });
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h);
  assert.ok(m);
  assert.equal(m[4], publicKey);
  const claims = JSON.parse(new TextDecoder().decode(b64uDecode(m[2])));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.ok(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, kp.publicKey, b64uDecode(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`)));
});

test("odběr jen od známých push služeb", () => {
  const keys = { p256dh: V.uaPublic, auth: V.auth };
  assert.ok(isValidSubscription({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys }));
  assert.ok(isValidSubscription({ endpoint: "https://web.push.apple.com/abc", keys }));
  assert.ok(!isValidSubscription({ endpoint: "https://evil.example.com/x", keys }));
  assert.ok(!isValidSubscription({ endpoint: "http://fcm.googleapis.com/x", keys }));
  assert.ok(!isValidSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "abc", auth: V.auth } }));
});

test("VAPID: hlavička ES256, platnost 12 h v sekundách, předmět a služba z endpointu", async () => {
  const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await subtle.exportKey("jwk", kp.privateKey);
  const t0 = Math.floor(Date.now() / 1000);
  const h = await vapidAuth("https://updates.push.services.mozilla.com:443/wpush/v2/x", { publicKey: "PUB", privateJwk, subject: "https://vypadlo.cz" });
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=PUB$/.exec(h);
  assert.ok(m);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(b64uDecode(m[1]))), { typ: "JWT", alg: "ES256" });
  const claims = JSON.parse(new TextDecoder().decode(b64uDecode(m[2])));
  assert.equal(claims.aud, "https://updates.push.services.mozilla.com");
  assert.equal(claims.sub, "https://vypadlo.cz");
  assert.ok(claims.exp >= t0 + 12 * 3600 && claims.exp <= t0 + 12 * 3600 + 5, `exp ${claims.exp - t0}`);
  assert.equal(b64uDecode(m[3]).length, 64); // r||s
});

test("isValidSubscription: každá povolená push služba a délka klíčů přesně", () => {
  const keys = { p256dh: V.uaPublic, auth: V.auth };
  for (const host of ["updates.push.services.mozilla.com", "autopush.mozaws.net", "a.push.apple.com", "db5.notify.windows.com", "fcm.googleapis.com"])
    assert.ok(isValidSubscription({ endpoint: `https://${host}/x`, keys }), host);
  for (const host of ["googleapis.com.evil.example", "evilgoogleapis.com", "mozilla.com.evil.cz", "evil.example"])
    assert.ok(!isValidSubscription({ endpoint: `https://${host}/x`, keys }), host);
  const k64 = b64uEncode(new Uint8Array(64)), k66 = b64uEncode(new Uint8Array(66));
  assert.ok(!isValidSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: k64, auth: V.auth } }));
  assert.ok(!isValidSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: k66, auth: V.auth } }));
  assert.ok(!isValidSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: V.uaPublic, auth: b64uEncode(new Uint8Array(15)) } }));
  assert.ok(!isValidSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: V.uaPublic, auth: b64uEncode(new Uint8Array(17)) } }));
  assert.ok(!isValidSubscription({ endpoint: "https://fcm.googleapis.com/x" }));
  assert.ok(!isValidSubscription(null));
});

test("sendPush: hlavičky, 404/410 = odběr zrušen, jiná chyba vyhodí výjimku s kódem a začátkem těla", async () => {
  const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = await subtle.exportKey("jwk", kp.privateKey);
  const ua = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: b64uEncode(new Uint8Array(await subtle.exportKey("raw", ua.publicKey))), auth: V.auth } };
  const env = { VAPID_PUBLIC_KEY: "PUB", VAPID_PRIVATE_JWK: JSON.stringify(privateJwk) };
  const origFetch = globalThis.fetch;
  let seen, status = 201, text = "";
  globalThis.fetch = async (url, init) => { seen = { url, init }; return new Response(text, { status }); };
  try {
    assert.deepEqual(await sendPush(env, sub, { title: "x" }), { ok: true });
    assert.equal(seen.url, sub.endpoint);
    assert.equal(seen.init.method, "POST");
    assert.equal(seen.init.headers["Content-Encoding"], "aes128gcm");
    assert.equal(seen.init.headers["Content-Type"], "application/octet-stream");
    assert.equal(seen.init.headers.TTL, String(24 * 3600));
    assert.equal(seen.init.headers.Urgency, "high");
    assert.match(seen.init.headers.Authorization, /^vapid t=.+, k=PUB$/);
    const claims = JSON.parse(new TextDecoder().decode(b64uDecode(seen.init.headers.Authorization.split(" ")[1].split(".")[1])));
    assert.equal(claims.sub, "https://vypadlo.cz");
    assert.ok(seen.init.body instanceof Uint8Array && seen.init.body.length > 86);
    // vlastní TTL/urgency a JWK jako objekt, vlastní původ
    await sendPush({ ...env, VAPID_PRIVATE_JWK: privateJwk, CANONICAL_ORIGIN: "https://test.example" }, sub, {}, { ttl: 60, urgency: "low" });
    assert.equal(seen.init.headers.TTL, "60");
    assert.equal(seen.init.headers.Urgency, "low");
    assert.equal(JSON.parse(new TextDecoder().decode(b64uDecode(seen.init.headers.Authorization.split(" ")[1].split(".")[1]))).sub, "https://test.example");
    for (status of [404, 410]) assert.deepEqual(await sendPush(env, sub, {}), { ok: false, gone: true });
    status = 500; text = "x".repeat(500);
    await assert.rejects(sendPush(env, sub, {}), (e) => /^Error: push 500: x{200}$/.test(String(e)));
    status = 429; text = "";
    await assert.rejects(sendPush(env, sub, {}), /push 429/);
    await assert.rejects(sendPush({ VAPID_PUBLIC_KEY: "PUB" }, sub, {}), /VAPID/);
    await assert.rejects(sendPush({ VAPID_PRIVATE_JWK: "{}" }, sub, {}), /VAPID/);
  } finally {
    globalThis.fetch = origFetch;
  }
});
