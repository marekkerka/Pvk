import { test } from "node:test";
import assert from "node:assert/strict";
import { townPage, utilityPage, regionPage } from "../src/towns.js";
import { KRAJ_BY_SLUG } from "../src/kraje.js";

// ADR 0050: Google ukazuje titulek a popisek z poslední návštěvy – nesmí v nich být okamžitý stav.
const origin = "https://vypadlo.cz";
const head = async (r) => { const h = await r.text(); return [/<title>([^<]*)/.exec(h)[1], /<meta name="description" content="([^"]*)/.exec(h)[1]]; };
const row = (id, utility, status) => ({ id, uid: `u${id}`, provider: "x", utility, kind: status === "planovana" ? "planovana" : "porucha", status, place: "Dlouhá · Kladno", obec: "Kladno", kraj: "stredocesky-kraj", start: "2026-12-30T08:00", end_est: "2026-12-30T12:00", first_seen: "2026-12-30T07:00:00Z", ended_at: status === "ukoncena" ? "2026-12-30T12:00:00Z" : null, streets: "[]" });
const town = { obec: "Kladno", slug: "kladno" };

test("titulek a popisek obce, služby a kraje nezávisí na okamžitém stavu výpadků", async () => {
  for (const lang of ["cs", "en"]) {
    for (const make of [(rows) => townPage({ origin, lang, town, rows }), (rows) => utilityPage({ origin, lang, utility: "voda", rows }), (rows) => regionPage({ origin, lang, kraj: KRAJ_BY_SLUG.get("stredocesky-kraj"), rows })]) {
      const states = [];
      for (const st of ["probiha", "planovana", "ukoncena"]) states.push(await head(make([row(1, "voda", st)])));
      assert.deepEqual(states[1], states[0]);
      assert.deepEqual(states[2], states[0]);
      assert.doesNotMatch(states[0].join(" "), /\d|undefined/);
    }
  }
});

test("titulek obce podle služeb, pořadí služeb je stálé", async () => {
  const t = async (utils, lang = "cs") => (await head(townPage({ origin, lang, town, rows: utils.map((u, i) => row(i + 1, u, "ukoncena")) })))[0].replace(" | vypadlo.cz", "");
  assert.equal(await t(["voda"]), "Aktuální havárie a odstávky vody Kladno");
  assert.equal(await t(["elektrina"]), "Výpadky proudu Kladno – aktuální a plánované odstávky elektřiny");
  assert.equal(await t(["teplo"]), "Výpadky tepla Kladno – aktuální poruchy a odstávky");
  assert.equal(await t(["teplo", "elektrina"]), "Výpadky proudu a tepla Kladno – aktuální poruchy a odstávky");
  assert.equal(await t(["teplo", "voda"]), "Aktuální havárie vody a výpadky tepla Kladno");
  assert.equal(await t(["teplo", "voda", "elektrina"]), "Aktuální havárie vody, výpadky proudu a tepla Kladno");
  assert.equal(await t(["voda", "teplo", "elektrina"]), await t(["elektrina", "teplo", "voda"]));
  assert.equal(await t(["teplo", "voda", "elektrina"], "en"), "Water, power and heating outages in Kladno – current and planned");
});
