# 0029. Content Signals bez trénování AI; objevení MCP serveru pro agenty

- Stav: Přijato
- Datum: 2026-12-04
- Autor: vlastník projektu + Claude Code

## Kontext

Cloudflare (Agent Readiness) hodnotí web pro AI agenty: chyběly Content Signals v `robots.txt`, katalog
API (`/.well-known/api-catalog`), MCP Server Card a hlavička `Link`. MCP server na `/mcp` už máme (ADR 0023),
agenti ho ale musí najít jen přes `llms.txt`. Vlastník 4. 12.: obsah se **nesmí používat k trénování AI**,
vyhledávání a odpovědi AI ano.

## Rozhodnutí

- `robots.txt`: `Content-Signal: search=yes, ai-input=yes, ai-train=no` pro všechny roboty.
  Je to vyjádřená vůle (a výhrada podle § 39c autorského zákona / čl. 4 směrnice DSM), ne technická zábrana.
- `/.well-known/api-catalog` (RFC 9727, linkset): jediná služba je MCP server, popis = MCP Server Card,
  dokumentace = `llms.txt`. **REST API ani OpenAPI se tu neinzerují** (ADR 0023 platí).
- `/.well-known/mcp/server-card.json` (alias `/.well-known/mcp.json`): MCP Server Card podle návrhu SEP-1649 –
  server, transport Streamable HTTP, bez přihlášení, výčet nástrojů.
- Každá HTML stránka posílá `Link: </.well-known/api-catalog>; rel="api-catalog", <…server-card.json>;
  rel="mcp-server-card", </llms.txt>; rel="describedby"`.
- Neděláme: Markdown pro agenty (Cloudflare jen v plánu Pro; `llms.txt` stačí), OAuth/přihlášení agentů,
  A2A, WebMCP, platby (web nic neprodává ani nemá účty). AI roboty v Cloudflare neblokujeme – web má být
  vidět i v odpovědích AI.

## Důsledky

- Slušní AI roboti vědí, že obsah nesmí brát k trénování; vynutit to nejde (kdo signál ignoruje, ignoruje i robots.txt).
- Agenti najdou MCP server bez čtení `llms.txt`. Formát Server Card je zatím návrh – při změně specifikace upravit.
