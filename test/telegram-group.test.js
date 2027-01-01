"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../telegram-group");
const BOT = "verius_uz_bot";

const m = (text, extra = {}) => ({ message_id: 10, chat: { id: -100123, type: "supergroup", title: "Mahalla" }, from: { id: 5, is_bot: false, language_code: "uz" }, text, ...extra });

function ctx(answer = "Aliment Oila kodeksining 99-moddasiga ko‘ra daromadning to‘rtdan bir qismi miqdorida undiriladi.") {
  const sent = [], calls = [];
  return {
    sent, calls,
    c: {
      tg: () => Promise.resolve({ ok: true }), bot: BOT,
      send: (chatId, text, extra = {}) => { sent.push({ chatId, text, extra }); return Promise.resolve(); },
      deps: {
        callAI: (q, lang, _s, opts) => { calls.push({ q, lang, opts }); return typeof answer === "function" ? answer() : Promise.resolve(answer); },
        splitNotices: raw => ({ body: raw, notices: [] }), toChatHtml: a => a, renderLegalAnswer: a => a, errorCode: () => "error"
      },
      toTelegramHtml: h => h, escHtml: s => String(s)
    }
  };
}

test("the bot stays silent unless it is called", async () => {
  G._reset();
  const { sent, calls, c } = ctx();
  for (const t of ["Salom hammaga", "aliment qancha bo‘ladi?", "/savol@other_bot aliment", "bugun havo yaxshi"]) await G.handle(m(t), c);
  assert.equal(sent.length, 0);
  assert.equal(calls.length, 0);
});

test("/savol, @mention and a reply to the bot all get a short answer as a reply, with buttons", async () => {
  G._reset();
  const { sent, calls, c } = ctx();
  await G.handle(m("/savol aliment qancha bo‘ladi?"), c);
  await G.handle(m(`@${BOT} ishdan bo‘shatishdi, nima qilay?`, { from: { id: 6, is_bot: false } }), c);
  await G.handle(m("kartamdan pul yechildi", { from: { id: 7, is_bot: false }, reply_to_message: { message_id: 3, from: { id: 1, is_bot: true, username: BOT }, text: "…" } }), c);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].q, "aliment qancha bo‘ladi?");
  assert.equal(calls[1].q, "ishdan bo‘shatishdi, nima qilay?");
  assert.deepEqual(calls[0].opts.history, [], "no group history is kept");
  for (const s of sent) {
    assert.equal(s.extra.reply_to_message_id, 10);
    const urls = s.extra.reply_markup.inline_keyboard.flat().map(b => b.url);
    assert.ok(urls.includes(`https://t.me/${BOT}?start=grp`));
    assert.ok(urls.includes(`https://t.me/${BOT}?startgroup=verius`));
    assert.match(s.text, /advokat maslahati emas/);
  }
});

test("/savol written as a reply to someone else's message answers that message", async () => {
  G._reset();
  const { calls, c } = ctx();
  await G.handle(m("/savol", { reply_to_message: { message_id: 4, from: { id: 9, is_bot: false }, text: "Qo‘shnim qarzini qaytarmayapti, nima qilsam bo‘ladi?" } }), c);
  assert.equal(calls[0].q, "Qo‘shnim qarzini qaytarmayapti, nima qilsam bo‘ladi?");
});

test("being added to a group, /yordam and an empty /savol show how to use it", async () => {
  G._reset();
  const { sent, calls, c } = ctx();
  await G.handle(m(undefined, { new_chat_members: [{ id: 1, is_bot: true, username: BOT }] }), c);
  await G.handle(m("/yordam"), c);
  await G.handle(m("/savol"), c);
  assert.equal(calls.length, 0);
  assert.equal(sent.length, 3);
  for (const s of sent) assert.match(s.text, /guruhdagi huquqshunos/);
});

test("personal data is masked before it reaches the AI", async () => {
  G._reset();
  const { calls, c } = ctx();
  await G.handle(m("/savol kartam 8600 1234 5678 9012 dan pul yechildi, pasportim AA1234567"), c);
  assert.equal(calls.length, 1);
  assert.doesNotMatch(calls[0].q, /8600 1234 5678 9012/);
  assert.doesNotMatch(calls[0].q, /AA1234567/);
});

test("limits: one person is quietly rate-limited; the group quota is announced", async () => {
  G._reset();
  const now = 1_000_000;
  assert.equal(G.allow(-1, 1, now), null);
  assert.equal(G.allow(-1, 1, now + 1), null);
  assert.equal(G.allow(-1, 1, now + 2), null);
  assert.equal(G.allow(-1, 1, now + 3), "user");
  G._reset();
  let r = null;
  for (let i = 0; i < G.LIMITS.groupHour; i++) r = G.allow(-2, 100 + i, now + i);
  assert.equal(r, null);
  assert.equal(G.allow(-2, 999, now + 100), "group");
  assert.equal(G.allow(-2, 999, now + 3601_000), null, "hourly quota resets");
});

test("answers are kept short and the language follows the question", () => {
  const long = "Birinchi gap. ".repeat(200);
  const s = G.shorten(long, 300);
  assert.ok(s.length <= 305 && s.endsWith("…"));
  assert.equal(G.guessLang("Сколько будут алименты?"), "ru");
  assert.equal(G.guessLang("Алимент қанча бўлади?"), "uz");
  assert.equal(G.guessLang("aliment qancha bo‘ladi?"), "uz");
});

test("an AI failure gets a polite reply, not silence", async () => {
  G._reset();
  const { sent, c } = ctx(() => Promise.reject(new Error("down")));
  await G.handle(m("/savol aliment"), c);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /javob bera olmadim/);
});
