"use strict";
// Admin panel: statistics, Telegram, system status, users (search, CSV).
const test = require("node:test"), assert = require("node:assert/strict");
const { spawn } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), net = require("node:net");
const { setTimeout: delay } = require("node:timers/promises");
const metrics = require("../admin-metrics");
const AP = require("../admin-pages");

test("metrics count events and unique visitors without storing identities", async () => {
  metrics._reset();
  metrics.bump("pv:all"); metrics.bump("pv:all"); metrics.bump("ai:chat");
  metrics.bump("bad key!"); // ignored
  metrics.unique("visitors", "1.2.3.4|ua"); metrics.unique("visitors", "1.2.3.4|ua"); metrics.unique("visitors", "5.6.7.8|ua");
  const s = await metrics.series(3);
  const day = s[metrics.today()];
  assert.equal(day["pv:all"], 2);
  assert.equal(day["ai:chat"], 1);
  assert.equal(day["u:visitors"], 2);
  assert.equal(Object.keys(s).length, 3);
  assert.ok(!JSON.stringify(s).includes("1.2.3.4"));
});

test("users CSV neutralises spreadsheet formulas and search filters", () => {
  const users = [{ firstName: "=HYPERLINK(\"x\")", lastName: "A", email: "a@x.uz", role: "user", status: "active", emailVerified: true, createdAt: "2026-01-01" },
    { firstName: "Bob", lastName: "+1", email: "b@x.uz", role: "admin", status: "blocked", emailVerified: false, createdAt: "2026-01-02" }];
  const csv = AP.usersCsv(users);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.match(csv, /"'\+1"/);
  assert.equal(AP.filterUsers(users, "b@x", "all").length, 1);
  assert.equal(AP.filterUsers(users, "", "blocked")[0].firstName, "Bob");
});

test("bar chart is plain SVG and escapes labels", () => {
  const svg = AP.barChart("<b>T</b>", [{ label: "2026-12-01", value: 3 }, { label: "<x>", value: 1 }]);
  assert.match(svg, /<svg viewBox/);
  assert.doesNotMatch(svg, /<script|<b>T<\/b>|<x>/);
});

function port() { return new Promise((res, rej) => { const s = net.createServer(); s.once("error", rej); s.listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => res(n)); }); }); }

test("admin pages: owner only, all sections render, CSV export", { timeout: 90000 }, async () => {
  const OWNER = "owner@example.invalid", PASS = "Owner-Test-Pass-2026!";
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verius-admin-")), n = await port(), base = "http://127.0.0.1:" + n;
  const env = { ...process.env, PORT: String(n), NODE_ENV: "test", DATABASE_URL: "", QOMUS_LOGIN_LIMIT_DATABASE_URL: "", SECURITY_AUDIT_DATABASE_URL: "",
    RESEND_API_KEY: "", SMTP_HOST: "", OWNER_EMAIL: OWNER, OWNER_PASSWORD: PASS, OWNER_2FA: "off", TELEGRAM_BOT_TOKEN: "",
    ACCOUNT_DATA_FILE: path.join(dir, "accounts.json"), QOMUS_LOGIN_LIMIT_FILE: path.join(dir, "login.json"), SECURITY_AUDIT_FILE: path.join(dir, "security.jsonl") };
  const child = spawn(process.execPath, ["server.js"], { cwd: path.resolve(__dirname, ".."), env, stdio: "ignore" });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(base + "/health")).ok) break; } catch {} await delay(150); }
    // anonymous: sent to login, nothing leaked
    for (const p of ["/admin/stats", "/admin/system", "/admin/telegram", "/admin/users.csv"]) {
      const r = await fetch(base + p, { redirect: "manual" });
      assert.equal(r.status, 302, p);
      assert.match(r.headers.get("location") || "", /^\/login/);
    }
    // a visitor page view is counted (browser user agent), a bot is not
    await fetch(base + "/deadlines?lang=uz", { headers: { "user-agent": "Mozilla/5.0 (iPhone)" } });
    await fetch(base + "/deadlines?lang=uz", { headers: { "user-agent": "Googlebot/2.1" } });
    // owner signs in (2FA off in this test)
    const login = await fetch(base + "/admin/login", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", origin: base }, body: new URLSearchParams({ email: OWNER, password: PASS }) });
    const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
    assert.match(cookie, /^hq_session=/);
    const get = p => fetch(base + p, { headers: { cookie }, redirect: "manual" });
    const stats = await (await get("/admin/stats?lang=uz")).text();
    assert.match(stats, /Sayt statistikasi/);
    assert.match(stats, /Muddat kalkulyatori/);
    assert.match(stats, /<svg viewBox/);
    const system = await (await get("/admin/system?lang=uz")).text();
    assert.match(system, /Tizim holati/);
    assert.match(system, /Ma’lumotlar bazasi/);
    assert.doesNotMatch(system, /Owner-Test-Pass|DATABASE_URL=/);
    const tg = await (await get("/admin/telegram?lang=uz")).text();
    assert.match(tg, /O‘chiq — TELEGRAM_BOT_TOKEN yo‘q/);
    const users = await (await get("/admin/users?lang=uz&q=owner")).text();
    assert.match(users, /owner@example\.invalid/);
    const dash = await (await get("/admin?lang=uz")).text();
    assert.match(dash, /Bugungi tashrifchilar/);
    const csv = await get("/admin/users.csv?lang=uz");
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get("content-type"), /text\/csv/);
    assert.match(await csv.text(), /owner@example\.invalid/);
    // broadcast refuses without confirmation, and the bot is off anyway
    const b = await fetch(base + "/admin/telegram/broadcast?lang=uz", { method: "POST", headers: { cookie, origin: base, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ text: "Salom" }) });
    assert.equal(b.status, 400);
    // cross-site POST with the session cookie is rejected
    const x = await fetch(base + "/admin/telegram/broadcast?lang=uz", { method: "POST", headers: { cookie, origin: "https://evil.example", "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ text: "x", confirm: "yes" }) });
    assert.equal(x.status, 403);
  } finally { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
});
