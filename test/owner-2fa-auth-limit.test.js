"use strict";
// Owner second factor (email code) and the per-client auth limiter behind a proxy.
const test = require("node:test"), assert = require("node:assert/strict");
const { spawn } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), net = require("node:net"), crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { guardSensitiveRequest } = require("../security-hardening");

function port() { return new Promise((resolve, reject) => { const s = net.createServer(); s.once("error", reject); s.listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); }); }); }
const sha = t => crypto.createHash("sha256").update(t).digest("hex");
const OWNER = "owner@example.invalid", PASS = "Owner-Test-Pass-2026!";

async function startServer(extraEnv, seed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verius-2fa-")), n = await port(), base = "http://127.0.0.1:" + n;
  const file = path.join(dir, "accounts.json");
  if (seed) fs.writeFileSync(file, JSON.stringify(seed));
  const env = { ...process.env, PORT: String(n), NODE_ENV: "test", DATABASE_URL: "", QOMUS_LOGIN_LIMIT_DATABASE_URL: "", SECURITY_AUDIT_DATABASE_URL: "",
    RESEND_API_KEY: "", SMTP_HOST: "", OWNER_EMAIL: OWNER, OWNER_PASSWORD: PASS, OWNER_2FA: "",
    ACCOUNT_DATA_FILE: file, QOMUS_LOGIN_LIMIT_FILE: path.join(dir, "login.json"), SECURITY_AUDIT_FILE: path.join(dir, "security.jsonl"), ...extraEnv };
  const child = spawn(process.execPath, ["server.js"], { cwd: path.resolve(__dirname, ".."), env, stdio: "ignore" });
  for (let i = 0; i < 70; i++) { if (child.exitCode !== null) break; try { if ((await fetch(base + "/health")).ok) break; } catch (_) {} await delay(150); }
  const post = (p, form, headers = {}) => fetch(base + p, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", origin: base, ...headers }, body: new URLSearchParams(form).toString() });
  return { base, file, post, stop: () => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

test("owner 2FA fails closed when the code email cannot be sent", { timeout: 60000 }, async () => {
  const s = await startServer({});
  try {
    const r = await s.post("/admin/login", { email: OWNER, password: PASS });
    assert.equal(r.status, 503);
    assert.doesNotMatch(r.headers.get("set-cookie") || "", /hq_session=[a-f0-9]/, "no session without the second factor");
    assert.match(await r.text(), /kodi emailga yuborilmadi/);
    const db = JSON.parse(fs.readFileSync(s.file, "utf8"));
    assert.equal(db.sessions.length, 0);
  } finally { s.stop(); }
});

test("owner 2FA: correct code signs in, wrong codes lock, codes are single-use", { timeout: 60000 }, async () => {
  const pending = crypto.randomBytes(24).toString("hex"), code = "482913";
  const seed = { users: [{ id: "OWN-1", email: OWNER, role: "owner", status: "active", emailVerified: true, passwordHash: "x:" + "0".repeat(128),
    adminCodeHash: sha(code + ":" + pending), adminCodeExpiresAt: new Date(Date.now() + 600000).toISOString(), adminCodeAttempts: 0, createdAt: new Date().toISOString() }],
    sessions: [], cases: [], documents: [], conversations: [], notifications: [], consents: [], auditLogs: [], settings: {} };
  const s = await startServer({}, seed);
  try {
    let r = await s.post("/admin/login/verify", { pending, code: "000000" });
    assert.equal(r.status, 401);
    assert.match(await r.text(), /Kod noto‘g‘ri/);
    r = await s.post("/admin/login/verify", { pending: crypto.randomBytes(24).toString("hex"), code });
    assert.equal(r.status, 401, "code is bound to its pending token");
    r = await s.post("/admin/login/verify", { pending, code });
    assert.equal(r.status, 302);
    assert.match(r.headers.get("location") || "", /^\/admin/);
    assert.match(r.headers.get("set-cookie") || "", /hq_session=[a-f0-9]{64}/);
    r = await s.post("/admin/login/verify", { pending, code });
    assert.equal(r.status, 401, "single use");

    // Lockout after 5 wrong codes.
    const db = JSON.parse(fs.readFileSync(s.file, "utf8"));
    const p2 = crypto.randomBytes(24).toString("hex");
    Object.assign(db.users[0], { adminCodeHash: sha("111111:" + p2), adminCodeExpiresAt: new Date(Date.now() + 600000).toISOString(), adminCodeAttempts: 0 });
    s.stop();
    const s2 = await startServer({}, db);
    try {
      for (let i = 0; i < 5; i++) await s2.post("/admin/login/verify", { pending: p2, code: "22222" + i });
      r = await s2.post("/admin/login/verify", { pending: p2, code: "111111" });
      assert.equal(r.status, 401, "locked after 5 wrong attempts even with the right code");
    } finally { s2.stop(); }
  } catch (e) { s.stop(); throw e; }
});

test("OWNER_2FA=off keeps the single-step login (emergency switch)", { timeout: 60000 }, async () => {
  const s = await startServer({ OWNER_2FA: "off" });
  try {
    const r = await s.post("/admin/login", { email: OWNER, password: PASS });
    assert.equal(r.status, 302);
    assert.match(r.headers.get("set-cookie") || "", /hq_session=[a-f0-9]{64}/);
  } finally { s.stop(); }
});

test("auth limiter keys on the client address, not the shared proxy socket", () => {
  delete process.env.QOMUS_PILOT_AUTH_LIMIT; // on by default
  const proxy = "10.0.0.1";
  const req = xff => ({ method: "POST", url: "/login", socket: { remoteAddress: proxy, encrypted: false }, headers: { host: "verius.test", "x-forwarded-for": xff } });
  const res = () => ({ status: 0, headers: {}, writeHead(c, h) { this.status = c; Object.assign(this.headers, h || {}); }, setHeader() {}, end() { this.ended = true; } });
  const a = "203.0.113." + (process.pid % 200), b = "198.51.100." + (process.pid % 200);
  for (let i = 0; i < 12; i++) assert.equal(guardSensitiveRequest(req(a), res()), false);
  const blocked = res();
  assert.equal(guardSensitiveRequest(req(a), blocked), true);
  assert.equal(blocked.status, 429);
  assert.equal(guardSensitiveRequest(req(b), res()), false, "another visitor behind the same proxy is not blocked");
  assert.equal(guardSensitiveRequest(req("evil-spoof, " + b), res()), false, "only the proxy-appended right-most entry counts");
  process.env.QOMUS_PILOT_AUTH_LIMIT = "disabled";
  assert.equal(guardSensitiveRequest(req(a), res()), false, "can be switched off");
  delete process.env.QOMUS_PILOT_AUTH_LIMIT;
});

test("owner can start sign-in from /login; wrong password there stays generic", { timeout: 60000 }, async () => {
  let s = await startServer({});
  try {
    // correct owner credentials on the user login page -> the owner email-code step
    let r = await s.post("/login", { email: OWNER, password: PASS });
    assert.equal(r.status, 503, "goes to the owner flow (code email cannot be sent in tests)");
    assert.match(await r.text(), /kodi emailga yuborilmadi/);
    assert.doesNotMatch(r.headers.get("set-cookie") || "", /hq_session=[a-f0-9]/, "still no session without the code");
    // wrong password for the owner email: same generic answer as any account
    r = await s.post("/login", { email: OWNER, password: "wrong-" + PASS });
    const body = await r.text();
    assert.match(body, /Email yoki parol noto‘g‘ri/);
    assert.doesNotMatch(body, /admin|Owner/i, "does not reveal that this is the admin email");
  } finally { s.stop(); }
  s = await startServer({ OWNER_2FA: "off" });
  try {
    const r = await s.post("/login", { email: OWNER.toUpperCase(), password: PASS });
    assert.equal(r.status, 302);
    assert.match(r.headers.get("location") || "", /^\/admin/);
    assert.match(r.headers.get("set-cookie") || "", /hq_session=[a-f0-9]{64}/);
  } finally { s.stop(); }
});
