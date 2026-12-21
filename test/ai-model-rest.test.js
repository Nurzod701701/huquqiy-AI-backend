"use strict";
// An overloaded Gemini model (503) is skipped for the next requests, and a
// model that stays silent too long in a streamed chat gives way to the next one.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

test("busy model rests; silent model is skipped in streamed chat", { timeout: 90000 }, async () => {
  const calls = [];
  let primaryMode = "503";
  const mock = http.createServer((req, res) => {
    let body = "";
    req.on("data", c => (body += c));
    req.on("end", () => {
      const j = JSON.parse(body || "{}");
      calls.push(j.model);
      if (j.model === "m-primary") {
        if (primaryMode === "503") { res.writeHead(503, { "content-type": "application/json" }); res.end(JSON.stringify({ error: { message: "high demand" } })); return; }
        if (primaryMode === "silent") { res.writeHead(200, { "content-type": "text/event-stream" }); res.write(": keep-alive\n\n"); return; }
      }
      if (j.stream) {
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.write("data: " + JSON.stringify({ choices: [{ delta: { content: "Javob " + j.model + "\n" } }] }) + "\n\n");
        res.end("data: [DONE]\n\n");
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: "Javob " + j.model } }] }));
    });
  });
  await new Promise(r => mock.listen(0, "127.0.0.1", r));
  const port = 48000 + crypto.randomInt(4001, 6000);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "m-primary", GEMINI_FALLBACK_MODEL: "m-lite", GEMINI_FALLBACK_MODEL_2: "",
      GEMINI_OVERLOAD_RETRIES: "0", GEMINI_STREAM_FIRST_MS: "1500", GEMINI_API_BASE: "http://127.0.0.1:" + mock.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-rest-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  const ask = (msg, stream) => fetch(host + "/ai-chat?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams({ message: msg, history: "[]", ...(stream ? { stream: "1" } : {}) }) });
  try {
    let up = false;
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/ai")).ok) { up = true; break; } } catch (_) {} await delay(150); }
    assert.ok(up);

    let r = await ask("Birinchi savol");
    assert.equal((await r.json()).ok, true);
    assert.deepEqual(calls, ["m-primary", "m-lite"], "503 on the primary, answer from the fallback");

    calls.length = 0;
    r = await ask("Ikkinchi savol");
    assert.equal((await r.json()).ok, true);
    assert.deepEqual(calls, ["m-lite"], "the busy primary is not asked again right away");

    // Silent primary in a streamed chat: after the first-words limit the next model answers.
    const port2 = port + 1;
    const child2 = spawn(process.execPath, ["server.js"], {
      cwd: process.cwd(), stdio: "ignore",
      env: { ...process.env, PORT: String(port2), NODE_ENV: "test", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "m-primary", GEMINI_FALLBACK_MODEL: "m-lite", GEMINI_FALLBACK_MODEL_2: "",
        GEMINI_OVERLOAD_RETRIES: "0", GEMINI_STREAM_FIRST_MS: "1500", GEMINI_API_BASE: "http://127.0.0.1:" + mock.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-rest-" + port2 + ".json" }
    });
    try {
      const host2 = "http://127.0.0.1:" + port2;
      for (let i = 0; i < 80; i++) { try { if ((await fetch(host2 + "/ai")).ok) break; } catch (_) {} await delay(150); }
      primaryMode = "silent"; calls.length = 0;
      const t0 = Date.now();
      r = await fetch(host2 + "/ai-chat?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host2 }, body: new URLSearchParams({ message: "Uchinchi savol", history: "[]", stream: "1" }) });
      const lines = (await r.text()).split("\n").filter(Boolean).map(l => JSON.parse(l));
      assert.equal(lines.at(-1).t, "done");
      assert.match(lines.at(-1).text, /m-lite/);
      assert.deepEqual(calls, ["m-primary", "m-lite"]);
      assert.ok(Date.now() - t0 < 8000, "did not wait for the silent model");
    } finally { child2.kill("SIGTERM"); }
  } finally {
    child.kill("SIGTERM");
    mock.close();
  }
});
