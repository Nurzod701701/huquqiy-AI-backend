"use strict";
// 🔔 deadline reminders and 💬 inline mode in the Telegram bot.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const R = require("../telegram-reminders");
const inline = require("../telegram-inline");

test("reminder schedule: 3 days, 1 day and the last day at 09:00 Tashkent; hourly 24h/3h", () => {
  const due = R.dueMs(2027, 1, 4);
  const at = R.points(due, false).map(p => new Date(p.at + 5 * 3600000).toISOString().slice(0, 16));
  assert.deepEqual(at, ["2027-01-01T09:00", "2027-01-03T09:00", "2027-01-04T09:00"]);
  const h = R.dueMs(2026, 12, 16, 14, 30);
  assert.deepEqual(R.points(h, true).map(p => (h - p.at) / 3600000), [24, 3]);
  assert.ok(Buffer.byteLength(R.buttonData("crim-measure-appeal", 2026, 12, 16, 14, 30)) <= 64);
  assert.equal(R.buttonData("nope", 2026, 1, 1), null);
});

test("inline answers: alimony, court fee, SOS and default cards", () => {
  const T = require("../telegram-bot").T;
  const ctx = { T, fmtMoney: () => n => String(n), site: "https://verius.uz", bot: "verius_uz_bot" };
  const al = inline.build("aliment 6 000 000 2", "uz", ctx);
  assert.equal(al[0].id, "al2");
  assert.match(al[0].input_message_content.message_text, /Aliment/);
  assert.match(inline.build("boj 15000000", "uz", ctx)[0].title, /Davlat boji/);
  assert.equal(inline.build("ushlandi", "uz", ctx)[0].id, "sos");
  const def = inline.build("", "ru", ctx).map(r => r.id);
  assert.deepEqual(def, ["sos", "online", "docs", "decision", "hint"]);
  assert.deepEqual(inline.build("karta", "uz", ctx).map(r => r.id), ["online"], "card theft card");
  for (const r of def.length ? inline.build("", "uz", ctx) : []) assert.match(r.reply_markup.inline_keyboard[0][0].url, /t\.me\/verius_uz_bot/);
});

test("bot: save a reminder from the deadline calculator, receive it, list and delete; inline query answered", { timeout: 90000 }, async () => {
  const TOKEN = "555777222:" + "G".repeat(35);
  const sent = [];
  const tgMock = http.createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const raw = Buffer.concat(chunks);
      sent.push({ method: req.url.split("/").pop(), body: /json/.test(req.headers["content-type"] || "") ? JSON.parse(raw.toString() || "{}") : {} });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  const port = 28000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN, REMINDER_TICK_MS: "300",
    TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz", GEMINI_API_KEY: "k", ACCOUNT_DATA_FILE: "/tmp/verius-rem-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = require("../telegram-bot").webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = text => post({ message: { message_id: uid, chat: { id: 933, type: "private" }, from: { id: 933 }, text } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 933 }, data, message: { message_id: 3, chat: { id: 933, type: "private" } } } });
  const waitFor = async (pred, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(80); } return null; };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    const hook = await waitFor(x => x.method === "setWebhook");
    assert.ok(hook.body.allowed_updates.includes("inline_query"));

    // inline works without registration
    sent.length = 0;
    await post({ inline_query: { id: "iq1", from: { id: 5, language_code: "ru" }, query: "aliment 6000000 2", offset: "" } });
    const ans = await waitFor(x => x.method === "answerInlineQuery");
    assert.equal(ans.body.inline_query_id, "iq1");
    assert.equal(ans.body.results[0].id, "al2");
    assert.match(ans.body.results[0].title, /^💰 Aliment:/, "Uzbek by default even with a Russian Telegram app");
    assert.equal(ans.body.is_personal, true, "answers follow each user's language");

    await msg("/start"); await waitFor(x => /Assalomu/.test(x.body.text || ""));
    await cb("ok"); await waitFor(x => /Ismingiz/.test(x.body.text || ""));
    await msg("Aziz Karimov"); await waitFor(x => /username/.test(x.body.text || ""));
    await cb("rg:u_skip"); await waitFor(x => /Yoshingiz/.test(x.body.text || ""));
    await msg("30"); await waitFor(x => /Ro‘yxatdan o‘tdingiz/.test(x.body.text || ""));

    // hour-based deadline ending in ~2 hours -> the "3 hours left" reminder is due at once
    sent.length = 0;
    await cb("dr:crim-measure-appeal");
    await waitFor(x => /SS:DD/.test(x.body.text || ""));
    const start = new Date(Date.now() - 70 * 3600000 + 5 * 3600000), p = n => String(n).padStart(2, "0");
    sent.length = 0;
    await msg(`${p(start.getUTCDate())}.${p(start.getUTCMonth() + 1)}.${start.getUTCFullYear()} ${p(start.getUTCHours())}:${p(start.getUTCMinutes())}`);
    const res = await waitFor(x => /Eslatib tur/.test(JSON.stringify(x.body.reply_markup || {})));
    assert.ok(res, "deadline result has a remind button");
    const data = res.body.reply_markup.inline_keyboard[0][0].callback_data;
    assert.match(data, /^rm:\d+:\d{12}$/);
    sent.length = 0;
    await cb(data);
    assert.ok(await waitFor(x => /🔔 Saqlandi/.test(x.body.text || "")));
    await cb(data);
    assert.ok(await waitFor(x => /allaqachon bor/.test(x.body.text || "")), "no duplicates");
    const rem = await waitFor(x => /⏰ <b>Qamoq/.test(x.body.text || "") && /3 soat qoldi/.test(x.body.text), 8000);
    assert.ok(rem, "reminder delivered by the scheduler");
    assert.ok(!sent.some(x => /24 soat qoldi/.test(x.body.text || "")), "stale 24h point skipped");

    sent.length = 0;
    await msg("/eslatmalar");
    const list = await waitFor(x => /Eslatmalaringiz/.test(x.body.text || ""));
    const del = list.body.reply_markup.inline_keyboard[0][0].callback_data;
    assert.match(del, /^rmd:\d+$/);
    sent.length = 0;
    await cb(del);
    await waitFor(x => /O‘chirildi/.test(x.body.text || ""));
    sent.length = 0;
    await msg("/eslatmalar");
    assert.ok(await waitFor(x => /Eslatmalar yo‘q/.test(x.body.text || "")));
  } finally { child.kill(); tgMock.close(); }
});

test("court hearing reminders: 3 days, 1 day at 09:00 and 3 hours before", () => {
  const R = require("../telegram-reminders");
  const x = R.hearingArg("hr_202701121030_ru");
  assert.deepEqual(x, { y: 2027, m: 1, d: 12, hh: 10, mm: 30, lang: "ru" });
  assert.equal(R.hearingArg("hr_202713121030"), null);
  const due = R.dueMs(2027, 1, 12, 10, 30);
  const p = R.points(due, true, "hearing").map(q => [q.id, new Date(q.at + 5 * 3600000).toISOString().slice(0, 16)]);
  assert.deepEqual(p, [["d3", "2027-01-09T09:00"], ["d1", "2027-01-11T09:00"], ["h3", "2027-01-12T07:30"]]);
});
