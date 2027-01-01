# 0040. Stránky nedostupné z IP adres Cloudflare čte vlastní server (relay)

- Stav: Přijato (rozhodnutí vlastníka 14. 12. 2026); upřesňuje [0002](0002-jen-verejna-data.md)
- Datum: 2026-12-14

## Kontext

Dva veřejné weby odpovídají běžným návštěvníkům, ale ne Workeru: **CHEVAK Cheb** (od 7. 12. HTTP 429, 8. 12. 403,
i při jednom dotazu za hodinu) a **Pražská plynárenská Distribuce** (od 7. 12. požadavky z Workeru visí do timeoutu,
odjinud 0,1 s). Worker sdílí IP adresy s ostatními zákazníky Cloudflare; ochrany webů je zřejmě omezují plošně,
ne kvůli vypadlo.cz. Test 14. 12. z vlastního serveru vlastníka (VM `a1`, Oracle Cloud): obě stránky HTTP 200
za 0,2–1,2 s, robots.txt cesty povoluje, parsery data přečetly.

## Rozhodnutí

- Pro tyto dva zdroje stahuje stránky vlastní server vlastníka (`scripts/relay.sh`, cron po 30 min): stejný
  User-Agent `vypadlo.cz/1.0 (+https://vypadlo.cz; neoficialni prehled vypadku)`, žádné jiné hlavičky ani
  napodobování prohlížeče, jen cesty povolené v robots.txt, nejvýš 3 detaily PPD za běh.
- Server posílá HTML na `POST /api/relay/<klíč>` (secret `RELAY_TOKEN`, Bearer); Worker ho uloží do D1 `meta`
  (`relay:*`) a cron ho předá loaderům (`ctx.relay`). Parsování a pravidla dat (ADR 0003) zůstávají ve Workeru.
- Data starší než 3 h = chyba zdroje (watchdog to nahlásí); detail PPD, který ještě nedorazil, nechá minulý stav.
- Nejde o obcházení ochrany cílenou na nás: když provozovatel zablokuje i vlastní server nebo nás požádá,
  přestaneme a zdroj vypneme. Další zdroje přes relay jen s novým rozhodnutím vlastníka v tomto ADR.

## Důsledky

- Závislost na jednom serveru vlastníka: když neběží, zdroje po 3 h zčervenají (ne falešné „obnoveno“ – výpadky
  selhaného zdroje jsou chráněné, viz `collectOutages`).
- Token je jen v secretu Workeru a v souboru `~/.vypadlo-relay` (práva 600) na serveru; necommituje se.

## Doplněk 31. 12. 2026: zdroje Veolie z domácího připojení (rozhodnutí vlastníka)

- **Kontext:** mapa Veolie (`mapy.veoliavoda.cz`: události PVK, cisterny NZV), WFS SčVK (`uap.scvk.cz`) a výluky
  tepla Veolie Energie (`udalosti.vecr.cz`) z Workeru visí do timeoutu. Test 31. 12.: neodpovídají ani z VM `a1`
  (Oracle Cloud, IP ve Velké Británii), z domácího připojení vlastníka v ČR ano. BVK (`mapy.bvk.cz`) při prvním testu
  nešlo ani z domova, později už ano (viz níže).
- **Rozhodnutí:** vlastník schválil relay i pro tyto čtyři zdroje. Stahuje je jeho počítač doma
  (`scripts/relay.sh veolia`, cron po 5 min) se stejným User-Agentem; co stáhnout, určuje Worker
  (`GET /api/relay/plan`, jen s tokenem). Odpověď (JSON) jde na `POST /api/relay/<klíč>`
  (`wfs-pvk`, `wfs-scvk`, `nzv`, `vecr`), ne-JSON se odmítne, aby chybová stránka nepřepsala poslední dobrá data.
- Worker dál zkouší **nejdřív přímé stažení**; kopii z relay použije jen při chybě a jen do stáří 20 min
  (`RELAY_FRESH`, běžící havárie), jinak je zdroj selhaný jako dřív. Až zdroj Cloudflaru zase odpoví, relay se
  přestane používat sám.
- **Zamítnuto:** rezidenční proxy a Apify (placené, a hlavně rotující cizí domácí IP adresy skrývají, odkud
  dotazy jdou – to je obcházení ochrany, které ADR 0002 vylučuje).
- **BVK a Orange Pi (31. 12. odpoledne):** `mapy.bvk.cz` z českého připojení odpovídá, ze 7 měřicích bodů v DE, AT, FR a NL
  se k němu ani k `vecr` a mapě Veolie nejde připojit (Plzeň `mapy.vodarna.cz` ano) – servery zřejmě pouštějí jen adresy z ČR.
  Vlastník schválil i BVK (klíč `bvk`). Stahuje Orange Pi doma (uživatel `marek`, cron po 5 min). Překladač Tailscale na něm
  nefunguje, proto `~/.curlrc` s `doh-url = "https://1.1.1.1/dns-query"`.
- Ostatní vodárny na mapě Veolie (SCV, SVAS, VODASOK, PRIBRAM, VZ, VOSROK, RAVOS, MOVO, KHP) jdou jedním dotazem
  `wfs-other` (~1,5 MB, stejně jako z Workeru). Worker odpověď rozdělí podle pole `zdroj` do `relay:wfs-<kód>`
  (řádek D1 má limit 2 MB) a použije ji jen, když jsou čerstvé všechny vodárny – chybějící by jinak vypadala,
  že nic nehlásí, a její výpadky by „skončily“.

## Doplněk 1. 1. 2027: SmVaK z domácího připojení (rozhodnutí vlastníka)

- **Kontext:** od 1. 1. 2027 ~06:00 UTC firewall SmVaK (Radware, `Server: rdwr`) přesměruje dotazy na `ps.smvak.cz`
  z Workeru i z VM `a1` na `error.smvak.cz/blockpage.html` („Neoprávněná aktivita“), a to i s prohlížečovým
  User-Agentem – blokace jde podle IP adresy (datacentra). Z domácího připojení vlastníka stránky odpovídají normálně.
  Dotazujeme se 2 stránkami jednou za 10 min, zátěž to nebyla.
- **Rozhodnutí:** vlastník vědomě schválil relay i pro SmVaK, ačkoli blokační stránka mluví o neoprávněné aktivitě
  (ne jen o nedostupnosti jako u Veolie) a SmVaK patří do skupiny Veolia, které nepíšeme.
  Klíče `smvak-poruchy` a `smvak-odstavky` (HTML) jsou v plánu Orange Pi jen v první polovině každých 10 min, takže SmVaK
  dostane stejně dotazů jako dřív od Workeru. Skript se neměnil (stahuje, co je v plánu). Uloží se jen stránka
  s formulářem přehledu; blokační nebo cizí stránka se odmítne (400) a nepřepíše poslední dobrou kopii.
- Worker dál zkouší nejdřív sám; kopii použije jen při chybě a do stáří 20 min (`RELAY_FRESH`).
- Kdyby SmVaK zablokoval i domácí adresu nebo o to požádal, relay pro SmVaK se vypne (ne obchází dál).
