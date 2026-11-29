import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHavarieList, parseSupply, parseImpacts } from "../src/pvk.js";
import { pragueNow, filterCurrentEvents } from "../src/wfs.js";

// Zkrácené úryvky HTML ze stránek PVK (struktura k 11/2026).
const LIST_HTML = `
<meta name="description" content="Přehled řešených havárií k dnešnímu dni, včetně..." />
<h2 class="h2big">Přehled řešených havárií k 29. 11. 2026, 19:30</h2>
<div class="havarie sortable">
  <div class="hrow filter-m">
    <div class="hcol">Městská část</div>
    <div class="hcol">Část obce</div>
    <div class="hcol">Adresa</div>
    <div class="hcol hnomob">Vliv</div>
    <div class="hcol hnomob">NZV</div>
    <div class="hcol hnomob">Upřesnění</div>
  </div>
  <div class="hrow">
    <div class="hcol hcol-s">Praha 18<span class="hnoweb hyesmob">, </span></div>
    <div class="hcol hcol-s">Letňany<span class="hnoweb hyesmob">, </span></div>
    <div class="hcol hcol-s">Opočenská / Beranových</div>
    <div class="hcol"><strong class="hnoweb hyesmob">Přehled výluk zásobování: </strong><a href="/aktuality/havarie/?action=detail&hId=10707198&show=impacts" class="fillwindow">Ano</a></div>
    <div class="hcol"><strong class="hnoweb hyesmob">Přehled náhradního zásobování: </strong>-</div>
    <div class="hcol hsm"><strong class="hnoweb hyesmob">Upřesnění: </strong>předpoklad do 22:00</div>
  </div>
  <div class="hrow">
    <div class="hcol hcol-s"><span class="hnoweb hyesmob">, </span></div>
    <div class="hcol hcol-s">Stodůlky<span class="hnoweb hyesmob">, </span></div>
    <div class="hcol hcol-s">Jeremiášova / Lýskova; U VDM šachty</div>
    <div class="hcol"><strong class="hnoweb hyesmob">Přehled výluk zásobování: </strong><a href="/aktuality/havarie/?action=detail&hId=10692499&show=impacts">Ano</a></div>
    <div class="hcol"><strong class="hnoweb hyesmob">Přehled náhradního zásobování: </strong><a href="/aktuality/havarie/?action=detail&hId=10692499&show=supply">Ano</a></div>
    <div class="hcol hsm"><strong class="hnoweb hyesmob">Upřesnění: </strong>Do&nbsp;26.&nbsp;11.&nbsp;2026,&nbsp;15:00</div>
  </div>
</div>`;

const SUPPLY_HTML = `
<table class="cms-editor-table" width="100%">
  <thead><tr><th>Typ NZV</th><th>Adresa</th><th>Instalováno</th><th>Datum potvrzení</th></tr></thead>
  <tbody>
    <tr><td>Rozvoz</td><td>P5, Hábova 1518/26</td><td>Ano</td><td>25.11.2026 19:43</td></tr>
    <tr><td>Voznice</td><td>P5, Kejhova 2804/1</td><td></td><td></td></tr>
  </tbody>
</table>`;

const IMPACTS_HTML = `
<p class="list">
  Oblast s omezením či přerušením dodávky vody<br />
  Praha, Dykova 1025/8<br />
  Praha, Dykova 1039/6<br />
</p>`;

test("přehled havárií", () => {
  const { snapshot, havarie } = parseHavarieList(LIST_HTML);
  assert.equal(snapshot, "29. 11. 2026, 19:30");
  assert.equal(havarie.length, 2);

  assert.deepEqual(
    { mc: havarie[0].mestskaCast, cast: havarie[0].castObce, adresa: havarie[0].adresa, upr: havarie[0].upresneni },
    { mc: "Praha 18", cast: "Letňany", adresa: "Opočenská / Beranových", upr: "předpoklad do 22:00" },
  );
  assert.equal(havarie[0].supplyUrl, null);
  assert.match(havarie[0].impactsUrl, /^https:\/\/www\.pvk\.cz\/aktuality\/havarie\/\?action=detail&hId=10707198&show=impacts$/);

  assert.equal(havarie[1].mestskaCast, null);
  assert.equal(havarie[1].castObce, "Stodůlky");
  assert.equal(havarie[1].upresneni, "Do 26. 11. 2026, 15:00");
  assert.match(havarie[1].supplyUrl, /show=supply$/);
  assert.equal(havarie[1].id, "stodulky-jeremiasova-lyskova-u-vdm-sachty");
});

test("náhradní zásobování", () => {
  assert.deepEqual(parseSupply(SUPPLY_HTML), [
    { typ: "Rozvoz", adresa: "P5, Hábova 1518/26", instalovano: true, potvrzeno: "25.11.2026 19:43" },
    { typ: "Voznice", adresa: "P5, Kejhova 2804/1", instalovano: false, potvrzeno: null },
  ]);
});

test("dotčené adresy", () => {
  assert.deepEqual(parseImpacts(IMPACTS_HTML), ["Praha, Dykova 1025/8", "Praha, Dykova 1039/6"]);
});

test("pražský čas a filtr starých událostí", () => {
  // 29. 11. 2026 18:40 UTC = 19:40 v Praze (zimní čas)
  const now = new Date("2026-11-29T18:40:00Z");
  assert.equal(pragueNow(now), "2026-11-29T19:40");
  const evs = [
    { id: "a", end: "2026-10-23T14:00" },
    { id: "b", end: "2026-11-29T17:00" },
    { id: "c", end: "2026-11-30T06:00" },
    { id: "d", end: null },
  ];
  assert.deepEqual(filterCurrentEvents(evs, now).map((e) => e.id), ["b", "c", "d"]);
});
