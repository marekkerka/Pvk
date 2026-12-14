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
