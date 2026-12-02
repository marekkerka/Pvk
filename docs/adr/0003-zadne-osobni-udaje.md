# 0003. Osobní údaje ze zdrojů neukládáme ani nezobrazujeme

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

Některé zdroje uvádějí u odstávek jména a telefony lidí: zhotovitele u PREdistribuce, podpisy
pracovníků u VaK Přerov, jména v závorkách v poznámkách BVK. Pro účel webu nejsou potřeba a jejich
šíření (a indexace vyhledávači) by bylo zbytečné zpracování osobních údajů.

## Rozhodnutí

Parsery tyto údaje odstraní před uložením; do D1, snapshotu, API ani HTML se nedostanou. Veřejná
kontaktní čísla provozovatelů (poruchové linky) zobrazovat smíme. E-maily a polohy odběratelů
upozornění neposíláme třetím stranám a nezobrazujeme.

## Důsledky

Nový parser musí mít test, že jména/telefony z ukázkových dat ve výstupu nejsou. Při auditu
zobrazení dat se kontroluje i únik osobních údajů.

## Doplněk 2. 12. 2026: ladicí data

Ladicí data (vzorky HTML hlídaných zdrojů v `meta probe:*`, text oznámení z úředních desek
v `desky.note`, když parser nenašel adresy) se před uložením čistí funkcí `scrubPii`
(`src/privacy.js`): e-maily, telefonní čísla, odkazy `tel:`/`mailto:` a řádky typu „Vyřizuje:“,
„Zpracoval:“, „Kontaktní osoba:“. Metadata PDF (autor) se zahazují už v `pdfText`. Po 14 dnech
ladicí text mažeme (`pruneDebugData`, AI cron jednou denně ve 3:00 UTC); rozpoznaná data
oznámení a otisky zůstávají, aby se PDF nestahovala znovu. Logy Workers Observability drží
Cloudflare 3 dny.
