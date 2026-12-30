// Atom feed nejnovějších výpadků a odstávek (/feed.xml, /en/feed.xml, /obec/<slug>/feed.xml).

import { articleUrl, articleTitle, articleLead } from "./articles.js";

const x = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

export async function feedRows(db, { obec = null, limit = 50 } = {}) {
  const q = obec
    ? db.prepare("SELECT * FROM vypadky WHERE obec = ? AND status NOT IN ('zrusena', 'sloucena') ORDER BY id DESC LIMIT ?").bind(obec, limit)
    : db.prepare("SELECT * FROM vypadky WHERE status NOT IN ('zrusena', 'sloucena') ORDER BY id DESC LIMIT ?").bind(limit);
  return (await q.all()).results;
}

export function atomFeed({ origin, rows, lang = "cs", title, selfPath, htmlPath }) {
  const updated = rows.reduce((m, r) => (r.updated_at && String(r.updated_at) > m ? String(r.updated_at) : m), "") || new Date().toISOString();
  const entries = rows
    .map((r) => {
      const url = origin + articleUrl(r, lang);
      return `<entry><id>${x(url)}</id><title>${x(articleTitle(r, lang))}</title><link href="${x(url)}"/><updated>${x(r.updated_at || r.first_seen)}</updated><published>${x(r.first_seen)}</published><summary>${x(articleLead(r, lang))}</summary></entry>`;
    })
    .join("\n");
  const body = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">
<id>${x(origin + selfPath)}</id><title>${x(title)}</title><updated>${x(updated)}</updated>
<link rel="self" href="${x(origin + selfPath)}"/><link rel="alternate" href="${x(origin + htmlPath)}"/>
<author><name>vypadlo.cz</name></author>
${entries}
</feed>`;
  return new Response(body, { headers: { "Content-Type": "application/atom+xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
