# 0045. Exporty otevřených dat úředních desek čteme i při zákazu v robots.txt

- Stav: Přijato (rozhodnutí vlastníka 27. 12. 2026, varianta a) bodu 15 v ke-schvaleni.md)
- Datum: 2026-12-27

## Kontext

Kontrola 27. 12. zjistila, že u 91 z 306 adres v `src/desky-list.js` zakazuje `robots.txt` pro `*` cestu exportu
(67× Vismo `/opendata-uredni-deska`, 8× `imunis.cz`, 5 obvodů Ostravy a 11 dalších). Vismo a další systémy dávají
`Disallow: /` celému webu kromě vyhledávačů. Exporty ale jsou otevřená data podle OFN úřední desky, zveřejněná právě
pro strojové čtení a z velké části zapsaná v Národním katalogu otevřených dat.

## Rozhodnutí

- Exporty otevřených dat úředních desek (OFN JSON-LD, `src/desky-list.js`) čteme bez ohledu na `robots.txt`:
  robots.txt cílí na procházení webu, export je strojové rozhraní, které obec zveřejnila.
- Platí dál: jen veřejně dostupné adresy, střídmě (deska nejvýš jednou za ~10 h), náš User-Agent, žádné obcházení
  WAF, captchy, blokací podle IP nebo výzev proti robotům (ADR 0002). Když obec export zablokuje, vyřadíme ho.
- HTML desky (ADR 0042) a jiné webové stránky: `robots.txt` dodržujeme beze změny.

## Důsledky

- Zůstává 91 desek a přibylo 7 nalezených 27. 12. (Moravské Branice, Krajková, Lešany, Bobnice, Krchleby,
  Hrubý Jeseník, Oskořínek).
- Skripty hledání (`scripts/hledani-desek.mjs`) a denní kontrola nemají u exportů OFN kvůli robots.txt nic vyřazovat.
