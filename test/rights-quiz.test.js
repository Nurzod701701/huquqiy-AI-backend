"use strict";
const test = require("node:test"), assert = require("node:assert");
const quiz = require("../rights-quiz");
test("every question has 3 options, a valid answer and all three languages", () => {
  assert.ok(quiz.QUESTIONS.length >= quiz.ROUND);
  for (const [q, opts, ok, why, law, tool] of quiz.QUESTIONS) {
    for (const v of [q, why, tool[1], ...opts]) { assert.equal(v.length, 3); v.forEach(s => assert.ok(s && s.length > 1)); }
    assert.equal(opts.length, 3); assert.ok(ok >= 0 && ok < 3);
    assert.ok(tool[0].startsWith("/"));
    if (law) assert.match(law[1], /^\d+(-\d+)?$/);
  }
});
test("answers agree with the rules used elsewhere", () => {
  const d = require("../deadline-rules").RULES, by = id => d.find(r => r.id === id);
  assert.equal(by("crim-detention").amount, 48);
  assert.equal(by("lab-reinstatement").amount, 3);
  assert.equal(by("lab-other").amount, 6);
  assert.equal(by("gen-limitation").amount, 3);
  assert.equal(by("adm-complaint").amount, 10);
  assert.equal(by("civ-order-objection").amount, 10);
  assert.equal(by("civ-appeal").amount, 1);
  assert.equal(require("../court-fee-rules").calculateCourtFee({ claim: "labor" }).fee, 0);
  assert.equal(require("../court-fee-rules").calculateCourtFee({ claim: "alimony" }).fee, 0);
});
test("page renders in three languages without raw markup in data", () => {
  for (const l of ["uz", "ru", "en"]) {
    const h = quiz.page(l);
    assert.match(h, /<html lang="/); assert.ok(h.includes('id="qStart"'));
    assert.ok(!/<\/script>[\s\S]*<\/script>[\s\S]*<\/script>/.test(h.split("<script>")[1] || "") );
  }
  assert.ok(quiz.page("ru").includes("Знай свои права"));
});
