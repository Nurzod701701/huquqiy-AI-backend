"use strict";
// Bot: 🧑‍⚖️ "Sudga o‘zim boraman" — role, stages, case assessment (text + Word) and a document from a photo.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

test("bot court path: stages, assessment and an objection from a photo", { timeout: 150000 }, async () => {
  const TOKEN = "555777222:" + "G".repeat(35);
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
      const all = JSON.stringify(body.messages);
      let content = "{}";
      if (Array.isArray(body.messages[0].content) || body.messages.some(m => Array.isArray(m.content))) content = "DA’VO ARIZASI. Da’vogar Karimov javobgar Aliyevdan 5 000 000 so‘m qarz undirishni so‘raydi.";
      else if (/CASE ASSESSMENT/.test(all)) content = "ISH TAHLILI\n1. VAZIYAT QISQACHA\nQarz 15 mln.\n2. HUQUQIY BAHO\nQarz shartnomasi.";
      else if (/OBJECTION to the claim/.test(all)) content = "Sudga\nDA’VOGA E’TIROZ\nQarz qaytarilgan, kvitansiya bor.";
      else if (/Step out of the role now and coach/.test(all)) content = "MASHQ NATIJASI\n1. YAXSHI CHIQQAN JOYLAR\nAniq summa aytildi.";
      else if (/Play the presiding JUDGE/.test(all)) content = "Sudya: Qarz qachon berilgan va buni nima tasdiqlaydi?\nqo‘shimcha qator";
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  await new Promise(r => gemini.listen(0, "127.0.0.1", r));
  const port = 30000 + crypto.randomInt(2000, 3900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
    TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
    GEMINI_API_BASE: "http://127.0.0.1:" + gemini.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-tc-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = require("../telegram-bot").webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = (text, extra = {}) => post({ message: { message_id: uid, chat: { id: 902, type: "private" }, from: { id: 902 }, ...(text != null ? { text } : {}), ...extra } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 902 }, data, message: { message_id: 9, chat: { id: 902, type: "private" } } } });
  const waitFor = async (pred, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(80); } return null; };
  const flat = m => (m.body.reply_markup && m.body.reply_markup.inline_keyboard || []).flat();
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    await waitFor(x => x.method === "setWebhook");
    const cmds = await waitFor(x => x.method === "setMyCommands");
    assert.ok(cmds.body.commands.some(c => c.command === "sud"));
    await msg("/start"); await waitFor(x => /Assalomu/.test(x.body.text || ""));
    await cb("ok"); await waitFor(x => /Ismingiz/.test(x.body.text || ""));
    await msg("Aziz Karimov"); await waitFor(x => /username/.test(x.body.text || ""));
    await cb("rg:u_skip"); await waitFor(x => /Yoshingiz/.test(x.body.text || ""));
    await msg("30");
    const menu = await waitFor(x => /Ro‘yxatdan o‘tdingiz/.test(x.body.text || "") && x.body.reply_markup && x.body.reply_markup.keyboard);
    assert.ok(menu.body.reply_markup.keyboard.flat().some(b => b.text === "🧑‍⚖️ Sudga o‘zim boraman"));

    sent.length = 0;
    await msg("🧑‍⚖️ Sudga o‘zim boraman");
    const roles = await waitFor(x => /Sudga o‘zim boraman/.test(x.body.text || "") && x.body.reply_markup);
    assert.equal(flat(roles).filter(b => /^cp:r:/.test(b.callback_data || "")).length, 4);

    sent.length = 0;
    await cb("cp:r:plaintiff");
    const stages = await waitFor(x => /Bosqichlar:/.test(x.body.text || ""));
    assert.match(stages.body.text, /5\. Ijro/);
    sent.length = 0;
    await cb("cp:s:plaintiff:3");
    const stage = await waitFor(x => /Qaror chiqdi/.test(x.body.text || ""));
    assert.match(stage.body.text, /Hal qiluv qaroriga apellyatsiya \(1 oy\)/, "checked deadline rules are listed");
    assert.ok(flat(stage).some(b => b.callback_data === "cp:k:apellyatsiya"));

    // 🔍 assessment: text + Word
    sent.length = 0;
    await cb("cp:k:tahlil");
    await waitFor(x => /Vaziyatingizni bitta xabarda yozing/.test(x.body.text || ""));
    await msg("Qisqa");
    await waitFor(x => /batafsilroq/.test(x.body.text || ""));
    await msg("2026-yil martda qo‘shnimga 15 mln so‘m qarz berdim, tilxat bor, iyulgacha qaytarishi kerak edi, qaytarmayapti. Telefoni +998 90 555 44 33.");
    const doc = await waitFor(x => x.method === "sendDocument", 30000);
    assert.ok(doc, "Word file sent");
    assert.match(doc.raw.toString("latin1"), /VERIUS_ish_tahlili\.docx/);
    assert.ok(sent.some(x => /ISH TAHLILI/.test(x.body.text || "")));
    const p = prompts.find(b => /CASE ASSESSMENT/.test(JSON.stringify(b.messages)));
    assert.doesNotMatch(JSON.stringify(p.messages), /555 44 33/, "phone hidden before AI");
    assert.match(JSON.stringify(p.messages), /ROLE: da’vogar/);

    // 🛡 objection from a photo of the claim, reusing the earlier description
    sent.length = 0;
    await cb("cp:r:defendant");
    await waitFor(x => /Bosqichlar:/.test(x.body.text || ""));
    await cb("cp:k:etiroz");
    const ask = await waitFor(x => /Da’voga e’tiroz/.test(x.body.text || ""));
    assert.ok(flat(ask).some(b => b.callback_data === "cp:use"));
    await msg(null, { photo: [{ file_id: "F1", width: 800, height: 1000, file_size: 5000 }], caption: "Menga shu da’vo keldi, lekin qarzni qaytarganman." });
    const doc2 = await waitFor(x => x.method === "sendDocument", 30000);
    assert.ok(doc2);
    assert.match(doc2.raw.toString("latin1"), /VERIUS_etiroz\.docx/);
    const p2 = prompts.find(b => /OBJECTION to the claim/.test(JSON.stringify(b.messages)));
    assert.match(JSON.stringify(p2.messages), /BIRIKTIRILGAN HUJJAT[\s\S]*DA’VO ARIZASI|BIRIKTIRILGAN HUJJAT[\s\S]*DA\\u2019VO/);

    // 🎭 rehearsal: judge line, answer, next line, finish with feedback
    sent.length = 0;
    await cb("cp:s:plaintiff:2");
    const hearing = await waitFor(x => /Sud majlisiga tayyorgarlik/.test(x.body.text || "") && x.body.reply_markup);
    assert.ok(flat(hearing).some(b => b.callback_data === "cp:m"));
    assert.ok(flat(hearing).some(b => b.callback_data === "cp:h"));
    sent.length = 0;
    await cb("cp:m");
    const q1 = await waitFor(x => /^⚖️ Sudya: Qarz qachon/.test(x.body.text || ""), 30000);
    assert.ok(q1, "first judge line");
    assert.doesNotMatch(q1.body.text, /qo‘shimcha qator/, "only one line is shown");
    sent.length = 0;
    await msg("Martda berdim, tilxat bor.");
    assert.ok(await waitFor(x => /^⚖️ Sudya:/.test(x.body.text || ""), 30000));
    const judgeCall = prompts.filter(b => /Play the presiding JUDGE/.test(JSON.stringify(b.messages))).pop();
    assert.match(JSON.stringify(judgeCall.messages), /FUQARO: Martda berdim/);
    sent.length = 0;
    await cb("cp:mf");
    assert.ok(await waitFor(x => /MASHQ NATIJASI/.test(x.body.text || ""), 30000));

    // 🔔 hearing reminder typed in the bot and from the website link
    // dates a month and two months ahead, so the test does not age
    const ahead = days => { const d = new Date(Date.now() + days * 86400000); return { dd: String(d.getUTCDate()).padStart(2, "0"), mo: String(d.getUTCMonth() + 1).padStart(2, "0"), y: d.getUTCFullYear() }; };
    const a1 = ahead(30), a2 = ahead(60);
    sent.length = 0;
    await cb("cp:h");
    await waitFor(x => /Sud majlisi qachon/.test(x.body.text || ""));
    await msg(`${a1.dd}.${a1.mo}.${a1.y} 10:30`);
    assert.ok(await waitFor(x => (x.body.text || "").includes(`Saqlandi: <b>sud majlisi</b> — ${a1.dd}.${a1.mo}.${a1.y} 10:30`)));
    sent.length = 0;
    await msg(`/start hr_${a2.y}${a2.mo}${a2.dd}1400_ru`);
    // a registered user keeps their own language; the link's "_ru" only helps new users
    assert.ok(await waitFor(x => (x.body.text || "").includes(`Saqlandi: <b>sud majlisi</b> — ${a2.dd}.${a2.mo}.${a2.y} 14:00`)));
    sent.length = 0;
    await msg("/eslatmalar");
    assert.ok(await waitFor(x => /Sud majlisi|Судебное заседание/.test(x.body.text || "")));
  } finally {
    child.kill("SIGTERM"); tgMock.close(); gemini.close();
  }
});
