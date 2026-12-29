# 0048. Časová osa výpadku bez šumu zdrojů; recyklované uid = nový výpadek

- Stav: Přijato (podnět vlastníka 29. 12. 2026: časová osa Plzně 2272 „plná takových informací, co nikomu nic nedají“)
- Datum: 2026-12-29

## Kontext

Časová osa (`vypadky_log`) zapisovala každou změnu, kterou cron (každé 2 min) uviděl. Když zdroj kolísá – mapa Veolie
22. 12. padala, web vodárny střídá dvě verze stránky, sloučení s mapou Veolie se střídá s rozdělením – vznikaly desítky
řádků bez informace: „skončilo / znovu“ (4 142 řádků u 84 výpadků), změna konce 12:00 → 16:00 → 12:00 (195 dvojic),
37× „spuštěno“ u jednoho výpadku, 10× „sloučeno“ se stejným cílem. Opačný problém: Třebíč použila stejný slug
(„malinovskeho-namesti-2“) 30. 11. i 22. 12. a nový výpadek se zapsal jako „znovu“ do článku z listopadu.

## Rozhodnutí

Při zápisu (`recordOutages`):
- návrat do 30 min po konci (`FLAP_MS`) smaže záznam o konci, „znovu“ se nepřidá;
- změna konce, která do 30 min vrací předchozí hodnotu, smaže předchozí změnu a sama se nezapíše;
- „spuštěno“ jen jednou za výpadek, „sloučeno“ jen jednou se stejným cílem;
- ukončený výpadek, který se vrátí po 3 dnech (`REUSE_MS`) a s jiným začátkem, je nový výpadek: starý záznam dostane
  uid `…~id` (článek i časová osa zůstanou), nový záznam vznikne normálně (článek, upozornění).

Stránka výpadku navíc skryje starší dvojice „skončilo / znovu“ do 30 min (`withoutBlips`). Historický šum z doby
před touto změnou byl 29. 12. z D1 smazán se zálohou v `~/pvk-kontroly/zalohy/`.

Počet cisteren se zapisuje dál při každé změně – průběh 0 → 3 → 10 je pro čtenáře užitečný.

## Důsledky

- Skutečný návrat výpadku po víc než 30 min a skutečná změna odhadu konce zůstanou vidět.
- Opakovaný výpadek se stejným uid a stejným začátkem (zdroj ho na noc stáhne, ráno vrátí) zůstává jedním záznamem.
- Podmíněné zápisy (`INSERT … WHERE NOT EXISTS`) stojí jedno čtení navíc jen při změně, ne v každém běhu.
