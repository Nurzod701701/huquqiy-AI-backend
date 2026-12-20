"use strict";
// The bot's Uzbek Cyrillic choice is stored per chat so a restart or deploy does not switch it back to Latin.
const test = require("node:test"), assert = require("node:assert/strict");
process.env.NODE_ENV = "test";
const metrics = require("../admin-metrics");

test("Cyrillic script choice is saved per chat and can be cleared", async () => {
  await metrics.tgSetScript(1001, true);
  await metrics.tgSetScript(1002, true);
  await metrics.tgSetScript(1002, false);
  const ids = await metrics.tgCyrlChats();
  assert.ok(ids.includes(1001));
  assert.ok(!ids.includes(1002));
  await metrics.tgSetScript("not-a-number", true);
  assert.ok(!(await metrics.tgCyrlChats()).some(Number.isNaN));
});
