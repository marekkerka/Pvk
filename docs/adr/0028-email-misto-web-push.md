# 0028. Web nabízí jen upozornění e-mailem, Web Push skrytý

- Stav: Přijato (nahrazuje ADR 0015)
- Datum: 2026-12-03
- Autor: vlastník projektu + Claude Code

## Kontext

ADR 0015 nabízel na webu jen Web Push. Vlastník (3. 12.): výpadky jsou zřídka a lidé si web neotvírají –
upozornění má přijít spolehlivě i po měsících, bez povolování v prohlížeči a bez „přidat na plochu“ na
iPhonu. E-mailový kanál je od 3. 12. hotový a zabezpečený (ADR 0027: Cloudflare Email Service, šifrovaný
e-mail, double opt-in, Turnstile, SPF/DKIM/DMARC prošly).

## Rozhodnutí

- Karta adresy nabízí **jen e-mail** (formulář s Turnstile a souhlasem, odkaz na `/soukromi`).
- **E-mail je jediný kanál pro nové odběry** – web i API (`/api/subscribe` přijme jen `channel: "email"`).
  Tlačítko „Upozornit mě“ (Web Push) z webu mizí, ntfy se nenabízí (lidé ho nepoužívají).
- **Stávající push a ntfy odběry dál fungují** (server je obsluhuje) a jdou zrušit; nové nevznikají.
- Beta skončila: secret `EMAIL_ALLOW` smazán, e-mail je dostupný všem.
- Texty webu (FAQ, návody) mluví o e-mailu.

## Důsledky

- Upozornění přijde i lidem, kteří web dlouho neotevřeli, a na všech zařízeních. Cena: e-mail je
  pomalejší než push o desítky sekund a e-maily stojí (3 000/měsíc v Workers Paid, pak 0,35 USD/1 000).
- Push kód (service worker, VAPID) zůstává kvůli stávajícím odběrům; až žádné nezbudou, lze ho odstranit.

## Zvážené možnosti

- Nechat push jako hlavní a e-mail jako doplněk – vlastník push pro tento druh služby nechce.
- Push úplně vypnout i pro stávající odběry – zbytečně by přestalo chodit upozornění lidem, kteří si ho zapnuli.
