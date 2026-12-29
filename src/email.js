// Odesílání e-mailů (ADR 0027): Cloudflare Email Service (binding EMAIL, `send_email` ve wrangler.jsonc),
// záložně Resend (secret RESEND_API_KEY). Proměnné:
//   MAIL_FROM      – „vypadlo.cz <upozorneni@vypadlo.cz>“ (doména onboardovaná v Email Sending)
//   MAIL_REPLY_TO  – kam jdou odpovědi (Email Routing → schránka provozovatele)
//   EMAIL_ALLOW    – secret: beta – čárkami oddělené adresy, kterým smíme posílat; web pak e-mail nenabízí

import { encryptText, decryptText, hmac } from "./crypto.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function emailEnabled(env) {
  return Boolean(env.MAIL_FROM && (env.EMAIL || env.RESEND_API_KEY));
}

/** Nabízet e-mail na webu – ne během bety (EMAIL_ALLOW). */
export function emailPublic(env) {
  return emailEnabled(env) && !env.EMAIL_ALLOW;
}

/** Beta: jen adresy z EMAIL_ALLOW (mimo betu všechny). */
export function emailAllowed(env, email) {
  if (!env.EMAIL_ALLOW) return true;
  return String(env.EMAIL_ALLOW)
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase())
    .includes(String(email || "").toLowerCase());
}

/** Pole odběru s e-mailem: se secrety jen šifrovaný text + slepý index (HMAC), jinak čitelně (vývoj, testy). */
export async function emailFields(env, email) {
  if (!env.EMAIL_ENC_KEY || !env.EMAIL_HASH_KEY) {
    // produkce (CANONICAL_ORIGIN z wrangler.jsonc) bez klíčů: e-mail čitelně neukládat, odběr odmítnout (review 14. 12.)
    if (env.CANONICAL_ORIGIN && !env.EMAIL_PLAINTEXT_OK) throw new Error("E-mailové odběry nejsou dočasně k dispozici (chybí šifrovací klíče).");
    return { email };
  }
  return { email: null, emailEnc: await encryptText(env.EMAIL_ENC_KEY, email), emailHash: await emailHash(env, email) };
}
export const emailHash = async (env, email) => (env.EMAIL_HASH_KEY ? hmac(env.EMAIL_HASH_KEY, `email:${String(email).toLowerCase()}`) : null);

/** E-mail odběru (dešifruje jen tam, kde je potřeba – odeslání, stránka potvrzení). */
export async function subEmail(env, sub) {
  if (sub?.email) return sub.email;
  if (sub?.emailEnc && env.EMAIL_ENC_KEY) return decryptText(env.EMAIL_ENC_KEY, sub.emailEnc);
  return null;
}

/**
 * Přijímá doména e-mailu poštu (MX, záložně A/AAAA)? DNS přes HTTPS (1 požadavek); při chybě DNS ano –
 * kontrola má jen zachytit překlepy („gmial.com“) dřív, než se z nich stanou odrazy.
 */
export async function domainAcceptsMail(email) {
  const domain = String(email).split("@")[1];
  const q = async (type) => {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(3000) }); // při chybě „ano“ (níže)
    return r.json();
  };
  try {
    const mx = await q("MX");
    if (mx.Status === 3) return false; // NXDOMAIN
    if ((mx.Answer || []).some((a) => a.type === 15)) return !(mx.Answer || []).every((a) => a.type !== 15 || /^0 \.?$/.test(a.data)); // „0 .“ = null MX
    const a = await q("A");
    return (a.Answer || []).some((x) => x.type === 1);
  } catch {
    return true;
  }
}

/** „vypadlo.cz <upozorneni@vypadlo.cz>“ -> {name, email} */
export function parseAddress(s) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(String(s || ""));
  return m ? { name: m[1].replace(/^"|"$/g, "") || m[2], email: m[2] } : String(s || "").trim();
}

export function isValidEmail(s) {
  return typeof s === "string" && s.length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(s);
}

/** Text do HTML e-mailu: escapovat a „vypadlo.cz“ rozdělit neviditelným znakem, ať z něj Gmail nedělá odkaz. */
const mailText = (s) => esc(s).replace(/vypadlo\.cz/g, "vypadlo&#8203;.cz");

/** Nadpis v e-mailu: bez emoji na začátku a bez „vypadlo.cz – “ (značka je v hlavičce). */
export const mailHeading = (title) =>
  String(title || "")
    .replace(/^[^\p{L}\d]+/u, "")
    .replace(/^vypadlo\.cz\s*[–-]\s*/i, "")
    .replace(/^\p{Ll}/u, (c) => c.toUpperCase())
    .trim();

// Tabulkové rozložení – e-mailové klienty (Gmail, Outlook) spolehlivě vycentrují jen tabulky, ne margin: auto.
function layout({ heading, paragraphs, button, footer }) {
  const font = "font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif";
  const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f4f6f9">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f6f9"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;${font};color:#1c2430">
    <tr><td style="background:#0b5cab;padding:14px 20px;border-radius:12px 12px 0 0;font-weight:700;font-size:18px"><a href="https://vypadlo.cz" style="color:#ffffff;text-decoration:none">vypadlo<span style="color:#ffffff">.cz</span></a></td></tr>
    <tr><td style="background:#ffffff;padding:22px 20px 8px;border:1px solid #e3e7ee;border-top:0;border-radius:0 0 12px 12px">
      <h1 style="font-size:20px;line-height:1.3;margin:0 0 14px;font-weight:700">${mailText(heading)}</h1>
      ${paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55">${mailText(p)}</p>`).join("")}
      ${button ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 18px"><tr><td style="background:#0b5cab;border-radius:8px"><a href="${esc(button.url)}" style="display:inline-block;padding:12px 20px;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px">${esc(button.label)}</a></td></tr></table>` : ""}
    </td></tr>
    <tr><td style="padding:14px 6px 0;font-size:12px;line-height:1.5;color:#667085">${footer}</td></tr>
  </table>
</td></tr></table></body></html>`;
  const text = [heading, ...paragraphs, button ? `${button.label}: ${button.url}` : ""].filter(Boolean).join("\n\n");
  return { html, text };
}

const FOOT_BASE =
  "Neoficiální služba – neprovozuje ji žádná vodárna, distributor ani teplárna. Údaje přebíráme z veřejných zdrojů a za jejich úplnost, přesnost ani včasnost neručíme; závazné jsou informace provozovatele.";

export function confirmEmail({ nazev, confirmUrl }) {
  const name = nazev.replace(/, Praha$/, "");
  return {
    subject: `Potvrďte upozornění na výpadky – ${name}`,
    ...layout({
      heading: "Potvrďte odběr upozornění",
      paragraphs: [
        `Někdo (snad vy) požádal o upozornění na výpadky vody, elektřiny a tepla pro adresu ${name}.`,
        "Upozornění začnou chodit až po potvrzení. Pokud jste o nic nežádali, e-mail ignorujte – nic dalšího nepřijde.",
      ],
      button: { label: "Potvrdit odběr", url: confirmUrl },
      footer: `${esc(FOOT_BASE)}<br>Jak zacházíme s e-mailem a adresou: <a href="https://vypadlo.cz/soukromi" style="color:#667085">ochrana údajů</a>`,
    }),
  };
}

/** Pro provozovatele: zdroje, které nejdou (src/watchdog.js). */
export function ownerEmail({ problems }) {
  const fmt = (iso) => new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return {
    subject: `vypadlo.cz: ${problems.length === 1 ? `zdroj ${problems[0].name} nejde` : `${problems.length} zdroje nejdou`}`,
    ...layout({
      heading: "Zdroje, které nejdou déle než 2 hodiny",
      paragraphs: [
        ...problems.map((p) => `${p.name} (${p.key}) – od ${fmt(p.since)}: ${p.why}`),
        "Web ukazuje poslední stav těchto zdrojů. Přehled je na stránce Zdroje dat. Na tentýž zdroj upozorníme znovu nejdřív za 7 dní, i když mezitím krátce naběhne. Trvající problémy uvádí denní kontrola.",
      ],
      button: { label: "Otevřít přehled zdrojů", url: "https://vypadlo.cz/zdroje" },
      footer: "Automatická zpráva pro provozovatele vypadlo.cz.",
    }),
  };
}

/** Roční ověření zájmu (src/reconfirm.js). */
export function reconfirmEmail({ nazev, url, unsubscribeUrl }) {
  const name = String(nazev || "").replace(/, Praha$/, "");
  return {
    subject: `Chcete dál dostávat upozornění pro ${name}?`,
    ...layout({
      heading: "Chcete dál dostávat upozornění?",
      paragraphs: [
        `Už rok vám posíláme upozornění na výpadky vody, elektřiny a tepla pro adresu ${name}. Jednou ročně se ptáme, jestli o ně pořád stojíte.`,
        "Pokud ano, klikněte na tlačítko. Když do 30 dnů nekliknete, odběr i váš e-mail smažeme – nic dalšího už nepřijde.",
      ],
      button: { label: "Ano, posílejte dál", url },
      footer: `${esc(FOOT_BASE)}<br><a href="${esc(unsubscribeUrl)}" style="color:#667085">Odhlásit hned</a> · <a href="https://vypadlo.cz/soukromi" style="color:#667085">ochrana údajů</a>`,
    }),
  };
}

export function alertEmail({ msg, unsubscribeUrl, siteUrl }) {
  const subject = msg.title.replace(/^[^\p{L}\d]+/u, "").trim();
  const paragraphs = String(msg.message || "").split(/\n\n+/);
  const button = msg.lat
    ? { label: "Navigovat k cisterně", url: `https://www.google.com/maps/dir/?api=1&destination=${msg.lat},${msg.lon}&travelmode=walking` }
    : { label: "Otevřít mapu", url: siteUrl };
  return {
    subject,
    ...layout({
      heading: mailHeading(msg.title),
      paragraphs,
      button,
      footer: `${esc(FOOT_BASE)}<br><a href="${esc(unsubscribeUrl)}" style="color:#667085">Odhlásit upozornění</a>`,
    }),
  };
}

export async function sendEmail(env, { to, subject, html, text, unsubscribeUrl }) {
  if (!emailEnabled(env)) throw new Error("E-mail není nastavený (EMAIL nebo RESEND_API_KEY, MAIL_FROM)");
  // automatická zpráva – poštovní servery na ni neposílají automatické odpovědi (dovolená apod.)
  const headers = { "Auto-Submitted": "auto-generated" };
  if (unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  // předmět bez konců řádků (název adresy pochází od uživatele – žádné vkládání hlaviček)
  const subj = String(subject).replace(/[\r\n]+/g, " ").slice(0, 200);
  if (env.EMAIL) {
    try {
      await env.EMAIL.send({ from: parseAddress(env.MAIL_FROM), to, subject: subj, html, text, headers, ...(env.MAIL_REPLY_TO ? { replyTo: env.MAIL_REPLY_TO } : {}) });
    } catch (e) {
      const err = new Error(`Email Service ${e?.code || ""}: ${String(e?.message || e).slice(0, 200)}`);
      err.code = e?.code;
      // adresu Cloudflare potlačil (trvalý odraz, stížnost na spam) -> odběr zrušit
      err.gone = e?.code === "E_RECIPIENT_SUPPRESSED";
      throw err;
    }
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000), // potvrzovací e-mail čeká návštěvník (ADR 0046)
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject: subj, html, text, headers, ...(env.MAIL_REPLY_TO ? { reply_to: env.MAIL_REPLY_TO } : {}) }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
