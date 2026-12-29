# 0049. Zdroje dat jsou rovnocenné – selhání jednoho neovlivní ostatní

- Stav: Přijato (podnět vlastníka 29. 12. 2026: „ať tam není stejný nesmysl jako návrh, že adresa hlídání je závislá
  na jednom z mnoha dodavatelů dat“). Navazuje na ADR 0046 a 0047, rozšiřuje ADR 0004 a 0005.
- Datum: 2026-12-29

## Kontext

Ostatních ~60 zdrojů (registr `SOURCES`) má vlastní stav (`extra.meta[key]`), rozvrh a po chybě převezme svá minulá
data. Mapa Veolie a přehled PVK zůstaly „jádrem“ s vlastní cestou a na jejich stav byly navázané věci, které s nimi
nesouvisí (ověřeno v kódu při revizi architektury 29. 12.):

- snapshot (zdroj dat webu) se zapsal jen při čerstvé mapě Veolie nebo pvk.cz – jinak web zamrzl pro všechny zdroje;
- upozornění: výpadek pvk.cz zmrazil vodu všech vodáren Veolie v ČR (Zlín, Kladno, SčVK…);
- `/api/health` hlásil „down“ podle tří stránek Veolie/PVK, výpadek BVK nebo ČEZ jen „degraded“;
- API (`stavDat`) určovalo stav dat o vodě pro celou ČR podle mapy Veolie, i pro Brno (BVK);
- výpadek pvk.cz přepsal výpadky z mapy Veolie (bez městské části, cisteren a upřesněného konce);
- nenačtená vodárna mapy Veolie zmizela z webu (ostatní zdroje převezmou minulá data); cron bral až 30 min stará data
  z paměti isolate jako čerstvá, takže chování záviselo na tom, který isolate běžel;
- karta adresy hledala stav zdroje pod jménem poskytovatele (`vakhod`), stav je ale pod klíčem zdroje (`hod`).

## Rozhodnutí

1. **Jeden klíč a jeden stav zdroje** – `src/source-state.js`: `sourceKey()` převede kód mapy Veolie, poskytovatele
   i klíč registru na jeden klíč, `sourceState()` vrátí aktuální / zastaralá / nedostupná data stejně pro každý zdroj
   (mapa Veolie po jednotlivých vodárnách podle `failed`).
2. **Snapshot v každém běhu**, i bez čerstvé mapy Veolie a pvk.cz (jejich část je ze zálohy s původním časem
   načtení). Nezapíše se jen tehdy, když některá část nemá ani zálohu (studený start).
3. **Nenačtená vodárna mapy Veolie převezme výpadky z posledního stavu** (`carryFailedEvents`), jako ostatní zdroje.
   V cronu je stará hodnota z paměti isolate selhání, ne čerstvá data.
4. **Upozornění po zdrojích**: výpadek pvk.cz převezme z minula jen PVK.
5. **Obohacení výpadků mapy Veolie přehledem PVK i ze zálohy** (do 6 h); počet cisteren, který se do 30 min vrátí,
   se v časové ose nezapíše.
6. **API a karta adresy** berou stav zdroje, který adresu pokrývá (`coverageBy` vrací klíč zdroje).
7. **`/api/health`**: `ok` = web plní základní funkce (data z cronu do 15 min, výběr adresy funguje). Žádný zdroj web
   „neshodí“; každý nenačtený zdroj – i jednotlivá vodárna mapy Veolie (`wfs:KÓD`) – je problém v `problemy`.

8. **Párování adres na jednom místě** – `public/match.js` (čistý JS bez závislostí): server ho importuje
   (`src/notify.js`), prohlížeč ho načte jako modul s verzí v adrese. Dřív měl klient ruční kopii s jinou strukturou.
9. **Výpadek ukončí jen jeho vlastní kanál** – sloupec `vypadky.src` (migrace 0007: kód mapy Veolie nebo klíč
   registru); `closable` = kanál se v tomto běhu načetl. Volné převzetí uid jen při shodě ulic.
10. **Mapa Veolie jako běžný zdroj** – `eventOutage()` v `public/match.js` převede událost mapy na `Outage` (adresy
    jako text s polohou, body, `extent` = přesný rozsah polygonu, `quality` = zákal/nepitná voda). Upozornění
    (`computeState`), API (`addressStatus`), pokrytí adresy a evidence (`fromVeoliaEvents`) pracují s jedním
    seznamem `allOutages(data)`; `hitsAddress` je jen obal nad `hitsOutage`. Identita ve stavu odběru zůstává
    (hlášenka), takže změna neposlala žádné zprávy navíc.

11. **Stav zdrojů v tabulce `source_state`** (migrace 0008): řádek na zdroj, zápis jen při změně; cron z ní bere
    minulý stav, snapshot je jen data pro web. Obejití `meta.cezState` zrušeno.
12. **Jedna evidence výpadků**: tabulka `vyluky` se nezapisuje (byla duplikát výpadků mapy Veolie ve `vypadky`),
    statistiky a pokrytí čtou `vypadky`. Plánovaná odstávka zůstane plánovanou i po začátku, když byla ohlášená
    předem (mapa Veolie ji po zahájení vede jako poruchu – 287 záznamů opraveno 29. 12.). Havárie PVK (`havarie`,
    rejstřík pvk.cz – většina nejsou výpadky dodávky) se navážou na výpadek (`vypadek_id`, migrace 0009, 110 zpětně);
    navázaná havárie přesměruje na článek výpadku, seznamy a mapa webu odkazují rovnou na článek.

13. **Prohlížeč a výpis na webu nad `Outage`**: `public/app.js` drží jeden seznam `data.outages` (mapa Veolie převedená
    `eventOutage` + pole pro zobrazení, další zdroje beze změny) a mapa, seznamy i karta adresy čtou jen pole Outage;
    převod opačným směrem (`extraToEvent`) zmizel. Výpis výpadků v HTML úvodní stránky (`src/seo.js`) má jednu funkci
    řádku pro všechny zdroje.

## Důsledky

- Výpadek mapy Veolie nebo pvk.cz zhorší jen jejich vlastní data; ostatní zdroje, upozornění a stav webu jedou dál.
- Hlídač zdrojů (`watchdog`) hlásí nenačtené vodárny mapy po jedné – první e-mail po nasazení vyjmenuje ty, které
  teď nejdou.
- Polygon mapy Veolie bez adres už nepáruje celou obec (dřív to dělal jen web, upozornění ne); se sloučenou kopií
  z webu vodárny páruje podle ulice – dřív sloučení upozornění pro takový výpadek úplně vypnulo.
- Tabulka `vyluky` zůstává jako archiv (nezapisuje se); `havarie` zůstává jako rejstřík PVK pro pražské stránky.
