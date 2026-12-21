"use strict";
// Advocate subscriptions: Payme Merchant API and Click SHOP API against the account data.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const sub = require("../subscriptions");

const baseDb = () => ({ lawyers: [{ id: "ADV-0123456789AB", fullName: "Karimov Rustam", active: true, paidUntil: "" }], settings: { subscription: { price: 150000 } } });

test("months are added from today or from the current end date", () => {
  assert.equal(sub.addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(sub.addMonths("2026-11-15", 3), "2027-02-15");
  const db = baseDb(), now = Date.parse("2026-12-21T10:00:00Z");
  const o = sub.createOrder(db, "ADV-0123456789AB", 3, "payme", now);
  assert.equal(o.amount, 450000);
  sub.markPaid(db, o, now);
  assert.equal(db.lawyers[0].paidUntil, "2027-03-21");
  const o2 = sub.createOrder(db, "ADV-0123456789AB", 1, "click", now);
  sub.markPaid(db, o2, now);
  assert.equal(db.lawyers[0].paidUntil, "2027-04-21", "a second payment continues from the end date");
  assert.equal(sub.createOrder({ lawyers: [], settings: {} }, "x", 1, "click"), null, "no price, no order");
  assert.equal(sub.createOrder(db, "ADV-0123456789AB", 2, "click"), null, "only 1, 3, 6, 12 months");
});

test("Payme: check, create, perform, idempotent replies, cancel rules", () => {
  const db = baseDb(), now = Date.now();
  const o = sub.createOrder(db, "ADV-0123456789AB", 1, "payme", now);
  const call = (method, params, at = now) => sub.paymeCall(db, { id: 7, method, params }, at).reply;
  assert.equal(call("CheckPerformTransaction", { amount: 1, account: { order_id: o.id } }).error.code, -31001);
  assert.equal(call("CheckPerformTransaction", { amount: 15000000, account: { order_id: "S0" } }).error.code, -31050);
  assert.deepEqual(call("CheckPerformTransaction", { amount: 15000000, account: { order_id: o.id } }).result, { allow: true });
  const created = call("CreateTransaction", { id: "pm1", time: now, amount: 15000000, account: { order_id: o.id } });
  assert.equal(created.result.state, 1);
  assert.equal(call("CreateTransaction", { id: "pm1", time: now, amount: 15000000, account: { order_id: o.id } }).result.transaction, created.result.transaction, "repeat returns the same");
  assert.equal(call("CreateTransaction", { id: "pm2", time: now, amount: 15000000, account: { order_id: o.id } }).error.code, -31052, "one payment per order at a time");
  const done = call("PerformTransaction", { id: "pm1" });
  assert.equal(done.result.state, 2);
  assert.ok(db.lawyers[0].paidUntil, "advocate listed after payment");
  assert.equal(call("PerformTransaction", { id: "pm1" }).result.perform_time, done.result.perform_time, "repeat perform is harmless");
  assert.equal(call("CancelTransaction", { id: "pm1", reason: 5 }).error.code, -31007);
  assert.equal(call("CheckTransaction", { id: "pm1" }).result.state, 2);
  assert.equal(call("CheckTransaction", { id: "nope" }).error.code, -31003);
  assert.equal(call("GetStatement", { from: now - 1000, to: now + 1000 }).result.transactions.length, 1);
  assert.equal(call("Nope", {}).error.code, -32601);

  // A transaction older than 12 hours is cancelled instead of performed.
  const o2 = sub.createOrder(db, "ADV-0123456789AB", 1, "payme", now);
  call("CreateTransaction", { id: "pm3", time: now - 13 * 3600000, amount: 15000000, account: { order_id: o2.id } });
  assert.equal(call("PerformTransaction", { id: "pm3" }).error.code, -31008);
  assert.equal(call("CheckTransaction", { id: "pm3" }).result.reason, 4);
});

test("Click: signatures, prepare, complete, failed charge", () => {
  const db = baseDb(), cfg = { service: "111", merchant: "222", secret: "s3cr3t" };
  const o = sub.createOrder(db, "ADV-0123456789AB", 6, "click");
  const base = { click_trans_id: "9001", service_id: "111", click_paydoc_id: "5", merchant_trans_id: o.id, amount: "900000.00", sign_time: "2026-12-21 10:00:00", error: "0" };
  const signed = (f, step) => ({ ...f, sign_string: sub.md5(f.click_trans_id + f.service_id + cfg.secret + f.merchant_trans_id + (step === "complete" ? f.merchant_prepare_id : "") + f.amount + f.action + f.sign_time) });
  assert.equal(sub.clickCall(db, { ...signed({ ...base, action: "0" }, "prepare"), sign_string: "bad" }, cfg, "prepare").reply.error, -1);
  assert.equal(sub.clickCall(db, signed({ ...base, action: "0", amount: "1.00" }, "prepare"), cfg, "prepare").reply.error, -2);
  const prep = sub.clickCall(db, signed({ ...base, action: "0" }, "prepare"), cfg, "prepare").reply;
  assert.equal(prep.error, 0);
  const comp = sub.clickCall(db, signed({ ...base, action: "1", merchant_prepare_id: String(prep.merchant_prepare_id) }, "complete"), cfg, "complete");
  assert.equal(comp.reply.error, 0);
  assert.ok(comp.paid);
  assert.equal(sub.clickCall(db, signed({ ...base, action: "1", merchant_prepare_id: String(prep.merchant_prepare_id) }, "complete"), cfg, "complete").reply.error, -4, "already paid");

  const o2 = sub.createOrder(db, "ADV-0123456789AB", 1, "click");
  const b2 = { ...base, merchant_trans_id: o2.id, amount: "150000" };
  const p2 = sub.clickCall(db, signed({ ...b2, action: "0" }, "prepare"), cfg, "prepare").reply;
  const failed = sub.clickCall(db, signed({ ...b2, action: "1", error: "-5017", merchant_prepare_id: String(p2.merchant_prepare_id) }, "complete"), cfg, "complete");
  assert.equal(failed.reply.error, -9);
  assert.equal(o2.status, "cancelled");
});

test("payment link, checkout redirect and Payme endpoint end to end", { timeout: 60000 }, async () => {
  const port = 48000 + crypto.randomInt(8001, 9500), file = "/tmp/verius-sub-" + port + ".json";
  fs.writeFileSync(file, JSON.stringify(baseDb()));
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", ACCOUNT_DATA_FILE: file, PAYME_MERCHANT_ID: "m-123", PAYME_KEY: "paykey", CLICK_SERVICE_ID: "", SUBSCRIPTION_LINK_KEY: "k1", GEMINI_API_KEY: "" }
  });
  const host = "http://127.0.0.1:" + port;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch (_) {} await delay(150); }
    process.env.SUBSCRIPTION_LINK_KEY = "k1";
    const link = "/obuna/ADV-0123456789AB?s=" + sub.sign("ADV-0123456789AB");
    assert.equal((await fetch(host + "/obuna/ADV-0123456789AB?s=wrong")).status, 404);
    const page = await (await fetch(host + link)).text();
    assert.match(page, /Karimov Rustam/);
    assert.match(page, /Payme orqali to‘lash/);
    assert.doesNotMatch(page, /Click orqali/, "providers without settings are hidden");

    const r = await fetch(host + link, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "months=12&provider=payme" });
    assert.equal(r.status, 303);
    const loc = r.headers.get("location");
    assert.match(loc, /^https:\/\/checkout\.paycom\.uz\//);
    const params = Buffer.from(loc.slice("https://checkout.paycom.uz/".length), "base64").toString();
    assert.match(params, /^m=m-123;ac\.order_id=S\d+;a=180000000;/);
    const orderId = /ac\.order_id=(S\d+)/.exec(params)[1];

    const rpc = (method, params, key = "paykey") => fetch(host + "/pay/payme", { method: "POST", headers: { "content-type": "application/json", authorization: "Basic " + Buffer.from("Paycom:" + key).toString("base64") }, body: JSON.stringify({ id: 1, method, params }) }).then(x => x.json());
    assert.equal((await rpc("CheckPerformTransaction", { amount: 180000000, account: { order_id: orderId } }, "wrong")).error.code, -32504);
    assert.equal((await rpc("CheckPerformTransaction", { amount: 180000000, account: { order_id: orderId } })).result.allow, true);
    assert.equal((await rpc("CreateTransaction", { id: "x1", time: Date.now(), amount: 180000000, account: { order_id: orderId } })).result.state, 1);
    assert.equal((await rpc("PerformTransaction", { id: "x1" })).result.state, 2);
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.ok(saved.lawyers[0].paidUntil >= new Date().toISOString().slice(0, 4), "listing date saved");
    const after = await (await fetch(host + link + "&done=" + orderId)).text();
    assert.match(after, /To‘lov qabul qilindi/);
  } finally { child.kill("SIGTERM"); }
});
