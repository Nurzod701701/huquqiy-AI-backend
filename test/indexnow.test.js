"use strict";
const test = require("node:test"), assert = require("node:assert");
const ix = require("../indexnow");
test("key file is served", () => {
  let out = {}; const res = { writeHead: (c, h) => { out.c = c; out.h = h; }, end: b => { out.b = b; } };
  assert.equal(ix.handle({ method: "GET" }, res, "/" + ix.KEY + ".txt"), true);
  assert.equal(out.c, 200); assert.equal(out.b, ix.KEY);
  assert.equal(ix.handle({ method: "GET" }, res, "/other.txt"), false);
});
test("submit posts host, key and urls", async () => {
  let sent; const r = await ix.submit(["https://verius.uz/", "https://verius.uz/"], async (u, o) => { sent = { u, b: JSON.parse(o.body) }; return { status: 202 }; });
  assert.equal(r.ok, true); assert.equal(r.sent, 1);
  assert.equal(sent.u, "https://api.indexnow.org/indexnow");
  assert.equal(sent.b.host, "verius.uz"); assert.equal(sent.b.key, ix.KEY);
});
test("sitemap pages are found", () => {
  const urls = ix.locs(require("../sitemap")("/sitemap-pages.xml"));
  assert.ok(urls.length > 5 && urls.every(u => u.startsWith("https://verius.uz/")));
});
