"use strict";
// 🆘 "Yaqinim ushlandi": timeline engine, website page and Word files, and
// the Telegram flow (no registration needed) with reminders.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const sos = require("../detention-sos");
const H = 3600000;

test("time limits follow the Criminal Procedure Code", () => {
  const t0 = Date.UTC(2026, 11, 11, 20, 0); // 12.12.2026 01:00 Tashkent
  const tl = sos.timeline(t0, t0 + 13 * H);
  const by = id => tl.find(x => x.id === id);
  assert.equal(by("prosecutor").hours, 12);
  assert.equal(by("question").hours, 24);
  assert.equal(by("court_request").hours, 40);
  assert.equal(by("limit").hours, 48);
  assert.equal(by("limit_ext").hours, 96);
  assert.equal(by("limit").dueText, "14.12.2026 01:00");
  assert.equal(by("prosecutor").passed, true);
  assert.equal(by("question").passed, false);
  assert.match(by("limit").law, /226/);
  assert.match(by("court_request").law, /243/);
});

test("Tashkent time parsing and sanity checks", () => {
  const now = Date.UTC(2026, 11, 11, 23, 13); // 12.12.2026 04:13 Tashkent
  assert.equal(sos.fmt(sos.parseLocal("12.12.2026 01:00", now)), "12.12.2026 01:00");
  assert.equal(sos.fmt(sos.parseLocal("03:30", now)), "12.12.2026 03:30");
  assert.equal(sos.fmt(sos.parseLocal("05:00", now)), "11.12.2026 05:00", "a later clock time today means yesterday");
  assert.equal(sos.parseLocal("ertalab", now), null);
  assert.equal(sos.checkMoment(now + 2 * H, now), "future");
  assert.equal(sos.checkMoment(now - 40 * 24 * H, now), "old");
  assert.equal(sos.checkMoment(null, now), "format");
  assert.equal(sos.checkMoment(now - H, now), null);
});

test("documents fill what is known and leave blanks for the rest", () => {
  const txt = sos.documentText("release", { detainee: "Aziz Karimov", detainedText: "10.12.2026 01:00" }, "uz");
  assert.match(txt, /Aziz Karimov 10\.12\.2026 01:00/);
  assert.match(txt, /226-moddasiga/);
  assert.match(txt, /_{10,} prokuroriga/);
  assert.match(sos.documentText("lawyer", {}, "ru"), /ЗАЯВЛЕНИЕ/);
  assert.equal(sos.documentText("nope", {}), null);
  assert.doesNotMatch(sos.documentText("complaint", { detainee: "A\nB" }), /A\nB/, "no line injection");
});

test("website /sos page, Word download, criminal banner and Telegram flow with reminders", { timeout: 120000 }, async () => {
  const TOKEN = "555666999:" + "E".repeat(35);
  const sent = [];
  const tgMock = http.createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const raw = Buffer.concat(chunks);
      sent.push({ method: req.url.split("/").pop(), body: /json/.test(req.headers["content-type"] || "") ? JSON.parse(raw.toString() || "{}") : {}, raw });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  const port = 38000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN, SOS_TICK_MS: "300",
      TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz", GEMINI_API_KEY: "k", ACCOUNT_DATA_FILE: "/tmp/verius-sos-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = require("../telegram-bot").webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = text => post({ message: { message_id: uid, chat: { id: 777, type: "private" }, from: { id: 777 }, text } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 777 }, data, message: { message_id: 5, chat: { id: 777, type: "private" } } } });
  const waitFor = async (pred, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(80); } return null; };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }

    // website
    const page = await (await fetch(host + "/sos?lang=uz&t=1765480000")).text();
    assert.match(page, /Yaqinim ushlandi/);
    assert.match(page, /START=1765480000000/);
    assert.match(page, /lex\.uz\/[^"]*-254639|JPK 226-modda/);
    assert.match(page, /t\.me\/verius_uz_bot\?start=sos_/);
    assert.match(await (await fetch(host + "/criminal?lang=uz")).text(), /href="\/sos\?lang=uz"/);
    assert.match(await (await fetch(host + "/fuqarolar?lang=ru")).text(), /\/sos/);
    const doc = await fetch(host + "/sos/doc?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams({ kind: "lawyer", detainee: "Aziz Karimov", detainedText: "12.12.2026 01:00" }) });
    assert.equal(doc.status, 200);
    assert.match(doc.headers.get("content-type"), /wordprocessingml/);
    assert.equal(Buffer.from(await doc.arrayBuffer()).slice(0, 2).toString(), "PK");
    assert.equal((await fetch(host + "/sos/doc", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: "kind=evil" })).status, 400);

    // bot: works without registration, from the menu text or /sos
    await waitFor(x => x.method === "setWebhook");
    sent.length = 0;
    await msg("/sos");
    const ask = await waitFor(x => /Qachon ushlandi/.test(x.body.text || ""));
    assert.ok(ask, "SOS opens without registration");
    assert.ok(!sent.some(x => /Ismingiz/.test(x.body.text || "")), "no registration prompt");
    sent.length = 0;
    await msg("kecha kechqurun");
    assert.ok(await waitFor(x => /Vaqtni tushunmadim/.test(x.body.text || "")));
    sent.length = 0;
    await cb("sos:t:47"); // not an allowed preset: ignored
    await cb("sos:t:12");
    const tl = await waitFor(x => /48 soatlik muddat tugashiga/.test(x.body.text || ""));
    assert.ok(tl, "timeline shown");
    assert.match(tl.body.text, /12 soat — prokurorga/);
    assert.match(tl.body.text, /👉/);
    const kb = tl.body.reply_markup.inline_keyboard.flat();
    assert.ok(kb.some(b => b.callback_data === "sos:on"));
    assert.ok(kb.some(b => /\/sos\?lang=uz&t=\d+/.test(b.url || "")));

    // Word file in the chat
    sent.length = 0;
    await cb("sos:doc:release");
    const file = await waitFor(x => x.method === "sendDocument");
    assert.ok(file && file.raw.includes(Buffer.from("VERIUS_release.docx")));

    // deep link from the website with an old moment -> reminders fire at once
    sent.length = 0;
    const fortyNineHoursAgo = Math.floor((Date.now() - 47.5 * H) / 1000);
    await msg("/start sos_" + fortyNineHoursAgo);
    assert.ok(await waitFor(x => /48 soatlik muddat tugashiga/.test(x.body.text || "")), "deep link shows the timeline");
    sent.length = 0;
    await cb("sos:on");
    assert.ok(await waitFor(x => /Eslatmalar yoqildi/.test(x.body.text || "")));
    const rem = await waitFor(x => /1 soatdan keyin .* 48 soat tugaydi/.test(x.body.text || ""), 8000);
    assert.ok(rem, "the hour-47 reminder is sent by the scheduler");
    assert.ok(!sent.some(x => /12 soat to‘ladi/.test(x.body.text || "")), "stale reminders (hour 11) are skipped");
    sent.length = 0;
    await cb("sos:stop");
    assert.ok(await waitFor(x => /Ma’lumot o‘chirildi/.test(x.body.text || "")));
  } finally {
    child.kill(); tgMock.close();
  }
});
