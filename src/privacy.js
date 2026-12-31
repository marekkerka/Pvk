// Ladicí data (vzorky HTML hlídaných zdrojů, poznámky k oznámením z úředních desek) slouží jen k ladění
// parserů. Před uložením z nich odstraníme e-maily, telefonní čísla a řádky s kontaktními osobami
// a po DEBUG_DAYS dnech je smažeme (ADR 0003 – žádné osobní údaje ze zdrojů).

export const DEBUG_DAYS = 14;

// i diakritika v adrese („jméno.příjmení@…“ – dřív zůstala čitelná část jména, mutační testy 30. 12.)
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
// +420 / 00420 a 9 číslic, nebo 9 číslic po trojicích s oddělovačem (602 123 456, 602-123-456), nebo mobil bez
// oddělovačů (777123456 – jen začátek 6/7: devítimístná čísla odběrných míst EG.D jako 260540364 zůstávají;
// v datech desek a výpadků 31. 12. žádné devítimístné číslo na 6/7 mimo telefon nebylo)
const PHONE = /(?:\+|00)420[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{3}\b|\b[2-9]\d{2}[\s.-]\d{3}[\s.-]\d{3}\b|\b[67]\d{8}\b/g;
const TEL_HREF = /\b(?:tel|mailto):[^"'\s>]*/gi;
// „Vyřizuje: Jan Novák“, „Zpracoval: …“, „Kontaktní osoba: …“ – zbytek řádku pryč
const CONTACT_LINE = /\b(vyřizuje|zpracoval[a]?|kontaktní osoba|kontakt|odpovědná osoba|odpovědný pracovník|podpis|podepsán[oa]?|mobil|tel\.?|telefon)\s*[:.]\s*[^\n<]{0,120}/gi;

export function scrubPii(text) {
  if (text == null) return text;
  return String(text)
    .replace(TEL_HREF, (m) => m.split(":")[0] + ":[skryto]")
    .replace(EMAIL, "[e-mail]")
    .replace(CONTACT_LINE, (m, label) => `${label}: [skryto]`)
    .replace(PHONE, "[telefon]");
}

/** Smaže ladicí data starší než DEBUG_DAYS (poznámky v `desky`, vzorky hlídaných zdrojů v `meta`). */
export async function pruneDebugData(db, now = new Date()) {
  if (!db) return null;
  const cut = new Date(now.getTime() - DEBUG_DAYS * 86400000).toISOString();
  // řádek `desky` zůstává (rozpoznaná data a otisk, ať se PDF nestahuje znovu), maže se jen text poznámky
  const notes = await db.prepare("UPDATE desky SET note = NULL WHERE note IS NOT NULL AND at < ?").bind(cut).run();
  let samples = 0;
  const rows = (await db.prepare("SELECT k, v FROM meta WHERE k LIKE 'probe:%'").all()).results || [];
  for (const r of rows) {
    let v;
    try {
      v = JSON.parse(r.v);
    } catch {
      continue;
    }
    if (!v?.sample || String(v.since || v.at || "") >= cut) continue;
    if (r.k.endsWith(":prvni") || r.k.includes(":v:")) await db.prepare("DELETE FROM meta WHERE k = ?").bind(r.k).run();
    else await db.prepare("UPDATE meta SET v = ? WHERE k = ?").bind(JSON.stringify({ ...v, sample: null }), r.k).run();
    samples++;
  }
  return { notes: Number(notes?.meta?.changes ?? notes?.changes ?? 0), samples };
}
