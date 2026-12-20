"use strict";
// "Advokatga murojaat": citizen request -> admin -> advocate, over real HTTP with a file database.
const test = require("node:test"), assert = require("node:assert/strict");
const { spawn } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), net = require("node:net"), crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const LR = require("../lawyer-requests");
const rights = require("../account-rights");

function port() { return new Promise((resolve, reject) => { const s = net.createServer(); s.once("error", reject); s.listen(0, "127.0.0.1", () => { const n = s.address().port; s.close(() => resolve(n)); }); }); }
const hash = (v, salt = crypto.randomBytes(16).toString("hex")) => salt + ":" + crypto.scryptSync(String(v), salt, 64).toString("hex");
const sha = t => crypto.createHash("sha256").update(t).digest("hex");
const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), past = "2020-01-01";
const good = { area: "labor", region: "Toshkent shahri", text: "Ish beruvchi meni ogohlantirmasdan ishdan bo‘shatdi va oxirgi oylik maoshni bermadi.", phone: "90 123 45 67", consent: "on" };

test("request validation, phone format, listing and daily limit", () => {
  const db = { lawyers: [
    { id: "ADV-A", fullName: "Aliyev Anvar", active: true, paidUntil: future, region: "Toshkent shahri", areas: ["labor"], phone: "+998901112233" },
    { id: "ADV-B", fullName: "Expired Lawyer", active: true, paidUntil: past, region: "Toshkent shahri", areas: [], phone: "+998901112244" },
    { id: "ADV-C", fullName: "Inactive Lawyer", active: false, paidUntil: future, region: "Toshkent shahri", areas: [], phone: "+998901112255" }], lawyerRequests: [] };
  assert.deepEqual(LR.listedLawyers(db).map(l => l.id), ["ADV-A"], "only active advocates with a running subscription are listed");
  assert.equal(LR.normPhone("+998 (90) 123-45-67"), "+998901234567");
  assert.equal(LR.normPhone("901234567"), "+998901234567");
  assert.equal(LR.normPhone("12345"), null);
  const ok = LR.validateRequest(db, "USR-1", good);
  assert.ok(ok.request); assert.equal(ok.request.phone, "+998901234567"); assert.equal(ok.request.status, "new");
  assert.equal(LR.validateRequest(db, "USR-1", { ...good, text: "qisqa" }).error, "short");
  assert.equal(LR.validateRequest(db, "USR-1", { ...good, consent: "" }).error, "consent");
  assert.equal(LR.validateRequest(db, "USR-1", { ...good, region: "Mars" }).error, "region");
  assert.equal(LR.validateRequest(db, "USR-1", { ...good, lawyer: "ADV-B" }).error, "lawyer", "an expired advocate cannot be chosen");
  assert.equal(LR.validateRequest(db, "USR-1", { ...good, lawyer: "ADV-A" }).request.lawyerId, "ADV-A");
  for (let i = 0; i < LR.DAILY_LIMIT; i++) db.lawyerRequests.push({ ...LR.validateRequest(db, "USR-1", good).request });
  assert.equal(LR.validateRequest(db, "USR-1", good).error, "limit");
  assert.ok(LR.validateRequest(db, "USR-2", good).request, "the limit is per user");
  // the Telegram note to admins carries no personal data
  const note = LR.adminNote(ok.request, db);
  assert.doesNotMatch(note, /90 ?123|ogohlantirmasdan|Aliyev/);
  assert.match(note, /Mehnat/);
});

test("admin: advocate form and request status rules", () => {
  const db = { lawyers: [], lawyerRequests: [] };
  assert.equal(LR.saveLawyer(db, { fullName: "Ab", license: "1", region: "Toshkent shahri", phone: "901112233" }).error, "name");
  const r = LR.saveLawyer(db, { fullName: "Karimova Dilnoza", license: "AB-1234", region: "Samarqand viloyati", phone: "+998 91 222 33 44", areas: ["family", "nonsense", "family"], paidUntil: future, active: "on" });
  assert.ok(r.lawyer); assert.deepEqual(r.lawyer.areas, ["family"]); assert.equal(r.lawyer.phone, "+998912223344");
  const edit = LR.saveLawyer(db, { id: r.lawyer.id, fullName: "Karimova Dilnoza", license: "AB-1234", region: "Samarqand viloyati", phone: "912223344", areas: "labor", paidUntil: future });
  assert.equal(db.lawyers.length, 1); assert.equal(edit.lawyer.active, false); assert.deepEqual(edit.lawyer.areas, ["labor"]);
  db.lawyerRequests.push({ id: "MUR-1", status: "new" });
  assert.equal(LR.updateRequest(db, { id: "MUR-1", status: "forwarded" }), "needLawyer");
  assert.equal(LR.updateRequest(db, { id: "MUR-1", status: "bogus" }), "status");
  assert.equal(LR.updateRequest(db, { id: "MUR-1", status: "forwarded", lawyer: r.lawyer.id, note: "x".repeat(900) }), null);
  assert.equal(db.lawyerRequests[0].assignedLawyerId, r.lawyer.id); assert.equal(db.lawyerRequests[0].adminNote.length, 500);
  // pages escape what users typed
  const html = LR.adminLawyersPage("uz", { lawyers: [{ ...r.lawyer, fullName: "<script>x</script>" }] });
  assert.doesNotMatch(html, /<script>x/);
});

test("account export and deletion include advocate requests", () => {
  const db = { users: [{ id: "U1", role: "user", email: "a@b.c" }], sessions: [], cases: [], documents: [], conversations: [], notifications: [], consents: [], auditLogs: [],
    lawyerRequests: [{ id: "MUR-1", userId: "U1" }, { id: "MUR-2", userId: "U2" }] };
  assert.deepEqual(rights.exportUserData(db, "U1").lawyerRequests.map(r => r.id), ["MUR-1"]);
  rights.deleteUserData(db, "U1");
  assert.deepEqual(db.lawyerRequests.map(r => r.id), ["MUR-2"]);
});

test("citizen sends a request, admin passes it to an advocate, citizen sees who will call", { timeout: 90000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verius-lawyer-")), n = await port(), base = "http://127.0.0.1:" + n;
  const userToken = crypto.randomBytes(32).toString("hex"), adminToken = crypto.randomBytes(32).toString("hex");
  const exp = new Date(Date.now() + 3600000).toISOString(), now = new Date().toISOString();
  fs.writeFileSync(path.join(dir, "data.json"), JSON.stringify({
    users: [{ id: "USR-C", firstName: "Citizen", lastName: "One", email: "citizen@example.invalid", passwordHash: hash("x-Password-1"), role: "user", status: "active", emailVerified: true },
      { id: "USR-A", firstName: "Admin", lastName: "One", email: "admin@example.invalid", passwordHash: hash("x-Password-2"), role: "admin", status: "active", emailVerified: true }],
    sessions: [{ id: "S1", tokenHash: sha(userToken), userId: "USR-C", createdAt: now, expiresAt: exp }, { id: "S2", tokenHash: sha(adminToken), userId: "USR-A", createdAt: now, expiresAt: exp }],
    lawyers: [{ id: "ADV-A", fullName: "Aliyev Anvar", license: "AB-1", region: "Toshkent shahri", areas: ["labor"], phone: "+998901112233", active: true, paidUntil: future }],
    cases: [], documents: [], conversations: [], notifications: [], consents: [], auditLogs: [], settings: {} }));
  const child = spawn(process.execPath, ["server.js"], { cwd: path.resolve(__dirname, ".."), stdio: "ignore",
    env: { ...process.env, PORT: String(n), NODE_ENV: "test", DATABASE_URL: "", QOMUS_LOGIN_LIMIT_DATABASE_URL: "", SECURITY_AUDIT_DATABASE_URL: "", QOMUS_ACCOUNT_STORE: "", TELEGRAM_BOT_TOKEN: "",
      ACCOUNT_DATA_FILE: path.join(dir, "data.json"), QOMUS_LOGIN_LIMIT_FILE: path.join(dir, "limits.json"), RESEND_API_KEY: "", SMTP_HOST: "" } });
  const req = (p, token, body) => fetch(base + p, { method: body ? "POST" : "GET", redirect: "manual", signal: AbortSignal.timeout(30000),
    headers: { ...(token ? { Cookie: "hq_session=" + token } : {}), ...(body ? { "Content-Type": "application/x-www-form-urlencoded", Origin: base } : {}) }, body: body ? new URLSearchParams(body) : undefined });
  const db = () => JSON.parse(fs.readFileSync(path.join(dir, "data.json"), "utf8"));
  try {
    let up = false;
    for (let i = 0; i < 200; i++) { try { if ((await req("/health")).ok) { up = true; break; } } catch (_) {} await delay(150); }
    assert.ok(up, "server did not start");

    let r = await req("/account/advokatga-murojaat?lang=uz");
    assert.equal(r.status, 302, "sign-in required"); assert.match(r.headers.get("location"), /^\/login\?lang=uz&next=%2Faccount%2Fadvokatga-murojaat/);
    r = await req("/account/advokatga-murojaat?lang=ru", userToken);
    assert.equal(r.status, 200);
    let html = await r.text();
    assert.match(html, /Обращение к адвокату/); assert.match(html, /Aliyev Anvar — Toshkent shahri/);
    assert.match(await (await req("/fuqarolar?lang=uz")).text(), /href="\/account\/advokatga-murojaat\?lang=uz"/, "citizen home links to it");

    r = await req("/account/advokatga-murojaat?lang=uz", userToken, { ...good, phone: "abc" });
    assert.equal(r.status, 400); html = await r.text();
    assert.match(html, /Telefon raqamini/); assert.match(html, /oxirgi oylik maoshni bermadi/, "typed text is kept after an error");
    r = await req("/account/advokatga-murojaat?lang=uz", userToken, { ...good, lawyer: "ADV-A" });
    assert.equal(r.status, 302); assert.equal(r.headers.get("location"), "/account/murojaatlar?lang=uz&sent=1");
    const saved = db().lawyerRequests;
    assert.equal(saved.length, 1); assert.equal(saved[0].userId, "USR-C"); assert.equal(saved[0].lawyerId, "ADV-A"); assert.equal(saved[0].phone, "+998901234567");
    html = await (await req("/account/murojaatlar?lang=uz&sent=1", userToken)).text();
    assert.match(html, /Murojaatingiz qabul qilindi/); assert.match(html, /Yangi/); assert.doesNotMatch(html, /\+998901112233/, "advocate phone hidden until passed on");

    assert.equal((await req("/admin/murojaatlar?lang=uz", userToken)).status, 403, "citizens cannot open the admin list");
    html = await (await req("/admin/murojaatlar?lang=uz", adminToken)).text();
    assert.match(html, /oxirgi oylik maoshni bermadi/); assert.match(html, /\+998901234567/); assert.match(html, /Fuqaro tanlagan advokat:/);
    r = await req("/admin/murojaatlar?lang=uz", adminToken, { id: saved[0].id, status: "forwarded", lawyer: "", note: "" });
    assert.equal(r.status, 400);
    r = await req("/admin/murojaatlar?lang=uz", adminToken, { id: saved[0].id, status: "forwarded", lawyer: "ADV-A", note: "qo‘ng‘iroq qilindi" });
    assert.equal(r.status, 200);
    assert.equal(db().lawyerRequests[0].status, "forwarded");
    html = await (await req("/account/murojaatlar?lang=uz", userToken)).text();
    assert.match(html, /Advokatga berildi/); assert.match(html, /Aliyev Anvar/); assert.match(html, /tel:\+998901112233/);
    assert.doesNotMatch(html, /qo‘ng‘iroq qilindi/, "internal note stays internal");

    r = await req("/admin/advokatlar?lang=uz", adminToken, { fullName: "Karimova Dilnoza", license: "AB-2", region: "Samarqand viloyati", phone: "912223344", areas: "family", paidUntil: future, active: "on" });
    assert.equal(r.status, 200); assert.equal(db().lawyers.length, 2);
    assert.match(await (await req("/account/advokatga-murojaat?lang=uz", userToken)).text(), /Karimova Dilnoza/);
  } finally {
    child.kill("SIGTERM");
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
