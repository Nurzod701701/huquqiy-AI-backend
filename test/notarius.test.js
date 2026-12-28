"use strict";
const test = require("node:test");
const assert = require("node:assert");
const docs = require("../everyday-docs");
const { GROUPS, heirShares } = require("../notarius-data");
const lb = require("../law-base");

test("notary guide: every card has documents, a fee and a rule that exists in the law base", () => {
  let n = 0;
  for (const g of GROUPS) for (const it of g.items) {
    n++;
    assert.ok(it.docs.length && it.fee[0] && it.fee[1] && it.what[0] && it.what[1], it.id);
    for (const [law, art] of it.law) assert.ok(lb.article(law, art), `${it.id}: ${law} ${art}`);
  }
  assert.ok(n >= 20);
  const car = GROUPS.flatMap(g => g.items).find(i => i.id === "avto");
  assert.match(car.fee[0], /^1 320 000 so‘m/, "3 BHM for a car (State Duty Law annex 4 o)");
});

test("notary page renders in three languages with working scripts", () => {
  const p = require("../notarius-page");
  for (const l of ["uz", "ru", "en"]) {
    const h = p.page(l);
    assert.ok(!/undefined/.test(h), l);
    assert.ok(h.includes('id="fee"') && h.includes('id="heirs"') && (h.match(/<details class="nc"/g) || []).length >= 20);
    new Function(h.slice(h.lastIndexOf("<script>") + 8, h.lastIndexOf("</script>")));
  }
  assert.ok(p.page("uz").includes(String.raw`/\B(?=(\d{3})+(?!\d))/g`));
});

test("inheritance by law: first order shares equally, second order only without the first", () => {
  assert.deepEqual(heirShares({ spouse: true, children: 2, parents: 1 }), { order: 1, count: 4, share: 0.25 });
  assert.deepEqual(heirShares({ siblings: 2, grandparents: 1 }), { order: 2, count: 3, share: 1 / 3 });
  assert.equal(heirShares({ children: 1, siblings: 3 }).order, 1);
});

test("inheritance documents: certificate application and irrevocable renunciation", () => {
  const a = docs.documentText("meros-guvohnoma-ariza", { notary: "Mirzo Ulug‘bek tumani notariusi", heir_name: "A", deceased: "B", death_date: "2026-07-10", last_address: "Toshkent", relation: "parent", property: "uy" });
  assert.match(a, /qonun bo‘yicha merosxo‘rman/);
  assert.match(a, /1146-moddasiga/);
  const r = docs.documentText("merosdan-voz-kechish", { notary: "X", heir_name: "A", deceased: "B", in_favor: "onam C" }, "ru");
  assert.match(r, /в пользу онам C|в пользу onam C/);
  assert.match(r, /не может быть впоследствии отменён/);
});

test("detailed notary guides: steps, sources of documents and FAQ with real articles", () => {
  const p = require("../notarius-page"), { G } = require("../notarius-guides");
  const ids = p.guideIds();
  assert.ok(ids.length >= 20 && ids.includes("merosg"));
  assert.ok(G.merosg.faq.length >= 10 && G.merosg.docs.length >= 8);
  for (const id of ids) for (const f of G[id].faq) for (const [law, art] of f[2]) assert.ok(lb.article(law, art), `${id}: ${law} ${art}`);
  const h = p.guidePage("merosg", "uz");
  assert.ok(h.includes('"@type":"FAQPage"') && !/undefined/.test(h));
  assert.match(h, /Qadamma-qadam/);
  assert.equal(p.guidePage("nope", "uz"), null);
  assert.equal(p.guidePage("ijro", "uz"), null, "the writ topic has its own helper");
  assert.ok(!/undefined/.test(p.guidePage("uy", "ru")));
});

test("notary guides in Russian mirror the Uzbek ones; summaries, examples and checklists work", () => {
  const { G } = require("../notarius-guides"), { R } = require("../notarius-guides-ru"), X = require("../notarius-extras"), p = require("../notarius-page");
  for (const id of p.guideIds()) {
    assert.ok(R[id], "ru " + id);
    assert.equal(R[id].steps.length, G[id].steps.length, id + " steps");
    assert.equal(R[id].docs.length, G[id].docs.length, id + " docs");
    assert.equal(R[id].faq.length, G[id].faq.length, id + " faq");
    assert.ok(X.SHORT[id], "short " + id);
  }
  const ru = p.guidePage("merosg", "ru");
  assert.match(ru, /Пошагово/); assert.match(ru, /Мой список документов/); assert.ok(!/undefined/.test(ru));
  assert.equal(X.wizFee("merosg", { prop: ["home", "car", "bank"] }), 440000);
  assert.equal(X.wizFee("uy", { place: "small", flags: ["rel"] }), 110000);
  assert.equal(X.wizFee("avto", { kind: "car", flags: ["credit"] }), 132000);
});
