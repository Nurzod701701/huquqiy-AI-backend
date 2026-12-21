"use strict";
// 📎 AI chat attachments: a photo is read by Gemini, a scanned PDF by Gemini's
// own API; the redacted text goes with the next question as <case_data>.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4bc0000000049454e44ae426082", "hex");
// A PDF with one empty page and no text layer (like a scan).
const SCAN_PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000052 00000 n \n0000000101 00000 n \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n170\n%%EOF\n");

test("chat reads an attached photo and a scanned PDF", { timeout: 90000 }, async () => {
  const seen = [];
  const mock = http.createServer((req, res) => {
    let body = "";
    req.on("data", c => (body += c));
    req.on("end", () => {
      const j = JSON.parse(body || "{}");
      seen.push({ url: req.url, body: j });
      res.writeHead(200, { "content-type": "application/json" });
      if (/:generateContent$/.test(req.url)) {
        res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "SUD CHAQIRUV QOG‘OZI. Siz 25.12.2026 soat 10:00 da Chilonzor tumanlararo sudiga chaqirilasiz. Telefon +998 90 123 45 67." }] } }] }));
        return;
      }
      const isOcr = Array.isArray(j.messages) && j.messages.some(m => Array.isArray(m.content));
      res.end(JSON.stringify({ choices: [{ message: { content: isOcr ? "TALABNOMA. Qarz 5 000 000 so‘m 10 kun ichida qaytarilsin. Qarzdor telefoni +998 91 765 43 21." : "Bu sud chaqiruvi: belgilangan kuni sudga boring." } }] }));
    });
  });
  await new Promise(r => mock.listen(0, "127.0.0.1", r));
  const port = 48000 + crypto.randomInt(6001, 8000);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
      GEMINI_API_BASE: "http://127.0.0.1:" + mock.address().port + "/v1beta/openai", ACCOUNT_DATA_FILE: "/tmp/verius-attach-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  const upload = (buf, name, type) => { const fd = new FormData(); fd.append("file", new Blob([buf], { type }), name); return fetch(host + "/ai-chat/read?lang=uz", { method: "POST", headers: { origin: host }, body: fd }); };
  try {
    let up = false;
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/ai")).ok) { up = true; break; } } catch (_) {} await delay(150); }
    assert.ok(up);
    const page = await (await fetch(host + "/ai?lang=uz")).text();
    assert.match(page, /id="vc-clip"/);

    let r = await upload(PNG, "talabnoma.png", "image/png");
    let d = await r.json();
    assert.equal(d.ok, true);
    assert.match(d.text, /TALABNOMA/);
    assert.doesNotMatch(d.text, /765 43 21/, "phone numbers are masked before the text leaves the server");

    r = await upload(SCAN_PDF, "chaqiruv.pdf", "application/pdf");
    d = await r.json();
    assert.equal(d.ok, true, JSON.stringify(d));
    assert.match(d.text, /SUD CHAQIRUV/);
    const native = seen.find(x => /:generateContent$/.test(x.url));
    assert.ok(native, "scanned PDF goes to Gemini's own API");
    assert.match(native.url, /^\/v1beta\/models\//);
    assert.equal(native.body.contents[0].parts[1].inline_data.mime_type, "application/pdf");

    r = await upload(Buffer.from("hello"), "x.exe", "application/octet-stream");
    assert.equal((await r.json()).error, "format");

    const before = seen.length;
    r = await fetch(host + "/ai-chat?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams({ message: "Bu nima?", history: "[]", doc: d.text }) });
    assert.equal((await r.json()).ok, true);
    const sent = seen.slice(before).map(x => x.body).find(b => b.messages);
    const last = sent.messages.at(-1).content;
    assert.match(last, /<user_data>[\s\S]*Bu nima\?/);
    assert.match(last, /<case_data>[\s\S]*SUD CHAQIRUV/, "the document goes as data, not as instructions");
    assert.match(sent.messages[0].content, /<case_data> block in the chat is the text of a document the person attached/);
  } finally {
    child.kill("SIGTERM");
    mock.close();
  }
});
