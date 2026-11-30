# 0007. Upozornění přes Web Push a ntfy, bez zprávy hned po přihlášení

- Stav: Přijato (zapsáno zpětně)
- Datum: 2026-11-30

## Kontext

E-mail vyžaduje placenou službu a ověřenou doménu; lidé chtějí upozornění hned. Zpráva o výpadku,
který člověk právě vidí na webu, je spam.

## Rozhodnutí

Hlavní kanál je Web Push (VAPID, klíč jen v secretu `VAPID_PRIVATE_JWK`), alternativa ntfy.
E-mail (Resend) je připravený, ale vypnutý bez `RESEND_API_KEY`. Při potvrzení odběru se hned uloží
výchozí stav (`saveBaseline`) – posílají se jen **změny** (nový výpadek, konec, cisterna, připomínka
plánované odstávky ~14 h předem). Zprávy v jazyce odběru (cs/en). Po nasazení se hromadně nic neposílá.

## Důsledky

Výpočet stavu pro tisíce odběrů musí být levný (předvýběr podle bbox, ADR 0008).
