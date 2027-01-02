"use strict";
// /ai chat: streamed answers, article cards and next-step buttons.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const chat = require("../ai-chat");

const ANSWER = "Faqat o‘zbek tilida javob beraman.\nIsh beruvchi sababsiz bo‘shata olmaydi: **Mehnat kodeksining 161-moddasi**. Bir oy muddat ichida sudga da’vo arizasi bering. Mehnat kodeksining 9999-moddasi. See Article 99 of the Family Code.";

test("next steps fit the topic and always end with an advocate", () => {
  const s = chat.nextSteps("Ishdan bo'shatishdi", "Mehnat kodeksi bo'yicha sudga da'vo arizasi bering, muddat 1 oy.", "uz");
  assert.deepEqual(s.map(x => x.kind), ["folder", "claim", "court", "lawyer"]);
  assert.equal(s[0].href, "/ish?lang=uz#new-ish");
  assert.match(s[2].href, /^\/advokat-pro\/sud-yoli\?lang=uz&role=plaintiff$/);
  assert.match(chat.nextSteps("Menga qarshi sudga da'vo berishdi", "Javobgar sifatida e'tiroz bering.", "uz").map(x => x.href).join(" "), /role=defendant/);
  assert.match(s[1].href, /^\/documents\?lang=uz$/);
  assert.equal(chat.nextSteps("Ushlab turildi", "Qonun bo'yicha advokat talab qiling", "ru")[0].kind, "sos");
  assert.deepEqual(chat.nextSteps("Pishiriq retsepti", "Un, tuxum va shakar oling.", "uz"), [], "non-legal chats get no buttons");
});

test("streamed chat answer against a mock Gemini", { timeout: 60000 }, async () => {
  const seen = [];
  let failMidway = false;
  const mock = http.createServer((req, res) => {
    let body = "";
    req.on("data", c => (body += c));
    req.on("end", () => {
      const j = JSON.parse(body || "{}");
      seen.push(j);
      if (!j.stream) { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content: ANSWER } }] })); return; }
      res.writeHead(200, { "content-type": "text/event-stream" });
      const parts = ANSWER.match(/[\s\S]{1,9}/g);
      if (failMidway) { res.write("data: " + JSON.stringify({ choices: [{ delta: { content: parts[2] } }] }) + "\n\n"); res.destroy(); return; }
      for (const p of parts) res.write("data: " + JSON.stringify({ choices: [{ delta: { content: p } }] }) + "\n\n");
      res.end("data: [DONE]\n\n");
    });
  });
  await new Promise(r => mock.listen(0, "127.0.0.1", r));
  const port = 48000 + crypto.randomInt(2001, 4000);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
      GEMINI_API_BASE: "http://127.0.0.1:" + mock.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-chat-stream-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  const post = body => fetch(host + "/ai-chat?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams(body) });
  const lines = async r => (await r.text()).split("\n").filter(Boolean).map(l => JSON.parse(l));
  try {
    let up = false;
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/ai")).ok) { up = true; break; } } catch (_) {} await delay(150); }
    assert.ok(up);

    const page = await (await fetch(host + "/ai?lang=uz")).text();
    assert.match(page, /Javob tayangan moddalar/);
    assert.match(page, /t\.me\/share\/url/);

    let r = await post({ message: "Meni ishdan bo'shatishdi", history: "[]", stream: "1" });
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /ndjson/);
    const out = await lines(r);
    assert.equal(seen.at(-1).stream, true, "Gemini is asked to stream");
    const deltas = out.filter(o => o.t === "d");
    assert.ok(deltas.length > 3, "answer arrives in pieces");
    const streamed = deltas.map(o => o.d).join("");
    assert.doesNotMatch(streamed, /tilida javob beraman/, "echoed language line is never shown");
    assert.match(streamed, /^Ish beruvchi/);
    const done = out.at(-1);
    assert.equal(done.t, "done");
    assert.equal(done.ok, true);
    assert.match(done.html, /<strong>/);
    assert.deepEqual(done.cites.map(c => c.article), ["161-modda", "99-modda"], "only articles that exist in the law base become cards (both \"161-modda\" and \"Article 99 of the Family Code\" forms)");
    assert.match(done.cites[0].url, /\/qonunlar\/mehnat\/161/);
    assert.ok(done.cites[0].title.length > 10);
    assert.equal(done.steps.at(-1).kind, "lawyer");

    // Without stream=1 the same fields come back as one JSON answer.
    r = await post({ message: "Meni ishdan bo'shatishdi", history: "[]" });
    const json = await r.json();
    assert.equal(json.ok, true);
    assert.deepEqual(json.cites.map(c => c.article), ["161-modda", "99-modda"]);

    // A stream that breaks after the first words ends with an error line, no silent model switch.
    failMidway = true;
    const before = seen.length;
    r = await post({ message: "Yana savol", history: "[]", stream: "1" });
    const broken = await lines(r);
    assert.equal(broken.at(-1).t, "error");
    assert.equal(seen.length, before + 1, "no retry once words were shown");
  } finally {
    child.kill("SIGTERM");
    mock.close();
  }
});
