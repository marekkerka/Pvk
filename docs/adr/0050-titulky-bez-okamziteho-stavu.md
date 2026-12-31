# 0050. Titulky a popisky stránek míst bez okamžitého stavu

- Stav: Přijato (schválil vlastník 31. 12. 2026)
- Datum: 2026-12-31

## Kontext

Stránky obcí, městských částí, krajů a služeb měly v `<title>` a popisku aktuální počty („aktuálně bez výpadku“, „teď 2,
plánováno 27“). Google ale ukazuje titulek z poslední návštěvy, často dny starý: při výpadku tak mohl tvrdit, že žádný není.
Search Console (28 dní do 29. 12.): CTR 5 %, většina zobrazení na 6.–10. místě, dotazy „aktuální havárie vody <obec>“.

## Rozhodnutí

- `<title>` a popisek těchto stránek jsou stálé: služba + místo slovy, která lidé hledají („Aktuální havárie vody …“,
  „Výpadky proudu …“). Žádné počty, data ani „teď / bez výpadku“.
- Služby v titulku obce mají pevné pořadí voda, proud, teplo.
- Aktuální stav a počty zůstávají v nadpisu H1 a obsahu stránky.
- Netýká se stránek jednotlivých výpadků (tam datum a „vyřešeno“ popisují konkrétní událost).

## Důsledky

Hlídá `test/titulky.test.js`. Dopad vyhodnotit v Search Console koncem ledna 2027 (CTR a pozice stránek obcí a `/vypadky-proudu`).
