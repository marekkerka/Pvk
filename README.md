# 💧 Teče voda? – výluky vody a cisterny v Praze

Neoficiální přehled havárií, výluk vody a cisteren s pitnou vodou v Praze.
Zadáte svou adresu a uvidíte, jestli je na ní výluka, do kdy má trvat
a kde je nejbližší cisterna.

> Nejde o službu Pražských vodovodů a kanalizací. Závazné jsou vždy
> informace PVK (pvk.cz, linka 840 111 112).

## Odkud jsou data

| Co | Zdroj | Jak |
|---|---|---|
| Dotčené adresy, polygony, časy výluk (probíhající i plánované) | WFS za [mapou havárií a výluk](https://mapy.veoliavoda.cz/udalosti/?branch=PVK), vrstva `ppu_pu_om` | GeoJSON, filtr `zdroj = PVK` |
| Havárie a cisterny (náhradní zásobování) | [pvk.cz/aktuality/havarie](https://www.pvk.cz/aktuality/havarie/) a detaily `show=supply` | parsování HTML |
| Souřadnice adres, našeptávač | WFS vrstva `c_adresa` | OGC `<Filter>` |

Poznámky:

- WAF na mapy.veoliavoda.cz odmítá `CQL_FILTER`, standardní OGC `<Filter>` projde.
- `hId` v odkazech PVK se mění při každém přegenerování přehledu (cca každou půlhodinu),
  havárie se proto párují podle adresy.
- Vrstvy `nzv_pvk` / `nzv_movo` (cisterny) ve WFS existují, ale bývají prázdné,
  proto se cisterny berou z pvk.cz.
- Cisterna typu „Rozvoz“ objíždí oblast; adresa je jen orientační.

Data se stahují nejvýš jednou za minutu na isolate Workeru (paměťová cache),
takže zdroje nezatěžuje počet návštěvníků.

## Struktura

```
src/index.js   Worker: /api/data, /api/search, statické soubory
src/wfs.js     WFS Veolie (výluky, adresy, geokódování)
src/pvk.js     parsování stránek PVK
src/cache.js   paměťová cache s obsluhou souběžných požadavků
public/        frontend (Leaflet + OpenStreetMap)
test/          testy parserů (node --test)
```

## Vývoj

```sh
npm install
npm test
npm run dev      # http://localhost:8787
```

## Nasazení na Cloudflare Workers

Jednorázově v dashboardu Cloudflare:

1. **Workers & Pages → Create → Import a repository**
2. Připojit GitHub a vybrat repo `marekkerka/pvk`
3. Build command nechat prázdný, deploy command `npx wrangler deploy` (výchozí)
4. Deploy

Každý push do `main` se pak nasadí sám. Web poběží na
`https://pvk-cisterny.<váš-subdomain>.workers.dev` (vlastní doménu lze přidat v nastavení Workeru).

Alternativně z počítače: `npx wrangler login && npm run deploy`.

## Další kroky

- [ ] Notifikace „cisterna je ve vaší ulici“ / „voda už teče“ (Cron Trigger + KV + ntfy/Web Push)
- [ ] Plánované výluky z pvk.cz/aktuality/planovane-vyluky jako záloha k WFS
