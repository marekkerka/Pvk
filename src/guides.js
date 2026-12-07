// Návody „Nejde proud – co dělat“ a „Netopí / neteče teplá voda – co dělat“ (česky i anglicky).
// Na začátku vždy aktuální stav z dat (kolik výpadků teď hlásíme), pak postup krok za krokem.

import { icon } from "./icons.js";
import { pageShell, esc } from "./shell.js";
import { plural } from "./i18n.js";

export const GUIDES = {
  elektrina: { cs: "/nejde-proud-co-delat", en: "/en/power-outage-what-to-do" },
  teplo: { cs: "/netopi-teplo-co-delat", en: "/en/no-heating-what-to-do" },
};

const mkL = (lang) => (cs, en) => (lang === "en" ? en : cs);

const searchForm = (lang) => {
  const L = mkL(lang);
  return `<form class="search-mini" action="${lang === "en" ? "/en/" : "/"}" method="get" role="search"><label for="q2" class="visually-hidden">${L("Adresa", "Address")}</label>
<input id="q2" name="q" type="search" placeholder="${L("Ulice a číslo, obec", "Street and number, town")}" autocomplete="off" required>
<button class="btn" type="submit">${L("Zkontrolovat adresu", "Check address")}</button></form>`;
};

function content(utility, lang) {
  const L = mkL(lang);
  if (utility === "elektrina") {
    return {
      title: L("Nejde proud? Co dělat při výpadku elektřiny – krok za krokem", "Power outage? What to do, step by step"),
      h1: L("Nejde proud? Co dělat krok za krokem", "No power? What to do, step by step"),
      desc: L(
        "Výpadek proudu: jak zjistit, jestli jde o poruchu v síti nebo jen u vás, kam volat (ČEZ, PRE, EG.D), co dělat s lednicí a spotřebiči a jak dostat upozornění na odstávku.",
        "Power outage: how to tell whether it is the grid or just your home, whom to call (ČEZ, PRE, EG.D), what to do with the fridge and appliances, and how to get alerts.",
      ),
      sections: [
        [
          L("1. Jde proud jen vám?", "1. Is it just you?"),
          L(
            `<ul><li><strong>Jistič a chránič</strong> – zkontrolujte elektroměrový rozvaděč a domovní jističe. Vypadlý chránič často způsobí jeden vadný spotřebič.</li>
<li><strong>Sousedé a pouliční osvětlení</strong> – když nesvítí ani u sousedů, jde o výpadek v síti.</li>
<li><strong>Plánovaná odstávka</strong> – distributor ji oznamuje předem; zadejte adresu výše.</li></ul>`,
            `<ul><li><strong>Breaker and RCD</strong> – check the meter cabinet and your fuse box. A tripped RCD is often caused by one faulty appliance.</li>
<li><strong>Neighbours and street lights</strong> – if they are dark too, it is a grid outage.</li>
<li><strong>Planned shutdown</strong> – the distributor announces it in advance; enter your address above.</li></ul>`,
          ),
        ],
        [
          L("2. Nahlaste poruchu distributorovi", "2. Report the fault to the distributor"),
          L(
            `<p>Volá se distributorovi (ne obchodníkovi s elektřinou). Číslo je i na faktuře:</p><ul>
<li>Praha a Roztoky – <strong>PREdistribuce</strong>: <a href="tel:224915151">224 915 151</a></li>
<li>většina Čech a severní Morava – <strong>ČEZ Distribuce</strong>: <a href="tel:800850860">800 850 860</a></li>
<li>jižní Čechy a jižní Morava – <strong>EG.D</strong>: <a href="tel:800225577">800 22 55 77</a></li></ul>`,
            `<p>Call the distribution company (not your electricity supplier). The number is also on your bill:</p><ul>
<li>Prague and Roztoky – <strong>PREdistribuce</strong>: <a href="tel:224915151">224 915 151</a></li>
<li>most of Bohemia and North Moravia – <strong>ČEZ Distribuce</strong>: <a href="tel:800850860">800 850 860</a></li>
<li>South Bohemia and South Moravia – <strong>EG.D</strong>: <a href="tel:800225577">800 22 55 77</a></li></ul>`,
          ),
        ],
        [
          L("3. Během výpadku", "3. During the outage"),
          L(
            `<ul><li>Lednici a mrazák neotvírejte – plný mrazák vydrží zhruba den, lednice několik hodin.</li>
<li>Vypněte spotřebiče, které by se po obnovení zapnuly samy (sporák, žehlička, topidla).</li>
<li>Šetřete baterii telefonu; svítilna je bezpečnější než svíčky.</li>
<li>Elektrické vytápění a čerpadla nejdou – v zimě se oblékněte a zavřete místnosti, které nepotřebujete.</li></ul>`,
            `<ul><li>Keep the fridge and freezer closed – a full freezer lasts about a day, a fridge several hours.</li>
<li>Switch off appliances that would turn on by themselves (stove, iron, heaters).</li>
<li>Save your phone battery; a torch is safer than candles.</li>
<li>Electric heating and pumps stop – in winter dress warmly and close rooms you do not need.</li></ul>`,
          ),
        ],
        [
          L("4. Po obnovení dodávky", "4. When the power is back"),
          L(
            `<ul><li>Zapínejte spotřebiče postupně, ne všechny najednou.</li><li>Zkontrolujte potraviny v mrazáku a nastavení hodin a kotle.</li>
<li>Když jde proud všem kromě vás, je porucha nejspíš v domě – volejte elektrikáře.</li></ul>`,
            `<ul><li>Switch appliances on gradually, not all at once.</li><li>Check food in the freezer and reset clocks and the boiler.</li>
<li>If everyone has power except you, the fault is probably in the building – call an electrician.</li></ul>`,
          ),
        ],
      ],
    };
  }
  return {
    title: L("Netopí topení nebo neteče teplá voda? Co dělat – krok za krokem", "No heating or hot water? What to do, step by step"),
    h1: L("Netopí topení nebo neteče teplá voda? Co dělat", "No heating or hot water? What to do"),
    desc: L(
      "Nehřejí radiátory nebo neteče teplá voda: jak zjistit, jestli jde o odstávku teplárny, poruchu v domě nebo vzduch v radiátoru, koho kontaktovat a jak dostat upozornění.",
      "Cold radiators or no hot water: how to tell a heating plant shutdown from a fault in the building or air in the radiator, whom to contact and how to get alerts.",
    ),
    sections: [
      [
        L("1. Je hlášená odstávka nebo porucha teplárny?", "1. Is a heating plant shutdown or fault reported?"),
        L(
          `<p>Zadejte adresu výše – sledujeme Pražskou teplárenskou, Veolia Energie, Plzeňskou teplárenskou, Teplárny Brno, EOP, THHK (Hradec Králové), Energetiku Třinec, Jihlavské kotelny a ČEZ Teplárenskou. Uvidíte, do kdy má odstávka trvat, a můžete si zapnout upozornění.</p>`,
          `<p>Enter your address above – we follow Pražská teplárenská, Veolia Energie, Plzeňská teplárenská, Teplárny Brno, EOP, THHK (Hradec Králové), Energetika Třinec, Jihlavské kotelny and ČEZ Teplárenská. You will see how long the shutdown should last and can turn on alerts.</p>`,
        ),
      ],
      [
        L("2. Nic hlášeného není?", "2. Nothing reported?"),
        L(
          `<ul><li><strong>Studený jen jeden radiátor</strong> – odvzdušněte ho a zkontrolujte termostatickou hlavici.</li>
<li><strong>Studené celé byty v domě</strong> – porucha domovní předávací stanice nebo kotelny: volejte správce domu nebo SVJ.</li>
<li><strong>Jen teplá voda</strong> – často jde o domovní cirkulaci nebo ohřívač; správce domu to předá dodavateli tepla.</li>
<li><strong>Vlastní kotel</strong> – zkontrolujte tlak v soustavě a přívod plynu či proudu; poruchu řeší servis kotle.</li></ul>`,
          `<ul><li><strong>Only one radiator cold</strong> – bleed it and check the thermostatic valve.</li>
<li><strong>All flats in the building cold</strong> – fault in the building's heat exchanger or boiler room: call the building manager or owners' association.</li>
<li><strong>Only hot water</strong> – often the building's circulation or water heater; the manager passes it to the heat supplier.</li>
<li><strong>Own boiler</strong> – check the system pressure and the gas or power supply; a boiler service fixes faults.</li></ul>`,
        ),
      ],
      [
        L("3. Během odstávky v zimě", "3. During a winter shutdown"),
        L(
          `<ul><li>Předtopte a zavřete okna; větrejte jen krátce a nárazově.</li><li>Zatáhněte závěsy a zavřete dveře do nevyužívaných místností.</li>
<li><strong>Nikdy netopte plynovým sporákem ani troubou</strong> – hrozí otrava oxidem uhelnatým.</li>
<li>Přímotop pomůže, ale nezapínejte víc velkých spotřebičů najednou (jistič).</li>
<li>Zeptejte se starších a nemocných sousedů, jestli nepotřebují pomoc.</li></ul>`,
          `<ul><li>Heat up in advance and keep windows closed; ventilate only briefly.</li><li>Close curtains and doors to unused rooms.</li>
<li><strong>Never heat with a gas stove or oven</strong> – risk of carbon monoxide poisoning.</li>
<li>An electric heater helps, but do not run several big appliances at once (circuit breaker).</li>
<li>Check on elderly or ill neighbours.</li></ul>`,
        ),
      ],
    ],
  };
}

/** Stránka návodu; rows = aktuální výpadky dané služby (probíhající a plánované). */
export function utilityGuidePage({ origin, utility, lang = "cs", rows = [] }) {
  const L = mkL(lang);
  const c = content(utility, lang);
  const path = GUIDES[utility][lang];
  const running = rows.filter((r) => r.status === "probiha").length;
  const planned = rows.filter((r) => r.status === "planovana").length;
  const listUrl = { elektrina: L("/vypadky-proudu", "/en/power-outages"), teplo: L("/vypadky-tepla", "/en/heating-outages") }[utility];
  const n = (k, cs, en) => plural(lang, k, cs, en);
  const now = L(
    `Právě teď sledujeme ${n(running, ["probíhající výpadek", "probíhající výpadky", "probíhajících výpadků"], [])} a ${n(planned, ["plánovanou odstávku", "plánované odstávky", "plánovaných odstávek"], [])}.`,
    `Right now we track ${n(running, [], ["ongoing outage", "ongoing outages"])} and ${n(planned, [], ["planned shutdown", "planned shutdowns"])}.`,
  );
  const crumbs = [
    { name: L("Mapa", "Map"), url: lang === "en" ? "/en/" : "/" },
    { name: c.h1, url: path },
  ];
  const body = `<nav class="crumbs" aria-label="${L("Drobečková navigace", "Breadcrumb")}"><a href="${crumbs[0].url}">${esc(crumbs[0].name)}</a> › <span aria-current="page">${esc(c.h1)}</span></nav>
<section class="card"><div class="status-line"><span class="badge-ic">${icon(utility === "elektrina" ? "bolt" : "flame")}</span><h1>${esc(c.h1)}</h1></div>
<p>${now} <a href="${listUrl}">${L("Přehled", "Overview")} →</a></p>
${searchForm(lang)}</section>
${c.sections.map(([h, html]) => `<section class="card"><h2>${esc(h)}</h2>${html}</section>`).join("\n")}
<section class="card"><h2>${L("Upozornění e-mailem", "Alerts by e-mail")}</h2><p>${L(
    `Zadejte adresu na <a href="/">úvodní stránce</a> a k ní svůj e-mail – napíšeme, když na adrese začne výpadek, a večer předem připomeneme ohlášenou odstávku. Bez registrace, odhlásíte se odkazem v každé zprávě.`,
    `Enter your address on the <a href="/en/">home page</a> and your e-mail – we write when an outage starts at your address and remind you of announced shutdowns the evening before. No account; unsubscribe with the link in any message.`,
  )}</p></section>`;
  return pageShell({
    lang,
    origin,
    path,
    altPath: GUIDES[utility][lang === "en" ? "cs" : "en"],
    title: `${c.title} | vypadlo.cz`,
    desc: c.desc,
    body,
    nav: "navod",
    ogType: "article",
    ld: [
      { "@type": "BreadcrumbList", itemListElement: crumbs.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: origin + it.url })) },
      { "@type": "Article", headline: c.h1, inLanguage: lang, author: { "@type": "Organization", name: "vypadlo.cz" } },
    ],
  });
}
