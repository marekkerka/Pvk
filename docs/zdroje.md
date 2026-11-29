# Zdroje dat a jednotný model výpadků

Cíl: jedna aplikace, která pro adresu ukáže a hlídá výpadky **vody, elektřiny, plynu, tepla**
a dalších služeb. Každý zdroj má vlastní adaptér, který převede jeho data do společného modelu.

Stav průzkumu k 29. 11. 2026. ✅ ověřeno ze sandboxu, ⚠️ částečně, ❌ nedostupné, ⏳ zatím nezkoumáno.

## 1. Jednotný model

```ts
type Utility = "voda" | "elektrina" | "plyn" | "teplo" | "telekom" | "jine";

interface Outage {
  id: string;                    // "<provider>:<id zdroje>" – stabilní napříč běhy
  provider: string;              // "pvk", "pre", "cez", "ppd", "svas", …
  utility: Utility;
  kind: "porucha" | "planovana" | "kvalita";   // kvalita = zákal, nepitná voda, snížený tlak
  status: "probiha" | "planovana" | "ukoncena" | "zrusena";
  start: string | null;          // ISO 8601 s časovou zónou
  end: string | null;            // předpokládaný konec
  endIsEstimate: boolean;
  area: { obec?: string; castObce?: string; mestskaCast?: string; ruianObec?: number };
  addresses: Address[];          // dotčená odběrná místa (může být prázdné)
  geometry?: GeoJSON.Geometry;   // polygon/body, pokud zdroj dává
  description?: string;          // volný text zdroje (upřesnění)
  relief?: Relief[];             // náhradní zásobování – jen kde dává smysl (voda)
  source: { url: string; fetchedAt: string; snapshot?: string };
  contact?: { phone?: string; web?: string };
}

interface Address {
  text: string;                  // jak ji uvádí zdroj
  street?: string; cp?: string; co?: string; obec?: string;
  ruianAdm?: number;             // kód adresního místa RÚIAN – nejlepší klíč pro párování
  lat?: number; lon?: number;
}

interface Relief {               // cisterna, voznice, agregát…
  type: string; address: string; lat?: number; lon?: number;
  status: "na-miste" | "na-ceste"; confirmedAt?: string;
}
```

**Párování adresy uživatele**: uživatel vybere adresu → uložíme `ruianAdm` + souřadnice + obec.
Výpadek se týká adresy, když (a) obsahuje stejné `ruianAdm`, nebo (b) stejnou ulici a č.p./č.o.,
nebo (c) adresa leží v `geometry`. U zdrojů jen s ulicí bez čísel hlásíme „ve vaší ulici“.

### Rozhraní adaptéru

```ts
interface ProviderAdapter {
  id: string; utility: Utility; name: string;
  coverage: { obce?: number[]; bbox?: [number, number, number, number] };
  mode: "feed" | "lookup";
  // feed:   stáhne všechny aktuální výpadky (PVK, PRE) – volá cron
  fetchAll?(): Promise<Outage[]>;
  // lookup: dotaz pro obec/adresu (ČEZ) – volá cron jen pro obce, kde máme odběratele
  fetchForArea?(area: { ruianObec: number; ruianAdm?: number }): Promise<Outage[]>;
  minIntervalS: number;          // nejkratší rozumný interval dotazů
}
```

## 2. Přehled služeb

| # | Služba | Provozovatel / území | Typ dat | Stav | Priorita |
|---|---|---|---|---|---|
| 1 | Voda Praha | **PVK** – Praha | WFS GeoJSON (adresy, polygony, časy) + HTML (havárie, cisterny) | ✅ hotovo | – |
| 2 | Voda ostatní Veolia | **SVAS, 1.SčV, VOSROK, RAVOS, VODASOK, Příbram, Zlín…** | stejný WFS `ppu_pu_om`, jen jiný `zdroj` | ✅ data jsou tam | vysoká, skoro zdarma |
| 3 | Elektřina Praha | **PREdistribuce** – Praha, Roztoky | HTML tabulka plánovaných vypínání (15 dní) + text o poruchách většího rozsahu | ✅ | vysoká |
| 4 | Elektřina ČR | **ČEZ Distribuce** – 11 krajů | JSON API `api.bezstavy.cz` podle kódu obce RÚIAN | ✅ | vysoká |
| 5 | Elektřina jih | **EG.D** – jižní Morava, jižní Čechy | web egd.cz | ❌ 403 ze sandboxu | střední |
| 6 | Plyn Praha | **Pražská plynárenská Distribuce** | ppdistribuce.cz | ❌ nedostupné ze sandboxu | střední |
| 7 | Plyn ČR | **GasNet**, EG.D (plyn), Gas Distribution | web | ❌ 403 ze sandboxu | nízká (výpadky vzácné) |
| 8 | Teplo Praha | **Pražská teplárenská** | jen články v aktualitách | ⚠️ nestrukturované | nízká |
| 9 | Voda ostatní | Brněnské vodárny, Severočeské vodovody (SčVK), Ostravské vodárny, VAK… | různé weby | ⏳ | střední |
| 10 | Telekomunikace | CETIN, O2, T-Mobile, Vodafone | mapy výpadků (spíš neveřejné API) | ⏳ | nízká |
| 11 | Doplňkově | hl. m. Praha (uzavírky, TSK), HZS (mimořádné události), ČHMÚ (výstrahy) | otevřená data / RSS | ⏳ | nápad |

Geokódování mimo Prahu: **RÚIAN** (ČÚZK) – adresní místa s kódy obcí a souřadnicemi. Pro Prahu
používáme vrstvu `c_adresa` z WFS Veolie; pro ČEZ potřebujeme kód obce RÚIAN.

## 3. Zjištění po zdrojích

### 1. PVK (voda, Praha) ✅
Hotovo v `src/wfs.js` a `src/pvk.js`, viz README. Polygony + adresy + časy z WFS, cisterny z pvk.cz.

### 2. Ostatní vodárny skupiny Veolia ✅
Stejný endpoint jako PVK: `https://mapy.veoliavoda.cz/geom/wfs?…&typeName=ppu_pu_om` s filtrem
`zdroj = <kód>`. Kódy ve vzorku dat (29. 11.): `PVK`, `SVAS` (Středočeské vodárny), `SCV` (1.SčV),
`VOSROK` (Rokycany), `RAVOS` (Rakovník), `VODASOK` (Sokolov), `PRIBRAM`, `VZ` (Vodárna Zlín?).
Pole `adresa` je ve tvaru „Ulice ČO, Obec“. Normalizace stejná jako u PVK → jen přidat `provider`.
Cisterny pro tyto vodárny zatím nemáme (pvk.cz je jen pro Prahu; vrstvy `nzv_*` bývají prázdné).

### 3. PREdistribuce (elektřina, Praha) ✅
- URL: `https://www.predistribuce.cz/cs/distribucni-sit/stav-distribucni-site/`
- **Plánovaná vypínání** – HTML `<table>` (~60 řádků), sloupce:
  `Termín` („30.11.2026, 8:00 - 16:00“) | `Lokalita` („Praha 10 - Vinohrady“ + řádky „Ulice čp, čp, …“) | `Zhotovitel`.
- Adresy jsou č.p. (ne č.o.), občas popisy („ZBVO 1795 u č.p. 1055/4“, „parc.č. 574/2“) → párovat přes
  ulici + č.p. (`c_adresa` má pole `cp`).
- **Poruchy** – jen věta nahoře („momentálně neevidujeme žádnou poruchu většího rozsahu“, ikona `icon ok`);
  při poruše se mění. Malé poruchy se nezveřejňují. Na stránce je ArcGIS mapa, datový endpoint zatím nenalezen.
- Sloupec Zhotovitel obsahuje jména a telefony osob – **neukládat ani nezobrazovat** (stačí název firmy).
- Normalizace: `kind=planovana`, `start/end` z termínu (Europe/Prague), `area.mestskaCast/castObce` z „Praha 10 - Vinohrady“.

### 4. ČEZ Distribuce (elektřina, 11 krajů) ✅
- Widget bezstavy.cz volá `https://api.bezstavy.cz/cezd/api/inspecttown/<kód obce RÚIAN>`
  (a `inspecttowndistrict/<kód>`, `inspectaddress/<id>`). Bez přihlášení vrací JSON:
  ```json
  {"outages": null | [...],            // aktuální poruchy
   "outages_in_town": [{
     "id": "110061129950",
     "announcement_key": "pdf/301323847-….pdf",
     "opened_at": "2026-12-09T06:30:00Z", "fix_expected_at": "2026-12-09T14:00:00Z",
     "cancelled_at": "…",              // zrušená odstávka
     "addresses": {"towns": [{"name": "Kladno", "code": 532053,
        "town_districts": [{"town_parts": [{"name": "Kročehlavy",
           "streets": [{"name": "Wolkerova", "house_nums": "2771", "ev_nums": "", "street_nums": ""}],
           "cadastral_territory": {"code": 665126, "plots": [...]}}]}]}]}}]}
  ```
- Časy v UTC, adresy strukturované (ulice, č.p., č.e., č.o., parcely) s kódy RÚIAN. Pro Prahu (554782) prázdné – Praha je PRE.
- Hlášení poruchy (`frontend/api/outagereport`) chrání reCAPTCHA – to **nepoužíváme**. Čtení obce funguje bez ní.
- Nejde o veřejné API, proto: dotazovat jen obce, kde máme odběratele, nejvýš jednou za pár minut, identifikovat se User-Agentem.
- Normalizace: `outages_in_town` → `planovana` (nebo `zrusena` při `cancelled_at`), `outages` → `porucha`.
  Odkaz na PDF oznámení: `https://cdn.bezstavy.cz/<announcement_key>` (ověřit).

### 5. EG.D ❌
`egd.cz` vrací ze sandboxu 403 (WAF). Ověřit z Cloudflare Workeru nebo prohlížečem; hledat obdobu bezstavy.

### 6. Pražská plynárenská Distribuce ❌
`ppdistribuce.cz` se ze sandboxu nepřipojí (timeout) a WebFetch nenačte robots.txt. Plánovaná přerušení plynu
se většinou oznamují dopisem/vývěskou; zjistit, zda web něco zveřejňuje (zkusit prohlížečem).

### 7. GasNet ❌
`gasnet.cz` 403 ze sandboxu. Nízká priorita – výpadky plynu jsou vzácné a lokální.

### 8. Pražská teplárenská ⚠️
Jen aktuality na `https://www.ptas.cz/aktuality/` (např. „Přerušujeme vytápění“, „Dodávky tepla a teplé vody
v Praze 4 byly obnoveny“). Bez struktury – šlo by sledovat nové články a vytahovat lokalitu a čas (případně LLM).

## 4. Pořadí dalších kroků

1. Zavést model `Outage` a adaptéry v kódu; přepsat PVK na adaptér (beze změny chování).
2. Adaptér **PREdistribuce** (plánovaná vypínání + stav poruch) → elektřina v Praze.
3. Ostatní vodárny Veolia (jen konfigurace) → voda ve Středočeském kraji a dalších regionech.
4. Geokódování přes RÚIAN (kód obce, adresní místo) – předpoklad pro ČEZ a celou ČR.
5. Adaptér **ČEZ** (lookup podle obcí odběratelů).
6. Ověřit EG.D, PPD, GasNet z Cloudflare (WAF) nebo prohlížečem.
7. UI: přepínač služeb (💧 ⚡ 🔥 ♨️), upozornění podle zvolených služeb.
