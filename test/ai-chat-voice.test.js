"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const chat = require("../ai-chat");
const ins = require("../doc-insight");

function req(body, type, ip) {
  const r = Readable.from([body]);
  r.headers = { "content-type": type };
  r.socket = { remoteAddress: ip || "10.9.8." + Math.floor(Math.random() * 200) };
  r.connection = r.socket;
  return r;
}
function capture() { const out = {}; return { out, deps: { sendJson: (res, body, code) => { out.body = body; out.code = code || 200; } } }; }

test("voice question is turned into text", async () => {
  const { out, deps } = capture();
  let seen = null;
  await chat.readVoice(req(Buffer.alloc(4000, 1), "audio/webm;codecs=opus"), {}, deps, { transcribe: async (buf, type) => { seen = [buf.length, type]; return "  Qo‘shnim qarzini qaytarmayapti,\nnima qilay?  "; } });
  assert.deepEqual(seen, [4000, "audio/webm"]);
  assert.equal(out.body.ok, true);
  assert.equal(out.body.text, "Qo‘shnim qarzini qaytarmayapti, nima qilay?");
});

test("voice: wrong type, too short and empty speech are refused", async () => {
  let c = capture();
  await chat.readVoice(req(Buffer.alloc(4000, 1), "text/plain"), {}, c.deps, { transcribe: async () => "x" });
  assert.equal(c.out.code, 415);
  c = capture();
  await chat.readVoice(req(Buffer.alloc(200, 1), "audio/ogg"), {}, c.deps, { transcribe: async () => "x" });
  assert.equal(c.out.body.error, "short");
  c = capture();
  await chat.readVoice(req(Buffer.alloc(4000, 1), "audio/ogg"), {}, c.deps, { transcribe: async () => { throw new Error("AI_EMPTY"); } });
  assert.equal(c.out.body.error, "short");
});

test("audio formats accepted by the transcriber", async () => {
  await assert.rejects(ins.transcribeAudio(Buffer.alloc(10), "video/mp4"), /UNSUPPORTED_FORMAT/);
  for (const t of ["audio/webm", "audio/ogg", "audio/mp4"]) assert.ok(ins.AUDIO_TYPES.includes(t));
});

test("chat page has a hidden-until-supported mic button and its strings", () => {
  for (const lang of ["uz", "ru", "en"]) {
    const html = chat.page(lang, (...a) => a.join("\n"));
    assert.match(html, /id="vc-mic"[^>]*hidden/);
    assert.match(html, /\/ai-chat\/voice/);
  }
});
