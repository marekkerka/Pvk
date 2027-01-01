// Relay HTML přehledů SmVaK z domácího připojení (ADR 0040, doplněk 1. 1. 2027): plán jen každých 10 min, uloží se jen
// skutečný přehled (ne blokační stránka), loader ho vezme, jen když přímé stažení selže a kopie je čerstvá.
import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { memoryD1 } from "./d1.js";
import { handleRelay, loadRelay, HTML_KEYS } from "../src/relay.js";
import { RELAY_FRESH } from "../src/wfs.js";
import { loadSmvak, smvakPageOk, SMVAK_PAGES } from "../src/sources.js";

afterEach(() => mock.restoreAll());
const rq = (url, body, { token = "tajny", method = "POST" } = {}) =>
  new Request(`https://vypadlo.cz${url}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    ...(method === "POST" ? { body } : {}),
  });
const j = async (r) => [r.status, await r.json()];
const block =
  "<html><head><title>Neoprávněná aktivita</title></head><body><h1>Zjištěná neoprávněná aktivita</h1></body></html>";
const page = (p, rows = "") =>
  `<form name="aspnetForm" method="post" action="./${p}.aspx" id="aspnetForm"><select><option value="">-- Všechny obce --</option><option value="1">Bílovec (Oblast Nový Jičín)</option></select>` +
  `<table>${rows}</table></form>`;
const trouble = page(
  "TroubleView",
  "<tr><th>Datum</th><th>Číslo</th><th>Obec</th><th>Předběžná lokalizace poruchy</th></tr><tr><td>01.01.2027 06:00</td><td>77</td><td>Bílovec</td><td>Bílovec, Ostravská – porucha na řadu</td></tr>",
);

test("smvakPageOk: blokační stránka ne, jiný přehled ne, správný přehled i prázdný ano", () => {
  assert.equal(smvakPageOk(block, "TroubleView"), false);
  assert.equal(smvakPageOk(page("PlannedShutdowns"), "TroubleView"), false);
  assert.equal(smvakPageOk(page("TroubleView"), "TroubleView"), true);
  assert.equal(
    smvakPageOk(
      block.replace(
        "</body>",
        '<form action="./TroubleView.aspx"></form></body>',
      ),
      "TroubleView",
    ),
    false,
    "blokace má přednost",
  );
  assert.equal(smvakPageOk(null, "TroubleView"), false);
});

test("relay plán: stránky SmVaK jen v první polovině každých 10 min (Orange Pi běží po 5 min)", async () => {
  const env = { RELAY_TOKEN: "tajny" };
  const keys = async (iso) =>
    (
      await j(
        await handleRelay(
          rq("/api/relay/plan", null, { method: "GET" }),
          env,
          "plan",
          new Date(iso),
        ),
      )
    )[1].items;
  for (const iso of [
    "2027-01-01T10:00:00Z",
    "2027-01-01T10:04:59Z",
    "2027-01-01T10:50:00Z",
  ]) {
    const items = await keys(iso);
    assert.deepEqual(
      items.filter((i) => i.key.startsWith("smvak")),
      [
        { key: "smvak-poruchy", url: "https://ps.smvak.cz/TroubleView.aspx" },
        {
          key: "smvak-odstavky",
          url: "https://ps.smvak.cz/PlannedShutdowns.aspx",
        },
      ],
      iso,
    );
    assert.ok(items.some((i) => i.key === "wfs-pvk"));
  }
  for (const iso of [
    "2027-01-01T10:05:00Z",
    "2027-01-01T10:09:59Z",
    "2027-01-01T10:15:00Z",
  ]) {
    const items = await keys(iso);
    assert.equal(items.filter((i) => i.key.startsWith("smvak")).length, 0, iso);
    assert.ok(items.some((i) => i.key === "wfs-pvk"));
  }
  assert.deepEqual(HTML_KEYS, SMVAK_PAGES);
});

test("relay POST SmVaK: token, blokační ani cizí stránka nepřepíše uloženou, skutečná se uloží a loadRelay ji vrátí", async (t) => {
  const db = await memoryD1();
  if (!db) return t.skip("node:sqlite není k dispozici");
  const env = { DB: db, RELAY_TOKEN: "tajny" };
  const now = new Date("2027-01-01T10:00:00Z");
  assert.equal(
    (
      await handleRelay(
        rq("/api/relay/smvak-poruchy", trouble, { token: "jiny" }),
        env,
        "smvak-poruchy",
        now,
      )
    ).status,
    401,
  );
  assert.deepEqual(
    await j(
      await handleRelay(
        rq("/api/relay/smvak-poruchy", trouble),
        env,
        "smvak-poruchy",
        now,
      ),
    ),
    [200, { ok: true }],
  );
  assert.deepEqual(
    await j(
      await handleRelay(
        rq("/api/relay/smvak-poruchy", block),
        env,
        "smvak-poruchy",
        new Date("2027-01-01T10:10:00Z"),
      ),
    ),
    [400, { error: "Není to přehled zdroje" }],
  );
  assert.equal(
    (
      await handleRelay(
        rq("/api/relay/smvak-poruchy", page("PlannedShutdowns")),
        env,
        "smvak-poruchy",
        now,
      )
    ).status,
    400,
  );
  assert.deepEqual(
    await j(
      await handleRelay(
        rq("/api/relay/smvak-odstavky", page("PlannedShutdowns")),
        env,
        "smvak-odstavky",
        now,
      ),
    ),
    [200, { ok: true }],
  );
  const relay = await loadRelay(db);
  assert.deepEqual(relay["smvak-poruchy"], {
    at: now.toISOString(),
    body: trouble,
  });
  assert.equal(relay["smvak-odstavky"].body, page("PlannedShutdowns"));
});

test("loadSmvak: přímé stažení má přednost; při blokaci čerstvý relay; starý relay = chyba", async () => {
  mock.method(console, "log", () => {});
  const at = (ms) => new Date(Date.now() - ms).toISOString();
  const relay = (ms) => ({
    "smvak-poruchy": { at: at(ms), body: trouble },
    "smvak-odstavky": { at: at(ms), body: page("PlannedShutdowns") },
  });
  const noLocate = { geo: { budget: 0 } };
  mock.method(globalThis, "fetch", async () => new Response(block));
  const got = await loadSmvak({ ...noLocate, relay: relay(60_000) });
  assert.deepEqual(
    got.map((o) => [o.uid, o.kind]),
    [["smvak:77", "porucha"]],
  );
  await assert.rejects(
    loadSmvak({ ...noLocate, relay: relay(RELAY_FRESH + 60_000) }),
    /SmVaK: poruchy.*odmítl/,
  );
  await assert.rejects(loadSmvak({ ...noLocate, relay: null }), /odmítl/);
  mock.restoreAll();
  mock.method(
    globalThis,
    "fetch",
    async (u) =>
      new Response(
        page(
          String(u).includes("Trouble") ? "TroubleView" : "PlannedShutdowns",
        ),
      ),
  );
  assert.deepEqual(
    await loadSmvak({ ...noLocate, relay: relay(60_000) }),
    [],
    "přímý prázdný přehled vyhraje nad relay",
  );
});
