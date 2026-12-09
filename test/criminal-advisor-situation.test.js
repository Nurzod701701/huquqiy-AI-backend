"use strict";
// Regression: the criminal advisor told people their written situation was
// "not sent and does not affect the answer", and its main button ignored the
// text, so the AI panel answered "fill in the fields first".
const test = require("node:test"), assert = require("node:assert/strict");
const { scenarioAdvisorPage } = require("../criminal-scenario-advisor");
const ai = require("../ai-assist");

for (const lang of ["uz", "ru", "en"]) {
  test("advisor invites the situation and starts the AI answer from the main button (" + lang + ")", () => {
    const html = ai.inject(scenarioAdvisorPage(lang, "citizen"), "/criminal/advisor", lang);
    assert.doesNotMatch(html, /serverga yuborilmaydi va javobga ta’sir qilmaydi|не отправляется на сервер и не меняет|not submitted and do not influence/);
    assert.match(html, /id="caseHint"/);
    assert.match(html, /\.vai-run'\);\s*if\(run&&run\.style\.display!=="none"&&!run\.disabled\)\{hint\.textContent=data\.ui\.ai;run\.click\(\)/);
    assert.match(html, /id="vai-criminal-advisor"/, "AI panel present on the citizen page");
  });
}

test("advocate advisor gets the same flow", () => {
  const html = ai.inject(scenarioAdvisorPage("uz", "advocate"), "/advokat-pro/criminal/advisor", "uz");
  assert.match(html, /id="vai-criminal-advisor-pro"/);
  assert.match(html, /Vaziyatingizni yozing/);
});
