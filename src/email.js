// Odesílání e-mailů (ADR 0027): Cloudflare Email Service (binding EMAIL, `send_email` ve wrangler.jsonc),
// záložně Resend (secret RESEND_API_KEY). Proměnné:
//   MAIL_FROM      – „vypadlo.cz <upozorneni@vypadlo.cz>“ (doména onboardovaná v Email Sending)
//   MAIL_REPLY_TO  – kam jdou odpovědi (Email Routing → schránka provozovatele)
//   EMAIL_ALLOW    – secret: beta – čárkami oddělené adresy, kterým smíme posílat; web pak e-mail nenabízí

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

/** „vypadlo.cz <upozorneni@vypadlo.cz>“ -> {name, email} */
export function parseAddress(s) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(String(s || ""));
  return m ? { name: m[1].replace(/^"|"$/g, "") || m[2], email: m[2] } : String(s || "").trim();
}

export function isValidEmail(s) {
  return typeof s === "string" && s.length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(s);
}

function layout({ heading, paragraphs, button, footer }) {
  const html = `<!doctype html><html lang="cs"><body style="margin:0;background:#f4f6f9;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c2430">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
    <div style="background:#0b5cab;color:#fff;padding:14px 18px;border-radius:12px 12px 0 0;font-weight:700;font-size:18px"><a href="https://vypadlo.cz" style="color:#ffffff;text-decoration:none">vypadlo.cz</a></div>
    <div style="background:#fff;padding:18px;border-radius:0 0 12px 12px;border:1px solid #e3e7ee;border-top:0">
      <h1 style="font-size:19px;margin:0 0 12px">${esc(heading)}</h1>
      ${paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.5">${esc(p)}</p>`).join("")}
      ${button ? `<p style="margin:18px 0"><a href="${esc(button.url)}" style="background:#0b5cab;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;display:inline-block;font-weight:600">${esc(button.label)}</a></p>` : ""}
    </div>
    <p style="font-size:12px;color:#667085;line-height:1.5;margin:14px 4px">${footer}</p>
  </div></body></html>`;
  const text = [heading, "", ...paragraphs, button ? `\n${button.label}: ${button.url}` : ""].join("\n");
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
      footer: `${esc(FOOT_BASE)}<br>Jak zacházíme s e-mailem a adresou: <a href="https://vypadlo.cz/soukromi" style="color:#667085">vypadlo.cz/soukromi</a>`,
    }),
  };
}

export function alertEmail({ msg, unsubscribeUrl, siteUrl }) {
  const subject = msg.title.replace(/^[^\p{L}\d]+/u, "").trim();
  const paragraphs = [msg.message];
  const button = msg.lat
    ? { label: "Navigovat k cisterně", url: `https://www.google.com/maps/dir/?api=1&destination=${msg.lat},${msg.lon}&travelmode=walking` }
    : { label: "Otevřít mapu", url: siteUrl };
  return {
    subject,
    ...layout({
      heading: msg.title,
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
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject: subj, html, text, headers, ...(env.MAIL_REPLY_TO ? { reply_to: env.MAIL_REPLY_TO } : {}) }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
