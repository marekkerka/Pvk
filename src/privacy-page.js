// Stránka o zpracování osobních údajů (/soukromi, /en/privacy) – GDPR čl. 13, ADR 0027.
// Správce bez jména a adresy (rozhodnutí vlastníka 3. 12.), kontakt přes soukromi@vypadlo.cz (Email Routing).

import { pageShell } from "./shell.js";

export const PRIVACY_CONTACT = "soukromi@vypadlo.cz";

const TEXT = {
  cs: {
    path: "/soukromi",
    alt: "/en/privacy",
    title: "Ochrana osobních údajů – vypadlo.cz",
    desc: "Jaké údaje vypadlo.cz zpracovává (upozornění, hledání adresy, měření návštěvnosti), proč, jak dlouho a jak je smazat.",
    h1: "Ochrana osobních údajů",
    sections: [
      ["Kdo údaje zpracovává", `<p>vypadlo.cz je neoficiální přehled výpadků, který provozuje soukromá osoba – držitel domény vypadlo.cz (správce údajů). Ve věcech osobních údajů pište na <a href="mailto:${PRIVACY_CONTACT}">${PRIVACY_CONTACT}</a>. Odpovíme do 30 dnů.</p>`],
      ["Prohlížení webu", `<ul>
<li><strong>Žádné cookies.</strong> Návštěvnost měříme přes Cloudflare Web Analytics, které nic neukládá do prohlížeče a nesleduje vás napříč weby.</li>
<li><strong>Vaše adresa zůstává ve vašem zařízení.</strong> Zvolenou adresu a seznam hlídaných míst si web pamatuje v úložišti prohlížeče (localStorage), na server ji neposíláme kvůli ukládání.</li>
<li><strong>Hledání adresy</strong> se posílá na náš server jen kvůli našeptávači (adresní registr RÚIAN) a neukládáme ho. Technické záznamy o požadavcích (např. IP adresa) vede kvůli provozu a bezpečnosti náš poskytovatel hostingu Cloudflare a maže je automaticky během několika dnů.</li>
</ul>`],
      ["Upozornění v prohlížeči (Web Push)", `<p>Když zapnete upozornění, uložíme <strong>adresu push služby vašeho prohlížeče</strong> (bez jména či e-mailu) a <strong>hlídané místo</strong> (adresa a souřadnice), abychom vám mohli poslat zprávu o výpadku. Právní základ: váš souhlas (čl. 6 odst. 1 písm. a GDPR), který udělíte povolením upozornění. Údaje mažeme, když upozornění zrušíte, nebo když push služba oznámí, že odběr zanikl.</p>`],
      ["Upozornění e-mailem", `<p>Pokud se přihlásíte k upozorněním e-mailem, uložíme <strong>e-mail</strong>, <strong>hlídané místo</strong> a <strong>čas potvrzení</strong>. Odběr začne platit, až kliknete na odkaz v potvrzovacím e-mailu – tím ověříme, že schránka patří vám. Právní základ: souhlas (čl. 6 odst. 1 písm. a GDPR).</p>
<ul>
<li>Neověřené přihlášení mažeme do 48 hodin.</li>
<li>Jednou ročně se zeptáme, jestli upozornění dál chcete; bez odpovědi do 30 dnů odběr smažeme.</li>
<li>Nejvýš 6 e-mailů denně na jednu adresu – víc změn najednou pošleme v jednom e-mailu.</li>
<li>Každý e-mail obsahuje odkaz na odhlášení; po odhlášení údaje hned smažeme. Smažeme je i tehdy, když e-mail trvale nejde doručit nebo když zprávu označíte jako spam.</li>
<li>E-mail používáme jen k upozorněním na výpadky na hlídaném místě – žádný marketing, nikomu ho nepředáváme.</li>
</ul>`],
      ["Komu údaje svěřujeme", `<p>Web, databáze a rozesílání e-mailů běží u společnosti <strong>Cloudflare</strong> (zpracovatel; přenos mimo EU je krytý standardními smluvními doložkami a rámcem EU–USA). Upozornění v prohlížeči doručuje push služba výrobce vašeho prohlížeče (Google, Apple, Mozilla, Microsoft). Údaje neprodáváme ani nepředáváme dalším stranám.</p>`],
      ["Údaje o výpadcích", `<p>Přehled výpadků přebíráme z veřejných stránek provozovatelů. Jména a telefonní čísla pracovníků či zhotovitelů z nich neukládáme ani nezobrazujeme.</p>`],
      ["Vaše práva", `<p>Máte právo na přístup k údajům, jejich opravu a výmaz, omezení zpracování, přenositelnost a právo souhlas kdykoli odvolat (odhlášením upozornění). Napište na <a href="mailto:${PRIVACY_CONTACT}">${PRIVACY_CONTACT}</a>. Stížnost můžete podat u <a href="https://uoou.gov.cz" rel="noopener">Úřadu pro ochranu osobních údajů</a>.</p>`],
    ],
    updated: "Aktualizováno 3. 12. 2026.",
  },
  en: {
    path: "/en/privacy",
    alt: "/soukromi",
    title: "Privacy – vypadlo.cz",
    desc: "What data vypadlo.cz processes (alerts, address search, visitor statistics), why, for how long and how to delete it.",
    h1: "Privacy",
    sections: [
      ["Who processes the data", `<p>vypadlo.cz is an unofficial outage overview run by a private individual – the holder of the vypadlo.cz domain (data controller). For anything about personal data write to <a href="mailto:${PRIVACY_CONTACT}">${PRIVACY_CONTACT}</a>. We reply within 30 days.</p>`],
      ["Browsing the site", `<ul>
<li><strong>No cookies.</strong> We measure traffic with Cloudflare Web Analytics, which stores nothing in your browser and does not track you across sites.</li>
<li><strong>Your address stays on your device.</strong> The chosen address and your watched places are kept in browser storage (localStorage); we do not send them to the server for storage.</li>
<li><strong>Address search</strong> goes to our server only to power the suggestions (RÚIAN address register) and is not stored. Technical request logs (e.g. IP address) are kept by our hosting provider Cloudflare for operation and security and are deleted automatically within days.</li>
</ul>`],
      ["Browser alerts (Web Push)", `<p>When you turn on alerts we store your browser's <strong>push service address</strong> (no name or e-mail) and the <strong>watched place</strong> (address and coordinates) so we can send you an outage alert. Legal basis: your consent (Art. 6(1)(a) GDPR), given by allowing notifications. We delete the data when you turn alerts off or when the push service reports the subscription is gone.</p>`],
      ["E-mail alerts", `<p>If you sign up for e-mail alerts we store your <strong>e-mail</strong>, the <strong>watched place</strong> and the <strong>time of confirmation</strong>. The subscription starts only after you click the link in the confirmation e-mail – this verifies the mailbox is yours. Legal basis: consent (Art. 6(1)(a) GDPR).</p>
<ul>
<li>Unconfirmed sign-ups are deleted within 48 hours.</li>
<li>Once a year we ask whether you still want the alerts; without a reply within 30 days we delete the subscription.</li>
<li>At most 6 e-mails a day per address – several changes at once arrive in one e-mail.</li>
<li>Every e-mail has an unsubscribe link; after unsubscribing we delete the data immediately. We also delete it when the address permanently bounces or you mark a message as spam.</li>
<li>We use the e-mail only for outage alerts for the watched place – no marketing, never shared.</li>
</ul>`],
      ["Who we entrust data to", `<p>The site, database and e-mail delivery run on <strong>Cloudflare</strong> (processor; transfers outside the EU are covered by standard contractual clauses and the EU–US framework). Browser alerts are delivered by your browser vendor's push service (Google, Apple, Mozilla, Microsoft). We do not sell or share data with anyone else.</p>`],
      ["Outage data", `<p>Outage information comes from operators' public pages. We do not store or show names or phone numbers of their staff or contractors.</p>`],
      ["Your rights", `<p>You have the right to access, rectification, erasure, restriction, portability and to withdraw consent at any time (by unsubscribing). Write to <a href="mailto:${PRIVACY_CONTACT}">${PRIVACY_CONTACT}</a>. You can lodge a complaint with the Czech <a href="https://uoou.gov.cz" rel="noopener">Office for Personal Data Protection</a>.</p>`],
    ],
    updated: "Updated 3 December 2026.",
  },
};

export function privacyPage({ origin, lang = "cs" }) {
  const t = TEXT[lang] || TEXT.cs;
  const body = `<section class="card stack prose"><h1>${t.h1}</h1>
${t.sections.map(([h, html]) => `<h2>${h}</h2>${html}`).join("\n")}
<p class="note">${t.updated}</p></section>`;
  return pageShell({ lang, origin, path: t.path, altPath: t.alt, title: t.title, desc: t.desc, body });
}
