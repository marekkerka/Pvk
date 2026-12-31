# 0052. ČEVAK: oznámení ze záhlaví stránek obcí, jen začátek stránky, obce se střídají

- Stav: Přijato (31. 12. 2026, schválil vlastník)

## Kontext

ČEVAK (jižní Čechy, ~340 obcí) je od 3. 12. zapojený mapou platformy ramjet (`cevak`). Platforma umí typy havárie
a odstávky a u VAK Beroun a Energie AG Kolín z ní výpadky chodí, ČEVAK je ale na mapu nedává – za prosinec nula,
ani havárie ve Vimperku 23. 12. Závěr v `docs/zdroje.md` („havárie jen jako zpětné tiskové zprávy“) byl mylný:
ČEVAK píše oznámení volným textem do **záhlaví stránky každé obce** (`/qf/cs/ramjet/moje-obec/detail?localPartId=…`),
s poznámkou „Informace o poruchách jsou průběžně aktualizovány a jsou kompletní“.

Vzorek 31. 12. (78 obcí, jen začátek stránek): oznámení mají 2 (Vimperk – havárie, Horní Dvořiště – mangan ve vodě);
části obcí bez oznámení. Seznam obcí má 759 položek, z toho 309 stránek obcí; 12 obcí (Prachatice, Soběslav…) má jen
stránky částí. Stránka má ~740 kB (mapa celého území), záhlaví je v prvních ~35 kB. `sitemap.xml` stránky obcí nemá,
souhrnný seznam oznámení neexistuje. E-mailový odběr je po obcích za reCAPTCHA (automaticky ne).

## Rozhodnutí

- Zdroj `cevakweb` (provider `cevak`): seznam stránek v `src/cevak-obce.js` (342 stránek: obce + části obcí bez
  vlastní stránky), obnova skriptem `scripts/cevak-obce.mjs` (40 dotazů, s pauzou).
- **Jen začátek stránky** (`fetchHead`: čte proud do konce záhlaví, nejvýš 96 kB, pak spojení ukončí) – ~47 kB místo 740 kB.
- **Střídání bez stavu** podle čísla šestiminutovky (rozvrh zdroje po 6 min): obce s hlídanou adresou (meta
  `watchTowns` z odběrů, obnova po 30 min) každý 3. běh (18 min), 30 větších měst po hodině, ostatní po 6 h;
  nejvýš 14 stránek za běh, po třech souběžně. ~90 dotazů/h, ~4 MB/h.
- Čtení textu pravidly: datum zveřejnění („23.12. 8.55“), termín „dne … od … do …“, „nepotrvá déle než tři hodiny“;
  porucha bez odhadu konce platí 12 h od zveřejnění; zákal/mangan/nepitná voda platí, dokud na stránce visí
  (převzaté nejvýš 7 h bez nového přečtení, max. 60 dní od zveřejnění). Ulice z textu doplní AI (`AI_SOURCES`).
- Obce mimo běh: platná oznámení se převezmou z minulého stavu; nestáhne-li se v běhu nic = chyba zdroje.
- Osobní údaje: text prochází `scrubPii` (ADR 0003).

## Důsledky

- Oznámení se objeví se zpožděním do 18 min (hlídané obce), 1 h (větší města) nebo 6 h (ostatní). Krátké havárie
  v malých obcích můžeme minout – odběr e-mailů po obcích (ručně, vlastník) je zapsaný v `docs/ke-schvaleni.md`.
- Změna webu ČEVAK (bez záhlaví) se ukáže jako chyba zdroje v `/api/health`.
