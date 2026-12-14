"use strict";
// /qaror (court decision helper) and /shartnoma-tekshirish (contract check)
// with a mock Gemini: photo OCR, redaction, verified deadline rule, appeal
// draft (Word) and the red/yellow/green contract report.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const ins = require("../doc-insight");

test("deadline rule is chosen by code, not by the AI", () => {
  const r = a => (ins.ruleFor(ins.cleanDecision(a)) || {}).id || null;
  assert.equal(r({ kind: "civil", doc_type: "hal_qiluv_qarori", instance: "first" }), "civ-appeal");
  assert.equal(r({ kind: "civil", doc_type: "hal_qiluv_qarori", instance: "first", simplified: true }), "civ-appeal-simplified");
  assert.equal(r({ kind: "civil", doc_type: "sud_buyrugi" }), "civ-order-objection");
  assert.equal(r({ kind: "civil", instance: "appeal" }), "civ-cassation");
  assert.equal(r({ kind: "economic", instance: "first" }), "eco-appeal");
  assert.equal(r({ kind: "criminal", doc_type: "hukm", instance: "first" }), "crim-verdict-appeal");
  assert.equal(r({ kind: "criminal", doc_type: "ehtiyot_chorasi" }), "crim-measure-appeal");
  assert.equal(r({ kind: "administrative_offence", by_court: false }), "adm-complaint");
  assert.equal(r({ kind: "nonsense" }), null);
  assert.equal(ins.cleanDecision({ kind: "civil", decision_date: "1 dekabr" }).decisionDate, "", "only ISO dates are trusted");
});

test("file type is checked by content, not by name", () => {
  assert.equal(ins.magicOk("png", Buffer.concat([Buffer.from([0x89]), Buffer.from("PNG....")])), true);
  assert.equal(ins.magicOk("pdf", Buffer.from("<html>")), false);
  assert.equal(ins.magicOk("jpg", Buffer.from([0xff, 0xd8, 0xff])), true);
});

test("site: photo of a decision -> explanation, deadline, appeal Word; contract -> red/yellow/green", { timeout: 90000 }, async () => {
  const seen = [];
  const gemini = http.createServer((req, res) => {
    let b = ""; req.on("data", c => (b += c)); req.on("end", () => {
      const body = JSON.parse(b); seen.push(body);
      const sys = String((body.messages[0] && body.messages[0].content) || "");
      const user = JSON.stringify(body.messages);
      let content;
      if (Array.isArray(body.messages[0].content)) content = "TOSHKENT SHAHAR YUNUSOBOD TUMANLARARO FUQAROLIK ISHLARI BO‘YICHA SUDI HAL QILUV QARORI 2026-yil 1-dekabr, ish № 2-1234/2026. Da’vogar Aziz Karimov (tel. +998901234567) javobgar Bobur Aliyevdan 15 000 000 so‘m qarz undirishni so‘ragan. Sud da’voni qanoatlantirdi: javobgardan 15 000 000 so‘m undirilsin.";
      else if (/sud hujjatlarini oddiy fuqaroga/.test(sys)) {
        const tel = (/tel\. (\[TELEFON_\d+\])/.exec(user) || [0, "+998"])[1], fish = "Aziz Karimov (tel. " + tel + ")";
        content = JSON.stringify({ is_decision: true, kind: "civil", doc_type: "hal_qiluv_qarori", instance: "first", simplified: false, by_court: true, court: "Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi", case_number: "2-1234/2026", decision_date: "2026-12-01",
          summary: "Sud " + fish + "ning da’vosini qanoatlantirdi.", outcome: "satisfied", parties: fish + " — da’vogar", obligations: [{ who: "Javobgar", what: "qarzni to‘lashi kerak", amount: "15 000 000 so‘m" }], next_steps: ["Qaror kuchga kirishini kuting"] });
      } else if (/IMZOLASHDAN OLDIN/.test(sys)) content = JSON.stringify({ is_contract: true, contract_type: "uy-joy ijarasi", parties: "ijaraga beruvchi va ijarachi", subject: "kvartira", price: "4 500 000 so‘m", term: "11 oy",
        risks: [{ level: "green", clause: "5.1", problem: "3 oy ogohlantirib chiqish mumkin", suggestion: "" }, { level: "red", clause: "4.2 “garov qaytarilmaydi”", problem: "Garov hech qanday holatda qaytarilmaydi", suggestion: "Garov zarar chegirilib qaytarilishini yozdiring" }, { level: "yellow", clause: "3.1", problem: "To‘lov kuni yozilmagan", suggestion: "Aniq sanani yozing" }],
        missing: ["Shartnomani soliq organida hisobga qo‘yish"], verdict: "Garov bandi o‘zgartirilmaguncha imzolamang." });
      else if (/advokatisiz/.test(sys)) content = "Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi orqali\nToshkent shahar sudiga\n\nAPELLYATSIYA SHIKOYATI\nsudning 01.12.2026 dagi hal qiluv qaroriga\n\n1. Qaror qisqacha.\n\nSO‘RAYMAN:\n1. Qaror bekor qilinsin.\n\nSana: ____ Imzo: ____";
      else content = "{}";
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  await new Promise(r => gemini.listen(0, "127.0.0.1", r));
  const port = 32000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_MODEL: "", GEMINI_FALLBACK_MODEL: "", GEMINI_API_BASE: "http://127.0.0.1:" + gemini.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-ins-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  const upload = (path, fields, file) => { const fd = new FormData(); for (const [k, v] of Object.entries(fields)) fd.append(k, v); if (file) fd.append("file", new Blob([file.buf], { type: file.type }), file.name); return fetch(host + path + "?lang=uz", { method: "POST", body: fd, headers: { origin: host } }); };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    assert.match(await (await fetch(host + "/qaror?lang=uz")).text(), /Sud qarori keldi/);
    assert.match(await (await fetch(host + "/shartnoma-tekshirish?lang=uz")).text(), /imzolashdan oldin/i);
    assert.match(await (await fetch(host + "/legal-review?lang=uz")).text(), /\/shartnoma-tekshirish\?lang=uz/);

    // consent is required
    const png = Buffer.concat([Buffer.from([0x89]), Buffer.from("PNG\r\n\x1a\n"), Buffer.alloc(64)]);
    assert.match(await (await upload("/qaror", {}, { buf: png, type: "image/png", name: "q.png" })).text(), /roziligingizni belgilang/);
    // a renamed HTML file is refused
    assert.match(await (await upload("/qaror", { consent: "1" }, { buf: Buffer.from("<html>x</html>"), type: "image/png", name: "q.png" })).text(), /Fayl turi qo‘llanmaydi/);

    // photo -> OCR -> redacted analysis -> deadline
    seen.length = 0;
    const res = await upload("/qaror", { consent: "1" }, { buf: png, type: "image/png", name: "qaror.png" });
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(seen[0].messages[0].content) && /image_url/.test(JSON.stringify(seen[0])), "photo read by Gemini");
    const analysisCall = JSON.stringify(seen[1]);
    assert.doesNotMatch(analysisCall, /\+998901234567/, "phone not sent to the analysis");
    assert.match(analysisCall, /\[TELEFON_\d+\]/);
    assert.match(html, /Hal qiluv qaroriga apellyatsiya \(1 oy\)/, "verified rule title");
    assert.match(html, /04\.01\.2027 kuni soat 24:00 gacha/, "1 month from 01.12.2026; 01.01 is a holiday -> next working day");
    assert.match(html, /Xavfsiz sana: 01\.01\.2027/);
    assert.match(html, /\/deadlines\/ics\?lang=uz&amp;rule=civ-appeal&amp;date=2026-12-01/);
    assert.match(html, /15 000 000 so‘m/);
    assert.match(html, /Aziz Karimov \(tel\. \+998901234567\)/, "phone restored in what the user sees");
    const token = /name="token" value="([^"]+)"/.exec(html)[1];

    // appeal draft -> Word
    const doc = await fetch(host + "/qaror/shikoyat?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams({ token, reasons: "Qarzni allaqachon qisman qaytarganman, 5 000 000 so‘m kvitansiya bor." }) });
    assert.match(doc.headers.get("content-type"), /wordprocessingml/);
    assert.equal(Buffer.from(await doc.arrayBuffer()).slice(0, 2).toString(), "PK");
    const expired = await fetch(host + "/qaror/shikoyat?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: "token=nope&reasons=x" });
    assert.equal(expired.status, 410);

    // contract text -> red first
    const text = "UY-JOY IJARASI SHARTNOMASI. 1. Ijaraga beruvchi Aziz Karimov kvartirani beradi. 3.1 Ijara haqi oyiga 4 500 000 so‘m. 4.2 Garov hech qanday holatda qaytarilmaydi. 5.1 Ijarachi 3 oy oldin ogohlantirib chiqishi mumkin.";
    const ch = await (await upload("/shartnoma-tekshirish", { consent: "1", text })).text();
    const red = ch.indexOf('class="risk red"'), green = ch.indexOf('class="risk green"');
    assert.ok(red > 0 && green > red, "red listed before green");
    assert.match(ch, /Garov zarar chegirilib qaytarilishini yozdiring/);
    assert.match(ch, /soliq organida/);
  } finally { child.kill(); gemini.close(); }
});
