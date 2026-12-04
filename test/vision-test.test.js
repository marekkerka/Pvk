import { test } from "node:test";
import assert from "node:assert/strict";
import { handleVisionTest } from "../src/vision-test.js";

test("dočasný test skenů: bez platného tokenu 404, AI se nevolá", async () => {
  const env = { AI: { run: () => assert.fail("AI se nesmí volat"), toMarkdown: () => assert.fail("AI se nesmí volat") } };
  const req = (h) => new Request("https://vypadlo.cz/api/_vision-test", { method: "POST", headers: h, body: JSON.stringify({ images: ["x"] }) });
  assert.equal((await handleVisionTest(req({}), env)).status, 404);
  assert.equal((await handleVisionTest(req({ Authorization: "Bearer spatny" }), env)).status, 404);
  assert.equal((await handleVisionTest(new Request("https://vypadlo.cz/api/_vision-test"), env)).status, 404);
});
