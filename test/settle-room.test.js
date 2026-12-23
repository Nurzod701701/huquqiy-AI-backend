"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const room = require("../settle-room");

function call(method, path, form, deps, ipAddr = "10.7.7.7") {
  return new Promise(resolve => {
    const res = { writeHead(c, h) { this.code = c; this.h = h; }, end(b) { resolve({ code: this.code, h: this.h, body: b, json: () => JSON.parse(b) }); } };
    const req = { method, headers: { "x-forwarded-for": ipAddr }, socket: {} };
    room.handle(req, res, path, "uz", { readForm: async () => form || {}, callAI: deps.callAI, tgSend: deps.tgSend }).then(h => { if (!h) resolve(null); });
  });
}

test("room rules: offers, accept only the other side's latest offer", () => {
  const r = room.createRoom({ lang: "uz", nameA: "Aziz", nameB: "Botir", topic: "15 mln qarz qaytarilmadi", amount: "15 000 000", due: "2027-03-01", terms: "3 oyda bo‘lib" });
  assert.equal(r.events[0].amount, 15000000);
  assert.throws(() => room.apply(r, "a", "accept"), /NOTHING_TO_ACCEPT/);
  room.apply(r, "b", "offer", { amount: "12000000", text: "6 oyda" });
  assert.throws(() => room.apply(r, "a", "accept", { offer: "old" }), /STALE/);
  const last = r.events[r.events.length - 1].id;
  room.apply(r, "a", "accept", { offer: last });
  assert.equal(r.status, "agreed"); assert.equal(r.agreed, last);
  assert.throws(() => room.apply(r, "b", "message", { text: "x" }), /NOT_OPEN/);
  const v = room.view(r, "b");
  assert.equal(JSON.stringify(v).includes("tg\":1"), false);
  assert.deepEqual(v.tg, { me: false, other: false });
});

test("settlement room end to end over HTTP", { timeout: 20000 }, async () => {
  const sent = [], prompts = [];
  const deps = { callAI: async (q, lang, data, o) => { prompts.push(o.task); return /MEDIATOR/.test(o.task) ? "1. QAYERDA KELISHDINGIZ: qarz bor.\n3. MUROSA: 13 mln, 4 oyda." : "KELISHUV BITIMI\n1. Botir Aziz’ga 13 000 000 so‘m to‘laydi."; },
    tgSend: async (chat, text, url) => sent.push({ chat, text, url }) };
  assert.equal((await call("GET", "/kelishuv", null, deps)).code, 200);
  let r = await call("POST", "/kelishuv/new", { nameA: "Aziz", nameB: "Botir", topic: "Martda 15 mln qarz berdim, qaytmadi", amount: "15000000", terms: "3 oyda", consent: "1" }, deps);
  const a = r.json().a; assert.match(a, room.TOKEN_RE);
  assert.equal((await call("POST", "/kelishuv/new", { nameA: "x", topic: "y".repeat(20), amount: "5" }, deps)).code, 400, "consent required");
  r = await call("GET", "/kelishuv/api/" + a, null, deps);
  const va = r.json().room; assert.equal(va.side, "a"); const b = va.guest; assert.match(b, room.TOKEN_RE);
  assert.match((await call("GET", "/kelishuv/x/" + b, null, deps)).body, /Kelishuv xonasi/);
  // A turns on Telegram; B joins and counters
  assert.equal((await room.linkTelegram(a, 555)).ok, true);
  r = await call("POST", "/kelishuv/api/" + b, { action: "name", name: "Botir" }, deps);
  assert.equal(r.json().room.joined, true);
  assert.equal(r.json().room.guest, undefined, "side B never sees the guest token");
  r = await call("POST", "/kelishuv/api/" + b, { action: "offer", amount: "12000000", text: "6 oyda" }, deps);
  assert.ok(sent.some(x => x.chat === 555 && /yangi taklif/.test(x.text) && x.url.endsWith("/kelishuv/x/" + a + "?lang=uz")));
  // mediator, then A counters, B accepts
  r = await call("POST", "/kelishuv/api/" + a, { action: "mediate" }, deps);
  assert.equal(r.json().room.events.slice(-1)[0].kind, "mediator");
  assert.match(prompts[0], /neutral, professional MEDIATOR/);
  r = await call("POST", "/kelishuv/api/" + a, { action: "offer", amount: "13000000", text: "4 oyda" }, deps);
  const offer = r.json().room.lastOffer;
  r = await call("POST", "/kelishuv/api/" + b, { action: "accept", offer }, deps);
  assert.equal(r.json().room.status, "agreed");
  r = await call("POST", "/kelishuv/api/" + a, { action: "agreement" }, deps);
  assert.match(r.json().text, /KELISHUV BITIMI/);
  assert.match(prompts[1], /SETTLEMENT AGREEMENT/);
  // a wrong token sees nothing
  assert.equal((await call("GET", "/kelishuv/api/" + "x".repeat(24), null, deps)).code, 404);
  assert.equal(await call("GET", "/kelishuv/api/short", null, deps), null);
});
