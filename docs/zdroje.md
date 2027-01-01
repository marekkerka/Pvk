# Zdroje dat a jednotný model výpadků

Cíl: pro libovolnou adresu v Česku ukázat a hlídat výpadky **vody, elektřiny, plynu, tepla** a dalších
služeb. Každý zdroj má adaptér, který převede jeho data do společného modelu `Outage`; zbytek aplikace
(mapa, karta adresy, upozornění, články, statistiky) pracuje jen s tímto modelem.

Stav průzkumu k 30. 11. 2026. Ověřováno ze sandboxu (curl, běžný User-Agent, pár požadavků na zdroj,
bez obcházení WAF). ✅ ověřeno · ⚠️ částečně · ❌ nedostupné ze sandboxu · 🟢 v provozu na vypadlo.cz

## 1. Jednotný model (implementace: `src/outages.js`, tabulky `vypadky`, `vypadky_log`)

```ts
type Utility = "voda" | "elektrina" | "plyn" | "teplo" | "telekom" | "jine";

interface Outage {
  uid: string;            // "<zdroj>:<id ve zdroji>" – stabilní napříč běhy, např. "veolia:8683090", "cez:110061129950"
  provider: string;       // pvk, veolia-scv, scvk, vodarna-plzen, bvk, ovak, cez, pre, vecr, …
  utility: Utility;
  kind: "porucha" | "planovana" | "kvalita" /* zákal, nepitná voda */ | "vystraha" /* ČHMÚ – návrh */;
  status: "probiha" | "planovana";            // ukoncena / zrusena nastavuje zapisovač, když výpadek ze zdroje zmizí
  place: string;          // popisek pro lidi („Dudkova, Bechyňská · Praha“)
  obec?: string; castObce?: string; mestskaCast?: string;
  streets: string[]; addressesCount: number;
  lat?: number; lon?: number;                 // těžiště (pro mapu a vzdálenosti)
  start?: string; endEst?: string;            // místní čas Europe/Prague „YYYY-MM-DDTHH:MM“
  relief?: { nahradniZasobovani?: boolean; cisterny?: { adresa: string; typ?: string; naMiste?: boolean }[] };
  description?: string;   // upřesnění / důvod ze zdroje (bez jmen a telefonů osob!)
  sourceUrl: string;
}
```

Doplnit podle potřeby dalších zdrojů: `addresses: {text, street, cp, co, ruianAdm, lat, lon}[]` pro přesné
párování (OVAK a ČEZ dávají kódy RÚIAN), `geometry` (polygon), `subUtility` (teplo × teplá voda).

**Párování s adresou uživatele** (adresa z RÚIAN přes vyhledávání ČÚZK): přesný název adresy (Veolia
formát) → kód adresního místa RÚIAN (kde je) → ulice + č.p./č.o. → vzdálenost bodu do 12 m → bod
v polygonu → „ve vaší ulici“.

**Adaptér** = funkce `fetch → Outage[]` + režim `feed` (vše najednou, volá cron) nebo `lookup` (dotaz na
obec – jen obce, kde máme odběratele). Limity free plánu Cloudflare: 50 požadavků ven na běh, ~10 ms CPU
na požadavek – velké zdroje stahovat řidčeji (viz Veolia ostatní vodárny po 6 min).

## 2. Souhrn služeb a zdrojů

### Voda

| Zdroj (provider) | Území / lidé (odhad) | Endpoint | Formát | Adresy | Cisterny | Stav | Náročnost |
|---|---|---|---|---|---|---|---|
| PVK (`pvk`) | Praha 1,3 mil. | WFS `mapy.veoliavoda.cz/geom/wfs` `ppu_pu_om`, zdroj=PVK + HTML pvk.cz (havárie, plánované výluky, cisterny) | WFS GeoJSON + HTML | ulice + č.o., polygon | ✅ HTML pvk.cz | 🟢 | – |
| Veolia – 1.SčV (`SCV`), Středočeské vodárny (`SVAS`), Vodárna Zlín (`VZ`), VODA Sokolov (`VODASOK`), Příbram (`PRIBRAM`), VOS Rokycany (`VOSROK`), RAVOS (`RAVOS`) | střední Čechy, Zlínsko, Sokolovsko… | stejný WFS, filtr `zdroj` (OGC `<Filter>`, ne CQL) | WFS | ulice + č.o. / „Obec, č.p.“ | ⚠️ vrstva `nzv_movo` (VZ) | 🟢 | – |
| Veolia – **MOVO** (Moravská vodárenská, Olomoucko), **KHP** (Královéhradecká provozní) | ~400 tis. | stejný WFS – kódy z JS aplikace mapy, dnes 0 záznamů | WFS | | | ✅ přidat kódy | S |
| **SčVK** (`scvk`) | Ústecký a Liberecký kraj ~1,1 mil. | `uap.scvk.cz/geom/wfs?…typeName=PPU_PU_OM` (funguje i bez filtru) | WFS, schéma Veolie s VELKÝMI názvy polí | ulice + č. | ❌ `NZV_POZICE` **nepoužívat**: živé polohy vozidel s SPZ, `PUBLIKACE: 0` – SčVK je samo nezveřejňuje (ADR 0002, kontrola 30. 11.) | ✅ | S |
| SčVK – web (`scvkweb`, záloha za WFS) | dtto | `www.scvk.cz/vodovody-a-kanalizace/odstavky-a-havarie/havarie/` a `…/planovane-odstavky/`, detail `/udalosti/…` | HTML seznam (okres, obec, části, od–do) | ulice z „Upřesnění místa“ | ✅ | ✅ | S |
| **Vodárna Plzeň** (`vodarna-plzen`) | Plzeň ~200 tis. | `mapy.vodarna.cz/geom/wfs?…typeName=PPU_PU_OM` (jen HTTPS), `ZDROJ=VP` | WFS (schéma Veolie) | ulice + č. | v HTML článcích | ✅ | S |
| **BVK** (`bvk`) | Brno ~400 tis. | `mapy.bvk.cz/vyluky` (GeoJSON), `mapy.bvk.cz/nzv` (cisterny); také ArcGIS z NKOD (`services6.arcgis.com/…/havarie_polygony/FeatureServer/0/query`) | GeoJSON (CISLO, TYP, ULICE, OBEC, DATUM_*, NAHR_ZASOBOVANI, UPRESNENI) | ulice, polygon | ✅ | ✅ | S |
| **OVAK** (`ovak`) | Ostrava ~280 tis. | `www.ovak.cz/api/work-map-data?t[]=accident&t[]=plannedShutdown` | JSON s **kódy RÚIAN adres** a polygonem | RÚIAN | ano/ne | ✅ | S |
| **VAS** (`vas`) | Brno-venkov, Znojmo, Třebíč, Žďár… ~450 tis. | `www.vodarenska.cz/get-water-shutdown-map-data` (markery danger/warning) + HTML detail | JSON + HTML | text, bod | v HTML | ✅ | S–M |
| **SmVaK** (`smvak`) | Moravskoslezsko mimo Ostravu ~500 tis. | `ps.smvak.cz/TroubleView.aspx`, `PlannedShutdowns.aspx` | HTML tabulky (obec, ulice/č.p., náhradní zdroj a jeho umístění) | text | ✅ místo | ✅ | M |
| KHP (pokud ne ve WFS) | Hradec Králové | `khp.cz/aktuality/aktualni-havarie/…` | HTML články | text | zmínka | ⚠️ | M |
| **ČEVAK** (`cevak`), **VAK Beroun** (`vakberoun`), **Energie AG Kolín** (`energiekolin`) | jižní Čechy ~600 tis., Berounsko a obce u Prahy, Kolínsko | platforma „ramjet“: `…/qf/cs/ramjet/moje-obec/detail?localPartId=<id>` – `<script data-fragment="Map.data">` s body celého území; `type` 6 havárie, 7 odstávka, 8 plánovaná; text „Adresa: obec, ulice … od:DD.MM.YYYY HH:MM do:…“ | JSON v HTML | obec + ulice, bod | „Náhradní zásobování“ v textu | ✅ zapojeno 3. 12. (`parseRamjet`, ČEVAK po 20 min, Beroun 20, Kolín 30) | S |
| VaK Beroun | Berounsko | `…/moje-obec/detail?localPartId=` po obcích | HTML po obcích | obec | ? | ⚠️ | L |
| VAK Pardubice | Pardubicko | `vakpce.cz/havarie` | HTML články | text | ? | ⚠️ | M (LLM) |

### Elektřina

| Zdroj | Území | Endpoint | Formát | Stav | Náročnost |
|---|---|---|---|---|---|
| **ČEZ Distribuce** (`cez`) | 11 krajů | widget bezstavy.cz: `api.bezstavy.cz/cezd/api/inspecttown/<kód obce RÚIAN>` | JSON: `outages` (poruchy), `outages_in_town` (plánovaná vypnutí: `id`, `opened_at`, `fix_expected_at` v UTC, `cancelled_at`, `announcement_key` = PDF, `addresses` = obce → části → ulice s č.p./č.e./č.o. a kódy RÚIAN) | ✅ (Ústí 16, HK 19, Kladno 2 vypnutí) | M – režim lookup podle obcí odběratelů, střídmě (nejde o veřejné API) |
| **PREdistribuce** (`pre`) | Praha, Roztoky | `predistribuce.cz/cs/distribucni-sit/stav-distribucni-site/` | HTML tabulka ~70 řádků: termín, lokalita („Praha 10 - Vinohrady“ + ulice a č.p.), zhotovitel (jména/telefony **neukládat**); banner poruch většího rozsahu (`icon ko`: „Momentálně evidujeme poruchu v oblasti: Praha 2, Praha 4 … obnovení 02.06.2022 v 10:30“) – od 14. 12. výpadek `porucha` na městskou část (`parsePreFault`) | ✅ | S |
| EG.D | jižní Morava, jižní Čechy | egd.cz; mapa volá `POST api.egd.cz/blackout/…` (GraphQL, zakódovaný dotaz `encodedQuery`) – jedna odpověď = všechny plánované odstávky (1. 12.: 386, 281 obcí, 12 336 adres s polohou) | ❌ `api.egd.cz/robots.txt`: `Disallow: /`, dotaz úmyslně zakódovaný → **nepoužívat**, jen dohodou s EG.D (ke-schvaleni #11) | ? |
| Úřední desky obcí (OFN) | 234 obcí | NKOD SPARQL `data.gov.cz/sparql`, sady dle OFN úřední desky | JSON-LD (název, vyvěšení, URL; detaily v PDF) – např. „Oznámení o přerušení dodávky elektrické energie č. 110061059277“ (= ID ČEZ) | ✅ | M – záložní zdroj (EG.D, plyn, teplo) |

### Teplo a teplá voda

| Zdroj | Území | Endpoint | Formát | Stav | Náročnost |
|---|---|---|---|---|---|
| **Veolia Energie** (`vecr`) vč. **Pražské teplárenské**, OLTERM (⚠️ od 22. 12. 2026 neodpovídá IP adresám Cloudflare ani Oracle; od 31. 12. záloha přes domácí relay – ADR 0040) | Praha, Ostravsko, Olomouc, Přerov, Kolín… | `udalosti.vecr.cz/udalosti/vyluky` | GeoJSON (SPOLECNOST, TYP Prob/Prip, TYP_UDALOSTI, MESTO, LOKALITA, OMEZENI teplo/teplá voda, ZAHAJENI/UKONCENI místní čas, OM_ADRESY; FORMAT S/P/C jako WFS Veolie) | ✅ | S – **nejvyšší priorita** |
| Plzeňská teplárenská | Plzeň | `pltep.cz/odstavky/` | HTML tabulka `tr.shutdown__item` (adresa, od, do, info) | ✅ | S |
| EOP (Elektrárny Opatovice) | Pardubice, Hradec Králové | `eop.cz/odstavky-a-poruchy` | HTML tabulka (adresa, začátek, konec) | ✅ | S |
| Teplárny Brno | Brno | `teplarny.cz/cs/odstavky-a-poruchy` + sitemap | HTML články (termín, dotčení odběratelé ulice č.) | ✅ | M |
| ČEZ Teplárenská | Chomutov, Ústí-Trmice, Hodonín, Mělník… | `cezteplarenska.cz/cs/podpora/poruchy` | text po městech, jen č.p. | ✅ | M (LLM) |
| **DISTEP** (`distep`) | Frýdek-Místek (domovní rozvody tepla, teplé a pitné vody) | `distep.cz/wp-json/wp/v2/posts` | WordPress REST, adresy s č. p. pod nadpisy „… pro objekty:“ | ✅ zapojeno 1. 12. | S |
| Jihlavské kotelny | Jihlava | `jihlavskekotelny.cz/odstavky?action=atom` (RSS, `dueDate`/`endDate`) | titulek = lokalita/ulice, adresy jen v PDF | ✅ | S (úroveň ulice) |
| Teplárna Otrokovice (TOT) | Otrokovice, Zlín-Malenovice, Napajedla | `tot.cz/wp-json/wp/v2/posts` | termín v textu, oblast v titulku; **text obsahuje kontakty zaměstnanců – neukládat** | ✅ | M |
| Teplárna Liberec (ENETIQA) | Liberec | `teplarnaliberec.cz/aktuality-a-odstavky?tag=odstavky` | od 2. 12. za ochranou proti botům Anubis (proof-of-work) – **neobcházíme**, vyřazeno z hlídání | ❌ | – |
| Energetika Třinec | Třinec | `etas.trz.cz/odstavky/` | HTML; první položka 3. 12. jako ručně vložená výstraha („dne 4. 12. 2026 … pro ulice Frýdecká, Lesní…“) | ✅ zapojeno 7. 12. | S |
| TEPO Kladno | Kladno | `tepo.cz/odstavky-sluzeb/` (plugin mapy přes admin-ajax – nepoužívat; v HTML nic, ověřeno znovu 3. 12.) | nevhodné bez souhlasu | ❌ | M |
| SETEP (United Energy) | Most, Litvínov | `setep.cz/odstavky-a-poruchy` | HTML seznam + mapa | ✅ (prázdné 1. 12. a 3. 12.) | S–M |
| Teplárna České Budějovice | ČB | `teplarna-cb.cz/omezeni-dodavek/` | PDF vývěsky | ⚠️ | M |
| PTAS aktuality | Praha | `ptas.cz/aktuality/` | články (kryje Veolia Energie) | ✅ | – |

**Úřední desky obcí (2. 12., ADR 0026; skeny od 4. 12. přes SubQ Savant, ADR 0031):** 289 desek v NKOD (OFN), oznámení EG.D a ČEZ z PDF (šablony), AI cron 5 desek/běh, `src/desky.js`. Jediný veřejný zdroj EG.D (jen města s deskou v otevřených datech). Odstávka ČEZ z desky má stejné uid jako z bezstavy.cz (`cez:<číslo>:<kód obce RÚIAN>`), takže se nesčítá dvakrát; když ji zná i bezstavy.cz, má přednost (přesné adresy).

**ČEZ (1. 12.):** všechny obce území – 152 ORP po 3 na běh + 4 104 dalších po 8 na běh (ADR 0024). bezstavy.cz přesměrovává na `cezdistribuce.cz/nejde-mi-elektrina` s reCAPTCHA (nepoužíváme), rozhraní widgetu po obcích funguje dál. **Poruchy** ČEZ jsou jen za reCAPTCHA (`frontend/auth` → `X-Key`), po obcích chodí `outages` prázdné; `cezd/api/outages` hlídá sonda (ADR 0025).

**Hlídání prázdných zdrojů** (`src/probes.js`, od 1. 12.): Teplárna Liberec, SETEP, Energetika Třinec (od 7. 12. jen seznam `list-outages`, výstrahy čte zdroj `etas`), Teplárna
Strakonice, VaK Bruntál, VAK Jablonné, VaK Vsetín, VaK Hodonín a EG.D (dostupnost ze sítě Cloudflare) – AI cron stáhne každý jednou za 6 h a změněnou
stránku uloží do D1 `meta` (`probe:<key>`, první neprázdná `probe:<key>:prvni`, v logu `probe … empty:false`).
Podle vzorku pak napsat parser. Ruční kontrola 3. 12.: SETEP, Energetika Třinec, Teplárna Strakonice, VAK Jablonné a VaK Vsetín stále prázdné; VaK Bruntál a Hodonín už zapojené; TEPO jen přes admin-ajax (nepoužíváme); Liberec za Anubis.

**Sběr vzorků do zásoby** (od 7. 12., `src/probes.js`): VaK Nymburk (`vaknb`, ručně upravované stránky – 5. 12. odstávka
14 obcí od vodojemu Kostelíček), Jihlavské kotelny (`jkot`, titulky z RSS), Teplárna Otrokovice (`tot`, jen titulky – text
má kontakty), ČEZ ESCO – odstávky lokálních distribučních soustav (`cezlds`, řádky „LDS_087 RP Kozomín – datum od–do“) a
GasNet (`gasnet`, jen zda je web z Workeru dostupný; nic neobcházíme). Každá změna stránky se uloží jako vzorek
`meta probe:<klíč>:v:<čas>` (posledních 20; jako ostatní vzorky se mažou po 14 dnech – ADR 0003).

### Plyn

| Zdroj | Území | Stav |
|---|---|---|
| GasNet | většina ČR | ❌ 403 (Cloudflare); robots povoluje – zkusit z Workeru |
| **Pražská plynárenská Distribuce** (`ppd`) | Praha | ✅ od 14. 12. přes relay (ADR 0040) – z Workeru požadavky visí do timeoutu, seznam a nejvýš 3 detaily stahuje vlastní server a posílá na `/api/relay/ppd` |
| EG.D plyn / Gas Distribution (gasd.cz) | jižní Čechy | ❌ 403 (Azure) |
| Úřední desky obcí | lokálně | ✅ záložní zdroj |

Výpadky plynu jsou vzácné a lokální → priorita střední; ověřit z Cloudflare Workeru, případně oslovit
distributory.

### Další služby a varování

| Zdroj | Co | Stav | Užitečnost |
|---|---|---|---|
| **ČHMÚ výstrahy** | `opendata.chmi.cz/meteorology/weather/alerts/cap/` – CAP 1.2 XML, území kódem ORP | ✅ | střední – „riziko výpadků“ (vítr, náledí, bouřky), nový `kind:"vystraha"` |
| Úřední desky obcí (OFN, 562 sad) | oznámení o odstávkách všech služeb | ✅ | střední |
| Telekomunikace (CETIN, O2, T-Mobile, Vodafone, Nordic) | veřejná data o výpadcích prakticky nejsou (jen aplikace operátorů) | ❌ | nízká → vlastní hlášení uživatelů („nejde mi internet“) |
| Downdetector a podobné | 403 / placené API | ❌ | nízká |
| Mobilní rozhlas (Munipolis) | obecní hlášení vč. odstávek | ❌ WAF, jen dohodou | vysoká, nedostupné |
| KHS, HZS, Golemio, TSK | hygiena (RSS), výjezdy, uzavírky | ⚠️ | nízká |

## 3. Pořadí implementace

1. 🟢 Model `Outage`, zapisovač, články (hotovo) – adaptér Veolia/PVK.
2. **WFS rodina** (téměř jen konfigurace): přidat kódy MOVO, KHP; nové servery SčVK a Vodárna Plzeň
   (parametr základní URL + převod VELKÝCH názvů polí); cisterny z `nzv_movo` (vrstvu SčVK `NZV_POZICE` ne – neveřejné polohy vozidel).
3. **Teplo: Veolia Energie** (`udalosti.vecr.cz/udalosti/vyluky`) – Praha (PTAS) a Morava jedním požadavkem.
4. **Elektřina: PREdistribuce** (HTML) a **ČEZ** (lookup podle obcí, kde máme odběratele / pro články
   po krajských městech).
5. JSON adaptéry vodáren: **BVK**, **OVAK** (kódy RÚIAN), **VAS**.
6. HTML adaptéry: SmVaK, Plzeňská teplárenská, EOP, Teplárny Brno.
7. ČHMÚ výstrahy jako vrstva „riziko“, úřední desky jako záložní zdroj, hlášení uživatelů (telekom).
8. EG.D, GasNet, PPD – ověřit z Workeru, případně požádat o přístup.
9. UI: přepínač služeb (voda / elektřina / plyn / teplo) a upozornění podle služeb.

### Stav k 30. 11. 2026

| Zdroj | Klíč (`src`) | Služba | Rozvrh v cronu | Párování s adresou |
|---|---|---|---|---|
| PVK + mapa Veolie (WFS) | – (`data.events`) | voda | PVK každé 2 min, ostatní po 6 min | adresní body / název |
| SčVK, Vodárna Plzeň (WFS) | – (`data.events`) | voda | po 6 min | adresní body |
| Veolia Energie (PTAS, OLTERM…) | `vecr` | teplo | 10 min | adresní body + ulice a č. p. |
| BVK Brno | `bvk` | voda | 6 min | adresní body |
| OVAK Ostrava | `ovak` | voda | 6 min | ulice a č. p. (+ kódy RÚIAN) |
| VAS | `vas` | voda | 10 min | jen bod (v okolí do 1,5 km) |
| SmVaK | `smvak` | voda | 10 min | poloha obce/ulice z RÚIAN (v okolí); od 1. 1. 2027 firewall odmítá IP datacenter, při chybě kopie z relay (ADR 0040) |
| Plzeňská teplárenská | `pltep` | teplo | 30 min | každá adresa z RÚIAN |
| EOP (Pardubice, HK) | `eop` | teplo | 30 min | každá adresa z RÚIAN |
| THHK – Tepelné hospodářství Hradec Králové (`thhk.cz/Odstavky.html`, karty s větou „V době od … do … bude přerušena dodávka … v ulicích … / v DPS Václavkova 1613-1614“) | `thhk` | teplo | 30 min | ulice nebo č. p. z RÚIAN |
| Energetika Třinec (`etas.trz.cz/odstavky/`, ručně vložená výstraha `div.alert` s větou „dne D. M. RRRR … přerušena dodávka tepla … pro ulice A, B“; seznam `list-outages` zatím prázdný – hlídá ho sonda `etas`) | `etas` | teplo | 30 min | ulice z RÚIAN; výstraha visí i po termínu, bere se jen do konce dne |
| Teplárny Brno | `tb` | teplo | 30 min | adresa z titulku (RÚIAN) |
| VaK Bruntál | `vakbr` | voda | 20 min | obec (tučně) + ulice z tabulky |
| VaK Hodonín | `hod` | voda | 20 min | ulice z textu (RÚIAN), AI čtení popisu; titulek je buď popis, nebo jen místo („Obec, lokalita“) |
| DISTEP (Frýdek-Místek) | `distep` | teplo + voda | 30 min | každá adresa z RÚIAN (č. p. z oznámení) |
| ČEZ Teplárenská | `cezt` | teplo | 30 min | obec + číslo popisné |
| KHP (Hradecko) | `khp` | voda | 10 min | obec + ulice (v okolí) |
| Cisterny z mapy Veolie (`nzv_movo`) | `nzv` | voda – cisterny | 6 min | vzdálenost |
| PREdistribuce | `pre` | elektřina | 30 min | ulice a č. p. (+ poloha první adresy) |
| VAK Pardubice (seznam článků + detail, ustálený text) | `pce` | voda | 10 min, detail jen u nového článku (max. 3) | obec + ulice z textu (v okolí) |
| VODAKVA Karlovy Vary (export dispečinku `data/export.htm`, windows-1250, nutné `Accept-Encoding: gzip`) | `kv` | voda | 10 min | obec / lokalita (+ ulice) |
| VaK Havlíčkův Brod (ručně psaná stránka, bloky „-----“) | `hb` | voda | 20 min | obec (výpadek obce) |
| VaK Břeclav (WordPress REST, obce v titulku, termín v textu) | `bv` | voda | 20 min | obec (případně ulice) |
| ŠPVS Šumperk (JSON API webu) | `spvs` | voda | 10 min | obec + ulice (v okolí), bez čísel domů |
| VaK Kroměříž (HTML tabulka; Accept jen text/html) | `km` | voda | 10 min | obec + ulice / část obce |
| VaK Mladá Boleslav (karty, stabilní číslo) | `mb` | voda | 10 min | obec + ulice (v okolí) |
| ČEZ Distribuce | `cez` | elektřina | hlídané obce ~4 min, obce s poruchou 2 na běh, 152 ORP po 4 (~1,3 h), 4 104 dalších po 8 (~17 h), okno 72 h | ✅ ([ADR 0012](adr/0012-cez-bezstavy.md), [0024](adr/0024-cez-vsechny-obce.md)) |

Další kandidáti z průzkumu 30. 11.: VaK Vsetín (JSON `?ajax=1`, ověřeno 30. 11. 23:30 – prázdné), VaK Hodonín (**zapojeno 2. 12.** podle první položky zachycené hlídáním); VODAKVA plánované opravy jsou ručně psaný text na stránce (zatím „není žádné“), ChVaK Domažlice (karty, teď jen zákazy zalévání a výpadky elektřiny objektů), CHEVAK (texty bez časů), VaK Havlíčkův Brod (volný text – M). Průzkum 1. 12.: VaK Bruntál (HTML tabulka Akce|Stav|Začátek|Konec|Dotčené lokality, dnes prázdná), VAK Jablonné n. O. (`vak.cz/havarie-a-odstavky`, prázdné), VaK Trutnov (ručně psaný text), Šumavské VaK Klatovy (ručně psané akordeony s č. p.), VaK Jesenicka (články, zčásti obrázky). Nevhodné: VAK Beroun, VS Chrudim, VHOS, Energie AG Kolín (stránky po obcích), Slovácké VaK (GIS na portu 8444).

Všechny další zdroje jsou v `src/sources.js` (registr `SOURCES`); mezi staženími se berou z uloženého
stavu, chyba zdroje nechá minulá data (výpadky „neskončí“). RÚIAN se v jednom běhu ptáme nejvýš 12×.

### Průzkum 3. 12. 2026 (nové zdroje)

| Kandidát | Území | Co je k dispozici | Hodnocení |
|---|---|---|---|
| **Platforma „ramjet“ (Energie AG): ČEVAK, VAK Beroun, Energie AG Kolín** – ✅ zapojeno 3. 12. | jižní Čechy ~600 tis., Berounsko a obce u Prahy, Kolínsko | Každá stránka obce `…/qf/cs/ramjet/moje-obec/detail?localPartId=<id>` nese `<script data-fragment="Map.data">` s daty **celého území** (ověřeno: Kolín – různé obce = stejných 5 položek). Havárie/uzavírky = `type: 6` (ČEVAK také 7, 8), `shortDescription`: „Adresa: Kolín, Hlavní U č.p.447 Od: … Předpokládaná uzavírka vody cca od:25.11.2026 09:00 do:25.11.2026 15:00 … Náhradní zásobování …“, `lat/lng`. Telefon ve výpisu je firemní linka. robots.txt povoluje. | **Nejvyšší priorita** – jeden parser, 3 provozovatelé, 1 požadavek/provozovatel. Kolín má teď data (listopad, už skončené), Beroun a ČEVAK prázdné. |
| **Slovácké VaK** (`svkuh`) – ✅ zapojeno 3. 12. | Uherskohradišťsko ~140 tis. | stránka vkládá GIS aplikaci `gis.svkuh.cz:8444/psx/app/publication.html`; data POST `framework/AsyncJSON.ashx` `{action:"getSqlRows", parameters:[rows, sql:"rsPublicationActual"/"rsPublicationPlan"]}` – pojmenované dotazy (ne volné SQL), stejně jako je volá veřejná stránka; robots.txt není. **Od 24. 12.** jsou výpadky přímo v tabulce stránky (začátek, konec, lokalita – bez druhu a popisu), GIS zůstává jako záloha | obec + lokalita, poloha geokódováním |
| Teplárna České Budějovice | České Budějovice ~95 tis. | `teplarna-cb.cz/omezeni-dodavek/` (položky `?fid=…`), dnes prázdné; WordPress REST odstávky nenese | ⏳ v hlídání (`tcb`), parser podle první položky |
| Šumavské VaK (Klatovy) | Klatovsko | rámeček na `svak.cz/` – „Aktuálně není hlášena žádná odstávka“ | ⏳ v hlídání (`svak`) |
| **THHK – Tepelné hospodářství Hradec Králové** – ✅ zapojeno 3. 12. | Hradec Králové (rozvody tepla) | `thhk.cz/Odstavky.html` – karty s datem a větou o přerušení (ulice nebo č. p., „tepla i teplé vody“ / „teplé vody“); robots nic nezakazuje; EOP v HK nic nehlásí, nepřekrývá se | S |
| Teplárna Písek | Písek | `tpi.cz/odstavky.php` – ručně psaný text (č. p. po ulicích), 3. 12. „Aktuálně neprobíhá žádná odstávka“ | ⏳ v hlídání (`tpi`), parser podle první položky |
| Jihlavské kotelny | Jihlava | RSS `odstavky?action=atom` funguje, ale odstávky jen pár za rok (poslední 6. 8. 2026), adresy v PDF | nízký užitek – odloženo |
| Teplárna Otrokovice | Otrokovice | WP REST – většinou novinky, odstávky ~2× ročně, text s kontakty | nízký užitek – odloženo |
| ČEZ ESCO – lokální distribuční soustavy | průmyslové a obchodní areály, pár rezidencí | `cez.cz/cezes/cs/nase-sluzby/lokalni-distribucni-soustavy/odstavky-lds` – seznam „LDS_087 RP Kozomín – 03.09.2026 od 07:30 do 18:30“ | S, nízký užitek (lokalita jen názvem areálu) |
| VaK Nymburk | Nymbursko | `vak-nymburk.cz/havarie-a-odstavky` – odkazy na ručně upravované stránky „HAVÁRIE/ODSTÁVKY“ (datum 2021) | nízký – ověřit, zda stránky aktualizují |
| VHOS (Moravská Třebová), ChVaK (Domažlice), VaK Trutnov | – | jen kontakt na pohotovost / ruční texty | ❌ |
| PREdistribuce poruchy | Praha | veřejný seznam poruch není (jen plánovaná vypnutí – zapojeno) | ❌ |
| Plyn (GasNet), EG.D | – | beze změny (403 / robots `Disallow: /`) | ❌, jen úřední desky |

### Průzkum 7. 12. 2026 – další zdroje podle pokrytí obyvatel

Voda je téměř celá pokrytá (MOVO, SčVK a Vodárna Plzeň přes WFS, ramjet, velké vodárny); největší bílá místa jsou
**plyn** a elektřina **EG.D**. Výsledek (sondy sbírají vzorky od 7. 12., plán zapojení v `docs/plan.md`):

| # | Kandidát | Území | Co je k dispozici | Hodnocení |
|---|---|---|---|---|
| 1 | **Pražská plynárenská Distribuce** (`ppd`) – ⏸ hotovo, ale z Workeru nedostupné (7. 12.) | celá Praha ~1,3 mil. (první zdroj plynu) | `ppdistribuce.cz/cs/zakaznik/planovane-odstavky` (robots povoluje, ze sandboxu 200): karty „Vyřešeno / datum / titulek / úvod“ – havárie s ulicemi („přerušení dodávek plynu 671 odběratelům Prahy 5, dotčeny jsou ulice: …“); měsíční XLSX „Plán odstávek“ (stavba, lokalita = ulice, termín jen měsíce „3-7/2026“, jméno zpracovatelky – **neukládat**) | `parsePpdList` + `parsePpdDetail`: jen nevyřešené karty z posledních 7 dní (detail nejvýš 3 požadavky) a jen přerušení dodávky plynu (havarijní opravy s omezením dopravy ne); ulice z „Dotčeny jsou ulice: …“, městská část z titulku, „obnovení … zajištěno / všem“ = konec. XLSX plánu (přesnost měsíc) zatím ne |
| 2 | **Vodárenská společnost Chrudim** (`vschr`) – ✅ zapojeno 7. 12. | Chrudimsko ~100 tis. | platforma ramjet jako ČEVAK: `vschrudim.cz/qf/cs/ramjet/moje-obec/detail?localPartId=1597` nese `Map.data`; 7. 12. jen bod typu 1 (bez výpadků) | záznam v `RAMJET` (provider `vschrudim`); při prvním výpadku ověřit, že `Map.data` nese celé území |
| 3 | **CHEVAK Cheb** (`chevak`) – ✅ zapojeno 7. 12. | Chebsko, Mariánské Lázně, Aš ~90 tis. | `chevak.cz/zakaznik/havarie-a-odstavky/` – tabulka „Datum hlášení · Datum opravy do · Obec · Ulice · Druh“ (7. 12.: Cheb U Stadionu, havárie, do 14:00); plánované opravy jako příspěvky WP REST (`wp-json/wp/v2/posts`, rubrika 26, ulice v titulku); robots povoluje | `parseChevak` z tabulky (obec, ulice bez č. p., konec); 7. 12. dvě havárie (Cheb, Velká Hleďsebe). Příspěvky (Divi shortcodes) zatím ne |
| 4 | **GasNet** (`gasnet`, `gasnetf`) – 8. 12.: stránka Odstávky z Workeru prochází, seznam načítá komponenta `/componentsajax/OutagesFilter?region=…&page={GUID}`; s prázdným `region` vrací „Nastala chyba systému“ – hodnoty kraje z SVG mapy ukládá sonda `gasnet` (další běh 12:03 UTC). Komponenta je obyčejný GET bez tokenu, kterým si stránka dotahuje veřejný obsah – stejný princip jako VaK Vsetín `?ajax=1` (ADR 0002 to dovoluje); Pravděpodobné hodnoty `region`: kódy oblastí sítě GasNet z map `gasnet.cz/-/media/GasNet/Files/Gasnet/distribucni-soustava/mapa_JM.pdf`, `mapa_SM.pdf` („síť VČ“) – ověřit podle SVG ze sondy. Při kalamitě GasNet zveřejnil i stránku odpojených obcí (`gasnet.cz/povodne/odstavena-obec`, povodně 2024, seznam obcí s termínem připojení) – při další kalamitě hlídat. TEPO Kladno naproti tomu volá `admin-ajax.php` s jednorázovým `nonce` (POST) – tam rozhodnutí z 3. 12. „nepoužívat“ platí | plyn ~80 % ČR (bez Prahy), od 1. 1. 2027 i jižní Čechy | robots povoluje vše, ze sandboxu 403 (Cloudflare); veřejný seznam odstávek nenalezen (web, vyhledávání); úřední desky za 5 dní **0** oznámení o plynu | závisí na sondě z Workeru (`probe:gasnet`); když projde, hledat stránku odstávek v sitemap, jinak žádost o data (ke-schvaleni #5) |
| – | **VaK Nymburk** (`vaknb`) – ✅ zapojeno 7. 12. | Nymbursko, Poděbradsko | přehled `havarie-a-odstavky` (úvod s termínem) + detail s výčtem obcí („v těchto obcích: …“), detail jen u neskončených | jedna položka na obec |
| – | **Jihlavské kotelny** (`jkot`) – ✅ zapojeno 7. 12. | Jihlava | RSS: titulek (ulice / sídliště, čas „od 6 do 18 hod.“), `dueDate`/`endDate` | teplo / teplá voda, adresy jen v PDF |
| – | TERMO Děčín (`ted`, teplo) | Děčín | výpis „Aktuality a odstávky“; z Workeru (Cloudflare) jen výzva Anubis proti botům – neobcházíme (ADR 0002) | ⛔ |
| – | TEPO Kladno | Kladno, 40 tis. lidí | mapa i tabulka jen přes admin-ajax pluginu | ❌ (rozhodnutí 3. 12. platí) |
| – | EG.D (elektřina) | jih Čech a Moravy, Vysočina | `egd.cz/odstavky` a `/poruchy` (robots povoluje) jen načítají data z `api.egd.cz` (`Disallow: /`) | ❌ bez souhlasu (ke-schvaleni #11) |
| – | Mobilní operátoři, CETIN | celá ČR | veřejný seznam výpadků ani plánovaných prací neexistuje (jen mapy pokrytí ČTÚ) | ❌ |
| – | HTS Havířov, VHS Benešov, VS Táborsko | – | jen novinky bez odstávek / jen telefon pohotovosti | ❌ nízký užitek |

### Průzkum 8. 12. 2026 – zdroje, které ještě nemáme

Hledáno hodinu (vodárny mimo velké skupiny, městské teplárny podle licencí ERÚ, plyn, elektřina, NKOD, obecní systémy).
Ověřeno vlastním požadavkem s naším User-Agentem a robots.txt.

**Shrnutí:** největší díra jsou **havárie vodáren Veolia mimo PVK** (SVAS, SMV/Olomoucko, Vodárna Zlín) – ve WFS nejsou, weby
je mají a jsou z Workeru dostupné (sondy `svash` 08:43, `smv` 08:53 a `scv1` 08:33 dne 8. 12. prošly). Nové použitelné zdroje: voda – SVAS (parser PVK),
SMV + Vodárna Zlín (parser článků), VHOS (ramjet, jen konfigurace), VHS Vrchlice-Maleč (RSS), VaK Trutnov, VaK Jesenicka,
Aquaconsult, TSDB; teplo – Teplo Přerov (RSS s adresami), TH města Ústí n. L. (tabulka), Teplo Zlín, CTZ Uherské Hradiště,
TTS Třebíč, Energo Příbram, TEPLO Kopřivnice, C-Energy Tábor. Plyn a elektřina nic nového (kromě GasNet, viz sondy).
Při kontrole se našly dvě tiché chyby parserů (VAK Pardubice, DISTEP) – opraveno.

**Hlavní zjištění: havárie vodáren Veolia mimo PVK na mapě (WFS) chybějí.** Vrstva `ppu_pu_om` nese u SVAS, 1.SčV
a dalších hlavně plánované výluky (`typ_udalosti` 1000/Ods). 8. 12. ráno měly weby vodáren havárie, které v našich datech
nebyly: **SVAS** Jeneč (Májová 192), Lidice (J. Stříbrného 61), Řepín; **SMV** (Středomoravská vodárenská, dříve MOVO –
Olomoucko; WFS pro `MOVO` i `SMV` vrací 0 záznamů a mapa `mapy.veoliavoda.cz/udalosti/?branch=SMV` filtruje právě `MOVO`, takže havárie SMV nejsou ani na mapě) Olomouc Želivského a Selské nám.; **Vodárna Zlín** Zlín-Louky,
Zlín-Kostelec, Otrokovice ×2 (WFS `VZ` má jen tři starší havárie `Hav`/`Prob` – 7. 11., 23. 11. a 4. 12., poslední z nich zapisujeme jako `veolia:h2601501`; dnešní tam nejsou vůbec).
Weby skupiny mají dva tvary stránky havárií:

✅ **Zapojeno 8. 12.:** `svash` (SVAS, tabulka + dotčené ulice z detailu, 10 min), `vzh` (Vodárna Zlín) a `smvh` (SMV) – parser článků, 10 min; kopie havárie, která je i na mapě (stejný den, do 1,5 km), se sloučí (`mergeDuplicates`).

| Tvar | Vodárny | Jak zapojit |
|---|---|---|
| Tabulka z TIS (Popron) „Přehled řešených havárií k …“ (`div.havarie.sortable` / `hrow` / `hcol`: Obec · Část obce · Adresa · Vliv (odkaz `?action=detail&hId=…&show=impacts` = seznam dotčených ulic) · NZV · Upřesnění „Předpoklad do 14:00“) | **SVAS** (`svas.cz/aktuality/aktualni-havarie-vody/`) – stejný formát jako PVK | **`parseHavarieList` z `src/pvk.js` funguje beze změny** (ověřeno na stránce SVAS 8. 12.); stačí parametrizovat základní URL, `mestskaCast` = obec, dotčené ulice z odkazu `impacts` (1 požadavek na havárii, jen u nové). Havárie bez adresy (Řepín) zatím parser vynechá – doplnit obcí |
| Seznam článků (`div.item` s `<time datetime>` + `h3.title`, nebo `a.item` s `h2` + `p.date` „7. prosinec 2026“) a text „V cca 12:45 hod. došlo k přerušení … Předpoklad obnovení dodávky dnes, do cca 17:00 hod. … Dodávka vody byla obnovena v 15:00 hod.“ | **Vodárna Zlín**, **SMV** („(OL) obec: Olomouc, ul. Želivského“), 1.SčV (8. 12. „nejsou hlášeny žádné havárie“ – tvar položky neznámý, sonda `scv1`) | jeden parser pro oba tvary článků: obec a ulice z titulku, začátek z data + „v H:MM“, konec „do cca H:MM“, „obnovena v H:MM“ = skončeno; provider `veolia-vz` / `veolia-smv` (nový) s vlastním `src` |

Namátková shoda zdroj ↔ web 8. 12.: KHP (9. 12. Plácelova a Dobroslavova máme, starší jsou skončené), Teplárny Brno (Galandauerova 17;
opraven interní kód „HB3“ v názvu místa, `cbf03da`), VAS Jevišovice, SčVK.
SVAS plánované výluky (8. 12.): web 2, WFS víc (i Neratovice 16. 12.) – výluky z WFS stačí, chybí jen havárie (Kralupy n. Vlt. také SVAS).
SčVK (vlastní WFS) proti webu 8. 12.: havárie sedí (Most, Libochovice-Poplze, Ústí-Krásné Březno; Hrádek n. N. už ukončený) – web nepotřebujeme.
Pro srovnání Vodárna Plzeň (vlastní WFS): havárie ve WFS jsou (8. 12. porucha Plzeň-Brožíkova od 8:00), web `vodarna.cz/havarie/` má jen
články (poslední z června) – tam web nepotřebujeme. 1.SčV web je z Workeru dostupný (sonda `scv1` 8. 12. 08:33 prošla).
SMV (Olomouc a Prostějov) má i `smv.cz/aktuality/planovane-vyluky/` (8. 12. „V tuto chvíli nejsou plánované žádné výluky“) – protože WFS
pro SMV/MOVO je prázdný, parser článků SMV má číst obě stránky (havárie i výluky).
VODÁRNA SOKOLOVSKO (`vodasok.cz`; doména `vodasokolov.cz` neexistuje) odkazuje na mapu Veolie (`VODASOK` ve WFS máme), web má jen
občasné články („Porucha na vodovodním řadu“ 15. 10.) – samostatně nepotřeba. RAVOS, VOS Rokycany: jen plánované odstávky.

Dostupnost z Workeru (Cloudflare) a vzorky pro parsery hlídají od 8. 12. sondy `svash`, `smv`, `tprerov`, `thmu`, `vhskh`
(a `teplozlin`, `ctz`, `scv1`, `vzh`, `vaktu`) – PPD i TERMO Děčín ukázaly, že „odsud funguje“ nestačí.

**Použitelné (plán zapojení v `docs/plan.md`):**

| Kandidát | Území | Co je k dispozici | Jak zapojit | Náročnost |
|---|---|---|---|---|
| **Vodárna Zlín – web** (`vodarnazlin.cz/aktuality/havarie-vody/`, `/aktuality/planovane-vyluky/`) | Zlínsko, Otrokovicko, Valašskokloboucko ~190 tis. | Seznam `div.item`: `<time datetime="2026-12-08">`, `h3.title` = místo („Zlín - Kostelec, ul. Jetelová, Pomněnková…“), text „Přibližně v 7:45 hod. došlo k přerušení … Předpokládané obnovení dodávky vody dnes, cca do 15:00 hod.“; výluky „… dne 14. 12. 2026 přerušena dodávka … od 8:00 do 17:00“. robots zakazuje jen `/cms/`. **8. 12. tu byly 3 havárie (Zlín-Louky, Zlín-Kostelec, Otrokovice-Kvítkovice), které ve WFS Veolie (`veolia-vz`) chyběly** – WFS nese hlavně plánované výluky | parser `parseVodarnaZlin` (obec před „-“/„,“, ulice po „ul.“, začátek z data + „v H:MM hod.“, konec „cca do H:MM“ / „dne D. M.“); provider `veolia-vz` s vlastním `src`, aby se plánované výluky nesčítaly s WFS (porovnat obec + den, případně brát z webu jen havárie); 20 min | S |
| **Teplo Zlín** (`teplozlin.cz/odstavky`) | Zlín ~75 tis. (dálkové teplo) | HTML tabulka `Adresa · Od · Do · Odstávka (teplá voda / vytápění) · Důvod`; trvale tam jsou 3 obecné řádky bez data („Všichni odběratelé…“) – přeskočit; 8. 12. žádná konkrétní odstávka, v létě položky typu „Jižní Svahy 17. 8.“. robots zakazuje jen `/admin`, `/log` | parser tabulky (řádky s datem v „Od“), adresa → RÚIAN, `utility: teplo`, `subUtility` podle sloupce Odstávka; 30 min; do první položky sonda `teplozlin` (od 8. 12.) | S |
| **AQUA SERVIS** (Rychnov nad Kněžnou, Dobruška, Kostelec nad Orlicí) – ✅ zapojeno 14. 12. (`aquaservis`, 30 min) | ~50 tis. | **platforma ramjet** na `aquark.cz` (ne aquaservis.cz – ten neodpovídá, aqua-servis.cz je jiná firma): `aquark.cz/qf/cs/ramjet/moje-obec/detail?localPartId=410705` nese `Map.data` celého území (stejných 57 bodů na každé obci). robots zakazuje jen `/adm/` a `?partialCall`. Zákaz pití vody (Dobruška 11. 12., pach z nátěru vodojemu) mapa nenese – je jen v novinkách `aquark.cz/cs/novinky/` | záznam v `RAMJET` + `SOURCES` | S |
| **VHOS** (Moravská Třebová, Svitavsko) – ✅ zapojeno 8. 12. (`vhos`, 30 min) | ~60 tis. | **platforma ramjet** jako ČEVAK/VS Chrudim: `vhos.cz/qf/cs/ramjet/moje-obec/detail?localPartId=850` nese `Map.data` (8. 12. jen body typu 1 a 4 – ČOV z jiných obcí, tedy celé území; výpadky by byly typ 6/7/8). Dřív vyřazeno jako „stránky po obcích“ – omyl. robots zakazuje jen `/adm/` a `?partialCall` | **jen záznam v `RAMJET`** (provider `vhos`) + `SOURCES` (30 min) + texty pokrytí – stejně jako `vschr` | S (nejmenší práce) |
| **VaK Jesenicka** (`vakjes.cz/novinky/`) – ✅ zapojeno 8. 12. (`vakjes`) | Jesenicko ~40 tis. | novinky „OZNÁMENÍ O PŘERUŠENÍ DODÁVKY PITNÉ VODY 7. 12. 2026 JESENÍK LÁZNĚ“, detail: „7.12. 2026 od 13 do 18 hodin … Jedná se o část ulice Kalvodova, V Aleji a Priessnitzova“ (+ PDF s rozsahem). robots nemá skupinu `*` (zákaz jen pro „Gulliver“) – povoleno. Dřív odloženo („zčásti obrázky“) – text v HTML stačí | seznam novinek (titulek = datum + lokalita) + detail jen u nové (max. 3), ulice po „ulice“, čas „od H do H hodin“ | S–M |
| **VHS Vrchlice-Maleč** (`vhskh.cz/feed/`) – ✅ zapojeno 8. 12. (`vhskh`) | Kutnohorsko a Čáslavsko ~70 tis. | RSS WordPressu (REST je zavřené – 401, nepoužívat), několik oznámení týdně podle šablony: titulek „PŘERUŠENÍ (OMEZENÍ) DODÁVKY PITNÉ VODY – Čáslav – 8.12.2026“, text „dnes 8.12.2026 v čase od 7:00 do 15:00 bude z důvodu poruchy vodovodu přerušena … v Čáslavi, ulice Pod Nádražím“ / „z důvodu plánované odstávky … v obci Adamov. Dotčená č.p. 1, 3, 4…“. „ODKALOVÁNÍ – obec“ = jen pokles tlaku, ne výpadek (vynechat). Telefon je linka firmy. robots.txt prázdný | parser RSS: obec z titulku, den + „od H:MM do H:MM“, „poruchy“ → porucha, „plánované odstávky“ → plánovaná, ulice po „ulice“, č. p. po „Dotčená č.p.“; 20 min | S |
| **Vodárenská společnost Táborsko** (`vstab.cz/cz/pro-zakazniky-a-verejnost/odstavky-a-havarie/planovane-odstavky`) – ✅ zapojeno 8. 12. (`vstab`, provider `cevak`) | Tábor, Sezimovo Ústí, Planá ~50 tis. (provozuje ČEVAK – jeho mapa ramjet uzavírky nenese) | seznam oznámení s pevnou šablonou titulku „Oznámení o přerušení nebo omezení dodávky vody dne 2.12.2026 v Táboře v Klokotech“; detail „z důvodů poruchy vodovodu bude v Táboře – Klokotech, … ulici Jasmínová č.p. 433, 434, 511 …“ (i poruchy, nejen plán). **U položek je jméno pracovnice – neukládat (ADR 0003)**, brát jen titulek a text od „Vážený zákazníku“. robots zakazuje jen `/inc/`, `/service/`; stránka „havárie“ je prázdná | titulek → den + obec/část, detail (jen u nového, max. 3) → ulice, č. p., čas; 20 min | S–M |
| **Pelhřimovská vodárenská** (`pelhrimovska.cz`) – ✅ zapojeno 8. 12. (`pelhr`) | Pelhřimov ~16 tis. | odkazy na oznámení jsou na úvodní stránce (`/havarie-vodovodu-ostrovec/`, `/preruseni-dodavky-pitne-vody/`, `/omezeni-odberu-pitne-vody/`; stránka „Aktuality a havárie“ se načítá skriptem); detail „Havárie vodovodu- Ostrovec 10.11.2026 … v místní části Ostrovec bude přerušena dodávka pitné vody cca od 9:00 do 11:00 hodin“ (rozsah jen v plánku). robots povoluje vše | odkazy z úvodní stránky + detail jen u nového; místní část z titulku, čas z textu; 30 min | S–M |
| **Středočeská voda** – ✅ zapojeno 8. 12. (`scvoda`) (`stredoceskavoda.cz`, provozovatel pro Brandýs n. L.-St. Boleslav, Lysou n. L., Kostelec n. L., Zdiby, Horoměřice, Tuchoměřice, Statenice, Úholičky a dalších ~40 obcí severně od Prahy – seznam `wp-sitemap-posts-mesta-1.xml`) | ~60 tis. | oznámení jako WP typ `blue` (REST ho nevystavuje – `rest_no_route`), seznam ze sitemapy `wp-sitemap-posts-blue-1.xml`; titulek „Lysá nad Labem 30.11.2026“, text „z důvodu havárie bude cca od 20 hodin přerušena dodávka vody v ulici Jaromírovy sady a ul. Sadová. Cisterna bude přistavena …“; mezi nimi i provozní novinky (titulek bez obce a data – vynechat). robots povoluje | sitemap (nové URL) + detail max. 3; obec a den z titulku, ulice „v ulici …“, čas „od H hodin“, cisterna; 30 min | S–M |
| **MěVaK Dvůr Králové** (`mevakdknl.cz/hlasene-poruchy`) – ✅ zapojeno 8. 12. (`mevakdk`) | Dvůr Králové n. L. ~15 tis. | stránky „Hlášené poruchy“ a „Aktuální informace“ (systém eBRÁNA jako VAK Pardubice): „Havárie vodovodního řadu Žireč 23. 11. 2026 – dnes došlo k havárii … viz přiložená mapa“, „Verdek – Plánovaná odstávka … ve středu dne 18.11.2026 od 7:00 do cca 15:00 … cisterna u mateřské školky“; robots povoluje | seznam + detail jako `pce` (stejný CMS), čas z textu; 20 min | S |
| **VaK Trutnov** (`vaktu.cz/hlasene-poruchy/`) – ✅ zapojeno 8. 12. (`vaktu`) | Trutnovsko ~60 tis. | stránka „Hlášené poruchy“ s datovanými bloky podle šablony: „4. 12. 2026 Vážení zákazníci, z důvodu havárie vodovodního řadu v ul. Kubelíkova, obec Trutnov, dojde v pátek 4.12.2026 od 7:30 do cca 12:00 hodin k odstávce …“ / „… v lokalitě pod hřbitovem, obec Mladé Buky … Předpokládané ukončení prací je 15. hod.“. robots zakazuje vše jen vyjmenovaným SEO botům (Ahrefs, Baidu…), skupina `*` není. Dřív odloženo jako „ručně psaný text“ – šablona je ale stálá | bloky podle data, „ul. X, obec Y“ / „lokalitě …, obec Y“, čas „od H:MM do cca H:MM“ / „ukončení … H. hod.“; AI čtení jako `hod` pro zbytek; 20 min | M |
| **Aquaconsult** (`aquaconsult.cz/wp-json/wp/v2/posts`) – ✅ zapojeno 8. 12. (`aqua`) | obce západně a severně od Prahy (Dobřichovice, Černošice, Líšnice, Mořina, Trněný Újezd, Kostomlaty n. L., Hronětice…) ~20 tis. | WordPress REST, titulky „Oznámení o přerušení dodávky pitné vody v Líšnici 16.11. 2026“, ~2 měsíčně; mezi nimi inzeráty („Technik VaK“) – filtrovat titulkem. robots povoluje | jako VaK Břeclav (`bv`): titulek → obec a den, text → čas; jen příspěvky s „přerušení dodávky“; 30 min | S–M |
| **CTZ Uherské Hradiště** (`ctz.enetiqa.cz`, teplo, ENETIQA) | Uherské Hradiště ~25 tis. | na úvodní stránce rámeček stavu „BEZ ODSTÁVKY A HAVÁRIÍ … Žádné odstávky ani havárie nejsou hlášeny“ (8. 12.); starší oznámení jako WP příspěvky („Přerušujeme topnou sezónu“, „UPOZORNĚNÍ NA ODSTÁVKU TEPLÉ VODY“). Na rozdíl od Liberce a Děčína (Anubis) web 8. 12. odsud prošel bez výzvy; robots povoluje | sonda `ctz` (od 8. 12.) – ověří dostupnost z Workeru a uloží první skutečné hlášení, podle něj parser rámečku | S |
| **Teplo Přerov** (`teploprerov.cz/poruchy-a-odstavky?action=atom`) – ✅ zapojeno 8. 12. (`tprerov`) | Přerov ~40 tis. (321 předávacích stanic podle ERÚ) | RSS stejného systému jako Jihlavské kotelny (`dueDate`/`endDate`), v `content:encoded` čas („od 8:30 hodin … od 13:30 hodin“) a **seznam adres** („Velká Dlážka 9, 10, … 42“, „Sokolská 2, 4, …“). 3. 12. odstávka TUV kvůli poruše vodovodu. robots: `Crawl-delay: 5`, feed povolený. Telefon v textu je dispečink firmy | rozšířit `parseJkot` (stejný formát) o adresy z `<li>` a čas z textu; 30 min | S |
| **Tepelné hospodářství města Ústí n. L.** (`thmu.cz/planovane-odstavky`) – ✅ zapojeno 8. 12. (`thmu`) | Ústí nad Labem ~90 tis. (196 stanic) | HTML tabulka po adresách: „Resslova 11 · Přepojení VS · 09.12.2026 / 6:00 – 09.12.2026 / 16:00“ (8. 12.: 4 řádky); robots zakazuje jen `/admin/` | parser tabulky (adresa → RÚIAN, skupina podle důvodu a času jako `groupHeat`); 30 min | S |
| **TTS energo Třebíč** (`ttsenergo.cz/home/aktuality/`, WP REST) – ✅ zapojeno 8. 12. (`tts`) | Třebíč ~35 tis. (311 stanic) | aktuality „Oznámení o přerušení dodávky tepelné energie (teplé vody)“: „Od 15.10.2026 08:00 hodin do … 15.10.2026 18:00 hodin bude přerušena dodávka tepelné energie v ulici Plk. Bartejse Třebíč“ | věta jako u THHK (`thhkPlaces`), jen položky s „přerušení dodávky“; 30 min | S–M |
| **Energo Příbram** (`energopribram.cz/wp-json/wp/v2/posts`) – ✅ zapojeno 8. 12. (`epribram`, místo = okruh VS) | Příbram ~30 tis. (97 stanic) | WP REST, titulky „VS F přerušení dodávky UT+TV 13.4-14.4.2026“, „Havárie rozvodů teplé vody VS D“; text „Dne 1.9. až 3.9. 2026 do 18 hodin … pro Příbram VII č.p. 236 – 252; 263 – 271“ – několik ročně | WP REST + čtení textu (č. p. v části obce), možná AI jako `hod` | M |
| TEPLO Kopřivnice (`teplokoprivnice.cz/wp-json/wp/v2/posts`) | Kopřivnice ~22 tis. (178 stanic) | WP REST, titulky „Havárie přívodního potrubí pro město Kopřivnice“ (11/2026), „Přerušení dodávky tepla 23.7.2026-26.7.2026“ – pár ročně, celoměstské | titulek + text (celé město jako výpadek obce); 60 min; nízký užitek | S |
| ČEZ ESCO – odstávky LDS (`cez.cz/cezes/.../odstavky-lds`) – ✅ zapojeno 8. 12. (`cezlds`) | areály s lokální distribuční soustavou: obchodní a průmyslové (OC, CTP, PZ), ale i **domácnosti** – „Rezidence Frýdek Místek“, „Rezidence Wolkerova“, „RD Veltrusy“, „BD+OC Šibeník“; 2–5 položek měsíčně, „- Zrušeno“ u zrušených | řádek „LDS_087 RP Kozomín - 03.09.2026 od 07:30 do 18:30“ → elektřina, plánovaná, místo = název areálu, obec = poslední slovo názvu (geokódovat obcí), uid z čísla LDS + data; „Zrušeno“ → zrušená; 6 h | S |
| **SATEZA** (`sateza.cz/wp-json/wp/v2/posts`) – ✅ zapojeno 8. 12. (`sateza`) | Šumperk, Jeseník (teplo) | WP REST; titulky „Oznámení o přerušení dodávky tepelné energie – K12 ČSA ve dne 10.11.2026“ (K12 = kotelna, ČSA = ulice), „Odvzdušnění topného systému K2 Temenická“ (to není výpadek – vynechat); pár měsíčně. robots povoluje | titulek s „přerušení“ → den, ulice po kódu kotelny, text → čas a domy; 30 min | S–M |
| Teplo Hranice (`teplohranice.cz/#odstavky`) | Hranice ~18 tis. | blok stavu na úvodní stránce „Dodávka tepla je v pořádku – V současné době neevidujeme žádné odstávky ani poruchy. Aktualizováno: dnes“ | sonda (prázdný text = tato věta), parser podle první položky | S |
| Městský bytový podnik Kralupy (`mbpkralupy.cz/home/aktuality.aspx`) | Kralupy n. Vlt. ~18 tis. (teplo) | aktuality „Přerušení dodávek TUV – … dnes 10.6.2026 do 15 hodin na celém sídlišti U Cukrovaru“, „… nepoteče ve středu 24. 9. 2025 v čase od 8-12 hod. teplá voda v domech čp. 739, 740 …“ – několik ročně, mezi provozními zprávami | AI čtení položek se slovy přerušení/odstávka (jako `hod`) | M |
| Šumavské VaK – `svak.cz/planovane-odstavky/` (8. 12.) | Klatovsko | kromě rámečku na úvodní stránce má archiv „provozních aktualit“ po měsících s pevnou šablonou („Tajanov dne 16.01.2026 od 8:00 do cca 12:00 hod. Odstávka dodávky vody se bude týkat odběrných míst Tajanov č.p. 50, 56 …, z důvodu havárie … Náhradní zásobování: není zajištěno“) a počítadlo „Přehled havárií, plánovaných odstávek – 0 KLATOVY“; archiv sahá jen do 09/2026. Sušice v něm není – Sušici provozuje ČEVAK | parser bloků „Obec dne D.M.RRRR od H:MM do cca H:MM“ – S, až se archiv zase plní; dnes sonda `svak` | S |
| C-Energy Tábor (`c-energy.cz/teplo`) | Tábor, Sezimovo Ústí, Planá n. L. ~50 tis. | blok „Odstávky“: „Plánovaná odstávka dodávek tepla a teplé vody 19. 7. (od 20.00 hod.) - 22. 7. 2026 (do 14. 00 hod.) … v lokalitách - Tábor, Sezimovo Ústí a Planá nad Lužnicí“ – jen celoplošná roční odstávka, havárie ne. robots povoluje | malý parser bloku (výpadek po obcích), 6 h; nízký užitek – až po ostatních | S |
| TSDB (`tsdb.cz/odstavky-vodovody-a-kanalizace/`) | obce jižně od Prahy (Vestec, Zvole, Vrané n. Vlt., Jesenice…) | ručně psaný text oddělený „___“: „Obec Vrané nad Vltavou 1.6. 2026 8:00-14:00 – Odstávka vodovodního řadu Lokalita: … ulice: …“; mezi tím výzvy k šetření a čištění kanalizace | parser bloků + AI čtení (jako `hb`), jen bloky s „Odstávka/přerušení“ a datem | M |

VHS Benešov má „Oznámení“ s RSS (`vhsbenesov.cz/cs/oznameni.feed?type=rss`), ale texty jsou obecné (celoměstská měřicí kampaň „některé úseky budou krátkodobě odstaveny“) – jen jako AI čtení s nízkou přesností (M, nízký užitek). Říčany provozuje 1.SčV (sonda `scv1`, plánované výluky z WFS).
Tábor má zdroj VS Táborsko (výše), Uherský Brod provozuje SVK Uherské Hradiště (máme). Pelhřimov má zdroj Pelhřimovská vodárenská (výše). Brandýs n. L. má zdroj Středočeská voda a Dvůr Králové MěVaK (výše). Bez zdroje dál zůstává voda v Jičíně (Vodohospodářská a obchodní společnost, `vosjicin.cz` vrací už na první požadavek 429 – neobcházet) (Turnovsko a Semilsko provozuje SčVK – máme z WFS) – weby s odstávkami nenalezeny (tipnuté domény neexistují) – tam zbývají úřední desky obcí. Trutnov viz výše (VaK Trutnov).

**Voda po krajích (8. 12., po průzkumu):** Praha PVK; Středočeský SVAS (havárie jen web), 1.SčV (sonda), VAK Beroun,
Energie AG Kolín, VaK Mladá Boleslav, VaK Nymburk, Středočeská voda (Brandýs, Lysá – nově), Aquaconsult a TSDB (okolí Prahy –
nově); Jihočeský ČEVAK (mapa bez uzavírek → VS Táborsko pro Tábor – nově); Plzeňský Vodárna Plzeň, VOS Rokycany, Šumavské VaK
(sonda), ChVaK (nic); Karlovarský VODAKVA, CHEVAK, VODÁRNA SOKOLOVSKO; Ústecký a Liberecký SčVK; Královéhradecký KHP,
Náchod, Rychnov, VaK Trutnov a MěVaK Dvůr Králové (nově), Jičín (429); Pardubický VAK Pardubice, VS Chrudim, VAK Jablonné,
VHOS (zapojeno 8. 12.); Vysočina VAS, VaK Havlíčkův Brod, Pelhřimovská vodárenská (nově), VODAK Humpolec (nic); Jihomoravský
BVK, VAS, Vyškov, Hodonín, Břeclav; Olomoucký SMV (havárie jen web), ŠPVS, VaK Přerov, VaK Jesenicka (nově); Zlínský Vodárna
Zlín (havárie jen web), SVK Uherské Hradiště (i Uherský Brod), Kroměříž, Vsetín; Moravskoslezský OVAK, SmVaK, VaK Bruntál.

**Teplo podle soustav ERÚ (8. 12.):** máme Veolia Energie (Praha, Ostrava, Olomouc, Karviná, Nový Jičín, Krnov…), Teplárny
Brno, ČEZ Teplárenská (Chomutov, Trmice, Trutnov…), Plzeňská teplárenská, EOP (Pardubice, HK), THHK, Energetika Třinec,
DISTEP, Jihlavské kotelny, Pražská teplárenská; nově použitelné Teplo Přerov, TH Ústí n. L., Teplo Zlín, CTZ Uherské Hradiště,
TTS Třebíč, Energo Příbram, TEPLO Kopřivnice, C-Energy Tábor, SATEZA (Šumperk, Jeseník); v sondách Teplárna ČB, Strakonice, Písek, SETEP (Most);
bez veřejných odstávek BYTES Tábor, TEREA Cheb, ZTV Vsetín, ENERGIE Holding, innogy Energo, Teplo Blansko, SATT, Centrotherm
MB, Jablonecká energetická; nepoužitelné Liberec a Děčín (Anubis), TEPO Kladno (admin-ajax), VYTEZA Vyškov (robots).

**Kontrola pokrytí (8. 12.): 59 ze 100 největších měst nemá za 30 dní v datech žádný výpadek vody.** Část jsou díry výše
(Olomouc a Prostějov – SMV, Otrokovice – Vodárna Zlín, Kutná Hora, Trutnov, Jeseník, Svitavy a Moravská Třebová – VHOS).
**ČEVAK** (jižní Čechy ~600 tis.: Č. Budějovice, Písek, Strakonice, J. Hradec, Prachatice) vrátil od zapojení 3. 12. **nulu**:
mapa ramjet nese 1 673 bodů, ale typy 6/7/8 (uzavírky) žádné – typy 20–22 jsou pítka a mlžítka, ne výpadky (parser je
správně ignoruje). **Kontrola 1. 1. 2027 – píšou jiné vodárny oznámení podobně?** Ostatní weby platformy ramjet (VAK Beroun 104 obcí,
Energie AG Kolín 40, VS Chrudim 79, VHOS 76, AQUA SERVIS 35 – záhlaví všech stránek obcí): oznámení o výpadcích
nepíše nikdo; VAK Beroun tam má jen stálé texty (ceník, „vodné účtuje obec“, výzva k šetření vodou), jeho výpadky jdou
mapou. Zdroje bez výpadku za prosinec (rychnov, tsdb, scvoda, pelhr, vakjes, aqua, vaknb): jiný kanál nemají; dvě
oznámení parsery zahodily a jsou opravené – VaK Rychnov 8. 12. „Omezení dodávky vody … snížení tlaku“ (teď možné
omezení) a Středočeská voda Horoměřice 16. 12. (čárka za obcí v textu). Pelhřimov, Jesenicko a Aquaconsult v prosinci
po jednom oznámení měly a parsery je čtou; TSDB a VaK Nymburk nic nezveřejnily.
Weby obcí TSDB (1. 1. 2027): Psáry (`/poruchy/` – voda naposledy 1/2025), Ohrobec (události – kopie oznámení TSDB),
Vestec, Vrané n. Vlt. (aktuality; Munipolis vrací 403), Zvole (`zvole.info`, ne parkovaná `zvole.cz`), Březová-Oleško –
žádné oznámení, které by na `tsdb.cz` nebylo; hlavní kanál je stránka TSDB (v říjnu 2026 desítky záznamů), dál SMS/e-mail.
Dolní Břežany mají sekci „Poruchy a odstávky“, ale `robots.txt` zakazuje všechny roboty kromě vyhledávačů – nečteme (ADR 0002).
Weby obcí Aquaconsultu (9 obcí z kontaktů na aquaconsult.cz) a VaK Nymburk (20 z 145 obcí ze `/strediska`, 1. 1. 2027):
oznámení o vodě za půl roku žádné navíc – Černošice jen opožděná kopie postu Aquaconsultu, jinde výzvy k šetření vodou,
odečty a ceny vodného. Nymburk, Poděbrady, Milovice, Bobnice, Opolany a Roblín mají `robots.txt` `Disallow: /` (nečteme;
desky Nymburka, Poděbrad a Bobnic máme z otevřených dat). Lysá n. L. není VaK Nymburk, ale Středočeská voda.
**Kostomlaty nad Labem** odstoupily od smlouvy s Aquaconsultem a chtějí vodovod provozovat samy (oznámení obce 30. 12. 2026,
termín převzetí sporný) – po převzetí přestane Aquaconsult o Kostomlatech psát; pak číst `kostomlaty-obec.cz/aktuality/`
(robots.txt nemá), viz `docs/plan.md`.

**Oprava 31. 12.:** havárie a odstávky ČEVAK píše volným textem do záhlaví stránek obcí – od 31. 12. zdroj `cevakweb`
([ADR 0052](adr/0052-cevak-oznameni-obci.md)). Dřívější závěr „havárie jen jako zpětné tiskové novinky“ byl mylný: Havárie ČEVAK zveřejňuje jen jako zpětné tiskové novinky („Porucha přívodního vodovodního řadu na sídlišti
Vltava … bez dodávek byli odběratelé v ulicích Labská, části Krčínova a Otavská“) – pro živá data nízký užitek, nanejvýš jako
ukončené výpadky do historie (AI čtení). Energie AG Kolín: 4 body typu 6, všechny z listopadu (správně přeskočeny).

**Kontrola zdrojů, které od zapojení nevrátily nic (`/api/health` → `lastNonEmptyDays: null`), 8. 12.:**
VAK Pardubice (`pce`) – **chyba**: článek s datem slovem („dne 8. prosince 2026 od 8:00“) a s dnem havárie před dnem
odstávky se zahazoval (opraveno `d3fe50b`); DISTEP – **chyba**: nová šablona („do objektů na ulicích:“ + řádky čísel) a
titulek „o odstávce“ (opraveno `868929b`). Bez chyby (zdroj je opravdu prázdný): ČEVAK a VS Chrudim (mapa bez uzavírek),
Energie AG Kolín (jen listopadové), Jihlavské kotelny (poslední v srpnu), VaK Rychnov (jen „snížení tlaku“), VaK Nymburk,
Energetika Třinec (bez výstrahy); prázdné sondy Teplárna Strakonice, Teplárna Písek, Šumavské VaK, SETEP, VAK Jablonné a VaK Vsetín
odpovídají webům (věta „nic tu není“ tam stále je). **Doporučení:** hlídat v hodinové kontrole zdroje s `lastNonEmptyDays: null` déle než týden.

**Nepoužitelné (zatím):**

| Kandidát | Proč |
|---|---|
| Jablonecká energetická (`jeas.cz`, teplo Jablonec) | WP REST funguje, ale rubrika „Odstávky“ má 3 příspěvky, poslední 2022, „Poruchy“ 0 – odstávky nezveřejňuje |
| CENTROTHERM Mladá Boleslav (`centrothermmb.cz`) | web „stránka v rekonstrukci“ – znovu zkusit v roce 2027 |
| SUAS Teplárenská (Sokolovsko, Karlovarsko) | web bez odstávek (jen dokumenty a kontakt) |
| ChVaK Domažlice | jen formulář „Hlášení poruchy“ (znovu ověřeno 8. 12. – aktuality jen o vodoměrech a provozu) |
| Zpravodajské agregátory (energozrouti.cz „Zítra čekají domácnosti napříč Českem odstávky vody…“, regionální deníky) | druhotné převzetí od provozovatelů s autorským textem (a jmény autorů) – nepoužívat, bereme jen primární zdroje |
| Čelákovice, Sedlčany, Hořovice | Čelákovice a Sedlčany zásobuje 1.SčV (WFS + sonda `scv1`), Hořovice VAK Beroun (ramjet) – samostatný zdroj nepotřeba |
| Weby měst – Choceň (`chocen.cz/clanky-rss.xml`), Polička | Choceň má RSS se 112 položkami, 29 z nich „Odstávka vody/elektřiny“, ale `pubDate` je u všech dnešní (kanál se přegeneruje) a titulky často jen „Odstávka vody“ – bez detailu nepoužitelné; stejná adresa RSS u dalších měst (Vysoké Mýto, Litomyšl, Svitavy, Hlinsko…) neexistuje, není to platforma. Polička zásobuje VHOS (zapojeno). Weby měst systematicky nevytěžíme – zůstávají úřední desky |
| VaK Vysoké Mýto (`vodovody-vm.cz`, RSS `aktualne?format=feed&type=rss`) | RSS jen novinky (ceny, vodoměry); stránka „Plánované opravy“ prázdná – odstávky nezveřejňuje |
| Chotěboř (web města, „Odstávka pitné vody dne 10.9.2026“) | pěkné titulky, ale robots.txt pouští jen vyjmenované vyhledávače (`User-agent: *` → `Disallow: /`) – nepoužívat |
| Lanškroun, Vlašim | Lanškroun zásobuje VAK Jablonné (sonda `vakjno`), Vlašim přivaděč Štěpánka (VHS Benešov) – samostatný zdroj nepotřeba |
| VODAK Humpolec (`vodakhu.cz`; `vodak.cz` je cizí soukromý web) | WordPress bez příspěvků, odstávky nezveřejňuje – jen telefon pro hlášení poruch |
| VODOVODY Litomyšl | jen novinky (provozní doba, valná hromada), odstávky ne |
| Energie AG Kolín (`vodos.cz`) | totéž co `energiekolin` (ramjet) – už máme |
| VaK Boskovice | provozuje VAS (divize Boskovice) – už máme |
| voda-info.cz (SMS INFO skupiny Veolia, odkaz ze SVAS) | doména neodpovídá – služba zanikla |
| CTZ Uherské Hradiště – starší WP příspěvky | jen „Přerušujeme topnou sezónu“ a pár oznámení za roky 2020–2023; použitelný je rámeček stavu (sonda `ctz`) |
| NKOD (`data.gov.cz/sparql`, názvy s „odstáv/výluk/výpad/havári/přerušení“) | „Plánované odstávky“ města Bohumín (XML `mesto-bohumin.cz/export/planovane_odstavky.xml.php`) přesměrovává na 404 – mrtvá sada; „Plánované výluky“ ROPID = doprava PID, ne služby; „Havárie ve vodovodní síti“ = BVK (máme). Pro hledání tepláren poslouží sada ERÚ „Technologická energetická zařízení – rozvod tepelné energie“ (`eru.gov.cz/.../tez-sk-32-<datum>.xml`, soustavy s výkonem a počtem stanic po číslech licencí; jméno držitele dává `licence.eru.cz/detail.php?lic-id=<číslo>`). Stejně `tez-sk-22` (distribuce plynu) a `tez-sk-12` (distribuce elektřiny) pro lokální distributory |
| Voda – úřední desky (ověřeno 8. 12., 255 desek, vyvěšeno za 30 dní) | 8 položek s vodou, z toho jen 2 skutečné odstávky („Oznámení – o přerušení dodávky vody, v Sušici, místní část Červené Dvorce a Volšovy, dne 8.12.2026, od 9:00“ – Šumavské VaK, region bez zdroje; Příbram „ZRUŠENÍ plánované výluky 14. 12.“); zbytek jsou opatření obecné povahy k omezení užívání vody (Číměř, Štěchov, Lešany, Uničovsko) a opravy povrchu. ČEVAK zveřejňuje zákonná oznámení i na webech obcí (Lužnice, Písek), ne na OFN deskách. **Nízký užitek**, ale levné a doplňuje weby: 8. 12. Sušice („přerušení dodávky vody … Červené Dvorce a Volšovy, 9:00–12:00“) byla jen na desce – Sušici provozuje **ČEVAK** (ne Šumavské VaK), jehož mapa uzavírky nenese; ČEVAK zákonná oznámení vyvěšuje na deskách a webech obcí (Sušice, Lužnice, Písek, VS Táborsko) – druh „voda“ v deskách tak částečně zaplní díru ČEVAK. ✅ Zapojeno 8. 12.: druh „voda“ v `noticeKind` pro „přerušení dodávky vody“ (titulek nese obec, den, čas) |
| Plyn – úřední desky (ověřeno 8. 12.) | z 208 zpracovaných oznámení na 289 deskách za 6 dní **0** oznámení o plynu (`desky.note` „plyn – vzorek“) – GasNet na desky obcí zřejmě nevyvěšuje; plyn tedy jen z GasNet webu (sondy `gasnet`, `gasnetf`) a PPD |
| Plyn – další distributoři podle ERÚ (`tez-sk-22`): Gas Distribution (jih Čech, 629 katastrů – od 1. 1. 2027 odštěpením do GasNet), QUANTUM/DISTI (Třebíčsko, Vyškovsko, 141), Green Gas DPB (Frýdecko, 68), ČEZ ESL, UCED | `gasd.cz` už odsud odpovídá (dřív 403), ale odstávky nezveřejňuje; DISTI a DPB také ne. Kromě GasNet (~6 900 katastrů) a PPD tedy v plynu nic dalšího |
| **VYTEZA Vyškov** (teplo, 101 stanic) | WP s pěknými titulky „Odstávka – ul. Tyršova, ul. Smetanovo nábřeží – dne 29. 10. 2026“, ale **robots.txt `Disallow: /`** → nepoužívat (ADR 0002); případně požádat o souhlas |
| SATT Žďár n. S. (teplo), Teplo Blansko – ověřeno znovu 8. 12. | novinky jen o cenách tepla, odstávky nezveřejňují (Blansko jen dispečink) |
| CZT Valašské Meziříčí, Teplo Blansko, REGIO UB (Uherský Brod), Energo Český Krumlov, MARTECH Teplo, Energie AG Teplo Bohemia (Rakovník, Rokycany – web s odstávkami nenalezen ani hledáním), Městská tepelná zařízení Benešov, Teplárna Varnsdorf, Českolipská teplárenská | web bez seznamu odstávek (jen „hlášení poruch“/kontakty) nebo nenalezen |
| Elektřina – distributoři podle ERÚ (`tez-sk-12`) | domácnosti mají jen ČEZ Distribuce (~9 060 katastrů), EG.D (~4 020) a PREdistribuce (138) – všechny už řešíme; třetí největší licence je Správa železnic (trakce), další jsou lokální distribuční soustavy v areálech (ČEZ ESL, L.D.Energy, UCED…), veřejné odstávky nevydávají (kromě ČEZ ESCO – sonda `cezlds`) |
| Úřední desky – nové v NKOD od 2. 12. | dotaz SPARQL (OFN úřední desky) dává 564 sad, nových obecních jen 4: Praha 13, Nové Město na Moravě, Horní Dubenky – **přidány do `src/desky-list.js` (292)**; Kolín (`portal.mukolin.cz/wab/eud/ODEexportData.action`) vrací HTML místo JSON – vynecháno. Jihočeský vodárenský svaz (velkoodběr pro Tábor, ČB) nezveřejňuje odstávky |
| Menší teplárny z ERÚ (15–30 stanic, 8. 12. 09:20) | MTS Litovel, TP Příbor (jen ceny), POWGEN Studénka, Oderská městská, SATE Hulín, Bystřická tepelná, BTH Slavičín – bez webu s odstávkami nebo web nenalezen |
| Menší teplárny z ERÚ (30–60 stanic): Teplo HB (Havlíčkův Brod), Ostrovská teplárenská, TH Kadaň, Energetické centrum Jindřichův Hradec, Služby Boskovice, Správa nemovitostí města Jičína; weby Znojemské tepelné a TH Lovosice nenalezeny | Teplo HB – poslední odstávka v WP 2022; Ostrov – „Termíny plánovaných odstávek“ s textem z roku 2016; ostatní bez seznamu odstávek |
| Obecní informační systémy (Hlášení rozhlasu, Digiregion, V Obraze; Munipolis viz výše) | nemají společný veřejný přehled – hlášení se zobrazují jen na webech jednotlivých obcí (a jako SMS/e-mail); Hlášení rozhlasu navíc v robots zakazuje AI roboty. Prakticky zůstávají úřední desky (OFN) |
| ČHMÚ výstrahy (`opendata.chmi.cz/meteorology/weather/alerts/cap/`, ověřeno 8. 12.) | adresář CAP XML souborů je dostupný (výstrahy i „Žádná výstraha před suchem“), v kódu zatím není – rozhodnutí o vrstvě „riziko výpadků“ čeká u vlastníka (plán, ke-schvaleni) |
| Krajské hygienické stanice (RSS `khsstc.cz/feed/`, `khsusti.cz/feed/`, `khsolc.cz/feed/`, `khsplzen.cz/feed/`, `khsova.cz/homepage/rss`) | feedy jsou plné nebezpečných výrobků, respiračních infekcí a výběrových řízení; upozornění na nepitnou vodu jen výjimečně (např. „Uzavření ÚP Mělník z důvodu havárie vody“) – nepitnou vodu máme z WFS (`zakal`, `nepitna`). Nízký užitek |
| ČEZ Distribuce – tiskové zprávy (`cezdistribuce.cz/cs/pro-media/tiskove-zpravy`) | při kalamitách jediný veřejný souhrn („bez proudu je ještě 19 000 odběrných míst“, po krajích), jinak firemní novinky; HTML seznam (Next.js), RSS nemá. Možné jako ukazatel kalamity (AI čtení titulků), nízká priorita |
| EG.D – díra vyčíslená 8. 12. | za 30 dní máme z úředních desek 23 odstávek EG.D v 16 obcích, proti 652 odstávkám ČEZ ve 431 obcích (EG.D má zhruba třetinu území ČEZ) – desky pokrývají EG.D jen zlomkem. bezstavy.cz je jen ČEZ. Jediná cesta je souhlas EG.D s jejich rozhraním (ke-schvaleni #11) |
| PREdistribuce – poruchy (ověřeno znovu 8. 12.) | veřejná mapa ani seznam poruch není (jen formulář „Hlášení poruchy“); plánovaná vypnutí máme (`pre`) |
| Telekomunikace (CETIN, operátoři) – ověřeno znovu 8. 12. | veřejný seznam plánovaných prací ani poruch po lokalitách není (CETIN zveřejňuje jen vyjádření o poloze sítě pro stavebníky) |
| Opatherm (teplo Opava) | doména `opatherm.cz` neexistuje (NXDOMAIN), web nenalezen |
| ČEZ Energo (Svitavy, Horní Slavkov, Vrchlabí…), Havířovská teplárenská | jen tiskové aktuality / roční letní odstávka jako článek (HTS: WP REST, „Pravidelná letní odstávka teplé vody“ 1× ročně – případně ručně/AI v červnu) |
| MS UTILITIES & SERVICES (teplo Bohumín) | web nenalezen |
| Menší pražské soustavy tepla (Transfer Energy – Letňany, STH Praha 8, PT Distribuční, nemocnice VFN a Thomayerova) | Transfer Energy jen články o energetice, STH Praha 8 jen telefon pro hlášení; PT Distribuční patří k Pražské teplárenské (máme přes Veolia Energie); nemocnice jsou vlastní areály – bez veřejných odstávek |
| VaK Mladá Boleslav – ramjet | `vakmb.cz/qf/cs/ramjet/moje-obec/seznam` existuje, ale bez `Map.data` – dál parser karet (`mb`) |
| BYTES Tábor (`bytes.cz`, 289 stanic) | web má „Tepelné hospodářství – aktuality“, ale žádná oznámení o odstávkách (8. 12. ověřeno) |
| TEREA Cheb (124 stanic), Zásobování teplem Vsetín (302 stanic) | ani hledáním web s odstávkami nenalezen (ZTV jen telefon havarijní služby) |
| ENERGIE Holding (Louny, Litoměřice, Mimoň), innogy Energo (Náchod, Beroun, Tišnov) | web s odstávkami nenalezen ani hledáním (ENERGIE Holding jen tiskové zprávy o cenách) – držitelé licencí z ERÚ, viz níže; `energo.innogy.cz` existuje, ale odstávky nezveřejňuje |
| Teplárna Zlín (Sev.en) | výrobce, k odběratelům dodává Teplo Zlín (sonda `teplozlin`); vlastní web s odstávkami nemá (`7.cz`) |
| Teplo Opava, Kroměříž, Prostějov, Karlovy Vary, Jablonec, Teplice | v licencích ERÚ (`tez-sk-32`) nemají samostatnou soustavu s ≥ 15 předávacími stanicemi; Veolia Energie (licence 320100548) má Ostravu, Prahu, Olomouc, Nový Jičín, Krnov… – tyto města ne. Zřejmě malé kotelny nebo stanice nevykazované; bez veřejných odstávek |

### Průzkum 10. 12. 2026 – srovnání 15 kandidátů a zapojení

Ověřeno s naším User-Agentem, robots.txt a živým načtením parserem (výsledek z Workeru se potvrdí po nasazení na `/api/health`).
Vycházeli jsme z kandidátů průzkumů 3., 7. a 8. 12., kteří zůstali nezapojení, a z dat sond (`src/probes.js`), které mezitím
zachytily první položky. Nové vyhledávání provozovatelů (Turnov, Jičín, Rakovník, Žatec, teplárny Klatovy/Znojmo/Kyjov…) nic
dalšího nepřineslo – Turnov a okolí zásobuje SčVK (máme), web VaK Jičín se nedá přeložit v DNS.

| # | Kandidát | Území | Data | Strojově | Hodnocení |
|---|---|---|---|---|---|
| 1 | **1. SčV – havárie** (`scv1`) | Benešovsko, Říčansko, Příbramsko (Pečice), Kutnohorsko | tabulka TIS jako SVAS (+ dotčené adresy z detailu) | ✅ regex (parser SVAS, jen jiná adresa) | ✅ **zapojeno** – mapa Veolie nese u SCV jen plánované výluky, havárie byly jen na webu; sloučení s mapou jako `svash` |
| 2 | **VAK Jablonné n. O.** (`vakjno`) | Orlickoústecko (Letohrad, Žamberk, Jablonné) | rozbalovací položky „LETOHRAD - ČERVENÁ - JANKOVICE, 10.12.2026“ + věta s časem | ✅ regex | ✅ **zapojeno** (sonda od 3. 12., první položka 10. 12.) |
| 3 | **TSDB** (`tsdb`) | Dolní Břežany, Vestec, Zvole, Psáry, Vrané n. Vlt. | bloky „Obec … / datum čas – popis / Lokalita: ul. …“ oddělené `___` | ✅ regex | ✅ **zapojeno**; „jen možný pokles tlaku“ se nebere |
| 4 | **TEPLO Kopřivnice** (`tkopr`) | Kopřivnice (celé CZT) | WP REST, věta „od 7:45 hod. přerušena … obnovení okolo 12:00“ | ✅ regex | ✅ **zapojeno**; podpis technika se neukládá (ADR 0003) |
| 5 | **Teplárna Otrokovice** (`tot`) | Otrokovice | WP REST, „Odstávka proběhne od středy 21.10.2026, 21:00 hodin, do …“ | ✅ regex | ✅ **zapojeno** (dřív jen sonda); kontakty od „V případě Vašich dotazů“ se neukládají |
| 6 | **C-Energy Planá** (`cenergy`) | Tábor, Sezimovo Ústí, Planá n. L. | blok „Odstávky“ (titulek, termín, popis s městy) | ✅ regex | ✅ **zapojeno** – hlavně roční letní odstávka, jeden výpadek na město |
| 7 | **MěBP Kralupy** (`mbpk`) | Kralupy n. Vlt. (U Cukrovaru, Lobeček) | aktuality `li#aktNNN` s datem a volným textem | ⚠️ regex na volný text (data a časy v několika tvarech) | ✅ **zapojeno**; ceny a havárie vodovodu (jiný provozovatel) se přeskočí |
| 8 | Teplo Hranice | Hranice | jen rámeček stavu „neevidujeme žádné odstávky ani poruchy“ | ❓ tvar položky neznáme | ⏳ **sonda** `thranice` |
| 9 | Šumavské VaK – archiv (`svak.cz/planovane-odstavky/`) | Klatovsko | archiv provozních aktualit po měsících (pevná šablona) | ✅ regex | ❌ archiv končí zářím 2026, přehled „- 0“ – průběžně se nedoplňuje; dál sonda `svak` |
| 10 | VHS Benešov (RSS oznámení) | Benešov | obecná upozornění bez míst a časů | ❌ (jen AI, nízká přesnost) | ❌ nízký užitek |
| 11 | VaK Jičín (`vakjc.cz`) | Jičínsko | – | – | ❌ doména se nepřeloží (dřív 429) – zkusit později |
| 12 | VST / VHS Turnov | Turnovsko | `vst.cz` je jiná firma; vodovody provozuje SčVK | – | ❌ už pokryto SčVK |
| 13 | Teplárna České Budějovice | ČB | odstávky jen jako PDF vývěsky | ⚠️ PDF | ⏳ sonda `tcb` (prázdné) |
| 14 | GasNet (plyn) | většina ČR | komponenta seznamu vrací „Nastala chyba systému“ | ❌ zatím | ⏳ sondy `gasnet`, `gasnetf` |
| 15 | CHEVAK Cheb | Chebsko | stránka 9. 12. krátce vracela cizí (japonský) obsah – web napadený; Workeru 429/403 | – | ✅ od 14. 12. přes relay z vlastního serveru (ADR 0040) |

Navíc: `timesFromText` čte „od 7:30 do cca 11:00“ (dřív „cca“ rozbilo konec na 23:59) a seznam dotčených adres TIS u obcí
bez ulic („Pečice, Pečice, E1“) už nedělá z evidenčního čísla ulici.

### Průzkum 10. 12. 2026 – živé statistiky (voda, plyn, teplo, elektřina)

Cíl: jednoduchá, snadno pochopitelná čísla, která doplní výpadky a nepřekryjí je. Ověřeno vlastním požadavkem.

| Zdroj | Co | Aktualizace | Přístup | Smíme převzít? | Zájem lidí |
|---|---|---|---|---|---|
| **Naše data** (D1 `vypadky`) | „Právě teď: 37 výpadků vody, 12 obcí bez proudu, 4 bez tepla“, trend za 7 dní | 2 min | máme | ano | **nejvyšší** – přímo k věci |
| **OTE – denní trh elektřiny** (`ote-cr.cz/pw-data/chart-data/01?report_date=…&time_resolution=PT60M`) | hodinové ceny elektřiny na zítřek (EUR/MWh), BASE/PEAK | 1× denně (~13:00 na další den) | JSON bez klíče, robots povoluje | s uvedením zdroje | ✅ **zapojeno 10. 12.** – karta ve Statistikách ([ADR 0037](adr/0037-ceny-elektriny-ote.md)) |
| **ČHMÚ hydrologie** (`opendata.chmi.cz/hydrology/now/`) | vodní stav a průtok ~500 stanic, prahy sucha (DRYH/DRYQ) a SPA 1–3 | 10 min | JSON bez klíče | podmínky ČHMÚ pro volně dostupné údaje (uvést zdroj) | střední: „X stanic hlásí sucho / povodňový stupeň“ |
| **ČHMÚ výstrahy** (`…/meteorology/weather/alerts/cap/`) | vítr, náledí, bouřky po ORP | průběžně | CAP XML bez klíče | dtto | ✅ **zapojeno 10. 12.** – karta adresy a stránka obce ([ADR 0036](adr/0036-vystrahy-chmu.md)) |
| **ČHMÚ teploty** (`…/meteorology/climate/now/data/`) | 10min měření stanic | 10 min | JSON | dtto | nízký–střední (teplo: mráz = víc havárií) |
| GIE AGSI+ (zásobníky plynu ČR) | naplnění zásobníků v % | 1× denně | API s registrovaným klíčem (`AGSI_API_KEY`) | ano, s uvedením GIE | ✅ **zapojeno 10. 12.** – karta ve Statistikách v topné sezóně ([ADR 0035](adr/0035-zasobniky-plynu-gie-agsi.md)) |
| ENTSO-E Transparency (`web-api.tp.entsoe.eu`) | spotřeba, výroba podle zdrojů, fyzické toky přes hranice | 15 min | token (`ENTSOE_TOKEN`) | ano, s uvedením zdroje | ✅ **zapojeno 11. 12.** – stránka `/elektrina` ([ADR 0039](adr/0039-elektrina-v-cesku-entsoe.md)) |
| ČEPS (`ceps.cz/_layouts/CepsData.asmx`) | zatížení soustavy, výroba podle zdrojů, frekvence | 1–15 min | SOAP/GET | **robots.txt `Disallow: /`** – jen se souhlasem ČEPS (ADR 0002) | nízký–střední |

## 4. Pravidla

- Jen veřejně dostupná data, žádné obcházení WAF ani captchy; identifikovat se User-Agentem
  `vypadlo.cz/1.0 (+https://vypadlo.cz)`; dotazovat střídmě (feed 2–10 min, lookup jen kde je potřeba).
- Neukládat osobní údaje ze zdrojů (jména a telefony zhotovitelů u PRE).
- U každého výpadku odkaz na primární zdroj; „neoficiální služba, závazné jsou informace provozovatele“.
