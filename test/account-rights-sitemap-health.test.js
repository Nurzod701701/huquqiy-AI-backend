"use strict";
// Real HTTP: data export, account deletion, sitemap.xml and /health?deep=1,
// against a disposable file-backed account store.
const test = require("node:test"), assert = require("node:assert/strict");
const { spawn } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), net = require("node:net"), crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { exportUserData, deleteUserData } = require("../account-rights");

function port() { return new Promise((resolve, reject) => { const s = net.createServer(); s.once("error", reject); s.listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); }); }); }
const hashPassword = (pw, salt = crypto.randomBytes(16).toString("hex")) => salt + ":" + crypto.scryptSync(pw, salt, 64).toString("hex");
const sha = t => crypto.createHash("sha256").update(t).digest("hex");

function seed() {
  const now = new Date().toISOString(), later = new Date(Date.now() + 86400000).toISOString();
  const tokA = crypto.randomBytes(32).toString("hex"), tokB = crypto.randomBytes(32).toString("hex"), tokO = crypto.randomBytes(32).toString("hex");
  const user = (id, email, role) => ({ id, firstName: id, lastName: "Test", email, role, status: "active", emailVerified: true, passwordHash: hashPassword("Parol12345"), resetCodeHash: "secret", createdAt: now });
  const db = {
    users: [user("USR-A", "a@example.invalid", "user"), user("USR-B", "b@example.invalid", "user"), user("USR-O", "o@example.invalid", "owner")],
    sessions: [["USR-A", tokA], ["USR-B", tokB], ["USR-O", tokO]].map(([userId, t], i) => ({ id: "SES-" + i, tokenHash: sha(t), userId, createdAt: now, expiresAt: later })),
    cases: [{ id: "C1", userId: "USR-A", title: "A ishi" }, { id: "C2", userId: "USR-B", title: "B ishi" }],
    documents: [{ id: "D1", userId: "USR-A", title: "A hujjati", text: "x" }],
    conversations: [{ id: "K1", userId: "USR-A", title: "A chat" }],
    notifications: [], consents: [{ userId: "USR-A", version: "v1" }],
    auditLogs: [{ id: "L1", userId: "USR-A", action: "login", meta: { ip: "1.2.3.4" }, createdAt: now }],
    settings: { advokatWorkspaces: { "USR-A": { clients: [1] }, "USR-B": { clients: [2] } } }
  };
  return { db, tokA, tokB, tokO };
}

test("account-rights: export hides secrets, delete removes only that user, owner is protected", () => {
  const { db } = seed();
  const out = exportUserData(db, "USR-A");
  assert.equal(out.profile.email, "a@example.invalid");
  assert.ok(!("passwordHash" in out.profile) && !("resetCodeHash" in out.profile));
  assert.deepEqual(out.cases.map(c => c.id), ["C1"]);
  assert.equal(out.advokatWorkspace.clients[0], 1);
  assert.ok(!JSON.stringify(out).includes("1.2.3.4"), "audit meta (IP) is not exported");
  assert.equal(deleteUserData(db, "USR-O"), false);
  assert.equal(deleteUserData(db, "USR-A"), true);
  assert.deepEqual(db.users.map(u => u.id), ["USR-B", "USR-O"]);
  assert.deepEqual(db.cases.map(c => c.id), ["C2"]);
  assert.equal(db.documents.length + db.conversations.length + db.consents.length, 0);
  assert.ok(!db.sessions.some(s => s.userId === "USR-A"));
  assert.ok(!("USR-A" in db.settings.advokatWorkspaces) && "USR-B" in db.settings.advokatWorkspaces);
  assert.equal(db.auditLogs[0].userId, null);
  assert.deepEqual(db.auditLogs[0].meta, {});
});

test("HTTP: sitemap, deep health, data export and account deletion", { timeout: 90000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verius-rights-")), n = await port(), base = "http://127.0.0.1:" + n;
  const { db, tokA, tokB, tokO } = seed();
  const file = path.join(dir, "accounts.json");
  fs.writeFileSync(file, JSON.stringify(db));
  const env = { ...process.env, PORT: String(n), NODE_ENV: "test", DATABASE_URL: "", QOMUS_LOGIN_LIMIT_DATABASE_URL: "", SECURITY_AUDIT_DATABASE_URL: "", GEMINI_API_KEY: "test-key", GEMINI_API_KEY_2: "", ACCOUNT_DATA_FILE: file, QOMUS_LOGIN_LIMIT_FILE: path.join(dir, "login.json"), SECURITY_AUDIT_FILE: path.join(dir, "security.jsonl") };
  const child = spawn(process.execPath, ["server.js"], { cwd: path.resolve(__dirname, ".."), env, stdio: "ignore" });
  const req = (p, opt = {}) => fetch(base + p, { redirect: "manual", signal: AbortSignal.timeout(8000), ...opt });
  const post = (p, tok, form) => req(p, { method: "POST", headers: { cookie: "hq_session=" + tok, origin: base, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form).toString() });
  try {
    let ready = false;
    for (let i = 0; i < 70; i++) { if (child.exitCode !== null) break; try { if ((await req("/health")).status === 200) { ready = true; break; } } catch (_) {} await delay(150); }
    assert.ok(ready, "server did not become ready");

    const ix = await (await req("/sitemap.xml")).text();
    assert.match(ix, /<sitemapindex[\s\S]*https:\/\/verius\.uz\/sitemap-pages\.xml[\s\S]*https:\/\/verius\.uz\/sitemap-laws-fuqarolik\.xml/);
    const sm = await req("/sitemap-pages.xml"), xml = await sm.text();
    assert.equal(sm.status, 200);
    assert.equal((await req("/sitemap-laws-nope.xml")).status, 404);
    assert.match(xml, /<urlset[\s\S]*https:\/\/verius\.uz\/fuqarolar\?lang=ru/);
    assert.ok(!xml.includes("/account") && !xml.includes("/admin"));
    assert.match(await (await req("/robots.txt")).text(), /Sitemap: https:\/\/verius\.uz\/sitemap\.xml/);

    const shallow = await (await req("/health")).json();
    assert.equal(shallow.ok, true);
    assert.equal(shallow.checks, undefined, "plain /health stays minimal");
    const deep = await (await req("/health?deep=1")).json();
    assert.equal(deep.ok, true);
    assert.equal(deep.checks.accountStore.ok, true);
    assert.equal(deep.checks.ai.backupKey, false);
    assert.ok(!JSON.stringify(deep).includes("test-key"), "no secret values in health output");

    assert.equal((await req("/account/data-export")).status, 302, "export requires sign-in");
    const ex = await req("/account/data-export", { headers: { cookie: "hq_session=" + tokA } });
    assert.equal(ex.status, 200);
    assert.match(ex.headers.get("content-disposition") || "", /attachment/);
    const data = await ex.json();
    assert.equal(data.profile.id, "USR-A");
    assert.ok(!JSON.stringify(data).includes("passwordHash"));
    assert.ok(!JSON.stringify(data).includes("B ishi"), "other users' data never exported");

    const settings = await (await req("/account/settings?lang=uz", { headers: { cookie: "hq_session=" + tokA } })).text();
    assert.ok(settings.includes('action="/account/delete?lang=uz"') && settings.includes("/account/data-export"));

    let r = await post("/account/delete?lang=uz", tokA, { password: "noto'g'ri", confirm: "yes" });
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Parol noto‘g‘ri/);
    r = await post("/account/delete?lang=uz", tokA, { password: "Parol12345" });
    assert.match(await r.text(), /tasdiqlash belgilanmagan/);
    assert.ok(JSON.parse(fs.readFileSync(file, "utf8")).users.some(u => u.id === "USR-A"), "nothing deleted without confirmation");

    r = await req("/account/delete?lang=uz", { method: "POST", headers: { cookie: "hq_session=" + tokA, origin: "https://evil.example", "content-type": "application/x-www-form-urlencoded" }, body: "password=Parol12345&confirm=yes" });
    assert.notEqual(r.status, 302, "cross-site delete is refused");
    assert.ok(JSON.parse(fs.readFileSync(file, "utf8")).users.some(u => u.id === "USR-A"));

    r = await post("/account/delete?lang=uz", tokO, { password: "Parol12345", confirm: "yes" });
    assert.match(await r.text(), /Owner akkauntini/);

    r = await post("/account/delete?lang=uz", tokA, { password: "Parol12345", confirm: "yes" });
    assert.equal(r.status, 302);
    assert.match(r.headers.get("set-cookie") || "", /hq_session=;/);
    const after = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.deepEqual(after.users.map(u => u.id).sort(), ["USR-B", "USR-O"]);
    assert.ok(!JSON.stringify(after).includes("A hujjati"));
    assert.ok(after.cases.some(c => c.id === "C2"), "other users untouched");
    assert.equal((await req("/account", { headers: { cookie: "hq_session=" + tokA } })).status, 302, "old session no longer works");
    assert.equal((await req("/account", { headers: { cookie: "hq_session=" + tokB } })).status, 200, "other user still signed in");
  } finally { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
});
