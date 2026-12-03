// Roční ověření zájmu o e-mailová upozornění (ADR 0027): po roce od potvrzení (nebo posledního ověření)
// pošleme „Chcete dál dostávat upozornění?“ s odkazem na jedno kliknutí; bez odezvy do 30 dnů odběr smažeme.
// Drží seznam čistý (doručitelnost, GDPR – minimalizace údajů). Běží v AI cronu (src/index.js).

import { reconfirmEmail, sendEmail, subEmail } from "./email.js";
import { unsubscribeLink } from "./notify.js";
import { hmac } from "./crypto.js";

const DAY = 24 * 3600 * 1000;
export const RECONFIRM_AFTER = 365 * DAY;
export const RECONFIRM_GRACE = 30 * DAY;
const PER_RUN = 5; // e-mailů za jeden běh AI cronu (každých 10 min)

export const reconfirmSig = (env, id) => hmac(env.UNSUB_KEY, `reconfirm:${id}`);
export async function reconfirmLink(env, sub) {
  return `${sub.origin}/api/reconfirm?id=${sub.id}&sig=${await reconfirmSig(env, sub.id)}`;
}

/** Projde potvrzené e-mailové odběry: komu poslat dotaz, koho smazat. */
export async function runReconfirm(env, store, now = Date.now()) {
  if (!store || !env.UNSUB_KEY) return { skipped: "bez DB nebo UNSUB_KEY" };
  const subs = (await store.listSubs()).filter((s) => s.channel === "email" && s.confirmed);
  let asked = 0;
  let removed = 0;
  for (const sub of subs) {
    const base = Date.parse(sub.reconfirmedAt || sub.confirmedAt || sub.created);
    if (sub.reconfirmAskedAt) {
      if (now - Date.parse(sub.reconfirmAskedAt) > RECONFIRM_GRACE) {
        await store.deleteSub(sub.id);
        removed++;
      }
      continue;
    }
    if (!(now - base > RECONFIRM_AFTER) || asked >= PER_RUN) continue;
    try {
      const to = await subEmail(env, sub);
      const unsub = await unsubscribeLink(env, sub);
      await sendEmail(env, { to, ...reconfirmEmail({ nazev: sub.nazev, url: await reconfirmLink(env, sub), unsubscribeUrl: unsub }), unsubscribeUrl: unsub });
      sub.reconfirmAskedAt = new Date(now).toISOString();
      await store.saveSub(sub);
      asked++;
    } catch (err) {
      if (err.gone) {
        await store.deleteSub(sub.id); // adresa potlačená – odběr zrušit
        removed++;
      }
    }
  }
  return { asked, removed };
}
