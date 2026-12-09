"use strict";
// Regression: correctSpelling is sent to the browser with Function#toString and
// used the module-level TOKEN regex, which was not defined in the page, so every
// keystroke threw "TOKEN is not defined" and the spelling helper never ran.
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm");
const { criminalDraftPage } = require("../advokat-criminal-draft-page");

test("criminal draft page script defines everything correctSpelling needs", () => {
  const html = criminalDraftPage("uz");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const main = scripts.find(s => s.includes("const correctSpelling="));
  assert.ok(main, "draft script present");
  const head = main.slice(main.indexOf("const draftDocument="), main.indexOf("let latest=null;"));
  const ctx = {};
  vm.runInNewContext(head + ";this.r=correctSpelling('Dalilni maqbul emas deb topishni sorayman, togrisida');", ctx);
  assert.equal(ctx.r.changed, true);
  assert.match(ctx.r.text, /so‘rayman/);
  assert.match(ctx.r.text, /to‘g‘risida/);
});
