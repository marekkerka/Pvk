# 0005. Jednotný model výpadku `Outage` pro všechny služby

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Zdroje mají úplně jiné formáty (tabulky HTML, RSS, WFS, JSON) a jinou granularitu (adresy, ulice,
jen obec, jen č. p.). Web, upozornění, články, statistiky i MCP potřebují jeden tvar.

## Rozhodnutí

Každý zdroj se převádí na `Outage`: `uid, provider, src, utility (voda|elektrina|teplo|plyn),
subUtility, kind, status (planovana|probiha|ukoncena), place, obec, castObce, mestskaCast, streets,
addressesCount, addresses[{t,s,cp,co,lat,lon}], lat, lon, start, endEst, relief, description,
company, sourceUrl` (+ interní `geoQuery/geoNear/geoCoarse/geoMiss`). Ukládá se do D1 `vypadky`
a `vypadky_log`; podrobnosti v `docs/zdroje.md`. `uid` musí být stabilní – když zdroj mění ID
(Vodárna Zlín), páruje se podle obsahu (provider|kind|start|end|místo).

## Důsledky

Nový zdroj nepotřebuje změny v klientu ani upozorněních. Interní pole pro geokódování se do
prohlížeče neposílají (`slimStringify` v `src/http.js`).
