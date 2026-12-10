# ADR 0038: Nový vzhled „mapa a karta“ (směr A)

- Stav: Přijato
- Datum: 2026-12-10

## Kontext

Vlastník označil dosavadní vzhled za nudný a „AI generický“. Na plátně jsme porovnali pět směrů (mapa a karta, cedule,
ciferník, semafor, zpráva) a vlastník vybral A: rozhraní jako mapová aplikace. Nejdůležitější je odpověď na otázku
„vypadlo něco na mé adrese?“, hlavně na mobilu; ostatní obsah je až pod ní. Návrhy obrazovek (mobil 1–15, desktop D1–D6)
jsou v artefaktu „vypadlo.cz – návrhy (mobil a desktop)“.

## Rozhodnutí

- Písmo **Atkinson Hyperlegible** (Braille Institute, OFL, uložené v `public/fonts`, 400 a 700, latin + latin-ext) místo
  Plus Jakarta Sans – navržené pro čitelnost, nepůsobí jako šablona.
- Paleta: podklad jako mapa `#e9ede6`, akcent `#1f5f99`, stav výpadek `#b02a1e`, plánované `#8a5300`, v pořádku `#1f6b43`.
- Úvodní stránka: mobil = mapa nahoře (46 % výšky), pod ní panel jako vysouvací karta; počítač = panel vlevo
  (max. 460 px), mapa vpravo přes výšku okna (sticky). Odpověď pro adresu je velký barevný nadpis bez rámečku;
  po zadání adresy se úvodní text skryje. Atribuce OSM zůstává vždy viditelná.
- Nadpis H1 a texty pro SEO zůstávají; mění se vzhled, ne obsah.
- Serverové stránky (detail výpadku, obec, přehledy, statistiky, návody): bílý list místo šedé plochy s kartami, sekce
  oddělené tenkou linkou. Detail výpadku: štítek stavu, nadpis, věta, čtyři fakta (začátek, předpoklad konce, kde,
  náhradní voda), hlavní tlačítko „Napište mi, až poteče“, ulice, průběh, šedý box „Co dělat teď“, souvislosti.
  Obec: štítek stavu, věta po službách z dat, skončené jen posledních 6 (zbytek rozbalovací).
- Žádné popisky verzálkami; titulky v seznamech bez opakování obce a data (jsou v řádku pod nimi).

## Důsledky

- Stránky s vlastním `<style>` (statistiky, historie zásobníků) přebírají písmo a barvy z proměnných automaticky.
- `:has()` (skrytí úvodu po zadání adresy) funguje ve všech současných prohlížečích; ve starších zůstane úvod vidět.
