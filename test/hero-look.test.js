"use strict";
const test = require("node:test"), assert = require("node:assert");
const hero = require("../hero-look");
const page = '<html lang="uz"><head></head><body><header><nav><h1>Menu</h1></nav></header><main><h1>Title</h1><p>Lead</p></main></body></html>';
test("label goes before the first page title, not into the navigation", () => {
  const out = hero.apply(page, "/sos?lang=ru");
  assert.ok(out.includes('<main><p class="vtag">Срочная помощь</p><h1>Title</h1>'));
  assert.ok(out.includes('id="verius-hero-look"'));
  assert.equal(hero.apply(out, "/sos?lang=ru"), out, "applied once");
});
test("private, law and unknown pages are left alone", () => {
  for (const u of ["/account?lang=uz", "/admin", "/qonunlar/mehnat?lang=uz", "/", "/kelishuv/x/abc", "/tg"]) assert.equal(hero.apply(page, u), page, u);
});
test("every label exists in three languages", () => {
  for (const [p, t] of hero.TAGS) for (const l of ["uz", "ru", "en"]) assert.ok(t[l] && t[l].length > 3, p + " " + l);
});
