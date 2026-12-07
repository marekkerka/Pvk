# 0033. Rady a vysvětlení v sekci Články, postupné zveřejnění s pravdivým datem

- Stav: Přijato
- Datum: 2026-12-05
- Autor: vlastník projektu + Claude Code

## Kontext

Vlastník chce kvůli SEO 30 dlouhých článků (CZ + EN): rady k výpadkům, připravenost na výpadek vody a energií
a vysvětlení odborných pojmů. Informace mají mít skutečnou hodnotu (ověřené na internetu). Původně zazněl
požadavek, aby články vypadaly jako psané během tří měsíců, s datem vytvoření až 3 měsíce zpět.

Zpětné datování jsme odmítli: web existuje od 29. 11. 2026, takže by `datePublished` tvrdilo něco, co není
pravda (klamání čtenářů i vyhledávačů; zásady Googlu pro strukturovaná data vyžadují přesné datum, Google navíc
zná datum prvního procházení). Vlastník zvolil postupné zveřejnění dopředu.

## Rozhodnutí

- Rady jsou v existující sekci **Články**: `/clanky/<slug>` (vedle redakčních souhrnů z dat) a anglicky
  `/en/articles/<slug>`, přehled `/en/articles`. Odkaz „Články / Articles“ je v horním menu (z úvodní stránky
  jen tam; patička už odkaz měla).
- Texty jsou statické moduly `src/rady/<id>.js` (obě jazykové verze, meta tagy, FAQ, zdroje). Rozvrh
  `SCHEDULE` v `src/rady.js`: první 3 vyšly hned, zbylých 27 vychází zhruba 2× týdně do poloviny března 2027.
  Článek je vidět (stránka, přehled, sitemap, odkazy `rada:<id>` z jiných rad) až od svého data; do té doby
  404. Datum zveřejnění je tedy skutečné datum, kdy článek začal být veřejně dostupný. Nasazení není potřeba,
  rozhoduje čas požadavku.
- Meta: unikátní `title` (40–62 znaků) a `description`, canonical + hreflang mezi CZ a EN, `og:type=article`,
  `article:published_time`/`modified_time`, JSON-LD `BlogPosting`, `BreadcrumbList` a `FAQPage`. Zdroje
  jsou pod článkem a v `citation`.
- Texty napsali AI agenti s rešerší na internetu podle zadání (autoritativní zdroje, platnost předpisů k 12/2026,
  žádná vymyšlená čísla) a koordinátor je zkontroloval. Při změně předpisu se text opraví a doplní se `updated`.

## Důsledky

Blog pravidelně roste bez další práce. Neveřejné texty jsou vidět ve veřejném repozitáři – to nevadí.
Kontrolu formátu hlídá `test/rady.test.js`. Další rady = nový soubor v `src/rady/`, záznam v `SCHEDULE`,
přegenerovat `src/rady/index.js` (seznam importů).
