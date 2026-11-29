import { test } from "node:test";
import assert from "node:assert/strict";
import { encryptPayload, vapidAuth, b64uDecode, b64uEncode, isValidSubscription } from "../src/webpush.js";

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
