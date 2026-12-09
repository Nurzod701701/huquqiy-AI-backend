"use strict";
// Password policy (registration, reset, change) and equal timing on /forgot-password.
const test = require("node:test"), assert = require("node:assert/strict");
const { spawn } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), net = require("node:net"), crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { passwordProblem, passwordMessage } = require("../password-policy");

test("policy rejects weak passwords and accepts reasonable ones", () => {
  for (const [pw, why] of [["1234567", "short"], ["12345678", "mix"], ["abcdefgh", "mix"], ["password1", "common"], ["Parol123", "common"],
    ["qwerty123", "common"], ["aaaaaaa1", ""], ["ali.valiyev2026", "personal"]]) {
    const got = passwordProblem(pw, { email: "ali.valiyev@example.com", firstName: "Ali", lastName: "Valiyev" });
    if (why) assert.equal(got, why, pw); else assert.equal(typeof got, "string");
  }
  assert.equal(passwordProblem("Tog‘dagi-uy7", {}), "");
  assert.equal(passwordProblem("Москва2026лето", {}), "");
  assert.equal(passwordProblem("x".repeat(201) + "1", {}), "long");
  assert.match(passwordMessage("mix", "ru"), /букву и одну цифру/);
});

function port() { return new Promise((resolve, reject) => { const s = net.createServer(); s.once("error", reject); s.listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); }); }); }

test("HTTP: weak passwords refused on register and change; /forgot-password timing is equal", { timeout: 90000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verius-pw-")), n = await port(), base = "http://127.0.0.1:" + n;
  const salt = crypto.randomBytes(16).toString("hex"), hash = salt + ":" + crypto.scryptSync("Kuchli-parol-77", salt, 64).toString("hex");
  const tok = crypto.randomBytes(32).toString("hex"), now = new Date().toISOString();
  fs.writeFileSync(path.join(dir, "a.json"), JSON.stringify({ users: [{ id: "USR-A", firstName: "Ali", lastName: "Valiyev", email: "ali@example.invalid", role: "user", status: "active", emailVerified: true, passwordHash: hash, createdAt: now }],
    sessions: [{ id: "S1", tokenHash: crypto.createHash("sha256").update(tok).digest("hex"), userId: "USR-A", createdAt: now, expiresAt: new Date(Date.now() + 864e5).toISOString() }],
    cases: [], documents: [], conversations: [], notifications: [], consents: [], auditLogs: [], settings: {} }));
  const env = { ...process.env, PORT: String(n), NODE_ENV: "test", DATABASE_URL: "", QOMUS_LOGIN_LIMIT_DATABASE_URL: "", SECURITY_AUDIT_DATABASE_URL: "", RESEND_API_KEY: "", SMTP_HOST: "",
    RESET_RESPONSE_FLOOR_MS: "700", ACCOUNT_DATA_FILE: path.join(dir, "a.json"), QOMUS_LOGIN_LIMIT_FILE: path.join(dir, "l.json"), SECURITY_AUDIT_FILE: path.join(dir, "s.jsonl") };
  const child = spawn(process.execPath, ["server.js"], { cwd: path.resolve(__dirname, ".."), env, stdio: "ignore" });
  const post = (p, form, headers = {}) => fetch(base + p, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", origin: base, ...headers }, body: new URLSearchParams(form).toString() });
  try {
    for (let i = 0; i < 70; i++) { if (child.exitCode !== null) break; try { if ((await fetch(base + "/health")).ok) break; } catch (_) {} await delay(150); }
    let r = await post("/register", { firstName: "Vali", lastName: "Aliyev", email: "vali@example.invalid", password: "12345678", password2: "12345678", terms: "yes" });
    assert.equal(r.status, 400);
    assert.match(await r.text(), /kamida bitta harf va bitta raqam/);
    r = await post("/register", { firstName: "Vali", lastName: "Aliyev", email: "vali@example.invalid", password: "password1", password2: "password1", terms: "yes" });
    assert.match(await r.text(), /juda oddiy/);

    r = await post("/account/security", { currentPassword: "Kuchli-parol-77", newPassword: "qwerty123", newPassword2: "qwerty123" }, { cookie: "hq_session=" + tok });
    assert.match(await r.text(), /juda oddiy/);
    const stored = JSON.parse(fs.readFileSync(path.join(dir, "a.json"), "utf8")).users[0].passwordHash;
    assert.equal(stored, hash, "weak new password not saved");

    const timed = async email => { const t = Date.now(); const res = await post("/forgot-password", { email }); await res.text(); return { ms: Date.now() - t, status: res.status }; };
    const known = await timed("ali@example.invalid"), unknown = await timed("nobody@example.invalid");
    assert.ok(unknown.ms >= 650, "unknown address waits for the floor: " + unknown.ms);
    assert.ok(known.ms >= 650, "known address waits for the floor: " + known.ms);
    assert.ok(unknown.status === 302 || unknown.status === 200, "normal response still delivered: " + unknown.status);
  } finally { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
});
