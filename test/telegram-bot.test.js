"use strict";
// Telegram bot: webhook secret, private chats only, consent before AI,
// redaction, article links, deadline wizard. Runs against mock Telegram and
// mock Gemini servers; no real network.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const bot = require("../telegram-bot");

test("Telegram HTML keeps only b, i, a, code and safe links", () => {
  const html = bot.toTelegramHtml('<p><strong>Muhim</strong> <a class="x" href="https://lex.uz/docs/-111460#-254609" target="_blank">JPK 221-modda</a></p><ul><li>bir</li></ul><a href="javascript:alert(1)">x</a><script>y</script>');
  assert.match(html, /<b>Muhim<\/b>/);
  assert.match(html, /<a href="https:\/\/lex\.uz\/docs\/-111460#-254609">JPK 221-modda<\/a>/);
  assert.match(html, /• bir/);
  assert.doesNotMatch(html, /javascript|<script|<p|<ul|class=/);
});

test("long answers split under the Telegram limit", () => {
  const parts = bot.splitMessage(Array.from({ length: 30 }, (_, i) => "Paragraf " + i + " " + "x".repeat(300)).join("\n\n"));
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(p.length <= 3900);
});

test("deadline input parsing", () => {
  assert.deepEqual(bot.parseDateInput("5.12.2026", false), { date: "2026-12-05", time: "" });
  assert.deepEqual(bot.parseDateInput("05.12.2026 9:05", true), { date: "2026-12-05", time: "09:05" });
  assert.equal(bot.parseDateInput("05.12.2026", true), null, "time required for hour periods");
  assert.equal(bot.parseDateInput("ertaga", false), null);
});

test("bot end to end: secret, consent, AI answer with links, deadline wizard", { timeout: 90000 }, async () => {
  const TOKEN = "123456789:" + "A".repeat(35);
  const sent = [], prompts = [];
  const tgMock = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      const method = req.url.split("/").pop();
      sent.push({ method, body: JSON.parse(b || "{}"), tokenOk: req.url.includes("/bot" + TOKEN + "/") });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  const gemini = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      prompts.push(b);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: "**Qisqa:** JPK 221-moddasi bo‘yicha 48 soat ichida.\n- Advokat talab qiling" } }] }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  await new Promise(r => gemini.listen(0, "127.0.0.1", r));
  const port = 46000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
      TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz",
      GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
      GEMINI_API_BASE: "http://127.0.0.1:" + gemini.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-tg-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = bot.webhookSecret();
  const post = (update, s = secret) => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": s }, body: JSON.stringify(update) });
  const msg = (text, chat = { id: 77, type: "private" }) => ({ update_id: Date.now(), message: { message_id: 1, chat, from: { id: 77, language_code: "uz", username: "aziz_k" }, text } });
  const waitFor = async (pred, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(100); } return null; };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }

    // start-up registered the webhook with the secret and the command menu
    const hook = await waitFor(x => x.method === "setWebhook");
    assert.ok(hook && hook.tokenOk);
    assert.equal(hook.body.url, "https://verius.uz/telegram/webhook");
    assert.equal(hook.body.secret_token, secret);
    assert.ok(await waitFor(x => x.method === "setMyCommands"));

    // wrong or missing secret is refused
    assert.equal((await post(msg("salom"), "wrong")).status, 401);
    assert.equal((await fetch(host + "/telegram/webhook")).status, 404);

    // group chats are ignored
    sent.length = 0;
    assert.equal((await post(msg("salom", { id: -5, type: "group" }))).status, 200);
    await delay(400);
    assert.equal(sent.filter(x => x.method === "sendMessage").length, 0);

    // before registration no question reaches the AI
    sent.length = 0;
    await post(msg("Ushlab turishdi, nima qilaman?"));
    const ask = await waitFor(x => x.method === "sendMessage" && x.body.reply_markup && x.body.reply_markup.inline_keyboard);
    assert.equal(ask.body.reply_markup.inline_keyboard[0][0].callback_data, "ok");
    assert.match(ask.body.text, /Ro‘yxatdan o‘tish/);
    assert.equal(prompts.length, 0);

    // registration: consent -> name -> username -> age
    const cbq = (data, from = { id: 77, username: "aziz_k" }) => post({ update_id: Date.now(), callback_query: { id: "c" + Date.now(), from, data, message: { chat: { id: 77, type: "private" } } } });
    await cbq("ok");
    await waitFor(x => x.method === "sendMessage" && /Ismingiz va familiyangizni/.test(x.body.text));
    await post(msg("1234"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /harflar bilan/.test(x.body.text)), "digits rejected as a name");
    await post(msg("Aziz Karimov"));
    const userAsk = await waitFor(x => x.method === "sendMessage" && /@aziz_k/.test(x.body.text) || (x.method === "sendMessage" && /username/.test(x.body.text)));
    assert.ok(userAsk);
    await cbq("rg:u_ok");
    await waitFor(x => x.method === "sendMessage" && /Yoshingiz/.test(x.body.text));
    await post(msg("200"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /10 dan 100 gacha/.test(x.body.text)));
    await post(msg("27"));
    const done = await waitFor(x => x.method === "sendMessage" && /Ro‘yxatdan o‘tdingiz/.test(x.body.text));
    assert.ok(done && done.body.reply_markup.keyboard, "menu after registration");
    // /profil shows the stored data
    sent.length = 0;
    await post(msg("/profil"));
    const prof = await waitFor(x => x.method === "sendMessage" && /Profilingiz/.test(x.body.text));
    assert.match(prof.body.text, /Aziz Karimov/); assert.match(prof.body.text, /@aziz_k/); assert.match(prof.body.text, /27/);
    sent.length = 0;
    await post(msg("Pasportim AA1234567, akam ushlandi. Nima qilaman?"));
    const answer = await waitFor(x => x.method === "sendMessage" && /48 soat/.test(x.body.text), 30000);
    assert.ok(answer, "AI answer delivered");
    assert.equal(answer.body.parse_mode, "HTML");
    assert.match(answer.body.text, /<a href="https:\/\/verius\.uz\/qonunlar\/jpk\/221\?lang=uz">/, "article linked to its page in the law base");
    assert.match(answer.body.text, /verius\.uz/);
    assert.ok(prompts.length >= 1);
    assert.doesNotMatch(prompts.join(""), /AA1234567/, "passport number redacted before Gemini");

    // 👍/👎 under the answer; 👎 asks why and forwards only the comment
    assert.deepEqual(answer.body.reply_markup.inline_keyboard[0].map(b => b.callback_data), ["fb:u", "fb:d"]);
    sent.length = 0;
    await post({ update_id: 901, callback_query: { id: "fb1", from: { id: 77 }, data: "fb:d", message: { message_id: 5, chat: { id: 77, type: "private" } } } });
    assert.ok(await waitFor(x => x.method === "editMessageReplyMarkup"), "buttons removed after rating");
    assert.ok(await waitFor(x => x.method === "sendMessage" && /Nima yoqmadi/.test(x.body.text)));
    sent.length = 0;
    await post(msg("Muddat noto‘g‘ri ko‘rsatildi"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /Yuborildi/.test(x.body.text)));

    // deadline wizard: group -> rule -> date
    sent.length = 0;
    await post(msg("/muddat"));
    const groups = await waitFor(x => x.method === "sendMessage" && x.body.reply_markup);
    assert.ok(groups.body.reply_markup.inline_keyboard.some(r => r[0].callback_data === "dg:civil"));
    await post({ update_id: 3, callback_query: { id: "c2", from: { id: 77 }, data: "dr:civ-appeal", message: { chat: { id: 77, type: "private" } } } });
    await waitFor(x => x.method === "sendMessage" && /KK\.OO\.YYYY/.test(x.body.text));
    sent.length = 0;
    await post(msg("31.01.2026"));
    const dl = await waitFor(x => x.method === "sendMessage" && /28\.02\.2026/.test(x.body.text));
    assert.ok(dl, "deadline computed");
    assert.match(dl.body.text, /02\.03\.2026/, "weekend shift explained");
    assert.match(dl.body.reply_markup.inline_keyboard[0][0].url, /^https:\/\/verius\.uz\/deadlines\/ics\?lang=uz&rule=civ-appeal&date=2026-01-31$/);
  } finally {
    child.kill(); tgMock.close(); gemini.close();
    delete process.env.TELEGRAM_BOT_TOKEN;
  }
});

test("bot speaks Uzbek by default and runs the menu calculators", { timeout: 90000 }, async () => {
  const TOKEN = "987654321:" + "B".repeat(35);
  const sent = [];
  const tgMock = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      sent.push({ method: req.url.split("/").pop(), body: JSON.parse(b || "{}") });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  const port = 44000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
      TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, GEMINI_API_KEY: "k", ACCOUNT_DATA_FILE: "/tmp/verius-tg2-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = bot.webhookSecret();
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify(update) });
  const msg = text => ({ update_id: 1, message: { message_id: 1, chat: { id: 91, type: "private" }, from: { id: 91, language_code: "ru" }, text } });
  const cb = data => ({ update_id: 2, callback_query: { id: "q", from: { id: 91 }, data, message: { chat: { id: 91, type: "private" } } } });
  const waitFor = async (pred, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(100); } return null; };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    // one Uzbek command menu for everyone; old Russian/English menus removed
    const cmds = await waitFor(x => x.method === "setMyCommands");
    assert.equal(cmds.body.language_code, undefined);
    assert.ok(cmds.body.commands.some(c => c.command === "aliment"));
    assert.ok(await waitFor(x => x.method === "deleteMyCommands" && x.body.language_code === "ru"));
    assert.ok(await waitFor(x => x.method === "setMyDescription"));

    // a Russian-language Telegram app still gets Uzbek
    sent.length = 0;
    await post(msg("/start"));
    const hello = await waitFor(x => x.method === "sendMessage" && /Assalomu alaykum/.test(x.body.text));
    assert.ok(hello, "Uzbek welcome");
    // menu buttons wait for registration
    await post(msg("💰 Aliment"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /Avval qisqa ro‘yxatdan o‘ting/.test(x.body.text)));
    // register without a Telegram username
    await post(cb("ok"));
    await waitFor(x => x.method === "sendMessage" && /Ismingiz/.test(x.body.text));
    await post(msg("Malika Rahimova"));
    await waitFor(x => x.method === "sendMessage" && /username/.test(x.body.text) && x.body.reply_markup && x.body.reply_markup.inline_keyboard.length === 2);
    await post(cb("rg:u_skip"));
    await waitFor(x => x.method === "sendMessage" && /Yoshingiz/.test(x.body.text));
    await post(msg("34"));
    const done = await waitFor(x => x.method === "sendMessage" && /Ro‘yxatdan o‘tdingiz/.test(x.body.text));
    assert.equal(done.body.reply_markup.keyboard[0][0].text, "🆘 Yaqinim ushlandi");
    assert.equal(done.body.reply_markup.keyboard[4][0].text, "🧮 Hisob-kitob");
    assert.equal(done.body.reply_markup.keyboard[4][1].text, "📂 Yana xizmatlar");
    assert.equal(done.body.reply_markup.keyboard[1][1].text, "🧑‍⚖️ Sudga o‘zim boraman");
    assert.equal(done.body.reply_markup.keyboard[2][0].text, "🧭 Yordamchilar");
    assert.equal(done.body.reply_markup.keyboard[2][1].text, "📜 Notarius");
    assert.equal(done.body.reply_markup.keyboard[3][0].text, "📩 Menga hujjat keldi");

    // aliment: menu button -> children -> income
    sent.length = 0;
    await post(msg("💰 Aliment"));
    await waitFor(x => x.method === "sendMessage" && /nechta/.test(x.body.text));
    await post(cb("al:2"));
    await waitFor(x => x.method === "sendMessage" && /daromadi/.test(x.body.text));
    sent.length = 0;
    await post(msg("6 000 000 so‘m"));
    const al = await waitFor(x => x.method === "sendMessage" && /Taxminiy oylik aliment/.test(x.body.text));
    assert.match(al.body.text, /2 000 000 so‘m/, "1/3 of 6 000 000");
    assert.match(al.body.reply_markup.inline_keyboard[0][0].url, /lex\.uz\/docs\/-104720#-/);

    // Cyrillic script: language menu option, Cyrillic messages and buttons, Cyrillic menu taps understood
    sent.length = 0;
    await post(cb("l:uzc"));
    const cy = await waitFor(x => x.method === "sendMessage" && x.body.reply_markup && x.body.reply_markup.keyboard);
    assert.ok(cy, "language set");
    assert.match(cy.body.text, /[ўқғҳ]/i, "Cyrillic text: " + cy.body.text);
    assert.match(cy.body.reply_markup.keyboard[4][1].text, /Яна хизматлар/);
    const cyMenu = "📖 Қонунлар";
    sent.length = 0;
    await post(msg(cyMenu));
    const cyLaw = await waitFor(x => x.method === "sendMessage" && /Қонунлар базаси/.test(x.body.text));
    assert.ok(cyLaw, "Cyrillic menu button understood, answer in Cyrillic");
    await post(msg("ФК 386"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /386-модда\. Олди-сотди шартномаси/.test(x.body.text)), "Cyrillic article reference found, article in Cyrillic");
    sent.length = 0;
    await post(cb("l:uz"));
    const back = await waitFor(x => x.method === "sendMessage" && x.body.reply_markup && x.body.reply_markup.keyboard);
    assert.equal(back.body.reply_markup.keyboard[4][1].text, "📂 Yana xizmatlar", "back to Latin");

    // 📖 law base: menu -> article number -> article text with LexUZ + site + navigation; topic search -> list
    sent.length = 0;
    await post(msg("📖 Qonunlar"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /Qonunlar bazasi/.test(x.body.text)));
    await post(msg("FK 386"));
    const art = await waitFor(x => x.method === "sendMessage" && /386-modda\. Oldi-sotdi shartnomasi/.test(x.body.text));
    assert.ok(art, "article shown");
    const kb = art.body.reply_markup.inline_keyboard.flat();
    assert.ok(kb.some(b => /^https:\/\/lex\.uz\/docs\/-180552#-\d+$/.test(b.url || "")));
    assert.ok(kb.some(b => b.url === "https://verius.uz/qonunlar/fuqarolik/386?lang=uz"));
    assert.ok(kb.some(b => b.callback_data === "lw:a:fuqarolik:387"));
    sent.length = 0;
    await post(msg("aliment miqdori bitta bola uchun"));
    const list = await waitFor(x => x.method === "sendMessage" && /Topilgan moddalar/.test(x.body.text));
    assert.ok(list.body.reply_markup.inline_keyboard.some(r => r[0].callback_data === "lw:a:oila:99"));
    sent.length = 0;
    await post(cb("lw:a:oila:99"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /99-modda\./.test(x.body.text)));
    sent.length = 0;
    await post(msg("/modda JK 168"));
    const jk = await waitFor(x => x.method === "sendMessage" && /168-modda\. Firibgarlik/.test(x.body.text), 5000);
    assert.ok(jk);
    sent.length = 0;
    await post(cb("lw:x:jinoyat:168"));
    const after = await waitFor(x => x.method === "sendChatAction" || x.method === "sendMessage", 8000);
    assert.ok(after, "the article question goes to the AI");

    // court fee: divorce and property claim
    sent.length = 0;
    await post(msg("/boj"));
    await waitFor(x => x.method === "sendMessage" && /Davlat boji/.test(x.body.text));
    await post(cb("fe:divorce"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /880 000 so‘m/.test(x.body.text)));
    await post(cb("fe:property"));
    await waitFor(x => x.method === "sendMessage" && /summasi/.test(x.body.text));
    sent.length = 0;
    await post(msg("20000000"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && /800 000 so‘m/.test(x.body.text)));

    // claims section starts the in-bot wizard (types as buttons, site link last)
    sent.length = 0;
    await post(msg("📄 Da’vo arizalari"));
    const cl = await waitFor(x => x.method === "sendMessage" && x.body.reply_markup && x.body.reply_markup.inline_keyboard);
    assert.match(cl.body.reply_markup.inline_keyboard[0][0].callback_data, /^ct:\d+$/);
    assert.match(cl.body.reply_markup.inline_keyboard.at(-1)[0].url, /^https:\/\/verius\.uz\/documents\?lang=uz$/);
  } finally {
    child.kill(); tgMock.close();
    delete process.env.TELEGRAM_BOT_TOKEN;
  }
});

test("share section gives a Telegram share link", () => {
  const t = bot.T.uz;
  assert.equal(t.menu.share, "📲 Do‘stlarga ulashish");
  assert.match(t.shareText, /VERIUS/);
});

test("a dropped connection to Telegram is retried", async () => {
  const http2 = require("node:http");
  let hits = 0;
  const srv = http2.createServer((req, res) => {
    hits++;
    if (hits === 1) return req.socket.destroy(); // network drop -> fetch TypeError
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => { res.writeHead(200, { "content-type": "application/json" }); res.end('{"ok":true,"result":true}'); });
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const prev = { base: process.env.TELEGRAM_API_BASE, token: process.env.TELEGRAM_BOT_TOKEN };
  process.env.TELEGRAM_API_BASE = "http://127.0.0.1:" + srv.address().port;
  process.env.TELEGRAM_BOT_TOKEN = "1:" + "Z".repeat(35);
  try {
    const r = await bot._tg("sendMessage", { chat_id: 1, text: "x" });
    assert.equal(r.ok, true);
    assert.equal(hits, 2);
  } finally {
    srv.close();
    if (prev.base === undefined) delete process.env.TELEGRAM_API_BASE; else process.env.TELEGRAM_API_BASE = prev.base;
    if (prev.token === undefined) delete process.env.TELEGRAM_BOT_TOKEN; else process.env.TELEGRAM_BOT_TOKEN = prev.token;
  }
});
