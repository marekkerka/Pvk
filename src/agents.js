// Podpora pro AI agenty a jiné programy:
//   /llms.txt        – stručný popis webu a API v Markdownu
//   /openapi.json    – OpenAPI 3.1 popis REST API
//   /api/status      – jeden dotaz: „teče voda na adrese X?“
//   /mcp             – minimální MCP server (Streamable HTTP, bezstavový, JSON odpovědi)

import { buildData, allTankers } from "./data.js";
import { searchAddresses, normalizeQuery } from "./wfs.js";
import { distanceM, hitsAddress } from "./notify.js";
import { findAddress } from "./ruian.js";

// pokrytí počítá index.js (potřebuje data a D1); nastaví se při startu, aby nevznikl cyklický import
let coverageFn = async () => true;
export function setCoverage(fn) {
  coverageFn = fn;
}
import { slugify } from "./seo.js";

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
  try {
    const a = await findAddress(String(q).trim());
    if (a) return a;
  } catch {
    /* RÚIAN nedostupný – zkusíme vrstvu Veolie */
  }
  const results = await searchAddresses(query, 15);
  if (!results.length) return null;
  const norm = (s) => s.toLowerCase().replace(/, praha$/, "").trim();
  return results.find((r) => norm(r.nazev) === norm(query)) || results[0];
}

/** Stav adresy pro agenty i API. */
export function addressStatus(addr, data, { tankerLimit = 5 } = {}) {
  const here = { lat: addr.lat, lon: addr.lon };
  const running = [];
  const planned = [];
  for (const ev of data.events) {
    if (!hitsAddress(ev, addr)) continue;
    const item = { typ: KIND_LABEL[ev.kind] || ev.kind, provozovatel: ev.zdroj, od: ev.start, do: ev.end, nahradniZasobovani: ev.nzv, hlaseni: ev.hlasenka };
    (ev.kind === "planovana" ? planned : running).push(item);
  }
  const street = addr.nazev.replace(/\s+\d+[a-zA-Z]?,.*$/, "");
  const streetAffected = data.events.some(
    (ev) => ev.kind !== "planovana" && ev.addresses.some((a) => a.adresa.startsWith(street + " ") && a.adresa !== addr.nazev),
  );
  const tankers = allTankers(data)
    .filter((t) => typeof t.lat === "number")
    .map((t) => ({ ...t, vzdalenostM: Math.round(distanceM(here, t)) }))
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

  return {
    adresa: addr.plna || addr.nazev,
    // false = adresa leží mimo oblasti, pro které máme data (mapa Veolie) – „teceVoda“ pak nic neznamená
    pokryti: addr.pokryti !== false,
    lat: addr.lat,
    lon: addr.lon,
    // zákal / nepitná voda: voda teče, ale není k pití (viz vypadek.typ)
    teceVoda: !running.some((r) => r.typ === KIND_LABEL.probiha),
    vypadek: running[0] || null,
    planovaneVyluky: planned,
    jineAdresyVUliciBezVody: streetAffected,
    nejblizsiCisterny: tankers,
    poznamka:
      "Neoficiální údaje z PVK a z mapy havárií a výluk Veolie. Časy jsou místní čas. Cisterna typu Rozvoz objíždí okolí, adresa je orientační. Závazné jsou informace vašeho vodárenského provozovatele.",
    zdroje: data.sources,
  };
}

export async function handleStatus(url, env = {}) {
  const q = url.searchParams.get("adresa") || url.searchParams.get("q") || "";
  const addr = await resolveAddress(q);
  if (addr && addr.pokryti === undefined) addr.pokryti = await coverageFn(env, addr);
  if (!addr) return json({ error: "Adresa nenalezena. Použijte tvar „Ulice číslo“, např. „Bellušova 50“." }, 404);
  const data = await buildData();
  return json(addressStatus(addr, data));
}

function outagesSummary(data, oblast) {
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
  return { havarie, vyluky: slug ? undefined : vyluky, aktualizovano: data.generatedAt };
}

export function llmsTxt(origin) {
  const body = `# vypadlo.cz – výpadky vody v Česku

> Neoficiální služba: aktuální havárie a výluky dodávky pitné vody v Česku (zatím Praha – PVK – a oblasti dalších vodáren skupiny Veolia), místa cisteren s pitnou vodou a upozornění e-mailem pro konkrétní adresu. Data se průběžně přebírají z pvk.cz a z mapy havárií a výluk Veolie. Závazné jsou vždy informace provozovatele.

Pro dotaz „teče voda na adrese X?“ použij \`GET ${origin}/api/status?adresa=<Ulice číslo>\`.
Časy jsou pražský místní čas ve tvaru \`YYYY-MM-DDTHH:MM\`.

## API

- [Stav adresy](${origin}/api/status?adresa=Belluso%CC%8Cova%2050): výpadek, plánované výluky a nejbližší cisterny pro jednu adresu
- [Všechna data](${origin}/api/data): havárie (pvk.cz), cisterny se souřadnicemi, výluky s dotčenými adresami a polygony (JSON)
- [Hledání adres](${origin}/api/search?q=Bellušova): našeptávač pražských adres se souřadnicemi
- [Statistiky](${origin}/api/stats?dni=90): kde a kdy bývají výpadky (městské části, ulice, hodiny, dny v týdnu); \`dni\` = 7, 30, 90, 365 nebo 3650
- [OpenAPI](${origin}/openapi.json): strojový popis API
- [MCP server](${origin}/mcp): Model Context Protocol (Streamable HTTP), nástroje \`check_address\`, \`list_water_tankers\`, \`list_outages\`

## Stránky

- [Mapa a hledání adresy](${origin}/)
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
      "/api/data": {
        get: {
          operationId: "getAllData",
          summary: "Všechny aktuální havárie, cisterny a výluky.",
          responses: { 200: { description: "Data" } },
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

const MCP_TOOLS = [
  {
    name: "check_address",
    description:
      "Zjistí, jestli na adrese v Česku teče voda: probíhající výpadek a jeho předpokládaný konec, plánované výluky a nejbližší cisterny s pitnou vodou. / Checks whether tap water is available at an address in Czechia.",
    inputSchema: {
      type: "object",
      properties: { adresa: { type: "string", description: "Adresa, např. „Bellušova 50, Praha“ nebo „Masarykova 12, Brno“" } },
      required: ["adresa"],
    },
  },
  {
    name: "list_water_tankers",
    description: "Seznam všech cisteren s pitnou vodou, které PVK právě hlásí, se souřadnicemi a stavem (na místě / na cestě). / Lists current drinking-water tankers in Prague.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_outages",
    description: "Aktuální havárie s omezením dodávky vody a probíhající i plánované výluky; volitelně jen pro část Prahy. / Lists current water outages in Prague.",
    inputSchema: {
      type: "object",
      properties: { oblast: { type: "string", description: "Část obce nebo městská část, např. „Stodůlky“ nebo „Praha 13“" } },
    },
  },
];

async function callTool(name, args, env) {
  if (name === "check_address") {
    const addr = await resolveAddress(args?.adresa);
    if (addr && addr.pokryti === undefined) addr.pokryti = await coverageFn(env, addr);
    if (!addr) return { isError: true, text: "Adresa nenalezena. Použijte tvar „Ulice číslo“." };
    return { data: addressStatus(addr, await buildData()) };
  }
  if (name === "list_water_tankers") {
    const data = await buildData();
    return { data: { cisterny: allTankers(data), aktualizovano: data.generatedAt } };
  }
  if (name === "list_outages") {
    return { data: outagesSummary(await buildData(), args?.oblast) };
  }
  return null;
}

const rpc = (id, result) => ({ jsonrpc: "2.0", id, result });
const rpcErr = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

async function handleRpc(msg, env) {
  const { id, method, params } = msg || {};
  if (id === undefined || id === null) return null; // notifikace – bez odpovědi
  switch (method) {
    case "initialize":
      return rpc(id, {
        protocolVersion: MCP_VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : MCP_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "vypadlo", title: "vypadlo.cz – výpadky vody v Česku", version: VERSION },
        instructions: "Neoficiální data o výpadcích vody v Česku (PVK a vodárny skupiny Veolia). Pro konkrétní adresu použij check_address.",
      });
    case "ping":
      return rpc(id, {});
    case "tools/list":
      return rpc(id, { tools: MCP_TOOLS });
    case "tools/call": {
      try {
        const r = await callTool(params?.name, params?.arguments || {}, env);
        if (!r) return rpcErr(id, -32602, `Neznámý nástroj: ${params?.name}`);
        if (r.isError) return rpc(id, { isError: true, content: [{ type: "text", text: r.text }] });
        return rpc(id, { content: [{ type: "text", text: JSON.stringify(r.data, null, 2) }], structuredContent: r.data });
      } catch (err) {
        return rpc(id, { isError: true, content: [{ type: "text", text: `Chyba: ${err.message}` }] });
      }
    }
    default:
      return rpcErr(id, -32601, `Metoda není podporována: ${method}`);
  }
}

export async function handleMcp(request, env = {}) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type, mcp-protocol-version, mcp-session-id, accept",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") {
    return new Response("MCP endpoint: použijte POST (Streamable HTTP).", { status: 405, headers: { ...cors, Allow: "POST" } });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify(rpcErr(null, -32700, "Parse error")), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  const batch = Array.isArray(body);
  const replies = (await Promise.all((batch ? body : [body]).map((m) => handleRpc(m, env)))).filter(Boolean);
  if (!replies.length) return new Response(null, { status: 202, headers: cors });
  return new Response(JSON.stringify(batch ? replies : replies[0]), {
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
