"use strict";
// Bot: 🧭 helpers (alimony, enforcement, loan, notary writ), 📜 notary guide with the personal
// checklist, 🎯 rights quiz and 🌐 site services — end to end through the webhook.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

test("bot helpers: plans, calculators, notary checklist, quiz and site services", { timeout: 150000 }, async () => {
  const TOKEN = "555777222:" + "H".repeat(35);
  const sent = [];
  const tgMock = http.createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const method = req.url.split("/").pop(), raw = Buffer.concat(chunks).toString();
      sent.push({ method, body: /^\s*\{/.test(raw) ? JSON.parse(raw) : {} });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  const port = 32000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
    TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz", GEMINI_API_KEY: "k", ACCOUNT_DATA_FILE: "/tmp/verius-th-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = require("../telegram-bot").webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = text => post({ message: { message_id: uid, chat: { id: 902, type: "private" }, from: { id: 902 }, text } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 902 }, data, message: { message_id: 77, chat: { id: 902, type: "private" } } } });
  const waitFor = async (pred, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = [...sent].reverse().find(pred); if (hit) return hit; await delay(60); } return null; };
  const btns = m => (m && m.body.reply_markup && m.body.reply_markup.inline_keyboard || []).flat();
  const txt = re => x => x.method === "sendMessage" && re.test(x.body.text || "");
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    await waitFor(x => x.method === "setWebhook");
    const cmds = await waitFor(x => x.method === "setMyCommands" && !x.body.scope);
    assert.ok(cmds && JSON.stringify(cmds.body).includes("notarius"), "the /notarius command is registered");
    await msg("/start"); await waitFor(txt(/Assalomu/));
    await cb("ok"); await waitFor(txt(/Ismingiz/));
    await msg("Dilnoza Karimova"); await waitFor(txt(/username/));
    await cb("rg:u_skip"); await waitFor(txt(/Yoshingiz/));
    await msg("34");
    const menu = await waitFor(x => /Ro‘yxatdan o‘tdingiz/.test(x.body.text || "") && x.body.reply_markup && x.body.reply_markup.keyboard);
    const labels = menu.body.reply_markup.keyboard.flat().map(b => b.text);
    for (const l of ["🧭 Yordamchilar", "📜 Notarius"]) assert.ok(labels.includes(l), l);

    // 🧭 helpers menu
    sent.length = 0; await msg("🧭 Yordamchilar");
    const hm = await waitFor(txt(/Yordamchilar/));
    assert.ok(btns(hm).some(b => b.callback_data === "hx:qz") && btns(hm).some(b => b.callback_data === "rq:again"));

    // 💸 loan: written + admits + passed → demand, court order, claim; documents fill in the bot
    sent.length = 0; await cb("hx:qz"); await waitFor(txt(/rasmiylashtirilgan/));
    await cb("hx:qz:0:written"); await waitFor(txt(/Qarzdor nima/));
    await cb("hx:qz:1:admits"); await waitFor(txt(/muddati-chi/));
    await cb("hx:qz:2:passed");
    const plan = await waitFor(txt(/Qarzni qaytarish rejasi/));
    assert.match(plan.body.text, /Sud buyrug‘i uchun ariza/);
    assert.ok(btns(plan).some(b => /^td:\d+$/.test(b.callback_data || "") && /Sud buyrug/.test(b.text)), "court order form opens in the bot");
    // loan calculator
    sent.length = 0; await cb("hx:calc:qarz"); await waitFor(txt(/Qaytarilmagan qarz qancha/));
    await msg("15 mln"); await waitFor(txt(/qaytarilishi kerak bo‘lgan kun/));
    await msg("03.09.2025");
    const calc = await waitFor(txt(/Kechikkani uchun foiz/));
    assert.match(calc.body.text, /Davlat boji \(4%, kamida 1 BHM\)/);

    // 🏛 MIB: debtor + over-deduction; 10-day calculator
    sent.length = 0; await cb("hx:mb"); await waitFor(txt(/Ijro ishida siz kimsiz/));
    await cb("hx:mb:role:1"); await waitFor(txt(/Nima bo‘ldi/));
    await cb("hx:mb:prob:deduction");
    const mib = await waitFor(txt(/me’yordan ko‘p ushlanyapti/));
    assert.ok(btns(mib).some(b => b.callback_data === "hx:calc:mib10"));
    sent.length = 0; await cb("hx:calc:mib10"); await waitFor(txt(/Sanani yozing/));
    await msg("24.12.2026"); assert.ok(await waitFor(txt(/Shikoyatning oxirgi kuni: 03\.01\.2027/)));

    // 👶 alimony: no order, paternity clear → court
    sent.length = 0; await cb("hx:al"); await waitFor(txt(/sud buyrug‘i, sud qarori/));
    await cb("hx:al:q1:0"); await waitFor(txt(/tug‘ilganlik guvohnomasida/));
    await cb("hx:al:q2no:0");
    const al = await waitFor(txt(/sudga aliment haqida ariza/));
    assert.ok(btns(al).some(b => /^td:/.test(b.callback_data || "")));

    // 🖋 notary writ: paid → objection plan + 10-day calculator
    sent.length = 0; await cb("hx:ix"); await waitFor(txt(/Qanday qarz uchun/));
    await cb("hx:ix:0:utility"); await waitFor(txt(/Qarz haqida nima deysiz/));
    await cb("hx:ix:1:paid");
    const ix = await waitFor(txt(/bekor qildirish rejasi/));
    assert.ok(btns(ix).some(b => b.callback_data === "hx:calc:ijro10"));

    // 📜 notary: topic card, FAQ answer with the law, personal checklist with multi-select
    sent.length = 0; await msg("📜 Notarius"); await waitFor(txt(/Notarius: to‘liq qo‘llanma/));
    await cb("nt:g:meros"); await waitFor(txt(/Meros, vasiyat/));
    await cb("nt:t:merosg");
    const card = await waitFor(txt(/Qisqasi/));
    assert.match(card.body.text, /FHDY/);
    await cb("nt:q:merosg:2");
    const faq = await waitFor(txt(/hammasi meros bo‘ladimi/));
    assert.match(faq.body.text, /FK 1143/);
    sent.length = 0; await cb("nt:w:merosg"); await waitFor(txt(/1\/4/));
    await cb("nt:a:spouse"); await waitFor(txt(/2\/4/));
    await cb("nt:a:no"); await waitFor(txt(/3\/4/));
    await cb("nt:a:home"); assert.ok(await waitFor(x => x.method === "editMessageReplyMarkup"), "multi-select toggles in place");
    await cb("nt:a:car"); await cb("nt:n"); await waitFor(txt(/4\/4/));
    await cb("nt:n");
    const list = await waitFor(txt(/hujjatlar ro‘yxatingiz/));
    assert.match(list.body.text, /Nikoh guvohnomasi/);
    assert.match(list.body.text, /texpasporti/);
    assert.match(list.body.text, /440 000 so‘m/);

    // 🎯 quiz: answer one question
    sent.length = 0; await msg("/test");
    const q1 = await waitFor(txt(/🎯 1\/10/));
    await cb(btns(q1)[0].callback_data);
    assert.ok(await waitFor(txt(/To‘g‘ri!|Noto‘g‘ri/)));

    // 🌐 every remaining site service opens inside Telegram
    sent.length = 0; await msg("/xizmatlar");
    const site = await waitFor(txt(/Saytdagi boshqa xizmatlar/));
    const urls = btns(site).map(b => b.web_app && b.web_app.url);
    for (const p of ["/kelishuv", "/account/advokatga-murojaat", "/pension", "/legal-review", "/advokat-pro/sud-zali"]) assert.ok(urls.some(u => u && u.includes(p)), p);
  } finally { child.kill(); tgMock.close(); delete process.env.TELEGRAM_BOT_TOKEN; }
});
