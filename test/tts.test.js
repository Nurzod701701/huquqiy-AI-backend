"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");

test("speakable text drops markdown, links and emoji", () => {
  const tts = require("../tts");
  const t = tts.speakable("**Muhim:** 📌 Sudga murojaat qiling.\n- [lex.uz](https://lex.uz/docs/1) 161-modda\n\n\n<b>Oxiri</b>");
  assert.doesNotMatch(t, /\*|https|📌|<b>/);
  assert.match(t, /Muhim: +Sudga murojaat qiling/);
});

test("WAV header wraps raw PCM; RIFF passes through", () => {
  const tts = require("../tts");
  const w = tts.wav(Buffer.alloc(480), 24000);
  assert.equal(w.slice(0, 4).toString(), "RIFF");
  assert.equal(w.readUInt32LE(24), 24000);
  const riff = tts.toWav({ data: w.toString("base64"), mime: "audio/wav" });
  assert.equal(riff.length, w.length);
  const pcm = tts.toWav({ data: Buffer.alloc(800).toString("base64"), mime: "audio/l16; rate=16000" });
  assert.equal(pcm.readUInt32LE(24), 16000);
});

test("speak: Interactions API first, generateContent fallback, cached", { timeout: 20000 }, async () => {
  const hits = [];
  const mock = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      hits.push(req.url); const j = JSON.parse(b || "{}");
      res.writeHead(200, { "content-type": "application/json" });
      if (req.url.endsWith("/interactions")) {
        if (j.model === "gemini-3.8-flash-tts") { res.end(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "text", text: "no audio" }] }] })); return; }
        res.end(JSON.stringify({ status: "failed" })); return;
      }
      assert.deepEqual(j.generationConfig.responseModalities, ["AUDIO"]);
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: Buffer.alloc(2000, 1).toString("base64") } }] } }] }));
    });
  });
  await new Promise(r => mock.listen(0, "127.0.0.1", r));
  process.env.GEMINI_API_KEY = "k"; process.env.GEMINI_API_BASE = "http://127.0.0.1:" + mock.address().port + "/v1beta/openai";
  delete require.cache[require.resolve("../tts")];
  const tts = require("../tts");
  try {
    const out = await tts.speak("Qarzni undirish uchun sudga da’vo arizasi beriladi.");
    assert.equal(out.slice(0, 4).toString(), "RIFF");
    assert.equal(out.length, 2044);
    assert.ok(hits[0].endsWith("/v1beta/interactions"));
    assert.ok(hits.some(h => /gemini-3\.1-flash-tts-preview:generateContent$/.test(h)));
    const n = hits.length;
    await tts.speak("Qarzni undirish uchun sudga da’vo arizasi beriladi.");
    assert.equal(hits.length, n, "second play comes from the cache");
  } finally { mock.close(); }
});

test("speak endpoint returns audio/wav", async () => {
  const chat = require("../ai-chat");
  const out = {};
  const res = { writeHead: (c, h) => { out.code = c; out.h = h; }, end: b => { out.body = b; } };
  const req = { headers: {}, socket: { remoteAddress: "10.1.2.250" } };
  await chat.speakAnswer(req, res, { readForm: async () => ({ text: "Salom" }), sendJson: () => assert.fail("json") }, { speak: async () => Buffer.from("RIFFxxxx") });
  assert.equal(out.code, 200);
  assert.equal(out.h["Content-Type"], "audio/wav");
});
