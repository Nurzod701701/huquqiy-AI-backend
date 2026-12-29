"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { page } = require("../onlayn-page");
const { PROBLEMS, SIGNS } = require("../onlayn-data");
const lb = require("../law-base");
const docs = require("../everyday-docs");

test("/onlayn renders in uz, ru and en with the emergency box, every problem and both calculators", () => {
  for (const lang of ["uz", "ru", "en"]) {
    const h = page(lang);
    assert.match(h, /<html lang="(uz|ru|en)"/);
    assert.match(h, /href="tel:102"/);
    for (const p of PROBLEMS) assert.ok(h.includes(`id="${p.id}"`), lang + " " + p.id);
    assert.ok(h.includes('id="calc-bank"') && h.includes('id="calc-penalty"'));
    assert.ok(h.includes('"@type":"FAQPage"'));
    assert.equal((h.match(/<h1/g) || []).length, 1);
    assert.doesNotMatch(h, /undefined/);
  }
});

test("every problem has steps, rights, deadlines, places and existing documents in both languages", () => {
  assert.equal(PROBLEMS.length, 6);
  for (const p of PROBLEMS) {
    assert.ok(p.now.length >= 3 && p.rights.length >= 2 && p.time.length >= 1 && p.where.length >= 2 && p.faq.length >= 1, p.id);
    for (const pair of [...p.now, ...p.where, p.lead, ...p.rights.map(r => r[0])]) assert.ok(pair[0] && pair[1], p.id);
    for (const d of p.docs) assert.ok(docs.DOCS[d], "doc exists: " + d);
  }
  assert.ok(SIGNS.length >= 6);
});

test("every cited article exists in the law base (external refs point to lex.uz)", () => {
  for (const p of PROBLEMS) for (const [, refs] of p.rights) for (const r of refs) {
    if (r[0] === "ext") { assert.match(r[1], /^https:\/\/lex\.uz\//); continue; }
    const a = lb.article(r[0], r[1]);
    assert.ok(a && a.body, r.join(":"));
  }
});

test("bank claim and personal-data demand build complete letters in uz and ru", () => {
  const x = { bank: "Bank", holder_name: "Ali Valiyev", holder_address: "Toshkent", holder_phone: "+998900000000", card_last4: "1234", noticed: "2026-12-28", ops: "28.12.2026 21:31 — 1 500 000 so‘m", total: "1500000", how: "unknown", place: "Toshkent", date: "2026-12-29",
    to: "Kanal administratori", where: "t.me/x/1", what: "ismim va telefonim", consent: "withdraw", subject_name: "Ali Valiyev", subject_address: "Toshkent" };
  const b = docs.DOCS["bank-ruxsatsiz-operatsiya"], d = docs.DOCS["shaxsiy-malumot-ochirish"];
  const bu = b.build(x, "uz").join("\n"), br = b.build(x, "ru").join("\n");
  assert.match(bu, /ARIZA/); assert.match(bu, /37-moddasiga/); assert.match(bu, /1 500 000/); assert.doesNotMatch(bu, /undefined|null/);
  assert.match(br, /ЗАЯВЛЕНИЕ/); assert.match(br, /статье 37/); assert.doesNotMatch(br, /undefined|null/);
  const du = d.build(x, "uz").join("\n"), dr = d.build(x, "ru").join("\n");
  assert.match(du, /chaqirib olaman/); assert.match(du, /uch ish kunidan/); assert.doesNotMatch(du, /undefined|null/);
  assert.match(dr, /отзываю/); assert.doesNotMatch(dr, /undefined|null/);
  assert.ok(b.fields.find(f => f.name === "card_last4").check === "last4", "never the full card number");
});

test("Telegram: helpers menu opens the online problems and a topic with ready documents", async () => {
  const sent = [];
  const H = require("../telegram-helpers").create({ send: (c, t, o) => { sent.push({ t, o }); return Promise.resolve(); }, esc: s => String(s), siteBase: () => "https://verius.uz", editMarkup: null });
  const s = { lang: "uz" };
  assert.ok(H.isCallback("ol:menu"));
  await H.callback(1, s, "ol:menu");
  assert.match(sent[0].t, /102/);
  assert.equal(sent[0].o.reply_markup.inline_keyboard.length, PROBLEMS.length + 1);
  await H.callback(1, s, "ol:p:karta");
  const last = sent[sent.length - 1];
  assert.match(last.t, /Hozir nima qilasiz/);
  assert.ok(last.o.reply_markup.inline_keyboard.some(r => /^td:\d+$/.test(r[0].callback_data || "")));
  assert.ok(last.o.reply_markup.inline_keyboard.some(r => /\/onlayn\?lang=uz#karta$/.test(r[0].url || "")));
});
