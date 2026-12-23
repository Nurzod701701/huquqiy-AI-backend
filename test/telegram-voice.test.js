"use strict";
// 🎙 Bot voice messages: downloaded, turned into text, echoed and handled as text.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");

test("voice message becomes a text message", { timeout: 30000 }, async () => {
  const sent = [];
  const tgMock = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      if (req.url.includes("/file/bot")) { res.writeHead(200); res.end(Buffer.alloc(3000, 7)); return; }
      const method = req.url.split("/").pop();
      sent.push({ method, body: JSON.parse(b || "{}") });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, result: method === "getFile" ? { file_path: "voice/file_1.oga" } : true }));
    });
  });
  const gMock = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      res.writeHead(200, { "content-type": "application/json" });
      if (/:generateContent/.test(req.url)) { const j = JSON.parse(b); assert.equal(j.contents[0].parts[1].inline_data.mime_type, "audio/ogg"); res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "/sud" }] } }] })); return; }
      res.end(JSON.stringify({ choices: [{ message: { content: "ok" } }] }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  await new Promise(r => gMock.listen(0, "127.0.0.1", r));
  process.env.TELEGRAM_BOT_TOKEN = "123456789:" + "B".repeat(35);
  process.env.TELEGRAM_API_BASE = "http://127.0.0.1:" + tgMock.address().port;
  process.env.GEMINI_API_KEY = "test";
  process.env.GEMINI_API_BASE = "http://127.0.0.1:" + gMock.address().port;
  const metrics = require("../admin-metrics");
  const orig = metrics.tgProfile;
  metrics.tgProfile = async () => ({ lang: "uz" });
  const bot = require("../telegram-bot");
  try {
    bot._reset();
    await bot.handleUpdate({ message: { message_id: 1, chat: { id: 777, type: "private" }, from: { id: 777, language_code: "uz" }, voice: { file_id: "F1", duration: 5, mime_type: "audio/ogg", file_size: 3000 } } }, { callAI: async () => "ok" });
    const texts = sent.filter(x => x.method === "sendMessage").map(x => x.body.text);
    assert.ok(sent.some(x => x.method === "getFile" && x.body.file_id === "F1"));
    assert.match(texts[0], /^🎙 <i>\/sud<\/i>$/);
    assert.ok(texts.length >= 2, "the heard text is then handled like a typed command");
    sent.length = 0;
    await bot.handleUpdate({ message: { message_id: 2, chat: { id: 777, type: "private" }, from: { id: 777 }, voice: { file_id: "F2", duration: 300 } } }, { callAI: async () => "ok" });
    assert.match(sent.find(x => x.method === "sendMessage").body.text, /2 daqiqa/);
  } finally {
    metrics.tgProfile = orig;
    tgMock.close(); gMock.close();
  }
});
