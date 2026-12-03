# 0027. Upozornění e-mailem: bezpečné uložení, ověření adresy, doručitelnost, odhlášení

- Stav: Přijato a zavedeno 3. 12. 2026 (spuštěno pro všechny, ADR 0028)
- Datum: 2026-12-03
- Autor: Claude Code (průzkum a plán na žádost vlastníka)

## Kontext

Vlastník chce lidem nabídnout upozornění na výpadky pro adresu i e-mailem (vedle Web Push, ADR 0015).
Požadavky: bezpečné uložení e-mailu, ověření, že adresa patří tomu, kdo se přihlásil, nepadat do spamu
a snadné odhlášení přímo z e-mailu.

**Co už v kódu je** (`src/email.js`, `src/subscribe.js`, `src/store.js`, ADR 0007): kanál `email`
přes Resend, vypnutý bez `RESEND_API_KEY`/`MAIL_FROM`. Má double opt-in s potvrzením přes GET → POST
(antispamové skenery odkazy otevírají, ale formulář neodešlou), hlavičky `List-Unsubscribe` +
`List-Unsubscribe-Post: One-Click` (RFC 8058), odkaz na odhlášení v patičce, limit 5 adres na e-mail,
neověřené odběry se mažou po 48 h a k tomu limit 5 pokusů/min/IP (`SUBSCRIBE_LIMITER`).

**Co chybí nebo je slabé (audit 3. 12.):**

1. **E-mail i token leží v D1 jako čitelný text.** E-mail je v `odbery.data` (JSON) vedle polohy
   a adresy, tedy *kde kdo bydlí + jeho e-mail*. Token, který slouží k potvrzení, odhlášení i čtení
   stavu, je uložený přímo, takže kdo získá export D1, může odběry ovládat.
2. **Únik informace o odběru.** `POST /api/subscribe` u už potvrzeného odběru vrací `alreadyActive: true`.
   Kdokoli tak zjistí, jestli daný e-mail hlídá danou adresu (tedy jestli tam ten člověk asi bydlí).
3. **Zahlcení cizí schránky.** Opakovaná žádost pro stejný e-mail a adresu smaže čekající odběr
   a pošle nové potvrzení. Brzdí to jen limit na IP, takže z víc IP lze zahltit cizí schránku
   potvrzovacími e-maily, a ty kazí pověst odesílatele.
4. **Chybí DNS pro poštu.** `vypadlo.cz` nemá SPF, DKIM ani DMARC (ověřeno `dig` 3. 12.), takže
   doménu dnes může kdokoli podvrhnout jako odesílatele. Gmail od listopadu 2025 nevyhovující poštu
   odmítá (550). Microsoft vyžaduje SPF + DKIM + DMARC od 5. 5. 2025. Seznam bere DKIM jako nutnost
   a hromadnou poštu bez něj hodnotí jako spam.
5. **Rozesílka narazí na limity.** Free plán má 50 požadavků ven na běh (sdílí se se zdroji,
   ADR 0014). Resend zdarma má **100 e-mailů/den** a 3 000/měsíc. Jedna větší pražská havárie
   s desítkami až stovkami odběrů by denní strop vyčerpala a zbytek lidí by nedostal nic.
6. **Chybí zpracování odrazů a stížností.** Bez mazání neplatných adres a adres, které označily
   zprávu jako spam, roste podíl odrazů (bounce) a pověst odesílatele klesá.
7. **Chybí stránka o zpracování osobních údajů** (GDPR čl. 13) a záznam o udělení souhlasu.
8. **Upozornění chodí ke každé změně zvlášť.** Například připomínka a začátek odstávky by přišly
   jako samostatné e-maily, chybí jejich sloučení a strop počtu e-mailů na odběr za den.

**Průzkum poskytovatelů (3. 12. 2026):**

| Poskytovatel | Cena | Pro nás |
|---|---|---|
| **Cloudflare Email Service** (Email Sending z Workeru) | free plán jen na **ověřené** adresy vlastního účtu (max. 200), tedy pro veřejné odběry nepoužitelný; **Workers Paid 5 USD/měs.**: 3 000 e-mailů/měs. v ceně, pak 0,35 USD/1 000 | binding `send_email` (žádný API klíč v secretu), DNS se nastaví ve stejné zóně (SPF a DKIM na `cf-bounce`), automatický seznam potlačených adres (hard bounce, stížnosti; binding vrátí `E_RECIPIENT_SUPPRESSED`), žádný další zpracovatel údajů. Stejný plán řeší i ke-schvaleni #4 (limity CPU, požadavků a KV). |
| Resend | zdarma 3 000/měs., **100/den**; Pro 20 USD/měs. za 50 000 | kód je hotový; denní strop je pro výpadky nevhodný; další zpracovatel (USA), stížnosti a odrazy jen přes webhook (další endpoint a secret) |
| Amazon SES | ~0,10 USD/1 000 | nejlevnější, ale nový AWS účet (ne pracovní), opuštění sandboxu na žádost, IAM klíče v secretu, odrazy přes SNS; pro náš objem zbytečně složité |

## Rozhodnutí (návrh)

### Poskytovatel
- Doporučujeme **Cloudflare Email Service na Workers Paid** (5 USD/měsíc, přínosy navíc viz ke-schvaleni #4).
  Odesílání oddělíme rozhraním `sendEmail(env, msg)` tak, aby šel případně vrátit Resend (kód už existuje).
- Nepoužíváme sledovací pixely ani přepisování odkazů kvůli měření prokliků (soukromí i doručitelnost).

### Uložení (nová migrace, nový formát odběru)
- **E-mail šifrujeme** AES-GCM (Web Crypto) klíčem `EMAIL_ENC_KEY` (secret). V D1 je jen `email_enc`
  (nonce + šifrový text) a **slepý index** `email_hash = HMAC-SHA256(EMAIL_HASH_KEY, normalizovaný e-mail)`
  pro hledání duplicit a limit 5 adres na e-mail. Bez obou secretů je export D1 bezcenný.
- **Tokeny ukládáme jen jako SHA-256 hash.** Účely oddělíme:
  - *potvrzovací token*: jednorázový, platí 48 h;
  - *odkaz na odhlášení a správu*: `id.exp.HMAC(UNSUB_KEY, id|účel)`, nic se pro něj neukládá, platí
    po celou dobu odběru, dá se zneplatnit rotací klíče;
  - *token pro stav na webu*: jen hash.

  Porovnání v konstantním čase (`crypto.subtle.timingSafeEqual`).
- Záznam souhlasu: `confirmedAt`, verze textu souhlasu (`consentV`) a jazyk. IP adresu neukládáme,
  stačí časová značka potvrzení z odkazu doručeného do schránky, který dokládá vlastnictví adresy.
- Doba uložení: neověřené 48 h; aktivní do odhlášení; po trvalém odrazu (hard bounce) nebo stížnosti
  smazat hned; jednou za 12 měsíců e-mail „chcete dál dostávat upozornění?“ s potvrzením, bez odpovědi
  do 30 dnů odběr smazat.

### Ověření, že e-mail patří přihlášenému (double opt-in)
- Ponecháme GET → stránka s tlačítkem → POST potvrdí. Do 48 h a jednorázově.
- **Odpověď API je vždy stejná**: „Pokud adresa existuje, poslali jsme odkaz.“ Nikdy neprozradíme,
  že e-mail už odběr má. Potvrzený odběr dostane místo potvrzení e-mail „už to hlídáte“, ale nejvýš 1×/24 h.
- Proti zahlcení schránky: **Cloudflare Turnstile** (zdarma, bez cookies) na e-mailovém formuláři;
  nejvýš 1 potvrzovací e-mail na stejný `email_hash` za 10 min a 3 za den (D1); k tomu stávající limit IP.
- Před odesláním ověříme MX záznam domény (DNS přes HTTPS, 1 požadavek) a zachytíme překlepy typu
  `gmial.com` → méně odrazů.

### Doručitelnost (nepadat do spamu)
- DNS: SPF a DKIM podle Email Service (`cf-bounce`, zarovnaná doména `vypadlo.cz`). DMARC nejdřív
  `p=none` s hlášeními `rua` (DMARC Management v Cloudflare je zdarma). Po 2–4 týdnech čistých hlášení
  `p=quarantine` a pak `p=reject`. Stav viz „Stav DNS“ níže.
- Odesílatel `upozorneni@vypadlo.cz`, `Reply-To` na skutečnou schránku přes Email Routing
  (přesměrování k vlastníkovi). Ne `no-reply`. Přijímat poštu na `postmaster@` a `abuse@`.
- Každý e-mail má text i HTML, jasný předmět bez emoji a velkých písmen, adresu a důvod v prvním řádku,
  „Proč tento e-mail dostáváte“ a viditelné odhlášení. Hlavičky `List-Unsubscribe` (HTTPS) +
  `List-Unsubscribe-Post`. Jde o transakční e-maily vyžádané uživatelem, žádná obchodní sdělení.
- Odchozí hodnoty bez CR/LF (předmět, jméno adresy) – ochrana proti vložení hlaviček.
- **Méně e-mailů:** změny jednoho odběru v jednom běhu = jeden e-mail; strop 6 e-mailů/odběr/den
  (zbytek se přidá do dalšího e-mailu); připomínky plánovaných odstávek posíláme jen mezi 7 a 21 h.
- Odrazy a stížnosti: Email Service je potlačí sám. `E_RECIPIENT_SUPPRESSED` → odběr smazat.
  Sledovat podíl odrazů < 2 % a stížností < 0,1 % (Google Postmaster Tools, registrace domény na
  fbl.seznam.cz). Kontrolu přidat do hodinové kontroly produkce.

### Odhlášení
- V každém e-mailu „Odhlásit tuto adresu“ (stránka s tlačítkem, POST) a „Spravovat upozornění“
  (všechny adresy daného e-mailu, odhlásit vše). Odhlášení jedním klikem z poštovního klienta
  (RFC 8058) je hotové; rozšíříme ho o podepsaný odkaz.
- Odhlášení platí okamžitě a smaže odběr i stav (`stavy`). Nic dalšího už nepřijde.

### Rozesílka
- E-maily do fronty v D1 (`odchozi`), cron posílá v rámci rozpočtu (ADR 0014) a opakuje
  s rostoucím odstupem. Zpráva starší 6 h se zahodí, protože upozornění na výpadek už by nemělo smysl.
- Denní strop poskytovatele hlídáme (počítadlo v `meta`). Při 80 % stropu se zastaví „už to hlídáte“
  e-maily a uvítací souhrny, aby zbylo na upozornění.

### Právní stránka
- Stránka `/soukromi` (cs/en): kdo je správce a kontakt (rozhodne vlastník), účel, právní základ
  (souhlas, čl. 6 odst. 1 písm. a GDPR, odvolatelný odhlášením), doba uložení, zpracovatelé
  (Cloudflare, případně Resend), práva subjektu. Odkaz u formuláře: „Odesláním souhlasíte se
  zpracováním e-mailu a adresy pro zasílání upozornění.“
- Údaje odběratelů nikdy nevypisovat do logů (log jen `id` odběru), nedávat do ladicích vzorků
  ani do MCP/API.

## Důsledky

- Kanál e-mail se na webu nabídne vedle Web Push. Mění se tím ADR 0015 („jen Web Push“), po přijetí
  bude 0015 „Upraveno 0027“.
- 3 nové secrety (`EMAIL_ENC_KEY`, `EMAIL_HASH_KEY`, `UNSUB_KEY`), migrace `odbery` (nové sloupce,
  převod 0 existujících e-mailových odběrů – kanál zatím nikdo nepoužívá), Turnstile (site key + secret).
- Ztráta `EMAIL_ENC_KEY` = ztráta e-mailů odběratelů. Klíč uložit i mimo Cloudflare (správce hesel vlastníka).
- Zvýšená odpovědnost: e-mail + adresa bydliště jsou osobní údaje. Do ADR 0003 doplnit, že pravidla
  pro údaje odběratelů jsou v tomto ADR.

## Stav DNS (nastaveno 3. 12. 2026 přes dashboard Cloudflare)

| Záznam | Hodnota | Účel |
|---|---|---|
| `vypadlo.cz` TXT | `v=spf1 include:_spf.mx.cloudflare.net ~all` | (od zapnutí Email Routing; původně `-all`) – Email Routing |
| `vypadlo.cz` MX ×3 | `route1–3.mx.cloudflare.net` | příjem pošty na `postmaster@`, `abuse@`, `soukromi@` |
| `cf-bounce.vypadlo.cz` MX ×3 + TXT | `route1–3.mx.cloudflare.net`, `v=spf1 include:_spf.mx.cloudflare.net ~all` | obálka (Return-Path) a odrazy Email Sending – SPF zarovnané s `vypadlo.cz` (relaxed) |
| `cf-bounce._domainkey.vypadlo.cz` TXT | DKIM klíč RSA 2048 | podpis `d=vypadlo.cz` (zarovnaný) |
| `_dmarc.vypadlo.cz` TXT | `v=DMARC1; p=none; rua=mailto:…@dmarc-reports.cloudflare.net; fo=1` | **fáze 1: jen sledování**, hlášení v Cloudflare (Email → DMARC Management) |

Email Sending je pro `vypadlo.cz` zapnutý (free plán – posílá jen na ověřené adresy účtu, k testování stačí).
Email Routing (`postmaster@`, `abuse@`, Reply-To) zatím ne – čeká na volbu cílové schránky (ke-schvaleni #2c).

**Postup DMARC:** `p=none` od 3. 12. → po 2 týdnech čistých hlášení (žádný neznámý odesílatel, naše pošta
`pass`) `p=quarantine; pct=100` (~17. 12.) → po dalších 2–4 týdnech `p=reject`. Před zpřísněním zkontrolovat
hlášení v DMARC Management.

## Zavedeno 3. 12. 2026

- **Kritická oprava double opt-in:** `POST /api/subscribe` vracel u e-mailu `id` a `token` a stejný token byl
  v potvrzovacím odkazu – kdokoli mohl přihlásit cizí e-mail a sám ho potvrdit. Nově potvrzuje jen
  jednorázový `confirmToken` poslaný e-mailem; odpověď je vždy `{ok, pending, channel, nazev}` (neprozradí
  existující odběr ani limit 5 adres). Potvrzovací e-maily: nejvýš 1 za 10 min pro stejné místo, 3 za
  24 h na adresu. Tokeny se porovnávají v konstantním čase (`sameToken`), předmět e-mailu bez CR/LF.
  Testy `test/subscribe.test.js`.
- **Správce údajů** (rozhodnutí vlastníka): na webu bez jména a adresy – „soukromá osoba, držitel domény
  vypadlo.cz“, kontakt `soukromi@vypadlo.cz`. Stránka `/soukromi` (`/en/privacy`), odkaz v patičce,
  u formuláře a v potvrzovacím e-mailu. Záznam souhlasu: `confirmedAt` + `consentV`.
- **Email Routing:** `postmaster@`, `abuse@`, `soukromi@` → schránka vlastníka (cílovou adresu musí
  vlastník jednou potvrdit odkazem od Cloudflare). Kořen domény má proto MX Cloudflare a jediný SPF
  `v=spf1 include:_spf.mx.cloudflare.net ~all` (místo `-all` – dva SPF záznamy by byly chyba).

- **Poskytovatel (rozhodnuto 3. 12.):** Workers Paid (vlastník nastavil strop doplatku 1 USD/měs.) +
  Cloudflare Email Service – binding `EMAIL` (`send_email`, smí jen `upozorneni@vypadlo.cz`), `MAIL_FROM`,
  `MAIL_REPLY_TO` = `soukromi@vypadlo.cz`, hlavička `Auto-Submitted: auto-generated`. `E_RECIPIENT_SUPPRESSED`
  → odběr se smaže jako zaniklý. Resend zůstává jen jako záloha v kódu.
- **Beta:** secret `EMAIL_ALLOW` (adresy vlastníka) – web e-mail nenabízí (`/api/config` `email: false`),
  API posílá potvrzení jen povoleným adresám. Pro všechny = smazat secret `EMAIL_ALLOW`.

- **Zabezpečení (3. 12.):** e-mail v D1 jen jako AES-GCM (`emailEnc`, secret `EMAIL_ENC_KEY`) + slepý index
  `emailHash` (HMAC, `EMAIL_HASH_KEY`); tokeny v D1 jen jako `h:<sha256>` (starší čitelné dál platí,
  `tokenMatches`), potvrzovací token jen jako `confirmHash`; odkaz na odhlášení podepsaný `UNSUB_KEY`
  (`?id&sig`); kontrola MX přes DNS over HTTPS; Turnstile u e-mailového formuláře (`TURNSTILE_SITE_KEY`
  ve vars, `TURNSTILE_SECRET`). Kód `src/crypto.js`, testy `test/subscribe.test.js`. Záloha klíčů je
  v 1Passwordu vlastníka – osobní účet (my.1password.eu), trezor `Private`, položka „vypadlo.cz – klíče
  e-mailových odběrů (Cloudflare Worker pvk)“; obnova `npx wrangler secret put <NÁZEV>`. Klíče jsou
  u vlastníka (ztráta `EMAIL_ENC_KEY` = e-maily odběratelů nepůjdou přečíst; `UNSUB_KEY` = staré odkazy
  na odhlášení přestanou platit).
- **Šablona e-mailu:** tabulkové rozložení (Gmail/Outlook necentrují `margin: auto`), nadpis bez emoji
  a bez „vypadlo.cz – “, „vypadlo.cz“ v textu s neviditelným znakem (Gmail z něj nedělá odkaz).

- **Rozesílka (3. 12.):** samostatná fronta `odchozi` není potřeba – `runNotifications` už odkládá odběry,
  na které nezbyde rozpočet, a opakuje chyby (`MAX_RETRY`). Doplněno: víc změn jednoho e-mailového odběru
  v jednom běhu = jeden e-mail (`mergeForEmail`), strop `MAIL_DAY_CAP` = 6 e-mailů/odběr/den (nad strop
  se zprávy zahodí a stav posune, `capped` v logu cronu).
- **Roční ověření zájmu (3. 12.):** `src/reconfirm.js` v AI cronu jednou za hodinu: po 365 dnech od
  potvrzení/posledního ověření e-mail „Chcete dál…?“ s podepsaným odkazem (`/api/reconfirm?id&sig`, jedno
  kliknutí jako u potvrzení), bez odezvy do 30 dnů odběr smazat. Nejvýš 5 dotazů za běh.

## Plán zavedení

1. **Hned, bez nákladů:** ~~DNS (SPF, DKIM, DMARC `p=none` + `rua`)~~ hotovo 3. 12.;
   oprava úniku `alreadyActive` a zahlcení schránky (týká se i dnešního kódu).
2. **Rozhodnutí vlastníka** (ke-schvaleni #2): poskytovatel (doporučeno Workers Paid + Email Service),
   kdo je správce na `/soukromi` (jméno/kontakt), schránka pro `Reply-To`.
3. **Backend:** migrace a šifrování, tokeny jako hash, HMAC odkazy, Turnstile, limity na e-mail, kontrola MX,
   fronta `odchozi`, sloučení zpráv, denní strop, zpracování `E_RECIPIENT_SUPPRESSED`. Testy: šifrování
   tam a zpět, neprozrazení existence odběru, limity, odhlášení jedním klikem (POST bez souboru cookie),
   CR/LF, odpověď při vyčerpaném stropu.
4. **DNS a poskytovatel:** ~~onboarding domény v Email Service, SPF/DKIM, DMARC `p=none` + `rua`~~ (3. 12.),
   Email Routing pro `Reply-To`, `postmaster@`, `abuse@`.
5. **Web:** `/soukromi`, formulář na kartě adresy (e-mail + Turnstile + souhlas), stránky potvrzení,
   odhlášení a správy, šablony e-mailů cs/en.
6. **Test doručitelnosti:** mail-tester.com (cíl 10/10), schránky Gmail, Seznam, Outlook a iCloud
   (doručené, ne spam/hromadné), Google Postmaster Tools, Seznam FBL.
7. **Pozvolné spuštění:** příznak `EMAIL_BETA` (nejdřív jen pro vlastníka), pak všem. Prvních 14 dní
   denní kontrola odrazů, stížností a DMARC hlášení. Pak DMARC `quarantine` → `reject`.

## Zvážené možnosti

- **Resend zdarma** – kód je hotový, ale 100 e-mailů/den nestačí na jeden větší výpadek, potřebuje webhook
  pro odrazy a je to další zpracovatel v USA. Vhodné jen jako záloha.
- **Amazon SES** – nejlevnější za kus, ale nový AWS účet, sandbox, IAM klíče a SNS pro odrazy, tedy
  provozně nejsložitější.
- **Bez šifrování e-mailu (jen šifrování disku D1 u Cloudflare)** – jednodušší, ale únik exportu nebo
  záloh by prozradil e-mail spolu s adresou bydliště. Šifrování na úrovni aplikace stojí pár řádků Web Crypto.
- **Ukládat IP při potvrzení** jako doklad souhlasu – ÚOOÚ to uznává, ale jde o další osobní údaj.
  Potvrzení odkazem z dané schránky souhlas dokládá dostatečně.
- **Jen Web Push (ADR 0015)** – bez e-mailu zůstávají bez upozornění lidé na iPhonu bez webu na ploše
  a lidé, kteří chtějí upozornění i pro rodiče nebo chalupu na jiném zařízení.
