"use strict";
// Owner monitoring through the bot: one-time link code from the web admin,
// admin-only /stat and /holat, security signals pushed to the admin chat.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http"), net = require("node:net");
const { spawn } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const admin = require("../telegram-admin");

test("link codes are single-use, expire and limit guessing", () => {
  admin._reset();
  const { code } = admin.createLinkCode("OWN-1");
  assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(admin.consumeLinkCode(1, code.toLowerCase()), true, "case-insensitive");
  assert.equal(admin.consumeLinkCode(1, code), false, "single use");
  for (let i = 0; i < 4; i++) admin.consumeLinkCode(2, "WRONG" + i);
  assert.equal(admin.consumeLinkCode(2, "WRONGX"), false);
  const fresh = admin.createLinkCode("OWN-1").code;
  assert.equal(admin.consumeLinkCode(2, fresh), "limited", "locked after 5 wrong codes, even with a valid one");
});

function port() { return new Promise((res, rej) => { const s = net.createServer(); s.once("error", rej); s.listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => res(n)); }); }); }

test("owner links a chat, gets /stat and /holat, and receives security signals", { timeout: 90000 }, async () => {
  const TOKEN = "555555555:" + "C".repeat(35), OWNER = "owner@example.invalid", PASS = "Owner-Test-Pass-2026!";
  const sent = [];
  const tgMock = http.createServer((req, res) => { let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
    const method = req.url.split("/").pop(), body = JSON.parse(b || "{}");
    sent.push({ method, body });
    const result = method === "getMe" ? { username: "verius_test_bot" } : method === "getWebhookInfo" ? { url: "https://verius.uz/telegram/webhook", pending_update_count: 0 } : true;
    res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result }));
  }); });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verius-tgadm-")), n = await port(), base = "http://127.0.0.1:" + n;
  const child = spawn(process.execPath, ["server.js"], { cwd: path.resolve(__dirname, ".."), stdio: "ignore", env: { ...process.env, PORT: String(n), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
    TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz", DATABASE_URL: "", QOMUS_LOGIN_LIMIT_DATABASE_URL: "", SECURITY_AUDIT_DATABASE_URL: "", RESEND_API_KEY: "", SMTP_HOST: "",
    OWNER_EMAIL: OWNER, OWNER_PASSWORD: PASS, OWNER_2FA: "off", GEMINI_API_KEY: "k",
    ACCOUNT_DATA_FILE: path.join(dir, "a.json"), QOMUS_LOGIN_LIMIT_FILE: path.join(dir, "l.json"), SECURITY_AUDIT_FILE: path.join(dir, "s.jsonl") } });
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = require("../telegram-bot").webhookSecret();
  const hook = update => fetch(base + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify(update) });
  const msg = (chat, text) => ({ update_id: Date.now(), message: { message_id: 1, chat: { id: chat, type: "private" }, from: { id: chat }, text } });
  const waitFor = async (pred, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const h = sent.find(pred); if (h) return h; await delay(100); } return null; };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(base + "/health")).ok) break; } catch {} await delay(150); }
    // a stranger cannot use admin commands
    await hook(msg(500, "/stat"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 500 && /faqat VERIUS admini/.test(x.body.text)));
    // owner gets a one-time code from the web admin
    const login = await fetch(base + "/admin/login", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", origin: base }, body: new URLSearchParams({ email: OWNER, password: PASS }) });
    const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
    const page = await (await fetch(base + "/admin/telegram/link-code?lang=uz", { method: "POST", headers: { cookie, origin: base, "content-type": "application/x-www-form-urlencoded" }, body: "" })).text();
    const code = (page.match(/\/admin ([A-HJ-NP-Z2-9]{8})/) || [])[1];
    assert.ok(code, "code shown to the signed-in owner");
    // the page offers a one-tap Telegram deep link
    assert.match(page, new RegExp("https://t\\.me/verius_test_bot\\?start=adm_" + code));
    // linking through the deep link (/start adm_CODE)
    await hook(msg(700, "/start adm_" + code));
    assert.ok(await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 700 && /Admin ulandi/.test(x.body.text)));
    await hook(msg(700, "/stat"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 700 && /VERIUS — bugun/.test(x.body.text)));
    await hook(msg(700, "/holat"));
    const st = await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 700 && /tizim holati/.test(x.body.text));
    assert.ok(st);
    assert.doesNotMatch(st.body.text, /Owner-Test-Pass|owner@example/);
    // /admin_off asks first; "keep" leaves the chat linked
    await hook(msg(700, "/admin_off"));
    assert.ok(await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 700 && /Rostdan admin uzilsinmi/.test(x.body.text)));
    await hook({ update_id: 9, callback_query: { id: "k", from: { id: 700 }, data: "adm:keep", message: { chat: { id: 700, type: "private" } } } });
    assert.ok(await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 700 && /ulangan holda qoldi/.test(x.body.text)));
    // the code cannot be reused by someone else
    await hook(msg(800, "/admin " + code));
    assert.ok(await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 800 && /noto‘g‘ri yoki muddati/.test(x.body.text)));
    // a wrong admin password produces a security signal in the admin chat
    sent.length = 0;
    await fetch(base + "/admin/login", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", origin: base, "x-forwarded-for": "203.0.113.9" }, body: new URLSearchParams({ email: OWNER, password: "wrong" }) });
    const sig = await waitFor(x => x.method === "sendMessage" && x.body.chat_id === 700 && /Xavfsizlik signali/.test(x.body.text));
    assert.ok(sig, "security signal pushed");
    assert.doesNotMatch(sig.body.text, /203\.0\.113\.9|wrong/);
    assert.ok(!sent.some(x => x.method === "sendMessage" && x.body.chat_id === 800 && /Xavfsizlik/.test(x.body.text)), "only admin chats get signals");
  } finally { child.kill(); tgMock.close(); fs.rmSync(dir, { recursive: true, force: true }); delete process.env.TELEGRAM_BOT_TOKEN; }
});

test("registered bot users: list, age groups, CSV is formula-safe", async () => {
  const metrics = require("../admin-metrics"), AP = require("../admin-pages");
  metrics._reset();
  await metrics.tgRegister(1, { fullName: "Aziz Karimov", username: "aziz", age: 27, lang: "uz" });
  await metrics.tgRegister(2, { fullName: "=cmd Bek", username: null, age: 65, lang: "ru" });
  const reg = await metrics.tgRegisteredList({});
  assert.equal(reg.total, 2);
  assert.equal(reg.groups["25–34"], 1); assert.equal(reg.groups["60+"], 1);
  assert.equal((await metrics.tgRegisteredList({ q: "aziz" })).rows.length, 1);
  const csv = AP.tgUsersCsv(reg.all);
  assert.match(csv, /"'=cmd Bek"/); assert.match(csv, /"aziz"/);
  await metrics.tgDeleteProfile(1);
  assert.equal(await metrics.tgProfile(1), null, "user can delete their data");
  assert.equal((await metrics.tgRegisteredList({})).total, 1);
});
