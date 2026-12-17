"use strict";
// 📩 “Menga hujjat keldi”: classify a received document, explain it with
// verified law, and open the right reply document pre-filled (site + bot).
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const inc = require("../incoming-docs");
const docs = require("../everyday-docs");
const lex = require("../lexuz-anchors");

test("types map to reply documents; facts cite exact LexUZ articles; prefill is validated", () => {
  const a = inc.clean({ type: "court_order", court: "Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi", case_number: "2-1001/55", doc_date: "2026-12-05", from: "Hududgaztaminot AJ", person_name: "Aliyev Bobur", amount: "1 250 000 so‘m", summary: "Gaz qarzi", demands: ["1 250 000 so‘m to‘lash"] });
  assert.equal(a.amount, "1250000");
  const p = inc.plan(a, "uz");
  assert.equal(p.reply.slug, "sud-buyrugiga-etiroz");
  assert.deepEqual(p.reply.values, { court: "Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi", case_no: "2-1001/55", order_date: "2026-12-05", claimant: "Hududgaztaminot AJ", amount: "1250000", debtor_name: "Aliyev Bobur" });
  assert.equal(inc.clean({ type: "nonsense" }).type, "other");
  assert.equal(inc.plan(inc.clean({ type: "other" }), "uz").reply, null);
  assert.equal(inc.plan(inc.clean({ type: "court_decision" }), "uz").decision, true);
  const bad = inc.plan(inc.clean({ type: "adm_decision", doc_date: "05.12.2026", amount: "abc" }), "uz");
  assert.ok(!("decision_date" in bad.reply.values) && !("fine" in bad.reply.values), "invalid values are not prefilled");
  for (const type of inc.TYPES) {
    const pl = inc.plan(inc.clean({ type, hearing_date: "2026-12-25", hearing_time: "10:00" }), "ru");
    for (const f of pl.facts) assert.match(lex.articleUrl(f.ref[0], f.ref[1]) || "", /#-\d+$/, type + " " + f.ref.join(" "));
    if (pl.reply) assert.ok(docs.DOCS[pl.reply.slug], type);
  }
  assert.equal(inc.plan(inc.clean({ type: "summons", hearing_date: "2026-12-25", hearing_time: "10:00" }), "uz").hearing, "25.12.2026 10:00");
  for (const slug of ["davoga-etiroz", "sud-iltimosnoma", "mamuriy-tushuntirish"]) for (const [law, n] of docs.DOCS[slug].law) assert.match(lex.articleUrl(law, n) || "", /#-\d+$/, slug + " " + n);
  assert.match(docs.documentText("sud-iltimosnoma", { request: "absent" }), /220-moddasining to‘rtinchi qismiga/);
  assert.match(docs.documentText("davoga-etiroz", { position: "reject" }, "ru"), /отказать полностью/);
  assert.match(docs.notes("sud-iltimosnoma", { hearing_date: "2026-12-01" }, "uz", "2026-12-17")[0], /o‘tib ketgan/);
});

test("site and bot: summons/court order in, explanation and pre-filled reply out", { timeout: 150000 }, async () => {
  const TOKEN = "555777222:" + "G".repeat(35);
  const sent = [];
  const tgMock = http.createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const raw = Buffer.concat(chunks), method = req.url.split("/").pop();
      const body = /json/.test(req.headers["content-type"] || "") ? JSON.parse(raw.toString() || "{}") : {};
      sent.push({ method, body });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  const prompts = [];
  const gemini = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      const body = JSON.parse(b), sys = String(body.messages[0].content || "");
      prompts.push(body);
      const content = /unga kelgan rasmiy hujjatni/.test(sys) ? JSON.stringify({ type: "court_order", court: "Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi", case_number: "2-1001/55", doc_date: "2026-12-05", from: "Hududgaztaminot AJ", person_name: "Aliyev Bobur", role: "qarzdor", amount: "1250000", summary: "Sud gaz uchun qarzni undirish haqida buyruq chiqargan.", demands: ["1 250 000 so‘m to‘lash"], risks: ["Buyruq kuchga kirib, ijroga yuboriladi"], next_steps: ["E’tiroz yuborish"] }) : "{}";
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  await new Promise(r => gemini.listen(0, "127.0.0.1", r));
  const port = 30000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
    TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
    GEMINI_API_BASE: "http://127.0.0.1:" + gemini.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-inc-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  const TEXT = "SUD BUYRUG‘I. Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi 2026-yil 5-dekabr, ish № 2-1001/55. Qarzdor Aliyev Bobur (tel. +998901234567) dan Hududgaztaminot AJ foydasiga 1 250 000 so‘m undirilsin.";
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = require("../telegram-bot").webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = text => post({ message: { message_id: uid, chat: { id: 902, type: "private" }, from: { id: 902 }, text } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 902 }, data, message: { message_id: 9, chat: { id: 902, type: "private" } } } });
  const waitFor = async (pred, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(80); } return null; };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }

    // website
    const page = await (await fetch(host + "/hujjat-keldi?lang=uz")).text();
    assert.match(page, /Menga hujjat keldi/);
    const fd = new FormData(); fd.append("text", TEXT); fd.append("consent", "1");
    const out = await (await fetch(host + "/hujjat-keldi?lang=uz", { method: "POST", body: fd, headers: { origin: host } })).text();
    assert.match(out, /📩 Sud buyrug‘i/);
    assert.match(out, /Buyruq kuchga kirib/);
    assert.match(out, /FPK 181-modda/);
    assert.ok(!/\+998901234567/.test(JSON.stringify(prompts)), "phone masked before AI");
    const link = /href="(\/hujjatlar\/sud-buyrugiga-etiroz\?lang=uz&amp;from=[\w-]+)"/.exec(out);
    assert.ok(link, "reply link");
    const form = await (await fetch(host + link[1].replace(/&amp;/g, "&"))).text();
    assert.match(form, /value="2-1001\/55"/);
    assert.match(form, /value="Hududgaztaminot AJ"/);
    assert.match(form, /value="Aliyev Bobur"/);
    assert.doesNotMatch(await (await fetch(host + "/hujjatlar/sud-buyrugiga-etiroz?lang=uz&from=bogus")).text(), /2-1001\/55/);
    assert.match(await (await fetch(host + "/sitemap.xml")).text(), /hujjat-keldi/);
    assert.match(await (await fetch(host + "/fuqarolar?lang=uz")).text(), /\/hujjat-keldi/);

    // bot
    await waitFor(x => x.method === "setWebhook");
    await msg("/start"); await waitFor(x => /Assalomu/.test(x.body.text || ""));
    await cb("ok"); await waitFor(x => /Ismingiz/.test(x.body.text || ""));
    await msg("Bobur Aliyev"); await waitFor(x => /username/.test(x.body.text || ""));
    await cb("rg:u_skip"); await waitFor(x => /Yoshingiz/.test(x.body.text || ""));
    await msg("30");
    const menu = await waitFor(x => /Ro‘yxatdan o‘tdingiz/.test(x.body.text || "") && x.body.reply_markup && x.body.reply_markup.keyboard);
    assert.equal(menu.body.reply_markup.keyboard[1][0].text, "📩 Menga hujjat keldi");
    sent.length = 0;
    await msg("📩 Menga hujjat keldi");
    await waitFor(x => /javob hujjatini/.test(x.body.text || ""));
    await cb("tl:ok"); await waitFor(x => /Endi hujjatni yuboring/.test(x.body.text || ""));
    sent.length = 0;
    await msg(TEXT);
    const res = await waitFor(x => /📩 <b>Sud buyrug‘i<\/b>/.test(x.body.text || ""), 30000);
    assert.ok(res, "explanation sent");
    assert.match(res.body.text, /FPK 181-modda/);
    const btn = res.body.reply_markup.inline_keyboard.flat().find(b => b.callback_data === "tl:reply");
    assert.ok(btn && /Sud buyrug‘iga e’tiroz/.test(btn.text));
    sent.length = 0;
    await cb("tl:reply");
    const head = await waitFor(x => /Hujjatdan olindi/.test(x.body.text || ""));
    assert.match(head.body.text, /2-1001\/55/);
    const q = await waitFor(x => /<b>Buyruq nusxasini olgan sanangiz<\/b>/.test(x.body.text || ""));
    assert.ok(q, "asks only what the document did not give (first: received date)");
  } finally { child.kill(); tgMock.close(); gemini.close(); }
});
