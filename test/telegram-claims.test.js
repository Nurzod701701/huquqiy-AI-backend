"use strict";
// Claim drafting inside the Telegram bot: type -> court -> questions ->
// website generator (redacted prompt) -> Word and PDF files sent back.
// Mock Telegram and mock Gemini only; no real network.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const bot = require("../telegram-bot");
const claims = require("../telegram-claims");

test("wizard steps follow the website form, including showIf, pre-trial and attachments", () => {
  const names = claims.steps("divorce_claim", { minor_children: "no" }).map(f => f.name);
  assert.deepEqual(names.slice(0, 4), ["claimant", "claimant_contact", "defendant", "defendant_contact"]);
  for (const n of ["facts", "request", "attachments", "evidence"]) assert.ok(names.includes(n), n);
  const debt = claims.steps("debt_recovery_claim", {}).map(f => f.name);
  assert.ok(debt.includes("pretrial") && debt.includes("claim_amount"));
  assert.equal(claims.REGIONS.length, 14);
  for (let i = 0; i < 14; i++) assert.ok(claims.districtsOf(i).length > 0);
});

test("claim PDF renders Uzbek and Cyrillic text", async () => {
  const buf = await require("../claim-pdf").claimPdfBuffer("Sudga\n\nDA’VO ARIZASI\n\nO‘g‘il, g‘alla, Ўзбекистон.");
  assert.equal(buf.slice(0, 5).toString(), "%PDF-");
  assert.ok(buf.length > 5000, "font embedded");
});

test("bot drafts a claim step by step and sends Word and PDF", { timeout: 120000 }, async () => {
  const TOKEN = "555666777:" + "C".repeat(35);
  const sent = [], prompts = [];
  const tgMock = http.createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const method = req.url.split("/").pop();
      const raw = Buffer.concat(chunks);
      let body = {};
      if (/json/.test(req.headers["content-type"] || "")) body = JSON.parse(raw.toString() || "{}");
      sent.push({ method, body, raw, type: req.headers["content-type"] || "" });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  const gemini = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      prompts.push(b);
      const phone = (/Chilonzor 5-uy, (\[TELEFON_\d+\])/.exec(b) || [0, "+998"])[1];
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: "Toshkent shahar Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudiga\nDa’vogar: Aziz Karimov, tel. " + phone + "\nJavobgar: Bobur Aliyev\n\nDA’VO ARIZASI\nqarzni undirish to‘g‘risida\n\nI. ISHNING HOLATLARI\n2026-yil 1-martda javobgar 15 000 000 so‘m qarz oldi va qaytarmadi.\n\nII. HUQUQIY ASOSLAR\nFuqarolik kodeksining 732-moddasi.\n\nSUDDAN SO‘RAYMAN:\n1. Javobgardan 15 000 000 so‘m undirilsin.\n\nILOVALAR:\n1. Tilxat nusxasi.\n\nSana: ____ Imzo: ____" } }] }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  await new Promise(r => gemini.listen(0, "127.0.0.1", r));
  const port = 42000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
      TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz",
      GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
      GEMINI_API_BASE: "http://127.0.0.1:" + gemini.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-tgc-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = bot.webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = text => post({ message: { message_id: uid, chat: { id: 501, type: "private" }, from: { id: 501 }, text } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 501 }, data, message: { message_id: 900, chat: { id: 501, type: "private" } } } });
  const waitFor = async (pred, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(80); } return null; };
  const lastText = () => [...sent].reverse().find(x => x.method === "sendMessage");
  const button = (m, re) => m.body.reply_markup.inline_keyboard.flat().find(b => re.test(b.text));
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    await waitFor(x => x.method === "setWebhook");
    // register
    await msg("/start"); await waitFor(x => /Assalomu/.test(x.body.text || ""));
    await cb("ok"); await waitFor(x => /Ismingiz/.test(x.body.text || ""));
    await msg("Aziz Karimov"); await waitFor(x => /username/.test(x.body.text || ""));
    await cb("rg:u_skip"); await waitFor(x => /Yoshingiz/.test(x.body.text || ""));
    await msg("30"); await waitFor(x => /Ro‘yxatdan o‘tdingiz/.test(x.body.text || ""));

    // open the claims section -> types as buttons
    sent.length = 0;
    await msg("📄 Da’vo arizalari");
    const menu = await waitFor(x => /Da’vo arizasi tayyorlash/.test(x.body.text || ""));
    assert.ok(menu, "claim menu");
    const debt = button(menu, /Qarz undirish/);
    assert.ok(debt && /^ct:\d+$/.test(debt.callback_data));
    for (const b of menu.body.reply_markup.inline_keyboard.flat()) if (b.callback_data) assert.ok(Buffer.byteLength(b.callback_data) <= 64);

    // type -> region -> district -> court shown
    sent.length = 0;
    await cb(debt.callback_data);
    const regions = await waitFor(x => /viloyatda/.test(x.body.text || ""));
    const tash = button(regions, /^Toshkent shahri$/) || regions.body.reply_markup.inline_keyboard.flat()[0];
    sent.length = 0;
    await cb(tash.callback_data);
    const districts = await waitFor(x => /tuman yoki shahar/.test(x.body.text || ""));
    sent.length = 0;
    await cb(districts.body.reply_markup.inline_keyboard[0][0].callback_data);
    assert.ok(await waitFor(x => /Sud: <b>/.test(x.body.text || "")));
    assert.ok(await waitFor(x => /1\/\d+/.test(x.body.text || "") && /Da’vogar/.test(x.body.text)));

    // answer every question: text, dates, selects, skips, attachments
    const answers = { claimant: "Aziz Karimov", claimant_contact: "Toshkent, Chilonzor 5-uy, +998901234567", defendant: "Bobur Aliyev", defendant_contact: "Toshkent, Yunusobod 7-uy",
      facts: "2026-yil 1-martda javobgar 15 000 000 so‘m qarz oldi, tilxat bor, 1-iyunda qaytarishi kerak edi.", request: "15 000 000 so‘m qarzni undirish" };
    for (let guard = 0; guard < 40; guard++) {
      await delay(150);
      const q = lastText();
      if (/Arizani tayyorlash/.test(JSON.stringify(q.body.reply_markup || {}))) break;
      sent.length = 0;
      const t = q.body.text;
      const kb = (q.body.reply_markup && q.body.reply_markup.inline_keyboard || []).flat();
      if (kb.some(b => b.callback_data === "cmd")) { await cb(kb.find(b => /^cm:/.test(b.callback_data)).callback_data); await delay(150); await cb("cmd"); }
      else if (kb.some(b => /^co:/.test(b.callback_data))) await cb(kb.find(b => /^co:/.test(b.callback_data)).callback_data);
      else if (/Da’vogar — sizning/.test(t)) await msg(answers.claimant);
      else if (/Yashash manzilingiz/.test(t)) { await msg("Toshkent viloyati Bo‘ka tumani"); assert.ok(await waitFor(x => /✏️ Manzilni to‘liq yozing/.test(x.body.text || "")), "vague address refused"); sent.length = 0; await msg(answers.claimant_contact); }
      else if (/Javobgar F\.I\.Sh/.test(t)) await msg(answers.defendant);
      else if (/Javobgarning manzili/.test(t)) await msg(answers.defendant_contact);
      else if (/Ish holatlari/.test(t)) await msg(answers.facts);
      else if (/Suddan aynan/.test(t)) await msg(answers.request);
      else if (/Da’vo bahosi/.test(t)) { await msg("15 mln"); assert.ok(await waitFor(x => /raqam bilan/.test(x.body.text || "")), "bad amount rejected"); sent.length = 0; await msg("15 000 000"); }
      else if (/KK\.OO\.YYYY/.test(t)) { await msg("ertaga"); assert.ok(await waitFor(x => /KK\.OO\.YYYY ko‘rinishida/.test(x.body.text || ""))); sent.length = 0; await msg("01.03.2026"); }
      else if (kb.some(b => b.callback_data === "cs")) await cb("cs");
      else await msg("Ma’lumot: 2026-yil 1-martdagi tilxat, javobgar bilan kelishuv");
      await waitFor(x => x.method === "sendMessage");
    }
    const summary = lastText();
    assert.match(summary.body.text, /Qarz undirish/);
    assert.match(summary.body.text, /Aziz Karimov/);
    assert.match(summary.body.text, /yashiriladi/, "privacy notice before sending to AI");

    // generate: prompt is redacted, answer restored
    sent.length = 0;
    await cb("cg");
    const ready = await waitFor(x => /Da’vo arizasi tayyor/.test(x.body.text || ""), 40000);
    assert.ok(ready, "claim generated");
    const prompt = prompts.join("\n");
    assert.doesNotMatch(prompt, /\+998901234567/, "phone never sent to the AI");
    const preview = await waitFor(x => /^<pre>/.test(x.body.text || ""));
    assert.match(preview.body.text, /\+998901234567/, "phone restored in the final document");
    const fmt = await waitFor(x => /Qaysi formatda/.test(x.body.text || ""));
    assert.deepEqual(fmt.body.reply_markup.inline_keyboard[0].map(b => b.callback_data), ["cw", "cp"]);

    // Word and PDF arrive as multipart documents
    sent.length = 0;
    await cb("cw");
    const docx = await waitFor(x => x.method === "sendDocument");
    assert.match(docx.type, /multipart\/form-data/);
    assert.ok(docx.raw.includes(Buffer.from(".docx")) && docx.raw.includes(Buffer.from("PK")));
    sent.length = 0;
    await cb("cp");
    const pdf = await waitFor(x => x.method === "sendDocument");
    assert.ok(pdf.raw.includes(Buffer.from("%PDF-")) && pdf.raw.includes(Buffer.from(".pdf")));
  } finally {
    child.kill(); tgMock.close(); gemini.close();
  }
});

test("bot drafts economic and administrative court documents with a named court", { timeout: 150000 }, async () => {
  const TOKEN = "555666888:" + "D".repeat(35);
  const sent = [], prompts = [];
  const tgMock = http.createServer((req, res) => {
    const chunks = []; req.on("data", c => chunks.push(c)); req.on("end", () => {
      const raw = Buffer.concat(chunks);
      sent.push({ method: req.url.split("/").pop(), body: /json/.test(req.headers["content-type"] || "") ? JSON.parse(raw.toString() || "{}") : {}, raw });
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, result: true }));
    });
  });
  const gemini = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      prompts.push(b);
      const admin = /MA’MURIY SUD ISHLARINI YURITISH/.test(b);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: admin
        ? "Jizzax tumanlararo ma’muriy sudiga\nArizachi: Aziz Karimov\nJavobgar: Jizzax shahar hokimligi\n\nARIZA\nqarorni haqiqiy emas deb topish to‘g‘risida\n\nI. ISHNING HOLATLARI\nHokimlikning 2026-yil 2-noyabrdagi 15-son qarori bilan yer uchastkasi ajratish rad etildi.\n\nSUDDAN SO‘RAYMAN:\n1. Qaror haqiqiy emas deb topilsin."
        : "Samarqand tumanlararo iqtisodiy sudiga\nDa’vogar: “Baraka Savdo” MChJ\nJavobgar: “Oltin Don” MChJ\n\nDA’VO ARIZASI\nqarzdorlikni undirish to‘g‘risida\n\nI. ISHNING HOLATLARI\nJavobgar 2026-yil 1-sentabrdagi shartnoma bo‘yicha 40 000 000 so‘m to‘lamadi.\n\nSUDDAN SO‘RAYMAN:\n1. 40 000 000 so‘m undirilsin." } }] }));
    });
  });
  await new Promise(r => tgMock.listen(0, "127.0.0.1", r));
  await new Promise(r => gemini.listen(0, "127.0.0.1", r));
  const port = 40000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(), stdio: "ignore",
    env: { ...process.env, PORT: String(port), NODE_ENV: "test", TELEGRAM_SETUP_IN_TESTS: "1", TELEGRAM_BOT_TOKEN: TOKEN,
      TELEGRAM_API_BASE: "http://127.0.0.1:" + tgMock.address().port, PUBLIC_BASE_URL: "https://verius.uz",
      GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "",
      GEMINI_API_BASE: "http://127.0.0.1:" + gemini.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-tgd-" + port + ".json" }
  });
  const host = "http://127.0.0.1:" + port;
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const secret = bot.webhookSecret();
  let uid = 1;
  const post = update => fetch(host + "/telegram/webhook", { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ update_id: uid++, ...update }) });
  const msg = text => post({ message: { message_id: uid, chat: { id: 502, type: "private" }, from: { id: 502 }, text } });
  const cb = data => post({ callback_query: { id: "q" + uid, from: { id: 502 }, data, message: { message_id: 901, chat: { id: 502, type: "private" } } } });
  const waitFor = async (pred, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { const hit = sent.find(pred); if (hit) return hit; await delay(80); } return null; };
  const lastText = () => [...sent].reverse().find(x => x.method === "sendMessage");
  const flat = m => (m.body.reply_markup && m.body.reply_markup.inline_keyboard || []).flat();
  async function fill() {
    for (let guard = 0; guard < 30; guard++) {
      await delay(150);
      const q = lastText();
      if (/Arizani tayyorlash/.test(JSON.stringify(q.body.reply_markup || {}))) return q;
      sent.length = 0;
      const t = q.body.text, kb = flat(q);
      if (/KK\.OO\.YYYY/.test(t)) await msg("02.11.2026");
      else if (/Da’vo bahosi/.test(t)) await msg("40000000");
      else if (kb.some(b => b.callback_data === "cs")) await cb("cs");
      else await msg("Ma’lumot " + guard + ": Jizzax shahri, Navbahor ko‘chasi 12-uy, +998901234567; 2026-yil 2-noyabrdagi 15-son qaror bo‘yicha 40000000 so‘m, hujjatlar ilova qilinadi");
      await waitFor(x => x.method === "sendMessage");
    }
    throw new Error("wizard did not finish");
  }
  async function pickType(re) {
    sent.length = 0;
    await msg("/arizalar");
    const menu = await waitFor(x => /Da’vo arizasi tayyorlash/.test(x.body.text || ""));
    const b = flat(menu).find(x => re.test(x.text));
    assert.ok(b, "type button " + re);
    sent.length = 0;
    await cb(b.callback_data);
    const regions = await waitFor(x => /viloyatda/.test(x.body.text || ""));
    return regions;
  }
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    await waitFor(x => x.method === "setWebhook");
    await msg("/start"); await waitFor(x => /Assalomu/.test(x.body.text || ""));
    await cb("ok"); await waitFor(x => /Ismingiz/.test(x.body.text || ""));
    await msg("Aziz Karimov"); await waitFor(x => /username/.test(x.body.text || ""));
    await cb("rg:u_skip"); await waitFor(x => /Yoshingiz/.test(x.body.text || ""));
    await msg("30"); await waitFor(x => /Ro‘yxatdan o‘tdingiz/.test(x.body.text || ""));

    // economic: region -> suggested court button -> business questions
    let regions = await pickType(/^🏢 Iqtisodiy sudda qarzdorlikni/);
    sent.length = 0;
    await cb(flat(regions).find(b => b.text === "Samarqand viloyati").callback_data);
    const ask = await waitFor(x => /Iqtisodiy sud nomini yozing/.test(x.body.text || ""));
    assert.match(flat(ask)[0].text, /Samarqand tumanlararo iqtisodiy sudi/);
    sent.length = 0;
    await cb("ce");
    assert.ok(await waitFor(x => /Sud: <b>Samarqand tumanlararo iqtisodiy sudi/.test(x.body.text || "")));
    assert.ok(await waitFor(x => /STIR/.test(x.body.text || "") || /tashkilot yoki YaTT/.test(x.body.text || "")));
    await fill();
    sent.length = 0;
    await cb("cg");
    assert.ok(await waitFor(x => /Da’vo arizasi tayyor/.test(x.body.text || ""), 40000), "economic generated");
    const econPrompt = prompts.at(-1);
    assert.match(econPrompt, /Iqtisodiy protsessual kodeksi/);
    assert.match(econPrompt, /150-modda/);
    assert.doesNotMatch(econPrompt, /FPK 189-MODDA BO‘YICHA MAJBURIY/);
    assert.ok(await waitFor(x => /hududiy sudlovliligi VERIUS’da tasdiqlanmagan/.test(x.body.text || "")), "jurisdiction notice shown");
    sent.length = 0;
    await cb("cp");
    assert.ok((await waitFor(x => x.method === "sendDocument")).raw.includes(Buffer.from("%PDF-")));

    // administrative: court name typed; a wrong kind of court is refused
    regions = await pickType(/^🏛 Davlat organi qaroridan/);
    sent.length = 0;
    await cb(flat(regions).find(b => b.text === "Jizzax viloyati").callback_data);
    await waitFor(x => /Ma’muriy sud nomini yozing/.test(x.body.text || ""));
    sent.length = 0;
    await msg("Jizzax tumanlararo fuqarolik sudi");
    assert.ok(await waitFor(x => /«ma’muriy sud» bo‘lishi kerak/.test(x.body.text || "")));
    sent.length = 0;
    await msg("Jizzax tumanlararo ma'muriy sudi");
    assert.ok(await waitFor(x => /Sud: <b>Jizzax tumanlararo ma’muriy sudi/.test(x.body.text || "")));
    assert.ok(await waitFor(x => /Arizachi/.test(x.body.text || "")));
    await fill();
    sent.length = 0;
    await cb("cg");
    assert.ok(await waitFor(x => /Ma’muriy sudga ariza tayyor/.test(x.body.text || ""), 40000), "administrative generated");
    const adminPrompt = prompts.at(-1);
    assert.match(adminPrompt, /128-modda/);
    assert.match(adminPrompt, /admin_act/);
    assert.ok(await waitFor(x => /^<pre>/.test(x.body.text || "") && /ARIZA\n/.test(x.body.text)));
    sent.length = 0;
    await cb("cw");
    assert.ok((await waitFor(x => x.method === "sendDocument")).raw.includes(Buffer.from(".docx")));
  } finally {
    child.kill(); tgMock.close(); gemini.close();
  }
});

test("vague answers are refused with a concrete hint (site and bot share the checks)", () => {
  const cf = require("../claim-forms");
  const weak = cf.invalidFields("property_right_claim", { claimant_contact: "Toshkent viloyati Bo‘ka tumani", defendant_contact: "Toshkent viloyati Bo‘ka tumani",
    facts: "Uy sotib oldim, bermayapti.", cadastre_number: "1237839", acquisition_basis: "shartnoma", acquisition_type: "purchase", payment_details: "berdim" }).map(x => x.field);
  for (const f of ["claimant_contact", "defendant_contact", "facts", "cadastre_number", "acquisition_basis", "payment_details", "claim_amount"]) assert.ok(weak.includes(f), f);
  const good = cf.invalidFields("property_right_claim", { claimant_contact: "Toshkent viloyati, Bo‘ka tumani, Navbahor ko‘chasi 12-uy, +998 90 123 45 67", defendant_contact: "Toshkent viloyati, Bo‘ka tumani, Guliston ko‘chasi 5-uy",
    facts: "2026-yil 1-martda notarial tasdiqlangan oldi-sotdi shartnomasi bo‘yicha uyni 80 000 AQSh dollariga sotib oldim, pul tilxat bilan berilgan.", cadastre_number: "11:08:02:01:01:0123", acquisition_type: "purchase",
    acquisition_basis: "Oldi-sotdi shartnomasi, 2026-03-01, notarius A. Aliyev, reyestr 1234", payment_details: "80 000 AQSh dollari, 2026-03-01, naqd, tilxat bor", dispute_details: "Javobgar uy yo‘qligini aytib, ro‘yxatdan o‘tkazishdan bosh tortmoqda", claim_amount: "1040000000" });
  assert.deepEqual(good, []);
  // a phone hidden by the privacy filter still counts as a phone
  assert.equal(cf.checkValue("debt_recovery_claim", "claimant_contact", "Toshkent, Chilonzor 5-uy, [TELEFON_1]"), null);
  // payment question only when the property was bought
  assert.ok(!cf.invalidFields("property_right_claim", { acquisition_type: "inheritance", payment_details: "" }).some(x => x.field === "payment_details"));
});
