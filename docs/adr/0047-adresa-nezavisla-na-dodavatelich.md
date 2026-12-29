# 0047. Adresa je nezávislá na dodavatelích dat (jen RÚIAN)

- Stav: Přijato (podnět vlastníka 29. 12. 2026: „můžu mít adresu klidně a přidat zdroj i později nebo ho vyměnit“). Nahrazuje
  část ADR 0046 o jističi mapy Veolie u adres.
- Datum: 2026-12-29

## Kontext

Hledání a výběr adresy se ptaly na název domu adresní vrstvy mapy Veolie. Uložená adresa (prohlížeč, odběry) pak měla
název ve tvaru jednoho dodavatele („Dykova 2, Praha“) a při výpadku jeho mapy čekalo hledání na odpověď (ADR 0046).
Párování s výpadky přitom funguje i bez toho názvu: poloha do 12 m a číslo domu, ulice a obec (`sameVeoliaHouse`).
Ověření na 78 adresách z výpadků Veolie 29. 12.: všech 78 spárováno.

## Rozhodnutí

- Adresa = adresní místo RÚIAN: kód adresního místa (`kod`), plná adresa (`plna`), krátký popisek a poloha. Hledání,
  výběr i „Moje poloha“ se ptají jen ČÚZK. Mapa Veolie (vrstva `c_adresa`) se pro adresy nepoužívá vůbec; zůstává jen
  cronu pro polohu adres havárií PVK.
- S výpadky libovolného zdroje se adresa páruje až při porovnání (`hitsAddress`, `hitsOutage` v `src/notify.js`,
  kopie v `public/app.js`). Nový nebo vyměněný zdroj nepotřebuje měnit uložené adresy ani odběry.
- Kód adresního místa se ukládá v prohlížeči i u nových odběrů – pro zdroje, které uvádějí adresy kódem RÚIAN.
- Když ČÚZK neodpovídá: našeptávač to řekne („zkuste za chvíli, nebo polohu“), výběr adresy vrátí 503, „Moje poloha“
  páruje podle souřadnic. Náhradní hledání přes mapu Veolie je zrušené.
- Starší uložené adresy s názvem Veolie dál fungují (přesná shoda názvu i poloha).
- `scripts/overeni-parovani.mjs` ověří párování na adresách z aktuálních výpadků mapy Veolie; denní kontrola ho
  spouští jednou týdně, když mapa jde.

## Důsledky

- Hledání adresy závisí jen na ČÚZK, ne na žádném dodavateli dat.
- Dům, jehož bod se v mapě Veolie liší o víc než 12 m a název nejde porovnat podle čísla, by se nespároval. Ověřovací
  skript takové případy ukáže.
- Z `src/wfs.js` zmizelo hledání ve vrstvě adres (`searchAddresses`, `addressesNear`) a jistič mapy Veolie.
