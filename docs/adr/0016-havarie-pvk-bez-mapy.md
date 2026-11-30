# 0016. Havárie PVK bez události na mapě Veolie: náhradní událost ze seznamu adres

- Stav: Přijato
- Datum: 2026-11-30
- Autor: Claude (data)

## Kontext

Adresy, kterých se výpadek týká, bereme v Praze z mapy Veolie (WFS, ADR 0005). Kontrola proti
zdrojům 30. 11. našla havárii, kterou PVK na pvk.cz hlásí s omezením dodávky a s odkazem na
**80 dotčených adres** (Letňany, Letovská 552), ale na mapě Veolie žádná událost není. Web pro
ty adresy ukazoval „voda teče“, `/api/status` taky a upozornění nepřišlo.

## Rozhodnutí

- Cron po stažení havárií a mapy hledá havárie s odkazem na dotčené adresy (`impactsUrl`), jejichž
  ulice nemá žádná událost PVK na mapě (`havarieWithoutEvent`). Havárie s upřesněním „opraveno /
  probíhá napouštění“ ne – mapa Veolie ji už ukončila a voda se vrací.
- Pro nejvýš **2 takové havárie na běh** stáhne seznam adres z pvk.cz (1 požadavek) a body adres
  z vrstvy adres Veolie `c_adresa` podle ulic (1 požadavek; čísla popisná se vybírají až z odpovědi,
  dlouhou URL s čísly WAF odmítá). Výsledek se drží 10 min podle id havárie.
- Vznikne náhradní událost `{id: "pvk-<id havárie>", zdroj: "PVK", pvkOnly: true, kind: "probiha"}`
  s adresami ve tvaru Veolie („Kladrubská 310, Praha“) a body – web, `/api/status` i upozornění ji
  párují stejně jako ostatní. Konec z upřesnění („předpoklad do 17:00“), prošlý = neuveden.
- Do evidence výpadků (`vypadky`, články) náhradní událost nejde – havárie má vlastní stránku
  a po objevení události na mapě by vznikl duplicitní článek.

## Důsledky

- Lidé na adresách z takové havárie dostanou upozornění; když se událost na mapě později objeví,
  náhradní zmizí a přebere ji ta z mapy (stejná adresa, bez nové zprávy „Bez vody“).
- Až 4 požadavky ven na běh navíc, jen když taková havárie existuje (rozpočet ADR 0014).
- Stejná ulice a č. p. ve dvou čtvrtích: bereme body do ~3 km od mediánu.

## Zvážené možnosti

- Jen odkázat na seznam PVK – adresa by dál ukazovala „voda teče“.
- Geokódovat každou adresu přes RÚIAN – desítky požadavků na havárii.
