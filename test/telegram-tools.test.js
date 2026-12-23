"use strict";
// Bot: 🧾 everyday documents, ⚖️ court decision (photo -> analysis ->
// deadline -> appeal Word) and 📝 contract check (pasted text).
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

test("bot tools: documents, court decision from a photo, contract check", { timeout: 150000 }, async () => {
  const TOKEN = "555777111:" + "F".repeat(35);
  const sent = [];
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  const tgMock = http.createServer((req, res) => {
    if (req.method === "GET" && req.url.startsWith("/file/bot")) { res.writeHead(200, { "content-type": "image/jpeg" }); return res.end(jpeg); }
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const raw = Buffer.concat(chunks), method = req.url.split("/").pop();
      const body = /json/.test(req.headers["content-type"] || "") ? JSON.parse(raw.toString() || "{}") : {};
      sent.push({ method, body, raw });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(method === "getFile" ? { ok: true, result: { file_path: "photos/file_1.jpg" } } : { ok: true, result: true }));
    });
  });
  const prompts = [];
  const gemini = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      const body = JSON.parse(b); prompts.push(body);
      const sys = String(body.messages[0].content || "");
      let content;
      if (Array.isArray(body.messages[0].content)) content = "HAL QILUV QARORI 2026-yil 1-dekabr. Iqtisodiy emas, fuqarolik ishi. Da’vogar Aziz Karimov (tel. +998901234567) javobgar Bobur Aliyevdan 15 000 000 so‘m undirishni so‘ragan. Sud da’voni qanoatlantirdi.";
      else if (/sud hujjatlarini oddiy/.test(sys)) content = JSON.stringify({ is_decision: true, kind: "civil", doc_type: "hal_qiluv_qarori", instance: "first", by_court: true, court: "Yunusobod sudi", case_number: "2-1/2026", decision_date: "2026-12-01", summary: "Da’vo qanoatlantirildi.", outcome: "satisfied", parties: "", obligations: [{ who: "Javobgar", what: "qarzni to‘lashi kerak", amount: "15 000 000 so‘m" }], next_steps: ["Ijro varaqasini oling"] });
      else if (/IMZOLASHDAN OLDIN/.test(sys)) content = JSON.stringify({ is_contract: true, contract_type: "uy-joy ijarasi", risks: [{ level: "green", clause: "5.1", problem: "chiqish huquqi bor" }, { level: "red", clause: "4.2", problem: "garov qaytarilmaydi", suggestion: "qaytarilishini yozdiring" }], missing: [], verdict: "Garov bandini o‘zgartiring." });
      else if (/advokatisiz/.test(sys)) content = "Yunusobod sudi orqali\nToshkent shahar sudiga\n\nAPELLYATSIYA SHIKOYATI\nqarorga\n\nSO‘RAYMAN:\n1. Bekor qilinsin.";
      else content = "{}";
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  await new Promise(r => gemini.listen(0, "127.0.0.1", r));
  const port = 30000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
    TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
    GEMINI_API_BASE: "http://127.0.0.1:" + gemini.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-tt-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = require("../telegram-bot").webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = (text, extra = {}) => post({ message: { message_id: uid, chat: { id: 901, type: "private" }, from: { id: 901 }, ...(text != null ? { text } : {}), ...extra } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 901 }, data, message: { message_id: 9, chat: { id: 901, type: "private" } } } });
  const waitFor = async (pred, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(80); } return null; };
  const flat = m => (m.body.reply_markup && m.body.reply_markup.inline_keyboard || []).flat();
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    await waitFor(x => x.method === "setWebhook");
    await msg("/start"); await waitFor(x => /Assalomu/.test(x.body.text || ""));
    await cb("ok"); await waitFor(x => /Ismingiz/.test(x.body.text || ""));
    await msg("Aziz Karimov"); await waitFor(x => /username/.test(x.body.text || ""));
    await cb("rg:u_skip"); await waitFor(x => /Yoshingiz/.test(x.body.text || ""));
    await msg("30");
    const menu = await waitFor(x => /Ro‘yxatdan o‘tdingiz/.test(x.body.text || "") && x.body.reply_markup && x.body.reply_markup.keyboard);
    const labels = menu.body.reply_markup.keyboard.flat().map(b => b.text);
    for (const l of ["📩 Menga hujjat keldi", "📂 Yana xizmatlar"]) assert.ok(labels.includes(l), l);
    // the rest of the tools sit one tap deeper, under "📂 Yana xizmatlar"
    await msg("📂 Yana xizmatlar");
    const more = await waitFor(x => /Barcha xizmatlar/.test(x.body.text || "") && x.body.reply_markup && x.body.reply_markup.keyboard);
    const moreLabels = more.body.reply_markup.keyboard.flat().map(b => b.text);
    for (const l of ["🧾 Hujjatlar", "⚖️ Sud qarori keldi", "📝 Shartnoma tekshirish", "⬅️ Asosiy menyu"]) assert.ok(moreLabels.includes(l), l);

    // 🧾 loan receipt step by step
    sent.length = 0;
    await msg("🧾 Hujjatlar");
    const list = await waitFor(x => /Kundalik hujjatlar/.test(x.body.text || ""));
    sent.length = 0;
    await cb(flat(list).find(b => /Qarz tilxati/.test(b.text)).callback_data);
    const answers = { "Qarz oluvchi — F.I.Sh.": "Aliyev Bobur", "Qarz oluvchi — pasport": null, "Qarz oluvchi — yashash": "Toshkent, Chilonzor 5-uy", "Qarz beruvchi — F.I.Sh.": "Karimov Aziz", "Qarz beruvchi — pasport": null, "Qarz beruvchi — yashash": "Toshkent, Yunusobod 7-uy", "Qarz summasi": "15 000 000", "Qaytarish sanasi": null, "Foiz": null, "Guvohlar": null, "Tuzilgan joy": "Toshkent", "Sana": "today" };
    for (let g = 0; g < 20; g++) {
      await delay(150);
      const q = [...sent].reverse().find(x => x.method === "sendMessage");
      if (/Qaysi formatda/.test(q.body.text || "")) break;
      const key = Object.keys(answers).find(k => (q.body.text || "").includes(k));
      sent.length = 0;
      if (!key) { await cb("tds"); continue; }
      const v = answers[key];
      if (key === "Qarz oluvchi — yashash") { await msg("Toshkent"); assert.ok(await waitFor(x => /✏️ ko‘cha/.test(x.body.text || "")), "vague address refused"); sent.length = 0; }
      if (v === null) await cb("tds"); else if (v === "today") await cb("tdt"); else await msg(v);
      await waitFor(x => x.method === "sendMessage");
    }
    assert.ok(sent.some(x => /^<pre>TILXAT/.test(x.body.text || "") && /o‘n besh million/.test(x.body.text)), "preview with amount in words");
    sent.length = 0;
    await cb("tdp");
    const pdf = await waitFor(x => x.method === "sendDocument");
    assert.ok(pdf && pdf.raw.includes(Buffer.from("%PDF-")) && pdf.raw.includes(Buffer.from("VERIUS_qarz-tilxati.pdf")));

    // ⚖️ photo of a decision
    sent.length = 0;
    await msg(null, { photo: [{ file_id: "small", width: 90, height: 90, file_size: 1000 }, { file_id: "big", width: 1280, height: 1700, file_size: 200000 }] });
    assert.ok(await waitFor(x => /avval menyudan/.test(x.body.text || "")), "photo without a chosen tool gets a hint");
    sent.length = 0;
    await msg("⚖️ Sud qarori keldi");
    await waitFor(x => /Roziman/.test(JSON.stringify(x.body.reply_markup || {})));
    await cb("tl:ok");
    await waitFor(x => /Endi hujjatni yuboring/.test(x.body.text || ""));
    sent.length = 0; prompts.length = 0;
    await msg(null, { photo: [{ file_id: "small", width: 90, height: 90, file_size: 1000 }, { file_id: "big", width: 1280, height: 1700, file_size: 200000 }] });
    const res = await waitFor(x => /Hal qiluv qaroriga apellyatsiya/.test(x.body.text || ""), 40000);
    assert.ok(res, "decision explained");
    assert.equal(sent.find(x => x.method === "getFile").body.file_id, "big", "largest photo used");
    assert.match(res.body.text, /04\.01\.2027/);
    assert.doesNotMatch(JSON.stringify(prompts[1]), /\+998901234567/, "phone masked before analysis");
    assert.ok(flat(res).some(b => /deadlines\/ics\?lang=uz&rule=civ-appeal&date=2026-12-01/.test(b.url || "")));
    sent.length = 0;
    await cb("tl:appeal");
    await waitFor(x => /nimaga rozi emassiz/.test(x.body.text || ""));
    await msg("Qarzning yarmini qaytarganman, kvitansiya bor.");
    const appeal = await waitFor(x => x.method === "sendDocument", 40000);
    assert.ok(appeal && appeal.raw.includes(Buffer.from("VERIUS_shikoyat_loyihasi.docx")));

    // 📝 contract as pasted text (longer than the 1500-char chat limit)
    sent.length = 0;
    await msg("/shartnoma");
    await waitFor(x => /Roziman/.test(JSON.stringify(x.body.reply_markup || {})));
    await cb("tl:ok");
    await waitFor(x => /Endi hujjatni yuboring/.test(x.body.text || ""));
    sent.length = 0;
    await msg("UY-JOY IJARASI SHARTNOMASI. 4.2 Garov qaytarilmaydi. 5.1 Ijarachi chiqishi mumkin. ".repeat(30));
    const rep = await waitFor(x => /🔴 1/.test(x.body.text || ""), 40000);
    assert.ok(rep, "contract report");
    assert.ok(rep.body.text.indexOf("🔴 <b>4.2") < rep.body.text.indexOf("🟢 <b>5.1"), "red first");
  } finally { child.kill(); tgMock.close(); gemini.close(); }
});
