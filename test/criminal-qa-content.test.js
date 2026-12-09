"use strict";
// Detailed criminal Q&A: every answer has steps, facts and LexUZ links, and
// every article it cites in the text is among its links.
const test = require("node:test"), assert = require("node:assert/strict");
const qa = require("../criminal-qa-content");
const { criminalQuestionsPage } = require("../criminal-questions");

test("every detailed answer has a summary, steps, facts and valid references", () => {
  for (const lang of ["uz", "ru", "en"]) for (const role of ["citizen", "advocate"]) {
    const list = qa.CONTENT[lang][role];
    if (!list) continue;
    assert.equal(list.length, 8, lang + " " + role);
    for (const item of list) {
      assert.ok(item.q && item.s.length > 80, item.q);
      assert.ok(item.steps.length >= 4, item.q + " steps");
      assert.ok(item.know.length >= 1, item.q + " facts");
      for (const k of item.refs) assert.ok(qa.ARTICLES[k], item.q + " unknown ref " + k);
      assert.match(qa.articleUrl(item.refs[0]), /^https:\/\/lex\.uz\/docs\/-(111460|111453|97664)/);
    }
  }
});

test("every answer links each JPK/JK article it cites", () => {
  for (const lang of ["uz"]) for (const role of ["citizen", "advocate"]) for (const item of qa.CONTENT[lang][role]) {
    const text = [item.s, ...item.steps, ...item.know].join(" ");
    const linked = new Set(item.refs.map(k => qa.ARTICLES[k].code + " " + qa.ARTICLES[k].n));
    for (const m of text.matchAll(/\b(JPK|JK) (\d+[¹⁴]?)((?:[,–] ?\d+[¹⁴]?)*)/g)) {
      const nums = [m[2], ...(m[3].match(/\d+[¹⁴]?/g) || [])];
      for (const n of nums) assert.ok(linked.has(m[1] + " " + n), role + " / " + item.q + ": " + m[1] + " " + n + " not linked");
    }
  }
});

test("key verified numbers are stated", () => {
  const all = JSON.stringify(qa.CONTENT.uz);
  for (const fact of ["48 soatdan oshmaydi", "24 soatdan kechiktirmay", "12 soat ichida", "10 sutkadan kechiktirmay", "72 soat ichida", "2 sutka ichida", "10 sutka ichida beriladi"]) assert.ok(all.includes(fact), fact);
});

test("pages render the detailed answers; RU/EN advocate keep the short checklist", () => {
  const uz = criminalQuestionsPage("uz", "citizen");
  assert.match(uz, /Nima qilish kerak/);
  assert.match(uz, /lex\.uz\/docs\/-111460#:~:text=221-modda\./);
  assert.match(criminalQuestionsPage("ru", "citizen"), /Что делать/);
  assert.match(criminalQuestionsPage("ru", "advocate"), /Установлен ли процессуальный статус/);
});
