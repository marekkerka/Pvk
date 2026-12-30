// Podpora pro AI agenty a jiné programy:
//   /llms.txt        – stručný popis webu a API v Markdownu
//   /openapi.json    – OpenAPI 3.1 popis REST API
//   /api/status      – jeden dotaz: „teče voda na adrese X?“
//   /mcp             – minimální MCP server (Streamable HTTP, bezstavový, JSON odpovědi)
//   /.well-known/api-catalog, /.well-known/mcp/server-card.json, hlavička Link – objevení MCP agenty (ADR 0029)

import { getData, allTankers } from "./data.js";
import { normalizeQuery } from "./wfs.js";
import { distanceM, hitsOutage, partStreetHit, streetOf, allOutages } from "./notify.js";
import { findAddress } from "./ruian.js";

// pokrytí počítá index.js (potřebuje data a D1); nastaví se při startu, aby nevznikl cyklický import
let coverageFn = async () => true;
let coverageByFn = async () => null;
export function setCoverage(fn, byFn = null) {
  coverageFn = fn;
  if (byFn) coverageByFn = byFn;
}
/** Pokrytí a dodavatelé adresy (zdroj vody pro stav dat, ADR 0049). */
async function withCoverage(env, addr) {
  if (!addr) return addr;
  const [pokryti, sluzby] = await Promise.all([addr.pokryti === undefined ? coverageFn(env, addr) : addr.pokryti, addr.sluzby === undefined ? coverageByFn(env, addr).catch(() => null) : addr.sluzby]);
  return Object.assign(addr, { pokryti, sluzby });
}
import { slugify } from "./seo.js";
import { sourceKey, sourceState, WFS_KEYS } from "./source-state.js";

const VERSION = "1.0.0";

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=30",
      ...extra,
    },
  });
}

const KIND_LABEL = { probiha: "přerušení dodávky", zakal: "zákal vody", nepitna: "nepitná voda", planovana: "plánovaná výluka" };
const MCP_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

/** Najde adresu podle textu (celá ČR přes RÚIAN, záložně adresní vrstva Veolie). */
export async function resolveAddress(q) {
  const query = normalizeQuery(q);
  if (query.length < 3) return null;
  // jen RÚIAN – adresy nezávisí na dodavatelích dat (ADR 0047); chybu služby volající řekne zvlášť
  try {
    return await findAddress(String(q).trim());
  } catch {
    throw Object.assign(new Error("Adresní služba ČÚZK teď neodpovídá, zkuste to prosím za chvíli."), { unavailable: true });
  }
}

/** Stav adresy pro agenty i API. */
export function addressStatus(addr, data, { tankerLimit = 5 } = {}) {
  const here = { lat: addr.lat, lon: addr.lon };
  const running = [];
  const planned = [];
  // jeden seznam výpadků ze všech zdrojů (mapa Veolie převedená adaptérem, ADR 0049)
  const ostatniSluzby = [];
  const vUlici = []; // zdroj jmenuje ulici bez čísel domů – dopad na adresu neověřen (review 14. 12.)
  for (const o of allOutages(data)) {
    if (!hitsOutage(o, addr)) {
      if (!o.maybe && partStreetHit(o, addr)) vUlici.push({ sluzba: o.subUtility === "tepla-voda" ? "tepla-voda" : o.utility, typ: o.kind, stav: o.status, provozovatel: o.provider, misto: o.place, od: o.start, do: o.endEst, presnost: "ulice_bez_cisel", zdroj: o.sourceUrl });
      continue;
    }
    if (o.utility === "voda") {
      const wfs = o.uid.startsWith("veolia:");
      const typ = o.status === "planovana" ? KIND_LABEL.planovana : KIND_LABEL[o.quality || "probiha"];
      // provozovatel: kód mapy Veolie (PVK, SVAS…) jako dřív, jinak poskytovatel; hlášení = číslo hlášenky mapy
      (o.status === "planovana" ? planned : running).push({ typ, provozovatel: wfs ? o.src : o.provider, od: o.start, do: o.endEst, nahradniZasobovani: Boolean(o.relief?.nahradniZasobovani), ...(wfs && o.uid.startsWith("veolia:h") ? { hlaseni: o.uid.slice(8) } : {}) });
    } else ostatniSluzby.push({ sluzba: o.subUtility === "tepla-voda" ? "tepla-voda" : o.utility, typ: o.kind, stav: o.status, provozovatel: o.provider, od: o.start, do: o.endEst, popis: o.description || null, zdroj: o.sourceUrl });
  }
  const street = streetOf(addr.nazev);
  const streetAffected = Boolean(street) && data.events.some(
    (ev) => ev.kind !== "planovana" && ev.addresses.some((a) => streetOf(a.adresa) === street && a.adresa !== addr.nazev && distanceM(here, a) < 2000),
  );
  const tankers = allTankers(data)
    .filter((t) => typeof t.lat === "number")
    .map((t) => ({ ...t, vzdalenostM: Math.round(distanceM(here, t)) }))
    .filter((t) => t.vzdalenostM <= 5000) // jako web: dál než 5 km cisternu nenabízíme
    .sort((a, b) => a.vzdalenostM - b.vzdalenostM)
    .slice(0, tankerLimit)
    .map((t) => ({
      adresa: t.adresa,
      typ: t.typ,
      naMiste: t.instalovano,
      potvrzeno: t.potvrzeno,
      vzdalenostM: t.vzdalenostM,
      lat: t.lat,
      lon: t.lon,
      navigace: `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}&travelmode=walking`,
    }));

  // stav dat o vodě: hlášený výpadek platí vždy; „bez hlášeného výpadku“ jen když zdroj vody pro tuto adresu
  // v tomto běhu opravdu přišel a adresa je v pokrytí – jinak nevíme (review 14. 12.). Zdroj je ten, který adresu
  // pokrývá (BVK v Brně, mapa Veolie ve Zlíně…), ne mapa Veolie pro celou ČR (ADR 0049).
  const ev = data.sources?.events;
  const waterKey = sourceKey(addr.sluzby?.voda?.zdroj);
  const stavDat = (waterKey && sourceState(data, waterKey)) || (ev?.ok ? (ev.stale || ev.archived ? "zastarala" : "aktualni") : "nedostupna");
  const outage = running.some((r) => r.typ === KIND_LABEL.probiha);
  const stavDodavky = outage ? "hlasen_vypadek" : addr.pokryti === false || stavDat === "nedostupna" ? "nezname" : "bez_hlaseneho_vypadku";
  return {
    adresa: addr.plna || addr.nazev,
    // false = adresa leží mimo oblasti, pro které máme data (mapa Veolie) – „teceVoda“ pak nic neznamená
    pokryti: addr.pokryti !== false,
    lat: addr.lat,
    lon: addr.lon,
    // hlasen_vypadek | bez_hlaseneho_vypadku (= žádný zdroj výpadek nehlásí, ne záruka) | nezname (data chybí / mimo pokrytí)
    stavDodavky,
    // aktualni | zastarala (poslední platná data, zdroj se teď nenačetl) | nedostupna
    stavDat,
    dataK: (waterKey && !WFS_KEYS.has(waterKey) ? data.extra?.meta?.[waterKey]?.fetchedAt : ev?.fetchedAt) || null,
    // starší pole: true = žádný hlášený výpadek, false = hlášený výpadek, null = nevíme (stavDodavky „nezname“);
    // zákal / nepitná voda: voda teče, ale není k pití (viz vypadek.typ)
    teceVoda: stavDodavky === "nezname" ? null : !outage,
    vypadek: running[0] || null,
    planovaneVyluky: planned,
    jineAdresyVUliciBezVody: streetAffected,
    nejblizsiCisterny: tankers,
    // teplo (Veolia Energie, Pražská teplárenská) a elektřina (PREdistribuce, ČEZ Distribuce): výpadky na této adrese
    ostatniSluzby,
    // omezení jmenované jen pro ulici (bez čísel domů): může, ale nemusí se týkat této adresy
    omezeniVUlici: vUlici,
    // stav po službách: hlasen_vypadek | planovana_odstavka | omezeni_v_ulici | bez_hlaseneho_vypadku (voda: viz stavDodavky)
    stavSluzeb: Object.fromEntries(
      ["elektrina", "teplo"].map((u) => {
        const mine = ostatniSluzby.filter((x) => x.sluzba === u || (u === "teplo" && x.sluzba === "tepla-voda"));
        const st = mine.some((x) => x.stav !== "planovana") ? "hlasen_vypadek" : mine.length ? "planovana_odstavka" : vUlici.some((x) => x.sluzba === u || (u === "teplo" && x.sluzba === "tepla-voda")) ? "omezeni_v_ulici" : "bez_hlaseneho_vypadku";
        return [u, st];
      }),
    ),
    poznamka:
      "Neoficiální údaje z veřejných stránek vodáren, distributorů elektřiny a tepláren (seznam zdrojů: https://vypadlo.cz/zdroje). Časy jsou místní čas. Cisterna typu Rozvoz objíždí okolí, adresa je orientační. Závazné jsou informace vašeho vodárenského provozovatele.",
    zdroje: data.sources,
  };
}

export async function handleStatus(url, env = {}) {
  const q = url.searchParams.get("adresa") || url.searchParams.get("q") || "";
  let addr;
  try {
    addr = await resolveAddress(q);
  } catch (err) {
    return json({ error: err.message }, 503);
  }
  await withCoverage(env, addr);
  if (!addr) return json({ error: "Adresa nenalezena. Použijte tvar „Ulice číslo“, např. „Bellušova 50“." }, 404);
  const data = await getData();
  return json(addressStatus(addr, data));
}

function outagesSummary(data, oblast, sluzba = null) {
  const slug = oblast ? slugify(oblast) : null;
  const havarie = data.havarie
    .filter((h) => h.impactsUrl || h.supplyUrl)
    .filter((h) => !slug || slugify(h.castObce) === slug || slugify(h.mestskaCast) === slug)
    .map((h) => ({
      adresa: h.adresa,
      castObce: h.castObce,
      mestskaCast: h.mestskaCast,
      upresneni: h.upresneni,
      pocetCisteren: h.cisterny.length,
      dotceneAdresy: h.impactsUrl,
    }));
  const vyluky = data.events.map((ev) => ({
    typ: ev.kind,
    od: ev.start,
    do: ev.end,
    pocetAdres: ev.addresses.length,
    priklady: ev.addresses.slice(0, 5).map((a) => a.adresa),
  }));
  // další zdroje: vodárny s vlastním zdrojem, elektřina, teplo (filtr obcí/částí funguje i mimo Prahu)
  const ostatni = (data.extra?.outages || [])
    .filter((o) => !sluzba || o.utility === sluzba)
    .filter((o) => !slug || [o.obec, o.castObce, o.mestskaCast].some((x) => x && slugify(x) === slug))
    .map((o) => ({ sluzba: o.subUtility === "tepla-voda" ? "tepla-voda" : o.utility, typ: o.kind, stav: o.status, provozovatel: o.provider, misto: o.place, obec: o.obec, od: o.start, do: o.endEst, pocetAdres: o.addressesCount, popis: o.description || null, zdroj: o.sourceUrl }));
  const water = !sluzba || sluzba === "voda";
  return {
    havarie: water ? havarie : [],
    vyluky: slug || !water ? undefined : vyluky,
    // výluky z mapy vodáren nemají obec ani část obce – při filtru oblasti chybí, neznamená to „v oblasti nic“
    ...(slug && water ? { vylukyPoznamka: "Plánované výluky a výpadky z mapy vodáren (Veolia) nejde filtrovat podle oblasti, proto tu nejsou. Pro konkrétní adresu použijte check_address, celý seznam vrátí dotaz bez oblasti." } : {}),
    ostatni,
    aktualizovano: data.generatedAt,
  };
}

export function llmsTxt(origin) {
  const body = `# vypadlo.cz – výpadky vody, proudu a tepla v Česku

> Neoficiální služba: aktuální havárie, poruchy a plánované odstávky vody, elektřiny a tepla v Česku, místa cisteren s pitnou vodou a upozornění do telefonu pro konkrétní adresu. Zdroje: PVK, mapa vodáren skupiny Veolia, SčVK, Vodárna Plzeň, BVK, OVAK, SmVaK, VAS, KHP, VaK Vyškov, Přerov, Náchod, Rychnov, Kroměříž, Mladá Boleslav, Pardubice, Břeclav, Havlíčkův Brod, VODAKVA Karlovy Vary a ŠPVS Šumperk; PREdistribuce (elektřina, Praha), ČEZ Distribuce (elektřina, větší obce v 10 krajích); Veolia Energie vč. Pražské teplárenské, Plzeňská teplárenská, Teplárny Brno, EOP, ČEZ Teplárenská (teplo). Závazné jsou vždy informace provozovatele.

Pro dotaz „teče voda / jde proud na adrese X?“ použij MCP server \`${origin}/mcp\` (Model Context Protocol, Streamable HTTP, bezstavový) s nástrojem \`check_address\`; dále \`list_outages\` a \`list_water_tankers\`.
Časy jsou pražský místní čas ve tvaru \`YYYY-MM-DDTHH:MM\`.

## Stránky

- [Mapa a hledání adresy](${origin}/)
- [Odstávky vody](${origin}/odstavky-vody), [výpadky proudu](${origin}/vypadky-proudu), [výpadky tepla](${origin}/vypadky-tepla): přehled pro celé Česko
- [Obce](${origin}/obce): výpadky podle obce, např. [Brno](${origin}/obec/brno)
- Datový článek ke každému výpadku: \`${origin}/vypadek/<id>-<slug>\` (anglicky \`/en/outage/…\`)
- Návody: [neteče voda](${origin}/netece-voda-co-delat), [nejde proud](${origin}/nejde-proud-co-delat), [netopí topení](${origin}/netopi-teplo-co-delat)
- [Zdroje dat](${origin}/zdroje): stav všech zdrojů (kdy načteny, kolik výpadků hlásí)
- Widget pro weby obcí: \`${origin}/widget/obec/<slug>\` (iframe)
- [Atom feed nových výpadků](${origin}/feed.xml), za obec \`${origin}/obec/<slug>/feed.xml\`
- [Statistiky výpadků](${origin}/statistiky)
- [Městské části](${origin}/praha/): stav, plánované výluky a historie pro každou část, např. [Praha 13](${origin}/praha/praha-13/), čtvrti jako [Stodůlky](${origin}/praha/praha-13/stodulky/)
- Trvalá stránka každé havárie s průběhem: \`${origin}/udalost/<id>-<slug>\`
- [Neteče voda – co dělat](${origin}/netece-voda-co-delat)

## Upozornění

- Typ cisterny „Rozvoz“ znamená, že objíždí oblast a zastavuje podle potřeby; adresa je orientační.
- „naMiste: true“ = řidič potvrdil přistavení; jinak je cisterna na cestě.
- Data nemusí být úplná ani aktuální. Neuváděj je jako oficiální stanovisko PVK.
`;
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

export function openApi(origin) {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "vypadlo.cz API",
      version: VERSION,
      description:
        "Neoficiální API s výpadky vody a cisternami v Česku (data z PVK a z mapy Veolie, adresy z RÚIAN). Časy jsou pražský místní čas YYYY-MM-DDTHH:MM.",
    },
    servers: [{ url: origin }],
    paths: {
      "/api/status": {
        get: {
          operationId: "checkAddress",
          summary: "Teče voda na adrese? Výpadek, plánované výluky a nejbližší cisterny.",
          parameters: [
            { name: "adresa", in: "query", required: true, schema: { type: "string" }, example: "Bellušova 50" },
          ],
          responses: { 200: { description: "Stav adresy" }, 404: { description: "Adresa nenalezena" } },
        },
      },
      "/api/search": {
        get: {
          operationId: "searchAddress",
          summary: "Našeptávač adres v celé ČR (RÚIAN).",
          parameters: [{ name: "q", in: "query", required: true, schema: { type: "string", minLength: 3 } }],
          responses: { 200: { description: "Seznam adres se souřadnicemi" } },
        },
      },
      "/api/stats": {
        get: {
          operationId: "getStats",
          summary: "Statistiky výpadků: kde (městské části, ulice, mapa) a kdy (hodiny, dny v týdnu, po dnech).",
          parameters: [{ name: "dni", in: "query", required: false, schema: { type: "integer", enum: [7, 30, 90, 365, 3650], default: 90 } }],
          responses: { 200: { description: "Statistiky" } },
        },
      },
      "/api/health": {
        get: { operationId: "health", summary: "Stav zdrojů dat, stáří a doba stažení.", responses: { 200: { description: "OK" } } },
      },
    },
  };
  return json(spec, 200, { "Cache-Control": "public, max-age=3600" });
}

// ---------- MCP ----------
// Server podle specifikace MCP 2026-07-28 (bezstavové jádro: verze a schopnosti klienta v `_meta`
// každého požadavku, `server/discover`, `resultType`, `ttlMs`/`cacheScope`, hlavičky Streamable HTTP).
// Pro starší klienty (2025-xx) zůstává `initialize` – specifikace dovoluje obě generace.

const MODERN = ["2026-07-28"];
const LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const META_VERSION = "io.modelcontextprotocol/protocolVersion";
const META_CAPS = "io.modelcontextprotocol/clientCapabilities";
const SERVER_INFO = { name: "vypadlo", title: "vypadlo.cz – výpadky vody v Česku", version: VERSION, websiteUrl: "https://vypadlo.cz" };
const INSTRUCTIONS =
  "Neoficiální data o výpadcích vody, elektřiny a tepla v Česku: voda (PVK, vodárny skupiny Veolia, SčVK, Vodárna Plzeň, BVK, OVAK, SmVaK, VAS, KHP, VaK Vyškov, Přerov, Náchod, Rychnov, Kroměříž, Mladá Boleslav, Pardubice, Břeclav, Havlíčkův Brod, VODAKVA, ŠPVS Šumperk, CHEVAK Cheb, VaK Nymburk, VS Chrudim, VHOS Moravská Třebová, VAK Jablonné nad Orlicí, TSDB), elektřina (PREdistribuce – Praha, ČEZ Distribuce – větší obce v 10 krajích), teplo (Veolia Energie vč. Pražské teplárenské, Plzeňská teplárenská, Teplárny Brno, EOP, THHK Hradec Králové, Energetika Třinec, Jihlavské kotelny, ČEZ Teplárenská, TEPLO Kopřivnice, Teplárna Otrokovice, C-Energy Tábor, MěBP Kralupy); plyn zatím ne. " +
  "check_address vrací vodu v polích vypadek/planovaneVyluky a teplo a elektřinu v poli ostatniSluzby; list_outages umí filtr obce a služby. " +
  "Pro konkrétní adresu použij check_address. Když vrátí pokryti: false, pro danou oblast data nemáme. Pole stavDodavky: hlasen_vypadek, bez_hlaseneho_vypadku (žádný zdroj výpadek nehlásí – ne záruka), nezname (data chybí); teceVoda je pak null. Časy jsou místní (Europe/Prague). " +
  "Unofficial Czech utility outage data; use check_address for a specific address.";
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

const EVENT_SCHEMA = {
  type: "object",
  properties: {
    typ: { type: "string" }, provozovatel: { type: ["string", "null"] }, od: { type: ["string", "null"] }, do: { type: ["string", "null"] },
    nahradniZasobovani: { type: "boolean" }, hlaseni: { type: ["string", "null"] },
  },
};

const MCP_TOOLS = [
  {
    name: "check_address",
    title: "Stav vody na adrese",
    description:
      "Zjistí stav adresy v Česku: jestli teče voda (probíhající výpadek, předpokládaný konec, plánované výluky, nejbližší cisterny) a výpadky tepla a elektřiny (ostatniSluzby). / Checks water, power and heating outages at an address in Czechia.",
    inputSchema: {
      type: "object",
      properties: { adresa: { type: "string", description: "Adresa, např. „Bellušova 50, Praha“ nebo „Masarykova 12, Brno“" } },
      required: ["adresa"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        adresa: { type: "string" },
        pokryti: { type: "boolean", description: "false = pro oblast zatím nemáme data" },
        teceVoda: { type: ["boolean", "null"], description: "null = nevíme (viz stavDodavky)" },
        stavDodavky: { type: "string", enum: ["hlasen_vypadek", "bez_hlaseneho_vypadku", "nezname"], description: "bez_hlaseneho_vypadku = žádný zdroj výpadek nehlásí (ne záruka dodávky)" },
        stavDat: { type: "string", enum: ["aktualni", "zastarala", "nedostupna"] },
        vypadek: { anyOf: [EVENT_SCHEMA, { type: "null" }] },
        planovaneVyluky: { type: "array", items: EVENT_SCHEMA },
        nejblizsiCisterny: { type: "array", items: { type: "object" } },
        poznamka: { type: "string" },
      },
      required: ["adresa", "pokryti", "teceVoda"],
    },
    annotations: { title: "Stav vody na adrese", ...READ_ONLY },
  },
  {
    name: "list_water_tankers",
    title: "Cisterny s pitnou vodou",
    description: "Seznam všech cisteren s pitnou vodou, které PVK právě hlásí, se souřadnicemi a stavem (na místě / na cestě). / Lists current drinking-water tankers (Prague).",
    inputSchema: { type: "object", additionalProperties: false },
    outputSchema: {
      type: "object",
      properties: { cisterny: { type: "array", items: { type: "object" } }, aktualizovano: { type: "string" } },
      required: ["cisterny"],
    },
    annotations: { title: "Cisterny s pitnou vodou", ...READ_ONLY },
  },
  {
    name: "list_outages",
    title: "Výpadky vody, proudu a tepla",
    description: "Aktuální havárie, poruchy a plánované odstávky vody, elektřiny a tepla; volitelně jen pro obec nebo její část a jednu službu. / Lists current and planned water, power and heating outages.",
    inputSchema: {
      type: "object",
      properties: {
        oblast: { type: "string", description: "Obec, část obce nebo městská část, např. „Brno“, „Stodůlky“ nebo „Praha 13“" },
        sluzba: { type: "string", enum: ["voda", "elektrina", "teplo", "plyn"], description: "Jen jedna služba" },
      },
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: { havarie: { type: "array", items: { type: "object" } }, vyluky: { type: "array", items: { type: "object" } }, ostatni: { type: "array", items: { type: "object" } }, aktualizovano: { type: "string" } },
      required: ["havarie"],
    },
    annotations: { title: "Výpadky vody, proudu a tepla", ...READ_ONLY },
  },
];

async function callTool(name, args, env) {
  if (name === "check_address") {
    let addr;
    try {
      addr = await resolveAddress(args?.adresa);
    } catch (err) {
      return { isError: true, text: err.message };
    }
    await withCoverage(env, addr);
    if (!addr) return { isError: true, text: "Adresa nenalezena. Použijte tvar „Ulice číslo, obec“." };
    return { data: addressStatus(addr, await getData()) };
  }
  if (name === "list_water_tankers") {
    const data = await getData();
    return { data: { cisterny: allTankers(data), aktualizovano: data.generatedAt } };
  }
  if (name === "list_outages") {
    return { data: outagesSummary(await getData(), args?.oblast, ["voda", "elektrina", "teplo", "plyn"].includes(args?.sluzba) ? args.sluzba : null) };
  }
  return null;
}

class RpcError extends Error {
  constructor(code, message, http = 200, data) {
    super(message);
    Object.assign(this, { code, http, data });
  }
}
const rpc = (id, result) => ({ jsonrpc: "2.0", id, result });

/** Zpracuje jednu zprávu. Vrací {reply, http} nebo null pro notifikace. */
async function handleRpc(msg, env, headers) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return { reply: { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } }, http: 400 };
  const { id, method, params } = msg;
  if (id === undefined || id === null) return null; // notifikace – bez odpovědi
  try {
    if (!msg || msg.jsonrpc !== "2.0" || typeof method !== "string") throw new RpcError(-32600, "Invalid Request", 400);
    const meta = params?._meta || {};
    const modern = meta[META_VERSION] !== undefined;

    if (modern) {
      const v = meta[META_VERSION];
      if (!MODERN.includes(v)) throw new RpcError(-32022, "Unsupported protocol version", 400, { supported: [...MODERN, ...LEGACY], requested: v });
      if (meta[META_CAPS] === undefined) throw new RpcError(-32602, `Missing _meta "${META_CAPS}"`, 400);
      const hv = headers.get("mcp-protocol-version");
      if (hv && hv !== v) throw new RpcError(-32020, "MCP-Protocol-Version header does not match _meta", 400);
      const hm = headers.get("mcp-method");
      if (hm && hm !== method) throw new RpcError(-32020, "Mcp-Method header does not match method", 400);
    }

    switch (method) {
      case "initialize": {
        // starší klienti (2025-xx); nová revize initialize nemá
        const want = params?.protocolVersion;
        const version = LEGACY.includes(want) ? want : LEGACY[0];
        return { reply: rpc(id, { protocolVersion: version, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS }) };
      }
      case "server/discover":
        return {
          reply: rpc(id, {
            resultType: "complete",
            supportedVersions: [...MODERN, ...LEGACY],
            capabilities: { tools: {} },
            instructions: INSTRUCTIONS,
            ttlMs: 3600000,
            cacheScope: "public",
            _meta: { "io.modelcontextprotocol/serverInfo": SERVER_INFO },
          }),
        };
      case "ping":
        return { reply: rpc(id, modern ? { resultType: "complete" } : {}) };
      case "tools/list":
        return { reply: rpc(id, { resultType: "complete", tools: MCP_TOOLS, ttlMs: 3600000, cacheScope: "public" }) };
      case "tools/call": {
        const name = params?.name;
        if (modern) {
          const hn = headers.get("mcp-name");
          if (hn && hn !== name) throw new RpcError(-32020, "Mcp-Name header does not match tool name", 400);
        }
        if (!MCP_TOOLS.some((t) => t.name === name)) throw new RpcError(-32602, `Neznámý nástroj: ${name}`);
        try {
          const r = await callTool(name, params?.arguments || {}, env);
          if (r.isError) return { reply: rpc(id, { resultType: "complete", isError: true, content: [{ type: "text", text: r.text }] }) };
          return { reply: rpc(id, { resultType: "complete", content: [{ type: "text", text: JSON.stringify(r.data, null, 2) }], structuredContent: r.data }) };
        } catch (err) {
          return { reply: rpc(id, { resultType: "complete", isError: true, content: [{ type: "text", text: `Chyba: ${err.message}` }] }) };
        }
      }
      default:
        throw new RpcError(-32601, `Metoda není podporována: ${method}`, modern ? 404 : 200);
    }
  } catch (err) {
    if (!(err instanceof RpcError)) err = new RpcError(-32603, String(err.message || err), 500);
    return { reply: { jsonrpc: "2.0", id, error: { code: err.code, message: err.message, ...(err.data ? { data: err.data } : {}) } }, http: err.http };
  }
}

/**
 * Origin: povolíme https weby a localhost (vývojářské nástroje), jiné odmítneme (chybějící Origin = nebrowserový klient, OK).
 *
 * Proč to stačí (posouzeno 12/2026): server je veřejný a vzdálený, všechny tři nástroje jsou jen pro čtení nad veřejnými
 * daty (check_address, list_water_tankers, list_outages; annotations readOnlyHint), nic nezapisují, neodebírají, neposílají
 * e-maily, nepoužívají tajné klíče ani AI kvótu (check_address jen dotáže veřejný RÚIAN). Žádné přihlášení ani cookies, takže
 * není co zneužít cizí stránkou – CORS `*` je záměr. Kontrola Origin proti DNS rebindingu (spec MCP) chrání hlavně lokální
 * servery za localhostem; tady je jen levná pojistka proti volání z nešifrovaných stránek. Není to bezpečnostní hranice
 * (curl Origin neposílá, nebo si ho nastaví). Pokud přibude nástroj se zápisem nebo tajným klíčem, zavést allowlist
 * a autentizaci. /api/data je přísnější záměrně (ADR 0023, jen vlastní web); MCP je veřejné rozhraní pro agenty (ADR 0029).
 */
function originAllowed(origin) {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    return u.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}

export async function handleMcp(request, env = {}) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type, accept, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id, authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Expose-Headers": "content-type",
  };
  const jsonRes = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (!originAllowed(request.headers.get("Origin"))) return jsonRes({ jsonrpc: "2.0", error: { code: -32600, message: "Origin not allowed" } }, 403);
  if (request.method !== "POST") {
    return new Response("MCP endpoint (Streamable HTTP, specifikace 2026-07-28): použijte POST.", { status: 405, headers: { ...cors, Allow: "POST, OPTIONS" } });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonRes({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  // dávky (JSON-RPC batch) přijímáme kvůli starším klientům
  const batch = Array.isArray(body);
  const results = (await Promise.all((batch ? body : [body]).map((m) => handleRpc(m, env, request.headers)))).filter(Boolean);
  if (!results.length) return new Response(null, { status: 202, headers: cors });
  if (batch) return jsonRes(results.map((r) => r.reply));
  return jsonRes(results[0].reply, results[0].http || 200);
}

// ---------- objevení pro agenty (ADR 0029) ----------
// Katalog a hlavička Link nabízejí jen MCP a llms.txt – REST API se agentům záměrně neinzeruje (ADR 0023).
const CARD_PATH = "/.well-known/mcp/server-card.json";

/** Hlavička Link pro HTML stránky (RFC 8288, RFC 9727). */
export const AGENT_LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  `<${CARD_PATH}>; rel="mcp-server-card"; type="application/json"`,
  '</llms.txt>; rel="describedby"; type="text/markdown"',
].join(", ");

/** RFC 9727: /.well-known/api-catalog jako linkset (RFC 9264). */
export function apiCatalog(origin) {
  const body = {
    linkset: [
      {
        anchor: `${origin}/mcp`,
        "service-desc": [{ href: `${origin}${CARD_PATH}`, type: "application/json" }],
        "service-doc": [{ href: `${origin}/llms.txt`, type: "text/markdown" }],
      },
    ],
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"', "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" },
  });
}

/** MCP Server Card (návrh SEP-1649): popis serveru na /mcp bez nutnosti se připojit. */
export function mcpServerCard(origin) {
  const card = {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    version: "1.0",
    protocolVersion: MODERN[0],
    serverInfo: SERVER_INFO,
    description: INSTRUCTIONS,
    documentationUrl: `${origin}/llms.txt`,
    transport: { type: "streamable-http", endpoint: `${origin}/mcp` },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false },
    tools: MCP_TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations })),
  };
  return new Response(JSON.stringify(card, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" },
  });
}
