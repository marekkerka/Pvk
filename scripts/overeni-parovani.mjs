// Ověření párování adres (ADR 0047): adresa se vybírá jen z RÚIAN, s výpadky mapy Veolie se páruje podle polohy
// a čísla domu (hitsAddress v src/notify.js). Skript vezme adresy z aktuálních výpadků mapy Veolie (stav z cronu
// v D1), každou najde v RÚIAN stejně jako návštěvník (našeptávač + výběr) a zkontroluje, že ji párování najde.
// Spuštění (s tokenem Cloudflare v prostředí): node scripts/overeni-parovani.mjs [max adres na vodárnu, výchozí 25] [events.json místo D1]
// Výstup: počet shod po vodárnách a seznam nespárovaných (ty oprav v sameVeoliaHouse a přidej do testu).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { suggestAddresses, resolveSuggestion } from "../src/ruian.js";
import { hitsAddress, distanceM } from "../src/notify.js";

const perZdroj = Number(process.argv[2] || 25);
const raw = process.argv[3] ? null : execFileSync("npx", ["wrangler", "d1", "execute", "vypadlo", "--remote", "--json", "--command", "SELECT data FROM snapshot WHERE id = 1"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const events = raw ? JSON.parse(JSON.parse(raw)[0].results[0].data).events || [] : JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const pick = [];
const seen = new Set();
for (const ev of events) {
  for (const a of ev.addresses || []) {
    if (seen.has(a.adresa) || pick.filter((x) => x.ev.zdroj === ev.zdroj).length >= perZdroj) continue;
    seen.add(a.adresa);
    pick.push({ ev, a });
  }
}
if (!pick.length) {
  console.log("Ve stavu z cronu nejsou adresy z mapy Veolie (mapa asi nejde) – zkus to později.");
  process.exit(0);
}
const stats = {};
const miss = [];
for (const { ev, a } of pick) {
  const q = a.adresa.replace(/, (\d+\w*)$/, " $1"); // „Milostín, 41“ -> „Milostín 41“
  const s = (await suggestAddresses(q, 3))[0];
  const home = s ? await resolveSuggestion(s.key, s.nazev) : null;
  const st = (stats[ev.zdroj] ||= { ok: 0, celkem: 0, bezRuian: 0 });
  st.celkem++;
  if (!home) {
    st.bezRuian++;
    continue;
  }
  if (hitsAddress({ addresses: [a] }, home)) st.ok++;
  else miss.push({ zdroj: ev.zdroj, veolia: a.adresa, ruian: home.plna, m: Math.round(distanceM(home, a)) });
  await new Promise((r) => setTimeout(r, 250)); // šetrně k ČÚZK
}
console.log(JSON.stringify(stats, null, 1));
for (const m of miss) console.log(`NESPÁROVÁNO ${m.zdroj}: „${m.veolia}“ × „${m.ruian}“ (${m.m} m)`);
const ok = Object.values(stats).reduce((n, s) => n + s.ok, 0);
const all = Object.values(stats).reduce((n, s) => n + s.celkem - s.bezRuian, 0);
console.log(`Spárováno ${ok} z ${all} adres nalezených v RÚIAN.`);
