# 0024. ČEZ: všechny obce území, ne jen obce s rozšířenou působností

- Stav: Přijato – vlastník povolil větší počet dotazů (1. 12. 2026)
- Datum: 2026-12-01
- Nahrazuje část [ADR 0013](0013-cez-okno-a-obmena.md) (seznam obcí; okno 72 h a tvar adres platí dál)

## Kontext

Podle ADR 0013 jsme se ptali jen na 152 obcí s rozšířenou působností (+ obce hlídaných adres). Výpadky
v menších obcích jsme viděli jen tehdy, když zasáhly i obec ORP v tomtéž hlášení, nebo když tam někdo
hlídal adresu. Vlastník 1. 12. povolil víc dotazů na widget bezstavy.cz (`api.bezstavy.cz/cezd/api/inspecttown/<kód>`).

Průzkum 1. 12.: bezstavy.cz přesměrovává na `cezdistribuce.cz/nejde-mi-elektrina` (Next.js) chráněnou reCAPTCHA –
tu nepoužíváme (ADR 0002). Rozhraní widgetu po obcích dál funguje bez ní.

## Rozhodnutí

- `src/cez-towns-all.js`: všech 4 104 dalších obcí v okresech ČEZ (`CEZ_OKRESY`) z RÚIAN (kód, název, střed).
- Na každý běh hlavního cronu (2 min): 3 obce ORP (kolo ~1,7 h, beze změny) + **8 dalších obcí** (kolo ~17 h)
  + obce hlídaných adres (beze změny). Dotazy **postupně** (API má omezení rychlosti – nginx 429 při dávce), 11–13 požadavků na běh, ~4 s.
- Okno 72 h, rozdělení výpadku po obcích a uchování výpadků neobnovených obcí jako dosud (ADR 0013).

## Důsledky

Pokrytí ČEZ ze 152 na ~4 250 obcí; ve vzorku 48 malých obcí mělo výpadek 7. Plánovaná vypnutí v malé obci se objeví nejpozději ~17 h po zveřejnění
(okno 72 h je pořád delší), porucha v obci bez hlídané adresy může mít zpoždění až ~17 h – hlídané adresy
mají dál obměnu ~16 min. ~8 600 dotazů denně na bezstavy.cz (dřív ~2 200). Víc výpadků = větší data pro
web; sledovat velikost `/api/data` a CPU cronu. Kdyby ČEZ widget omezil, vrátit `CEZ_ALL_PER_RUN` na 0.
