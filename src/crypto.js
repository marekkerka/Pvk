// Šifrování a podpisy pro údaje odběratelů (ADR 0027) – jen Web Crypto, klíče v secretech Workeru:
//   EMAIL_ENC_KEY  – AES-256-GCM (32 bajtů, base64url) – e-mail je v D1 jen zašifrovaný
//   EMAIL_HASH_KEY – HMAC „slepý index“ e-mailu (hledání duplicit a limitů bez čitelného e-mailu)
//   UNSUB_KEY      – HMAC podpis odkazů na odhlášení (v D1 není nic, co by odkaz umožnilo sestavit)

const te = new TextEncoder();
const td = new TextDecoder();

export const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
export const unb64u = (s) => {
  const t = String(s).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t + "=".repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
};

const keys = new Map();
function aesKey(secret) {
  const k = `aes:${secret}`;
  if (!keys.has(k)) keys.set(k, crypto.subtle.importKey("raw", unb64u(secret), "AES-GCM", false, ["encrypt", "decrypt"]));
  return keys.get(k);
}
function hmacKey(secret) {
  const k = `hmac:${secret}`;
  if (!keys.has(k)) keys.set(k, crypto.subtle.importKey("raw", te.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]));
  return keys.get(k);
}

/** Zašifruje text: „v1.<iv>.<šifrový text>“ (base64url). */
export async function encryptText(secret, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(secret), te.encode(text));
  return `v1.${b64u(iv)}.${b64u(ct)}`;
}

export async function decryptText(secret, value) {
  const [v, iv, ct] = String(value || "").split(".");
  if (v !== "v1" || !iv || !ct) throw new Error("neznámý formát šifry");
  return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64u(iv) }, await aesKey(secret), unb64u(ct)));
}

export async function hmac(secret, msg) {
  return b64u(await crypto.subtle.sign("HMAC", await hmacKey(secret), te.encode(msg)));
}

export async function sha256(msg) {
  return b64u(await crypto.subtle.digest("SHA-256", te.encode(msg)));
}

/** Uložená podoba tokenu: „h:<sha256>“ (starší odběry mají token čitelně – porovná se přímo). */
export const hashToken = async (raw) => `h:${await sha256(raw)}`;

/** Porovnání řetězců v konstantním čase. */
export function sameString(a, b) {
  a = String(a || "");
  b = String(b || "");
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Platí token proti uložené hodnotě (hash, nebo starší čitelný token)? */
export async function tokenMatches(stored, raw) {
  if (!stored || !raw) return false;
  return String(stored).startsWith("h:") ? sameString(stored, await hashToken(raw)) : sameString(stored, raw);
}

/** Náhodný token (32 bajtů, base64url). */
export function randomToken() {
  return b64u(crypto.getRandomValues(new Uint8Array(32)));
}
