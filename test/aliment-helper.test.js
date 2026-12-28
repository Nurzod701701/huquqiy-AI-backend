"use strict";
const test = require("node:test");
const assert = require("node:assert");
const helper = require("../aliment-helper");
const docs = require("../everyday-docs");

test("child support helper renders in uz, ru and en with the wizard and the debt calculator", () => {
  for (const lang of ["uz", "ru", "en"]) {
    const html = helper.page(lang);
    assert.match(html, new RegExp(`<html lang="${lang}"`));
    assert.match(html, /id="wiz"/);
    assert.match(html, /id="cSince" type="month"/);
    assert.match(html, /\/hujjatlar\/aliment-sud-ariza/);
    assert.match(html, /\/hujjatlar\/aliment-mib-ariza/);
    assert.doesNotMatch(html, /undefined/);
  }
});

test("minimum per child follows the shared base amount (26.5%)", () => {
  const { MHTEKM } = require("../legal-calculator-rules");
  assert.equal(helper.MIN_PER_CHILD, Math.round(MHTEKM.amount * 0.265));
});

test("plans cite the right articles", () => {
  const p = helper.plans("uz");
  assert.match(JSON.stringify(p.court), /99-modda/);
  assert.match(JSON.stringify(p.court), /FPK, 171-modda/);
  assert.match(JSON.stringify(p.penalty), /142-modda/);
  assert.match(JSON.stringify(p.crime), /122-modda/);
});

test("court application for child support: share by number of children, no state duty, numbered attachments", () => {
  assert.ok(docs.DOCS["aliment-sud-ariza"]);
  const base = { court: "Chilonzor sudi", claimant_name: "A", claimant_address: "Toshkent", debtor_name: "B", debtor_address: "Toshkent", children: "Ali", date: "2026-12-28" };
  assert.match(docs.documentText("aliment-sud-ariza", { ...base, count: "1", marriage: "divorced" }), /to‘rtdan bir \(1\/4\)/);
  assert.match(docs.documentText("aliment-sud-ariza", { ...base, count: "2", marriage: "married" }), /uchdan bir \(1\/3\)/);
  const none = docs.documentText("aliment-sud-ariza", { ...base, count: "3", marriage: "none" });
  assert.match(none, /yarmi \(1\/2\)/);
  assert.match(none, /davlat boji to‘lashdan ozod/);
  assert.match(none, /3\. Pasportim/);
  assert.doesNotMatch(none, /—\s*$/m);
  assert.match(docs.documentText("aliment-sud-ariza", { ...base, count: "1", marriage: "divorced" }, "ru"), /судебного приказа/);
});
