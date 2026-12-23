"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const help = require("../advokat-citizen-help");
const home = require("../advokat-home");

test("citizen helper is injected only on configured pages, in each language", () => {
  for (const lang of ["uz", "ru", "en"]) {
    for (const path of Object.keys(help.PAGES)) {
      const out = help.script(lang, path);
      assert.match(out, /data-ap-cit-help/);
      assert.doesNotThrow(() => new Function(out.match(/<script data-ap-cit-help>([\s\S]*)<\/script>/)[1]));
    }
  }
  assert.equal(help.script("uz", "/advokat-pro/cases"), "");
});

test("citizen home lists situation cards linking to the court path roles", () => {
  const html = home("uz");
  assert.match(html, /class="citHome"/);
  for (const role of ["plaintiff", "defendant", "admin", "victim"]) assert.ok(html.includes("/advokat-pro/sud-yoli?lang=uz&role=" + role));
  assert.ok(html.includes("/advokat-pro/sud-yoli?lang=uz#cpDate"));
  assert.match(home("ru"), /Какая у вас проблема\?/);
  assert.match(home("en"), /What is your problem\?/);
});
