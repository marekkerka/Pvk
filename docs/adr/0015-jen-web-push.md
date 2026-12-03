# 0015. Web nabízí jen Web Push

- Stav: **Nahrazeno [ADR 0028](0028-email-misto-web-push.md)** (3. 12.: web nabízí jen e-mail)
- Datum: 2026-11-30
- Autor: vlastník projektu + Claude (data)

## Kontext

ADR 0007 zavedl Web Push jako hlavní kanál a ntfy jako alternativu. Odběr přes ntfy ale vyžaduje
instalaci aplikace ntfy a ruční přihlášení k tématu – běžný návštěvník to dělat nebude a volba
na kartě adresy jen mate. Vlastník: „Push notifikace z webu je jediná správná metoda.“

## Rozhodnutí

- Na webu nabízíme jen Web Push (tlačítko „Upozornit mě“). Volbu ntfy z karty adresy odstraňujeme.
- iPhone/iPad: Web Push funguje od iOS 16.4 jen pro web přidaný na plochu – karta to vysvětluje
  (Sdílet → Přidat na plochu) místo nabízení jiného kanálu.
- Server kanál ntfy dál obsluhuje: stávající odběry ntfy zůstávají funkční, API (`/api/subscribe`
  s `channel: "ntfy"`) ho dál přijímá (agenti, integrace). E-mail zůstává připravený a vypnutý (ADR 0007).

## Důsledky

Jednodušší rozhodování pro uživatele, jeden kanál k testování. Kdo má prohlížeč bez Web Push,
upozornění z webu nedostane (karta doporučí jiný prohlížeč). Spolehlivost doručení Web Push je
tím důležitější (rozpočet požadavků, opakování – viz práce na upozorněních).

## Zvážené možnosti

- Nechat ntfy jako „jinou možnost“ – zbytečná překážka a matoucí volba pro většinu lidí.
- Zrušit ntfy úplně i na serveru – rozbilo by existující odběry a integrace, přínos žádný.
