// Oznámení z prosince 2026, která parsery zahodily (kontrola zdrojů bez výpadků, 1. 1. 2027).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRychnov, parseScvodaDetail } from "../src/sources.js";

const RK_ITEM = `<rss><channel><item>
<title>Omezení dodávky vody</title>
<link>https://vakrk.cz/omezeni-dodavky-vody-4/</link>
<category><![CDATA[Omezení dodávek vody]]></category>
<category><![CDATA[Rychnov nad Kněžnou]]></category>
<category><![CDATA[skryte]]></category>
<guid isPermaLink="false">https://vakrk.cz/?p=7172</guid>
<description><![CDATA[<p>Dne 8.12.2026 od 8:00 do 14:00 budou probíhat údržbové práce na vodovodní sítí v Rychnově nad Kněžnou. Z tohoto důvodu může dojít ke snížení tlaku ve vodovodních řadech v ulicích: Javornická, Smetanova, U Stadionu, Masarykovy (u parku směrem Bezručova) &#8211; viz situace zde. Děkujeme za pochopení.</p>]]></description>
</item></channel></rss>`;

test("VaK Rychnov: „Omezení dodávky vody … může dojít ke snížení tlaku“ = možné omezení s termínem (dřív zahozeno)", () => {
  const [o] = parseRychnov(RK_ITEM, "2026-12-01T15:00");
  assert.equal(o.obec, "Rychnov nad Kněžnou");
  assert.equal(o.start, "2026-12-08T08:00");
  assert.equal(o.endEst, "2026-12-08T14:00");
  assert.equal(o.maybe, true, "jen možné snížení tlaku – bez upozornění");
  assert.equal(o.kind, "planovana");
  assert.deepEqual(parseRychnov(RK_ITEM, "2026-12-08T14:00"), []);
  // přerušení dodávky zůstává plným výpadkem
  const [p] = parseRychnov(RK_ITEM.replace("Omezení dodávky vody</title>", "Přerušení dodávky vody</title>"), "2026-12-01T15:00");
  assert.equal(p.maybe, undefined);
  assert.deepEqual(parseRychnov(RK_ITEM.replace(/snížení tlaku/g, "zlepšení").replace("Omezení dodávky", "Údržba"), "2026-12-01T15:00"), [], "jiné zprávy ne");
});

test("Středočeská voda: text „Horoměřice, 16. 12. 2026 – přerušení…“ s čárkou za obcí (dřív zahozeno)", () => {
  const html = `<h1>Horoměřice 16. 12. 2026</h1><article><p>Horoměřice, 16. 12. 2026 &#8211; přerušení dodávky vody. Bližší informace zde: <a href="x.pdf">Oznámení</a> a <a href="m.pdf">mapa.</a></p></article>`;
  const o = parseScvodaDetail(html, "https://www.stredoceskavoda.cz/blue/horomerice-16-12-2026/", "2026-12-15T10:00");
  assert.equal(o.obec, "Horoměřice");
  assert.equal(o.start, "2026-12-16T00:00");
  assert.equal(o.endEst, "2026-12-16T23:59");
  assert.match(o.description, /^přerušení dodávky vody/);
  // původní tvar bez čárky dál funguje
  const o2 = parseScvodaDetail(html.replace("Horoměřice, 16.", "Horoměřice 16."), "https://www.stredoceskavoda.cz/blue/horomerice-16-12-2026/", "2026-12-15T10:00");
  assert.equal(o2.start, "2026-12-16T00:00");
  assert.equal(parseScvodaDetail(html, "u", "2026-12-17T00:00"), null, "po dni nic");
});
