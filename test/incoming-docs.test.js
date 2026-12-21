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

test("phone calendar: deadline rules and court hearings, no personal data in links", () => {
  const dp = require("../deadline-page");
  const h = dp.calEvent("uz", { kind: "hearing", date: "2026-12-25", time: "10:00" });
  assert.equal(h.summary, "VERIUS: Sud majlisi");
  const ics = dp.icsBody(h);
  assert.match(ics, /DTSTART:20261225T050000Z/);
  assert.match(ics, /TRIGGER:-P1D[\s\S]*TRIGGER:-PT2H/);
  assert.match(dp.gcalUrl(h), /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=VERIUS%3A%20Sud%20majlisi&dates=20261225T050000Z\/20261225T060000Z/);
  assert.equal(dp.calEvent("uz", { kind: "hearing", date: "2026-13-40" }), null);
  const d = dp.calEvent("ru", { rule: "adm-complaint", date: "2026-12-17" });
  assert.match(dp.icsBody(d), /TRIGGER:-P3D/);
  assert.deepEqual(dp.calLinks("uz", { rule: "adm-complaint", date: "2026-12-17" }, "https://verius.uz"), { ics: "https://verius.uz/deadlines/ics?lang=uz&rule=adm-complaint&date=2026-12-17", gcal: "https://verius.uz/deadlines/gcal?lang=uz&rule=adm-complaint&date=2026-12-17", tg: "https://t.me/verius_uz_bot?start=rm_adm-complaint_20261217" });
  assert.deepEqual(docs.calendarFor("jarimaga-shikoyat", { received: "2026-12-12", applicant_name: "Aliyev" }), { rule: "adm-complaint", date: "2026-12-12" });
  assert.deepEqual(docs.calendarFor("sud-iltimosnoma", { hearing_date: "2026-12-25", hearing_time: "10:00" }, "2026-12-17"), { kind: "hearing", date: "2026-12-25", time: "10:00" });
  assert.equal(docs.calendarFor("sud-iltimosnoma", { hearing_date: "2026-12-01" }, "2026-12-17"), null, "past hearing");
  assert.equal(docs.calendarFor("qarz-tilxati", {}), null);
});

test("the citizen’s story: grounds only from the verified list, code checks, unverified articles cut", () => {
  const r = inc.cleanAssessment({ assessment: "Tez yordamga yo‘l bergansiz.", strength: "strong", grounds: [{ id: "emergency_yield", why: "signal bilan kelgan" }, { id: "made_up", why: "x" }, { id: "emergency_yield", why: "dup" }], evidence: ["videoregistrator"], questions: ["Mayoqcha yoniqmidi?"] });
  assert.deepEqual(r.grounds.map(g => g.id), ["emergency_yield"]);
  for (const id of Object.keys(inc.ADM_GROUNDS)) for (const ref of inc.groundView({ id }, "uz").refs) assert.match(lex.articleUrl(ref[0], ref[1]) || "", /#-\d+$/, id + " " + ref.join(" "));
  const late = inc.codeChecks(inc.clean({ type: "adm_decision", offence_date: "2026-01-01", doc_date: "2026-03-01", camera: true }), "uz");
  assert.equal(late[0].id, "time_limit");
  assert.equal(inc.codeChecks(inc.clean({ type: "adm_decision", offence_date: "2026-01-01", doc_date: "2026-01-20", camera: true }), "uz").length, 0);
  assert.equal(inc.codeChecks(inc.clean({ type: "adm_decision", offence_date: "2026-01-01", doc_date: "2026-03-01", camera: false }), "uz").length, 0, "1 year without camera");
  const refs = inc.allowedRefs("adm_decision", [{ id: "necessity" }]);
  assert.ok(refs.some(r => r[1] === "19") && refs.some(r => r[1] === "271") && refs.some(r => r[1] === "316"));
  assert.equal(inc.stripUnverified("MJtK 19-moddasiga ko‘ra huquqbuzarlik emas. JK 999-moddasi bo‘yicha jinoyat. Ст. 316 КоАО.", refs), "MJtK 19-moddasiga ko‘ra huquqbuzarlik emas. Ст. 316 КоАО.");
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
      const user = String((body.messages[1] || {}).content || "");
      const content = /voqea bayoni berilgan/.test(sys) ? JSON.stringify({ assessment: "Siz tez yordam mashinasiga yo‘l bergansiz.", strength: "strong", grounds: [{ id: "emergency_yield", why: "tez yordam signal bilan kelgan" }, { id: "bogus", why: "x" }], evidence: ["Videoregistrator yozuvi"], questions: ["Mashinada mayoqcha yoniqmidi?"] })
        : /fuqaro nomidan/.test(sys) ? "Toshkent shahar YHXB boshlig‘iga\n\nSHIKOYAT\njarima qarori ustidan\n\nMenga MJtK 128-3-moddasi bo‘yicha jarima solingan. Tez yordamga yo‘l berdim, bu MJtK 17-1-moddasiga ko‘ra oxirgi zarurat. JK 999-moddasi bo‘yicha javobgarlik yo‘q.\n\nSO‘RAYMAN:\n1. Qarorni bekor qilish.\n\nSana: ____  Imzo: ____"
        : /unga kelgan rasmiy hujjatni/.test(sys) && /JARIMA/.test(user) ? JSON.stringify({ type: "adm_decision", court: "", from: "Toshkent shahar IIBB YHXB", number: "TX123", doc_date: "2026-12-10", offence_date: "2026-12-08", camera: true, article: "128-3", person_name: "Aliyev Bobur", amount: "750000", summary: "Kamera chiziqni kesib o‘tganingizni qayd etgan, 750 ming so‘m jarima.", demands: ["750 000 so‘m jarima to‘lash"], risks: ["Jarima majburiy undiriladi"], next_steps: ["Shikoyat berish"] })
        : /unga kelgan rasmiy hujjatni/.test(sys) ? JSON.stringify({ type: "court_order", court: "Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi", case_number: "2-1001/55", doc_date: "2026-12-05", from: "Hududgaztaminot AJ", person_name: "Aliyev Bobur", role: "qarzdor", amount: "1250000", summary: "Sud gaz uchun qarzni undirish haqida buyruq chiqargan.", demands: ["1 250 000 so‘m to‘lash"], risks: ["Buyruq kuchga kirib, ijroga yuboriladi"], next_steps: ["E’tiroz yuborish"] }) : "{}";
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
    assert.match(out, /<h1>Sud buyrug‘i<\/h1>/);
    assert.match(out, /Eng muhimi/);
    assert.match(out, /Namuna bo‘yicha o‘zingiz to‘ldirasiz/);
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
    assert.match(await (await fetch(host + "/sitemap-pages.xml")).text(), /hujjat-keldi/);
    assert.match(out, /href="\/deadlines\/ics\?lang=uz&amp;rule=civ-order-objection&amp;date=\d{4}-\d{2}-\d{2}"/, "calendar on the result");
    assert.match(out, /Nusxani qachon oldingiz\?/);
    const hics = await fetch(host + "/deadlines/ics?lang=uz&kind=hearing&date=2026-12-25&time=10:00");
    assert.match(hics.headers.get("content-type"), /text\/calendar/);
    assert.match(await hics.text(), /SUMMARY:VERIUS: Sud majlisi/);
    const g = await fetch(host + "/deadlines/gcal?lang=uz&rule=adm-complaint&date=2026-12-17", { redirect: "manual" });
    assert.equal(g.status, 302);
    assert.match(g.headers.get("location"), /^https:\/\/calendar\.google\.com\//);
    assert.equal((await fetch(host + "/deadlines/gcal?lang=uz&rule=nope&date=2026-12-17", { redirect: "manual" })).status, 400);
    assert.match(await (await fetch(host + "/sos?lang=uz")).text(), /rule=crim-detention/);
    assert.match(await (await fetch(host + "/fuqarolar?lang=uz")).text(), /\/hujjat-keldi/);

    // fine + the citizen’s story -> assessment -> tailored draft
    const FINE = "JARIMA SOLISH TO‘G‘RISIDA QAROR № TX123, 10.12.2026. Avtomatik kamera 08.12.2026 da Aliyev Bobur boshqargan avtomobil chiziqni kesib o‘tganini qayd etdi. MJtK 128-3-moddasi, 750 000 so‘m.";
    const fd2 = new FormData(); fd2.append("text", FINE); fd2.append("consent", "1"); fd2.append("story", "Onamni kasalxonaga olib ketayotgan edim, orqadan tez yordam signal berib keldi, yo‘l berish uchun chiziqni kesdim.");
    const fineOut = await (await fetch(host + "/hujjat-keldi?lang=uz", { method: "POST", body: fd2, headers: { origin: host } })).text();
    assert.match(fineOut, /Sizning holatingiz bo‘yicha/);
    assert.match(fineOut, /Imkoniyat yaxshi/);
    assert.match(fineOut, /tez yordam, yong‘in yoki boshqa tezkor xizmat/);
    assert.match(fineOut, /MJtK 17¹-modda/);
    assert.match(fineOut, /Mashinada mayoqcha yoniqmidi/);
    assert.match(fineOut, /MJtK 318-modda/, "complaint suspends the fine");
    const tok = /name="token" value="([\w-]+)"/.exec(fineOut)[1];
    const draft = await fetch(host + "/hujjat-keldi/javob?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams({ token: tok, extra: "Ha, mayoqcha yoniq edi" }) });
    assert.match(draft.headers.get("content-type") || "", /wordprocessingml/);
    const xml = Buffer.from(await draft.arrayBuffer());
    assert.equal(xml.slice(0, 2).toString(), "PK");
    const draftPrompt = prompts.find(p => /fuqaro nomidan/.test(String(p.messages[0].content)));
    assert.match(String(draftPrompt.messages[0].content), /17-1-modda/);
    assert.match(String(draftPrompt.messages[1].content), /mayoqcha yoniq edi/);
    const noStory = new FormData(); noStory.append("text", FINE); noStory.append("consent", "1");
    assert.match(await (await fetch(host + "/hujjat-keldi?lang=uz", { method: "POST", body: noStory, headers: { origin: host } })).text(), /Holatimni baholash/);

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
    assert.ok(res.body.reply_markup.inline_keyboard.flat().some(b => /^https:\/\/verius\.uz\/deadlines\/gcal\?lang=uz&rule=civ-order-objection&date=/.test(b.url || "")), "Google Calendar button");
    const btn = res.body.reply_markup.inline_keyboard.flat().find(b => b.callback_data === "tl:reply");
    assert.ok(btn && /Sud buyrug‘iga e’tiroz/.test(btn.text));
    sent.length = 0;
    await cb("tl:reply");
    const head = await waitFor(x => /Hujjatdan olindi/.test(x.body.text || ""));
    assert.match(head.body.text, /2-1001\/55/);
    const q = await waitFor(x => /<b>Buyruq nusxasini olgan sanangiz<\/b>/.test(x.body.text || ""));
    assert.ok(q, "asks only what the document did not give (first: received date)");

    // bot: fine -> story prompt -> assessment -> Word draft
    sent.length = 0;
    await cb("tl:x"); await waitFor(x => /Bekor qilindi/.test(x.body.text || ""));
    sent.length = 0;
    await msg("📩 Menga hujjat keldi");
    await waitFor(x => /javob hujjatini/.test(x.body.text || ""));
    await cb("tl:ok"); await waitFor(x => /Endi hujjatni yuboring/.test(x.body.text || ""));
    sent.length = 0;
    await msg(FINE);
    const askStory = await waitFor(x => /Endi nima bo‘lganini o‘z so‘zingiz bilan yozing/.test(x.body.text || ""), 30000);
    assert.ok(askStory, "asks for the story");
    sent.length = 0;
    await msg("Onamni kasalxonaga olib ketayotgan edim, tez yordamga yo‘l berdim.");
    const sit = await waitFor(x => /Sizning holatingiz bo‘yicha/.test(x.body.text || ""), 30000);
    assert.match(sit.body.text, /MJtK 17¹-modda/);
    assert.ok(sit.body.reply_markup.inline_keyboard.flat().some(b => b.callback_data === "tl:draft"));
    sent.length = 0;
    await cb("tl:draft");
    assert.ok(await waitFor(x => x.method === "sendDocument", 30000), "Word draft sent");
  } finally { child.kill(); tgMock.close(); gemini.close(); }
});
