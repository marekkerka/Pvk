# 0014. Spolehlivé upozornění: stabilní klíče, rozpočet požadavků, výpadky celé obce

- Stav: Přijato (doplňuje ADR 0006, 0007, 0008 a 0013)
- Datum: 2026-11-30
- Autor: Claude (data)

## Kontext

Audit upozornění (30. 11.) našel místa, kde by lidé dostali zprávu špatnou, pozdě, nebo vůbec:

1. **ID výluk z mapy Veolie se mění** při každém přegenerování mapy (SčVK každých ~6 min). Stav
   odběru si plánované výluky pamatoval podle `ev.id`, takže stejná výluka by chodila znovu jako
   „📅 Plánovaná výluka“ a připomínka večer předem by se naopak neposlala.
2. **Limit 50 požadavků ven na běh** (free plán) sdílí stahování zdrojů (v těžkém běhu desítky)
   i rozesílání. Zpráva, která narazila na limit, skončila výjimkou, stav se uložil a zpráva se
   ztratila. Při výpadku, který zasáhne víc odběrů najednou, by většina lidí nedostala nic.
3. **Dílčí zdroj vody se nenačte** (server SčVK nebo Vodárny Plzeň, mapa Veolie): jeho výpadky
   z dat zmizí, zatímco PVK je v pořádku → falešné „💧 Voda by měla téct“ a po návratu znovu „Bez vody“.
4. **ČEZ u hlídaných adres**: obce ze základního seznamu se obmění jednou za ~100 min (ADR 0013),
   porucha proudu by tak přišla s velkým zpožděním; rotace „obcí navíc“ navíc při >16 obcích
   některé nedotazovala nikdy. Poruchu s prošlým odhadem opravy jsme zahazovali, i když ji ČEZ hlásil.
5. **Výpadky hlášené jen pro obec / část obce** (VAS, SmVaK, VaK Náchod, Vyškov…: „Dyje“,
   „Znojmo – Oblekovice“) – v datech ~20 z ~50 výpadků vody regionálních vodáren – nepárovaly
   s žádnou adresou (ADR 0006: jen „v okolí“ do 1,5 km), takže lidé z těch obcí upozornění nedostali.

## Rozhodnutí

- **Klíč výluky Veolie = číslo hlášenky** (`veoliaKey`: `h<hlášenka>`, záložně `id`). Stav odběru má
  verzi `v` (`STATE_V`); odběr se starší verzí dostane nový výchozí stav **bez zpráv** (po nasazení se
  hromadně nic neposílá, ADR 0007).
- **Rozpočet požadavků**: `http.js` počítá požadavky ven v běhu cronu; rozesílání dostane
  `50 − stažení − 6` (rezerva na IndexNow a RÚIAN; jiný limit přes proměnnou `SUBREQUEST_LIMIT`).
  Odběr, na jehož zprávy rozpočet nestačí, si nechá **starý stav** a zprávy dostane v dalším běhu
  (za 2 min). Dokud jsou odložené zprávy, cron **neuloží otisk dat**, aby další běh nepřeskočil (ADR 0008).
- **Opakování**: když se odběru nepodaří odeslat nic (chyba push služby, limit), stav zůstane starý
  a zkusí se znovu, nejvýš `MAX_RETRY` (3)×; pak se zprávy zahodí. Zprávy, které částečně prošly,
  se neopakují (raději jedna chybějící než duplicitní).
- **Nenačtený dílčí zdroj vody**: `data.sources.events.failed` (PVK, vodárny mapy Veolie, SčVK, VP);
  `carryOver` převezme probíhající výpadek a plánované výluky toho zdroje z minulého stavu.
  Další zdroje (registr, ADR 0004) to už dělají – při chybě drží minulý seznam.
- **ČEZ: hlídané obce** (meta `cezExtra`) zahrnují i obce ze základního seznamu; střídají se po
  dvou za běh, každá nejvýš jednou za 8 min (do 8 obcí), při 40 obcích jednou za 40 min.
  Porucha zůstává, dokud ji ČEZ hlásí (nejvýš 12 h po odhadu opravy).
- **Výpadek vody hlášený pro obec / část obce** (bez ulic a adres) páruje adresu, když místo
  výpadku je přesně obec („Dyje“) nebo „obec – část“ a adresa podle RÚIAN leží v té obci a části
  (adresa v jiné části obce, např. „…, Město, Opava“, se nepáruje – velká města), do 12 km. Když
  popis upřesní ulice nebo č. p. („Komenského ulice“, „zejména čp 90, 47“), musí sedět ty.
  Zpráva je **„⚠️ Možný výpadek vody“** s větou, že zdroj uvádí jen obec. Stejně karta adresy na
  webu (`sameTown` v `public/app.js`). Teplo a elektřina takto nepárují (zdroje uvádějí adresy).

## Důsledky

- Při velkém výpadku dostanou upozornění všichni, jen některé o pár minut později.
- Lidé v menších obcích dostanou upozornění i od vodáren bez seznamu ulic; občas i na výpadek,
  který se jich nakonec netýká – proto „možný výpadek“ a odkaz na zdroj.
- Nové pole v datech zdrojů: `sources.events.failed/otherFailed`. Log cronu má `subreq` (spotřeba
  požadavků), `deferred` a `failed` (odložené a neodeslané zprávy).
- O něco víc dotazů na API bezstavy.cz (hlídané obce častěji), stále střídmě (ADR 0012).

## Zvážené možnosti

- Fronta zpráv v D1 (outbox) – robustnější, ale nová tabulka a migrace; odklad celého odběru
  se starým stavem dosáhne téhož bez nového úložiště.
- Cloudflare Queues / druhý cron jen na rozesílání – další služba a konfigurace navíc.
- Párovat výpadky obce i bez kontroly části obce – falešné poplachy v celých městech.
