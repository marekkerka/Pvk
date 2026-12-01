# 0013. ČEZ: obměna obcí, okno 72 h a úsporný tvar adres

- Stav: Přijato, seznam obcí nahrazen [ADR 0024](0024-cez-vsechny-obce.md)
- Datum: 2026-11-30

## Kontext

Widget bezstavy.cz (ADR 0012) vrací data jen po obcích. Území ČEZ má tisíce obcí, plánovaná vypnutí
jsou ohlášená ~14 dní dopředu a u větších měst mají desítky ulic s čísly domů. Všechna data úvodní
stránky (a snapshot v jednom řádku D1) by narostla o stovky kB a CPU cronu by nestačilo.

## Rozhodnutí

- Základ: 152 obcí s rozšířenou působností (`src/cez-towns.js`), 3 obce na běh dokola podle času
  (každá ~1× za 1,5 h); obce hlídaných adres navíc (meta `cezExtra`, ~1× za 16 min, max. 2 na běh).
- Do dat bereme jen probíhající a plánovaná vypnutí **do 72 h**; výpadek je rozdělený po obcích
  (`uid = cez:<id>:<kód obce>`), `qt` = obec dotazu (podle ní se data obměňují).
- Adresy v úsporném tvaru `{s, cp}` / `{s, co}` (+ `c` = část obce, když se liší) bez textu a souřadnic;
  poloha výpadku z RÚIAN postupně (4 dotazy na běh).
- Po výběru adresy web dohledá vypnutí v její obci hned (`/api/cez`, obec max. 1× za 15 min) – bez
  omezení na 72 h.

## Důsledky

Stránky obcí a články vznikají až 72 h před vypnutím (dřív ne). Upozornění na nové plánované vypnutí
přijde nejpozději ~3 dny předem. Obec mimo seznam bez hlídané adresy se v datech cronu neobjeví (jen
při vyhledání adresy). Kdyby se plán Cloudflare změnil na placený, lze okno i počet obcí na běh zvýšit.
