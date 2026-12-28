"use strict";
const test = require("node:test");
const assert = require("node:assert");
const docs = require("../everyday-docs");
const h = require("../ijro-xati-helper");

test("notary writ helper: object when the debt is wrong, settle when it is right", () => {
  assert.deepEqual(h.planKeys("paid"), ["find", "deadline", "object", "mib", "after", "late"]);
  assert.deepEqual(h.planKeys("correct"), ["pay", "plan", "limit", "honest"]);
  assert.deepEqual(h.planKeys("unknown"), ["check", "find", "deadline", "honest"]);
  const p = h.page("uz");
  assert.ok(!/undefined/.test(p) && p.includes("440 000 000") && p.includes("132 000"));
  assert.ok(p.includes(String.raw`/^(\d{4})-(\d{2})-(\d{2})$/`), "date regex survives the template literal");
  for (const l of ["ru", "en"]) assert.ok(!/undefined/.test(h.page(l)));
});

test("objection to a notary writ cites the regulation and asks to cancel and notify the bureau", () => {
  const t = docs.documentText("ijro-xatiga-etiroz", { notary: "Chilonzor tumani xususiy amaliyot bilan shug‘ullanuvchi notarius A.Karimov", debtor_name: "R", creditor: "Hududgaztaminot", debt_kind: "utility", amount: "1240000", known: "2026-12-24", reason: "paid", facts: "to‘langan" });
  assert.match(t, /^Chilonzor tumani xususiy amaliyot bilan shug‘ullanuvchi notarius A\.Karimovga$/m);
  assert.match(t, /kommunal xizmatlar uchun qarz sifatida 1 240 000 so‘m/);
  assert.match(t, /3757.*41-bandiga/);
  assert.match(t, /Majburiy ijro byurosiga yuborishingizni/);
  assert.match(docs.documentText("ijro-xatiga-etiroz", { reason: "old", facts: "x" }, "ru"), /не более трёх лет/);
});

test("incoming documents recognise a notary writ and route it to the objection", () => {
  const inc = require("../incoming-docs");
  assert.equal(inc.TEMPLATE.notary_writ, "ijro-xatiga-etiroz");
  assert.equal(inc.action({ type: "notary_writ" }, "uz").ref[0], "notariat");
  assert.equal(inc.prefill({ type: "notary_writ", court: "Notarius A.Karimov", from: "Hududgaztaminot", amount: "1240000", personName: "R", demands: [] }).values.creditor, "Hududgaztaminot");
  const { nextSteps } = require("../ai-chat");
  assert.equal(nextSteps("Menga notariusdan ijro xati keldi, gaz uchun", "Notariat to‘g‘risidagi qonun bo‘yicha 10 kun ichida e’tiroz bering", "uz")[0].href, "/ijro-xati?lang=uz");
});
