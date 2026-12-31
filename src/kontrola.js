// Denní kontrola projektu (ADR 0041): agent na serveru vlastníka po doběhnutí pošle sem svou zprávu (Markdown) a Worker
// ji odešle e-mailem na MAIL_REPLY_TO (Email Routing → schránka provozovatele), stejně jako hlídač zdrojů.
//
//   POST /api/kontrola   Authorization: Bearer <KONTROLA_TOKEN>, tělo = Markdown zprávy (nejvýš 100 kB)

import { tokenOk } from "./relay.js";
import { sendEmail } from "./email.js";

const MAX_BODY = 100 * 1024;
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Řádek Markdownu -> HTML (escapovaný text, **tučně**, `kód`). */
const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, '<code style="background:#f1f3f6;padding:0 3px;border-radius:3px">$1</code>');

/** Zpráva kontroly -> {subject, html, text}. Stav („Celkový stav: drobnosti“) jde do předmětu. */
export function kontrolaEmail(md) {
  const lines = String(md).replace(/\r/g, "").split("\n").filter((l) => !/^exit=\d+$/.test(l.trim()));
  const title = (lines.find((l) => /^#\s/.test(l)) || "# Kontrola vypadlo.cz").replace(/^#\s+/, "").trim();
  const stav = (/Celkový stav:\s*\**\s*([^.*\n]+)/i.exec(md) || [])[1]?.trim();
  const subject = `${title}${stav ? ` – ${stav}` : ""}`.replace(/[\r\n]+/g, " ").slice(0, 200);
  const out = [];
  // vnořený <ul> musí být uvnitř <li> (platné HTML): položka zůstává otevřená, dokud nepřijde další na stejné nebo nižší úrovni
  let list = 0; // hloubka otevřených <ul>
  const liOpen = []; // liOpen[k]: na úrovni k je otevřená <li>
  const close = (to) => {
    while (list > to) {
      if (liOpen[list]) out.push("</li>");
      liOpen[list] = false;
      out.push("</ul>");
      list--;
    }
  };
  for (const l of lines) {
    const li = /^(\s*)[-*]\s+(.*)$/.exec(l) || /^(\s*)\d+\.\s+(.*)$/.exec(l);
    if (li) {
      const depth = Math.min(3, Math.floor(li[1].length / 2) + 1);
      close(depth);
      if (list === depth && liOpen[depth]) {
        out.push("</li>");
        liOpen[depth] = false;
      }
      while (list < depth) {
        // skok o víc úrovní (nebo vnořený seznam bez rodiče) – prázdná položka bez odrážky jako obal
        if (list > 0 && !liOpen[list]) {
          out.push('<li style="list-style:none">');
          liOpen[list] = true;
        }
        out.push('<ul style="margin:0 0 10px;padding-left:20px">');
        list++;
        liOpen[list] = false;
      }
      out.push(`<li style="margin:0 0 4px">${inline(li[2])}`);
      liOpen[depth] = true;
      continue;
    }
    close(0);
    if (!l.trim()) continue;
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    if (h) out.push(h[1].length === 1 ? `<h1 style="font-size:20px;margin:0 0 14px">${inline(h[2])}</h1>` : `<h2 style="font-size:17px;margin:18px 0 8px">${inline(h[2])}</h2>`);
    else if (/^\|/.test(l)) out.push(`<pre style="margin:0;font-size:12px">${esc(l)}</pre>`);
    else out.push(`<p style="margin:0 0 12px">${inline(l)}</p>`);
  }
  close(0);
  const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:16px;background:#f4f6f9"><div style="max-width:720px;margin:0 auto;background:#fff;border:1px solid #e3e7ee;border-radius:12px;padding:20px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c2430">
${out.join("\n")}
<p style="margin:18px 0 0;font-size:12px;color:#667085">Automatická zpráva denní kontroly vypadlo.cz (ADR 0041).</p></div></body></html>`;
  return { subject, html, text: lines.join("\n").trim() };
}

export async function handleKontrola(request, env) {
  if (request.method !== "POST") return reply({ error: "Jen POST" }, 405);
  if (!(await tokenOk(env, request.headers.get("Authorization"), "KONTROLA_TOKEN"))) return reply({ error: "Neautorizováno" }, 401);
  if (!env.MAIL_REPLY_TO) return reply({ error: "Chybí MAIL_REPLY_TO" }, 500);
  const body = await request.text();
  if (!body.trim() || body.length > MAX_BODY) return reply({ error: "Prázdné nebo příliš velké tělo" }, 413);
  try {
    await sendEmail(env, { to: env.MAIL_REPLY_TO, ...kontrolaEmail(body) });
  } catch (err) {
    return reply({ error: String(err.message || err).slice(0, 200) }, 502);
  }
  return reply({ ok: true });
}
