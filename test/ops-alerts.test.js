"use strict";
// Ops alerts: one message per incident (rate-limited), database down/recovered, no query strings.
const test = require("node:test"), assert = require("node:assert/strict");
const ops = require("../ops-alerts");

test("server errors alert the admins once per 15 minutes, without query strings", async () => {
  ops._reset();
  const out = [];
  ops.init({ send: async (id, html) => out.push([id, html]), admins: async () => [1, 2] });
  await new Promise(r => setImmediate(r));
  assert.equal(out.length, 2, "start notice to both admins");
  assert.match(out[0][1], /ishga tushdi/);
  out.length = 0;
  await ops.error("HTTP GET", "/hujjatlar/x?phone=998901234567", new Error("boom"));
  await ops.error("HTTP GET", "/a", new Error("boom2"));
  assert.equal(out.length, 2, "second error within 15 minutes is not sent again");
  assert.match(out[0][1], /server xatosi[\s\S]*<code>\/hujjatlar\/x<\/code>[\s\S]*boom/);
  assert.doesNotMatch(out[0][1], /998901234567/);
});

test("database: alert after two failed checks, once; then a recovery notice", async () => {
  ops._reset();
  const out = [];
  ops.init({ send: async (id, html) => out.push(html), admins: async () => [9] });
  await new Promise(r => setImmediate(r));
  out.length = 0;
  assert.equal(await ops.checkDb(async () => false), false);
  assert.equal(out.length, 0, "one failed check is not an incident");
  await ops.checkDb(async () => { throw new Error("x"); });
  await ops.checkDb(async () => false);
  assert.equal(out.length, 1);
  assert.match(out[0], /baza javob bermayapti/);
  assert.equal(await ops.checkDb(async () => true), true);
  assert.equal(out.length, 2);
  assert.match(out[1], /baza qayta ishlayapti/);
});
