# vypadlo.cz (pvk-alert)

- **Commituj a pushuj rovnou do `main`, žádné větve.** Push do `main` = automatický deploy (Workers Builds).
- Před pushem: `npm test` (musí projít) a u změn konfigurace `npx wrangler deploy --dry-run`.
- Cloudflare: Worker `pvk`, účet `34276421d349f29e8d1de60554a68214`, zóna `vypadlo.cz` (`9dc8fa6fab0456e34f0cc6056cfa7f8b`),
  KV `pvk-cisterny`, D1 `vypadlo` (`19c2f164-018c-415b-9db5-e83e1d7bead1`). API přes konektor Cloud_Flare.
- Nová D1 migrace do `migrations/` a aplikovat na produkci (`wrangler d1 migrations apply vypadlo --remote`
  nebo přes API) **před** pushem kódu, který ji potřebuje.
- Limity free plánu: KV 1000 zápisů/den, D1 100 000 zapsaných řádků/den, 50 požadavků ven na jeden běh Workeru.
- Texty webu česky, SEO je priorita (viz README a docs/).
