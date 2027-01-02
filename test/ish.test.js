"use strict";
const test = require("node:test");
const assert = require("node:assert");
const data = require("../ish-data");
const page = require("../ish-page");
const bot = require("../telegram-ish");
const watch = require("../data/lexuz-watch.json");

test("ish: every outcome leads to a real stage and wait stages have one exit", () => {
  for (const t of data.TYPES) {
    const c = data.CASES[t];
    assert.ok(data.stage(t, c.start), t + " start");
    for (const s of c.stages) {
      for (const o of s.outcomes || []) assert.ok(data.stage(t, o.next), t + ":" + s.id + " -> " + o.next);
      if (s.wait) assert.equal(s.outcomes.length, 1, t + ":" + s.id + " wait stage must have one exit");
      if (!s.final) assert.ok((s.outcomes || []).length, t + ":" + s.id + " has a way forward");
      assert.ok(Buffer.byteLength("isr:" + t + ":" + s.id) <= 64);
    }
  }
});

test("ish: cited articles are watched on LexUZ and documents exist", () => {
  const docs = require("../everyday-docs").DOCS;
  for (const t of data.TYPES) for (const s of data.CASES[t].stages) {
    for (const r of s.law || []) if (r[0] !== "ext") assert.ok(watch.laws[r[0]] && (watch.laws[r[0]].articles || watch.laws[r[0]])[r[1]], r.join(" ") + " not in lexuz-watch");
    for (const d of s.docs || []) assert.ok(docs[d], d);
  }
  for (const t of data.TYPES) for (const slug of Object.keys(data.CASES[t].prefill || {})) {
    const names = docs[slug].fields.map(f => f.name);
    for (const k of Object.keys(data.CASES[t].prefill[slug])) assert.ok(names.includes(k), slug + "." + k);
  }
});

test("ish: due dates add days and calendar months", () => {
  assert.equal(new Date(data.dueFrom("2027-01-02", { days: 15 })).toISOString().slice(0, 10), "2027-01-17");
  assert.equal(new Date(data.dueFrom("2026-11-30", { months: 3 })).toISOString().slice(0, 10), "2027-02-28");
  assert.equal(data.dueFrom("bad", { days: 1 }), null);
});

test("ish page: three languages, no personal data in links, folder kept in the browser", () => {
  for (const lang of ["uz", "ru", "en"]) {
    const h = page.page(lang);
    assert.match(h, /localStorage/);
    assert.match(h, /verius-prefill:/);
    assert.match(h, /start=ish_/);
    assert.ok(h.includes('data-open="karta"') && h.includes('data-open="qarz"') && h.includes('data-open="ish"'));
    const js = h.match(/<script>([\s\S]*?)<\/script>/)[1];
    assert.doesNotThrow(() => new Function(js));
  }
});

test("ish bot: filing today saves the reply deadline and the reminder continues the case", async () => {
  const R = require("../telegram-reminders");
  const out = [], send = async (c, t, o) => out.push({ t, o });
  const now = Date.UTC(2027, 0, 2, 10);
  await bot.callback(777, "uz", "isr:karta:k2", send, now);
  const list = await R.store.list(777);
  assert.equal(list.length, 1);
  assert.equal(list[0].ruleId, "ish:karta:k3");
  assert.match(out[0].t, /17\.01\.2027/);
  const sent = [];
  await R.tick(async (c, t, o) => sent.push({ t, o }), Date.UTC(2027, 0, 14, 4, 5));
  assert.equal(sent.length, 1);
  assert.match(sent[0].t, /3 kun qoldi/);
  assert.equal(sent[0].o.reply_markup.inline_keyboard[0][0].callback_data, "ish:karta:k3");
  assert.equal(bot.startArg("ish_karta_k9_20270101"), null);
  assert.deepEqual(bot.startArg("ish_qarz_q3_20270205_ru").lang, "ru");
  for (const t of data.TYPES) for (const s of data.CASES[t].stages) for (const row of bot.card(t, s.id, "uz").kb) for (const b of row) if (b.callback_data) assert.ok(Buffer.byteLength(b.callback_data) <= 64);
});
