// Jednorázová kontrola všech úředních desek (src/desky-list.js): stáhne každou desku, zkusí ji přečíst
// stejným parserem jako cron a vypíše ty, které selžou nebo jsou prázdné. Spuštění: node scripts/kontrola-desek.mjs [výstup.json]
// Cron kontroluje jen 5 desek na běh a do logu dává první 3 chyby – tady je vidět celý stav najednou.
import { writeFileSync } from "node:fs";
import { DESKY } from "../src/desky-list.js";
import { parseBoardJson, boardNotices } from "../src/desky.js";
import { fetchText } from "../src/http.js";

const res = [];
let i = 0;
async function worker() {
  while (i < DESKY.length) {
    const b = DESKY[i++];
    const r = { b };
    try {
      const raw = await fetchText(b, { timeoutMs: 20000, accept: "application/ld+json,application/json,*/*;q=0.5" });
      if (raw.startsWith("PK")) throw new Error("ZIP");
      if (!raw.trim()) r.st = "prázdné";
      else {
        const j = parseBoardJson(raw);
        r.items = Array.isArray(j?.informace) ? j.informace.length : -1;
        r.notices = boardNotices(j, new Date()).length;
        r.st = "ok";
      }
    } catch (e) {
      r.st = "chyba";
      r.err = String(e.message || e).slice(0, 90);
    }
    res.push(r);
  }
}
await Promise.all(Array.from({ length: 24 }, worker)); // 24 souběžně (různé servery), každá deska jednou
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(res, null, 1));
const count = {};
for (const r of res) count[r.st] = (count[r.st] || 0) + 1;
console.log(`desek ${DESKY.length}`, count);
for (const r of res.filter((r) => r.st !== "ok" || r.items <= 0)) console.log(r.st, r.b, r.err || `položek ${r.items}`);
