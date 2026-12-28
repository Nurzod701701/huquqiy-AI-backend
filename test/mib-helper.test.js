"use strict";
const test = require("node:test");
const assert = require("node:assert");
const mib = require("../mib-helper");
const docs = require("../everyday-docs");
const base = { to: "MIB boshqarmasi boshlig‘i", court: "Chilonzor tumanlararo ma’muriy sudi", claimant_name: "A", claimant_address: "Toshkent", role: "debtor", office: "Chilonzor tuman bo‘limi", known: "2026-12-20", facts: "Ko‘p ushlanyapti", date: "2026-12-28" };

test("enforcement helper renders in three languages with the 10-day calculator", () => {
  for (const lang of ["uz", "ru", "en"]) {
    const html = mib.page(lang);
    assert.match(html, /id="dKnown" type="date"/);
    assert.ok(html.includes("(\\d{4})-(\\d{2})-(\\d{2})"), "date regex keeps its backslashes");
    assert.match(html, /\/hujjatlar\/mib-shikoyat/);
    assert.match(html, /\/hujjatlar\/mib-sud-ariza/);
    assert.doesNotMatch(html, /undefined/);
  }
});

test("every plan links the exact article of the Enforcement Law", () => {
  const { C } = mib.data("uz");
  assert.match(JSON.stringify(C.inaction), /qonunlar\/ijro\/30/);
  assert.match(JSON.stringify(C.deduction), /qonunlar\/ijro\/66/);
  assert.match(JSON.stringify(C.seizure), /qonunlar\/ijro\/52/);
  assert.match(JSON.stringify(C.travel), /qonunlar\/ijro\/42-1/);
});

test("complaint and court application cite the right rules for each problem", () => {
  for (const [p, re] of [["inaction", /30-moddasiga/], ["deduction", /yetmish foizidan/], ["seizure", /yagona uy-joy/], ["decision", /86-moddasiga/], ["travel", /42¹-moddasiga/]]) {
    const c = docs.documentText("mib-shikoyat", { ...base, problem: p });
    assert.match(c, re); assert.match(c, /86¹-moddasiga/); assert.match(c, /o‘n kun ichida/);
    const s = docs.documentText("mib-sud-ariza", { ...base, problem: p });
    assert.match(s, /ma’muriy sudga shikoyat qilishi mumkin/); assert.match(s, /Javobgar zimmasiga/);
    const r = docs.documentText("mib-sud-ariza", { ...base, problem: p }, "ru");
    assert.match(r, /^1\. Признать незаконн/m); assert.doesNotMatch(r, /незаконным действия/);
  }
});

test("travel restriction application cites art. 42¹ and asks for a decision", () => {
  const t = docs.documentText("mib-chiqish-cheklash", { office: "Yunusobod tuman bo‘limi", claimant_name: "A", claimant_address: "Toshkent", debtor_name: "B", basis: "sud buyrug‘i", debt: "aliment", date: "2026-12-28" });
  assert.match(t, /^Yunusobod tuman bo‘limiga$/m);
  assert.match(t, /42¹-moddasiga/);
  assert.match(t, /chiqishini vaqtincha cheklash to‘g‘risida qaror chiqarib/);
  assert.match(docs.documentText("mib-chiqish-cheklash", { debtor_name: "B" }, "ru"), /ограничении выезда/);
});

test("AI answers about enforcement and alimony point to the helpers", () => {
  const { nextSteps } = require("../ai-chat");
  assert.equal(nextSteps("MIB ijrochisi ish haqimdan ko‘p ushlayapti", "Ijro etish to‘g‘risidagi qonun bo‘yicha shikoyat qiling", "uz")[0].href, "/mib?lang=uz");
  assert.equal(nextSteps("Не платят алименты", "Подайте заявление в суд", "ru")[0].href, "/aliment?lang=ru");
});

test("document forms read helper answers from session storage, not from the URL", () => {
  const html = require("../everyday-docs-page").docPage("mib-shikoyat", "uz");
  assert.match(html, /sessionStorage\.getItem\(k\)/);
  assert.match(html, /verius-prefill:mib-shikoyat/);
  assert.match(mib.page("uz"), /id="ded"/);
});
